import { describe, expect, it } from "vitest";
import { buildSpeech, spokenNumericDate } from "../src/core/SpeechText";
import { computeWordTimings, splitWords } from "../src/core/WordTimer";

describe("SpeechText — dates", () => {
  it("offers both forms, with the separator spoken as a word", () => {
    expect(buildSpeech("Expiration date is 12/7").speech)
      .toBe("Expiration date is 12 slash 7, or December seventh");
  });

  it("speaks every separator type", () => {
    expect(spokenNumericDate("12/7/2026")).toBe("12 slash 7 slash 2026");
    expect(spokenNumericDate("12-07-2026")).toBe("12 dash 07 dash 2026");
    expect(spokenNumericDate("12.07.2026")).toBe("12 dot 07 dot 2026");
  });

  it("keeps punctuation after the alternative", () => {
    expect(buildSpeech("Exp 12/7. Keep cold.").speech)
      .toBe("Exp 12 slash 7, or December seventh. Keep cold.");
    expect(buildSpeech("Pay by 1/15/2027 (due date)").speech)
      .toBe("Pay by 1 slash 15 slash 2027, or January fifteenth, 2027 (due date)");
  });

  it("handles several dates", () => {
    expect(buildSpeech("Filled 2026-11-30. Exp 12/7").speech)
      .toBe("Filled 2026 dash 11 dash 30, or November thirtieth, 2026. Exp 12 slash 7, or December seventh");
  });
});

describe("SpeechText — roman numerals", () => {
  it("reads roman numerals as arabic and says they are roman", () => {
    expect(buildSpeech("Type II diabetes").speech).toBe("Type roman numeral 2 diabetes");
    expect(buildSpeech("Schedule IV drug").speech).toBe("Schedule roman numeral 4 drug");
    expect(buildSpeech("Phase I trial").speech).toBe("Phase roman numeral 1 trial");
    expect(buildSpeech("Chapter XII.").speech).toBe("Chapter roman numeral 12.");
  });

  it("leaves lookalikes alone", () => {
    for (const t of [
      "I will take it", "Give IV push", "Vitamin C and D", "Size XL", "Use 5 CC", "DO NOT MIX",
      "See your MD", "Class C license", "Take X 2",
    ]) {
      expect(buildSpeech(t).speech).toBe(t);
    }
  });

  it("dates and romans together", () => {
    expect(buildSpeech("Type II. Exp 12/7").speech)
      .toBe("Type roman numeral 2. Exp 12 slash 7, or December seventh");
  });
});

describe("SpeechText — alignment and timing", () => {
  it("reads verbatim when nothing is sure", () => {
    for (const t of ["Exp 12/27", "BP 12/7", "Take 1/2 tablet", "Due December 7", "Take 1 tablet daily."]) {
      const p = buildSpeech(t);
      expect(p.speech).toBe(t);
      expect(p.replacements).toEqual([]);
      expect(p.spokenWords).toEqual(splitWords(t).map((w) => w.word));
    }
  });

  it("spokenWords line up with display words", () => {
    const text = "Type II. Expiration date is 12/7.";
    const p = buildSpeech(text);
    expect(p.spokenWords).toHaveLength(splitWords(text).length);
    expect(p.spokenWords[1]).toBe("roman numeral 2.");
    expect(p.spokenWords[5]).toBe("12 slash 7, or December seventh.");
  });

  it("highlight stays on the date longer while the alternative is spoken", () => {
    const text = "Expiration date is 12/7";
    const plain = computeWordTimings(text, 4000);
    const withAlt = computeWordTimings(text, 4000, { spokenWords: buildSpeech(text).spokenWords });
    const dur = (t: typeof plain, i: number) => t[i]!.endMs - t[i]!.startMs;
    expect(dur(withAlt, 3)).toBeGreaterThan(dur(plain, 3));
    expect(withAlt[withAlt.length - 1]!.endMs).toBe(4000);
  });

  it("WordTimer refuses a misaligned spokenWords list", () => {
    expect(() => computeWordTimings("a b c", 1000, { spokenWords: ["a"] })).toThrow(RangeError);
  });
});
