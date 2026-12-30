import { useState, useEffect, FormEvent } from "react";
import { motion } from "motion/react";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Shield,
  Sliders,
  Code2,
  Layers,
  Play,
  GitBranch,
  UserCheck,
  Sparkles,
} from "lucide-react";
import type {
  AdvisorSystemOutputType,
  ConsumerTierId,
  GovernanceSnapshot,
  MarketplaceApp,
  ProductTierDefinition,
  ProductTierId,
} from "../../shared/governanceTypes";
import {
  activateMarketplaceAppApi,
  answerCustomerQuestionApi,
  approveDeveloperAppApi,
  createDeveloperAppApi,
  deployAgentsApi,
  evaluateGoalApi,
  expireActiveTrialNowApi,
  offerTrialApi,
  respondTrialConsentApi,
  runAdvisorSystemOutputApi,
  runGovernedWorkflowApi,
  updateAdvancedSettingsApi,
  updateOwnerPricingApi,
} from "../lib/governanceApi";

export type MarketplaceTab = "overview" | "products" | "developer" | "governance";

interface MarketplaceHubOverlayProps {
  snapshot: GovernanceSnapshot;
  initialTab?: MarketplaceTab;
  onClose: () => void;
  onStateChange: (snapshot: GovernanceSnapshot) => void;
  onOpenPreview: (product: ProductTierDefinition) => void;
  onNotice: (text: string) => void;
}

const ADVISOR_OUTPUT_ACTIONS: Array<{
  type: AdvisorSystemOutputType;
  label: string;
  questionId: string;
}> = [
  { type: "research_idea", label: "Research Ideas", questionId: "q-research-idea" },
  { type: "generate_market_data", label: "Generate Market Data", questionId: "q-market-data" },
  { type: "analyze_competition", label: "Analyze Competition", questionId: "q-analyze-competition" },
  { type: "validate_concept", label: "Validate Concepts", questionId: "q-validate-concept" },
  { type: "create_plan", label: "Create Plan", questionId: "q-create-plan" },
];

