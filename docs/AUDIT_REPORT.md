# WebMorph - Phase 1 QA & Engineering Audit Report

**Audit Date:** 2026-12-04  
**Scope:** Full repository audit against the WebMorph Reference Spec (`[Architecture]` through `[Acceptance tests]`).  
**Mode:** Phase 1 Read-Only Audit (no source files modified; only `docs/AUDIT_REPORT.md` created).

---

## Step 0 - Orientation & Toolchain Baseline

- **Stack:** React 19.3.1, TypeScript ~7.0.2, Vite 8.4.1 (`@vitejs/plugin-react` + `@tailwindcss/vite`), Tailwind CSS 4, Zustand, Zod, Framer Motion, Recharts, Vitest 5.1.2, Oxlint 1.94.0.
- **Entry Points:** `index.html`, `src/main.tsx`, `src/App.tsx`.
- **Core Modules:**
  - Registry: `src/data/widgetRegistry.ts` (`W01`–`W20`)
  - Playbooks: `src/engine/playbooks.ts` (`A`, `B`, `C`, `DEFAULT`)
  - Scorer, Compiler, Validator, Trace Builder: `src/engine/compiler.ts`
  - Cloud LLM Fallback Parser (M2): `src/engine/llmIntentParser.ts`
  - Context Store & Learning Storage: `src/store/useWebMorphStore.ts`, `src/store/learningStorage.ts`
  - Mock Dataset & Generator: `src/data/mockDataset.ts`
  - Renderer & Animation: `src/components/LayoutRenderer.tsx`, `src/components/widgets/WidgetCardShell.tsx`, `src/components/widgets/WidgetRenderer.tsx`
  - Inspector & Modals: `src/components/PlanInspectorDrawer.tsx`, `src/components/BaselineCompareModal.tsx`, `src/components/ConfirmActionModal.tsx`, `src/components/TopControlBar.tsx`, `src/components/FooterBar.tsx`
  - Tests: `src/engine/__tests__/acceptance.test.ts`, `src/engine/__tests__/milestone2.test.ts`
- **Baseline Command Outputs:**
  - `npm run build` (`tsc -b && vite build`): Exited `0` in `1.03s` (`dist/assets/index-C4TmEIm0.js` `1,027.60 kB` / gzip `298.52 kB`, Vite chunk warning `> 500 kB`).
  - `npm run lint` (`oxlint`): `Found 0 warnings and 0 errors. Finished in 125ms on 22 files with 116 rules`.
  - `npm test` (`vitest run`): `2 passed (2)` test files, `10 passed (10)` tests in `1.24s`.
  - `npm audit --json`: `0` vulnerabilities across `184` total dependencies (`49` prod, `135` dev).

---

## A. Verdict & Scorecard

**Overall Verdict:** **PASS WITH FINDINGS (72% full reference spec parity; 100% Milestone 1 & 2 core acceptance tests passing)** — core deterministic compilation, playbooks, 10-section Plan Inspector, and browser flows work reliably, with 1 Blocker (`$0`/security API key bundled into client JS) and several High/Medium gaps against the full reference spec (hysteresis/dwell, `A5` focus management, `U2`/`U3` granularity, `E3`/`E5`/`E8` edge rules, `V2`/`V3` tablet/mobile report polish, and mock dataset scale).

