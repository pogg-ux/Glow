import { describe, expect, it } from "vitest";
import { CANT_READ_MESSAGE, DEFAULT_MIN_CONFIDENCE, gateRaw } from "../src/core/ConfidenceGate";

const reply = (confidence: unknown, text = "Take 1 tablet", unreadable = false) =>
  ({ text, confidence, unreadable });

describe("ConfidenceGate", () => {
  it("reads at and above the threshold", () => {
    expect(gateRaw(reply(DEFAULT_MIN_CONFIDENCE)).action).toBe("read");
    expect(gateRaw(reply(0.99))).toEqual({ action: "read", text: "Take 1 tablet", confidence: 0.99 });
  });

  it("rejects just below the threshold", () => {
    const d = gateRaw(reply(0.749));
    expect(d).toMatchObject({ action: "reject", reason: "low-confidence", message: CANT_READ_MESSAGE });
  });

  it("rejects 'medium' and 'low' word levels by default", () => {
    expect(gateRaw(reply("medium")).action).toBe("reject");
    expect(gateRaw(reply("low")).action).toBe("reject");
    expect(gateRaw(reply("high")).action).toBe("read");
  });

  it("honors a custom threshold", () => {
    expect(gateRaw(reply(0.6), { minConfidence: 0.5 }).action).toBe("read");
    expect(gateRaw(reply(0.9), { minConfidence: 0.95 }).action).toBe("reject");
  });

  it("rejects when the model flags unreadable, even at high confidence", () => {
    expect(gateRaw(reply(0.99, "Take 1 tab", true))).toMatchObject({ action: "reject", reason: "unreadable" });
  });

  it("rejects empty or punctuation-only text", () => {
    expect(gateRaw(reply(0.99, ""))).toMatchObject({ reason: "empty-text" });
    expect(gateRaw(reply(0.99, " ... --- "))).toMatchObject({ reason: "empty-text" });
  });

  it("rejects bad JSON with the same message (never guesses)", () => {
    const d = gateRaw("sorry, I could not see it");
    expect(d).toMatchObject({ action: "reject", reason: "parse-error", message: CANT_READ_MESSAGE });
  });

  it("never returns text on reject", () => {
    const d = gateRaw(reply(0.1, "Take 10 tablets"));
    expect(d.action).toBe("reject");
    expect("text" in d).toBe(false);
  });
});
