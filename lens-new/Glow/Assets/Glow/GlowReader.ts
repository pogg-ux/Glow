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
// "Say it simpler" (key Y / voice): the model rewrites the last read text in plain language; NumberGuard
// must find every number, dose, date, amount and unit unchanged, else the rewrite is dropped and the ORIGINAL
// is read again (core/Simplify.ts). Simplified text is labeled SIMPLIFIED on the panel and spoken with
// "Simplified:" first. Key O / voice "original" brings the verbatim text back.
// Not yet: word help (later step).
//
// Test image switch: when `useTestImage` is on, "read this" sends a prop texture (imported from
// docs/props/) instead of the live camera frame: `testImage` when activeTestImage is 1, `testImage2` when 2.
// Off: device = one camera still; Preview = one frame of the Preview camera feed.
// Keys in the Preview: 1 = select testImage and read, 2 = select testImage2 and read, R = "read this",
// N = "next" (next page), H = "hide".
//
// Panel (docs/decisions.md, "Keeps the center of view open"): text only, no background; below eye line
// and starting right of center; max 6 lines per page (PanelPager wraps it). Pages never advance on their own:
// N goes to the next page. P opens/closes the panel. PanelState hides it 5 s after the last action (and
// never while Glow is reading or speaking). While audio plays and the panel is open, the spoken word is
// bold on the page (PanelHighlight) and also shown large in a "word bar" under the panel.
// Privacy (safety rule 5): the frame lives only in memory for the one request; nothing is saved.
// The OpenAI token comes only from Assets/Local/RsgSecret.json ({"openai": "..."}), which is gitignored.

import {OpenAI} from "RemoteServiceGateway.lspkg/HostedExternal/OpenAI"
import {AvaliableApiTypes, RemoteServiceGatewayCredentials} from "RemoteServiceGateway.lspkg/RemoteServiceGatewayCredentials"
import {readPrompt, simplifyPrompt} from "./Core/Prompts"
import type {Prompt} from "./Core/Prompts"
import {SIMPLIFIED_LABEL, decideSimplify} from "./Core/Simplify"
import {parseReadResult} from "./Core/ReadResult"
import {gate, CANT_READ_MESSAGE} from "./Core/ConfidenceGate"
import type {GateDecision} from "./Core/ConfidenceGate"
import {SessionState} from "./Core/SessionState"
import {MAX_LINES, paginate} from "./Core/PanelPager"
import {PanelState} from "./Core/PanelState"
import {HIGHLIGHT_HEX, canMark, followSpokenPage, hexToRgb01, pageOfWord, pageWithHighlight, pagesMatchTimings} from "./Core/PanelHighlight"
import {NO_HARD_WORDS, candidatesOnPage, matchPickNumber, nextSelection, pickListText, resumeIndex} from "./Core/WordPicker"
import type {Candidate} from "./Core/WordPicker"
import {GlowCommand} from "./Core/GlowCommands"
import {matchVoiceCommand} from "./Core/VoiceCommands"
import {SLOW_WORD_SPEED, matchWordQuestion, pickWordForHelp, resolveWordHelp} from "./Core/WordHelp"
import type {WordHelpResult} from "./Core/WordHelp"
import {GlowGestures} from "./GlowGestures"
import {BACKDROP_EXTRA_CM, GlowRecordingBackdrop} from "./GlowRecordingBackdrop"
import {planRejectedSimplifySpeech, planResumeSpeech, planSimplifiedSpeech, planSpeech, planTextSpeech, timingsFor, wordAt} from "./Core/ReadAloud"
import type {SpeakPlan} from "./Core/ReadAloud"
import type {WordTiming} from "./Core/WordTimer"

const VISION_MODEL = "gpt-4.1"
const TTS_MODEL = "gpt-4o-mini-tts"
const TIMEOUT_SEC = 25
const TTS_TIMEOUT_SEC = 10

