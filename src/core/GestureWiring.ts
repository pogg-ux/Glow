/**
 * GestureWiring — connects the Snap GestureModule's events to the GestureRouter.
 *
 * Only these events are used:
 *   - filtered pinch down / pinch up, both hands (the filtered events are more robust when the hand moves)
 *   - grab begin, both hands
 * Palm tap is deliberately NOT used: Snap is deprecating it for lenses.
 *
 * The module is passed in (a minimal shape), so this file has no Lens Studio import and can be tested
 * with a fake module. The lens side (GlowGestures.ts) does the require() and the try/catch.
 */

import type { GestureRouter } from "./GestureRouter";

export interface GestureEventLike {
  add(callback: () => void): unknown;
}

/** The part of Lens Studio's GestureModule that Glow uses. H is its HandType. */
export interface GestureModuleLike<H> {
  getFilteredPinchDownEvent(hand: H): GestureEventLike;
  getFilteredPinchUpEvent(hand: H): GestureEventLike;
  getGrabBeginEvent(hand: H): GestureEventLike;
}

/** Subscribe the router to the module. Throws if the module cannot provide an event. */
export function connectGestures<H>(
  module: GestureModuleLike<H>,
  router: GestureRouter,
  hands: { left: H; right: H },
): void {
  const sides = [
    ["left", hands.left],
    ["right", hands.right],
  ] as const;
  for (const [hand, handType] of sides) {
    module.getFilteredPinchDownEvent(handType).add(() => router.handle({ type: "pinchDown", hand }));
    module.getFilteredPinchUpEvent(handType).add(() => router.handle({ type: "pinchUp", hand }));
    module.getGrabBeginEvent(handType).add(() => router.handle({ type: "grabBegin", hand }));
  }
}
