/**
 * ReadResult — parse and validate the vision model's JSON reply.
 *
 * Expected shape: { "text": string, "confidence": number 0..1 | "high"|"medium"|"low", "unreadable": boolean }
 *
 * Never throws. Bad input returns { ok: false, error } so the caller can fall
 * back to "I can't read that clearly" instead of guessing.
 */

export interface ReadResult {
  /** Verbatim text as printed. */
  text: string;
  /** Normalized confidence, 0..1. */
  confidence: number;
  /** Model says the text is blurry, cut off, or not text at all. */
  unreadable: boolean;
}

export interface ParseSuccess {
  ok: true;
  value: ReadResult;
}

export interface ParseFailure {
  ok: false;
  error: string;
}

export type ParseOutcome = ParseSuccess | ParseFailure;

/**
 * Type guard for a failed parse. Use this instead of `if (!outcome.ok)`: Lens Studio's compiler
 * runs without strict null checks and does not narrow on the boolean `ok`, so `outcome.error`
 * fails to compile there (TS2339) even though it passes our strict check.
 */
export function isParseFailure(outcome: ParseOutcome): outcome is ParseFailure {
  return outcome.ok === false;
}

/** Word confidence levels mapped to numbers. */
export const CONFIDENCE_LEVELS: Readonly<Record<string, number>> = {
  high: 0.9,
  medium: 0.6,
  low: 0.3,
  none: 0,
};

/** Strip ```json fences or stray prose around a single JSON object. */
export function extractJsonObject(raw: string): string | null {
  const trimmed = raw.trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const body = fence && fence[1] !== undefined ? fence[1].trim() : trimmed;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  return body.slice(start, end + 1);
}

function normalizeConfidence(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    // Accept 0..1, or 0..100 as a percent.
    if (value >= 0 && value <= 1) return value;
    if (value > 1 && value <= 100) return value / 100;
    return null;
  }
  if (typeof value === "string") {
    const key = value.trim().toLowerCase();
    if (Object.prototype.hasOwnProperty.call(CONFIDENCE_LEVELS, key)) {
      return CONFIDENCE_LEVELS[key] ?? null;
    }
    // Plain decimals only: rejects "0x50", "1e0", "Infinity".
    if (/^\d*\.?\d+$/.test(key)) return normalizeConfidence(Number(key));
  }
  return null;
}

/** Missing or null counts as invalid: any doubt => don't read. */
function normalizeUnreadable(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (v === "true") return true;
    if (v === "false") return false;
  }
  return null;
}

/**
 * Parse the model reply. Accepts a raw string (possibly fenced) or an
 * already-parsed object.
 */
export function parseReadResult(raw: unknown): ParseOutcome {
  let data: unknown = raw;

  if (typeof raw === "string") {
    const json = extractJsonObject(raw);
    if (json === null) return { ok: false, error: "No JSON object in reply" };
    try {
      data = JSON.parse(json);
    } catch (e) {
      return { ok: false, error: `Invalid JSON: ${(e as Error).message}` };
    }
  }

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { ok: false, error: "Reply is not a JSON object" };
  }

  const obj = data as Record<string, unknown>;

  if (typeof obj.text !== "string") {
    return { ok: false, error: "Field 'text' missing or not a string" };
  }

  const confidence = normalizeConfidence(obj.confidence);
  if (confidence === null) {
    return { ok: false, error: "Field 'confidence' missing or invalid" };
  }

  const unreadable = normalizeUnreadable(obj.unreadable);
  if (unreadable === null) {
    return { ok: false, error: "Field 'unreadable' missing or not a boolean" };
  }

  return {
    ok: true,
    value: { text: obj.text.trim(), confidence, unreadable },
  };
}
