import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanSimplifyReply, decideSimplify, SIMPLIFIED_LABEL, SIMPLIFIED_SPOKEN_PREFIX, SIMPLIFY_REJECTED_SPOKEN_PREFIX } from "../src/core/Simplify";
import { GlowCommand } from "../src/core/GlowCommands";
import { planRejectedSimplifySpeech, planSimplifiedSpeech, planTextSpeech, timingsFor, wordAt } from "../src/core/ReadAloud";
import { simplifyPrompt } from "../src/core/Prompts";

const label = readFileSync(new URL("../docs/props/med-label.txt", import.meta.url), "utf8").trim();

// What a good plain-language rewrite of the demo label looks like: every number, unit and "not" kept.
const GOOD = [
  "Demo Pharmacy. Prescription number 4471.",
  "Zentrolix, 250 mg tablets.",
  "Take 1 tablet by mouth twice daily with food for 10 days.",
  "Do not take more than 2 tablets in 24 hours.",
  "Do not drink alcohol while taking this medicine.",
  "It may make you sleepy.",
  "Quantity: 20 tablets. Refills: 2.",
  "Expires 12/7/2026.",
  "Questions? Call (555) 010-4477.",
].join("\n");

describe("decideSimplify: numbers are sacred (C4)", () => {
  it("accepts a good rewrite of the medication label", () => {
    const d = decideSimplify(label, GOOD);
    expect(d.kind).toBe("simplified");
    if (d.kind === "simplified") expect(d.text).toBe(GOOD);
  });

  it("rejects a rewrite that drops a number, and returns the original", () => {
    const bad = GOOD.replace("Refills: 2.", "");
    const d = decideSimplify(label, bad);
    expect(d.kind).toBe("original");
    if (d.kind === "original") {
      expect(d.text).toBe(label);
      expect(d.reason).toBe("numbers");
    }
  });

  it("rejects a changed dose (250 -> 25)", () => {
    expect(decideSimplify(label, GOOD.replace("250 mg", "25 mg")).kind).toBe("original");
  });

  it("rejects a changed unit (mg -> g)", () => {
    expect(decideSimplify(label, GOOD.replace("250 mg", "250 g")).kind).toBe("original");
  });

  it("rejects a changed phone number", () => {
    expect(decideSimplify(label, GOOD.replace("010-4477", "010-4478")).kind).toBe("original");
  });

  it("rejects a changed date", () => {
    expect(decideSimplify(label, GOOD.replace("12/7/2026", "12/8/2026")).kind).toBe("original");
  });

  it("rejects a changed frequency (twice daily -> once daily)", () => {
    expect(decideSimplify(label, GOOD.replace("twice daily", "once daily")).kind).toBe("original");
  });

  it("rejects an invented number", () => {
    expect(decideSimplify(label, GOOD + "\nCall within 3 days.").kind).toBe("original");
  });

  it("rejects a dropped 'not'", () => {
    expect(decideSimplify(label, GOOD.replace("Do not drink alcohol", "Drink alcohol")).kind).toBe("original");
  });

  it("rejects swapped doses", () => {
    const o = "Take 10 mg in the morning and 20 mg at night.";
    expect(decideSimplify(o, "Take 20 mg in the morning and 10 mg at night.").kind).toBe("original");
    expect(decideSimplify(o, "Take 10 mg in the morning and 20 mg at night.").kind).toBe("simplified");
  });

  it("falls back to the original for an empty or non-text reply", () => {
    for (const r of ["", "   ", null, undefined, 42]) {
      const d = decideSimplify(label, r);
      expect(d.kind).toBe("original");
      if (d.kind === "original") expect(d.reason).toBe("empty");
    }
  });

  it("the log detail has counts only, never the numbers", () => {
    const d = decideSimplify(label, GOOD.replace("250 mg", "25 mg"));
    expect(d.kind).toBe("original");
    if (d.kind === "original") expect(d.detail).not.toMatch(/250|4471|4477/);
  });

  it("text with no numbers can be simplified freely", () => {
    expect(decideSimplify("May cause drowsiness.", "It may make you sleepy.").kind).toBe("simplified");
  });
});

