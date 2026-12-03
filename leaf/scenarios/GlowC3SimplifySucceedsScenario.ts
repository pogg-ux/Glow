// C3 Say it simpler, success path (design brief section 6, criterion 3).
// Real read of Props/med-label.png, then "say it simpler" with a canned model reply (GlowReader.testSimplifyReply)
// that keeps every number, so the result does not depend on the model's mood.
// Pass = panel shows the simplified text with the SIMPLIFIED label, the audio text starts with "Simplified:" and is
// the simplified text, and "original" brings the verbatim text back (label gone, original audio again).
// Manual (Philip, in the Preview): hear "Simplified:" then the simplified text; see SIMPLIFIED above the text.
// Source lives in leaf/scenarios/; `npm run sync-core` copies it into lens-new/Glow/Assets/Glow/LeafScenarios/.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {planSimplifiedSpeech} from "../Core/ReadAloud"
import {SIMPLIFIED_LABEL, SIMPLIFIED_SPOKEN_PREFIX, SIMPLIFY_REJECTED_SPOKEN_PREFIX} from "../Core/Simplify"
import {MED_LABEL_SIMPLIFIED, squash} from "./GlowProps"
import {glowReader} from "./GlowC1ReadVerbatimScenario"

@component
export class GlowC3SimplifySucceedsScenario extends Scenario {
  async run(): Promise<void> {
    const reader = glowReader()
    expect(!!reader.testImage, "testImage (Props/med-label.png) is assigned").toBe(true)
    reader.useTestImage = true
    reader.activeTestImage = 1
    reader.showPanelOnRead = true // the panel must show the text pages so they can be checked
    reader.testSimplifyReply = MED_LABEL_SIMPLIFIED
    try {
      const spokenStart = reader.spokenLog.length
      const report = await reader.readThis()
      expect(report !== null, "read ran (not busy)").toBe(true)
      print("[Glow C3] raw reply: " + report!.rawReply)
      expect(report!.error, "read: no error").toBe("")
      expect(report!.decision !== null && report!.decision.action, "read: gate decision").toBe("read")
      const originalPanel = squash(reader.pages.join("\n"))
      expect(reader.panelLabel, "no SIMPLIFIED label on the original").toBe("")
      expect(reader.session.state, "state after read").toBe("reading")
      const originalSpoken = reader.spokenLog[spokenStart]
      expect(originalSpoken !== undefined, "the original was sent to speech").toBe(true)

      // --- Say it simpler ---
      const spokenBefore = reader.spokenLog.length
      await reader.simplify()
      print("[Glow C3] panel after simplify: " + reader.pages.join(" / "))
      expect(reader.isSimplified, "panel is on the simplified text").toBe(true)
      expect(reader.panelLabel, "panel shows the SIMPLIFIED label").toBe(SIMPLIFIED_LABEL)
      expect(squash(reader.pages.join("\n")), "panel shows the simplified text").toBe(squash(MED_LABEL_SIMPLIFIED))
      expect(reader.session.state, "state after simplify").toBe("simplified")
      const spoken = reader.spokenLog.slice(spokenBefore)
      expect(spoken.length, "exactly one speech request for the simplified text").toBe(1)
      expect(spoken[0].indexOf(SIMPLIFIED_SPOKEN_PREFIX) === 0, "audio starts with \"Simplified:\"").toBe(true)
      expect(spoken[0], "audio is the simplified text").toBe(planSimplifiedSpeech(MED_LABEL_SIMPLIFIED)!.speech)
      expect(spoken[0].indexOf(SIMPLIFY_REJECTED_SPOKEN_PREFIX) === -1, "no rejection notice on a good rewrite").toBe(true)
      print("[Glow C3] spoken (simplified): " + spoken[0])

      // --- "original" switches back ---
      const spokenMid = reader.spokenLog.length
      reader.onVoice("original")
      expect(reader.isSimplified, "back on the original").toBe(false)
      expect(reader.panelLabel, "SIMPLIFIED label gone").toBe("")
      expect(squash(reader.pages.join("\n")), "panel shows the verbatim text again").toBe(originalPanel)
      expect(reader.session.state, "state after original").toBe("reading")
      const again = reader.spokenLog.slice(spokenMid)
      expect(again.length, "one speech request for the original").toBe(1)
      expect(again[0], "audio is the original again, no prefix").toBe(originalSpoken)

      reader.hide("leaf C3 done")
      print("[Glow C3] PASS")
    } finally {
      reader.testSimplifyReply = null
    }
  }
}
