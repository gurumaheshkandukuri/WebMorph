# WebMorph Milestone 1: Deterministic Core Blueprint

## 1. Shared Vocabularies & Registry Schema
- **Grid:** 12 columns (desktop), 8 (tablet), 4 (mobile).
- **Size Variants:** `S` = chip/KPI (1 row), `M` = card (~3 rows), `L` = full panel (~5 rows).
- **Closed Roles:** `overview-kpi`, `status`, `detect-list`, `diagnose-cause`, `correlate-events`, `resolve-action`, `trend`, `finance-summary`, `exception-queue`, `impact`, `communication`, `monitor-stream`.
- **Urgency Gain (`u`):** `-1` to `+1` (`+` = more important as urgency rises; `-` = noise).
- **Mutating Controls (`*`):** Hidden in read-only playbooks; require confirmation step.

### The 15 Widgets (`W01`–`W15`)
| ID | Widget | Roles | Sizes | Base `B` | Urgency `u` | Controls (`*` = mutating) |
|---|---|---|---|---|---|---|
| `W01` | Success Rate KPI | `overview-kpi`, `status` | S, M | 0.80 | +0.4 | Change window, Compare period, Drill to failures |
| `W02` | Failed Transactions List | `detect-list` | M, L | 0.90 | +0.6 | Filter by code/merchant, Select cluster, Bulk select, Export CSV |
| `W03` | Failure Reason Breakdown | `diagnose-cause`, `trend` | S, M | 0.70 | +0.3 | Group by code/issuer/gateway, Click-to-filter |
| `W04` | Root Cause Analyzer | `diagnose-cause` | M, L | 0.85 | +0.7 | View trace, Compare to baseline, Pin hypothesis |
| `W05` | Related Events Timeline | `correlate-events` | M, L | 0.80 | +0.7 | Zoom window, Toggle event types, Jump to event |
| `W06` | Gateway Health Matrix | `status`, `correlate-events` | S, M | 0.70 | +0.8 | Open provider status, Mute, Reroute* |
| `W07` | Resolution Actions Panel | `resolve-action` | M, L | 0.85 | +1.0 | Retry batch*, Reroute traffic*, Refund*, Escalate* |
| `W08` | Live Transaction Stream | `monitor-stream` | S, M, L | 0.50 | -0.3 | Pause, Filter by status |
| `W09` | Latency & Throughput Trend | `trend`, `correlate-events` | S, M, L | 0.60 | +0.1 | Change window, Overlay deployments, Table view |
| `W10` | Settlement & Payout Status | `finance-summary`, `status` | S, M | 0.55 | -0.3 | Download report, Open delayed batch |
| `W11` | Chargebacks & Disputes Queue | `exception-queue`, `finance-summary` | S, M, L | 0.50 | -0.6 | Assign, Respond*, Export |
| `W12` | Fraud & Risk Alerts | `exception-queue`, `detect-list` | S, M | 0.60 | 0.0 | Review, Block*, Dismiss* |
| `W13` | Revenue & Fees Summary | `finance-summary`, `overview-kpi` | S, M, L | 0.70 | -0.8 | Compare period, Segment by, Export |
| `W14` | Merchant Impact Table | `impact`, `finance-summary` | M, L | 0.65 | +0.4 | Sort, Open merchant, Notify merchant* |
| `W15` | Incident Notes & Comms | `communication`, `resolve-action` | S, M | 0.60 | +0.6 | Add note, Post status update*, Page on-call* |

- **Mobile Full-Screen (`mobile_L = true`):** Only `W02`, `W05`, `W07`. All others max out at `S` or `M` on mobile.
- **Accessibility Gating:** For demo/testing of rule `G2`, mark `W08` (Live Transaction Stream) and `W09` (Latency Chart visual) as `text_equivalent: false` unless Table View is active, so Screen Reader mode demonstrably gates them out in the Plan Inspector.
- **Default 20-Widget Dashboard:** Render `W01`–`W15` plus 5 standard operational summary cards (`W16` API Webhook Health, `W17` Refund Queue Summary, `W18` Regional Traffic Split, `W19` SLA Compliance Gauge, `W20` On-Call Rotation Card) so the default state has 20 widgets.

## 2. The Three Playbooks
- **Density Definitions:** `compact` (32px rows, 8px padding, secondary text hidden), `comfortable` (40px rows, 12px padding), `spacious` (56px rows, 16px padding, helper text shown).
- **Playbook Selector Rules (`S1`–`S3`):**
  - Report keywords: `report`, `summary`, `weekly`, `executive`, `board` (highest priority if matched).
  - Incident keywords: `incident`, `outage`, `down`, `spike`, `p1`, `urgent` (beats Investigate).
  - Investigate keywords: `investigate`, `why`, `failed`, `root cause`, `diagnose`.
  - Low/no match → `"Did you mean…?"` chooser.

