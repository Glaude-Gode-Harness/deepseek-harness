import { useState } from "react";
import {
  BookOpen,
  Layers,
  Sliders,
  Database,
  Workflow,
  Code2,
  Play,
  Copy,
  Check,
  Download,
  ShieldCheck,
  Monitor,
  Bell,
  AppWindow,
  PanelLeft,
  PanelRight,
  MousePointerClick,
} from "lucide-react";
import {
  AI_OS_SHELL_SPEC_MARKDOWN,
  DEFAULT_TARGET_BY_CLASS,
  SAMPLE_DEVELOPER_MANIFESTS,
  SUBCLASSES_BY_CLASS,
  type DeveloperUIActionManifest,
  type UIActionClass,
  type UIActionSubClass,
  type UIScreenHost,
  type UIStyleSheetControls,
  type UIStyleSheetId,
  type UITargetRegion,
  type UITriggerAction,
  type UIViewportMode,
} from "../../shared/uiShellSpec";
import type { ReadinessFactorKey } from "../../shared/governanceTypes";

type SpecSection =
  | "overview"
  | "taxonomy"
  | "styles"
  | "resources"
  | "runbooks"
  | "builder";

interface DeveloperLabSpecViewProps {
  styleControls: UIStyleSheetControls;
  onStyleControlsChange: (next: UIStyleSheetControls) => void;
  onDispatchUIAction: (manifest: DeveloperUIActionManifest) => void;
}

const ALL_GATES: ReadinessFactorKey[] = [
  "goal_clarity",
  "dependency_readiness",
  "resolved_concerns",
  "validated_handoffs",
  "available_resources",
  "required_approvals",
  "active_gates",
];

const ALL_HOSTS: UIScreenHost[] = ["Desktop", "Browser Chat", "Developer Chat"];

