/**
 * WordPicker — the "hard words" pick list behind key W (design brief criterion 5).
 *
 * W pauses the reading and offers up to 4 hard words from the page being read, numbered. W again moves the
 * highlight, Space picks, S cancels. The pick gets its meaning (WordHelp), then reading resumes two words before it.
 *
 * Pure logic, no Lens Studio code. The lens draws the list and does the audio.
 */

import { isPlainWord } from "./PlainWords";
import { firstWordOfPage } from "./PanelHighlight";
import { splitWords } from "./WordTimer";

/** Spoken when the page has no hard word to offer. */
export const NO_HARD_WORDS = "No hard words here. Say the word you want.";
/** How many words the list offers. */
export const MAX_CANDIDATES = 4;
/** Reading resumes this many words before the word that was explained. */
export const RESUME_BACK_WORDS = 2;

export interface Candidate {
  /** The word without the punctuation stuck to it. */
  word: string;
  /** Position in the whole text (counted like the panel's words). */
  index: number;
  syllables: number;
}

/** Rough syllable count: groups of vowels, minus a silent final "e". At least 1. */
export function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w === "") return 0;
  let n = (w.match(/[aeiouy]+/g) ?? []).length;
  if (n > 1 && /[^aeiouy]e$/.test(w) && !/[^aeiouy]le$/.test(w)) n--;
  if (n > 1 && /[^aeiouy]es$|[^aeiouy]ed$/.test(w) && !/(t|d)ed$|(s|x|z|ch|sh|c|g)es$/.test(w)) n--;
  return Math.max(1, n);
}

/** A word worth offering: letters only (no numbers or codes), and not everyday (5 letters or fewer, or on the common list, are skipped). */
function eligible(word: string): boolean {
  if (!/^[A-Za-z]+(?:[-'][A-Za-z]+)*$/.test(word)) return false;
  return !word.split(/[-']/).every((p) => isPlainWord(p));
}

/** Strip punctuation from the ends of a printed word. */
function bare(raw: string): string {
  return raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
}

/**
 * Up to `max` hard words of one page: the most syllables first, then the longest, then the earliest; a word
 * said twice is offered once. The answer is in reading order so the numbers go down the page.
 */
export function candidatesOnPage(pages: readonly string[], pageIndex: number, max: number = MAX_CANDIDATES): Candidate[] {
  const page = pages[pageIndex];
  if (page === undefined) return [];
  const first = firstWordOfPage(pages, pageIndex);
  const seen = new Set<string>();
  const all: Candidate[] = [];
  splitWords(page).forEach((w, i) => {
    const word = bare(w.word);
    const key = word.toLowerCase();
    if (!eligible(word) || seen.has(key)) return;
    seen.add(key);
    all.push({ word, index: first + i, syllables: countSyllables(word) });
  });
  const top = all
    .slice()
    .sort((a, b) => b.syllables - a.syllables || b.word.length - a.word.length || a.index - b.index)
    .slice(0, Math.max(0, max));
  return top.sort((a, b) => a.index - b.index);
}

/** Where reading resumes after word number `wordIndex` was explained (or the pick list was cancelled). */
export function resumeIndex(wordIndex: number): number {
  return Math.max(0, Math.floor(wordIndex) - RESUME_BACK_WORDS);
}

/** The highlight after "W again": the next one, wrapping to the first. */
export function nextSelection(selected: number, count: number): number {
  return count <= 0 ? 0 : (selected + 1) % count;
}

/** The panel text of the list: numbered words, the highlighted one marked with ">". */
export function pickListText(candidates: readonly Candidate[], selected: number): string {
  const lines = ["Which word?"];
  candidates.forEach((c, i) => lines.push(`${i === selected ? ">" : " "} ${i + 1}  ${c.word.toUpperCase()}`));
  lines.push("W next - Space pick - S cancel");
  return lines.join("\n");
}

const NUMBER_WORDS: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, "1": 1, "2": 2, "3": 3, "4": 4 };

/** "two", "number 2", "pick three": the number said while the list is open (a whole utterance), else null. */
export function matchPickNumber(transcript: unknown, count: number = MAX_CANDIDATES): number | null {
  if (typeof transcript !== "string") return null;
  const s = transcript.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim();
  const m = /^(?:(?:number|pick|word|option) )?(one|two|three|four|[1-4])$/.exec(s);
  const n = m ? NUMBER_WORDS[m[1]!] : undefined;
  return n !== undefined && n <= count ? n : null;
}
