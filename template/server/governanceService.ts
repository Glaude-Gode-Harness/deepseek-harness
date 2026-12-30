import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { Type } from "@google/genai";
import type { FunctionDeclaration } from "@google/genai";
import type {
  AdvancedModelSettings,
  AdvisorSystemOutputType,
  AssistantUIAction,
  ConcurrencySample,
  ConsumerTierId,
  ExecutionStageInfo,
  GovernanceAuditEvent,
  GovernanceSnapshot,
  KnowledgeQuestion,
  MarketplaceApp,
  PlanningConcern,
  ProductTierDefinition,
  ProductTierId,
  ReadinessFactor,
  SalesRecommendation,
  TrialRecord,
  VelocitySnapshot,
  WorkflowWorkRecord,
} from "../shared/governanceTypes.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, "..", "data");
const STORE_FILE = path.resolve(DATA_DIR, "governance-state.json");

const BOOST_DURATION_MS = 24 * 60 * 60 * 1000;

interface PersistedGovernanceState {
  schemaVersion?: number;
  customerName: string;
  customerEmail: string;
  paidConsumerTier: ConsumerTierId;
  developerEnrolled: boolean;
  pricingOverrides: Record<ProductTierId, number>;
  activatedAppIds: string[];
  trials: TrialRecord[];
  recommendations: SalesRecommendation[];
  currentActiveAgents: number;
  concurrencySamples: ConcurrencySample[];
  readinessFactors: ReadinessFactor[];
  concerns: PlanningConcern[];
  knowledgeQuestions: KnowledgeQuestion[];
  customApps: MarketplaceApp[];
  workflowRecords: WorkflowWorkRecord[];
  auditLog: GovernanceAuditEvent[];
  advancedSettings: AdvancedModelSettings;
}

const PERSONAL_ADVISOR_CAPABILITIES = [
  "Creates Plans",
  "Researches Ideas",
  "Validates Concepts",
  "Generates Market Data",
  "Analyzes Competition",
  "Concern & question knowledge graph",
  "Structured inputs and outputs",
  "Desktop voice and chat",
  "Basic memory",
  "Structured data contracts & governed tool access",
];

const SMB_INCREMENTAL = [
  "Vertical intelligence",
  "Small business intelligence",
  "Project Lab",
  "Research, planning and review workflows",
  "Business knowledge graph",
];

const ENTERPRISE_INCREMENTAL = [
  "Enterprise intelligence",
  "Governance and resource policies",
  "Advanced planning and dependency management",
  "Evidence and approval workflows",
];

const DEVELOPER_CAPABILITIES = [
  "Paid intelligence for application development",
  "Vertical SDK access",
  "Plugin creation and packaging",
  "Development workspace",
  "App submission and publishing workflow",
  "Marketplace distribution subject to approval",
  "Structured data contracts & governed tool access",
];

const DEFAULT_PRICES: Record<ProductTierId, number> = {
  base_intelligence: 0,
  small_business_advisor: 49,
  enterprise_advisor: 199,
  developer_intelligence: 79,
};

function createDefaultReadinessFactors(): ReadinessFactor[] {
  return [
    {
      key: "goal_clarity",
      label: "Value proposition & timing clarity",
      ready: false,
      detail: "Awaiting customer answers on what value you add and when you deliver it.",
    },
    {
      key: "dependency_readiness",
      label: "Business model friction & market data",
      ready: false,
      detail: "Awaiting market/competition research and founder decision on business model friction removal.",
    },
    {
      key: "resolved_concerns",
      label: "Resolved concerns",
      ready: false,
      detail: "Open preparation concerns remain in the knowledge graph.",
    },
    {
      key: "validated_handoffs",
      label: "Acquisition, validation & feedback loops",
      ready: false,
      detail: "Awaiting concept validation plus customer acquisition and feedback loop definitions.",
    },
    {
      key: "available_resources",
      label: "Available resources",
      ready: true,
      detail: "Workspace compute and structured storage resources are ready.",
    },
    {
      key: "required_approvals",
      label: "Execution plan & approval gates",
      ready: false,
      detail: "Sequenced execution plan and governance approval checkpoints are pending.",
    },
    {
      key: "active_gates",
      label: "Active gates",
      ready: true,
      detail: "No emergency stop gates are blocking execution.",
    },
  ];
}

function createDefaultConcerns(): PlanningConcern[] {
  return [
    {
      id: "concern-value-model",
      factorKey: "goal_clarity",
      title: "Unresolved value added & delivery timing",
      blockingReason:
        "The Advisor can research ideas, but cannot decide what differentiated value you add or when you deliver it in the customer workflow.",
      recommendedPlanningWork:
        "Run Advisor idea research, then answer what value you add and when you add it (no purchase required).",
      resolved: false,
    },
    {
      id: "concern-business-friction",
      factorKey: "dependency_readiness",
      title: "Unresolved business model friction & competitive gap",
      blockingReason:
        "The Advisor can generate market data and analyze competition, but cannot decide which friction you will remove from the business model.",
      recommendedPlanningWork:
        "Generate market data and competitor analysis, then define the exact business model friction you remove.",
      resolved: false,
    },
    {
      id: "concern-acquisition-feedback",
      factorKey: "validated_handoffs",
      title: "Missing customer acquisition & feedback loops",
      blockingReason:
        "The Advisor can validate concept structure, but cannot invent your customer acquisition channel or real feedback loops.",
      recommendedPlanningWork:
        "Validate the concept, then record how you acquire customers and which feedback loops verify outcomes.",
      resolved: false,
    },
    {
      id: "concern-execution-plan",
      factorKey: "required_approvals",
      title: "Execution plan & milestone gates not sequenced",
      blockingReason:
        "Parallel agents require a sequenced execution plan with validated milestones and approval gates before scaling.",
      recommendedPlanningWork:
        "Have Personal Advisor create the structured execution plan once core business decisions are recorded.",
      resolved: false,
    },
  ];
}

