// GlowRecordingBackdrop.ts — Preview-only recording aid (key B in GlowReader): a solid pure-black backdrop
// that fills the view behind ALL Glow text ("Reading...", panel, word bar), so the Preview grid floor does
// not show in a screen recording.
//
// Editor only: on a device the object is never created and toggle() does nothing (RecordingMode).
// Off by default. It is a separate object under the camera: it holds no read, panel, highlight or gesture
// state and touches none of it. Black is transparent on the Specs display anyway, so it has no use there.
//
// Built from a Text component's solid background (no material asset needed). The first version used
// font size 1, and the background margins scale with the font size, so the black box came out tiny and
// B seemed to do nothing (Logger showed "backdrop ON"). Now the font size is 48 (the default), the margins
// are huge, and the box sits 30 cm behind the text, so it cannot be mistaken for being in front of it.

import {RecordingMode} from "./Core/RecordingMode"

/** How far the black box extends from the text in every direction. Even at 1 unit = 1 cm this is far larger than any camera view. */
const SIZE = 400
/** Font size of the single space the box is drawn around (margins scale with it, so keep it at the default). */
const FONT_SIZE = 48
/** Cm behind the text (the camera distance is passed in): well behind, so depth order cannot put it in front. */
export const BACKDROP_EXTRA_CM = 30
/** Render first, so every other Text (render order 0) draws on top. */
const RENDER_ORDER = -1000

export class GlowRecordingBackdrop {
  private readonly mode = new RecordingMode()
  private object: SceneObject | null = null

  constructor(
    private readonly camera: () => Camera | null,
    /** Distance in front of the camera, cm: just behind the text. */
    private readonly distance: number
  ) {}

  get on(): boolean {
    return this.mode.on
  }

  /** Key B. Returns whether the backdrop is now on. Does nothing on a device. */
  toggle(): boolean {
    const isEditor = global.deviceInfoSystem.isEditor()
    const on = this.mode.toggle(isEditor)
    if (!isEditor) return false
    if (on && !this.object) this.object = this.build()
    if (this.object) this.object.enabled = on
    print("[Glow] recording backdrop " + (on ? "ON" : "off") + " (Preview only), render order " + RENDER_ORDER)
    return on
  }

  private build(): SceneObject | null {
    const cam = this.camera()
    if (!cam) {
      print("[Glow] recording backdrop: no camera in the scene")
      return null
    }
    const so = global.scene.createSceneObject("GlowRecordingBackdrop")
    so.setParent(cam.getSceneObject())
    so.getTransform().setLocalPosition(new vec3(0, 0, -this.distance))
    const text = so.createComponent("Component.Text") as Text
    text.text = " "
    text.size = FONT_SIZE
    text.worldSpaceRect = Rect.create(-1, 1, -1, 1)
    text.horizontalOverflow = HorizontalOverflow.Overflow
    text.verticalOverflow = VerticalOverflow.Overflow
    text.horizontalAlignment = HorizontalAlignment.Center
    text.verticalAlignment = VerticalAlignment.Center
    text.backgroundSettings.enabled = true
    text.backgroundSettings.fill.mode = TextFillMode.Solid
    text.backgroundSettings.fill.color = new vec4(0, 0, 0, 1)
    const margins = text.backgroundSettings.margins
    margins.left = SIZE
    margins.right = SIZE
    margins.bottom = SIZE
    margins.top = SIZE
    text.backgroundSettings.margins = margins
    text.dropshadowSettings.enabled = false
    text.outlineSettings.enabled = false
    text.renderOrder = RENDER_ORDER
    return so
  }
}
