/**
 * ConfidenceGate — decides "read it aloud" vs. "I can't read that clearly".
 *
 * Safety rule 1: no guessing. Any doubt => reject. The gate never returns
 * partial or repaired text.
 */

import { isParseFailure, parseReadResult } from "./ReadResult";
import type { ParseOutcome, ParseSuccess, ReadResult } from "./ReadResult";

export const CANT_READ_MESSAGE = "I can't read that clearly. Move a little closer.";

export interface GateOptions {
  /** Minimum confidence (0..1) required to read. Default 0.75. */
  minConfidence?: number;
  /** Minimum number of letters/digits in the text. Default 1. */
  minChars?: number;
}

export const DEFAULT_MIN_CONFIDENCE = 0.75;

export type RejectReason =
  | "parse-error"
  | "unreadable"
  | "low-confidence"
  | "empty-text";

export type GateDecision =
  | { action: "read"; text: string; confidence: number }
  | { action: "reject"; message: string; reason: RejectReason; detail?: string };

function reject(reason: RejectReason, detail?: string): GateDecision {
  return { action: "reject", message: CANT_READ_MESSAGE, reason, detail };
}

/** Gate an already-parsed result (or a failed parse). */
export function gate(outcome: ParseOutcome, options: GateOptions = {}): GateDecision {
  const minConfidence = options.minConfidence ?? DEFAULT_MIN_CONFIDENCE;
  const minChars = options.minChars ?? 1;

  if (isParseFailure(outcome)) return reject("parse-error", outcome.error);

  const r: ReadResult = (outcome as ParseSuccess).value;
  if (r.unreadable) return reject("unreadable");
  if (!(r.confidence >= minConfidence)) {
    return reject("low-confidence", `confidence ${r.confidence} < ${minConfidence}`);
  }

  const meaningful = r.text.replace(/[^\p{L}\p{N}]/gu, "").length;
  if (meaningful < minChars) return reject("empty-text");

  return { action: "read", text: r.text, confidence: r.confidence };
}

/** Convenience: parse the raw model reply and gate it in one step. */
export function gateRaw(raw: unknown, options: GateOptions = {}): GateDecision {
  return gate(parseReadResult(raw), options);
}
