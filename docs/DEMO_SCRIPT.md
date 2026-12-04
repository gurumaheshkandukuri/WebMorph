# WebMorph - 3-Minute Demo Script

**Setup:** Open `http://localhost:5173` at Desktop (`1440x900`), Playhead `10:30 Mild`, and keep `Plan Inspector` closed initially.

## 0:00 - 0:25 | Baseline: Static 20-Widget Clutter
- Point out the **Default Operations Dashboard** (`20` widgets visible simultaneously with equal visual weight).
- Point out the 1-line status strip: `Active View: Default Operations Dashboard - 20 active, 0 hidden`.

## 0:25 - 1:05 | T1: Intent-Driven Structural Morph (`10:30 Mild`)
- Click **"Investigate failures"** (`"Investigate today's failed transactions"`).
- Highlight the structural morph: 20-widget grid collapses into a **4-step Stepper** (`1. Detect -> 2. Diagnose -> 3. Correlate -> 4. Resolve`) with `Failed Transactions List` primary, `Success Rate KPI` secondary, and `18` widgets safely moved to the reversible **Hidden Widgets** tray (`Hidden Widgets (18 available to restore)`).
- Step through `Diagnose` -> `Correlate` -> `Resolve`: show **Meridian Bank Issuer Outage (91% conf.)** and `Resolution Actions Panel` pre-filled with `Retry batch*` (`Reroute*` excluded).

## 1:05 - 1:30 | T2: Mobile Viewport Morph (`4 cols`)
- Switch Viewport to **Mobile**.
- Show the Stepper reconfiguring to **1 widget per screen** with bottom navigation (`<- Prev | Step X / 4 | Next ->`) and `L` sizing restricted to `W02` (`W04` downgraded to `M` via `V2`).

## 1:30 - 1:55 | T3: Screen Reader Mode & `G2` Gating
- Switch Viewport back to **Desktop**, toggle **Screen Reader** ON.
- Show conversion to `linear_a11y` priority stack with polite `aria-live` announcement.
- Open **Plan Inspector** -> Section 3 (`Constraints & Gating G1-G7`) -> point out `W08` and `W09` gated out with `G2` (`text_equiv`).

## 1:55 - 2:25 | T4: Critical Incident (`12:15 Critical`) + Large Targets (`A3 > U3`)
- Turn **Screen Reader** OFF, toggle **Large Targets** ON, switch Playhead to **12:15 Critical** (`x=1.00`), and click **"Monitor incident"**.
- Show auto-morph to **Playbook B (Triage Board, `INC-2041 OPEN`)** with `W07` pinned in the sticky `Z4` Act Rail, **H2 (PayNova -> BlueArc, `Reroute*`)**, and Section 6 (`Override Log`) showing **`A3 (A3 > U3 > Playbook Default)`** enforcing `comfortable` density and `max_visible: 7 -> 6`, plus `W08: G7` and `W04: G6`.

## 2:25 - 3:00 | T5: Read-Only Executive Report + Baseline Compare + 100x Determinism
- Click **"Board weekly summary"** while still at `12:15 Critical`.
- Show **Playbook C (`executive_report`)**: read-only (`0` mutating `*` buttons), deterministic Key Takeaways, and top urgency alert banner only.
- Click **"Compare vs. Static UI"** to show the side-by-side reduction in visible widgets and clicks-to-resolution.
- In **Plan Inspector**, click **100x Determinism Self-Test** -> confirm **`100x Replay: PASS (100/100 identical)`** and **`TIER 1: LOCAL RULES (LLM: NOT USED)`**.
