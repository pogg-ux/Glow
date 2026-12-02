# Glow — project notes

- Design: docs/design-brief.md. Core logic is pure TypeScript in src/core (no Lens Studio imports); Lens Studio wiring goes in lens/.
- Run tests: `npm test` (vitest). Type check: `npm run typecheck` (tsc --noEmit).
