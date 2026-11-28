# Contracts package

Generate runtime validators and language types from `../../schemas/`. Do not hand-maintain duplicate public types in services.

The implementation must add commands that:

1. validate every schema and fixture;
2. generate deterministic types;
3. fail CI when generated output differs;
4. run backward-compatibility fixtures for supported schema versions.

Technology choice is open until ADR-0006; keep schemas independent of it.
