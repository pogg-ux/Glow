import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs tool script, no type declarations
import { check } from "../tools/sync-core.mjs";
import { MED_LABEL_KEY_PHRASES, MED_LABEL_LINES } from "../leaf/scenarios/GlowProps";

describe("lens copies", () => {
  it("lens-new/Glow/Assets/Glow/Core and LeafScenarios match their sources (run `npm run sync-core` if this fails)", () => {
    expect(check()).toEqual([]);
  });
});

describe("prop ground truth", () => {
  it("leaf/scenarios/GlowProps.ts matches docs/props/med-label.txt line for line", () => {
    const txt = readFileSync(new URL("../docs/props/med-label.txt", import.meta.url), "utf8")
      .replace(/\r\n/g, "\n").trimEnd().split("\n");
    expect(MED_LABEL_LINES).toEqual(txt);
  });

  it("every key phrase is on the label", () => {
    const all = MED_LABEL_LINES.join(" ");
    for (const p of MED_LABEL_KEY_PHRASES) expect(all).toContain(p);
  });
});
