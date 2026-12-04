import { describe, expect, it } from "vitest";
import {
  LEGAL_NOTE, MEDICAL_NOTE, SLOW_WORD_SPEED, WORD_HELP_NOT_SIMPLE, WORD_HELP_UNSURE, resolveWordHelp,
  classifyWord, cleanWord, decideWordHelp, matchWordQuestion, pickWordForHelp, readsPlainly, wordHelpPrompt,
} from "../src/core/WordHelp";

const reply = (meaning: string, kind = "other", word = "x") => JSON.stringify({ word, kind, meaning });

describe("matchWordQuestion", () => {
  const yes: Array<[string, string]> = [
    ["What does drowsiness mean?", "drowsiness"],
    ["what does exceed mean", "exceed"],
    ["Hey Glow, what does lien mean please", "lien"],
    ["What does the word refill mean?", "refill"],
    ["what is the meaning of dispense", "dispense"],
    ["What do tablets mean", "tablets"],
    ["what does x-ray mean", "x-ray"],
  ];
  for (const [said, word] of yes) it(`"${said}" -> ${word}`, () => expect(matchWordQuestion(said)).toBe(word));

  for (const said of [
    "what does that mean", "what does this mean", "what does it mean", "what does this mean for the budget",
    "what does two words mean", "what does the whole thing mean", "what does", "what does mean", "I wonder what does drowsiness mean to him",
    "define drowsiness", "read this", "", "   ", "what does 250 mean",
  ]) it(`"${said}" -> nothing`, () => expect(matchWordQuestion(said)).toBeNull());

  it("non-strings are nothing", () => {
    expect(matchWordQuestion(null)).toBeNull();
    expect(matchWordQuestion(undefined)).toBeNull();
    expect(matchWordQuestion(7)).toBeNull();
  });
});

describe("word choice for the key", () => {
  it("cleans punctuation", () => {
    expect(cleanWord("(drowsiness),")).toBe("drowsiness");
    expect(cleanWord("don't")).toBe("don't");
  });
  it("prefers the word being spoken", () => {
    expect(pickWordForHelp("Take 1 tablet with food", "food,")).toBe("food");
  });
  it("otherwise the longest word, first on a tie", () => {
    expect(pickWordForHelp("May cause drowsiness. Qty: 20 tablets")).toBe("drowsiness");
    expect(pickWordForHelp("aaaa bbbb")).toBe("aaaa");
  });
  it("ignores numbers and gives nothing for no words", () => {
    expect(pickWordForHelp("250 12/7/2026 (555)")).toBe("");
    expect(pickWordForHelp("")).toBe("");
  });
  it("a one-letter spoken word is not used", () => {
    expect(pickWordForHelp("May cause drowsiness", "a")).toBe("drowsiness");
  });
});

describe("decideWordHelp: a good reply", () => {
  it("medical word: meaning, then the pharmacist note; word alone for the slow repeat", () => {
    const d = decideWordHelp("drowsiness", reply("Drowsiness means feeling very sleepy.", "medical"));
    expect(d.ok).toBe(true);
    if (!d.ok) return;
    expect(d.kind).toBe("medical");
    expect(d.spoken).toBe(`Drowsiness means feeling very sleepy. ${MEDICAL_NOTE}`);
    expect(d.slowWord).toBe("drowsiness");
    expect(d.panel).toBe(`DROWSINESS\nDrowsiness means feeling very sleepy.\n${MEDICAL_NOTE}`);
  });

  it("legal word gets the office note, even if the model said other", () => {
    const d = decideWordHelp("lien", reply("A lien means someone has a claim on your property until a debt is paid.", "other"));
    expect(d.ok && d.kind).toBe("legal");
    expect(d.ok && d.spoken.endsWith(LEGAL_NOTE)).toBe(true);
  });

  it("medical word is caught by the code even if the model said other", () => {
    const d = decideWordHelp("tablet", reply("A tablet is a small, hard pill.", "other"));
    expect(d.ok && d.note).toBe(MEDICAL_NOTE);
  });

  it("an ordinary word gets no note", () => {
    const d = decideWordHelp("exceed", reply("Exceed means to go over a limit.", "other"));
    expect(d.ok).toBe(true);
    if (d.ok) {
      expect(d.note).toBe("");
      expect(d.spoken).toBe("Exceed means to go over a limit.");
      expect(d.panel).toBe("EXCEED\nExceed means to go over a limit.");
    }
  });

  it("keeps only the first sentence", () => {
    const d = decideWordHelp("exceed", reply("Exceed means to go over a limit. It is often used in rules. Be careful.", "other"));
    expect(d.ok && d.meaning).toBe("Exceed means to go over a limit.");
  });

  it("adds the word when the model forgot it, and a final period", () => {
    const d = decideWordHelp("exceed", reply("to go over a limit", "other"));
    expect(d.ok && d.meaning).toBe("exceed: to go over a limit.");
  });

  it("accepts a fenced JSON reply", () => {
    const d = decideWordHelp("exceed", "```json\n" + reply("Exceed means to go over.") + "\n```");
    expect(d.ok).toBe(true);
  });
});

