/**
 * SpeechText — what TTS says for a verbatim read.
 *
 * Normally the speech IS the printed text, unchanged. Two additions, both only
 * when the high-confidence rules are sure:
 *  - Numeric dates get their spoken form after them, so the user hears both:
 *      "Expiration date is 12/7"  ->  "Expiration date is 12 slash 7, or December seventh"
 *    Separators are spoken as words (slash / dash / dot) for every voice.
 *  - Roman numerals are read as arabic numbers, labeled as roman:
 *      "Type II"  ->  "Type roman numeral 2"
 *
 * spokenWords lines up 1:1 with the display words (WordTimer.splitWords), so
 * the highlight stays on "12/7" or "II" while the longer phrase is spoken.
 * The panel still shows the printed text.
 *  - Label abbreviations are spoken as words (see findAbbreviations): "Exp" -> "expiration".
 *  - SHOUTED words are spoken in normal case (see findShoutedWords): TTS says "DEMO" as "deemo", "demo" correctly.
 *    The panel keeps the printed text.
 */

import { findDates, spokenDate } from "./DateReader";
import type { FoundDate } from "./DateReader";
import { findRomanNumerals, spokenRoman } from "./RomanNumerals";
import type { FoundRoman } from "./RomanNumerals";
import { splitWords } from "./WordTimer";

export interface SpeechReplacement {
  start: number;
  end: number;
  /** Printed text. */
  raw: string;
  /** What is said instead. */
  spoken: string;
}

export interface SpeechPlan {
  /** Text to send to TTS. */
  speech: string;
  /** Spoken form of each display word, aligned with splitWords(text). */
  spokenWords: string[];
  /** Every change from the printed text. */
  replacements: SpeechReplacement[];
  /** Dates that got a spoken alternative. */
  dates: FoundDate[];
  /** Roman numerals that are read as arabic. */
  romans: FoundRoman[];
}

export interface FoundAbbreviation {
  start: number;
  end: number;
  raw: string;
  spoken: string;
}

/** Safe anywhere, but only in the casings label printers use (never plain lowercase "exp"). */
const WORD_ABBREVIATIONS: Readonly<Record<string, string>> = {
  EXP: "expiration", Exp: "expiration",
  QTY: "quantity", Qty: "quantity",
  RX: "prescription", Rx: "prescription",
};
/** Only right after a number ("250 mg", "2 TABS"): "cap" and "tab" are ordinary words otherwise. */
const UNIT_ABBREVIATIONS: Readonly<Record<string, string>> = {
  mg: "milligrams", MG: "milligrams", Mg: "milligrams",
  ml: "milliliters", mL: "milliliters", ML: "milliliters", Ml: "milliliters",
  TAB: "tablet", TABS: "tablets", CAP: "capsule", CAPS: "capsules",
};

/** Label abbreviations that TTS would say as nonsense words ("exp"). Spoken form only. */
export function findAbbreviations(text: string): FoundAbbreviation[] {
  const out: FoundAbbreviation[] = [];
  // No regex lookbehind: the Lens Studio script engine is not guaranteed to support it.
  const word = /[A-Za-z]+/g;
  let m: RegExpExecArray | null;
  while ((m = word.exec(text)) !== null) {
    const raw = m[0];
    const start = m.index;
    if (/\p{L}/u.test(text[start - 1] ?? "") || /[\p{L}\p{N}]/u.test(text[start + raw.length] ?? "")) continue;
    let spoken = WORD_ABBREVIATIONS[raw];
    if (spoken === undefined && UNIT_ABBREVIATIONS[raw] !== undefined && /\d\s?$/.test(text.slice(Math.max(0, start - 2), start))) {
      spoken = UNIT_ABBREVIATIONS[raw];
    }
    if (spoken !== undefined) out.push({ start, end: start + raw.length, raw, spoken });
  }
  return out;
}

/**
 * ALL-CAPS words that stay as printed: the abbreviations above (their own spoken form is applied separately) and
 * common acronyms, because lowercasing them ("fda", "hipaa") makes TTS say nonsense. Compared in upper case.
 */
