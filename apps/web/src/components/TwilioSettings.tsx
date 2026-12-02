import { useEffect, useState, type FormEvent } from "react";
import { phoneNumber, twilioWebhookOrigin, voiceRequest, type VoiceLead, type VoiceSettings } from "../sales/voice";

export function TwilioSettings({ callActive, onOpenVoice }: {
  callActive: boolean;
  onOpenVoice: (lead: VoiceLead) => void;
}) {
  const [settings, setSettings] = useState<VoiceSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [selectedDestination, setSelectedDestination] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let current = true;
    void voiceRequest<VoiceSettings>("/settings").then(
      (value) => { if (current) setSettings(value); },
      () => { if (current) setError("Weave couldn’t load the local Twilio settings."); },
    );
    return () => { current = false; };
  }, []);

  function edit(field: "accountSid" | "keySid" | "appSid" | "from" | "origin" | "destinations", value: string) {
    setSettings((current) => current && { ...current, [field]: value });
    setMessage("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings || saving || checking || callActive) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { accountSid, keySid, appSid, from, origin, destinations } = settings;
      const result = await voiceRequest<VoiceSettings>("/settings", {
        accountSid, keySid, appSid, from, origin, destinations,
        authToken: data.get("authToken"), keySecret: data.get("keySecret"),
      });
      form.reset();
      setSettings(result);
      setDirty(false);
      setMessage(result.connectionReady
        ? "Settings saved. You can test the connection."
        : "Settings saved. Finish configuring Twilio to test the connection.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Weave couldn’t save your Twilio settings.");
    } finally {
      setSaving(false);
    }
  }

  async function checkConnection() {
    if (!settings?.connectionReady || dirty || saving || checking) return;
    setChecking(true);
    setError("");
    setMessage("");
    try {
      await voiceRequest<{ ok: true }>("/settings/check", {});
      setMessage("Connection verified. Credentials, caller ID, and signed webhook passed. No call was placed.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Weave couldn’t verify the Twilio connection.");
    } finally {
      setChecking(false);
    }
  }

  const destinations = [...new Set((settings?.destinations ?? "").split(",").flatMap((entry) => {
    const number = phoneNumber(entry);
    return number ? [number] : [];
  }))];
  const testNumber = destinations.includes(selectedDestination) ? selectedDestination : destinations[0];

  function openTestDialer() {
    if (!testNumber || !settings?.enabled || dirty || callActive || saving || checking) return;
    onOpenVoice({
      listId: "weave-voice-test",
      leadId: testNumber,
      personId: testNumber,
      name: "Test destination",
      number: testNumber,
      policy: "unknown",
    });
  }

  const origin = settings && twilioWebhookOrigin(settings.origin);
  const callbackUrl = origin ? origin + "/twilio/voice" : null;

  async function copyCallback() {
    if (!callbackUrl) return;
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setMessage("Voice Request URL copied.");
    } catch {
      setMessage("Select and copy the Voice Request URL from the field.");
    }
  }

  return (
    <main className="workspace voice-settings">
      <header className="live-command-bar">
        <div className="live-call-identity">
          <h1>Twilio settings</h1>
          <p>Connect a voice-capable Twilio number to Weave Sales.</p>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {!settings && !error && <p role="status">Loading settings…</p>}
      {settings && (
        <form onSubmit={(event) => void save(event)}
          onChange={() => { setDirty(true); setMessage(""); }} autoComplete="off">
          <fieldset disabled={saving || checking || callActive} className="voice-panel">
            <legend>Account credentials</legend>
            <p>Use a Standard US1 key and the Auth Token from the same Twilio account.</p>
            <div className="voice-fields">
              <label>Account SID
                <input value={settings.accountSid} placeholder="AC…" spellCheck={false}
                  onChange={(event) => edit("accountSid", event.target.value)} />
              </label>
              <label>Account Auth Token
                <input name="authToken" type="password" autoComplete="new-password"
                  placeholder={settings.hasAuthToken ? "Saved · leave blank to keep" : undefined} />
              </label>
              <label>API Key SID
                <input value={settings.keySid} placeholder="SK…" spellCheck={false}
                  onChange={(event) => edit("keySid", event.target.value)} />
              </label>
              <label>API Key Secret
                <input name="keySecret" type="password" autoComplete="new-password"
                  placeholder={settings.hasKeySecret ? "Saved · leave blank to keep" : undefined} />
              </label>
            </div>
          </fieldset>
          <fieldset disabled={saving || checking || callActive} className="voice-panel">
            <legend>Call routing</legend>
            <div className="voice-fields">
              <label>Twilio phone number
                <input type="tel" value={settings.from} placeholder="+1…"
                  onChange={(event) => edit("from", event.target.value)} />
              </label>
              <label>TwiML App SID
                <input value={settings.appSid} placeholder="AP…" spellCheck={false}
                  onChange={(event) => edit("appSid", event.target.value)} />
              </label>
              <label className="voice-field-wide">Test destination numbers
                <input type="text" inputMode="tel" value={settings.destinations}
                  aria-describedby="voice-destination-hint" placeholder="+1…"
                  onChange={(event) => edit("destinations", event.target.value)} />
                <small id="voice-destination-hint">Use commas to separate numbers. Weave only dials numbers on this list.</small>
              </label>
              <label className="voice-field-wide">Public HTTPS webhook origin
                <input type="url" value={settings.origin} placeholder="https://…"
                  aria-describedby="voice-origin-hint" spellCheck={false}
                  onChange={(event) => edit("origin", event.target.value)} />
                <small id="voice-origin-hint">Enter the HTTPS tunnel URL for the local webhook listener on port {settings.port}.</small>
              </label>
              {callbackUrl && (
                <div className="voice-field-wide voice-callback">
                  <label>Voice Request URL
                    <input readOnly value={callbackUrl} aria-describedby="voice-callback-hint" />
                    <small id="voice-callback-hint">Paste this into the TwiML App’s Voice Request URL and select POST.</small>
                  </label>
                  <button type="button" className="button button--quiet" onClick={() => void copyCallback()}>Copy URL</button>
                </div>
              )}
            </div>
          </fieldset>
          {callActive && <p role="status">End your call before changing Twilio settings.</p>}
          <div className="voice-settings-actions">
            <button className="button button--primary" disabled={saving || checking || callActive}>
              {saving ? "Saving…" : "Save Twilio settings"}
            </button>
            <button type="button" className="button button--quiet" onClick={() => void checkConnection()}
              disabled={!settings.connectionReady || dirty || saving || checking}>
              {checking ? "Checking…" : "Test connection"}
            </button>
            {settings.enabled && testNumber && (
              <>
                {destinations.length > 1 && (
                  <label>
                    Test destination{" "}
                    <select value={testNumber} onChange={(event) => setSelectedDestination(event.target.value)}>
                      {destinations.map((number) => <option key={number}>{number}</option>)}
                    </select>
                  </label>
                )}
                <button type="button" className="button button--quiet" onClick={openTestDialer}
                  disabled={dirty || saving || checking || callActive}>
                  Open test dialer
                </button>
              </>
            )}
            <p role="status">{message || (settings.enabled
              ? "Calling available"
              : settings.connectionReady
                ? "Add a test destination to enable calling."
                : "Finish configuring Twilio to enable calling.")}</p>
          </div>
        </form>
      )}
    </main>
  );
}
