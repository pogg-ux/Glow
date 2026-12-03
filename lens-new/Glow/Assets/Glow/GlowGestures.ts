// GlowGestures.ts — thin Lens Studio adapter: Snap's GestureModule events -> GestureRouter -> GlowCommands.
//
//   right pinch held 500 ms -> READ        left pinch -> TOGGLE_PANEL        grab (either hand) -> STOP
//
// Uses the FILTERED pinch events (more robust when the hand moves) and grab begin. Palm tap is NOT used
// (Snap is deprecating it for lenses). The rules live in the tested core (GestureRouter, GestureWiring).
//
// Written to the Snap GestureModule API, not yet verified on hardware. In the Lens Studio Preview the
// module's events may not fire (or the module may not load): setup is wrapped in try/catch and logs
// "GestureModule unavailable in Preview" once. Keys stand in for gestures in the Preview (see GlowReader).
// Privacy: no hand positions or images are read or logged here, only the three gesture events.

import {GestureRouter} from "./Core/GestureRouter"
import {connectGestures} from "./Core/GestureWiring"
import type {GlowCommand} from "./Core/GlowCommands"

export class GlowGestures {
  private readonly router: GestureRouter
  private loggedUnavailable = false
  /** True once the GestureModule events are connected. */
  available = false

  constructor(emit: (command: GlowCommand) => void, now: () => number) {
    this.router = new GestureRouter(emit, now)
  }

  /** Connect to the GestureModule. Never throws. */
  start(): void {
    try {
      const gestureModule = require("LensStudio:GestureModule") as GestureModule
      connectGestures(gestureModule, this.router, {
        left: GestureModule.HandType.Left,
        right: GestureModule.HandType.Right,
      })
      this.available = true
      print("[Glow] gestures connected: right pinch hold = read, left pinch = panel, grab = stop")
    } catch (e) {
      this.available = false
      this.logUnavailable(e)
    }
  }

  /** Call every frame: lets a right pinch that is still held fire READ at 500 ms. */
  tick(): void {
    this.router.tick()
  }

  private logUnavailable(e: unknown): void {
    if (this.loggedUnavailable) return
    this.loggedUnavailable = true
    print("[Glow] GestureModule unavailable in Preview (" + e + "); keys 1 / P / S stand in")
  }
}
