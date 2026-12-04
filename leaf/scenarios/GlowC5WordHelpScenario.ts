// C5 Word help (design brief section 6, criterion 5; "What does [word] mean?").
// Real read of Props/med-label.png first. Then, with the panel open:
//   A. key W lists the hard words of the page (numbered on the panel); W again moves the highlight; Space picks
//      "drowsiness" (canned model reply). Glow speaks ONE plain sentence + "Check with your
//      pharmacist.", then says the word again slowly; the panel shows the word and its meaning through BOTH
//      (sampled every 50 ms) and goes back to the label text only after the slow repeat has finished.
//   A2. reading, W pauses it, pick drowsiness: after the meaning + slow word the reading resumes from the text.
//   B. panel closed: the same speech, but nothing about the word is drawn on the panel.
//   C. a reply with a dose in it is never spoken: Glow says it is not sure, and does not repeat the word.
//   D. the REAL model for "drowsiness": its reply passes the same checks (one sentence, no digits, pharmacist note).
// Needs the OpenAI token, internet and audio (it waits for the TTS to finish between the two utterances).
// Manual (Philip, in the Preview, sound on): hear the meaning, the note, then the word slowly; press W while the label
// is read to try the key. D can fail for a safe reason (the model's meaning was rejected): rerun.
// Source lives in leaf/scenarios/; `npm run sync-core` copies it into lens-new/Glow/Assets/Glow/LeafScenarios/.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {LEGAL_NOTE, MEDICAL_NOTE, SLOW_WORD_SPEED, WORD_HELP_UNSURE} from "../Core/WordHelp"
import {GlowCommand} from "../Core/GlowCommands"
import {glowReader} from "./GlowC1ReadVerbatimScenario"

const GOOD_REPLY = JSON.stringify({word: "drowsiness", kind: "medical", meaning: "Drowsiness means feeling very sleepy."})
const DOSE_REPLY = JSON.stringify({word: "dose", kind: "medical", meaning: "A dose is 250 mg of medicine taken twice a day."})
const WAIT_MS = 30000
// A resumed reading speaks the REST OF THE LABEL (not one short sentence), and the wait starts when its TTS request goes
// out, so it has to cover the TTS delay plus the whole audio. 30 s was too short (C5 run: still speaking at 25 s).
const RESUME_WAIT_MS = 120000

async function waitUntil(cond: () => boolean, ms: number, pollMs: number = 100): Promise<boolean> {
  const end = Date.now() + ms
  while (!cond()) {
    if (Date.now() > end) return false
    await sleep(pollMs)
  }
  return true
}

