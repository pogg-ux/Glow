# Glow — LEAF results

Done criteria from `docs/design-brief.md` section 6. Each criterion is one LEAF scenario in the Lens Studio Preview.
Scenario sources: `leaf/scenarios/` (copied into the lens by `npm run sync-core`).
Lens Studio project: `lens-new/Glow/Glow.esproj`.
Props: `docs/props/` only. That folder is the single source for printing and for the Preview test images.

| # | Criterion | Scenario id | Test image | Manual Preview | LEAF scenario |
|---|-----------|-------------|------------|----------------|---------------|
| 1 | Read verbatim | `glow-c1-read-verbatim` | `docs/props/med-label.png` | **PASS** 2026-12-02 06:52 | **PASS** 2026-12-03 |
| 2 | No-guess gate | `glow-c2-no-guess` | `docs/props/med-label-BLURRY.png` | **PASS** 2026-12-02 06:52 | **PASS** 2026-12-03 |
| 3a | Say it simpler: succeeds | `glow-c3-simplify-succeeds` | `docs/props/med-label.png` | **NOT RUN** | **PASS** 2026-12-03 |
| 3b | Say it simpler: NumberGuard rejects | `glow-c3-numberguard-rejects` | `docs/props/med-label.png` | **NOT RUN** | **PASS** 2026-12-03 |
| 4 | Numbers preserved | `glow-c4-numbers-kept` | `docs/props/med-label.png` | **NOT RUN** | **PASS** 2026-12-03 |
| 5 | Word help | `glow-c5-word-help` | `docs/props/med-label.png` | **PASS** by eye 2026-12-03 | **RERUN PENDING** (wait fix in e55283c) |
| 6 | Form helper | — | — | not built | — |

"Manual Preview" means keys 1 and 2 pressed in the Preview, with the panel checked by eye by Philip. The Lens Studio log lines are copied below.
LEAF results are from Philip's Preview runs on 2026-12-03. C5 passed by eye; its LEAF rerun is pending after the wait fix in e55283c.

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

## C3 / C4 — Say it simpler, NumberGuard, numbers kept

Written 2026-12-03. **None of the three scenarios has run in the Preview yet.** Everything below marked "checked" was checked by unit tests (`npm test`, 337 passing, including `tests/LeafSimplify.test.ts`), not by LEAF.

Setup is the same as C1. All three read `Props/med-label.png` through the real vision call, so they need the OpenAI token and internet. C3a and C3b do not call the model for the rewrite: they set `GlowReader.testSimplifyReply` to a canned reply (`MED_LABEL_SIMPLIFIED` or `MED_LABEL_BAD_REWRITE` in `leaf/scenarios/GlowProps.ts`), so a good and a bad rewrite can be forced. C4 uses the real model for the rewrite. `testSimplifyReply` is not an inspector input and is `null` in normal use; the scenarios reset it when they finish.

How to run: LEAF panel in the Preview, pick the scenario id, run. Copy the `[Glow C3]`, `[Glow C3 reject]` or `[Glow C4]` lines from the log into the section below.

### C3a `glow-c3-simplify-succeeds`: NOT RUN

**Pass condition:**
- The simplified text is on the panel and the SIMPLIFIED label shows.
- The text sent to speech is "Simplified:" + the simplified text.
- Saying "original" brings back the verbatim text, the label goes away, and the original audio text is sent again.

Checked by unit test: the canned good rewrite passes NumberGuard against `docs/props/med-label.txt`.

**Manual check needed from Philip (Preview, with sound on):**
1. Press 1, wait for the label to be read. Press P to open the panel.
2. Press Y. You should hear "Simplified:" and then the plain-language text, and see SIMPLIFIED above it.
3. Press O. The label goes away and you hear the original again.

```
(not run yet)
```

### C3b `glow-c3-numberguard-rejects`: NOT RUN

