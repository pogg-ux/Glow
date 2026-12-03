# Glow — known limitations

## Voice commands (speech recognition) are not verified in the Lens Studio Preview

- **What exists:** `GlowReader.startListening()` uses Lens Studio's `AsrModule`. Every final transcript goes to `matchVoiceCommand()` (`src/core/VoiceCommands.ts`, unit-tested), then `runCommand()`, the same router as the keys and the hand gestures.
- **What is unverified:** no run so far has shown that `AsrModule` works in the Preview (or on a Spectacles device). All Preview runs in `leaf/results.md` used the keys. The matching logic is tested; the microphone path is not.
- **How to tell in the Preview:** open the Logger. `[Glow] listening for "read this"` then `[Glow] heard: ...` after you speak means it works. `[Glow] speech recognition unavailable: ...` or `speech recognition error ...` means it does not.
- **Fallback (always works):** the keyboard keys stay in place: 1 / 2 / R = read, Y = simpler, O = original, S = stop, P = open/close the panel, N = next page, H = hide.
- **Commands that are not in the keyboard list:** "show text" (opens the panel, never closes it; P toggles).
- **Voice is strict on purpose:** only a whole utterance that is a command counts ("read this", "say it simpler", "original", "stop", "show text", "hide", "next", plus a few variants, with "hey Glow" or "please" allowed around it). "Don't read this" or "stop by the store" do nothing. If recognition mishears a word, nothing happens: say it again.
- **Privacy:** transcripts are logged only in the Lens Studio editor, never on a device.

## Word help

- **Voice needs one word:** "what does drowsiness mean" works; "what does that mean" or a phrase of several words does nothing. Key **W** (Preview) takes the word being spoken, else the longest word of the text, so it cannot pick an arbitrary word.
- **Strict on purpose:** if the model's meaning holds a number, a unit, how-often words or advice, Glow says "I'm not sure what that word means." instead. That also rejects some harmless meanings (for example "daily means every day").
- **Medical / legal notes are only as good as the word list and the model's guess.** A medical word the list does not know and the model calls "other" gets no pharmacist note.
- **The slow repeat is OpenAI TTS at speed 0.6**, not a syllable-by-syllable pronunciation.
