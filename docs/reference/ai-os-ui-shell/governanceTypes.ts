export type ProductTierId =
  | "base_intelligence"
  | "small_business_advisor"
  | "enterprise_advisor"
  | "developer_intelligence";

export type ConsumerTierId =
  | "base_intelligence"
  | "small_business_advisor"
  | "enterprise_advisor";

export type EvidenceKind = "verified_capability" | "labeled_example";

export interface ProductEvidence {
  id: string;
  kind: EvidenceKind;
  label: string;
  statement: string;
}

export interface ProductTierDefinition {
  id: ProductTierId;
  name: string;
  audience: string;
  tagline: string;
  billingModel: "free" | "subscription" | "developer_enrollment";
  monthlyPriceUsd: number;
  maxAgents: number;
  rank: number;
  trialEligible: boolean;
  trialDurationHours: number;
  capabilities: string[];
  incrementalCapabilities: string[];
  businessOutcomes: string[];
  structuredContractSummary: string;
  evidence: ProductEvidence[];
  previewWorkflow: {
    id: string;
    title: string;
    sampleGoal: string;
    expectedDeliverable: string;
    steps: string[];
  };
}

export type MarketplaceAppStatus = "approved" | "submitted_for_review" | "draft";

export interface MarketplaceApp {
  id: string;
  name: string;
  summary: string;
  category: "Planning" | "Knowledge Graph" | "Governance" | "Developer SDK";
  requiredTier: ProductTierId;
  monthlyPriceUsd: number;
  includedWithTier: boolean;
  workflowKey: string;
  dataContract: {
    inputSchema: string;
    outputSchema: string;
  };
  author: string;
  status: MarketplaceAppStatus;
  evidence: ProductEvidence;
}

export type ReadinessFactorKey =
  | "goal_clarity"
  | "dependency_readiness"
  | "resolved_concerns"
  | "validated_handoffs"
  | "available_resources"
  | "required_approvals"
  | "active_gates";

export interface ReadinessFactor {
  key: ReadinessFactorKey;
  label: string;
  ready: boolean;
  detail: string;
}

export type QuestionAnswerAuthority = "advisor_research" | "customer_required";

export type AdvisorSystemOutputType =
  | "create_plan"
  | "research_idea"
  | "validate_concept"
  | "generate_market_data"
  | "analyze_competition";

export type KnowledgeQuestionTopic =
  | "value_added"
  | "value_timing"
  | "friction_removal"
  | "customer_acquisition"
  | "feedback_loops"
  | "research_ideas"
  | "market_data"
  | "competition"
  | "concept_validation"
  | "execution_plan";

export interface KnowledgeQuestion {
  id: string;
  concernId: string;
  factorKey: ReadinessFactorKey;
  topic: KnowledgeQuestionTopic;
  topicLabel: string;
  prompt: string;
  answerAuthority: QuestionAnswerAuthority;
  whyAdvisorCannotAnswer?: string;
  systemOutputType?: AdvisorSystemOutputType;
  systemOutputLabel?: string;
  dependsOnQuestionIds: string[];
  status: "open" | "answered";
  answer: string | null;
  answeredBy: "customer" | "advisor" | null;
  answeredAt?: string;
}

export interface PlanningConcern {
  id: string;
  factorKey: ReadinessFactorKey;
  title: string;
  blockingReason: string;
  recommendedPlanningWork: string;
  resolved: boolean;
  resolvedAt?: string;
}

export interface ConcurrencySample {
  timestamp: number;
  activeAgents: number;
}

export interface ExecutionStageInfo {
  stageIndex: 1 | 2 | 3 | 4;
  stageName: string;
  stageDescription: string;
  earnedConcurrencyCapacity: number;
  nextStageRequirement: string;
  preparationComplete: boolean;
}

export interface VelocitySnapshot {
  maxAgents: number;
  readinessAllowedAgents: number;
  effectiveConcurrencyLimit: number;
  currentActiveAgents: number;
  averageAgentsInUse: number;
  utilization: number;
  planningReadinessPct: number;
  ceilingConstrained: boolean;
  executionStage: ExecutionStageInfo;
  readinessFactors: ReadinessFactor[];
  concerns: PlanningConcern[];
  knowledgeQuestions: KnowledgeQuestion[];
  unresolvedConcernCount: number;
  openCustomerQuestionsCount: number;
  openAdvisorQuestionsCount: number;
  blockingReasons: string[];
  recommendedPlanningActions: string[];
}

