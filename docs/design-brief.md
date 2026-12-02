# Design Brief — Glow

Learn AR with SPECS — Round 2. Deadline: **Mon Dec 7, 2026, 5:00 pm EST (4:00 pm Central)**.
Live Review: Thu Dec 3, 12 pm ET.

---

## 1. One-line hook
Reading help in your glasses for people who can see the page but struggle to read it. Look at the text, say "read this," and Specs reads it to you while it highlights each word, so you follow along and build the skill.

## 2. Problem
- In 2023, 28% of U.S. adults scored at PIAAC Level 1 or below in literacy, up from 19% in 2017 (NCES, PIAAC 2023).
- Daily tasks depend on reading: medication labels, job applications, bills, notices from school or work.
- Current read-aloud wearables are built for blind and low-vision users and only give audio. Phone apps mean holding a phone up to the page in public.
- Nobody serves sighted adults with low literacy in a way that is **private** and **builds skill** instead of just replacing reading.

## 3. Who it's for
Adults who can see fine but read below the level that everyday documents expect. Secondary users are adult-education programs, workforce centers and caregivers.

## 4. Core loop (v1)
1. User looks at printed text and says **"Read this."**
2. Lens captures one camera frame and sends it to the vision model through Remote Service Gateway (OpenAI).
3. Model returns JSON: verbatim text, a confidence level, and an unreadable flag.
4. **Confidence gate:** when the read is low-confidence, the lens says *"I can't read that clearly. Move a little closer."* It never guesses.
5. When the read is good, a floating panel shows the text. TTS reads it aloud, and the **current word is highlighted** (karaoke style).
6. The user can then:
   - **"Say it simpler"** → plain-language version, labeled **SIMPLIFIED**. Every number, dose, date and amount is kept exactly.
   - **"What's this word?"** (or pinch a word on the panel) → says the word slowly, spells it and gives a one-line meaning.
   - **"What goes here?"** (on a form) → explains what the field is asking for. It never fills in answers.
   - **"Again" / "Slower" / "Stop" / "Hide"**.

## 5. Safety rules (the differentiator — lead with these)
1. **No guessing.** Low confidence = "I can't read that," never made-up text.
2. **Numbers are sacred.** Doses, dates, dollar amounts, phone numbers and units are read verbatim. A simplified version that drops or changes any number is rejected and the original is read instead.
3. **Simplified is always labeled** and the original is one command away.
4. **Never fills forms or gives advice.** It explains what a field asks, not what to answer. It never reads a dose as an instruction ("take 2"); it reads the label.
5. **Private by design.** Audio goes to the wearer only. No saving of captured images in v1.

## 6. Done criteria (each = one LEAF scenario in Preview)
| # | Criterion | Pass condition |
|---|-----------|----------------|
| 1 | Read verbatim | Sample label → spoken text matches the printed text; panel highlights words in order |
| 2 | No-guess gate | Blurry/partial sample → "can't read that clearly" message; no text shown or spoken |
| 3 | Say it simpler | Simplified panel is labeled SIMPLIFIED; "original" brings the verbatim text back |
| 4 | Numbers preserved | Simplified version of the medication label keeps every number and unit; a forced bad rewrite is rejected |
| 5 | Word help | "What's this word?" on a chosen word → pronounced, spelled, short meaning |
| 6 | Form helper | Sample job application field → explanation of the field, no suggested answer |

Report as: "All 6 criteria pass as LEAF scenarios in the Preview" + link to `leaf/results.md`.

## 7. Architecture
Pure TypeScript core (no Lens Studio dependency) + thin Lens Studio wiring.

```
src/core/
  ReadResult.ts      — parse/validate model JSON {text, confidence, unreadable}
  ConfidenceGate.ts  — decides read vs. "can't read that"
  NumberGuard.ts     — extracts numbers/units; rejects simplified text that drops or changes any
  WordTimer.ts       — word highlight timing from TTS duration (weighted by word length)
  SessionState.ts    — idle → capturing → reading → paused → simplified → word-help
  Prompts.ts         — model prompts for read / simplify / word / field
lens/                — Lens Studio project (camera capture, RSG calls, panel, TTS, voice commands)
tests/               — vitest unit tests for every core module
leaf/                — LEAF scenarios + results.md
```

Unit-test targets: NumberGuard (doses, decimals, fractions, dates, $ amounts, mg/mL), ConfidenceGate thresholds, ReadResult bad-JSON handling, WordTimer sums to total duration, SessionState legal/illegal transitions.

## 8. Design for Specs
- **Narrow FOV:** the panel stays small and pulls in front of the user; max ~6 lines per page, with "next" for more.
- **Additive display:** bright text on no background, no dark panels (black = transparent). Highlight = bright yellow underline/glow.
- **Large type:** sized for quick glances; one word highlighted at a time.
- **Voice first:** every action has a short command; pinch targets are big.
- **Short sessions:** one capture per request, no continuous video, which keeps heat and battery low.

## 9. Demo props (make your own — no real brands or company info)
1. Fictional medication label (made-up drug name, dose, warnings).
2. Fictional job application form (name, address, "previous employer," "availability").
3. Fictional utility shut-off notice (amount due, due date, phone number).
Print at real size; also use them as image inputs in the Preview.

## 10. Limitations (honest)
- Built and tested in Lens Studio Preview only; no physical Specs.
- Word highlighting is shown on the floating panel, not overlaid on the paper itself.
- Needs an internet connection for the vision model and TTS.
- English only in v1.
- Not a medical or legal tool; it reads, it doesn't advise.

## 11. What's next
On-page word highlighting anchored to the paper · practice mode that tracks words the user asked about and replays them later · progress for adult-ed programs (opt-in) · more languages · offline mode with on-device OCR.

## 12. Schedule
| Day | Goal |
|-----|------|
| **Wed Dec 2** | Lock name; new public repo; commit this brief; core modules + vitest passing |
| **Thu Dec 3** | Live Review 12 pm ET; lens: capture → RSG vision → panel → TTS + highlight (criteria 1–2) |
| **Fri Dec 4** | Simplify + NumberGuard, word help, form helper (criteria 3–6); run LEAF |
| **Sat Dec 5** | Design pass, bug fixes, print props, `docs/decisions.md`, `docs/limitations.md` |
| **Sun Dec 6** | Record + edit video (aha shot in first 10 s: label → highlighted read-aloud) |
| **Mon Dec 7** | Devpost write-up, final checks, **submit by noon Central** (buffer before 4 pm cutoff) |

Cut order if behind: form helper → word help → (keep read + no-guess + simplify + NumberGuard no matter what).
