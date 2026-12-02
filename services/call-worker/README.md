# Call worker

The [local Twilio pilot](../../docs/28-twilio-voice-pilot.md) implements outbound lifecycle ingestion and signature verification in the web app’s local server. Its webhook listener is separate from the browser workspace. This service remains the deployment boundary for future media, transcription, and governed ingestion.
