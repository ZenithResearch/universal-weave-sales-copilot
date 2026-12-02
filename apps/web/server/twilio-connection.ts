import twilio from "twilio";
import { VoiceSettingsError, type VoiceConfig } from "./twilio-settings.ts";

export async function verifyTwilioConnection(config: VoiceConfig, request = fetch) {
  const account = "https://api.twilio.com/2010-04-01/Accounts/" + config.accountSid;
  const webhook = config.origin + "/twilio/voice";

  async function lookup<T>(path: string, identity: string, secret: string, errorMessage: string): Promise<T> {
    const authorization = "Basic " + Buffer.from(identity + ":" + secret).toString("base64");
    const response = await request(account + path, {
      headers: { Authorization: authorization },
      redirect: "error",
      signal: AbortSignal.timeout(7000),
    }).catch(() => null);
    if (!response?.ok) throw new VoiceSettingsError(errorMessage);
    return response.json() as Promise<T>;
  }

  const [app, inventory] = await Promise.all([
    lookup<{ voice_url?: string; voice_method?: string }>(
      "/Applications/" + config.appSid + ".json", config.keySid, config.keySecret,
      "Twilio couldn’t verify the app. Check the API key and TwiML App SID in the same subaccount.",
    ),
    lookup<{ incoming_phone_numbers: { phone_number: string; capabilities?: { voice?: boolean } }[] }>(
      "/IncomingPhoneNumbers.json?PhoneNumber=" + encodeURIComponent(config.from), config.accountSid, config.authToken,
      "Twilio couldn’t verify the phone number. Check the Account SID and Auth Token.",
    ),
  ]);
  if (app.voice_url !== webhook || app.voice_method !== "POST") {
    throw new VoiceSettingsError("The TwiML App needs Weave’s Voice Request URL and HTTP POST.");
  }
  if (!inventory.incoming_phone_numbers.some((number) => number.phone_number === config.from && number.capabilities?.voice)) {
    throw new VoiceSettingsError("That voice-capable number wasn’t found in the configured Twilio account.");
  }

  // Without a WeaveCallId, the signed endpoint can only return Hangup.
  const params = { AccountSid: config.accountSid };
  const signature = twilio.getExpectedTwilioSignature(config.authToken, webhook, params);
  const response = await request(webhook, {
    method: "POST",
    headers: { "X-Twilio-Signature": signature },
    body: new URLSearchParams(params),
    redirect: "error",
    signal: AbortSignal.timeout(7000),
  }).catch(() => null);
  const xml = response?.ok ? await response.text().catch(() => "") : "";
  if (!/<Response>\s*<Hangup\s*\/>\s*<\/Response>/.test(xml)) {
    throw new VoiceSettingsError("Weave didn’t receive the expected signed webhook response. Check that the HTTPS tunnel reaches the webhook port.");
  }
}