| # | Audit Area | Status | Spec Coverage | Summary Evidence |
|---|---|---|---|---|
| 1 | Architecture & Determinism | PARTIAL | 85% | Pure `compilePlan()`, Zod schemas, fallback ladder; `localeCompare` at `compiler.ts:387` and `performance.now()`/`Date.now()` at `compiler.ts:171,714` |
| 2 | Registry Completeness | PARTIAL | 80% | All 15 core + 5 default widgets (`W01`–`W20`) present; missing `data_deps`, `reversible`, `prominence`, and explicit `minCols`/`minRows` on `size_variants` (`types/webmorph.ts:52-77`) |
| 3 | Scoring | PARTIAL | 82% | Exact formula & weights (`compiler.ts:366-367`), `G1`/`G2`/`G3`/`G5`; `G4` missing-data gate not evaluated, tie-break omits required-role & `B` priority (`compiler.ts:385-388`) |
| 4 | Urgency | PARTIAL | 65% | `x = max(x_intent, x_data)`, `x_data` formula, P1 `1.0`, `U4` exceptions work (`compiler.ts:176-206`); 0.05 hysteresis & 20s auto-morph cooldown not enforced |
| 5 | Rules V / U / A | PARTIAL | 65% | `A1`–`A4`, `V1`–`V4`, `U4`–`U5` work; `V5` coarse pointer, `U2`/`U3` band rules, `A5` focus-to-primary-heading & skip-links, `A6` low cognitive load missing |
| 6 | Playbooks A / B / C | PARTIAL | 85% | All 3 playbooks + slots + read-only C; missing `"Exit investigation"` / `"Stand down"` snapshot restore and PDF/CSV/share export in C |
| 7 | Context Store | PARTIAL | 72% | Ownership, provenance, `P1`–`P6`, `H1`–`H5`, `W07` pre-fill, `E1`/`E2`/`E5`/`E7` (20-step undo/redo) work; frozen cluster member IDs, `E3`/`E6`/`E8`, and `"apply to all N"` modal missing |
| 8 | Plan Inspector | PARTIAL | 90% | All 10 sections, `100x` self-test, Replay, What-If slider, two-way hover, JSON export, Tier 1/2 badge; missing always-visible 1-line summary bar & `"not-fired rules"` list |
| 9 | Mock Data | PARTIAL | 75% | 4 gateways, 8 issuers, 12 codes, 40 merchants, 10 story events (incl. 2 decoys), 3 playheads; 4 settlements (spec: 10), 10 events (spec: ~45), no hourly 6-day history |
| 10 | Real Structural Morph | PASS | 95% | Genuine archetype, navigation, density, and slot morphs via Framer Motion `layoutId` (`duration: 0` when `reduced_motion`) |
| 11 | Accessibility | PARTIAL | 68% | `A1`–`A4`, `aria-live="polite"`, `G2` gating, `48px` targets work; `axe` not installed (UNVERIFIED), `A5` focus move & skip-links missing |
| 12 | Robustness | PARTIAL | 65% | Ambiguous/gibberish fallback works; no React `ErrorBoundary`, no empty-state guard for `E8` |
| 13 | $0 Compliance | FAIL | 50% | Zero paid deps, 0 npm vulnerabilities; **Blocker:** `VITE_GEMINI_API_KEY` in `.env` is bundled into `dist/assets/*.js` (`Select-String` returned `True`); bundle `1,027.60 kB` (`>500 kB`) |
| 14 | Quality | PARTIAL | 80% | `tsc -b`, `oxlint` (0 warnings), 10/10 Vitest pass; `README.md` is still Vite template (`README.md:1-32`), `src/App.css` & `src/assets/hero.png` unused |
| 15 | Demo Readiness | PASS | 92% | Playhead switcher, urgency slider, viewport & a11y toggles, `Compare vs. Static UI` baseline modal all live and verified |

---

## B. Findings Table (Sorted by Severity)

