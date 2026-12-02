import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { resolve } from "node:path";
import type { NormalizedCallEvent } from "@sales-copilot/contracts";
import type { Plugin, ViteDevServer } from "vite";
import twilio from "twilio";
import { leadKey, VoiceJournal } from "./voice-journal.ts";
import { verifyTwilioConnection } from "./twilio-connection.ts";
import { localVoiceSettings, publicVoiceSettings, settingsFromEnv, updateVoiceSettings, voiceConfig, VoiceSettingsError, type VoiceConfig } from "./twilio-settings.ts";
import { phoneNumber, voiceFinished, voiceOutcomes, type VoiceOutcome, type VoiceStatus } from "../src/sales/voice.ts";

const callIdPattern = /^[0-9a-f-]{36}$/;
const sidPattern = /^CA[\da-f]{32}$/i;
const loopbackHost = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;
const progress: Record<string, [VoiceStatus, NormalizedCallEvent["type"]]> = {
  initiated: ["dialing", "call.started"],
  ringing: ["ringing", "call.started"],
  "in-progress": ["connected", "call.connected"],
  completed: ["ended", "call.ended"],
  "no-answer": ["no-answer", "call.ended"],
  busy: ["busy", "call.ended"],
  canceled: ["canceled", "call.ended"],
  failed: ["failed", "call.failed"],
};

function send(res: ServerResponse, status: number, data?: unknown) {
  res.statusCode = status;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (data !== undefined) {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  } else res.end();
}

async function readBody(req: IncomingMessage, contentType: string) {
  if (req.headers["content-type"]?.split(";")[0]?.trim() !== contentType) throw new Error("Content type");
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk);
    total += bytes.length;
    if (total > 8192) throw new Error("Request too large");
    chunks.push(bytes);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function keyFrom(listId: unknown, leadId: unknown, personId: unknown) {
  if (typeof listId !== "string" || typeof leadId !== "string" || typeof personId !== "string" ||
    [listId, leadId, personId].some((id) => !id.trim() || id.length > 256)) return null;
  return leadKey(listId, leadId, personId);
}