export const MSG_LISTENING = "Say \"Read this.\""
export const MSG_READING = "Reading..."
export const MSG_SIMPLIFYING = "Simplifying..."
export const MSG_NOTHING = "Read something first. Say \"Read this.\""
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

  /**
   * LEAF only: when not null, "say it simpler" uses this text as the model's reply instead of calling the
   * model, so a scenario can force a good or a bad rewrite. Not an @input: always null in normal use.
   */
  testSimplifyReply: string | null = null

  /** LEAF only: when not null, word help uses this text as the model's reply instead of calling the model. */
  testWordHelpReply: string | null = null

  /** Speed of every string sent to TTS, in order (tests check the slow repeat of the word). */
  readonly speedLog: number[] = []
  /** What the last word help decided (for tests). */
  lastWordHelp: WordHelpResult | null = null
  /** Word + meaning shown while help is spoken, only if the panel is open. null = no help in progress. */
  private helpPanel: string | null = null
  /** The hard-words list (key W) while it is open: the words, the highlighted one. Null when closed. */
  private pick: {candidates: Candidate[]; selected: number} | null = null
  /** Where reading resumes (a word index) after the word help or a cancelled list; null = nothing to resume. */
  private resumeAt: number | null = null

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
  @hint("Read text only: how far left of the status position (\"Reading...\", messages) the main text sits, cm. Status messages do not move.")
  mainTextShiftLeft: number = 10.5

  @input
  @hint("Panel width in cm. The panel starts panelRight cm right of center and extends this far to the right.")
  panelWidth: number = 20

  @input
  @hint("Characters per panel line (the 6-line cap is counted on these lines).")
  maxCharsPerLine: number = 32

  @input
  @hint("Seconds after the last action (open, next, end of speech) before the panel hides itself.")
  hideAfterSec: number = 5

  readonly session = new SessionState()
  /** Pages of the current text (max 6 lines each) and the one on screen: see PanelState. */
  private panelState = new PanelState(() => getTime() * 1000)
  get pages(): readonly string[] {
    return this.panelState.pages
  }
  get pageIndex(): number {
    return this.panelState.index
  }
  lastReport: ReadReport | null = null
  /** Every panel message in order (tests check that nothing was shown before the gate decided). */
  readonly panelLog: string[] = []
  /** Every string sent to TTS, in order (memory only; never logged). */
  readonly spokenLog: string[] = []

  /** Main text (what is being read). Its position is its own: it does not follow the status text. */
  private panelText: Text | null = null
  /** Status text ("Reading...", "I can't read that clearly...", errors, start hint). Position unchanged. */
  private statusText: Text | null = null
  /** What the panel is showing: a status message, or the read text. */
  private panelKind: "status" | "text" = "status"
  private wordBar: Text | null = null
  /** "SIMPLIFIED" label above the main text, shown only while simplified text is on the panel. */
  private labelText: Text | null = null
  /** The last text that passed the gate and was read (kept in memory only; cleared by hide and new reads). */
  private originalText: string | null = null
  /** The last guarded simplification of originalText, so asking again does not call the model again. */
  private simplifiedText: string | null = null
  /** Which text the panel and audio are on. */
  private textMode: "original" | "simplified" = "original"
  private gestures: GlowGestures | null = null
  /** Preview-only black backdrop for video capture (key B). Off by default; never runs on device. */
  private backdrop: GlowRecordingBackdrop | null = null
  /** Last logical panel text pushed to panelLog (highlight changes are not logged). */
  private lastShown = ""
  /** Last highlighted word index, so the panel is redrawn only when the word changes. */
  private lastWord = -2
  /** The page of the spoken word last followed (-1 = none yet this speech). The panel follows the spoken word onto a new page. */
  private followedPage = -1
  private busy = false
  private audio: AudioComponent | null = null
  /** Bumped by every new read, hide and stop; a TTS reply or audio-finish from an older one is ignored. */
  private speakGen = 0
  /** Estimated word timing of the audio now playing (the highlight step uses it). */
  wordTimings: WordTiming[] = []
  /** True while audio is playing. */
  speaking = false
  /** True while "SIMPLIFIED" text is the current text. */
  get isSimplified(): boolean {
    return this.textMode === "simplified" && this.panelKind === "text"
  }
  /** The label on the panel for the current text ("SIMPLIFIED" or ""). */
  get panelLabel(): string {
    return this.panelState.visible && this.isSimplified && this.helpPanel === null ? SIMPLIFIED_LABEL : ""
  }
  /** True from the moment a TTS request goes out until its audio has finished (or failed / been stopped). */
  speechPending = false
  private asr: AsrModule | null = null
  private asrSession = 0
  /** Bumped by every new read and every hide; a timer or reply from an older generation is ignored. */
  private gen = 0

  onAwake(): void {
    ;(global as any).glowReader = this
    this.panelState = new PanelState(() => getTime() * 1000, this.hideAfterSec * 1000)
    this.buildPanel()
    this.showMessage(MSG_LISTENING)
    // Hand gestures (right pinch hold = READ, left pinch = TOGGLE_PANEL, grab = STOP) feed the same runCommand.
    this.gestures = new GlowGestures((c) => this.runCommand(c), () => getTime() * 1000)
    this.gestures.start()
    this.backdrop = new GlowRecordingBackdrop(() => findCamera(), this.panelDistance + BACKDROP_EXTRA_CM)
    this.createEvent("OnStartEvent").bind(() => this.startListening())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
    // Keys stand in for gestures and voice in the Preview: 1 = pinch-and-hold (READ), P = left pinch
    // (TOGGLE_PANEL), S = grab (STOP). Every input calls the same runCommand().
    this.createEvent("KeyPressEvent").bind((e: KeyPressEvent) => {
      // Diagnostic: shows in the Logger that a key reached the lens (key codes: 1,2,R,N,H,S,P,B).
      print("[Glow] key " + keyName(e.key))
      if (e.key === Keys.One) {
        this.activeTestImage = 1
        this.runCommand(GlowCommand.READ)
      } else if (e.key === Keys.Two) {
        this.activeTestImage = 2
        this.runCommand(GlowCommand.READ)
      } else if (e.key === Keys.R) this.runCommand(GlowCommand.READ)
      else if (e.key === Keys.N) this.runCommand(GlowCommand.NEXT_PAGE)
      else if (e.key === Keys.H) this.runCommand(GlowCommand.HIDE_PANEL)
      else if (e.key === Keys.S) this.runCommand(GlowCommand.STOP)
      else if (e.key === Keys.P) this.runCommand(GlowCommand.TOGGLE_PANEL)
      else if (e.key === Keys.Y) this.runCommand(GlowCommand.SIMPLIFY)
      else if (e.key === Keys.O) this.runCommand(GlowCommand.ORIGINAL)
      else if (e.key === Keys.W) this.runCommand(GlowCommand.WORD_HELP) // pause + hard-words list; W again moves the highlight
      else if (e.key === Keys.Space) this.runCommand(GlowCommand.WORD_PICK) // picks the highlighted word (Lens Studio has no Enter key)
      else if (e.key === Keys.B && this.backdrop) this.toggleBackdrop() // recording aid, not a Glow command
    })
  }

  /** Key B (Preview recording aid). A failure here is logged and can never break the other keys. */
  private toggleBackdrop(): void {
    try {
      if (this.backdrop) this.backdrop.toggle()
    } catch (e) {
      print("[Glow] recording backdrop failed: " + e)
    }
  }

  /** The one place every input (keys, voice, later gestures) ends up. */
  runCommand(command: GlowCommand, arg: string = ""): void {
    switch (command) {
      case GlowCommand.READ:
        this.readThis()
        break
      case GlowCommand.TOGGLE_PANEL:
        this.togglePanel()
        break
      case GlowCommand.NEXT_PAGE:
        this.nextPage()
        break
      case GlowCommand.SHOW_PANEL:
        this.showPanel()
        break
      case GlowCommand.HIDE_PANEL:
        this.hide("command")
        break
      case GlowCommand.STOP:
        if (this.pick !== null) this.cancelPick()
        else this.stopSpeech("command")
        break
      case GlowCommand.SIMPLIFY:
        this.simplify()
        break
      case GlowCommand.ORIGINAL:
        this.original()
        break
      case GlowCommand.WORD_HELP:
        if (arg.trim() === "") this.wordKey()
        else this.wordHelp(arg)
        break
      case GlowCommand.WORD_PICK:
        this.pickSelected()
        break
    }
  }

  /**
   * Voice entry point (also used by tests). The matching is core/VoiceCommands.ts: only a whole utterance that is
   * a command counts ("read this", "say it simpler", "original", "stop", "show text", "hide", "next").
   */
  onVoice(text: string): void {
    if (this.pick !== null) {
      const n = matchPickNumber(text, this.pick.candidates.length) // "two" picks word 2 while the list is open
      if (n !== null) {
        this.pick.selected = n - 1
        this.pickSelected()
        return
      }
    }
    const command = matchVoiceCommand(text)
    if (command !== null) {
      this.runCommand(command)
      return
    }
    const word = matchWordQuestion(text) // "what does drowsiness mean"
    if (word !== null) this.runCommand(GlowCommand.WORD_HELP, word)
  }

  /** "Hide": clear the panel now, forget the pages, stop the audio, and drop any reply still on its way. */
  hide(why: string, stopAudio: boolean = true): void {
    if (stopAudio) this.stopSpeech(why)
    this.gen++
    this.busy = false
    this.resumeAt = null
    this.panelState.clear()
    this.originalText = null // privacy: nothing of what was read stays after "hide"
    this.simplifiedText = null
    this.textMode = "original"
    if (this.session.canSend("HIDE")) this.session.send("HIDE")
    this.render()
    print("[Glow] panel hidden (" + why + ")")
  }

  /** Voice "show text": open the panel on the text being read (or the last text read). Never closes it. */
  showPanel(): void {
    if (this.panelState.pages.length === 0) {
      print("[Glow] panel: nothing has been read yet")
      return
    }
    if (!this.panelState.visible) {
      this.panelState.show()
      this.render()
      print("[Glow] panel shown (command)")
    }
  }

  /** Key P: open the panel on the text being read (or the last text read), or close it. Audio is not touched. */
  togglePanel(): void {
    if (this.panelState.pages.length === 0) {
      print("[Glow] panel: nothing has been read yet")
      return
    }
    const open = this.panelState.toggle()
    this.render()
    print("[Glow] panel " + (open ? "shown" : "hidden") + " (toggle)")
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
    if (why !== "word help" && why !== "pick list") this.resumeAt = null // a stop, a new read or a rewrite: nothing to resume
    this.pick = null
    this.endHelp()
    this.render() // clears the word highlight
  }

  /** "Next": one page forward (opens the panel first if it is closed). Never wraps, never auto-advances. */
  nextPage(): void {
    if (this.panelState.next()) this.render()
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
    this.stopSpeech("new read")
    const myGen = ++this.gen
    this.panelState.clear()
    this.originalText = null
    this.simplifiedText = null
    this.textMode = "original"
    const t0 = getTime()
    const report: ReadReport = {source, decision: null, panelText: "", rawReply: "", error: "", ms: 0}
    this.lastReport = report
    this.showMessage(MSG_READING)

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

  /**
   * "Say it simpler": plain-language version of the last text read. NumberGuard must find every number, dose,
   * date, amount and unit unchanged (core/Simplify.ts); if not, the original is read again instead.
   */
  async simplify(): Promise<void> {
    if (this.busy) return
    const original = this.originalText
    if (original === null) {
      print("[Glow] simplify: nothing has been read yet")
      this.showMessage(MSG_NOTHING)
      return
    }
    const wasOpen = this.panelState.visible && this.panelKind === "text"
    if (this.simplifiedText !== null) {
      this.showText(this.simplifiedText, "simplified", wasOpen) // already checked: no second model call
      return
    }
    const token = this.readToken()
    if (!token) {
      this.showMessage(MSG_NO_TOKEN)
      return
    }
    if (!global.deviceInfoSystem.isInternetAvailable()) {
      this.showMessage(MSG_OFFLINE)
      return
    }
    this.busy = true
    this.stopSpeech("simplify")
    const myGen = this.gen
    if (!wasOpen) this.showMessage(MSG_SIMPLIFYING)
    let raw: string
    try {
      raw =
        this.testSimplifyReply !== null
          ? this.testSimplifyReply
          : await this.withTimeout(this.askSimplify(original, token), "simplify")
    } catch (e) {
      if (myGen !== this.gen) return
      this.busy = false
      print("[Glow] simplify failed: " + e)
      this.showMessage(MSG_ERROR) // the original is still kept: "original" (key O) brings it back
      return
    }
    if (myGen !== this.gen) return // hidden, new read or "original" while it was on its way
    this.busy = false
    const outcome = decideSimplify(original, raw)
    if (outcome.kind === "simplified") {
      this.simplifiedText = outcome.text
      print("[Glow] simplified: every number kept (" + outcome.text.length + " chars)")
      this.showText(outcome.text, "simplified", wasOpen)
    } else {
      // Safety rule 2: a rewrite that lost or changed a number is never shown or spoken.
      print("[Glow] simplify rejected (" + outcome.reason + ": " + outcome.detail + "); reading the original")
      this.showText(original, "original", wasOpen, true)
    }
  }

  /** "Original": back to the verbatim text (shown and read again). */
  original(): void {
    const original = this.originalText
    if (original === null) {
      print("[Glow] original: nothing has been read yet")
      this.showMessage(MSG_NOTHING)
      return
    }
    if (this.busy) {
      this.gen++ // cancel a simplify that is still on its way
      this.busy = false
    }
    this.stopSpeech("original")
    this.showText(original, "original", this.panelState.visible && this.panelKind === "text")
  }

  /**
   * "What does [word] mean?": the model gives one plain sentence; WordHelp checks it (no numbers, no advice, plain
   * words) and adds the pharmacist / office note for medical / legal words. Glow says the meaning, then the word
   * again slowly. The word and meaning show on the panel only while the panel is open.
   * Voice passes the word; the key passes none: then it is the word being spoken, else the longest word of the text.
   */
  async wordHelp(requested: string = ""): Promise<WordHelpResult | null> {
    if (this.busy) return null
    const text = this.textMode === "simplified" && this.simplifiedText !== null ? this.simplifiedText : this.originalText
    const spoken = this.currentWord()
    const word = requested.trim() !== "" ? requested.trim() : pickWordForHelp(text ?? "", spoken >= 0 ? this.wordTimings[spoken].word : "")
    if (word === "") {
      print("[Glow] word help: no word to explain (read something first)")
      this.showMessage(MSG_NOTHING)
      return null
    }
    const canned = this.testWordHelpReply
    const token = this.readToken()
    if (canned === null) {
      if (!token) {
        this.resumeAt = null
        this.showMessage(MSG_NO_TOKEN)
        return null
      }
      if (!global.deviceInfoSystem.isInternetAvailable()) {
        this.resumeAt = null
        this.showMessage(MSG_OFFLINE)
        return null
      }
    }
    this.busy = true
    this.stopSpeech("word help")
    const myGen = this.gen
    if (this.session.canSend("WORD_HELP")) this.session.send("WORD_HELP")
    let result: WordHelpResult
    try {
      const context = lineWith(text ?? "", word)
      const ask = (p: Prompt): Promise<string> => (canned !== null ? Promise.resolve(canned) : this.askWordHelp(p, token))
      result = await this.withTimeout(resolveWordHelp(word, context, ask), "word help")
    } catch (e) {
      if (myGen !== this.gen) return null
      this.busy = false
      this.resumeAt = null
      print("[Glow] word help failed: " + e)
      this.endHelp()
      this.showMessage(MSG_ERROR)
      return null
    }
    if (myGen !== this.gen) return null // hidden or a new read while it was on its way
    this.busy = false
    this.lastWordHelp = result
    if (global.deviceInfoSystem.isEditor()) print("[Glow] word help (" + word + "): " + (result.ok ? "ok, " + result.kind : "not sure, " + result.reason))
    this.helpPanel = result.panel
    this.render()
    // The meaning first; then, if there is one, the word again slowly.
    const slow = result.ok ? helpPlan(result.slowWord) : null
    // The word and meaning stay on the panel (helpPanel is not cleared) through both, until finishHelp().
    this.speak(helpPlan(result.spoken), false, this.ttsSpeed, () => {
      if (slow) {
        print("[Glow] word help: meaning done, now the word slowly (panel keeps the word and meaning)")
        this.speak(slow, false, SLOW_WORD_SPEED, () => this.finishHelp())
      } else this.finishHelp()
    })
    return result
  }

  /** Word help is over (the slow repeat ended): the panel goes back to the text, and an audio-only session ends. */
  private finishHelp(): void {
    if (this.helpPanel === null) return
    print("[Glow] word help: done, panel back to the text")
    this.endHelp()
    this.render()
    const from = this.resumeAt
    this.resumeAt = null
    if (from !== null && this.resumeReading(from)) return // after the meaning + slow word (or the "not sure" line): back to the text
    if (!this.panelState.visible) this.endSession()
  }

  /** Say the current text again from word number `from` to the end (no "Simplified:" prefix). False if there is nothing to say. */
  private resumeReading(from: number): boolean {
    const text = this.textMode === "simplified" && this.simplifiedText !== null ? this.simplifiedText : this.originalText
    const plan = text === null ? null : planResumeSpeech(text, from)
    if (plan === null) return false
    print("[Glow] reading resumes at word " + (plan.skipWords ?? 0))
    this.speak(plan, false)
    return true
  }

  /** Key W: pause the reading and list up to 4 hard words of the page; W again moves the highlight. */
  private wordKey(): void {
    if (this.pick !== null) {
      this.pick.selected = nextSelection(this.pick.selected, this.pick.candidates.length)
      this.showPick()
      return
    }
    if (this.busy) return
    const text = this.textMode === "simplified" && this.simplifiedText !== null ? this.simplifiedText : this.originalText
    if (text === null || this.panelState.pages.length === 0) {
      print("[Glow] word list: nothing has been read yet")
      this.showMessage(MSG_NOTHING)
      return
    }
    const reading = this.speaking || this.speechPending
    const spoken = this.currentWord()
    const pausedAt = spoken >= 0 ? spoken : 0
    const pages = this.panelState.pages
    const page = spoken >= 0 ? pageOfWord(pages, spoken) : this.panelState.index
    this.stopSpeech("pick list") // pauses the reading
    this.resumeAt = reading ? resumeIndex(pausedAt) : null
    if (!this.panelState.visible) this.panelState.show() // the list is on the panel, so open it
    const candidates = candidatesOnPage(pages, page < 0 ? this.panelState.index : page)
    if (candidates.length === 0) {
      print("[Glow] word list: no hard words on this page")
      this.render()
      this.speak(helpPlan(NO_HARD_WORDS), false)
      return
    }
    this.pick = {candidates, selected: 0}
    print("[Glow] word list: " + candidates.length + " hard words, reading paused")
    this.showPick()
  }

  /** Draw the list (it uses the same panel overlay as the word help). */
  private showPick(): void {
    if (this.pick === null) return
    this.helpPanel = pickListText(this.pick.candidates, this.pick.selected)
    this.panelState.touch()
    this.render()
  }

  /** Space, or a number said: explain the highlighted word; reading resumes two words before it afterwards. */
  pickSelected(): void {
    const p = this.pick
    if (p === null) return
    const c = p.candidates[p.selected]
    this.pick = null
    this.helpPanel = null
    this.resumeAt = this.resumeAt === null ? null : resumeIndex(c.index)
    this.wordHelp(c.word)
  }

  /** S while the list is open: close it and resume reading (if it was reading). */
  private cancelPick(): void {
    this.pick = null
    this.helpPanel = null
    const from = this.resumeAt
    this.resumeAt = null
    this.render()
    print("[Glow] word list cancelled")
    if (from !== null) this.resumeReading(from)
  }

  /** For tests: the words of the open list, [] when closed. */
  get pickWords(): string[] {
    return this.pick === null ? [] : this.pick.candidates.map((c) => c.word)
  }
  /** For tests: the highlighted word of the open list, "" when closed. */
  get pickHighlighted(): string {
    return this.pick === null ? "" : this.pick.candidates[this.pick.selected].word
  }
  /** For tests: where reading will resume after the help, or null. */
  get resumeWord(): number | null {
    return this.resumeAt
  }

  /** Drop the word/meaning from the panel and leave the word-help state. Safe to call at any time. */
  private endHelp(): void {
    this.helpPanel = null
    if (this.session.state === "wordHelp" && this.session.canSend("HELP_DONE")) this.session.send("HELP_DONE")
  }

  /** Put a text on the panel (opened only if it already was, or showPanelOnRead) and read it aloud. */
  private showText(text: string, mode: "original" | "simplified", open: boolean, rejected: boolean = false): void {
    this.textMode = mode
    if (mode === "simplified") {
      if (this.session.canSend("SIMPLIFY")) this.session.send("SIMPLIFY")
    } else if (this.session.state === "simplified" && this.session.canSend("ORIGINAL")) {
      this.session.send("ORIGINAL")
    }
    let pages = paginate(text, this.maxCharsPerLine, MAX_LINES)
    if (pages.length === 0) pages = [""]
    const visible = open || this.showPanelOnRead
    this.panelKind = "text"
    this.panelState.setPages(pages, visible)
    this.render()
    // After a rejected rewrite the audio says so first, then reads the original (the panel shows only the original).
    const plan =
      mode === "simplified" ? planSimplifiedSpeech(text) : rejected ? planRejectedSimplifySpeech(text) : planTextSpeech(text)
    if (plan) this.speak(plan, !visible)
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
    let pages = paginate(panel, this.maxCharsPerLine, MAX_LINES)
    if (pages.length === 0) pages = [""]
    const plan = planSpeech(decision)
    const isRead = decision !== null && decision.action === "read"
    // Audio first: read text is spoken and kept off the panel until asked for (P), unless showPanelOnRead.
    // Messages (can't read, errors) always show: they are the only feedback for them.
    this.panelKind = isRead ? "text" : "status"
    if (decision && decision.action === "read") this.originalText = decision.text
    this.panelState.setPages(pages, !isRead || this.showPanelOnRead)
    this.render()
    if (plan) this.speak(plan, isRead && !this.showPanelOnRead)
  }

  /** Turn a speech plan into audio through OpenAI TTS (Remote Service Gateway). Silent on any failure. */
  private speak(plan: SpeakPlan, endsSession: boolean, speed: number = this.ttsSpeed, onDone?: () => void): void {
    const token = this.readToken()
    if (!token || !this.applyToken(token)) {
      this.speechPending = false
      print("[Glow] speech skipped: no OpenAI token")
      if (endsSession) this.endSession()
      if (onDone) onDone()
      return
    }
    const myGen = ++this.speakGen
    this.speechPending = true
    this.spokenLog.push(plan.speech)
    this.speedLog.push(speed)
    // Editor + prop image only (same privacy rule as the raw-reply log): show exactly what is sent to TTS.
    if (this.useTestImage && global.deviceInfoSystem.isEditor()) print("[Glow] speech text: " + plan.speech)
    this.withTimeout(
      OpenAI.speech({model: TTS_MODEL, input: plan.speech, voice: this.ttsVoice, speed}),
      "text-to-speech",
      TTS_TIMEOUT_SEC
    ).then(
      (track: AudioTrackAsset) => {
        if (myGen !== this.speakGen) return // stopped, hidden or replaced while it was on its way
        if (!this.audio) this.audio = this.getSceneObject().createComponent("Component.AudioComponent") as AudioComponent
        this.audio.audioTrack = track
        this.wordTimings = timingsFor(plan, Math.round(this.audio.duration * 1000))
        this.followedPage = -1
        this.speaking = true
        this.audio.setOnFinish(() => {
          if (myGen !== this.speakGen) return
          this.speaking = false
          this.speechPending = false
          this.wordTimings = []
          this.render() // clears the word highlight
          if (endsSession) this.endSession()
          if (onDone) onDone()
        })
        this.audio.play(1)
        print("[Glow] speaking " + plan.speech.length + " chars, " + Math.round(this.audio.duration * 10) / 10 + " s")
      },
      (e: any) => {
        if (myGen !== this.speakGen) return
        this.speechPending = false
        print("[Glow] text-to-speech failed: " + e)
        if (endsSession) this.endSession()
        if (onDone) onDone()
      }
    )
  }

  /** Audio-only reading is over: back to idle. */
  private endSession(): void {
    if (this.session.canSend("HIDE")) this.session.send("HIDE")
  }

  private fail(error: string, panel: string): void {
    print("[Glow] " + error)
    this.lastReport = {source: "camera", decision: null, panelText: panel, rawReply: "", error, ms: 0}
    this.showMessage(panel)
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

  private askWordHelp(p: Prompt, token: string): Promise<string> {
    if (!this.applyToken(token)) return Promise.reject("OpenAI token did not reach Remote Service Gateway")
    return OpenAI.chatCompletions({
      model: VISION_MODEL,
      temperature: 0,
      max_tokens: 200,
      response_format: {type: "json_object"},
      messages: [
        {role: "system", content: p.system},
        {role: "user", content: p.user},
      ],
    }).then((resp: any) => {
      const msg = resp && resp.choices && resp.choices[0] && resp.choices[0].message
      const content = msg ? msg.content : null
      if (typeof content !== "string" || content.trim() === "") throw "empty reply"
      return content
    })
  }

  private askSimplify(original: string, token: string): Promise<string> {
    if (!this.applyToken(token)) return Promise.reject("OpenAI token did not reach Remote Service Gateway")
    const p = simplifyPrompt(original)
    return OpenAI.chatCompletions({
      model: VISION_MODEL,
      temperature: 0,
      max_tokens: 1200,
      messages: [
        {role: "system", content: p.system},
        {role: "user", content: p.user},
      ],
    }).then((resp: any) => {
      const msg = resp && resp.choices && resp.choices[0] && resp.choices[0].message
      const content = msg ? msg.content : null
      if (typeof content !== "string" || content.trim() === "") throw "empty reply"
      return content
    })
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

  private withTimeout<T>(p: Promise<T>, what: string, sec: number = TIMEOUT_SEC): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      let done = false
      const t = this.createEvent("DelayedCallbackEvent") as DelayedCallbackEvent
      t.bind(() => {
        if (done) return
        done = true
        reject(what + " timed out after " + sec + " s")
      })
      t.reset(sec)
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
    // Below eye line and slightly right of center, so the middle of the view (the page the user is
    // holding) stays clear. The anchor is the panel's top edge; text hangs down from it.
    // Two separate text objects: status messages stay where they always were (panelRight); the main
    // read text sits mainTextShiftLeft cm further left. Neither position depends on the other.
    const statusX = this.panelRight
    const mainX = this.panelRight - this.mainTextShiftLeft
    this.statusText = this.makeText(cam, "GlowStatus", statusX, -this.panelDown, 36, -15, [1, 1, 1])
    this.panelText = this.makeText(cam, "GlowPanel", mainX, -this.panelDown, 36, -15, [1, 1, 1])
    // Word bar: the word being spoken, large, in the soft glow color, just under the main text.
    this.wordBar = this.makeText(cam, "GlowWordBar", mainX, -this.panelDown - 16, 60, -5, hexToRgb01(HIGHLIGHT_HEX))
    // "SIMPLIFIED" label, just above the main text, shown on every page while simplified text is on screen.
    this.labelText = this.makeText(cam, "GlowLabel", mainX, -this.panelDown + 3.5, 30, -3, hexToRgb01(HIGHLIGHT_HEX))
  }

  /**
   * One text-only box (additive display: bright text, no background, shadow or outline; black is
   * transparent on Specs, so a dark panel would only dim the real page). The box starts at the anchor and
   * extends panelWidth cm to the right, so ALL of the text is right of the anchor. PanelPager already wraps
   * to maxCharsPerLine and caps pages at 6 lines; Shrink is only a safety net so nothing spills past the box.
   */
  private makeText(cam: Camera, name: string, x: number, y: number, size: number, bottom: number, rgb: number[]): Text {
    const so = global.scene.createSceneObject(name)
    so.setParent(cam.getSceneObject())
    so.getTransform().setLocalPosition(new vec3(x, y, -this.panelDistance))
    const text = so.createComponent("Component.Text") as Text
    text.size = size
    text.worldSpaceRect = Rect.create(0, this.panelWidth, bottom, 0)
    text.horizontalOverflow = HorizontalOverflow.Shrink
    text.verticalOverflow = VerticalOverflow.Shrink
    text.horizontalAlignment = HorizontalAlignment.Left
    text.verticalAlignment = VerticalAlignment.Top
    text.textFill.color = new vec4(rgb[0], rgb[1], rgb[2], 1)
    text.backgroundSettings.enabled = false
    text.dropshadowSettings.enabled = false
    text.outlineSettings.enabled = false
    return text
  }

  /** A status or error message: shown on the panel as a one-page text, hides 5 s after the last action. */
  private showMessage(message: string): void {
    this.panelKind = "status"
    this.panelState.setPages([message], true)
    this.render()
  }

  /** Index (in the whole text) of the word being spoken now, or -1. */
  private currentWord(): number {
    if (!this.speaking || !this.audio || this.wordTimings.length === 0) return -1
    return wordAt(this.wordTimings, this.audio.position * 1000)
  }

  /**
   * Draw the panel from PanelState. The page text is what panelLog records; the bold mark on the spoken
   * word is drawn on top and never logged. Marking is skipped when the pages and the timed words do not
   * line up, or the printed text contains < or > (rich text would eat them).
   */
  private render(): void {
    // While word help is spoken and the panel is open, the panel shows the word and its meaning instead of the text.
    const helpOn = this.helpPanel !== null && this.panelState.visible
    // The page follows the spoken word: when the highlighted word moves onto the next page, show that page.
    // N still works (it is left alone until the speech crosses onto another page).
    const spokenNow = this.panelState.visible && !helpOn ? this.currentWord() : -1
    if (spokenNow >= 0 && pagesMatchTimings(this.panelState.pages, this.wordTimings.length)) {
      const follow = followSpokenPage(this.panelState.pages, spokenNow, this.followedPage)
      this.followedPage = follow.followed
      if (follow.page !== null) this.panelState.goTo(follow.page)
    }
    const page = helpOn ? (this.helpPanel as string) : this.panelState.text
    if (page !== this.lastShown) {
      this.lastShown = page
      this.panelLog.push(page)
    }
    const word = spokenNow
    this.lastWord = word
    const pages = this.panelState.pages
    const canHighlight =
      word >= 0 && this.wordTimings.length > 0 && canMark(pages) && pagesMatchTimings(pages, this.wordTimings.length)
    const shown = canHighlight ? pageWithHighlight(pages, this.panelState.index, word) : page
    // Status messages draw in the status box; read text draws in the main box. The other box is empty.
    const isText = helpOn || this.panelKind === "text"
    if (this.statusText) this.statusText.text = isText ? "" : page
    if (this.panelText) {
      this.panelText.enableRichText = isText && canHighlight
      this.panelText.text = isText ? shown : ""
    }
    const timed = word >= 0 ? this.wordTimings[word] : undefined
    if (this.wordBar) this.wordBar.text = timed ? timed.word : ""
    if (this.labelText) this.labelText.text = this.panelLabel
  }

  /** Every frame: auto-hide 5 s after the last action (not while busy), and follow the audio word by word. */
  private onUpdate(): void {
    if (this.gestures) this.gestures.tick()
    const busy = this.busy || this.speechPending || this.speaking || this.pick !== null
    if (this.panelState.tick(busy)) {
      this.render()
      if (!busy && this.session.canSend("HIDE")) this.session.send("HIDE")
      print("[Glow] panel hidden (auto, " + this.hideAfterSec + " s after the last action)")
      return
    }
    if (this.panelState.visible && this.speaking && this.currentWord() !== this.lastWord) this.render()
  }

  /** What the panel shows now (for tests): the word and meaning while word help is spoken and the panel is open, else the page. "" when closed. */
  get panel(): string {
    return this.helpPanel !== null && this.panelState.visible ? this.helpPanel : this.panelState.text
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

function keyName(key: number): string {
  const names: {[k: number]: string} = {}
  names[Keys.One] = "1"
  names[Keys.Two] = "2"
  names[Keys.R] = "R"
  names[Keys.N] = "N"
  names[Keys.H] = "H"
  names[Keys.S] = "S"
  names[Keys.P] = "P"
  names[Keys.B] = "B"
  names[Keys.Y] = "Y"
  names[Keys.O] = "O"
  names[Keys.W] = "W"
  return names[key] || "other(" + key + ")"
}

/** A speech plan for help text: plain speech, no word highlight (the panel shows the help text, not the read text). */
function helpPlan(speech: string): SpeakPlan {
  return {speech, displayText: "", spokenWords: null, isCantRead: false, prefix: ""}
}

/** The line of the text that holds the word (context for the model), or "". */
function lineWith(text: string, word: string): string {
  const w = word.toLowerCase()
  const lines = text.split("\n")
  for (let i = 0; i < lines.length; i++) if (lines[i].toLowerCase().indexOf(w) !== -1) return lines[i].trim()
  return ""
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
