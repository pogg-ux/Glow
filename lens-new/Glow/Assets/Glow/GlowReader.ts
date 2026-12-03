// GlowReader.ts — the v1 read loop (design brief section 4, steps 1-5, text only):
//   voice "read this" -> one camera frame -> OpenAI vision via Remote Service Gateway
//   -> ReadResult (parse) -> ConfidenceGate (read vs. "I can't read that clearly") -> text panel.
//
// Owns: listening for "read this", the single capture, the vision request, the panel.
// Uses the tested core in ./Core (copied from src/core by `npm run sync-core`; never edit the copies).
// Audio first: after the gate says "read", the text is spoken (OpenAI text-to-speech through Remote Service
// Gateway, same token as the vision call). A reject speaks only the fixed can't-read message. "stop" / hide
// silence the audio at once. The read text stays OFF the panel unless showPanelOnRead is on (a later step adds
// the panel toggle). Status and error messages still use the panel.
// Not yet: word highlight, panel toggle, simplify, word help (later steps).
//
// Test image switch: when `useTestImage` is on, "read this" sends a prop texture (imported from
// docs/props/) instead of the live camera frame: `testImage` when activeTestImage is 1, `testImage2` when 2.
// Off: device = one camera still; Preview = one frame of the Preview camera feed.
// Keys in the Preview: 1 = select testImage and read, 2 = select testImage2 and read, R = "read this",
// N = "next" (next page), H = "hide".
//
// Panel (docs/decisions.md, "Keeps the center of view open"): text only, no background; below eye line
// and slightly right of center; max 6 lines per page (PanelPager wraps it); pages advance as reading
// goes; auto-hides 5 s after reading ends; "hide" clears it at once. Until TTS exists, "reading ends"
// = the estimated time to say the last page (PanelPager.estimateSpeechSeconds, 150 wpm).
// Privacy (safety rule 5): the frame lives only in memory for the one request; nothing is saved.
// The OpenAI token comes only from Assets/Local/RsgSecret.json ({"openai": "..."}), which is gitignored.

import {OpenAI} from "RemoteServiceGateway.lspkg/HostedExternal/OpenAI"
import {AvaliableApiTypes, RemoteServiceGatewayCredentials} from "RemoteServiceGateway.lspkg/RemoteServiceGatewayCredentials"
import {readPrompt} from "./Core/Prompts"
import {parseReadResult} from "./Core/ReadResult"
import {gate, CANT_READ_MESSAGE} from "./Core/ConfidenceGate"
import type {GateDecision} from "./Core/ConfidenceGate"
import {SessionState} from "./Core/SessionState"
import {MAX_LINES, estimateSpeechSeconds, paginate} from "./Core/PanelPager"
import {planSpeech, timingsFor} from "./Core/ReadAloud"
import type {SpeakPlan} from "./Core/ReadAloud"
import type {WordTiming} from "./Core/WordTimer"

