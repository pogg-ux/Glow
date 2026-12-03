import { describe, expect, it } from "vitest";
import { GestureRouter } from "../src/core/GestureRouter";
import { GlowCommand } from "../src/core/GlowCommands";

function setup() {
  let t = 1000;
  const out: string[] = [];
  const router = new GestureRouter((c) => out.push(c), () => t);
  return { router, out, advance: (ms: number) => (t += ms) };
}

describe("GestureRouter: right pinch hold -> READ", () => {
  it("ignores a short right pinch", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "right" });
    advance(499);
    router.tick();
    router.handle({ type: "pinchUp", hand: "right" });
    expect(out).toEqual([]);
  });

  it("fires READ at exactly 500 ms, once, on release", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "right" });
    advance(500);
    router.handle({ type: "pinchUp", hand: "right" });
    expect(out).toEqual([GlowCommand.READ]);
  });

  it("fires READ from tick() while still held, and only once", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "right" });
    advance(500);
    router.tick();
    advance(400);
    router.tick();
    router.handle({ type: "pinchUp", hand: "right" });
    expect(out).toEqual([GlowCommand.READ]);
  });

  it("does not fire at 499 ms from tick()", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "right" });
    advance(499);
    router.tick();
    expect(out).toEqual([]);
  });

  it("a second long hold after release reads again", () => {
    const { router, out, advance } = setup();
    for (let i = 0; i < 2; i++) {
      router.handle({ type: "pinchDown", hand: "right" });
      advance(600);
      router.handle({ type: "pinchUp", hand: "right" });
      advance(10);
    }
    expect(out).toEqual([GlowCommand.READ, GlowCommand.READ]);
  });

  it("tick() with no pinch does nothing", () => {
    const { router, out, advance } = setup();
    advance(5000);
    router.tick();
    expect(out).toEqual([]);
  });
});

describe("GestureRouter: left pinch -> TOGGLE_PANEL", () => {
  it("fires on pinch down, not on release", () => {
    const { router, out } = setup();
    router.handle({ type: "pinchDown", hand: "left" });
    expect(out).toEqual([GlowCommand.TOGGLE_PANEL]);
    router.handle({ type: "pinchUp", hand: "left" });
    expect(out).toEqual([GlowCommand.TOGGLE_PANEL]);
  });

  it("a long left pinch never reads", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "left" });
    advance(2000);
    router.tick();
    router.handle({ type: "pinchUp", hand: "left" });
    expect(out).toEqual([GlowCommand.TOGGLE_PANEL]);
  });
});

describe("GestureRouter: grab -> STOP", () => {
  it("either hand stops", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "grabBegin", hand: "left" });
    advance(300);
    router.handle({ type: "grabBegin", hand: "right" });
    expect(out).toEqual([GlowCommand.STOP, GlowCommand.STOP]);
  });

  it("grab during reading stops at once, even right after READ", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "right" });
    advance(500);
    router.tick();
    advance(50);
    router.handle({ type: "grabBegin", hand: "right" });
    expect(out).toEqual([GlowCommand.READ, GlowCommand.STOP]);
  });

  it("grab while the right pinch is still held stops, and the release does not read again", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "right" });
    advance(500);
    router.tick();
    router.handle({ type: "grabBegin", hand: "right" });
    router.handle({ type: "pinchUp", hand: "right" });
    expect(out).toEqual([GlowCommand.READ, GlowCommand.STOP]);
  });
});

describe("GestureRouter: debounce", () => {
  it("ignores the same command within 300 ms", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "left" });
    advance(299);
    router.handle({ type: "pinchDown", hand: "left" });
    expect(out).toEqual([GlowCommand.TOGGLE_PANEL]);
  });

  it("allows the same command at 300 ms", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "left" });
    advance(300);
    router.handle({ type: "pinchDown", hand: "left" });
    expect(out).toEqual([GlowCommand.TOGGLE_PANEL, GlowCommand.TOGGLE_PANEL]);
  });

  it("debounces STOP repeats", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "grabBegin", hand: "left" });
    advance(100);
    router.handle({ type: "grabBegin", hand: "right" });
    expect(out).toEqual([GlowCommand.STOP]);
  });

  it("different commands do not debounce each other", () => {
    const { router, out, advance } = setup();
    router.handle({ type: "pinchDown", hand: "left" });
    advance(10);
    router.handle({ type: "grabBegin", hand: "left" });
    expect(out).toEqual([GlowCommand.TOGGLE_PANEL, GlowCommand.STOP]);
  });
});
