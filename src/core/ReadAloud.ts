/**
 * ReadAloud — decides what Glow says out loud after the confidence gate.
 *
 *  - Gate said "read": say the printed text (SpeechText adds the spoken form of dates and roman numerals).
 *  - Gate said "reject": say ONLY the fixed can't-read message. Never the model's text, never a guess.
 *  - No decision (offline, no token, error): say nothing.
 *
 * Pure logic. The lens turns the plan into audio (OpenAI text-to-speech through RemoteServiceGateway).
 */

import { CANT_READ_MESSAGE } from "./ConfidenceGate";
import type { GateDecision } from "./ConfidenceGate";
import { SIMPLIFIED_SPOKEN_PREFIX, SIMPLIFY_REJECTED_SPOKEN_PREFIX } from "./Simplify";
import { buildSpeech } from "./SpeechText";
import { computeWordTimings, splitWords, wordIndexAt } from "./WordTimer";
import type { WordTiming } from "./WordTimer";

export interface SpeakPlan {
  /** Send this to text-to-speech. */
  speech: string;
  /** The text on the panel (for the word highlight). Same as speech for the can't-read message. */
  displayText: string;
  /** Spoken form of each display word; null for the can't-read message (no highlight needed). */
  spokenWords: string[] | null;
  /** True when this is the fixed can't-read message. */
  isCantRead: boolean;
  /** Spoken before the text but not shown ("Simplified:"); already included in `speech`. "" if none. */
  prefix: string;
  /** Resumed reading: the first `skipWords` words of the panel text are not spoken (their timings are placeholders). */
  skipWords?: number;
  /** Resumed reading: characters of the panel text before the first spoken word. */
  skipChars?: number;
}

export function planSpeech(decision: GateDecision | null): SpeakPlan | null {
  if (!decision) return null;
  if (decision.action === "read") return planTextSpeech(decision.text);
  return { speech: CANT_READ_MESSAGE, displayText: CANT_READ_MESSAGE, spokenWords: null, isCantRead: true, prefix: "" };
}

/** Speech for a text that is already known to be fine to read (the original, or a guarded simplification). */
export function planTextSpeech(text: string, prefix: string = ""): SpeakPlan | null {
  const plan = buildSpeech(text);
  if (plan.speech.trim() === "") return null;
  return {
    speech: prefix ? `${prefix} ${plan.speech}` : plan.speech,
    displayText: text,
    spokenWords: plan.spokenWords,
    isCantRead: false,
    prefix,
  };
}

/**
 * Resume reading at word number `fromWord` of the panel text: speaks from there to the end, without the
 * "Simplified:" prefix. Null when there is nothing to say.
 */
export function planResumeSpeech(text: string, fromWord: number): SpeakPlan | null {
  const words = splitWords(text);
  if (words.length === 0) return null;
  const k = Math.min(Math.max(0, Math.floor(fromWord)), words.length - 1);
  const plan = planTextSpeech(text.slice(words[k]!.charStart));
  if (plan === null) return null;
  return k === 0 ? plan : { ...plan, skipWords: k, skipChars: words[k]!.charStart };
}

/** The original, read again because a rewrite was rejected: says so first. */
export function planRejectedSimplifySpeech(originalText: string): SpeakPlan | null {
  return planTextSpeech(originalText, SIMPLIFY_REJECTED_SPOKEN_PREFIX);
}

/** A guarded simplification: spoken with "Simplified:" first. */
export function planSimplifiedSpeech(text: string): SpeakPlan | null {
  return planTextSpeech(text, SIMPLIFIED_SPOKEN_PREFIX);
}

/** Estimated per-word timing once the real audio length is known. */
export function timingsFor(plan: SpeakPlan, audioMs: number): WordTiming[] {
  if (plan.isCantRead || plan.spokenWords === null) return [];
  const skip = plan.skipWords ?? 0;
  if (skip > 0) {
    // Resumed reading: the timings still cover the whole panel text, so the page and the highlight line up.
    // The skipped words are placeholders at time 0; the spoken words follow, shifted to their real positions.
    const skipChars = plan.skipChars ?? 0;
    const lead: WordTiming[] = [];
    for (let i = 0; i < skip; i++) lead.push({ word: "", index: i, charStart: 0, charEnd: 0, startMs: 0, endMs: 0 });
    const spoken = computeWordTimings(plan.displayText, audioMs, { spokenWords: plan.spokenWords })
      .map((t, i) => ({ ...t, index: skip + i, charStart: t.charStart + skipChars, charEnd: t.charEnd + skipChars }));
    return [...lead, ...spoken];
  }
  if (!plan.prefix) return computeWordTimings(plan.displayText, audioMs, { spokenWords: plan.spokenWords });
  // The spoken prefix takes audio time but is not on the panel: time it with the text, then drop its words,
  // so the highlight starts on the first shown word only when the prefix has been said.
  const lead = splitWords(plan.prefix).map((w) => w.word);
  const shift = plan.prefix.length + 1;
  return computeWordTimings(`${plan.prefix} ${plan.displayText}`, audioMs, { spokenWords: [...lead, ...plan.spokenWords] })
    .slice(lead.length)
    .map((t, i) => ({ ...t, index: i, charStart: t.charStart - shift, charEnd: t.charEnd - shift }));
}

/** Which timed word to highlight at audio time tMs: -1 until the first shown word starts (e.g. during "Simplified:"). */
export function wordAt(timings: readonly WordTiming[], tMs: number): number {
  if (timings.length === 0 || tMs < timings[0]!.startMs) return -1;
  return wordIndexAt(timings, tMs);
}
