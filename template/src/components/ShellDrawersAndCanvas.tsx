import { useState } from "react";
import { motion } from "motion/react";
import {
  X,
  Settings,
  Sliders,
  Monitor,
  Smartphone,
  BookOpen,
  Terminal,
  ShieldCheck,
  Target,
  Bell,
  AppWindow,
  Store,
  Grid,
  Eye,
  Volume2,
  Activity,
  LogIn,
  UserPlus,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Info,
  Play,
  Database,
  Layers,
  Award,
  RotateCcw,
  Sparkles,
  ExternalLink,
  Sun,
  Moon,
  Palette,
  Flag,
} from "lucide-react";
import {
  DEFAULT_STYLE_SHEET_CONTROLS,
  SAMPLE_DEVELOPER_MANIFESTS,
  type DeveloperUIActionManifest,
  type UIStyleSheetControls,
  type UIStyleSheetId,
  type UIViewportMode,
} from "../../shared/uiShellSpec";
import type { ColorSchemeMode } from "../../shared/uiShellTokens";

export function getSurfaceClasses(styleSheet: UIStyleSheetId): string {
  if (styleSheet === "aios-high-contrast") {
    return "aios-shell-surface border-[var(--aios-border-strong)]";
  }
  if (styleSheet === "aios-compact-ops") {
    return "aios-shell-surface border-[var(--aios-border-subtle)]";
  }
  return "aios-shell-surface border-[var(--aios-border-subtle)]";
}

function getDrawerPadding(whiteSpace: number): string {
  if (whiteSpace <= 3) return "p-3.5";
  if (whiteSpace >= 8) return "p-6";
  return "p-5";
}

function getStackGap(whiteSpace: number): string {
  if (whiteSpace <= 3) return "space-y-2";
  if (whiteSpace >= 8) return "space-y-4";
  return "space-y-3";
}

function getVerbosityLabel(v: number): string {
  if (v <= 3) return "Minimal";
  if (v <= 7) return "Balanced";
  return "Diagnostic";
}

// ============================================================================
// 1. LEFT-SIDE ADMIN OVERLAY DRAWER (Triggered by bottom-left Settings gear)
// ============================================================================

interface AdminLeftDrawerProps {
  colorScheme: ColorSchemeMode;
  styleControls: UIStyleSheetControls;
  viewportMode: UIViewportMode;
  onToggleColorScheme: () => void;
  onStyleControlsChange: (next: UIStyleSheetControls) => void;
  onViewportModeChange: (mode: UIViewportMode) => void;
  onOpenDesignSettings: () => void;
  onOpenRallyStage: () => void;
  onOpenShellSpec: () => void;
  onOpenDeveloperLab: () => void;
  onOpenGovernanceOwner: () => void;
  onOpenSystemConfig: () => void;
  onDispatchManifest: (manifest: DeveloperUIActionManifest) => void;
  onClose: () => void;
}