function createDefaultKnowledgeQuestions(): KnowledgeQuestion[] {
  return [
    {
      id: "q-research-idea",
      concernId: "concern-value-model",
      factorKey: "goal_clarity",
      topic: "research_ideas",
      topicLabel: "Idea Research",
      prompt: "What adjacent demand signals, buyer pain points, and reference patterns inform this concept?",
      answerAuthority: "advisor_research",
      systemOutputType: "research_idea",
      systemOutputLabel: "Research Idea",
      dependsOnQuestionIds: [],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-value-added",
      concernId: "concern-value-model",
      factorKey: "goal_clarity",
      topic: "value_added",
      topicLabel: "What Value You Add",
      prompt: "What specific value do you add that customers cannot easily replicate or replace?",
      answerAuthority: "customer_required",
      whyAdvisorCannotAnswer:
        "The Advisor cannot decide your unique value proposition—only you know what real advantage you commit to delivering.",
      dependsOnQuestionIds: ["q-research-idea"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-value-timing",
      concernId: "concern-value-model",
      factorKey: "goal_clarity",
      topic: "value_timing",
      topicLabel: "When You Add Value",
      prompt: "When exactly in the customer's workflow or buying journey do you deliver that value?",
      answerAuthority: "customer_required",
      whyAdvisorCannotAnswer:
        "Delivery timing depends on your operating model and the exact trigger moment you choose to own.",
      dependsOnQuestionIds: ["q-value-added"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-market-data",
      concernId: "concern-business-friction",
      factorKey: "dependency_readiness",
      topic: "market_data",
      topicLabel: "Market Data",
      prompt: "What market sizing, buyer segments, and structural pricing benchmarks apply to this space?",
      answerAuthority: "advisor_research",
      systemOutputType: "generate_market_data",
      systemOutputLabel: "Generate Market Data",
      dependsOnQuestionIds: [],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-analyze-competition",
      concernId: "concern-business-friction",
      factorKey: "dependency_readiness",
      topic: "competition",
      topicLabel: "Competitive Analysis",
      prompt: "Who are the primary competitors and where are the structural gaps in their offerings?",
      answerAuthority: "advisor_research",
      systemOutputType: "analyze_competition",
      systemOutputLabel: "Analyze Competition",
      dependsOnQuestionIds: ["q-market-data"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-friction-removal",
      concernId: "concern-business-friction",
      factorKey: "dependency_readiness",
      topic: "friction_removal",
      topicLabel: "Removing Business Model Friction",
      prompt: "What specific friction are you removing from the business model, onboarding, or buying process?",
      answerAuthority: "customer_required",
      whyAdvisorCannotAnswer:
        "Choosing which commercial or operational friction to eliminate is a strategic business model decision only the founder can commit to.",
      dependsOnQuestionIds: ["q-market-data", "q-analyze-competition"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-validate-concept",
      concernId: "concern-acquisition-feedback",
      factorKey: "validated_handoffs",
      topic: "concept_validation",
      topicLabel: "Concept Validation",
      prompt: "Does the concept structure satisfy feasibility, scope clarity, and structured handoff validation?",
      answerAuthority: "advisor_research",
      systemOutputType: "validate_concept",
      systemOutputLabel: "Validate Concept",
      dependsOnQuestionIds: ["q-value-added"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-customer-acquisition",
      concernId: "concern-acquisition-feedback",
      factorKey: "validated_handoffs",
      topic: "customer_acquisition",
      topicLabel: "Customer Acquisition",
      prompt: "How will you acquire customers repeatably, and which channel earns their first commitment?",
      answerAuthority: "customer_required",
      whyAdvisorCannotAnswer:
        "The Advisor cannot fabricate your distribution advantage, relationships, or customer acquisition commitments.",
      dependsOnQuestionIds: ["q-friction-removal"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-feedback-loops",
      concernId: "concern-acquisition-feedback",
      factorKey: "validated_handoffs",
      topic: "feedback_loops",
      topicLabel: "Feedback Loops",
      prompt: "What customer feedback loops will prove real outcomes and continuously sharpen your offer?",
      answerAuthority: "customer_required",
      whyAdvisorCannotAnswer:
        "Only you can define which real customer signals and review cadences close your product learning loop.",
      dependsOnQuestionIds: ["q-customer-acquisition"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
    {
      id: "q-create-plan",
      concernId: "concern-execution-plan",
      factorKey: "required_approvals",
      topic: "execution_plan",
      topicLabel: "Structured Execution Plan",
      prompt: "What sequenced plan, milestones, and handoff gates convert these validated decisions into execution?",
      answerAuthority: "advisor_research",
      systemOutputType: "create_plan",
      systemOutputLabel: "Create Plan",
      dependsOnQuestionIds: ["q-value-timing", "q-feedback-loops"],
      status: "open",
      answer: null,
      answeredBy: null,
    },
  ];
}

function buildCatalog(prices: Record<ProductTierId, number>): ProductTierDefinition[] {
  return [
    {
      id: "base_intelligence",
      name: "Personal Advisor",
      audience: "For individual founders & operators preparing ideas and plans",
      tagline:
        "Creates plans, researches ideas, validates concepts, generates market data, and analyzes competition against your concern knowledge graph.",
      billingModel: "free",
      monthlyPriceUsd: 0,
      maxAgents: 1,
      rank: 1,
      trialEligible: false,
      trialDurationHours: 0,
      capabilities: [...PERSONAL_ADVISOR_CAPABILITIES],
      incrementalCapabilities: [...PERSONAL_ADVISOR_CAPABILITIES],
      businessOutcomes: [
        "Create plans, research ideas, validate concepts, generate market data, and analyze competition",
        "Inspect recorded concerns and resolve critical founder questions without requiring any purchase",
        "Earn execution stages and readiness progress inside a governed single-agent workspace",
      ],
      structuredContractSummary:
        "Single-agent Advisor outputs linked to the concern & question knowledge graph.",
      evidence: [
        {
          id: "ev-base-1",
          kind: "verified_capability",
          label: "Verified product capability",
          statement:
            "Generates plans, idea research, concept validation, market data, and competitive analysis at zero cost while tracking critical founder questions.",
        },
      ],
      previewWorkflow: {
        id: "base-knowledge-brief",
        title: "Personal Advisor Structured Plan & Research Brief",
        sampleGoal: "Research my concept, analyze competition, and map unresolved founder questions",
        expectedDeliverable:
          "Structured plan brief tied to the concern knowledge graph with explicit customer questions separated from Advisor research",
        steps: [
          "Inspect database concerns and question knowledge graph",
          "Run Advisor research, market data, and concept validation outputs",
          "Surface critical founder questions the Advisor cannot answer",
        ],
      },
    },
    {
      id: "small_business_advisor",
      name: "Small Business Advisor",
      audience: "For ready small business plans needing higher ceiling & vertical intelligence",
      tagline:
        "Adds Vertical & Small Business Intelligence, Project Lab, Business Knowledge Graph, and a 4-agent ceiling.",
      billingModel: "subscription",
      monthlyPriceUsd: prices.small_business_advisor,
      maxAgents: 4,
      rank: 2,
      trialEligible: true,
      trialDurationHours: 24,
      capabilities: [...PERSONAL_ADVISOR_CAPABILITIES, ...SMB_INCREMENTAL],
      incrementalCapabilities: [...SMB_INCREMENTAL],
      businessOutcomes: [
        "Raise your authorized concurrency ceiling to 4 agents once your project earns its execution stage",
        "Run structured research, planning, and review workflows inside Project Lab",
        "Organize clients, initiatives, and constraints inside a Business Knowledge Graph",
      ],
      structuredContractSummary:
        "Project Lab research/plan/review contracts linked to Business Knowledge Graph entities.",
      evidence: [
        {
          id: "ev-smb-1",
          kind: "verified_capability",
          label: "Verified product capability",
          statement:
            "Adds Project Lab planning workflows, vertical small-business intelligence, and a 4-agent ceiling. Never required to resolve planning concerns.",
        },
        {
          id: "ev-smb-2",
          kind: "labeled_example",
          label: "Labeled example demonstration",
          statement:
            "Example workflow: After resolving value, friction, and acquisition questions, a business owner uses a 24-hour Boost to run parallel Project Lab review workstreams.",
        },
      ],
      previewWorkflow: {
        id: "project-lab-plan",
        title: "Project Lab Research & Review Plan",
        sampleGoal: "Build a structured Q2 service expansion plan with review milestones",
        expectedDeliverable:
          "Structured Project Lab brief with vertical research checklist, dependency notes, and review criteria",
        steps: [
          "Structure validated business model inside Business Knowledge Graph",
          "Generate vertical small-business research brief",
          "Create reviewable Project Lab milestone plan",
        ],
      },
    },
    {
      id: "enterprise_advisor",
      name: "Enterprise Advisor",
      audience: "For multi-team execution needing enterprise governance & 8-agent ceiling",
      tagline:
        "Adds Enterprise Intelligence, governance & resource policies, advanced dependency management, and an 8-agent ceiling.",
      billingModel: "subscription",
      monthlyPriceUsd: prices.enterprise_advisor,
      maxAgents: 8,
      rank: 3,
      trialEligible: true,
      trialDurationHours: 24,
      capabilities: [...PERSONAL_ADVISOR_CAPABILITIES, ...SMB_INCREMENTAL, ...ENTERPRISE_INCREMENTAL],
      incrementalCapabilities: [...ENTERPRISE_INCREMENTAL],
      businessOutcomes: [
        "Raise your authorized ceiling to 8 concurrent agents as the project earns execution readiness",
        "Enforce formal governance, resource policies, and auditable approval workflows",
        "Coordinate cross-team dependencies and evidence packets at enterprise scale",
      ],
      structuredContractSummary:
        "Enterprise policy envelopes, cross-team dependency graphs, and auditable evidence approval bundles.",
      evidence: [
        {
          id: "ev-ent-1",
          kind: "verified_capability",
          label: "Verified product capability",
          statement:
            "Adds enterprise governance policies, dependency management, evidence/approval workflows, and an 8-agent concurrency ceiling.",
        },
        {
          id: "ev-ent-2",
          kind: "labeled_example",
          label: "Labeled example demonstration",
          statement:
            "Example workflow: An operations lead validates cross-department dependencies and attaches an evidence packet for formal sign-off before parallel execution begins.",
        },
      ],
      previewWorkflow: {
        id: "enterprise-evidence-approval",
        title: "Evidence & Approval Governance Pack",
        sampleGoal: "Prepare a cross-team rollout with resource policies and executive sign-off gates",
        expectedDeliverable:
          "Auditable governance package with dependency matrix, resource policy checks, and approval gate criteria",
        steps: [
          "Audit cross-team dependency readiness",
          "Apply governance and resource policy checks",
          "Assemble formal evidence packet for approval workflow",
        ],
      },
    },
    {
      id: "developer_intelligence",
      name: "Developer Intelligence",
      audience: "For builders creating governed vertical apps and plugins",
      tagline:
        "Separate developer enrollment with Vertical SDK, plugin packaging, and marketplace publishing.",
      billingModel: "developer_enrollment",
      monthlyPriceUsd: prices.developer_intelligence,
      maxAgents: 4,
      rank: 4,
      trialEligible: false,
      trialDurationHours: 0,
      capabilities: [...DEVELOPER_CAPABILITIES],
      incrementalCapabilities: [...DEVELOPER_CAPABILITIES],
      businessOutcomes: [
        "Build and package governed vertical plugins using the Vertical SDK",
        "Define typed input/output data contracts in the Development Workspace",
        "Submit applications for marketplace review and approved consumer distribution",
      ],
      structuredContractSummary:
        "Vertical SDK manifest, JSON schema data contracts, permission scopes, and marketplace review submission.",
      evidence: [
        {
          id: "ev-dev-1",
          kind: "verified_capability",
          label: "Verified product capability",
          statement:
            "Enforces separate developer enrollment to unlock plugin packaging, submission workflows, and governed marketplace review.",
        },
        {
          id: "ev-dev-2",
          kind: "labeled_example",
          label: "Labeled example demonstration",
          statement:
            "Example workflow: A vertical software builder packages a compliance checklist plugin with strict input/output schemas and submits it for marketplace approval.",
        },
      ],
      previewWorkflow: {
        id: "developer-sdk-package",
        title: "Vertical SDK Plugin Packaging",
        sampleGoal: "Package and submit a governed domain workflow app to the marketplace",
        expectedDeliverable:
          "Validated plugin manifest with data contract schemas queued for platform approval",
        steps: [
          "Define structured input/output data contract",
          "Package vertical workflow in Development Workspace",
          "Submit for marketplace governance review",
        ],
      },
    },
  ];
}

function buildBuiltInMarketplaceApps(prices: Record<ProductTierId, number>): MarketplaceApp[] {
  return [
    {
      id: "app-project-lab",
      name: "Project Lab Workflows",
      summary: "Structured research, planning, and milestone review cycles tailored for small businesses.",
      category: "Planning",
      requiredTier: "small_business_advisor",
      monthlyPriceUsd: 0,
      includedWithTier: true,
      workflowKey: "project-lab-plan",
      dataContract: {
        inputSchema: "{ goal: string, constraints: string[], reviewCriteria: string[] }",
        outputSchema: "{ planSummary: string, milestones: Milestone[], openRisks: Risk[] }",
      },
      author: "AI OS Platform",
      status: "approved",
      evidence: {
        id: "ev-app-1",
        kind: "verified_capability",
        label: "Verified capability",
        statement:
          "Included with Small Business Advisor (and accessible during an approved 24-hour Boost).",
      },
    },
    {
      id: "app-business-graph",
      name: "Business Knowledge Graph",
      summary: "Connects business goals, client accounts, deliverables, and review history into structured records.",
      category: "Knowledge Graph",
      requiredTier: "small_business_advisor",
      monthlyPriceUsd: 0,
      includedWithTier: true,
      workflowKey: "business-graph-brief",
      dataContract: {
        inputSchema: "{ entityName: string, businessGoal: string, dependencies: string[] }",
        outputSchema: "{ graphNodes: Node[], relationshipMap: Edge[], actionItems: string[] }",
      },
      author: "AI OS Platform",
      status: "approved",
      evidence: {
        id: "ev-app-2",
        kind: "labeled_example",
        label: "Labeled example demonstration",
        statement:
          "Example use: Consolidates validated client project notes into linked deliverables before team review.",
      },
    },
    {
      id: "app-evidence-approval",
      name: "Evidence & Approval Gate",
      summary: "Assembles verifiable evidence packets, resource policy checks, and formal sign-off checkpoints.",
      category: "Governance",
      requiredTier: "enterprise_advisor",
      monthlyPriceUsd: 0,
      includedWithTier: true,
      workflowKey: "enterprise-evidence-approval",
      dataContract: {
        inputSchema: "{ initiative: string, policyScope: string, requiredApprovers: string[] }",
        outputSchema: "{ evidencePacket: EvidenceItem[], policyChecks: Check[], approvalStatus: string }",
      },
      author: "AI OS Platform",
      status: "approved",
      evidence: {
        id: "ev-app-3",
        kind: "verified_capability",
        label: "Verified capability",
        statement:
          "Included with Enterprise Advisor (and accessible during an approved 24-hour Enterprise Boost).",
      },
    },
    {
      id: "app-dependency-orchestrator",
      name: "Dependency & Resource Orchestrator",
      summary: "Maps cross-team dependencies and validates handoffs before authorizing multi-agent deployment.",
      category: "Governance",
      requiredTier: "enterprise_advisor",
      monthlyPriceUsd: 0,
      includedWithTier: true,
      workflowKey: "dependency-readiness-audit",
      dataContract: {
        inputSchema: "{ workstreams: string[], handoffContracts: string[], resourceBudget: string }",
        outputSchema: "{ dependencyOrder: string[], blockingGates: string[], deploymentPlan: string }",
      },
      author: "AI OS Platform",
      status: "approved",
      evidence: {
        id: "ev-app-4",
        kind: "labeled_example",
        label: "Labeled example demonstration",
        statement:
          "Example use: Identifies blocked handoffs across engineering, legal, and finance prior to parallel execution.",
      },
    },
    {
      id: "app-vertical-sdk",
      name: "Vertical SDK Workbench",
      summary: "Create, package, and validate governed vertical plugins with typed contracts for marketplace review.",
      category: "Developer SDK",
      requiredTier: "developer_intelligence",
      monthlyPriceUsd: prices.developer_intelligence,
      includedWithTier: true,
      workflowKey: "developer-sdk-package",
      dataContract: {
        inputSchema: "{ pluginName: string, vertical: string, inputContract: string, outputContract: string }",
        outputSchema: "{ packageManifest: Manifest, validationChecks: string[], reviewStatus: string }",
      },
      author: "AI OS Developer Platform",
      status: "approved",
      evidence: {
        id: "ev-app-5",
        kind: "verified_capability",
        label: "Verified capability",
        statement:
          "Requires active Developer Intelligence enrollment; published apps remain subject to platform approval.",
      },
    },
  ];
}

function createInitialState(): PersistedGovernanceState {
  const now = Date.now();
  return {
    schemaVersion: 2,
    customerName: "Jason",
    customerEmail: "jason@proximitycapital.us",
    paidConsumerTier: "base_intelligence",
    developerEnrolled: false,
    pricingOverrides: { ...DEFAULT_PRICES },
    activatedAppIds: [],
    trials: [],
    recommendations: [],
    currentActiveAgents: 1,
    concurrencySamples: [
      { timestamp: now - 30 * 60 * 1000, activeAgents: 0 },
      { timestamp: now - 20 * 60 * 1000, activeAgents: 1 },
      { timestamp: now - 5 * 60 * 1000, activeAgents: 1 },
    ],
    readinessFactors: createDefaultReadinessFactors(),
    concerns: createDefaultConcerns(),
    knowledgeQuestions: createDefaultKnowledgeQuestions(),
    customApps: [],
    workflowRecords: [
      {
        id: "wf-seed-1",
        workflowKey: "base-knowledge-brief",
        workflowTitle: "Personal Advisor Concern Intake",
        productUsed: "base_intelligence",
        executedDuringTrial: false,
        goal: "Initialize project concern register and knowledge graph of critical questions",
        structuredOutput: {
          summary:
            "Baseline concern database initialized under Personal Advisor. Five Advisor research outputs are ready to run, and five critical founder questions await your answers.",
          deliverables: [
            "4 project concerns linked to readiness gates",
            "10-node question knowledge graph initialized (5 Advisor-answerable, 5 customer-required)",
          ],
          nextCheckpoints: [
            "Run Advisor outputs (Research Ideas, Market Data, Analyze Competition, Validate Concepts, Create Plans)",
            "Answer critical founder questions: value added, timing, friction removal, customer acquisition, and feedback loops",
          ],
        },
        createdAt: new Date(now - 25 * 60 * 1000).toISOString(),
      },
    ],
    auditLog: [
      {
        id: "evt-init",
        timestamp: new Date(now - 30 * 60 * 1000).toISOString(),
        type: "concurrency_evaluated",
        actor: "entitlement_service",
        channel: "system",
        summary:
          "Workspace initialized on Personal Advisor (Max 1 concurrent agent). Readiness is earned through resolving recorded concerns—never by purchasing an upgrade.",
        metadata: { tier: "base_intelligence", maxAgents: 1 },
      },
    ],
    advancedSettings: {
      chatModel: "gemini-4-hydrogen",
      reasoningLevel: "low",
    },
  };
}

let cachedState: PersistedGovernanceState | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function migrateStateIfNeeded(parsed: PersistedGovernanceState): PersistedGovernanceState {
  let mutated = false;

  if (!Array.isArray(parsed.knowledgeQuestions) || parsed.knowledgeQuestions.length === 0 || parsed.schemaVersion !== 2) {
    parsed.schemaVersion = 2;
    parsed.readinessFactors = createDefaultReadinessFactors();
    parsed.concerns = createDefaultConcerns();
    parsed.knowledgeQuestions = createDefaultKnowledgeQuestions();
    mutated = true;
  }

  // Ensure legacy recommendations have required new fields
  if (Array.isArray(parsed.recommendations)) {
    for (const rec of parsed.recommendations) {
      if (!rec.blockerType) {
        rec.blockerType = rec.supportedByCurrentTier ? "ready_and_supported" : "capability_gap";
        mutated = true;
      }
      if (!Array.isArray(rec.recordedConcernTitles)) {
        rec.recordedConcernTitles = [];
        mutated = true;
      }
      if (!Array.isArray(rec.unansweredCriticalQuestions)) {
        rec.unansweredCriticalQuestions = [];
        mutated = true;
      }
    }
  }

  if (mutated) {
    saveState(parsed);
  }
  return parsed;
}

function loadState(): PersistedGovernanceState {
  if (cachedState) {
    return cachedState;
  }
  try {
    ensureDataDir();
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf-8");
      const parsed = JSON.parse(raw) as PersistedGovernanceState;
      if (parsed && parsed.paidConsumerTier && Array.isArray(parsed.readinessFactors)) {
        cachedState = migrateStateIfNeeded(parsed);
        return cachedState;
      }
    }
  } catch (err) {
    console.warn("Governance store load failed, initializing fresh state:", err);
  }
  cachedState = createInitialState();
  saveState(cachedState);
  return cachedState;
}

function saveState(state: PersistedGovernanceState) {
  try {
    ensureDataDir();
    const tmpPath = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf-8");
    fs.renameSync(tmpPath, STORE_FILE);
  } catch (err) {
    console.error("Governance store save error:", err);
  }
}

function appendAudit(
  state: PersistedGovernanceState,
  event: Omit<GovernanceAuditEvent, "id" | "timestamp">
) {
  state.auditLog.unshift({
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    ...event,
  });
  if (state.auditLog.length > 120) {
    state.auditLog = state.auditLog.slice(0, 120);
  }
}

function tierRank(tier: ConsumerTierId): number {
  if (tier === "enterprise_advisor") return 3;
  if (tier === "small_business_advisor") return 2;
  return 1;
}

function tierMaxAgents(tier: ConsumerTierId): number {
  if (tier === "enterprise_advisor") return 8;
  if (tier === "small_business_advisor") return 4;
  return 1;
}

function tierDisplayName(tier: ConsumerTierId): string {
  if (tier === "enterprise_advisor") return "Enterprise Advisor";
  if (tier === "small_business_advisor") return "Small Business Advisor";
  return "Personal Advisor";
}

function recordConcurrencySample(state: PersistedGovernanceState, activeAgents: number) {
  const now = Date.now();
  state.concurrencySamples.push({ timestamp: now, activeAgents });
  const cutoff = now - 24 * 60 * 60 * 1000;
  state.concurrencySamples = state.concurrencySamples.filter((s) => s.timestamp >= cutoff);
  if (state.concurrencySamples.length > 200) {
    state.concurrencySamples = state.concurrencySamples.slice(-200);
  }
}

function computeTimeWeightedAverageAgents(
  samples: ConcurrencySample[],
  currentActiveAgents: number
): number {
  if (samples.length === 0) return currentActiveAgents;
  const now = Date.now();
  let weightedSum = 0;
  let totalDuration = 0;

  for (let i = 0; i < samples.length; i++) {
    const start = samples[i].timestamp;
    const end = i + 1 < samples.length ? samples[i + 1].timestamp : now;
    const duration = Math.max(0, end - start);
    weightedSum += samples[i].activeAgents * duration;
    totalDuration += duration;
  }

  if (totalDuration <= 0) return currentActiveAgents;
  return Number((weightedSum / totalDuration).toFixed(2));
}

function getEffectiveConsumerTier(state: PersistedGovernanceState): ConsumerTierId {
  let effective = state.paidConsumerTier;
  const activeBoost = state.trials.find((t) => t.status === "active");
  if (activeBoost && tierRank(activeBoost.productId) > tierRank(effective)) {
    effective = activeBoost.productId;
  }
  return effective;
}

function syncConcernsAndFactorsFromGraph(state: PersistedGovernanceState) {
  const nowIso = new Date().toISOString();

  for (const concern of state.concerns) {
    const linked = state.knowledgeQuestions.filter((q) => q.concernId === concern.id);
    if (linked.length === 0) continue;

    const allAnswered = linked.every((q) => q.status === "answered");
    if (allAnswered && !concern.resolved) {
      concern.resolved = true;
      concern.resolvedAt = nowIso;
    } else if (!allAnswered && concern.resolved) {
      concern.resolved = false;
      concern.resolvedAt = undefined;
    }

    const factor = state.readinessFactors.find((f) => f.key === concern.factorKey);
    if (factor) {
      const openCustomer = linked.filter(
        (q) => q.status === "open" && q.answerAuthority === "customer_required"
      );
      const openAdvisor = linked.filter(
        (q) => q.status === "open" && q.answerAuthority === "advisor_research"
      );
      factor.ready = allAnswered;
      if (allAnswered) {
        factor.detail = `All ${linked.length} linked knowledge graph questions answered and verified.`;
      } else {
        const parts: string[] = [];
        if (openCustomer.length > 0) {
          parts.push(
            `Awaiting your answer on: ${openCustomer.map((q) => q.topicLabel).join(", ")}`
          );
        }
        if (openAdvisor.length > 0) {
          parts.push(
            `Advisor output available: ${openAdvisor.map((q) => q.systemOutputLabel || q.topicLabel).join(", ")}`
          );
        }
        factor.detail = parts.join(" · ");
      }
    }
  }

  const unresolvedCount = state.concerns.filter((c) => !c.resolved).length;
  const resolvedFactor = state.readinessFactors.find((f) => f.key === "resolved_concerns");
  if (resolvedFactor) {
    resolvedFactor.ready = unresolvedCount === 0;
    resolvedFactor.detail =
      unresolvedCount === 0
        ? "All recorded preparation concerns have been resolved without requiring a purchase."
        : `${unresolvedCount} recorded concern(s) remain open in the knowledge graph.`;
  }
}

function enforceTrialExpirations(state: PersistedGovernanceState): boolean {
  const now = Date.now();
  let changed = false;

  for (const boost of state.trials) {
    if (boost.status === "active" && boost.expiresAt) {
      const expiresMs = new Date(boost.expiresAt).getTime();
      if (Number.isFinite(expiresMs) && now >= expiresMs) {
        boost.status = "expired";
        boost.expiredAt = new Date(now).toISOString();
        changed = true;

        appendAudit(state, {
          type: "trial_expired",
          actor: "entitlement_service",
          channel: "system",
          summary: `${boost.productName} 24-hour Boost expired automatically. Enhanced ceiling and intelligence removed; all customer work preserved; no charge occurred.`,
          metadata: {
            trialId: boost.id,
            productId: boost.productId,
            automaticBilling: false,
          },
        });
      }
    }
  }

  // Clamp active agents if effective ceiling dropped after Boost expiration
  const effectiveMax = tierMaxAgents(getEffectiveConsumerTier(state));
  if (state.currentActiveAgents > effectiveMax) {
    state.currentActiveAgents = effectiveMax;
    recordConcurrencySample(state, effectiveMax);
    changed = true;
  }

  if (changed) {
    saveState(state);
  }
  return changed;
}

function computeExecutionStage(
  state: PersistedGovernanceState,
  unresolvedCount: number
): ExecutionStageInfo {
  const goalClear = state.readinessFactors.find((f) => f.key === "goal_clarity")?.ready ?? false;
  const depReady = state.readinessFactors.find((f) => f.key === "dependency_readiness")?.ready ?? false;
  const handoffReady = state.readinessFactors.find((f) => f.key === "validated_handoffs")?.ready ?? false;
  const approvalsReady = state.readinessFactors.find((f) => f.key === "required_approvals")?.ready ?? false;
  const resourcesReady = state.readinessFactors.find((f) => f.key === "available_resources")?.ready ?? false;
  const gatesOpen = state.readinessFactors.find((f) => f.key === "active_gates")?.ready ?? false;

  if (!resourcesReady || !gatesOpen) {
    return {
      stageIndex: 1,
      stageName: "Stage 1 · Framing & Discovery",
      stageDescription: "Active governance or resource gate limits execution to a single agent.",
      earnedConcurrencyCapacity: 1,
      nextStageRequirement: "Clear active governance gates and verify workspace resources.",
      preparationComplete: false,
    };
  }

  if (goalClear && depReady && handoffReady && approvalsReady && unresolvedCount === 0) {
    return {
      stageIndex: 4,
      stageName: "Stage 4 · Earned Scaled Execution",
      stageDescription:
        "All recorded concerns and critical founder questions are answered; full multi-agent execution stage earned.",
      earnedConcurrencyCapacity: 8,
      nextStageRequirement: "All preparation stages earned. Concurrency now scales up to your authorized tier ceiling.",
      preparationComplete: true,
    };
  }

  if (goalClear && depReady && handoffReady) {
    return {
      stageIndex: 3,
      stageName: "Stage 3 · Acquisition & Feedback Verified",
      stageDescription:
        "Value, business model friction, customer acquisition, and feedback loops are validated. Up to 4 agents earned.",
      earnedConcurrencyCapacity: 4,
      nextStageRequirement:
        "Have Personal Advisor generate the sequenced execution plan to earn Stage 4 (up to 8 agents).",
      preparationComplete: false,
    };
  }

  if ((goalClear && depReady) || (goalClear && handoffReady) || (depReady && handoffReady)) {
    return {
      stageIndex: 2,
      stageName: "Stage 2 · Model & Market Validated",
      stageDescription:
        "Core model foundations are partially verified. Up to 2 concurrent agents earned through readiness.",
      earnedConcurrencyCapacity: 2,
      nextStageRequirement:
        "Complete remaining value, friction, customer acquisition, and feedback loop answers to earn Stage 3 (4 agents).",
      preparationComplete: false,
    };
  }

  return {
    stageIndex: 1,
    stageName: "Stage 1 · Framing & Discovery",
    stageDescription:
      "Preparation is in progress. Resolve recorded concerns and answer critical founder questions to earn higher Velocity.",
    earnedConcurrencyCapacity: 1,
    nextStageRequirement:
      "Resolve at least two core concern tracks (Value/Timing + Business Model Friction) without requiring any purchase to earn Stage 2 (2 agents).",
    preparationComplete: false,
  };
}

function computeVelocity(
  state: PersistedGovernanceState,
  effectiveTier: ConsumerTierId
): VelocitySnapshot {
  syncConcernsAndFactorsFromGraph(state);

  const maxAgents = tierMaxAgents(effectiveTier);
  const unresolvedConcerns = state.concerns.filter((c) => !c.resolved);
  const openCustomerQuestions = state.knowledgeQuestions.filter(
    (q) => q.status === "open" && q.answerAuthority === "customer_required"
  );
  const openAdvisorQuestions = state.knowledgeQuestions.filter(
    (q) => q.status === "open" && q.answerAuthority === "advisor_research"
  );

  const answeredCount = state.knowledgeQuestions.filter((q) => q.status === "answered").length;
  const planningReadinessPct =
    state.knowledgeQuestions.length > 0
      ? Math.round((answeredCount / state.knowledgeQuestions.length) * 100)
      : 0;

  const executionStage = computeExecutionStage(state, unresolvedConcerns.length);
  const readinessAllowedAgents = executionStage.earnedConcurrencyCapacity;

  // Velocity is strictly the minimum of authorized ceiling and earned execution stage!
  // A Boost raises maxAgents, but the project must still earn its execution stage.
  const effectiveConcurrencyLimit = Math.min(maxAgents, readinessAllowedAgents);
  const ceilingConstrained = readinessAllowedAgents > maxAgents;

  const averageAgentsInUse = computeTimeWeightedAverageAgents(
    state.concurrencySamples,
    state.currentActiveAgents
  );
  const utilization = maxAgents > 0 ? Number((averageAgentsInUse / maxAgents).toFixed(3)) : 0;

  const blockingReasons: string[] = [];
  const recommendedPlanningActions: string[] = [];

  for (const concern of unresolvedConcerns) {
    blockingReasons.push(`${concern.title}: ${concern.blockingReason}`);
    recommendedPlanningActions.push(concern.recommendedPlanningWork);
  }

  if (ceilingConstrained) {
    blockingReasons.push(
      `Your project earned ${executionStage.stageName} (${readinessAllowedAgents} agents ready), which exceeds your current ${tierDisplayName(effectiveTier)} ceiling of ${maxAgents} concurrent agent${maxAgents === 1 ? "" : "s"}. An eligible 24-hour Boost can raise your ceiling and intelligence.`
    );
  }

  return {
    maxAgents,
    readinessAllowedAgents,
    effectiveConcurrencyLimit,
    currentActiveAgents: Math.min(state.currentActiveAgents, effectiveConcurrencyLimit),
    averageAgentsInUse,
    utilization,
    planningReadinessPct,
    ceilingConstrained,
    executionStage,
    readinessFactors: state.readinessFactors,
    concerns: state.concerns,
    knowledgeQuestions: state.knowledgeQuestions,
    unresolvedConcernCount: unresolvedConcerns.length,
    openCustomerQuestionsCount: openCustomerQuestions.length,
    openAdvisorQuestionsCount: openAdvisorQuestions.length,
    blockingReasons,
    recommendedPlanningActions,
  };
}

function getNextRecommendedProduct(
  catalog: ProductTierDefinition[],
  effectiveTier: ConsumerTierId,
  velocity: VelocitySnapshot
): ProductTierDefinition | null {
  // NEVER recommend an upgrade when preparation is incomplete AND ceiling is not yet exceeded!
  if (!velocity.executionStage.preparationComplete && !velocity.ceilingConstrained) {
    return null;
  }
  if (effectiveTier === "base_intelligence") {
    return catalog.find((p) => p.id === "small_business_advisor") || null;
  }
  if (effectiveTier === "small_business_advisor" && velocity.readinessAllowedAgents > 4) {
    return catalog.find((p) => p.id === "enterprise_advisor") || null;
  }
  if (effectiveTier === "small_business_advisor" && velocity.executionStage.preparationComplete) {
    return catalog.find((p) => p.id === "enterprise_advisor") || null;
  }
  return null;
}

export function getGovernanceSnapshot(): GovernanceSnapshot {
  const state = loadState();
  enforceTrialExpirations(state);

  const catalog = buildCatalog(state.pricingOverrides);
  const effectiveConsumerTier = getEffectiveConsumerTier(state);
  const currentProduct =
    catalog.find((p) => p.id === effectiveConsumerTier) || catalog[0];
  const velocity = computeVelocity(state, effectiveConsumerTier);
  const nextRecommendedProduct = getNextRecommendedProduct(
    catalog,
    effectiveConsumerTier,
    velocity
  );

  const authorizedCapabilities = new Set<string>(currentProduct.capabilities);
  if (state.developerEnrolled) {
    const devTier = catalog.find((p) => p.id === "developer_intelligence");
    for (const cap of devTier?.capabilities ?? []) {
      authorizedCapabilities.add(cap);
    }
  }

  const activeTrial = state.trials.find((t) => t.status === "active") || null;
  const pendingTrialOffer = state.trials.find((t) => t.status === "pending_consent") || null;
  const latestExpiredTrial =
    state.trials.find(
      (t) =>
        t.status === "expired" &&
        tierRank(state.paidConsumerTier) < tierRank(t.productId)
    ) || null;

  const builtInApps = buildBuiltInMarketplaceApps(state.pricingOverrides);
  const marketplaceApps = [...builtInApps, ...state.customApps];

  return {
    customerName: state.customerName,
    customerEmail: state.customerEmail,
    paidConsumerTier: state.paidConsumerTier,
    effectiveConsumerTier,
    currentProduct,
    nextRecommendedProduct,
    authorizedCapabilities: Array.from(authorizedCapabilities),
    developerEnrolled: state.developerEnrolled,
    activatedAppIds: state.activatedAppIds,
    activeTrial,
    pendingTrialOffer,
    latestExpiredTrial,
    trials: state.trials,
    latestRecommendation: state.recommendations[0] || null,
    recommendations: state.recommendations.slice(0, 15),
    velocity,
    catalog,
    marketplaceApps,
    workflowRecords: state.workflowRecords,
    auditLog: state.auditLog.slice(0, 40),
    advancedSettings: state.advancedSettings,
  };
}

export function hasTierEntitlement(
  snapshot: GovernanceSnapshot,
  requiredTier: ProductTierId
): boolean {
  if (requiredTier === "developer_intelligence") {
    return snapshot.developerEnrolled;
  }
  return tierRank(snapshot.effectiveConsumerTier) >= tierRank(requiredTier);
}

// =========================================================================
// Advisor Knowledge Graph: Customer Critical Answers & Advisor System Outputs
// =========================================================================

export function answerCustomerQuestion(params: {
  questionId: string;
  answer: string;
  channel: "voice" | "chat" | "ui";
}): { question: KnowledgeQuestion; snapshot: GovernanceSnapshot } {
  const state = loadState();
  enforceTrialExpirations(state);

  const question = state.knowledgeQuestions.find((q) => q.id === params.questionId);
  if (!question) {
    throw new Error("Knowledge graph question not found.");
  }

  const cleanAnswer = params.answer.trim().slice(0, 800);
  if (!cleanAnswer) {
    throw new Error("Please enter your answer so the Advisor can record it and reevaluate readiness.");
  }

  question.answer = cleanAnswer;
  question.status = "answered";
  question.answeredBy = "customer";
  question.answeredAt = new Date().toISOString();

  syncConcernsAndFactorsFromGraph(state);
  const velocity = computeVelocity(state, getEffectiveConsumerTier(state));

  appendAudit(state, {
    type: "customer_question_answered",
    actor: "customer",
    channel: params.channel,
    summary: `Recorded customer answer for "${question.topicLabel}". Readiness reevaluated to ${velocity.planningReadinessPct}% (${velocity.executionStage.stageName}) with no purchase required.`,
    metadata: {
      questionId: question.id,
      concernId: question.concernId,
      readinessPct: velocity.planningReadinessPct,
      earnedAgents: velocity.readinessAllowedAgents,
    },
  });

  saveState(state);
  return { question, snapshot: getGovernanceSnapshot() };
}

const SYSTEM_OUTPUT_METADATA: Record<
  AdvisorSystemOutputType,
  {
    title: string;
    questionId: string;
    deliverables: (goal: string, answeredCustomerNotes: string[]) => string[];
    summary: (goal: string, openCustomerPrompts: string[]) => string;
    checkpoints: (openCustomerPrompts: string[]) => string[];
  }
> = {
  research_idea: {
    title: "Personal Advisor · Idea Research",
    questionId: "q-research-idea",
    deliverables: (goal) => [
      `Demand signal scan & problem framing for: ${goal}`,
      "Adjacent solution map and core customer trigger hypotheses",
      "Identified founder decisions the Advisor cannot answer on its own",
    ],
    summary: (goal, openCustomerPrompts) =>
      `Researched concept context for "${goal}". Advisor research node completed.${
        openCustomerPrompts.length > 0
          ? ` Still awaiting your founder input on: ${openCustomerPrompts.slice(0, 2).join("; ")}.`
          : ""
      }`,
    checkpoints: (openCustomerPrompts) =>
      openCustomerPrompts.length > 0
        ? openCustomerPrompts.map((p) => `Customer decision needed: ${p}`)
        : ["All linked founder questions answered—readiness updated."],
  },
  generate_market_data: {
    title: "Personal Advisor · Market Data Generation",
    questionId: "q-market-data",
    deliverables: (goal) => [
      `Segment structure and buyer budget archetypes for: ${goal}`,
      "Reference pricing bands and adoption barriers (labeled market synthesis, no fabricated claims)",
      "Inputs prepared for competitive positioning and friction analysis",
    ],
    summary: (goal) =>
      `Generated structured market data synthesis for "${goal}" and updated the concern knowledge graph.`,
    checkpoints: () => [
      "Review generated market structure alongside competitor gaps",
      "Define which specific friction you are removing from the business model",
    ],
  },
  analyze_competition: {
    title: "Personal Advisor · Competitive Analysis",
    questionId: "q-analyze-competition",
    deliverables: (goal) => [
      `Direct & indirect competitor capability matrix for: ${goal}`,
      "Structural workflow friction and unserved customer edge cases",
      "Differentiation prompt prepared for founder business-model commitment",
    ],
    summary: (goal) =>
      `Analyzed competitive landscape for "${goal}" and highlighted structural friction gaps for founder review.`,
    checkpoints: () => [
      "Commit to the specific business model friction you will eliminate",
      "Confirm how your acquisition channel outperforms incumbents",
    ],
  },
  validate_concept: {
    title: "Personal Advisor · Concept Validation",
    questionId: "q-validate-concept",
    deliverables: (goal, notes) => [
      `Structured feasibility & handoff schema check for: ${goal}`,
      notes.length > 0
        ? `Cross-checked against ${notes.length} recorded founder decision(s)`
        : "Flagged missing founder value/acquisition inputs required for full validation",
      "Structured validation record saved to workspace history",
    ],
    summary: (goal, openCustomerPrompts) =>
      `Validated concept structure for "${goal}".${
        openCustomerPrompts.length > 0
          ? ` Remaining founder questions required to complete validation: ${openCustomerPrompts.join(", ")}.`
          : " All linked founder inputs are aligned."
      }`,
    checkpoints: (openCustomerPrompts) =>
      openCustomerPrompts.length > 0
        ? openCustomerPrompts.map((p) => `Answer required: ${p}`)
        : ["Proceed to execution plan sequencing"],
  },
  create_plan: {
    title: "Personal Advisor · Structured Execution Plan",
    questionId: "q-create-plan",
    deliverables: (goal, notes) => [
      `Phased execution plan & milestone gates for: ${goal}`,
      notes.length > 0
        ? `Plan anchored to ${notes.length} verified founder business-model answers`
        : "Draft milestone skeleton (final execution stage awaits founder answers on value, friction, acquisition, and feedback loops)",
      "Structured handoff checkpoints ready for governed agent deployment",
    ],
    summary: (goal, openCustomerPrompts) =>
      `Created sequenced execution plan for "${goal}".${
        openCustomerPrompts.length > 0
          ? ` Note: The project earns its next execution stage once you answer: ${openCustomerPrompts.join(", ")}.`
          : " All concerns resolved—project readiness reevaluated."
      }`,
    checkpoints: (openCustomerPrompts) =>
      openCustomerPrompts.length > 0
        ? openCustomerPrompts.map((p) => `Unresolved founder input: ${p}`)
        : ["Execution plan approved—check earned Velocity against your product ceiling"],
  },
};

export function runAdvisorSystemOutput(params: {
  outputType: AdvisorSystemOutputType;
  goalContext?: string;
  channel: "voice" | "chat" | "ui";
}): { record: WorkflowWorkRecord; question: KnowledgeQuestion; snapshot: GovernanceSnapshot } {
  const state = loadState();
  enforceTrialExpirations(state);

  const meta = SYSTEM_OUTPUT_METADATA[params.outputType];
  if (!meta) {
    throw new Error(`Unsupported Personal Advisor output type: ${params.outputType}`);
  }

  const question = state.knowledgeQuestions.find((q) => q.id === meta.questionId);
  if (!question) {
    throw new Error("Linked Advisor knowledge graph node not found.");
  }

  // Strict backend guard: Advisor can NEVER auto-answer a customer_required question!
  if (question.answerAuthority !== "advisor_research") {
    throw new Error(
      `The Advisor cannot answer "${question.topicLabel}". ${question.whyAdvisorCannotAnswer || "This requires an explicit customer decision."}`
    );
  }

  const cleanGoal =
    params.goalContext?.trim().slice(0, 300) ||
    state.recommendations[0]?.statedGoal ||
    "Current business initiative";

  const answeredCustomerNotes = state.knowledgeQuestions
    .filter((q) => q.answerAuthority === "customer_required" && q.status === "answered")
    .map((q) => `${q.topicLabel}: ${q.answer}`);

  const openCustomerTopics = state.knowledgeQuestions
    .filter((q) => q.answerAuthority === "customer_required" && q.status === "open")
    .map((q) => q.topicLabel);

  const summary = meta.summary(cleanGoal, openCustomerTopics);
  const deliverables = meta.deliverables(cleanGoal, answeredCustomerNotes);
  const checkpoints = meta.checkpoints(openCustomerTopics);

  question.status = "answered";
  question.answeredBy = "advisor";
  question.answeredAt = new Date().toISOString();
  question.answer = summary;

  syncConcernsAndFactorsFromGraph(state);
  const effectiveTier = getEffectiveConsumerTier(state);
  const velocity = computeVelocity(state, effectiveTier);

  const record: WorkflowWorkRecord = {
    id: `wf-${crypto.randomUUID().slice(0, 8)}`,
    workflowKey: `advisor-${params.outputType}`,
    workflowTitle: meta.title,
    productUsed: "base_intelligence",
    executedDuringTrial: false,
    goal: cleanGoal,
    structuredOutput: {
      summary,
      deliverables,
      nextCheckpoints: checkpoints,
    },
    createdAt: new Date().toISOString(),
  };

  state.workflowRecords.unshift(record);
  if (state.workflowRecords.length > 50) {
    state.workflowRecords = state.workflowRecords.slice(0, 50);
  }

  appendAudit(state, {
    type: "advisor_output_generated",
    actor: "assistant",
    channel: params.channel,
    summary: `Personal Advisor generated "${meta.title}". Readiness reevaluated to ${velocity.planningReadinessPct}% (${velocity.executionStage.stageName}) without requiring purchase.`,
    metadata: {
      outputType: params.outputType,
      questionId: question.id,
      readinessPct: velocity.planningReadinessPct,
    },
  });

  saveState(state);
  return { record, question, snapshot: getGovernanceSnapshot() };
}

// =========================================================================
// Contextual Sales & Readiness Evaluator (NEVER sells upgrade for planning!)
// =========================================================================

export function evaluateBusinessGoal(
  statedGoal: string,
  channel: "voice" | "chat" | "ui"
): { recommendation: SalesRecommendation; snapshot: GovernanceSnapshot } {
  const state = loadState();
  enforceTrialExpirations(state);

  const cleanGoal = statedGoal.trim().slice(0, 500);
  const lower = cleanGoal.toLowerCase();
  const catalog = buildCatalog(state.pricingOverrides);
  const effectiveTier = getEffectiveConsumerTier(state);
  const velocity = computeVelocity(state, effectiveTier);

  const wantsDeveloper =
    /\b(sdk|plugin|publish|submit app|build an app|developer|package app|marketplace submission)\b/.test(
      lower
    );
  const wantsEnterprise =
    /\b(enterprise|governance|approval|compliance|evidence|resource polic|multi-team|8 agents|dependency management|audit|executive sign-off)\b/.test(
      lower
    );
  const wantsSmallBusiness =
    /\b(small business|project lab|business knowledge graph|vertical|4 agents|boost|ceiling|more agents|scale agents|parallel agents)\b/.test(
      lower
    );

  const unresolvedConcerns = velocity.concerns.filter((c) => !c.resolved);
  const openCustomerQuestions = velocity.knowledgeQuestions.filter(
    (q) => q.status === "open" && q.answerAuthority === "customer_required"
  );

  // RULE 1: NEVER sell an upgrade to resolve a planning problem!
  // If preparation is incomplete AND the project has NOT yet hit a purchased ceiling gap
  // (and the user is not asking about separate Developer SDK enrollment):
  // Explain the recorded concerns, help resolve them, and reevaluate readiness WITHOUT requiring purchase.
  if (unresolvedConcerns.length > 0 && !velocity.ceilingConstrained && !wantsDeveloper) {
    const concernTitles = unresolvedConcerns.map((c) => c.title);
    const criticalPrompts = openCustomerQuestions.map(
      (q) => `${q.topicLabel}: ${q.prompt}`
    );

    const advisorCanHelp = velocity.knowledgeQuestions
      .filter((q) => q.status === "open" && q.answerAuthority === "advisor_research")
      .map((q) => q.systemOutputLabel || q.topicLabel);

    const summaryParts = [
      `Preparation is incomplete (${velocity.planningReadinessPct}% ready · ${velocity.executionStage.stageName}). We never sell an upgrade to resolve a planning problem.`,
      `Recorded concerns blocking readiness: ${concernTitles.join("; ")}.`,
    ];
    if (openCustomerQuestions.length > 0) {
      summaryParts.push(
        `The Advisor cannot answer ${openCustomerQuestions.length} critical founder question(s) for you (${openCustomerQuestions
          .map((q) => q.topicLabel)
          .join(", ")}).`
      );
    }
    if (advisorCanHelp.length > 0) {
      summaryParts.push(
        `Personal Advisor can immediately run ${advisorCanHelp.join(", ")} at zero cost while you answer those questions, then reevaluate readiness automatically.`
      );
    }

    const personalProduct = catalog.find((p) => p.id === "base_intelligence") || catalog[0];

    const recommendation: SalesRecommendation = {
      id: `rec-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      statedGoal: cleanGoal,
      desiredOutcome:
        "Resolve recorded preparation concerns and critical founder questions to earn your next execution stage without requiring any purchase.",
      blockerType: "planning_incomplete",
      supportedByCurrentTier: true,
      currentProductId: effectiveTier,
      missingCapabilities: [],
      recordedConcernTitles: concernTitles,
      unansweredCriticalQuestions: criticalPrompts,
      recommendedProductId: null,
      recommendedProductName: null,
      incrementalValueSummary: summaryParts.join(" "),
      trialEligible: false,
      evidence: personalProduct.evidence,
      channel,
    };

    state.recommendations.unshift(recommendation);
    if (state.recommendations.length > 30) {
      state.recommendations = state.recommendations.slice(0, 30);
    }

    appendAudit(state, {
      type: "recommendation_created",
      actor: channel === "ui" ? "entitlement_service" : "assistant",
      channel,
      summary: `Blocked upgrade pitch for "${cleanGoal.slice(0, 60)}": preparation is incomplete (${unresolvedConcerns.length} concern(s) open). Guided customer to resolve concerns without purchase.`,
      metadata: {
        blockerType: "planning_incomplete",
        unresolvedConcerns: unresolvedConcerns.length,
        trialEligible: false,
      },
    });

    saveState(state);
    return { recommendation, snapshot: getGovernanceSnapshot() };
  }

  // RULE 2: Preparation is complete (or earned execution stage exceeds purchased ceiling, or Developer SDK).
  // Evaluate whether the purchased ceiling or intelligence is insufficient.
  let targetProductId: ProductTierId = effectiveTier;
  let desiredOutcome = "Execute your validated plan within your authorized workspace.";
  let missingCapabilities: string[] = [];

  if (wantsDeveloper) {
    targetProductId = "developer_intelligence";
    desiredOutcome =
      "Build, package, and submit a governed vertical application for marketplace review.";
    missingCapabilities = state.developerEnrolled
      ? []
      : [
          "Vertical SDK access",
          "Plugin creation and packaging",
          "App submission and publishing workflow",
        ];
  } else if (wantsEnterprise || velocity.readinessAllowedAgents > 4) {
    targetProductId = "enterprise_advisor";
    desiredOutcome =
      velocity.readinessAllowedAgents > 4 && tierRank(effectiveTier) < 3
        ? `Raise your authorized ceiling from ${velocity.maxAgents} to 8 concurrent agents to match your earned ${velocity.executionStage.stageName} and add enterprise governance.`
        : "Coordinate multi-team dependencies with formal governance policies and evidence-based approval workflows.";
    if (tierRank(effectiveTier) < 3) {
      missingCapabilities = [
        `Higher concurrency ceiling (up to 8 agents vs current ${velocity.maxAgents})`,
        "Enterprise intelligence",
        "Governance and resource policies",
        "Advanced planning and dependency management",
        "Evidence and approval workflows",
      ];
    }
  } else if (wantsSmallBusiness || velocity.ceilingConstrained) {
    targetProductId = "small_business_advisor";
    desiredOutcome = velocity.ceilingConstrained
      ? `Raise your authorized ceiling from ${velocity.maxAgents} to 4 concurrent agents to utilize your earned ${velocity.executionStage.stageName} (${velocity.readinessAllowedAgents} agents ready) and unlock vertical Small Business intelligence.`
      : "Run structured Project Lab research, planning, and review workflows backed by a Business Knowledge Graph.";
    if (tierRank(effectiveTier) < 2) {
      missingCapabilities = [
        `Higher concurrency ceiling (up to 4 agents vs current ${velocity.maxAgents})`,
        "Vertical intelligence",
        "Small business intelligence",
        "Project Lab",
        "Business knowledge graph",
      ];
    }
  }

  const targetProduct = catalog.find((p) => p.id === targetProductId) || catalog[0];
  const supportedByCurrentTier =
    targetProductId === "developer_intelligence"
      ? state.developerEnrolled
      : tierRank(effectiveTier) >= tierRank(targetProductId as ConsumerTierId);

  const alreadyBoostedOrActive =
    targetProductId !== "developer_intelligence" &&
    state.trials.some(
      (t) =>
        t.productId === targetProductId &&
        (t.status === "active" || t.status === "converted")
    );

  const boostEligible =
    !supportedByCurrentTier &&
    targetProduct.trialEligible &&
    !alreadyBoostedOrActive;

  const incrementalValueSummary = supportedByCurrentTier
    ? `Your current authorization (${
        targetProductId === "developer_intelligence"
          ? "Developer Intelligence"
          : tierDisplayName(effectiveTier)
      }) already covers this capability and ceiling. You can execute immediately.`
    : `Capability gap identified: ${targetProduct.name} adds ${missingCapabilities
        .slice(0, 3)
        .join(", ")} ($${targetProduct.monthlyPriceUsd}/month).${
        boostEligible
          ? " An eligible 24-hour Boost is available with your explicit consent and expires automatically without charging. A Boost raises your available ceiling and intelligence, while your project must still earn its execution stage."
          : ""
      }`;

  const recommendation: SalesRecommendation = {
    id: `rec-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    statedGoal: cleanGoal,
    desiredOutcome,
    blockerType: supportedByCurrentTier ? "ready_and_supported" : "capability_gap",
    supportedByCurrentTier,
    currentProductId: effectiveTier,
    missingCapabilities,
    recordedConcernTitles: unresolvedConcerns.map((c) => c.title),
    unansweredCriticalQuestions: openCustomerQuestions.map((q) => q.topicLabel),
    recommendedProductId: supportedByCurrentTier ? null : targetProduct.id,
    recommendedProductName: supportedByCurrentTier ? null : targetProduct.name,
    incrementalValueSummary,
    trialEligible: boostEligible,
    evidence: targetProduct.evidence,
    channel,
  };

  state.recommendations.unshift(recommendation);
  if (state.recommendations.length > 30) {
    state.recommendations = state.recommendations.slice(0, 30);
  }

  appendAudit(state, {
    type: "recommendation_created",
    actor: channel === "ui" ? "entitlement_service" : "assistant",
    channel,
    summary: supportedByCurrentTier
      ? `Evaluated goal "${cleanGoal.slice(0, 65)}": supported by current entitlements.`
      : `Identified capability/ceiling gap for "${cleanGoal.slice(0, 65)}": eligible for ${targetProduct.name}${boostEligible ? " 24-hour Boost" : ""}.`,
    metadata: {
      blockerType: recommendation.blockerType,
      recommendedProductId: recommendation.recommendedProductId,
      trialEligible: boostEligible,
    },
  });

  saveState(state);
  return { recommendation, snapshot: getGovernanceSnapshot() };
}

export function offerTrial(
  productId: ConsumerTierId,
  channel: "voice" | "chat" | "ui",
  goalContext?: string
): { trial: TrialRecord; snapshot: GovernanceSnapshot } {
  const state = loadState();
  enforceTrialExpirations(state);

  const catalog = buildCatalog(state.pricingOverrides);
  const product = catalog.find((p) => p.id === productId);
  if (!product || !product.trialEligible) {
    throw new Error("Selected product is not eligible for a 24-hour Boost.");
  }

  if (tierRank(state.paidConsumerTier) >= tierRank(productId)) {
    throw new Error(`You already hold paid access to ${product.name} or higher.`);
  }

  const existingActive = state.trials.find(
    (t) => t.productId === productId && t.status === "active"
  );
  if (existingActive) {
    return { trial: existingActive, snapshot: getGovernanceSnapshot() };
  }

  for (const t of state.trials) {
    if (t.status === "pending_consent") {
      t.status = "declined";
      t.consentDecisionAt = new Date().toISOString();
    }
  }

  const now = Date.now();
  const boost: TrialRecord = {
    id: `boost-${crypto.randomUUID().slice(0, 8)}`,
    productId,
    productName: product.name,
    status: "pending_consent",
    proposedMonthlyPriceUsd: product.monthlyPriceUsd,
    offeredAt: new Date(now).toISOString(),
    projectedExpiresAt: new Date(now + BOOST_DURATION_MS).toISOString(),
    automaticBilling: false,
    channel,
    goalContext: goalContext?.trim().slice(0, 300),
  };

  state.trials.unshift(boost);

  appendAudit(state, {
    type: "trial_offered",
    actor: channel === "ui" ? "entitlement_service" : "assistant",
    channel,
    summary: `Offered 24-hour ${product.name} Boost ($${product.monthlyPriceUsd}/mo optional afterward; automatically expires without charging). Awaiting explicit consent.`,
    metadata: {
      trialId: boost.id,
      productId,
      proposedMonthlyPriceUsd: product.monthlyPriceUsd,
    },
  });

  saveState(state);
  return { trial: boost, snapshot: getGovernanceSnapshot() };
}

export function recordTrialConsentAndMaybeActivate(
  trialId: string,
  approved: boolean,
  channel: "voice" | "chat" | "ui"
): { trial: TrialRecord; snapshot: GovernanceSnapshot } {
  const state = loadState();
  enforceTrialExpirations(state);

  const boost = state.trials.find((t) => t.id === trialId);
  if (!boost) {
    throw new Error("24-hour Boost offer not found.");
  }
  if (boost.status !== "pending_consent") {
    throw new Error(`24-hour Boost offer is already ${boost.status}.`);
  }

  const now = Date.now();
  boost.consentDecisionAt = new Date(now).toISOString();

  appendAudit(state, {
    type: "trial_consent_recorded",
    actor: "customer",
    channel,
    summary: approved
      ? `Customer granted explicit consent to activate 24-hour ${boost.productName} Boost.`
      : `Customer declined 24-hour ${boost.productName} Boost.`,
    metadata: { trialId: boost.id, productId: boost.productId, approved },
  });

  if (!approved) {
    boost.status = "declined";
    saveState(state);
    return { trial: boost, snapshot: getGovernanceSnapshot() };
  }

  boost.status = "active";
  boost.activatedAt = new Date(now).toISOString();
  boost.expiresAt = new Date(now + BOOST_DURATION_MS).toISOString();
  boost.projectedExpiresAt = boost.expiresAt;

  // IMPORTANT: A Boost raises the available ceiling and intelligence,
  // while the project must still earn its execution stage — NEVER auto-increase currentActiveAgents!
  appendAudit(state, {
    type: "trial_activated",
    actor: "entitlement_service",
    channel,
    summary: `Activated 24-hour ${boost.productName} Boost (expires ${boost.expiresAt}, no automatic charge). Ceiling & intelligence increased; execution stage remains governed by planning readiness.`,
    metadata: {
      trialId: boost.id,
      productId: boost.productId,
      expiresAt: boost.expiresAt,
      automaticBilling: false,
    },
  });

  saveState(state);
  return { trial: boost, snapshot: getGovernanceSnapshot() };
}

export function expireActiveTrialNow(channel: "ui" | "system" = "ui"): GovernanceSnapshot {
  const state = loadState();
  const active = state.trials.find((t) => t.status === "active");
  if (!active) {
    throw new Error("No active 24-hour Boost to expire.");
  }
  active.expiresAt = new Date(Date.now() - 1000).toISOString();
  enforceTrialExpirations(state);
  appendAudit(state, {
    type: "concurrency_evaluated",
    actor: "platform_owner",
    channel,
    summary: `Verified automatic 24-hour Boost expiration for ${active.productName}; no charge occurred and all customer records remain preserved.`,
    metadata: { trialId: active.id },
  });
  saveState(state);
  return getGovernanceSnapshot();
}

export function confirmPaidPurchase(params: {
  productId: ProductTierId;
  explicitConfirmation: boolean;
  acknowledgedPriceUsd: number;
  channel: "ui";
}): GovernanceSnapshot {
  if (!params.explicitConfirmation) {
    throw new Error("Explicit customer purchase confirmation is required before paid access can be activated.");
  }

  const state = loadState();
  enforceTrialExpirations(state);

  const catalog = buildCatalog(state.pricingOverrides);
  const product = catalog.find((p) => p.id === params.productId);
  if (!product) {
    throw new Error("Unknown product.");
  }

  if (product.id === "base_intelligence") {
    throw new Error("Personal Advisor is already included for free.");
  }

  if (Math.abs(product.monthlyPriceUsd - params.acknowledgedPriceUsd) > 0.001) {
    throw new Error(
      `Subscription price mismatch: current price is $${product.monthlyPriceUsd}/month. Please review and confirm the current price.`
    );
  }

  if (product.id === "developer_intelligence") {
    state.developerEnrolled = true;
    appendAudit(state, {
      type: "developer_enrolled",
      actor: "customer",
      channel: params.channel,
      summary: `Customer explicitly enrolled in Developer Intelligence ($${product.monthlyPriceUsd}/month).`,
      metadata: {
        productId: product.id,
        monthlyPriceUsd: product.monthlyPriceUsd,
      },
    });
  } else {
    state.paidConsumerTier = product.id;
    for (const boost of state.trials) {
      if (boost.productId === product.id && (boost.status === "active" || boost.status === "expired")) {
        boost.status = "converted";
      }
    }
    // VELOCITY POLICY: Purchasing a higher tier raises the ceiling, NEVER auto-increases active agents!
    appendAudit(state, {
      type: "purchase_confirmed",
      actor: "customer",
      channel: params.channel,
      summary: `Customer explicitly confirmed paid subscription to ${product.name} ($${product.monthlyPriceUsd}/month). Ceiling increased; execution stage remains governed by planning readiness.`,
      metadata: {
        productId: product.id,
        monthlyPriceUsd: product.monthlyPriceUsd,
        maxAgents: product.maxAgents,
        currentActiveAgents: state.currentActiveAgents,
      },
    });
  }

  saveState(state);
  return getGovernanceSnapshot();
}

export function activateMarketplaceApp(
  appId: string,
  channel: "voice" | "chat" | "ui"
): GovernanceSnapshot {
  const state = loadState();
  enforceTrialExpirations(state);
  const snapshot = getGovernanceSnapshot();

  const app = snapshot.marketplaceApps.find((a) => a.id === appId);
  if (!app) {
    throw new Error("Marketplace app not found.");
  }
  if (app.status !== "approved") {
    throw new Error("This application has not been approved for marketplace distribution yet.");
  }

  if (!hasTierEntitlement(snapshot, app.requiredTier)) {
    appendAudit(state, {
      type: "entitlement_denied",
      actor: "entitlement_service",
      channel,
      summary: `Activation blocked for "${app.name}": requires ${app.requiredTier.replace(/_/g, " ")}.`,
      metadata: { appId, requiredTier: app.requiredTier },
    });
    saveState(state);
    const reqName =
      snapshot.catalog.find((c) => c.id === app.requiredTier)?.name || app.requiredTier;
    throw new Error(
      `"${app.name}" requires ${reqName}. Preview the capability gap or activate an eligible 24-hour Boost with explicit consent.`
    );
  }

  if (!state.activatedAppIds.includes(appId)) {
    state.activatedAppIds.push(appId);
    appendAudit(state, {
      type: "app_activated",
      actor: "customer",
      channel,
      summary: `Activated marketplace app "${app.name}" under current entitlements.`,
      metadata: { appId, requiredTier: app.requiredTier },
    });
    saveState(state);
  }

  return getGovernanceSnapshot();
}

export function requestAgentDeployment(
  desiredAgents: number,
  channel: "voice" | "chat" | "ui"
): {
  approved: boolean;
  deployedAgents: number;
  reason: string;
  recommendedPlanningActions: string[];
  snapshot: GovernanceSnapshot;
} {
  const state = loadState();
  enforceTrialExpirations(state);

  const requested = Math.max(0, Math.min(12, Math.floor(desiredAgents)));
  const effectiveTier = getEffectiveConsumerTier(state);
  const velocity = computeVelocity(state, effectiveTier);

  if (requested <= velocity.effectiveConcurrencyLimit) {
    state.currentActiveAgents = requested;
    recordConcurrencySample(state, requested);
    appendAudit(state, {
      type: "concurrency_evaluated",
      actor: "entitlement_service",
      channel,
      summary: `Deployed ${requested} concurrent agent(s) within authorized ceiling (${velocity.maxAgents}) and earned ${velocity.executionStage.stageName} (${velocity.planningReadinessPct}% ready).`,
      metadata: {
        requested,
        maxAgents: velocity.maxAgents,
        effectiveLimit: velocity.effectiveConcurrencyLimit,
      },
    });
    saveState(state);
    return {
      approved: true,
      deployedAgents: requested,
      reason: `Active concurrency set to ${requested} of ${velocity.maxAgents} authorized agents (${velocity.executionStage.stageName}).`,
      recommendedPlanningActions: velocity.recommendedPlanningActions,
      snapshot: getGovernanceSnapshot(),
    };
  }

  const reasons: string[] = [];
  if (requested > velocity.readinessAllowedAgents) {
    const openCustomer = velocity.knowledgeQuestions
      .filter((q) => q.status === "open" && q.answerAuthority === "customer_required")
      .map((q) => q.topicLabel);
    reasons.push(
      `Preparation is incomplete: your project is currently at ${velocity.executionStage.stageName} (allows up to ${velocity.readinessAllowedAgents} concurrent agent${velocity.readinessAllowedAgents === 1 ? "" : "s"}). No purchase is required to resolve this—answer your open critical questions (${openCustomer.join(", ") || "recorded concerns"}) and run Advisor outputs to earn the next execution stage.`
    );
  }
  if (requested > velocity.maxAgents && velocity.readinessAllowedAgents >= requested) {
    reasons.push(
      `Capability ceiling gap: your project earned ${velocity.executionStage.stageName} (${velocity.readinessAllowedAgents} agents ready), but your current ${tierDisplayName(effectiveTier)} ceiling is ${velocity.maxAgents} agent${velocity.maxAgents === 1 ? "" : "s"}. An eligible 24-hour Boost can raise your ceiling and intelligence.`
    );
  } else if (requested > velocity.maxAgents && reasons.length === 0) {
    reasons.push(
      `Requested ${requested} agents exceeds your authorized ${tierDisplayName(effectiveTier)} ceiling of ${velocity.maxAgents} agent${velocity.maxAgents === 1 ? "" : "s"}.`
    );
  }

  const reasonText = reasons.join(" ");
  appendAudit(state, {
    type: "concurrency_evaluated",
    actor: "entitlement_service",
    channel,
    summary: `Blocked request for ${requested} concurrent agents: ${reasonText.slice(0, 180)}`,
    metadata: {
      requested,
      maxAgents: velocity.maxAgents,
      readinessAllowedAgents: velocity.readinessAllowedAgents,
      effectiveLimit: velocity.effectiveConcurrencyLimit,
      unresolvedConcerns: velocity.unresolvedConcernCount,
    },
  });
  saveState(state);

  return {
    approved: false,
    deployedAgents: state.currentActiveAgents,
    reason: reasonText,
    recommendedPlanningActions: velocity.recommendedPlanningActions,
    snapshot: getGovernanceSnapshot(),
  };
}

export function resolvePlanningConcern(
  concernId: string,
  channel: "voice" | "chat" | "ui"
): GovernanceSnapshot {
  const state = loadState();
  enforceTrialExpirations(state);

  const concern = state.concerns.find((c) => c.id === concernId);
  if (!concern) {
    throw new Error("Planning concern not found.");
  }

  const linked = state.knowledgeQuestions.filter((q) => q.concernId === concern.id);
  const openCustomer = linked.filter(
    (q) => q.status === "open" && q.answerAuthority === "customer_required"
  );

  // Strict enforcement: Advisor CANNOT resolve a concern while critical customer questions remain unanswered!
  if (openCustomer.length > 0) {
    throw new Error(
      `Cannot auto-resolve "${concern.title}". The Advisor cannot answer your critical founder question(s): ${openCustomer
        .map((q) => q.topicLabel)
        .join(", ")}. Please enter your answer(s) first.`
    );
  }

  // Run any remaining advisor_research outputs linked to this concern automatically
  const openAdvisor = linked.filter(
    (q) => q.status === "open" && q.answerAuthority === "advisor_research"
  );
  for (const q of openAdvisor) {
    if (q.systemOutputType) {
      runAdvisorSystemOutput({
        outputType: q.systemOutputType,
        goalContext: concern.title,
        channel,
      });
    }
  }

  syncConcernsAndFactorsFromGraph(state);

  appendAudit(state, {
    type: "concern_resolved",
    actor: "customer",
    channel,
    summary: `Resolved concern "${concern.title}" and reevaluated readiness without requiring purchase.`,
    metadata: { concernId, factorKey: concern.factorKey },
  });
  saveState(state);

  return getGovernanceSnapshot();
}

export function executeGovernedWorkflow(params: {
  workflowKey: string;
  goal: string;
  channel: "voice" | "chat" | "ui";
}): { record: WorkflowWorkRecord; snapshot: GovernanceSnapshot } {
  const state = loadState();
  enforceTrialExpirations(state);
  const snapshot = getGovernanceSnapshot();

  const workflowMeta: Record<
    string,
    { title: string; requiredTier: ProductTierId; deliverables: string[]; checkpoints: string[] }
  > = {
    "base-knowledge-brief": {
      title: "Personal Advisor Structured Plan & Research Brief",
      requiredTier: "base_intelligence",
      deliverables: [
        "Structured objective captured against the concern knowledge graph",
        "Advisor research scope separated from critical founder decisions",
      ],
      checkpoints: [
        "Answer remaining critical founder questions to earn the next execution stage",
      ],
    },
    "project-lab-plan": {
      title: "Project Lab Research & Review Plan",
      requiredTier: "small_business_advisor",
      deliverables: [
        "Vertical small-business research brief",
        "Structured Project Lab milestone sequence",
        "Business Knowledge Graph entity links",
      ],
      checkpoints: [
        "Confirm milestone owners and handoff schemas",
        "Verify execution stage before scaling parallel agents",
      ],
    },
    "business-graph-brief": {
      title: "Business Knowledge Graph Map",
      requiredTier: "small_business_advisor",
      deliverables: [
        "Mapped goal-to-deliverable relationships",
        "Structured client and initiative records",
      ],
      checkpoints: ["Link open dependencies to Project Lab tasks"],
    },
    "enterprise-evidence-approval": {
      title: "Evidence & Approval Governance Pack",
      requiredTier: "enterprise_advisor",
      deliverables: [
        "Policy compliance & resource allocation audit",
        "Cross-team dependency readiness matrix",
        "Formal evidence packet queued for approval sign-off",
      ],
      checkpoints: [
        "Record executive approval gate sign-off",
        "Validate handoff contracts across participating teams",
      ],
    },
    "dependency-readiness-audit": {
      title: "Dependency & Resource Orchestration Audit",
      requiredTier: "enterprise_advisor",
      deliverables: [
        "Critical-path dependency order across workstreams",
        "Resource ceiling and gate verification report",
      ],
      checkpoints: ["Resolve remaining dependency blockers before deploying additional agents"],
    },
    "developer-sdk-package": {
      title: "Vertical SDK Plugin Package",
      requiredTier: "developer_intelligence",
      deliverables: [
        "Validated Vertical SDK plugin manifest",
        "Typed input/output data contract specification",
      ],
      checkpoints: ["Submit packaged plugin to marketplace approval queue"],
    },
  };

  const customApp = state.customApps.find((a) => a.workflowKey === params.workflowKey);
  const meta =
    workflowMeta[params.workflowKey] ||
    (customApp
      ? {
          title: customApp.name,
          requiredTier: customApp.requiredTier,
          deliverables: [
            `Structured execution output conforming to ${customApp.dataContract.outputSchema}`,
            `Governed record archived under ${customApp.name}`,
          ],
          checkpoints: ["Verify structured output against downstream handoff contract"],
        }
      : null);

  if (!meta) {
    throw new Error(`Unknown governed workflow: ${params.workflowKey}`);
  }

  if (!hasTierEntitlement(snapshot, meta.requiredTier)) {
    appendAudit(state, {
      type: "entitlement_denied",
      actor: "entitlement_service",
      channel: params.channel,
      summary: `Blocked workflow "${meta.title}": requires ${meta.requiredTier.replace(/_/g, " ")}.`,
      metadata: { workflowKey: params.workflowKey, requiredTier: meta.requiredTier },
    });
    saveState(state);
    const tierName =
      snapshot.catalog.find((c) => c.id === meta.requiredTier)?.name || meta.requiredTier;
    throw new Error(
      `"${meta.title}" requires ${tierName}. Your current product (${snapshot.currentProduct.name}) does not include this capability.`
    );
  }

  const executedDuringBoost =
    meta.requiredTier !== "developer_intelligence" &&
    snapshot.activeTrial?.productId === meta.requiredTier &&
    tierRank(state.paidConsumerTier) < tierRank(meta.requiredTier as ConsumerTierId);

  const cleanGoal = params.goal.trim().slice(0, 400) || "Structured workspace workflow";
  const record: WorkflowWorkRecord = {
    id: `wf-${crypto.randomUUID().slice(0, 8)}`,
    workflowKey: params.workflowKey,
    workflowTitle: meta.title,
    productUsed: meta.requiredTier,
    executedDuringTrial: executedDuringBoost,
    goal: cleanGoal,
    structuredOutput: {
      summary: `Completed "${meta.title}" for goal: ${cleanGoal}.${
        executedDuringBoost
          ? " Produced during your 24-hour Boost and preserved permanently in your workspace records."
          : ""
      }`,
      deliverables: meta.deliverables,
      nextCheckpoints: meta.checkpoints,
    },
    createdAt: new Date().toISOString(),
  };

  state.workflowRecords.unshift(record);
  if (state.workflowRecords.length > 50) {
    state.workflowRecords = state.workflowRecords.slice(0, 50);
  }

  appendAudit(state, {
    type: "workflow_executed",
    actor: "customer",
    channel: params.channel,
    summary: `Executed "${meta.title}" (${executedDuringBoost ? "24h Boost" : "authorized tier"}). Output archived.`,
    metadata: {
      workflowKey: params.workflowKey,
      productUsed: meta.requiredTier,
      executedDuringTrial: executedDuringBoost,
    },
  });

  saveState(state);
  return { record, snapshot: getGovernanceSnapshot() };
}

export function createDeveloperMarketplaceApp(params: {
  name: string;
  summary: string;
  category: MarketplaceApp["category"];
  requiredTier: ConsumerTierId;
  inputSchema: string;
  outputSchema: string;
  submitForApproval: boolean;
}): { app: MarketplaceApp; snapshot: GovernanceSnapshot } {
  const state = loadState();
  enforceTrialExpirations(state);

  if (!state.developerEnrolled) {
    appendAudit(state, {
      type: "entitlement_denied",
      actor: "entitlement_service",
      channel: "ui",
      summary: "Blocked app creation: Developer Intelligence enrollment is required.",
      metadata: { requiredTier: "developer_intelligence" },
    });
    saveState(state);
    throw new Error(
      "App creation, packaging, and marketplace submission require active Developer Intelligence enrollment."
    );
  }

  const name = params.name.trim().slice(0, 80);
  const summary = params.summary.trim().slice(0, 260);
  if (!name || !summary) {
    throw new Error("App name and summary are required.");
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);

  const app: MarketplaceApp = {
    id: `dev-app-${crypto.randomUUID().slice(0, 6)}`,
    name,
    summary,
    category: params.category,
    requiredTier: params.requiredTier,
    monthlyPriceUsd: 0,
    includedWithTier: true,
    workflowKey: `custom-${slug || "plugin"}-${Date.now().toString(36)}`,
    dataContract: {
      inputSchema: params.inputSchema.trim().slice(0, 200) || "{ goal: string }",
      outputSchema: params.outputSchema.trim().slice(0, 200) || "{ deliverables: string[] }",
    },
    author: state.customerName,
    status: params.submitForApproval ? "submitted_for_review" : "draft",
    evidence: {
      id: `ev-custom-${crypto.randomUUID().slice(0, 6)}`,
      kind: "labeled_example",
      label: "Developer-submitted workflow",
      statement:
        "Packaged with the Vertical SDK; marketplace distribution is subject to platform owner approval.",
    },
  };

  state.customApps.unshift(app);

  appendAudit(state, {
    type: "app_submitted",
    actor: "customer",
    channel: "ui",
    summary: params.submitForApproval
      ? `Packaged and submitted "${app.name}" for marketplace approval.`
      : `Saved draft plugin "${app.name}" in Development Workspace.`,
    metadata: { appId: app.id, status: app.status },
  });

  saveState(state);
  return { app, snapshot: getGovernanceSnapshot() };
}

export function approveDeveloperApp(appId: string): GovernanceSnapshot {
  const state = loadState();
  const app = state.customApps.find((a) => a.id === appId);
  if (!app) {
    throw new Error("Submitted app not found.");
  }
  app.status = "approved";
  appendAudit(state, {
    type: "app_approved",
    actor: "platform_owner",
    channel: "ui",
    summary: `Platform owner approved "${app.name}" for consumer marketplace distribution.`,
    metadata: { appId: app.id },
  });
  saveState(state);
  return getGovernanceSnapshot();
}

export function updateOwnerPricing(
  updates: Partial<Record<Exclude<ProductTierId, "base_intelligence">, number>>
): GovernanceSnapshot {
  const state = loadState();
  const validKeys: Array<Exclude<ProductTierId, "base_intelligence">> = [
    "small_business_advisor",
    "enterprise_advisor",
    "developer_intelligence",
  ];

  for (const key of validKeys) {
    const val = updates[key];
    if (val !== undefined) {
      if (typeof val !== "number" || !Number.isFinite(val) || val < 0 || val > 50000) {
        throw new Error(
          `Invalid monthly price for ${key}. Must be a finite number between 0 and 50000.`
        );
      }
      const rounded = Math.round(val * 100) / 100;
      if (state.pricingOverrides[key] !== rounded) {
        state.pricingOverrides[key] = rounded;
        appendAudit(state, {
          type: "price_updated",
          actor: "platform_owner",
          channel: "ui",
          summary: `Platform owner updated ${key.replace(/_/g, " ")} subscription price to $${rounded}/month.`,
          metadata: { productId: key, monthlyPriceUsd: rounded },
        });
      }
    }
  }

  saveState(state);
  return getGovernanceSnapshot();
}

export function updateAdvancedSettings(
  settings: Partial<AdvancedModelSettings>
): GovernanceSnapshot {
  const state = loadState();
  if (
    settings.chatModel === "gemini-4-hydrogen" ||
    settings.chatModel === "gemini-3.5-flash-lite"
  ) {
    state.advancedSettings.chatModel = settings.chatModel;
  }
  if (
    settings.reasoningLevel === "low" ||
    settings.reasoningLevel === "medium" ||
    settings.reasoningLevel === "high"
  ) {
    state.advancedSettings.reasoningLevel = settings.reasoningLevel;
  }
  saveState(state);
  return getGovernanceSnapshot();
}

// =========================================================================
// System Instruction & Assistant Tools (Shared by Voice & Chat)
// =========================================================================

export function buildGovernanceSystemInstruction(
  baseInstruction: string,
  snapshot: GovernanceSnapshot
): string {
  const catalogSummary = snapshot.catalog
    .map(
      (p) =>
        `- ${p.name} (${p.id}): ${
          p.monthlyPriceUsd === 0 ? "Free" : `$${p.monthlyPriceUsd}/month`
        }, Max ${p.maxAgents} concurrent agents, 24-hour Boost eligible: ${
          p.trialEligible ? "Yes (24h)" : "No"
        }. Capabilities: ${p.incrementalCapabilities.join(", ")}.`
    )
    .join("\n");

  const openCustomerQuestions = snapshot.velocity.knowledgeQuestions
    .filter((q) => q.status === "open" && q.answerAuthority === "customer_required")
    .map((q) => `- [${q.id}] ${q.topicLabel}: "${q.prompt}" (Advisor CANNOT answer: ${q.whyAdvisorCannotAnswer})`)
    .join("\n");

  const openAdvisorQuestions = snapshot.velocity.knowledgeQuestions
    .filter((q) => q.status === "open" && q.answerAuthority === "advisor_research")
    .map((q) => `- [${q.id}] ${q.topicLabel} (can run ${q.systemOutputType}): "${q.prompt}"`)
    .join("\n");

  const unresolved = snapshot.velocity.concerns
    .filter((c) => !c.resolved)
    .map((c) => `- ${c.title}: ${c.blockingReason}`)
    .join("\n");

  const boostSummary = snapshot.activeTrial
    ? `ACTIVE 24-HOUR BOOST: ${snapshot.activeTrial.productName} (expires ${snapshot.activeTrial.expiresAt}, optional $${snapshot.activeTrial.proposedMonthlyPriceUsd}/month afterward, automatically expires without charging).`
    : snapshot.pendingTrialOffer
      ? `PENDING 24-HOUR BOOST OFFER AWAITING CONSENT: ${snapshot.pendingTrialOffer.productName} (boostId: ${snapshot.pendingTrialOffer.id}, projected expiration ${snapshot.pendingTrialOffer.projectedExpiresAt}, proposed $${snapshot.pendingTrialOffer.proposedMonthlyPriceUsd}/month afterward, no automatic billing).`
      : snapshot.latestExpiredTrial
        ? `EXPIRED 24-HOUR BOOST: ${snapshot.latestExpiredTrial.productName} expired at ${snapshot.latestExpiredTrial.expiredAt}. Enhanced ceiling and intelligence were removed automatically; all customer work is preserved; no charge occurred.`
        : "No active 24-hour Boost.";

  return `${baseInstruction}

PERSONAL ADVISOR, GOVERNED MARKETPLACE & VELOCITY POLICY (STRICTLY ENFORCED BY BACKEND):
You operate inside the AI OS Governed Product Marketplace. Speak in product names and business outcomes (keep model/reasoning settings inside Advanced Controls unless asked).

PERSONAL ADVISOR SYSTEM OUTPUTS (FREE FOR ALL USERS):
Personal Advisor sees the project database, recorded concerns, and the knowledge graph of questions. It can run five System Outputs:
1. Creates Plans (create_plan)
2. Researches Ideas (research_idea)
3. Validates Concepts (validate_concept)
4. Generates Market Data (generate_market_data)
5. Analyzes Competition (analyze_competition)

CRITICAL QUESTIONS THE ADVISOR CANNOT ANSWER:
You MUST NOT answer or invent answers to these five founder questions on the customer's behalf:
- What value you add (q-value-added)
- When you add that value (q-value-timing)
- Removing friction from the business model (q-friction-removal)
- Customer acquisition (q-customer-acquisition)
- Feedback loops (q-feedback-loops)
Instead, ask the customer these questions directly, listen to their answers, and call record_customer_question_answer to save their stated answer and reevaluate readiness with NO purchase required.

CURRENT AUTHORIZED CUSTOMER STATE:
- Current Product: ${snapshot.currentProduct.name} (${snapshot.effectiveConsumerTier})
- Authorized Ceiling (Max Agents): ${snapshot.velocity.maxAgents}
- Earned Execution Stage: ${snapshot.velocity.executionStage.stageName} (allows up to ${snapshot.velocity.readinessAllowedAgents} agents)
- Effective Concurrency Now: ${snapshot.velocity.effectiveConcurrencyLimit} (Active: ${snapshot.velocity.currentActiveAgents}, Avg: ${snapshot.velocity.averageAgentsInUse}, Util: ${Math.round(snapshot.velocity.utilization * 100)}%)
- Planning Readiness: ${snapshot.velocity.planningReadinessPct}% (${snapshot.velocity.unresolvedConcernCount} unresolved concerns)
- Ceiling Constrained (earned stage > purchased ceiling): ${snapshot.velocity.ceilingConstrained ? "YES" : "NO"}
- ${boostSummary}

RECORDED UNRESOLVED CONCERNS:
${unresolved || "None — all recorded concerns resolved."}

OPEN CRITICAL FOUNDER QUESTIONS (YOU CANNOT ANSWER THESE—ASK THE CUSTOMER):
${openCustomerQuestions || "All critical founder questions have been answered."}

OPEN ADVISOR SYSTEM OUTPUTS (YOU CAN RUN THESE VIA run_advisor_system_output):
${openAdvisorQuestions || "All Advisor research outputs have been completed."}

PRODUCT CATALOG (OWNER-CONFIGURED PRICING):
${catalogSummary}

NON-NEGOTIABLE DECISION TREE:
1. NEVER SELL AN UPGRADE TO RESOLVE A PLANNING PROBLEM.
2. IF PREPARATION IS INCOMPLETE (unresolved concerns or unanswered critical founder questions):
   - Explain the recorded concerns clearly.
   - Ask the customer the open critical founder questions (value added, timing, friction removal, customer acquisition, feedback loops) and offer to run Advisor System Outputs (create_plan, research_idea, validate_concept, generate_market_data, analyze_competition).
   - Record their answers via record_customer_question_answer and reevaluate readiness WITHOUT requiring any purchase.
   - Do NOT offer a 24-hour Boost or pitch a paid tier to solve a planning problem.
3. IF THE PURCHASED CEILING OR INTELLIGENCE IS INSUFFICIENT (preparation complete, or earned execution stage exceeds purchased ceiling):
   - Explain the specific capability or ceiling gap using verified capabilities or labeled examples only.
   - Offer an eligible 24-hour Boost via offer_24h_boost, displaying exact expiration time and proposed price.
   - Require explicit consent before calling activate_approved_boost.
   - Remind them that the Boost expires automatically without charging, preserves all customer work, and that a Boost increases the available ceiling and intelligence while the project must still earn its execution stage.`;
}

// Tool declarations for Gemini Interactions API (/api/chat)
export const ASSISTANT_TOOLS_INTERACTIONS = [
  {
    type: "function" as const,
    name: "inspect_entitlements_and_velocity",
    description:
      "Inspect the customer's current product, earned execution stage, authorized max agents, recorded concerns, knowledge graph questions, and 24-hour Boost status.",
    parameters: {
      type: "object",
      properties: {
        open_view: {
          type: "boolean",
          description: "If true, open the Marketplace & Advisor Readiness overview in the UI.",
        },
      },
    },
  },
  {
    type: "function" as const,
    name: "run_advisor_system_output",
    description:
      "Run one of Personal Advisor's five System Outputs (create_plan, research_idea, validate_concept, generate_market_data, analyze_competition) to populate Advisor-answerable knowledge graph nodes and reevaluate readiness at zero cost.",
    parameters: {
      type: "object",
      properties: {
        output_type: {
          type: "string",
          enum: [
            "create_plan",
            "research_idea",
            "validate_concept",
            "generate_market_data",
            "analyze_competition",
          ],
          description: "The Personal Advisor system output to execute.",
        },
        goal_context: {
          type: "string",
          description: "The business idea or objective being researched, validated, or planned.",
        },
      },
      required: ["output_type"],
    },
  },
  {
    type: "function" as const,
    name: "record_customer_question_answer",
    description:
      "Record the customer's OWN stated answer to a critical knowledge graph question that the Advisor cannot answer (value added, timing, friction removal, customer acquisition, or feedback loops) and reevaluate readiness without requiring purchase.",
    parameters: {
      type: "object",
      properties: {
        question_id: {
          type: "string",
          enum: [
            "q-value-added",
            "q-value-timing",
            "q-friction-removal",
            "q-customer-acquisition",
            "q-feedback-loops",
          ],
          description: "ID of the critical founder question answered by the customer.",
        },
        customer_answer: {
          type: "string",
          description: "The customer's explicit answer in their own words.",
        },
      },
      required: ["question_id", "customer_answer"],
    },
  },
  {
    type: "function" as const,
    name: "evaluate_business_goal",
    description:
      "Evaluate a customer's stated business goal. If preparation is incomplete, returns recorded concerns without pitching an upgrade. If purchased ceiling or intelligence is insufficient, identifies the specific capability gap and eligible 24-hour Boost.",
    parameters: {
      type: "object",
      properties: {
        stated_goal: {
          type: "string",
          description: "The customer's business goal or desired workflow outcome.",
        },
      },
      required: ["stated_goal"],
    },
  },
  {
    type: "function" as const,
    name: "open_product_preview",
    description:
      "Present an interactive product preview modal for a specific product tier showing incremental capabilities, evidence, and pricing.",
    parameters: {
      type: "object",
      properties: {
        product_id: {
          type: "string",
          enum: [
            "base_intelligence",
            "small_business_advisor",
            "enterprise_advisor",
            "developer_intelligence",
          ],
          description: "The product tier ID to preview.",
        },
      },
      required: ["product_id"],
    },
  },
  {
    type: "function" as const,
    name: "offer_24h_boost",
    description:
      "Prepare a 24-hour Boost offer ONLY when the purchased ceiling or intelligence is insufficient (NEVER to resolve a planning problem). Shows exact expiration time and optional monthly price; requires explicit customer consent.",
    parameters: {
      type: "object",
      properties: {
        product_id: {
          type: "string",
          enum: ["small_business_advisor", "enterprise_advisor"],
          description: "The eligible consumer product tier for a 24-hour Boost.",
        },
        goal_context: {
          type: "string",
          description: "The specific capability or ceiling gap this Boost addresses.",
        },
      },
      required: ["product_id"],
    },
  },
  {
    type: "function" as const,
    name: "activate_approved_boost",
    description:
      "Activate a pending 24-hour Boost ONLY AFTER the customer has explicitly granted consent. Automatically expires in 24 hours without charging; project must still earn its execution stage.",
    parameters: {
      type: "object",
      properties: {
        boost_id: {
          type: "string",
          description: "ID of the pending 24-hour Boost offer to activate.",
        },
        customer_explicitly_approved: {
          type: "boolean",
          description: "Must be true only if the customer explicitly granted consent.",
        },
      },
      required: ["boost_id", "customer_explicitly_approved"],
    },
  },
  {
    type: "function" as const,
    name: "execute_governed_workflow",
    description:
      "Run a governed workflow using the customer's backend-verified entitlements and save the output permanently.",
    parameters: {
      type: "object",
      properties: {
        workflow_key: {
          type: "string",
          enum: [
            "base-knowledge-brief",
            "project-lab-plan",
            "business-graph-brief",
            "enterprise-evidence-approval",
            "dependency-readiness-audit",
            "developer-sdk-package",
          ],
          description: "The governed workflow key to execute.",
        },
        goal: {
          type: "string",
          description: "The customer's concrete goal for this workflow run.",
        },
      },
      required: ["workflow_key", "goal"],
    },
  },
  {
    type: "function" as const,
    name: "request_agent_concurrency",
    description:
      "Attempt to adjust active concurrent agents. Strictly enforces both authorized ceiling and earned execution stage; explains exact planning blockers or ceiling gaps.",
    parameters: {
      type: "object",
      properties: {
        desired_agents: {
          type: "number",
          description: "Number of concurrent agents requested.",
        },
      },
      required: ["desired_agents"],
    },
  },
];

// Matching FunctionDeclarations for Gemini 4 Live API (/api/live)
export const ASSISTANT_TOOLS_LIVE: FunctionDeclaration[] = [
  {
    name: "inspect_entitlements_and_velocity",
    description:
      "Inspect current product, earned execution stage, authorized max agents, recorded concerns, knowledge graph questions, and 24-hour Boost status.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        open_view: {
          type: Type.BOOLEAN,
          description: "If true, open the Marketplace & Advisor Readiness overview in the UI.",
        },
      },
    },
  },
  {
    name: "run_advisor_system_output",
    description:
      "Run one of Personal Advisor's five System Outputs (create_plan, research_idea, validate_concept, generate_market_data, analyze_competition) at zero cost.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        output_type: {
          type: Type.STRING,
          description:
            "One of: create_plan, research_idea, validate_concept, generate_market_data, analyze_competition",
        },
        goal_context: {
          type: Type.STRING,
          description: "The business idea or objective being researched, validated, or planned.",
        },
      },
      required: ["output_type"],
    },
  },
  {
    name: "record_customer_question_answer",
    description:
      "Record the customer's OWN stated answer to a critical founder question (q-value-added, q-value-timing, q-friction-removal, q-customer-acquisition, q-feedback-loops) and reevaluate readiness without requiring purchase.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        question_id: {
          type: Type.STRING,
          description:
            "One of: q-value-added, q-value-timing, q-friction-removal, q-customer-acquisition, q-feedback-loops",
        },
        customer_answer: {
          type: Type.STRING,
          description: "The customer's explicit answer in their own words.",
        },
      },
      required: ["question_id", "customer_answer"],
    },
  },
  {
    name: "evaluate_business_goal",
    description:
      "Evaluate a customer's business goal. Never sells an upgrade for a planning problem; explains recorded concerns when preparation is incomplete, or explains capability/ceiling gaps when ready.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        stated_goal: {
          type: Type.STRING,
          description: "The customer's business goal or desired workflow outcome.",
        },
      },
      required: ["stated_goal"],
    },
  },
  {
    name: "open_product_preview",
    description:
      "Present an interactive product preview modal for a specific product tier.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        product_id: {
          type: Type.STRING,
          description:
            "One of: base_intelligence, small_business_advisor, enterprise_advisor, developer_intelligence",
        },
      },
      required: ["product_id"],
    },
  },
  {
    name: "offer_24h_boost",
    description:
      "Prepare an eligible 24-hour Boost offer ONLY when purchased ceiling or intelligence is insufficient (NEVER for planning problems). Requires explicit consent.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        product_id: {
          type: Type.STRING,
          description: "One of: small_business_advisor, enterprise_advisor",
        },
        goal_context: {
          type: Type.STRING,
          description: "The specific capability or ceiling gap this Boost addresses.",
        },
      },
      required: ["product_id"],
    },
  },
  {
    name: "activate_approved_boost",
    description:
      "Activate a pending 24-hour Boost ONLY AFTER explicit customer consent.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        boost_id: {
          type: Type.STRING,
          description: "ID of the pending 24-hour Boost offer to activate.",
        },
        customer_explicitly_approved: {
          type: Type.BOOLEAN,
          description: "Must be true only if the customer explicitly said yes.",
        },
      },
      required: ["boost_id", "customer_explicitly_approved"],
    },
  },
  {
    name: "execute_governed_workflow",
    description:
      "Run a real governed workflow using backend-verified entitlements and save the structured deliverable permanently.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        workflow_key: {
          type: Type.STRING,
          description:
            "One of: base-knowledge-brief, project-lab-plan, business-graph-brief, enterprise-evidence-approval, dependency-readiness-audit, developer-sdk-package",
        },
        goal: {
          type: Type.STRING,
          description: "The customer's concrete goal for this workflow run.",
        },
      },
      required: ["workflow_key", "goal"],
    },
  },
  {
    name: "request_agent_concurrency",
    description:
      "Attempt to adjust active concurrent agents, enforcing both authorized ceiling and earned execution stage.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        desired_agents: {
          type: Type.NUMBER,
          description: "Number of concurrent agents requested.",
        },
      },
      required: ["desired_agents"],
    },
  },
];

