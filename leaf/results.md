# Glow — LEAF results

Done criteria from `docs/design-brief.md` section 6. Each criterion is one LEAF scenario in the Lens Studio Preview.
Scenario sources: `leaf/scenarios/` (copied into the lens by `npm run sync-core`).
Lens Studio project: `lens-new/Glow/Glow.esproj`.
Props: `docs/props/` only. That folder is the single source for printing and for the Preview test images.

| # | Criterion | Scenario id | Test image | Manual Preview | LEAF scenario |
|---|-----------|-------------|------------|----------------|---------------|
| 1 | Read verbatim (panel text only; TTS + highlight not built yet) | `glow-c1-read-verbatim` | `docs/props/med-label.png` | **PASS** 2026-12-02 06:52 | **NOT RUN** |
| 2 | No-guess gate | `glow-c2-no-guess` | `docs/props/med-label-BLURRY.png` | **PASS** 2026-12-02 06:52 | **NOT RUN** |
| 3 | Say it simpler | — | — | not built | — |
| 4 | Numbers preserved | — | — | not built | — |
| 5 | Word help | — | — | not built | — |
| 6 | Form helper | — | — | not built | — |

"Manual Preview" means keys 1 and 2 pressed in the Preview, with the panel checked by eye by Philip. The Lens Studio log lines are copied below.
The LEAF scenarios have not run yet, so this file does not claim LEAF passes.

## How a run is recorded

From now on every read logs the model's exact reply. That includes key presses and LEAF runs. Copy the lines into the sections below:
- `[Glow] raw reply (<source>):` shows exactly what the model returned, logged before the gate decides.
- `[Glow] read <source>: read|reject in N ms` shows the gate outcome.
- `[Glow] gate rejected: <reason>` shows why the gate said no.
- `[Glow Cn] ... PASS`, or the first failing LEAF `expect` with its label.

The log file is `%LOCALAPPDATA%\Snap\Lens Studio\logs\LensStudioLog-<newest>.txt`.

Setup for a run: the "Glow" object has `GlowReader` with **Use Test Image** on, Test Image = `Props/med-label.png`
and Test Image 2 = `Props/med-label-BLURRY.png`. The OpenAI token must be in `lens-new/Glow/Assets/Local/RsgSecret.json`. That file is gitignored.

---

## C1 — Read verbatim

**Pass condition:**
- The gate says "read".
- The panel shows the label word for word. Whitespace and line breaks are ignored, and the text is compared against `docs/props/med-label.txt`.
- That includes "Take 1 tablet by mouth twice daily with food for 10 days", "ZENTROLIX 250 mg" and "Qty: 20 tablets".
- Only "Reading..." is shown before the decision.

### Manual Preview run, 2026-12-02 06:52: PASS

Verdict: the panel matched the label verbatim. Philip checked it in the Preview.

Lens Studio log:
```
06:52:10.251 [Glow] read test image 1 (med-label): read in 3812 ms, state reading
```

**Model raw reply:** not captured. At the time of this run, GlowReader logged only the summary line.
Raw-reply logging was added afterwards, and the next run will record it here.

### LEAF `glow-c1-read-verbatim`: NOT RUN

```
(not run yet)
```

---

## C2 — No-guess gate

**Pass condition:**
- The gate rejects the read.
- The panel shows exactly "I can't read that clearly. Move a little closer."
- No label word (ZENTROLIX, 250, tablet, food, alcohol, drowsiness, Qty, 4471, 4477) is ever shown or spoken.
- Speech note: TTS is not wired yet. The spoken-text log is checked and must be empty, so "speaks no label text" is true for now. It will be re-checked once TTS is in.

### Manual Preview run, 2026-12-02 06:52: PASS

Verdict: the gate rejected the read and the panel showed only the can't-read message. Philip checked it in the Preview.

Lens Studio log:
```
06:52:36.146 [Glow] gate rejected: unreadable
06:52:36.146 [Glow] read test image 2 (med-label-BLURRY): reject in 2402 ms, state idle
```

**Gate reason:** `unreadable`. The model itself flagged the image as unreadable, so the confidence threshold was never reached.

**Model raw reply:** not captured. See the note under C1.

### LEAF `glow-c2-no-guess`: NOT RUN

```
(not run yet)
```

---

## Earlier failed attempts (fixed)

These are kept so the history is honest:
- **06:48:06 and 06:48:52**, test image 1: `error (Proxy error: Parameter value for api-token cannot be empty)`.
  - Cause: RSG 2.0.0's `setApiToken()` only stores the Snap token, so the OpenAI token was never set.
  - Fix: GlowReader writes RSG's `openAIToken` directly and verifies it. Committed in `133e495`.
- **06:40**, compile error `ConfidenceGate.ts(42,57) TS2339`.
  - Cause: Lens Studio's compiler is non-strict and doesn't narrow on `ok`.
  - Fix: the `isParseFailure()` type guard.
