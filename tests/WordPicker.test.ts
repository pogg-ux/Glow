import { describe, expect, it } from "vitest";
import { paginate } from "../src/core/PanelPager";
import { firstWordOfPage, pagesMatchTimings } from "../src/core/PanelHighlight";
import { planResumeSpeech, planTextSpeech, timingsFor, wordAt } from "../src/core/ReadAloud";
import {
  MAX_CANDIDATES, NO_HARD_WORDS, RESUME_BACK_WORDS, candidatesOnPage, countSyllables, matchPickNumber,
  nextSelection, pickListText, resumeIndex,
} from "../src/core/WordPicker";

describe("countSyllables", () => {
  const cases: Array<[string, number]> = [
    ["pill", 1], ["take", 1], ["drowsiness", 3], ["medication", 4], ["refrigerate", 4], ["dosage", 2],
    ["tablet", 2], ["pharmacist", 3], ["cause", 1], ["table", 2], ["x", 1], ["", 0],
  ];
  for (const [w, n] of cases) it(`${w || "(empty)"} = ${n}`, () => expect(countSyllables(w)).toBe(n));
});

describe("candidatesOnPage: ranking", () => {
  const text = "May cause drowsiness. Take with food. Do not exceed the dosage; ask your pharmacist about refrigeration.";
  it("skips common words and short words, offers the hardest, in reading order", () => {
    const c = candidatesOnPage([text], 0);
    expect(c.map((x) => x.word)).toEqual(["drowsiness", "exceed", "pharmacist", "refrigeration"]);
  });
  it("ranks by syllables, then length, then the earlier word, and keeps the top four", () => {
    const t = "alpha dosage tablet capsule pharmacist drowsiness refrigeration";
    const c = candidatesOnPage([t], 0);
    expect(c.length).toBe(MAX_CANDIDATES);
    expect(c.map((x) => x.word)).toEqual(["capsule", "pharmacist", "drowsiness", "refrigeration"].filter((w) => c.some((x) => x.word === w)));
    expect(c.some((x) => x.word === "dosage")).toBe(false); // two syllables lose to the four above
  });
  it("on equal syllables the longer word wins", () => {
    const c = candidatesOnPage(["dosage tablet capsule exceed"], 0, 1);
    expect(c.length).toBe(1);
    expect(["dosage", "capsule"]).toContain(c[0]!.word);
    expect(c[0]!.word).toBe("capsule");
  });
  it("skips words on the common list even when long", () => {
    expect(candidatesOnPage(["everyone remembered different medicine"], 0).map((c) => c.word)).toEqual([]);
  });
  it("skips numbers, codes and punctuation-only", () => {
    expect(candidatesOnPage(["Rx#1234567 12/7/2026 250mg ---"], 0)).toEqual([]);
  });
  it("strips punctuation stuck to a word, and offers a repeated word once", () => {
    const c = candidatesOnPage(["(Drowsiness), then drowsiness again."], 0);
    expect(c.map((x) => x.word)).toEqual(["Drowsiness"]);
    expect(c[0]!.index).toBe(0);
  });
  it("gives the position in the WHOLE text, not the page", () => {
    const pages = ["one two three", "four drowsiness five"];
    const c = candidatesOnPage(pages, 1);
    expect(c[0]!.index).toBe(firstWordOfPage(pages, 1) + 1);
    expect(c[0]!.index).toBe(4);
  });
  it("only looks at the asked page", () => {
    const pages = ["a pharmacist here", "nothing hard"];
    expect(candidatesOnPage(pages, 1)).toEqual([]);
    expect(candidatesOnPage(pages, 5)).toEqual([]);
  });
  it("no candidates on a plain page", () => {
    expect(candidatesOnPage(["Take one pill with water every day."], 0)).toEqual([]);
    expect(candidatesOnPage([""], 0)).toEqual([]);
  });
  it("the no-candidate line", () => {
    expect(NO_HARD_WORDS).toBe("No hard words here. Say the word you want.");
  });
  it("a SHOUTED hard word counts (drug names)", () => {
    expect(candidatesOnPage(["ZENTROLIX 250"], 0).map((c) => c.word)).toEqual(["ZENTROLIX"]);
  });
});

