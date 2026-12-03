// GlowRecordingBackdrop.ts — Preview-only recording aid (key B in GlowReader): a solid pure-black backdrop
// that fills the view behind ALL Glow text ("Reading...", panel, word bar), so the Preview grid floor does
// not show in a screen recording.
//
// Editor only: on a device the object is never created and toggle() does nothing (RecordingMode).
// Off by default. It is a separate object under the camera: it holds no read, panel, highlight or gesture
// state and touches none of it. Black is transparent on the Specs display anyway, so it has no use there.
//
// Built from a Text component's solid background (no material asset needed). Not yet checked in a real
// Preview recording: if the box does not fill the view, raise `size` below.

import {RecordingMode} from "./Core/RecordingMode"

/** Half-size of the black box in cm at the backdrop distance; far larger than any camera view. */
const SIZE = 400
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
    print("[Glow] recording backdrop " + (on ? "ON" : "off") + " (Preview only)")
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
    text.size = 1
    text.worldSpaceRect = Rect.create(-SIZE, SIZE, -SIZE, SIZE)
    text.horizontalAlignment = HorizontalAlignment.Center
    text.verticalAlignment = VerticalAlignment.Center
    text.backgroundSettings.enabled = true
    text.backgroundSettings.fill.mode = TextFillMode.Solid
    text.backgroundSettings.fill.color = new vec4(0, 0, 0, 1)
    text.backgroundSettings.margins = Rect.create(SIZE, SIZE, SIZE, SIZE)
    text.dropshadowSettings.enabled = false
    text.outlineSettings.enabled = false
    text.renderOrder = RENDER_ORDER
    return so
  }
}
