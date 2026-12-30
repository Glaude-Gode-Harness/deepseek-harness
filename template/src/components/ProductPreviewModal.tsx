import { useState } from "react";
import { motion } from "motion/react";
import { X, Check, ShieldCheck, Clock, ArrowRight, Play, AlertCircle } from "lucide-react";
import type {
  ConsumerTierId,
  GovernanceSnapshot,
  ProductTierDefinition,
} from "../../shared/governanceTypes";
import {
  confirmPurchaseApi,
  offerTrialApi,
  respondTrialConsentApi,
  runGovernedWorkflowApi,
} from "../lib/governanceApi";

interface ProductPreviewModalProps {
  product: ProductTierDefinition;
  snapshot: GovernanceSnapshot;
  onClose: () => void;
  onStateChange: (snapshot: GovernanceSnapshot) => void;
  onNotice: (text: string) => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return "24 hours after activation";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function ProductPreviewModal({
  product,
  snapshot,
  onClose,
  onStateChange,
  onNotice,
}: ProductPreviewModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [purchaseChecked, setPurchaseChecked] = useState(false);
  const [showPurchaseStep, setShowPurchaseStep] = useState(false);
  const [workflowGoal, setWorkflowGoal] = useState(product.previewWorkflow.sampleGoal);

  const isDeveloperProduct = product.id === "developer_intelligence";
  const isCurrentPaid = isDeveloperProduct
    ? snapshot.developerEnrolled
    : snapshot.paidConsumerTier === product.id ||
      (snapshot.paidConsumerTier === "enterprise_advisor" &&
        product.id === "small_business_advisor");

  const isActiveBoost =
    !isDeveloperProduct && snapshot.activeTrial?.productId === product.id;

  const isPendingBoost =
    !isDeveloperProduct && snapshot.pendingTrialOffer?.productId === product.id;

  const isExpiredBoost =
    !isDeveloperProduct && snapshot.latestExpiredTrial?.productId === product.id;

  const isAuthorizedNow =
    product.id === "base_intelligence" ||
    isCurrentPaid ||
    isActiveBoost;

  const projected24h = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const hasOpenPlanningConcerns =
    snapshot.velocity.unresolvedConcernCount > 0 && !snapshot.velocity.ceilingConstrained;

  const handlePrepareBoost = async () => {
    if (isDeveloperProduct || product.id === "base_intelligence") return;
    setBusy(true);
    setError(null);
    try {
      const res = await offerTrialApi(
        product.id as ConsumerTierId,
        snapshot.latestRecommendation?.statedGoal || workflowGoal
      );
      onStateChange(res.snapshot);
      onNotice(`24-hour Boost offer ready for ${product.name}. Explicit consent is required before activation.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prepare 24-hour Boost offer.");
    } finally {
      setBusy(false);
    }
  };

  const handleBoostDecision = async (approved: boolean) => {
    const boostId = snapshot.pendingTrialOffer?.id;
    if (!boostId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await respondTrialConsentApi(boostId, approved);
      onStateChange(res.snapshot);
      if (approved) {
        onNotice(
          `${product.name} 24-hour Boost activated. Expires ${formatDateTime(res.trial.expiresAt)} with no automatic charge.`
        );
      } else {
        onNotice(`24-hour Boost offer for ${product.name} declined and recorded.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record Boost decision.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPurchase = async () => {
    if (!purchaseChecked) {
      setError("Please check the explicit purchase confirmation box first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await confirmPurchaseApi({
        productId: product.id,
        explicitConfirmation: true,
        acknowledgedPriceUsd: product.monthlyPriceUsd,
      });
      onStateChange(res.snapshot);
      setShowPurchaseStep(false);
      setPurchaseChecked(false);
      onNotice(
        isDeveloperProduct
          ? `Developer Intelligence enrollment confirmed ($${product.monthlyPriceUsd}/mo).`
          : `${product.name} subscription confirmed ($${product.monthlyPriceUsd}/mo). Execution stage remains earned through planning readiness.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Purchase confirmation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRunPreviewWorkflow = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await runGovernedWorkflowApi(product.previewWorkflow.id, workflowGoal);
      onStateChange(res.snapshot);
      onNotice(`Completed "${res.record.workflowTitle}" and saved to your workspace records.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Workflow execution blocked by entitlements.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-900/30 dark:bg-[#040812]/72 backdrop-blur-md flex items-center justify-center p-4 pb-28 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[var(--aios-surface-shell)] backdrop-blur-2xl border border-[var(--aios-border-subtle)] rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden my-auto text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-6 py-5 bg-slate-100/80 dark:bg-[#0b1322]/75 border-b border-[var(--aios-border-subtle)] flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Interactive Product Preview · {product.audience}
            </p>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight font-display mt-1">
              {product.name}
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{product.tagline}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white rounded-lg hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[68vh] overflow-y-auto">
          {/* Planning-Problem Guardrail Notice */}
          {product.id !== "base_intelligence" && !isDeveloperProduct && hasOpenPlanningConcerns && (
            <div className="p-3.5 rounded-xl bg-amber-500/12 border border-amber-400/30 flex items-start gap-2.5 text-xs text-amber-100">
              <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-amber-800 dark:text-amber-200">
                  Planning concerns never require an upgrade
                </div>
                <p className="text-amber-100/90">
                  You currently have {snapshot.velocity.unresolvedConcernCount} open preparation
                  concern(s) ({snapshot.velocity.executionStage.stageName}). You can resolve all
                  planning concerns for free in Personal Advisor. A 24-hour Boost increases the
                  available ceiling and intelligence, while your project must still earn its
                  execution stage.
                </p>
              </div>
            </div>
          )}

          {/* Commercial & Concurrency Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-[var(--aios-border-subtle)]">
            <div>
              <div className="text-xs text-slate-600 dark:text-slate-400">Subscription price</div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                {product.monthlyPriceUsd === 0 ? "Free" : `$${product.monthlyPriceUsd}/mo`}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {product.billingModel === "developer_enrollment"
                  ? "Separate developer enrollment"
                  : product.billingModel === "free"
                    ? "Included for all workspaces"
                    : "Owner-configurable pricing"}
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-600 dark:text-slate-400">Available concurrency ceiling</div>
              <div className="text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                Max {product.maxAgents} {product.maxAgents === 1 ? "agent" : "agents"}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Project must still earn execution stage
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-600 dark:text-slate-400">Access status</div>
              <div className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
                {isCurrentPaid
                  ? "Active paid access"
                  : isActiveBoost
                    ? "Active 24-hour Boost"
                    : isPendingBoost
                      ? "Boost awaiting consent"
                      : isExpiredBoost
                        ? "Boost expired"
                        : product.id === "base_intelligence"
                          ? "Included"
                          : "Available to preview"}
              </div>
              {isActiveBoost && snapshot.activeTrial?.expiresAt && (
                <div className="text-xs text-amber-700 dark:text-amber-300 tabular-nums mt-0.5">
                  Expires {formatDateTime(snapshot.activeTrial.expiresAt)}
                </div>
              )}
            </div>
          </div>

          {/* Incremental Value & Business Outcomes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                {product.id === "base_intelligence"
                  ? "System Outputs & core capabilities"
                  : "Incremental capabilities unlocked"}
              </h3>
              <ul className="space-y-2">
                {product.incrementalCapabilities.map((cap) => (
                  <li key={cap} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                Business outcomes & data contract
              </h3>
              <ul className="space-y-2 mb-4">
                {product.businessOutcomes.map((outcome) => (
                  <li key={outcome} className="text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <ArrowRight className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>{outcome}</span>
                  </li>
                ))}
              </ul>
              <div className="text-xs text-slate-600 dark:text-slate-400 pt-3 border-t border-[var(--aios-border-subtle)]">
                <span className="font-medium text-slate-800 dark:text-slate-200">Structured contract: </span>
                {product.structuredContractSummary}
              </div>
            </div>
          </div>

          {/* Verified Evidence & Labeled Examples */}
          <div className="pt-5 border-t border-[var(--aios-border-subtle)]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
              Product evidence & demonstration scope
            </h3>
            <div className="space-y-2.5">
              {product.evidence.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3.5 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] text-sm"
                >
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {ev.label}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300/90 mt-1">{ev.statement}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Workflow Preview */}
          <div className="pt-5 border-t border-[var(--aios-border-subtle)]">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Governed workflow: {product.previewWorkflow.title}
              </h3>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {isAuthorizedNow ? "Entitled to execute" : "Preview only until entitled"}
              </span>
            </div>

            <div className="space-y-2 mb-3">
              {product.previewWorkflow.steps.map((step, index) => (
                <div key={step} className="text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2.5">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    0{index + 1}.
                  </span>
                  <span>{step}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 mt-3">
              <input
                type="text"
                value={workflowGoal}
                onChange={(e) => setWorkflowGoal(e.target.value)}
                placeholder="Enter a real business goal to run..."
                className="flex-1 px-3.5 py-2 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleRunPreviewWorkflow}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900/[0.08] dark:bg-white/[0.08] hover:bg-slate-900/[0.12] dark:hover:bg-white/[0.14] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4" />
                Run Workflow
              </button>
            </div>
          </div>

          {/* 24-Hour Boost Consent Box */}
          {product.trialEligible && !isCurrentPaid && !isActiveBoost && (
            <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-400/30 space-y-3">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <div className="font-semibold text-emerald-100">
                    24-Hour Boost — Explicit Consent Required
                  </div>
                  <p className="text-slate-800 dark:text-slate-200">
                    {isPendingBoost ? (
                      <>
                        Exact expiration if activated now:{" "}
                        <strong className="tabular-nums text-slate-900 dark:text-white">
                          {formatDateTime(snapshot.pendingTrialOffer?.projectedExpiresAt)}
                        </strong>
                        . Optional paid subscription afterward:{" "}
                        <strong className="tabular-nums text-slate-900 dark:text-white">${product.monthlyPriceUsd}/month</strong>.
                      </>
                    ) : (
                      <>
                        Projected expiration:{" "}
                        <strong className="tabular-nums text-slate-900 dark:text-white">{formatDateTime(projected24h)}</strong>.
                        Optional subscription price afterward:{" "}
                        <strong className="tabular-nums text-slate-900 dark:text-white">${product.monthlyPriceUsd}/month</strong>.
                      </>
                    )}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    Automatically expires after 24 hours without charging while preserving all
                    customer work. A Boost increases the available ceiling and intelligence; your
                    project must still earn its execution stage.
                  </p>
                </div>
              </div>

              {isPendingBoost ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBoostDecision(true)}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Approve & Activate 24-Hour Boost
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleBoostDecision(false)}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Decline Boost
                  </button>
                </div>
              ) : (
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePrepareBoost}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Review 24-Hour Boost Consent
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Separate Explicit Paid Purchase Confirmation */}
          {product.id !== "base_intelligence" && !isCurrentPaid && (
            <div className="p-4 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {isDeveloperProduct
                      ? "Developer Marketplace Enrollment"
                      : isExpiredBoost
                        ? "Optional Paid Continuation"
                        : "Direct Paid Subscription"}
                  </span>
                </div>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  ${product.monthlyPriceUsd}/month
                </span>
              </div>

              {!showPurchaseStep ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Paid access always requires separate, explicit purchase confirmation. Raising
                    your tier increases authorized ceiling and intelligence, while your project must
                    still earn its execution stage.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPurchaseStep(true)}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0"
                  >
                    {isDeveloperProduct ? "Begin Developer Enrollment" : "Review Paid Subscription"}
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <label className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={purchaseChecked}
                      onChange={(e) => setPurchaseChecked(e.target.checked)}
                      className="mt-1 rounded border-[var(--aios-border-strong)] accent-emerald-500"
                    />
                    <span>
                      I explicitly authorize the{" "}
                      <strong className="text-slate-900 dark:text-slate-100">{product.name}</strong> paid subscription at{" "}
                      <strong className="tabular-nums text-slate-900 dark:text-slate-100">${product.monthlyPriceUsd}/month</strong>. I
                      understand this is separate from any 24-hour Boost and that my project must
                      still earn its execution stage through planning readiness.
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || !purchaseChecked}
                      onClick={handleConfirmPurchase}
                      className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      Confirm Paid Subscription
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPurchaseStep(false);
                        setPurchaseChecked(false);
                      }}
                      className="px-3.5 py-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-400/30 text-sm text-red-200">
              {error}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
