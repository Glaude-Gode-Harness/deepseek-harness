import { useState, useRef, useEffect, FormEvent } from "react";
import { motion } from "motion/react";
import {
  ShieldAlert,
  ShieldCheck,
  Database,
  X,
  Send,
  Eye,
  EyeOff,
  RotateCw,
  Plus,
  Play,
  Pause,
  Square,
  History,
  KeyRound,
  Cpu,
  CheckCircle2,
  Cloud,
  Wrench,
} from "lucide-react";
import type {
  MemoryWatchdogSnapshot,
  WatchdogMode,
  WatchdogSecretRecord,
  WatchdogWorkerRecord,
} from "../../shared/memoryWatchdogTypes";
import {
  decideWatchdogApproval,
  mutateVaultSecret,
  sendWatchdogChat,
  setAutomationEnabled,
  setWorkerRuntimeStatus,
  switchWatchdogMode,
} from "../lib/memoryWatchdogApi";

type WatchdogTab = "overview" | "workers" | "history" | "vault" | "cloudflare";

interface ChatEntry {
  id: string;
  role: "user" | "watchdog";
  text: string;
  timestamp: string;
  executedTools?: Array<{ name: string; summary: string }>;
}

interface WatchdogCommandOverlayProps {
  snapshot: MemoryWatchdogSnapshot;
  onSnapshotChange: (next: MemoryWatchdogSnapshot) => void;
  onOpenMemory: () => void;
  onClose: () => void;
}

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function WatchdogCommandOverlay({
  snapshot,
  onSnapshotChange,
  onOpenMemory,
  onClose,
}: WatchdogCommandOverlayProps) {
  const [tab, setTab] = useState<WatchdogTab>("overview");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // History filter
  const [historyCategory, setHistoryCategory] = useState<string>("all");

  // Vault UI state
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showNewSecret, setShowNewSecret] = useState(false);
  const [secretLabel, setSecretLabel] = useState("");
  const [secretNamespace, setSecretNamespace] = useState("workspace.service");
  const [secretCategory, setSecretCategory] =
    useState<WatchdogSecretRecord["category"]>("service_password");
  const [secretValue, setSecretValue] = useState("");

  // Direct Watchdog Chat state
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatLog, setChatLog] = useState<ChatEntry[]>([
    {
      id: "wdg-welcome",
      role: "watchdog",
      text: `Watchdog online in ${snapshot.watchdog.mode.toUpperCase()} mode. Ask me to switch Observe/Enforce mode, approve pending requests, add classified D1 rules, pause or resume workers, toggle automations, manage vault passwords, or recompile Agents.md and design.md.`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatLog, chatLoading]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleModeSwitch = async (mode: WatchdogMode) => {
    if (snapshot.watchdog.mode === mode) return;
    setBusyId("mode");
    try {
      const next = await switchWatchdogMode(mode);
      onSnapshotChange(next);
      flashNotice(`Watchdog switched to ${mode.toUpperCase()} mode.`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : "Failed to switch mode.");
    } finally {
      setBusyId(null);
    }
  };

  const handleApproval = async (id: string, decision: "approved" | "denied") => {
    setBusyId(id);
    try {
      const next = await decideWatchdogApproval(id, decision);
      onSnapshotChange(next);
      flashNotice(`Request ${id.toUpperCase()} ${decision}.`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleWorkerAction = async (
    id: string,
    status: WatchdogWorkerRecord["status"]
  ) => {
    setBusyId(id);
    try {
      const next = await setWorkerRuntimeStatus(id, status);
      onSnapshotChange(next);
      flashNotice(`Worker ${id} set to ${status}.`);
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : "Worker update failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAutomationToggle = async (id: string, enabled: boolean) => {
    setBusyId(id);
    try {
      const next = await setAutomationEnabled(id, enabled);
      onSnapshotChange(next);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateSecret = async (e: FormEvent) => {
    e.preventDefault();
    if (!secretLabel.trim() || !secretValue.trim()) return;
    setBusyId("create_secret");
    try {
      const next = await mutateVaultSecret({
        action: "create",
        label: secretLabel.trim(),
        namespace: secretNamespace.trim() || "workspace.service",
        category: secretCategory,
        secretValue: secretValue.trim(),
      });
      onSnapshotChange(next);
      setSecretLabel("");
      setSecretValue("");
      setShowNewSecret(false);
      flashNotice("Stored new credential in Watchdog Vault.");
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : "Failed to store credential.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRotateSecret = async (secretId: string) => {
    setBusyId(secretId);
    try {
      const next = await mutateVaultSecret({ action: "rotate", secretId });
      onSnapshotChange(next);
      flashNotice(`Rotated credential ${secretId.toUpperCase()}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeSecret = async (secretId: string) => {
    setBusyId(secretId);
    try {
      const next = await mutateVaultSecret({ action: "revoke", secretId });
      onSnapshotChange(next);
      flashNotice(`Revoked credential ${secretId.toUpperCase()}.`);
    } finally {
      setBusyId(null);
    }
  };

  const submitWatchdogPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || chatLoading) return;

    const timeLabel = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: timeLabel,
    };

    const historyForApi = chatLog.slice(-8).map((c) => ({ role: c.role, text: c.text }));
    setChatLog((prev) => [...prev, userMsg]);
    setChatInput("");
    setChatLoading(true);

    try {
      const res = await sendWatchdogChat(trimmed, historyForApi);
      onSnapshotChange(res.snapshot);
      setChatLog((prev) => [
        ...prev,
        {
          id: `w-${Date.now()}`,
          role: "watchdog",
          text: res.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          executedTools: res.executedTools,
        },
      ]);
    } catch (err) {
      setChatLog((prev) => [
        ...prev,
        {
          id: `w-err-${Date.now()}`,
          role: "watchdog",
          text: err instanceof Error ? err.message : "Unable to reach Watchdog agent.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitWatchdogPrompt(chatInput);
  };

  const pendingApprovals = snapshot.watchdog.approvalRequests.filter((r) => r.status === "pending");
  const decidedApprovals = snapshot.watchdog.approvalRequests.filter((r) => r.status !== "pending");
  const runningWorkers = snapshot.watchdog.workers.filter((w) => w.status === "running").length;
  const activeAutomations = snapshot.watchdog.automations.filter((a) => a.enabled).length;

  const filteredHistory =
    historyCategory === "all"
      ? snapshot.watchdog.history
      : snapshot.watchdog.history.filter((h) => h.category === historyCategory);

  const isEnforce = snapshot.watchdog.mode === "enforce";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-40 pb-24 bg-[var(--aios-surface-shell)] backdrop-blur-2xl flex flex-col text-slate-900 dark:text-slate-100"
    >
      {/* Top Workspace Header */}
      <header className="bg-[var(--aios-surface-shell)] border-b border-[var(--aios-border-subtle)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
              isEnforce
                ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/15 border-amber-400/35 text-amber-700 dark:text-amber-300"
            }`}
          >
            {isEnforce ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight truncate">
              Watchdog Governance
            </h1>
            <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 truncate">
              Mode: {isEnforce ? "Enforce" : "Observe"} · {pendingApprovals.length} pending ·{" "}
              {runningWorkers}/{snapshot.watchdog.workers.length} workers active
            </div>
          </div>
        </div>

        {/* Observe / Enforce Mode Switch */}
        <div className="flex items-center gap-3 flex-wrap">
          <div
            role="group"
            aria-label="Watchdog Enforcement Mode"
            className="flex items-center gap-1 p-1 bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] rounded-xl"
          >
            <button
              type="button"
              disabled={busyId === "mode"}
              onClick={() => handleModeSwitch("observe")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                !isEnforce
                  ? "bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-400/40"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
              }`}
            >
              Observe Mode
            </button>
            <button
              type="button"
              disabled={busyId === "mode"}
              onClick={() => handleModeSwitch("enforce")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isEnforce
                  ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/40"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
              }`}
            >
              Enforce Mode
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenMemory}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Memory</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Watchdog Governance"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span className="hidden md:inline">Desktop</span>
          </button>
        </div>
      </header>

      {notice && (
        <div className="bg-emerald-500/12 border-b border-emerald-400/25 px-6 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between shrink-0">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 dark:text-emerald-300 hover:text-slate-950 dark:hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split Workspace: Left Operational Console + Right Direct Watchdog Chat */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT PANE: WATCHDOG CONTROL WORKSPACE */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Sub-navigation bar */}
          <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--aios-border-subtle)] bg-slate-100/75 dark:bg-[#0b1322]/60 flex items-center gap-1 overflow-x-auto shrink-0">
            {(
              [
                { id: "overview", label: `Approvals (${pendingApprovals.length})` },
                { id: "workers", label: "Workers & Automation" },
                { id: "history", label: "History" },
                { id: "vault", label: "Password Vault" },
                { id: "cloudflare", label: "Cloudflare AI OS Foundation" },
              ] as Array<{ id: WatchdogTab; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? "bg-slate-900/10 dark:bg-white/12 text-white"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* TAB: OVERVIEW & PENDING APPROVALS */}
            {tab === "overview" && (
              <>
                {/* 4-Column KPI Row */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
                  <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4">
                    <div className="text-xs text-slate-600 dark:text-slate-400">Governance Mode</div>
                    <div
                      className={`text-lg font-bold font-display mt-1 ${
                        isEnforce ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {isEnforce ? "Enforce" : "Observe"}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      {isEnforce ? "Blocking unapproved mutations" : "Logging without blocking"}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4">
                    <div className="text-xs text-slate-600 dark:text-slate-400">Pending Approvals</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {pendingApprovals.length}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Amendments & scope requests
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4">
                    <div className="text-xs text-slate-600 dark:text-slate-400">Active Workers</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {runningWorkers}/{snapshot.watchdog.workers.length}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      Heartbeat every {snapshot.globalMemory.time.heartbeatIntervalSec}s
                    </div>
                  </div>

                  <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4">
                    <div className="text-xs text-slate-600 dark:text-slate-400">Automations On</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                      {activeAutomations}/{snapshot.watchdog.automations.length}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      D1 compilation & guards
                    </div>
                  </div>
                </div>

                {/* Pending Approval Queue */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--aios-border-subtle)] pb-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Pending Approval Queue</h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Owner authorization required before committing amendments or elevated scopes.
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-300">
                      {pendingApprovals.length} awaiting decision
                    </span>
                  </div>

                  {pendingApprovals.length === 0 ? (
                    <div className="rounded-xl bg-white/85 dark:bg-[#0e182a]/70 border border-[var(--aios-border-subtle)] p-6 flex items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>All governance requests and rule amendments have been resolved.</span>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)]">
                      {pendingApprovals.map((req) => (
                        <div
                          key={req.id}
                          className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-4"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                              <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                {req.id.toUpperCase()}
                              </span>{" "}
                              · {req.category} · Risk:{" "}
                              <span
                                className={
                                  req.riskLevel === "high"
                                    ? "text-red-300 font-semibold"
                                    : "text-amber-800 dark:text-amber-200"
                                }
                              >
                                {req.riskLevel}
                              </span>{" "}
                              · Requested by {req.requestedBy}
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{req.title}</h3>
                            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{req.summary}</p>
                            <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                              Target: {req.targetResource}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => handleApproval(req.id, "approved")}
                              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 whitespace-nowrap"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyId === req.id}
                              onClick={() => handleApproval(req.id, "denied")}
                              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-red-500/20 border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:text-red-200 whitespace-nowrap"
                            >
                              Deny
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Resolved Decisions */}
                {decidedApprovals.length > 0 && (
                  <section className="space-y-2.5">
                    <h2 className="text-xs font-bold text-slate-600 dark:text-slate-400">Recent Decisions</h2>
                    <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-white/85 dark:bg-[#0e182a]/60 border border-[var(--aios-border-subtle)]">
                      {decidedApprovals.slice(0, 6).map((req) => (
                        <div
                          key={req.id}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-slate-600 dark:text-slate-400 mr-2">
                              {req.id.toUpperCase()}
                            </span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{req.title}</span>
                          </div>
                          <div className="font-mono text-[11px] tabular-nums">
                            <span
                              className={
                                req.status === "approved" ? "text-emerald-700 dark:text-emerald-300" : "text-red-300"
                              }
                            >
                              {req.status}
                            </span>{" "}
                            <span className="text-slate-500">· {formatTime(req.decidedAt)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}

            {/* TAB: WORKERS & AUTOMATION */}
            {tab === "workers" && (
              <div className="space-y-6">
                <section className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--aios-border-subtle)] pb-2">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Active Runtime Workers</h2>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {runningWorkers} running
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)]">
                    {snapshot.watchdog.workers.map((w) => (
                      <div
                        key={w.id}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">{w.id}</span>
                            <span className="font-bold text-slate-900 dark:text-slate-100">{w.name}</span>
                            <span className="text-slate-500">·</span>
                            <span
                              className={`font-mono font-semibold ${
                                w.status === "running"
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : w.status === "paused"
                                    ? "text-amber-700 dark:text-amber-300"
                                    : "text-red-300"
                              }`}
                            >
                              {w.status.toUpperCase()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300">{w.currentTask}</p>
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                            Profile: {w.profile} · Classes: {w.loadedRuleClasses.join(", ")} · CPU
                            Budget: {w.cpuMsBudget}ms · Heartbeat: {formatTime(w.lastHeartbeat)}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === w.id || w.status === "running"}
                            onClick={() => handleWorkerAction(w.id, "running")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-emerald-500/20 border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 disabled:opacity-40 whitespace-nowrap"
                          >
                            <Play className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            Run
                          </button>
                          <button
                            type="button"
                            disabled={busyId === w.id || w.status === "paused"}
                            onClick={() => handleWorkerAction(w.id, "paused")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-amber-500/20 border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 disabled:opacity-40 whitespace-nowrap"
                          >
                            <Pause className="w-3 h-3 text-amber-700 dark:text-amber-300" />
                            Pause
                          </button>
                          <button
                            type="button"
                            disabled={busyId === w.id || w.status === "halted"}
                            onClick={() => handleWorkerAction(w.id, "halted")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-red-500/20 border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 disabled:opacity-40 whitespace-nowrap"
                          >
                            <Square className="w-3 h-3 text-red-400" />
                            Halt
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--aios-border-subtle)] pb-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Governance Automations</h2>
                    <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {activeAutomations}/{snapshot.watchdog.automations.length} enabled
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)]">
                    {snapshot.watchdog.automations.map((auto) => (
                      <div
                        key={auto.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            <span className="font-mono text-slate-600 dark:text-slate-400 mr-2">
                              {auto.id.toUpperCase()}
                            </span>
                            {auto.name}
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300">{auto.description}</p>
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                            Trigger: {auto.trigger} → {auto.action}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === auto.id}
                          onClick={() => handleAutomationToggle(auto.id, !auto.enabled)}
                          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                            auto.enabled
                              ? "bg-emerald-500/18 border-emerald-400/35 text-emerald-800 dark:text-emerald-200"
                              : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                          }`}
                        >
                          {auto.enabled ? "Enabled" : "Disabled"}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* TAB: GOVERNANCE HISTORY */}
            {tab === "history" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--aios-border-subtle)] pb-3">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Watchdog & Memory Audit Trail</h2>
                  </div>
                  <select
                    aria-label="Filter audit category"
                    value={historyCategory}
                    onChange={(e) => setHistoryCategory(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-800 dark:text-slate-200"
                  >
                    <option className="bg-[var(--aios-surface-elevated)]" value="all">
                      All Events ({snapshot.watchdog.history.length})
                    </option>
                    <option className="bg-[var(--aios-surface-elevated)]" value="mode_change">
                      Mode Changes
                    </option>
                    <option className="bg-[var(--aios-surface-elevated)]" value="memory_boot">
                      Boot Compilations
                    </option>
                    <option className="bg-[var(--aios-surface-elevated)]" value="amendment">
                      Amendments
                    </option>
                    <option className="bg-[var(--aios-surface-elevated)]" value="approval">
                      Approvals
                    </option>
                    <option className="bg-[var(--aios-surface-elevated)]" value="worker">
                      Workers
                    </option>
                    <option className="bg-[var(--aios-surface-elevated)]" value="vault">
                      Password Vault
                    </option>
                  </select>
                </div>

                <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Timestamp</th>
                        <th className="px-3 py-2.5 font-medium">Actor</th>
                        <th className="px-3 py-2.5 font-medium">Event</th>
                        <th className="px-4 py-2.5 font-medium text-right">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {filteredHistory.map((h) => (
                        <tr key={h.id} className="hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.03]">
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {formatTime(h.timestamp)}
                          </td>
                          <td className="px-3 py-3 text-slate-800 dark:text-slate-200 whitespace-nowrap">{h.actor}</td>
                          <td className="px-3 py-3 text-slate-800 dark:text-slate-200">
                            <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 mr-1.5">
                              [{h.category}]
                            </span>
                            {h.summary}
                          </td>
                          <td className="px-4 py-3 text-right font-mono whitespace-nowrap">
                            <span
                              className={
                                h.outcome === "approved" || h.outcome === "applied"
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : h.outcome === "denied" || h.outcome === "blocked"
                                    ? "text-red-300"
                                    : "text-amber-700 dark:text-amber-300"
                              }
                            >
                              {h.outcome}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB: PASSWORD & CREDENTIAL VAULT */}
            {tab === "vault" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--aios-border-subtle)] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Watchdog Password & Credential Vault
                      </h2>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Manage workspace service passwords, MCP tokens, and worker credentials with
                      rotation audit tracking.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewSecret((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Credential</span>
                  </button>
                </div>

                {showNewSecret && (
                  <form
                    onSubmit={handleCreateSecret}
                    className="rounded-xl bg-[var(--aios-surface-elevated)] border border-emerald-400/30 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <div>
                      <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Credential Label</label>
                      <input
                        type="text"
                        required
                        value={secretLabel}
                        onChange={(e) => setSecretLabel(e.target.value)}
                        placeholder="e.g., Staging Database Password"
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Namespace</label>
                      <input
                        type="text"
                        value={secretNamespace}
                        onChange={(e) => setSecretNamespace(e.target.value)}
                        placeholder="workspace.service"
                        className="w-full px-3 py-2 text-xs font-mono bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Category</label>
                      <select
                        value={secretCategory}
                        onChange={(e) =>
                          setSecretCategory(e.target.value as WatchdogSecretRecord["category"])
                        }
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                      >
                        <option className="bg-[var(--aios-surface-elevated)]" value="service_password">
                          Service Password
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="mcp_token">
                          MCP Token
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="worker_credential">
                          Worker Credential
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="webhook_secret">
                          Webhook Secret
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Password / Secret</label>
                      <input
                        type="password"
                        required
                        value={secretValue}
                        onChange={(e) => setSecretValue(e.target.value)}
                        placeholder="Enter password or token..."
                        className="w-full px-3 py-2 text-xs font-mono bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowNewSecret(false)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] text-slate-800 dark:text-slate-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={busyId === "create_secret"}
                        className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                      >
                        Save to Vault
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)]">
                  {snapshot.watchdog.secrets.map((sec) => {
                    const isRevealed = Boolean(revealedIds[sec.id]);
                    return (
                      <div
                        key={sec.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {sec.label}{" "}
                            <span className="font-mono font-normal text-slate-600 dark:text-slate-400">
                              · {sec.namespace} · {sec.category}
                            </span>
                          </div>
                          <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300 break-all">
                            {isRevealed ? sec.secretValue : sec.maskedValue}
                          </div>
                          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                            Status:{" "}
                            <span
                              className={
                                sec.status === "active" ? "text-emerald-700 dark:text-emerald-300" : "text-red-300"
                              }
                            >
                              {sec.status}
                            </span>{" "}
                            · Rotated {formatTime(sec.lastRotatedAt)} by {sec.rotatedBy}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedIds((prev) => ({ ...prev, [sec.id]: !prev[sec.id] }))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 whitespace-nowrap"
                          >
                            {isRevealed ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" /> Hide
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" /> Reveal
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === sec.id}
                            onClick={() => handleRotateSecret(sec.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-emerald-500/20 border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 whitespace-nowrap"
                          >
                            <RotateCw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            Rotate
                          </button>
                          {sec.status === "active" && (
                            <button
                              type="button"
                              disabled={busyId === sec.id}
                              onClick={() => handleRevokeSecret(sec.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-red-500/20 border border-[var(--aios-border-subtle)] text-slate-700 dark:text-slate-300 hover:text-red-200 whitespace-nowrap"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB: CLOUDFLARE AI OS FOUNDATION MATRIX */}
            {tab === "cloudflare" && (
              <div className="space-y-4">
                <div className="border-b border-[var(--aios-border-subtle)] pb-3">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Cloudflare AI OS Primitives vs. What AI OS Builds on Top
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Maps Cloudflare&apos;s native infrastructure primitives (Durable Objects, D1,
                    Agents SDK, AI Gateway, Sandboxes) to our shell-surviving Governance & Memory
                    foundation.
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">Foundation Layer</th>
                        <th className="px-4 py-3 font-medium">Cloudflare AI OS Provides</th>
                        <th className="px-4 py-3 font-medium">What We Build on Top</th>
                        <th className="px-4 py-3 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {snapshot.cloudflareMatrix.map((row) => (
                        <tr key={row.layer} className="align-top hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {row.layer}
                          </td>
                          <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                            {row.cloudflareProvides}
                          </td>
                          <td className="px-4 py-3.5 text-slate-800 dark:text-slate-200 leading-relaxed">
                            {row.aiosBuildsOnTop}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono whitespace-nowrap">
                            <span
                              className={
                                row.foundationStatus === "active_runtime"
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : row.foundationStatus === "ready_in_shell"
                                    ? "text-sky-700 dark:text-sky-300"
                                    : "text-amber-700 dark:text-amber-300"
                              }
                            >
                              {row.foundationStatus.replace(/_/g, " ")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT DOCKED PANEL: DIRECT WATCHDOG CHAT */}
        <aside className="w-full lg:w-[400px] xl:w-[430px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--aios-border-subtle)] bg-[var(--aios-surface-shell)] flex flex-col max-h-[42vh] lg:max-h-none">
          <div className="px-4 py-3 border-b border-[var(--aios-border-subtle)] flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Direct Watchdog Chat</h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Modify governance, memory, mode, approvals, workers & vault
              </p>
            </div>
            <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">Live Tools</span>
          </div>

          {/* Quick Command Triggers */}
          <div className="px-3.5 py-2 border-b border-[var(--aios-border-subtle)] flex items-center gap-1.5 overflow-x-auto shrink-0">
            {[
              isEnforce ? "Switch to Observe mode" : "Switch to Enforce mode",
              "Approve all pending requests",
              "Recompile Agents.md & design.md",
              "List workers & vault status",
            ].map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={chatLoading}
                onClick={() => void submitWatchdogPrompt(cmd)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-lg bg-slate-900/[0.05] dark:bg-white/[0.05] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11] border border-[var(--aios-border-subtle)] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 transition-colors"
              >
                {cmd}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
            {chatLog.map((entry) => (
              <div
                key={entry.id}
                className={`flex flex-col ${entry.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    entry.role === "user"
                      ? "bg-emerald-500 text-slate-950 font-medium"
                      : "bg-white dark:bg-[#111c31] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{entry.text}</p>

                  {entry.executedTools && entry.executedTools.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-[var(--aios-border-subtle)] space-y-1">
                      {entry.executedTools.map((t, idx) => (
                        <div
                          key={`${t.name}-${idx}`}
                          className="flex items-start gap-1.5 text-[11px] font-mono text-emerald-700 dark:text-emerald-300"
                        >
                          <Wrench className="w-3 h-3 shrink-0 mt-0.5" />
                          <span>{t.summary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-mono tabular-nums text-slate-500 mt-1 px-1">
                  {entry.role === "user" ? "Jason" : "Watchdog"} · {entry.timestamp}
                </span>
              </div>
            ))}
            {chatLoading && (
              <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300">Watchdog executing...</div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleChatSubmit}
            className="p-3 border-t border-[var(--aios-border-subtle)] bg-slate-100 dark:bg-[#09111f] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={chatLoading}
              placeholder="Command Watchdog (e.g. Enforce mode, add rule, rotate secret)..."
              className="flex-1 px-3.5 py-2.5 text-xs bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              aria-label="Send Watchdog Command"
              className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-40 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      </div>
    </motion.div>
  );
}
