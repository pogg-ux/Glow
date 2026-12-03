import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decideSimplify } from "../src/core/Simplify";
import { numberSequence } from "../src/core/NumberGuard";
import { planRejectedSimplifySpeech, timingsFor, wordAt } from "../src/core/ReadAloud";
import { splitWords } from "../src/core/WordTimer";
import { MED_LABEL_BAD_REWRITE, MED_LABEL_NUMBER_PHRASES, MED_LABEL_SIMPLIFIED } from "../leaf/scenarios/GlowProps";

const label = readFileSync(new URL("../docs/props/med-label.txt", import.meta.url), "utf8").trim();

// The C3/C4 LEAF scenarios depend on these canned texts behaving exactly like this.
describe("LEAF C3/C4 canned rewrites", () => {
  it("the good rewrite passes NumberGuard", () => {
    expect(decideSimplify(label, MED_LABEL_SIMPLIFIED).kind).toBe("simplified");
  });

  it("the bad rewrite is rejected for numbers and returns the original", () => {
    const d = decideSimplify(label, MED_LABEL_BAD_REWRITE);
    expect(MED_LABEL_BAD_REWRITE).not.toBe(MED_LABEL_SIMPLIFIED);
    expect(d.kind).toBe("original");
    if (d.kind === "original") {
      expect(d.reason).toBe("numbers");
      expect(d.text).toBe(label);
    }
  });

  it("the label and the good rewrite carry the same ordered numbers, including every C4 phrase", () => {
    const a = numberSequence(label);
    expect(a.length).toBeGreaterThan(10);
    expect(numberSequence(MED_LABEL_SIMPLIFIED)).toEqual(a);
    for (const phrase of MED_LABEL_NUMBER_PHRASES) {
      const keys = numberSequence(phrase);
      expect(keys.length, phrase).toBeGreaterThan(0);
      for (const k of keys) expect(a, phrase).toContain(k);
    }
  });

  it("after a rejection the highlight skips the spoken notice and starts on the first original word", () => {
    const plan = planRejectedSimplifySpeech(label)!;
    const t = timingsFor(plan, 30000);
    expect(t.length).toBe(splitWords(label).length);
    expect(t[0]!.word).toBe("DEMO");
    expect(wordAt(t, 0)).toBe(-1);
    expect(wordAt(t, t[0]!.startMs - 1)).toBe(-1);
    expect(wordAt(t, t[0]!.startMs)).toBe(0);
  });
});
