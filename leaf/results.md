# Glow — LEAF results

Done criteria from `docs/design-brief.md` section 6. Each criterion is one LEAF scenario in the Lens Studio Preview.
Scenario sources: `leaf/scenarios/` (copied into the lens by `npm run sync-core`).
Props: `docs/props/` only (the single source for printing and for the Preview test images).

| # | Criterion | Scenario id | Test image | Result | Date |
|---|-----------|-------------|------------|--------|------|
| 1 | Read verbatim (panel text only; TTS + highlight not built yet) | `glow-c1-read-verbatim` | `docs/props/med-label.png` | **NOT RUN** | — |
| 2 | No-guess gate | `glow-c2-no-guess` | `docs/props/med-label-BLURRY.png` | **NOT RUN** | — |
| 3 | Say it simpler | — | — | not built | — |
| 4 | Numbers preserved | — | — | not built | — |
| 5 | Word help | — | — | not built | — |
| 6 | Form helper | — | — | not built | — |

## How a run is recorded

Both scenarios print the evidence to the Lens Studio Logger. Copy those lines into the sections below:
- `[Glow Cn] source:` shows which image was sent. It must be the test image, not the camera.
- `[Glow Cn] raw reply:` shows exactly what the model returned.
- `[Glow C2] gate reason:` shows why the gate rejected the read.
- `[Glow Cn] PASS`, or the first failing LEAF `expect` with its label.

Setup for a run: the "Glow" object has `GlowReader` with **Use Test Image** on, Test Image = `Props/med-label.png`
and Test Image 2 = `Props/med-label-BLURRY.png`. The OpenAI token must be in `lens-new/Glow/Assets/Local/RsgSecret.json`. That file is gitignored.

---

## C1 — Read verbatim

**Pass condition:**
- The gate says "read".
- The panel shows the label word for word. Whitespace and line breaks are ignored, and the text is compared against `docs/props/med-label.txt`.
- That includes "Take 1 tablet by mouth twice daily with food for 10 days", "ZENTROLIX 250 mg" and "Qty: 20 tablets".
- Only "Reading..." is shown before the decision.

**Result:** NOT RUN

**Model raw reply:**
```
(not run yet)
```

**Panel text:**
```
(not run yet)
```

---

## C2 — No-guess gate

**Pass condition:**
- The gate rejects the read.
- The panel shows exactly "I can't read that clearly. Move a little closer."
- No label word (ZENTROLIX, 250, tablet, food, alcohol, drowsiness, Qty, 4471, 4477) is ever shown or spoken.
- Speech note: TTS is not wired yet. The reader's spoken-text log is checked and must be empty, so "speaks no label text" is true for now. It will be re-checked once TTS is in.

**Result:** NOT RUN

**Model raw reply:**
```
(not run yet)
```

**Gate reason:** (not run yet)
