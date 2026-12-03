# Design Brief — Glow

Learn AR with SPECS — Round 2. Deadline: **Mon Dec 7, 2026, 5:00 pm EST (4:00 pm Central)**.
Live Review: Thu Dec 3, 12 pm ET.

---

## 1. One-line hook
Reading help in your glasses for people who can see the page but can't easily read it. Look at the text, say "read this" (or use a discreet hand gesture), and Specs **reads it to you out loud**. Only the wearer hears it. When you want the words in front of you, the text appears on request, with the spoken word highlighted.

## 2. Problem
- In 2023, 28% of U.S. adults scored at PIAAC Level 1 or below in literacy, up from 19% in 2017 (NCES, PIAAC 2023).
- Daily tasks depend on reading: medication labels, job applications, bills, notices from school or work.
- Current read-aloud wearables are built for blind users and only give audio. Phone apps mean holding a phone up to the page in public.
- Reading help in public is a **privacy** problem. Holding up a phone, or talking to a device, tells everyone around you that you can't read the page. Glow is audio-first, shows nothing unless asked, and has discreet hand gestures for when speaking out loud isn't an option.

## 3. Who it's for
Three groups who all hit the same wall: the page is in front of them and they can't easily get its words.

| Group | Estimate |
|-------|----------|
| **Low literacy** (adults who read below the level everyday documents expect) | about 59 million U.S. adults (28%) at PIAAC Level 1 or below, 2023 |
| **Trouble seeing** | about 49.5 million U.S. adults report trouble seeing even with glasses or contacts (2024 NHIS) |
| **Dyslexia** | an estimated 5 to 10% of people, possibly up to 17% |

**The groups overlap, so the numbers must never be added together.** Many people are in more than one group, and nobody knows the size of the union, so Glow does not claim one.

*Sources: low literacy, ProLiteracy / NCES PIAAC 2023. Trouble seeing, American Foundation for the Blind (2024 National Health Interview Survey). Dyslexia, University of Michigan Dyslexia Help.*

Secondary users are adult-education programs, workforce centers and caregivers.

## 4. Core loop (v1)
1. User looks at printed text and says **"Read this"**, presses the keyboard key in the Preview, or does a **right-hand pinch and hold** (500 ms).
2. Lens captures one camera frame and sends it to the vision model through Remote Service Gateway (OpenAI).
3. Model returns JSON: verbatim text, a confidence level, and an unreadable flag.
4. **Confidence gate:** when the read is low-confidence, Glow says *"I can't read that clearly. Move a little closer."* It never guesses.
5. When the read is good, **Glow reads it aloud** (OpenAI text-to-speech). **The panel stays hidden.** The user opens it on request (left pinch, key P, or the voice command "show text"). While the panel is open and audio plays, the spoken word is highlighted.
6. The user can then ask for:
   - **"Say it simpler"** → plain-language version, announced as "Simplified:" and labeled **SIMPLIFIED** on the panel. Every number, dose, date and amount is kept exactly. **"Original"** brings the verbatim text back.
   - **"What does [word] mean?"** (or key W) → one plain sentence, then the word again slowly. Medical words add "Check with your pharmacist."; legal words add "Ask the office."
   - **"Stop" / "Hide" / "Next"** (or a grab gesture to stop).
   - *(Not built: "What goes here?" for form fields. See section 11.)*

## 5. Safety rules (the differentiator — lead with these)
1. **No guessing.** Low confidence = "I can't read that," never made-up text.
2. **Numbers are sacred.** Doses, dates, dollar amounts, phone numbers, units, frequencies and negatives ("not", "never") must survive a simplification exactly. The check is **deliberately strict**: if anything is dropped, changed, added or moved, the simplified version is thrown away and Glow says "I couldn't simplify that safely. Here is the original." and reads the original instead. A false reject costs a re-read; a false accept could change a dose.
3. **Simplified is always labeled** (spoken "Simplified:" and a SIMPLIFIED label) and the original is one command away.
4. **Never fills forms or gives advice.** It reads and explains. A word's meaning that holds a number, a dose or an instruction ("you should take...") is never spoken. It never reads a dose as an instruction ("take 2"); it reads the label.
5. **Private by design.** Audio goes to the wearer only. The panel is off unless asked. No saving of captured images, and what was read is forgotten on "hide". Transcripts and raw replies are logged only in the Lens Studio editor with prop images, never on a device.

## 6. Done criteria (each = one LEAF scenario in Preview)
| # | Criterion | Pass condition | Status |
|---|-----------|----------------|--------|
| 1 | Read verbatim | Sample label → the panel text (when opened) matches the printed text, in pages of at most 6 lines | Manual Preview PASS; LEAF written, not run |
| 2 | No-guess gate | Blurry sample → "can't read that clearly" message; no label text shown or spoken | Manual Preview PASS; LEAF written, not run |
| 3 | Say it simpler | Simplified text is labeled SIMPLIFIED and spoken with "Simplified:"; "original" brings the verbatim text back; a rejected rewrite says so and reads the original | LEAF written, not run |
| 4 | Numbers preserved | The real model's simplified med label keeps every number and unit; a forced bad rewrite is rejected | LEAF written, not run |
| 5 | Word help | "What does [word] mean?" → one plain sentence, the word again slowly, pharmacist/office note where it fits, never a dose | LEAF written, not run |
| 6 | Form helper | Sample job application field → explanation, no suggested answer | **Cut** (see section 11) |

