import { useState, useEffect, FormEvent } from "react";
import { motion } from "motion/react";
import {
  X,
  Plus,
  FolderKanban,
  Presentation,
  Globe,
  Trash2,
  Terminal,
  ArrowRight,
  Clock,
  Layers,
  BookOpen,
} from "lucide-react";
import {
  createStarterProject,
  loadDevLabProjects,
  saveDevLabProjects,
  type DevLabProject,
  type DevLabWorkspaceView,
} from "../types/devLab";
import { DeveloperLabPlannerView } from "./DeveloperLabPlannerView";
import { DeveloperLabBrowserView } from "./DeveloperLabBrowserView";
import { DeveloperLabSpecView } from "./DeveloperLabSpecView";
import {
  DEFAULT_STYLE_SHEET_CONTROLS,
  type DeveloperUIActionManifest,
  type UIStyleSheetControls,
} from "../../shared/uiShellSpec";

interface DeveloperLabOverlayProps {
  onClose: () => void;
  initialView?: DevLabWorkspaceView;
  styleControls?: UIStyleSheetControls;
  onStyleControlsChange?: (next: UIStyleSheetControls) => void;
  onDispatchUIAction?: (manifest: DeveloperUIActionManifest) => void;
}

function formatUpdated(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Just now";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function DeveloperLabOverlay({
  onClose,
  initialView = "projects",
  styleControls = DEFAULT_STYLE_SHEET_CONTROLS,
  onStyleControlsChange,
  onDispatchUIAction,
}: DeveloperLabOverlayProps) {
  const [projects, setProjects] = useState<DevLabProject[]>(() => loadDevLabProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const initial = loadDevLabProjects();
    return initial[0]?.id || "";
  });
  const [view, setView] = useState<DevLabWorkspaceView>(initialView);
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  // Add project form state
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Product Launch");
  const [newDescription, setNewDescription] = useState("");
  const [handoffPrompt, setHandoffPrompt] = useState<string | null>(null);

  useEffect(() => {
    saveDevLabProjects(projects);
  }, [projects]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0] || null;

  const updateActiveProject = (updater: (prev: DevLabProject) => DevLabProject) => {
    if (!activeProject) return;
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? updater(p) : p))
    );
  };

  const handleCreateProject = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = createStarterProject(
      newName.trim(),
      newDescription.trim() ||
        `Structured planning blueprint and live interactive web workspace for ${newName.trim()}.`,
      newCategory
    );
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(created.id);
    setNewName("");
    setNewDescription("");
    setShowNewProjectForm(false);
    setView("planner");
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeProjectId === id) {
        setActiveProjectId(next[0]?.id || "");
        if (next.length === 0) setView("projects");
      }
      return next;
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-40 bg-[var(--aios-surface-shell)] backdrop-blur-2xl flex flex-col pb-24 text-slate-900 dark:text-slate-100"
    >
      {/* Top Opaque Glass Header */}
      <header className="bg-[var(--aios-surface-shell)] backdrop-blur-2xl border-b border-[var(--aios-border-subtle)] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
            <Terminal className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-tight">
              AI OS · Developer Lab
            </div>
            <div className="flex items-center gap-2 min-w-0">
              {view === "spec" ? (
                <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight truncate">
                  UI Shell Spec & Action Builder
                </h1>
              ) : view === "projects" || !activeProject ? (
                <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight truncate">
                  Projects Workspace
                </h1>
              ) : (
                <select
                  value={activeProject.id}
                  onChange={(e) => setActiveProjectId(e.target.value)}
                  aria-label="Switch active project"
                  className="bg-transparent text-base font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight focus:outline-none cursor-pointer pr-2 max-w-[240px] truncate"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100">
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Center Mode Switcher */}
        <nav className="flex items-center gap-1 p-1 bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setView("projects")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              view === "projects"
                ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30"
                : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            <FolderKanban className="w-3.5 h-3.5" />
            <span>Projects ({projects.length})</span>
          </button>

          <button
            type="button"
            disabled={!activeProject}
            onClick={() => setView("planner")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
              view === "planner"
                ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30"
                : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            <Presentation className="w-3.5 h-3.5" />
            <span>Planner + Canvas</span>
          </button>

          <button
            type="button"
            disabled={!activeProject}
            onClick={() => setView("developer")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
              view === "developer"
                ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30"
                : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Developer + Browser</span>
          </button>

          <button
            type="button"
            onClick={() => setView("spec")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              view === "spec"
                ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-400/30"
                : "text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Shell Spec & Docs</span>
          </button>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setView("projects");
              setShowNewProjectForm(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Project</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] rounded-lg hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] transition-colors whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Desktop</span>
          </button>
        </div>
      </header>

      {/* BODY */}
      {view === "projects" && (
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Add Project Panel */}
            {showNewProjectForm && (
              <form
                onSubmit={handleCreateProject}
                className="rounded-2xl bg-[var(--aios-surface-elevated)] backdrop-blur-2xl border border-emerald-400/35 p-6 space-y-4 shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 font-display">
                      Create New Developer Lab Project
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Initializes a Planner + Canvas deck and a live Developer + Browser preview
                      environment.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewProjectForm(false)}
                    className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Project name
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g., Client Onboarding Portal"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Category
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:border-emerald-400/60 text-slate-900 dark:text-slate-100"
                    >
                      <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Product Launch">
                        Product Launch
                      </option>
                      <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Product Strategy">
                        Product Strategy
                      </option>
                      <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Developer SDK">
                        Developer SDK
                      </option>
                      <option className="bg-[var(--aios-surface-elevated)] text-slate-900 dark:text-slate-100" value="Web Application">
                        Web Application
                      </option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Goal & scope summary
                    </label>
                    <textarea
                      rows={2}
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Describe what you want to plan on the canvas and build in the live browser..."
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-900/[0.05] dark:bg-white/[0.05] border border-[var(--aios-border-subtle)] rounded-xl focus:outline-none focus:bg-white/[0.08] focus:border-emerald-400/60 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 resize-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowNewProjectForm(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.06] border border-[var(--aios-border-subtle)] text-slate-800 dark:text-slate-200 hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!newName.trim()}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors"
                  >
                    Create & Open Workspace
                  </button>
                </div>
              </form>
            )}

            {/* Projects List Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-display tracking-tight">
                  Your Projects
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                  Open any project in Planner + Canvas to architect decks & specs, or in Developer
                  + Browser to code and inspect live previews.
                </p>
              </div>
              {!showNewProjectForm && (
                <button
                  type="button"
                  onClick={() => setShowNewProjectForm(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.11] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 transition-colors whitespace-nowrap self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>New Project</span>
                </button>
              )}
            </div>

            {/* Projects Grid */}
            {projects.length === 0 ? (
              <div className="rounded-2xl bg-[var(--aios-surface-elevated)] border border-[var(--aios-border-subtle)] p-12 text-center space-y-3">
                <FolderKanban className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-base font-bold text-slate-900 dark:text-slate-100">No projects yet</div>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                  Create your first Developer Lab project to start planning on the canvas and
                  building inside the live browser.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewProjectForm(true)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
                >
                  Add First Project
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map((proj) => {
                  const slideCount = proj.artifacts.reduce(
                    (sum, a) => sum + (a.slides?.length || 0),
                    0
                  );
                  return (
                    <div
                      key={proj.id}
                      className={`rounded-2xl bg-[var(--aios-surface-elevated)] backdrop-blur-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                        proj.id === activeProject?.id
                          ? "border-emerald-400/40"
                          : "border-[var(--aios-border-subtle)] hover:border-white/20"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                              {proj.category}
                            </div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-display mt-0.5 truncate">
                              {proj.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(proj.id)}
                            title="Delete project"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 hover:bg-slate-900/[0.07] dark:hover:bg-white/[0.06] transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed line-clamp-2">
                          {proj.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400 pt-2 border-t border-[var(--aios-border-subtle)]">
                          <span className="inline-flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-slate-500" />
                            {slideCount} slides · {proj.artifacts.length} artifacts
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 text-slate-500" />
                            {proj.browserTabs.length} preview tab(s)
                          </span>
                          <span className="inline-flex items-center gap-1.5 ml-auto tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            {formatUpdated(proj.updatedAt)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProjectId(proj.id);
                            setView("planner");
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.06] hover:bg-slate-900/[0.1] dark:hover:bg-white/[0.12] border border-[var(--aios-border-subtle)] text-slate-900 dark:text-slate-100 transition-colors"
                        >
                          <Presentation className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Planner + Canvas</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProjectId(proj.id);
                            setView("developer");
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Dev + Browser</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {view === "planner" && activeProject && (
        <DeveloperLabPlannerView
          project={activeProject}
          onUpdateProject={updateActiveProject}
          onBackToProjects={() => setView("projects")}
          onHandOffToDeveloper={(prompt) => {
            setHandoffPrompt(prompt);
            setView("developer");
          }}
        />
      )}

      {view === "developer" && activeProject && (
        <DeveloperLabBrowserView
          project={activeProject}
          initialPrompt={handoffPrompt}
          onConsumeInitialPrompt={() => setHandoffPrompt(null)}
          onUpdateProject={updateActiveProject}
        />
      )}

      {view === "spec" && (
        <DeveloperLabSpecView
          styleControls={styleControls}
          onStyleControlsChange={(next) => onStyleControlsChange?.(next)}
          onDispatchUIAction={(manifest) => onDispatchUIAction?.(manifest)}
        />
      )}
    </motion.div>
  );
}
