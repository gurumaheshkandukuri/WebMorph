# WebMorph Milestone 1: State Propagation, Trace & Mock Dataset

## 1. Cross-Step Investigation Context (Versioned Store)
- **Keys & Single Owners:**
  - `time_window` (Owner: `W01`/`W09`/`W05`, default: `Today 00:00 to now`)
  - `cluster` (Owner: `W02`, refined by `W03`, default: All failures in window)
  - `hypothesis` (Owner: `W04` user pin or auto-ranked)
  - `focus_event` (Owner: `W05`, default: `None`)
  - `resolution_draft` (Derived pure function from `cluster` + `hypothesis`)
- **Provenance Tags:** Every key carries `user`, `auto`, or `default`.
- **Propagation Rules (`P1`–`P6`):**
  - `P1`: `W02` selection filters `W03`; clicking a bar in `W03` adds a refinement chip (e.g., `+ Gateway = PayNova`) as a new immutable version.
  - `P2`: `W04` scopes attribution by gateway, issuer, error code, merchant, region, and release, then evaluates hypothesis rules (`H1`–`H5`).
  - `P3`: `W05` filters events to `[cluster_start - 60m, cluster_end + 15m]` matching affected entities/global events, marking top 3 as `"Suspected Trigger"`.
  - `P4`: `W06` highlights dominant gateway; `W09` overlays cluster window; `W14` ranks impacted merchants by failed value.
  - `P5`: `W07` pre-fills primary/secondary actions (never auto-executes).
  - `P6`: `W15` pre-fills status-note template.
- **Deterministic Hypothesis Rules (`H1`–`H5`):**
  - `H2` (Change-induced regression): `H1` conditions + deploy/config change on dominant entity within 15 min before failure onset.
  - `H1` (Gateway degradation): One gateway >= 70% of cluster failures, fail rate >= 3x baseline, p95 latency >= 3x baseline.
  - `H3` (Issuer-side outage): One issuer >= 40% of failures, fail rate >= 4x baseline, no gateway anomaly.
  - `H4` (Risk-rule over-blocking): `RISK_DECLINE` >= 40% of failures.
  - `H5` (Merchant integration error): One merchant >= 80% of failures (config/auth codes).
- **W07 Pre-fill Map:**
  - `H2`: Primary `Reroute*` dominant gateway → fallback with headroom; Secondary `Escalate*` to change owner, `Retry batch*`; Exclude `Refund`.
  - `H1`: Primary `Reroute*`, Secondary `Retry batch*`, `Escalate*`.
  - `H3`: Primary `Retry batch*` (delayed until maintenance ends), Secondary `Notify merchants*`; Exclude `Reroute`.
  - `H4`: Primary `Escalate*` to risk team, Secondary `Review in W12`; Exclude `Retry`.
  - `H5`: Primary `Notify merchant*`, Secondary `Retry`; Exclude `Escalate*`.
- **Step Skipping & Backtracking (`K1`–`K4`, `E1`–`E8`):**
  - Skipping Step 2 uses `auto` hypothesis labeled `"Unconfirmed (auto)"` and disables one-click mutation in `W07` until `"Confirm diagnosis"` is clicked.
  - Editing an upstream key creates a new version (`E1`), recomputes `auto`/`default` keys, marks contradicted `user` keys as `stale` (`E2`), blocks Step 4 submit while upstream keys are stale (`E5`), and supports 20-step Undo/Redo (`E7`).

## 2. Plan Inspector Trace Schema (10 Sections)
Every `compilePlan()` call emits an immutable `PlanTrace`:
1. **Header:** Trace ID, trigger, compile time (ms), input hash, output hash, replay verdict.
2. **Inputs:** Raw & normalized intent, matched keywords, context vector (`viewport`, `accessibility`, `x_intent`, `x_data`, `x`, `band`).
3. **Constraints:** Column capacity, max visible widgets, gate codes (`G1`–`G5`) per widget.
4. **Score Table:** Per-widget `R, B, A, U, D`, penalty `P`, `Gate`, final score, band (`visible`/`chip`/`parked`), rank, and counterfactual (e.g., `"needs +12.4 pts or urgency >= 0.58"`).
5. **Archetype & Slots:** Chosen archetype, slot assignments, runners-up, size downgrades.
6. **Override Log:** Fired rules (`V`, `U`, `A`) with `before -> after` values and conflict resolutions (e.g., `A3 > U3`).
7. **Controls:** Eligible vs. hidden controls per widget and primary control selection reason.
8. **Validation:** Pass/fail for all 8 invariants (required roles filled, no duplicates, within capacity, reading order = priority, parked tray present, primary action visible in board mode, single focus target, a11y checks).
9. **Diff:** Added, removed, moved, resized, and density-changed widgets across the 4 axes.
10. **Context State:** Context version/hash, key provenances, stale flags, propagation rules fired.
- **Inspector Tools:** `Replay` button, `100x Determinism Self-Test` button, `What-If` override sliders, two-way hover highlighting between widgets and score rows, and `Export JSON`.

## 3. Seeded Mock Dataset Blueprint (INR `₹`)
- **Gateways (4):** `PayNova` (46% traffic, 640ms baseline), `BlueArc` (28%, 720ms, 35% spare capacity), `Zephyr` (18%, 610ms), `Astra` (8%, 950ms).
- **Issuers (8):** `Meridian Bank` (14% volume) + 7 others.
- **Error Codes (12):** `05`, `51` (hard), `91` (issuer unavailable), `96`, `GW_TIMEOUT`, `GW_5XX`, `3DS_FAIL`, `RISK_DECLINE`, `INVALID_CVV`, `EXPIRED_CARD`, `DUPLICATE`, `CONFIG_AUTH_ERR`.
- **Merchants (~40):** 6 hero merchants (Food Delivery—pinned to PayNova with no fallback, Travel, E-Commerce, EdTech, Utilities, SaaS) + 34 standard merchants.
- **Timeline Story Events (Today):**
  - `09:58` Provider notice: Meridian Bank maintenance `10:00–11:30`
  - `10:02` Alert: Meridian decline rate (`code 91`) rising
  - `11:05` Decoy: fraud rule update
  - `11:20` Decoy: unrelated merchant-dashboard release
  - `11:31` Meridian maintenance ends
  - `11:39` Config change: PayNova connection pool reduced (`400 -> 120`)
  - `11:44` Alert: PayNova p95 latency > 2s
  - `11:47` Alert: `GW_TIMEOUT` > 5% on PayNova
  - `11:52` Alert: BlueArc at 82% load after partial failover
  - `12:05` P1 incident `INC-2041` opened
- **Time Playheads:**
  - `10:30 Mild`: `3.0%` fail rate (`1.43x` baseline `2.1%`), `x = 0.21` (Calm), Meridian `46%` of failures (`code 91`) → Triggers `H3` Issuer Outage.
  - `11:50 High`: `5.4%` fail rate, `x = 0.79` (High), PayNova `GW_TIMEOUT` `58%` → Triggers `H2`.
  - `12:15 Critical`: `6.8%` fail rate (`3.2x` baseline), `x = 1.0` (Critical, P1 open), PayNova `74%` of failures (`GW_TIMEOUT` `61%`, p95 `~4s`), ~41,000 total txns, ~1,500 day failures (`₹30L+`), ~₹7.6 Cr GMV, 1 delayed BlueArc settlement (`₹3.2 Cr`), 26 chargebacks, 12 fraud alerts → Triggers `H2` Change-Induced Regression.