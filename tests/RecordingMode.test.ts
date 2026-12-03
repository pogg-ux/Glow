import { describe, expect, it } from "vitest";
import { RecordingMode } from "../src/core/RecordingMode";

describe("RecordingMode", () => {
  it("is off by default", () => {
    expect(new RecordingMode().on).toBe(false);
  });

  it("toggles on and off in the editor", () => {
    const r = new RecordingMode();
    expect(r.toggle(true)).toBe(true);
    expect(r.on).toBe(true);
    expect(r.toggle(true)).toBe(false);
    expect(r.on).toBe(false);
  });

  it("never turns on on a device", () => {
    const r = new RecordingMode();
    expect(r.toggle(false)).toBe(false);
    expect(r.toggle(false)).toBe(false);
    expect(r.on).toBe(false);
  });

  it("a device toggle also forces it off", () => {
    const r = new RecordingMode();
    r.toggle(true);
    expect(r.toggle(false)).toBe(false);
    expect(r.on).toBe(false);
  });
});
