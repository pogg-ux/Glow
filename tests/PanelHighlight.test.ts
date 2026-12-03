import { describe, expect, it } from "vitest";
import { paginate } from "../src/core/PanelPager";
import { buildSpeech } from "../src/core/SpeechText";
import { computeWordTimings, wordIndexAt } from "../src/core/WordTimer";
import {
  HIGHLIGHT_HEX, canMark, firstWordOfPage, hexToRgb01, markWord, pageWithHighlight, pagesMatchTimings,
} from "../src/core/PanelHighlight";

describe("markWord", () => {
  it("wraps one word, leaving the rest of the page alone", () => {
    expect(markWord("Take 1 tablet\ndaily.", 2)).toBe("Take 1 <b>tablet</b>\ndaily.");
    expect(markWord("Take 1 tablet\ndaily.", 3)).toBe("Take 1 tablet\n<b>daily.</b>");
    expect(markWord("Take 1 tablet", 0)).toBe("<b>Take</b> 1 tablet");
  });
  it("returns the page unchanged for -1 or past the end", () => {
    expect(markWord("a b", -1)).toBe("a b");
    expect(markWord("a b", 2)).toBe("a b");
  });
});

describe("pageWithHighlight across pages", () => {
  const pages = ["one two three", "four five", "six"];
  it("counts words from earlier pages", () => {
    expect(firstWordOfPage(pages, 0)).toBe(0);
    expect(firstWordOfPage(pages, 1)).toBe(3);
    expect(firstWordOfPage(pages, 2)).toBe(5);
  });
  it("marks the word on the page being shown", () => {
    expect(pageWithHighlight(pages, 1, 3)).toBe("<b>four</b> five");
    expect(pageWithHighlight(pages, 1, 4)).toBe("four <b>five</b>");
    expect(pageWithHighlight(pages, 2, 5)).toBe("<b>six</b>");
  });
  it("shows the plain page when the spoken word is on another page", () => {
    expect(pageWithHighlight(pages, 0, 4)).toBe("one two three");
    expect(pageWithHighlight(pages, 2, 1)).toBe("six");
  });
  it("shows the plain page before speech starts", () => {
    expect(pageWithHighlight(pages, 0, -1)).toBe("one two three");
  });
  it("never marks when printed text has < or > (would be read as a tag)", () => {
    const p = ["if a < b then go"];
    expect(canMark(p)).toBe(false);
    expect(pageWithHighlight(p, 0, 1)).toBe("if a < b then go");
    expect(canMark(pages)).toBe(true);
  });
});

describe("highlight follows the audio time", () => {
  const label = [
    "Take 1 tablet by mouth twice daily with food for 10 days.",
    "Do not take more than 2 tablets in 24 hours.",
    "Do not drink alcohol while taking this medicine.",
    "May cause drowsiness.",
  ].join("\n");
  const pages = paginate(label, 20, 6);
  const plan = buildSpeech(label);
  const timings = computeWordTimings(label, 20000, { spokenWords: plan.spokenWords });

  it("pages line up with the timed words", () => {
    expect(pages.length).toBeGreaterThan(1);
    expect(pagesMatchTimings(pages, timings.length)).toBe(true);
  });

  it("every spoken word is marked on its own page, in order", () => {
    const seen: string[] = [];
    for (let ms = 0; ms < 20000; ms += 250) {
      const g = wordIndexAt(timings, ms);
      let found = "";
      for (let p = 0; p < pages.length; p++) {
        const shown = pageWithHighlight(pages, p, g);
        const m = /<b>(.*?)<\/b>/.exec(shown);
        if (m) found = m[1]!;
      }
      expect(found, `t=${ms}`).toBe(timings[g]!.word);
      seen.push(found);
    }
    expect(new Set(seen).size).toBeGreaterThan(10);
  });

  it("is not sure about a split long word, so it will not highlight on the page", () => {
    const long = paginate("supercalifragilisticexpialidocious ok", 10, 6);
    expect(pagesMatchTimings(long, 2)).toBe(false);
  });
});

describe("highlight color", () => {
  it("is the soft warm #FFD27A", () => {
    expect(HIGHLIGHT_HEX).toBe("#FFD27A");
    const [r, g, b] = hexToRgb01(HIGHLIGHT_HEX);
    expect(r).toBe(1);
    expect(g).toBeCloseTo(0.8235, 3);
    expect(b).toBeCloseTo(0.4784, 3);
  });
  it("rejects anything that is not #RRGGBB", () => {
    expect(() => hexToRgb01("FFD27A")).toThrow(RangeError);
    expect(() => hexToRgb01("#FFD")).toThrow(RangeError);
  });
});
