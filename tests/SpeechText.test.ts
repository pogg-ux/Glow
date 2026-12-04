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
      .toBe("expiration 12 slash 7, or December seventh. Keep cold.");
    expect(buildSpeech("Pay by 1/15/2027 (due date)").speech)
      .toBe("Pay by 1 slash 15 slash 2027, or January fifteenth, 2027 (due date)");
  });

  it("handles several dates", () => {
    expect(buildSpeech("Filled 2026-11-30. Exp 12/7").speech)
      .toBe("Filled 2026 dash 11 dash 30, or November thirtieth, 2026. expiration 12 slash 7, or December seventh");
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
      .toBe("Type roman numeral 2. expiration 12 slash 7, or December seventh");
  });
});

describe("SpeechText — alignment and timing", () => {
  it("reads verbatim when nothing is sure", () => {
    for (const t of ["BP 12/7", "Take 1/2 tablet", "Due December 7", "Take 1 tablet daily."]) {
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

describe("SpeechText — label abbreviations", () => {
  const say = (t: string) => buildSpeech(t).speech;

  it("speaks EXP / Exp as expiration, keeping the date's spoken form", () => {
    expect(say("EXP 12/7/2026")).toMatch(/^expiration 12 slash 7 slash 2026, or /);
    expect(say("Exp: 12/7/2026")).toMatch(/^expiration: 12 slash 7/);
  });

  it("an ambiguous date after EXP is not guessed: only the abbreviation changes", () => {
    expect(say("Exp 12/27")).toBe("expiration 12/27");
  });

  it("the exact EXP line printed on docs/props/med-label.png: 'Exp: 12/7/2026'", () => {
    // Printed form: "Exp" capital E, lowercase xp, a colon straight after, one space, then 12/7/2026.
    expect(say("Exp: 12/7/2026")).toBe("expiration: 12 slash 7 slash 2026, or December seventh, 2026");
    // The same line in the middle of the label, as the model returns it (lines joined by newlines).
    const reply = "Refills: 2\nExp: 12/7/2026\nQuestions? Call (555) 010-4477";
    expect(say(reply)).toBe(
      "Refills: 2\nexpiration: 12 slash 7 slash 2026, or December seventh, 2026\nQuestions? Call (555) 010-4477");
    // Small variations a vision model may return.
    const nbsp = "Exp:\u00a012/7/2026";
    for (const v of ["EXP: 12/7/2026", "Exp 12/7/2026", "Exp.: 12/7/2026", "Exp:12/7/2026", nbsp]) {
      expect(say(v), v).toMatch(/^expiration/);
    }
  });

  it("expands QTY and RX", () => {
    expect(say("Qty: 20 tablets")).toBe("quantity: 20 tablets");
    expect(say("Rx No. 4471")).toBe("prescription No. 4471");
    expect(say("RX 4471")).toBe("prescription 4471");
  });

  it("expands MG and ML after a number", () => {
    expect(say("ZENTROLIX 250 mg tablets")).toBe("zentrolix 250 milligrams tablets");
    expect(say("5 ML twice daily")).toBe("5 milliliters twice daily");
    expect(say("10mL")).toBe("10milliliters");
  });

  it("expands TAB/TABS and CAP/CAPS after a number", () => {
    expect(say("1 TAB daily")).toBe("1 tablet daily");
    expect(say("2 TABS daily")).toBe("2 tablets daily");
    expect(say("1 CAP daily")).toBe("1 capsule daily");
    expect(say("30 CAPS")).toBe("30 capsules");
  });

  it("leaves ordinary words alone", () => {
    expect(say("Replace the cap. Press the tab. A lot of water.")).toBe("Replace the cap. Press the tab. A lot of water.");
    expect(say("The exp was fine. Magnesium Mg.")).toBe("The exp was fine. Magnesium Mg.");
    expect(say("LOT 5521")).toBe("LOT 5521");
    expect(say("tablets and capsules")).toBe("tablets and capsules");
  });

  it("only changes the spoken form: display words stay aligned and printed", () => {
    const text = "Exp: 12/7/2026";
    const plan = buildSpeech(text);
    expect(splitWords(text).map((w) => w.word)).toEqual(["Exp:", "12/7/2026"]);
    expect(plan.spokenWords).toHaveLength(2);
    expect(plan.spokenWords[0]).toBe("expiration:");
  });

  it("reads the whole demo label with no abbreviation left as a word", async () => {
    const { readFileSync } = await import("node:fs");
    const label = readFileSync(new URL("../docs/props/med-label.txt", import.meta.url), "utf8");
    const speech = say(label);
    expect(speech).toContain("prescription No. 4471");
    expect(speech).toContain("250 milligrams");
    expect(speech).toContain("quantity: 20 tablets");
    expect(speech).toContain("expiration: 12 slash 7");
    expect(speech).not.toMatch(/\b(Exp|Qty|Rx|mg)\b/);
  });
});

import { findShoutedWords, speakableCase } from "../src/core/SpeechText";

describe("SpeechText — SHOUTED words are spoken in normal case", () => {
  const say = (t: string) => buildSpeech(t).speech;

  it("DEMO is said as demo (TTS reads the capitals as \"deemo\")", () => {
    expect(say("DEMO PHARMACY")).toBe("demo pharmacy");
  });

  it("the demo label heading and drug name", () => {
    expect(say("DEMO PHARMACY\nRx No. 4471\nZENTROLIX 250 mg tablets"))
      .toBe("demo pharmacy\nprescription No. 4471\nzentrolix 250 milligrams tablets");
  });

  it("known abbreviations keep their own spoken form and are not just lowercased", () => {
    expect(say("RX 4471")).toBe("prescription 4471");
    expect(say("QTY: 20")).toBe("quantity: 20");
    expect(say("EXP 12/7")).toBe("expiration 12 slash 7, or December seventh");
    expect(say("TAKE 2 TABS")).toBe("take 2 tablets");
    expect(say("250 MG")).toBe("250 milligrams");
  });

  it("known acronyms stay as printed", () => {
    for (const a of ["HIPAA", "COVID", "CPAP", "ASAP", "USPS", "NASA"]) expect(say(`${a} notice`)).toBe(`${a} notice`);
  });

  it("short caps words are left alone (FDA, CVS, USA, THE)", () => {
    expect(say("FDA approved at CVS in the USA")).toBe("FDA approved at CVS in the USA");
    expect(say("TAKE THE PILL")).toBe("take THE pill"); // 3 letters or fewer stay; 4 or more are lowercased
  });

  it("mixed case, lowercase and sentence case are untouched", () => {
    expect(say("Zentrolix tablets, Take with food.")).toBe("Zentrolix tablets, Take with food.");
  });

  it("words that touch digits or letters-in-a-code are untouched", () => {
    expect(say("B12 and X5000 and ABCD123 and 12ABCD")).toBe("B12 and X5000 and ABCD123 and 12ABCD");
  });

  it("roman-numeral-looking caps are left to RomanNumerals", () => {
    expect(say("Type XVIII")).toBe(say("Type XVIII")); // no crash; not lowercased to xviii
    expect(say("Type XVIII")).not.toContain("xviii");
  });

  it("punctuation and line breaks are kept", () => {
    expect(say("WARNING: MAY CAUSE DROWSINESS.\nDO NOT DRIVE.")).toBe("warning: MAY cause drowsiness.\nDO NOT drive.");
  });

  it("spokenWords stay one per printed word, so the highlight lines up", () => {
    const text = "DEMO PHARMACY\nRx No. 4471";
    const plan = buildSpeech(text);
    expect(plan.spokenWords).toHaveLength(splitWords(text).length);
    expect(plan.spokenWords).toEqual(["demo", "pharmacy", "prescription", "No.", "4471"]);
  });

  it("the printed text is never changed (the panel keeps what was printed)", () => {
    const text = "DEMO PHARMACY";
    buildSpeech(text);
    expect(text).toBe("DEMO PHARMACY");
    expect(splitWords(text).map((w) => w.word)).toEqual(["DEMO", "PHARMACY"]);
  });

  it("findShoutedWords lists only what is lowercased, with offsets", () => {
    const found = findShoutedWords("Go DEMO now, FDA!");
    expect(found).toEqual([{ start: 3, end: 7, raw: "DEMO", spoken: "demo" }]);
  });

  it("speakableCase for a single word", () => {
    expect(speakableCase("ZENTROLIX")).toBe("zentrolix");
    expect(speakableCase("Zentrolix")).toBe("Zentrolix");
    expect(speakableCase("FDA")).toBe("FDA");
    expect(speakableCase("RX")).toBe("RX");
    expect(speakableCase("")).toBe("");
  });

  it("the whole label still reads with demo, zentrolix and the rest in normal case", async () => {
    const { readFileSync } = await import("node:fs");
    const label = readFileSync(new URL("../docs/props/med-label.txt", import.meta.url), "utf8");
    const speech = say(label);
    expect(speech).toContain("demo pharmacy");
    expect(speech).toContain("zentrolix 250 milligrams");
    expect(speech).not.toMatch(/DEMO|PHARMACY|ZENTROLIX/);
  });
});
