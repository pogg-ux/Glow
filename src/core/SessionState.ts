/**
 * SessionState — the lens's state machine.
 *
 *   idle → capturing → reading ⇄ paused
 *                        ↓  ↑
 *                     simplified
 *   reading / paused / simplified → wordHelp → back where it came from
 *
 * wordHelp covers both "What's this word?" and "What goes here?" (helpKind).
 * Illegal events are refused and leave the state unchanged.
 */

export type SessionStateName =
  | "idle"
  | "capturing"
  | "reading"
  | "paused"
  | "simplified"
  | "wordHelp";

export type SessionEvent =
  | "CAPTURE"      // "Read this."
  | "READ_OK"      // gate said read
  | "READ_FAIL"    // gate said "can't read that"
  | "PAUSE"        // "Stop" during read-aloud
  | "RESUME"
  | "AGAIN"        // "Again" — replay current text
  | "SIMPLIFY"     // "Say it simpler" (only after NumberGuard passed)
  | "ORIGINAL"     // back to verbatim text
  | "WORD_HELP"    // "What's this word?" / pinch a word
  | "FIELD_HELP"   // "What goes here?"
  | "HELP_DONE"    // word/field explanation finished or dismissed
  | "HIDE";        // "Hide" — clear everything

export type HelpKind = "word" | "field";

/** Text-showing states that wordHelp can return to. */
type ReturnState = "reading" | "paused" | "simplified";

const TABLE: Readonly<Record<SessionStateName, Partial<Record<SessionEvent, SessionStateName>>>> = {
  idle: {
    CAPTURE: "capturing",
    HIDE: "idle",
  },
  capturing: {
    READ_OK: "reading",
    READ_FAIL: "idle",
    HIDE: "idle",
  },
  reading: {
    PAUSE: "paused",
    AGAIN: "reading",
    SIMPLIFY: "simplified",
    WORD_HELP: "wordHelp",
    FIELD_HELP: "wordHelp",
    CAPTURE: "capturing",
    HIDE: "idle",
  },
  paused: {
    RESUME: "reading",
    AGAIN: "reading",
    SIMPLIFY: "simplified",
    WORD_HELP: "wordHelp",
    FIELD_HELP: "wordHelp",
    CAPTURE: "capturing",
    HIDE: "idle",
  },
  simplified: {
    ORIGINAL: "reading",
    AGAIN: "simplified",
    PAUSE: "simplified",
    WORD_HELP: "wordHelp",
    FIELD_HELP: "wordHelp",
    CAPTURE: "capturing",
    HIDE: "idle",
  },
  wordHelp: {
    HELP_DONE: "reading", // replaced by returnTo at runtime
    PAUSE: "reading",     // "Stop" during help also returns; replaced by returnTo
    HIDE: "idle",
  },
};

export interface TransitionResult {
  ok: boolean;
  from: SessionStateName;
  to: SessionStateName;
  event: SessionEvent;
}

export type StateListener = (r: TransitionResult) => void;

export class SessionState {
  private current: SessionStateName = "idle";
  private returnTo: ReturnState = "reading";
  private kind: HelpKind | null = null;
  private listeners: StateListener[] = [];

  get state(): SessionStateName {
    return this.current;
  }

  /** "word" or "field" while in wordHelp, else null. */
  get helpKind(): HelpKind | null {
    return this.kind;
  }

  /** True when the panel should show text. */
  get isTextShown(): boolean {
    return this.current === "reading" || this.current === "paused" ||
      this.current === "simplified" || this.current === "wordHelp";
  }

  canSend(event: SessionEvent): boolean {
    return TABLE[this.current][event] !== undefined;
  }

  send(event: SessionEvent): TransitionResult {
    const from = this.current;
    let to = TABLE[from][event];
    if (to === undefined) {
      return { ok: false, from, to: from, event };
    }

    if (from === "wordHelp" && to !== "idle") {
      to = this.returnTo;
    }
    if (to === "wordHelp") {
      this.returnTo = from as ReturnState;
      this.kind = event === "FIELD_HELP" ? "field" : "word";
    } else {
      this.kind = null;
    }

    this.current = to;
    const result: TransitionResult = { ok: true, from, to, event };
    for (const l of this.listeners) l(result);
    return result;
  }

  onChange(listener: StateListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  reset(): void {
    this.current = "idle";
    this.returnTo = "reading";
    this.kind = null;
  }
}

/** All events legal from a state (for UI hints / tests). */
export function legalEvents(state: SessionStateName): SessionEvent[] {
  return Object.keys(TABLE[state]) as SessionEvent[];
}