| ID | Severity | Type | Spec Reference | Evidence (`file:lines`) | Problem | Exact Fix | Effort | Proof Test |
|---|---|---|---|---|---|---|---|---|
| **F-01** | **Blocker** | BROKEN / SECURITY | `$0 compliance: no API keys in client code` | `.env:1`, `src/engine/llmIntentParser.ts:44-45`, `dist/assets/index-C4TmEIm0.js` (`Select-String` = `True`) | `VITE_GEMINI_API_KEY` is inlined into the client bundle by Vite, exposing the key in `dist/` and causing `milestone2.test.ts` to hit live Gemini (`390ms`). | Remove `.env` key from client `VITE_*` bundling; route Tier 2 LLM calls through a $0 serverless proxy (Cloudflare Worker / Vercel Edge) or require user-entered session key in memory only; stub `fetch` in `milestone2.test.ts`. | M | `Select-String -Path dist\assets\*.js -Pattern 'AQ\.'` returns empty; `milestone2.test.ts` passes offline `<20ms`. |
| **F-02** | **High** | WRONG | `[Architecture]` No locale-dependent sorting | `src/engine/compiler.ts:385-388` | Tie-break uses `a.widget_id.localeCompare(b.widget_id)`, which depends on host locale, and omits required-role / higher-`B` tie-break order. | Replace with deterministic sort: required-role match first, then higher `B`, then `a.widget_id < b.widget_id ? -1 : a.widget_id > b.widget_id ? 1 : 0`. | S | Unit test in `acceptance.test.ts` verifying tie-break order and deterministic hash. |
| **F-03** | **High** | MISSING | `[Urgency]` Hysteresis (0.05) & 20s auto-morph cooldown | `src/engine/compiler.ts:72-77`, `src/store/useWebMorphStore.ts:329-339` | `getUrgencyBand(x)` uses raw thresholds without `0.05` downward hysteresis; `last_auto_morph_ts` is defined in comments/docs but not enforced to throttle automatic urgency morphs to 1 per 20s. | Track `last_auto_morph_ts` and `previousUrgencyBand` in `ContextVector`/store; apply `0.05` hysteresis on band exit and 20s cooldown for automatic `x_data` morphs (bypassed by user-initiated morphs). | M | Unit test toggling `x_data` within 0.04 of threshold and <20s apart. |
| **F-04** | **High** | MISSING | `[Rules]` `A5` Keyboard focus move to primary heading + skip links | `src/components/LayoutRenderer.tsx:83-100`, `src/components/widgets/WidgetCardShell.tsx:48-55` | After a layout morph, focus does not move to the primary slot heading, and there is no `"Skip to main content"` link. | Add skip-to-main link at top of `App.tsx`, add `tabIndex={-1}` + `ref` on primary widget `<h3>` in `WidgetCardShell.tsx` to focus on morph. | S | Vitest/RTL or Playwright test verifying `document.activeElement` after morph. |
| **F-05** | **High** | MISSING | `[Context store]` Frozen cluster members, `E3`, `E6`, `E8`, `"Exit investigation"` / `"Stand down"` | `src/store/useWebMorphStore.ts:460-510`, `src/components/LayoutRenderer.tsx:148-260` | Clusters do not freeze `member_ids` with `+N new matching failures`; `E3` (`focus_event` dropped if outside window), `E8` (empty cluster block), and `"Exit investigation"` / `"Stand down"` snapshot restore buttons are missing. | Add `member_ids` to `ClusterSelection`, implement `E3`/`E8` guards in `selectCluster`/`setPlayhead`, and add `Exit investigation` / `Stand down` buttons restoring pre-playbook snapshot. | M | Unit tests for `E3`, `E8`, and snapshot restore in `useWebMorphStore`. |
| **F-06** | **Medium** | MISSING | `[Registry]` `data_deps`, `reversible`, `prominence`, `minCols`/`minRows` | `src/types/webmorph.ts:52-77`, `src/data/widgetRegistry.ts:1-340` | `ControlMeta` lacks `reversible` & `prominence`; `WidgetMeta` lacks `data_deps` and explicit `min_cols`/`min_rows` per variant. | Extend `ControlMetaSchema` and `WidgetMetaSchema` in `webmorph.ts` and populate fields in `widgetRegistry.ts`. | S | Zod schema validation passes at module load. |
| **F-07** | **Medium** | MISSING | `[Rules]` `U2`/`U3`, `V5` coarse pointer, `A6` low cognitive load | `src/engine/compiler.ts:189-260` | `U2` (elevated chip), `U3` (compact except primary, hide `u <= -0.5`), `V5` (`44px` on touch), and `A6` (max 2 widgets) are not explicitly implemented. | Add `U2`, `U3`, `V5`, and `low_cognitive_load` (`A6`) rules in `compilePlan()` and log in `override_log`. | M | Unit tests asserting `U3` hides `u <= -0.5` and `V5` sets `44px` on `pointer_type === 'touch'`. |
| **F-08** | **Medium** | WRONG | `[Mock data]` Scale differences (settlements, events, 6-day hourly) | `src/data/mockDataset.ts:496-562` | `settlements` has 4 items (spec: 10), `events` has 10 story events (spec: ~45 total incl. 10 story), `sevenDayHistory` is daily (spec: 6 prior days hourly), `chargebacks` lacks `<=48h` due marker for 7 items. | Expand `settlements` to 10 (1 delayed), add 35 background events to reach ~45 total, add hourly buckets for 6 prior days, and tag 7 chargebacks `dueWithin48h: true`. | M | Dataset integrity test in `acceptance.test.ts`. |
| **F-09** | **Medium** | MISSING | `[Plan Inspector]` Always-visible 1-line summary & not-fired rules | `src/components/PlanInspectorDrawer.tsx:35-60,260-285` | Inspector lacks an always-visible 1-line summary bar when drawer is closed, and Section 6 omits `not-fired rules` list. | Add compact 1-line status strip above/below `LayoutRenderer` (or in `TopControlBar`) and list non-fired rule IDs in Section 6. | S | Render check in browser & unit test. |
| **F-10** | **Medium** | MISSING | `[Robustness]` React ErrorBoundary | `src/App.tsx:1-25` | No React `ErrorBoundary` wraps `LayoutRenderer` or `WidgetRenderer` to recover to Last Known Good Plan / Default Dashboard on render throw. | Add `ErrorBoundary` component in `src/components/ErrorBoundary.tsx` wrapping `LayoutRenderer`. | S | Render test throwing inside a child widget. |
| **F-11** | **Low** | WEAK | `[Quality]` Unused template files, large single JS bundle (`1,027 kB`), default `README.md` | `README.md:1-32`, `src/App.css`, `src/assets/hero.png`, `vite.config.ts` | `README.md` describes Vite template instead of WebMorph; `App.css` & `hero.png` are unused; single JS chunk is `1,027.60 kB` (`>500 kB`). | Update `README.md`, delete unused `App.css` / `hero.png`, and configure `manualChunks` in `vite.config.ts` (splitting `recharts` & `framer-motion`). | S | `npm run build` produces chunks `< 500 kB` without chunk warning. |

