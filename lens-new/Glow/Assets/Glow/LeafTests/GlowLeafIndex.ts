// GlowLeafIndex.ts — registers Glow's done-criteria LEAF scenarios (design brief section 6). Test-only.

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {GlowC1ReadVerbatimScenario} from "../LeafScenarios/GlowC1ReadVerbatimScenario"
import {GlowC2NoGuessScenario} from "../LeafScenarios/GlowC2NoGuessScenario"
import {GlowC3SimplifySucceedsScenario} from "../LeafScenarios/GlowC3SimplifySucceedsScenario"
import {GlowC3NumberGuardRejectsScenario} from "../LeafScenarios/GlowC3NumberGuardRejectsScenario"
import {GlowC4NumbersKeptScenario} from "../LeafScenarios/GlowC4NumbersKeptScenario"
import {GlowC5WordHelpScenario} from "../LeafScenarios/GlowC5WordHelpScenario"

@component
export class GlowLeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "glow-c1-read-verbatim", typename: GlowC1ReadVerbatimScenario.getTypeName()},
    {id: "glow-c2-no-guess", typename: GlowC2NoGuessScenario.getTypeName()},
    {id: "glow-c3-simplify-succeeds", typename: GlowC3SimplifySucceedsScenario.getTypeName()},
    {id: "glow-c3-numberguard-rejects", typename: GlowC3NumberGuardRejectsScenario.getTypeName()},
    {id: "glow-c4-numbers-kept", typename: GlowC4NumbersKeptScenario.getTypeName()},
    {id: "glow-c5-word-help", typename: GlowC5WordHelpScenario.getTypeName()},
  ]
}
