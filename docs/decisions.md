# Glow — design decisions

Why Glow works the way it does. Each entry gives the decision, the reason, and where it lives in the code.

---

## Keeps the center of view open

*Decided 2026-12-02.*

The user is looking **at a printed page**, so the page has to stay in the middle of their view. The panel gives up the center to the page.

| Decision | Value | Why |
|----------|-------|-----|
| **Below eye line** | Top edge 10 cm below center at 60 cm (about 9.5°) | The page the user holds sits at or below eye level. The panel goes under the line of sight instead of covering the text. |
| **Slightly off center** | 6 cm right of center at 60 cm (about 6°) | It stays inside the narrow Specs field of view, but the middle stays clear for the page and for pointing at a word. |
| **Text only, no background panel** | Background, drop shadow and outline all off | Specs is an additive display: black shows as transparent, so a dark panel only dims the real page behind it. Bright text with no box keeps the page visible. |
| **Max 6 lines per page** | 32 characters per line, 6 lines per page. Longer text pages on as it is read, and "next" skips ahead. | Quick glances work better than reading a block. It also keeps the panel small in the narrow field of view (brief section 8). |
| **Auto-hide** | 5 s after reading ends | The view clears on its own when the user is done, so nothing stays in front of the page. |
| **"Hide" voice command** | Clears the panel at once. It also cancels paging and drops a reply still on its way. | The user can always clear their view right away, hands-free. A reply that arrives after "hide" is never shown. |

**Details:**
- **Numbers stay whole across lines.** A number never wraps away from the number or unit after it: "250 mg", "(555) 010-4477" and "10 days" always stay on one line, so a learning reader never has to join a dose across a line break.
- **What "reading ends" means.** The panel never auto-hides while Glow is reading, fetching the audio or speaking. The 5 s starts when the audio ends (see "Audio first" below). Before TTS existed this was an estimate at 150 words per minute; `PanelPager` still has that estimate but the lens no longer relies on it.
- **Messages hide too.** The "I can't read that clearly" message and error messages count as read at once, so they also hide 5 s after they appear. The startup hint "Say 'Read this.'" hides after 5 s as well.

**Where in the code:**
- `src/core/PanelPager.ts` does the wrapping, the 6-line pages, the no-split numbers and the speaking-time estimate. It's unit-tested in `tests/PanelPager.test.ts`.
- `lens-new/Glow/Assets/Glow/GlowReader.ts` handles placement, styling, paging, auto-hide, and the "hide"/"next" commands. The distances, characters per line and hide delay are inspector inputs, so they can be tuned in the Preview without code changes.
- LEAF `glow-c1-read-verbatim` checks that every page has at most 6 lines, that the pages together equal the label, and that "next" and "hide" work.

**Not yet verified:** the angles above are calculated, not measured on glasses. The project only has the Lens Studio Preview (brief section 10).

---

## Audio first, panel on request, gestures

*Decided 2026-12-02.*

1. **Default output is audio.** Glow reads the text aloud. The panel is hidden by default.
2. **The panel appears only on request** (gesture, key or voice). The panel rules above still apply: below eye line, right of center, text only, max 6 lines per page, auto-hide 5 s, center of view open.
3. **Discreet hand gestures** are an input path for people in public. The audience is now low literacy, low vision and dyslexia.

**Why (the audio-first change):** brief v1 led with a floating text panel and a karaoke highlight, with audio as the voice-over. The audience is now low literacy, low vision and dyslexia, and for them the audio is the help: a panel of text is not what a low-vision reader or a struggling reader needs in front of them. Audio that only the wearer hears, and a pinch nobody notices, also keep the reading private in public. And the page itself should stay in view ("Keeps the center of view open" above). So audio is the default and the panel is something you ask for. The panel rules above, and the highlight, still apply when it is open. *(Reasoning written 2026-12-03 from the product direction; edit it if it is not how you would put it.)*

**Commands:** `READ`, `TOGGLE_PANEL`, `SHOW_PANEL`, `NEXT_PAGE`, `HIDE_PANEL`, `STOP`, `SIMPLIFY`, `ORIGINAL`, `WORD_HELP` (`src/core/GlowCommands.ts`). Keys, gestures and voice all call the same handler, `runCommand()`. The README has the key table.