### Playbook A: Investigate (Stepper)
- **Step 1 (Detect):** Primary `W02` (L), Secondary `W01` (S) | Density: `compact` | Gate: Select failure/cluster or "Use all"
- **Step 2 (Diagnose):** Primary `W04` (L), Secondary `W03` (M) | Density: `comfortable` | Gate: Pin/accept hypothesis or skip
- **Step 3 (Correlate):** Primary `W05` (L), Secondary `W06` (M), `W09` (S), `W14` (M, desktop only) | Density: `compact`
- **Step 4 (Resolve):** Primary `W07` (L), Secondary `W14` (M), `W15` (M) | Density: `spacious`
- **Persistent Context Rail:** Shows `time_window`, `cluster`, `merchant`.
- **Max Visible per Step:** 3 (desktop), 2 (tablet), 1 (mobile, secondary in drawer).

### Playbook B: Monitor Incident (Triage Board)
- **Z1 Status Strip (top):** `W01` (S), `W06` (S), `W09` (S) | `compact`
- **Z2 Triage Queue (left, 3 cols):** `W02` (M), `W12` (S) | `compact`
- **Z3 Focus (center, 6 cols):** `W05` (default), adds `W04` below when queue item selected | `compact`
- **Z4 Act Rail (right, 3 cols, sticky):** `W07` (M, enlarged primary buttons), `W15` (S) | `comfortable`, 48px min targets
- **Z5 Ticker (bottom, optional):** `W08` (S) only when `x < 0.85` and Large Targets is off.
- **Max Visible:** 7 (desktop), 4 (tablet), 3 swipeable tabs + sticky bottom action bar (mobile). Hotkeys: `J`/`K` navigate queue.

### Playbook C: Executive Report (Summary-First)
- **Layout:** Single scrolling narrative with sticky TOC:
  1. Headline KPI row: `W01`, `W13`, `W10`, `W11` at `S` with period deltas.
  2. Key Takeaways strip: deterministic template text built from metric deltas.
  3. Performance: `W09` (L) + `W03` (M).
  4. Risk & Exceptions: `W11`, `W12`, `W14` at `M` (top 5 rows).
  5. Appendix (collapsed): `W02`, `W06`, `W15`.
- **Rules:** `spacious` density, read-only (all mutating `*` controls stripped), urgency shows banner only (never alters layout).

## 3. Scoring Formula & Override Precedence
`Score_i = Gate_i * clamp(100 * (0.40*R + 0.15*B + 0.10*A + 0.20*U + 0.15*D) - P, 0, 100)`
- `R`: 1.0 required role, 0.6 optional, 0 else (+ `0.3 * matching_entity_share`, capped at 1.0).
- `B`: Base weight from registry.
- `A`: 0.5 default (Milestone 1); later bounded `[0.2, 0.8]` via `A <- A + 0.2*(f - A)`.
- `U`: `0.5 + 0.5 * u * x`, where `x = max(x_intent, x_data)` and `x_data = clamp((fail_rate / baseline - 1) / 2, 0, 1)` (open P1 forces `1.0`).
- `D`: 1.0 fresh, 0.5 stale, 0.0 missing.
- `P`: `100 * lambda * (min_cells / available_cells)` (`lambda`: 0.5 desktop, 1.0 tablet, 1.5 mobile).
- **Thresholds:** `>= 60` visible, `35–59` collapsed chip, `< 35` parked tray.
- **Urgency Bands:** Calm `< 0.3`, Elevated `0.3–0.6`, High `0.6–0.85`, Critical `>= 0.85` (0.05 hysteresis, 20s auto-morph cooldown).
- **Override Precedence:** `Accessibility > Viewport > Urgency > Playbook Default > Learned Preference`.
  - `A1` Reduced motion: instant swap / <=150ms fade, pause live streams.
  - `A2` Screen reader / linear mode: linear stack in priority order, ARIA live region announcement on morph, gate out widgets missing `text_equivalent` (`G2`).
  - `A3` Large targets: 48px min targets, density floor `comfortable` (never `compact`), max visible `- 1`.
  - `A4` High contrast: icon + text + pattern + thicker borders.
  - `U4` Critical urgency: auto-switch to Playbook B unless in Report or layout locked.

## 4. Milestone 1 Acceptance Tests
1. `"Investigate today's failed transactions"` on Desktop at `10:30 Mild` (`x = 0.21`) → 4-step stepper (`W02`, `W04`, `W05`, `W07` primaries), issuer outage hypothesis (`H3`), delayed retry action, remaining widgets parked.
2. Same intent on Mobile (`4 cols`) → 1 widget per screen, bottom nav, only `W02`/`W05`/`W07` allowed at `L`.
3. Same intent with Screen Reader mode → linear stack, polite live-region announcement, `G2` gated widgets logged in Inspector.
4. Incident intent at `12:15 Critical` (`x = 1.0`) + Large Targets → Triage Board with pinned Act rail, `H2` regression hypothesis, reroute to BlueArc action, `A3 > U3` keeps `comfortable` density and reduces visible widget count.
5. `"Weekly summary for the board"` at `12:15 Critical` → Read-only Executive Report with urgency banner only.