# BC business cold-calling review

## First rollout under consideration

One rep would use Weave and Twilio Programmable Voice to place individual B2B sales calls to verified British Columbia business lines. Each call would start with an explicit click. The proposed workflow uses manual playbook tracking and outcomes. Predictive dialing, prerecorded messages, recording, transcription, and live suggestions are outside this rollout. The Australian test destination was for connectivity testing. Review any other market before adding it.

The current app is a local pilot for consenting test contacts. It uses a server-side test-number allowlist, signed Twilio webhooks, and a local journal. The call request includes contact policy supplied by the browser. Weave has yet to implement authoritative contact eligibility, cross-list suppression, or calling-hour enforcement. See the [pilot setup and verification steps](28-twilio-voice-pilot.md).

## Options under consideration

| Option | Status |
|---|---|
| Keep Twilio for consenting internal calls | Use the current pilot for connectivity, caller ID, two-way audio, outcomes, and manual tracking. |
| Use Twilio for manual BC B2B cold calls | Pending written confirmation for this campaign and completion of the checks below. |
| Evaluate another voice provider if Twilio declines the use case | Require explicit support for the proposed campaign and a reachable caller ID. Compare provider terms, costs, callback handling, status reconciliation, and data handling. The original Asterisk, OpenDialer, and VICIdial candidates can be revisited if self-managed telephony is warranted. The carrier and calling-rule checks apply regardless of the dialer stack. |

## Checks before first-contact calls

| Check | Evidence required |
|---|---|
| Provider permission | Obtain a written answer from Twilio on one human rep calling verified BC business lines without prior opt-in. Confirm account and carrier terms, consent, registry screening, volume and unanswered-call expectations, identification, and opt-out obligations. The Help Center says unsolicited calls are prohibited. The Voice Services Policy sets telemarketing conditions. The exact workflow remains unconfirmed. [Twilio Help Center](https://help.twilio.com/articles/223180188-Is-there-anything-that-I-cannot-do-with-Twilio-Voice-) · [Voice Services Policy](https://www.twilio.com/en-us/legal/service-country-specific-terms/voice-sip) |
| Number and campaign eligibility | Confirm the legal scope and registration for the calling organization. CRTC guidance exempts business-to-business calls from Part II of the National DNCL rules and still requires registration and compliance with the Telemarketing Rules. Record how each line was verified as a business line. Hold personal, mixed-use, and unverified lines for review of the applicable consent, subscription, and screening requirements. Treat a published number as contact provenance. [CRTC B2B guidance](https://crtc.gc.ca/eng/phone/telemarketing/biz.htm) · [CRTC rules](https://crtc.gc.ca/eng/trules-reglest.htm) |
| Suppression, hours, and caller identity | Maintain an internal do-not-call list and honour requests during the call. Before dialing, enforce current eligibility, number-level suppression across imports and campaigns for the same calling organization, and local calling hours. Verify caller ID and a staffed return number. Review the opening script and the opt-out and complaint procedures. [CRTC rules](https://crtc.gc.ca/eng/trules-reglest.htm) |
| Lead and call metadata | Confirm the applicability of BC PIPA and federal privacy rules to the actual data flows. Document permitted lead sources, purpose, access, retention, deletion, and provider processing and transfers. Review the treatment of personal numbers, call outcomes, and other metadata linked to an individual. Verify access, correction, and deletion procedures where applicable. [BC privacy regulator](https://www.oipc.bc.ca/for-private-organizations/) · [Federal privacy regulator](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/) |
| Operational acceptance | Test one eligible contact from the saved sales workspace through dial, live stage tracking, and outcome. Test blocks for unknown eligibility, an opt-out from another list, and out-of-hours calls. On consenting test lines, verify two-way audio, caller ID, a return call, and reconciliation after a missed terminal carrier event. Before shared rollout, verify operator access, a stable webhook, spend monitoring, and the ability to pause outbound calls. |

The launch decision remains open. Record the provider response, owner, and evidence for each check before enabling first-contact calling. A successful dial and a working webhook verify connectivity.
