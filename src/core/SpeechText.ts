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

  const replacements = [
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
