/**
 * NumberGuard — safety rule 2: numbers are sacred.
 *
 * Pulls every number-like fact out of a text as an ordered list of normalized
 * tokens, then compares the original with a simplified rewrite. The rewrite is
 * rejected if any token is dropped, changed, added, or the tokens change order
 * (so swapped doses like "10 mg morning, 20 mg night" are caught).
 *
 * Tokens cover: numbers with units, signs and comparators (-5, <2, "or more"),
 * fractions/ratios (kept unreduced: 120/80 != 150/100), dates (numeric, ISO,
 * month name + day), weekdays, clock times, money in $ € £ ¥, phone numbers,
 * and frequency words (daily, weekly, "a day").
 *
 * Harmless rewrites that still match:
 *   "two tablets" == "2 tablets"         "twice daily" == "2 times a day"
 *   "500 milligrams" == "500 mg"         "half" == "½" == "1/2"
 *   "$1,250.00" == "$1250"               "(555) 123-4567" == "555-123-4567"
 * Anything it can't prove equal counts as a change. False rejects are fine
 * (we just read the original); false accepts are not.
 *
 * Dates use DateReader's high-confidence rule: "Exp 12/7" == "December 7th"
 * == "December seventh", but "BP 12/7" stays a ratio and never equals a date.
 *
 * Roman numerals (RomanNumerals' high-confidence rule) compare by value:
 * "Type II" == "Type 2", "Type II" != "Type III".
 *
 * Negatives are sacred too: not, no, never, none, nor, cannot, unable,
 * without, avoid and every "n't" word become "neg:<what it applies to>"
 * tokens in the same ordered list, so a rewrite that drops, adds or moves a
 * negative is rejected ("Do not take with food. Take with water." swapped fails).
 * "Rx No. 4471" / "No #5" mean "number" and are not negatives.
 * Meaning-flip words are tokens too: before/after, until, unless, except,
 * only, stop/discontinue.
 */

import { dateKey, findDates } from "./DateReader";
import { findRomanNumerals } from "./RomanNumerals";

export interface NumberToken {
  /** Normalized comparison key, e.g. "500mg", "$12.5", "tel:5551234567". */
  key: string;
  /** The text as it appeared. */
  raw: string;
  /** Character offset in the (word-normalized) text. */
  index: number;
}

export interface GuardResult {
  ok: boolean;
  /** Keys in the original that the simplified text lost or changed (counted). */
  missing: string[];
  /** Keys in the simplified text that are not in the original (counted). */
  added: string[];
  /** Same tokens, different order. */
  reordered: boolean;
}

const NUMBER_WORDS: Readonly<Record<string, string>> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  eleven: "11", twelve: "12", thirteen: "13", fourteen: "14", fifteen: "15",
  sixteen: "16", seventeen: "17", eighteen: "18", nineteen: "19", twenty: "20",
  thirty: "30", forty: "40", fifty: "50", sixty: "60", seventy: "70",
  eighty: "80", ninety: "90", hundred: "100", dozen: "12",
  half: "1/2", quarter: "1/4",
};

const UNICODE_FRACTIONS: Readonly<Record<string, string>> = {
  "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4",
  "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6",
  "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8",
};

