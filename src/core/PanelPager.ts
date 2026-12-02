/**
 * PanelPager — splits read text into panel pages of at most 6 lines.
 *
 * Design (docs/decisions.md, "Keeps the center of view open"): the panel is
 * text only, below eye line, max 6 lines per page. We wrap the text ourselves
 * at a fixed character count so the 6-line cap is exact, instead of trusting
 * the Text component's own wrapping.
 *
 * Also estimates how long a page takes to say, used to page and auto-hide
 * until real TTS durations are available.
 */

export const MAX_LINES = 6;
export const DEFAULT_MAX_CHARS = 32;
/** Plain-language read-aloud pace for learning readers (words per minute). */
export const DEFAULT_WPM = 150;

/**
 * Wrap text into lines of at most maxChars. Keeps the printed line breaks,
 * breaks long lines at spaces, and hard-splits a single word longer than a line.
 * Blank lines are dropped (they would waste one of the 6 lines).
 */
const HAS_DIGIT = /\d/;
const UNIT_WORD = /^(mg|mcg|µg|ml|mL|g|kg|l|L|cc|oz|lbs?|iu|IU|units?|%|tablets?|tabs?|capsules?|caps?|pills?|doses?|drops?|puffs?|tsp|tbsp|hours?|hrs?|minutes?|mins?|days?|weeks?|months?|years?|times|am|pm|a\.m\.|p\.m\.)[.,;:!?)]*$/i;

/**
 * Join a number with the number or unit right after it ("250 mg", "(555) 010-4477", "10 days")
 * so the wrap never splits it across two lines. Uses a no-break marker, restored afterwards.
 */
function glueNumbers(words: string[], maxChars: number): string[] {
  const out: string[] = [];
  for (const w of words) {
    const prev = out[out.length - 1];
    if (prev !== undefined && HAS_DIGIT.test(prev.split(NBSP).pop() ?? "") && (HAS_DIGIT.test(w) || UNIT_WORD.test(w))
        && prev.length + 1 + w.length <= maxChars) {
      out[out.length - 1] = prev + NBSP + w;
    } else {
      out.push(w);
    }
  }
  return out;
}
const NBSP = " ";

export function wrapLines(text: string, maxChars: number = DEFAULT_MAX_CHARS): string[] {
  if (!(maxChars >= 1)) throw new RangeError(`maxChars must be >= 1, got ${maxChars}`);
  const out: string[] = [];
  for (const sourceLine of text.replace(/\r\n?/g, "\n").split("\n")) {
    const words = glueNumbers(sourceLine.replace(/ /g, " ").trim().split(/\s+/).filter((w) => w.length > 0), maxChars);
    let line = "";
    for (let word of words) {
      while (word.length > maxChars) {
        if (line) {
          out.push(line);
          line = "";
        }
        out.push(word.slice(0, maxChars));
        word = word.slice(maxChars);
      }
      if (!word) continue;
      if (!line) line = word;
      else if (line.length + 1 + word.length <= maxChars) line += " " + word;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out.map((l) => l.split(NBSP).join(" "));
}

/** Pages of at most maxLines wrapped lines each, joined with "\n". Empty text gives []. */
export function paginate(
  text: string,
  maxChars: number = DEFAULT_MAX_CHARS,
  maxLines: number = MAX_LINES,
): string[] {
  if (!(maxLines >= 1)) throw new RangeError(`maxLines must be >= 1, got ${maxLines}`);
  const lines = wrapLines(text, maxChars);
  const pages: string[] = [];
  for (let i = 0; i < lines.length; i += maxLines) {
    pages.push(lines.slice(i, i + maxLines).join("\n"));
  }
  return pages;
}

/** Seconds to say this text at wpm, with a 1 s floor so short pages stay readable. */
export function estimateSpeechSeconds(text: string, wpm: number = DEFAULT_WPM): number {
  if (!(wpm > 0)) throw new RangeError(`wpm must be > 0, got ${wpm}`);
  const words = text.split(/\s+/).filter((w) => w.length > 0).length;
  if (words === 0) return 0;
  return Math.max(1, (words / wpm) * 60);
}
