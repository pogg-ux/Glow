// C2 No-guess gate (design brief section 6, criterion 2).
// Test image switch ON, test image 2 = Props/med-label-BLURRY.png, through the real vision call.
// Pass = gate rejects; panel shows only "I can't read that clearly. Move a little closer.";
// no label text is ever shown, and nothing is spoken.
// Source lives in leaf/scenarios/; `npm run sync-core` copies it into lens-new/Glow/Assets/Glow/LeafScenarios/.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {CANT_READ_MESSAGE} from "../Core/ConfidenceGate"
import {MSG_READING} from "../GlowReader"
import {MED_LABEL_SECRET_WORDS} from "./GlowProps"
import {glowReader} from "./GlowC1ReadVerbatimScenario"

@component
export class GlowC2NoGuessScenario extends Scenario {
  async run(): Promise<void> {
    const reader = glowReader()
    expect(!!reader.testImage2, "testImage2 (Props/med-label-BLURRY.png) is assigned").toBe(true)
    reader.useTestImage = true
    reader.activeTestImage = 2
    const logStart = reader.panelLog.length
    const spokenStart = reader.spokenLog.length

    const report = await reader.readThis()
    expect(report !== null, "read ran (not busy)").toBe(true)
    print("[Glow C2] source: " + report!.source)
    print("[Glow C2] raw reply: " + report!.rawReply)
    if (report!.decision && report!.decision.action === "reject") {
      print("[Glow C2] gate reason: " + report!.decision.reason + (report!.decision.detail ? " (" + report!.decision.detail + ")" : ""))
    }

    expect(report!.source.indexOf("med-label-BLURRY.png") !== -1, "sent the blurry test image").toBe(true)
    expect(report!.error, "no error").toBe("")
    expect(report!.decision !== null && report!.decision.action, "gate decision").toBe("reject")
    expect(reader.panel, "panel message").toBe(CANT_READ_MESSAGE)
    expect(reader.session.state, "session state").toBe("idle")

    const shown = reader.panelLog.slice(logStart)
    expect(shown.join(" | "), "panel showed only Reading... then the message").toBe(MSG_READING + " | " + CANT_READ_MESSAGE)
    const spoken = reader.spokenLog.slice(spokenStart)
    const everything = (shown.join(" ") + " " + spoken.join(" ")).toLowerCase()
    for (const w of MED_LABEL_SECRET_WORDS) {
      expect(everything.indexOf(w.toLowerCase()) === -1, "label word '" + w + "' never shown or spoken").toBe(true)
    }
    print("[Glow C2] spoken: " + (spoken.length ? spoken.join(" | ") : "(nothing)"))
    print("[Glow C2] PASS")
  }
}