/** Unit spellings -> canonical unit. First match wins. */
const UNIT_ALIASES: ReadonlyArray<[RegExp, string]> = [
  [/^mg\/ml$/, "mg/ml"],
  [/^mg\/kg$/, "mg/kg"],
  [/^(mcg|µg|μg|ug|micrograms?)$/, "mcg"],
  [/^(µl|μl|ul|microliters?)$/, "mcl"],
  [/^(mgs?|milligrams?)$/, "mg"],
  [/^(mls?|milliliters?|millilitres?)$/, "ml"],
  [/^(kgs?|kilograms?)$/, "kg"],
  [/^(g|grams?)$/, "g"],
  [/^(l|liters?|litres?)$/, "l"],
  [/^meq$/, "meq"],
  [/^mmol$/, "mmol"],
  [/^mmhg$/, "mmhg"],
  [/^cc$/, "cc"],
  [/^fl\.?oz$/, "floz"],
  [/^(oz|ounces?)$/, "oz"],
  [/^(lbs?|pounds?)$/, "lb"],
  [/^(iu|units?)$/, "iu"],
  [/^(%|percent)$/, "%"],
  [/^(tbsp|tablespoons?)$/, "tbsp"],
  [/^(tsp|teaspoons?)$/, "tsp"],
  [/^(kcal|cal|calories?)$/, "cal"],
  [/^mm$/, "mm"],
  [/^cm$/, "cm"],
  [/^km$/, "km"],
  [/^(meters?|metres?)$/, "m"],
  [/^(ft|feet|foot)$/, "ft"],
  [/^inch(es)?$/, "in"],
  [/^(miles?|mi)$/, "mi"],
  [/^mph$/, "mph"],
  [/^psi$/, "psi"],
  [/^bar$/, "bar"],
  [/^kpa$/, "kpa"],
  [/^rpm$/, "rpm"],
  [/^volts?$/, "v"],
  [/^amps?$/, "a"],
  [/^(kw|kilowatts?)$/, "kw"],
  [/^watts?$/, "w"],
  [/^(°f|degrees?(fahrenheit|f))$/, "°f"],
  [/^(°c|degrees?(celsius|c))$/, "°c"],
  [/^(°|degrees?)$/, "°"],
  [/^(h|hrs?|hours?)$/, "h"],
  [/^(mins?|minutes?)$/, "min"],
  [/^(s|secs?|seconds?)$/, "s"],
  [/^days?$/, "d"],
  [/^(wks?|weeks?)$/, "wk"],
  [/^months?$/, "mo"],
  [/^(yrs?|years?)$/, "yr"],
  [/^(x|times)$/, "x"],
  [/^(am|a\.m\.?)$/, "am"],
  [/^(pm|p\.m\.?)$/, "pm"],
  [/^(dollars?|usd)$/, "$"],
  [/^(euros?|eur)$/, "€"],
  [/^gbp$/, "£"],
  [/^cents?$/, "c"],
  [/^(k|thousand)$/, "k"],
  [/^million$/, "M"],
  [/^(bn|billion)$/, "B"],
];

const UNIT_PATTERN =
  "mg\\/ml|mg\\/kg|micrograms?|microliters?|milligrams?|milliliters?|millilitres?|kilograms?|grams?|liters?|litres?|" +
  "mcg|µg|μg|ug|µl|μl|ul|mgs?|mls?|kgs?|meq|mmol|mmhg|cc|fl\\.?\\s?oz|ounces?|oz|pounds?|lbs?|iu|units?|percent|%|" +
  "tablespoons?|tbsp|teaspoons?|tsp|kcal|calories?|cal|mm|cm|km|meters?|metres?|feet|foot|ft|inch(?:es)?|miles?|mi|mph|psi|bar|kpa|rpm|" +
  "volts?|amps?|kilowatts?|kw|watts?|" +
  "°\\s?[fc]|degrees?(?:\\s?(?:fahrenheit|celsius|f|c))?|°|" +
  "hours?|hrs?|h|minutes?|mins?|seconds?|secs?|s|days?|weeks?|wks?|months?|years?|yrs?|" +
  "times|x|a\\.m\\.?|p\\.m\\.?|am|pm|dollars?|usd|euros?|eur|gbp|cents?|thousand|million|billion|bn|k|g|l";

const NUM = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+";

const COMPARATORS: ReadonlyArray<[RegExp, string]> = [
  [/^(at least|or more|or greater|minimum|min\.?)$/, "min"],
  [/^(at most|or less|or fewer|maximum|max\.?|up to)$/, "max"],
  [/^(more than|greater than|exceeds?|exceeding)$/, "more"],
  [/^(less than|fewer than)$/, "less"],
];

const FREQUENCIES: ReadonlyArray<[RegExp, string]> = [
  [/^every other day$/, "2d"],
  [/^every other night$/, "2night"],
  [/^every other week$/, "2wk"],
  [/^every other month$/, "2mo"],
  [/^every other year$/, "2yr"],
  [/^every other hour$/, "2h"],
  [/^(daily|a day|each day|every day|per day|\/\s?day)$/, "d"],
  [/^(nightly|every night|each night)$/, "night"],
  [/^(weekly|a week|each week|every week|per week|\/\s?week)$/, "wk"],
  [/^(monthly|a month|each month|every month|per month|\/\s?month)$/, "mo"],
  [/^(yearly|annually|a year|each year|every year|per year|\/\s?year)$/, "yr"],
  [/^(hourly|an hour|each hour|every hour|per hour|\/\s?hour|\/\s?hr)$/, "h"],
];