const KEEP_CAPS: ReadonlySet<string> = new Set([
  ...Object.keys(WORD_ABBREVIATIONS), ...Object.keys(UNIT_ABBREVIATIONS),
  "HIPAA", "COVID", "CPAP", "ASAP", "USPS", "NASA", "FEDEX", "NOTE", "DOB", "SSN",
].map((w) => w.toUpperCase()));

/** Shouted words shorter than this are left alone: "THE" is fine, but "CVS", "FDA", "USA" must not become "cvs". */
const MIN_SHOUTED_LETTERS = 4;

/** True for an ALL-CAPS word that should be spoken in normal case. */
function isShouted(word: string): boolean {
  if (word.length < MIN_SHOUTED_LETTERS || !/^[A-Z]+$/.test(word)) return false;
  if (KEEP_CAPS.has(word)) return false;
  if (/^[IVXLCDM]+$/.test(word)) return false; // looks like a roman numeral: leave it to RomanNumerals
  return true;
}

/** The word as TTS should get it: SHOUTED words in normal case, everything else unchanged. */
export function speakableCase(word: string): string {
  return isShouted(word) ? word.toLowerCase() : word;
}

/** ALL-CAPS words, spoken in normal case ("DEMO" -> "demo"). Spoken form only; the panel keeps the print. */
export function findShoutedWords(text: string): FoundAbbreviation[] {
  const out: FoundAbbreviation[] = [];
  const word = /[A-Za-z]+/g; // no lookbehind: the Lens Studio script engine may not support it
  let m: RegExpExecArray | null;
  while ((m = word.exec(text)) !== null) {
    const raw = m[0];
    const start = m.index;
    if (/\p{L}/u.test(text[start - 1] ?? "") || /[\p{L}\p{N}]/u.test(text[start + raw.length] ?? "")) continue;
    if (/\d/.test(text[start - 1] ?? "")) continue; // "250MG", "B12": part of a code, not a word
    if (isShouted(raw)) out.push({ start, end: start + raw.length, raw, spoken: raw.toLowerCase() });
  }
  return out;
}

const SEPARATOR_WORDS: Readonly<Record<string, string>> = { "/": "slash", "-": "dash", ".": "dot" };

/**
 * Say the printed date's separators as words so every TTS voice reads it the
 * same way: "12/7" -> "12 slash 7" (some voices say "twelve sevenths").
 */
export function spokenNumericDate(raw: string): string {
  return raw.replace(/[/.-]/g, (sep) => ` ${SEPARATOR_WORDS[sep]} `);
}

function applyReplacements(text: string, offset: number, reps: readonly SpeechReplacement[]): string {
  let out = text;
  for (let i = reps.length - 1; i >= 0; i--) {
    const r = reps[i]!;
    out = out.slice(0, r.start - offset) + r.spoken + out.slice(r.end - offset);
  }
  return out;
}

export function buildSpeech(text: string): SpeechPlan {
  // Numeric/ISO dates only: a month-name date is already spoken naturally.
  const dates = findDates(text).filter((d) => d.kind !== "named");
  const romans = findRomanNumerals(text);
  const abbreviations = findAbbreviations(text);
  const shouted = findShoutedWords(text);

  const replacements = [
    ...abbreviations.map((a) => ({ start: a.start, end: a.end, raw: a.raw, spoken: a.spoken })),
    ...shouted.map((a) => ({ start: a.start, end: a.end, raw: a.raw, spoken: a.spoken })),
    ...dates.map((d) => ({ start: d.start, end: d.end, raw: d.raw, spoken: `${spokenNumericDate(d.raw)}, or ${spokenDate(d)}` })),
    ...romans.map((r) => ({ start: r.start, end: r.end, raw: r.raw, spoken: spokenRoman(r) })),
  ]
    .sort((a, b) => a.start - b.start)
    .reduce<SpeechReplacement[]>((kept, r) => {
      const last = kept[kept.length - 1];
      if (!last || r.start >= last.end) kept.push(r);
      return kept;
    }, []);

  const spokenWords = splitWords(text).map((w) => {
    const inside = replacements.filter((r) => r.start >= w.charStart && r.end <= w.charEnd);
    return inside.length === 0 ? w.word : applyReplacements(w.word, w.charStart, inside);
  });

  return {
    speech: applyReplacements(text, 0, replacements),
    spokenWords,
    replacements,
    dates,
    romans,
  };
}
