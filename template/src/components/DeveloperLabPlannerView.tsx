import { useState, useRef, useEffect, FormEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Plus,
  Paperclip,
  ArrowUp,
  ArrowUpRight,
  Check,
  Download,
  Maximize2,
  Minimize2,
  FileText,
  Presentation,
  Code2,
  Link2,
  Loader2,
  Sparkles,
  Play,
} from "lucide-react";
import type { DevLabProject, PlannerSlide } from "../types/devLab";
import { requestDevLabPlanner } from "../lib/devLabApi";

interface DeveloperLabPlannerViewProps {
  project: DevLabProject;
  onUpdateProject: (updater: (prev: DevLabProject) => DevLabProject) => void;
  onBackToProjects: () => void;
  onHandOffToDeveloper: (prompt: string) => void;
}

type CanvasSubMode = "slides" | "code" | "connections";

export function DeveloperLabPlannerView({
  project,
  onUpdateProject,
  onBackToProjects,
  onHandOffToDeveloper,
}: DeveloperLabPlannerViewProps) {
  const [canvasMode, setCanvasMode] = useState<CanvasSubMode>("slides");
  const [slideIndex, setSlideIndex] = useState(0);
  const [isEditingSlide, setIsEditingSlide] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRenamingSession, setIsRenamingSession] = useState(false);
  const [sessionTitleDraft, setSessionTitleDraft] = useState(project.plannerSessionTitle);
  const [input, setInput] = useState("");
  const [resourceTag, setResourceTag] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeDraft, setCodeDraft] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeArtifact =
    project.artifacts.find((a) => a.id === project.activeArtifactId) || project.artifacts[0];
  const slides = activeArtifact?.slides || [];
  const safeSlideIndex = Math.min(slideIndex, Math.max(0, slides.length - 1));
  const currentSlide = slides[safeSlideIndex];

  useEffect(() => {
    setSessionTitleDraft(project.plannerSessionTitle);
  }, [project.id, project.plannerSessionTitle]);

  useEffect(() => {
    setSlideIndex(0);
    setIsEditingSlide(false);
  }, [project.id, project.activeArtifactId]);

  useEffect(() => {
    if (activeArtifact) {
      setCodeDraft(
        activeArtifact.kind === "slides"
          ? JSON.stringify(activeArtifact.slides, null, 2)
          : activeArtifact.docMarkdown || ""
      );
    }
  }, [activeArtifact]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [project.plannerMessages.length, sending]);

  const handleSendPlannerPrompt = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;

    const fullPrompt = resourceTag
      ? `[Attached resource: ${resourceTag}]\n${input.trim()}`
      : input.trim();
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    setInput("");
    setResourceTag(null);
    setError(null);

    const userMsgId = `pm-u-${Date.now()}`;
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      plannerMessages: [
        ...prev.plannerMessages,
        { id: userMsgId, role: "user", text: fullPrompt, timestamp: nowTime },
      ],
    }));

    setSending(true);
    try {
      const history = project.plannerMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const result = await requestDevLabPlanner({
        projectName: project.name,
        projectDescription: project.description,
        message: fullPrompt,
        currentSlides: slides,
        history,
      });

      const assistantTime = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      onUpdateProject((prev) => {
        let nextArtifacts = prev.artifacts;
        let nextActiveId = prev.activeArtifactId;
        let artifactRef: { artifactId: string; title: string; subtitle: string } | undefined;

        if (result.updateCanvas && result.slides.length > 0) {
          const stampedSlides: PlannerSlide[] = result.slides.map((s, idx) => ({
            ...s,
            id: `slide-${Date.now()}-${idx}`,
          }));
          const existingDeck = prev.artifacts.find((a) => a.kind === "slides");
          if (existingDeck) {
            nextArtifacts = prev.artifacts.map((a) =>
              a.id === existingDeck.id
                ? { ...a, title: result.deckTitle || a.title, slides: stampedSlides }
                : a
            );
            nextActiveId = existingDeck.id;
            artifactRef = {
              artifactId: existingDeck.id,
              title: result.deckTitle || existingDeck.title,
              subtitle: `${stampedSlides.length} slides · Click to open`,
            };
          } else {
            const newId = `art-${Date.now()}`;
            nextArtifacts = [
              {
                id: newId,
                title: result.deckTitle || `${prev.name} — Deck`,
                kind: "slides",
                slides: stampedSlides,
              },
              ...prev.artifacts,
            ];
            nextActiveId = newId;
            artifactRef = {
              artifactId: newId,
              title: result.deckTitle || `${prev.name} — Deck`,
              subtitle: `${stampedSlides.length} slides · Click to open`,
            };
          }
        }

        return {
          ...prev,
          updatedAt: new Date().toISOString(),
          artifacts: nextArtifacts,
          activeArtifactId: nextActiveId,
          plannerMessages: [
            ...prev.plannerMessages,
            {
              id: `pm-a-${Date.now()}`,
              role: "assistant",
              text: result.reply,
              timestamp: assistantTime,
              artifactRef,
              statusNote: result.updateCanvas ? "Canvas synchronized" : undefined,
            },
          ],
          stats: {
            ...prev.stats,
            turns: prev.stats.turns + 1,
            tokensUsed: prev.stats.tokensUsed + 1150,
          },
        };
      });

      if (result.updateCanvas) {
        setCanvasMode("slides");
        setSlideIndex(0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Planner request failed.");
    } finally {
      setSending(false);
    }
  };

  const handleUpdateCurrentSlide = (updater: (slide: PlannerSlide) => PlannerSlide) => {
    if (!activeArtifact || !currentSlide) return;
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      artifacts: prev.artifacts.map((art) =>
        art.id === activeArtifact.id
          ? {
              ...art,
              slides: art.slides.map((s) => (s.id === currentSlide.id ? updater(s) : s)),
            }
          : art
      ),
    }));
  };

  const handleAddSlide = () => {
    if (!activeArtifact || activeArtifact.kind !== "slides") return;
    const newSlide: PlannerSlide = {
      id: `slide-${Date.now()}`,
      eyebrow: `SECTION 0${slides.length + 1}`,
      brand: project.name.toUpperCase(),
      headline: "New strategic milestone and measurable checkpoint",
      columns: [
        {
          heading: "Deliverable A",
          body: "Define the core customer deliverable and validation criteria.",
          checkpoint: "Checkpoint: owner sign-off",
        },
        {
          heading: "Deliverable B",
          body: "Specify dependencies, tooling, and handoff inputs.",
          checkpoint: "Checkpoint: readiness verified",
        },
        {
          heading: "Deliverable C",
          body: "Capture telemetry and weekly customer feedback signals.",
          checkpoint: "Checkpoint: target metric hit",
        },
      ],
      footerNote: "Added manually in Developer Lab Canvas.",
    };
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      artifacts: prev.artifacts.map((a) =>
        a.id === activeArtifact.id ? { ...a, slides: [...a.slides, newSlide] } : a
      ),
    }));
    setSlideIndex(slides.length);
    setIsEditingSlide(true);
  };

  const handleAddDocArtifact = () => {
    const newId = `art-doc-${Date.now()}`;
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      artifacts: [
        ...prev.artifacts,
        {
          id: newId,
          title: `Spec Note ${prev.artifacts.length + 1}`,
          kind: "doc",
          slides: [],
          docMarkdown: `# ${prev.name} — Spec Note\n\n- Goal:\n- Core workflow:\n- Acceptance checks:\n`,
        },
      ],
      activeArtifactId: newId,
    }));
    setCanvasMode("slides");
  };

  const handleApplyCodeEdits = () => {
    if (!activeArtifact) return;
    setError(null);
    if (activeArtifact.kind === "slides") {
      try {
        const parsed = JSON.parse(codeDraft) as PlannerSlide[];
        if (!Array.isArray(parsed) || parsed.length === 0) {
          setError("Slide JSON must be a non-empty array.");
          return;
        }
        onUpdateProject((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          artifacts: prev.artifacts.map((a) =>
            a.id === activeArtifact.id ? { ...a, slides: parsed } : a
          ),
        }));
        setCanvasMode("slides");
      } catch {
        setError("Invalid JSON syntax in canvas source editor.");
      }
    } else {
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        artifacts: prev.artifacts.map((a) =>
          a.id === activeArtifact.id ? { ...a, docMarkdown: codeDraft } : a
        ),
      }));
    }
  };

  const handleDownloadArtifact = () => {
    if (!activeArtifact) return;
    const isSlides = activeArtifact.kind === "slides";
    const content = isSlides
      ? JSON.stringify({ title: activeArtifact.title, slides: activeArtifact.slides }, null, 2)
      : activeArtifact.docMarkdown || "";
    const blob = new Blob([content], {
      type: isSlides ? "application/json" : "text/markdown",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.slug}-${isSlides ? "deck.json" : "spec.md"}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSessionTitle = () => {
    const trimmed = sessionTitleDraft.trim() || "Planning deck";
    onUpdateProject((prev) => ({ ...prev, plannerSessionTitle: trimmed }));
    setIsRenamingSession(false);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
      {/* LEFT PANE: Chat Planner */}
      {!isFullscreen && (
        <aside className="w-full lg:w-[37%] xl:w-[35%] min-h-0 flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--aios-border-subtle)] bg-[var(--aios-surface-shell)] backdrop-blur-2xl">
          {/* Planner Sub-Header */}
          <div className="h-12 px-4 border-b border-[var(--aios-border-subtle)] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBackToProjects}
                title="Back to projects list"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {isRenamingSession ? (
                <input
                  type="text"
                  autoFocus
                  value={sessionTitleDraft}
                  onChange={(e) => setSessionTitleDraft(e.target.value)}
                  onBlur={handleSaveSessionTitle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveSessionTitle();
                  }}
                  className="bg-slate-900/[0.08] dark:bg-white/[0.08] border border-emerald-400/50 rounded-md px-2 py-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none min-w-0 w-44"
                />
              ) : (
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {project.plannerSessionTitle}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsRenamingSession(true)}
                title="Rename planner thread"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    plannerMessages: prev.plannerMessages.slice(0, 1),
                  }))
                }
                title="Reset chat history"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-red-300 hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Scrollable Planner Messages */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
            {project.plannerMessages.map((msg) => (
              <div key={msg.id} className="space-y-2">
                {msg.role === "user" ? (
                  <div className="flex justify-end">
                    <div className="max-w-[88%] px-3.5 py-2.5 rounded-2xl rounded-tr-sm bg-emerald-500/18 border border-emerald-400/30 text-sm text-emerald-50 leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {msg.timestamp}
                    </div>

                    {msg.artifactRef && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateProject((prev) => ({
                            ...prev,
                            activeArtifactId: msg.artifactRef!.artifactId,
                          }));
                          setCanvasMode("slides");
                        }}
                        className="w-full p-3 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] border border-[var(--aios-border-subtle)] flex items-center justify-between gap-3 text-left transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-emerald-500/12 border border-emerald-400/25 flex items-center justify-center shrink-0">
                            <Presentation className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {msg.artifactRef.title}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                              {msg.artifactRef.subtitle}
                            </div>
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-600 dark:text-slate-400 group-hover:text-emerald-300 shrink-0 transition-colors" />
                      </button>
                    )}

                    {msg.statusNote && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{msg.statusNote}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 py-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Drafting structured plan and updating canvas...</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
                {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Planner Composer */}
          <form onSubmit={handleSendPlannerPrompt} className="p-3 border-t border-[var(--aios-border-subtle)] shrink-0">
            <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-3 space-y-2.5 focus-within:border-emerald-400/50 transition-colors">
              {resourceTag && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[11px] text-emerald-800 dark:text-emerald-200">
                  <Paperclip className="w-3 h-3" />
                  <span>{resourceTag}</span>
                  <button
                    type="button"
                    onClick={() => setResourceTag(null)}
                    className="ml-1 text-emerald-700 dark:text-emerald-300 hover:text-slate-950 dark:hover:text-white"
                  >
                    ×
                  </button>
                </div>
              )}

              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendPlannerPrompt(e);
                  }
                }}
                placeholder="Ask a follow-up or describe slides to add..."
                className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed"
              />

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddSlide}
                    title="Add blank slide to canvas"
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setResourceTag((prev) =>
                        prev ? null : `${project.name} · Readiness Constraints`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Add resource</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 hidden sm:inline">
                    Gemini 4 Hydrogen
                  </span>
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    aria-label="Send planner prompt"
                    className="w-8 h-8 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </form>
        </aside>
      )}

      {/* RIGHT PANE: Interactive Canvas */}
      <section className="flex-1 min-h-0 flex flex-col bg-slate-100/80 dark:bg-[#070e1b]/65 backdrop-blur-xl overflow-hidden">
        {/* Canvas Top Artifact Tab Bar */}
        <div className="h-12 px-4 border-b border-[var(--aios-border-subtle)] bg-slate-100/80 dark:bg-[#0b1322]/75 flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-0">
            {project.artifacts.map((art) => {
              const isActive = art.id === activeArtifact?.id;
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({ ...prev, activeArtifactId: art.id }))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-slate-900/[0.1] dark:bg-white/[0.1] text-slate-900 dark:text-slate-100 border border-[var(--aios-border-subtle)]"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.04] border border-transparent"
                  }`}
                >
                  {art.kind === "slides" ? (
                    <Presentation className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-sky-400" />
                  )}
                  <span className="max-w-[160px] truncate">{art.title}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleAddDocArtifact}
              title="Add spec note tab"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-0.5 rounded-lg bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)]">
              {(
                [
                  { id: "slides", label: activeArtifact?.kind === "doc" ? "Doc" : "Slides" },
                  { id: "code", label: "Code" },
                  { id: "connections", label: "Connections" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCanvasMode(m.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                    canvasMode === m.id
                      ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleDownloadArtifact}
              title="Download artifact"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? "Exit canvas focus" : "Expand canvas"}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Canvas Workspace Surface */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8 flex flex-col items-center justify-between gap-6">
          {canvasMode === "slides" && activeArtifact?.kind === "slides" && currentSlide && (
            <>
              <div className="w-full max-w-4xl my-auto">
                {/* Presentation Slide Card in Opaque Dark Glass */}
                <div className="relative rounded-2xl bg-[var(--aios-surface-elevated)] backdrop-blur-2xl border border-[var(--aios-border-subtle)] shadow-[0_24px_70px_rgba(0,0,0,0.55)] overflow-hidden">
                  <div className="p-7 sm:p-10 space-y-8">
                    {/* Top Eyebrow + Brand */}
                    <div className="flex items-center justify-between gap-4">
                      {isEditingSlide ? (
                        <input
                          type="text"
                          value={currentSlide.eyebrow}
                          onChange={(e) =>
                            handleUpdateCurrentSlide((s) => ({ ...s, eyebrow: e.target.value }))
                          }
                          className="text-xs font-bold tracking-[0.14em] uppercase text-emerald-700 dark:text-emerald-300 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded px-2 py-1 focus:outline-none"
                        />
                      ) : (
                        <span className="text-[11px] font-bold tracking-[0.14em] uppercase text-emerald-600 dark:text-emerald-400">
                          {currentSlide.eyebrow}
                        </span>
                      )}
                      <span className="text-[11px] font-semibold tracking-[0.12em] uppercase text-slate-600 dark:text-slate-400">
                        {currentSlide.brand}
                      </span>
                    </div>

                    {/* Assertion Headline */}
                    {isEditingSlide ? (
                      <input
                        type="text"
                        value={currentSlide.headline}
                        onChange={(e) =>
                          handleUpdateCurrentSlide((s) => ({ ...s, headline: e.target.value }))
                        }
                        className="w-full text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded-xl px-3 py-2 focus:outline-none"
                      />
                    ) : (
                      <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight leading-snug">
                        {currentSlide.headline}
                      </h2>
                    )}

                    {/* 3-Column Deliverables Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                      {currentSlide.columns.map((col, idx) => (
                        <div key={idx} className="space-y-3 flex flex-col justify-between">
                          <div className="space-y-2.5">
                            {isEditingSlide ? (
                              <input
                                type="text"
                                value={col.heading}
                                onChange={(e) =>
                                  handleUpdateCurrentSlide((s) => ({
                                    ...s,
                                    columns: s.columns.map((c, i) =>
                                      i === idx ? { ...c, heading: e.target.value } : c
                                    ),
                                  }))
                                }
                                className="w-full text-base font-bold text-slate-900 dark:text-slate-100 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded px-2 py-1 focus:outline-none"
                              />
                            ) : (
                              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{col.heading}</h3>
                            )}
                            <div className="w-8 h-0.5 rounded-full bg-emerald-400" />
                            {isEditingSlide ? (
                              <textarea
                                rows={3}
                                value={col.body}
                                onChange={(e) =>
                                  handleUpdateCurrentSlide((s) => ({
                                    ...s,
                                    columns: s.columns.map((c, i) =>
                                      i === idx ? { ...c, body: e.target.value } : c
                                    ),
                                  }))
                                }
                                className="w-full text-sm text-slate-700 dark:text-slate-300 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded p-2 focus:outline-none resize-none"
                              />
                            ) : (
                              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{col.body}</p>
                            )}
                          </div>

                          {isEditingSlide ? (
                            <input
                              type="text"
                              value={col.checkpoint}
                              onChange={(e) =>
                                handleUpdateCurrentSlide((s) => ({
                                  ...s,
                                  columns: s.columns.map((c, i) =>
                                    i === idx ? { ...c, checkpoint: e.target.value } : c
                                  ),
                                }))
                              }
                              className="w-full text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded px-2 py-1 focus:outline-none"
                            />
                          ) : (
                            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 pt-2">
                              {col.checkpoint}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Footer Allocation / Summary */}
                    <div className="pt-5 border-t border-[var(--aios-border-subtle)]">
                      {isEditingSlide ? (
                        <input
                          type="text"
                          value={currentSlide.footerNote}
                          onChange={(e) =>
                            handleUpdateCurrentSlide((s) => ({ ...s, footerNote: e.target.value }))
                          }
                          className="w-full text-xs text-slate-700 dark:text-slate-300 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded px-2.5 py-1.5 focus:outline-none"
                        />
                      ) : (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                          {currentSlide.footerNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Signature Bottom Accent Bar */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400" />
                </div>
              </div>

              {/* Floating Bottom Slide Navigator Pill */}
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-[var(--aios-surface-shell)] backdrop-blur-2xl border border-[var(--aios-border-subtle)] shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
                <button
                  type="button"
                  disabled={safeSlideIndex <= 0}
                  onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                  className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] disabled:opacity-30 transition-colors"
                  aria-label="Previous slide"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {safeSlideIndex + 1} / {slides.length}
                </span>
                <button
                  type="button"
                  disabled={safeSlideIndex >= slides.length - 1}
                  onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                  className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] disabled:opacity-30 transition-colors"
                  aria-label="Next slide"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div className="w-px h-4 bg-slate-900/10 dark:bg-white/14 mx-1" />

                <button
                  type="button"
                  onClick={() => setIsEditingSlide((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    isEditingSlide
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08]"
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isEditingSlide ? "Done" : "Edit"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddSlide}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.08] dark:hover:bg-white/[0.08] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Slide</span>
                </button>
              </div>
            </>
          )}

          {/* Markdown Doc Artifact View */}
          {canvasMode === "slides" && activeArtifact?.kind === "doc" && (
            <div className="w-full max-w-4xl rounded-2xl bg-[var(--aios-surface-elevated)] backdrop-blur-2xl border border-[var(--aios-border-subtle)] p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                  {activeArtifact.title}
                </h3>
                <span className="text-xs text-slate-600 dark:text-slate-400">Editable project specification</span>
              </div>
              <textarea
                rows={16}
                value={activeArtifact.docMarkdown || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateProject((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    artifacts: prev.artifacts.map((a) =>
                      a.id === activeArtifact.id ? { ...a, docMarkdown: val } : a
                    ),
                  }));
                }}
                className="w-full rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] p-4 text-sm font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-400/50 leading-relaxed"
              />
            </div>
          )}

          {/* Code / Structured Source View */}
          {canvasMode === "code" && (
            <div className="w-full max-w-4xl rounded-2xl bg-[var(--aios-surface-elevated)] backdrop-blur-2xl border border-[var(--aios-border-subtle)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Code2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Structured Canvas Source ({activeArtifact?.title})</span>
                </div>
                <button
                  type="button"
                  onClick={handleApplyCodeEdits}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
                >
                  Apply to Canvas
                </button>
              </div>
              <textarea
                rows={18}
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                className="w-full rounded-xl bg-slate-100/90 dark:bg-[#070e1b]/90 border border-[var(--aios-border-subtle)] p-4 text-xs font-mono text-emerald-100/90 focus:outline-none focus:border-emerald-400/50 leading-relaxed"
              />
            </div>
          )}

          {/* Connections & Developer Handoff View */}
          {canvasMode === "connections" && (
            <div className="w-full max-w-4xl space-y-4">
              <div className="rounded-2xl bg-[var(--aios-surface-elevated)] backdrop-blur-2xl border border-[var(--aios-border-subtle)] p-6 space-y-4">
                <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                  <Link2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Workspace Connections & Build Handoff</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Send your active planning deck directly to the Developer + Browser workspace so
                  the Developer assistant can generate a live interactive web prototype matching
                  your approved milestones.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="p-4 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] space-y-1">
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Active Blueprint</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {activeArtifact?.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {slides.length} slide(s) · {project.artifacts.length} total artifact(s)
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.04] border border-[var(--aios-border-subtle)] space-y-1">
                    <div className="text-xs font-semibold text-sky-700 dark:text-sky-300">Target Preview Host</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono truncate">
                      {project.browserTabs[0]?.url || `https://preview.aios.local/${project.slug}`}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      Hot-reloaded sandboxed HTML5 runtime
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const summary = slides
                        .map((s) => `${s.eyebrow}: ${s.headline}`)
                        .join(" | ");
                      onHandOffToDeveloper(
                        `Build a polished interactive web application for "${project.name}" implementing this planning blueprint: ${summary || project.description}`
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    <span>Build Blueprint in Developer + Browser</span>
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="text-xs text-slate-700 dark:text-slate-300">
                    Connected to AI OS Personal Advisor readiness graph & local project storage.
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">Synced</span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
