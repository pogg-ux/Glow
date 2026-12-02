// GlowReader.ts — the v1 read loop (design brief section 4, steps 1-5, text only):
//   voice "read this" -> one camera frame -> OpenAI vision via Remote Service Gateway
//   -> ReadResult (parse) -> ConfidenceGate (read vs. "I can't read that clearly") -> text panel.
//
// Owns: listening for "read this", the single capture, the vision request, the panel.
// Uses the tested core in ./Core (copied from src/core by `npm run sync-core`; never edit the copies).
// Not yet: TTS, word highlight, simplify, word help (later steps).
//
// Test image switch: when `useTestImage` is on, "read this" sends a prop texture (imported from
// docs/props/) instead of the live camera frame: `testImage` when activeTestImage is 1, `testImage2` when 2.
// Off: device = one camera still; Preview = one frame of the Preview camera feed.
// Keys in the Preview: 1 = select testImage and read, 2 = select testImage2 and read, R = "read this".
// Privacy (safety rule 5): the frame lives only in memory for the one request; nothing is saved.
// The OpenAI token comes only from Assets/Local/RsgSecret.json ({"openai": "..."}), which is gitignored.

import {OpenAI} from "RemoteServiceGateway.lspkg/HostedExternal/OpenAI"
import {AvaliableApiTypes, RemoteServiceGatewayCredentials} from "RemoteServiceGateway.lspkg/RemoteServiceGatewayCredentials"
import {readPrompt} from "./Core/Prompts"
import {parseReadResult} from "./Core/ReadResult"
import {gate, CANT_READ_MESSAGE} from "./Core/ConfidenceGate"
import type {GateDecision} from "./Core/ConfidenceGate"
import {SessionState} from "./Core/SessionState"

const VISION_MODEL = "gpt-4.1"
const TIMEOUT_SEC = 25
const READ_THIS = /\bread (this|that|it)\b/i

export const MSG_LISTENING = "Say \"Read this.\""
export const MSG_READING = "Reading..."
export const MSG_NO_TOKEN = "Glow needs its OpenAI token (Assets/Local/RsgSecret.json)."
export const MSG_OFFLINE = "Reading needs an internet connection."
export const MSG_ERROR = "Something went wrong. Say \"Read this\" to try again."

/** What happened on the last read, for tests (LEAF) and logs. */
export interface ReadReport {
  source: string
  decision: GateDecision | null
  panelText: string
  rawReply: string
  error: string
  ms: number
}

@component
export class GlowReader extends BaseScriptComponent {
  @input
  @hint("Assets/Local/RsgSecret.json: {\"openai\": \"<token>\"}. Gitignored; never printed.")
  rsgSecret: JsonAsset

  @input
  @hint("Test image switch: on = send a prop image from docs/props instead of the live camera frame.")
  useTestImage: boolean = true

  @input
  @hint("Test image 1 (key 1), e.g. Props/med-label.png.")
  testImage: Texture

  @input
  @hint("Test image 2 (key 2), e.g. Props/med-label-BLURRY.png.")
  testImage2: Texture

  /** Which test image "read this" sends while the switch is on (1 or 2). */
  activeTestImage: number = 1

  @input
  @hint("Panel distance in front of the camera, cm.")
  panelDistance: number = 60

  readonly session = new SessionState()
  lastReport: ReadReport | null = null
  /** Every panel message in order (tests check that nothing was shown before the gate decided). */
  readonly panelLog: string[] = []
  /** Every string sent to TTS, in order. TTS is not wired yet, so this stays empty for now. */
  readonly spokenLog: string[] = []

  private panelText: Text | null = null
  private busy = false
  private asr: AsrModule | null = null
  private asrSession = 0

  onAwake(): void {
    ;(global as any).glowReader = this
    this.buildPanel()
    this.show(MSG_LISTENING)
    this.createEvent("OnStartEvent").bind(() => this.startListening())
    this.createEvent("KeyPressEvent").bind((e: KeyPressEvent) => {
      if (e.key === Keys.One) {
        this.activeTestImage = 1
        this.onVoice("read this")
      } else if (e.key === Keys.Two) {
        this.activeTestImage = 2
        this.onVoice("read this")
      } else if (e.key === Keys.R) this.onVoice("read this")
    })
  }

  /** Voice entry point (also used by tests): reacts to "read this". */
  onVoice(text: string): void {
    if (READ_THIS.test(text)) this.readThis()
  }