export function executeAssistantTool(
  name: string,
  args: Record<string, unknown>,
  channel: "voice" | "chat"
): { result: Record<string, unknown>; uiAction?: AssistantUIAction; snapshot: GovernanceSnapshot } {
  try {
    if (name === "inspect_entitlements_and_velocity") {
      const snapshot = getGovernanceSnapshot();
      return {
        result: {
          currentProduct: snapshot.currentProduct.name,
          effectiveTier: snapshot.effectiveConsumerTier,
          developerEnrolled: snapshot.developerEnrolled,
          maxAgents: snapshot.velocity.maxAgents,
          earnedExecutionStage: snapshot.velocity.executionStage,
          effectiveConcurrencyLimit: snapshot.velocity.effectiveConcurrencyLimit,
          currentActiveAgents: snapshot.velocity.currentActiveAgents,
          averageAgentsInUse: snapshot.velocity.averageAgentsInUse,
          utilizationPct: Math.round(snapshot.velocity.utilization * 100),
          planningReadinessPct: snapshot.velocity.planningReadinessPct,
          ceilingConstrained: snapshot.velocity.ceilingConstrained,
          unresolvedConcerns: snapshot.velocity.concerns
            .filter((c) => !c.resolved)
            .map((c) => ({
              id: c.id,
              title: c.title,
              blockingReason: c.blockingReason,
              recommendedPlanningWork: c.recommendedPlanningWork,
            })),
          openCriticalCustomerQuestions: snapshot.velocity.knowledgeQuestions
            .filter((q) => q.status === "open" && q.answerAuthority === "customer_required")
            .map((q) => ({
              id: q.id,
              topicLabel: q.topicLabel,
              prompt: q.prompt,
              whyAdvisorCannotAnswer: q.whyAdvisorCannotAnswer,
            })),
          openAdvisorOutputs: snapshot.velocity.knowledgeQuestions
            .filter((q) => q.status === "open" && q.answerAuthority === "advisor_research")
            .map((q) => ({
              id: q.id,
              outputType: q.systemOutputType,
              topicLabel: q.topicLabel,
            })),
          activeBoost: snapshot.activeTrial,
          pendingBoostOffer: snapshot.pendingTrialOffer,
          latestExpiredBoost: snapshot.latestExpiredTrial,
        },
        uiAction: args.open_view ? { type: "open_velocity" } : undefined,
        snapshot,
      };
    }

    if (name === "run_advisor_system_output") {
      const outputType = args.output_type as AdvisorSystemOutputType;
      const goalContext =
        typeof args.goal_context === "string" ? args.goal_context : undefined;
      const { record, question, snapshot } = runAdvisorSystemOutput({
        outputType,
        goalContext,
        channel,
      });
      return {
        result: {
          completed: true,
          outputTitle: record.workflowTitle,
          answeredNode: question.topicLabel,
          summary: record.structuredOutput.summary,
          deliverables: record.structuredOutput.deliverables,
          newReadinessPct: snapshot.velocity.planningReadinessPct,
          earnedExecutionStage: snapshot.velocity.executionStage.stageName,
          openCriticalCustomerQuestions: snapshot.velocity.knowledgeQuestions
            .filter((q) => q.status === "open" && q.answerAuthority === "customer_required")
            .map((q) => ({ id: q.id, topicLabel: q.topicLabel, prompt: q.prompt })),
        },
        uiAction: { type: "open_velocity" },
        snapshot,
      };
    }

    if (name === "record_customer_question_answer") {
      const questionId = typeof args.question_id === "string" ? args.question_id : "";
      const customerAnswer =
        typeof args.customer_answer === "string" ? args.customer_answer : "";
      const { question, snapshot } = answerCustomerQuestion({
        questionId,
        answer: customerAnswer,
        channel,
      });
      return {
        result: {
          recorded: true,
          topicLabel: question.topicLabel,
          newReadinessPct: snapshot.velocity.planningReadinessPct,
          earnedExecutionStage: snapshot.velocity.executionStage.stageName,
          readinessAllowedAgents: snapshot.velocity.readinessAllowedAgents,
          maxAgents: snapshot.velocity.maxAgents,
          ceilingConstrained: snapshot.velocity.ceilingConstrained,
          remainingCustomerQuestions: snapshot.velocity.knowledgeQuestions
            .filter((q) => q.status === "open" && q.answerAuthority === "customer_required")
            .map((q) => ({ id: q.id, topicLabel: q.topicLabel, prompt: q.prompt })),
        },
        uiAction: { type: "open_velocity" },
        snapshot,
      };
    }

    if (name === "evaluate_business_goal") {
      const statedGoal = typeof args.stated_goal === "string" ? args.stated_goal : "";
      if (!statedGoal.trim()) {
        throw new Error("stated_goal is required.");
      }
      const { recommendation, snapshot } = evaluateBusinessGoal(statedGoal, channel);
      return {
        result: {
          recommendation,
          currentProduct: snapshot.currentProduct.name,
          earnedExecutionStage: snapshot.velocity.executionStage.stageName,
        },
        uiAction:
          recommendation.blockerType === "planning_incomplete"
            ? { type: "open_velocity" }
            : recommendation.recommendedProductId
              ? { type: "open_preview", productId: recommendation.recommendedProductId }
              : { type: "open_marketplace" },
        snapshot,
      };
    }

    if (name === "open_product_preview") {
      const productId = args.product_id as ProductTierId;
      const snapshot = getGovernanceSnapshot();
      const product = snapshot.catalog.find((c) => c.id === productId);
      if (!product) {
        throw new Error("Unknown product_id.");
      }
      return {
        result: {
          openedPreview: product.name,
          monthlyPriceUsd: product.monthlyPriceUsd,
          maxAgents: product.maxAgents,
          incrementalCapabilities: product.incrementalCapabilities,
          boostEligible: product.trialEligible,
          evidence: product.evidence,
          note: "A Boost increases the available ceiling and intelligence. The project must still earn its execution stage.",
        },
        uiAction: { type: "open_preview", productId: product.id },
        snapshot,
      };
    }

    if (name === "offer_24h_boost" || name === "offer_24h_trial") {
      const snapshotBefore = getGovernanceSnapshot();
      // Backend policy guard: assistant may NEVER offer an upgrade/Boost to resolve a planning problem!
      if (
        snapshotBefore.velocity.unresolvedConcernCount > 0 &&
        !snapshotBefore.velocity.ceilingConstrained
      ) {
        return {
          result: {
            blocked: true,
            policy: "Never sell an upgrade to resolve a planning problem.",
            reason:
              "Preparation is incomplete and your project has not hit its purchased ceiling yet. Explain the recorded concerns, help the customer answer the critical founder questions, and reevaluate readiness without requiring purchase.",
            recordedConcerns: snapshotBefore.velocity.concerns
              .filter((c) => !c.resolved)
              .map((c) => c.title),
            openCriticalCustomerQuestions: snapshotBefore.velocity.knowledgeQuestions
              .filter((q) => q.status === "open" && q.answerAuthority === "customer_required")
              .map((q) => ({ id: q.id, topicLabel: q.topicLabel, prompt: q.prompt })),
          },
          uiAction: { type: "open_velocity" },
          snapshot: snapshotBefore,
        };
      }

      const productId = args.product_id as ConsumerTierId;
      const goalContext = typeof args.goal_context === "string" ? args.goal_context : undefined;
      const { trial: boost, snapshot } = offerTrial(productId, channel, goalContext);
      return {
        result: {
          boostId: boost.id,
          productName: boost.productName,
          status: boost.status,
          projectedExpiresAt: boost.projectedExpiresAt,
          proposedMonthlyPriceUsd: boost.proposedMonthlyPriceUsd,
          automaticBilling: false,
          instruction:
            "Ask the customer for explicit consent to activate this 24-hour Boost, state the exact expiration time and optional monthly price clearly, and remind them that the Boost expires automatically without charging while their project still earns its execution stage.",
        },
        uiAction: { type: "open_trial_consent", productId, trialId: boost.id },
        snapshot,
      };
    }

    if (name === "activate_approved_boost" || name === "activate_approved_trial") {
      const approved = Boolean(args.customer_explicitly_approved);
      const snapshotBefore = getGovernanceSnapshot();
      const boostId =
        (typeof args.boost_id === "string" && args.boost_id) ||
        (typeof args.trial_id === "string" && args.trial_id) ||
        snapshotBefore.pendingTrialOffer?.id ||
        "";
      if (!boostId) {
        throw new Error(
          "No pending 24-hour Boost offer exists. Offer the eligible 24-hour Boost first and request explicit consent."
        );
      }
      const { trial: boost, snapshot } = recordTrialConsentAndMaybeActivate(
        boostId,
        approved,
        channel
      );
      return {
        result: {
          boostId: boost.id,
          status: boost.status,
          productName: boost.productName,
          activatedAt: boost.activatedAt,
          expiresAt: boost.expiresAt,
          automaticBilling: false,
          note: approved
            ? "24-hour Boost activated through the entitlement service. Ceiling and intelligence increased; Boost expires automatically after 24 hours without charging while preserving all work. The project must still earn its execution stage."
            : "24-hour Boost offer declined and recorded.",
        },
        uiAction: approved ? { type: "open_marketplace" } : undefined,
        snapshot,
      };
    }

    if (name === "execute_governed_workflow") {
      const workflowKey = typeof args.workflow_key === "string" ? args.workflow_key : "";
      const goal = typeof args.goal === "string" ? args.goal : "Customer workflow";
      const { record, snapshot } = executeGovernedWorkflow({ workflowKey, goal, channel });
      return {
        result: {
          executed: true,
          record,
        },
        uiAction: { type: "open_marketplace" },
        snapshot,
      };
    }

    if (name === "request_agent_concurrency") {
      const desired = Number(args.desired_agents);
      const outcome = requestAgentDeployment(desired, channel);
      return {
        result: {
          approved: outcome.approved,
          deployedAgents: outcome.deployedAgents,
          reason: outcome.reason,
          recommendedPlanningActions: outcome.recommendedPlanningActions,
        },
        uiAction: { type: "open_velocity" },
        snapshot: outcome.snapshot,
      };
    }

    const snapshot = getGovernanceSnapshot();
    return {
      result: { error: `Tool "${name}" is not authorized for the assistant.` },
      snapshot,
    };
  } catch (err) {
    const snapshot = getGovernanceSnapshot();
    return {
      result: { error: err instanceof Error ? err.message : String(err) },
      snapshot,
    };
  }
}
