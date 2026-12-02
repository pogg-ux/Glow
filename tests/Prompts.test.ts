import { describe, expect, it } from "vitest";
import { fieldPrompt, readPrompt, simplifyPrompt, spellOut, wordPrompt } from "../src/core/Prompts";

describe("Prompts", () => {
  it("read prompt demands exact copy, no guessing, and the JSON shape", () => {
    const p = readPrompt();
    expect(p.system).toMatch(/EXACTLY/);
    expect(p.system).toMatch(/do NOT guess/);
    expect(p.system).toContain('"text"');
    expect(p.system).toContain('"confidence"');
    expect(p.system).toContain('"unreadable"');
  });

  it("simplify prompt keeps numbers and includes the text", () => {
    const p = simplifyPrompt("Take 5 mL every 6 hours.");
    expect(p.system).toMatch(/Keep EVERY number/);
    expect(p.system).toMatch(/Never drop or move a negative/);
    expect(p.system).toMatch(/roman numerals/);
    expect(p.user).toContain("Take 5 mL every 6 hours.");
  });

  it("word prompt includes word and optional context", () => {
    expect(wordPrompt("exceed").user).toBe('Word: "exceed"');
    expect(wordPrompt("exceed", "Do not exceed 4 doses").user).toContain("Do not exceed 4 doses");
    expect(wordPrompt("exceed").system).toContain('"meaning"');
  });

  it("field prompt never fills in answers", () => {
    const p = fieldPrompt("Previous employer");
    expect(p.system).toMatch(/Never fill in the field/);
    expect(p.system).toMatch(/Never suggest/);
    expect(p.user).toContain("Previous employer");
  });

  it("all prompts carry the no-advice rule except read", () => {
    for (const p of [simplifyPrompt("x"), wordPrompt("x"), fieldPrompt("x")]) {
      expect(p.system).toMatch(/not an advisor/);
    }
  });

  it("spellOut spells letters only", () => {
    expect(spellOut("dose")).toBe("D, O, S, E");
    expect(spellOut("don't")).toBe("D, O, N, T");
  });
});