Report only what has run. Today that is two manual Preview passes; the LEAF scenarios exist but have not been run. See `leaf/results.md`.

## 7. Architecture
Pure TypeScript core (no Lens Studio dependency) + thin Lens Studio wiring.

```
src/core/                 (copied into the lens by `npm run sync-core`; never edit the copies)
  ReadResult.ts           — parse/validate model JSON {text, confidence, unreadable}
  ConfidenceGate.ts       — decides read vs. "can't read that"
  NumberGuard.ts          — extracts numbers/units/dates/negatives; rejects a rewrite that changes any
  Simplify.ts             — decides simplified vs. original; the SIMPLIFIED label and spoken notices
  WordHelp.ts             — "what does X mean": prompt, dose/advice guard, pharmacist/office notes
  ReadAloud.ts, SpeechText.ts, WordTimer.ts — what is spoken, and estimated word timing
  PanelPager.ts, PanelState.ts, PanelHighlight.ts — the panel: 6-line pages, auto-hide, spoken-word mark
  GlowCommands.ts         — the one list of commands
  GestureRouter.ts, GestureWiring.ts — hand gestures to commands
  VoiceCommands.ts        — strict matching of what speech recognition heard
  SessionState.ts, Prompts.ts, DateReader.ts, RomanNumerals.ts, RecordingMode.ts
lens-new/Glow/           — Lens Studio project (GlowReader.ts: camera, RSG vision/TTS calls, panel, keys, voice, gestures)
tests/                   — vitest unit tests for every core module
leaf/                    — LEAF scenarios (scenarios/) + results.md
```

Every input (keys, voice, gestures) ends in one `runCommand()`, so each path does exactly the same thing.

Unit-test targets: NumberGuard (doses, decimals, fractions, dates, $ amounts, units, negatives), ConfidenceGate thresholds, ReadResult bad-JSON handling, WordTimer sums to total duration, SessionState legal/illegal transitions, VoiceCommands (room talk is not a command), WordHelp (no dose ever spoken).

## 8. Design for Specs
- **Audio first.** Reading aloud is the default; the panel is a request, not a given.
- **Narrow FOV:** the panel stays small, below eye line and right of center so the page stays visible; max 6 lines per page, with "next" for more.
- **Additive display:** bright text on no background, no dark panels (black = transparent). The spoken word is bold on the page and shown large in a glow-colored word bar.
- **Discreet input:** a right-hand pinch-and-hold reads, a left pinch opens or closes the panel, a grab stops. No need to speak out loud in public.
- **Voice first when speech is fine:** every action has a short command; the matching is strict so room talk never triggers anything.
- **Short sessions:** one capture per request, no continuous video, which keeps heat and battery low.

## 9. Demo props (make your own — no real brands or company info)
1. Fictional medication label (made-up drug name, dose, warnings). **Made**: `docs/props/med-label.png` (+ a blurry copy and the ground-truth `.txt`).
2. Fictional job application form (name, address, "previous employer," "availability"). **Not made yet.**
3. Fictional utility shut-off notice (amount due, due date, phone number). **Not made yet.**
Print at real size; also use them as image inputs in the Preview.

## 10. Limitations (honest)
Full list in `docs/limitations.md`. In short:
- Built and tested in the Lens Studio Preview only; **no physical Specs**. Hand gestures and speech recognition are unverified on a device.
- The word highlight timing is **estimated** from the audio length, and it is shown on the floating panel, not overlaid on the paper.
- Needs an internet connection and an OpenAI token for the vision model and the voice (text-to-speech).
- English only in v1.
- Not a medical or legal tool; it reads, it doesn't advise.

## 11. What's next
**Form helper (criterion 6), cut 2026-12-03:** Glow reads a form's fields one at a time ("Next field: Date of birth. Write the month, day, and year.") and explains each one. It never fills in, suggests or stores an answer. Keys would be F (start), N (next field), S (stop). Still needed: a job application prop with a ground-truth `.txt` and a texture slot wired in Lens Studio, a vision read that returns the fields in order, per-field explanations checked like word help (no numbers, no suggested answer), and a form mode so N means "next field" instead of "next page". The pure logic (field stepper, spoken sentence, no-suggestion check) can be built and tested before the prop exists.

On-page word highlighting anchored to the paper · practice mode that tracks words the user asked about and replays them later · progress for adult-ed programs (opt-in) · more languages · offline mode with on-device OCR.

## 12. Schedule
| Day | Goal |
|-----|------|
| **Wed Dec 2** | Lock name; new public repo; commit this brief; core modules + vitest passing |
| **Thu Dec 3** | Live Review 12 pm ET; lens: capture → RSG vision → TTS (audio first) → panel on request (criteria 1–2) |
| **Fri Dec 4** | Simplify + NumberGuard, word help (criteria 3–5); run LEAF. Form helper cut. |
| **Sat Dec 5** | Design pass, bug fixes, print props, `docs/decisions.md`, `docs/limitations.md` |
| **Sun Dec 6** | Record + edit video (aha shot in first 10 s: look at the label, say "read this", it speaks) |
| **Mon Dec 7** | Devpost write-up, final checks, **submit by noon Central** (buffer before 4 pm cutoff) |

Cut order if behind: form helper (done) → word help → (keep read + no-guess + simplify + NumberGuard no matter what).