const VISION_MODEL = "gpt-4.1"
const TTS_MODEL = "gpt-4o-mini-tts"
const TIMEOUT_SEC = 25
const READ_THIS = /\bread (this|that|it)\b/i
const HIDE = /\bhide\b/i
const NEXT = /\bnext\b/i
const STOP = /\bstop\b/i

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

  @input
  @hint("Voice for reading aloud (OpenAI TTS voice name, e.g. alloy, nova, sage).")
  ttsVoice: string = "alloy"

  @input
  @hint("Speaking speed, 1 = normal. Slower can help low-literacy and dyslexic readers.")
  ttsSpeed: number = 1

  @input
  @hint("Off (default): read text is spoken only, panel stays hidden. On: also show the text pages (used by the LEAF C1 scenario).")
  showPanelOnRead: boolean = false

  /** Which test image "read this" sends while the switch is on (1 or 2). */
  activeTestImage: number = 1

  @input
  @hint("Panel distance in front of the camera, cm.")
  panelDistance: number = 60

  @input
  @hint("How far below eye line the panel's top edge sits, cm (10 cm at 60 cm is about 9.5 degrees down).")
  panelDown: number = 10

  @input
  @hint("How far right of center the panel sits, cm (6 cm at 60 cm is about 6 degrees).")
  panelRight: number = 6

  @input
  @hint("Characters per panel line (the 6-line cap is counted on these lines).")
  maxCharsPerLine: number = 32

  @input
  @hint("Seconds the panel stays after reading ends, then it hides.")
  hideAfterSec: number = 5

  readonly session = new SessionState()
  /** Pages of the current text (max 6 lines each) and the one on screen. */
  pages: string[] = []
  pageIndex = 0
  lastReport: ReadReport | null = null
  /** Every panel message in order (tests check that nothing was shown before the gate decided). */
  readonly panelLog: string[] = []
  /** Every string sent to TTS, in order (memory only; never logged). */
  readonly spokenLog: string[] = []

  private panelText: Text | null = null
  private busy = false
  private audio: AudioComponent | null = null
  /** Bumped by every new read, hide and stop; a TTS reply or audio-finish from an older one is ignored. */
  private speakGen = 0
  /** Estimated word timing of the audio now playing (the highlight step uses it). */
  wordTimings: WordTiming[] = []
  /** True while audio is playing. */
  speaking = false
  /** True while the panel was opened with P: it stays until P or H. */
  panelPinned = false
  /** True from the moment a TTS request goes out until its audio has finished (or failed / been stopped). */
  speechPending = false
  private asr: AsrModule | null = null
  private asrSession = 0
  /** Bumped by every new read and every hide; a timer or reply from an older generation is ignored. */
  private gen = 0

  onAwake(): void {
    ;(global as any).glowReader = this
    this.buildPanel()
    this.show(MSG_LISTENING)
    const hintGen = this.gen
    this.after(this.hideAfterSec, () => {
      if (hintGen === this.gen) this.autoHide("auto, start hint")
    })
    this.createEvent("OnStartEvent").bind(() => this.startListening())
    this.createEvent("KeyPressEvent").bind((e: KeyPressEvent) => {
      if (e.key === Keys.One) {
        this.activeTestImage = 1
        this.onVoice("read this")
      } else if (e.key === Keys.Two) {
        this.activeTestImage = 2
        this.onVoice("read this")
      } else if (e.key === Keys.R) this.onVoice("read this")
      else if (e.key === Keys.N) this.onVoice("next")
      else if (e.key === Keys.H) this.onVoice("hide")
      else if (e.key === Keys.S) this.onVoice("stop")
      else if (e.key === Keys.P) this.togglePanel()
    })
  }

  /** Voice entry point (also used by tests): "read this", "next", "hide". */
  onVoice(text: string): void {
    if (HIDE.test(text)) this.hide("voice")
    else if (STOP.test(text)) this.stopSpeech("voice")
    else if (READ_THIS.test(text)) this.readThis()
    else if (NEXT.test(text)) this.nextPage()
  }

  /** "Hide": clear the panel now, cancel paging/auto-hide, and drop any reply still on its way. */
  hide(why: string, stopAudio: boolean = true): void {
    if (stopAudio) this.stopSpeech(why)
    this.panelPinned = false
    this.gen++
    this.busy = false
    this.pages = []
    this.pageIndex = 0
    if (this.session.canSend("HIDE")) this.session.send("HIDE")
    this.show("")
    print("[Glow] panel hidden (" + why + ")")
  }

  /**
   * Timer-driven hide (start hint, 5 s after reading). It never cuts audio off: while speech is on its
   * way or playing it waits, so the can't-read message is heard to the end before the panel clears.
   * Only an explicit hide / stop / new read stops audio.
   */
  private autoHide(why: string): void {
    if (this.panelPinned) return // opened with P: stays until P / H
    const myGen = this.gen
    if (this.speechPending || this.speaking) {
      this.after(0.5, () => {
        if (myGen === this.gen) this.autoHide(why)
      })
      return
    }
    this.hide(why, false)
  }

  /**
   * Key P: show the text being read (the current page), or hide it again. Audio is not touched. While
   * shown this way the panel stays until P / H: no auto-advance, no auto-hide. "next" pages through it.
   */
  togglePanel(): void {
    if (this.panelPinned) {
      this.panelPinned = false
      this.show("")
      print("[Glow] panel hidden (P)")
      return
    }
    if (this.pages.length === 0) {
      print("[Glow] panel: nothing has been read yet")
      return
    }
    this.panelPinned = true
    this.show(this.pages[this.pageIndex])
    print("[Glow] panel shown (P)")
  }

  /** "Stop": silence the audio now and drop any speech still on its way. Does not touch the panel. */
  stopSpeech(why: string): void {
    this.speakGen++
    const was = this.speaking
    this.speaking = false
    this.speechPending = false
    this.wordTimings = []
    if (this.audio) {
      try {
        this.audio.stop(true)
      } catch (e) {
        print("[Glow] audio stop failed: " + e)
      }
    }
    if (was) print("[Glow] speech stopped (" + why + ")")
  }

  /** "Next": jump to the next page now. */
  nextPage(): void {
    if (this.pageIndex + 1 < this.pages.length) this.showPage(this.pageIndex + 1)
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
    this.panelPinned = false
    this.stopSpeech("new read")
    const myGen = ++this.gen
    this.pages = []
    const t0 = getTime()
    const report: ReadReport = {source, decision: null, panelText: "", rawReply: "", error: "", ms: 0}
    this.lastReport = report
    this.show(MSG_READING)

    try {
      if (!frame) throw "no frame (" + source + " not set)"
      const token = this.readToken()
      if (!token) {
        this.finish(report, t0, null, MSG_NO_TOKEN, "no token", myGen)
        return report
      }
      if (!global.deviceInfoSystem.isInternetAvailable()) {
        this.finish(report, t0, null, MSG_OFFLINE, "offline", myGen)
        return report
      }
      const b64 = await encodeJpeg(frame)
      const raw = await this.withTimeout(this.askVision(b64, token), "vision")
      report.rawReply = raw
      if (myGen !== this.gen) {
        // The user said "hide" (or started another read) while this one was on its way: show nothing.
        print("[Glow] reply for " + source + " discarded (panel was hidden or replaced)")
        report.error = "discarded"
        return report
      }
      // Evidence for leaf/results.md: the model's exact reply, logged before the gate decides.
      // Privacy (safety rule 5): the full text is logged ONLY for a prop test image in the Lens Studio
      // editor. A real capture is someone's own label, bill or form, so on device (or reading the live
      // camera) only the length goes to the log, never the text.
      if (this.useTestImage && global.deviceInfoSystem.isEditor()) {
        print("[Glow] raw reply (" + source + "): " + raw)
      } else {
        print("[Glow] raw reply (" + source + "): " + raw.length + " chars (text not logged: real capture)")
      }
      const decision = gate(parseReadResult(raw))
      if (decision.action === "read") {
        this.finish(report, t0, decision, decision.text, "", myGen)
      } else {
        // No guessing: the panel gets the fixed message, never the model's text.
        print("[Glow] gate rejected: " + decision.reason + (decision.detail ? " (" + decision.detail + ")" : ""))
        this.finish(report, t0, decision, CANT_READ_MESSAGE, "", myGen)
      }
    } catch (e) {
      this.finish(report, t0, null, MSG_ERROR, String(e), myGen)
    }
    return report
  }

  // ---- internals ----

  private finish(
    report: ReadReport, t0: number, decision: GateDecision | null, panel: string, error: string, myGen: number
  ): void {
    report.decision = decision
    report.error = error
    report.ms = Math.round((getTime() - t0) * 1000)
    report.panelText = panel
    if (myGen !== this.gen) {
      print("[Glow] result for " + report.source + " discarded (panel was hidden or replaced)")
      return
    }
    this.busy = false
    this.session.send(decision && decision.action === "read" ? "READ_OK" : "READ_FAIL")
    print(
      "[Glow] read " + report.source + ": " + (decision ? decision.action : "error") +
        (error ? " (" + error + ")" : "") + " in " + report.ms + " ms, state " + this.session.state
    )
    this.pages = paginate(panel, this.maxCharsPerLine, MAX_LINES)
    if (this.pages.length === 0) this.pages = [""]
    this.pageIndex = 0
    const plan = planSpeech(decision)
    if (decision && decision.action === "read" && !this.showPanelOnRead) {
      // Audio first: the read text is spoken, not shown. The pages are kept for the panel toggle.
      this.show("")
    } else {
      this.showPage(0)
    }
    if (plan) this.speak(plan, decision !== null && decision.action === "read" && !this.showPanelOnRead)
  }

  /** Turn a speech plan into audio through OpenAI TTS (Remote Service Gateway). Silent on any failure. */
  private speak(plan: SpeakPlan, endsSession: boolean): void {
    const token = this.readToken()
    if (!token || !this.applyToken(token)) {
      this.speechPending = false
      print("[Glow] speech skipped: no OpenAI token")
      if (endsSession) this.endSession()
      return
    }
    const myGen = ++this.speakGen
    this.speechPending = true
    this.spokenLog.push(plan.speech)
    // Editor + prop image only (same privacy rule as the raw-reply log): show exactly what is sent to TTS.
    if (this.useTestImage && global.deviceInfoSystem.isEditor()) print("[Glow] speech text: " + plan.speech)
    OpenAI.speech({model: TTS_MODEL, input: plan.speech, voice: this.ttsVoice, speed: this.ttsSpeed}).then(
      (track: AudioTrackAsset) => {
        if (myGen !== this.speakGen) return // stopped, hidden or replaced while it was on its way
        if (!this.audio) this.audio = this.getSceneObject().createComponent("Component.AudioComponent") as AudioComponent
        this.audio.audioTrack = track
        this.wordTimings = timingsFor(plan, Math.round(this.audio.duration * 1000))
        this.speaking = true
        this.audio.setOnFinish(() => {
          if (myGen !== this.speakGen) return
          this.speaking = false
          this.speechPending = false
          this.wordTimings = []
          if (endsSession) this.endSession()
        })
        this.audio.play(1)
        print("[Glow] speaking " + plan.speech.length + " chars, " + Math.round(this.audio.duration * 10) / 10 + " s")
      },
      (e: any) => {
        if (myGen !== this.speakGen) return
        this.speechPending = false
        print("[Glow] text-to-speech failed: " + e)
        if (endsSession) this.endSession()
      }
    )
  }

  /** Audio-only reading is over: back to idle. */
  private endSession(): void {
    if (this.session.canSend("HIDE")) this.session.send("HIDE")
  }

  /** Show one page, then move on when it has been said; after the last page, auto-hide. */
  private showPage(i: number): void {
    this.pageIndex = i
    const page = this.pages[i]
    this.show(page)
    if (this.panelPinned) return // opened with P: the user pages with "next"; no timers
    // Until TTS reports real durations, a page "is read" after its estimated speaking time.
    // Messages (can't read, errors) are not read aloud as text pages, so reading ends at once.
    const isText = this.session.state === "reading"
    const readSec = isText ? estimateSpeechSeconds(page) : 0
    const myGen = this.gen
    this.after(readSec, () => {
      if (myGen !== this.gen || this.pageIndex !== i) return // hidden, new read, or "next" already moved on
      if (i + 1 < this.pages.length) this.showPage(i + 1)
      else this.readingEnded()
    })
  }

  /** Reading of the last page ended: keep it up hideAfterSec, then hide. */
  private readingEnded(): void {
    const myGen = this.gen
    this.after(this.hideAfterSec, () => {
      if (myGen === this.gen) this.autoHide("auto, " + this.hideAfterSec + " s after reading ended")
    })
  }

  /** Run fn after sec seconds (0 = next frame). */
  private after(sec: number, fn: () => void): void {
    const t = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent
    t.bind(fn)
    t.reset(Math.max(0, sec))
  }

  private fail(error: string, panel: string): void {
    print("[Glow] " + error)
    this.lastReport = {source: "camera", decision: null, panelText: panel, rawReply: "", error, ms: 0}
    this.show(panel)
    this.readingEnded()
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

  /**
   * RSG 2.0.0's setApiToken() only handles the Snap token; for OpenAI it silently does nothing and
   * every call fails with "Parameter value for api-token cannot be empty". So write RSG's private
   * static directly, at call time (as SpecsTest's SparkyAsk does), so a scene credentials component's
   * placeholder can't overwrite it. Then confirm it landed instead of failing later at the proxy.
   */
  private applyToken(token: string): boolean {
    ;(RemoteServiceGatewayCredentials as any).openAIToken = token
    return RemoteServiceGatewayCredentials.getApiToken(AvaliableApiTypes.OpenAI) === token
  }

  private askVision(jpegBase64: string, token: string): Promise<string> {
    if (!this.applyToken(token)) return Promise.reject("OpenAI token did not reach Remote Service Gateway")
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
    // Below eye line and slightly right of center, so the middle of the view (the page the user is
    // holding) stays clear. The anchor is the panel's top edge; text hangs down from it.
    so.getTransform().setLocalPosition(new vec3(this.panelRight, -this.panelDown, -this.panelDistance))
    const text = so.createComponent("Component.Text") as Text
    text.size = 36
    // 26 cm wide x 15 cm tall at 60 cm. PanelPager already wraps to maxCharsPerLine and caps pages at
    // 6 lines; Shrink on both axes is only a safety net so nothing ever spills past the box.
    text.worldSpaceRect = Rect.create(-13, 13, -15, 0)
    text.horizontalOverflow = HorizontalOverflow.Shrink
    text.verticalOverflow = VerticalOverflow.Shrink
    text.horizontalAlignment = HorizontalAlignment.Left
    text.verticalAlignment = VerticalAlignment.Top
    // Text only. Additive display: bright text, and no background, shadow or outline (black = transparent
    // on Specs, so a dark panel would only dim the real page behind it).
    text.textFill.color = new vec4(1, 1, 1, 1)
    text.backgroundSettings.enabled = false
    text.dropshadowSettings.enabled = false
    text.outlineSettings.enabled = false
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
        // Privacy: transcripts are logged only in the editor; on device, speech never goes to the log.
        if (global.deviceInfoSystem.isEditor()) print("[Glow] heard: " + e.text)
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
