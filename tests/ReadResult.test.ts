import { describe, expect, it } from "vitest";
import { extractJsonObject, parseReadResult } from "../src/core/ReadResult";

describe("ReadResult", () => {
  it("parses a clean reply", () => {
    const r = parseReadResult('{"text":"Take 1 tablet","confidence":0.92,"unreadable":false}');
    expect(r).toEqual({ ok: true, value: { text: "Take 1 tablet", confidence: 0.92, unreadable: false } });
  });

  it("parses a ```json fenced reply with prose around it", () => {
    const raw = 'Here you go:\n```json\n{"text":"Hi","confidence":"high","unreadable":false}\n```';
    const r = parseReadResult(raw);
    expect(r.ok && r.value.confidence).toBe(0.9);
  });

  it("accepts an already-parsed object", () => {
    expect(parseReadResult({ text: "x", confidence: 1, unreadable: true }).ok).toBe(true);
  });

  it("maps word levels and percent confidence", () => {
    const low = parseReadResult({ text: "x", confidence: "LOW", unreadable: false });
    expect(low.ok && low.value.confidence).toBe(0.3);
    const pct = parseReadResult({ text: "x", confidence: 85, unreadable: false });
    expect(pct.ok && pct.value.confidence).toBeCloseTo(0.85);
  });

  it("rejects missing/null 'unreadable', accepts 'true' string", () => {
    expect(parseReadResult({ text: "x", confidence: 0.9 }).ok).toBe(false);
    expect(parseReadResult({ text: "x", confidence: 0.9, unreadable: null }).ok).toBe(false);
    const b = parseReadResult({ text: "x", confidence: 0.9, unreadable: "true" });
    expect(b.ok && b.value.unreadable).toBe(true);
  });

  it.each([
    ["empty string", ""],
    ["plain prose", "I see a medication label."],
    ["truncated JSON", '{"text":"Take 1 tab'],
    ["broken JSON", '{"text": "a", confidence: }'],
    ["JSON array", "[1,2,3]"],
    ["null", null],
    ["number", 42],
  ])("rejects %s", (_name, raw) => {
    const r = parseReadResult(raw);
    expect(r.ok).toBe(false);
  });

  it.each([
    ["missing text", { confidence: 0.9, unreadable: false }],
    ["text not a string", { text: 12, confidence: 0.9, unreadable: false }],
    ["missing confidence", { text: "x", unreadable: false }],
    ["confidence NaN", { text: "x", confidence: Number.NaN, unreadable: false }],
    ["confidence negative", { text: "x", confidence: -0.1, unreadable: false }],
    ["confidence > 100", { text: "x", confidence: 500, unreadable: false }],
    ["confidence unknown word", { text: "x", confidence: "pretty sure", unreadable: false }],
    ["confidence hex string", { text: "x", confidence: "0x50", unreadable: false }],
    ["confidence prototype key", { text: "x", confidence: "constructor", unreadable: false }],
    ["unreadable not boolean", { text: "x", confidence: 0.9, unreadable: "maybe" }],
  ])("rejects %s", (_name, obj) => {
    const r = parseReadResult(obj);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.length).toBeGreaterThan(0);
  });

  it("extractJsonObject returns null when there is no object", () => {
    expect(extractJsonObject("no braces here")).toBeNull();
  });

  it("trims the text", () => {
    const r = parseReadResult({ text: "  hello \n", confidence: 0.9, unreadable: false });
    expect(r.ok && r.value.text).toBe("hello");
  });
});
