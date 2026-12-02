# Glow — project notes

- Design: docs/design-brief.md. Core logic is pure TypeScript in src/core (no Lens Studio imports); Lens Studio wiring goes in lens/.
- Run tests: `npm test` (vitest). Type check: `npm run typecheck` (tsc --noEmit).
- Lens Studio project: lens-new/Glow/Glow.esproj (made in Lens Studio; never hand-edit .esproj/.scene). `npm run sync-core` copies src/core and leaf/scenarios into it; `npm test` fails if the copies drift.
