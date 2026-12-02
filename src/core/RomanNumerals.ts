/**
 * RomanNumerals — finds roman numerals it is SURE about.
 *
 * Spoken as arabic with a label so the user isn't confused:
 *   "Type II"  ->  "Type roman numeral 2"
 * NumberGuard compares them by value: "Type II" == "Type 2", "Type II" != "Type III".
 *
 * High-confidence rule (labels are full of capital letters that look roman):
 *  - UPPERCASE I/V/X only, standalone, valid roman form (no "IIII", "VX").
 *    C/D/L/M never count: too many lookalikes (CDL, MI, MD, mL, XL, Vitamin C).
 *  - After a CAPITALIZED context word (Type, Phase, Schedule, Chapter, Part...):
 *    any I/V/X numeral, but not a lone "I" followed by a verb ("Class I took").
 *  - With no context word: 2+ letters (II, III, VI, XII), not "IV"
 *    (intravenous), not in an address (", VI 00802"), not followed by a digit.
 * Never roman: "I" alone (pronoun), "X"/"V" alone, "the part I played".
 */

export interface FoundRoman {
  start: number;
  end: number;
  raw: string;
  value: number;
}

const VALID_ROMAN = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

const CONTEXT_WORD =
  /\b(type|phase|part|chapter|ch\.?|class|stage|grade|schedule|level|volume|vol\.?|section|sec\.?|article|art\.?|title|book|tier|step|appendix|form|category|act|round|world war|number)[\s:#-]*$/i;

const PRONOUN_VERB =
  /^\s+(am|was|have|had|took|take|played|play|received|receive|did|do|will|would|can|could|should|worked|work|got|get|made|make|went|go|need|needed|want|wanted|think|know|said|saw|held|left|applied|attended|completed|used|found|started|finished|taught|learned|passed|failed|chose|signed|filled)\b/;

const VALUES: Readonly<Record<string, number>> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** Value of a valid uppercase roman numeral, or null. */
export function romanValue(s: string): number | null {
  if (s === "" || !VALID_ROMAN.test(s)) return null;
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const v = VALUES[s[i]!]!;
    const next = i + 1 < s.length ? VALUES[s[i + 1]!]! : 0;
    total += v < next ? -v : v;
  }
  return total;
}

export function findRomanNumerals(text: string): FoundRoman[] {
  const out: FoundRoman[] = [];
  const re = /[IVXLCDM]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0];
    const start = m.index;
    const end = start + raw.length;
    // Standalone: no letter or digit touching either side.
    if (/[\p{L}\p{N}]/u.test(text[start - 1] ?? "") || /[\p{L}\p{N}]/u.test(text[end] ?? "")) continue;
    // Part of a code like "I-9", "A-IV", "II/III": not a standalone numeral.
    if (/^[-/][\p{L}\p{N}]/u.test(text.slice(end, end + 2))) continue;
    if (/[\p{L}\p{N}][-/]$/u.test(text.slice(Math.max(0, start - 2), start))) continue;
    const value = romanValue(raw);
    if (value === null) continue;

    // Only I, V, X ever count: C/D/L/M combos are too often abbreviations (CDL, MI, MD, mL).
    if (!/^[IVX]+$/.test(raw)) continue;

    const ctx = CONTEXT_WORD.exec(text.slice(Math.max(0, start - 20), start));
    // Context word must be capitalized: "Type II" yes, "the part I played" no.
    const hasContext = ctx !== null && /^[A-Z]/.test(ctx[1] ?? "");
    const after = text.slice(end);
    if (hasContext) {
      // "Class I took the test": a lone I followed by a verb is the pronoun.
      if (raw === "I" && PRONOUN_VERB.test(after)) continue;
    } else {
      if (raw.length < 2 || raw === "IV") continue;
      // Addresses: "Charlotte Amalie, VI 00802".
      if (/,\s*$/.test(text.slice(Math.max(0, start - 3), start)) || /^\s*\d/.test(after)) continue;
    }
    out.push({ start, end, raw, value });
  }
  return out;
}

/** "roman numeral 2" */
export function spokenRoman(r: Pick<FoundRoman, "value">): string {
  return `roman numeral ${r.value}`;
}
