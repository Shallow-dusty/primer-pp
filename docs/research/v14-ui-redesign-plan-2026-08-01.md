# v14 UI/UX Redesign Plan — 2026-08-01

Status: historical visual handoff. See the [December refresh](2026-12-28-gemini/README.md)
for current scope, the 200px persistent panel decision, test updates and
integrated adapter changes. The implementation notes below describe the August snapshot.

This document supersedes nothing in the v13 plan; it consumes the v13 UI shell
(`src/ui/`) and records a full frontend audit, the v11→v13 visual regression
analysis, and the v14 work items with their implementation state.

Working-tree honesty (2026-08-01): W1–W4 exist as **uncommitted** edits and must
not be pushed until W8 updates the locked tests. W5 is only half-wired. W6–W8
are not started. `npm test` is still the v13 gate (264px / 44px / English
`Statistics` / `Sure?`).

## 1. Evidence base

- Code audit of `src/ui/**`, `src/native_ui_styles.js`, `src/constants.js`,
  feature views under `src/features/**`.
- Store screenshots `store-assets/screenshots/01–05` (v12-published visuals,
  still accurate for v13 shell).
- Historical comparison against commit `3f5e2a1` (v11.0, "UI polish") and
  `docs/research/v12-all-modules-injected.png` (v11-era panel in situ).

### 1.1 What v11→v13 actually changed visually

| Surface | v11 (3f5e2a1) | v13 (current) | Verdict |
| --- | --- | --- | --- |
| Panel width | 170px | 264px (+55%) | regression |
| Control height | content-sized (~24–32px) | `--panel-control-height: max(…, 44px)` everywhere | regression |
| Header / rows | 32px header, 11px rows, 5px padding | 48px header, 44px rows | regression |
| Accessibility | zero focus rings / aria / reduced-motion | full coverage | improvement |
| Native injection colors | forced panel dark theme + Google Sans | host-adaptive `--gem-sys-color--*` | improvement |
| UI surfaces | panel + settings + debug + dashboard | + onboarding, tour, queue, annotations, collections, archive, search | inconsistency multiplied |

The v11 panel was an *ambient widget*; v13 mechanically applied the mobile 44px
touch-target rule to a desktop floating console and inflated it. Meanwhile the
real readability debt (9px micro-fonts, monospace mixing) survived untouched.

### 1.2 Legacy debt carried verbatim from v11 (all confirmed in `3f5e2a1`)

1. `Sure?` / `Really?` reset-confirm strings never passed through `t()`
   (v11 `panel_ui.js:977` → v13 `src/ui/shell/panel_presenter.js:339`).
2. Hardcoded English shell labels: `Statistics`, `Today`, `Current Chat`,
   `Chats Created`, `Lifetime` in `renderStats`.
3. Panel hover `translateY(-2px)` — a `position:fixed` element chasing the
   cursor; flicker when the pointer straddles the edge.
4. Panel `z-index: 2147483647` with overlays at …645/…646 → panel paints over
   its own modals (visible in screenshot 03).
5. Micro-typography: 9px model badge / quota label / module desc / heatmap
   labels; 8px account badges; `monospace` mixed into quota + sub-info.
6. Cyber theme `--primer-text-sub: #008F11` on `#0a0a0a` = **4.65:1** — a
   marginal WCAG AA pass at best, unreadable at 9–12px (audit initially
   mis-estimated 2.6:1; measured value recorded here).
7. Tour tooltip hardcoded `background:#1a1a2e; color:#e0e0e0` — ignores all
   four themes (visible bottom-right in `v12-all-modules-injected.png`).
8. Heatmap is hover-only: 365 `<div>` cells, no keyboard reachability, no
   labels, 9px month labels.
9. Collection tree keyboard support incomplete: ArrowUp/Down/Home/End only;
   no ArrowLeft/Right collapse/expand per WAI-ARIA treeview.
10. Reset CTA stays enabled at zero count — a no-op button presented as the
    panel's primary action.
11. Modal width sprawl: 280 / 300 / 400 / 520 / 800px with no scale system.
12. Two toast systems (`gc-toast` bottom-center native, `primer-ui-toast`
    bottom-right in dialogs) with different defaults (2000ms vs 5000ms).

## 2. v14 design decisions

