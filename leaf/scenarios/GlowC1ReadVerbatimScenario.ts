// C1 Read verbatim (design brief section 6, criterion 1; text-panel part, TTS + highlight come later).
// Test image switch ON, test image 1 = Props/med-label.png. "Read this" goes through the real path:
// switch -> texture -> OpenAI vision via RSG -> ReadResult -> ConfidenceGate -> panel.
// Pass = gate says read, and the panel pages (max 6 lines each) show the label word for word (whitespace-insensitive),
// including the three key phrases.
// Source lives in leaf/scenarios/; `npm run sync-core` copies it into lens-new/Glow/Assets/Glow/LeafScenarios/.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {GlowReader, MSG_READING} from "../GlowReader"
import {MAX_LINES} from "../Core/PanelPager"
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
    reader.showPanelOnRead = true // this scenario checks the text pages, so the panel must show them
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
    // The panel shows the text in pages of at most 6 lines (docs/decisions.md, "Keeps the center of
    // view open"); together the pages must be the label word for word.
    const all = squash(reader.pages.join("\n"))
    print("[Glow C1] pages: " + reader.pages.length)
    for (const phrase of MED_LABEL_KEY_PHRASES) {
      expect(all.indexOf(phrase) !== -1, "pages show \"" + phrase + "\"").toBe(true)
    }
    expect(all, "pages show the label word for word").toBe(squash(MED_LABEL_LINES.join("\n")))
    for (let i = 0; i < reader.pages.length; i++) {
      expect(reader.pages[i].split("\n").length <= MAX_LINES, "page " + (i + 1) + " has at most 6 lines").toBe(true)
    }
    expect(reader.pageIndex, "starts on page 1").toBe(0)
    expect(reader.panel, "panel shows page 1").toBe(reader.pages[0])
    expect(reader.session.state, "session state").toBe("reading")

    // Only "Reading..." was shown before the gate decided, then page 1.
    const shown = reader.panelLog.slice(logStart)
    expect(shown.length, "panel updates").toBe(2)
    expect(shown[0], "first update").toBe(MSG_READING)
    expect(shown[1], "second update is page 1").toBe(reader.pages[0])

    // "next" moves on; "hide" clears at once.
    reader.onVoice("next")
    expect(reader.pageIndex, "\"next\" goes to page 2").toBe(reader.pages.length > 1 ? 1 : 0)
    reader.onVoice("hide")
    expect(reader.panel, "\"hide\" clears the panel").toBe("")
    expect(reader.session.state, "\"hide\" returns to idle").toBe("idle")
    print("[Glow C1] PASS")
  }
}
