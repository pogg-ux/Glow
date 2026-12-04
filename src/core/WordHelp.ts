/**
 * WordHelp — "What does [word] mean?" (design brief criterion 5).
 *
 * Glow says ONE plain sentence (about 6th-grade level) and then the word again, slowly. Medical words end with
 * "Check with your pharmacist."; legal words with "Ask the office." Never a dose: a meaning that holds a number
 * or an amount unit, or tells the user what to do, is thrown away and Glow says it is not sure instead.
 *
 * Pure logic, no Lens Studio. The lens does the model call and the audio. The prompt is a request; every rule
 * that matters is enforced again here, because a prompt alone is not a guarantee (same stance as NumberGuard).
 */

import { NO_ADVICE } from "./Prompts";
import { checkPlain } from "./PlainWords";
import { speakableCase } from "./SpeechText";
import type { Prompt } from "./Prompts";

/** Spoken after a medical word's meaning. */
export const MEDICAL_NOTE = "Check with your pharmacist.";
/** Spoken after a legal word's meaning. */
export const LEGAL_NOTE = "Ask the office.";
/** Spoken when there is no safe meaning to give. */
export const WORD_HELP_UNSURE = "I'm not sure what that word means.";
/** Spoken when both tries came back in hard words (the plain-words guard). */
export const WORD_HELP_NOT_SIMPLE = "I'm not sure how to say that simply.";
/** TTS speed for the slow repeat of the word (1 = normal). */
export const SLOW_WORD_SPEED = 0.6;

export type WordKind = "medical" | "legal" | "other";

export type WordHelpFailReason = "empty" | "not-json" | "no-meaning" | "number" | "advice" | "too-long" | "too-hard" | "hard-words" | "same-root";

/**
 * One flat shape for both outcomes (no union to narrow: Lens Studio's compiler does not narrow on `ok`).
 * ok === false: `spoken` is the "not sure" line, `reason` says why, `kind` is "other", `meaning` and `note` are "".
 */
export interface WordHelpResult {
  ok: boolean;
  /** The word as the user asked for it. */
  word: string;
  kind: WordKind;
  /** One sentence, starts with the word. */
  meaning: string;
  /** The note added after the meaning ("" for other words). */
  note: string;
  /** Spoken first: the meaning, then the note. */
  spoken: string;
  /** Spoken second, slowly: the word alone. */
  slowWord: string;
  /** Panel text (only shown while the panel is open): the word, then the meaning and note. */
  panel: string;
  /** "" when ok. */
  reason: "" | WordHelpFailReason;
  /** Hard or same-root words that failed the plain-words guard ([] otherwise); the retry prompt names them. */
  avoid: string[];
}

// ---- the question ----

/** One word: letters, with an inner hyphen or apostrophe ("don't", "x-ray"). */
const ONE_WORD = "([a-z]+(?:[-'][a-z]+)*)";
const QUESTIONS: readonly RegExp[] = [
  new RegExp(`^what (?:does|do) (?:the word )?${ONE_WORD} mean$`),
  new RegExp(`^what is the meaning of (?:the word )?${ONE_WORD}$`),
];

/**
 * "What does drowsiness mean?" -> "drowsiness". Only a whole utterance that is this one question counts, with
 * exactly one word in it, so room talk ("what does that mean for the budget") is not a request.
 */
export function matchWordQuestion(transcript: unknown): string | null {
  if (typeof transcript !== "string") return null;
  let s = transcript.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9'\s-]+/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  s = s.replace(/^(?:(?:hey|ok|okay) )?(?:glow )?(?:please )?/, "").replace(/ please$/, "").trim();
  for (const re of QUESTIONS) {
    const m = re.exec(s);
    if (m && m[1] && m[1].length <= 30 && !["this", "that", "it", "these", "those"].includes(m[1])) return m[1];
  }
  return null;
}

/** A word from the panel text without the punctuation stuck to it: "(drowsiness)," -> "drowsiness". */
export function cleanWord(w: string): string {
  return w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
}

/**
 * Which word the key means: the word being spoken now if there is one, otherwise the longest word of the text
 * (the likeliest hard one; the first on a tie). "" when there is no usable word.
 */