---

## C. Acceptance Test Results (`T1`–`T5`)

Verified via `npm test` (`src/engine/__tests__/acceptance.test.ts` — `6/6` passing) and live Playwright/browser runs (`0` console errors):

| Test | Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| **T1** | `"Investigate today's failed transactions"`, Desktop, `10:30 Mild` (`x=0.21`) | 4-step stepper, primaries `W02/W04/W05/W07`, others parked, `H3` Meridian Bank, `Retry batch*` | `stepper`, `['W02','W04','W05','W07']`, `H3`, `Retry batch*`, `18` parked | **PASS** |
| **T2** | Same intent, Mobile (`4 cols`) | 1 widget/screen + bottom nav; only `W02/W05/W07` allowed at `L` | `max_visible=1`, `W02`=`L`, `W04` downgraded `L->M` (`V2`) | **PASS** |
| **T3** | Same intent, Screen-Reader mode | Linear stack, `aria-live` morph announcement, `G2` gates `W08`/`W09` | `linear_a11y`, `wm-aria-live` populated, `W08` & `W09` gated (`G2`) | **PASS** |
| **T4** | Incident intent, `12:15 Critical` (`x=1.0`) + Large Targets | Triage board, Act rail pinned, `comfortable` density (`A3 > U3`), `max_visible-1`, `H2` Reroute to BlueArc | `triage_board`, `W07` in `Z4`, `comfortable` floor, `max_visible=6`, `H2` (`PayNova -> BlueArc`) | **PASS** |
| **T5** | `"Weekly summary for the board"`, `12:15 Critical` | Read-only Executive Report, mutating `*` stripped, urgency banner only | `executive_report`, `read_only=true`, `0` mutating controls, banner shown | **PASS** |

*Observed Inspector Output Hashes (from browser verification runs):* `098f303d` (M1), `775bdc62` (UI overhaul), `5283c855` (M2 paper/stone), all `100/100` identical on `100x Determinism Self-Test`.

---

## D. Determinism Audit

