// C4 Numbers preserved (design brief section 6, criterion 4).
// Real read of Props/med-label.png, then "say it simpler" through the REAL model (no canned reply).
// Pass = the simplified text is shown and NumberGuard's ordered list of numbers, doses, units, dates, phone numbers,
// frequencies and negatives is identical to the original's; the dose, frequency, duration, limit, quantity and date
// are each still there.
// If the model drops or changes a number, GlowReader falls back to the original and this scenario FAILS on
// "panel is on the simplified text": that is the safe outcome, but the criterion needs a rewrite that kept them. Rerun.
// Source lives in leaf/scenarios/; `npm run sync-core` copies it into lens-new/Glow/Assets/Glow/LeafScenarios/.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {numberSequence} from "../Core/NumberGuard"
import {MED_LABEL_NUMBER_PHRASES, squash} from "./GlowProps"
import {glowReader} from "./GlowC1ReadVerbatimScenario"

@component
export class GlowC4NumbersKeptScenario extends Scenario {
  async run(): Promise<void> {
    const reader = glowReader()
    expect(!!reader.testImage, "testImage (Props/med-label.png) is assigned").toBe(true)
    reader.useTestImage = true
    reader.activeTestImage = 1
    reader.showPanelOnRead = true
    reader.testSimplifyReply = null // the real model this time

    const report = await reader.readThis()
    expect(report !== null, "read ran (not busy)").toBe(true)
    expect(report!.error, "read: no error").toBe("")
    expect(report!.decision !== null && report!.decision.action, "read: gate decision").toBe("read")
    const original = report!.decision!.action === "read" ? report!.decision!.text : ""
    const originalPanel = squash(reader.pages.join("\n"))

    await reader.simplify()
    const simplified = squash(reader.pages.join("\n"))
    print("[Glow C4] simplified text: " + simplified)
    expect(reader.isSimplified, "panel is on the simplified text (the model's rewrite kept every number)").toBe(true)
    expect(reader.panelLabel, "SIMPLIFIED label").toBe("SIMPLIFIED")
    expect(simplified !== originalPanel, "the text really was rewritten").toBe(true)

    const a = numberSequence(original)
    const b = numberSequence(simplified)
    print("[Glow C4] original numbers (" + a.length + "): " + a.join(" "))
    print("[Glow C4] simplified numbers (" + b.length + "): " + b.join(" "))
    expect(a.length > 10, "the label has numbers to check").toBe(true)
    expect(b.join(" "), "every number, unit, date, frequency and negative is the same, in the same order").toBe(a.join(" "))
    for (const phrase of MED_LABEL_NUMBER_PHRASES) {
      for (const key of numberSequence(phrase)) {
        expect(b.indexOf(key) !== -1, "simplified text still has \"" + phrase + "\" (" + key + ")").toBe(true)
      }
    }
    reader.hide("leaf C4 done")
    print("[Glow C4] PASS")
  }
}
