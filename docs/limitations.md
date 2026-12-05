# Glow — known limitations

What does not work, or is not proven, today. Each entry says which it is.

## Lens Studio Preview only, no Specs hardware

- **Everything was built and checked in the Lens Studio Preview.** Glow has never run on physical Specs.
- **Placement is calculated, not measured.** The panel position (10 cm below eye line, 6 cm right of center at 60 cm) and how far the text sits left of the status text (`mainTextShiftLeft`, 10.5 cm) were tuned by eye against the Preview grid, not on glasses.
- **Camera:** in the Preview, "read" sends a prop picture (`docs/props/`) or one frame of the Preview camera feed. The real device camera path is written but not tried.
- **Recording backdrop (key B)** is a Preview-only video aid. Its first version showed nothing; the fix has not been confirmed in a real recording, and the Preview grid floor may be drawn by the editor, in which case no scene object can hide it.
- **LEAF scenarios are written but have not been run.** The only passes recorded are two manual Preview runs (criteria 1 and 2). See `leaf/results.md`.

## Hand gestures are unverified on a device

- The gesture code (right pinch held 500 ms = read, left pinch = open/close the panel, grab = stop) is written to Snap's `GestureModule` API and its event wiring and timing are unit-tested with a fake module. It has **not** been confirmed on hardware.
- In the Preview the module may not load or fire; the lens logs "GestureModule unavailable in Preview" once. **Keys stand in for gestures**: 1 or R = read, P = panel, S = stop. Key 1 reads at once, so the 500 ms hold is never exercised in the Preview.
- Palm tap is deliberately not used (Snap is deprecating it for lenses).

## Voice commands (speech recognition): verified in the Preview, not on a device

- **What exists:** `GlowReader.startListening()` uses Lens Studio's `AsrModule`. Every final transcript goes to `matchVoiceCommand()` (`src/core/VoiceCommands.ts`, unit-tested) or, for "what does X mean", `matchWordQuestion()`, then `runCommand()`, the same router as the keys and the hand gestures.
- **Verified in the Preview (2026-12-04, headset mic):** saying "read this" logged `[Glow] heard: Read this.`, then the label was read and spoken. Log lines are in `leaf/results.md`.
- **Still unverified:** speech recognition on a Spectacles device, and voice commands other than "read this". The LEAF runs used the keys.
- **How to tell in the Preview:** open the Logger. `[Glow] listening for "read this"` then `[Glow] heard: ...` after you speak means it works. `[Glow] speech recognition unavailable: ...` or `speech recognition error ...` means it does not.
- **Fallback (always works):** the keyboard keys: 1 / 2 / R = read, Y = simpler, O = original, W = hard-words list (then Space = pick, S = cancel), S = stop, P = open/close the panel, N = next page, H = hide.
- **Voice is strict on purpose:** only a whole utterance that is a command counts ("read this", "say it simpler", "original", "stop", "show text", "hide", "next", plus a few variants, with "hey Glow" or "please" allowed around it). "Don't read this" or "stop by the store" do nothing. If recognition mishears a word, nothing happens: say it again.
- **Privacy:** transcripts are logged only in the Lens Studio editor, never on a device.

## The word highlight timing is an estimate

- Text-to-speech gives one total audio length, not a time for each word. `WordTimer` splits that length across the words by word length, plus a pause after punctuation. So the highlight can drift from what is actually being said, especially in a long text or around numbers and dates that are spoken differently from how they are printed.
- The panel follows the spoken word from page to page using the same estimate, so a page can turn a little early or late.
- The highlight only shows while the panel is open. It is bold on the panel page (not overlaid on the paper) and large in the word bar under the panel. It is skipped on the page when the printed text contains `<` or `>`, or when a very long word is split across lines; the word bar still shows it.
- The spoken "Simplified:" and "I couldn't simplify that safely..." lead-ins are timed but not highlighted.

## Glow depends on OpenAI (internet, token, TTS)

- **Everything that matters goes through OpenAI** by way of Remote Service Gateway, with one token in `Assets/Local/RsgSecret.json`: the vision read (`gpt-4.1`), the simplify and word-help rewrites, and the voice itself (`gpt-4o-mini-tts`). **No internet or no token means no reading and no speech.** There is no offline mode.
- **TTS failures are silent.** If the voice request fails or takes more than 10 s, Glow logs it and says nothing; the text can still be opened with P. A reject speaks only the fixed "I can't read that clearly" message.
- **Snap's own `TextToSpeechModule` was not used:** its `synthesize()` and word-info API are marked deprecated and nothing confirms it works on Spectacles.
- **Cost and speed:** each read is one image request plus one voice request; simplify and word help add a model call and another voice request (word help uses two, the second at speed 0.6).
- **The photo and the read text are sent to OpenAI.** Nothing is saved by Glow, and what was read is forgotten on "hide", but Glow cannot control what the service does with a request.
- English only.

## Simplify is strict, so it may fall back to the original often

- NumberGuard rejects a rewrite if any number, unit, date, frequency or negative is dropped, changed, added or moved. It is strict on purpose (a false reject costs a re-read; a false accept could change a dose). With real model replies, expect some rewrites to be rejected; Glow then says "I couldn't simplify that safely. Here is the original."
- No real model rewrite has been through it in a LEAF run yet.

## Word help

- **Voice needs one word:** "what does drowsiness mean" works; "what does that mean" or a phrase of several words does nothing. Key **W** (Preview) lists up to 4 hard words of the page, so it cannot pick an arbitrary word (voice can). On device, only voice ("what does X mean", or the number while the list is open) picks; **pinching a word on the panel is not built**, and nothing in the list was tried on the glasses. Lens Studio has no Enter key, so Space picks in the Preview.
- **Strict on purpose:** if the model's meaning holds a number, a unit, how-often words or advice, Glow says "I'm not sure what that word means." instead. That also rejects some harmless meanings (for example "daily means every day").
- **Medical / legal notes are only as good as the word list and the model's guess.** A medical word the list does not know and the model calls "other" gets no pharmacist note.
- **The slow repeat is OpenAI TTS at speed 0.6**, not a syllable-by-syllable pronunciation. The older plan to spell the word out is dropped.

## Not built

- **Form helper (criterion 6)** was cut. See `docs/design-brief.md`, section 11.
- Three props exist in `docs/props/`: the medication label (plus a blurry copy), a job application and a utility shut-off notice. All use fictional companies and are marked DEMO PROP. Only the medication label has been run through Glow so far.
- English only; no offline mode.
