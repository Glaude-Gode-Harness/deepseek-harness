import type {
  AdvancedModelSettings,
  AdvisorSystemOutputType,
  ConsumerTierId,
  GovernanceSnapshot,
  KnowledgeQuestion,
  MarketplaceApp,
  ProductTierId,
  SalesRecommendation,
  TrialRecord,
  WorkflowWorkRecord,
} from "../../shared/governanceTypes";

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

export function fetchGovernanceState(): Promise<GovernanceSnapshot> {
  return apiJson<GovernanceSnapshot>("/api/governance/state");
}

export function evaluateGoalApi(
  statedGoal: string
): Promise<{ recommendation: SalesRecommendation; snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/evaluate-goal", {
    method: "POST",
    body: JSON.stringify({ statedGoal }),
  });
}

export function offerTrialApi(
  productId: ConsumerTierId,
  goalContext?: string
): Promise<{ trial: TrialRecord; snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/trial/offer", {
    method: "POST",
    body: JSON.stringify({ productId, goalContext }),
  });
}

export function respondTrialConsentApi(
  trialId: string,
  approved: boolean
): Promise<{ trial: TrialRecord; snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/trial/consent", {
    method: "POST",
    body: JSON.stringify({ trialId, approved }),
  });
}

export function expireActiveTrialNowApi(): Promise<{ snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/trial/expire-now", {
    method: "POST",
  });
}

export function confirmPurchaseApi(params: {
  productId: ProductTierId;
  explicitConfirmation: true;
  acknowledgedPriceUsd: number;
}): Promise<{ snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/purchase/confirm", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function activateMarketplaceAppApi(
  appId: string
): Promise<{ snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/apps/activate", {
    method: "POST",
    body: JSON.stringify({ appId }),
  });
}

export function deployAgentsApi(desiredAgents: number): Promise<{
  approved: boolean;
  deployedAgents: number;
  reason: string;
  recommendedPlanningActions: string[];
  snapshot: GovernanceSnapshot;
}> {
  return apiJson("/api/governance/velocity/deploy", {
    method: "POST",
    body: JSON.stringify({ desiredAgents }),
  });
}

export function resolveConcernApi(
  concernId: string
): Promise<{ snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/velocity/resolve-concern", {
    method: "POST",
    body: JSON.stringify({ concernId }),
  });
}

export function answerCustomerQuestionApi(
  questionId: string,
  answer: string
): Promise<{ question: KnowledgeQuestion; snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/advisor/answer-question", {
    method: "POST",
    body: JSON.stringify({ questionId, answer }),
  });
}

export function runAdvisorSystemOutputApi(
  outputType: AdvisorSystemOutputType,
  goalContext?: string
): Promise<{ record: WorkflowWorkRecord; question: KnowledgeQuestion; snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/advisor/system-output", {
    method: "POST",
    body: JSON.stringify({ outputType, goalContext }),
  });
}

export function runGovernedWorkflowApi(
  workflowKey: string,
  goal: string
): Promise<{ record: WorkflowWorkRecord; snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/workflows/run", {
    method: "POST",
    body: JSON.stringify({ workflowKey, goal }),
  });
}

export function createDeveloperAppApi(params: {
  name: string;
  summary: string;
  category: MarketplaceApp["category"];
  requiredTier: ConsumerTierId;
  inputSchema: string;
  outputSchema: string;
  submitForApproval: boolean;
}): Promise<{ app: MarketplaceApp; snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/developer/apps", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export function approveDeveloperAppApi(
  appId: string
): Promise<{ snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/owner/approve-app", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Platform-Owner": "true" },
    body: JSON.stringify({ appId }),
  });
}

export function updateOwnerPricingApi(
  updates: Partial<Record<Exclude<ProductTierId, "base_intelligence">, number>>
): Promise<{ snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/owner/pricing", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Platform-Owner": "true" },
    body: JSON.stringify(updates),
  });
}

export function updateAdvancedSettingsApi(
  settings: Partial<AdvancedModelSettings>
): Promise<{ snapshot: GovernanceSnapshot }> {
  return apiJson("/api/governance/advanced-settings", {
    method: "POST",
    body: JSON.stringify(settings),
  });
}