**Gestures:** right pinch held 500 ms = READ (a shorter pinch does nothing). Left pinch = TOGGLE_PANEL. Grab (either hand) = STOP. The same command twice within 300 ms is ignored.

**Where in the code:** `src/core/GlowCommands.ts` and `src/core/GestureRouter.ts`, tested in `tests/GestureRouter.test.ts`. The router takes a clock function, so tests use no real timers.

**Text-to-speech (decided 2026-12-02):** OpenAI TTS (`gpt-4o-mini-tts`) through Remote Service Gateway, same token as the vision call. Snap's `TextToSpeechModule` was passed over: its `synthesize()` and word-info API are marked deprecated, and nothing confirms it works on Spectacles. Word timing is **estimated** (`WordTimer`) from the real audio length. A gate reject speaks only the fixed can't-read message; errors (offline, no token, TTS failure) are silent. "Stop" (voice, or key S) silences audio at once and drops speech still on its way. The read text stays off the panel unless `showPanelOnRead` is on. Code: `src/core/ReadAloud.ts`, `lens-new/Glow/Assets/Glow/GlowReader.ts`.

**Panel behavior (decided 2026-12-02, from Preview check):**
- **Right of center.** The text box now starts at `panelRight` (6 cm) and extends `panelWidth` (20 cm) to the right. Before, the box was centered on that point, so half of it sat left of center.
- **The page follows the spoken word (decided 2026-12-03, replaces "no auto-advance").** While Glow reads and the panel is open, the panel shows the page that holds the highlighted word: when the spoken word moves onto the next page, the panel moves with it. The first spoken word shows its page, so opening the panel mid-read lands on the right page. **N still works by hand:** it is left alone until the speech crosses onto another page, then the panel follows the voice again. N on the last page stays put; N on a closed panel opens it. Why: a learner follows the highlighted word with their eyes, and a page that stays on page 1 while the voice reads page 3 loses them. Because word timing is estimated, a page may turn a little early or late. The panel never follows while word help is shown, and never opens by itself. Code: `pageOfWord` / `followSpokenPage` in `src/core/PanelHighlight.ts` and `PanelState.goTo`, tested in `tests/PanelHighlight.test.ts` and `tests/PanelState.test.ts`; wired in `GlowReader.render()`.
- **Auto-hide 5 s after the last action** (open, P, N). The 5 s never runs while Glow is reading, fetching the audio or speaking, so the panel stays open for the whole read-aloud and closes 5 s after the audio ends. Auto-hide never stops audio.
- **P** opens or closes the panel on the current text. Read text stays hidden by default (audio first).
- **Word highlight:** while audio plays and the panel is open, the spoken word is bold on the page (rich text) and shown large in a "word bar" under the panel. Timing is estimated from the audio length (see text-to-speech above). Not highlighted on the page when the printed text contains `<` or `>`, or when a very long word is split across lines; the word bar still shows it.
- **TTS timeout:** the text-to-speech request gives up after 10 s (logged); the panel never waits on it.
- Code: `src/core/PanelState.ts`, `src/core/PanelHighlight.ts`, `GlowReader.ts`. Tests: `tests/PanelState.test.ts`, `tests/PanelHighlight.test.ts`.

