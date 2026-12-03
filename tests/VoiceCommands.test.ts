import { describe, expect, it } from "vitest";
import { GlowCommand } from "../src/core/GlowCommands";
import { matchVoiceCommand, normalizeUtterance, voicePhrases } from "../src/core/VoiceCommands";

describe("matchVoiceCommand: the commands", () => {
  const cases: Array<[string, string | null]> = [
    ["Read this.", GlowCommand.READ],
    ["read that", GlowCommand.READ],
    ["Read it to me", GlowCommand.READ],
    ["Read this out loud.", GlowCommand.READ],
    ["Say it simpler.", GlowCommand.SIMPLIFY],
    ["Simpler", GlowCommand.SIMPLIFY],
    ["Simplify", GlowCommand.SIMPLIFY],
    ["Make it simpler", GlowCommand.SIMPLIFY],
    ["Original", GlowCommand.ORIGINAL],
    ["Show the original.", GlowCommand.ORIGINAL],
    ["Stop", GlowCommand.STOP],
    ["Stop reading.", GlowCommand.STOP],
    ["Hide", GlowCommand.HIDE_PANEL],
    ["Hide the text", GlowCommand.HIDE_PANEL],
    ["Show text", GlowCommand.SHOW_PANEL],
    ["Show the text.", GlowCommand.SHOW_PANEL],
    ["Next", GlowCommand.NEXT_PAGE],
    ["Next page", GlowCommand.NEXT_PAGE],
  ];
  for (const [said, command] of cases) {
    it(`"${said}" -> ${command}`, () => expect(matchVoiceCommand(said)).toBe(command));
  }

  it("ignores case, punctuation, curly quotes and extra spaces", () => {
    expect(matchVoiceCommand("  READ,   THIS!!  ")).toBe(GlowCommand.READ);
    expect(matchVoiceCommand("Say it simpler…")).toBe(GlowCommand.SIMPLIFY);
  });

  it("allows polite filler around a command", () => {
    expect(matchVoiceCommand("Hey Glow, read this please.")).toBe(GlowCommand.READ);
    expect(matchVoiceCommand("OK Glow stop")).toBe(GlowCommand.STOP);
    expect(matchVoiceCommand("Please show text")).toBe(GlowCommand.SHOW_PANEL);
  });
});

describe("matchVoiceCommand: room talk is not a command", () => {
  const notCommands = [
    "Don't read this",
    "do not read this",
    "never read that",
    "Can you read this part to Bob",
    "I can read this myself",
    "stop by the store on the way",
    "I'll show text messages later",
    "the original plan was different",
    "hide and seek",
    "read this and then hide",
    "stop and hide",
    "next time",
    "reading this now",
    "simpler said than done",
    "",
    "   ",
    "...",
  ];
  for (const said of notCommands) {
    it(`"${said}" -> nothing`, () => expect(matchVoiceCommand(said)).toBeNull());
  }

  it("non-strings are nothing", () => {
    expect(matchVoiceCommand(undefined)).toBeNull();
    expect(matchVoiceCommand(null)).toBeNull();
    expect(matchVoiceCommand(42)).toBeNull();
    expect(matchVoiceCommand({ text: "read this" })).toBeNull();
  });
});

describe("phrase table", () => {
  it("every phrase is already in normalized form and maps to its own command", () => {
    for (const { command, phrases } of voicePhrases()) {
      for (const p of phrases) {
        expect(normalizeUtterance(p), p).toBe(p);
        expect(matchVoiceCommand(p), p).toBe(command);
      }
    }
  });

  it("no phrase belongs to two commands", () => {
    const seen = new Map<string, string>();
    for (const { command, phrases } of voicePhrases()) {
      for (const p of phrases) {
        expect(seen.get(p), p).toBeUndefined();
        seen.set(p, command);
      }
    }
  });

  it("covers every voice command: read, simpler, original, stop, show text, hide, next", () => {
    const got = new Set(voicePhrases().map((v) => v.command));
    for (const c of [GlowCommand.READ, GlowCommand.SIMPLIFY, GlowCommand.ORIGINAL, GlowCommand.STOP,
      GlowCommand.SHOW_PANEL, GlowCommand.HIDE_PANEL, GlowCommand.NEXT_PAGE]) {
      expect(got.has(c), c).toBe(true);
    }
  });
});
