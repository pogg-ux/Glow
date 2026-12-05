# Glow — Veo shot prompts v2 (montage → Lens Studio cut)

Structure: 4 short AI clips, different people in different places, each ending on a discreet hand gesture → hard cut to real Lens Studio Preview footage of Glow.

Budget: about 3 Veo Fast clips per day in the Gemini app (resets daily; limits can change). Flow credits are a backup.
Each Veo clip is about 8 s; trim each to the best 3–4 s in the edit.

## Labeling (required)
- AI clips: corner label for the whole clip → **"AI-generated concept"**
- Preview clips: corner label → **"Real: Lens Studio Preview"**
- Voiceover line: "Built for Specs. Tested in Lens Studio Preview."
- Glasses: describe the look, never the brand. Use the same phrase in every prompt for consistency:
  **"thick black augmented-reality glasses with a wide frame"**

## Shot list (final, Dec 4)

Actors: a consenting friend (A, B) and Philip (C, D). Attach the actor's front-facing portrait as the reference image.
Every Preview cut reads the medication label (docs/props/med-label.png), so A–C show a prescription box. D shows a utility bill and has no Preview cut after it.
Gestures must match the build: right pinch-and-hold = read, left pinch = panel, grab = stop.

Rules learned from the first takes:
- Put the must-haves at the top of the prompt as a numbered "MOST IMPORTANT" list.
- The pinch is in the air, a hand's width away from the box; the other hand alone holds the box. Otherwise Veo pinches the box corner.
- The prop stays up until the cut (A–C). Only D puts the paper down.
- Clear, untinted lenses. No signs, screens or text anywhere (Veo invents fake words on signs).
- Lips closed; no glowing display in front of the glasses (all Glow UI comes from Preview).

### A — Bus, prescription box (friend). Status: redo with the rewritten prompt (pinch touched the box)
MOST IMPORTANT: left hand holds a small white prescription box at chest height the entire clip; at ~3 s the right hand pinches in the empty air beside her shoulder, away from the box, holds 1 s, relaxes to lap; eyes on the box; lips closed; clear untinted lenses.
Scene: modern city bus at midday, half full, blue-gray seats, yellow poles, sunny street outside, nobody notices. Medium shot from across the aisle, waist up, both hands and the box in frame. Documentary look, quiet bus ambience. No signs or text.

### B — Pharmacy counter, low vision (friend). Status: redo (tinted lenses, fake-text sign, pinch touched the box)
MOST IMPORTANT: same four points as A, plus no overhead signs (plain shelving only).
Action: brings the box close and squints hard (0–2 s), lowers it to chest height, air pinch with the right hand (~3 s), squint softens, relieved nod. Same green sleeveless top and tattoos as A.
Scene: small neighborhood pharmacy pickup counter, out-of-focus shelves of plain white and amber bottles, pharmacist in a white coat not looking at her. Medium close-up from 45 degrees, soft fluorescent light.

