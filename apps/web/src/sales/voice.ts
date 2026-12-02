export type VoiceLead = {
  listId: string;
  leadId: string;
  personId: string;
  name: string;
  number: string;
  policy: "unknown" | "allowed" | "restricted" | "prohibited";
};

export type VoiceSettings = {
  accountSid: string;
  keySid: string;
  appSid: string;
  from: string;
  origin: string;
  destinations: string;
  hasAuthToken: boolean;
  hasKeySecret: boolean;
  port: number;
  connectionReady: boolean;
  enabled: boolean;
};

export function twilioWebhookOrigin(value: string): string | null {
  try {
    const input = value.trim().replace(/\/$/, "");
    const url = new URL(input);
    return url.protocol === "https:" && url.origin === input ? url.origin : null;
  } catch {
    return null;
  }
}

export async function voiceRequest<T>(path: string, input?: object): Promise<T> {
  const response = await fetch("/api/voice" + path, input ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  } : undefined);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Voice service unavailable.");
  return data;
}

export const voiceOutcomes = {
  connected: "Connected",
  voicemail: "Voicemail",
  "no-answer": "No answer",
  busy: "Busy",
  "wrong-number": "Wrong number",
  "follow-up": "Follow-up needed",
} as const;

export type VoiceOutcome = keyof typeof voiceOutcomes;
export type VoiceStatus =
  | "preparing" | "dialing" | "ringing" | "connected" | "ended"
  | "no-answer" | "busy" | "canceled" | "failed" | "unconfirmed";

export type VoiceTracking = {
  path: { occurrenceId: string; label: string }[];
  stages: { id: string; label: string }[];
};

export type VoiceCall = {
  id: string;
  status: VoiceStatus;
  createdAt: string;
  outcome: VoiceOutcome | null;
  tracking: VoiceTracking;
};

export function phoneNumber(value: string): string | null {
  const input = value.trim();
  if (!/^[+\d\s().-]+$/.test(input)) return null;
  const compact = input.replace(/[\s().-]/g, "");
  const international = compact.startsWith("+")
    ? compact
    : compact.length === 10 ? "+1" + compact : "+" + compact;
  return /^\+[1-9]\d{7,14}$/.test(international) &&
    (compact.startsWith("+") || /^1?[2-9]\d{9}$/.test(compact))
    ? international : null;
}

export function voiceFinished(status: VoiceStatus): boolean {
  return ["ended", "no-answer", "busy", "canceled", "failed", "unconfirmed"].includes(status);
}