**Panel placement and highlight color (decided 2026-12-02, Preview check 2):**
- **Two text boxes.** Status messages ("Reading...", can't-read, errors, start hint) stay at `panelRight` (6 cm). The main read text sits `mainTextShiftLeft` cm further left (default 10.5, tuned in Preview; 3 cm moved it about one Preview grid line, so one line is about 3 cm). Each box has its own position, so moving one never moves the other.
- **Not verified:** "about 3 grid squares" was converted to 3 cm, which moved the text about one grid line, so it was tuned in the Preview inspector to 10.5 cm, now the default. The Preview ground-grid cell size is not in any file or doc I could read. If the squares are bigger, raise `mainTextShiftLeft` in the inspector.
- **Highlight color:** the Lens Studio docs only confirm `<b>` and `<i>` in rich text; there is no documented color tag. So the page keeps **bold** for the spoken word. The word bar uses the soft warm glow color `#FFD27A` (`HIGHLIGHT_HEX` in `src/core/PanelHighlight.ts`).

**Gesture adapter (Step 4, 2026-12-02):** Gesture adapter written to the Snap GestureModule API, not yet verified on hardware. Keys stand in for gestures in Preview: 1 = pinch-and-hold (read), P = left pinch (panel), S = grab (stop).
- Right pinch held 500 ms = READ, left pinch = TOGGLE_PANEL, grab (either hand) = STOP. The same command twice within 300 ms is ignored.
- Uses the filtered pinch down/up events and grab begin, both hands. Palm tap is not used (Snap is deprecating it for lenses).
- In Preview the module may not load or fire: setup is in a try/catch and logs "GestureModule unavailable in Preview" once.
- Key 1 reads at once (no 500 ms hold), so it does not exercise the hold timer in Preview. The hold, debounce and event wiring are covered by `tests/GestureRouter.test.ts` and `tests/GestureWiring.test.ts` with a fake module.
- Code: `src/core/GestureWiring.ts` (event hookup, tested), `lens-new/Glow/Assets/Glow/GlowGestures.ts` (thin adapter), `GlowReader.ts` (calls `runCommand`, ticks the router each frame).

**Recording mode (Preview only, 2026-12-02):** key **B** toggles a solid pure-black backdrop behind all Glow text ("Reading...", the panel, the word bar), so the Preview grid floor does not show in a video capture.
- **Off by default. Never on device:** it only works when `deviceInfoSystem.isEditor()` is true. On a device B does nothing and the backdrop object is never created. (`RecordingMode` in `src/core/RecordingMode.ts`, tested.)
- **Separate from Glow:** it is its own object under the camera, 3 cm behind the text, at render order -1000 so all other text draws on top. It holds no read, panel, highlight or gesture state and does not touch them. B is not a Glow command.
- **Not verified:** the box is a Text component's solid black background, made huge (400 cm margins), so no material asset is needed. It has not been checked in a real Preview recording, and I don't know whether the Preview grid floor is drawn by the scene camera at all. If the floor still shows, the grid is probably drawn by the editor and no scene object can hide it.
- Code: `lens-new/Glow/Assets/Glow/GlowRecordingBackdrop.ts`, one key line in `GlowReader.ts`.

**Recording mode, first Preview test (2026-12-02):** the Logger showed key B reached its handler and logged "recording backdrop ON", but nothing visible changed. The first version drew the black box around a font-size-1 space, and background margins scale with the font size, so the box was tiny. Now: font size 48, 400-unit margins, the box 30 cm behind the text (render order -1000 as before). A failure in the backdrop is caught and logged, so it can never break the other keys. Each key press now logs `[Glow] key X` so a missing key shows up in the Logger. Still not confirmed in a recording; whether the grid floor is drawn by the scene camera is still unknown.

## "Say it simpler" (C3 / C4)

*Decided 2026-12-02.*

- **Commands:** `SIMPLIFY` (key **Y**, voice "say it simpler" / "simplify") and `ORIGINAL` (key **O**, voice "original"). Both go through `runCommand()` like every other input.
- **What it works on:** the last text that passed the confidence gate. `hide` (H) forgets it, so nothing of what was read stays in memory after that. An auto-hide keeps it.
- **Numbers are sacred:** the model's rewrite goes through NumberGuard (`checkNumbers`). If any number, dose, date, amount, unit, frequency or negative is dropped, changed, added or reordered, or the reply is empty, the rewrite is thrown away and the **original is read again** (shown and spoken, no label). The log says why, with counts only, never the numbers.
- **Labeled and announced:** while simplified text is on screen a **SIMPLIFIED** label (soft glow color) sits above the text on every page, and the audio starts with "Simplified:". The word highlight skips the spoken "Simplified:" (timing includes it, the panel does not show it).
- **A rejected rewrite is announced (decided 2026-12-02):** the audio first says "I couldn't simplify that safely. Here is the original.", then reads the original. The panel shows only the original, no label. The guard stays strict on purpose: a false reject only costs a re-read of the original.
- **Original is one key away:** O shows and reads the verbatim text again. Asking again for simpler uses the checked text already kept, with no second model call.
- **Panel:** like a read, simplified text is spoken and the panel stays closed unless it was already open (or `showPanelOnRead`). While waiting for the model, "Simplifying..." shows when the panel was closed.
- **Model call:** same `gpt-4.1` and Remote Service Gateway token as the read, with the existing `simplifyPrompt`, 25 s timeout.
- **Code:** `src/core/Simplify.ts` (decision, tested), `src/core/ReadAloud.ts` (spoken prefix, timing), `GlowReader.ts` (`simplify()`, `original()`, `showText()`). Tests: `tests/Simplify.test.ts`.
- **Not verified:** no real model reply has been through it yet. NumberGuard is strict on purpose, so a real rewrite may be rejected more often than expected; that falls back to the original, which is the safe direction. LEAF scenarios for C3 and C4 were written 2026-12-03 (`glow-c3-simplify-succeeds`, `glow-c3-numberguard-rejects`, `glow-c4-numbers-kept`) but have not been run; see `leaf/results.md`.

## Voice commands (decided 2026-12-03)

- **Matching is pure and strict:** `src/core/VoiceCommands.ts` (`matchVoiceCommand`). Glow listens all the time, so only a whole utterance that is a command counts; room talk ("don't read this") never triggers anything. Tests: `tests/VoiceCommands.test.ts`.
- **Commands by voice:** "read this", "say it simpler", "original", "stop", "show text" (new `SHOW_PANEL`: opens, never closes), "hide", "next". All go through `runCommand()` like the keys and gestures. Keys are unchanged.
- **Not verified:** the `AsrModule` microphone path has not been confirmed in the Preview. See `docs/limitations.md`.

## Word help (decided 2026-12-03)

- **Ask:** voice "what does [word] mean" (exactly one word; also "what does the word X mean", "what is the meaning of X") or key **W**. Voice ends in `runCommand(GlowCommand.WORD_HELP, word)`. Key W has no word to carry, so it opens the pick list (below).
- **Say:** one plain sentence (about 6th-grade words: at most 25 words, no long words, short on average), then the word alone again at speed 0.6. Two TTS requests, one after the other. The brief's spelling-out of the word is dropped on purpose.
- **Medical and legal words:** the code adds "Check with your pharmacist." or "Ask the office." itself, from a word list and the model's `kind`, so the wording is fixed.
- **Never a dose:** a meaning with a digit, a spelled-out amount, a unit (mg, ml, teaspoon...), how-often words or advice ("you should take...") is thrown away and Glow says "I'm not sure what that word means." Only the first sentence is ever used. The prompt asks for the same, but the code checks it again (`src/core/WordHelp.ts`).
- **Panel:** the word (capitals) and its meaning show only while the panel is open. They stay up through the meaning **and** the slow repeat of the word, and the label page comes back only after the slow repeat has finished (or failed, or "stop"/"hide" is said). A closed panel stays closed. The Logger shows `word help: meaning done, now the word slowly` and `word help: done, panel back to the text`. LEAF `glow-c5-word-help` samples the panel every 50 ms through the whole help to check this.
- **Code:** `src/core/WordHelp.ts` (tested), `GlowReader.wordHelp()`. `Prompts.wordPrompt` (older: syllables, sayItLike) is no longer used by the lens.
- **Not verified:** no real model reply has been through it yet, and the microphone path is unconfirmed (see `docs/limitations.md`).

## NumberGuard is strict on purpose (decided 2026-12-02, kept 2026-12-03)

*Why this is its own entry: it is the choice the whole safety story rests on, and it will look too strict to anyone who tries it.*

- **The rule:** a simplified text is used only if it has exactly the same number-like facts as the original, the same number of times, in the same order. Those facts are numbers with units, signs and comparators, fractions and ratios, dates, clock times, money, phone numbers, frequency words ("daily", "twice"), weekdays, **negatives** ("not", "never", "no", "n't", "avoid", "without") together with what they apply to, and meaning-flip words ("before", "after", "until", "unless", "except", "only", "stop").
- **What counts as the same:** harmless rewrites still match ("two tablets" = "2 tablets", "twice daily" = "2 times a day", "500 milligrams" = "500 mg", "$1,250.00" = "$1250"). Anything NumberGuard cannot prove equal counts as a change.
- **Why strict:** the two possible mistakes are not equal. A **false reject** costs the listener one re-read of the original, with a spoken "I couldn't simplify that safely. Here is the original." A **false accept** could turn "do not take with food" into "take with food", or 10 mg into 100 mg, said in a friendly voice to someone who trusts it. So when in doubt it rejects. A prompt asking the model to keep the numbers is not a guarantee, so the same rule is enforced again in code.
- **What it costs:** real rewrites may be rejected more often than expected. That is the safe direction, and the announcement means the listener always knows which text they are hearing.
- **The same stance elsewhere:** word help refuses any meaning that holds a number or advice (see "Word help"), and the read gate refuses to guess at blurry text.
- **Code:** `src/core/NumberGuard.ts`, `src/core/Simplify.ts`. Tests: `tests/NumberGuard.test.ts`, `tests/Simplify.test.ts`, `tests/LeafSimplify.test.ts`.

## Form helper cut (decided 2026-12-03)

Criterion 6 (read a form field by field and explain each, never fill one) was cut for the Dec 7 deadline: it needs a job application prop, a new vision read for fields, and a form mode for the N key, more than the time left. It is described in `docs/design-brief.md`, section 11, with what is still needed. The brief's cut order named it first.

## SHOUTED words are spoken in normal case (decided 2026-12-03)

- **Problem:** the voice said the printed "DEMO" as "deemo". Capitals make TTS spell-guess a word.
- **Rule:** for speech only, an ALL-CAPS word of 4 or more letters is lowercased ("DEMO PHARMACY" is spoken "demo pharmacy", "ZENTROLIX" "zentrolix"). The panel keeps the text as printed.
- **Left alone:** the abbreviation lists (`Rx`, `Qty`, `Exp`, `mg`, `ml`, `TAB`, `CAP`: they keep their own spoken forms, e.g. "prescription", "milligrams"), a few known acronyms (HIPAA, COVID, CPAP, ASAP...), caps words of 3 letters or fewer (THE, FDA, CVS, USA: lowercasing an unknown acronym makes it worse), words that touch a digit (B12), and words made only of roman-numeral letters (left to `RomanNumerals`). Mixed-case words are never touched.
- **Also for word help:** a word taken from the label by key W is said in normal case on the slow repeat; the panel still shows it in capitals.
- **Known limit:** the 3-letter cutoff means "DO NOT" in capitals is still said from capitals (TTS handles ordinary short words fine); a 4+ letter acronym not on the list (e.g. "UNICEF") would be lowercased.
- **Code:** `findShoutedWords`, `speakableCase` in `src/core/SpeechText.ts`; tests in `tests/SpeechText.test.ts` and `tests/WordHelp.test.ts`.

## Plain-words guard for word help

- A definition must use everyday words only: every word is 5 letters or fewer, or is on the bundled common-words list (about 2,150 words, `src/core/CommonWords.ts`, with the usual endings). No word may share a root with the word being defined ("drowsiness means being drowsy" is rejected). The "Check with your pharmacist." note is added after the check and is not checked.
- If the check fails, Glow asks once more with a stricter prompt that names the hard words to leave out. If that fails too, it says "I'm not sure how to say that simply."
- The list was written by hand and checked against public frequency data. It leaves out medical, legal and web words on purpose. It can reject a fine word; add it to the list if that happens. A wrongly rejected word only costs a retry or the "not sure" line.
- Acronyms and abbreviations (ALL-CAPS like "OTC", "FDA", and "Rx") inside a definition count as hard words, even though they are short. They trigger the same stricter retry. The word being defined may be an acronym.

## Hard-words pick list (key W)

- **W** pauses the reading and lists up to 4 hard words of the page being read (the page of the spoken word, else the page on screen). The panel opens if it was closed. Candidates: words that are not everyday (not 5 letters or fewer, not on `CommonWords.ts`), no numbers or codes, a repeated word once; the most syllables first, then the longest, then the earliest; shown in reading order, numbered.
- **W** again moves the highlight (`>`), **Space** picks it, **S** cancels. Lens Studio's `Keys` has no Enter key, so Space is the pick key. Voice while the list is open: say the number ("two"). On device a short right pinch does not pick yet (see limitations).
- The pick goes through the normal word help (meaning, note, slow repeat; the plain-words guard and its retry). Then, if the reading was running when W was pressed, it resumes from two words before the picked word, also after the "not sure" line. S on the list resumes two words before the pause point. If nothing was reading, nothing resumes.
- No hard word on the page: Glow says "No hard words here. Say the word you want." and stays paused; a spoken "what does X mean" then explains it and the reading resumes two words before the pause point.
- If the model call fails or there is no token/internet, the error message replaces the panel and the reading does not resume.
