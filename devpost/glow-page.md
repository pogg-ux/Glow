# Glow

## Hook

Look at a medication label, say "read this," and Glow reads it to you out loud through your Specs, privately, without guessing and without changing a single number.

## Problem: why it matters

About 59 million U.S. adults (28%) read at PIAAC Level 1 or below. About 49.5 million U.S. adults report trouble seeing even with glasses or contacts. An estimated 5 to 10% of people have dyslexia, and possibly up to 17%. These groups overlap, so the numbers can't be added together. All of them hit the same wall: the page is right there, and getting its words is hard.

The page is not optional. It is a medication label, a job application, a bill, a notice from school or work. Getting it wrong has a real cost: a missed dose, a missed deadline, a form filled in wrong.

Today the help for this is awkward and public. Holding a phone up to a page, or talking to a device, tells everyone around you that you can't read it. Many tools are built for people who can't see at all, so they only give audio. Glow is for people who can see the page and still can't easily use it, and it is built to be private.

## What it does

1. **Read.** Look at the text and say "read this," press a key in the Preview, or do a right-hand pinch and hold. Glow takes one picture and reads the text out loud, word for word. If the picture is too blurry or cut off, it says "I can't read that clearly. Move a little closer." It never guesses.
2. **Panel, on request.** The text stays out of your view until you ask for it (a left pinch, or "show text"). When the panel is open, the word being spoken is highlighted so you can follow along. It stays small, below your eye line, so the page you are holding stays in view.
3. **Say it simpler.** Glow rewrites the text in plain words. It is always announced ("Simplified:") and labeled SIMPLIFIED, and "original" brings the exact text back. Every number, dose, date, amount, unit and "not" must survive. If anything is dropped, changed or moved, Glow throws the rewrite away, says "I couldn't simplify that safely. Here is the original.", and reads the original.
4. **Word help.** Ask "what does drowsiness mean" and Glow says one short, plain sentence, then says the word again slowly. For medical words it adds "Check with your pharmacist." For legal words it adds "Ask the office." It never says a dose, and it never tells you what to do.
5. **Form help.** Not built yet. Reading a form field by field and explaining each one, without ever filling anything in, is the next feature (see "What's next").

Glow reads and explains. It does not give medical or legal advice.

## How we built it

- **Plan first.** We wrote a design brief before any code: the problem, the safety rules, six done criteria, and the architecture.
- **Claude Code, driving Lens Studio.** Claude Code wrote the project from that brief, working with Lens Studio through its MCP tools. The Lens Studio project itself was made in Lens Studio.
- **Pure core, thin lens.** All the logic lives in small TypeScript modules with no Lens Studio code in them: the confidence gate, the number guard, simplify, word help, voice and gesture matching, paging, the panel, and word timing. The lens script is a thin layer that connects the camera, OpenAI (vision and text-to-speech) and the Specs gestures to them. Every input (keys, voice, gestures) ends in one command handler, so each path does exactly the same thing.
- **Tested.** 527 unit tests in 23 files, all passing. They include the safety checks: a changed dose is rejected, a dropped "not" is rejected, room talk is not a command, and a word's meaning with a number in it is never spoken.
- **LEAF scenarios.** Each done criterion is written as a LEAF scenario that runs in the Lens Studio Preview with the real read path. The scenarios use our own props (a made-up medication label and a blurry copy of it), and a few use a canned model reply so a bad rewrite can be forced.
- **A human pass.** A person checked the Preview by eye, and we record the results honestly in `leaf/results.md`. That is two manual Preview passes (read verbatim, and the no-guess gate), plus LEAF runs on Dec 3: read verbatim, the no-guess gate, both Say it simpler checks and numbers kept all pass. Word help passes by eye.

## Design for Specs

- **Audio first.** Reading aloud is the default. Only the wearer hears it, and the text stays off screen unless asked for.
- **Additive display.** Specs shows black as clear, so a dark panel would only dim the page. Glow uses bright text with no background box.
- **Narrow field of view.** The panel is small, sits below eye line and a little right of center, and shows at most six short lines per page. "Next" moves on. The middle of your view stays open for the page.
- **Discreet gestures.** A right-hand pinch and hold reads, a left pinch opens or closes the panel, and a grab stops. You don't have to say anything out loud in public.
- **Short sessions.** One picture per request, no continuous video, which keeps heat and battery use low.

## Who it's for

Adults who can see the page but can't easily get its words: people with low literacy, trouble seeing, or dyslexia. Adult-education programs, workforce centers and caregivers are the other users we have in mind.

*Sources: ProLiteracy / NCES PIAAC 2023 (low literacy); American Foundation for the Blind, 2024 National Health Interview Survey (trouble seeing); University of Michigan Dyslexia Help (dyslexia).*

## Limitations

We would rather say these than have you find them:

- **Preview only.** Glow was built and tested in the Lens Studio Preview. It has not run on physical Specs.
- **Gestures are not verified, and voice is verified only in the Preview.** The hand-gesture code is tested with a fake module but has not been tried on a device. Saying "read this" into a headset mic worked in the Preview; it has not run on Specs. The keyboard keys always work.
- **The word highlight is an estimate.** Text-to-speech gives one total length, so the timing of each word is worked out from word length and punctuation and can drift. The highlight is on the panel, not on the paper.
- **It needs the internet and an OpenAI token.** The reading, the rewriting and the voice all go through OpenAI. No connection means no reading. Glow saves nothing, and what it read is forgotten on "hide", but the picture and text do go to that service for the request.
- **Simplify is strict on purpose,** so some rewrites will be rejected and you will hear the original instead. A false reject costs a re-read; a false accept could change a dose.
- **Word help is checked by eye.** Its LEAF scenario passed by eye; the rerun after the last timing fix is still pending.
- English only, and no form helper. There are three demo props (a medication label, a job application and a shut-off notice); only the label has been run through Glow so far.

## What's next

- **Form helper.** Glow reads a form one field at a time ("Next field: Date of birth. Write the month, day, and year.") and explains each field. It never fills in, suggests or stores an answer. It was cut for time.
- Run it on real Specs and tune the panel and gestures there.
- Highlight the word on the page itself, anchored to the paper.
- A practice mode that remembers the words you asked about and replays them later.
- Opt-in progress for adult-education programs.
- More languages, and an offline mode with on-device text recognition.

## Links

- **Repo:** https://github.com/pogg-ux/Glow
- **Video:** [VIDEO LINK]
