import { describe, expect, it } from "vitest";
import { GestureRouter } from "../src/core/GestureRouter";
import { connectGestures } from "../src/core/GestureWiring";
import type { GestureEventLike, GestureModuleLike } from "../src/core/GestureWiring";

type Hand = "L" | "R";

function fakeModule() {
  const handlers = new Map<string, Array<() => void>>();
  const asked: string[] = [];
  const ev = (name: string): GestureEventLike => ({
    add(cb) {
      asked.push(name);
      handlers.set(name, [...(handlers.get(name) ?? []), cb]);
    },
  });
  const module: GestureModuleLike<Hand> & { getPalmTapDownEvent?: unknown } = {
    getFilteredPinchDownEvent: (h) => ev(`pinchDown:${h}`),
    getFilteredPinchUpEvent: (h) => ev(`pinchUp:${h}`),
    getGrabBeginEvent: (h) => ev(`grab:${h}`),
  };
  const fire = (name: string) => (handlers.get(name) ?? []).forEach((cb) => cb());
  return { module, fire, asked };
}

function setup() {
  let t = 1000;
  const out: string[] = [];
  const router = new GestureRouter((c) => out.push(c), () => t);
  const m = fakeModule();
  connectGestures(m.module, router, { left: "L", right: "R" });
  return { ...m, router, out, advance: (ms: number) => (t += ms) };
}

describe("connectGestures", () => {
  it("subscribes to filtered pinch down/up and grab begin for both hands, and nothing else", () => {
    const { asked } = setup();
    expect(asked.sort()).toEqual(
      ["grab:L", "grab:R", "pinchDown:L", "pinchDown:R", "pinchUp:L", "pinchUp:R"].sort(),
    );
    expect(asked.some((n) => /palm/i.test(n))).toBe(false);
  });

  it("right pinch held 500 ms reads", () => {
    const { fire, router, out, advance } = setup();
    fire("pinchDown:R");
    advance(500);
    router.tick();
    fire("pinchUp:R");
    expect(out).toEqual(["READ"]);
  });

  it("a short right pinch does nothing", () => {
    const { fire, out, advance } = setup();
    fire("pinchDown:R");
    advance(200);
    fire("pinchUp:R");
    expect(out).toEqual([]);
  });

  it("left pinch toggles the panel", () => {
    const { fire, out } = setup();
    fire("pinchDown:L");
    expect(out).toEqual(["TOGGLE_PANEL"]);
  });

  it("grab with either hand stops", () => {
    const { fire, out, advance } = setup();
    fire("grab:L");
    advance(400);
    fire("grab:R");
    expect(out).toEqual(["STOP", "STOP"]);
  });
});
