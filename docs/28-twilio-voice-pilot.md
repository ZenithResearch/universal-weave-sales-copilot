# Twilio browser calling pilot

Use this setup for consenting test contacts. See the [BC cold-calling review](29-bc-cold-calling-review.md) for the proposed first-contact workflow and pending launch checks.

A rep imports an internal test contact into the Sales list, selects the contact, and opens **Call lead**. The live workspace asks the rep to confirm permission and click **Call**. It shows the called phone’s status as Twilio reports it and offers **Hang up** and **Save outcome**. Reimport the same list with the same filename and lead IDs to reopen its call history. A call whose browser leg ended before a carrier callback is labelled unconfirmed. A connected phone leg can be a person or voicemail, so the rep supplies the outcome.

When the phone leg shows **Connected**, use **Playbook tracking** to mark each stage you reach in the test call. The pilot playbook has Opening, Conversation, Follow-up, and Wrap-up stages. Each mark goes into the call journal, and the saved path remains visible after hang-up and in call history. The stage controls never use the audio.

## Twilio setup

1. Use a Twilio project approved for the pilot and a voice-capable Twilio number. Create a standard API key and a TwiML App in the same Twilio account and region. This pilot uses the SDK’s default US1 region. Enable the intended destinations under Voice Geographic Permissions. Confirm the account can bridge browser calls to the phone network before testing. [Twilio browser quickstart](https://www.twilio.com/docs/voice/sdks/javascript/get-started) · [Voice Geographic Permissions](https://www.twilio.com/docs/voice/api/dialing-permissions)
2. Start Weave with `pnpm dev` and open **Twilio settings** in the sidebar. Enter the Account SID and Auth Token, API Key SID and Secret, TwiML App SID, and Twilio phone number. Add the numbers of consenting testers to **Test destination numbers**. A tester’s number and the Twilio number must be different.
3. Point an HTTPS tunnel at the separate webhook listener at `http://127.0.0.1:4184`. Paste the public origin into **Public HTTPS webhook origin**. Use **Copy URL** to copy the Voice Request URL into the TwiML App and select POST. Save the Weave settings. The new settings take effect immediately.
4. Use **Test connection** to verify both credentials, the voice-capable number, and the signed webhook without placing a call. This check needs no test destination. It leaves browser audio and carrier delivery for live acceptance.
5. Import a short CSV with `full_name,phone,contact_policy,lead_id,person_id` headers and the test contact’s values. Keep the file local. Allow microphone access, call the contact, verify caller ID and two-way audio, then hang up and save an outcome. Refresh and reimport the test CSV to check history.
6. If a rep or teammate has a separate line for callbacks, configure the Twilio number’s incoming Voice URL to a Twilio-hosted TwiML Bin that forwards to that consenting line with `record="do-not-record"`. Test by calling the Twilio number from a second line. This setup is optional for outbound browser calling. Browser answering and callback history in Weave remain future work. [Twilio call forwarding](https://help.twilio.com/articles/223179908-Setting-Up-Call-Forwarding)

## Local data and acceptance

Weave stores settings in the Git-ignored `data/private/twilio-settings.json` with owner-only file permissions. It returns a saved indicator for each secret and never returns either saved secret to the settings screen. Blank secrets keep their saved values when the account and key stay the same. A complete local setup enables the dialer, and the first call verifies provider credentials, webhook routing, caller ID, and audio. The environment variables in `.env.example` can still supply defaults until settings are saved in the app.

The application serves the rep from loopback, checks same-origin writes, issues a short-lived outbound token, and pins the allowed destination server-side to a single browser call. The public listener handles two Twilio routes and validates signatures against the configured HTTPS URL. The outbound destination is selected on the server. Carrier status is tied to the outbound phone leg, deduplicated by call SID and sequence, and projected in source order. The SDK carries call audio independently of history, outcomes, and Loom guidance.

The Git-ignored `data/private/voice-calls.sqlite` stores a hashed local lead reference, an immutable minimal lead snapshot and pilot playbook, call timestamps, provider IDs used for reconciliation, manually marked playbook stages, and user-selected outcomes. Voice uses audio to carry the call. Recording and transcription are disabled, and names, full contact lists, and audio are omitted from the journal. Twilio maintains its own account call records. Use the loopback workspace for the internal pilot. Shared deployment requires the product’s identity and call-data governance.

Run `pnpm --filter @sales-copilot/web test` for signed webhook simulation, rejection of tampered routing and out-of-scope destinations, duplicate/reordered progress, pinned stage paths, and idempotent stage and outcome writes. Complete live acceptance with the two-way audio, caller ID, and optional callback checks above.

Traceability covers the lifecycle portion of US-004, manual navigation in US-008, FR-005/007/009/011/018/019, NFR-001/003/007/008/011/012 and EC-001/005/007. Live media capture, transcription, guidance latency, and partner release gates remain open.
