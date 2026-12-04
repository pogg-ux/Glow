/**
 * PlainWords — the plain-words guard for word definitions (same idea as NumberGuard).
 *
 * A definition Glow speaks must be in everyday words:
 *  - every word is 5 letters or fewer, or is on the common-words list (CommonWords.ts, with the usual endings), and
 *  - no word comes from the same root as the word being defined ("Drowsiness means being drowsy" explains nothing).
 * The word being defined itself is allowed (the sentence starts with it). False rejects are fine (Glow retries
 * once with a stricter prompt, then says it cannot say it simply); false accepts are not.
 *
 * Pure logic, no Lens Studio code.
 */

import { COMMON_WORDS } from "./CommonWords";

/** Words this short are always allowed. */
export const FREE_LETTERS = 5;

/** Endings tried when looking a word up: "swelling" -> "swell", "sleepy" -> "sleep", "tablets" -> "tablet". */
const ENDINGS = ["s", "es", "ed", "d", "ing", "ly", "er", "est", "y"];
/** Beginnings stripped when comparing roots: "refill" shares a root with "fill". */
const PREFIXES = ["re", "un", "dis", "mis", "non", "pre", "over", "under", "anti"];

/** The words of a text: lowercase letter runs ("person's" gives "person" and "s"; "x-ray" gives "x" and "ray"). */
export function wordsIn(text: string): string[] {
  return text.toLowerCase().match(/[a-z]+/g) ?? [];
}

/** The word and the stems it could be built from. */
function baseForms(w: string): string[] {
  const forms = [w];
  for (const e of ENDINGS) if (w.endsWith(e) && w.length - e.length >= 3) forms.push(w.slice(0, -e.length));
  if (w.endsWith("ied") || w.endsWith("ies")) forms.push(w.slice(0, -3) + "y");
  for (const f of forms.slice()) {
    forms.push(f + "e"); // "hoping" -> "hop" -> "hope"
    if (f.length > 2 && f[f.length - 1] === f[f.length - 2]) forms.push(f.slice(0, -1)); // "running" -> "runn" -> "run"
  }
  return forms;
}

/** True if the word is short enough, or everyday (on the list, with the usual endings). */
export function isPlainWord(word: string): boolean {
  const w = word.toLowerCase();
  if (w.length <= FREE_LETTERS) return true;
  return baseForms(w).some((f) => COMMON_WORDS.has(f));
}

function stripPrefix(w: string): string {
  for (const p of PREFIXES) if (w.startsWith(p) && w.length - p.length >= 4) return w.slice(p.length);
  return w;
}

function commonPrefixLength(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/**
 * Do these two words look like they come from the same root? Strict on purpose: "drowsiness"/"drowsy",
 * "sleep"/"sleepy", "refill"/"fill", "pain"/"painful". Words under 4 letters never do.
 */
export function sharesRoot(a: string, b: string): boolean {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  for (const p of new Set([x, stripPrefix(x)])) {
    for (const q of new Set([y, stripPrefix(y)])) {
      if (p.length < 4 || q.length < 4) continue;
      const lcp = commonPrefixLength(p, q);
      if (lcp >= 5 || (lcp >= 4 && lcp >= Math.min(p.length, q.length) - 1)) return true;
    }
  }
  return false;
}

/** Words of the sentence that are not everyday (not on the list, longer than 5 letters). The target word is skipped. */
export function findHardWords(sentence: string, target: string): string[] {
  const t = target.toLowerCase();
  const out: string[] = [];
  for (const w of wordsIn(sentence)) {
    if (w === t || isPlainWord(w) || out.includes(w)) continue;
    out.push(w);
  }
  return out;
}

/**
 * Acronyms and abbreviations in the sentence: ALL-CAPS runs of 2+ letters ("OTC", "FDA") and "Rx". They are short, so
 * the length rule would let them through, but they are no plainer than the long words they stand for. The word being
 * defined may be one itself.
 */
export function findAcronyms(sentence: string, target: string): string[] {
  const t = target.toLowerCase();
  const out: string[] = [];
  for (const w of sentence.match(/[A-Za-z]+/g) ?? []) {
    const abbreviation = (w.length >= 2 && w === w.toUpperCase()) || w === "Rx";
    if (abbreviation && w.toLowerCase() !== t && !out.includes(w)) out.push(w);
  }
  return out;
}

/** Words of the sentence that share a root with the target (the target itself is fine). */
export function findSameRootWords(sentence: string, target: string): string[] {
  const t = target.toLowerCase();
  const out: string[] = [];
  for (const w of wordsIn(sentence)) {
    if (w === t || out.includes(w)) continue;
    if (sharesRoot(w, t)) out.push(w);
  }
  return out;
}

export interface PlainCheck {
  ok: boolean;
  /** "" when ok; same-root is reported before hard-words. */
  reason: "" | "same-root" | "hard-words";
  /** The words to avoid on a retry: the same-root words, or the hard words. */
  words: string[];
}

/** The whole check for one definition sentence. */
export function checkPlain(sentence: string, target: string): PlainCheck {
  const sameRoot = findSameRootWords(sentence, target);
  if (sameRoot.length > 0) return { ok: false, reason: "same-root", words: sameRoot };
  const hard = [...findAcronyms(sentence, target), ...findHardWords(sentence, target)];
  if (hard.length > 0) return { ok: false, reason: "hard-words", words: hard };
  return { ok: true, reason: "", words: [] };
}
