/**
 * VoiceCommands — turns what the speech recognizer heard into a GlowCommand (or nothing).
 *
 * Pure logic, no Lens Studio. The lens feeds each FINAL transcript to matchVoiceCommand() and runs the
 * command through the same router as the keys and the hand gestures.
 *
 * Safety: Glow listens all the time, so room talk must not trigger it. A transcript is a command only when
 * the WHOLE utterance is one of the phrases below (after dropping case, punctuation and polite filler like
 * "hey Glow" / "please"). "Don't read this", "can you read this part to Bob" and "stop by the store" are not
 * commands. Several different commands in one utterance are not a command either.
 */

import { GlowCommand } from "./GlowCommands";

/** Words that may surround a command without changing it: "Hey Glow, read this please." */
const FILLER = new Set(["hey", "ok", "okay", "glow", "please", "now", "just", "and", "then"]);

/** Whole-utterance phrases per command (lowercase, no punctuation). */
const PHRASES: ReadonlyArray<readonly [GlowCommand, readonly string[]]> = [
  [GlowCommand.READ, [
    "read this", "read that", "read it",
    "read this to me", "read that to me", "read it to me",
    "read this out loud", "read that out loud", "read it out loud",
    "read this aloud", "read that aloud", "read it aloud",
  ]],
  [GlowCommand.SIMPLIFY, [
    "simpler", "say it simpler", "say that simpler", "say this simpler",
    "make it simpler", "make that simpler", "make this simpler",
    "simplify", "simplify it", "simplify this", "simplify that",
  ]],
  [GlowCommand.ORIGINAL, [
    "original", "the original", "show original", "show the original",
    "original text", "the original text", "read the original",
  ]],
  [GlowCommand.STOP, ["stop", "stop reading", "stop talking", "stop it", "be quiet"]],
  [GlowCommand.HIDE_PANEL, ["hide", "hide it", "hide text", "hide the text", "hide panel", "hide the panel", "close"]],
  [GlowCommand.SHOW_PANEL, ["show", "show it", "show text", "show the text", "show panel", "show the panel"]],
  [GlowCommand.NEXT_PAGE, ["next", "next page"]],
];

const LOOKUP: ReadonlyMap<string, GlowCommand> = new Map(
  PHRASES.flatMap(([command, phrases]) => phrases.map((p) => [p, command] as const)),
);

/** Lowercase, apostrophes dropped, other punctuation to spaces, single spaces, no polite filler. */
export function normalizeUtterance(text: unknown): string {
  if (typeof text !== "string") return "";
  const words = text
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((w) => w !== "" && !FILLER.has(w));
  return words.join(" ");
}

/** The command the transcript asks for, or null when it is not (only) a command. */
export function matchVoiceCommand(transcript: unknown): GlowCommand | null {
  return LOOKUP.get(normalizeUtterance(transcript)) ?? null;
}

/** Every phrase Glow understands, for the help text and the tests. */
export function voicePhrases(): ReadonlyArray<{ command: GlowCommand; phrases: readonly string[] }> {
  return PHRASES.map(([command, phrases]) => ({ command, phrases }));
}
