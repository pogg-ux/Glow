/**
 * Simplify — "Say it simpler" (design brief criteria 3 and 4).
 *
 * The model rewrites the last read text in plain language. Safety rule 2: every number, dose, date,
 * amount and unit must survive exactly, so the rewrite goes through NumberGuard. If any number is
 * dropped, changed, added or reordered (or the reply is empty), the rewrite is thrown away and the
 * ORIGINAL text is read again. A simplified text is always labeled SIMPLIFIED on the panel and is
 * spoken with "Simplified:" first. Pure logic; the lens does the model call.
 */

import { chooseSimplified } from "./NumberGuard";

/** Shown on the panel whenever the simplified text is on screen. */
export const SIMPLIFIED_LABEL = "SIMPLIFIED";
/** Spoken before the simplified text. */
export const SIMPLIFIED_SPOKEN_PREFIX = "Simplified:";

/** Spoken before the original when a rewrite was rejected, so the listener knows why they hear the original. */
export const SIMPLIFY_REJECTED_SPOKEN_PREFIX = "I couldn't simplify that safely. Here is the original.";

export type SimplifyRejectReason = "empty" | "numbers";

export type SimplifyOutcome =
  | { kind: "simplified"; text: string }
  | {
      kind: "original";
      /** The original text, to be shown and read again. */
      text: string;
      reason: SimplifyRejectReason;
      /** Counts only (never the numbers themselves), safe to log. */
      detail: string;
    };

/** Strip what a chat model likes to wrap around a plain answer: code fences, a "Simplified:" label, quotes. */
export function cleanSimplifyReply(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let s = raw.replace(/\r\n?/g, "\n").trim();
  const fence = /^```[a-zA-Z]*\n([\s\S]*?)\n?```$/.exec(s);
  if (fence) s = fence[1]!.trim();
  s = s.replace(/^\s*simplified\s*(version)?\s*:\s*/i, "");
  const quoted = /^(["“])([\s\S]*)(["”])$/.exec(s);
  if (quoted && !quoted[2]!.includes('"')) s = quoted[2]!.trim();
  return s.trim();
}

/** Decide what to show and read: the simplified text if every number survived, otherwise the original. */
export function decideSimplify(original: string, rawReply: unknown): SimplifyOutcome {
  const reply = cleanSimplifyReply(rawReply);
  if (reply === "") {
    return { kind: "original", text: original, reason: "empty", detail: "empty reply" };
  }
  const choice = chooseSimplified(original, reply);
  if (choice.use === "simplified") return { kind: "simplified", text: choice.text };
  const g = choice.guard;
  return {
    kind: "original",
    text: original,
    reason: "numbers",
    detail: `missing ${g.missing.length}, added ${g.added.length}, reordered ${g.reordered}`,
  };
}
