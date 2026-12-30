import "dotenv/config";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { Request, Response } from "express";
import { WebSocketServer } from "ws";
import type { WebSocket, RawData } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import type { LiveServerMessage, Session } from "@google/genai";
import type {
  AdvancedModelSettings,
  AdvisorSystemOutputType,
  AssistantUIAction,
  ConsumerTierId,
  MarketplaceApp,
  ProductTierId,
} from "./shared/governanceTypes.ts";
import {
  ASSISTANT_TOOLS_INTERACTIONS,
  ASSISTANT_TOOLS_LIVE,
  activateMarketplaceApp,
  answerCustomerQuestion,
  approveDeveloperApp,
  buildGovernanceSystemInstruction,
  confirmPaidPurchase,
  createDeveloperMarketplaceApp,
  evaluateBusinessGoal,
  executeAssistantTool,
  executeGovernedWorkflow,
  expireActiveTrialNow,
  getGovernanceSnapshot,
  offerTrial,
  recordTrialConsentAndMaybeActivate,
  requestAgentDeployment,
  resolvePlanningConcern,
  runAdvisorSystemOutput,
  updateAdvancedSettings,
  updateOwnerPricing,
} from "./server/governanceService.ts";
import {
  WATCHDOG_CHAT_TOOLS,
  buildWatchdogSystemInstruction,
  decideApprovalRequest,
  executeWatchdogChatTool,
  getMemoryWatchdogSnapshot,
  manageVaultSecret,
  proposeMemoryAmendment,
  recompileBootArtifacts,
  reviewMemoryAmendment,
  setWatchdogMode,
  toggleAutomationRule,
  updateGlobalMemoryCore,
  updateWorkerStatus,
} from "./server/memoryWatchdogService.ts";
import type {
  MemoryProfileId,
  MemoryRuleClass,
  WatchdogMode,
  WatchdogSecretRecord,
  WatchdogWorkerRecord,
} from "./shared/memoryWatchdogTypes.ts";
import {
  acknowledgeIgnoredBlock,
  advanceAuthorityScopeRevision,
  failClearedGate,
  getRallyStageSnapshot,
  ingestStructuredResponse,
  passClearedGate,
  recordNavigationAwayIfCleared,
  rerunFromStaleSector,
  resetStageRun,
  retrySector,
  runLiveSectorProbe,
  setOperatorStageEntitlement,
  triggerCheckErrorOnCurrentSector,
} from "./server/rallyStageService.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const sharedHeaders = { "User-Agent": "aistudio-build" };

// Shared Gemini client for Interactions API text models (gemini-4-hydrogen)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: sharedHeaders },
});

// Dedicated v1beta client for TTS (gemini-3.8-flash-lite-tts)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: sharedHeaders },
});

// Dedicated v1beta client for Gemini 4 Live real-time voice (gemini-4-live)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: sharedHeaders },
});

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
const ALLOWED_CONSUMER_TIERS = new Set<ConsumerTierId>([
  "base_intelligence",
  "small_business_advisor",
  "enterprise_advisor",
]);
const ALLOWED_ALL_TIERS = new Set<ProductTierId>([
  "base_intelligence",
  "small_business_advisor",
  "enterprise_advisor",
  "developer_intelligence",
]);

