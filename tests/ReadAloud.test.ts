import { describe, expect, it } from "vitest";
import { CANT_READ_MESSAGE } from "../src/core/ConfidenceGate";
import type { GateDecision } from "../src/core/ConfidenceGate";
import { planSpeech, timingsFor } from "../src/core/ReadAloud";

const read = (text: string): GateDecision => ({ action: "read", text, confidence: 0.99 });
const reject: GateDecision = { action: "reject", message: CANT_READ_MESSAGE, reason: "low-confidence" };

describe("planSpeech", () => {
  it("speaks the printed text when the gate says read", () => {
    const p = planSpeech(read("Take 1 tablet twice daily."))!;
    expect(p.speech).toBe("Take 1 tablet twice daily.");
    expect(p.isCantRead).toBe(false);
  });

  it("speaks dates and roman numerals in spoken form", () => {
    const p = planSpeech(read("Type II. Expires 12/7/2027"))!;
    expect(p.speech).toContain("roman numeral 2");
    expect(p.speech).toContain("slash");
  });

  it("speaks ONLY the can't-read message when the gate rejects", () => {
    const p = planSpeech(reject)!;
    expect(p.speech).toBe(CANT_READ_MESSAGE);
    expect(p.isCantRead).toBe(true);
    expect(p.spokenWords).toBeNull();
  });

  it("says nothing when there is no gate decision (offline, error)", () => {
    expect(planSpeech(null)).toBeNull();
  });

  it("says nothing for empty text", () => {
    expect(planSpeech(read("   "))).toBeNull();
  });
});

describe("timingsFor", () => {
  it("covers the whole audio, one entry per word", () => {
    const p = planSpeech(read("Take 1 tablet twice daily."))!;
    const t = timingsFor(p, 3000);
    expect(t).toHaveLength(5);
    expect(t[0]!.startMs).toBe(0);
    expect(t[4]!.endMs).toBe(3000);
  });

  it("has no timings for the can't-read message", () => {
    expect(timingsFor(planSpeech(reject)!, 2000)).toEqual([]);
  });
});
