import { describe, expect, it } from "vitest";
import { PanelState } from "../src/core/PanelState";

function setup(hideAfterMs = 5000) {
  let t = 0;
  const panel = new PanelState(() => t, hideAfterMs);
  return { panel, advance: (ms: number) => (t += ms) };
}

describe("PanelState: paging", () => {
  it("starts on page 1 and never advances by itself", () => {
    const { panel, advance } = setup();
    panel.setPages(["one", "two", "three"], true);
    for (let i = 0; i < 4; i++) {
      advance(1000);
      panel.tick(true); // busy: stays open
    }
    expect(panel.index).toBe(0);
    expect(panel.text).toBe("one");
  });

  it("next goes forward one page per press", () => {
    const { panel } = setup();
    panel.setPages(["one", "two", "three"], true);
    expect(panel.next()).toBe(true);
    expect(panel.text).toBe("two");
    expect(panel.next()).toBe(true);
    expect(panel.text).toBe("three");
  });

  it("next on the last page stays put", () => {
    const { panel } = setup();
    panel.setPages(["one", "two"], true);
    panel.next();
    expect(panel.next()).toBe(false);
    expect(panel.text).toBe("two");
    expect(panel.index).toBe(1);
  });

  it("next with one page does nothing", () => {
    const { panel } = setup();
    panel.setPages(["only"], true);
    expect(panel.next()).toBe(false);
    expect(panel.text).toBe("only");
  });

  it("next with no pages does nothing", () => {
    const { panel } = setup();
    expect(panel.next()).toBe(false);
    expect(panel.visible).toBe(false);
  });

  it("next while the panel is closed opens it on the current page", () => {
    const { panel } = setup();
    panel.setPages(["one", "two"], false);
    expect(panel.visible).toBe(false);
    expect(panel.next()).toBe(true);
    expect(panel.visible).toBe(true);
    expect(panel.text).toBe("one");
  });

  it("new pages start again at page 1", () => {
    const { panel } = setup();
    panel.setPages(["a", "b"], true);
    panel.next();
    panel.setPages(["c", "d"], true);
    expect(panel.text).toBe("c");
  });
});

describe("PanelState: toggle", () => {
  it("opens and closes, keeping the page", () => {
    const { panel } = setup();
    panel.setPages(["one", "two"], false);
    expect(panel.toggle()).toBe(true);
    panel.next();
    expect(panel.toggle()).toBe(false);
    expect(panel.text).toBe("");
    expect(panel.toggle()).toBe(true);
    expect(panel.text).toBe("two");
  });

  it("does nothing when there is nothing to show", () => {
    const { panel } = setup();
    expect(panel.toggle()).toBe(false);
  });

  it("text-only pages start closed when asked", () => {
    const { panel } = setup();
    panel.setPages(["spoken text"], false);
    expect(panel.text).toBe("");
  });
});

describe("PanelState: auto-hide 5 s after the last action", () => {
  it("hides 5 s after opening", () => {
    const { panel, advance } = setup();
    panel.setPages(["one"], true);
    advance(4999);
    expect(panel.tick(false)).toBe(false);
    advance(1);
    expect(panel.tick(false)).toBe(true);
    expect(panel.visible).toBe(false);
  });

  it("each next restarts the 5 s", () => {
    const { panel, advance } = setup();
    panel.setPages(["one", "two"], true);
    advance(4000);
    panel.next();
    advance(4000);
    expect(panel.tick(false)).toBe(false);
    advance(1000);
    expect(panel.tick(false)).toBe(true);
  });

  it("does not hide while busy, then counts 5 s from when busy ends", () => {
    const { panel, advance } = setup();
    panel.setPages(["one"], true);
    advance(20000);
    expect(panel.tick(true)).toBe(false);
    advance(4999);
    expect(panel.tick(false)).toBe(false);
    advance(1);
    expect(panel.tick(false)).toBe(true);
  });

  it("a closed panel never reports a hide", () => {
    const { panel, advance } = setup();
    panel.setPages(["one"], false);
    advance(60000);
    expect(panel.tick(false)).toBe(false);
  });

  it("toggling open restarts the clock", () => {
    const { panel, advance } = setup();
    panel.setPages(["one"], false);
    advance(30000);
    panel.toggle();
    advance(4999);
    expect(panel.tick(false)).toBe(false);
    advance(1);
    expect(panel.tick(false)).toBe(true);
  });

  it("clear forgets the pages", () => {
    const { panel } = setup();
    panel.setPages(["one"], true);
    panel.clear();
    expect(panel.pages).toEqual([]);
    expect(panel.toggle()).toBe(false);
  });
});

describe("PanelState: show (voice \"show text\")", () => {
  it("opens a closed panel on the current page and never closes an open one", () => {
    const { panel } = setup();
    panel.setPages(["one", "two"], false);
    expect(panel.visible).toBe(false);
    expect(panel.show()).toBe(true);
    expect(panel.text).toBe("one");
    expect(panel.show()).toBe(true); // still open: not a toggle
    expect(panel.visible).toBe(true);
  });

  it("does nothing when there is nothing to show", () => {
    const { panel } = setup();
    expect(panel.show()).toBe(false);
    expect(panel.visible).toBe(false);
  });
});

describe("PanelState: goTo (the panel follows the spoken word)", () => {
  it("shows the page asked for and reports the change", () => {
    const { panel } = setup();
    panel.setPages(["one", "two", "three"], true);
    expect(panel.goTo(2)).toBe(true);
    expect(panel.index).toBe(2);
    expect(panel.text).toBe("three");
    expect(panel.goTo(2)).toBe(false); // already there
  });
  it("ignores pages that do not exist", () => {
    const { panel } = setup();
    panel.setPages(["one", "two"], true);
    expect(panel.goTo(-1)).toBe(false);
    expect(panel.goTo(2)).toBe(false);
    expect(panel.goTo(0.5)).toBe(false);
    expect(panel.index).toBe(0);
  });
  it("does not open a closed panel", () => {
    const { panel } = setup();
    panel.setPages(["one", "two"], false);
    panel.goTo(1);
    expect(panel.visible).toBe(false);
    expect(panel.text).toBe("");
  });
  it("counts as an action: it restarts the auto-hide clock", () => {
    const { panel, advance } = setup(5000);
    panel.setPages(["one", "two"], true);
    advance(4000);
    panel.goTo(1);
    advance(4000);
    expect(panel.tick(false)).toBe(false);
    advance(1000);
    expect(panel.tick(false)).toBe(true);
  });
  it("N still works by hand after a follow", () => {
    const { panel } = setup();
    panel.setPages(["one", "two", "three"], true);
    panel.goTo(1);
    expect(panel.next()).toBe(true);
    expect(panel.text).toBe("three");
  });
});
