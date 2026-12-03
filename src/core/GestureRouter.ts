/**
 * GestureRouter — turns raw hand-gesture events into GlowCommands.
 *
 * Rules:
 *  - Right pinch held >= 500 ms  -> READ. A shorter right pinch does nothing.
 *  - Left pinch (down)           -> TOGGLE_PANEL.
 *  - Grab begins (either hand)   -> STOP.
 *  - The same command twice within 300 ms is ignored (debounce).
 *
 * Time comes from an injected clock, so tests need no real timers.
 * A hold fires once, either from tick() while the pinch is still held, or
 * from the pinch release, whichever sees 500 ms first. Call tick() from the
 * lens update loop so READ starts while the fingers are still together.
 */

import { GlowCommand } from "./GlowCommands";

export type Hand = "left" | "right";

export type GestureEvent =
  | { type: "pinchDown"; hand: Hand }
  | { type: "pinchUp"; hand: Hand }
  | { type: "grabBegin"; hand: Hand };

export const HOLD_MS = 500;
export const DEBOUNCE_MS = 300;

export class GestureRouter {
  private rightDownAt: number | null = null;
  private holdFired = false;
  private lastFired = new Map<GlowCommand, number>();

  constructor(
    private readonly emit: (command: GlowCommand) => void,
    private readonly now: () => number,
  ) {}

  handle(event: GestureEvent): void {
    switch (event.type) {
      case "pinchDown":
        if (event.hand === "left") {
          this.fire(GlowCommand.TOGGLE_PANEL);
        } else if (this.rightDownAt === null) {
          this.rightDownAt = this.now();
          this.holdFired = false;
        }
        break;
      case "pinchUp":
        if (event.hand === "right") {
          this.checkHold();
          this.rightDownAt = null;
          this.holdFired = false;
        }
        break;
      case "grabBegin":
        this.fire(GlowCommand.STOP);
        break;
    }
  }

  /** Call often (every frame). Fires READ as soon as the right pinch has been held long enough. */
  tick(): void {
    this.checkHold();
  }

  private checkHold(): void {
    if (this.rightDownAt === null || this.holdFired) return;
    if (this.now() - this.rightDownAt >= HOLD_MS) {
      this.holdFired = true;
      this.fire(GlowCommand.READ);
    }
  }

  private fire(command: GlowCommand): void {
    const t = this.now();
    const last = this.lastFired.get(command);
    if (last !== undefined && t - last < DEBOUNCE_MS) return;
    this.lastFired.set(command, t);
    this.emit(command);
  }
}
