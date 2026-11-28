# Research basis

The MVP is built on these working theses. They are implementation constraints until field evidence or an ADR changes them.

1. A sales script becomes executable when each conversational move is a reusable node and evidence selects among allowed paths.
2. IndependentWeave fits the playbook document/graph layer; it does not provide dialler capture, transcript normalization, inference, UI, governance, or analytics.
3. A provider adapter must normalize call lifecycle and speaker tracks before transcript reaches state detection.
4. Interim transcript is unstable and should drive reversible hints; final segments or humans drive committed state.
5. Optimization needs node/transition eligibility, exposure, use, correction, and outcome attribution—not only whole-script win rates.
6. The live copilot recommends and explains; the SDR remains the final reasoner and path owner.
7. Recording disclosure must cover transcription, guidance, coaching/optimization, retention, and relevant processors for the applicable context.
8. Lead metadata can affect trajectory only when typed, governed, snapshotted, and evaluated through explicit rules.

Validate these theses through golden calls, observed rep behavior, capability spikes, telemetry, expert review, and downstream outcome evidence.
