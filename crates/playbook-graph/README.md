# Playbook graph adapter

This crate/package is the sole boundary around `universal-weave`/`IndependentWeave`.

Implement `PlaybookGraph` against the portable schema and test: 40-node DAGs, converging branches, shared nodes, cycle/missing-reference detection, unreachable mandatory items, stable export round trips, pinned snapshot immutability, and crate-upgrade compatibility. Application eligibility/detection policy does not belong in crate-private topology.