1. **Desktop density, not mobile.** The panel is a desktop floating console.
   `--panel-control-height: 36px` (from 44px); panel width 200px (from 264px;
   v11's 170px is too narrow for 12px labels + 36px targets). Dialogs keep
   44px controls — touch targets matter on centered modals, not on an
   ambient panel.
2. **Panels never outrank their own dialogs.** Panel z-index
   `2147483000` (aligns with `--primer-ui-z-portal`); the dialog portal keeps
   `2147483647`. Deterministic, no DOM-order dependence.
3. **9px is not a font size.** Floor is 10px for badges/labels, 11px for
   secondary text, 12px for rows. Numeric readouts use
   `font-variant-numeric: tabular-nums` instead of switching to `monospace`.
4. **Theme completeness or theme removal.** Every surface consumes theme
   vars; nothing hardcodes `#1a1a2e`-style literals. Cyber secondary text
   moves `#008F11 → #27c93f` (8.97:1, keeps the terminal-green hue).
5. **Hover is a enhancement, keyboard is a requirement.** Heatmap gains
   grid semantics + roving tabindex; treeview gains ArrowLeft/Right.
6. **Confirmations say what they do.** Reset confirm strings localized;
   zero-count reset disabled instead of clickable no-op.

## 3. Work items

### Uncommitted local edits (do not push until W8)

These diffs are in the working tree only. They are **not** on
`refactor/v13-modular-foundation`. Pushing them without W8 will fail `npm test`.

| # | Item | Files | Status |
| --- | --- | --- | --- |
| W1 | Panel 200px / control-height 36px / header 40px; remove hover float; z-index 2147483000 | `src/ui/shell/panel_styles.js` | uncommitted |
| W2 | Readability floor: badge/quota/desc/heatmap labels ≥10px; kill monospace mixing (tabular-nums) | `src/ui/shell/panel_styles.js` | uncommitted |
| W3 | Cyber `--primer-text-sub` `#008F11 → #27c93f` | `src/constants.js` | uncommitted |
| W4 | Localize `Sure?`/`Really?`/stats labels; disable reset at zero count (keeps label, not "View Only") | `src/ui/shell/panel_presenter.js` | uncommitted |
| W5 | Tour tooltip uses theme CSS vars and accepts an `applyTheme` option | `src/ui/shell/tour_controller.js` | uncommitted, incomplete |

W5 is not finished: `src/guided_tour.js` still constructs `createTourController`
without passing `applyTheme`, so the tooltip will not receive `Core.applyTheme`.
Do not wire that in this docs-only pass.

### Not started (next implementation pass)

| # | Item | Files |
| --- | --- | --- |
| W5 remainder | Pass `applyTheme` from `src/guided_tour.js` into `createTourController` | `src/guided_tour.js` |
| W6 | Heatmap: `role=grid/row/gridcell`, per-cell `aria-label`, roving tabindex, Arrow/Home/End nav, focus shows tooltip | `src/ui/shell/dashboard_controller.js` |
| W7 | Collection tree ArrowLeft/Right collapse/expand/parent-focus | `src/features/collections/collection_tree_view.js` |
| W8 | Update locked assertions (264px/44px/settings-trigger/`Statistics`/`Sure?`) and add coverage for W4/W6/W7 **in the same commit as the matching source** | `tests/panel_semantics.test.js`, `tests/app_smoke.test.js`, `tests/panel_shell_behavior.test.js`, `tests/panel_facades_behavior.test.js`, `tests/panel_coverage_branches.test.js`, `tests/collections_integration.test.js` |

### Backlog (later passes, not started)

- B1 | Information hierarchy: demote Reset from primary CTA (ghost/danger
  zone), surface quota state as the hero. Requires UX decision.
- B2 | Toast unification: single region, single duration policy (≥4000ms or
  hover-pause), pick one position. Touches `native_ui.js` + `components.js`.
- B3 | Modal width scale (sm 320 / md 480 / lg 720) replacing 280–800 sprawl.
- B4 | `primer-ui-*` token coverage for legacy modal CSS (settings, debug,
  dashboard, onboarding) — finish the dual-track merge.
- B5 | Panel keyboard move (arrows on header with modifier) + edge snapping.
- B6 | Radius/shadow normalization to 8/12/16 scale.
- B7 | `user-select:none` scoping review on the panel (blocks copy of
  stats/IDs).

## 4. Invariants and risks

- **Coverage gate.** `npm test` enforces 100% per-file. Every new branch in
  W4/W6/W7 must ship with tests in the same pass. That pairing has not happened
  yet.
- **Locked assertions still describe v13.** `tests/panel_semantics.test.js`
  pins 264px and `--panel-control-height: max(..., 44px)`.
  `tests/app_smoke.test.js` pins `.panel-settings-trigger` at 44px.
  `tests/panel_shell_behavior.test.js` and `tests/panel_facades_behavior.test.js`
  still expect English `Statistics` and `Sure?`. Leave those guards in place;
  retarget them in W8 rather than deleting them.
- **Do not push W1–W5 without W8.** The uncommitted shell edits will fail the
  current lockfiles. Keep them dirty until a later implementation round.
- **Build budgets.** 835,000 raw / 245,000 gzip per artifact; W1–W7 are
  CSS-string and small logic deltas, expected delta < 1KB once they land.
- **No Gemini selector changes.** Zero adapter surface is in scope; v13 live
  evidence stays valid.
- **Rollback.** Each W item should land as an isolated diff so `git revert`
  stays per-commit.

## 5. Verification checklist

- [ ] `npm run test:fast` green **with** the uncommitted UI diffs (blocked on W8)
- [ ] `npm test` coverage gate green **with** the uncommitted UI diffs (blocked on W8)
- [ ] `npm run build` dual artifacts within budgets (not run for this docs-only commit)
- [ ] Live visual pass on Gemini (panel density, dialog stacking, cyber theme,
  heatmap keyboard, tree arrows) — owner: next session with browser access