describe("cleanSimplifyReply", () => {
  it("strips code fences, a Simplified: label and quotes", () => {
    expect(cleanSimplifyReply("```\nTake 1 tablet.\n```")).toBe("Take 1 tablet.");
    expect(cleanSimplifyReply("Simplified: Take 1 tablet.")).toBe("Take 1 tablet.");
    expect(cleanSimplifyReply('"Take 1 tablet."')).toBe("Take 1 tablet.");
    expect(cleanSimplifyReply("  Take 1 tablet.  ")).toBe("Take 1 tablet.");
  });
  it("does not damage normal text", () => {
    expect(cleanSimplifyReply('He said "go" and left.')).toBe('He said "go" and left.');
  });
  it("is empty for non-strings", () => {
    expect(cleanSimplifyReply(undefined)).toBe("");
  });
});

describe("labels and spoken prefix", () => {
  it("uses the SIMPLIFIED label and 'Simplified:' prefix", () => {
    expect(SIMPLIFIED_LABEL).toBe("SIMPLIFIED");
    expect(SIMPLIFIED_SPOKEN_PREFIX).toBe("Simplified:");
  });

  it("speaks 'Simplified:' first, then the text (with spoken dates)", () => {
    const p = planSimplifiedSpeech("Expires 12/7/2026.")!;
    expect(p.speech.startsWith("Simplified: ")).toBe(true);
    expect(p.speech).toContain("slash");
    expect(p.displayText).toBe("Expires 12/7/2026.");
    expect(p.prefix).toBe("Simplified:");
  });

  it("the original is spoken with no prefix", () => {
    const p = planTextSpeech(label)!;
    expect(p.speech.startsWith("Simplified")).toBe(false);
    expect(p.prefix).toBe("");
  });
});

describe("rejected rewrite: the original is read, with a spoken notice", () => {
  it("says it could not simplify safely, then reads the original verbatim", () => {
    const p = planRejectedSimplifySpeech("Take 1 tablet daily.")!;
    expect(p.speech.startsWith(SIMPLIFY_REJECTED_SPOKEN_PREFIX + " ")).toBe(true);
    expect(p.speech).toContain("Take 1 tablet daily.");
    expect(p.displayText).toBe("Take 1 tablet daily.");
    expect(p.speech).not.toMatch(/^Simplified/);
  });

  it("the highlight skips the notice and still ends on the last word", () => {
    const p = planRejectedSimplifySpeech("Take 1 tablet daily.")!;
    const t = timingsFor(p, 8000);
    expect(t.map((x) => x.word)).toEqual(["Take", "1", "tablet", "daily."]);
    expect(t[0]!.startMs).toBeGreaterThan(1000);
    expect(t[3]!.endMs).toBe(8000);
    expect(wordAt(t, 500)).toBe(-1);
  });
});

describe("highlight timing with the spoken prefix", () => {
  it("has one timing per shown word and does not start before the prefix is said", () => {
    const p = planSimplifiedSpeech("Take 1 tablet daily.")!;
    const t = timingsFor(p, 4000);
    expect(t.map((x) => x.word)).toEqual(["Take", "1", "tablet", "daily."]);
    expect(t[0]!.startMs).toBeGreaterThan(0);
    expect(t[3]!.endMs).toBe(4000);
    expect(t.map((x) => x.index)).toEqual([0, 1, 2, 3]);
    // charStart/charEnd point into the shown text, not the prefixed speech.
    for (const x of t) expect("Take 1 tablet daily.".slice(x.charStart, x.charEnd)).toBe(x.word);
  });

  it("wordAt is -1 during the prefix, then follows the words", () => {
    const p = planSimplifiedSpeech("Take 1 tablet daily.")!;
    const t = timingsFor(p, 4000);
    expect(wordAt(t, 0)).toBe(-1);
    expect(wordAt(t, t[0]!.startMs - 1)).toBe(-1);
    expect(wordAt(t, t[0]!.startMs)).toBe(0);
    expect(wordAt(t, 3999)).toBe(3);
  });

  it("without a prefix timings are unchanged and start at 0", () => {
    const t = timingsFor(planTextSpeech("Take 1 tablet daily.")!, 4000);
    expect(t[0]!.startMs).toBe(0);
  });
});

describe("commands and prompt", () => {
  it("has SIMPLIFY and ORIGINAL commands", () => {
    expect(GlowCommand.SIMPLIFY).toBe("SIMPLIFY");
    expect(GlowCommand.ORIGINAL).toBe("ORIGINAL");
  });
  it("the simplify prompt tells the model to keep every number", () => {
    const p = simplifyPrompt(label);
    expect(p.system).toMatch(/Keep EVERY number/);
    expect(p.user).toContain("4471");
  });
});