export type TrialStatus =
  | "pending_consent"
  | "active"
  | "expired"
  | "converted"
  | "declined";

export interface TrialRecord {
  id: string;
  productId: ConsumerTierId;
  productName: string;
  status: TrialStatus;
  proposedMonthlyPriceUsd: number;
  offeredAt: string;
  projectedExpiresAt: string;
  consentDecisionAt?: string;
  activatedAt?: string;
  expiresAt?: string;
  expiredAt?: string;
  automaticBilling: false;
  channel: "voice" | "chat" | "ui";
  goalContext?: string;
}

export type RecommendationBlockerType =
  | "planning_incomplete"
  | "capability_gap"
  | "ready_and_supported";

export interface SalesRecommendation {
  id: string;
  createdAt: string;
  statedGoal: string;
  desiredOutcome: string;
  blockerType: RecommendationBlockerType;
  supportedByCurrentTier: boolean;
  currentProductId: ConsumerTierId;
  missingCapabilities: string[];
  recordedConcernTitles: string[];
  unansweredCriticalQuestions: string[];
  recommendedProductId: ProductTierId | null;
  recommendedProductName: string | null;
  incrementalValueSummary: string;
  trialEligible: boolean;
  evidence: ProductEvidence[];
  channel: "voice" | "chat" | "ui";
}

export interface WorkflowWorkRecord {
  id: string;
  workflowKey: string;
  workflowTitle: string;
  productUsed: ProductTierId;
  executedDuringTrial: boolean;
  goal: string;
  structuredOutput: {
    summary: string;
    deliverables: string[];
    nextCheckpoints: string[];
  };
  createdAt: string;
}

export type GovernanceEventType =
  | "recommendation_created"
  | "trial_offered"
  | "trial_consent_recorded"
  | "trial_activated"
  | "trial_expired"
  | "purchase_confirmed"
  | "developer_enrolled"
  | "app_submitted"
  | "app_approved"
  | "app_activated"
  | "price_updated"
  | "workflow_executed"
  | "advisor_output_generated"
  | "customer_question_answered"
  | "entitlement_denied"
  | "concurrency_evaluated"
  | "concern_resolved";

export interface GovernanceAuditEvent {
  id: string;
  timestamp: string;
  type: GovernanceEventType;
  actor: "customer" | "assistant" | "platform_owner" | "entitlement_service";
  channel: "voice" | "chat" | "ui" | "system";
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface AdvancedModelSettings {
  chatModel: "gemini-4-hydrogen" | "gemini-3.5-flash-lite";
  reasoningLevel: "low" | "medium" | "high";
}

export interface GovernanceSnapshot {
  customerName: string;
  customerEmail: string;
  paidConsumerTier: ConsumerTierId;
  effectiveConsumerTier: ConsumerTierId;
  currentProduct: ProductTierDefinition;
  nextRecommendedProduct: ProductTierDefinition | null;
  authorizedCapabilities: string[];
  developerEnrolled: boolean;
  activatedAppIds: string[];
  activeTrial: TrialRecord | null;
  pendingTrialOffer: TrialRecord | null;
  latestExpiredTrial: TrialRecord | null;
  trials: TrialRecord[];
  latestRecommendation: SalesRecommendation | null;
  recommendations: SalesRecommendation[];
  velocity: VelocitySnapshot;
  catalog: ProductTierDefinition[];
  marketplaceApps: MarketplaceApp[];
  workflowRecords: WorkflowWorkRecord[];
  auditLog: GovernanceAuditEvent[];
  advancedSettings: AdvancedModelSettings;
}

export interface AssistantUIAction {
  type:
    | "open_marketplace"
    | "open_preview"
    | "open_trial_consent"
    | "open_velocity"
    | "open_developer"
    | "open_voice_settings"
    | "open_disc_settings"
    | "open_system_config"
    | "open_workspace_apps";
  productId?: ProductTierId;
  trialId?: string;
}
