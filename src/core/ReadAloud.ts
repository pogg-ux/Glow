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
import { buildSpeech } from "./SpeechText";
import { computeWordTimings } from "./WordTimer";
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
}

export function planSpeech(decision: GateDecision | null): SpeakPlan | null {
  if (!decision) return null;
  if (decision.action === "read") {
    const plan = buildSpeech(decision.text);
    if (plan.speech.trim() === "") return null;
    return { speech: plan.speech, displayText: decision.text, spokenWords: plan.spokenWords, isCantRead: false };
  }
  return { speech: CANT_READ_MESSAGE, displayText: CANT_READ_MESSAGE, spokenWords: null, isCantRead: true };
}

/** Estimated per-word timing once the real audio length is known. */
export function timingsFor(plan: SpeakPlan, audioMs: number): WordTiming[] {
  if (plan.isCantRead || plan.spokenWords === null) return [];
  return computeWordTimings(plan.displayText, audioMs, { spokenWords: plan.spokenWords });
}