describe("decideWordHelp: never a guess, never a dose", () => {
  const unsure = (d: ReturnType<typeof decideWordHelp>, reason: string) => {
    expect(d.ok).toBe(false);
    expect(d.reason).toBe(reason);
    expect(d.spoken).toBe(WORD_HELP_UNSURE);
    expect(d.panel).toContain(WORD_HELP_UNSURE);
    expect(d.meaning).toBe("");
  };

  it("rejects a meaning with a digit or dose", () => {
    unsure(decideWordHelp("dose", reply("A dose is 250 mg of medicine.", "medical")), "number");
    unsure(decideWordHelp("zentrolix", reply("Zentrolix is a pill you take 2 times a day.", "medical")), "number");
  });
  it("rejects spelled-out amounts, units and how-often words", () => {
    unsure(decideWordHelp("dose", reply("A dose is two tablets of medicine.", "medical")), "number");
    unsure(decideWordHelp("dose", reply("A dose is a tablespoon of medicine.", "medical")), "number");
    unsure(decideWordHelp("daily", reply("Daily means every day.", "other")), "number");
    unsure(decideWordHelp("bid", reply("Bid means twice a day.", "medical")), "number");
  });
  it("rejects a meaning that tells the user what to do", () => {
    unsure(decideWordHelp("dose", reply("A dose is the medicine you should take.", "medical")), "advice");
  });
  it("advice in a later sentence is dropped with that sentence, never spoken", () => {
    const d = decideWordHelp("dose", reply("Dose means the amount of medicine. Take it with food.", "medical"));
    expect(d.ok).toBe(true);
    if (d.ok) expect(d.spoken.toLowerCase()).not.toContain("take it");
  });
  it("rejects an empty meaning (the model said it is not sure)", () => {
    unsure(decideWordHelp("zzz", reply("", "other")), "no-meaning");
    unsure(decideWordHelp("zzz", reply("   ", "other")), "no-meaning");
  });
  it("rejects replies that are not JSON or not an object", () => {
    unsure(decideWordHelp("exceed", "Exceed means to go over."), "not-json");
    unsure(decideWordHelp("exceed", "null"), "not-json");
    unsure(decideWordHelp("exceed", ""), "not-json");
    unsure(decideWordHelp("exceed", undefined), "not-json");
    unsure(decideWordHelp("exceed", 5), "not-json");
  });
  it("rejects a meaning that is too long or too hard for 6th grade", () => {
    unsure(decideWordHelp("exceed", reply(Array(30).fill("go").join(" "))), "too-long");
    const hard = decideWordHelp("lien", reply("A lien is an encumbrance contingent upon jurisprudential determinations.", "legal"));
    expect(hard.ok).toBe(false);
    expect(hard.reason).toBe("too-hard");
    expect(hard.spoken).toBe(WORD_HELP_NOT_SIMPLE);
  });
  it("an empty word is nothing", () => {
    const d = decideWordHelp("  ", reply("x"));
    expect(d.ok).toBe(false);
  });

  it("no accepted output ever holds a digit", () => {
    for (const m of ["Exceed means to go over a limit.", "A tablet is a small pill.", "Refill means to get more medicine."]) {
      const d = decideWordHelp("exceed", reply(m));
      if (d.ok) expect(d.spoken + d.panel).not.toMatch(/\d/);
    }
  });
});

describe("a SHOUTED word from the label is spoken in normal case", () => {
  it("key W on ZENTROLIX: the slow repeat says zentrolix, the panel still shows capitals", () => {
    const d = decideWordHelp("ZENTROLIX", reply("Zentrolix is the name of a medicine.", "medical"));
    expect(d.ok).toBe(true);
    expect(d.slowWord).toBe("zentrolix");
    expect(d.panel.startsWith("ZENTROLIX" + String.fromCharCode(10))).toBe(true);
  });
  it("short caps words and normal words are untouched", () => {
    expect(decideWordHelp("FDA", reply("FDA means a government agency for food and drugs.", "other")).slowWord).toBe("FDA");
    expect(decideWordHelp("exceed", reply("Exceed means to go over.", "other")).slowWord).toBe("exceed");
  });
});

