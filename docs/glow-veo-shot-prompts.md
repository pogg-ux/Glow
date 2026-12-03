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

## Shot list

### A — Bus / crowd (discreet use) — TONIGHT
Medium shot on a busy city bus at midday. A woman in her 30s wearing thick black augmented-reality glasses with a wide frame holds a folded letter. Without looking up, she makes a small pinch with her right thumb and index finger at chest height and holds it for a moment, then relaxes and listens. Nobody around her notices. Natural light, realistic, handheld documentary style. No on-screen text.

### B — Pharmacy (low vision) — TONIGHT
Medium close-up at a pharmacy counter. A woman in her 70s wearing thick black augmented-reality glasses with a wide frame holds a small medication box close to her face, squinting. She makes a small pinch with her right thumb and index finger near her chest, lowers the box and listens, relieved. Soft fluorescent light, realistic. No on-screen text.

### C — Restaurant menu with friends (dyslexia) — TONIGHT
Busy casual restaurant, evening. A young man in his 20s wearing thick black augmented-reality glasses with a wide frame sits with two friends who are laughing and talking. He holds a printed menu, makes a quick small pinch with his right hand below the table edge, then glances at the menu with confidence and points to an item. His friends don't notice. Warm light, realistic. No on-screen text.

### D — Kitchen table mail (closing) — THURSDAY
Close-up at a kitchen table, morning. A middle-aged man wearing thick black augmented-reality glasses with a wide frame holds a utility bill. He makes a small pinch with his left thumb and index finger, reads, nods, sets the bill down and smiles. Warm light, slow push-in, realistic. No on-screen text.

### Spare — Job application at a library — FRI/SAT if budget allows
Young man at a library table with a job application form, wearing thick black augmented-reality glasses with a wide frame. He makes a small pinch with his right hand, then fills in the form steadily with a pen. Quiet, focused, realistic. No on-screen text.

## Stat card (opening, about 8 s, lines appear one at a time — numbers only, no sources on screen)
1 — **28% — about 59 million** U.S. adults struggle with everyday reading.
2 — **9.5% — about 32 million** Americans can't see clearly, even with their glasses.
3 — **5–17% — an estimated 17 to 58 million** Americans have dyslexia.
4 — (optional) **2.2 billion** people worldwide have a vision impairment.

Small numbers 1–4 on the card match the credits card. Do NOT add these together; the groups overlap.

## Credits card (end, after "Glow — reads with you.", about 6 s)
**Sources**
1. NCES, PIAAC 2023 (literacy Level 1 or below, ages 16–65); count: ProLiteracy
2. CDC Vision and Eye Health Surveillance System, 2024 estimates
3. University of Michigan Dyslexia Help (5–17% range) × U.S. Census population, July 2025 (341.8M)
4. World Health Organization, Blindness and vision impairment fact sheet

**Made with**
Concept clips: AI-generated (Google Veo) · Narration: AI voice (ElevenLabs) · Glow UI and voice: real Lens Studio Preview capture

## Devpost write-up — Sources section (paste as-is)
1. NCES, U.S. PIAAC 2023 results: 28% of U.S. adults scored at Level 1 or below in literacy. https://ies.ed.gov/learn/press-release/u-s-adults-score-par-international-average-literacy-skills-below-international-average-numeracy-and
   Count (58.9 million): ProLiteracy. https://www.proliteracy.org/news/us-adults-need-stronger-skills-to-thrive-in-a-changing-world/
2. CDC VEHSS: 32.17 million people in the U.S. (9.46%) had presenting visual acuity loss in 2024. https://www.cdc.gov/visionhealth/vehss/estimates/vision-loss-prevalence.html
3. University of Michigan Dyslexia Help: an estimated 5–10% of the population, up to 17%. https://dyslexiahelp.umich.edu/answers/faq/
   Applied to the U.S. Census Vintage 2025 population of 341.8 million. https://census.gov/newsroom/press-releases/2026/population-growth-slows.html
4. WHO: at least 2.2 billion people have a near or distance vision impairment. https://www.who.int/news-room/fact-sheets/detail/blindness-and-visual-impairment
Note: these groups overlap and are not added together.

AI disclosure: Concept clips generated with Google Veo and labeled on screen. Narration voiced with ElevenLabs. All Glow interface and read-aloud audio is real Lens Studio Preview capture.

## Edit order (about 90 s)
1. Stat card (above).
2. A (bus) → pinch → **hard cut** → Preview: key 1 reads the label, audio plays.  [caption: "Preview: key 1 = pinch-and-hold"]
3. B (pharmacy) → pinch → **hard cut** → Preview: panel shown on request, word-by-word highlight.
4. C (restaurant) → pinch → **hard cut** → Preview: "say it simpler" (if built) or next page.
5. Preview: blurry label → "can't read this clearly" rejection (honesty beat).
6. Terminal: tests passing.
7. D (kitchen, smiling) → "Glow — reads with you."
8. Credits card (sources + made with).

## Voiceover (ElevenLabs) — about 85 words, calm, warm voice
Mute the Veo clip audio. Leave the Preview segments silent of narration so Glow's own read-aloud voice is heard.

1. [stat card] "Fifty-nine million American adults struggle with everyday reading. Thirty-two million can't see clearly, even with their glasses. As many as fifty-eight million live with dyslexia. Labels, letters, forms. Print fights back."
2. [A, bus] "Glow reads with you. No phone. No talking out loud. Just a pinch."
3. [Preview cut] (no narration; Glow's real voice plays)
4. [B, pharmacy] "For low vision, it reads aloud."
5. [C, restaurant] "For dyslexia, the words appear only when you ask, highlighted as they're read."
6. [blurry rejection] "And when it can't read something clearly, it says so. It never guesses."
7. [tests] "239 tests guard every number and date."
8. [D, kitchen] "Built for Specs. Tested in Lens Studio Preview. Glow. Reads with you."

## Rules
- Never dub ElevenLabs over Glow's own read-aloud; the lens voice in Preview must be the real output.
- Never show AI clips of the glasses' display/UI; all on-screen Glow UI comes from Preview.
- Check the hackathon rules on AI-generated footage before the final cut.