const ALLOWED_ADVISOR_OUTPUTS = new Set<AdvisorSystemOutputType>([
  "create_plan",
  "research_idea",
  "validate_concept",
  "generate_market_data",
  "analyze_competition",
]);

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const errObj = err as { message?: string; body?: string } | null;
  const raw = `${errObj?.message || String(err)} ${typeof errObj?.body === "string" ? errObj.body : ""}`;
  if (raw.includes("API_KEY_INVALID") || raw.includes("API key not valid")) {
    return { status: 400, message: "Invalid Gemini API key. Check Settings > Secrets." };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return { status: 403, message: "Permission denied by Gemini API. Check Settings > Secrets." };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return { status: 429, message: "Rate limit or quota reached. Please try again shortly." };
  }
  return { status: 500, message: errObj?.message || "Gemini API request failed." };
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function handleRouteError(res: Response, err: unknown) {
  const statusCode = (err as { statusCode?: number } | null)?.statusCode;
  const message = err instanceof Error ? err.message : "Request failed.";
  if (typeof statusCode === "number" && statusCode >= 400 && statusCode < 600) {
    res.status(statusCode).json({ error: message });
    return;
  }
  const isAuthOrBoundary =
    message.includes("requires") ||
    message.includes("not eligible") ||
    message.includes("Explicit customer") ||
    message.includes("price mismatch") ||
    message.includes("not found") ||
    message.includes("Invalid") ||
    message.includes("Cannot") ||
    message.includes("cannot") ||
    message.includes("Please enter") ||
    message.includes("required");
  res.status(isAuthOrBoundary ? 400 : 500).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // =========================================================================
  // Governed Product Marketplace, Entitlement, Trial & Velocity API Routes
  // =========================================================================

  app.get("/api/governance/state", (_req: Request, res: Response) => {
    try {
      res.json(getGovernanceSnapshot());
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/evaluate-goal", (req: Request, res: Response) => {
    try {
      const { statedGoal } = req.body as { statedGoal?: string };
      if (!statedGoal || typeof statedGoal !== "string" || !statedGoal.trim()) {
        res.status(400).json({ error: "Please enter a business goal to evaluate." });
        return;
      }
      const result = evaluateBusinessGoal(statedGoal, "ui");
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/trial/offer", (req: Request, res: Response) => {
    try {
      const { productId, goalContext } = req.body as {
        productId?: ConsumerTierId;
        goalContext?: string;
      };
      if (!productId || !ALLOWED_CONSUMER_TIERS.has(productId)) {
        res.status(400).json({ error: "Invalid product selected for trial." });
        return;
      }
      const result = offerTrial(productId, "ui", goalContext);
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/trial/consent", (req: Request, res: Response) => {
    try {
      const { trialId, approved } = req.body as { trialId?: string; approved?: boolean };
      if (!trialId || typeof trialId !== "string" || typeof approved !== "boolean") {
        res.status(400).json({ error: "trialId and explicit boolean approval are required." });
        return;
      }
      const result = recordTrialConsentAndMaybeActivate(trialId, approved, "ui");
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/trial/expire-now", (_req: Request, res: Response) => {
    try {
      const snapshot = expireActiveTrialNow("ui");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/purchase/confirm", (req: Request, res: Response) => {
    try {
      const { productId, explicitConfirmation, acknowledgedPriceUsd } = req.body as {
        productId?: ProductTierId;
        explicitConfirmation?: boolean;
        acknowledgedPriceUsd?: number;
      };
      if (!productId || !ALLOWED_ALL_TIERS.has(productId)) {
        res.status(400).json({ error: "Valid productId is required." });
        return;
      }
      if (explicitConfirmation !== true || typeof acknowledgedPriceUsd !== "number") {
        res.status(400).json({
          error: "Explicit customer purchase confirmation and acknowledged monthly price are required.",
        });
        return;
      }
      const snapshot = confirmPaidPurchase({
        productId,
        explicitConfirmation: true,
        acknowledgedPriceUsd,
        channel: "ui",
      });
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/apps/activate", (req: Request, res: Response) => {
    try {
      const { appId } = req.body as { appId?: string };
      if (!appId || typeof appId !== "string") {
        res.status(400).json({ error: "appId is required." });
        return;
      }
      const snapshot = activateMarketplaceApp(appId, "ui");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/velocity/deploy", (req: Request, res: Response) => {
    try {
      const { desiredAgents } = req.body as { desiredAgents?: number };
      if (typeof desiredAgents !== "number" || !Number.isFinite(desiredAgents)) {
        res.status(400).json({ error: "desiredAgents must be a finite number." });
        return;
      }
      const outcome = requestAgentDeployment(desiredAgents, "ui");
      res.json(outcome);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/velocity/resolve-concern", (req: Request, res: Response) => {
    try {
      const { concernId } = req.body as { concernId?: string };
      if (!concernId || typeof concernId !== "string") {
        res.status(400).json({ error: "concernId is required." });
        return;
      }
      const snapshot = resolvePlanningConcern(concernId, "ui");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/advisor/answer-question", (req: Request, res: Response) => {
    try {
      const { questionId, answer } = req.body as { questionId?: string; answer?: string };
      if (!questionId || typeof questionId !== "string" || !answer || typeof answer !== "string") {
        res.status(400).json({ error: "questionId and answer are required." });
        return;
      }
      const result = answerCustomerQuestion({ questionId, answer, channel: "ui" });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/advisor/system-output", (req: Request, res: Response) => {
    try {
      const { outputType, goalContext } = req.body as {
        outputType?: AdvisorSystemOutputType;
        goalContext?: string;
      };
      if (!outputType || !ALLOWED_ADVISOR_OUTPUTS.has(outputType)) {
        res.status(400).json({ error: "Invalid Advisor system output type." });
        return;
      }
      const result = runAdvisorSystemOutput({
        outputType,
        goalContext: typeof goalContext === "string" ? goalContext : undefined,
        channel: "ui",
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/workflows/run", (req: Request, res: Response) => {
    try {
      const { workflowKey, goal } = req.body as { workflowKey?: string; goal?: string };
      if (!workflowKey || typeof workflowKey !== "string") {
        res.status(400).json({ error: "workflowKey is required." });
        return;
      }
      const result = executeGovernedWorkflow({
        workflowKey,
        goal: typeof goal === "string" ? goal : "Structured workspace workflow",
        channel: "ui",
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/developer/apps", (req: Request, res: Response) => {
    try {
      const {
        name,
        summary,
        category,
        requiredTier,
        inputSchema,
        outputSchema,
        submitForApproval,
      } = req.body as {
        name?: string;
        summary?: string;
        category?: MarketplaceApp["category"];
        requiredTier?: ConsumerTierId;
        inputSchema?: string;
        outputSchema?: string;
        submitForApproval?: boolean;
      };

      const validCategories = new Set<MarketplaceApp["category"]>([
        "Planning",
        "Knowledge Graph",
        "Governance",
        "Developer SDK",
      ]);

      const result = createDeveloperMarketplaceApp({
        name: typeof name === "string" ? name : "",
        summary: typeof summary === "string" ? summary : "",
        category: category && validCategories.has(category) ? category : "Planning",
        requiredTier:
          requiredTier && ALLOWED_CONSUMER_TIERS.has(requiredTier)
            ? requiredTier
            : "small_business_advisor",
        inputSchema: typeof inputSchema === "string" ? inputSchema : "{ goal: string }",
        outputSchema: typeof outputSchema === "string" ? outputSchema : "{ deliverables: string[] }",
        submitForApproval: Boolean(submitForApproval),
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/owner/approve-app", (req: Request, res: Response) => {
    try {
      if (req.header("X-Platform-Owner") !== "true") {
        res.status(403).json({ error: "Platform owner authorization is required to approve apps." });
        return;
      }
      const { appId } = req.body as { appId?: string };
      if (!appId || typeof appId !== "string") {
        res.status(400).json({ error: "appId is required." });
        return;
      }
      const snapshot = approveDeveloperApp(appId);
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/owner/pricing", (req: Request, res: Response) => {
    try {
      if (req.header("X-Platform-Owner") !== "true") {
        res.status(403).json({ error: "Platform owner authorization is required to change prices." });
        return;
      }
      const { small_business_advisor, enterprise_advisor, developer_intelligence } =
        req.body as Partial<Record<Exclude<ProductTierId, "base_intelligence">, number>>;
      const snapshot = updateOwnerPricing({
        small_business_advisor,
        enterprise_advisor,
        developer_intelligence,
      });
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/governance/advanced-settings", (req: Request, res: Response) => {
    try {
      const { chatModel, reasoningLevel } = req.body as Partial<AdvancedModelSettings>;
      const snapshot = updateAdvancedSettings({ chatModel, reasoningLevel });
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // =========================================================================
  // Centralized D1 Memory & Watchdog Governance API Routes
  // =========================================================================

  app.get("/api/memory-watchdog/state", (_req: Request, res: Response) => {
    try {
      res.json(getMemoryWatchdogSnapshot());
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/recompile", (_req: Request, res: Response) => {
    try {
      const snapshot = recompileBootArtifacts("Jason (Owner)");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/amendments", (req: Request, res: Response) => {
    try {
      const body = req.body as {
        ruleClass?: MemoryRuleClass;
        profileScope?: MemoryProfileId;
        actionType?: "create_rule" | "modify_rule" | "deprecate_rule" | "global_memory_update";
        targetRuleId?: string | null;
        title?: string;
        description?: string;
        justification?: string;
        applyWhen?: string;
        rationale?: string;
        proposedBy?: string;
        autoApproveAsOwner?: boolean;
      };
      if (!body.title?.trim() || !body.description?.trim()) {
        res.status(400).json({ error: "Rule title and description are required." });
        return;
      }
      const result = proposeMemoryAmendment({
        ruleClass: body.ruleClass || "project",
        profileScope: body.profileScope || "global",
        actionType: body.actionType || "create_rule",
        targetRuleId: body.targetRuleId || null,
        title: body.title,
        description: body.description,
        justification: body.justification || "Recorded via Centralized Memory.",
        applyWhen: body.applyWhen || "When matching class and profile execute.",
        rationale: body.rationale || "Owner governance amendment.",
        proposedBy: body.proposedBy || "Jason (Owner)",
        autoApproveAsOwner: Boolean(body.autoApproveAsOwner),
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/amendments/:id/review", (req: Request, res: Response) => {
    try {
      const { approve } = req.body as { approve?: boolean };
      if (typeof approve !== "boolean") {
        res.status(400).json({ error: "Boolean approve flag is required." });
        return;
      }
      const snapshot = reviewMemoryAmendment(req.params.id, approve, "Jason (Owner)");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/global-memory", (req: Request, res: Response) => {
    try {
      const snapshot = updateGlobalMemoryCore(req.body || {}, "Jason (Owner)");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/watchdog/mode", (req: Request, res: Response) => {
    try {
      const { mode } = req.body as { mode?: WatchdogMode };
      if (mode !== "observe" && mode !== "enforce") {
        res.status(400).json({ error: "Mode must be 'observe' or 'enforce'." });
        return;
      }
      const snapshot = setWatchdogMode(mode, "Jason (Owner)");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/watchdog/approvals/:id", (req: Request, res: Response) => {
    try {
      const { decision } = req.body as { decision?: "approved" | "denied" };
      if (decision !== "approved" && decision !== "denied") {
        res.status(400).json({ error: "Decision must be 'approved' or 'denied'." });
        return;
      }
      const snapshot = decideApprovalRequest(req.params.id, decision, "Jason (Owner)");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/watchdog/workers/:id", (req: Request, res: Response) => {
    try {
      const { status } = req.body as { status?: WatchdogWorkerRecord["status"] };
      if (status !== "running" && status !== "paused" && status !== "halted") {
        res.status(400).json({ error: "Invalid worker status." });
        return;
      }
      const snapshot = updateWorkerStatus(req.params.id, status, "Jason (Owner)");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/watchdog/automations/:id", (req: Request, res: Response) => {
    try {
      const { enabled } = req.body as { enabled?: boolean };
      const snapshot = toggleAutomationRule(req.params.id, enabled, "Jason (Owner)");
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/watchdog/vault", (req: Request, res: Response) => {
    try {
      const body = req.body as {
        action?: "create" | "rotate" | "revoke";
        secretId?: string;
        label?: string;
        namespace?: string;
        category?: WatchdogSecretRecord["category"];
        secretValue?: string;
      };
      if (!body.action || !["create", "rotate", "revoke"].includes(body.action)) {
        res.status(400).json({ error: "Valid vault action (create, rotate, revoke) is required." });
        return;
      }
      const snapshot = manageVaultSecret({
        action: body.action,
        secretId: body.secretId,
        label: body.label,
        namespace: body.namespace,
        category: body.category,
        secretValue: body.secretValue,
        actor: "Jason (Owner)",
      });
      res.json({ snapshot });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  // =========================================================================
  // Rally Stage Gated Runbook Persistence, 25-Slot Collector & Ledger Routes
  // =========================================================================

  app.get("/api/rally-stage/state", (_req: Request, res: Response) => {
    try {
      res.json(getRallyStageSnapshot());
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/probe", async (req: Request, res: Response) => {
    try {
      const { sectorIndex, actor } = req.body as { sectorIndex?: number; actor?: string };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      const next = await runLiveSectorProbe(Number(sectorIndex), safeActor);
      res.json(next);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/ingest", (req: Request, res: Response) => {
    try {
      const { sectorIndex, payload, actor } = req.body as {
        sectorIndex?: number;
        payload?: Record<string, unknown>;
        actor?: string;
      };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      const next = ingestStructuredResponse(Number(sectorIndex), payload ?? {}, safeActor);
      res.json(next);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/pass", (req: Request, res: Response) => {
    try {
      const { sectorIndex, actor } = req.body as { sectorIndex?: number; actor?: string };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      const next = passClearedGate(Number(sectorIndex), safeActor);
      res.json(next);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/fail", (req: Request, res: Response) => {
    try {
      const { sectorIndex, reason, actor } = req.body as {
        sectorIndex?: number;
        reason?: string;
        actor?: string;
      };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      const next = failClearedGate(Number(sectorIndex), String(reason ?? ""), safeActor);
      res.json(next);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/retry", (req: Request, res: Response) => {
    try {
      const { sectorIndex, actor } = req.body as { sectorIndex?: number; actor?: string };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      const next = retrySector(Number(sectorIndex), safeActor);
      res.json(next);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/rerun-stale", (req: Request, res: Response) => {
    try {
      const { sectorIndex, actor } = req.body as { sectorIndex?: number; actor?: string };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      const next = rerunFromStaleSector(Number(sectorIndex), safeActor);
      res.json(next);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/reset", (req: Request, res: Response) => {
    try {
      const { actor } = req.body as { actor?: string };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      const next = resetStageRun(safeActor);
      res.json(next);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/leave", (_req: Request, res: Response) => {
    try {
      res.json(recordNavigationAwayIfCleared());
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/ack-ignored", (_req: Request, res: Response) => {
    try {
      res.json(acknowledgeIgnoredBlock());
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/simulate-error", (req: Request, res: Response) => {
    try {
      const { actor } = req.body as { actor?: string };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Gate Controller";
      res.json(triggerCheckErrorOnCurrentSector(safeActor));
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/advance-scope", (req: Request, res: Response) => {
    try {
      const { actor } = req.body as { actor?: string };
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      res.json(advanceAuthorityScopeRevision(safeActor));
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/rally-stage/entitlement", (req: Request, res: Response) => {
    try {
      const { granted, actor } = req.body as { granted?: boolean; actor?: string };
      if (typeof granted !== "boolean") {
        res.status(400).json({ error: "Boolean 'granted' is required." });
        return;
      }
      const safeActor = typeof actor === "string" && actor.trim() ? actor.trim().slice(0, 64) : "Operator";
      res.json(setOperatorStageEntitlement(granted, safeActor));
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post("/api/memory-watchdog/watchdog/chat", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Gemini API key is not configured on the server." });
        return;
      }

      const { message, history } = req.body as {
        message?: string;
        history?: Array<{ role: "user" | "watchdog"; text: string }>;
      };
      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Watchdog command or question is required." });
        return;
      }

      let latestSnapshot = getMemoryWatchdogSnapshot();
      const trimmedHistory = Array.isArray(history) ? history.slice(-8) : [];
      const promptInput =
        trimmedHistory.length > 0
          ? `Recent Watchdog Session:\n${trimmedHistory
              .map((m) => `${m.role === "user" ? "Owner" : "Watchdog"}: ${m.text}`)
              .join("\n")}\n\nOwner: ${message.trim()}`
          : message.trim();

      const executedTools: Array<{ name: string; summary: string }> = [];

      let interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: promptInput,
        system_instruction: buildWatchdogSystemInstruction(latestSnapshot),
        tools: WATCHDOG_CHAT_TOOLS,
        generation_config: { thinking_level: "low" },
        store: false,
      });

      const replaySteps: Array<Record<string, unknown>> = [
        { type: "user_input", content: [{ type: "text", text: promptInput }] },
      ];

      for (let round = 0; round < 3; round++) {
        const functionCalls = (interaction.steps ?? []).filter(
          (step): step is Extract<typeof step, { type: "function_call" }> =>
            step.type === "function_call"
        );
        if (functionCalls.length === 0) break;

        replaySteps.push(...((interaction.steps ?? []) as unknown as Array<Record<string, unknown>>));

        const resultSteps = functionCalls.map((call) => {
          const parsedArgs =
            call.arguments && typeof call.arguments === "object"
              ? (call.arguments as Record<string, unknown>)
              : {};
          const outcome = executeWatchdogChatTool(call.name, parsedArgs);
          latestSnapshot = outcome.snapshot;
          executedTools.push({ name: call.name, summary: outcome.summary });
          return {
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(outcome.result),
          };
        });

        replaySteps.push(...resultSteps);

        interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: replaySteps as never,
          system_instruction: buildWatchdogSystemInstruction(latestSnapshot),
          tools: WATCHDOG_CHAT_TOOLS,
          generation_config: { thinking_level: "low" },
          store: false,
        });
      }

      const reply =
        interaction.output_text?.trim() ||
        (executedTools.length > 0
          ? `Executed: ${executedTools.map((t) => t.summary).join("; ")}.`
          : "Watchdog acknowledged.");

      res.json({
        reply,
        executedTools,
        snapshot: latestSnapshot,
      });
    } catch (err) {
      console.error("Watchdog chat error:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // Chat endpoint using Gemini Interactions API + Governed Assistant Tools
  // =========================================================================
  app.post("/api/chat", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Gemini API key is not configured on the server." });
        return;
      }

      const { message, history, systemInstruction } = req.body as {
        message?: string;
        history?: Array<{ role: "user" | "agent"; text: string }>;
        systemInstruction?: string;
      };

      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      const initialSnapshot = getGovernanceSnapshot();
      const governedSystemInstruction = buildGovernanceSystemInstruction(
        typeof systemInstruction === "string"
          ? systemInstruction
          : "You are a helpful, concise voice assistant.",
        initialSnapshot
      );

      const trimmedHistory = Array.isArray(history) ? history.slice(-10) : [];
      const conversationContext =
        trimmedHistory.length > 0
          ? `Recent conversation:\n${trimmedHistory
              .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
              .join("\n")}\n\nUser: ${message.trim()}`
          : message.trim();

      const selectedModel = initialSnapshot.advancedSettings.chatModel || "gemini-4-hydrogen";
      const thinkingLevel = initialSnapshot.advancedSettings.reasoningLevel || "low";
      const generationConfig =
        selectedModel === "gemini-4-hydrogen"
          ? { thinking_level: thinkingLevel }
          : undefined;

      const uiActions: AssistantUIAction[] = [];
      let latestSnapshot = initialSnapshot;

      let interaction = await ai.interactions.create({
        model: selectedModel,
        input: conversationContext,
        system_instruction: governedSystemInstruction,
        tools: ASSISTANT_TOOLS_INTERACTIONS,
        generation_config: generationConfig,
        store: false,
      });

      const replaySteps: Array<Record<string, unknown>> = [
        { type: "user_input", content: [{ type: "text", text: conversationContext }] },
      ];

      // Execute up to 3 governed tool rounds using stateless step replay
      for (let round = 0; round < 3; round++) {
        const functionCalls = (interaction.steps ?? []).filter(
          (step): step is Extract<typeof step, { type: "function_call" }> =>
            step.type === "function_call"
        );
        if (functionCalls.length === 0) break;

        replaySteps.push(...((interaction.steps ?? []) as unknown as Array<Record<string, unknown>>));

        const resultSteps = functionCalls.map((call) => {
          const parsedArgs =
            call.arguments && typeof call.arguments === "object"
              ? (call.arguments as Record<string, unknown>)
              : {};
          const outcome = executeAssistantTool(call.name, parsedArgs, "chat");
          latestSnapshot = outcome.snapshot;
          if (outcome.uiAction) {
            uiActions.push(outcome.uiAction);
          }
          return {
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(outcome.result),
          };
        });

        replaySteps.push(...resultSteps);

        const refreshedInstruction = buildGovernanceSystemInstruction(
          typeof systemInstruction === "string"
            ? systemInstruction
            : "You are a helpful, concise voice assistant.",
          latestSnapshot
        );

        interaction = await ai.interactions.create({
          model: selectedModel,
          input: replaySteps as never,
          system_instruction: refreshedInstruction,
          tools: ASSISTANT_TOOLS_INTERACTIONS,
          generation_config: generationConfig,
          store: false,
        });
      }

      const text = interaction.output_text?.trim() || "I'm sorry, I couldn't process that.";
      res.json({
        text,
        uiActions,
        governance: latestSnapshot,
      });
    } catch (err) {
      console.error("Chat API error:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // TTS endpoint using Gemini 3.8 Flash Lite TTS via Interactions API (v1beta)
  // =========================================================================
  app.post("/api/tts", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Gemini API key is not configured on the server." });
        return;
      }

      const { text, voice, style } = req.body as {
        text?: string;
        voice?: string;
        style?: string;
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "Text is required for speech generation." });
        return;
      }

      const selectedVoice = voice && ALLOWED_VOICES.has(voice) ? voice : "Kore";

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text: text.trim(),
            ...(style
              ? {
                  annotations: [
                    {
                      type: "speech_metadata" as const,
                      style,
                    },
                  ],
                }
              : {}),
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "en-US",
              voice: selectedVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: "No audio returned by Gemini TTS." });
        return;
      }

      res.json({
        audio: audio.data,
        mimeType: audio.mime_type || "audio/wav",
      });
    } catch (err) {
      console.error("TTS API error:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // =========================================================================
  // Developer Lab: Chat Planner + Canvas & Chat Developer + Browser Endpoints
  // =========================================================================
  app.post("/api/devlab/planner", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Gemini API key is not configured on the server." });
        return;
      }

      const { projectName, projectDescription, message, currentSlides, history } = req.body as {
        projectName?: string;
        projectDescription?: string;
        message?: string;
        currentSlides?: Array<{
          eyebrow?: string;
          brand?: string;
          headline?: string;
          columns?: Array<{ heading?: string; body?: string; checkpoint?: string }>;
          footerNote?: string;
        }>;
        history?: Array<{ role: "user" | "assistant"; text: string }>;
      };

      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      const trimmedHistory = Array.isArray(history) ? history.slice(-6) : [];
      const historyBlock = trimmedHistory
        .map((m) => `${m.role === "user" ? "User" : "Planner"}: ${m.text}`)
        .join("\n");

      const currentSlideSummary = Array.isArray(currentSlides)
        ? currentSlides
            .map((s, idx) => `Slide ${idx + 1} [${s.eyebrow || "SLIDE"}]: ${s.headline || ""}`)
            .join("\n")
        : "None";

      const prompt = `Project: ${projectName || "Untitled Project"}
Description: ${projectDescription || "No description"}
Current Canvas Slides:
${currentSlideSummary}

${historyBlock ? `Recent Planner Conversation:\n${historyBlock}\n\n` : ""}User Request: ${message.trim()}`;

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: `You are the AI OS Developer Lab Planning Strategist.
You collaborate with the user in a split-screen Chat Planner + Canvas workspace.
When the user asks to create, revise, expand, or reorganize a plan/deck, return an updated complete array of slides in "slides" (typically 3 to 6 slides, each with 3 crisp columns containing heading, body, and checkpoint, plus a footerNote).
If the user is only asking a quick question without requesting canvas edits, set "updateCanvas" to false and return an empty "slides" array.
Keep your "reply" concise, structured, and helpful (summarize slide changes in numbered bullets when updating the canvas).`,
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              reply: { type: "string" },
              updateCanvas: { type: "boolean" },
              deckTitle: { type: "string" },
              slides: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    eyebrow: { type: "string" },
                    brand: { type: "string" },
                    headline: { type: "string" },
                    columns: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          heading: { type: "string" },
                          body: { type: "string" },
                          checkpoint: { type: "string" },
                        },
                        required: ["heading", "body", "checkpoint"],
                      },
                    },
                    footerNote: { type: "string" },
                  },
                  required: ["eyebrow", "brand", "headline", "columns", "footerNote"],
                },
              },
            },
            required: ["reply", "updateCanvas", "deckTitle", "slides"],
          },
        },
        store: false,
      });

      const rawJson = interaction.output_text?.trim() || "{}";
      const parsed = JSON.parse(rawJson) as {
        reply?: string;
        updateCanvas?: boolean;
        deckTitle?: string;
        slides?: Array<{
          eyebrow: string;
          brand: string;
          headline: string;
          columns: Array<{ heading: string; body: string; checkpoint: string }>;
          footerNote: string;
        }>;
      };

      res.json({
        reply: parsed.reply || "Updated the planning blueprint.",
        updateCanvas: Boolean(parsed.updateCanvas && Array.isArray(parsed.slides) && parsed.slides.length > 0),
        deckTitle: parsed.deckTitle || `${projectName || "Project"} — Deck`,
        slides: Array.isArray(parsed.slides) ? parsed.slides : [],
      });
    } catch (err) {
      console.error("DevLab planner error:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/devlab/developer", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Gemini API key is not configured on the server." });
        return;
      }

      const { projectName, projectDescription, message, currentHtml, currentUrl, history } =
        req.body as {
          projectName?: string;
          projectDescription?: string;
          message?: string;
          currentHtml?: string;
          currentUrl?: string;
          history?: Array<{ role: "user" | "assistant"; text: string }>;
        };

      if (!message || typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message is required." });
        return;
      }

      const trimmedHistory = Array.isArray(history) ? history.slice(-6) : [];
      const historyBlock = trimmedHistory
        .map((m) => `${m.role === "user" ? "User" : "Developer"}: ${m.text}`)
        .join("\n");

      const htmlSnippet =
        typeof currentHtml === "string" ? currentHtml.slice(0, 6000) : "";

      const prompt = `Project: ${projectName || "Untitled Project"}
Description: ${projectDescription || ""}
Active Preview URL: ${currentUrl || "https://preview.aios.local/app"}
Current HTML Preview (truncated if long):
${htmlSnippet}

${historyBlock ? `Recent Developer Conversation:\n${historyBlock}\n\n` : ""}User Request: ${message.trim()}`;

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: `You are the AI OS Developer Lab Lead Engineer working in a split-screen Chat Developer + Live Browser workspace.
When the user asks to build, modify, style, or add interactivity to the app preview, set "updateBrowser" to true and output a complete, standalone, self-contained HTML5 document (including inline <style> and inline <script>, no external CDN dependencies required) in "html".
Default to a crisp dark navy-slate aesthetic (#07101e background, translucent glass cards, emerald #10b981 accents, high-contrast typography) unless the user specifically asks for another palette.
Also include 2 to 5 concise realistic engineering trace steps in "steps" describing what you inspected/edited (using kind: "tool" | "shell" | "grep" | "read" | "write" | "fetch").
If the user only asks a question without asking for code changes, set "updateBrowser" to false and return an empty string for "html".`,
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              reply: { type: "string" },
              updateBrowser: { type: "boolean" },
              pageTitle: { type: "string" },
              html: { type: "string" },
              steps: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    kind: { type: "string" },
                    label: { type: "string" },
                    detail: { type: "string" },
                  },
                  required: ["kind", "label", "detail"],
                },
              },
            },
            required: ["reply", "updateBrowser", "pageTitle", "html", "steps"],
          },
        },
        store: false,
      });

      const rawJson = interaction.output_text?.trim() || "{}";
      const parsed = JSON.parse(rawJson) as {
        reply?: string;
        updateBrowser?: boolean;
        pageTitle?: string;
        html?: string;
        steps?: Array<{ kind?: string; label?: string; detail?: string }>;
      };

      const allowedKinds = new Set(["tool", "shell", "grep", "read", "write", "fetch"]);
      const steps = Array.isArray(parsed.steps)
        ? parsed.steps.map((s, i) => ({
            id: `step-${Date.now()}-${i}`,
            kind: (s.kind && allowedKinds.has(s.kind) ? s.kind : "tool") as
              | "tool"
              | "shell"
              | "grep"
              | "read"
              | "write"
              | "fetch",
            label: s.label || "workspace.action",
            detail: s.detail || "",
          }))
        : [];

      res.json({
        reply: parsed.reply || "Updated the live browser preview.",
        updateBrowser: Boolean(parsed.updateBrowser && typeof parsed.html === "string" && parsed.html.trim().length > 20),
        pageTitle: parsed.pageTitle || projectName || "Live Preview",
        html: typeof parsed.html === "string" ? parsed.html : "",
        steps,
      });
    } catch (err) {
      console.error("DevLab developer error:", err);
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite middleware in development or static dist in production
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  // Handle WebSocket upgrade exclusively on /api/live
  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
    if (url.pathname !== "/api/live") {
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request);
    });
  });

  // Bridge browser WebSocket <-> Gemini 4 Live session with governed tool calling
  wss.on("connection", (clientWs: WebSocket) => {
    let sessionPromise: Promise<Session> | null = null;
    let activeSession: Session | null = null;
    let closed = false;
    let baseSystemInstruction = "You are a helpful, concise voice assistant.";

    const cleanupSession = () => {
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
          // Ignore close errors
        }
        activeSession = null;
      }
      sessionPromise = null;
    };

    clientWs.on("message", async (raw: RawData) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          voice?: string;
          systemInstruction?: string;
          data?: string;
          text?: string;
        };

        if (msg.type === "setup") {
          if (!process.env.GEMINI_API_KEY) {
            safeSend(clientWs, {
              type: "error",
              message: "Gemini API key is not configured on the server.",
            });
            return;
          }

          cleanupSession();
          const selectedVoice = msg.voice && ALLOWED_VOICES.has(msg.voice) ? msg.voice : "Kore";
          baseSystemInstruction =
            msg.systemInstruction || "You are a helpful, concise voice assistant.";
          const currentSnapshot = getGovernanceSnapshot();
          const governedInstruction = buildGovernanceSystemInstruction(
            baseSystemInstruction,
            currentSnapshot
          );

          sessionPromise = liveAi.live.connect({
            model: "gemini-4-live",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: selectedVoice },
                },
              },
              systemInstruction: governedInstruction,
              tools: [{ functionDeclarations: ASSISTANT_TOOLS_LIVE }],
              inputAudioTranscription: {},
              outputAudioTranscription: {},
            },
            callbacks: {
              onopen: () => {
                safeSend(clientWs, { type: "ready" });
              },
              onmessage: (message: LiveServerMessage) => {
                // Handle governed tool calls via the exact same backend entitlement engine
                if (message.toolCall?.functionCalls && message.toolCall.functionCalls.length > 0) {
                  const responses = message.toolCall.functionCalls.map((call) => {
                    const args =
                      call.args && typeof call.args === "object"
                        ? (call.args as Record<string, unknown>)
                        : {};
                    const outcome = executeAssistantTool(call.name || "", args, "voice");
                    safeSend(clientWs, {
                      type: "governance_update",
                      uiAction: outcome.uiAction,
                      governance: outcome.snapshot,
                    });
                    return {
                      id: call.id,
                      name: call.name,
                      response: outcome.result,
                    };
                  });

                  if (activeSession) {
                    activeSession.sendToolResponse({ functionResponses: responses });
                  }
                }

                const content = message.serverContent;
                if (!content) return;

                if (content.inputTranscription?.text) {
                  safeSend(clientWs, {
                    type: "input_transcript",
                    text: content.inputTranscription.text,
                  });
                }

                if (content.outputTranscription?.text) {
                  safeSend(clientWs, {
                    type: "output_transcript",
                    text: content.outputTranscription.text,
                  });
                }

                for (const part of content.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend(clientWs, {
                      type: "audio",
                      data: part.inlineData.data,
                    });
                  }
                }

                if (content.interrupted) {
                  safeSend(clientWs, { type: "interrupted" });
                }

                if (content.turnComplete) {
                  safeSend(clientWs, { type: "turn_complete" });
                }
              },
              onerror: (e: unknown) => {
                console.error("Gemini Live session error:", e);
                const { message } = extractErrorMessage(e);
                safeSend(clientWs, { type: "error", message });
              },
              onclose: () => {
                activeSession = null;
                sessionPromise = null;
                if (!closed) {
                  safeSend(clientWs, { type: "closed" });
                }
              },
            },
          });

          try {
            const session = await sessionPromise;
            if (closed) {
              session.close();
              return;
            }
            activeSession = session;
          } catch (err) {
            console.error("Failed to connect Gemini Live:", err);
            const { message } = extractErrorMessage(err);
            safeSend(clientWs, { type: "error", message });
            sessionPromise = null;
          }
          return;
        }

        if (msg.type === "audio" && msg.data && sessionPromise) {
          const session = await sessionPromise;
          if (!closed && activeSession === session) {
            session.sendRealtimeInput({
              audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
            });
          }
          return;
        }

        if (msg.type === "audio_end" && sessionPromise) {
          const session = await sessionPromise;
          if (!closed && activeSession === session) {
            session.sendRealtimeInput({ audioStreamEnd: true });
          }
          return;
        }

        if (msg.type === "context_update" && msg.systemInstruction && sessionPromise) {
          baseSystemInstruction = msg.systemInstruction;
          const session = await sessionPromise;
          if (!closed && activeSession === session) {
            const snapshot = getGovernanceSnapshot();
            session.sendContextUpdate({
              systemInstruction: buildGovernanceSystemInstruction(baseSystemInstruction, snapshot),
            });
          }
          return;
        }

        if (msg.type === "text" && msg.text && sessionPromise) {
          const session = await sessionPromise;
          if (!closed && activeSession === session) {
            session.sendRealtimeInput({ text: msg.text });
          }
        }
      } catch (err) {
        console.error("Live WebSocket message error:", err);
        const { message } = extractErrorMessage(err);
        safeSend(clientWs, { type: "error", message });
      }
    });

    clientWs.on("close", () => {
      closed = true;
      cleanupSession();
    });

    clientWs.on("error", () => {
      closed = true;
      cleanupSession();
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
