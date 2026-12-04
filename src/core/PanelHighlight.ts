/**
 * PanelHighlight — marks the word being spoken on the panel page.
 *
 * The word timings cover the whole text; the panel shows it in pages. Page words are counted in
 * order, so page N's first word is the sum of the word counts of the pages before it.
 * The mark is rich-text bold (<b>..</b>). If any page text contains "<" or ">" the panel must not use
 * rich text (it would eat the characters), so canMark() says no and only the word bar is used.
 */

import { splitWords } from "./WordTimer";

export const MARK_OPEN = "<b>";
export const MARK_CLOSE = "</b>";

/** Rich text is safe only when no printed text could be read as a tag. */
export function canMark(pages: readonly string[]): boolean {
  return pages.every((p) => !/[<>]/.test(p));
}

/** Number of words on each page. */
export function pageWordCounts(pages: readonly string[]): number[] {
  return pages.map((p) => splitWords(p).length);
}

/**
 * Page words line up with the timed words only when the pages together hold exactly the timed words
 * (a very long word split across lines would break that). Otherwise do not highlight on the page.
 */
export function pagesMatchTimings(pages: readonly string[], timedWordCount: number): boolean {
  return pageWordCounts(pages).reduce((a, b) => a + b, 0) === timedWordCount;
}

/** The whole-text word index of the first word on this page. */
export function firstWordOfPage(pages: readonly string[], pageIndex: number): number {
  return pageWordCounts(pages).slice(0, pageIndex).reduce((a, b) => a + b, 0);
}

/** Wrap word number `local` of this page in the mark. Out of range (or -1) returns the page unchanged. */
export function markWord(page: string, local: number): string {
  const words = splitWords(page);
  const w = words[local];
  if (!w) return page;
  return page.slice(0, w.charStart) + MARK_OPEN + page.slice(w.charStart, w.charEnd) + MARK_CLOSE + page.slice(w.charEnd);
}

/**
 * The page text to put on screen while word `globalIndex` (of the whole text) is spoken.
 * Plain page text when the word is on another page, nothing is playing, or marking is not safe.
 */
export function pageWithHighlight(pages: readonly string[], pageIndex: number, globalIndex: number): string {
  const page = pages[pageIndex] ?? "";
  if (globalIndex < 0 || !canMark(pages)) return page;
  const first = firstWordOfPage(pages, pageIndex);
  const local = globalIndex - first;
  const count = splitWords(page).length;
  if (local < 0 || local >= count) return page;
  return markWord(page, local);
}

/** The page (0-based) that holds word number `globalIndex` of the whole text, or -1 if there is none. */
export function pageOfWord(pages: readonly string[], globalIndex: number): number {
  if (globalIndex < 0) return -1;
  let first = 0;
  for (let p = 0; p < pages.length; p++) {
    const count = splitWords(pages[p] ?? "").length;
    if (globalIndex < first + count) return p;
    first += count;
  }
  return -1;
}

export interface PageFollow {
  /** The page to show now, or null to leave the panel where it is. */
  page: number | null;
  /** The spoken word's page, to pass back in as `lastFollowed` next time. */
  followed: number;
}

/**
 * The panel follows the spoken word: when the word being spoken is on a different page than the last one we
 * followed, show that page. Pass lastFollowed = -1 when speech starts. A manual "next" while a page is still
 * being spoken is left alone until the speech crosses onto another page. No word yet (-1) changes nothing.
 */
export function followSpokenPage(pages: readonly string[], globalIndex: number, lastFollowed: number): PageFollow {
  const wordPage = pageOfWord(pages, globalIndex);
  if (wordPage < 0 || wordPage === lastFollowed) return { page: null, followed: lastFollowed };
  return { page: wordPage, followed: wordPage };
}

/** The soft warm "glow" color of the spoken word (word bar). */
export const HIGHLIGHT_HEX = "#FFD27A";

/** "#RRGGBB" to 0..1 red, green, blue (what Lens Studio colors use). */
export function hexToRgb01(hex: string): [number, number, number] {
  const m = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex);
  if (!m) throw new RangeError(`not a #RRGGBB color: ${hex}`);
  return [parseInt(m[1]!, 16) / 255, parseInt(m[2]!, 16) / 255, parseInt(m[3]!, 16) / 255];
}
