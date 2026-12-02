import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, type RequestListener } from "node:http";
import { test } from "node:test";
import twilio from "twilio";
import { createLocalVoice } from "./twilio-voice.ts";
import { verifyTwilioConnection } from "./twilio-connection.ts";
import { settingsFromEnv, voiceConfig } from "./twilio-settings.ts";
import { VoiceJournal } from "./voice-journal.ts";
import { phoneNumber, type VoiceCall, type VoiceSettings } from "../src/sales/voice.ts";

const accountSid = "AC" + "1".repeat(32);
const authToken = "test-auth-token";
const publicOrigin = "https://voice.example.test";
const parent = "CA" + "2".repeat(32);
const child = "CA" + "3".repeat(32);
const lead = { listId: "test-list", leadId: "test-lead", personId: "test-person", number: "+16045550110", confirmed: true, policy: "unknown" };

async function serve(handler: RequestListener) {
  const server = createServer(handler);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert(address && typeof address !== "string");
  return { base: "http://127.0.0.1:" + address.port, stop: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

test("normalizes explicit international and North American phone numbers without dropping extensions", () => {
  assert.equal(phoneNumber("(604) 555-0110"), lead.number);
  assert.equal(phoneNumber("1-604-555-0110"), lead.number);
  assert.equal(phoneNumber("+44 20 7946 0958"), "+442079460958");
  assert.equal(phoneNumber("604-555-0110 x123"), null);
  assert.equal(phoneNumber("911"), null);
});

test("local pilot correlates signed events and saves an idempotent manual playbook path and outcome", async (t) => {
  const store = new VoiceJournal(":memory:");
  const voice = createLocalVoice(store, {
    TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken,
    TWILIO_API_KEY_SID: "SK" + "4".repeat(32), TWILIO_API_KEY_SECRET: "test-key-secret",
    TWILIO_TWIML_APP_SID: "AP" + "5".repeat(32), TWILIO_FROM_NUMBER: "+16045550111",
    TWILIO_WEBHOOK_ORIGIN: publicOrigin, TWILIO_PILOT_DESTINATIONS: lead.number,
  });
  const api = await serve((req, res) => void voice.app(req, res, true));
  const callbacks = await serve((req, res) => void voice.webhook(req, res));
  t.after(async () => { await api.stop(); await callbacks.stop(); store.db.close(); });
  const post = (path: string, body: object, origin = api.base) => fetch(api.base + path, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const webhook = (path: string, params: Record<string, string>, signed = true) => fetch(callbacks.base + path, {
    method: "POST", body: new URLSearchParams(params),
    headers: { "X-Twilio-Signature": signed ? twilio.getExpectedTwilioSignature(authToken, publicOrigin + path, params) : "invalid" },
  });

  assert.deepEqual(await (await fetch(api.base)).json(), { enabled: true });
  assert.equal((await post("/calls", lead, "https://foreign.example")).status, 403);
  assert.equal((await post("/calls", { ...lead, confirmed: false })).status, 403);
  assert.equal((await post("/calls", { ...lead, policy: "prohibited" })).status, 403);
  assert.equal((await post("/calls", { ...lead, number: "+16045550112" })).status, 403);
  const prepared = await post("/calls", lead);
  assert.equal(prepared.status, 201);
  const { call, token } = await prepared.json() as { call: VoiceCall; token: string };
  const claims = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString());
  assert.equal(claims.grants.voice.outgoing.application_sid, "AP" + "5".repeat(32));
  assert.equal(claims.grants.voice.incoming, undefined);
  assert.equal(claims.exp - claims.iat, 300);

  const voiceParams = { AccountSid: accountSid, WeaveCallId: call.id, From: "client:" + claims.grants.identity, CallSid: parent, To: "+16045550112" };
  assert.equal((await webhook("/twilio/voice", voiceParams, false)).status, 403);
  assert.match(await (await webhook("/twilio/voice", { ...voiceParams, From: "client:other" })).text(), /<Hangup\/>/);
  const xml = await (await webhook("/twilio/voice", voiceParams)).text();
  assert.match(xml, /record="do-not-record"/);
  assert.match(xml, /callerId="\+16045550111"/);
  assert.match(xml, />\+16045550110<\/Number>/);
  assert.doesNotMatch(xml, /5550112/);
  assert.match(await (await webhook("/twilio/voice", { ...voiceParams, CallSid: "CA" + "9".repeat(32) })).text(), /<Hangup\/>/);
  assert.equal((await post("/calls/" + call.id + "/outcome", { outcome: "busy" })).status, 409);

  const stagePath = "/calls/" + call.id + "/stage";
  const opening = { nodeId: "opening", previousOccurrenceId: null };
  assert.deepEqual(call.tracking, { path: [], stages: [{ id: "opening", label: "Opening" }] });
  assert.equal((await post(stagePath, opening)).status, 409);

  const callbackPath = "/twilio/status/" + call.id;
  const baseEvent = { AccountSid: accountSid, CallSid: child, ParentCallSid: parent };
  assert.equal((await webhook(callbackPath, { ...baseEvent, ParentCallSid: child, CallStatus: "ringing", SequenceNumber: "1" })).status, 403);
  assert.equal((await webhook(callbackPath, { ...baseEvent, CallStatus: "ringing", SequenceNumber: "1" })).status, 204);
  assert.equal(store.read(call.id)?.status, "ringing");
  assert.equal((await webhook(callbackPath, { ...baseEvent, CallStatus: "in-progress", SequenceNumber: "2" })).status, 204);
  assert.equal(store.read(call.id)?.status, "connected");
  assert.equal((await post(stagePath, opening, "https://foreign.example")).status, 403);
  assert.equal((await post(stagePath, { nodeId: "opening" })).status, 400);
  assert.equal((await post(stagePath, { ...opening, nodeId: "wrap-up" })).status, 409);

  const retries = await Promise.all([post(stagePath, opening), post(stagePath, opening)]);
  assert.deepEqual(retries.map(({ status }) => status), [200, 200]);
  const [marked, retried] = await Promise.all(retries.map(async (response) => await response.json() as VoiceCall));
  assert(marked && retried);
  assert.deepEqual(retried.tracking, marked.tracking);
  assert.deepEqual(marked.tracking.path.map(({ label }) => label), ["Opening"]);

  const previousOccurrenceId = marked.tracking.path[0]!.occurrenceId;
  assert.equal((await post(stagePath, { nodeId: "conversation", previousOccurrenceId })).status, 200);
  assert.equal((await post(stagePath, { nodeId: "wrap-up", previousOccurrenceId })).status, 409);
  const currentOccurrenceId = store.read(call.id)!.tracking.path.at(-1)!.occurrenceId;
  const wrapUp = { nodeId: "wrap-up", previousOccurrenceId: currentOccurrenceId };
  assert.equal((await post(stagePath, wrapUp)).status, 200);
  const tracking = store.read(call.id)!.tracking;
  assert.deepEqual(tracking.path.map(({ label }) => label), ["Opening", "Conversation", "Wrap-up"]);
  assert.deepEqual(tracking.stages, []);
  const pinned = store.db.prepare("SELECT playbook FROM voice_calls WHERE id=?").get(call.id);
  assert.equal(JSON.parse(String(pinned?.playbook)).version, 2);
  const commits = store.db.prepare("SELECT data FROM voice_events WHERE call_id=? ORDER BY ordinal").all(call.id)
    .map(({ data }) => JSON.parse(String(data)))
    .filter(({ type }) => type === "state.committed");
  assert.deepEqual(commits.map(({ payload }) => payload), tracking.path.map(({ occurrenceId }, index) => ({
    node_id: ["opening", "conversation", "wrap-up"][index],
    occurrence_id: occurrenceId,
    previous_occurrence_id: tracking.path[index - 1]?.occurrenceId ?? null,
    commit_source: "manual_navigation",
    evidence_segment_ids: [],
  })));

  await post("/calls/" + call.id + "/close", {});
  assert.equal((await post(stagePath, wrapUp)).status, 200);
  assert.equal((await post(stagePath, { nodeId: "opening", previousOccurrenceId: tracking.path.at(-1)!.occurrenceId })).status, 409);
  assert.equal(store.read(call.id)?.status, "unconfirmed");
  for (const [state, seq] of [["completed", "3"], ["completed", "3"], ["initiated", "0"]] as const) {
    assert.equal((await webhook(callbackPath, { ...baseEvent, CallStatus: state, SequenceNumber: seq })).status, 204);
  }
  assert.equal(store.read(call.id)?.status, "ended");
  for (let retry = 0; retry < 2; retry++) {
    assert.equal((await post("/calls/" + call.id + "/outcome", { outcome: "follow-up" })).status, 200);
  }
  const history = await (await fetch(api.base + "/history?listId=test-list&leadId=test-lead&personId=test-person")).json();
  assert.deepEqual(history, [{ ...call, status: "ended", outcome: "follow-up", tracking }]);
  assert.equal((await post("/calls/" + call.id + "/outcome", { outcome: "busy" })).status, 409);
  assert.equal(store.db.prepare("SELECT count(*) AS n FROM voice_events").get()?.n, 10);
  assert.doesNotMatch(JSON.stringify(store.db.prepare("SELECT * FROM voice_calls").get()), /5550110|test-lead/);
  assert.equal((await fetch(callbacks.base + "/api/voice/history")).status, 404);
});

test("local settings save incrementally, redact secrets, and enable calling without restart", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "weave-voice-settings-"));
  const file = join(directory, "twilio-settings.json");
  const store = new VoiceJournal(":memory:");
  let voice = createLocalVoice(store, {}, file);
  const api = await serve((req, res) => void voice.app(req, res, true));
  const callbacks = await serve((req, res) => void voice.webhook(req, res));
  t.after(async () => {
    await api.stop();
    await callbacks.stop();
    store.db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const post = (path: string, body: object) => fetch(api.base + path, {
    method: "POST", headers: { Origin: api.base, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const getSettings = () => fetch(api.base + "/settings");
  const secrets = { authToken, keySecret: "test-key-secret" };
  const fields = {
    accountSid, keySid: "SK" + "4".repeat(32), appSid: "AP" + "5".repeat(32),
    from: "+16045550111", origin: publicOrigin, destinations: lead.number,
  };

  assert.equal((await fetch(api.base + "/settings", { headers: { Origin: "http://localhost:4194" } })).status, 403);
  assert.equal((await fetch(api.base + "/settings", { headers: { "Sec-Fetch-Site": "same-site" } })).status, 403);
  assert.equal((await getSettings()).headers.get("cache-control"), "no-store");
  assert.deepEqual(await (await fetch(api.base)).json(), { enabled: false });

  const partial = await post("/settings", { ...fields, ...secrets, appSid: "", origin: "" });
  assert.equal(partial.status, 200);
  const partialBody = await partial.json() as VoiceSettings;
  assert.equal(partialBody.enabled, false);
  assert.equal(partialBody.hasAuthToken, true);
  assert.equal(partialBody.hasKeySecret, true);
  assert.equal(statSync(file).mode & 0o777, 0o600);

  const blankSecrets = { authToken: "", keySecret: "" };
  const badOrigin = await post("/settings", { ...fields, ...blankSecrets, origin: publicOrigin + "/twilio/voice" });
  assert.equal(badOrigin.status, 400);
  assert.equal((await (await getSettings()).json() as VoiceSettings).appSid, "");
  const full = await post("/settings", { ...fields, ...blankSecrets });
  assert.equal(full.status, 200);
  assert.equal((await full.json() as VoiceSettings).enabled, true);
  const noDestination = await post("/settings", { ...fields, ...blankSecrets, destinations: "" });
  const idleSettings = await noDestination.json() as VoiceSettings;
  assert.equal(idleSettings.connectionReady, true);
  assert.equal(idleSettings.enabled, false);
  assert.equal((await post("/calls", lead)).status, 503);
  const signedIdle = { AccountSid: accountSid };
  const idleVoicePath = "/twilio/voice";
  const idleHook = await fetch(callbacks.base + idleVoicePath, {
    method: "POST", body: new URLSearchParams(signedIdle),
    headers: { "X-Twilio-Signature": twilio.getExpectedTwilioSignature(authToken, publicOrigin + idleVoicePath, signedIdle) },
  });
  assert.match(await idleHook.text(), /<Response><Hangup\/><\/Response>/);
  assert.equal((await post("/settings", { ...fields, ...blankSecrets })).status, 200);
  const saved = await (await getSettings()).text();
  assert.doesNotMatch(saved, /test-auth-token|test-key-secret|"(authToken|keySecret)"/);
  assert.equal((await post("/settings", { ...fields, ...blankSecrets, accountSid: "AC" + "8".repeat(32) })).status, 400);
  assert.equal((await post("/settings", { ...fields, ...blankSecrets, keySid: "SK" + "8".repeat(32) })).status, 400);
  assert.equal((await fetch(callbacks.base + "/settings")).status, 404);

  const prepared = await post("/calls", lead);
  assert.equal(prepared.status, 201);
  const { call } = await prepared.json() as { call: VoiceCall };
  assert.equal((await post("/settings", { ...fields, ...blankSecrets })).status, 409);
  await post("/calls/" + call.id + "/close", {});

  voice = createLocalVoice(store, {}, file);
  assert.deepEqual(await (await fetch(api.base)).json(), { enabled: true });
  assert.equal((await post("/calls", lead)).status, 201);
});

test("connection verification reads Twilio resources and sends only a non-dialing signed webhook", async () => {
  const config = voiceConfig(settingsFromEnv({
    TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken,
    TWILIO_API_KEY_SID: "SK" + "4".repeat(32), TWILIO_API_KEY_SECRET: "test-key-secret",
    TWILIO_TWIML_APP_SID: "AP" + "5".repeat(32), TWILIO_FROM_NUMBER: "+16045550111",
    TWILIO_WEBHOOK_ORIGIN: publicOrigin,
  }));
  assert(config);
  const callbacks: string[] = [];
  const webhook = publicOrigin + "/twilio/voice";
  const fakeRequest: typeof fetch = async (input, options) => {
    const url = new URL(String(input));
    const headers = new Headers(options?.headers);
    if (url.host === "api.twilio.com") {
      assert.equal(options?.method ?? "GET", "GET");
      const expectedCredentials = url.pathname.includes("/Applications/")
        ? config.keySid + ":" + config.keySecret
        : config.accountSid + ":" + config.authToken;
      assert.equal(headers.get("Authorization"), "Basic " + Buffer.from(expectedCredentials).toString("base64"));
      callbacks.push(url.pathname);
      if (url.pathname.endsWith("/Applications/" + config.appSid + ".json")) {
        return Response.json({ voice_url: webhook, voice_method: "POST" });
      }
      assert(url.pathname.endsWith("/IncomingPhoneNumbers.json"));
      return Response.json({ incoming_phone_numbers: [{ phone_number: config.from, capabilities: { voice: true } }] });
    }
    assert.equal(url.href, webhook);
    assert.equal(options?.method, "POST");
    assert.equal(headers.get("Authorization"), null);
    const params = Object.fromEntries(new URLSearchParams(String(options?.body)));
    assert.deepEqual(params, { AccountSid: accountSid });
    assert(twilio.validateRequest(authToken, headers.get("X-Twilio-Signature") ?? "", webhook, params));
    callbacks.push(url.pathname);
    return new Response("<Response><Hangup/></Response>");
  };
  await verifyTwilioConnection(config, fakeRequest);
  assert.equal(callbacks.length, 3);
});