describe("classify, plain reading, prompt", () => {
  it("classifies by list and by ending, then by the model", () => {
    expect(classifyWord("Drowsiness", "other")).toBe("medical");
    expect(classifyWord("bronchitis", "other")).toBe("medical");
    expect(classifyWord("plaintiff", "other")).toBe("legal");
    expect(classifyWord("exceed", "medical")).toBe("medical");
    expect(classifyWord("exceed", "legal")).toBe("legal");
    expect(classifyWord("exceed", "whatever")).toBe("other");
    expect(classifyWord("exceed", undefined)).toBe("other");
  });
  it("readsPlainly lets the target word be long", () => {
    expect(readsPlainly("Drowsiness means feeling very sleepy.", "drowsiness").ok).toBe(true);
    expect(readsPlainly("Drowsiness means a condition of somnolence.", "drowsiness").ok).toBe(true);
    expect(readsPlainly("It is an extraordinarily complicated phenomenon.", "x").ok).toBe(false);
  });
  it("the prompt asks for one short sentence, no numbers, no advice, and carries the word and context", () => {
    const p = wordHelpPrompt("drowsiness", "May cause drowsiness.");
    expect(p.system).toMatch(/ONE short sentence/);
    expect(p.system).toMatch(/6th-grade/);
    expect(p.system).toMatch(/Never include a number/);
    expect(p.system).toMatch(/not an advisor/);
    expect(p.system).toContain('"meaning"');
    expect(p.user).toContain("drowsiness");
    expect(p.user).toContain("May cause drowsiness.");
    expect(wordHelpPrompt("exceed").user).toBe('Word: "exceed"');
  });
  it("the slow repeat is slower than normal", () => {
    expect(SLOW_WORD_SPEED).toBeLessThan(1);
    expect(SLOW_WORD_SPEED).toBeGreaterThan(0.25);
  });
});

describe("plain-words guard inside word help", () => {
  const ask = (...replies: string[]) => {
    const prompts: string[] = [];
    let i = 0;
    return { prompts, fn: async (p: { system: string; user: string }) => { prompts.push(p.system); return replies[Math.min(i++, replies.length - 1)]!; } };
  };
  it("passes everyday words with no retry", async () => {
    const a = ask(reply("Drowsiness means feeling very sleepy.", "medical"));
    const r = await resolveWordHelp("drowsiness", undefined, a.fn);
    expect(r.ok).toBe(true);
    expect(a.prompts.length).toBe(1);
  });
  it("a hard word is rejected, then retried once with the hard word named", async () => {
    const a = ask(reply("Drowsiness means a state of somnolence.", "medical"), reply("Drowsiness means feeling very sleepy.", "medical"));
    const r = await resolveWordHelp("drowsiness", undefined, a.fn);
    expect(r.ok).toBe(true);
    expect(r.meaning).toBe("Drowsiness means feeling very sleepy.");
    expect(a.prompts.length).toBe(2);
    expect(a.prompts[1]).toContain("Do NOT use these words: somnolence");
    expect(a.prompts[0]).not.toContain("Do NOT use these words");
  });
  it("the same root is rejected, then retried naming it", async () => {
    const a = ask(reply("Drowsiness means being drowsy.", "medical"), reply("Drowsiness means feeling sleepy.", "medical"));
    const r = await resolveWordHelp("drowsiness", undefined, a.fn);
    expect(r.ok).toBe(true);
    expect(a.prompts[1]).toContain("drowsy");
  });
  it("still too hard after the retry: 'not sure how to say that simply', and only two tries", async () => {
    const a = ask(reply("Drowsiness means somnolence.", "medical"));
    const r = await resolveWordHelp("drowsiness", undefined, a.fn);
    expect(r.ok).toBe(false);
    expect(r.spoken).toBe(WORD_HELP_NOT_SIMPLE);
    expect(r.panel).toContain(WORD_HELP_NOT_SIMPLE);
    expect(a.prompts.length).toBe(2);
  });
  it("a dose is NOT retried (unsafe, not just hard)", async () => {
    const a = ask(reply("A dose is 250 mg of medicine.", "medical"));
    const r = await resolveWordHelp("dose", undefined, a.fn);
    expect(r.spoken).toBe(WORD_HELP_UNSURE);
    expect(a.prompts.length).toBe(1);
  });
  it("the pharmacist note is not checked", () => {
    expect(decideWordHelp("drowsiness", reply("Drowsiness means feeling very sleepy.", "medical")).spoken).toContain("pharmacist");
  });
  it("the first prompt asks for everyday words and no same-root word", () => {
    expect(wordHelpPrompt("x").system).toMatch(/same root/);
  });
});
