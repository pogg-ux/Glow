import { describe, expect, it } from "vitest";
import { SessionState, legalEvents, type SessionEvent, type SessionStateName } from "../src/core/SessionState";

function machineAt(path: SessionEvent[]): SessionState {
  const s = new SessionState();
  for (const e of path) {
    const r = s.send(e);
    if (!r.ok) throw new Error(`setup failed at ${e} from ${r.from}`);
  }
  return s;
}

describe("SessionState legal transitions", () => {
  it("starts idle", () => {
    expect(new SessionState().state).toBe("idle");
  });

  it("happy path: read, pause, resume, simplify, original, hide", () => {
    const s = new SessionState();
    const steps: Array<[SessionEvent, SessionStateName]> = [
      ["CAPTURE", "capturing"],
      ["READ_OK", "reading"],
      ["PAUSE", "paused"],
      ["RESUME", "reading"],
      ["SIMPLIFY", "simplified"],
      ["ORIGINAL", "reading"],
      ["HIDE", "idle"],
    ];
    for (const [e, to] of steps) {
      expect(s.send(e)).toMatchObject({ ok: true, to });
    }
  });

  it("failed read goes back to idle", () => {
    const s = machineAt(["CAPTURE"]);
    expect(s.send("READ_FAIL")).toMatchObject({ ok: true, to: "idle" });
    expect(s.isTextShown).toBe(false);
  });

  it("word help returns to where it came from", () => {
    for (const [path, back] of [
      [["CAPTURE", "READ_OK"], "reading"],
      [["CAPTURE", "READ_OK", "PAUSE"], "paused"],
      [["CAPTURE", "READ_OK", "SIMPLIFY"], "simplified"],
    ] as Array<[SessionEvent[], SessionStateName]>) {
      const s = machineAt(path);
      s.send("WORD_HELP");
      expect(s.state).toBe("wordHelp");
      expect(s.helpKind).toBe("word");
      s.send("HELP_DONE");
      expect(s.state).toBe(back);
      expect(s.helpKind).toBeNull();
    }
  });

  it("field help is wordHelp with helpKind 'field'", () => {
    const s = machineAt(["CAPTURE", "READ_OK"]);
    s.send("FIELD_HELP");
    expect(s.state).toBe("wordHelp");
    expect(s.helpKind).toBe("field");
  });

  it("can capture again from a text state", () => {
    const s = machineAt(["CAPTURE", "READ_OK", "SIMPLIFY"]);
    expect(s.send("CAPTURE")).toMatchObject({ ok: true, to: "capturing" });
  });

  it("notifies listeners on legal moves only, and unsubscribes", () => {
    const s = new SessionState();
    const seen: string[] = [];
    const off = s.onChange((r) => seen.push(`${r.from}->${r.to}`));
    s.send("CAPTURE");
    s.send("CAPTURE"); // illegal
    off();
    s.send("READ_OK");
    expect(seen).toEqual(["idle->capturing"]);
  });
});

describe("SessionState illegal transitions", () => {
  const cases: Array<[string, SessionEvent[], SessionEvent]> = [
    ["read result while idle", [], "READ_OK"],
    ["simplify while idle", [], "SIMPLIFY"],
    ["word help while idle", [], "WORD_HELP"],
    ["second capture while capturing", ["CAPTURE"], "CAPTURE"],
    ["simplify while capturing", ["CAPTURE"], "SIMPLIFY"],
    ["original while reading", ["CAPTURE", "READ_OK"], "ORIGINAL"],
    ["resume while reading", ["CAPTURE", "READ_OK"], "RESUME"],
    ["simplify twice", ["CAPTURE", "READ_OK", "SIMPLIFY"], "SIMPLIFY"],
    ["nested word help", ["CAPTURE", "READ_OK", "WORD_HELP"], "WORD_HELP"],
    ["capture during word help", ["CAPTURE", "READ_OK", "WORD_HELP"], "CAPTURE"],
    ["help done while reading", ["CAPTURE", "READ_OK"], "HELP_DONE"],
  ];

  it.each(cases)("refuses %s and keeps state", (_name, path, event) => {
    const s = machineAt(path);
    const before = s.state;
    expect(s.canSend(event)).toBe(false);
    expect(s.send(event)).toMatchObject({ ok: false, from: before, to: before });
    expect(s.state).toBe(before);
  });

  it("HIDE is legal from every state", () => {
    for (const st of ["idle", "capturing", "reading", "paused", "simplified", "wordHelp"] as SessionStateName[]) {
      expect(legalEvents(st)).toContain("HIDE");
    }
  });

  it("reset returns to idle", () => {
    const s = machineAt(["CAPTURE", "READ_OK", "FIELD_HELP"]);
    s.reset();
    expect(s.state).toBe("idle");
    expect(s.helpKind).toBeNull();
  });
});
