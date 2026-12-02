// C1 Read verbatim (design brief section 6, criterion 1; text-panel part, TTS + highlight come later).
// Test image switch ON, test image 1 = Props/med-label.png. "Read this" goes through the real path:
// switch -> texture -> OpenAI vision via RSG -> ReadResult -> ConfidenceGate -> panel.
// Pass = gate says read, and the panel shows the label text word for word (whitespace-insensitive),
// including the three key phrases.
// Source lives in leaf/scenarios/; `npm run sync-core` copies it into lens/Assets/Glow/LeafScenarios/.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {GlowReader, MSG_READING} from "../GlowReader"
import {MED_LABEL_KEY_PHRASES, MED_LABEL_LINES, squash} from "./GlowProps"

export function glowReader(): GlowReader {
  const r = (global as any).glowReader as GlowReader | undefined
  if (!r) throw "GlowReader is not in the scene"
  return r
}

@component
export class GlowC1ReadVerbatimScenario extends Scenario {
  async run(): Promise<void> {
    const reader = glowReader()
    expect(!!reader.testImage, "testImage (Props/med-label.png) is assigned").toBe(true)
    reader.useTestImage = true
    reader.activeTestImage = 1
    const logStart = reader.panelLog.length

    const report = await reader.readThis()
    expect(report !== null, "read ran (not busy)").toBe(true)
    // The raw reply is the evidence for leaf/results.md: always log it, pass or fail.
    print("[Glow C1] source: " + report!.source)
    print("[Glow C1] raw reply: " + report!.rawReply)
    print("[Glow C1] panel: " + reader.panel)
    print("[Glow C1] " + report!.ms + " ms, error: " + (report!.error || "none"))

    expect(report!.source.indexOf("med-label.png") !== -1, "sent the test image, not the camera").toBe(true)
    expect(report!.error, "no error").toBe("")
    expect(report!.decision !== null && report!.decision.action, "gate decision").toBe("read")
    for (const phrase of MED_LABEL_KEY_PHRASES) {
      expect(squash(reader.panel).indexOf(phrase) !== -1, "panel shows \"" + phrase + "\"").toBe(true)
    }
    expect(squash(reader.panel), "panel shows the label word for word").toBe(squash(MED_LABEL_LINES.join("\n")))
    expect(reader.session.state, "session state").toBe("reading")

    // Only "Reading..." was shown before the gate decided.
    const shown = reader.panelLog.slice(logStart)
    expect(shown.length, "panel updates").toBe(2)
    expect(shown[0], "first update").toBe(MSG_READING)
    print("[Glow C1] PASS")
  }
}