const RELATIONS: ReadonlyArray<[RegExp, string]> = [
  [/^(before|prior to)$/, "before"],
  [/^after$/, "after"],
  [/^until$/, "until"],
  [/^unless$/, "unless"],
  [/^(except|other than)$/, "except"],
  [/^only$/, "only"],
  [/^(stop\w*|discontinu\w*|quit)$/, "stop"],
];

/** Words skipped when finding what a negative applies to. */
const NEG_SKIP = new Set([
  "to", "be", "been", "being", "is", "are", "the", "a", "an", "you", "your", "it", "this", "that",
  "these", "those", "do", "does", "did", "should", "must", "will", "can", "could", "would", "may",
  "ever", "any", "all", "of", "in", "on", "for", "if", "or", "and", "with", "at", "by",
  "take", "taking", "use", "using", "give", "giving", "have", "get", "drink", "eat", "put", "apply",
]);
/** Next word that means "a number/limit follows": "not more than 4" == "do not exceed 4". */
const NEG_NUMERIC = /^(\d.*|more|less|fewer|over|under|greater|exceed\w*|least|most|up|maximum|minimum)$/;
/** ID words before "No." that mean "number": "Rx No. 4471". */
const ID_WORDS = /\b(rx|prescription|account|acct|policy|order|ref|reference|invoice|customer|member|id|item|case|serial|lot|room|apt|unit|claim|file|form|check|meter|service)\.?\s*$/i;

/**
 * A negative's key includes what it applies to (the next meaningful word in
 * the same sentence), so "Do not take with food. Take with water." !=
 * "Take with food. Do not take with water." Returns null for "No. 4471".
 */