describe("resume position", () => {
  it("two words before the chosen word", () => {
    expect(RESUME_BACK_WORDS).toBe(2);
    expect(resumeIndex(10)).toBe(8);
    expect(resumeIndex(2)).toBe(0);
  });
  it("never before the start", () => {
    expect(resumeIndex(1)).toBe(0);
    expect(resumeIndex(0)).toBe(0);
    expect(resumeIndex(-5)).toBe(0);
  });
});

describe("pick list text and selection", () => {
  const c = candidatesOnPage(["May cause drowsiness. Ask your pharmacist."], 0);
  it("numbers the words and marks the highlighted one", () => {
    const t = pickListText(c, 1).split("\n");
    expect(t[0]).toBe("Which word?");
    expect(t[1]).toBe("  1  DROWSINESS");
    expect(t[2]).toBe("> 2  PHARMACIST");
    expect(t[t.length - 1]).toContain("Space pick");
  });
  it("W again cycles and wraps", () => {
    expect(nextSelection(0, 3)).toBe(1);
    expect(nextSelection(2, 3)).toBe(0);
    expect(nextSelection(0, 1)).toBe(0);
    expect(nextSelection(0, 0)).toBe(0);
  });
});

describe("matchPickNumber", () => {
  for (const [said, n] of [["two", 2], ["Two.", 2], ["number 3", 3], ["pick four", 4], ["1", 1], ["option one", 1]] as Array<[string, number]>) {
    it(`"${said}" -> ${n}`, () => expect(matchPickNumber(said)).toBe(n));
  }
  it("only a whole utterance, within the list", () => {
    expect(matchPickNumber("two pills a day")).toBeNull();
    expect(matchPickNumber("five")).toBeNull();
    expect(matchPickNumber("three", 2)).toBeNull();
    expect(matchPickNumber("")).toBeNull();
    expect(matchPickNumber(null)).toBeNull();
  });
});

describe("resumed speech keeps the panel and highlight lined up", () => {
  const text = "Take this medicine with food. May cause drowsiness. Do not drive until you know how it affects you.";
  const pages = paginate(text, 20, 6);
  it("speaks from the given word to the end", () => {
    const p = planResumeSpeech(text, 5)!;
    expect(p.speech).toBe("May cause drowsiness. Do not drive until you know how it affects you.");
    expect(p.skipWords).toBe(5);
    expect(p.speech.startsWith("May")).toBe(true);
  });
  it("from word 0 it is the normal plan", () => {
    expect(planResumeSpeech(text, 0)).toEqual(planTextSpeech(text));
  });
  it("timings cover EVERY panel word, so pagesMatchTimings holds", () => {
    const p = planResumeSpeech(text, 5)!;
    const t = timingsFor(p, 6000);
    expect(pagesMatchTimings(pages, t.length)).toBe(true);
    expect(t.map((x) => x.index)).toEqual(t.map((_, i) => i));
  });
  it("the highlight starts at the resumed word and never on a skipped one", () => {
    const p = planResumeSpeech(text, 5)!;
    const t = timingsFor(p, 6000);
    expect(wordAt(t, 0)).toBe(5);
    expect(wordAt(t, 1)).toBeGreaterThanOrEqual(5);
    expect(wordAt(t, 6000)).toBe(t.length - 1);
    expect(t[5]!.word).toBe("May");
    expect(text.slice(t[5]!.charStart, t[5]!.charEnd)).toBe("May");
  });
  it("past the end resumes at the last word; empty text is nothing", () => {
    expect(planResumeSpeech("one two", 99)!.skipWords).toBe(1);
    expect(planResumeSpeech("   ", 0)).toBeNull();
  });
});