  /** "Read this": one frame (test image when the switch is on, else the live camera) and read it. */
  async readThis(): Promise<ReadReport | null> {
    if (this.busy) return null
    if (this.useTestImage) {
      const tex = this.activeTestImage === 2 ? this.testImage2 : this.testImage
      const name = tex ? "test image " + this.activeTestImage + " (" + tex.name + ")" : "test image " + this.activeTestImage
      return this.readTexture(tex, name)
    }
    let frame: Texture
    try {
      frame = await this.captureFrame()
    } catch (e) {
      this.fail("capture failed: " + e, MSG_ERROR)
      return this.lastReport
    }
    return this.readTexture(frame, global.deviceInfoSystem.isEditor() ? "preview camera feed" : "camera")
  }

  /** Read one texture. Public so LEAF scenarios can feed the prop images directly. */
  async readTexture(frame: Texture | null, source: string): Promise<ReadReport | null> {
    if (this.busy) return null
    if (!this.session.canSend("CAPTURE")) this.session.send("HIDE")
    this.session.send("CAPTURE")
    this.busy = true
    const t0 = getTime()
    const report: ReadReport = {source, decision: null, panelText: "", rawReply: "", error: "", ms: 0}
    this.lastReport = report
    this.show(MSG_READING)

    try {
      if (!frame) throw "no frame (" + source + " not set)"
      const token = this.readToken()
      if (!token) {
        this.finish(report, t0, null, MSG_NO_TOKEN, "no token")
        return report
      }
      if (!global.deviceInfoSystem.isInternetAvailable()) {
        this.finish(report, t0, null, MSG_OFFLINE, "offline")
        return report
      }
      const b64 = await encodeJpeg(frame)
      const raw = await this.withTimeout(this.askVision(b64, token), "vision")
      report.rawReply = raw
      const decision = gate(parseReadResult(raw))
      if (decision.action === "read") {
        this.finish(report, t0, decision, decision.text, "")
      } else {
        // No guessing: the panel gets the fixed message, never the model's text.
        print("[Glow] gate rejected: " + decision.reason + (decision.detail ? " (" + decision.detail + ")" : ""))
        this.finish(report, t0, decision, CANT_READ_MESSAGE, "")
      }
    } catch (e) {
      this.finish(report, t0, null, MSG_ERROR, String(e))
    }
    return report
  }

  // ---- internals ----

  private finish(report: ReadReport, t0: number, decision: GateDecision | null, panel: string, error: string): void {
    report.decision = decision
    report.error = error
    report.ms = Math.round((getTime() - t0) * 1000)
    report.panelText = panel
    this.session.send(decision && decision.action === "read" ? "READ_OK" : "READ_FAIL")
    this.show(panel)
    this.busy = false
    print(
      "[Glow] read " + report.source + ": " + (decision ? decision.action : "error") +
        (error ? " (" + error + ")" : "") + " in " + report.ms + " ms, state " + this.session.state
    )
  }

  private fail(error: string, panel: string): void {
    print("[Glow] " + error)
    this.lastReport = {source: "camera", decision: null, panelText: panel, rawReply: "", error, ms: 0}
    this.show(panel)
  }

  private readToken(): string {
    if (!this.rsgSecret) return ""
    try {
      const o = JSON.parse(this.rsgSecret.getString()) as any
      return o && typeof o.openai === "string" ? o.openai.trim() : ""
    } catch (e) {
      print("[Glow] RsgSecret.json is not valid JSON")
      return ""
    }
  }

  private askVision(jpegBase64: string, token: string): Promise<string> {
    // RSG 2.0.0's setApiToken() only handles the Snap token; for OpenAI it silently does nothing and
    // every call fails with "Parameter value for api-token cannot be empty". So write RSG's private
    // static directly, at call time (as SpecsTest's SparkyAsk does), so a scene credentials component's
    // placeholder can't overwrite it. Then confirm it landed instead of failing later at the proxy.
    ;(RemoteServiceGatewayCredentials as any).openAIToken = token
    if (RemoteServiceGatewayCredentials.getApiToken(AvaliableApiTypes.OpenAI) !== token) {
      return Promise.reject("OpenAI token did not reach Remote Service Gateway")
    }
    const p = readPrompt()
    return OpenAI.chatCompletions({
      model: VISION_MODEL,
      temperature: 0,
      max_tokens: 1200,
      response_format: {type: "json_object"},
      messages: [
        {role: "system", content: p.system},
        {
          role: "user",
          content: [
            {type: "text", text: p.user},
            {type: "image_url", image_url: {url: "data:image/jpeg;base64," + jpegBase64, detail: "high"}},
          ],
        },
      ],
    }).then((resp: any) => {
      const msg = resp && resp.choices && resp.choices[0] && resp.choices[0].message
      const content = msg ? msg.content : null
      if (typeof content !== "string" || content.trim() === "") throw "empty reply"
      return content
    })
  }