function negKey(word: string, src: string, index: number): string | null {
  const end = index + word.length;
  if (word.toLowerCase() === "no") {
    const after = src.slice(end, end + 4);
    if (/^\s*\.?\s*#/.test(after) || /^\.\d/.test(after)) return null;
    if (/^\.\s*\d/.test(after) && ID_WORDS.test(src.slice(Math.max(0, index - 20), index))) return null;
  }
  const rest = src.slice(end).split(/[.!?;\n]/)[0] ?? "";
  const words = rest.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) ?? [];
  const target = words.find((w) => !NEG_SKIP.has(w));
  if (target === undefined) return "neg:_";
  return NEG_NUMERIC.test(target) ? "neg:#" : `neg:${target}`;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// One scanner; alternatives are tried left to right at each position.
const SCAN_RE = new RegExp(
  [
    // placeholder for a date / roman numeral found before scanning
    "\\uE000(?<ph>\\d+)\\uE001",
    // phone: (555) 123-4567, 555-123-4567, 1-800-555-1234, +1 555.123.4567
    "(?<phone>(?:\\+?1[-.\\s])?\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]\\d{4})(?!\\d)",
    // numeric date DateReader wasn't sure about (2-digit year): 12-7-26
    "(?<date>\\d{1,2}(?<sep>[/.-])\\d{1,2}\\k<sep>\\d{2,4})(?!\\d)",
    // clock time: 8:00, 8:30 pm
    "(?<time>\\d{1,2}:\\d{2})(?:\\s?(?<ampm>a\\.m\\.?|p\\.m\\.?|am|pm)(?![a-z]))?",
    // money: $1,234.56, €5, £20 million
    `(?<cur>[$€£¥])\\s?(?<money>${NUM})(?:\\s?(?<scale>thousand|million|billion|bn|k)(?![a-z]))?`,
    // fraction / ratio, optionally mixed: 1/2, 1 1/2, 120/80
    `(?<frac>(?:\\d+[\\s-])?\\d+\\/\\d+)(?![\\d/])(?:[\\s-]?(?<fracUnit>${UNIT_PATTERN})(?![a-z]))?`,
    // plain number + known unit, or letters glued straight on (5mgs, 7th)
    `(?<num>${NUM})(?:[\\s-]?(?<numUnit>${UNIT_PATTERN})(?![a-z])|(?<glued>[a-zµμ°]+))?`,
    // comparator words
    "\\b(?<cmp>at least|or more|or greater|minimum|at most|or less|or fewer|maximum|up to|more than|greater than|less than|fewer than|exceeds?|exceeding)\\b",
    // frequency words
    "(?:\\b(?<freq>every other (?:day|night|week|month|year|hour)|daily|nightly|weekly|monthly|yearly|annually|hourly|(?:a|an|each|every|per) (?:day|night|week|month|year|hour))\\b|(?<freqSlash>\\/\\s?(?:day|week|month|year|hour|hr))\\b)",
    // month name followed by a day number: "March 5", "Dec. 7"
    "\\b(?<month>jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?(?=\\s*\\d)",
    // weekdays
    "\\b(?<wday>monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b",
    // negatives (the "No. 4471" exception is decided in negKey)
    "\\b(?<neg>nothing|nobody|neither|never|none|nor|not|cannot|unable|without|avoid(?:ing)?|no)\\b",
    // meaning-flip words: before/after, stop, unless, except, only
    "\\b(?<rel>before|after|prior to|until|unless|except|other than|only|stop(?:s|ped|ping)?|discontinue[ds]?|discontinuing|quit)\\b",
    "\\b(?<negc>[a-z]+n['’]t)\\b",
  ].join("|"),
  "giu",
);

function lookup(table: ReadonlyArray<[RegExp, string]>, value: string): string | null {
  for (const [re, canon] of table) if (re.test(value)) return canon;
  return null;
}

function canonicalUnit(unit: string | undefined): string {
  if (!unit) return "";
  const u = unit.toLowerCase().replace(/\s+/g, "");
  return lookup(UNIT_ALIASES, u) ?? u;
}

/** Sign or comparator symbol written just before the number: "-5", "< 2", "±0.5". */
function prefixAt(src: string, index: number): string {
  let i = index - 1;
  while (i >= 0 && /\s/.test(src[i]!)) i--;
  const c = src[i];
  if (c === undefined) return "";
  if ("<>≤≥±~".includes(c)) return c;
  if ((c === "-" || c === "−" || c === "–") && i === index - 1) {
    // Minus must touch the number and not touch a word/number on its left:
    // "-5", "(-5)" yes; "1-2" (range), "COVID-19", "1 - 2" no.
    const before = src[i - 1];
    if (before === undefined || !/[\p{L}\p{N}]/u.test(before)) return "-";
  }
  return "";
}

/** "1,250.50" -> "1250.5", ".5" -> "0.5", "2.0" -> "2". Leading zeros kept. */
export function normalizeNumber(s: string): string {
  let n = s.replace(/,/g, "");
  if (n.startsWith(".")) n = "0" + n;
  if (n.includes(".")) {
    n = n.replace(/0+$/, "").replace(/\.$/, "");
  }
  return n;
}

/** Replace number words, "twice", and ½-style characters with digits. */
export function normalizeNumberWords(text: string): string {
  return text
    .replace(/(\d?)([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/g, (_m, d: string, f: string) =>
      (d ? `${d} ` : "") + (UNICODE_FRACTIONS[f] ?? f))
    .replace(/\btwice\b/gi, "2 times")
    .replace(/\bonce\b/gi, "1 times")
    .replace(/\b([a-z]+)\b/gi, (w) => NUMBER_WORDS[w.toLowerCase()] ?? w);
}

function keyFor(
  g: Record<string, string | undefined>,
  src: string,
  index: number,
  dateKeys: readonly string[],
): string | null {
  if (g.ph !== undefined) return dateKeys[Number(g.ph)] ?? null;
  if (g.phone) {
    let digits = g.phone.replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
    return `tel:${digits}`;
  }
  if (g.date) {
    return `date:${g.date.split(/[/.-]/).map((p) => String(Number(p))).join("/")}`;
  }
  if (g.time) {
    const [h, min] = g.time.split(":");
    return `time:${Number(h)}:${min}${canonicalUnit(g.ampm)}`;
  }
  if (g.money) {
    return `${prefixAt(src, index)}${g.cur}${normalizeNumber(g.money)}${canonicalUnit(g.scale)}`;
  }
  if (g.frac) {
    const parts = /^(?:(\d+)[\s-])?(\d+)\/(\d+)$/.exec(g.frac);
    const frac = parts ? `${parts[1] ? `${parts[1]} ` : ""}${parts[2]}/${parts[3]}` : g.frac;
    return `${prefixAt(src, index)}${frac}${canonicalUnit(g.fracUnit)}`;
  }
  if (g.num) {
    const pre = prefixAt(src, index);
    const n = normalizeNumber(g.num);
    let unit = g.numUnit !== undefined ? canonicalUnit(g.numUnit) : (g.glued ?? "").toLowerCase();
    if (g.glued !== undefined && /^(st|nd|rd|th)$/.test(unit)) unit = ""; // ordinals: 7th == 7
    if (unit === "$" || unit === "€" || unit === "£") return `${pre}${unit}${n}`;
    return `${pre}${n}${unit}`;
  }
  if (g.cmp) return `cmp:${lookup(COMPARATORS, g.cmp.toLowerCase()) ?? g.cmp.toLowerCase()}`;
  const freq = g.freq ?? g.freqSlash;
  if (freq) {
    const f = freq.toLowerCase().replace(/\s+/g, " ");
    return `freq:${lookup(FREQUENCIES, f) ?? f}`;
  }
  if (g.month) {
    const i = MONTHS.indexOf(g.month.toLowerCase().slice(0, 3));
    return `month:${i + 1}`;
  }
  if (g.wday) return `wday:${g.wday.toLowerCase()}`;
  if (g.neg || g.negc) return negKey((g.neg ?? g.negc)!, src, index);
  if (g.rel) return `rel:${lookup(RELATIONS, g.rel.toLowerCase()) ?? g.rel.toLowerCase()}`;
  return null;
}

/** Extract every number-like fact in the text as a normalized token, in order. */
export function extractNumbers(text: string): NumberToken[] {
  // Swap sure dates and roman numerals for placeholders so the scanner and
  // number-word rewriting can't touch them.
  const pre = [
    ...findDates(text).map((d) => ({ start: d.start, end: d.end, key: dateKey(d) })),
    ...findRomanNumerals(text).map((r) => ({ start: r.start, end: r.end, key: String(r.value) })),
  ]
    .sort((a, b) => a.start - b.start)
    .filter((p, i, all) => i === 0 || p.start >= all[i - 1]!.end);
  const dateKeys = pre.map((p) => p.key);
  let withPlaceholders = text;
  for (let i = pre.length - 1; i >= 0; i--) {
    const d = pre[i]!;
    withPlaceholders =
      withPlaceholders.slice(0, d.start) + `${i}` + withPlaceholders.slice(d.end);
  }
  const src = normalizeNumberWords(withPlaceholders);
  const tokens: NumberToken[] = [];
  SCAN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SCAN_RE.exec(src)) !== null) {
    if (m[0] === "") {
      SCAN_RE.lastIndex++;
      continue;
    }
    const key = keyFor(m.groups ?? {}, src, m.index, dateKeys);
    if (key !== null) tokens.push({ key, raw: m[0], index: m.index });
  }
  return tokens;
}

/** Ordered keys (duplicates kept). */
export function numberSequence(text: string): string[] {
  return extractNumbers(text).map((t) => t.key);
}

/** Sorted unique keys — handy for logging and tests. */
export function numberKeys(text: string): string[] {
  return [...new Set(numberSequence(text))].sort();
}

function multisetDiff(a: readonly string[], b: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const k of b) counts.set(k, (counts.get(k) ?? 0) + 1);
  const out: string[] = [];
  for (const k of a) {
    const c = counts.get(k) ?? 0;
    if (c > 0) counts.set(k, c - 1);
    else out.push(k);
  }
  return out;
}

/**
 * Compare original vs. simplified. ok === true only if both texts contain
 * exactly the same tokens, the same number of times, in the same order.
 */
export function checkNumbers(original: string, simplified: string): GuardResult {
  const a = numberSequence(original);
  const b = numberSequence(simplified);
  const missing = multisetDiff(a, b);
  const added = multisetDiff(b, a);
  const sameOrder = a.length === b.length && a.every((k, i) => k === b[i]);
  const reordered = missing.length === 0 && added.length === 0 && !sameOrder;
  return { ok: sameOrder, missing, added, reordered };
}

export type SimplifyDecision =
  | { use: "simplified"; text: string }
  | { use: "original"; text: string; guard: GuardResult };

/** Pick what to show: the simplified text if it passes, otherwise the original. */
export function chooseSimplified(original: string, simplified: string): SimplifyDecision {
  if (simplified.trim() === "") {
    return {
      use: "original",
      text: original,
      guard: { ok: false, missing: [], added: [], reordered: false },
    };
  }
  const guard = checkNumbers(original, simplified);
  return guard.ok
    ? { use: "simplified", text: simplified }
    : { use: "original", text: original, guard };
}
