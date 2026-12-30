import { useState, FormEvent } from "react";
import { motion } from "motion/react";
import {
  Database,
  ShieldAlert,
  X,
  RefreshCw,
  Plus,
  Check,
  Copy,
  Download,
  Search,
  Clock,
  FolderTree,
  Users,
  Cpu,
  Plug,
  Terminal,
  Layers,
  FileCode2,
  GitBranch,
} from "lucide-react";
import {
  ALL_PROFILES,
  ALL_RULE_CLASSES,
  RULE_CLASS_METADATA,
  type MemoryProfileId,
  type MemoryRuleClass,
  type MemoryWatchdogSnapshot,
} from "../../shared/memoryWatchdogTypes";
import {
  createMemoryAmendment,
  patchGlobalMemory,
  recompileD1Artifacts,
  reviewAmendment,
} from "../lib/memoryWatchdogApi";

type MemoryTab = "rules" | "global_memory" | "profiles" | "artifacts";

interface CentralizedMemoryOverlayProps {
  snapshot: MemoryWatchdogSnapshot;
  onSnapshotChange: (next: MemoryWatchdogSnapshot) => void;
  onOpenWatchdog: () => void;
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

export function CentralizedMemoryOverlay({
  snapshot,
  onSnapshotChange,
  onOpenWatchdog,
  onClose,
}: CentralizedMemoryOverlayProps) {
  const [tab, setTab] = useState<MemoryTab>("rules");
  const [selectedClass, setSelectedClass] = useState<MemoryRuleClass | "all">("all");
  const [selectedProfileFilter, setSelectedProfileFilter] = useState<MemoryProfileId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Propose Amendment Form
  const [showAmendmentForm, setShowAmendmentForm] = useState(false);
  const [amdClass, setAmdClass] = useState<MemoryRuleClass>("project");
  const [amdProfile, setAmdProfile] = useState<MemoryProfileId>("project");
  const [amdTitle, setAmdTitle] = useState("");
  const [amdDescription, setAmdDescription] = useState("");
  const [amdJustification, setAmdJustification] = useState("");
  const [amdApplyWhen, setAmdApplyWhen] = useState("");
  const [amdRationale, setAmdRationale] = useState("");
  const [amdAutoApprove, setAmdAutoApprove] = useState(true);

  // Global Memory Editing
  const [spaceInstall, setSpaceInstall] = useState(snapshot.globalMemory.space.defaultInstallLocation);
  const [spaceWorktree, setSpaceWorktree] = useState(snapshot.globalMemory.space.defaultWorktree);
  const [spacePort, setSpacePort] = useState(String(snapshot.globalMemory.space.defaultWebPort));
  const [spacePreviewRange, setSpacePreviewRange] = useState(snapshot.globalMemory.space.previewPortRange);
  const [timeTimezone, setTimeTimezone] = useState(snapshot.globalMemory.time.timezone);
  const [timeHeartbeat, setTimeHeartbeat] = useState(String(snapshot.globalMemory.time.heartbeatIntervalSec));
  const [newShellCap, setNewShellCap] = useState("");
  const [newHarnessCap, setNewHarnessCap] = useState("");

  // Profile Memory Tab
  const [activeProfileView, setActiveProfileView] = useState<Exclude<MemoryProfileId, "global">>("desktop");

  // Artifacts Tab
  const [artifactProfile, setArtifactProfile] = useState<MemoryProfileId>("desktop");
  const [artifactKind, setArtifactKind] = useState<"agentsMd" | "designMd" | "d1SchemaSql">("agentsMd");
  const [copiedArtifact, setCopiedArtifact] = useState(false);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleRecompile = async () => {
    setBusyAction("recompile");
    try {
      const next = await recompileD1Artifacts();
      onSnapshotChange(next);
      showNotice(`Recompiled Agents.md and design.md across all profiles (${next.bootSequenceId}).`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Recompilation failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitAmendment = async (e: FormEvent) => {
    e.preventDefault();
    if (!amdTitle.trim() || !amdDescription.trim()) return;
    setBusyAction("propose");
    try {
      const res = await createMemoryAmendment({
        ruleClass: amdClass,
        profileScope: amdProfile,
        title: amdTitle.trim(),
        description: amdDescription.trim(),
        justification: amdJustification.trim() || "Recorded to enforce governed class behavior.",
        applyWhen: amdApplyWhen.trim() || `When ${amdClass} operations execute in ${amdProfile} profile.`,
        rationale: amdRationale.trim() || "Submitted from Centralized Memory screen.",
        autoApproveAsOwner: amdAutoApprove,
      });
      onSnapshotChange(res.snapshot);
      setAmdTitle("");
      setAmdDescription("");
      setAmdJustification("");
      setAmdApplyWhen("");
      setAmdRationale("");
      setShowAmendmentForm(false);
      showNotice(
        amdAutoApprove
          ? `Approved Owner Amendment ${res.amendment.id.toUpperCase()} and recompiled D1 artifacts.`
          : `Queued Amendment ${res.amendment.id.toUpperCase()} for Watchdog approval.`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Failed to save amendment.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleReviewAmendment = async (id: string, approve: boolean) => {
    setBusyAction(id);
    try {
      const next = await reviewAmendment(id, approve);
      onSnapshotChange(next);
      showNotice(`${approve ? "Approved" : "Rejected"} amendment ${id.toUpperCase()}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Review failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveGlobalSpaceTime = async (e: FormEvent) => {
    e.preventDefault();
    setBusyAction("global_save");
    try {
      const next = await patchGlobalMemory({
        space: {
          defaultInstallLocation: spaceInstall.trim(),
          defaultWorktree: spaceWorktree.trim(),
          defaultWebPort: Number(spacePort) || 3000,
          previewPortRange: spacePreviewRange.trim(),
        },
        time: {
          timezone: timeTimezone.trim(),
          heartbeatIntervalSec: Number(timeHeartbeat) || 15,
        },
      });
      onSnapshotChange(next);
      showNotice("Global Memory Time & Space saved as Owner Amendment and artifacts recompiled.");
    } catch (err) {
      showNotice(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleMcp = async (id: string) => {
    setBusyAction(id);
    try {
      const next = await patchGlobalMemory({ toggleMcpId: id });
      onSnapshotChange(next);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleLlm = async (id: string) => {
    setBusyAction(id);
    try {
      const next = await patchGlobalMemory({ toggleLlmId: id });
      onSnapshotChange(next);
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddCapability = async (kind: "shell" | "harness") => {
    const val = kind === "shell" ? newShellCap.trim() : newHarnessCap.trim();
    if (!val) return;
    setBusyAction(kind);
    try {
      const next = await patchGlobalMemory(
        kind === "shell" ? { addShellCapability: val } : { addHarnessCapability: val }
      );
      onSnapshotChange(next);
      if (kind === "shell") setNewShellCap("");
      else setNewHarnessCap("");
      showNotice(`Added ${kind} capability to Global Memory.`);
    } finally {
      setBusyAction(null);
    }
  };

  // Filtered Rules split visibly into Boot Baseline vs Owner Amendments
  const activeRules = snapshot.rules.filter((r) => {
    if (r.status !== "active") return false;
    if (selectedClass !== "all" && r.ruleClass !== selectedClass) return false;
    if (selectedProfileFilter !== "all" && r.profileScope !== selectedProfileFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.justification.toLowerCase().includes(q) ||
        r.applyWhen.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const bootBaselineRules = activeRules
    .filter((r) => r.origin === "boot_generated")
    .sort((a, b) => b.precedence - a.precedence);
  const ownerAmendmentRules = activeRules
    .filter((r) => r.origin === "owner_amendment")
    .sort((a, b) => b.precedence - a.precedence);
  const pendingAmendments = snapshot.amendments.filter((a) => a.status === "pending");

  const activeCompiled = snapshot.compiledByProfile[artifactProfile];
  const activeArtifactText =
    artifactKind === "agentsMd"
      ? activeCompiled.agentsMd
      : artifactKind === "designMd"
        ? activeCompiled.designMd
        : activeCompiled.d1SchemaSql;

  const activeArtifactFilename =
    artifactKind === "agentsMd"
      ? `Agents.${artifactProfile}.md`
      : artifactKind === "designMd"
        ? `design.${artifactProfile}.md`
        : "aios_governance.d1.sql";

  const handleCopyArtifact = async () => {
    try {
      await navigator.clipboard.writeText(activeArtifactText);
      setCopiedArtifact(true);
      window.setTimeout(() => setCopiedArtifact(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleDownloadArtifact = () => {
    const blob = new Blob([activeArtifactText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = activeArtifactFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const selectedProfileObj = snapshot.profiles.find((p) => p.id === activeProfileView) || snapshot.profiles[0];
  const profileSpecificRules = snapshot.rules.filter(
    (r) => r.status === "active" && r.profileScope === selectedProfileObj.id
  );
  const inheritedGlobalRules = snapshot.rules.filter(
    (r) => r.status === "active" && r.profileScope === "global"
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-40 pb-24 bg-[var(--aios-surface-shell)] backdrop-blur-2xl flex flex-col text-slate-900 dark:text-slate-100"
    >
      {/* Top 3-Zone Workspace Header */}
      <header className="bg-[var(--aios-surface-shell)] border-b border-[var(--aios-border-subtle)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight truncate">
              Centralized Memory
            </h1>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums truncate">
              {snapshot.globalMemory.space.d1DatabaseName} · {snapshot.bootSequenceId} ·{" "}
              {snapshot.rules.filter((r) => r.status === "active").length} active rules
            </div>
          </div>
        </div>

        {/* Center Segmented Navigation */}
        <nav className="flex items-center gap-1 p-1 bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] rounded-xl overflow-x-auto">
          {(
            [
              { id: "rules", label: "Rule Classes" },
              { id: "global_memory", label: "Global Memory" },
              { id: "profiles", label: "Profile Memory" },
              { id: "artifacts", label: "Agents.md & design.md" },
            ] as Array<{ id: MemoryTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/35"
                  : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right Primary Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenWatchdog}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
            <span>Watchdog</span>
            {pendingAmendments.length > 0 && (
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                ({pendingAmendments.length})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleRecompile}
            disabled={busyAction === "recompile"}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === "recompile" ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Boot Compile</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Centralized Memory"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span className="hidden md:inline">Desktop</span>
          </button>
        </div>
      </header>

      {/* Optional Transient Notice */}
      {feedback && (
        <div className="bg-emerald-500/12 border-b border-emerald-400/25 px-6 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between shrink-0">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-emerald-700 dark:text-emerald-300 hover:text-slate-950 dark:hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: RULE CLASSES (11 CLASSES + VISIBLY SEPARATE BOOT BASELINE VS OWNER AMENDMENTS) */}
      {tab === "rules" && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Sidebar: 11 Rule Classes */}
          <aside className="w-full lg:w-68 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--aios-border-subtle)] bg-slate-100/80 dark:bg-[#0b1322]/70 p-4 overflow-y-auto space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200">Rule Classes</h2>
              <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">11 classes</span>
            </div>

            <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
              <button
                type="button"
                onClick={() => setSelectedClass("all")}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedClass === "all"
                    ? "bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border border-emerald-400/35"
                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
                }`}
              >
                <span>All Classes</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400">
                  {snapshot.rules.filter((r) => r.status === "active").length}
                </span>
              </button>

              {ALL_RULE_CLASSES.map((cls) => {
                const meta = RULE_CLASS_METADATA[cls];
                const count = snapshot.rules.filter(
                  (r) => r.status === "active" && r.ruleClass === cls
                ).length;
                const active = selectedClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedClass(cls)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border border-emerald-400/35 font-semibold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
                    }`}
                  >
                    <span className="truncate">{meta.label}</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-400">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Rule Workspace */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* Filter & Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter rules, codes, justifications..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <select
                  aria-label="Filter by memory profile"
                  value={selectedProfileFilter}
                  onChange={(e) =>
                    setSelectedProfileFilter(e.target.value as MemoryProfileId | "all")
                  }
                  className="px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-400"
                >
                  <option className="bg-[var(--aios-surface-elevated)]" value="all">
                    All Profiles
                  </option>
                  {ALL_PROFILES.map((p) => (
                    <option key={p} className="bg-[var(--aios-surface-elevated)]" value={p}>
                      Profile: {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowAmendmentForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Rule Amendment</span>
              </button>
            </div>

            {/* Selected Class Scope Explanation */}
            {selectedClass !== "all" && (
              <div className="pb-3 border-b border-[var(--aios-border-subtle)] flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                    {RULE_CLASS_METADATA[selectedClass].label}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {RULE_CLASS_METADATA[selectedClass].scopeDescription}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                  Precedence Weight: {RULE_CLASS_METADATA[selectedClass].precedence}
                  {selectedClass === "global" ? " (Prevails Always)" : ""}
                </span>
              </div>
            )}

            {/* Propose New Rule Amendment Form */}
            {showAmendmentForm && (
              <form
                onSubmit={handleSubmitAmendment}
                className="rounded-xl bg-[var(--aios-surface-elevated)] border border-emerald-400/35 p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Record Rule Amendment in D1
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Amendments remain visibly separated from Boot-Generated baseline rules and
                      require Owner approval.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAmendmentForm(false)}
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Rule Class</label>
                    <select
                      value={amdClass}
                      onChange={(e) => setAmdClass(e.target.value as MemoryRuleClass)}
                      className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      {ALL_RULE_CLASSES.map((c) => (
                        <option key={c} className="bg-[var(--aios-surface-elevated)]" value={c}>
                          {RULE_CLASS_METADATA[c].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Profile Scope</label>
                    <select
                      value={amdProfile}
                      onChange={(e) => setAmdProfile(e.target.value as MemoryProfileId)}
                      className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                    >
                      {ALL_PROFILES.map((p) => (
                        <option key={p} className="bg-[var(--aios-surface-elevated)]" value={p}>
                          {p.charAt(0).toUpperCase() + p.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Rule Title</label>
                    <input
                      type="text"
                      required
                      value={amdTitle}
                      onChange={(e) => setAmdTitle(e.target.value)}
                      placeholder="e.g., Require Worktree Branch Isolation"
                      className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Rule Description</label>
                    <textarea
                      rows={2}
                      required
                      value={amdDescription}
                      onChange={(e) => setAmdDescription(e.target.value)}
                      placeholder="State the concrete rule behavior enforced by agents or workers..."
                      className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500 resize-none"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Rule Justification</label>
                    <input
                      type="text"
                      required
                      value={amdJustification}
                      onChange={(e) => setAmdJustification(e.target.value)}
                      placeholder="Why this rule exists and what failure mode it prevents..."
                      className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-700 dark:text-slate-300 mb-1">Apply When</label>
                    <input
                      type="text"
                      required
                      value={amdApplyWhen}
                      onChange={(e) => setAmdApplyWhen(e.target.value)}
                      placeholder="e.g., On pre-deploy or worker boot"
                      className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--aios-border-subtle)]">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={amdAutoApprove}
                      onChange={(e) => setAmdAutoApprove(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>Approve immediately as Owner (Jason) and recompile D1 artifacts</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAmendmentForm(false)}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction === "propose"}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50"
                    >
                      {amdAutoApprove ? "Record & Approve Amendment" : "Queue for Watchdog Review"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* PENDING OWNER AMENDMENTS (VISIBLY SEPARATE QUEUE) */}
            {pendingAmendments.length > 0 && (
              <section className="space-y-3">
                <div className="flex items-center justify-between border-b border-amber-400/25 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-800 dark:text-amber-200">
                      Pending Amendments Awaiting Owner Approval
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Proposed changes held outside active memory until explicitly approved by the
                      Owner.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    {pendingAmendments.length} pending
                  </span>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-[var(--aios-surface-elevated)] border border-amber-400/25">
                  {pendingAmendments.map((amd) => (
                    <div key={amd.id} className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="text-xs font-mono text-amber-700 dark:text-amber-300">
                          {amd.id.toUpperCase()} · {RULE_CLASS_METADATA[amd.ruleClass].label} ·
                          Profile: {amd.profileScope} · Proposed by {amd.proposedBy}
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{amd.title}</div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          {amd.proposedDescription}
                        </p>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          <strong className="text-slate-700 dark:text-slate-300">Justification:</strong>{" "}
                          {amd.proposedJustification} ·{" "}
                          <strong className="text-slate-700 dark:text-slate-300">Apply When:</strong>{" "}
                          {amd.proposedApplyWhen}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyAction === amd.id}
                          onClick={() => handleReviewAmendment(amd.id, true)}
                          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 whitespace-nowrap"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === amd.id}
                          onClick={() => handleReviewAmendment(amd.id, false)}
                          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-red-500/20 border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:text-red-200 whitespace-nowrap"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* TWO VISIBLY SEPARATE SECTIONS: BOOT-GENERATED BASELINE vs OWNER-APPROVED AMENDMENTS */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* LEFT: BOOT-GENERATED BASELINE RULES */}
              <section className="space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--aios-border-subtle)] pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Boot-Generated Baseline Rules
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Hydrated from D1 on boot · Global Rules (Precedence 100) always prevail
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {bootBaselineRules.length} rules
                  </span>
                </div>

                {bootBaselineRules.length === 0 ? (
                  <div className="rounded-xl bg-white/85 dark:bg-[#0e182a]/60 border border-[var(--aios-border-subtle)] p-6 text-xs text-slate-600 dark:text-slate-400">
                    No boot-generated rules match this filter.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)]">
                    {bootBaselineRules.map((rule) => (
                      <article key={rule.id} className="p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                          <span>
                            <span className="text-emerald-700 dark:text-emerald-300 font-semibold">{rule.code}</span> ·{" "}
                            {RULE_CLASS_METADATA[rule.ruleClass].label} · Profile:{" "}
                            {rule.profileScope}
                          </span>
                          <span className="tabular-nums">Precedence {rule.precedence}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{rule.title}</h4>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{rule.description}</p>
                        <div className="pt-1 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                          <div>
                            <span className="text-slate-700 dark:text-slate-300 font-medium">Justification:</span>{" "}
                            {rule.justification}
                          </div>
                          <div>
                            <span className="text-slate-700 dark:text-slate-300 font-medium">Apply when:</span>{" "}
                            {rule.applyWhen}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {/* RIGHT: OWNER-APPROVED AMENDMENTS (VISIBLY SEPARATE) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-400/25 pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                      Owner-Approved Amendments
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Modifications & additions explicitly ratified by the Owner, kept visibly
                      separate from Boot baseline
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                    {ownerAmendmentRules.length} active
                  </span>
                </div>

                {ownerAmendmentRules.length === 0 ? (
                  <div className="rounded-xl bg-white/85 dark:bg-[#0e182a]/60 border border-[var(--aios-border-subtle)] p-6 text-xs text-slate-600 dark:text-slate-400 space-y-3">
                    <p>No owner-approved amendments match this filter yet.</p>
                    <button
                      type="button"
                      onClick={() => setShowAmendmentForm(true)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200"
                    >
                      Propose First Amendment
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-white/10 rounded-xl bg-[var(--aios-surface-elevated)] border border-emerald-400/25">
                    {ownerAmendmentRules.map((rule) => (
                      <article key={rule.id} className="p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-emerald-300/90">
                          <span>
                            {rule.code} · {RULE_CLASS_METADATA[rule.ruleClass].label} · Profile:{" "}
                            {rule.profileScope}
                          </span>
                          <span className="tabular-nums text-slate-600 dark:text-slate-400">
                            Approved {formatTime(rule.approvedAt)}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{rule.title}</h4>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{rule.description}</p>
                        <div className="pt-1 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                          <div>
                            <span className="text-slate-700 dark:text-slate-300 font-medium">Justification:</span>{" "}
                            {rule.justification}
                          </div>
                          <div>
                            <span className="text-slate-700 dark:text-slate-300 font-medium">Apply when:</span>{" "}
                            {rule.applyWhen}
                          </div>
                          <div className="text-[11px] text-emerald-300/80">
                            Ratified by {rule.approvedBy || "Jason (Owner)"}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GLOBAL MEMORY CORE (TIME, SPACE, USERS, LLMS, MCP, SHELL & HARNESS CAPABILITIES) */}
      {tab === "global_memory" && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="border-b border-[var(--aios-border-subtle)] pb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display">
                Global Memory Registry (System Foundation)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Global Memory prevails across every profile and project. Edits here are recorded as
                Owner Amendments and automatically recompile Agents.md and design.md.
              </p>
            </div>

            {/* Time & Space Editable Registry */}
            <form
              onSubmit={handleSaveGlobalSpaceTime}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <FolderTree className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Space (Install, Worktree & Ports)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                      Default Install Location
                    </label>
                    <input
                      type="text"
                      value={spaceInstall}
                      onChange={(e) => setSpaceInstall(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Default Worktree</label>
                    <input
                      type="text"
                      value={spaceWorktree}
                      onChange={(e) => setSpaceWorktree(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                      Default Port (Web)
                    </label>
                    <input
                      type="number"
                      value={spacePort}
                      onChange={(e) => setSpacePort(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                      Preview Port Range
                    </label>
                    <input
                      type="text"
                      value={spacePreviewRange}
                      onChange={(e) => setSpacePreviewRange(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Time & Boot Synchronization</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Canonical Timezone</label>
                      <input
                        type="text"
                        value={timeTimezone}
                        onChange={(e) => setTimeTimezone(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                        Heartbeat Interval (sec)
                      </label>
                      <input
                        type="number"
                        value={timeHeartbeat}
                        onChange={(e) => setTimeHeartbeat(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Last Boot Sequence</label>
                      <div className="px-3 py-2 text-xs font-mono tabular-nums bg-slate-900/[0.03] dark:bg-white/[0.03] border border-[var(--aios-border-subtle)] rounded-lg text-slate-700 dark:text-slate-300 truncate">
                        {formatTime(snapshot.bootedAt)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-[var(--aios-border-subtle)]">
                  <button
                    type="submit"
                    disabled={busyAction === "global_save"}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors"
                  >
                    Save Time & Space Amendment
                  </button>
                </div>
              </div>
            </form>

            {/* User Management & LLM Management */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[var(--aios-border-subtle)] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>User Management</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {snapshot.globalMemory.users.length} accounts
                  </span>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">User</th>
                      <th className="px-3 py-2.5 font-medium">Role</th>
                      <th className="px-5 py-2.5 font-medium text-right">Amendment Authority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {snapshot.globalMemory.users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.03]">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{u.name}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">{u.email}</div>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-700 dark:text-slate-300">{u.role}</td>
                        <td className="px-5 py-3 text-right">
                          <span className={u.canApproveAmendments ? "text-emerald-700 dark:text-emerald-300 font-semibold" : "text-slate-500"}>
                            {u.canApproveAmendments ? "Owner Approval" : "Propose Only"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[var(--aios-border-subtle)] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                    <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>LLM Management</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    AI Gateway Routed
                  </span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {snapshot.globalMemory.llms.map((llm) => (
                    <div key={llm.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {llm.modelId} · <span className="text-slate-600 dark:text-slate-400 font-normal">{llm.provider}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 truncate">
                          Role: {llm.role} · Route: {llm.gatewayRoute}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction === llm.id}
                        onClick={() => handleToggleLlm(llm.id)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                          llm.enabled
                            ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-800 dark:text-emerald-200"
                            : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {llm.enabled ? "Enabled" : "Disabled"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Integration (MCP) Management */}
            <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--aios-border-subtle)] flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Plug className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Integration (MCP) Management</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {snapshot.globalMemory.mcpIntegrations.filter((m) => m.enabled).length}/
                  {snapshot.globalMemory.mcpIntegrations.length} active
                </span>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-white/10">
                {snapshot.globalMemory.mcpIntegrations.map((mcp) => (
                  <div key={mcp.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {mcp.name}{" "}
                        <span className="font-mono font-normal text-slate-600 dark:text-slate-400">
                          · {mcp.transport} · {mcp.endpoint}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        Scopes: {mcp.scopes.join(", ")} ·{" "}
                        {mcp.requiresWatchdogApproval ? "Watchdog Approval Required" : "Auto-Allowed"}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction === mcp.id}
                      onClick={() => handleToggleMcp(mcp.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        mcp.enabled
                          ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-800 dark:text-emerald-200"
                          : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {mcp.enabled ? "Active" : "Paused"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Shell Capabilities & Harness Capabilities */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Terminal className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Shell Capabilities</span>
                </div>
                <ul className="divide-y divide-slate-200 dark:divide-white/10 text-xs text-slate-700 dark:text-slate-300">
                  {snapshot.globalMemory.shellCapabilities.map((cap) => (
                    <li key={cap} className="py-2">
                      {cap}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newShellCap}
                    onChange={(e) => setNewShellCap(e.target.value)}
                    placeholder="Add shell capability..."
                    className="flex-1 px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCapability("shell")}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.08] dark:bg-white/[0.08] hover:bg-slate-900/[0.12] dark:hover:bg-white/[0.14] text-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Harness Capabilities</span>
                </div>
                <ul className="divide-y divide-slate-200 dark:divide-white/10 text-xs text-slate-700 dark:text-slate-300">
                  {snapshot.globalMemory.harnessCapabilities.map((cap) => (
                    <li key={cap} className="py-2">
                      {cap}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newHarnessCap}
                    onChange={(e) => setNewHarnessCap(e.target.value)}
                    placeholder="Add harness capability..."
                    className="flex-1 px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCapability("harness")}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.08] dark:bg-white/[0.08] hover:bg-slate-900/[0.12] dark:hover:bg-white/[0.14] text-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PROFILE-DRIVEN MEMORY (WEB, DESKTOP, PROJECT, HARNESS, MOBILE SEPARATED FROM GLOBAL) */}
      {tab === "profiles" && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--aios-border-subtle)] bg-slate-100/80 dark:bg-[#0b1322]/70 p-4 space-y-2 overflow-y-auto">
            <h2 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">D1 Memory Profiles</h2>
            <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible">
              {snapshot.profiles.map((prof) => (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => setActiveProfileView(prof.id)}
                  className={`px-3 py-2.5 rounded-lg text-left transition-colors whitespace-nowrap lg:whitespace-normal shrink-0 ${
                    activeProfileView === prof.id
                      ? "bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border border-emerald-400/35"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
                  }`}
                >
                  <div className="text-xs font-semibold">{prof.name}</div>
                  <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 mt-0.5 hidden lg:block truncate">
                    {prof.defaultEntrypoint}
                  </div>
                </button>
              ))}
            </div>
          </aside>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--aios-border-subtle)] pb-4">
              <div>
                <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300">
                  Inheritance Chain: Global Memory (Prevails) → {selectedProfileObj.name}
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display mt-1">
                  {selectedProfileObj.name}
                </h2>
                <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 max-w-2xl">
                  {selectedProfileObj.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setArtifactProfile(selectedProfileObj.id);
                  setTab("artifacts");
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 whitespace-nowrap shrink-0"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Inspect Compiled Agents.md</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4">
                <div className="text-slate-600 dark:text-slate-400">Runtime Target</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-1">
                  {selectedProfileObj.runtimeTarget}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4">
                <div className="text-slate-600 dark:text-slate-400">Default Entrypoint</div>
                <div className="font-mono text-emerald-700 dark:text-emerald-300 mt-1 truncate">
                  {selectedProfileObj.defaultEntrypoint}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4">
                <div className="text-slate-600 dark:text-slate-400">Isolation Policy</div>
                <div className="text-slate-800 dark:text-slate-200 mt-1">{selectedProfileObj.overridesNote}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--aios-border-subtle)] pb-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Profile-Specific Directives & Rules ({profileSpecificRules.length})
                  </h3>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                    scope={selectedProfileObj.id}
                  </span>
                </div>
                <ul className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
                  {selectedProfileObj.activeDirectives.map((dir) => (
                    <li key={dir} className="flex items-start gap-2">
                      <GitBranch className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{dir}</span>
                    </li>
                  ))}
                </ul>
                {profileSpecificRules.length > 0 && (
                  <div className="pt-3 border-t border-[var(--aios-border-subtle)] space-y-2">
                    {profileSpecificRules.map((r) => (
                      <div key={r.id} className="text-xs">
                        <span className="font-mono text-emerald-700 dark:text-emerald-300">{r.code}</span>{" "}
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{r.title}</span>
                        <p className="text-slate-600 dark:text-slate-400 mt-0.5">{r.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-white/85 dark:bg-[#0e182a]/65 border border-[var(--aios-border-subtle)] p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--aios-border-subtle)] pb-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Inherited Global Rules (Read-Only · Prevails)
                  </h3>
                  <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                    {inheritedGlobalRules.length} inherited
                  </span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {inheritedGlobalRules.map((r) => (
                    <div key={r.id} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-emerald-700 dark:text-emerald-300 mr-1.5">{r.code}</span>
                          {r.title}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          P{r.precedence}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 mt-1">{r.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GENERATED AGENTS.MD, DESIGN.MD & D1 SQL SCHEMA */}
      {tab === "artifacts" && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 sm:p-6">
          <div className="max-w-6xl w-full mx-auto flex-1 min-h-0 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Profile:</span>
                <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] rounded-lg overflow-x-auto">
                  {ALL_PROFILES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setArtifactProfile(p)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        artifactProfile === p
                          ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                      }`}
                    >
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setArtifactKind("agentsMd")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      artifactKind === "agentsMd"
                        ? "bg-slate-900/10 dark:bg-white/12 text-white"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                    }`}
                  >
                    Agents.md
                  </button>
                  <button
                    type="button"
                    onClick={() => setArtifactKind("designMd")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      artifactKind === "designMd"
                        ? "bg-slate-900/10 dark:bg-white/12 text-white"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                    }`}
                  >
                    design.md
                  </button>
                  <button
                    type="button"
                    onClick={() => setArtifactKind("d1SchemaSql")}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      artifactKind === "d1SchemaSql"
                        ? "bg-slate-900/10 dark:bg-white/12 text-white"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                    }`}
                  >
                    D1 SQL Schema
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyArtifact}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  {copiedArtifact ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadArtifact}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download {activeArtifactFilename}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 rounded-xl bg-slate-100 dark:bg-[#07101e] border border-[var(--aios-border-subtle)] flex flex-col overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[var(--aios-border-subtle)] bg-[var(--aios-surface-shell)] flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-400">
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">{activeArtifactFilename}</span>
                <span className="tabular-nums">
                  Compiled on boot {activeCompiled.bootSequenceId} ·{" "}
                  {formatTime(activeCompiled.generatedAt)}
                </span>
              </div>
              <pre className="flex-1 min-h-0 overflow-auto p-5 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {activeArtifactText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
