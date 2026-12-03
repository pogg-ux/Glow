# Glow — known limitations

## Voice commands (speech recognition) are not verified in the Lens Studio Preview

- **What exists:** `GlowReader.startListening()` uses Lens Studio's `AsrModule`. Every final transcript goes to `matchVoiceCommand()` (`src/core/VoiceCommands.ts`, unit-tested), then `runCommand()`, the same router as the keys and the hand gestures.
- **What is unverified:** no run so far has shown that `AsrModule` works in the Preview (or on a Spectacles device). All Preview runs in `leaf/results.md` used the keys. The matching logic is tested; the microphone path is not.
- **How to tell in the Preview:** open the Logger. `[Glow] listening for "read this"` then `[Glow] heard: ...` after you speak means it works. `[Glow] speech recognition unavailable: ...` or `speech recognition error ...` means it does not.
- **Fallback (always works):** the keyboard keys stay in place: 1 / 2 / R = read, Y = simpler, O = original, S = stop, P = open/close the panel, N = next page, H = hide.
- **Commands that are not in the keyboard list:** "show text" (opens the panel, never closes it; P toggles).
- **Voice is strict on purpose:** only a whole utterance that is a command counts ("read this", "say it simpler", "original", "stop", "show text", "hide", "next", plus a few variants, with "hey Glow" or "please" allowed around it). "Don't read this" or "stop by the store" do nothing. If recognition mishears a word, nothing happens: say it again.
- **Privacy:** transcripts are logged only in the Lens Studio editor, never on a device.