### C — Work truck cab, dyslexia (Philip). Status: KEEP (gemini_generated_video_ec8bd38b.mp4), cut 0.5–3.5 s
Navy work shirt, no logos; prescription box in the left hand the whole clip; right-hand air pinch ~2.3 s; listens; nods. Parked pickup cab at an industrial lot, clipboard, gloves and coffee on the passenger seat. Replaces the restaurant menu (menu didn't match the label read in Preview).

### D — Kitchen table, utility bill (Philip). Status: KEEP (gemini_generated_video_cf0189b0.mp4), cut 1.5–6.0 s (or to 8 s under the closing line)
Gray T-shirt; holds a bill with a red bar across the top; right-hand pinch ~2.5 s; frown eases; sets the bill down; relieved smile. Morning kitchen, coffee mug, envelopes, keys, slow push-in.

Spare: gemini_generated_video_96a807a9.mp4 (bus with a form; clean air pinch 3.5–5.0 s; drops the form at 6.5 s).

## Stat card (opening, about 8 s, lines appear one at a time — numbers only, no sources on screen)
1 — **28% — about 59 million** U.S. adults struggle with everyday reading.
2 — **about 49.5 million** U.S. adults have trouble seeing, even with glasses or contacts.
3 — **5–10% of people**, possibly as many as 17%, have dyslexia.
4 — (optional) **2.2 billion** people worldwide have a vision impairment.

Small numbers 1–4 on the card match the credits card. Do NOT add these together; the groups overlap.

## Credits card (end, after "Glow — reads with you.", about 6 s)
**Sources**
1. NCES, PIAAC 2023 (literacy Level 1 or below, ages 16–65); count: ProLiteracy
2. American Foundation for the Blind, from the 2024 National Health Interview Survey
3. University of Michigan Dyslexia Help
4. World Health Organization, Blindness and vision impairment fact sheet

**Made with**
Concept clips: AI-generated (Google Veo) · Narration: AI voice (ElevenLabs) · Glow UI and voice: real Lens Studio Preview capture

## Devpost write-up — Sources section (paste as-is)
1. NCES, U.S. PIAAC 2023 results: 28% of U.S. adults scored at Level 1 or below in literacy. https://ies.ed.gov/learn/press-release/u-s-adults-score-par-international-average-literacy-skills-below-international-average-numeracy-and
   Count (58.9 million): ProLiteracy. https://www.proliteracy.org/news/us-adults-need-stronger-skills-to-thrive-in-a-changing-world/
2. American Foundation for the Blind: about 49.5 million U.S. adults report trouble seeing, even with glasses or contacts (2024 NHIS). https://afb.org/research-and-initiatives/statistics/adults
3. University of Michigan Dyslexia Help: an estimated 5–10% of the population, possibly as high as 17%. https://dyslexiahelp.umich.edu/answers/faq/
4. WHO: at least 2.2 billion people have a near or distance vision impairment. https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment
Note: these groups overlap and are not added together.

AI disclosure: Concept clips generated with Google Veo and labeled on screen. Narration voiced with ElevenLabs. All Glow interface and read-aloud audio is real Lens Studio Preview capture.

## Edit order (about 90 s)
1. Stat card (above).
2. A (bus) → pinch → **hard cut** → Preview: key 1 reads the label, audio plays.  [caption: "Preview: key 1 = pinch-and-hold"]
3. B (pharmacy) → pinch → **hard cut** → Preview: panel shown on request, word-by-word highlight.
4. C (work truck) → pinch → **hard cut** → Preview: "say it simpler", then W → pick a hard word → plain meaning → reading resumes.
5. Preview: blurry label → "can't read this clearly" rejection (honesty beat).
6. Terminal: tests passing.
7. D (kitchen, smiling) → "Glow — reads with you."
8. Credits card (sources + made with).

## Voiceover (ElevenLabs) — about 85 words, calm, warm voice
Mute the Veo clip audio. Leave the Preview segments silent of narration so Glow's own read-aloud voice is heard.

1. [stat card] "Fifty-nine million American adults struggle with everyday reading. Nearly fifty million have trouble seeing, even with glasses. And up to one in ten people have dyslexia. Labels, letters, forms. Print fights back."
2. [A, bus] "Glow reads with you. No phone. No talking out loud. Just a pinch."
3. [Preview cut] (no narration; Glow's real voice plays)
4. [B, pharmacy] "For low vision, it reads aloud."
5. [C, work truck] "For dyslexia, the words appear only when you ask, highlighted as they're read. Say it simpler, or ask what a word means."
6. [blurry rejection] "And when it can't read something clearly, it says so. It never guesses."
7. [tests] "Five hundred twenty-seven tests guard every number and date."
8. [D, kitchen] "Built for Specs. Tested in Lens Studio Preview. Glow. Reads with you."

## Rules
- Never dub ElevenLabs over Glow's own read-aloud; the lens voice in Preview must be the real output.
- Never show AI clips of the glasses' display/UI; all on-screen Glow UI comes from Preview.
- Check the hackathon rules on AI-generated footage before the final cut.
