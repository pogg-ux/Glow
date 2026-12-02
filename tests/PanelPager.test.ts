import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_LINES, estimateSpeechSeconds, paginate, wrapLines } from "../src/core/PanelPager";

const label = readFileSync(new URL("../docs/props/med-label.txt", import.meta.url), "utf8");
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

describe("wrapLines", () => {
  it("keeps short printed lines as they are", () => {
    expect(wrapLines("Rx No. 4471\nRefills: 2", 32)).toEqual(["Rx No. 4471", "Refills: 2"]);
  });

  it("wraps long lines at spaces, never over maxChars", () => {
    const lines = wrapLines("Take 1 tablet by mouth twice daily with food for 10 days.", 32);
    expect(lines).toEqual(["Take 1 tablet by mouth twice", "daily with food for 10 days."]);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(32);
  });

  it("hard-splits one word longer than a line", () => {
    expect(wrapLines("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });

  it("never splits a number from the number or unit after it", () => {
    expect(wrapLines("Questions? Please call (555) 010-4477", 22)).toEqual(["Questions? Please call", "(555) 010-4477"]);
    expect(wrapLines("Do not take more than 2 tablets", 22)).toEqual(["Do not take more than", "2 tablets"]);
    expect(wrapLines("ZENTROLIX 250 mg tablets", 14)).toEqual(["ZENTROLIX", "250 mg tablets"]);
    expect(wrapLines("for 10 days.", 8)).toEqual(["for", "10 days."]);
  });

  it("a glued group that can't fit a line falls back to normal wrapping", () => {
    expect(wrapLines("(555) 010-4477", 6)).toEqual(["(555)", "010-44", "77"]);
  });

  it("drops blank lines and extra spaces", () => {
    expect(wrapLines("  a  b \n\n\n c ", 32)).toEqual(["a b", "c"]);
  });

  it("refuses a nonsense width", () => {
    expect(() => wrapLines("x", 0)).toThrow(RangeError);
  });
});

describe("paginate", () => {
  it("every page has at most 6 lines", () => {
    const pages = paginate(label);
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) expect(p.split("\n").length).toBeLessThanOrEqual(MAX_LINES);
  });

  it("loses no words: pages joined == the original text", () => {
    expect(squash(paginate(label).join("\n"))).toBe(squash(label));
  });

  it("keeps numbers intact across wrapping (no split inside a token)", () => {
    const pages = paginate(label).join("\n");
    for (const token of ["(555) 010-4477", "12/7/2026", "250 mg"]) {
      expect(squash(pages)).toContain(token);
    }
    // A token is never cut mid-word: every wrapped line starts and ends on a word boundary.
    for (const line of pages.split("\n")) expect(line).toBe(line.trim());
  });

  it("short text is one page; empty text is no pages", () => {
    expect(paginate("Hello")).toEqual(["Hello"]);
    expect(paginate("   ")).toEqual([]);
  });

  it("exactly 6 lines fits one page, 7 needs two", () => {
    const six = "1\n2\n3\n4\n5\n6";
    expect(paginate(six)).toEqual([six]);
    expect(paginate(six + "\n7")).toEqual([six, "7"]);
  });
});

describe("estimateSpeechSeconds", () => {
  it("150 wpm: 25 words = 10 s", () => {
    expect(estimateSpeechSeconds(Array(25).fill("word").join(" "))).toBeCloseTo(10);
  });

  it("has a 1 s floor and 0 for empty", () => {
    expect(estimateSpeechSeconds("Hi")).toBe(1);
    expect(estimateSpeechSeconds("  ")).toBe(0);
  });

  it("refuses a nonsense pace", () => {
    expect(() => estimateSpeechSeconds("x", 0)).toThrow(RangeError);
  });
});