**Pass condition:**
- The bad rewrite (twice daily became once daily) is never shown or spoken.
- The audio text is "I couldn't simplify that safely. Here is the original." followed by the original.
- The panel shows only the original: no SIMPLIFIED label, and the notice is never on the panel.
- The highlight skips the notice: no word is highlighted until the first word of the original ("DEMO").

Checked by unit test: the canned bad rewrite is rejected with reason `numbers`, and `timingsFor` + `wordAt` give no highlight during the notice and start on the first original word.

**Manual check needed from Philip (Preview, with sound on).** The real model will not make this slip on purpose, so only the scenario can force it:
1. Run the scenario in the LEAF panel.
2. Listen for the notice and then the label. Open the panel (P) while it plays: the bold word should start on "DEMO", not during the notice.
3. Confirm the panel never shows SIMPLIFIED or the notice text.

The scenario also checks the live word timings if the audio is back in time. If it prints "live timings not available yet", only the pure timing check ran, so do step 2 by eye.

```
(not run yet)
```

### C4 `glow-c4-numbers-kept`: NOT RUN

**Pass condition:**
- The real model's rewrite is accepted (SIMPLIFIED shows).
- NumberGuard's ordered list of numbers, units, dates, phone numbers, frequencies and negatives is the same for the original and the simplified text.
- "250 mg", "twice daily", "10 days", "24 hours", "20 tablets" and "12/7/2026" are each still there.

Checked by unit test: a good rewrite of the label has the same ordered numbers as the label, and each phrase above is in the label's list.

**Can fail for a safe reason:** if the model drops or changes a number, GlowReader reads the original instead, and the scenario fails on "panel is on the simplified text". That is the correct safe behavior, but C4 is not met by that run. Rerun, and record each attempt here.

```
(not run yet)
```

---

## C5 — Word help: "What does [word] mean?"

Written 2026-12-03. **Not run in the Preview yet.** Checked by unit tests only (`tests/WordHelp.test.ts`, 47 tests).

**Pass condition:**
- Voice "what does drowsiness mean" (or key **W** in the Preview) gives ONE plain sentence, then the word again slowly.
- A medical word ends the meaning with "Check with your pharmacist."; a legal word with "Ask the office."
- A meaning with a number, a dose, an amount unit or how-often words, or one that tells the user what to do, is never spoken: Glow says "I'm not sure what that word means." and does not repeat the word.
- The word and its meaning show on the panel only while the panel is open, and the panel goes back to the text afterwards.

LEAF `glow-c5-word-help` runs four stages on the real med label read: A voice route with the panel open (canned model reply), B panel closed, C a canned reply that holds a dose, D the real model for "drowsiness". Needs the OpenAI token, internet and sound (it waits for both utterances).

**Manual check needed from Philip (Preview, sound on):**
1. Press 1 and let the label be read. Press P to open the panel.
2. Press **W** while the label is being read: the reading pauses and a numbered list of up to 4 hard words of that page shows on the panel (the panel opens if closed). Press **W** again to move the ">" highlight, then **Space** to pick it (S cancels and resumes reading). Say a number ("two") to pick by voice.
3. Listen: one sentence, then (for a medical word) "Check with your pharmacist.", then the word slowly. The panel should show the word in capitals and the meaning, then go back to the label text, and the reading continues from two words before the word you picked. If the page has no hard word, Glow says "No hard words here. Say the word you want."
4. Say "what does drowsiness mean". If nothing happens, speech recognition is not working in the Preview (see `docs/limitations.md`); use key W.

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

## Voice (speech recognition) in the Preview — 2026-12-04, headset mic

PASS. Mic icon on in the Preview, said "read this":

```
18:55:58 [Glow] listening for "read this"
18:57:12 [Glow] heard: Read this.
18:57:16 [Glow] raw reply (test image 1 (med-label)): {"text":"DEMO PHARMACY\n\nR...
18:57:16 [Glow] read test image 1 (med-label): read in 3520 ms, state reading
18:57:16 [Glow] speech text: demo pharmacy ...
18:57:21 [Glow] speaking 367 chars, 33 s
```