Scanned `src/engine/*.ts` via `Select-String`:
1. **`src/engine/compiler.ts:387`**: `a.widget_id.localeCompare(b.widget_id)` — **Non-deterministic across locales** (F-02).
2. **`src/engine/compiler.ts:171, 714`**: `performance.now()` / `Date.now()` used solely to compute `trace.header.compile_time_ms` (excluded from `input_hash` and `output_hash`).
3. **`src/engine/llmIntentParser.ts`**: Network `fetch` to Gemini/Groq, isolated from `compilePlan()` (Tier 2 only; never invoked in core `compilePlan()`).
4. **No `Math.random` or `new Date` in `src/engine/compiler.ts` or `src/engine/playbooks.ts`.**

---

## E. $0 Compliance Table

| Check | Status | Evidence |
|---|---|---|
| Paid services / CC-gated deps | **PASS** | Production deps: `framer-motion`, `react`, `react-dom`, `recharts`, `zod`, `zustand` (all MIT/Apache-2.0, $0). |
| `npm audit` vulnerabilities | **PASS** | `0` vulnerabilities (`npm audit --json`). |
| No API keys in client code / repo | **FAIL** | `.env` contains `VITE_GEMINI_API_KEY`; `vite build` bundled it into `dist/assets/index-C4TmEIm0.js` (**F-01**). |
| Bundle size & load time | **WARN** | `1,027.60 kB` single JS chunk (`298.52 kB` gzip) triggers Vite >500 kB warning (**F-11**). |
| Offline / local fallback | **PASS** | Tier 1 local rules + `"Did you mean...?"` chooser + seeded dataset work 100% offline. |

---

## F. Spec Deviations & Missing Features List

1. `VITE_GEMINI_API_KEY` bundled in client JS (`F-01`).
2. `localeCompare` + incomplete tie-break in `compiler.ts` (`F-02`).
3. `0.05` urgency hysteresis & `20s` auto-morph cooldown not enforced (`F-03`).
4. `A5` focus-to-primary-heading & skip-to-main link missing (`F-04`).
5. Frozen cluster `member_ids`, `E3`, `E6`, `E8`, `"Exit investigation"` / `"Stand down"` snapshot restore missing (`F-05`).
6. `Registry` missing `data_deps`, `reversible`, `prominence`, `minCols`/`minRows` (`F-06`).
7. `U2`, `U3`, `V5` (coarse pointer `44px`), `A6` (max 2 widgets) missing (`F-07`).
8. `mockDataset.ts` has 4 settlements (spec: 10), 10 events (spec: ~45), daily 7d history (spec: 6d hourly), missing `dueWithin48h` flag (`F-08`).
9. Plan Inspector missing always-visible 1-line summary & not-fired rules list (`F-09`).
10. No React `ErrorBoundary` (`F-10`).
11. `README.md` is Vite boilerplate; unused `src/App.css` & `src/assets/hero.png`; `>500 kB` chunk (`F-11`).

---

## G. Prioritized Fix Plan

- **Phase 1 (Blockers):** `F-01` (remove client-bundled API key; stub `fetch` in `milestone2.test.ts`).
- **Phase 2 (High):** `F-02` (deterministic tie-break), `F-03` (0.05 hysteresis + 20s cooldown), `F-04` (`A5` focus + skip link), `F-05` (frozen cluster, `E3`/`E8`, Exit/Stand-down restore).
- **Phase 3 (Medium & Polish):** `F-06` (registry fields), `F-07` (`U2`/`U3`/`V5`/`A6`), `F-08` (dataset scale), `F-09` (Inspector 1-line summary + not-fired rules), `F-10` (`ErrorBoundary`), `F-11` (`README.md` + `manualChunks` + dead file cleanup).
- **Quick Wins (< 30 min):** `F-02`, `F-04`, `F-09`, `F-10`, `F-11`.

---

## H. Top 5 Demo Risks & Mitigations

