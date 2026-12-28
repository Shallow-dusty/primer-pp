# Documentation Index

This directory is intentionally small. Keep current operational facts here; move exploratory research into `docs/research/` only when it is still useful for release or product decisions.

## v13.1 · Desktop compatibility

- [Chrome 本地开发版](CHROME_DEV.md) covers the one-time setup, local updates, safety checks and recovery.
- [Ten-module checks](research/2026-12-28-gemini/README.md) cover the persistent 200px panel and the signed-in Gemini run.
- [Chrome screenshots](research/2026-12-28-gemini/chrome.md) compare the original and updated controls on the same page.
- [Reproduction steps](research/2026-12-28-gemini/evidence.md) include the build hashes, coverage gates and browser test scope.

## Project records and historical research

- `PROJECT_STATUS.md` — v13.1 repository state and the August snapshot, deterministic verification, structure, and remaining release gates.
- `ROADMAP.md` — completed v13 foundation, native-ownership boundary, and the remaining path to an authorized release.
- `audits/CURRENT_AUDIT_STATUS.md` — current security, resilience, UI/UX, and i18n audit state.
- `research/pre-launch-2026-04-18.md` — market, distribution, naming, and release-channel research.
- `research/market-ui-plan-2026-06-07.md` — historical competitor, Gemini UI, and v12.x planning snapshot.
- `research/v13-refactor-plan-2026-08-01.md` — v13 product boundary, August Gemini baseline, architecture, test strategy, migration gates, and auditable 90% task-coverage model.
- `research/v14-ui-redesign-plan-2026-08-01.md` — previous visual handoff. See the December desktop checks for current behavior.
- `research/v13-task-matrix-2026-08-01.md` — the 40 atomic release tasks, native/product boundaries, deterministic evidence owners, live scenario IDs, critical rows, and strict per-surface worksheet (38.5/40 task-equivalents, 96.25%, in August).
- `research/v13-live-scenarios-2026-08-01.md` — current-browser acceptance scenarios, safety constraints, bounded dedicated-account send/archive/delete evidence, cross-cutting visual/accessibility matrix, and remaining pending rows.
- `research/v13-competitor-evidence-2026-08-01.md` — dated primary Chrome Web Store evidence and the product decisions derived from current direct benchmarks.

## Root References

- `README.md` — public user/developer entry.
- `CHANGELOG.md` — release history.
- `CLAUDE.md` — agent/developer guidance for this repository.
- `store-assets/release-notes-v13.0.md` — candidate notes and incomplete release checklist; not a publication record.