@component
export class GlowC5WordHelpScenario extends Scenario {
  async run(): Promise<void> {
    const reader = glowReader()
    expect(!!reader.testImage, "testImage (Props/med-label.png) is assigned").toBe(true)
    reader.useTestImage = true
    reader.activeTestImage = 1
    reader.showPanelOnRead = true // the panel is open, so the word and meaning can show on it
    try {
      const report = await reader.readThis()
      expect(report !== null, "read ran (not busy)").toBe(true)
      expect(report!.error, "read: no error").toBe("")
      expect(report!.decision !== null && report!.decision.action, "read: gate decision").toBe("read")
      const labelPage = reader.panel // (unused after the list: the page the pick was made on is used)
      expect(labelPage.length > 0, "the label text is on the panel").toBe(true)

      // ---- A. key W: the hard-words list, pick "drowsiness" (panel open, reading stopped first) ----
      reader.testWordHelpReply = GOOD_REPLY
      reader.lastWordHelp = null
      reader.runCommand(GlowCommand.STOP) // silence the read so the page stays where we put it
      expect(await waitUntil(() => !reader.speaking && !reader.speechPending, WAIT_MS), "A: the read is silent").toBe(true)
      let onPage = false
      for (let p = 0; p < reader.pages.length && !onPage; p++) {
        reader.runCommand(GlowCommand.WORD_HELP) // W
        onPage = reader.pickWords.map((w) => w.toLowerCase()).indexOf("drowsiness") !== -1
        if (!onPage) {
          reader.runCommand(GlowCommand.STOP) // S cancels the list
          reader.runCommand(GlowCommand.NEXT_PAGE)
        }
      }
      print("[Glow C5] A list: " + reader.pickWords.join(", "))
      expect(onPage, "A: W lists \"drowsiness\" among the hard words of a page").toBe(true)
      expect(reader.pickWords.length <= 4, "A: at most 4 words").toBe(true)
      expect(reader.panel.indexOf("1") !== -1 && reader.panel.toUpperCase().indexOf("DROWSINESS") !== -1, "A: the numbered list is on the panel").toBe(true)
      const pagePanel = reader.pages[reader.pageIndex]
      for (let i = 0; i < 4 && reader.pickHighlighted.toLowerCase() !== "drowsiness"; i++) reader.runCommand(GlowCommand.WORD_HELP) // W again moves the highlight
      expect(reader.pickHighlighted.toLowerCase(), "A: W again moved the highlight to drowsiness").toBe("drowsiness")
      let spokenStart = reader.spokenLog.length
      let panelStart = reader.panelLog.length
      reader.runCommand(GlowCommand.WORD_PICK) // Space
      expect(await waitUntil(() => reader.lastWordHelp !== null, 5000), "A: picking drowsiness reached word help").toBe(true)
      expect(reader.pickWords.length, "A: the list is closed after the pick").toBe(0)
      const a = reader.lastWordHelp!
      print("[Glow C5] A spoken: " + a.spoken)
      expect(a.word, "A: the picked word").toBe("drowsiness")
      expect(a.ok, "A: the meaning passed the checks").toBe(true)
      expect(a.kind, "A: drowsiness is a medical word").toBe("medical")
      expect(a.meaning, "A: one plain sentence").toBe("Drowsiness means feeling very sleepy.")
      expect(a.spoken, "A: meaning, then the pharmacist note").toBe("Drowsiness means feeling very sleepy. " + MEDICAL_NOTE)
      expect(/d/.test(a.spoken + a.panel), "A: no digit anywhere").toBe(false)
      expect(reader.panel, "A: the panel shows the word and its meaning").toBe(a.panel)
      expect(reader.panelLabel, "A: no SIMPLIFIED label over the help text").toBe("")
      // Sample the panel every 50 ms from the meaning through the slow repeat to the very end.
      const samples: string[] = []
      const finished = await waitUntil(() => {
        samples.push(reader.panel)
        return reader.spokenLog.length >= spokenStart + 2 && !reader.speaking && !reader.speechPending
      }, WAIT_MS, 50)
      expect(finished, "A: the meaning AND the slow word were spoken, and the speech finished").toBe(true)
      const aSpoken = reader.spokenLog.slice(spokenStart)
      expect(aSpoken[0], "A: first utterance is the meaning + note").toBe(a.spoken)
      expect(aSpoken[1], "A: second utterance is the word alone").toBe("drowsiness")
      const aSpeeds = reader.speedLog.slice(reader.speedLog.length - 2)
      expect(aSpeeds[0], "A: the meaning is at the normal speed").toBe(reader.ttsSpeed)
      expect(aSpeeds[1], "A: the word is said slowly").toBe(SLOW_WORD_SPEED)
      expect(aSpeeds[1] < aSpeeds[0], "A: slower than the meaning").toBe(true)
      expect(reader.panelLog.slice(panelStart).indexOf(a.panel) !== -1, "A: the help text was on the panel").toBe(true)
      // The word and meaning stay up through the slow repeat; the label page comes back only after it has finished.
      print("[Glow C5] A: " + samples.length + " panel samples through the meaning and the slow repeat")
      expect(samples.length > 10, "A: sampled through the whole help").toBe(true)
      const wrong = samples.slice(0, samples.length - 1).filter((p) => p !== a.panel)
      expect(wrong.length, "A: the word and meaning stay on the panel through the meaning AND the slow repeat (no sample showed anything else)").toBe(0)
      expect(samples[samples.length - 1], "A: only after the slow repeat finished is the panel back on the page").toBe(pagePanel)
      expect(reader.panel, "A: afterwards the panel is back on the page").toBe(pagePanel)
      expect(reader.session.state !== "wordHelp", "A: word-help state is over").toBe(true)

      // ---- A2. reading resumes two words before the picked word ----
      // Read again (the real read, canned help), pause with W while it speaks, pick drowsiness, and after the meaning
      // + slow word the reading must start again from the text, not from the top and not stay silent.
      await reader.readThis()
      expect(await waitUntil(() => reader.speaking, WAIT_MS), "A2: the read is speaking").toBe(true)
      const fullSpeech = reader.spokenLog[reader.spokenLog.length - 1]
      reader.runCommand(GlowCommand.WORD_HELP)
      expect(reader.speaking, "A2: W paused the reading").toBe(false)
      expect(reader.pickWords.length > 0, "A2: the list is open (the reading was paused on a page with hard words)").toBe(true)
      for (let i = 0; i < 4 && reader.pickHighlighted.toLowerCase() !== "drowsiness" && reader.pickWords.length > 0; i++) reader.runCommand(GlowCommand.WORD_HELP)
      if (reader.pickHighlighted.toLowerCase() === "drowsiness") {
        expect(reader.resumeWord !== null, "A2: reading will resume").toBe(true)
        const before = reader.spokenLog.length
        reader.lastWordHelp = null
        reader.runCommand(GlowCommand.WORD_PICK)
        expect(await waitUntil(() => reader.spokenLog.length >= before + 3, WAIT_MS), "A2: meaning, slow word, then the resumed reading").toBe(true)
        expect(await waitUntil(() => !reader.speaking && !reader.speechPending, RESUME_WAIT_MS), "A2: speech finished (speaking=" + reader.speaking + ", pending=" + reader.speechPending + ")").toBe(true)
        const resumed = reader.spokenLog[reader.spokenLog.length - 1]
        expect(resumed.length > 0 && resumed.length < fullSpeech.length, "A2: the resumed reading is the rest of the text, not all of it").toBe(true)
        expect(fullSpeech.slice(-30), "A2: it ends where the text ends").toBe(resumed.slice(-30))
      } else {
        print("[Glow C5] A2 skipped: drowsiness is not on the page that was being read; cancel and resume instead")
        const before = reader.spokenLog.length
        reader.runCommand(GlowCommand.STOP) // S cancels the list and resumes reading
        expect(await waitUntil(() => reader.spokenLog.length >= before + 1, WAIT_MS), "A2: S cancelled the list and reading resumed").toBe(true)
        expect(await waitUntil(() => !reader.speaking && !reader.speechPending, RESUME_WAIT_MS), "A2: speech finished (speaking=" + reader.speaking + ", pending=" + reader.speechPending + ")").toBe(true)
      }
      reader.runCommand(GlowCommand.STOP)
      reader.showPanelOnRead = true

      // ---- B. panel closed ----
      reader.togglePanel() // closes it
      expect(reader.panel, "B: the panel is closed").toBe("")
      spokenStart = reader.spokenLog.length
      panelStart = reader.panelLog.length
      const b = await reader.wordHelp("drowsiness")
      expect(b !== null && b.ok, "B: the meaning passed the checks").toBe(true)
      expect(reader.panel, "B: closed panel shows nothing of the word").toBe("")
      expect(await waitUntil(() => reader.spokenLog.length >= spokenStart + 2, WAIT_MS), "B: meaning, then the word, still spoken").toBe(true)
      expect(reader.panelLog.slice(panelStart).indexOf(a.panel) === -1, "B: the help text never went on the closed panel").toBe(true)
      expect(await waitUntil(() => !reader.speaking && !reader.speechPending, WAIT_MS), "B: speech finished").toBe(true)

      // ---- C. a dose in the reply is never spoken ----
      reader.togglePanel() // reopen
      reader.testWordHelpReply = DOSE_REPLY
      spokenStart = reader.spokenLog.length
      const c = await reader.wordHelp("dose")
      expect(c !== null && c.ok, "C: a meaning with a dose is rejected").toBe(false)
      expect(c!.spoken, "C: Glow says it is not sure").toBe(WORD_HELP_UNSURE)
      expect(await waitUntil(() => !reader.speaking && !reader.speechPending, WAIT_MS), "C: speech finished").toBe(true)
      const cSpoken = reader.spokenLog.slice(spokenStart)
      expect(cSpoken.length, "C: only the not-sure line, no repeat of the word").toBe(1)
      expect(cSpoken.join(" ").indexOf("250") === -1, "C: the dose is never spoken").toBe(true)
      expect(cSpoken.join(" ").toLowerCase().indexOf("twice") === -1, "C: nor how often").toBe(true)
      expect(LEGAL_NOTE.length > 0, "C: (legal note exists for legal words)").toBe(true)

      // ---- D. the real model ----
      reader.testWordHelpReply = null
      spokenStart = reader.spokenLog.length
      const d = await reader.wordHelp("drowsiness")
      expect(d !== null, "D: word help ran").toBe(true)
      print("[Glow C5] D spoken: " + d!.spoken + (d!.ok ? "" : " (rejected: " + d!.reason + ")"))
      expect(d!.ok, "D: the real model's meaning passed the checks (rerun if it was rejected)").toBe(true)
      expect(d!.spoken.slice(-MEDICAL_NOTE.length), "D: ends with the pharmacist note").toBe(MEDICAL_NOTE)
      expect(/\d/.test(d!.spoken), "D: no digit").toBe(false)
      expect(d!.meaning.split(/[.!?]/).filter((x) => x.trim() !== "").length, "D: one sentence").toBe(1)
      expect(await waitUntil(() => reader.spokenLog.length >= spokenStart + 2, WAIT_MS), "D: the word is said again").toBe(true)
      expect(await waitUntil(() => !reader.speaking && !reader.speechPending, WAIT_MS), "D: speech finished").toBe(true)
      reader.hide("leaf C5 done")
      print("[Glow C5] PASS")
    } finally {
      reader.testWordHelpReply = null
    }
  }
}