  /**
   * One live frame. Device: a camera still. Preview (stills are device-only): one frame of the camera
   * stream, frozen into its own texture. Rejects if no frame arrives within 1.5 s.
   */
  private captureFrame(): Promise<Texture> {
    const cameraModule = require("LensStudio:CameraModule") as CameraModule
    if (!global.deviceInfoSystem.isEditor()) {
      return cameraModule.requestImage(CameraModule.createImageRequest()).then((frame) => frame.texture)
    }
    const req = CameraModule.createCameraRequest()
    req.cameraId = CameraModule.CameraId.Default_Color
    const tex = cameraModule.requestCamera(req)
    const provider = tex.control as CameraTextureProvider
    return new Promise<Texture>((resolve, reject) => {
      let done = false
      const reg = provider.onNewFrame.add(() => {
        if (done) return
        done = true
        provider.onNewFrame.remove(reg)
        resolve(ProceduralTextureProvider.createFromTexture(tex))
      })
      const timeout = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent
      timeout.bind(() => {
        if (done) return
        done = true
        provider.onNewFrame.remove(reg)
        reject("no camera frame within 1.5 s")
      })
      timeout.reset(1.5)
    })
  }

  private withTimeout<T>(p: Promise<T>, what: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      let done = false
      const t = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent
      t.bind(() => {
        if (done) return
        done = true
        reject(what + " timed out after " + TIMEOUT_SEC + " s")
      })
      t.reset(TIMEOUT_SEC)
      p.then(
        (v) => {
          if (done) return
          done = true
          resolve(v)
        },
        (e) => {
          if (done) return
          done = true
          reject(e)
        }
      )
    })
  }

  // ---- panel ----

  private buildPanel(): void {
    const cam = findCamera()
    if (!cam) {
      print("[Glow] no camera in the scene; panel not built")
      return
    }
    const so = global.scene.createSceneObject("GlowPanel")
    so.setParent(cam.getSceneObject())
    so.getTransform().setLocalPosition(new vec3(0, -4, -this.panelDistance))
    const text = so.createComponent("Component.Text") as Text
    text.size = 36
    text.worldSpaceRect = Rect.create(-16, 16, -9, 9)
    text.horizontalOverflow = HorizontalOverflow.Wrap
    text.verticalOverflow = VerticalOverflow.Shrink
    text.horizontalAlignment = HorizontalAlignment.Left
    text.verticalAlignment = VerticalAlignment.Top
    // Additive display: bright text, no background (black = transparent on Specs).
    text.textFill.color = new vec4(1, 1, 1, 1)
    this.panelText = text
  }

  private show(message: string): void {
    this.panelLog.push(message)
    if (this.panelText) this.panelText.text = message
  }

  /** Current panel text (for tests). */
  get panel(): string {
    return this.panelText ? this.panelText.text : ""
  }

  // ---- voice ----

  private startListening(): void {
    const id = ++this.asrSession
    try {
      if (!this.asr) this.asr = require("LensStudio:AsrModule") as AsrModule
      const options = AsrModule.AsrTranscriptionOptions.create()
      options.mode = AsrModule.AsrMode.HighAccuracy
      options.silenceUntilTerminationMs = 600
      options.onTranscriptionUpdateEvent.add((e: AsrModule.TranscriptionUpdateEvent) => {
        if (id !== this.asrSession || !e.isFinal) return
        print("[Glow] heard: " + e.text)
        this.onVoice(e.text)
      })
      options.onTranscriptionErrorEvent.add((code: AsrModule.AsrStatusCode) => {
        if (id !== this.asrSession) return // a cancelled old session
        print("[Glow] speech recognition error " + code + "; keys 1/2/R still work in the Preview")
      })
      this.asr.startTranscribing(options)
      print("[Glow] listening for \"read this\"")
    } catch (e) {
      print("[Glow] speech recognition unavailable: " + e + "; keys 1/2/R still work in the Preview")
    }
  }
}

function encodeJpeg(tex: Texture): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    Base64.encodeTextureAsync(
      tex,
      (s: string) => resolve(s),
      () => reject("could not encode the frame"),
      CompressionQuality.HighQuality,
      EncodingType.Jpg
    )
  })
}

function findCamera(): Camera | null {
  let found: Camera | null = null
  const visit = (o: SceneObject) => {
    if (found) return
    const c = o.getComponent("Component.Camera") as Camera
    if (c) {
      found = c
      return
    }
    for (let i = 0; i < o.getChildrenCount(); i++) visit(o.getChild(i))
  }
  for (let i = 0; i < global.scene.getRootObjectsCount(); i++) visit(global.scene.getRootObject(i))
  return found
}
