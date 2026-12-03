// C3 Say it simpler, NumberGuard rejection (design brief section 6, criteria 3 and 4; safety rule 2).
// Real read of Props/med-label.png, then "say it simpler" with a canned BAD model reply (twice daily became once
// daily, GlowReader.testSimplifyReply). Pass = the rewrite is never shown or spoken; the audio says
// "I couldn't simplify that safely. Here is the original." and then reads the original; the panel shows only the
// original, no SIMPLIFIED label, and never the notice; the word highlight skips the notice and starts on the first
// word of the original.
// Manual (Philip, in the Preview): hear the notice, then the label; the bold word starts on "DEMO", not during the notice.
// Source lives in leaf/scenarios/; `npm run sync-core` copies it into lens-new/Glow/Assets/Glow/LeafScenarios/.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {planRejectedSimplifySpeech, timingsFor, wordAt} from "../Core/ReadAloud"
import {SIMPLIFIED_LABEL, SIMPLIFIED_SPOKEN_PREFIX, SIMPLIFY_REJECTED_SPOKEN_PREFIX} from "../Core/Simplify"
import {splitWords} from "../Core/WordTimer"
import {MED_LABEL_BAD_REWRITE, squash} from "./GlowProps"
import {glowReader} from "./GlowC1ReadVerbatimScenario"

@component
export class GlowC3NumberGuardRejectsScenario extends Scenario {
  async run(): Promise<void> {
    const reader = glowReader()
    expect(!!reader.testImage, "testImage (Props/med-label.png) is assigned").toBe(true)
    expect(MED_LABEL_BAD_REWRITE.indexOf("once daily") !== -1, "the canned bad reply has the slip").toBe(true)
    reader.useTestImage = true
    reader.activeTestImage = 1
    reader.showPanelOnRead = true
    reader.testSimplifyReply = MED_LABEL_BAD_REWRITE
    try {
      const report = await reader.readThis()
      expect(report !== null, "read ran (not busy)").toBe(true)
      expect(report!.error, "read: no error").toBe("")
      expect(report!.decision !== null && report!.decision.action, "read: gate decision").toBe("read")
      const original = report!.decision!.action === "read" ? report!.decision!.text : ""
      const originalPanel = squash(reader.pages.join("\n"))
      const panelStart = reader.panelLog.length

      await reader.simplify()
      print("[Glow C3 reject] panel: " + reader.pages.join(" / "))

      // The panel: only the original, no label, never the notice or the rewrite.
      expect(reader.isSimplified, "not on simplified text").toBe(false)
      expect(reader.panelLabel, "no SIMPLIFIED label").toBe("")
      expect(squash(reader.pages.join("\n")), "panel shows only the original").toBe(originalPanel)
      expect(reader.session.state, "state stays reading").toBe("reading")
      const shown = reader.panelLog.slice(panelStart).join(" ")
      expect(shown.indexOf("once daily") === -1, "the bad rewrite is never on the panel").toBe(true)
      expect(shown.indexOf(SIMPLIFIED_LABEL) === -1, "no SIMPLIFIED text on the panel").toBe(true)
      expect(shown.toLowerCase().indexOf("couldn't simplify") === -1, "the notice is spoken, not shown").toBe(true)

      // The audio: notice first, then the original; never the rewrite.
      const spoken = reader.spokenLog.slice(reader.spokenLog.length - 1)
      expect(spoken.length, "one speech request after the rejection").toBe(1)
      expect(spoken[0].indexOf(SIMPLIFY_REJECTED_SPOKEN_PREFIX) === 0, "audio starts with the notice").toBe(true)
      expect(spoken[0], "audio is notice + original").toBe(planRejectedSimplifySpeech(original)!.speech)
      expect(spoken[0].indexOf(SIMPLIFIED_SPOKEN_PREFIX) === -1, "audio never says \"Simplified:\"").toBe(true)
      expect(spoken[0].indexOf("once daily") === -1, "the bad rewrite is never spoken").toBe(true)
      print("[Glow C3 reject] spoken: " + spoken[0])

      // The highlight skips the notice: no timed word before the first word of the original.
      const t = timingsFor(planRejectedSimplifySpeech(original)!, 30000)
      expect(t.length, "one timing per word of the original").toBe(splitWords(original).length)
      expect(t[0].word, "first timed word is the first word of the original").toBe(splitWords(original)[0].word)
      expect(wordAt(t, 0), "no highlight while the notice is spoken").toBe(-1)
      expect(wordAt(t, t[0].startMs), "highlight starts on the first original word").toBe(0)
      // Live timing, when the audio has arrived (needs the TTS reply, so it can be late or missing offline).
      const live = reader.wordTimings
      if (live.length > 0) {
        expect(live.length, "live: one timing per word of the original").toBe(t.length)
        expect(wordAt(live, 0), "live: no highlight during the notice").toBe(-1)
        print("[Glow C3 reject] live timings checked")
      } else {
        print("[Glow C3 reject] live timings not available yet (audio not back): the pure timing check above stands")
      }

      reader.hide("leaf C3 reject done")
      print("[Glow C3 reject] PASS")
    } finally {
      reader.testSimplifyReply = null
    }
  }
}