export function DeveloperLabSpecView({
  styleControls,
  onStyleControlsChange,
  onDispatchUIAction,
}: DeveloperLabSpecViewProps) {
  const [section, setSection] = useState<SpecSection>("overview");
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  // Live Developer UI Action Builder state
  const [draft, setDraft] = useState<DeveloperUIActionManifest>(() => ({
    ...SAMPLE_DEVELOPER_MANIFESTS[3],
    styleSheetControls: { ...styleControls },
  }));
  const [skillsText, setSkillsText] = useState(
    SAMPLE_DEVELOPER_MANIFESTS[3].runbooks.skills.join(", ")
  );
  const [stepsText, setStepsText] = useState(
    SAMPLE_DEVELOPER_MANIFESTS[3].runbooks.steps.join("\n")
  );
  const [actionsText, setActionsText] = useState(
    SAMPLE_DEVELOPER_MANIFESTS[3].runbooks.actions.join(", ")
  );
  const [rewardsText, setRewardsText] = useState(
    SAMPLE_DEVELOPER_MANIFESTS[3].runbooks.rewards.join("\n")
  );
  const [sourcesText, setSourcesText] = useState(
    SAMPLE_DEVELOPER_MANIFESTS[3].data.sources.join(", ")
  );

  const loadPreset = (preset: DeveloperUIActionManifest) => {
    setDraft({
      ...preset,
      styleSheetControls: { ...preset.styleSheetControls },
    });
    setSkillsText(preset.runbooks.skills.join(", "));
    setStepsText(preset.runbooks.steps.join("\n"));
    setActionsText(preset.runbooks.actions.join(", "));
    setRewardsText(preset.runbooks.rewards.join("\n"));
    setSourcesText(preset.data.sources.join(", "));
  };

  const assembledManifest: DeveloperUIActionManifest = {
    ...draft,
    data: {
      ...draft.data,
      sources: sourcesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    },
    runbooks: {
      ...draft.runbooks,
      skills: skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      steps: stepsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      actions: actionsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      rewards: rewardsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    },
  };

  const handleCopySpec = async () => {
    try {
      await navigator.clipboard.writeText(AI_OS_SHELL_SPEC_MARKDOWN);
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 1800);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const handleDownloadSpec = () => {
    const blob = new Blob([AI_OS_SHELL_SPEC_MARKDOWN], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "AI_OS_UI_SHELL_DEVELOPER_SPEC.md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(assembledManifest, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Ignore
    }
  };

  const navItems: { id: SpecSection; label: string; icon: typeof BookOpen }[] = [
    { id: "overview", label: "Overview & Governance", icon: ShieldCheck },
    { id: "taxonomy", label: "Classes, Mode & Targets", icon: Layers },
    { id: "styles", label: "Style Sheet Controls", icon: Sliders },
    { id: "resources", label: "Resources, Screens & Data", icon: Database },
    { id: "runbooks", label: "Runbooks Engine", icon: Workflow },
    { id: "builder", label: "Live Action Builder", icon: Code2 },
  ];

  const handleClassChange = (nextClass: UIActionClass) => {
    const nextSub = SUBCLASSES_BY_CLASS[nextClass][0];
    const nextTarget = DEFAULT_TARGET_BY_CLASS[nextClass];
    setDraft((prev) => ({
      ...prev,
      uiClass: nextClass,
      subClass: nextSub,
      target: nextTarget,
      screens: {
        ...prev.screens,
        artifactType:
          nextClass === "App"
            ? "canvas_app"
            : nextClass === "Notifications"
              ? "notification_card"
              : "drawer_menu",
      },
    }));
  };

  const toggleHost = (host: UIScreenHost) => {
    setDraft((prev) => {
      const exists = prev.screens.hosts.includes(host);
      const nextHosts = exists
        ? prev.screens.hosts.filter((h) => h !== host)
        : [...prev.screens.hosts, host];
      return {
        ...prev,
        screens: {
          ...prev.screens,
          hosts: nextHosts.length > 0 ? nextHosts : [host],
        },
      };
    });
  };

  const toggleGate = (gate: ReadinessFactorKey) => {
    setDraft((prev) => {
      const exists = prev.runbooks.gates.includes(gate);
      return {
        ...prev,
        runbooks: {
          ...prev.runbooks,
          gates: exists
            ? prev.runbooks.gates.filter((g) => g !== gate)
            : [...prev.runbooks.gates, gate],
        },
      };
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
      {/* Left Spec Navigation Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--aios-border-subtle)] bg-slate-100/80 dark:bg-[#0b1322]/78 p-3 sm:p-4 flex flex-col gap-3 overflow-y-auto">
        <div>
          <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
            Developer Spec · v1.0
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-display mt-0.5">
            AI OS Menu & Window System
          </h2>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 text-left ${
                  active
                    ? "bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border border-emerald-400/35"
                    : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto pt-3 border-t border-[var(--aios-border-subtle)] space-y-2">
          <button
            type="button"
            onClick={handleCopySpec}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 transition-colors"
          >
            {copiedSpec ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied Markdown Spec</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Full Spec (.md)</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadSpec}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-800 dark:text-emerald-200 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Spec (.md)</span>
          </button>
        </div>
      </aside>

      {/* Main Spec Content Area */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-7">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* SECTION 1: OVERVIEW & GOVERNANCE */}
          {section === "overview" && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300">
                    docs/AI_OS_UI_SHELL_DEVELOPER_SPEC.md
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight mt-1">
                    Declarative OS Shell & Plugin Window Framework
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 mt-1.5 max-w-3xl leading-relaxed">
                    Every Menu, Notification, and App in AI OS loads through a single validated
                    manifest contract—combining desktop OS window rules with plugin-driven actions
                    so users and developers can compose and launch governed applications on the fly.
                  </p>
                </div>
                <div className="flex items-center gap-2 lg:hidden">
                  <button
                    type="button"
                    onClick={handleCopySpec}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200"
                  >
                    {copiedSpec ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy Spec</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSpec}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              {/* Shell Surface Matrix Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                      <PanelLeft className="w-4 h-4" />
                      Left-Side Admin Overlay
                    </div>
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400">Settings Gear</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Triggered by the bottom-left <strong>Settings Gear</strong> icon. Anchors to{" "}
                    <code className="text-emerald-700 dark:text-emerald-300">Target: Left Side</code> for Style Sheet
                    Controls, Owner Pricing & Governance, System Config, Shell Spec, and Developer
                    Lab access.
                  </p>
                  <button
                    type="button"
                    onClick={() => onDispatchUIAction(SAMPLE_DEVELOPER_MANIFESTS[0])}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 pt-1"
                  >
                    <Play className="w-3 h-3" /> Test Left Admin Overlay
                  </button>
                </div>

                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                      <PanelRight className="w-4 h-4" />
                      Right-Side User Menu
                    </div>
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400">Hamburger Icon</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Triggered by the bottom-right <strong>Hamburger</strong> icon next to the
                    profile. Anchors to <code className="text-emerald-700 dark:text-emerald-300">Target: Right Side</code>{" "}
                    for Marketplace & Velocity, Workspace Apps, Voice Personalization, DISC Profile,
                    and Account actions.
                  </p>
                  <button
                    type="button"
                    onClick={() => onDispatchUIAction(SAMPLE_DEVELOPER_MANIFESTS[1])}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 pt-1"
                  >
                    <Play className="w-3 h-3" /> Test Right User Menu
                  </button>
                </div>

                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                      <AppWindow className="w-4 h-4" />
                      Full-Screen App Canvas
                    </div>
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400">Class: App · Center</span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Applications open <strong>full-screen inside the Canvas</strong> above the
                    persistent AI OS Voice footer—rendering either live HTML or a governed
                    structured input/output runbook console.
                  </p>
                  <button
                    type="button"
                    onClick={() => onDispatchUIAction(SAMPLE_DEVELOPER_MANIFESTS[3])}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 pt-1"
                  >
                    <Play className="w-3 h-3" /> Launch Full-Screen App Sample
                  </button>
                </div>

                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs">
                      <Bell className="w-4 h-4" />
                      Compact Notification Canvas
                    </div>
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400">
                      Class: Notifications · Center
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Alerts and single-action UI components (like 24-hour Boost explicit consent or
                    Runbook gate approvals) open in a <strong>focused compact canvas</strong>{" "}
                    without replacing the desktop workspace.
                  </p>
                  <button
                    type="button"
                    onClick={() => onDispatchUIAction(SAMPLE_DEVELOPER_MANIFESTS[2])}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 pt-1"
                  >
                    <Play className="w-3 h-3" /> Spawn Compact Notification Sample
                  </button>
                </div>
              </div>

              {/* Governance Reconciliation */}
              <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-emerald-400/25 p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Reconciled Governance Boundaries
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
                  <div className="p-3 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-[var(--aios-border-subtle)]">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      1. Never Sell to Fix Planning
                    </div>
                    UI Actions cannot bypass Readiness Gates or pitch upgrades when planning
                    concerns are unresolved. Velocity is earned through preparation.
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-[var(--aios-border-subtle)]">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      2. Single-Action Boost Consent
                    </div>
                    24-hour Boosts render inside a compact Notification canvas with exact expiration
                    timestamp, zero automatic billing, and explicit user approval.
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-[var(--aios-border-subtle)]">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      3. Consumer vs. Developer Boundary
                    </div>
                    Consumers discover, activate, and launch Apps; packaging and submitting plugins
                    to Marketplace distribution requires Developer Intelligence enrollment.
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900/[0.03] dark:bg-white/[0.03] border border-[var(--aios-border-subtle)]">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      4. Backend Entitlement Parity
                    </div>
                    Every UI Action shares the same server-side entitlement check across Voice,
                    Chat, Browser Chat, and Desktop triggers.
                  </div>
                </div>
              </div>
            </>
          )}

          {/* SECTION 2: TAXONOMY */}
          {section === "taxonomy" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display">
                  Developer UI Actions Taxonomy
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Exact declarative axes developers declare when registering a new AI OS surface.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(["App", "Notifications", "Menus"] as UIActionClass[]).map((cls) => (
                  <div
                    key={cls}
                    className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">{cls}</span>
                      <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400">
                        Default: {DEFAULT_TARGET_BY_CLASS[cls]}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Sub Classes</div>
                      <div className="flex flex-wrap gap-1.5">
                        {SUBCLASSES_BY_CLASS[cls].map((sub) => (
                          <span
                            key={sub}
                            className="px-2 py-1 rounded-lg bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] font-mono text-[11px] text-slate-800 dark:text-slate-200"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Monitor className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Mode
                  </div>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Desktop:</strong> Full-screen App canvas,
                      compact Notification center card, side Admin/User drawers, floating Hover menu.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Mobile:</strong> Responsive phone frame
                      canvas, full-width edge sheets, tightened action ceiling.
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Target Regions
                  </div>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                    <li>
                      <strong className="text-emerald-700 dark:text-emerald-300">Center:</strong> Full-screen Apps &
                      compact Notifications
                    </li>
                    <li>
                      <strong className="text-emerald-700 dark:text-emerald-300">Left Side:</strong> Admin Overlay Drawer
                    </li>
                    <li>
                      <strong className="text-emerald-700 dark:text-emerald-300">Right Side:</strong> User Menu Drawer
                    </li>
                    <li>
                      <strong className="text-emerald-700 dark:text-emerald-300">Hover:</strong> Contextual right-click /
                      hover inspectors
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <MousePointerClick className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    Action Triggers
                  </div>
                  <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Left Click:</strong> Primary launch, drawer
                      toggle, or single-action execution.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Right Click:</strong> Contextual Hover
                      menu on Desktop icons & workspace artifacts (try right-clicking Developer or
                      Apps on the desktop).
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: STYLE SHEET CONTROLS */}
          {section === "styles" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display">
                  Style Sheet Controls (Live Shell Ergonomics)
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Adjusting these controls updates the live AI OS Desktop drawers and Canvas
                  immediately—also accessible anytime from the bottom-left Settings Gear.
                </p>
              </div>

              <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                      Style Sheet
                    </label>
                    <select
                      value={styleControls.styleSheet}
                      onChange={(e) =>
                        onStyleControlsChange({
                          ...styleControls,
                          styleSheet: e.target.value as UIStyleSheetId,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-400"
                    >
                      <option className="bg-[var(--aios-surface-elevated)]" value="aios-opaque-glass">
                        aios-opaque-glass (Default Navy-Slate Glass)
                      </option>
                      <option className="bg-[var(--aios-surface-elevated)]" value="aios-high-contrast">
                        aios-high-contrast (High-Legibility Emerald Frame)
                      </option>
                      <option className="bg-[var(--aios-surface-elevated)]" value="aios-compact-ops">
                        aios-compact-ops (Dense Operator Console)
                      </option>
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Max Actions Per Screen (0–100)
                      </span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {styleControls.maxActionsPerScreen}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={styleControls.maxActionsPerScreen}
                      onChange={(e) =>
                        onStyleControlsChange({
                          ...styleControls,
                          maxActionsPerScreen: Number(e.target.value),
                        })
                      }
                      className="w-full h-1.5 bg-slate-900/12 dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                    />
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Excess actions automatically fold into an expandable overflow drawer.
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Verbosity (0–10)</span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {styleControls.verbosity}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      value={styleControls.verbosity}
                      onChange={(e) =>
                        onStyleControlsChange({
                          ...styleControls,
                          verbosity: Number(e.target.value),
                        })
                      }
                      className="w-full h-1.5 bg-slate-900/12 dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                    />
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      0–3 Minimal · 4–7 Balanced · 8–10 Diagnostic schemas & runbook gate IDs.
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">White Space (0–10)</span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {styleControls.whiteSpace}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      value={styleControls.whiteSpace}
                      onChange={(e) =>
                        onStyleControlsChange({
                          ...styleControls,
                          whiteSpace: Number(e.target.value),
                        })
                      }
                      className="w-full h-1.5 bg-slate-900/12 dark:bg-white/15 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                    />
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                      Scales container padding and vertical spacing density across menus & cards.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: RESOURCES, SCREENS & DATA */}
          {section === "resources" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display">
                  Resources, Screens & Structured Data Contracts
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Every surface binds to explicit persistence scopes, multi-host screen targets, and
                  typed data contracts.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-300">Resources</h3>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Storage:</strong>{" "}
                      <code>workspace_local</code>, <code>governed_records</code>, or{" "}
                      <code>ephemeral_session</code>. Records are preserved even after a 24h Boost
                      expires.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Publishing:</strong>{" "}
                      <code>private_draft</code> → <code>team_internal</code> →{" "}
                      <code>marketplace_review</code> → <code>marketplace_public</code>.
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    Screens (Artifacts + Structured Data)
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Desktop:</strong> Full-screen App Canvas,
                      Compact Notification Canvas, Left Admin Drawer, Right User Drawer.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Browser Chat:</strong> Developer + Browser
                      pane with execution trajectory and live HTML sandbox.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Developer Chat:</strong> Planner + Canvas
                      slides, one-pagers, and manifest specs.
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-2.5">
                  <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-300">Data Contracts</h3>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Sources:</strong> Knowledge Graph,
                      Workspace Records, Approved Connectors.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Structured Inputs:</strong> Validated typed
                      parameters required before executing any skill.
                    </li>
                    <li>
                      <strong className="text-slate-900 dark:text-slate-100">Structured Outputs:</strong> Typed
                      deliverables persisted to workspace records.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: RUNBOOKS */}
          {section === "runbooks" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display">
                  Runbooks · Governed Execution Pipeline
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Runbooks connect UI surfaces to governed intelligence and earned Velocity without
                  ever bypassing planning readiness.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {[
                  {
                    step: "01",
                    title: "Skills",
                    body: "Reusable intelligence or tool handlers (e.g., advisor.create_plan, governance.trial.consent).",
                  },
                  {
                    step: "02",
                    title: "Steps",
                    body: "Ordered deterministic execution stages surfaced live in Trajectory traces.",
                  },
                  {
                    step: "03",
                    title: "Gates",
                    body: "Readiness factors (goal clarity, resolved concerns, approvals) verified before scaling.",
                  },
                  {
                    step: "04",
                    title: "Actions",
                    body: "Concrete UI Shell dispatches or governed backend tool invocations.",
                  },
                  {
                    step: "05",
                    title: "Rewards",
                    body: "Earned execution stage progression, unlocked parallel concurrency, and saved artifacts.",
                  },
                ].map((stage) => (
                  <div
                    key={stage.step}
                    className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-4 space-y-2"
                  >
                    <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                      {stage.step}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{stage.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{stage.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 6: LIVE ACTION BUILDER & JSON */}
          {section === "builder" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display">
                    Live Developer UI Action Builder
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Define an App, Notification, or Menu on the fly and dispatch it live onto the AI
                    OS Desktop Shell.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onDispatchUIAction(assembledManifest)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  Dispatch Live on Desktop Shell
                </button>
              </div>

              {/* Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold">Load Preset:</span>
                {SAMPLE_DEVELOPER_MANIFESTS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => loadPreset(preset)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      draft.id === preset.id
                        ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-800 dark:text-emerald-200"
                        : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08]"
                    }`}
                  >
                    {preset.uiClass}: {preset.title}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                {/* Form Controls */}
                <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        value={draft.title}
                        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-400"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Summary
                      </label>
                      <textarea
                        rows={2}
                        value={draft.summary}
                        onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-400 resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Class
                      </label>
                      <select
                        value={draft.uiClass}
                        onChange={(e) => handleClassChange(e.target.value as UIActionClass)}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                      >
                        <option className="bg-[var(--aios-surface-elevated)]" value="App">
                          App (Full-Screen Canvas)
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="Notifications">
                          Notifications (Compact Canvas)
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="Menus">
                          Menus (Left/Right Drawer or Hover)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Sub Class
                      </label>
                      <select
                        value={draft.subClass}
                        onChange={(e) =>
                          setDraft({ ...draft, subClass: e.target.value as UIActionSubClass })
                        }
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                      >
                        {SUBCLASSES_BY_CLASS[draft.uiClass].map((sc) => (
                          <option key={sc} className="bg-[var(--aios-surface-elevated)]" value={sc}>
                            {sc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Target
                      </label>
                      <select
                        value={draft.target}
                        onChange={(e) =>
                          setDraft({ ...draft, target: e.target.value as UITargetRegion })
                        }
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                      >
                        <option className="bg-[var(--aios-surface-elevated)]" value="Center">
                          Center
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="Left Side">
                          Left Side
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="Right Side">
                          Right Side
                        </option>
                        <option className="bg-[var(--aios-surface-elevated)]" value="Hover">
                          Hover
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Mode & Trigger Action
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={draft.mode}
                          onChange={(e) =>
                            setDraft({ ...draft, mode: e.target.value as UIViewportMode })
                          }
                          className="px-2 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                        >
                          <option className="bg-[var(--aios-surface-elevated)]" value="Desktop">
                            Desktop
                          </option>
                          <option className="bg-[var(--aios-surface-elevated)]" value="Mobile">
                            Mobile
                          </option>
                        </select>
                        <select
                          value={draft.action}
                          onChange={(e) =>
                            setDraft({ ...draft, action: e.target.value as UITriggerAction })
                          }
                          className="px-2 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                        >
                          <option className="bg-[var(--aios-surface-elevated)]" value="Left Click">
                            Left Click
                          </option>
                          <option className="bg-[var(--aios-surface-elevated)]" value="Right Click">
                            Right Click
                          </option>
                        </select>
                      </div>
                    </div>

                    {draft.uiClass === "Notifications" && (
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Primary Single-Action Button Label
                        </label>
                        <input
                          type="text"
                          value={draft.primaryActionLabel || ""}
                          onChange={(e) =>
                            setDraft({ ...draft, primaryActionLabel: e.target.value })
                          }
                          placeholder="e.g., Approve & Activate"
                          className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                    )}

                    {/* Screens Host Multi-Select */}
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Screens (Artifacts + Structured Data Hosts)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {ALL_HOSTS.map((host) => {
                          const active = draft.screens.hosts.includes(host);
                          return (
                            <button
                              key={host}
                              type="button"
                              onClick={() => toggleHost(host)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                                active
                                  ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-800 dark:text-emerald-200"
                                  : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              {host}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Data Sources & Runbook Skills */}
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Data Sources (comma separated)
                      </label>
                      <input
                        type="text"
                        value={sourcesText}
                        onChange={(e) => setSourcesText(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Runbook Skills (comma separated)
                      </label>
                      <input
                        type="text"
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Runbook Readiness Gates
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_GATES.map((gate) => {
                          const active = draft.runbooks.gates.includes(gate);
                          return (
                            <button
                              key={gate}
                              type="button"
                              onClick={() => toggleGate(gate)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-mono border transition-colors ${
                                active
                                  ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-800 dark:text-emerald-200"
                                  : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-600 dark:text-slate-400"
                              }`}
                            >
                              {gate}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Runbook Steps (one per line)
                      </label>
                      <textarea
                        rows={3}
                        value={stepsText}
                        onChange={(e) => setStepsText(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100 resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Runbook Actions (comma separated)
                      </label>
                      <input
                        type="text"
                        value={actionsText}
                        onChange={(e) => setActionsText(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Runbook Rewards (one per line)
                      </label>
                      <input
                        type="text"
                        value={rewardsText}
                        onChange={(e) => setRewardsText(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Live JSON Manifest Preview */}
                <div className="rounded-2xl bg-slate-100 dark:bg-[#07101e] border border-[var(--aios-border-subtle)] flex flex-col overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--aios-border-subtle)] flex items-center justify-between bg-[var(--aios-surface-shell)]">
                    <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                      DeveloperUIActionManifest.json
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {copiedJson ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy JSON
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="flex-1 p-4 text-[11px] font-mono text-slate-800 dark:text-slate-200 overflow-auto leading-relaxed">
                    {JSON.stringify(assembledManifest, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