function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatRemaining(expiresAt?: string, nowMs?: number): string {
  if (!expiresAt) return "";
  const diff = new Date(expiresAt).getTime() - (nowMs ?? Date.now());
  if (diff <= 0) return "Expired";
  const hrs = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${hrs}h ${mins}m remaining`;
}

export function MarketplaceHubOverlay({
  snapshot,
  initialTab = "overview",
  onClose,
  onStateChange,
  onOpenPreview,
  onNotice,
}: MarketplaceHubOverlayProps) {
  const [tab, setTab] = useState<MarketplaceTab>(initialTab);
  const [goalInput, setGoalInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Customer critical question drafts keyed by question.id
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);

  // Developer app submission form state
  const [devAppName, setDevAppName] = useState("");
  const [devAppSummary, setDevAppSummary] = useState("");
  const [devAppCategory, setDevAppCategory] = useState<MarketplaceApp["category"]>("Planning");
  const [devAppTier, setDevAppTier] = useState<ConsumerTierId>("small_business_advisor");
  const [devInputSchema, setDevInputSchema] = useState("{ goal: string, constraints: string[] }");
  const [devOutputSchema, setDevOutputSchema] = useState("{ deliverables: string[], risks: string[] }");

  // Platform owner pricing editor state
  const smbTier = snapshot.catalog.find((c) => c.id === "small_business_advisor");
  const entTier = snapshot.catalog.find((c) => c.id === "enterprise_advisor");
  const devTier = snapshot.catalog.find((c) => c.id === "developer_intelligence");

  const [priceSmb, setPriceSmb] = useState(String(smbTier?.monthlyPriceUsd ?? 49));
  const [priceEnt, setPriceEnt] = useState(String(entTier?.monthlyPriceUsd ?? 199));
  const [priceDev, setPriceDev] = useState(String(devTier?.monthlyPriceUsd ?? 79));

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setPriceSmb(String(smbTier?.monthlyPriceUsd ?? 49));
    setPriceEnt(String(entTier?.monthlyPriceUsd ?? 199));
    setPriceDev(String(devTier?.monthlyPriceUsd ?? 79));
  }, [smbTier?.monthlyPriceUsd, entTier?.monthlyPriceUsd, devTier?.monthlyPriceUsd]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const showMessage = (kind: "info" | "error", text: string) => {
    setFeedback({ kind, text });
    onNotice(text);
  };

  const handleEvaluateGoal = async (e: FormEvent) => {
    e.preventDefault();
    if (!goalInput.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await evaluateGoalApi(goalInput.trim());
      onStateChange(res.snapshot);
      setGoalInput("");
      showMessage("info", res.recommendation.incrementalValueSummary);
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Goal evaluation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeployAgents = async (count: number) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await deployAgentsApi(count);
      onStateChange(res.snapshot);
      showMessage(res.approved ? "info" : "error", res.reason);
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Concurrency check failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRunAdvisorOutput = async (outputType: AdvisorSystemOutputType) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await runAdvisorSystemOutputApi(
        outputType,
        goalInput.trim() || snapshot.latestRecommendation?.statedGoal
      );
      onStateChange(res.snapshot);
      showMessage(
        "info",
        `${res.record.workflowTitle} completed. Readiness reevaluated to ${res.snapshot.velocity.planningReadinessPct}% (${res.snapshot.velocity.executionStage.stageName}) with no purchase required.`
      );
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Could not run Advisor output.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustomerAnswer = async (questionId: string) => {
    const draft = (answerDrafts[questionId] ?? "").trim();
    if (!draft) {
      showMessage("error", "Please enter your answer before saving.");
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await answerCustomerQuestionApi(questionId, draft);
      onStateChange(res.snapshot);
      setEditingQuestionId(null);
      setAnswerDrafts((prev) => ({ ...prev, [questionId]: "" }));
      showMessage(
        "info",
        `Recorded "${res.question.topicLabel}". Readiness reevaluated to ${res.snapshot.velocity.planningReadinessPct}% (${res.snapshot.velocity.executionStage.stageName}, up to ${res.snapshot.velocity.readinessAllowedAgents} agent(s) earned) without requiring purchase.`
      );
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Could not record answer.");
    } finally {
      setBusy(false);
    }
  };

  const handleOfferBoostFromRec = async (productId: ProductTierId, goal: string) => {
    if (productId === "developer_intelligence" || productId === "base_intelligence") {
      const product = snapshot.catalog.find((c) => c.id === productId);
      if (product) onOpenPreview(product);
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await offerTrialApi(productId, goal);
      onStateChange(res.snapshot);
      const product = res.snapshot.catalog.find((c) => c.id === productId);
      if (product) onOpenPreview(product);
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Could not offer 24-hour Boost.");
    } finally {
      setBusy(false);
    }
  };

  const handlePendingBoostConsent = async (approved: boolean) => {
    if (!snapshot.pendingTrialOffer) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await respondTrialConsentApi(snapshot.pendingTrialOffer.id, approved);
      onStateChange(res.snapshot);
      showMessage(
        "info",
        approved
          ? `${res.trial.productName} 24-hour Boost activated. Expires ${formatDateTime(res.trial.expiresAt)} without charging. Project execution stage remains earned via readiness.`
          : `Declined ${res.trial.productName} 24-hour Boost.`
      );
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Boost consent failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleActivateOrRunApp = async (app: MarketplaceApp) => {
    setBusy(true);
    setFeedback(null);
    try {
      const isActivated = snapshot.activatedAppIds.includes(app.id);
      if (!isActivated) {
        const actRes = await activateMarketplaceAppApi(app.id);
        onStateChange(actRes.snapshot);
      }
      const runRes = await runGovernedWorkflowApi(
        app.workflowKey,
        snapshot.latestRecommendation?.statedGoal || `Run ${app.name}`
      );
      onStateChange(runRes.snapshot);
      showMessage(
        "info",
        `Executed "${runRes.record.workflowTitle}". Structured record saved to workspace history.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Entitlement check blocked this action.";
      showMessage("error", msg);
      const reqProduct = snapshot.catalog.find((c) => c.id === app.requiredTier);
      if (reqProduct) {
        onOpenPreview(reqProduct);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateDevApp = async (submitForApproval: boolean) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await createDeveloperAppApi({
        name: devAppName,
        summary: devAppSummary,
        category: devAppCategory,
        requiredTier: devAppTier,
        inputSchema: devInputSchema,
        outputSchema: devOutputSchema,
        submitForApproval,
      });
      onStateChange(res.snapshot);
      setDevAppName("");
      setDevAppSummary("");
      showMessage(
        "info",
        submitForApproval
          ? `"${res.app.name}" packaged and submitted for marketplace review.`
          : `"${res.app.name}" saved as a draft in your Development Workspace.`
      );
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Could not package app.");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePricing = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await updateOwnerPricingApi({
        small_business_advisor: Number(priceSmb),
        enterprise_advisor: Number(priceEnt),
        developer_intelligence: Number(priceDev),
      });
      onStateChange(res.snapshot);
      showMessage("info", "Platform subscription prices updated across catalog and 24-hour Boosts.");
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Failed to update prices.");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveApp = async (appId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await approveDeveloperAppApi(appId);
      onStateChange(res.snapshot);
      showMessage("info", "Application approved for consumer marketplace distribution.");
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleExpireBoostCheck = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await expireActiveTrialNowApi();
      onStateChange(res.snapshot);
      showMessage(
        "info",
        "24-hour Boost expired automatically: ceiling and intelligence reverted, no charge occurred, and all work records remain preserved."
      );
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Could not expire Boost.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateAdvanced = async (
    patch: Partial<{ chatModel: "gemini-4-hydrogen" | "gemini-3.5-flash-lite"; reasoningLevel: "low" | "medium" | "high" }>
  ) => {
    setBusy(true);
    try {
      const res = await updateAdvancedSettingsApi(patch);
      onStateChange(res.snapshot);
    } catch (err) {
      showMessage("error", err instanceof Error ? err.message : "Could not update advanced controls.");
    } finally {
      setBusy(false);
    }
  };

  const utilizationPct = Math.round(snapshot.velocity.utilization * 100);
  const pendingDeveloperApps = snapshot.marketplaceApps.filter(
    (a) => a.status === "submitted_for_review"
  );
  const questionById = new Map(
    snapshot.velocity.knowledgeQuestions.map((q) => [q.id, q])
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-40 bg-[var(--aios-surface-shell)] backdrop-blur-2xl flex flex-col pb-24 text-slate-900 dark:text-slate-100"
    >
      {/* Opaque Glass Top Bar */}
      <header className="bg-[var(--aios-surface-shell)] backdrop-blur-2xl border-b border-[var(--aios-border-subtle)] px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            AI OS · Governed Product Marketplace & Advisor Readiness
          </div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight whitespace-nowrap">
            {snapshot.currentProduct.name}
          </h1>
        </div>

        <nav className="flex items-center gap-1 p-1 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl overflow-x-auto">
          {(
            [
              { id: "overview", label: "Advisor & Velocity" },
              { id: "products", label: "Products & Apps" },
              { id: "developer", label: "Developer" },
              { id: "governance", label: "Owner & Advanced" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30 shadow-sm"
                  : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded-lg hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0"
        >
          <X className="w-4 h-4" />
          Back to Voice
        </button>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Active Feedback */}
          {feedback && (
            <div
              className={`px-4 py-3 rounded-xl border backdrop-blur-xl text-sm flex items-start justify-between gap-3 ${
                feedback.kind === "error"
                  ? "bg-red-500/15 border-red-400/30 text-red-200"
                  : "bg-emerald-500/12 border-emerald-400/30 text-emerald-100"
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs font-semibold opacity-75 hover:opacity-100 shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Pending 24-Hour Boost Consent Banner */}
          {snapshot.pendingTrialOffer && (
            <div className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-emerald-400/35 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  24-Hour Boost Consent Requested · Automatically Expires Without Charging
                </div>
                <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                  24-Hour Boost to {snapshot.pendingTrialOffer.productName}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Expires{" "}
                  <strong className="tabular-nums text-slate-900 dark:text-white">
                    {formatDateTime(snapshot.pendingTrialOffer.projectedExpiresAt)}
                  </strong>{" "}
                  · Optional paid continuation afterward:{" "}
                  <strong className="tabular-nums text-slate-900 dark:text-white">
                    ${snapshot.pendingTrialOffer.proposedMonthlyPriceUsd}/month
                  </strong>
                  . Increases your available ceiling and intelligence; your project must still earn
                  its execution stage.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePendingBoostConsent(true)}
                  className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  Approve & Activate Boost
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePendingBoostConsent(false)}
                  className="px-3.5 py-2 text-sm font-medium rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11] whitespace-nowrap"
                >
                  Decline
                </button>
              </div>
            </div>
          )}

          {/* Expired 24-Hour Boost Optional Continuation Banner */}
          {!snapshot.activeTrial && snapshot.latestExpiredTrial && (
            <div className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-amber-400/35 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  24-Hour Boost Ended · Work Preserved · No Charge Applied
                </div>
                <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Your {snapshot.latestExpiredTrial.productName} Boost expired{" "}
                  <span className="tabular-nums">
                    {formatDateTime(snapshot.latestExpiredTrial.expiredAt)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Enhanced ceiling and intelligence were removed automatically while preserving all
                  existing records. Paid continuation ($
                  <span className="tabular-nums">
                    {snapshot.latestExpiredTrial.proposedMonthlyPriceUsd}
                  </span>
                  /mo) is optional and requires your explicit purchase confirmation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const prod = snapshot.catalog.find(
                    (c) => c.id === snapshot.latestExpiredTrial?.productId
                  );
                  if (prod) onOpenPreview(prod);
                }}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900/[0.08] dark:bg-white/[0.08] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 hover:bg-slate-900/[0.12] dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap shrink-0"
              >
                Review Optional Subscription
              </button>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 1: ADVISOR READINESS, KNOWLEDGE GRAPH & VELOCITY            */}
          {/* =============================================================== */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Primary Product & Velocity Strip */}
              <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl divide-y divide-slate-200 dark:divide-white/10">
                <div className="p-5 grid grid-cols-2 lg:grid-cols-5 gap-6">
                  <div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Current product</div>
                    <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {snapshot.currentProduct.name}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {snapshot.activeTrial
                        ? `24h Boost · ${formatRemaining(snapshot.activeTrial.expiresAt, nowMs)}`
                        : snapshot.currentProduct.monthlyPriceUsd === 0
                          ? "Free tier"
                          : `$${snapshot.currentProduct.monthlyPriceUsd}/mo active`}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Available ceiling</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                      {snapshot.velocity.maxAgents}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Earned stage allows: {snapshot.velocity.readinessAllowedAgents}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Average agents in use</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                      {snapshot.velocity.averageAgentsInUse.toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Active now: {snapshot.velocity.currentActiveAgents}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Current utilization</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                      {utilizationPct}%
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Avg in use / Max agents
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Planning readiness</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                      {snapshot.velocity.planningReadinessPct}%
                    </div>
                    <div className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                      {snapshot.velocity.executionStage.stageName}
                    </div>
                  </div>
                </div>

                {/* Available Intelligence + Boost Status + Governed Next Step */}
                <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                      Available intelligence & System Outputs
                    </div>
                    <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {snapshot.authorizedCapabilities.join(" · ")}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                      24-hour Boost status & expiration
                    </div>
                    {snapshot.activeTrial ? (
                      <div className="text-sm text-slate-800 dark:text-slate-200 space-y-1">
                        <div className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <Clock className="w-4 h-4" />
                          {snapshot.activeTrial.productName} Boost active
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                          Expires {formatDateTime(snapshot.activeTrial.expiresAt)} (
                          {formatRemaining(snapshot.activeTrial.expiresAt, nowMs)})
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          Auto-expires without charging · Project must still earn its execution
                          stage
                        </div>
                      </div>
                    ) : snapshot.latestExpiredTrial ? (
                      <div className="text-sm text-slate-700 dark:text-slate-300">
                        {snapshot.latestExpiredTrial.productName} Boost expired{" "}
                        <span className="tabular-nums text-slate-900 dark:text-slate-100">
                          {formatDateTime(snapshot.latestExpiredTrial.expiredAt)}
                        </span>
                        . All records preserved; zero charge occurred.
                      </div>
                    ) : (
                      <div className="text-sm text-slate-700 dark:text-slate-300">
                        No active Boost. A 24-hour Boost increases the available ceiling and
                        intelligence when your purchased tier is insufficient—never to resolve a
                        planning problem.
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                      {snapshot.nextRecommendedProduct
                        ? "Capability / ceiling gap · Boost eligible"
                        : "Preparation status · No purchase required"}
                    </div>
                    {snapshot.nextRecommendedProduct ? (
                      <div className="space-y-2">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {snapshot.nextRecommendedProduct.name} ·{" "}
                          <span className="tabular-nums">
                            ${snapshot.nextRecommendedProduct.monthlyPriceUsd}/mo
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300">
                          {snapshot.velocity.ceilingConstrained
                            ? `Earned ${snapshot.velocity.executionStage.stageName} (${snapshot.velocity.readinessAllowedAgents} agents ready) exceeds your ${snapshot.velocity.maxAgents}-agent ceiling.`
                            : snapshot.nextRecommendedProduct.businessOutcomes[0]}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenPreview(snapshot.nextRecommendedProduct!)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200"
                        >
                          Preview & Review 24-Hour Boost
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : snapshot.velocity.unresolvedConcernCount > 0 ? (
                      <div className="space-y-1.5">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Resolve {snapshot.velocity.unresolvedConcernCount} recorded concern(s) first
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300">
                          Never sell an upgrade to resolve a planning problem. Answer{" "}
                          {snapshot.velocity.openCustomerQuestionsCount} open founder question(s)
                          below to reevaluate readiness for free.
                        </p>
                      </div>
                    ) : (
                      <div className="text-sm text-slate-800 dark:text-slate-200">
                        Preparation complete on {snapshot.currentProduct.name} (Max{" "}
                        {snapshot.velocity.maxAgents} concurrent agents).
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Personal Advisor System Outputs Bar */}
              <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                      Personal Advisor System Outputs
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Included free. The Advisor inspects your database concerns and runs research,
                      market data, competitive analysis, concept validation, and plan generation—but
                      cannot answer your critical founder questions for you.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                    {ADVISOR_OUTPUT_ACTIONS.length - snapshot.velocity.openAdvisorQuestionsCount}/
                    {ADVISOR_OUTPUT_ACTIONS.length} outputs generated
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {ADVISOR_OUTPUT_ACTIONS.map((action) => {
                    const node = questionById.get(action.questionId);
                    const done = node?.status === "answered";
                    return (
                      <button
                        key={action.type}
                        type="button"
                        disabled={busy}
                        onClick={() => handleRunAdvisorOutput(action.type)}
                        className={`px-3.5 py-2.5 rounded-xl border text-left transition-colors disabled:opacity-50 ${
                          done
                            ? "bg-emerald-500/12 border-emerald-400/30 text-emerald-100 hover:bg-emerald-500/18"
                            : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{action.label}</span>
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                          {done ? "Completed · Re-run" : "Run free Advisor output"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Contextual Goal Assistant (Planning-First, Boost Only for Genuine Gaps) */}
              <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                    Contextual Advisor & Goal Evaluator
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5">
                    Describe what you want to achieve (or use Push-to-Talk). If preparation is
                    incomplete, the Advisor explains your recorded concerns without pitching an
                    upgrade. If your purchased ceiling or intelligence is insufficient, it explains
                    the specific capability gap and offers an eligible 24-hour Boost.
                  </p>
                </div>

                <form onSubmit={handleEvaluateGoal} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    placeholder="e.g., Launch my service offering with 4 parallel agents, or evaluate enterprise governance..."
                    className="flex-1 px-4 py-2.5 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={busy || !goalInput.trim()}
                    className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Evaluate Goal
                  </button>
                </form>

                {snapshot.latestRecommendation && (
                  <div className="pt-4 border-t border-[var(--aios-border-subtle)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        Latest evaluation · Via {snapshot.latestRecommendation.channel} ·{" "}
                        {formatDateTime(snapshot.latestRecommendation.createdAt)}
                      </div>
                      <div
                        className={`text-xs font-semibold ${
                          snapshot.latestRecommendation.blockerType === "planning_incomplete"
                            ? "text-amber-700 dark:text-amber-300"
                            : snapshot.latestRecommendation.blockerType === "capability_gap"
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {snapshot.latestRecommendation.blockerType === "planning_incomplete"
                          ? "Preparation Incomplete · No Upgrade Sold"
                          : snapshot.latestRecommendation.blockerType === "capability_gap"
                            ? `Capability Gap · ${snapshot.latestRecommendation.recommendedProductName}`
                            : "Supported by Current Product"}
                      </div>
                    </div>

                    <div className="text-sm text-slate-900 dark:text-slate-100">
                      <span className="font-semibold">Goal:</span>{" "}
                      {snapshot.latestRecommendation.statedGoal}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {snapshot.latestRecommendation.incrementalValueSummary}
                    </p>

                    {snapshot.latestRecommendation.blockerType === "planning_incomplete" &&
                      snapshot.latestRecommendation.unansweredCriticalQuestions.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-amber-500/12 border border-amber-400/30 space-y-1.5 text-xs text-amber-100">
                          <div className="font-semibold text-amber-800 dark:text-amber-200">
                            Critical founder questions the Advisor cannot answer (answer below—no
                            purchase required):
                          </div>
                          <ul className="list-disc pl-4 space-y-1">
                            {snapshot.latestRecommendation.unansweredCriticalQuestions.map((q) => (
                              <li key={q}>{q}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                    {snapshot.latestRecommendation.missingCapabilities.length > 0 && (
                      <div className="text-xs text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          Specific capability / ceiling gap:
                        </span>{" "}
                        {snapshot.latestRecommendation.missingCapabilities.join(" · ")}
                      </div>
                    )}

                    {snapshot.latestRecommendation.recommendedProductId &&
                      snapshot.latestRecommendation.blockerType === "capability_gap" && (
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const prod = snapshot.catalog.find(
                                (c) =>
                                  c.id === snapshot.latestRecommendation?.recommendedProductId
                              );
                              if (prod) onOpenPreview(prod);
                            }}
                            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.08] dark:bg-white/[0.08] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 hover:bg-slate-900/[0.12] dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
                          >
                            Preview {snapshot.latestRecommendation.recommendedProductName}
                          </button>
                          {snapshot.latestRecommendation.trialEligible && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleOfferBoostFromRec(
                                  snapshot.latestRecommendation!.recommendedProductId!,
                                  snapshot.latestRecommendation!.statedGoal
                                )
                              }
                              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                            >
                              Offer 24-Hour Boost
                            </button>
                          )}
                        </div>
                      )}
                  </div>
                )}
              </section>

              {/* Concerns Knowledge Graph + Agent Concurrency & Execution Stage */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left: Execution Stage & Agent Concurrency Control */}
                <div className="lg:col-span-4 bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                      Earned Execution Stage & Velocity
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      A Boost increases the available ceiling and intelligence. The project must
                      still earn its execution stage.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] space-y-1">
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {snapshot.velocity.executionStage.stageName}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      {snapshot.velocity.executionStage.stageDescription}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-[var(--aios-border-subtle)]">
                      Next milestone: {snapshot.velocity.executionStage.nextStageRequirement}
                    </p>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between py-1.5 border-b border-[var(--aios-border-subtle)]">
                      <span className="text-slate-600 dark:text-slate-400">Available ceiling</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {snapshot.velocity.maxAgents} max
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-[var(--aios-border-subtle)]">
                      <span className="text-slate-600 dark:text-slate-400">Earned by readiness</span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {snapshot.velocity.readinessAllowedAgents} agents
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 border-b border-[var(--aios-border-subtle)]">
                      <span className="text-slate-600 dark:text-slate-400">Usable Velocity now</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {snapshot.velocity.effectiveConcurrencyLimit} allowed
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Request concurrent agents
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {[1, 2, 4, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeployAgents(n)}
                          className={`py-2 text-sm font-mono font-semibold rounded-lg border transition-colors tabular-nums ${
                            snapshot.velocity.currentActiveAgents === n
                              ? "bg-emerald-500 border-emerald-400 text-slate-950"
                              : "bg-slate-900/[0.05] dark:bg-white/[0.05] border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.1]"
                          }`}
                        >
                          {n}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Readiness Gates List */}
                  <div className="pt-2 space-y-2">
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Governed readiness gates
                    </div>
                    {snapshot.velocity.readinessFactors.map((factor) => (
                      <div
                        key={factor.key}
                        className="flex items-start justify-between gap-3 text-xs py-1.5 border-b border-[var(--aios-border-subtle)] last:border-b-0"
                      >
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200">{factor.label}</div>
                          <div className="text-slate-600 dark:text-slate-400">{factor.detail}</div>
                        </div>
                        <span
                          className={`font-semibold shrink-0 ${
                            factor.ready ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {factor.ready ? "Ready" : "Open"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: Recorded Concerns & Knowledge Graph of Questions */}
                <div className="lg:col-span-8 bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display flex items-center gap-2">
                        <GitBranch className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        Database Concerns & Question Knowledge Graph
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Personal Advisor answers research questions automatically, but cannot answer
                        your 5 critical founder questions (value added, timing, friction removal,
                        customer acquisition, feedback loops). Answer them below to earn Velocity
                        without requiring any purchase.
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {snapshot.velocity.concerns.filter((c) => c.resolved).length}/
                      {snapshot.velocity.concerns.length} concerns resolved
                    </span>
                  </div>

                  <div className="space-y-4">
                    {snapshot.velocity.concerns.map((concern) => {
                      const linkedQuestions = snapshot.velocity.knowledgeQuestions.filter(
                        (q) => q.concernId === concern.id
                      );

                      return (
                        <div
                          key={concern.id}
                          className={`rounded-xl border p-4 space-y-3 ${
                            concern.resolved
                              ? "border-emerald-400/25 bg-emerald-500/[0.06]"
                              : "border-[var(--aios-border-subtle)] bg-slate-900/[0.03] dark:bg-white/[0.03]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-2.5">
                              {concern.resolved ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              ) : (
                                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                  {concern.title}
                                </div>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                  {concern.blockingReason}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`text-xs font-semibold shrink-0 ${
                                concern.resolved ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
                              }`}
                            >
                              {concern.resolved ? "Resolved" : "Open Concern"}
                            </span>
                          </div>

                          {/* Linked Knowledge Graph Questions */}
                          <div className="space-y-2.5 pl-0 sm:pl-6">
                            {linkedQuestions.map((q) => {
                              const isCustomer = q.answerAuthority === "customer_required";
                              const isEditing = editingQuestionId === q.id;
                              const depLabels = q.dependsOnQuestionIds
                                .map((id) => questionById.get(id)?.topicLabel)
                                .filter(Boolean);

                              return (
                                <div
                                  key={q.id}
                                  className="bg-slate-100/80 dark:bg-[#0b1322]/80 rounded-lg border border-[var(--aios-border-subtle)] p-3.5 space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      {isCustomer ? (
                                        <UserCheck className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
                                      ) : (
                                        <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                      )}
                                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                        {q.topicLabel}
                                      </span>
                                      <span className="text-[11px] text-slate-600 dark:text-slate-400">
                                        ·{" "}
                                        {isCustomer
                                          ? "Founder answer required (Advisor cannot answer)"
                                          : "Advisor System Output"}
                                      </span>
                                    </div>
                                    <span
                                      className={`text-[11px] font-semibold ${
                                        q.status === "answered"
                                          ? "text-emerald-700 dark:text-emerald-300"
                                          : isCustomer
                                            ? "text-amber-700 dark:text-amber-300"
                                            : "text-slate-600 dark:text-slate-400"
                                      }`}
                                    >
                                      {q.status === "answered"
                                        ? q.answeredBy === "customer"
                                          ? "Answered by you"
                                          : "Answered by Advisor"
                                        : "Unanswered"}
                                    </span>
                                  </div>

                                  <p className="text-xs text-slate-800 dark:text-slate-200">{q.prompt}</p>

                                  {depLabels.length > 0 && (
                                    <div className="text-[11px] text-slate-500">
                                      Knowledge graph links: builds on {depLabels.join(", ")}
                                    </div>
                                  )}

                                  {isCustomer && q.whyAdvisorCannotAnswer && q.status === "open" && (
                                    <p className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-500/12 border border-amber-400/25 rounded-md px-2.5 py-1.5">
                                      {q.whyAdvisorCannotAnswer}
                                    </p>
                                  )}

                                  {q.status === "answered" && !isEditing ? (
                                    <div className="flex items-start justify-between gap-3 pt-1 border-t border-[var(--aios-border-subtle)]">
                                      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                                        {q.answer}
                                      </p>
                                      {isCustomer && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingQuestionId(q.id);
                                            setAnswerDrafts((prev) => ({
                                              ...prev,
                                              [q.id]: q.answer || "",
                                            }));
                                          }}
                                          className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white shrink-0"
                                        >
                                          Edit
                                        </button>
                                      )}
                                    </div>
                                  ) : isCustomer ? (
                                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                      <input
                                        type="text"
                                        value={answerDrafts[q.id] ?? ""}
                                        onChange={(e) =>
                                          setAnswerDrafts((prev) => ({
                                            ...prev,
                                            [q.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="Enter your business decision to reevaluate readiness..."
                                        className="flex-1 px-3 py-1.5 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                                      />
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleSaveCustomerAnswer(q.id)}
                                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                                      >
                                        Save Answer
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="pt-1">
                                      <button
                                        type="button"
                                        disabled={busy || !q.systemOutputType}
                                        onClick={() =>
                                          q.systemOutputType &&
                                          handleRunAdvisorOutput(q.systemOutputType)
                                        }
                                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors"
                                      >
                                        Run {q.systemOutputLabel || "Advisor Output"} (Free)
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: PRODUCTS & CONSUMER MARKETPLACE APPS                     */}
          {/* =============================================================== */}
          {tab === "products" && (
            <div className="space-y-6">
              {/* 4 Product Tiers */}
              <section className="space-y-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                    Intelligence Product Subscriptions
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Start free with Personal Advisor. Upgrades and 24-hour Boosts increase available
                    ceiling and intelligence—never sold to resolve a planning problem.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {snapshot.catalog.map((tier) => {
                    const isCurrent =
                      tier.id === "developer_intelligence"
                        ? snapshot.developerEnrolled
                        : snapshot.effectiveConsumerTier === tier.id;
                    const isBoost =
                      tier.id !== "developer_intelligence" &&
                      snapshot.activeTrial?.productId === tier.id;

                    return (
                      <div
                        key={tier.id}
                        className={`bg-[var(--aios-surface-elevated)] backdrop-blur-xl rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                          isCurrent ? "border-emerald-400/45" : "border-[var(--aios-border-subtle)]"
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">{tier.audience}</div>
                              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display mt-0.5">
                                {tier.name}
                              </h3>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                                {tier.monthlyPriceUsd === 0 ? "Free" : `$${tier.monthlyPriceUsd}/mo`}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                                Ceiling: {tier.maxAgents} {tier.maxAgents === 1 ? "agent" : "agents"}
                              </div>
                            </div>
                          </div>

                          <p className="text-sm text-slate-700 dark:text-slate-300">{tier.tagline}</p>

                          <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-2 border-t border-[var(--aios-border-subtle)]">
                            {tier.incrementalCapabilities.join(" · ")}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--aios-border-subtle)]">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {isBoost
                              ? `Active 24h Boost (${formatRemaining(snapshot.activeTrial?.expiresAt, nowMs)})`
                              : isCurrent
                                ? "Currently authorized"
                                : tier.trialEligible
                                  ? "24-hour Boost eligible"
                                  : tier.id === "developer_intelligence"
                                    ? "Separate developer enrollment"
                                    : "Included baseline"}
                          </span>

                          <button
                            type="button"
                            onClick={() => onOpenPreview(tier)}
                            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.08] dark:bg-white/[0.08] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 hover:bg-slate-900/[0.12] dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
                          >
                            Interactive Preview
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Consumer Marketplace Apps */}
              <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                      Governed Marketplace Applications
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Consumers discover, activate, and run approved apps. Entitlements are
                      verified in the backend on every execution.
                    </p>
                  </div>
                  <Layers className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0" />
                </div>

                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {snapshot.marketplaceApps
                    .filter((a) => a.status === "approved")
                    .map((app) => {
                      const reqTierName =
                        snapshot.catalog.find((c) => c.id === app.requiredTier)?.name ||
                        app.requiredTier;
                      const isActivated = snapshot.activatedAppIds.includes(app.id);

                      return (
                        <div
                          key={app.id}
                          className="py-4 first:pt-1 last:pb-1 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="text-xs text-slate-600 dark:text-slate-400">
                              {app.category} · Requires {reqTierName} · By {app.author}
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{app.name}</div>
                            <p className="text-xs text-slate-700 dark:text-slate-300">{app.summary}</p>
                            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">
                              Contract: {app.dataContract.inputSchema} →{" "}
                              {app.dataContract.outputSchema}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleActivateOrRunApp(app)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              {isActivated ? "Run Workflow" : "Activate & Run"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>

              {/* Preserved Customer Work Records */}
              <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                    Preserved Workspace Work Records
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Personal Advisor outputs and deliverables completed under paid subscriptions or
                    24-hour Boosts remain permanently preserved even after a Boost expires.
                  </p>
                </div>

                {snapshot.workflowRecords.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-400 py-2">
                    No workflow deliverables yet. Run an Advisor output or marketplace app above.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-white/10">
                    {snapshot.workflowRecords.slice(0, 10).map((rec) => {
                      const usedName =
                        snapshot.catalog.find((c) => c.id === rec.productUsed)?.name ||
                        rec.productUsed.replace(/_/g, " ");
                      return (
                        <div key={rec.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                            <span>
                              {rec.workflowTitle} · {usedName}
                              {rec.executedDuringTrial ? " · Created during 24h Boost (preserved)" : ""}
                            </span>
                            <span className="tabular-nums">{formatDateTime(rec.createdAt)}</span>
                          </div>
                          <p className="text-sm text-slate-800 dark:text-slate-200">{rec.structuredOutput.summary}</p>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            Deliverables: {rec.structuredOutput.deliverables.join(" · ")}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 3: DEVELOPER MARKETPLACE & SDK WORKSPACE                    */}
          {/* =============================================================== */}
          {tab === "developer" && (
            <div className="space-y-6">
              {!snapshot.developerEnrolled ? (
                <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <Code2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Product Boundary · Separate Developer Enrollment Required
                      </div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display">
                        Developer Intelligence & Vertical SDK
                      </h2>
                      <p className="text-sm text-slate-700 dark:text-slate-300 max-w-2xl">
                        Consumers can discover, activate, and use marketplace apps under consumer
                        tiers. Creating, packaging, and submitting vertical apps for marketplace
                        distribution requires separate enrollment in Developer Intelligence.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--aios-border-subtle)] text-sm text-slate-700 dark:text-slate-300">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">Vertical SDK Access</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Define structured input/output data contracts and governed tool scopes.
                      </p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">Plugin Packaging</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Draft, validate, and package vertical apps inside the Development Workspace.
                      </p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">Approved Distribution</div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Submit apps for platform governance review before consumer publishing.
                      </p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (devTier) onOpenPreview(devTier);
                      }}
                      className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
                    >
                      Preview & Enroll in Developer Intelligence (${devTier?.monthlyPriceUsd ?? 79}
                      /mo)
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          Developer Intelligence Enrolled · Vertical SDK Active
                        </div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display mt-0.5">
                          Development Workspace — Package & Submit Marketplace App
                        </h2>
                      </div>
                      <Code2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Application name
                        </label>
                        <input
                          type="text"
                          value={devAppName}
                          onChange={(e) => setDevAppName(e.target.value)}
                          placeholder="e.g., Construction Bid Estimator"
                          className="w-full px-3.5 py-2 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Category
                          </label>
                          <select
                            value={devAppCategory}
                            onChange={(e) =>
                              setDevAppCategory(e.target.value as MarketplaceApp["category"])
                            }
                            className="w-full px-3 py-2 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                          >
                            <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Planning">
                              Planning
                            </option>
                            <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Knowledge Graph">
                              Knowledge Graph
                            </option>
                            <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Governance">
                              Governance
                            </option>
                            <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Developer SDK">
                              Developer SDK
                            </option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Target consumer tier
                          </label>
                          <select
                            value={devAppTier}
                            onChange={(e) => setDevAppTier(e.target.value as ConsumerTierId)}
                            className="w-full px-3 py-2 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                          >
                            <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="base_intelligence">
                              Personal Advisor
                            </option>
                            <option
                              className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100"
                              value="small_business_advisor"
                            >
                              Small Business Advisor
                            </option>
                            <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="enterprise_advisor">
                              Enterprise Advisor
                            </option>
                          </select>
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Business outcome summary
                        </label>
                        <input
                          type="text"
                          value={devAppSummary}
                          onChange={(e) => setDevAppSummary(e.target.value)}
                          placeholder="Describe the structured workflow outcome this vertical plugin delivers..."
                          className="w-full px-3.5 py-2 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Structured input contract
                        </label>
                        <input
                          type="text"
                          value={devInputSchema}
                          onChange={(e) => setDevInputSchema(e.target.value)}
                          className="w-full px-3.5 py-2 text-xs font-mono bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Structured output contract
                        </label>
                        <input
                          type="text"
                          value={devOutputSchema}
                          onChange={(e) => setDevOutputSchema(e.target.value)}
                          className="w-full px-3.5 py-2 text-xs font-mono bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        disabled={busy || !devAppName.trim() || !devAppSummary.trim()}
                        onClick={() => handleCreateDevApp(true)}
                        className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors"
                      >
                        Package & Submit for Approval
                      </button>
                      <button
                        type="button"
                        disabled={busy || !devAppName.trim() || !devAppSummary.trim()}
                        onClick={() => handleCreateDevApp(false)}
                        className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11] disabled:opacity-50 transition-colors"
                      >
                        Save Draft
                      </button>
                    </div>
                  </section>

                  {/* Developer Submissions List */}
                  <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Developer App Submissions
                    </h3>
                    {snapshot.marketplaceApps.filter((a) => a.author === snapshot.customerName)
                      .length === 0 ? (
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        No developer apps submitted yet. Package your first plugin above.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-200 dark:divide-white/10">
                        {snapshot.marketplaceApps
                          .filter((a) => a.author === snapshot.customerName)
                          .map((app) => (
                            <div
                              key={app.id}
                              className="py-3 flex items-center justify-between gap-4 text-sm"
                            >
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100">{app.name}</div>
                                <div className="text-xs text-slate-600 dark:text-slate-400">
                                  {app.category} · {app.summary}
                                </div>
                              </div>
                              <span
                                className={`text-xs font-semibold shrink-0 ${
                                  app.status === "approved"
                                    ? "text-emerald-700 dark:text-emerald-300"
                                    : app.status === "submitted_for_review"
                                      ? "text-amber-700 dark:text-amber-300"
                                      : "text-slate-600 dark:text-slate-400"
                                }`}
                              >
                                {app.status === "approved"
                                  ? "Approved in Marketplace"
                                  : app.status === "submitted_for_review"
                                    ? "Pending platform approval"
                                    : "Draft"}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: PLATFORM OWNER PRICING, ADVANCED CONTROLS & AUDIT LOG    */}
          {/* =============================================================== */}
          {tab === "governance" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Platform Owner Configurable Pricing */}
                <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                        Platform Owner Subscription Pricing
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Configurable exclusively by the platform owner. The assistant cannot alter
                        prices.
                      </p>
                    </div>
                    <Shield className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0" />
                  </div>

                  <form onSubmit={handleSavePricing} className="space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <label className="text-sm text-slate-700 dark:text-slate-300">Small Business Advisor (USD/mo)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={priceSmb}
                        onChange={(e) => setPriceSmb(e.target.value)}
                        className="w-28 px-3 py-1.5 text-sm font-mono tabular-nums text-right bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <label className="text-sm text-slate-700 dark:text-slate-300">Enterprise Advisor (USD/mo)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={priceEnt}
                        onChange={(e) => setPriceEnt(e.target.value)}
                        className="w-28 px-3 py-1.5 text-sm font-mono tabular-nums text-right bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <label className="text-sm text-slate-700 dark:text-slate-300">Developer Intelligence (USD/mo)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={priceDev}
                        onChange={(e) => setPriceDev(e.target.value)}
                        className="w-28 px-3 py-1.5 text-sm font-mono tabular-nums text-right bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors"
                      >
                        Save Subscription Prices
                      </button>
                    </div>
                  </form>

                  {/* Pending Developer App Approvals */}
                  {pendingDeveloperApps.length > 0 && (
                    <div className="pt-4 border-t border-[var(--aios-border-subtle)] space-y-2.5">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Marketplace Approval Queue ({pendingDeveloperApps.length})
                      </div>
                      {pendingDeveloperApps.map((app) => (
                        <div
                          key={app.id}
                          className="flex items-center justify-between gap-3 text-sm py-2 border-b border-[var(--aios-border-subtle)] last:border-b-0"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">{app.name}</div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">
                              By {app.author} · {app.category}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleApproveApp(app.id)}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
                          >
                            Approve for Distribution
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Advanced Controls (Model & Reasoning Settings) */}
                <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                        Advanced Controls
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Model selection and reasoning depth settings separated from the main
                        product interface.
                      </p>
                    </div>
                    <Sliders className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0" />
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Text reasoning model
                      </label>
                      <select
                        value={snapshot.advancedSettings.chatModel}
                        onChange={(e) =>
                          handleUpdateAdvanced({
                            chatModel: e.target.value as "gemini-4-hydrogen" | "gemini-3.5-flash-lite",
                          })
                        }
                        className="w-full px-3.5 py-2 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                      >
                        <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="gemini-4-hydrogen">
                          Gemini 4 Hydrogen (Recommended)
                        </option>
                        <option
                          className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100"
                          value="gemini-3.5-flash-lite"
                        >
                          Gemini 3.5 Flash Lite
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Reasoning depth
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(["low", "medium", "high"] as const).map((level) => (
                          <button
                            key={level}
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateAdvanced({ reasoningLevel: level })}
                            className={`py-2 text-xs font-semibold rounded-lg border capitalize transition-colors ${
                              snapshot.advancedSettings.reasoningLevel === level
                                ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-800 dark:text-emerald-200"
                                : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08]"
                            }`}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    </div>

                    {snapshot.activeTrial && (
                      <div className="pt-4 border-t border-[var(--aios-border-subtle)] space-y-2">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          24-Hour Boost Expiration Check
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Active Boost ({snapshot.activeTrial.productName}) automatically expires at{" "}
                          <span className="tabular-nums text-slate-800 dark:text-slate-200">
                            {formatDateTime(snapshot.activeTrial.expiresAt)}
                          </span>
                          . You can verify automatic expiration right now to confirm enhanced
                          ceiling and intelligence revert without charging while work stays intact.
                        </p>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleExpireBoostCheck}
                          className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-800 dark:text-amber-200 hover:bg-amber-500/25 transition-colors"
                        >
                          Expire Active Boost Now (Verify No-Charge Rollback)
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {/* Backend Governance Audit Ledger */}
              <section className="bg-[var(--aios-surface-elevated)] backdrop-blur-xl border border-[var(--aios-border-subtle)] rounded-xl p-5 space-y-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                    Governance & Readiness Audit Log
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Server-recorded history of Advisor outputs, customer question answers, readiness
                    reevaluations, 24-hour Boost consent, expiration, and purchase confirmations.
                  </p>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-white/10 max-h-80 overflow-y-auto">
                  {snapshot.auditLog.map((evt) => (
                    <div
                      key={evt.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="text-slate-800 dark:text-slate-200 font-medium">{evt.summary}</div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {evt.type.replace(/_/g, " ")} · Actor: {evt.actor.replace(/_/g, " ")} ·
                          Channel: {evt.channel}
                        </div>
                      </div>
                      <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums shrink-0">
                        {formatDateTime(evt.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
