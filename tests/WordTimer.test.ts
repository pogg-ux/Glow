import { describe, expect, it } from "vitest";
import { computeWordTimings, rescaleTimings, wordIndexAt, wordWeight } from "../src/core/WordTimer";

const sample = "Take 1 tablet by mouth twice daily. Do not exceed 4 tablets, in 24 hours.";

describe("WordTimer", () => {
  it("durations sum to the total exactly", () => {
    for (const total of [1000, 3333, 12345.6, 7]) {
      const t = computeWordTimings(sample, total);
      const sum = t.reduce((a, w) => a + (w.endMs - w.startMs), 0);
      expect(sum).toBeCloseTo(total, 6);
      expect(t[0]!.startMs).toBe(0);
      expect(t[t.length - 1]!.endMs).toBe(total);
    }
  });

  it("is contiguous and in order", () => {
    const t = computeWordTimings(sample, 5000);
    for (let i = 1; i < t.length; i++) {
      expect(t[i]!.startMs).toBe(t[i - 1]!.endMs);
      expect(t[i]!.endMs).toBeGreaterThan(t[i]!.startMs);
      expect(t[i]!.index).toBe(i);
    }
  });

  it("gives longer words more time", () => {
    const t = computeWordTimings("a extraordinary", 1000);
    expect(t[1]!.endMs - t[1]!.startMs).toBeGreaterThan(t[0]!.endMs - t[0]!.startMs);
  });

  it("adds a pause after punctuation", () => {
    expect(wordWeight("daily.")).toBeGreaterThan(wordWeight("daily"));
    expect(wordWeight("tablets,")).toBeGreaterThan(wordWeight("tablets"));
    expect(wordWeight("daily.")).toBeGreaterThan(wordWeight("daily,"));
  });

  it("keeps char offsets that point back into the text", () => {
    const t = computeWordTimings(sample, 1000);
    for (const w of t) expect(sample.slice(w.charStart, w.charEnd)).toBe(w.word);
  });

  it("handles empty text and zero/invalid duration", () => {
    expect(computeWordTimings("   ", 1000)).toEqual([]);
    const z = computeWordTimings("one two", 0);
    expect(z.every((w) => w.startMs === 0 && w.endMs === 0)).toBe(true);
    const n = computeWordTimings("one two", Number.NaN);
    expect(n[n.length - 1]!.endMs).toBe(0);
  });

  it("wordIndexAt finds the word being spoken", () => {
    const t = computeWordTimings(sample, 5000);
    expect(wordIndexAt(t, 0)).toBe(0);
    expect(wordIndexAt(t, -1)).toBe(-1);
    expect(wordIndexAt([], 10)).toBe(-1);
    expect(wordIndexAt(t, 99999)).toBe(t.length - 1);
    for (const w of t) {
      expect(wordIndexAt(t, (w.startMs + w.endMs) / 2)).toBe(w.index);
    }
  });

  it("rescale for 'slower' stretches times and keeps the sum", () => {
    const t = computeWordTimings(sample, 4000);
    const slow = rescaleTimings(t, 0.5);
    expect(slow[slow.length - 1]!.endMs).toBe(8000);
    expect(() => rescaleTimings(t, 0)).toThrow(RangeError);
  });
});
