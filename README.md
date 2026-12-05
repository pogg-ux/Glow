# Glow

Glow is reading help in your glasses (Snap Specs) for people who can see the page but can't easily read it: adults with low literacy, low vision or dyslexia. Look at a medication label, bill or notice and say "read this", or pinch and hold: Glow reads it **out loud**, privately, and keeps the text off your view until you ask for it. It can say it simpler (every number and dose must survive, or it reads the original instead), explain a word in one plain sentence, and highlight the spoken word on a small panel. It never guesses at blurry text and never gives advice. Built for Learn AR with SPECS, Round 2.

**Who it's for.** About 59 million U.S. adults (28%) read at PIAAC Level 1 or below (2023); about 49.5 million U.S. adults report trouble seeing even with glasses or contacts (2024 NHIS); and an estimated 5 to 10% of people have dyslexia, possibly up to 17%. These groups overlap, so the numbers must never be added together. *Sources: ProLiteracy / NCES PIAAC 2023; American Foundation for the Blind (2024 NHIS); University of Michigan Dyslexia Help.*

Design: [`docs/design-brief.md`](docs/design-brief.md) · Why things are the way they are: [`docs/decisions.md`](docs/decisions.md) · What doesn't work yet: [`docs/limitations.md`](docs/limitations.md) · Test results: [`leaf/results.md`](leaf/results.md)

## How to run

**Tests (no Lens Studio needed)**

1. `npm install`
2. `npm test` runs the unit tests (and checks that the lens copies of the core code are in sync).
3. `npm run typecheck` type-checks the code.
4. After editing anything in `src/core/` or `leaf/scenarios/`, run `npm run sync-core`. It copies them into the lens project. Edit the sources, never the copies.

**The lens (Lens Studio Preview)**

1. Open `lens-new/Glow/Glow.esproj` in Lens Studio. It needs Lens Studio with the Specs template; the project was made in Lens Studio, so don't hand-edit the `.esproj` or `.scene` files.
2. Put your OpenAI token in `lens-new/Glow/Assets/Local/RsgSecret.json` as `{"openai": "<token>"}`. That file is gitignored. Never commit or print it.
3. On the `Glow` object, `GlowReader` has **Use Test Image** on: "read" sends a prop picture from `docs/props/` instead of the camera.
4. Press Play in the Preview and use the keys below. The Logger shows each key press as `[Glow] key X`.

Glow needs an internet connection and the token for the vision model and the voice.

## Keys (Preview)

Keys stand in for gestures and voice. Every input ends up in the same command handler.

| Key | Does | Voice | Gesture |
|-----|------|-------|---------|
| **1** | Read test image 1 (the med label) | "read this" | right pinch, held 0.5 s |
| **2** | Read test image 2 (the blurry label) | | |
| **R** | Read (test image or camera) | "read this" | right pinch, held 0.5 s |
| **Y** | Say it simpler | "say it simpler", "simplify" | |
| **O** | Back to the original text | "original" | |
| **W** | Pause and list up to 4 hard words of the page; **W** again moves the highlight, **Space** picks, **S** cancels | "what does [word] mean"; say "two" to pick number 2 | |
| **P** | Open or close the text panel | "show text" (opens only) | left pinch |
| **N** | Next page (opens a closed panel) | "next" | |
| **H** | Hide the panel and forget what was read | "hide" | |
| **S** | Stop speaking | "stop" | grab |
| **B** | Black backdrop behind the text for video capture (Preview only) | | |

Voice is strict: only a whole utterance that is a command counts ("don't read this" does nothing). Speech recognition works in the Preview ("read this" confirmed with a headset mic); it and the gestures are **not verified on a device** yet (see `docs/limitations.md`). The keys always work.

## Tests

**427 unit tests in 21 files**, all passing (`npm test`, vitest). They cover the pure TypeScript core: the confidence gate, NumberGuard, simplify, word help, voice and gesture matching, paging, timing and the panel state.

## LEAF results (summary)

Full details in [`leaf/results.md`](leaf/results.md).

| # | Criterion | Manual Preview | LEAF scenario |
|---|-----------|----------------|---------------|
| 1 | Read verbatim | **PASS** 2026-12-02 | written, **not run** |
| 2 | No-guess gate | **PASS** 2026-12-02 | written, **not run** |
| 3 | Say it simpler (success, and NumberGuard rejection) | not run | written, **not run** |
| 4 | Numbers preserved | not run | written, **not run** |
| 5 | Word help | not run | written, **not run** |
| 6 | Form helper | cut | cut |

So far the only passes are the two manual Preview runs of criteria 1 and 2. The six LEAF scenarios (`leaf/scenarios/`) have not been run, and this README does not claim they pass. Criteria 3 to 5 are covered by unit tests only, and nothing has been tried on real Specs.

## Layout

- `src/core/`: pure TypeScript logic, no Lens Studio code.
- `tests/`: unit tests for it.
- `lens-new/Glow/`: the Lens Studio project (`Assets/Glow/GlowReader.ts` is the main script).
- `leaf/`: LEAF scenarios and results.
- `docs/`: design brief, decisions, limitations, demo props (`docs/props/`).
