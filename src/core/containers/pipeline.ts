/**
 * Container artifact pipeline — outcome, gate and validation requirements for each
 * FlowGate pipeline point.
 *
 * A Container is an artifact that provides parity at every FlowGate stage/gate.
 * FlowGate owns the process definition (stages, gates, checks); this table maps
 * each step to the outcome requirements, the validation requirements and the
 * static FlowGate check ids it is validated against. Gate satisfaction is
 * recorded per artifact revision from observed FlowGate state (see observe.ts /
 * artifact.ts), never inferred.
 *
 * v1.1.0 (FlowGate 0.4.0-rc.1 port): the table moved from the AI OS desktop
 * repository (`settings/container-artifact-pipeline.json`) into FlowGate core so
 * the pipeline and the containers parity artifact are versioned, built and
 * pinned together. GR gained `gr.roadmapScale` (an existing gate check that was
 * missing from the 1.0.0 map).
 */

export const CONTAINER_PIPELINE_SCHEMA = 'aios.container-artifact-pipeline/1'
export const CONTAINER_PIPELINE_VERSION = '1.1.0'

export interface ContainerPipelineStep {
  stage: string
  stageLabel: string
  gate: string | null
  gateLabel: string | null
  approval: string | null
  alsoGates?: string[]
  outcome: string
  required: string[]
  validation: string[]
  checks: string[]
}

export interface ContainerPipelineDefinition {
  schema: string
  version: string
  description: string
  steps: ContainerPipelineStep[]
}

