/**
 * WordTimer — karaoke-style highlight timing.
 *
 * TTS gives us one total duration, not per-word marks. We split that time
 * across the words, weighted by word length, plus a small pause after
 * punctuation. The last word always ends exactly at totalMs.
 */

export interface WordTiming {
  /** Word as shown, including attached punctuation. */
  word: string;
  /** Position in the word list. */
  index: number;
  /** Character offsets in the source text: text.slice(charStart, charEnd) === word. */
  charStart: number;
  charEnd: number;
  /** Milliseconds from start of audio. */
  startMs: number;
  endMs: number;
}

export interface WordTimerOptions {
  /** Weight every word gets regardless of length. Default 2. */
  baseWeight?: number;
  /** Extra weight after , ; : Default 2. */
  commaPause?: number;
  /** Extra weight after . ! ? Default 4. */
  sentencePause?: number;
  /**
   * What is actually spoken for each display word (from SpeechText), when it
   * differs from the word, e.g. "12/7" -> "12/7, or December seventh".
   * Must have one entry per word.
   */
  spokenWords?: readonly string[];
}

/** Relative speaking weight of one word. */
export function wordWeight(word: string, options: WordTimerOptions = {}): number {
  const base = options.baseWeight ?? 2;
  const comma = options.commaPause ?? 2;
  const sentence = options.sentencePause ?? 4;
  const letters = word.replace(/[^\p{L}\p{N}]/gu, "").length;
  let w = base + letters;
  if (/[.!?]["')\]]*$/.test(word)) w += sentence;
  else if (/[,;:]["')\]]*$/.test(word)) w += comma;
  return w;
}

/** Split text into words with their char offsets. */
export function splitWords(text: string): Array<{ word: string; charStart: number; charEnd: number }> {
  const out: Array<{ word: string; charStart: number; charEnd: number }> = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push({ word: m[0], charStart: m.index, charEnd: m.index + m[0].length });
  }
  return out;
}

export function computeWordTimings(
  text: string,
  totalMs: number,
  options: WordTimerOptions = {},
): WordTiming[] {
  const words = splitWords(text);
  if (words.length === 0) return [];
  const total = Number.isFinite(totalMs) && totalMs > 0 ? totalMs : 0;

  const spoken = options.spokenWords;
  if (spoken !== undefined && spoken.length !== words.length) {
    throw new RangeError(`spokenWords has ${spoken.length} entries for ${words.length} words`);
  }
  // A spoken phrase may be several words: weigh each piece and add them up.
  const weights = words.map((w, i) =>
    (spoken?.[i] ?? w.word).split(/\s+/).filter(Boolean).reduce((a, p) => a + wordWeight(p, options), 0));
  const sum = weights.reduce((a, b) => a + b, 0);

  const timings: WordTiming[] = [];
  let acc = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i]!;
    const startMs = (acc / sum) * total;
    acc += weights[i]!;
    const endMs = i === words.length - 1 ? total : (acc / sum) * total;
    timings.push({ word: w.word, index: i, charStart: w.charStart, charEnd: w.charEnd, startMs, endMs });
  }
  return timings;
}

/**
 * Which word to highlight at time t. Returns -1 before the first word has
 * any time, or when there are no words. Past the end returns the last word.
 */
export function wordIndexAt(timings: readonly WordTiming[], tMs: number): number {
  if (timings.length === 0 || !(tMs >= 0)) return -1;
  // Binary search for the last word whose start <= t.
  let lo = 0;
  let hi = timings.length - 1;
  if (tMs >= timings[hi]!.startMs) return hi;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timings[mid]!.startMs <= tMs) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Scale timings to a new playback speed ("slower"): rate 0.75 => 1.33x longer. */
export function rescaleTimings(timings: readonly WordTiming[], rate: number): WordTiming[] {
  if (!(rate > 0)) throw new RangeError(`rate must be > 0, got ${rate}`);
  return timings.map((t) => ({ ...t, startMs: t.startMs / rate, endMs: t.endMs / rate }));
}
