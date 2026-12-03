# Claude Code prompt — Glow: audio-first + panel on request + gestures

Paste everything below the line into Claude Code, run from C:\Users\Phestes\Documents\SpecsLens\ReadLens

---

You are working on Glow (repo root: C:\Users\Phestes\Documents\SpecsLens\ReadLens, Lens project: lens-new\Glow\Glow.esproj). main is at 9dccec9. Read docs/decisions.md first.

## Product decision (new, record it in docs/decisions.md)
1. Default output is AUDIO: Glow reads the text aloud. The panel is HIDDEN by default.
2. The panel appears only on request (gesture, key, or voice). Existing panel rules still apply: below eye line + right of center, text only, max 6 lines/page, auto-hide 5 s, keeps the center of view open.
3. Discreet hand gestures are an input path for users in public. Audience is now: low literacy, low vision, dyslexia.

## Hard rules
- Do NOT modify existing core modules (NumberGuard, DateReader, RomanNumerals, ConfidenceGate, ReadResult, PanelPager) or their tests. New modules are fine.
- Keep every existing key binding. Keys, gestures and voice must call the SAME command handlers.
- No new packages without asking me first.
- After each step: run `npx vitest run`, report the test count, then `git add -A`, commit, and stop so I can check it in Preview. I push from cmd with `git push origin main`.

## Step 1 — Command router (core, pure TypeScript, testable)
Create a core module `GlowCommands` with commands: READ, TOGGLE_PANEL, NEXT_PAGE, HIDE_PANEL, STOP.
Create a core module `GestureRouter` that turns raw gesture events into commands:
- right pinch held >= 500 ms → READ (a shorter right pinch does nothing)
- left pinch (down) → TOGGLE_PANEL
- grab begin (either hand) → STOP
- debounce: ignore repeat commands within 300 ms
Inject time (a clock function) so tests don't use real timers.
Write vitest tests for every rule above, including: short pinch ignored, hold exactly 500 ms fires once, debounce, grab during reading.

## Step 2 — Audio-first read-aloud with word timing
- In the lens, after a read passes ConfidenceGate, speak the text. Check the Lens Studio docs first and tell me which you'll use before writing code:
  a) Snap's TextToSpeechModule, if it works on Spectacles and returns per-word timing, or
  b) OpenAI TTS through RemoteServiceGateway (same token path GlowReader already uses), with estimated word timing.
- If ConfidenceGate rejects: speak only the can't-read message. Never speak a guess.
- STOP silences audio immediately.
- Panel stays hidden during read-aloud unless requested.

## Step 3 — Panel on request + word highlight
- Panel hidden by default. TOGGLE_PANEL shows/hides it.
- While audio plays and the panel is open, highlight the current word in sync with the audio timing.
- Keys: keep 1, 2, N, H. Add P = TOGGLE_PANEL, S = STOP.

## Step 4 — Gesture adapter (lens side, thin)
- Create `GlowGestures.ts` that uses `require('LensStudio:GestureModule')` (prefer the filtered pinch events), plus grab begin, and feeds GestureRouter.
- Do NOT use palm tap (Snap is deprecating it for lenses).
- Wrap setup in try/catch so Lens Studio Preview doesn't crash where GestureModule events don't fire; log "GestureModule unavailable in Preview" once.
- Add to docs/decisions.md: "Gesture adapter written to the Snap GestureModule API, not yet verified on hardware. Keys stand in for gestures in Preview: 1 = pinch-and-hold (read), P = left pinch (panel), S = grab (stop)."

## Step 5 — Report
List: files changed, test count before/after, the commit hashes, and anything you could not verify.

## Preview check findings (Dec 2, 6:12 PM) — fix these in Step 3
- Key 1: shows "reading" for a few seconds, then the panel text appears. Works.
- Panel position: lower section, just LEFT of center. Rule says right of center. Fix.
- Panel auto-advances through 3 pages, about 7 s each, then hides. Rule says auto-hide 5 s, and paging is user-controlled with N. Fix: no auto-advance; each page stays until N, auto-hide 5 s after the last action.
- Key N: does nothing (pressed twice while text was showing). Fix and add a test for paging.
- Key H: hides the panel. Works.
- Read-aloud (Step 2, 6:29 PM): works, clear audio, panel stays empty. Issue: "EXP" spoken as the word "exp". Fix in SpeechText (spoken form only; panel keeps printed text): expand common label abbreviations, e.g. EXP → expiration, MG → milligrams, ML → milliliters, QTY → quantity, TAB/TABS → tablet/tablets, CAP/CAPS → capsule/capsules, RX → prescription, LOT → lot. Add tests.
- Can't-read (key 2, 6:32 PM): panel shows the message and the voice starts, but audio cuts off right after "clearly" with a clipped "thump", so "Move a little closer." is never heard. Likely cause: panel auto-hide (or a pager timer) calls hide, and hide stops audio. Fix: the panel auto-hide must NOT stop audio; only explicit H/STOP/new read stop audio. Also don't hide the can't-read panel until speech finishes. Add a test if this logic is in core.