export function createLocalVoice(journal: VoiceJournal, env: Record<string, string | undefined>, settingsPath?: string) {
  const defaults = settingsFromEnv(env);
  const settings = settingsPath ? localVoiceSettings(settingsPath, defaults) : null;
  let fields = settings?.fields ?? defaults;
  const requestedPort = Number(env.TWILIO_WEBHOOK_PORT || "4184");
  const port = Number.isInteger(requestedPort) && requestedPort >= 1024 && requestedPort <= 65535 ? requestedPort : 4184;
  let config: VoiceConfig | null = null;
  try { config = voiceConfig(fields); } catch (error) {
    if (!(error instanceof VoiceSettingsError)) throw error;
  }
  const intents = new Map<string, { number: string; identity: string; expires: number; parentSid?: string }>();

  async function app(req: IncomingMessage, res: ServerResponse, ready: boolean) {
    const host = req.headers.host;
    const site = req.headers["sec-fetch-site"];
    const origin = req.headers.origin;
    if (!host || !loopbackHost.test(host) || (site && site !== "same-origin" && site !== "none") ||
      (origin && origin !== "http://" + host)) {
      return send(res, 403, { error: "Use the local Weave workspace." });
    }
    try {
      const url = new URL(req.url ?? "/", "http://" + host);
      const path = url.pathname;
      if (req.method === "GET" && path === "/") return send(res, 200, { enabled: ready && Boolean(config?.destinations.size) });
      if (req.method === "GET" && path === "/settings") {
        return send(res, 200, publicVoiceSettings(fields, port, Boolean(config && ready), ready && Boolean(config?.destinations.size)));
      }
      if (req.method === "GET" && path === "/history") {
        const key = keyFrom(url.searchParams.get("listId"), url.searchParams.get("leadId"), url.searchParams.get("personId"));
        return key ? send(res, 200, journal.history(key)) : send(res, 400, { error: "Select a lead." });
      }
      const [, , id, action] = path.split("/");
      if (path === "/calls/" + id && id && callIdPattern.test(id) && req.method === "GET") {
        const call = journal.read(id);
        return call ? send(res, 200, call) : send(res, 404, { error: "Call not found." });
      }
      if (req.method !== "POST") return send(res, 404, { error: "Unknown voice endpoint." });
      if (req.headers.origin !== "http://" + host) return send(res, 403, { error: "Use the local Weave workspace." });
      const input = JSON.parse(await readBody(req, "application/json")) as Record<string, unknown>;
      if (!input || typeof input !== "object") return send(res, 400, { error: "Invalid call request." });

      if (path === "/settings") {
        if (!settings) return send(res, 503, { error: "Local Twilio settings storage is unavailable." });
        if (journal.hasActiveCalls()) return send(res, 409, { error: "End the current call before changing Twilio settings." });
        const next = updateVoiceSettings(fields, input);
        const validated = voiceConfig(next);
        if (next.accountSid !== fields.accountSid && (!next.authToken || !next.keySecret) && config) {
          return send(res, 400, { error: "Enter both secrets when you switch to a different Twilio account." });
        }
        if (next.keySid !== fields.keySid && !next.keySecret && config) {
          return send(res, 400, { error: "Enter the API Key Secret for the new API Key SID." });
        }
        settings.save(next);
        fields = next;
        config = validated;
        return send(res, 200, publicVoiceSettings(fields, port, Boolean(config && ready), ready && Boolean(config?.destinations.size)));
      }
      if (path === "/settings/check") {
        if (!config || !ready) return send(res, 409, { error: "Save complete credentials and a webhook URL before testing." });
        await verifyTwilioConnection(config);
        return send(res, 200, { ok: true });
      }
      if (path === "/calls") {
        if (!config?.destinations.size || !ready) return send(res, 503, { error: "Twilio calling is unavailable. Check the local pilot configuration." });
        const key = keyFrom(input.listId, input.leadId, input.personId);
        if (!key || input.confirmed !== true || (input.policy !== "allowed" && input.policy !== "unknown")) {
          return send(res, 403, { error: "Select a contact you have permission to call." });
        }
        const number = typeof input.number === "string" ? phoneNumber(input.number) : null;
        if (!number || !config.destinations.has(number)) {
          return send(res, 403, { error: "This number is outside the configured Twilio pilot destinations." });
        }
        const now = Date.now();
        for (const [key, intent] of intents) if (intent.expires < now) intents.delete(key);
        const callId = journal.create(key, new Date(now).toISOString());
        const identity = "weave_" + callId.replaceAll("-", "");
        const token = new twilio.jwt.AccessToken(config.accountSid, config.keySid, config.keySecret, { identity, ttl: 300 });
        token.addGrant(new twilio.jwt.AccessToken.VoiceGrant({ outgoingApplicationSid: config.appSid }));
        intents.set(callId, { number, identity, expires: now + 90_000 });
        return send(res, 201, { call: journal.read(callId), token: token.toJwt() });
      }

      if (!id || !callIdPattern.test(id) || path !== "/calls/" + id + "/" + action) {
        return send(res, 404, { error: "Unknown voice endpoint." });
      }
      if (action === "stage") {
        const { nodeId, previousOccurrenceId } = input;
        if (typeof nodeId !== "string" || !/^[a-z0-9-]{1,80}$/.test(nodeId) ||
          (previousOccurrenceId !== null && (typeof previousOccurrenceId !== "string" || !callIdPattern.test(previousOccurrenceId)))) {
          return send(res, 400, { error: "Select a valid playbook stage." });
        }
        const { status, data } = journal.markStage(id, nodeId, previousOccurrenceId);
        return send(res, status, data);
      }
      const call = journal.read(id);
      if (!call) return send(res, 404, { error: "Call not found." });
      if (action === "close") {
        intents.delete(id);
        journal.record(id, { type: "call.ended", source: "browser", key: "browser-closed", payload: { status: "unconfirmed" } });
      } else if (action === "outcome" && typeof input.outcome === "string" && Object.hasOwn(voiceOutcomes, input.outcome)) {
        if (!voiceFinished(call.status)) return send(res, 409, { error: "End the call before saving an outcome." });
        const outcome = input.outcome as VoiceOutcome;
        if (call.outcome && call.outcome !== outcome) return send(res, 409, { error: "An outcome was already saved for this call." });
        journal.record(id, { type: "outcome.recorded", source: "user", key: "outcome", payload: { outcome } });
      } else return send(res, 400, { error: "Select a valid call outcome." });
      return send(res, 200, journal.read(id));
    } catch (error) {
      if (error instanceof VoiceSettingsError) return send(res, 400, { error: error.message });
      if (error instanceof SyntaxError || (error instanceof Error && ["Request too large", "Content type"].includes(error.message))) {
        return send(res, 400, { error: "Invalid voice request." });
      }
      return send(res, 500, { error: "Weave could not save or read the voice data." });
    }
  }

  async function webhook(req: IncomingMessage, res: ServerResponse) {
    const config = currentConfig();
    if (!config || req.method !== "POST") return send(res, 404);
    const path = req.url ?? "";
    const callback = /^\/twilio\/status\/([0-9a-f-]{36})$/.exec(path);
    if (path !== "/twilio/voice" && !callback) return send(res, 404);
    try {
      const entries = new URLSearchParams(await readBody(req, "application/x-www-form-urlencoded"));
      const params = Object.fromEntries(entries);
      const signature = req.headers["x-twilio-signature"];
      if (Object.keys(params).length !== [...entries].length || typeof signature !== "string" ||
        !twilio.validateRequest(config.authToken, signature, config.origin + path, params) ||
        params.AccountSid !== config.accountSid) return send(res, 403);

      if (path === "/twilio/voice") {
        const response = new twilio.twiml.VoiceResponse();
        const id = params.WeaveCallId;
        const intent = id ? intents.get(id) : undefined;
        const parentSid = params.CallSid;
        if (id && intent && intent.expires >= Date.now() && params.From === "client:" + intent.identity &&
          parentSid && sidPattern.test(parentSid) && (!intent.parentSid || intent.parentSid === parentSid)) {
          journal.record(id, { type: "call.started", source: "twilio", key: "bridge", sequence: -1,
            payload: { status: "dialing", parentSid } });
          intent.parentSid = parentSid;
          response.dial({ callerId: config.from, answerOnBridge: true, record: "do-not-record", timeout: 25, timeLimit: 3600 })
            .number({
              statusCallback: config.origin + "/twilio/status/" + id,
              statusCallbackMethod: "POST",
              statusCallbackEvent: ["initiated", "ringing", "answered", "completed"],
            }, intent.number);
        } else response.hangup();
        res.setHeader("Content-Type", "text/xml");
        res.setHeader("Cache-Control", "no-store");
        return res.end(response.toString());
      }

      const id = callback?.[1];
      if (!id) return send(res, 404);
      const status = params.CallStatus;
      const childSid = params.CallSid;
      const sequence = params.SequenceNumber;
      if (!status || !Object.hasOwn(progress, status) || !childSid || !sidPattern.test(childSid) ||
        !sequence || !/^\d{1,9}$/.test(sequence)) return send(res, 400);
      const bridge = journal.db.prepare("SELECT data FROM voice_events WHERE id=?").get(id + ":bridge");
      if (!bridge || !params.ParentCallSid || JSON.parse(String(bridge.data)).payload.parentSid !== params.ParentCallSid) {
        return send(res, 403);
      }
      const [callStatus, type] = progress[status]!;
      const time = Date.parse(params.Timestamp ?? "");
      journal.record(id, {
        type, source: "twilio", key: childSid + ":" + sequence, sequence: Number(sequence),
        ...(Number.isFinite(time) ? { occurredAt: new Date(time).toISOString() } : {}),
        payload: { status: callStatus },
      });
      if (voiceFinished(callStatus)) intents.delete(id);
      return send(res, 204);
    } catch (error) {
      return send(res, error instanceof Error && ["Content type", "Request too large"].includes(error.message) ? 400 : 500);
    }
  }

  const currentConfig = () => config;
  return { app, webhook, port };
}

export function twilioVoicePlugin(env: Record<string, string | undefined>): Plugin {
  const attach = (server: Pick<ViteDevServer, "config" | "httpServer" | "middlewares">) => {
    const journal = new VoiceJournal(resolve(server.config.root, "../../data/private/voice-calls.sqlite"));
    const voice = createLocalVoice(journal, env, resolve(server.config.root, "../../data/private/twilio-settings.json"));
    let ready = false;
    const callbacks = createServer((req, res) => void voice.webhook(req, res));
    callbacks.on("error", () => {
      ready = false;
      server.config.logger.error("Twilio webhook listener could not bind to its local port.");
    });
    callbacks.listen(voice.port, "127.0.0.1", () => { ready = true; });
    server.middlewares.use("/api/voice", (req, res) => void voice.app(req, res, ready));
    server.httpServer?.once("close", () => {
      if (callbacks.listening) callbacks.close(() => journal.db.close());
      else journal.db.close();
    });
  };
  return { name: "weave-twilio-voice", configureServer: attach, configurePreviewServer: attach };
}