export function AdminLeftDrawer({
  colorScheme,
  styleControls,
  viewportMode,
  onToggleColorScheme,
  onStyleControlsChange,
  onViewportModeChange,
  onOpenDesignSettings,
  onOpenRallyStage,
  onOpenShellSpec,
  onOpenDeveloperLab,
  onOpenGovernanceOwner,
  onOpenSystemConfig,
  onDispatchManifest,
  onClose,
}: AdminLeftDrawerProps) {
  const [showOverflow, setShowOverflow] = useState(false);
  const surfaceClass = getSurfaceClasses(styleControls.styleSheet);
  const padClass = getDrawerPadding(styleControls.whiteSpace);
  const gapClass = getStackGap(styleControls.whiteSpace);

  const adminActions = [
    {
      id: "design_settings",
      title: "Design Settings & UI Shell Tokens",
      desc: "Customize Light/Dark themes, accent palette, glass tokens, and W3C JSON export",
      icon: Palette,
      accent: true,
      onClick: () => {
        onClose();
        onOpenDesignSettings();
      },
    },
    {
      id: "rally_stage",
      title: "Rally Stage Runbook",
      desc: "Gated runbook stage, orthographic route, pace notes & steward ledger",
      icon: Flag,
      accent: false,
      onClick: () => {
        onClose();
        onOpenRallyStage();
      },
    },
    {
      id: "spec",
      title: "UI Shell Spec & Action Builder",
      desc: "Inspect menu/window docs, governance rules, and dispatch custom UI Actions",
      icon: BookOpen,
      accent: false,
      onClick: () => {
        onClose();
        onOpenShellSpec();
      },
    },
    {
      id: "devlab",
      title: "Developer Lab",
      desc: "Projects, Planner + Canvas, and Developer + Browser workspace",
      icon: Terminal,
      accent: false,
      onClick: () => {
        onClose();
        onOpenDeveloperLab();
      },
    },
    {
      id: "owner",
      title: "Owner Pricing & Governance",
      desc: "Configure subscription pricing, developer approvals, and audit ledger",
      icon: ShieldCheck,
      accent: false,
      onClick: () => {
        onClose();
        onOpenGovernanceOwner();
      },
    },
    {
      id: "sysconfig",
      title: "System Configuration",
      desc: "Agent identity, session intent, and desired outcomes",
      icon: Target,
      accent: false,
      onClick: () => {
        onClose();
        onOpenSystemConfig();
      },
    },
    {
      id: "demo-app",
      title: "Launch Full-Screen Canvas App",
      desc: "Preview a developer-defined App manifest (Class: App · Center)",
      icon: AppWindow,
      accent: false,
      onClick: () => {
        onClose();
        onDispatchManifest(SAMPLE_DEVELOPER_MANIFESTS[3]);
      },
    },
    {
      id: "demo-notif",
      title: "Test Compact Notification Canvas",
      desc: "Preview a single-action Boost consent alert (Class: Notifications · Center)",
      icon: Bell,
      accent: false,
      onClick: () => {
        onClose();
        onDispatchManifest(SAMPLE_DEVELOPER_MANIFESTS[2]);
      },
    },
  ];

  const effectiveCap = Math.max(1, Math.min(adminActions.length, styleControls.maxActionsPerScreen));
  const visibleActions = adminActions.slice(0, effectiveCap);
  const overflowActions = adminActions.slice(effectiveCap);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bottom-24 z-40 backdrop-blur-[2px]"
        style={{ backgroundColor: "var(--aios-backdrop-scrim)" }}
      />
      <motion.aside
        initial={{ x: "-100%" }}
        animate={{ x: 0 }}
        exit={{ x: "-100%" }}
        transition={{ type: "spring", stiffness: 360, damping: 36 }}
        aria-label="Left Side Admin Overlay Menu"
        className={`fixed top-0 bottom-24 left-0 z-50 ${
          viewportMode === "Mobile" ? "w-full max-w-md" : "w-full sm:w-[400px]"
        } border-r shadow-2xl flex flex-col ${surfaceClass}`}
      >
        {/* Header */}
        <div
          className={`${padClass} border-b border-[var(--aios-border-subtle)] flex items-center justify-between gap-3 shrink-0`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--aios-accent-soft)",
                borderColor: "var(--aios-accent-border)",
                color: "var(--aios-accent)",
              }}
            >
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--aios-text-primary)] font-display tracking-tight truncate">
                Admin Overlay
              </h2>
              {styleControls.verbosity >= 4 && (
                <p className="text-[11px] text-[var(--aios-text-muted)] truncate">
                  Menus · admin_left_drawer · Left Side
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Overlay"
            className="p-2 rounded-lg text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className={`flex-1 min-h-0 overflow-y-auto ${padClass} ${gapClass}`}>
          {/* Quick Light / Dark & Shell Mode Row */}
          <div className="rounded-xl aios-subtle-surface border p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--aios-text-primary)]">
                Color Scheme & Shell Mode
              </span>
              <button
                type="button"
                onClick={onToggleColorScheme}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)] transition-colors"
              >
                {colorScheme === "dark" ? (
                  <>
                    <Sun className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
                    Light Mode
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
                    Dark Mode
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onViewportModeChange("Desktop")}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  viewportMode === "Desktop"
                    ? "border-[var(--aios-accent-border)] bg-[var(--aios-accent-soft)] text-[var(--aios-text-primary)]"
                    : "border-[var(--aios-border-subtle)] text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => onViewportModeChange("Mobile")}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  viewportMode === "Mobile"
                    ? "border-[var(--aios-accent-border)] bg-[var(--aios-accent-soft)] text-[var(--aios-text-primary)]"
                    : "border-[var(--aios-border-subtle)] text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)]"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                Mobile
              </button>
            </div>
          </div>

          {/* Style Sheet Controls */}
          <div className="rounded-xl aios-subtle-surface border p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
                <span className="text-xs font-bold text-[var(--aios-text-primary)]">
                  Style Sheet Controls
                </span>
              </div>
              <button
                type="button"
                onClick={() => onStyleControlsChange(DEFAULT_STYLE_SHEET_CONTROLS)}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)] transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--aios-text-muted)] mb-1">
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
                className="w-full px-3 py-2 text-xs font-medium bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] rounded-lg text-[var(--aios-text-primary)] focus:outline-none focus:border-[var(--aios-accent)]"
              >
                <option value="aios-opaque-glass">AI OS Opaque Glass (Default)</option>
                <option value="aios-high-contrast">AI OS High Contrast</option>
                <option value="aios-compact-ops">AI OS Compact Ops</option>
              </select>
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[var(--aios-text-secondary)]">Verbosity (0–10)</span>
                  <span
                    className="font-mono tabular-nums"
                    style={{ color: "var(--aios-accent)" }}
                  >
                    {styleControls.verbosity} · {getVerbosityLabel(styleControls.verbosity)}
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
                  className="w-full h-1.5 rounded-lg cursor-pointer accent-[var(--aios-accent)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[var(--aios-text-secondary)]">White Space (0–10)</span>
                  <span
                    className="font-mono tabular-nums"
                    style={{ color: "var(--aios-accent)" }}
                  >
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
                  className="w-full h-1.5 rounded-lg cursor-pointer accent-[var(--aios-accent)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-[var(--aios-text-secondary)]">
                    Max Actions Per Screen (0–100)
                  </span>
                  <span
                    className="font-mono tabular-nums"
                    style={{ color: "var(--aios-accent)" }}
                  >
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
                  className="w-full h-1.5 rounded-lg cursor-pointer accent-[var(--aios-accent)]"
                />
              </div>
            </div>
          </div>

          {/* Admin Actions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-semibold text-[var(--aios-text-muted)]">
                Platform & Shell Controls
              </span>
              {styleControls.verbosity >= 8 && (
                <span className="text-[10px] font-mono text-[var(--aios-text-muted)]">
                  {visibleActions.length}/{adminActions.length} shown
                </span>
              )}
            </div>

            {visibleActions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`w-full text-left rounded-xl border transition-all flex items-start gap-3 ${
                    styleControls.whiteSpace <= 3 ? "p-2.5" : "p-3.5"
                  } ${
                    item.accent
                      ? "bg-[var(--aios-accent-soft)] border-[var(--aios-accent-border)]"
                      : "aios-subtle-surface hover:bg-[var(--aios-surface-hover)]"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      item.accent
                        ? "bg-[var(--aios-accent-soft)]"
                        : "bg-[var(--aios-surface-hover)] text-[var(--aios-text-secondary)]"
                    }`}
                    style={{ color: item.accent ? "var(--aios-accent)" : undefined }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--aios-text-primary)]">
                      {item.title}
                    </div>
                    {styleControls.verbosity >= 4 && (
                      <p className="text-[11px] text-[var(--aios-text-muted)] mt-0.5 leading-snug">
                        {item.desc}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}

            {overflowActions.length > 0 && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowOverflow((prev) => !prev)}
                  className="w-full py-2 px-3 rounded-lg aios-subtle-surface hover:bg-[var(--aios-surface-hover)] border text-xs font-semibold text-[var(--aios-text-secondary)] flex items-center justify-between"
                >
                  <span>More Admin Actions ({overflowActions.length})</span>
                  {showOverflow ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                {showOverflow && (
                  <div className="mt-2 space-y-2">
                    {overflowActions.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.onClick}
                          className="w-full text-left p-3 rounded-xl aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] flex items-center gap-3"
                        >
                          <Icon className="w-4 h-4 text-[var(--aios-text-secondary)] shrink-0" />
                          <span className="text-xs font-semibold text-[var(--aios-text-primary)]">
                            {item.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.aside>
    </>
  );
}

// ============================================================================
// 2. RIGHT-SIDE USER OVERLAY DRAWER (Triggered by bottom-right Hamburger icon)
// ============================================================================

interface UserRightDrawerProps {
  userName: string;
  currentMode: string;
  colorScheme: ColorSchemeMode;
  currentProductName: string;
  styleControls: UIStyleSheetControls;
  viewportMode: UIViewportMode;
  onToggleColorScheme: () => void;
  onOpenDesignSettings: () => void;
  onOpenRallyStage: () => void;
  onOpenMarketplace: () => void;
  onOpenVoiceSettings: () => void;
  onOpenDISCSettings: () => void;
  onOpenDeveloperLab: () => void;
  onToggleVisual: () => void;
  onToggleApps: () => void;
  onClose: () => void;
}

export function UserRightDrawer({
  userName,
  currentMode,
  colorScheme,
  currentProductName,
  styleControls,
  viewportMode,
  onToggleColorScheme,
  onOpenDesignSettings,
  onOpenRallyStage,
  onOpenMarketplace,
  onOpenVoiceSettings,
  onOpenDISCSettings,
  onOpenDeveloperLab,
  onToggleVisual,
  onToggleApps,
  onClose,
}: UserRightDrawerProps) {
  const [showOverflow, setShowOverflow] = useState(false);
  const surfaceClass = getSurfaceClasses(styleControls.styleSheet);
  const padClass = getDrawerPadding(styleControls.whiteSpace);
  const gapClass = getStackGap(styleControls.whiteSpace);

  const userActions = [
    {
      id: "marketplace",
      title: "Product Marketplace & Velocity",
      desc: `${currentProductName} · Readiness graph, 24h Boosts & SDK`,
      icon: Store,
      highlighted: true,
      onClick: () => {
        onClose();
        onOpenMarketplace();
      },
    },
    {
      id: "design_settings",
      title: "Design Settings & Theme",
      desc: `${colorScheme === "light" ? "Light" : "Dark"} mode · Customize UI Shell tokens`,
      icon: Palette,
      highlighted: currentMode === "design_settings",
      onClick: () => {
        onClose();
        onOpenDesignSettings();
      },
    },
    {
      id: "rally_stage",
      title: "Rally Stage Runbook",
      desc: "Five-sector gated runbook, orthographic route & roadbook pace notes",
      icon: Flag,
      highlighted: currentMode === "rally_stage",
      onClick: () => {
        onClose();
        onOpenRallyStage();
      },
    },
    {
      id: "apps",
      title: "Workspace Apps",
      desc: "Open productivity suite in Canvas",
      icon: Grid,
      highlighted: currentMode === "apps",
      onClick: () => {
        onClose();
        onToggleApps();
      },
    },
    {
      id: "visual",
      title: "Visual Mode",
      desc: "Toggle desktop visual guide overlay",
      icon: Eye,
      highlighted: currentMode === "visual",
      onClick: () => {
        onClose();
        onToggleVisual();
      },
    },
    {
      id: "voice",
      title: "Voice Personalization",
      desc: "Select preferred Gemini system voice",
      icon: Volume2,
      highlighted: currentMode === "voice_settings",
      onClick: () => {
        onClose();
        onOpenVoiceSettings();
      },
    },
    {
      id: "disc",
      title: "DISC Profile",
      desc: "Tune behavioral communication traits",
      icon: Activity,
      highlighted: currentMode === "disc_settings",
      onClick: () => {
        onClose();
        onOpenDISCSettings();
      },
    },
    {
      id: "devlab",
      title: "Developer Lab",
      desc: "Open projects, planner canvas & live browser",
      icon: Terminal,
      highlighted: currentMode === "developer_lab",
      onClick: () => {
        onClose();
        onOpenDeveloperLab();
      },
    },
  ];

  const effectiveCap = Math.max(1, Math.min(userActions.length, styleControls.maxActionsPerScreen));
  const visibleActions = userActions.slice(0, effectiveCap);
  const overflowActions = userActions.slice(effectiveCap);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bottom-24 z-40 backdrop-blur-[2px]"
        style={{ backgroundColor: "var(--aios-backdrop-scrim)" }}
      />
      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 360, damping: 36 }}
        aria-label="Right Side User Menu"
        className={`fixed top-0 bottom-24 right-0 z-50 ${
          viewportMode === "Mobile" ? "w-full max-w-md" : "w-full sm:w-[370px]"
        } border-l shadow-2xl flex flex-col ${surfaceClass}`}
      >
        {/* Header */}
        <div
          className={`${padClass} border-b border-[var(--aios-border-subtle)] flex items-center justify-between gap-3 shrink-0`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center text-sm font-bold shrink-0"
              style={{
                backgroundColor: "var(--aios-accent-soft)",
                borderColor: "var(--aios-accent-border)",
                color: "var(--aios-accent)",
              }}
            >
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--aios-text-primary)] font-display tracking-tight truncate">
                {userName} · User Menu
              </h2>
              {styleControls.verbosity >= 4 && (
                <p className="text-[11px] text-[var(--aios-text-muted)] truncate">
                  {currentProductName} · Right Side
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close User Menu"
            className="p-2 rounded-lg text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* User Actions */}
        <div className={`flex-1 min-h-0 overflow-y-auto ${padClass} ${gapClass}`}>
          {/* Quick Light/Dark Toggle */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl aios-subtle-surface border">
            <span className="text-xs font-semibold text-[var(--aios-text-primary)]">
              Appearance
            </span>
            <button
              type="button"
              onClick={onToggleColorScheme}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)] transition-colors"
            >
              {colorScheme === "dark" ? (
                <>
                  <Sun className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
                  Switch to Light
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
                  Switch to Dark
                </>
              )}
            </button>
          </div>

          {styleControls.verbosity >= 8 && (
            <div
              className="text-[10px] font-mono aios-subtle-surface border rounded-lg px-2.5 py-1.5"
              style={{ color: "var(--aios-accent)" }}
            >
              Menus · user_right_drawer · maxActions={styleControls.maxActionsPerScreen}
            </div>
          )}

          {visibleActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`w-full text-left rounded-xl border transition-all flex items-start gap-3 ${
                  styleControls.whiteSpace <= 3 ? "p-2.5" : "p-3.5"
                } ${
                  item.highlighted
                    ? "bg-[var(--aios-accent-soft)] border-[var(--aios-accent-border)]"
                    : "aios-subtle-surface hover:bg-[var(--aios-surface-hover)]"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    item.highlighted
                      ? "bg-[var(--aios-accent-soft)]"
                      : "bg-[var(--aios-surface-hover)] text-[var(--aios-text-secondary)]"
                  }`}
                  style={{ color: item.highlighted ? "var(--aios-accent)" : undefined }}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[var(--aios-text-primary)]">
                    {item.title}
                  </div>
                  {styleControls.verbosity >= 4 && (
                    <p className="text-[11px] text-[var(--aios-text-muted)] mt-0.5 leading-snug">
                      {item.desc}
                    </p>
                  )}
                </div>
              </button>
            );
          })}

          {overflowActions.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowOverflow((prev) => !prev)}
                className="w-full py-2 px-3 rounded-lg aios-subtle-surface hover:bg-[var(--aios-surface-hover)] border text-xs font-semibold text-[var(--aios-text-secondary)] flex items-center justify-between"
              >
                <span>More User Options ({overflowActions.length})</span>
                {showOverflow ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              {showOverflow && (
                <div className="mt-2 space-y-2">
                  {overflowActions.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className="w-full text-left p-3 rounded-xl aios-subtle-surface border hover:bg-[var(--aios-surface-hover)] flex items-center gap-3"
                      >
                        <Icon className="w-4 h-4 text-[var(--aios-text-secondary)] shrink-0" />
                        <span className="text-xs font-semibold text-[var(--aios-text-primary)]">
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Account Footer */}
        <div
          className={`${padClass} border-t border-[var(--aios-border-subtle)] grid grid-cols-2 gap-2.5 shrink-0`}
        >
          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl aios-accent-button text-xs font-bold transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            Login
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl aios-subtle-surface text-[var(--aios-text-primary)] text-xs font-semibold hover:bg-[var(--aios-surface-hover)] border transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Join
          </button>
        </div>
      </motion.aside>
    </>
  );
}

// ============================================================================
// 3. COMPACT NOTIFICATION CANVAS (Class: Notifications, Target: Center)
// ============================================================================

interface NotificationCanvasModalProps {
  manifest: DeveloperUIActionManifest;
  styleControls: UIStyleSheetControls;
  onPrimaryAction: (manifest: DeveloperUIActionManifest) => void;
  onDismiss: () => void;
}

export function NotificationCanvasModal({
  manifest,
  styleControls,
  onPrimaryAction,
  onDismiss,
}: NotificationCanvasModalProps) {
  const [acted, setActed] = useState(false);
  const severity = manifest.severity || "emerald";

  const SeverityIcon =
    severity === "warning" ? AlertTriangle : severity === "info" ? Info : CheckCircle2;
  const severityColor =
    severity === "warning"
      ? "bg-amber-500/15 border-amber-500/35 text-amber-700 dark:text-amber-300"
      : severity === "info"
        ? "bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300"
        : "bg-[var(--aios-accent-soft)] border-[var(--aios-accent-border)] text-[var(--aios-accent)]";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onDismiss}
      className="fixed inset-0 bottom-24 z-50 backdrop-blur-sm flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--aios-backdrop-scrim)" }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ duration: 0.16 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={manifest.title}
        className="w-full border overflow-hidden aios-elevated-surface"
        style={{
          maxWidth: "var(--aios-shell-notif-max-width)",
          borderRadius: "var(--aios-shell-radius-xl)",
        }}
      >
        <div className={styleControls.whiteSpace <= 3 ? "p-4 space-y-3" : "p-6 space-y-4"}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${severityColor}`}>
                <SeverityIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                {styleControls.verbosity >= 4 && (
                  <div
                    className="text-[10px] font-mono tracking-wide"
                    style={{ color: "var(--aios-accent)" }}
                  >
                    Notification · {manifest.subClass} · {manifest.target}
                  </div>
                )}
                <h3 className="text-base font-bold text-[var(--aios-text-primary)] font-display leading-snug">
                  {manifest.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="p-1.5 rounded-lg text-[var(--aios-text-muted)] hover:text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {styleControls.verbosity >= 2 && (
            <p className="text-xs sm:text-sm text-[var(--aios-text-secondary)] leading-relaxed">
              {manifest.summary}
            </p>
          )}

          {styleControls.verbosity >= 6 && (
            <div className="rounded-xl aios-subtle-surface border p-3 space-y-2 text-[11px]">
              <div className="flex items-center justify-between text-[var(--aios-text-muted)]">
                <span>Runbook Gates</span>
                <span className="font-mono text-[var(--aios-text-primary)]">
                  {manifest.runbooks.gates.join(", ") || "none"}
                </span>
              </div>
              {manifest.runbooks.steps[0] && (
                <div className="text-[var(--aios-text-secondary)] border-t border-[var(--aios-border-subtle)] pt-2">
                  {manifest.runbooks.steps[0]}
                </div>
              )}
              {styleControls.verbosity >= 8 && (
                <div
                  className="font-mono text-[10px] border-t border-[var(--aios-border-subtle)] pt-2 break-all"
                  style={{ color: "var(--aios-accent)" }}
                >
                  Schema: {manifest.screens.structuredDataSchema}
                </div>
              )}
            </div>
          )}

          {acted ? (
            <div className="rounded-xl bg-[var(--aios-accent-soft)] border border-[var(--aios-accent-border)] px-4 py-3 text-xs flex items-center justify-between">
              <span className="font-semibold text-[var(--aios-text-primary)]">
                Single-action decision recorded.
              </span>
              <button
                type="button"
                onClick={onDismiss}
                className="font-semibold"
                style={{ color: "var(--aios-accent)" }}
              >
                Close
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--aios-border-subtle)]">
              <button
                type="button"
                onClick={onDismiss}
                className="px-4 py-2 text-xs font-semibold rounded-xl aios-subtle-surface border text-[var(--aios-text-secondary)] hover:bg-[var(--aios-surface-hover)] transition-colors"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => {
                  setActed(true);
                  onPrimaryAction(manifest);
                }}
                className="px-4 py-2 text-xs font-bold rounded-xl aios-accent-button transition-colors"
              >
                {manifest.primaryActionLabel || "Confirm Action"}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ============================================================================
// 4. FULL-SCREEN APP CANVAS (Class: App, Target: Center)
// ============================================================================

interface FullScreenAppCanvasProps {
  manifest: DeveloperUIActionManifest;
  styleControls: UIStyleSheetControls;
  viewportMode: UIViewportMode;
  onInspectSpec: () => void;
  onTriggerNotification: (manifest: DeveloperUIActionManifest) => void;
  onClose: () => void;
}

export function FullScreenAppCanvas({
  manifest,
  styleControls,
  viewportMode,
  onInspectSpec,
  onTriggerNotification,
  onClose,
}: FullScreenAppCanvasProps) {
  const surfaceClass = getSurfaceClasses(styleControls.styleSheet);
  const inputKeys = Object.keys(manifest.data.structuredInputs);

  const [inputValues, setInputValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const k of inputKeys) {
      initial[k] = "";
    }
    return initial;
  });
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [executionOutput, setExecutionOutput] = useState<Record<string, string> | null>(null);

  const handleRunContract = () => {
    const allStepIndices = manifest.runbooks.steps.map((_, idx) => idx);
    setCompletedSteps(allStepIndices);
    const out: Record<string, string> = {};
    for (const [key, typeLabel] of Object.entries(manifest.data.structuredOutputs)) {
      if (typeLabel.toLowerCase().includes("number")) {
        out[key] = "92";
      } else if (typeLabel.toLowerCase().includes("boolean")) {
        out[key] = "true";
      } else {
        out[key] = `Validated output for ${manifest.title} (${new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })})`;
      }
    }
    setExecutionOutput(out);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-40 pb-24 aios-shell-surface flex flex-col"
    >
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
          viewportMode === "Mobile"
            ? "w-full max-w-[430px] mx-auto my-3 rounded-[2rem] border shadow-2xl"
            : "w-full h-full"
        } ${surfaceClass}`}
      >
        {/* App Window Top Bar */}
        <header className="px-4 sm:px-6 py-3 border-b border-[var(--aios-border-subtle)] flex flex-wrap items-center justify-between gap-3 shrink-0 aios-shell-surface">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--aios-accent-soft)",
                borderColor: "var(--aios-accent-border)",
                color: "var(--aios-accent)",
              }}
            >
              <AppWindow className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className="text-[11px] font-mono truncate"
                style={{ color: "var(--aios-accent)" }}
              >
                App · {manifest.subClass} · {manifest.target} · v{manifest.version}
              </div>
              <h1 className="text-base font-bold text-[var(--aios-text-primary)] font-display tracking-tight truncate">
                {manifest.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onInspectSpec}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg aios-subtle-surface hover:bg-[var(--aios-surface-hover)] border text-[var(--aios-text-primary)] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
              <span className="hidden sm:inline">Shell Spec</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg aios-subtle-surface hover:bg-[var(--aios-surface-hover)] border text-[var(--aios-text-primary)] transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Close App</span>
            </button>
          </div>
        </header>

        {/* App Canvas Body */}
        {manifest.inlineHtml ? (
          <div className="flex-1 min-h-0" style={{ backgroundColor: "var(--aios-canvas-bg)" }}>
            <iframe
              title={manifest.title}
              srcDoc={manifest.inlineHtml}
              sandbox="allow-scripts allow-forms"
              className="w-full h-full border-0"
            />
          </div>
        ) : (
          <div
            className={`flex-1 min-h-0 overflow-y-auto ${
              styleControls.whiteSpace <= 3 ? "p-4" : "p-6 sm:p-8"
            }`}
          >
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Primary Execution Workspace */}
              <div className="lg:col-span-2 space-y-5">
                <div className="rounded-2xl aios-subtle-surface border p-5 space-y-2">
                  <div
                    className="text-xs font-semibold"
                    style={{ color: "var(--aios-accent)" }}
                  >
                    Governed On-the-Fly Canvas App
                  </div>
                  <p className="text-sm text-[var(--aios-text-secondary)] leading-relaxed">
                    {manifest.summary}
                  </p>
                </div>

                {/* Structured Input Contract Form */}
                <div className="rounded-2xl aios-subtle-surface border p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4" style={{ color: "var(--aios-accent)" }} />
                      <h2 className="text-sm font-bold text-[var(--aios-text-primary)]">
                        Structured Inputs
                      </h2>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--aios-text-muted)]">
                      {inputKeys.length} contract field(s)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {Object.entries(manifest.data.structuredInputs).map(([field, fieldType]) => (
                      <div key={field} className="space-y-1">
                        <label className="flex items-center justify-between text-xs text-[var(--aios-text-secondary)] font-medium">
                          <span>{field}</span>
                          <span className="text-[10px] font-mono text-[var(--aios-text-muted)]">
                            {fieldType}
                          </span>
                        </label>
                        <input
                          type="text"
                          value={inputValues[field] || ""}
                          onChange={(e) =>
                            setInputValues((prev) => ({ ...prev, [field]: e.target.value }))
                          }
                          placeholder={`Enter ${field}...`}
                          className="w-full px-3 py-2 text-xs bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] rounded-xl text-[var(--aios-text-primary)] placeholder:text-[var(--aios-text-muted)] focus:outline-none focus:border-[var(--aios-accent)]"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={handleRunContract}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl aios-accent-button transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Execute Runbook Contract
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onTriggerNotification({
                          ...SAMPLE_DEVELOPER_MANIFESTS[2],
                          id: `${manifest.id}.gate-alert`,
                          title: `${manifest.title} · Gate Approval`,
                          summary: `Single-action confirmation requested before advancing ${manifest.title} runbook gates (${manifest.runbooks.gates.join(", ")}).`,
                          primaryActionLabel: "Approve Runbook Gate",
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl aios-subtle-surface hover:bg-[var(--aios-surface-hover)] border text-[var(--aios-text-primary)] transition-colors"
                    >
                      <Bell className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
                      Spawn Single-Action Notification
                    </button>
                  </div>
                </div>

                {/* Runbook Steps & Output */}
                <div className="rounded-2xl aios-subtle-surface border p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4" style={{ color: "var(--aios-accent)" }} />
                      <h2 className="text-sm font-bold text-[var(--aios-text-primary)]">
                        Runbook Steps & Gates
                      </h2>
                    </div>
                    <span
                      className="text-[11px] font-mono tabular-nums"
                      style={{ color: "var(--aios-accent)" }}
                    >
                      {completedSteps.length}/{manifest.runbooks.steps.length} complete
                    </span>
                  </div>

                  <ol className="space-y-2">
                    {manifest.runbooks.steps.map((step, idx) => {
                      const done = completedSteps.includes(idx);
                      return (
                        <li
                          key={step}
                          className={`p-3 rounded-xl border text-xs flex items-start gap-3 ${
                            done
                              ? "bg-[var(--aios-accent-soft)] border-[var(--aios-accent-border)] text-[var(--aios-text-primary)]"
                              : "aios-subtle-surface text-[var(--aios-text-secondary)]"
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              done
                                ? "aios-accent-button"
                                : "bg-[var(--aios-surface-hover)] text-[var(--aios-text-secondary)]"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      );
                    })}
                  </ol>

                  {executionOutput && (
                    <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-accent-border)] p-4 space-y-2">
                      <div
                        className="text-xs font-bold flex items-center gap-1.5"
                        style={{ color: "var(--aios-accent)" }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Structured Output Recorded to {manifest.resources.storageNamespace}
                      </div>
                      <pre className="text-[11px] font-mono text-[var(--aios-text-secondary)] overflow-x-auto">
                        {JSON.stringify(executionOutput, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Governance & Contract Inspector */}
              {styleControls.verbosity >= 3 && (
                <div className="space-y-4">
                  <div className="rounded-2xl aios-subtle-surface border p-4 space-y-3">
                    <h3 className="text-xs font-bold text-[var(--aios-text-primary)]">
                      Resources & Publishing
                    </h3>
                    <dl className="space-y-2 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--aios-text-muted)]">Storage</dt>
                        <dd className="font-mono text-[var(--aios-text-primary)]">
                          {manifest.resources.storageScope}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--aios-text-muted)]">Namespace</dt>
                        <dd
                          className="font-mono truncate"
                          style={{ color: "var(--aios-accent)" }}
                        >
                          {manifest.resources.storageNamespace}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--aios-text-muted)]">Publishing</dt>
                        <dd className="font-mono text-[var(--aios-text-primary)]">
                          {manifest.resources.publishingChannel}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[var(--aios-text-muted)]">Screens</dt>
                        <dd className="text-[var(--aios-text-primary)] text-right">
                          {manifest.screens.hosts.join(", ")}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-2xl aios-subtle-surface border p-4 space-y-3">
                    <h3 className="text-xs font-bold text-[var(--aios-text-primary)]">
                      Runbook Skills & Gates
                    </h3>
                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="text-[11px] text-[var(--aios-text-muted)] mb-1">Skills</div>
                        <div className="font-mono text-[11px] text-[var(--aios-text-secondary)]">
                          {manifest.runbooks.skills.join(" · ")}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--aios-text-muted)] mb-1">
                          Readiness Gates
                        </div>
                        <div
                          className="font-mono text-[11px]"
                          style={{ color: "var(--aios-accent)" }}
                        >
                          {manifest.runbooks.gates.join(" · ")}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--aios-accent-soft)] border border-[var(--aios-accent-border)] p-4 space-y-2">
                    <div
                      className="flex items-center gap-1.5 text-xs font-bold"
                      style={{ color: "var(--aios-accent)" }}
                    >
                      <Award className="w-4 h-4" />
                      Runbook Rewards
                    </div>
                    <ul className="space-y-1.5 text-xs text-[var(--aios-text-primary)]">
                      {manifest.runbooks.rewards.map((r) => (
                        <li key={r}>• {r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ============================================================================
// 5. RIGHT-CLICK CONTEXTUAL HOVER MENU (Action: Right Click, Target: Hover)
// ============================================================================

interface DesktopContextHoverMenuProps {
  x: number;
  y: number;
  sourceLabel: string;
  onOpenPrimary: () => void;
  onOpenFullScreenSample: () => void;
  onSendNotification: () => void;
  onOpenShellSpec: () => void;
  onOpenAdminControls: () => void;
  onClose: () => void;
}

export function DesktopContextHoverMenu({
  x,
  y,
  sourceLabel,
  onOpenPrimary,
  onOpenFullScreenSample,
  onSendNotification,
  onOpenShellSpec,
  onOpenAdminControls,
  onClose,
}: DesktopContextHoverMenuProps) {
  const safeLeft = Math.min(x, Math.max(16, window.innerWidth - 260));
  const safeTop = Math.min(y, Math.max(16, window.innerHeight - 310));

  return (
    <>
      <div
        className="fixed inset-0 z-50"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ duration: 0.12 }}
        style={{
          left: safeLeft,
          top: safeTop,
          borderRadius: "var(--aios-shell-radius-lg)",
        }}
        className="fixed z-50 w-60 aios-elevated-surface border p-2"
      >
        <div className="px-2.5 py-1.5 border-b border-[var(--aios-border-subtle)] mb-1">
          <div className="text-[10px] font-mono" style={{ color: "var(--aios-accent)" }}>
            Right Click · Hover Menu
          </div>
          <div className="text-xs font-bold text-[var(--aios-text-primary)] truncate">
            {sourceLabel}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenPrimary();
          }}
          className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[var(--aios-text-primary)] hover:bg-[var(--aios-accent-soft)] flex items-center gap-2 transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" style={{ color: "var(--aios-accent)" }} />
          Open {sourceLabel}
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenFullScreenSample();
          }}
          className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[var(--aios-text-secondary)] hover:bg-[var(--aios-surface-hover)] hover:text-[var(--aios-text-primary)] flex items-center gap-2 transition-colors"
        >
          <AppWindow className="w-3.5 h-3.5 text-[var(--aios-text-muted)]" />
          Launch Full-Screen App Canvas
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onSendNotification();
          }}
          className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[var(--aios-text-secondary)] hover:bg-[var(--aios-surface-hover)] hover:text-[var(--aios-text-primary)] flex items-center gap-2 transition-colors"
        >
          <Bell className="w-3.5 h-3.5 text-[var(--aios-text-muted)]" />
          Send Compact Notification
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenShellSpec();
          }}
          className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[var(--aios-text-secondary)] hover:bg-[var(--aios-surface-hover)] hover:text-[var(--aios-text-primary)] flex items-center gap-2 transition-colors"
        >
          <BookOpen className="w-3.5 h-3.5 text-[var(--aios-text-muted)]" />
          Inspect UI Shell Spec
        </button>

        <div className="my-1 border-t border-[var(--aios-border-subtle)]" />

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenAdminControls();
          }}
          className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium text-[var(--aios-text-secondary)] hover:bg-[var(--aios-surface-hover)] hover:text-[var(--aios-text-primary)] flex items-center gap-2 transition-colors"
        >
          <Settings className="w-3.5 h-3.5 text-[var(--aios-text-muted)]" />
          Open Left Admin Overlay
        </button>
      </motion.div>
    </>
  );
}
