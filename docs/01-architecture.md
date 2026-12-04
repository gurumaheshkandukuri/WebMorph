# WebMorph: Concept, Architecture, $0 Stack, and Demo Plan

## 1. Core Solving Concept: The LLM Chooses, It Never Designs
The main reliability rule is that the LLM must never generate layout or UI. Everything visual is produced by a deterministic engine.
- **Pipeline:** `Messy intent → Intent Object → Playbook → Widget scoring → Layout compiler → Validator → Animated render`
- **Component Registry (source of truth):** Every widget declares metadata: ID, roles (`failure list`, `root cause`, `timeline`, etc.), data dependencies, size variants (`S`, `M`, `L`), minimum viewport, controls, and accessibility traits.
- **Intent Object:** Closed enums only (`task_type`: investigate, monitor, report, resolve, compare; `entities`; `time_scope`; `urgency_level`; `confidence`). Free text is never executed.
- **Playbooks:** Hand-authored workflow templates (e.g., Investigate = `Detect → Diagnose → Correlate → Resolve`).
- **Context Vector:** Viewport class, pointer type, reduced-motion, high-contrast, screen-reader mode, large-target mode, urgency (`max(x_intent, x_data)`), and interaction history.
- **UI Plan (4 Layers):**
  1. **Hierarchy:** Priority tiers per widget.
  2. **Arrangement:** Layout archetype (`stepper`, `triage_board`, `executive_report`, `default_grid`, `linear_a11y`) with slots.
  3. **Navigation:** Step order, breadcrumbs, hotkeys, back/undo, exit/stand-down.
  4. **Density & Controls:** Density level (`compact`, `comfortable`, `spacious`) per widget and eligible control set.
- **Reliability Ladder:**
  1. Cached plan for same/similar intent
  2. Local keyword/embedding rules (works offline)
  3. Cloud LLM parse (only when confidence is low/ambiguous, validated by Zod)
  4. Last known good plan
  5. Default 20-widget dashboard (or `"Did you mean…?"` chooser if confidence is low)
- **Parked Tray:** Hidden widgets are never deleted—they move to a collapsible Parked Tray so every morph is reversible.

## 2. $0 Tech Stack
- **Frontend:** React + TypeScript + Vite, Tailwind CSS, Radix UI / shadcn primitives, Zustand
- **Animation:** Framer Motion (`layout` / `layoutId` shared-element transitions respecting `prefers-reduced-motion`)
- **Validation:** Zod
- **Charts:** Recharts
- **Storage:** IndexedDB (Dexie) for learning profile & history
- **Cloud LLM (Milestone 2, behind proxy):** Gemini free tier or Groq free tier (Milestone 1 uses deterministic keyword rules only)

## 3. High-Impact Demo Features
1. **Three Intents, Three Structures:** `"Investigate today's failed transactions"` (Stepper) vs. `"Monitor during the incident"` (Triage Board) vs. `"Prepare the end-of-day report"` (Executive Report).
2. **Context Switching:** Desktop vs. Tablet vs. Mobile vs. Accessibility Modes (Screen Reader, Large Targets, High Contrast, Reduced Motion).
3. **Playhead Time Slider:** Switch live dataset between `10:30 Mild` (`x = 0.21`), `11:50 High` (`x = 0.79`), and `12:15 Critical` (`x = 1.0`, P1 incident).
4. **Plan Inspector Drawer:** Live deterministic trace showing parsed intent, context vector, widget scores, fired override rules (`A > V > U > Playbook`), 8 invariant checks, and 100x determinism replay test.