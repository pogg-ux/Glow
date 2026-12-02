/**
 * DateReader — finds dates it is SURE about (high-confidence rule).
 *
 * Used two ways:
 *  - SpeechText: "12/7" is read as "12/7, or December seventh".
 *  - NumberGuard: "12/7" and "December 7" count as the same date.
 *
 * English, US order (month/day). When in doubt, it is NOT a date and the text
 * is read exactly as printed.
 *
 * Sure:
 *  - m/d/yyyy, m-d-yyyy, m.d.yyyy with a 4-digit year and a real calendar day
 *  - ISO yyyy-mm-dd
 *  - month name + day: "December 7", "Dec. 7th", "December seventh, 2026"
 *  - m/d (no year) ONLY right after a date word (due, date, DOB, exp...).
 *    After an expiration word (exp, use by, best by...) the day must be one
 *    digit ("Exp 12/7"), because "Exp 12/27" and "Exp 12/07" are usually
 *    month/year (December 2027 / 2007).
 * Not sure (left alone): 2-digit years (12/7/26), m/d with no date word
 * ("BP 12/7"), fractions ("1/2 tablet"), m/d followed by a lowercase word
 * ("Discard after 1/2 hour"), impossible days (2/30).
 */

export interface FoundDate {
  start: number;
  end: number;
  raw: string;
  kind: "numeric" | "iso" | "named";
  month: number;
  day: number;
  year?: number;
}

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const ORDINAL_WORDS = [
  "", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
  "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth",
  "eighteenth", "nineteenth", "twentieth", "twenty-first", "twenty-second", "twenty-third",
  "twenty-fourth", "twenty-fifth", "twenty-sixth", "twenty-seventh", "twenty-eighth",
  "twenty-ninth", "thirtieth", "thirty-first",
];

const DATE_WORDS =
  /\b(exp\.?|expires?|expiration|expiry|use by|use before|best by|best before|sell by|discard after|due|date|dated|dob|birth|born|deadline|appointment|appt\.?|refill by|shut-?off|disconnect(?:ion)?|effective|until)(?![a-z])/i;
const EXPIRY_WORDS =
  /\b(exp\.?|expires?|expiration|expiry|use by|use before|best by|best before|sell by|discard after)(?![a-z])/i;

// Words after "1/2" that mean it's an amount, not a date.
const AMOUNT_FOLLOWER =
  /^\s*(tablets?|tabs?|capsules?|caps?|pills?|cups?|tsp|tbsp|teaspoons?|tablespoons?|mg|ml|mcg|g|oz|inch(?:es)?|in|of|doses?|strength|dose)\b/i;