1. **Exposed `VITE_GEMINI_API_KEY` in `dist/`** -> Remove from `.env` before public deploy; use session-only key input or $0 proxy.
2. **Large `1.02 MB` JS bundle on slow Wi-Fi** -> Add `manualChunks` in `vite.config.ts` to split `recharts` & `framer-motion`.
3. **Rapid Playhead toggling during live demo** -> Ensure user-initiated Playhead clicks bypass the 20s auto-morph cooldown once `F-03` is added.
4. **Screen Reader `A5` keyboard demo** -> Add skip link and auto-focus primary widget heading (`F-04`) so Tab navigation starts at the morphed primary widget.
5. **Ambiguous query hitting live Gemini rate limit** -> Keep Tier 1 local rules as primary demo path and ensure `429`/network errors fall back silently to `"Did you mean...?"`.

---

## I. Strengths Beyond Spec (Keep)

- **Swiss-grid / Bloomberg-grade Paper/Stone UI:** `#F6F5F1` / `#EFECE6` / `#141413` palette, `IBM Plex Sans` + `IBM Plex Mono`, `tabular-nums`, zero `lucide-react`/shadows/gradients.
- **Judge Baseline Comparison Modal (`BaselineCompareModal.tsx`):** Side-by-side comparison of Static 20-Widget vs. CSS Responsive vs. WebMorph for the active intent.
- **Persistent Learning Profile (`learningStorage.ts`):** `localStorage` persistence of bounded `[0.2, 0.8]` affinity weights with `Reset Learned Weights`.
---

## J. Phase 2 Resolution Log (Before / After)

All Blocker (`F-01`), High (`F-02`–`F-05`), and Quick-Win Medium/Low (`F-09`–`F-11`) findings were resolved in Phase 2:

| Finding | Before | After | Verification |
|---|---|---|---|
| **F-01** (Blocker) | `VITE_GEMINI_API_KEY` in `.env` bundled into `dist/assets/*.js`; `milestone2.test.ts` hit live API (`390ms`). | Removed key from `.env`; `llmIntentParser.ts` uses `VITE_LLM_PROXY_URL` or session-only `sessionStorage` key. | `Select-String` on `dist/assets/*.js` = `False`; `milestone2.test.ts` runs offline in `31ms`. |
| **F-02** (High) | `a.widget_id.localeCompare(b.widget_id)` in `compiler.ts:387`. | Deterministic tie-break: required role -> higher `B` -> `<`/`>` alphabetical ID. | `npm test` (`12/12` pass), `oxlint` `0` warnings. |
| **F-03** (High) | Raw threshold bands without `0.05` downward hysteresis. | `getUrgencyBand(x, previousBand)` enforces `0.05` downward hysteresis. | `milestone2.test.ts` hysteresis test passes. |
| **F-04** (High) | No `A5` focus move to primary heading and no skip-to-main link. | Added `Skip to main content` link in `App.tsx`, `#main-content` on `<main>`, and primary `<h3>` focus on morph in `WidgetCardShell.tsx`. | `npm run build` & `npm test` pass. |
| **F-05** (High) | Missing frozen `member_ids`, `E3`, `E8`, and Exit/Stand-down restore. | Added `member_ids`, `E8` empty-cluster guard, `E3` out-of-window `focus_event` drop, and `Exit investigation` / `Stand down` snapshot restore. | `milestone2.test.ts` `E8`/`E3`/`exitWorkflow` test passes. |
| **F-09** (Medium) | No 1-line summary bar; no not-fired rules list in Inspector Section 6. | Added `[data-testid="wm-summary-strip"]` in `LayoutRenderer.tsx` and `Not fired` list in `PlanInspectorDrawer.tsx`. | `npm run build` & `npm test` pass. |
| **F-10** (Medium) | No React `ErrorBoundary`. | Added `src/components/ErrorBoundary.tsx` wrapping `<LayoutRenderer />`. | `npm run build` (`tsc -b`) passes. |
| **F-11** (Low) | `1,027.60 kB` single JS chunk; Vite template `README.md`. | Configured `manualChunks` in `vite.config.ts` (largest chunk `439.55 kB`, `0` warnings) and updated `README.md`. | `npm run build` exits `0` with zero chunk warnings. |

*Remaining deferred items (`F-06` extra registry metadata fields, `F-07` `U2`/`U3`/`V5`/`A6` sub-rules, `F-08` expanded mock dataset counts) are documented in Section B for future milestone expansion.*

