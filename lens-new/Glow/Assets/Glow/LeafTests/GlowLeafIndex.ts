// GlowLeafIndex.ts — registers Glow's done-criteria LEAF scenarios (design brief section 6). Test-only.

import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"
import {GlowC1ReadVerbatimScenario} from "../LeafScenarios/GlowC1ReadVerbatimScenario"
import {GlowC2NoGuessScenario} from "../LeafScenarios/GlowC2NoGuessScenario"

@component
export class GlowLeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    {id: "glow-c1-read-verbatim", typename: GlowC1ReadVerbatimScenario.getTypeName()},
    {id: "glow-c2-no-guess", typename: GlowC2NoGuessScenario.getTypeName()},
  ]
}
