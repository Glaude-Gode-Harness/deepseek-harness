import { useMemo, useState, FormEvent } from "react";
import { motion } from "motion/react";
import {
  Palette,
  Sliders,
  Layers,
  FileCode2,
  Sun,
  Moon,
  X,
  RotateCcw,
  Copy,
  Check,
  Download,
  BookmarkPlus,
  Trash2,
  Search,
  Monitor,
  Smartphone,
  Upload,
} from "lucide-react";
import {
  ACCENT_SWATCHES,
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  FONT_PAIRINGS,
  RADIUS_SCALES,
  SHELL_REGION_TOKEN_MATRIX,
  THEME_PRESETS,
  buildDesignTokenRecords,
  computeShellSpacingPx,
  getContrastRatio,
  getContrastingForeground,
  tokensToCssBlock,
  tokensToTailwindTheme,
  tokensToW3CJson,
  type ColorSchemeMode,
  type DesignThemeConfig,
  type DesignTokenCategory,
  type FontPairingId,
  type RadiusScaleId,
  type SavedCustomTheme,
} from "../../shared/uiShellTokens";
import {
  DEFAULT_STYLE_SHEET_CONTROLS,
  type UIStyleSheetControls,
  type UIStyleSheetId,
  type UIViewportMode,
} from "../../shared/uiShellSpec";
import {
  loadSavedCustomThemes,
  persistSavedCustomThemes,
  toggleColorSchemePreservingAccent,
} from "../lib/themeEngine";

type DesignTab = "theme" | "shell_spec" | "tokens" | "export";
type ExportFormat = "w3c_json" | "css" | "tailwind";

interface DesignSettingsOverlayProps {
  themeConfig: DesignThemeConfig;
  styleControls: UIStyleSheetControls;
  viewportMode: UIViewportMode;
  onThemeChange: (next: DesignThemeConfig) => void;
  onStyleControlsChange: (next: UIStyleSheetControls) => void;
  onViewportModeChange: (next: UIViewportMode) => void;
  onOpenShellSpec: () => void;
  onClose: () => void;
}

const TOKEN_CATEGORY_FILTERS: Array<{ id: "all" | DesignTokenCategory; label: string }> = [
  { id: "all", label: "All Tokens" },
  { id: "color_canvas", label: "Canvas" },
  { id: "color_surface", label: "Surfaces" },
  { id: "color_text", label: "Ink" },
  { id: "color_accent", label: "Accent" },
  { id: "glass_elevation", label: "Glass" },
  { id: "shell_geometry", label: "Geometry" },
  { id: "shell_ergonomics", label: "Ergonomics" },
  { id: "typography", label: "Typography" },
];