export const CONTAINER_PIPELINE_DEFINITION: ContainerPipelineDefinition = {
  schema: CONTAINER_PIPELINE_SCHEMA,
  version: CONTAINER_PIPELINE_VERSION,
  description:
    'Pipeline steps for the Container artifact. Each step maps its outcome, required evidence and validation to a FlowGate stage/gate and its static check ids (src/core/artifacts/checks.ts). FlowGate owns the process definition; gate satisfaction is recorded per artifact revision from observed FlowGate state, never inferred.',
  steps: [
    {
      stage: 'roadmap',
      stageLabel: 'Project roadmap',
      gate: 'GR',
      gateLabel: 'Project roadmap approval',
      approval: 'human',
      outcome: 'Approved project roadmap: capability split, MVP line, dependency order and C0 skeleton defined.',
      required: [
        'Project clarification captured',
        'Capability split and roadmap entries drafted',
        'MVP cut, dependency order and C0 skeleton identified',
      ],
      validation: [
        'GR checks pass: gr.projectClarify, gr.roadmapEntries, gr.roadmapMvp, gr.roadmapMvpCut, gr.roadmapDeps, gr.roadmapC0, gr.roadmapScale',
        'Owner approves the roadmap (GR)',
      ],
      checks: ['gr.projectClarify', 'gr.roadmapEntries', 'gr.roadmapMvp', 'gr.roadmapMvpCut', 'gr.roadmapDeps', 'gr.roadmapC0', 'gr.roadmapScale'],
    },
    {
      stage: 'S0',
      stageLabel: 'Scoping',
      gate: 'G0',
      gateLabel: 'Kickoff',
      approval: 'auto',
      outcome: 'Change record exists with a clear title, contract, complexity/risk levels and change directory.',
      required: [
        'Change created from the requested outcome',
        'Title, contract and complexity/risk levels set',
        'Change directory and S0 artifacts (proposal.md, status.json) exist',
      ],
      validation: ['G0 checks pass: g0.changeDir, g0.title, g0.contract, g0.levels'],
      checks: ['g0.changeDir', 'g0.title', 'g0.contract', 'g0.levels'],
    },
    {
      stage: 'S1',
      stageLabel: 'Clarify',
      gate: 'G1',
      gateLabel: 'Requirements sign-off',
      approval: 'human',
      outcome: 'Requirements clarified: scenarios, acceptance criteria, boundaries and open questions resolved or recorded.',
      required: [
        'clarify.md and incremental spec draft exist',
        'Scenarios/acceptance criteria and out-of-scope boundaries defined',
        'Open questions answered or recorded',
      ],
      validation: [
        'G1 checks pass: g1.clarifyRounds, g1.sixElements, g1.scenarioCoverage, g1.vagueTerms, g1.openQuestions, g1.outOfScope, g1.factsCitations, g1.qaChanged, g1.specFormat, g1.coreSkills',
        'Owner approves requirements (G1)',
      ],
      checks: [
        'g1.clarifyRounds',
        'g1.sixElements',
        'g1.scenarioCoverage',
        'g1.vagueTerms',
        'g1.openQuestions',
        'g1.outOfScope',
        'g1.factsCitations',
        'g1.qaChanged',
        'g1.specFormat',
        'g1.coreSkills',
      ],
    },
    {
      stage: 'S2',
      stageLabel: 'Context',
      gate: 'G2',
      gateLabel: 'Context',
      approval: 'auto',
      outcome: 'Context captured: project commands executable-shaped, baseline recorded and citations fresh.',
      required: ['context.md grounded in citations', 'Project commands executable-shaped', 'Baseline recorded'],
      validation: ['G2 checks pass: g2.contextSections, g2.contextCitations, g2.projectCommands, g2.baseline, g2.citationsFresh'],
      checks: ['g2.contextSections', 'g2.contextCitations', 'g2.projectCommands', 'g2.baseline', 'g2.citationsFresh'],
    },
    {
      stage: 'S3',
      stageLabel: 'Design & Plan',
      gate: 'G3',
      gateLabel: 'Plan approval',
      approval: 'human',
      outcome: 'Approved design, risk register, task cards and execution plan with rollback and traceability.',
      required: [
        'Design alternatives/recommendation, risk register and rollback plan',
        'Task cards with verify commands, traceability and execution plan',
        'New files within scope; frozen artifacts unchanged',
      ],
      validation: [
        'G3 checks pass: g3.design, g3.risk, g3.rollbackPlan, g3.taskCards, g3.taskCount, g3.traceability, g3.verifyCommands, g3.executionPlan, g3.newFiles, g3.coreSkills, g3.cleanWorktree, g3.frozenArtifacts, g3.testNoneRisk',
        'Owner approves design and plan (G3)',
      ],
      checks: [
        'g3.design',
        'g3.risk',
        'g3.rollbackPlan',
        'g3.taskCards',
        'g3.taskCount',
        'g3.traceability',
        'g3.verifyCommands',
        'g3.executionPlan',
        'g3.newFiles',
        'g3.coreSkills',
        'g3.cleanWorktree',
        'g3.frozenArtifacts',
        'g3.testNoneRisk',
      ],
    },
    {
      stage: 'S4',
      stageLabel: 'Build',
      gate: 'G4',
      gateLabel: 'Execution completion',
      approval: 'auto',
      alsoGates: ['TG'],
      outcome:
        'Tasks executed inside the authorized scope with claimed tasks, RED-to-GREEN verification receipts and review; execution completion reached.',
      required: [
        'Task claimed before writes (flow_task_start) and scope respected',
        'Fresh verification receipts (flow_verify RED then GREEN)',
        'Task gates (TG) and reviews recorded; execution graph complete',
      ],
      validation: [
        'FlowGate task gate TG: verify receipts fresh, scope check, TDD RED-to-GREEN, review recorded',
        'G4 execution completion (engine state); evidence receipts and review records',
      ],
      checks: [],
    },
    {
      stage: 'S5',
      stageLabel: 'Verify',
      gate: 'G5',
      gateLabel: 'Verification',
      approval: 'auto',
      outcome: 'Integrated verification: full tests, lint/build, scenarios and runtime evidence with a final review record.',
      required: [
        'Full test suite executed after the last change',
        'Lint/build and scenario coverage evidence',
        'Runtime evidence attached; final review record',
      ],
      validation: ['G5 checks pass: g5.fullTests, g5.lintBuild, g5.scenarios, g5.runtime, g5.finalReview'],
      checks: ['g5.fullTests', 'g5.lintBuild', 'g5.scenarios', 'g5.runtime', 'g5.finalReview'],
    },
    {
      stage: 'S6',
      stageLabel: 'Ship',
      gate: 'G6',
      gateLabel: 'Delivery approval',
      approval: 'human',
      outcome: 'Delivery approved: report, handoff and archive, with the product release recording member Containers at pinned revisions.',
      required: [
        'Delivery report and handoff/archived specs',
        'Task completion, reviews, risks and scenarios accounted; no tamper or unrecorded external changes',
        'Owner approves delivery (G6); release records member Containers at pinned revisions',
      ],
      validation: [
        'G6 checks pass: g6.taskCompletion, g6.reviews, g6.risks, g6.scenarios, g6.manualEvidence, g6.tamper, g6.externalChanges, g6.g5Passed',
        'Owner approves delivery (G6)',
      ],
      checks: [
        'g6.taskCompletion',
        'g6.reviews',
        'g6.risks',
        'g6.scenarios',
        'g6.manualEvidence',
        'g6.tamper',
        'g6.externalChanges',
        'g6.g5Passed',
      ],
    },
    {
      stage: 'archived',
      stageLabel: 'Archived',
      gate: null,
      gateLabel: null,
      approval: null,
      outcome: 'Change archived with report, handoff and evidence retained; the container artifact revision is closed.',
      required: ['Change moved to archive', 'Report and handoff retained with resolvable evidence refs'],
      validation: ['Archive state present; artifacts and evidence refs retained'],
      checks: [],
    },
  ],
}
