import { describe, expect, it } from "vitest";
import { findRomanNumerals, romanValue, spokenRoman } from "../src/core/RomanNumerals";

const values = (t: string) => findRomanNumerals(t).map((r) => r.value);

describe("RomanNumerals", () => {
  it("romanValue", () => {
    expect(romanValue("II")).toBe(2);
    expect(romanValue("IV")).toBe(4);
    expect(romanValue("IX")).toBe(9);
    expect(romanValue("XLII")).toBe(42);
    expect(romanValue("MCMXCIX")).toBe(1999);
    expect(romanValue("IIII")).toBeNull();
    expect(romanValue("VX")).toBeNull();
    expect(romanValue("")).toBeNull();
  });

  it("with a capitalized context word: I/V/X numerals", () => {
    expect(values("Type I")).toEqual([1]);
    expect(values("Type II")).toEqual([2]);
    expect(values("TYPE II")).toEqual([2]);
    expect(values("Schedule IV")).toEqual([4]);
    expect(values("Schedule: IV")).toEqual([4]);
    expect(values("Chapter XL")).toEqual([]);
    expect(values("Chapter XIV")).toEqual([14]);
    expect(values("Class C")).toEqual([]);
  });

  it("without a context word: I/V/X, 2+ letters, not IV", () => {
    expect(values("World War II ended")).toEqual([2]);
    expect(values("Henry VIII")).toEqual([8]);
    expect(values("Give IV push")).toEqual([]);
    expect(values("I took it")).toEqual([]);
    expect(values("Take X 2")).toEqual([]);
  });

  it.each(["Vitamin C", "Vitamin D", "Size XL", "5 CC", "10 MM", "2 ML", "DO NOT MIX", "See MD", "Washington DC", "CIVIL", "Model V"])(
    "lookalike %s is not roman",
    (t) => {
      expect(findRomanNumerals(t)).toEqual([]);
    },
  );

  it("must stand alone", () => {
    expect(values("IIb")).toEqual([]);
    expect(values("XII3")).toEqual([]);
    expect(values("Form I-9")).toEqual([]);
    expect(values("Type II/III")).toEqual([]);
    expect(values("NO MIX")).toEqual([]);
  });

  it("spokenRoman", () => {
    expect(spokenRoman({ value: 2 })).toBe("roman numeral 2");
  });
});

describe("RomanNumerals regressions (reviewer false romans)", () => {
  it.each([
    "the part I played", "the class I took", "the form I received", "Class I took the test",
    "Class CDL driver", "Form MI", "Charlotte Amalie, VI 00802", "Unit VI 5",
  ])("%s -> not roman", (t) => {
    expect(findRomanNumerals(t)).toEqual([]);
  });

  it("still finds the real ones", () => {
    expect(values("Type I diabetes")).toEqual([1]);
    expect(values("Part II of the form")).toEqual([2]);
  });
});