export function DesignSettingsOverlay({
  themeConfig,
  styleControls,
  viewportMode,
  onThemeChange,
  onStyleControlsChange,
  onViewportModeChange,
  onOpenShellSpec,
  onClose,
}: DesignSettingsOverlayProps) {
  const [activeTab, setActiveTab] = useState<DesignTab>("theme");
  const [tokenSearch, setTokenSearch] = useState("");
  const [tokenCategory, setTokenCategory] = useState<"all" | DesignTokenCategory>("all");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("w3c_json");
  const [savedThemes, setSavedThemes] = useState<SavedCustomTheme[]>(() => loadSavedCustomThemes());
  const [saveThemeName, setSaveThemeName] = useState("");
  const [importJsonText, setImportJsonText] = useState("");
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const tokenRecords = useMemo(
    () => buildDesignTokenRecords(themeConfig, styleControls, viewportMode),
    [themeConfig, styleControls, viewportMode]
  );

  const filteredTokens = useMemo(() => {
    const q = tokenSearch.trim().toLowerCase();
    return tokenRecords.filter((t) => {
      if (tokenCategory !== "all" && t.category !== tokenCategory) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.path.toLowerCase().includes(q) ||
        t.specSource.toLowerCase().includes(q) ||
        t.value.toLowerCase().includes(q)
      );
    });
  }, [tokenRecords, tokenSearch, tokenCategory]);

  const accentFg = useMemo(() => getContrastingForeground(themeConfig.accentHex), [themeConfig.accentHex]);
  const accentContrast = useMemo(
    () => getContrastRatio(themeConfig.accentHex, accentFg),
    [themeConfig.accentHex, accentFg]
  );
  const { containerPadPx, stackGapPx } = useMemo(
    () => computeShellSpacingPx(styleControls.whiteSpace),
    [styleControls.whiteSpace]
  );

  const exportContent = useMemo(() => {
    if (exportFormat === "w3c_json") {
      return tokensToW3CJson(themeConfig, styleControls, viewportMode);
    }
    if (exportFormat === "css") {
      return tokensToCssBlock(themeConfig, styleControls, viewportMode);
    }
    return tokensToTailwindTheme(themeConfig);
  }, [exportFormat, themeConfig, styleControls, viewportMode]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const handleDownloadExport = () => {
    const ext = exportFormat === "w3c_json" ? "json" : "css";
    const filename =
      exportFormat === "w3c_json"
        ? `aios-shell-tokens-${themeConfig.presetId}.tokens.json`
        : exportFormat === "css"
          ? `aios-shell-tokens-${themeConfig.presetId}.css`
          : `aios-tailwind-theme.css`;
    const blob = new Blob([exportContent], {
      type: ext === "json" ? "application/json" : "text/css",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSwitchMode = (targetMode: ColorSchemeMode) => {
    onThemeChange(toggleColorSchemePreservingAccent(themeConfig, targetMode));
  };

  const handleApplyPreset = (presetId: Exclude<DesignThemeConfig["presetId"], "custom">) => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onThemeChange({ ...preset.config });
    onStyleControlsChange({
      ...styleControls,
      styleSheet: preset.recommendedStyleSheet,
    });
  };

  const handleReset = () => {
    const base = themeConfig.mode === "light" ? DEFAULT_LIGHT_THEME : DEFAULT_DARK_THEME;
    onThemeChange({ ...base });
    onStyleControlsChange({ ...DEFAULT_STYLE_SHEET_CONTROLS });
    onViewportModeChange("Desktop");
  };

  const handleSaveCustomTheme = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = saveThemeName.trim();
    if (!trimmed) return;
    const entry: SavedCustomTheme = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      savedAt: new Date().toISOString(),
      config: { ...themeConfig, presetId: "custom", customName: trimmed },
      styleControls: { ...styleControls },
    };
    const next = [entry, ...savedThemes].slice(0, 12);
    setSavedThemes(next);
    persistSavedCustomThemes(next);
    setSaveThemeName("");
  };

  const handleDeleteSavedTheme = (id: string) => {
    const next = savedThemes.filter((t) => t.id !== id);
    setSavedThemes(next);
    persistSavedCustomThemes(next);
  };

  const handleImportThemeConfig = () => {
    setImportStatus(null);
    try {
      const parsed = JSON.parse(importJsonText) as Partial<DesignThemeConfig> & {
        config?: Partial<DesignThemeConfig>;
        styleControls?: Partial<UIStyleSheetControls>;
      };
      const rawCfg = parsed.config ?? parsed;
      if (!rawCfg || (rawCfg.mode !== "light" && rawCfg.mode !== "dark")) {
        setImportStatus("JSON must include mode ('light' or 'dark') and hex color fields.");
        return;
      }
      const fallback = rawCfg.mode === "light" ? DEFAULT_LIGHT_THEME : DEFAULT_DARK_THEME;
      onThemeChange({
        ...fallback,
        ...rawCfg,
        presetId: "custom",
      });
      if (parsed.styleControls) {
        onStyleControlsChange({ ...styleControls, ...parsed.styleControls });
      }
      setImportStatus("Custom theme applied to the active shell.");
      setImportJsonText("");
    } catch {
      setImportStatus("Unable to parse JSON. Paste a valid AI OS theme object.");
    }
  };

  const activePresetLabel =
    THEME_PRESETS.find((p) => p.id === themeConfig.presetId)?.name ||
    themeConfig.customName ||
    "Custom Theme";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 pb-24 flex flex-col aios-shell-surface"
      style={{ backgroundColor: "var(--aios-surface-shell)" }}
    >
      {/* Top Header Bar */}
      <header className="shrink-0 px-5 sm:px-8 py-4 border-b border-[var(--aios-border-subtle)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: "var(--aios-accent-soft)",
              borderColor: "var(--aios-accent-border)",
              color: "var(--aios-accent)",
            }}
          >
            <Palette className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight font-display text-[var(--aios-text-primary)] truncate">
              Design Settings & UI Shell Tokens
            </h1>
            <p className="text-xs text-[var(--aios-text-muted)] truncate">
              {activePresetLabel} · {themeConfig.mode === "light" ? "Light Mode" : "Dark Mode"} ·{" "}
              <span className="font-mono tabular-nums">{tokenRecords.length} live tokens</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Instant Light / Dark Mode Switch */}
          <div
            role="group"
            aria-label="Color Scheme Mode"
            className="flex items-center p-1 rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)]"
          >
            <button
              type="button"
              onClick={() => handleSwitchMode("light")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                themeConfig.mode === "light"
                  ? "aios-accent-button shadow-sm"
                  : "text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]"
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode("dark")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                themeConfig.mode === "dark"
                  ? "aios-accent-button shadow-sm"
                  : "text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]"
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Design Settings"
            className="p-2 rounded-xl border border-[var(--aios-border-subtle)] text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Sidebar Navigation */}
        <aside className="shrink-0 lg:w-64 border-b lg:border-b-0 lg:border-r border-[var(--aios-border-subtle)] p-3 lg:p-4 flex lg:flex-col gap-1.5 overflow-x-auto">
          {[
            { id: "theme" as DesignTab, label: "Theme & Appearance", icon: Palette, sub: "Presets, colors, glass & type" },
            { id: "shell_spec" as DesignTab, label: "UI Shell Ergonomics", icon: Sliders, sub: "Verbosity, whitespace & caps" },
            { id: "tokens" as DesignTab, label: "Token Inspector", icon: Layers, sub: `${tokenRecords.length} compiled CSS variables` },
            { id: "export" as DesignTab, label: "Export & Spec JSON", icon: FileCode2, sub: "W3C DTCG, CSS & Tailwind" },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors shrink-0 lg:w-full border ${
                  active
                    ? "border-[var(--aios-accent-border)] bg-[var(--aios-accent-soft)] text-[var(--aios-text-primary)]"
                    : "border-transparent text-[var(--aios-text-secondary)] hover:bg-[var(--aios-surface-hover)] hover:text-[var(--aios-text-primary)]"
                }`}
              >
                <Icon
                  className="w-4 h-4 shrink-0"
                  style={{ color: active ? "var(--aios-accent)" : undefined }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold whitespace-nowrap">{item.label}</div>
                  <div className="hidden lg:block text-[11px] text-[var(--aios-text-muted)] truncate">
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}

          <div className="hidden lg:block mt-auto pt-4 border-t border-[var(--aios-border-subtle)] space-y-2.5">
            <div className="text-[11px] text-[var(--aios-text-muted)] leading-relaxed">
              Every control updates live <span className="font-mono">--aios-*</span> tokens across the Desktop, Drawers, Canvas Apps, and Notifications.
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShellSpec();
              }}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)] transition-colors"
            >
              Open Full UI Shell Spec
            </button>
          </div>
        </aside>

        {/* Main Scrollable Content Area */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-8">
          {/* ============================================================== */}
          {/* TAB 1: THEME & APPEARANCE STUDIO                               */}
          {/* ============================================================== */}
          {activeTab === "theme" && (
            <div className="max-w-6xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              {/* Controls Column */}
              <div className="xl:col-span-7 space-y-8">
                {/* Section 1: Curated Presets */}
                <section>
                  <div className="flex items-baseline justify-between gap-4 mb-4">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                        Curated Theme Presets
                      </h2>
                      <p className="text-xs text-[var(--aios-text-muted)] mt-0.5">
                        Balanced Light and Dark themes tuned for WCAG AA contrast and opaque glass legibility.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {THEME_PRESETS.map((preset) => {
                      const selected = themeConfig.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyPreset(preset.id)}
                          className={`text-left p-3.5 rounded-xl border transition-all ${
                            selected
                              ? "border-[var(--aios-accent)] bg-[var(--aios-accent-soft)]"
                              : "border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] hover:border-[var(--aios-border-strong)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="text-xs font-bold text-[var(--aios-text-primary)] truncate">
                              {preset.name}
                            </span>
                            <span className="text-[11px] text-[var(--aios-text-muted)] shrink-0">
                              {preset.mode === "light" ? "Light" : "Dark"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mb-2.5">
                            {preset.swatches.map((hex, idx) => (
                              <span
                                key={idx}
                                className="h-5 flex-1 rounded-md border border-black/15 dark:border-white/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <p className="text-[11px] text-[var(--aios-text-muted)] leading-snug line-clamp-2">
                            {preset.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Section 2: Accent & Surface Colors */}
                <section className="pt-6 border-t border-[var(--aios-border-subtle)] space-y-5">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                      Color Palette & Contrast
                    </h2>
                    <p className="text-xs text-[var(--aios-text-muted)] mt-0.5">
                      Customize the primary accent, desktop canvas, and opaque glass shell surface. Button ink contrast is automatically calculated.
                    </p>
                  </div>

                  {/* Accent Swatches */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--aios-text-secondary)]">
                        Primary Accent
                      </span>
                      <span className="font-mono tabular-nums text-[var(--aios-text-muted)]">
                        {themeConfig.accentHex.toUpperCase()} · {accentContrast.toFixed(1)}:1{" "}
                        {accentContrast >= 4.5 ? "WCAG AA" : "Large AA"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {ACCENT_SWATCHES.map((sw) => {
                        const hex = themeConfig.mode === "light" ? sw.lightHex : sw.hex;
                        const isSelected = themeConfig.accentHex.toLowerCase() === hex.toLowerCase();
                        return (
                          <button
                            key={sw.name}
                            type="button"
                            onClick={() =>
                              onThemeChange({
                                ...themeConfig,
                                presetId: "custom",
                                accentHex: hex,
                              })
                            }
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                              isSelected
                                ? "border-[var(--aios-accent)] bg-[var(--aios-accent-soft)] text-[var(--aios-text-primary)]"
                                : "border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]"
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                            {sw.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Direct Color Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] cursor-pointer">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--aios-text-primary)]">
                          Accent Hex
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--aios-text-muted)]">
                          {themeConfig.accentHex}
                        </div>
                      </div>
                      <input
                        type="color"
                        value={themeConfig.accentHex}
                        onChange={(e) =>
                          onThemeChange({
                            ...themeConfig,
                            presetId: "custom",
                            accentHex: e.target.value,
                          })
                        }
                        className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] cursor-pointer">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--aios-text-primary)]">
                          Desktop Canvas
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--aios-text-muted)]">
                          {themeConfig.canvasBgHex}
                        </div>
                      </div>
                      <input
                        type="color"
                        value={themeConfig.canvasBgHex}
                        onChange={(e) =>
                          onThemeChange({
                            ...themeConfig,
                            presetId: "custom",
                            canvasBgHex: e.target.value,
                          })
                        }
                        className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] cursor-pointer">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--aios-text-primary)]">
                          Glass Surface
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[var(--aios-text-muted)]">
                          {themeConfig.surfaceBaseHex}
                        </div>
                      </div>
                      <input
                        type="color"
                        value={themeConfig.surfaceBaseHex}
                        onChange={(e) =>
                          onThemeChange({
                            ...themeConfig,
                            presetId: "custom",
                            surfaceBaseHex: e.target.value,
                          })
                        }
                        className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer shrink-0"
                      />
                    </label>
                  </div>
                </section>

                {/* Section 3: Glass, Radius, Typography & Motion */}
                <section className="pt-6 border-t border-[var(--aios-border-subtle)] space-y-5">
                  <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                    Opaque Glass, Geometry & Typography
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-semibold text-[var(--aios-text-secondary)]">
                          Glass Opacity
                        </span>
                        <span className="font-mono tabular-nums text-[var(--aios-text-muted)]">
                          {Math.round(themeConfig.glassOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={72}
                        max={98}
                        value={Math.round(themeConfig.glassOpacity * 100)}
                        onChange={(e) =>
                          onThemeChange({
                            ...themeConfig,
                            presetId: "custom",
                            glassOpacity: Number(e.target.value) / 100,
                          })
                        }
                        className="w-full accent-[var(--aios-accent)] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-semibold text-[var(--aios-text-secondary)]">
                          Backdrop Blur
                        </span>
                        <span className="font-mono tabular-nums text-[var(--aios-text-muted)]">
                          {themeConfig.glassBlurPx}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={36}
                        value={themeConfig.glassBlurPx}
                        onChange={(e) =>
                          onThemeChange({
                            ...themeConfig,
                            presetId: "custom",
                            glassBlurPx: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[var(--aios-accent)] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Corner Radius Scale */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <div className="text-xs font-semibold text-[var(--aios-text-secondary)] mb-2">
                        Corner Radius Scale
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(Object.keys(RADIUS_SCALES) as RadiusScaleId[]).map((rKey) => {
                          const active = themeConfig.radiusScale === rKey;
                          return (
                            <button
                              key={rKey}
                              type="button"
                              onClick={() =>
                                onThemeChange({
                                  ...themeConfig,
                                  presetId: "custom",
                                  radiusScale: rKey,
                                })
                              }
                              className={`px-3 py-2 text-xs font-semibold border transition-colors ${
                                active
                                  ? "border-[var(--aios-accent)] bg-[var(--aios-accent-soft)] text-[var(--aios-text-primary)]"
                                  : "border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[var(--aios-text-secondary)]"
                              }`}
                              style={{ borderRadius: RADIUS_SCALES[rKey].sm }}
                            >
                              {RADIUS_SCALES[rKey].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-semibold text-[var(--aios-text-secondary)]">
                          Type Scale
                        </span>
                        <span className="font-mono tabular-nums text-[var(--aios-text-muted)]">
                          {Math.round(themeConfig.fontScale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={94}
                        max={108}
                        value={Math.round(themeConfig.fontScale * 100)}
                        onChange={(e) =>
                          onThemeChange({
                            ...themeConfig,
                            presetId: "custom",
                            fontScale: Number(e.target.value) / 100,
                          })
                        }
                        className="w-full accent-[var(--aios-accent)] cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Font Pairing */}
                  <div>
                    <div className="text-xs font-semibold text-[var(--aios-text-secondary)] mb-2">
                      Typography Pairing
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {(Object.keys(FONT_PAIRINGS) as FontPairingId[]).map((fKey) => {
                        const pair = FONT_PAIRINGS[fKey];
                        const active = themeConfig.fontPairing === fKey;
                        return (
                          <button
                            key={fKey}
                            type="button"
                            onClick={() =>
                              onThemeChange({
                                ...themeConfig,
                                presetId: "custom",
                                fontPairing: fKey,
                              })
                            }
                            className={`text-left p-3 rounded-xl border transition-colors ${
                              active
                                ? "border-[var(--aios-accent)] bg-[var(--aios-accent-soft)]"
                                : "border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] hover:border-[var(--aios-border-strong)]"
                            }`}
                          >
                            <div
                              className="text-xs font-bold text-[var(--aios-text-primary)] truncate"
                              style={{ fontFamily: pair.display }}
                            >
                              {pair.label}
                            </div>
                            <div className="text-[11px] text-[var(--aios-text-muted)] mt-0.5 truncate">
                              {pair.note}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Ambient Motion Toggle */}
                  <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)]">
                    <div>
                      <div className="text-xs font-semibold text-[var(--aios-text-primary)]">
                        Active Desktop Ambient Motion
                      </div>
                      <div className="text-[11px] text-[var(--aios-text-muted)]">
                        Subtle slow atmospheric drift behind opaque glass shells (automatically disabled under prefers-reduced-motion).
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onThemeChange({
                          ...themeConfig,
                          ambientMotion: !themeConfig.ambientMotion,
                        })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        themeConfig.ambientMotion
                          ? "aios-accent-button"
                          : "border border-[var(--aios-border-subtle)] text-[var(--aios-text-secondary)]"
                      }`}
                    >
                      {themeConfig.ambientMotion ? "Motion On" : "Still Canvas"}
                    </button>
                  </div>
                </section>

                {/* Section 4: Save Custom Theme */}
                <section className="pt-6 border-t border-[var(--aios-border-subtle)] space-y-4">
                  <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                    Saved Custom Themes
                  </h2>

                  <form onSubmit={handleSaveCustomTheme} className="flex gap-2">
                    <input
                      type="text"
                      value={saveThemeName}
                      onChange={(e) => setSaveThemeName(e.target.value)}
                      placeholder="Name this theme (e.g., Proximity Daylight)"
                      className="flex-1 px-3.5 py-2 rounded-xl text-xs bg-[var(--aios-surface-subtle)] border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] placeholder:text-[var(--aios-text-muted)] focus:outline-none focus:border-[var(--aios-accent)]"
                    />
                    <button
                      type="submit"
                      disabled={!saveThemeName.trim()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold aios-accent-button disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      Save Theme
                    </button>
                  </form>

                  {savedThemes.length === 0 ? (
                    <p className="text-xs text-[var(--aios-text-muted)]">
                      No custom themes saved yet. Tune any colors, glass blur, or shell ergonomics above and save a reusable snapshot.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--aios-border-subtle)] border border-[var(--aios-border-subtle)] rounded-xl overflow-hidden">
                      {savedThemes.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[var(--aios-surface-subtle)]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/15"
                                style={{ backgroundColor: item.config.canvasBgHex }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/15"
                                style={{ backgroundColor: item.config.accentHex }}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[var(--aios-text-primary)] truncate">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-[var(--aios-text-muted)]">
                                {item.config.mode === "light" ? "Light" : "Dark"} ·{" "}
                                {item.styleControls.styleSheet}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onThemeChange({ ...item.config });
                                onStyleControlsChange({ ...item.styleControls });
                              }}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)]"
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSavedTheme(item.id)}
                              aria-label={`Delete ${item.name}`}
                              className="p-1.5 rounded-lg text-[var(--aios-text-muted)] hover:text-[var(--aios-status-danger)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Live Interactive Shell Preview Column */}
              <div className="xl:col-span-5 xl:sticky xl:top-0 space-y-4">
                <div className="text-xs font-semibold text-[var(--aios-text-secondary)]">
                  Live Shell Surface Preview
                </div>

                <div
                  className="relative overflow-hidden border border-[var(--aios-border-subtle)] p-5 space-y-4"
                  style={{
                    backgroundColor: "var(--aios-canvas-bg)",
                    borderRadius: "var(--aios-shell-radius-xl)",
                  }}
                >
                  {/* Mini atmospheric canvas glow */}
                  <div
                    className="pointer-events-none absolute -top-12 -left-10 w-44 h-44 rounded-full blur-3xl"
                    style={{ backgroundColor: "var(--aios-ambient-a)" }}
                  />
                  <div
                    className="pointer-events-none absolute -bottom-10 -right-8 w-44 h-44 rounded-full blur-3xl"
                    style={{ backgroundColor: "var(--aios-ambient-b)" }}
                  />

                  {/* Mini Floating Header */}
                  <div
                    className="relative p-3.5 border flex items-center justify-between gap-3 aios-elevated-surface"
                    style={{ borderRadius: "var(--aios-shell-radius-lg)" }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold font-display text-[var(--aios-text-primary)] truncate">
                        Personal Advisor
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--aios-text-muted)]">
                        1/4 agents · Stage 2/4 · 74% ready
                      </div>
                    </div>
                    <span
                      className="px-2.5 py-1 text-[11px] font-semibold shrink-0 aios-accent-button"
                      style={{ borderRadius: "var(--aios-shell-radius-sm)" }}
                    >
                      Marketplace
                    </span>
                  </div>

                  {/* Mini Notification Canvas */}
                  <div
                    className="relative border aios-elevated-surface"
                    style={{
                      padding: "var(--aios-shell-pad-container)",
                      borderRadius: "var(--aios-shell-radius-lg)",
                    }}
                  >
                    <div className="text-xs font-bold font-display text-[var(--aios-text-primary)]">
                      Compact Notification Canvas
                    </div>
                    <p className="text-[11px] text-[var(--aios-text-secondary)] mt-1 leading-relaxed">
                      Class: Notifications · Target: Center · Padding{" "}
                      <span className="font-mono tabular-nums">{containerPadPx}px</span> · Gap{" "}
                      <span className="font-mono tabular-nums">{stackGapPx}px</span>
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <span
                        className="px-3 py-1.5 text-xs font-semibold aios-accent-button"
                        style={{ borderRadius: "var(--aios-shell-radius-sm)" }}
                      >
                        Approve Gate
                      </span>
                      <span
                        className="px-3 py-1.5 text-xs font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-secondary)]"
                        style={{ borderRadius: "var(--aios-shell-radius-sm)" }}
                      >
                        Dismiss
                      </span>
                    </div>
                  </div>

                  {/* Mini Semantic Status Row */}
                  <div
                    className="relative p-3 border border-[var(--aios-border-subtle)] aios-shell-surface flex items-center justify-between text-[11px] font-mono tabular-nums"
                    style={{ borderRadius: "var(--aios-shell-radius-md)" }}
                  >
                    <span style={{ color: "var(--aios-status-nominal)" }}>Enforce OK</span>
                    <span style={{ color: "var(--aios-status-warning)" }}>Observe 2</span>
                    <span style={{ color: "var(--aios-status-danger)" }}>Halt 0</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: UI SHELL SPEC ERGONOMICS                                */}
          {/* ============================================================== */}
          {activeTab === "shell_spec" && (
            <div className="max-w-5xl mx-auto space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Style Sheet Preset & Viewport Mode */}
                <div className="space-y-4">
                  <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                    Style Sheet & Viewport Target
                  </h2>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--aios-text-secondary)]">
                      Active Style Sheet
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "aios-opaque-glass", label: "Opaque Glass" },
                          { id: "aios-high-contrast", label: "High Contrast" },
                          { id: "aios-compact-ops", label: "Compact Ops" },
                        ] as Array<{ id: UIStyleSheetId; label: string }>
                      ).map((sheet) => {
                        const active = styleControls.styleSheet === sheet.id;
                        return (
                          <button
                            key={sheet.id}
                            type="button"
                            onClick={() =>
                              onStyleControlsChange({ ...styleControls, styleSheet: sheet.id })
                            }
                            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                              active
                                ? "border-[var(--aios-accent)] bg-[var(--aios-accent-soft)] text-[var(--aios-text-primary)]"
                                : "border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[var(--aios-text-secondary)]"
                            }`}
                          >
                            {sheet.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--aios-text-secondary)]">
                      Viewport Mode Token
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(["Desktop", "Mobile"] as UIViewportMode[]).map((vm) => {
                        const active = viewportMode === vm;
                        return (
                          <button
                            key={vm}
                            type="button"
                            onClick={() => onViewportModeChange(vm)}
                            className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                              active
                                ? "border-[var(--aios-accent)] bg-[var(--aios-accent-soft)] text-[var(--aios-text-primary)]"
                                : "border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[var(--aios-text-secondary)]"
                            }`}
                          >
                            {vm === "Desktop" ? (
                              <Monitor className="w-3.5 h-3.5" />
                            ) : (
                              <Smartphone className="w-3.5 h-3.5" />
                            )}
                            {vm}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Verbosity / White Space / Max Actions */}
                <div className="space-y-4">
                  <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                    Runtime Ergonomic Sliders
                  </h2>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-[var(--aios-text-secondary)]">
                        Verbosity (0–10)
                      </span>
                      <span className="font-mono tabular-nums text-[var(--aios-text-muted)]">
                        {styleControls.verbosity}/10 ·{" "}
                        {styleControls.verbosity <= 3
                          ? "Minimal"
                          : styleControls.verbosity <= 7
                            ? "Balanced"
                            : "Diagnostic"}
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
                      className="w-full accent-[var(--aios-accent)] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-[var(--aios-text-secondary)]">
                        White Space (0–10)
                      </span>
                      <span className="font-mono tabular-nums text-[var(--aios-text-muted)]">
                        {styleControls.whiteSpace}/10 · pad {containerPadPx}px · gap {stackGapPx}px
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
                      className="w-full accent-[var(--aios-accent)] cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-[var(--aios-text-secondary)]">
                        Max Actions Per Screen (0–100)
                      </span>
                      <span className="font-mono tabular-nums text-[var(--aios-text-muted)]">
                        {styleControls.maxActionsPerScreen} actions cap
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
                      className="w-full accent-[var(--aios-accent)] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Shell Class -> Token Binding Table */}
              <div className="pt-6 border-t border-[var(--aios-border-subtle)] space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                    UI Shell Class & Target Token Matrix
                  </h2>
                  <p className="text-xs text-[var(--aios-text-muted)] mt-0.5">
                    Every developer-defined Class, Target, and Trigger Action binds automatically to these live design tokens.
                  </p>
                </div>

                <div className="overflow-x-auto border border-[var(--aios-border-subtle)] rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[var(--aios-text-muted)]">
                        <th className="py-2.5 px-4 font-semibold">Class</th>
                        <th className="py-2.5 px-4 font-semibold">Sub Classes</th>
                        <th className="py-2.5 px-4 font-semibold">Target · Action</th>
                        <th className="py-2.5 px-4 font-semibold">Surface Token</th>
                        <th className="py-2.5 px-4 font-semibold">Geometry Token</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--aios-border-subtle)]">
                      {SHELL_REGION_TOKEN_MATRIX.map((row) => (
                        <tr key={`${row.uiClass}-${row.target}-${row.subClass}`}>
                          <td className="py-3 px-4 font-semibold text-[var(--aios-text-primary)] whitespace-nowrap">
                            {row.uiClass}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--aios-text-secondary)]">
                            {row.subClass}
                          </td>
                          <td className="py-3 px-4 text-[var(--aios-text-secondary)] whitespace-nowrap">
                            {row.target} · {row.trigger}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--aios-accent)] whitespace-nowrap">
                            {row.surfaceToken}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[var(--aios-text-muted)]">
                            {row.geometryToken}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: LIVE TOKEN INSPECTOR                                    */}
          {/* ============================================================== */}
          {activeTab === "tokens" && (
            <div className="max-w-6xl mx-auto space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[var(--aios-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={tokenSearch}
                    onChange={(e) => setTokenSearch(e.target.value)}
                    placeholder="Filter tokens by CSS var, W3C path, or spec source..."
                    className="w-full pl-10 pr-4 py-2 rounded-xl text-xs bg-[var(--aios-surface-subtle)] border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] placeholder:text-[var(--aios-text-muted)] focus:outline-none focus:border-[var(--aios-accent)]"
                  />
                </div>
                <div className="text-xs font-mono tabular-nums text-[var(--aios-text-muted)]">
                  Showing {filteredTokens.length} of {tokenRecords.length} tokens
                </div>
              </div>

              {/* Category Filter Bar */}
              <div className="flex flex-wrap items-center gap-1.5">
                {TOKEN_CATEGORY_FILTERS.map((cat) => {
                  const active = tokenCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTokenCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "aios-accent-button"
                          : "border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {/* Tokens Data Table */}
              <div className="overflow-x-auto border border-[var(--aios-border-subtle)] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[var(--aios-text-muted)]">
                      <th className="py-2.5 px-4 font-semibold">CSS Token</th>
                      <th className="py-2.5 px-4 font-semibold">Resolved Value</th>
                      <th className="py-2.5 px-4 font-semibold">UI Shell Spec Source</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Copy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--aios-border-subtle)]">
                    {filteredTokens.map((tok) => (
                      <tr key={tok.name} className="hover:bg-[var(--aios-surface-hover)] transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="font-mono font-semibold text-[var(--aios-text-primary)]">
                            {tok.name}
                          </div>
                          <div className="text-[11px] text-[var(--aios-text-muted)] font-mono">
                            {tok.path}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            {tok.type === "color" && (
                              <span
                                className="w-5 h-5 rounded-md border border-black/15 dark:border-white/20 shrink-0"
                                style={{ backgroundColor: tok.value }}
                              />
                            )}
                            <span className="font-mono tabular-nums text-[11px] text-[var(--aios-text-secondary)] break-all">
                              {tok.value}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="text-[var(--aios-text-primary)] font-medium">
                            {tok.specSource}
                          </div>
                          <div className="text-[11px] text-[var(--aios-text-muted)]">
                            {tok.description}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleCopy(tok.name, `var(${tok.name})`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--aios-border-subtle)] text-[11px] font-mono text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]"
                          >
                            {copiedKey === tok.name ? (
                              <>
                                <Check className="w-3 h-3" style={{ color: "var(--aios-status-nominal)" }} />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                var()
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: EXPORT & IMPORT TOKENS                                  */}
          {/* ============================================================== */}
          {activeTab === "export" && (
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 p-1 rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)]">
                  {(
                    [
                      { id: "w3c_json", label: "W3C DTCG JSON" },
                      { id: "css", label: "CSS Variables" },
                      { id: "tailwind", label: "Tailwind v4 @theme" },
                    ] as Array<{ id: ExportFormat; label: string }>
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setExportFormat(fmt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        exportFormat === fmt.id
                          ? "aios-accent-button"
                          : "text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)]"
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy("export_bundle", exportContent)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] hover:bg-[var(--aios-surface-hover)]"
                  >
                    {copiedKey === "export_bundle" ? (
                      <Check className="w-3.5 h-3.5" style={{ color: "var(--aios-status-nominal)" }} />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedKey === "export_bundle" ? "Copied" : "Copy Output"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadExport}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold aios-accent-button"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download File
                  </button>
                </div>
              </div>

              <pre className="p-4 rounded-xl border border-[var(--aios-border-subtle)] bg-[var(--aios-surface-subtle)] text-[11px] font-mono text-[var(--aios-text-secondary)] overflow-x-auto max-h-[420px] leading-relaxed">
                {exportContent}
              </pre>

              {/* Quick Theme Config JSON Import */}
              <div className="pt-6 border-t border-[var(--aios-border-subtle)] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--aios-text-primary)] font-display">
                      Import Theme Snapshot JSON
                    </h3>
                    <p className="text-xs text-[var(--aios-text-muted)]">
                      Paste a shared AI OS theme JSON object or copy your current config to share across workspaces.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        "current_theme_json",
                        JSON.stringify({ config: themeConfig, styleControls }, null, 2)
                      )
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--aios-border-subtle)] text-[var(--aios-text-secondary)] hover:text-[var(--aios-text-primary)] whitespace-nowrap shrink-0"
                  >
                    {copiedKey === "current_theme_json" ? "Copied Snapshot" : "Copy Active JSON"}
                  </button>
                </div>

                <textarea
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  rows={4}
                  placeholder='{"mode":"light","accentHex":"#059669","canvasBgHex":"#e9eef5","surfaceBaseHex":"#f8fafc"}'
                  className="w-full p-3 rounded-xl text-xs font-mono bg-[var(--aios-surface-subtle)] border border-[var(--aios-border-subtle)] text-[var(--aios-text-primary)] placeholder:text-[var(--aios-text-muted)] focus:outline-none focus:border-[var(--aios-accent)]"
                />

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--aios-text-muted)]">
                    {importStatus || "Applies immediately and persists in local preferences."}
                  </span>
                  <button
                    type="button"
                    disabled={!importJsonText.trim()}
                    onClick={handleImportThemeConfig}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold aios-accent-button disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Apply JSON
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