function daysInMonth(month: number, year?: number): number {
  if (month === 2) {
    if (year === undefined) return 29;
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isRealDate(month: number, day: number, year?: number): boolean {
  return Number.isInteger(month) && Number.isInteger(day) &&
    month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(month, year);
}

/** The last few words before `index`, stopping at a sentence end or line break. */
function lookBehindWindow(text: string, index: number): string {
  let before = text.slice(Math.max(0, index - 60), index);
  const lineBreak = Math.max(before.lastIndexOf("\n"), before.lastIndexOf(";"));
  if (lineBreak >= 0) before = before.slice(lineBreak + 1);
  // Sentence end = . ! ? then space then a capital letter ("$50. Take 1/2").
  const parts = before.split(/[.!?]\s+(?=[A-Z])/);
  before = parts[parts.length - 1] ?? "";
  const words = before.trim().split(/\s+/);
  return words.slice(-4).join(" ");
}

const isDigitOrSlash = (c: string | undefined): boolean => c !== undefined && /[\d/]/.test(c);

function findNumeric(text: string): FoundDate[] {
  const out: FoundDate[] = [];
  const re = /(\d{1,4})([/.-])(\d{1,2})(?:\2(\d{2,4}))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0];
    const start = m.index;
    const end = start + raw.length;
    const prev = text[start - 1];
    const next = text[end];
    // Must not be glued to other digits / slashes, or be part of a decimal.
    if (isDigitOrSlash(prev) || isDigitOrSlash(next) || prev === "." || (next === "." && /\d/.test(text[end + 1] ?? ""))) {
      continue;
    }
    const [a, sep, b, c] = [m[1]!, m[2]!, m[3]!, m[4]];

    // ISO yyyy-mm-dd
    if (a.length === 4) {
      if (sep !== "-" || c === undefined || b.length === 0) continue;
      const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw);
      if (!iso) continue;
      const [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
      if (isRealDate(mo, d, y)) out.push({ start, end, raw, kind: "iso", month: mo, day: d, year: y });
      continue;
    }
    if (a.length > 2) continue;

    const month = Number(a);
    const day = Number(b);

    if (c !== undefined) {
      if (c.length !== 4) continue; // 2-digit years: not sure
      const year = Number(c);
      if (isRealDate(month, day, year)) out.push({ start, end, raw, kind: "numeric", month, day, year });
      continue;
    }

    // m/d with no year: slash only, and only right after a date word.
    if (sep !== "/") continue;
    if (!isRealDate(month, day)) continue;
    if (AMOUNT_FOLLOWER.test(text.slice(end))) continue;
    // "1/2 hour", "2/3 days", "1/2 the bottle": a lowercase word right after
    // means it's probably an amount. Not sure => not a date.
    if (/^[ \t]+[a-z]/.test(text.slice(end))) continue;
    const window = lookBehindWindow(text, start);
    if (!DATE_WORDS.test(window)) continue;
    if (EXPIRY_WORDS.test(window) && b.length !== 1) continue; // could be MM/YY
    out.push({ start, end, raw, kind: "numeric", month, day });
  }
  return out;
}

const MONTH_RE =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const ORDINAL_RE = ORDINAL_WORDS.slice(1)
  .sort((x, y) => y.length - x.length)
  .map((w) => w.replace("-", "[-\\s]"))
  .join("|");

function findNamed(text: string): FoundDate[] {
  const out: FoundDate[] = [];
  const re = new RegExp(
    `\\b${MONTH_RE}\\.?\\s+(?:(\\d{1,2})(?:st|nd|rd|th)?|(${ORDINAL_RE}))(?![\\w])(?:,?\\s+(\\d{4})(?!\\d))?`,
    "gi",
  );
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const monthWord = m[1]!;
    // "may" in lower case is the verb ("may cause"), not the month.
    if (monthWord.toLowerCase() === "may" && monthWord[0] === "m") continue;
    const month = MONTH_NAMES.findIndex((n) => n.toLowerCase().startsWith(monthWord.slice(0, 3).toLowerCase())) + 1;
    const day = m[2] !== undefined
      ? Number(m[2])
      : ORDINAL_WORDS.indexOf(m[3]!.toLowerCase().replace(/\s+/, "-"));
    const year = m[4] !== undefined ? Number(m[4]) : undefined;
    if (!isRealDate(month, day, year)) continue;
    out.push({ start: m.index, end: m.index + m[0].length, raw: m[0], kind: "named", month, day, year });
  }
  return out;
}

/** All high-confidence dates in the text, in order, non-overlapping. */
export function findDates(text: string): FoundDate[] {
  const all = [...findNumeric(text), ...findNamed(text)].sort((x, y) => x.start - y.start);
  const out: FoundDate[] = [];
  for (const d of all) {
    const last = out[out.length - 1];
    if (last && d.start < last.end) continue;
    out.push(d);
  }
  return out;
}

/** "December seventh" / "December seventh, 2026". */
export function spokenDate(d: Pick<FoundDate, "month" | "day" | "year">): string {
  const base = `${MONTH_NAMES[d.month - 1]} ${ORDINAL_WORDS[d.day]}`;
  return d.year !== undefined ? `${base}, ${d.year}` : base;
}

/** Comparison key shared by every way of writing the same date. */
export function dateKey(d: Pick<FoundDate, "month" | "day" | "year">): string {
  return d.year !== undefined ? `date:${d.month}/${d.day}/${d.year}` : `date:${d.month}/${d.day}`;
}
