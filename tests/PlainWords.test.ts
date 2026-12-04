import { describe, expect, it } from "vitest";
import { COMMON_WORDS } from "../src/core/CommonWords";
import {
  FREE_LETTERS, checkPlain, findAcronyms, findHardWords, findSameRootWords, isPlainWord, sharesRoot, wordsIn,
} from "../src/core/PlainWords";

describe("common words list", () => {
  it("has a few thousand lowercase words and no blanks", () => {
    expect(COMMON_WORDS.size).toBeGreaterThan(2000);
    for (const w of COMMON_WORDS) expect(w, w).toMatch(/^[a-z]+$/);
  });
  it("has plain everyday words", () => {
    for (const w of ["feel", "sleep", "stomach", "medicine", "hospital", "everyone", "different", "swell"]) {
      expect(COMMON_WORDS.has(w), w).toBe(true);
    }
  });
  it("leaves out medical, legal and web jargon", () => {
    for (const w of ["medication", "prescription", "symptom", "diagnosis", "dosage", "liability", "tenant", "landlord",
      "somnolence", "drowsiness", "contingent", "website", "download", "corporation"]) {
      expect(COMMON_WORDS.has(w), w).toBe(false);
    }
  });
});

describe("isPlainWord", () => {
  it("words of 5 letters or fewer are always plain", () => {
    expect(FREE_LETTERS).toBe(5);
    for (const w of ["a", "pill", "dose", "sleep", "dizzy", "xyzzy", "qwxzv"]) expect(isPlainWord(w), w).toBe(true);
  });
  it("longer words must be on the list", () => {
    expect(isPlainWord("feeling")).toBe(true);
    expect(isPlainWord("stomach")).toBe(true);
    expect(isPlainWord("somnolence")).toBe(false);
    expect(isPlainWord("encumbrance")).toBe(false);
    expect(isPlainWord("medication")).toBe(false);
  });
  it("accepts the usual endings of a listed word", () => {
    expect(isPlainWord("swelling")).toBe(true); // swell
    expect(isPlainWord("sleepy")).toBe(true); // sleep
    expect(isPlainWord("tablets")).toBe(true);
    expect(isPlainWord("carefully")).toBe(true); // careful
    expect(isPlainWord("hurting")).toBe(true);
    expect(isPlainWord("running")).toBe(true); // run
    expect(isPlainWord("hoping")).toBe(true); // hope
  });
  it("is not fooled by an ending on a hard word", () => {
    expect(isPlainWord("scabies")).toBe(false);
    expect(isPlainWord("hydrate")).toBe(false);
    expect(isPlainWord("gastric")).toBe(false);
    expect(isPlainWord("inflammation")).toBe(false);
  });
  it("ignores case", () => {
    expect(isPlainWord("Feeling")).toBe(true);
    expect(isPlainWord("SOMNOLENCE")).toBe(false);
  });
});

describe("sharesRoot", () => {
  it("same root", () => {
    expect(sharesRoot("drowsiness", "drowsy")).toBe(true);
    expect(sharesRoot("sleep", "sleepy")).toBe(true);
    expect(sharesRoot("pain", "painful")).toBe(true);
    expect(sharesRoot("dizziness", "dizzy")).toBe(true);
    expect(sharesRoot("refill", "fill")).toBe(true);
    expect(sharesRoot("allergy", "allergic")).toBe(true);
  });
  it("different roots", () => {
    expect(sharesRoot("drowsiness", "sleepy")).toBe(false);
    expect(sharesRoot("exceed", "limit")).toBe(false);
    expect(sharesRoot("dose", "do")).toBe(false);
    expect(sharesRoot("nausea", "sick")).toBe(false);
    expect(sharesRoot("lien", "claim")).toBe(false);
  });
  it("short words never count", () => {
    expect(sharesRoot("pill", "pilot")).toBe(false);
    expect(sharesRoot("a", "a")).toBe(false);
  });
  it("ignores case", () => {
    expect(sharesRoot("DROWSINESS", "Drowsy")).toBe(true);
  });
});

describe("checkPlain: the guard", () => {
  it("PASS: everyday words (feeling very sleepy)", () => {
    const c = checkPlain("Drowsiness means feeling very sleepy.", "drowsiness");
    expect(c).toEqual({ ok: true, reason: "", words: [] });
  });
  it("PASS: other plain definitions", () => {
    expect(checkPlain("Exceed means to go over a limit.", "exceed").ok).toBe(true);
    expect(checkPlain("Nausea means feeling sick to your stomach.", "nausea").ok).toBe(true);
    expect(checkPlain("A refill means getting more of your medicine.", "refill").ok).toBe(true);
  });
  it("FAIL on a hard word (somnolence)", () => {
    const c = checkPlain("Drowsiness means a state of somnolence.", "drowsiness");
    expect(c.ok).toBe(false);
    expect(c.reason).toBe("hard-words");
    expect(c.words).toEqual(["somnolence"]);
  });
  it("FAIL on the same root (drowsy), even though drowsy is also not a listed word", () => {
    const c = checkPlain("Drowsiness means being drowsy.", "drowsiness");
    expect(c.ok).toBe(false);
    expect(c.reason).toBe("same-root");
    expect(c.words).toEqual(["drowsy"]);
  });
  it("the word being defined is allowed in the sentence", () => {
    expect(checkPlain("Drowsiness means feeling sleepy.", "drowsiness").ok).toBe(true);
    expect(findHardWords("Somnolence means somnolence.", "somnolence")).toEqual([]);
    expect(findSameRootWords("Drowsiness means feeling sleepy.", "drowsiness")).toEqual([]);
  });
  it("lists every hard word once", () => {
    expect(findHardWords("An encumbrance is a contingent encumbrance.", "lien")).toEqual(["encumbrance", "contingent"]);
  });
  it("the retry words are the same-root words first, then the hard words", () => {
    expect(checkPlain("Drowsiness means a drowsy somnolence.", "drowsiness").words).toEqual(["drowsy"]);
  });
  it("punctuation, apostrophes and capitals do not matter", () => {
    expect(wordsIn("Person's \"X-ray\", FEELING!")).toEqual(["person", "s", "x", "ray", "feeling"]);
    expect(checkPlain("Drowsiness, means \"feeling\" very sleepy!", "drowsiness").ok).toBe(true);
  });
  it("an empty sentence has nothing hard", () => {
    expect(checkPlain("", "x").ok).toBe(true);
  });
});

describe("acronyms and abbreviations", () => {
  it("are found, case kept, the target excepted", () => {
    expect(findAcronyms("OTC means you can buy it without an Rx from the FDA.", "otc")).toEqual(["Rx", "FDA"]);
    expect(findAcronyms("A pill is small. I go. It is OK.", "pill")).toEqual(["OK"]);
  });
  it("FAIL: an acronym in the definition, even a short one", () => {
    const c = checkPlain("Refill means getting more of your Rx.", "refill");
    expect(c.ok).toBe(false);
    expect(c.reason).toBe("hard-words");
    expect(c.words).toContain("Rx");
    expect(checkPlain("A pill you can buy over the counter, called OTC.", "tablet").words).toEqual(["OTC"]);
  });
  it("PASS: the word being defined is the acronym", () => {
    expect(checkPlain("PRN means only when you need it.", "PRN").ok).toBe(true);
  });
  it("PASS: single capital letters and ordinary capitalised words", () => {
    expect(checkPlain("A tablet is a small pill. It is for I.", "tablet").ok).toBe(true);
  });
});