export function pickWordForHelp(text: string, spokenNow: string = ""): string {
  const spoken = cleanWord(spokenNow);
  if (spoken.length >= 2) return spoken;
  let best = "";
  for (const raw of text.split(/\s+/)) {
    const w = cleanWord(raw);
    if (/^[\p{L}]+(?:[-'][\p{L}]+)*$/u.test(w) && w.length > best.length) best = w;
  }
  return best;
}

// ---- the prompt ----

/** Ask for the meaning. `context` is the line the word came from (helps with words that have two meanings). */
export function wordHelpPrompt(word: string, context?: string): Prompt {
  return {
    system: [
      "Explain one word to a person who struggles with reading.",
      "Give ONE short sentence, at about a 6th-grade reading level, using short everyday words.",
      'Start the sentence with the word itself, like: "Drowsiness means feeling very sleepy."',
      "Use only everyday words a child knows. Never use a word from the same root as the word (not \"drowsiness means being drowsy\"). No medical or legal terms.",
      "Never include a number, an amount, a dose, a unit or a time. Never say how much or how often to take anything.",
      "Do not tell the person what to do. Only say what the word means.",
      'Set "kind" to "medical" for health, medicine or body words, "legal" for law, contract, lease or court words, otherwise "other".',
      'If you are not sure what the word means, reply with "meaning": "".',
      NO_ADVICE,
      "Reply with ONLY one JSON object, no markdown:",
      '{"word": string, "kind": "medical" | "legal" | "other", "meaning": string}',
    ].join("\n"),
    user: context ? `Word: "${word}"\nWhere it appears:\n"""\n${context}\n"""` : `Word: "${word}"`,
  };
}

// ---- the checks ----

const MEDICAL_WORDS = new Set([
  "tablet", "tablets", "capsule", "capsules", "dose", "doses", "dosage", "prescription", "refill", "refills",
  "pharmacy", "pharmacist", "medication", "medicine", "drowsiness", "dizziness", "nausea", "allergic", "allergy",
  "contraindicated", "contraindication", "dispense", "inhaler", "antibiotic", "antibiotics", "oral", "topical",
  "generic", "side", "symptom", "symptoms", "diagnosis", "chronic", "acute",
]);
const MEDICAL_ENDING = /(itis|osis|emia|pathy|cillin|pril|olol|statin|azole|mycin|oxacin|caine|zepam|profen)$/i;
const LEGAL_WORDS = new Set([
  "plaintiff", "defendant", "lien", "tenant", "landlord", "lease", "lessee", "lessor", "liability", "liable",
  "indemnify", "indemnity", "waiver", "affidavit", "notary", "notarized", "arbitration", "breach", "covenant",
  "deposition", "subpoena", "warrant", "custody", "probate", "escrow", "eviction", "clause", "hereby", "herein",
  "negligence", "testator", "guarantor", "statute", "jurisdiction",
]);

/** Medical and legal words by list, otherwise whatever kind the model said. */
export function classifyWord(word: string, modelKind: unknown): WordKind {
  const w = word.toLowerCase();
  if (MEDICAL_WORDS.has(w) || MEDICAL_ENDING.test(w)) return "medical";
  if (LEGAL_WORDS.has(w)) return "legal";
  return modelKind === "medical" || modelKind === "legal" ? modelKind : "other";
}

/** Any digit, spelled-out number or amount unit: a meaning must never carry a dose. */
const NUMBERISH =
  /\d|\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|fifty|hundred|thousand|half|dozen|once|twice)\b|\b(mg|mcg|ml|cc|iu|milligrams?|micrograms?|milliliters?|grams?|ounces?|teaspoons?|tablespoons?|tsp|tbsp|units?)\b|\b(daily|hourly|weekly|nightly)\b|\b(a|per|each|every) (day|night|week|hour|month)\b/i;
/** The meaning telling the user what to do ("you should take..."). */
const ADVICE = /\b(you|we) (should|must|need to|have to|ought to|can take|could take|may take)\b|\b(take|taking) (it|this|them|one|with|before|after)\b|\bI (recommend|suggest|advise)\b|\bdo not (take|use|stop)\b|\bmake sure (you|to)\b/i;

function firstSentence(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  const m = /^.*?[.!?](?=\s|$)/.exec(t);
  return (m ? m[0] : t).trim();
}

function words(s: string): string[] {
  return s.match(/[\p{L}][\p{L}'-]*/gu) ?? [];
}

/** Short and plain: at most 25 words, every word except the asked-for one 13 letters or fewer, average 6 letters or fewer. */
export function readsPlainly(sentence: string, target: string): { ok: boolean; reason?: "too-long" | "too-hard" } {
  const w = words(sentence);
  if (w.length > 25) return { ok: false, reason: "too-long" };
  const rest = w.filter((x) => x.toLowerCase() !== target.toLowerCase());
  if (rest.some((x) => x.length > 13)) return { ok: false, reason: "too-hard" };
  const letters = rest.reduce((n, x) => n + x.replace(/[^\p{L}]/gu, "").length, 0);
  if (rest.length > 0 && letters / rest.length > 6) return { ok: false, reason: "too-hard" };
  return { ok: true };
}

function parseReply(raw: unknown): { kind: unknown; meaning: string } | "not-json" {
  if (typeof raw !== "string" || raw.trim() === "") return "not-json";
  let s = raw.trim();
  const fence = /^```[a-zA-Z]*\n([\s\S]*?)\n?```$/.exec(s);
  if (fence) s = fence[1]!.trim();
  let o: unknown;
  try {
    o = JSON.parse(s);
  } catch {
    return "not-json";
  }
  if (typeof o !== "object" || o === null) return "not-json";
  const rec = o as Record<string, unknown>;
  return { kind: rec.kind, meaning: typeof rec.meaning === "string" ? rec.meaning : "" };
}

function failure(word: string, reason: WordHelpFailReason, avoid: string[] = []): WordHelpResult {
  const line = reason === "hard-words" || reason === "same-root" || reason === "too-hard" ? WORD_HELP_NOT_SIMPLE : WORD_HELP_UNSURE;
  return {
    ok: false, word, kind: "other", meaning: "", note: "", spoken: line, slowWord: word,
    panel: `${word.toUpperCase()}\n${line}`,
    reason, avoid,
  };
}

/** Turn the model's reply into what to say, or the "not sure" fallback. Never throws. */
export function decideWordHelp(word: string, rawReply: unknown): WordHelpResult {
  const w = speakableCase(cleanWord(word)); // a SHOUTED word from the label is said in normal case ("DEMO" -> "demo")
  if (w === "") return failure("", "empty");
  const parsed = parseReply(rawReply);
  if (parsed === "not-json") return failure(w, "not-json");
  let meaning = firstSentence(parsed.meaning);
  if (meaning === "") return failure(w, "no-meaning");
  if (NUMBERISH.test(meaning)) return failure(w, "number");
  if (ADVICE.test(meaning)) return failure(w, "advice");
  const plain = readsPlainly(meaning, w);
  if (!plain.ok) return failure(w, plain.reason as WordHelpFailReason);
  const everyday = checkPlain(meaning, w); // plain-words guard: common words only, no same-root word
  if (!everyday.ok) return failure(w, everyday.reason as WordHelpFailReason, everyday.words);
  if (!/[.!?]$/.test(meaning)) meaning += ".";
  if (!new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(meaning)) meaning = `${w}: ${meaning}`;
  const kind = classifyWord(w, parsed.kind);
  const note = kind === "medical" ? MEDICAL_NOTE : kind === "legal" ? LEGAL_NOTE : "";
  return {
    ok: true,
    word: w,
    kind,
    meaning,
    note,
    spoken: note ? `${meaning} ${note}` : meaning,
    slowWord: w,
    panel: `${w.toUpperCase()}\n${note ? `${meaning}\n${note}` : meaning}`,
    reason: "",
    avoid: [],
  };
}

/** True when a second, stricter try is worth it (too hard to read, not wrong or unsafe). */
export function isRetryable(r: WordHelpResult): boolean {
  return !r.ok && (r.reason === "hard-words" || r.reason === "same-root" || r.reason === "too-hard");
}

/** The stricter prompt for the retry: names the words to leave out. */
export function wordHelpRetryPrompt(word: string, context: string | undefined, avoid: readonly string[]): Prompt {
  const base = wordHelpPrompt(word, context);
  const list = avoid.length > 0 ? "Do NOT use these words: " + avoid.join(", ") + ". " : "";
  return {
    system: base.system + "\nYour last answer used words that were too hard. " + list +
      "Use only very simple words, at about a 3rd-grade level. Never use a word from the same root as the asked-for word.",
    user: base.user,
  };
}

/**
 * Ask, check, and if the sentence was too hard ask ONE more time with the stricter prompt. If that is still too
 * hard, the result is the "not sure how to say that simply" line. `ask` sends a prompt and returns the model's reply;
 * if it throws, the error goes to the caller.
 */
export async function resolveWordHelp(
  word: string, context: string | undefined, ask: (p: Prompt) => Promise<string>,
): Promise<WordHelpResult> {
  const first = decideWordHelp(word, await ask(wordHelpPrompt(word, context)));
  if (!isRetryable(first)) return first;
  return decideWordHelp(word, await ask(wordHelpRetryPrompt(first.word, context, first.avoid)));
}
