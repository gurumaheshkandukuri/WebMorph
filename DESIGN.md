# WebMorph Design System (`DESIGN.md`)

## 1. Visual Direction
Cool neutral light operations console engineered for clarity, scanability, and zero decorative noise.

## 2. Color Tokens
| Token | Hex | Usage |
|---|---|---|
| `--wm-canvas` | `#F5F6F8` | Page background |
| `--wm-surface` | `#FFFFFF` | Cards, drawers, modals, app bar |
| `--wm-surface-subtle` | `#F0F2F5` | Inset table headers, secondary pill wells |
| `--wm-ink` | `#0F172A` | Primary text and headings (never `#000000`) |
| `--wm-ink-muted` | `#475569` | Secondary text, captions, metadata |
| `--wm-hairline` | `#E3E6EB` | `1px` structural borders and dividers |
| `--wm-accent` | `#0F62FE` | Primary actions, active selection, focus rings |
| Semantic Success | `#166534` / `#DCFCE7` | Healthy status (always paired with icon/label) |
| Semantic Warning | `#92400E` / `#FEF3C7` | Elevated/warning status |
| Semantic Danger | `#991B1B` / `#FEE2E2` | Critical/error status |

## 3. Typography
- **Font Family:** Self-hosted `IBM Plex Sans` (`@fontsource/ibm-plex-sans`, weights `400`, `500`, `600`).
- **Monospace:** `IBM Plex Mono` (`@fontsource/ibm-plex-mono`) reserved strictly for IDs, hashes, and code inside the Plan Inspector.
- **Scale:** `12px`/`13px` meta, `14px` body, `16px` card title, `20px` step/section title, `28px` key figure.
- **Rules:** Sentence case everywhere (no `uppercase` or tracked caps), `tabular-nums` on all figures, max prose measure `< 70ch`.

## 4. Radius, Elevation & Icons
- **Radii:** `8px` containers/cards/modals, `4px` controls/inputs/buttons, `rounded-full` status pills only.
- **Elevation:** Flat `1px` `#E3E6EB` borders on cards; `ring-1 ring-[#E3E6EB]` on floating drawers/menus/dialogs. Zero drop shadows, zero gradients, zero `backdrop-blur`.
- **Icons:** `lucide-react` (`1.5px` stroke, `16px`/`20px`).

## 5. Motion
- Structural `layoutId` morphs: `240ms`, `cubic-bezier(0.2, 0, 0, 1)`.
- Stepper transitions: direction-aware `18px` slide + fade (`220ms`) via `AnimatePresence`.
- Reduced motion (`prefers-reduced-motion` or in-app toggle): instant swap / `<=150ms` opacity fade.
