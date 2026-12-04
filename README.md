# WebMorph - Deterministic Adaptive Payment Operations

WebMorph is an intent-driven operational interface whose layout compiler deterministically restructures widgets, density, navigation, and controls around user intent and live operational context.

## Stack
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Framer Motion, Zustand, Zod, Recharts
- **Tests & Lint:** Vitest, Oxlint

## Commands
- `npm run dev` - Start local Vite dev server (`http://localhost:5173`)
- `npm run build` - Typecheck (`tsc -b`) and build production bundle (`dist/`)
- `npm run lint` - Run `oxlint`
- `npm test` - Run Milestone 1 & 2 Vitest acceptance and unit suites

## Architecture
- `src/data/widgetRegistry.ts` - 20-widget registry (`W01`–`W20`)
- `src/data/mockDataset.ts` - Seeded deterministic dataset (`10:30 Mild`, `11:50 High`, `12:15 Critical`)
- `src/engine/compiler.ts` - Pure deterministic layout compiler (`compilePlan`) + 8 validator invariants
- `src/engine/playbooks.ts` - Playbook A (Stepper), Playbook B (Triage Board), Playbook C (Executive Report)
- `src/engine/llmIntentParser.ts` - Optional Tier 2 serverless proxy Cloud LLM enum parser (`/api/parse-intent`, Zod-validated)
- `api/parse-intent.ts` - Vercel serverless proxy (reads `GEMINI_API_KEY` or `GROQ_API_KEY` server-side only)
- `src/store/useWebMorphStore.ts` - Versioned investigation context store with 20-step Undo/Redo
- `src/components/PlanInspectorDrawer.tsx` - 10-section trace, Replay, 100x Determinism Self-Test, What-If slider

## Deployment ($0 Free Tier)
- **Live URL:** `<DEPLOYED_URL_PLACEHOLDER>`
- **1-Command Deploy (Vercel):**
  ```bash
  npx vercel --prod
  ```
- Optional server-side env var (set in Vercel Dashboard, never in `VITE_*`): `GEMINI_API_KEY` or `GROQ_API_KEY`. When unset, WebMorph automatically falls back to Tier 1 local rules and the `"Did you mean...?"` chooser.
