import { useState, useRef, useEffect, FormEvent } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  RotateCw,
  Plus,
  X,
  ArrowUp,
  Terminal,
  Search,
  FileCode2,
  Globe,
  Wrench,
  Copy,
  Check,
  Monitor,
  Tablet,
  Smartphone,
  Code2,
  Loader2,
  Play,
  Sliders,
} from "lucide-react";
import type { DevLabProject, DevTraceStep } from "../types/devLab";
import { buildDefaultPreviewHtml } from "../types/devLab";
import { requestDevLabDeveloper } from "../lib/devLabApi";

interface DeveloperLabBrowserViewProps {
  project: DevLabProject;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onUpdateProject: (updater: (prev: DevLabProject) => DevLabProject) => void;
}

type LeftSubTab = "chat" | "trajectory" | "statistics";
type ViewportSize = "desktop" | "tablet" | "mobile";

function TraceIcon({ kind }: { kind: DevTraceStep["kind"] }) {
  switch (kind) {
    case "shell":
      return <Terminal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    case "grep":
      return <Search className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
    case "read":
    case "write":
      return <FileCode2 className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />;
    case "fetch":
      return <Globe className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />;
    default:
      return <Wrench className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />;
  }
}

export function DeveloperLabBrowserView({
  project,
  initialPrompt,
  onConsumeInitialPrompt,
  onUpdateProject,
}: DeveloperLabBrowserViewProps) {
  const [leftTab, setLeftTab] = useState<LeftSubTab>("chat");
  const [input, setInput] = useState("");
  const [writeMode, setWriteMode] = useState<"Workspace Write" | "Read Only">("Workspace Write");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Browser state
  const activeTab =
    project.browserTabs.find((t) => t.id === project.activeBrowserTabId) ||
    project.browserTabs[0];
  const [urlInput, setUrlInput] = useState(activeTab?.url || "");
  const [viewport, setViewport] = useState<ViewportSize>("desktop");
  const [showSourceEditor, setShowSourceEditor] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUrlInput(activeTab?.url || "");
  }, [activeTab?.id, activeTab?.url]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [project.devMessages.length, sending]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setInput(initialPrompt);
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  const sendDeveloperPrompt = async (promptText: string) => {
    if (!promptText.trim() || sending) return;
    const nowTime = new Date().toLocaleString([], {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

    setInput("");
    setError(null);
    setLeftTab("chat");

    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      devMessages: [
        ...prev.devMessages,
        {
          id: `dm-u-${Date.now()}`,
          role: "user",
          text: promptText.trim(),
          timestamp: nowTime,
        },
      ],
    }));

    const startMs = Date.now();
    setSending(true);
    try {
      const history = project.devMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const result = await requestDevLabDeveloper({
        projectName: project.name,
        projectDescription: project.description,
        message: promptText.trim(),
        currentHtml: activeTab?.html || "",
        currentUrl: activeTab?.url || `https://preview.aios.local/${project.slug}`,
        history,
      });

      const durationSec = Math.max(1, Math.round((Date.now() - startMs) / 1000));
      const replyTime = new Date().toLocaleString([], {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });

      onUpdateProject((prev) => {
        const canWrite = writeMode === "Workspace Write";
        const shouldUpdateBrowser = canWrite && result.updateBrowser && result.html.trim().length > 20;

        const nextTabs = shouldUpdateBrowser
          ? prev.browserTabs.map((t) =>
              t.id === (activeTab?.id || prev.activeBrowserTabId)
                ? {
                    ...t,
                    title: result.pageTitle || t.title,
                    html: result.html,
                    isExternalUrl: false,
                    url: t.isExternalUrl
                      ? `https://preview.aios.local/${prev.slug}`
                      : t.url,
                  }
                : t
            )
          : prev.browserTabs;

        const msgId = `dm-a-${Date.now()}`;
        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          browserTabs: nextTabs,
          devMessages: [
            ...prev.devMessages,
            {
              id: msgId,
              role: "assistant",
              text: result.reply,
              timestamp: replyTime,
              durationSec,
              steps: result.steps,
            },
          ],
          stats: {
            turns: prev.stats.turns + 1,
            steps: prev.stats.steps + Math.max(1, result.steps.length),
            tokensUsed: prev.stats.tokensUsed + 1950,
          },
        };
      });

      setReloadNonce((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Developer request failed.");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendDeveloperPrompt(input);
  };

  const handleNavigateUrl = (e: FormEvent) => {
    e.preventDefault();
    if (!activeTab) return;
    const raw = urlInput.trim();
    if (!raw) return;

    const normalized = raw.startsWith("http://") || raw.startsWith("https://")
      ? raw
      : `https://${raw}`;
    const isLocalPreview = normalized.includes("preview.aios.local");

    onUpdateProject((prev) => ({
      ...prev,
      browserTabs: prev.browserTabs.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              url: normalized,
              isExternalUrl: !isLocalPreview,
              title: isLocalPreview ? prev.name : new URL(normalized).hostname,
            }
          : t
      ),
    }));
    setReloadNonce((n) => n + 1);
  };

  const handleNewBrowserTab = () => {
    const newId = `tab-${Date.now()}`;
    const tabNum = project.browserTabs.length + 1;
    onUpdateProject((prev) => ({
      ...prev,
      browserTabs: [
        ...prev.browserTabs,
        {
          id: newId,
          title: `${prev.name} (${tabNum})`,
          url: `https://preview.aios.local/${prev.slug}/view-${tabNum}`,
          html: buildDefaultPreviewHtml(
            `${prev.name} · View ${tabNum}`,
            prev.description,
            "AI OS SANDBOX ROUTE"
          ),
        },
      ],
      activeBrowserTabId: newId,
    }));
  };

  const handleCloseBrowserTab = (tabId: string) => {
    if (project.browserTabs.length <= 1) return;
    onUpdateProject((prev) => {
      const filtered = prev.browserTabs.filter((t) => t.id !== tabId);
      const nextActive =
        prev.activeBrowserTabId === tabId ? filtered[0].id : prev.activeBrowserTabId;
      return {
        ...prev,
        browserTabs: filtered,
        activeBrowserTabId: nextActive,
      };
    });
  };

  const allTrajectorySteps = project.devMessages.flatMap((m) =>
    (m.steps || []).map((s) => ({ ...s, timestamp: m.timestamp }))
  );

  const viewportWidthClass =
    viewport === "mobile"
      ? "max-w-[390px]"
      : viewport === "tablet"
        ? "max-w-[780px]"
        : "max-w-none";

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
      {/* LEFT PANE: Chat Developer + Trajectory + Statistics */}
      <aside className="w-full lg:w-[42%] xl:w-[40%] min-h-0 flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--aios-border-subtle)] bg-[var(--aios-surface-shell)] backdrop-blur-2xl">
        {/* Developer Sub-Header */}
        <div className="px-4 pt-2.5 pb-2 border-b border-[var(--aios-border-subtle)] space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{project.name}</span>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium whitespace-nowrap">
                · Creator mode
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap hidden sm:inline">
                · {project.browserTabs.length} live preview
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              title="Rebuild & refresh preview"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Left Pane Tabs: Chat | Trajectory | Statistics */}
          <div className="flex items-center gap-5 text-xs">
            {(
              [
                { id: "chat", label: "Chat" },
                { id: "trajectory", label: "Trajectory" },
                { id: "statistics", label: "Statistics" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLeftTab(item.id)}
                className={`pb-1.5 font-semibold border-b-2 transition-colors ${
                  leftTab === item.id
                    ? "text-emerald-700 dark:text-emerald-300 border-emerald-400"
                    : "text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Left Tab Body */}
        {leftTab === "chat" && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
            {project.devMessages.map((msg) => {
              const hasSteps = Boolean(msg.steps && msg.steps.length > 0);
              const isExpanded = expandedTraces[msg.id] ?? true;

              return (
                <div key={msg.id} className="space-y-2.5">
                  {msg.role === "user" ? (
                    <div className="flex flex-col items-end gap-1">
                      <div className="max-w-[88%] px-3.5 py-2.5 rounded-2xl rounded-tr-sm bg-slate-900/[0.08] dark:bg-white/[0.08] border border-[var(--aios-border-subtle)] text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                        {msg.timestamp}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {hasSteps && (
                        <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedTraces((prev) => ({
                                ...prev,
                                [msg.id]: !isExpanded,
                              }))
                            }
                            className="w-full px-3 py-2 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.04] transition-colors text-left"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
                            )}
                            <span className="truncate">
                              Ran commands, inspected files, updated preview ({msg.steps!.length}{" "}
                              steps)
                            </span>
                          </button>

                          {isExpanded && (
                            <div className="px-3 pb-2.5 space-y-1.5 border-t border-[var(--aios-border-subtle)] pt-2">
                              {msg.steps!.map((step) => (
                                <div
                                  key={step.id}
                                  className="flex items-center gap-2 text-[11px] font-mono text-slate-700 dark:text-slate-300 min-w-0"
                                >
                                  <TraceIcon kind={step.kind} />
                                  <span className="text-slate-800 dark:text-slate-200 font-semibold shrink-0">
                                    {step.label}
                                  </span>
                                  <span className="text-slate-600 dark:text-slate-400 truncate">· {step.detail}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {msg.text}
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <div className="flex items-center gap-2.5">
                          {msg.durationSec && (
                            <span className="text-emerald-300/80 font-mono tabular-nums">
                              Completed in {msg.durationSec}s
                            </span>
                          )}
                          <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(msg.text);
                            setCopiedId(msg.id);
                            window.setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="p-1 rounded hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
                          title="Copy response"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="rounded-xl bg-[var(--aios-surface-elevated)] border border-emerald-400/25 p-3 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" />
                <span>Generating code and hot-reloading browser preview...</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
                {error}
              </div>
            )}

            <div ref={chatEndRef} />
          </div>
        )}

        {leftTab === "trajectory" && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-2">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
              Execution Trajectory ({allTrajectorySteps.length} recorded actions)
            </div>
            {allTrajectorySteps.map((step, idx) => (
              <div
                key={`${step.id}-${idx}`}
                className="p-2.5 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0 font-mono">
                  <TraceIcon kind={step.kind} />
                  <span className="text-slate-800 dark:text-slate-200 font-semibold shrink-0">{step.label}</span>
                  <span className="text-slate-600 dark:text-slate-400 truncate">{step.detail}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500 shrink-0 tabular-nums">
                  {step.timestamp}
                </span>
              </div>
            ))}
          </div>
        )}

        {leftTab === "statistics" && (
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">Session Metrics</div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)]">
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Turns</div>
                <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {project.stats.turns}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)]">
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Tool Steps</div>
                <div className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                  {project.stats.steps}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)]">
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Preview Tabs</div>
                <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {project.browserTabs.length}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)]">
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Active Bundle Size</div>
                <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {Math.max(1, Math.round((activeTab?.html.length || 0) / 1024))} KB
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Developer Composer */}
        <form onSubmit={handleSubmit} className="p-3 border-t border-[var(--aios-border-subtle)] shrink-0 space-y-2">
          {/* Quick Action Suggestions */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[
              "Add an interactive pricing calculator section",
              "Build a live KPI dashboard with filterable rows",
              "Add a newsletter & demo request form",
            ].map((quickPrompt) => (
              <button
                key={quickPrompt}
                type="button"
                disabled={sending}
                onClick={() => void sendDeveloperPrompt(quickPrompt)}
                className="px-2.5 py-1 rounded-lg bg-slate-900/[0.04] dark:bg-white/[0.04] hover:bg-slate-900/[0.09] dark:hover:bg-white/[0.09] border border-[var(--aios-border-subtle)] text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 transition-colors"
              >
                {quickPrompt}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-3 space-y-2.5 focus-within:border-emerald-400/50 transition-colors">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendDeveloperPrompt(input);
                }
              }}
              placeholder="Message or run a task to update the live browser preview..."
              className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    setWriteMode((m) =>
                      m === "Workspace Write" ? "Read Only" : "Workspace Write"
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/[0.05] dark:bg-white/[0.05] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.1] border border-[var(--aios-border-subtle)] text-[11px] font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap"
                >
                  <Sliders className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>{writeMode}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 hidden sm:inline">
                  Gemini 4 Hydrogen
                </span>
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Run developer task"
                  className="w-8 h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 flex items-center justify-center transition-colors shrink-0"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 px-1 tabular-nums">
            <span>
              {project.stats.turns} turns · {project.stats.steps} steps
            </span>
            <span>{(project.stats.tokensUsed / 1000).toFixed(1)}K tok</span>
          </div>
        </form>
      </aside>

      {/* RIGHT PANE: Live Browser Preview */}
      <section className="flex-1 min-h-0 flex flex-col bg-slate-100/85 dark:bg-[#070e1b]/80 backdrop-blur-xl overflow-hidden">
        {/* Browser Tab Strip */}
        <div className="h-10 px-2.5 bg-[var(--aios-surface-shell)] border-b border-[var(--aios-border-subtle)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto">
            {project.browserTabs.map((t) => {
              const isActive = t.id === activeTab?.id;
              return (
                <div
                  key={t.id}
                  onClick={() =>
                    onUpdateProject((prev) => ({ ...prev, activeBrowserTabId: t.id }))
                  }
                  className={`group flex items-center gap-2 px-3 py-1 rounded-lg text-xs cursor-pointer transition-colors max-w-[210px] shrink-0 ${
                    isActive
                      ? "bg-slate-900/[0.1] dark:bg-white/[0.1] text-slate-900 dark:text-slate-100 border border-[var(--aios-border-subtle)]"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate">{t.title}</span>
                  {project.browserTabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCloseBrowserTab(t.id);
                      }}
                      className="p-0.5 rounded hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={handleNewBrowserTab}
              title="New preview tab"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Viewport Switcher + Source Toggle */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              title="Desktop viewport"
              className={`p-1.5 rounded-lg transition-colors ${
                viewport === "desktop"
                  ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport("tablet")}
              title="Tablet viewport"
              className={`p-1.5 rounded-lg transition-colors ${
                viewport === "tablet"
                  ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              title="Mobile viewport"
              className={`p-1.5 rounded-lg transition-colors ${
                viewport === "mobile"
                  ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowSourceEditor((v) => !v)}
              title="Inspect & edit live HTML"
              className={`ml-1 inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                showSourceEditor
                  ? "bg-emerald-500/20 border-emerald-400/35 text-emerald-800 dark:text-emerald-200"
                  : "bg-slate-900/[0.04] dark:bg-white/[0.04] border-[var(--aios-border-subtle)] text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Source</span>
            </button>
          </div>
        </div>

        {/* Browser Navigation & Address Bar */}
        <div className="h-11 px-3 bg-[var(--aios-surface-shell)] border-b border-[var(--aios-border-subtle)] flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!activeTab) return;
                onUpdateProject((prev) => ({
                  ...prev,
                  browserTabs: prev.browserTabs.map((t) =>
                    t.id === activeTab.id
                      ? {
                          ...t,
                          isExternalUrl: false,
                          url: `https://preview.aios.local/${prev.slug}`,
                          title: prev.name,
                        }
                      : t
                  ),
                }));
              }}
              title="Back to local preview"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              title="Reload preview"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06]"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <form onSubmit={handleNavigateUrl} className="flex-1 min-w-0">
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://preview.aios.local/..."
              className="w-full px-3.5 py-1.5 rounded-lg bg-slate-100/90 dark:bg-[#070d19]/90 border border-[var(--aios-border-subtle)] focus:outline-none focus:border-emerald-400/60 text-xs font-mono text-slate-800 dark:text-slate-200 placeholder:text-slate-500"
            />
          </form>
        </div>

        {/* Browser Viewport / Source Editor */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-3 bg-slate-100 dark:bg-[#060b14]">
          {showSourceEditor && activeTab ? (
            <div className="flex-1 min-h-0 flex flex-col rounded-xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[var(--aios-border-subtle)] flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                <span className="font-mono">Live Preview HTML Source ({activeTab.url})</span>
                <button
                  type="button"
                  onClick={() => setShowSourceEditor(false)}
                  className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 font-semibold"
                >
                  Return to Rendered View
                </button>
              </div>
              <textarea
                value={activeTab.html}
                onChange={(e) => {
                  const nextHtml = e.target.value;
                  onUpdateProject((prev) => ({
                    ...prev,
                    browserTabs: prev.browserTabs.map((t) =>
                      t.id === activeTab.id ? { ...t, html: nextHtml, isExternalUrl: false } : t
                    ),
                  }));
                }}
                className="flex-1 w-full p-4 bg-transparent font-mono text-xs text-emerald-100/90 focus:outline-none resize-none leading-relaxed"
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col items-center overflow-hidden">
              {activeTab?.isExternalUrl && (
                <div className="w-full mb-2 px-3 py-1.5 rounded-lg bg-amber-500/12 border border-amber-400/25 flex items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-200 shrink-0">
                  <span>
                    Loading external URL. Some external domains restrict embedded browser frames.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateProject((prev) => ({
                        ...prev,
                        browserTabs: prev.browserTabs.map((t) =>
                          t.id === activeTab.id
                            ? {
                                ...t,
                                isExternalUrl: false,
                                url: `https://preview.aios.local/${prev.slug}`,
                                title: prev.name,
                              }
                            : t
                        ),
                      }));
                    }}
                    className="font-semibold text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 whitespace-nowrap"
                  >
                    Back to Local Preview
                  </button>
                </div>
              )}

              <div
                className={`w-full flex-1 min-h-0 rounded-xl overflow-hidden border border-[var(--aios-border-subtle)] bg-slate-100 dark:bg-[#07101e] shadow-[0_18px_48px_rgba(0,0,0,0.5)] transition-all ${viewportWidthClass}`}
              >
                {activeTab?.isExternalUrl ? (
                  <iframe
                    key={`${activeTab.id}-ext-${reloadNonce}`}
                    src={activeTab.url}
                    title={activeTab.title}
                    className="w-full h-full border-0 bg-white"
                  />
                ) : (
                  <iframe
                    key={`${activeTab?.id || "preview"}-${reloadNonce}`}
                    srcDoc={activeTab?.html || ""}
                    title={activeTab?.title || project.name}
                    sandbox="allow-scripts allow-forms"
                    className="w-full h-full border-0 bg-slate-100 dark:bg-[#07101e]"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
