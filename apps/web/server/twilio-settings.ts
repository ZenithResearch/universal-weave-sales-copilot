import { randomUUID } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { phoneNumber, twilioWebhookOrigin, type VoiceSettings } from "../src/sales/voice.ts";

type Fields = {
  accountSid: string;
  authToken: string;
  keySid: string;
  keySecret: string;
  appSid: string;
  from: string;
  origin: string;
  destinations: string;
};

export type VoiceConfig = Omit<Fields, "destinations"> & { destinations: Set<string> };
type UnknownFields = Partial<Record<keyof Fields, unknown>>;

export class VoiceSettingsError extends Error {}

export function settingsFromEnv(env: Record<string, string | undefined>): Fields {
  return {
    accountSid: env.TWILIO_ACCOUNT_SID ?? "",
    authToken: env.TWILIO_AUTH_TOKEN ?? "",
    keySid: env.TWILIO_API_KEY_SID ?? "",
    keySecret: env.TWILIO_API_KEY_SECRET ?? "",
    appSid: env.TWILIO_TWIML_APP_SID ?? "",
    from: env.TWILIO_FROM_NUMBER ?? "",
    origin: env.TWILIO_WEBHOOK_ORIGIN ?? "",
    destinations: env.TWILIO_PILOT_DESTINATIONS ?? "",
  };
}

export function voiceConfig(fields: Fields): VoiceConfig | null {
  if (fields.accountSid && !/^AC[0-9a-f]{32}$/i.test(fields.accountSid)) throw new VoiceSettingsError("Enter a valid Account SID starting with AC.");
  if (fields.keySid && !/^SK[0-9a-f]{32}$/i.test(fields.keySid)) throw new VoiceSettingsError("Enter a valid API Key SID starting with SK.");
  if (fields.appSid && !/^AP[0-9a-f]{32}$/i.test(fields.appSid)) throw new VoiceSettingsError("Enter a valid TwiML App SID starting with AP.");
  const from = phoneNumber(fields.from);
  if (fields.from && !from) throw new VoiceSettingsError("Enter your voice-capable Twilio phone number.");
  const origin = twilioWebhookOrigin(fields.origin);
  if (fields.origin && !origin) throw new VoiceSettingsError("Enter the public HTTPS webhook origin, without a path.");
  const entries = fields.destinations ? fields.destinations.split(",").map(phoneNumber) : [];
  if (!entries.every((number): number is string => number !== null && number !== from)) {
    throw new VoiceSettingsError("Enter one or more valid test numbers, separated by commas, distinct from the Twilio number.");
  }
  if (!fields.accountSid || !fields.authToken || !fields.keySid || !fields.keySecret ||
    !fields.appSid || !from || !origin) return null;
  return { ...fields, from, origin, destinations: new Set(entries) };
}

export function updateVoiceSettings(current: Fields, input: UnknownFields): Fields {
  const required = (key: keyof Fields) => {
    const value = input[key];
    if (typeof value !== "string") throw new VoiceSettingsError("Complete the Twilio settings form.");
    return value.trim();
  };
  const accountSid = required("accountSid");
  const keySid = required("keySid");
  return {
    accountSid,
    keySid,
    authToken: required("authToken") || (accountSid === current.accountSid ? current.authToken : ""),
    keySecret: required("keySecret") || (keySid === current.keySid && accountSid === current.accountSid ? current.keySecret : ""),
    appSid: required("appSid"),
    from: required("from"),
    origin: required("origin"),
    destinations: required("destinations"),
  };
}

export function publicVoiceSettings(fields: Fields, port: number, connectionReady: boolean, enabled: boolean): VoiceSettings {
  const { accountSid, keySid, appSid, from, origin, destinations } = fields;
  return {
    accountSid, keySid, appSid, from, origin, destinations, port, connectionReady, enabled,
    hasAuthToken: Boolean(fields.authToken),
    hasKeySecret: Boolean(fields.keySecret),
  };
}

export function localVoiceSettings(path: string, defaults: Fields) {
  let fields = defaults;
  try {
    chmodSync(path, 0o600);
    const stored = JSON.parse(readFileSync(path, "utf8"));
    fields = updateVoiceSettings(settingsFromEnv({}), stored);
    voiceConfig(fields);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw new VoiceSettingsError("The local Twilio settings file could not be loaded.");
    }
  }

  return {
    fields,
    save(next: Fields) {
      const temp = path + "." + randomUUID() + ".tmp";
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      writeFileSync(temp, JSON.stringify(next) + "\n", { mode: 0o600, flag: "wx" });
      try {
        renameSync(temp, path);
      } catch (error) {
        unlinkSync(temp);
        throw error;
      }
    },
  };
}
