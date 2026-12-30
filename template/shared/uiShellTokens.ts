import type {
  UIActionClass,
  UIStyleSheetControls,
  UIStyleSheetId,
  UITargetRegion,
  UIViewportMode,
} from "./uiShellSpec";

export type ColorSchemeMode = "dark" | "light";

export type RadiusScaleId = "sharp" | "balanced" | "soft";

export type FontPairingId = "jakarta-dm" | "outfit-dm" | "manrope-clean";

export type ThemePresetId =
  | "midnight-glass"
  | "daylight-porcelain"
  | "arctic-studio"
  | "warm-sandstone"
  | "obsidian-contrast"
  | "deep-cobalt"
  | "custom";

export interface DesignThemeConfig {
  mode: ColorSchemeMode;
  presetId: ThemePresetId;
  customName?: string;
  accentHex: string;
  canvasBgHex: string;
  surfaceBaseHex: string;
  glassOpacity: number; // 0.72 - 0.98
  glassBlurPx: number; // 8 - 36
  radiusScale: RadiusScaleId;
  fontPairing: FontPairingId;
  fontScale: number; // 0.94 - 1.08
  ambientMotion: boolean;
}

export interface SavedCustomTheme {
  id: string;
  name: string;
  savedAt: string;
  config: DesignThemeConfig;
  styleControls: UIStyleSheetControls;
}

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, "custom">;
  name: string;
  mode: ColorSchemeMode;
  description: string;
  recommendedStyleSheet: UIStyleSheetId;
  config: DesignThemeConfig;
  swatches: [string, string, string];
}

export type DesignTokenCategory =
  | "color_canvas"
  | "color_surface"
  | "color_text"
  | "color_accent"
  | "glass_elevation"
  | "shell_geometry"
  | "shell_ergonomics"
  | "typography";

export interface DesignTokenRecord {
  name: string; // e.g. --aios-surface-shell
  path: string; // W3C DTCG path e.g. color.surface.shell
  category: DesignTokenCategory;
  categoryLabel: string;
  type: "color" | "dimension" | "number" | "fontFamily" | "shadow" | "duration";
  value: string;
  specSource: string;
  description: string;
}

export const DESIGN_THEME_STORAGE_KEY = "aios_design_theme_v1";
export const SAVED_CUSTOM_THEMES_STORAGE_KEY = "aios_saved_custom_themes_v1";

export const ACCENT_SWATCHES: Array<{ name: string; hex: string; lightHex: string }> = [
  { name: "Emerald", hex: "#10b981", lightHex: "#059669" },
  { name: "Cobalt", hex: "#38bdf8", lightHex: "#0284c7" },
  { name: "Teal", hex: "#14b8a6", lightHex: "#0f766e" },
  { name: "Indigo", hex: "#818cf8", lightHex: "#4f46e5" },
  { name: "Amber", hex: "#f59e0b", lightHex: "#b45309" },
  { name: "Rose", hex: "#fb7185", lightHex: "#e11d48" },
];

export const FONT_PAIRINGS: Record<
  FontPairingId,
  { label: string; display: string; sans: string; mono: string; note: string }
> = {
  "jakarta-dm": {
    label: "Plus Jakarta Sans + DM Sans",
    display: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    sans: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    note: "Default AI OS executive clarity",
  },
  "outfit-dm": {
    label: "Outfit + DM Sans",
    display: '"Outfit", ui-sans-serif, system-ui, sans-serif',
    sans: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    note: "Geometric architectural headlines",
  },
  "manrope-clean": {
    label: "Manrope System",
    display: '"Manrope", ui-sans-serif, system-ui, sans-serif',
    sans: '"Manrope", ui-sans-serif, system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
    note: "High-density operational console",
  },
};

export const RADIUS_SCALES: Record<
  RadiusScaleId,
  { label: string; sm: string; md: string; lg: string; xl: string }
> = {
  sharp: { label: "Sharp", sm: "6px", md: "8px", lg: "10px", xl: "12px" },
  balanced: { label: "Balanced", sm: "8px", md: "12px", lg: "16px", xl: "22px" },
  soft: { label: "Soft", sm: "10px", md: "16px", lg: "22px", xl: "28px" },
};

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: "midnight-glass",
    name: "Midnight Glass",
    mode: "dark",
    description: "Deep navy-slate desktop with opaque dark-glass panels and emerald accents.",
    recommendedStyleSheet: "aios-opaque-glass",
    swatches: ["#080e1a", "#0b1322", "#10b981"],
    config: {
      mode: "dark",
      presetId: "midnight-glass",
      accentHex: "#10b981",
      canvasBgHex: "#080e1a",
      surfaceBaseHex: "#0b1322",
      glassOpacity: 0.88,
      glassBlurPx: 24,
      radiusScale: "balanced",
      fontPairing: "jakarta-dm",
      fontScale: 1,
      ambientMotion: true,
    },
  },
  {
    id: "daylight-porcelain",
    name: "Daylight Porcelain",
    mode: "light",
    description: "Soft cool-porcelain desktop with frosted light-glass shells and deep emerald ink.",
    recommendedStyleSheet: "aios-opaque-glass",
    swatches: ["#e9eef5", "#f8fafc", "#059669"],
    config: {
      mode: "light",
      presetId: "daylight-porcelain",
      accentHex: "#059669",
      canvasBgHex: "#e9eef5",
      surfaceBaseHex: "#f8fafc",
      glassOpacity: 0.88,
      glassBlurPx: 24,
      radiusScale: "balanced",
      fontPairing: "jakarta-dm",
      fontScale: 1,
      ambientMotion: true,
    },
  },
  {
    id: "arctic-studio",
    name: "Arctic Studio",
    mode: "light",
    description: "Crisp architectural studio light surfaces with calibrated cobalt primary controls.",
    recommendedStyleSheet: "aios-compact-ops",
    swatches: ["#edf2f7", "#ffffff", "#0284c7"],
    config: {
      mode: "light",
      presetId: "arctic-studio",
      accentHex: "#0284c7",
      canvasBgHex: "#edf2f7",
      surfaceBaseHex: "#ffffff",
      glassOpacity: 0.92,
      glassBlurPx: 20,
      radiusScale: "sharp",
      fontPairing: "manrope-clean",
      fontScale: 1,
      ambientMotion: true,
    },
  },
  {
    id: "warm-sandstone",
    name: "Warm Sandstone",
    mode: "light",
    description: "Low-glare stone paper canvas with quiet frosted panels and deep teal accents.",
    recommendedStyleSheet: "aios-opaque-glass",
    swatches: ["#eeece7", "#faf9f6", "#0f766e"],
    config: {
      mode: "light",
      presetId: "warm-sandstone",
      accentHex: "#0f766e",
      canvasBgHex: "#eeece7",
      surfaceBaseHex: "#faf9f6",
      glassOpacity: 0.9,
      glassBlurPx: 22,
      radiusScale: "soft",
      fontPairing: "outfit-dm",
      fontScale: 1,
      ambientMotion: true,
    },
  },
  {
    id: "obsidian-contrast",
    name: "Obsidian Contrast",
    mode: "dark",
    description: "High-contrast dark operations console with crisp structural borders.",
    recommendedStyleSheet: "aios-high-contrast",
    swatches: ["#050911", "#09111f", "#34d399"],
    config: {
      mode: "dark",
      presetId: "obsidian-contrast",
      accentHex: "#34d399",
      canvasBgHex: "#050911",
      surfaceBaseHex: "#09111f",
      glassOpacity: 0.96,
      glassBlurPx: 20,
      radiusScale: "sharp",
      fontPairing: "manrope-clean",
      fontScale: 1,
      ambientMotion: false,
    },
  },
  {
    id: "deep-cobalt",
    name: "Deep Cobalt",
    mode: "dark",
    description: "Atmospheric midnight-indigo glass with calibrated sky-blue accents.",
    recommendedStyleSheet: "aios-opaque-glass",
    swatches: ["#091022", "#0f1930", "#38bdf8"],
    config: {
      mode: "dark",
      presetId: "deep-cobalt",
      accentHex: "#38bdf8",
      canvasBgHex: "#091022",
      surfaceBaseHex: "#0f1930",
      glassOpacity: 0.88,
      glassBlurPx: 26,
      radiusScale: "balanced",
      fontPairing: "outfit-dm",
      fontScale: 1,
      ambientMotion: true,
    },
  },
];

export const DEFAULT_DARK_THEME: DesignThemeConfig = THEME_PRESETS[0].config;
export const DEFAULT_LIGHT_THEME: DesignThemeConfig = THEME_PRESETS[1].config;

// ============================================================================
// COLOR & WCAG CONTRAST MATH
// ============================================================================

export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.trim().replace(/^#/, "");
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) {
    return { r: 16, g: 185, b: 129 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = parseHexRgb(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${Number(clamped.toFixed(3))})`;
}

export function shiftHexBrightness(hex: string, amount: number): string {
  const { r, g, b } = parseHexRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, "0");
  return `#${toHex(r + amount)}${toHex(g + amount)}${toHex(b + amount)}`;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getContrastingForeground(bgHex: string): string {
  const whiteContrast = getContrastRatio(bgHex, "#ffffff");
  const darkContrast = getContrastRatio(bgHex, "#09111f");
  return whiteContrast >= darkContrast ? "#ffffff" : "#09111f";
}

// ============================================================================
// UI SHELL SPEC -> DESIGN TOKENS COMPILER
// ============================================================================

export function computeShellSpacingPx(whiteSpace: number): {
  containerPadPx: number;
  stackGapPx: number;
} {
  const clamped = Math.max(0, Math.min(10, Math.round(whiteSpace)));
  // Maps 0..10 -> 12px..28px container padding and 6px..20px stack gap
  const containerPadPx = Math.round(12 + clamped * 1.6);
  const stackGapPx = Math.round(6 + clamped * 1.4);
  return { containerPadPx, stackGapPx };
}

export function buildDesignTokenRecords(
  theme: DesignThemeConfig,
  styleControls: UIStyleSheetControls,
  viewportMode: UIViewportMode
): DesignTokenRecord[] {
  const isLight = theme.mode === "light";
  const font = FONT_PAIRINGS[theme.fontPairing] || FONT_PAIRINGS["jakarta-dm"];
  const radius = RADIUS_SCALES[theme.radiusScale] || RADIUS_SCALES.balanced;
  const { containerPadPx, stackGapPx } = computeShellSpacingPx(styleControls.whiteSpace);

  // Adjust glass opacity slightly if style sheet is high-contrast or compact-ops
  const effectiveOpacity =
    styleControls.styleSheet === "aios-high-contrast"
      ? Math.min(0.98, theme.glassOpacity + 0.07)
      : styleControls.styleSheet === "aios-compact-ops"
        ? Math.min(0.96, theme.glassOpacity + 0.04)
        : theme.glassOpacity;

  const accentFg = getContrastingForeground(theme.accentHex);
  const accentHover = isLight
    ? shiftHexBrightness(theme.accentHex, -16)
    : shiftHexBrightness(theme.accentHex, 18);

  const surfaceShell = hexToRgba(theme.surfaceBaseHex, effectiveOpacity);
  const surfaceElevated = isLight
    ? hexToRgba("#ffffff", Math.min(0.98, effectiveOpacity + 0.05))
    : hexToRgba(shiftHexBrightness(theme.surfaceBaseHex, 12), Math.min(0.96, effectiveOpacity + 0.03));
  const surfaceSubtle = isLight
    ? "rgba(15, 23, 42, 0.04)"
    : "rgba(255, 255, 255, 0.045)";
  const surfaceHover = isLight
    ? "rgba(15, 23, 42, 0.075)"
    : "rgba(255, 255, 255, 0.09)";

  const borderSubtle =
    styleControls.styleSheet === "aios-high-contrast"
      ? isLight
        ? "rgba(15, 23, 42, 0.24)"
        : hexToRgba(theme.accentHex, 0.36)
      : isLight
        ? "rgba(15, 23, 42, 0.11)"
        : "rgba(255, 255, 255, 0.11)";

  const borderStrong = isLight
    ? "rgba(15, 23, 42, 0.2)"
    : "rgba(255, 255, 255, 0.2)";

  const textPrimary = isLight ? "#0f172a" : "#f1f5f9";
  const textSecondary = isLight ? "#334155" : "#cbd5e1";
  const textMuted = isLight ? "#64748b" : "#94a3b8";

  const canvasGrid = isLight
    ? "rgba(15, 23, 42, 0.06)"
    : "rgba(148, 163, 184, 0.075)";

  const ambientA = isLight
    ? hexToRgba(theme.accentHex, 0.14)
    : "rgba(29, 78, 128, 0.32)";
  const ambientB = isLight
    ? "rgba(56, 189, 248, 0.15)"
    : hexToRgba(theme.accentHex, 0.17);
  const ambientC = isLight
    ? "rgba(148, 163, 184, 0.18)"
    : "rgba(56, 189, 248, 0.12)";

  const backdropScrim = isLight
    ? "rgba(15, 23, 42, 0.24)"
    : "rgba(0, 0, 0, 0.48)";

  const shadowSurface = isLight
    ? "0 16px 38px -12px rgba(15, 23, 42, 0.14)"
    : "0 18px 42px -12px rgba(0, 0, 0, 0.62)";

  const drawerWidth = viewportMode === "Mobile" ? "100%" : "400px";
  const notifMaxWidth = viewportMode === "Mobile" ? "94vw" : "460px";

  return [
    // Color: Canvas
    {
      name: "--aios-canvas-bg",
      path: "color.canvas.background",
      category: "color_canvas",
      categoryLabel: "Canvas & Atmosphere",
      type: "color",
      value: theme.canvasBgHex,
      specSource: "Screens · Desktop",
      description: "Primary desktop viewport backdrop behind all floating shells.",
    },
    {
      name: "--aios-canvas-grid",
      path: "color.canvas.grid",
      category: "color_canvas",
      categoryLabel: "Canvas & Atmosphere",
      type: "color",
      value: canvasGrid,
      specSource: "Screens · Desktop",
      description: "Architectural 48px background grid hairlines.",
    },
    {
      name: "--aios-ambient-a",
      path: "color.canvas.ambientA",
      category: "color_canvas",
      categoryLabel: "Canvas & Atmosphere",
      type: "color",
      value: ambientA,
      specSource: "Screens · Desktop",
      description: "Primary slow-drifting ambient motion field.",
    },
    {
      name: "--aios-ambient-b",
      path: "color.canvas.ambientB",
      category: "color_canvas",
      categoryLabel: "Canvas & Atmosphere",
      type: "color",
      value: ambientB,
      specSource: "Screens · Desktop",
      description: "Secondary accent-tinted ambient motion field.",
    },
    {
      name: "--aios-ambient-c",
      path: "color.canvas.ambientC",
      category: "color_canvas",
      categoryLabel: "Canvas & Atmosphere",
      type: "color",
      value: ambientC,
      specSource: "Screens · Desktop",
      description: "Tertiary atmospheric balance field.",
    },

    // Color: Surface
    {
      name: "--aios-surface-shell",
      path: "color.surface.shell",
      category: "color_surface",
      categoryLabel: "Surfaces & Borders",
      type: "color",
      value: surfaceShell,
      specSource: `Style Sheet · ${styleControls.styleSheet}`,
      description: "Opaque glass base for Headers, Footers, Left/Right Drawers, and Overlays.",
    },
    {
      name: "--aios-surface-elevated",
      path: "color.surface.elevated",
      category: "color_surface",
      categoryLabel: "Surfaces & Borders",
      type: "color",
      value: surfaceElevated,
      specSource: "Classes · Notifications & Cards",
      description: "Elevated card and compact Notification canvas background.",
    },
    {
      name: "--aios-surface-subtle",
      path: "color.surface.subtle",
      category: "color_surface",
      categoryLabel: "Surfaces & Borders",
      type: "color",
      value: surfaceSubtle,
      specSource: "Data · Structured Inputs",
      description: "Subtle inset surface for inputs, code panes, and table headers.",
    },
    {
      name: "--aios-surface-hover",
      path: "color.surface.hover",
      category: "color_surface",
      categoryLabel: "Surfaces & Borders",
      type: "color",
      value: surfaceHover,
      specSource: "Action · Hover / Left Click",
      description: "Interactive hover fill for menu rows and secondary controls.",
    },
    {
      name: "--aios-backdrop-scrim",
      path: "color.surface.scrim",
      category: "color_surface",
      categoryLabel: "Surfaces & Borders",
      type: "color",
      value: backdropScrim,
      specSource: "Classes · Menus & Notifications",
      description: "Dimming scrim behind centered notifications and slide-out drawers.",
    },
    {
      name: "--aios-border-subtle",
      path: "color.border.subtle",
      category: "color_surface",
      categoryLabel: "Surfaces & Borders",
      type: "color",
      value: borderSubtle,
      specSource: `Style Sheet · ${styleControls.styleSheet}`,
      description: "1px structural hairline divider for shell containers.",
    },
    {
      name: "--aios-border-strong",
      path: "color.border.strong",
      category: "color_surface",
      categoryLabel: "Surfaces & Borders",
      type: "color",
      value: borderStrong,
      specSource: "Action · Focus & Active",
      description: "Emphasized border for active inputs and focused cards.",
    },

    // Color: Text
    {
      name: "--aios-text-primary",
      path: "color.text.primary",
      category: "color_text",
      categoryLabel: "Typography Ink",
      type: "color",
      value: textPrimary,
      specSource: "Color Scheme · Primary Ink",
      description: "High-contrast primary copy and display headings (>= 7:1 WCAG AAA).",
    },
    {
      name: "--aios-text-secondary",
      path: "color.text.secondary",
      category: "color_text",
      categoryLabel: "Typography Ink",
      type: "color",
      value: textSecondary,
      specSource: "Color Scheme · Secondary Ink",
      description: "Body descriptions and secondary table cells (>= 4.5:1 WCAG AA).",
    },
    {
      name: "--aios-text-muted",
      path: "color.text.muted",
      category: "color_text",
      categoryLabel: "Typography Ink",
      type: "color",
      value: textMuted,
      specSource: "Color Scheme · Metadata Ink",
      description: "Unboxed metadata captions, timestamps, and field labels.",
    },

    // Color: Accent & Semantic
    {
      name: "--aios-accent",
      path: "color.accent.primary",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: theme.accentHex,
      specSource: "Theme · Primary Action Budget",
      description: "Primary CTA, Push-to-Talk, and active tab highlight color.",
    },
    {
      name: "--aios-accent-hover",
      path: "color.accent.hover",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: accentHover,
      specSource: "Theme · Primary Hover",
      description: "Hover state derived from the active primary accent color.",
    },
    {
      name: "--aios-accent-fg",
      path: "color.accent.foreground",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: accentFg,
      specSource: "WCAG Auto-Contrast",
      description: "Automatically calculated highest-contrast text color on accent surfaces.",
    },
    {
      name: "--aios-accent-soft",
      path: "color.accent.soft",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: hexToRgba(theme.accentHex, isLight ? 0.11 : 0.15),
      specSource: "Theme · Active Surface Tint",
      description: "Tinted background for active navigation tabs and selected items.",
    },
    {
      name: "--aios-accent-border",
      path: "color.accent.border",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: hexToRgba(theme.accentHex, isLight ? 0.34 : 0.38),
      specSource: "Theme · Focus Ring",
      description: "Accent outline for focused controls and consent highlights.",
    },
    {
      name: "--aios-status-nominal",
      path: "color.status.nominal",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: isLight ? "#15803d" : "#34d399",
      specSource: "Runbooks · Gate Passed",
      description: "Nominal / Enforce / Verified state indicator.",
    },
    {
      name: "--aios-status-warning",
      path: "color.status.warning",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: isLight ? "#b45309" : "#fbbf24",
      specSource: "Watchdog · Observe / Pending",
      description: "Observe mode, pending approvals, or unresolved planning concern.",
    },
    {
      name: "--aios-status-danger",
      path: "color.status.danger",
      category: "color_accent",
      categoryLabel: "Accent & Semantic",
      type: "color",
      value: isLight ? "#b91c1c" : "#fb7185",
      specSource: "Watchdog · Halted / Denied",
      description: "Blocked action, revoked secret, or error boundary state.",
    },

    // Glass & Elevation
    {
      name: "--aios-glass-blur",
      path: "elevation.glass.blur",
      category: "glass_elevation",
      categoryLabel: "Glass & Elevation",
      type: "dimension",
      value: `${theme.glassBlurPx}px`,
      specSource: "Style Sheet · Opaque Glass",
      description: "Backdrop filter blur radius applied to menus, headers, and footers.",
    },
    {
      name: "--aios-glass-opacity",
      path: "elevation.glass.opacity",
      category: "glass_elevation",
      categoryLabel: "Glass & Elevation",
      type: "number",
      value: String(Number(effectiveOpacity.toFixed(2))),
      specSource: "Style Sheet · Opaque Glass",
      description: "Alpha opacity applied to translucent shell panels.",
    },
    {
      name: "--aios-shadow-surface",
      path: "elevation.shadow.surface",
      category: "glass_elevation",
      categoryLabel: "Glass & Elevation",
      type: "shadow",
      value: shadowSurface,
      specSource: "Classes · Floating Surfaces",
      description: "Single-elevation ambient shadow separating floating shells from canvas.",
    },

    // Shell Geometry
    {
      name: "--aios-shell-footer-height",
      path: "shell.geometry.footerHeight",
      category: "shell_geometry",
      categoryLabel: "UI Shell Geometry",
      type: "dimension",
      value: "96px",
      specSource: "Screens · Persistent Voice Footer",
      description: "Reserved height for the persistent AI OS Voice & Navigation footer.",
    },
    {
      name: "--aios-shell-drawer-width",
      path: "shell.geometry.drawerWidth",
      category: "shell_geometry",
      categoryLabel: "UI Shell Geometry",
      type: "dimension",
      value: drawerWidth,
      specSource: `Mode · ${viewportMode} · Left/Right Menus`,
      description: "Width of Left Admin and Right User drawers adapted to viewport mode.",
    },
    {
      name: "--aios-shell-notif-max-width",
      path: "shell.geometry.notificationMaxWidth",
      category: "shell_geometry",
      categoryLabel: "UI Shell Geometry",
      type: "dimension",
      value: notifMaxWidth,
      specSource: "Class: Notifications · Target: Center",
      description: "Maximum width of compact centered Notification & Consent canvases.",
    },
    {
      name: "--aios-shell-radius-sm",
      path: "shell.radius.sm",
      category: "shell_geometry",
      categoryLabel: "UI Shell Geometry",
      type: "dimension",
      value: radius.sm,
      specSource: `Radius Scale · ${radius.label}`,
      description: "Corner radius for compact buttons, tabs, and form controls.",
    },
    {
      name: "--aios-shell-radius-md",
      path: "shell.radius.md",
      category: "shell_geometry",
      categoryLabel: "UI Shell Geometry",
      type: "dimension",
      value: radius.md,
      specSource: `Radius Scale · ${radius.label}`,
      description: "Corner radius for inputs, rows, and desktop shortcut tiles.",
    },
    {
      name: "--aios-shell-radius-lg",
      path: "shell.radius.lg",
      category: "shell_geometry",
      categoryLabel: "UI Shell Geometry",
      type: "dimension",
      value: radius.lg,
      specSource: `Radius Scale · ${radius.label}`,
      description: "Corner radius for panels, cards, and context hover menus.",
    },
    {
      name: "--aios-shell-radius-xl",
      path: "shell.radius.xl",
      category: "shell_geometry",
      categoryLabel: "UI Shell Geometry",
      type: "dimension",
      value: radius.xl,
      specSource: `Radius Scale · ${radius.label}`,
      description: "Corner radius for Notification canvases and modal overlays.",
    },

    // Shell Ergonomics (direct from UI Style Sheet Controls)
    {
      name: "--aios-shell-pad-container",
      path: "shell.ergonomics.containerPadding",
      category: "shell_ergonomics",
      categoryLabel: "UI Shell Ergonomics",
      type: "dimension",
      value: `${containerPadPx}px`,
      specSource: `Style Sheet Controls · White Space (${styleControls.whiteSpace}/10)`,
      description: "Outer padding applied to drawers, cards, and canvas sections.",
    },
    {
      name: "--aios-shell-gap-stack",
      path: "shell.ergonomics.stackGap",
      category: "shell_ergonomics",
      categoryLabel: "UI Shell Ergonomics",
      type: "dimension",
      value: `${stackGapPx}px`,
      specSource: `Style Sheet Controls · White Space (${styleControls.whiteSpace}/10)`,
      description: "Vertical rhythm gap between stacked shell actions and panels.",
    },
    {
      name: "--aios-shell-verbosity",
      path: "shell.ergonomics.verbosity",
      category: "shell_ergonomics",
      categoryLabel: "UI Shell Ergonomics",
      type: "number",
      value: String(styleControls.verbosity),
      specSource: "Style Sheet Controls · Verbosity (0-10)",
      description: "Information density tier (0-3 Minimal, 4-7 Balanced, 8-10 Diagnostic).",
    },
    {
      name: "--aios-shell-max-actions",
      path: "shell.ergonomics.maxActionsPerScreen",
      category: "shell_ergonomics",
      categoryLabel: "UI Shell Ergonomics",
      type: "number",
      value: String(styleControls.maxActionsPerScreen),
      specSource: "Style Sheet Controls · Max Actions (0-100)",
      description: "Hard shell ceiling on simultaneous buttons before folding into overflow.",
    },
    {
      name: "--aios-shell-motion-ms",
      path: "shell.ergonomics.motionDuration",
      category: "shell_ergonomics",
      categoryLabel: "UI Shell Ergonomics",
      type: "duration",
      value: theme.ambientMotion ? "160ms" : "0ms",
      specSource: "Motion Budget · Routine Feedback",
      description: "Compositor transition duration for shell controls.",
    },

    // Typography
    {
      name: "--aios-font-display",
      path: "typography.family.display",
      category: "typography",
      categoryLabel: "Typography",
      type: "fontFamily",
      value: font.display,
      specSource: `Typography · ${font.label}`,
      description: "Display typeface for headings and workspace titles.",
    },
    {
      name: "--aios-font-sans",
      path: "typography.family.sans",
      category: "typography",
      categoryLabel: "Typography",
      type: "fontFamily",
      value: font.sans,
      specSource: `Typography · ${font.label}`,
      description: "Primary interface and body copy typeface.",
    },
    {
      name: "--aios-font-mono",
      path: "typography.family.mono",
      category: "typography",
      categoryLabel: "Typography",
      type: "fontFamily",
      value: font.mono,
      specSource: "Typography · Tabular Data",
      description: "Monospace typeface for tabular metrics, SQL schemas, and token keys.",
    },
    {
      name: "--aios-font-scale",
      path: "typography.scale.base",
      category: "typography",
      categoryLabel: "Typography",
      type: "number",
      value: String(Number(theme.fontScale.toFixed(2))),
      specSource: "Typography · Accessibility Scale",
      description: "Global root typography multiplier.",
    },
  ];
}

export function tokensToCssVariables(
  theme: DesignThemeConfig,
  styleControls: UIStyleSheetControls,
  viewportMode: UIViewportMode
): Record<string, string> {
  const records = buildDesignTokenRecords(theme, styleControls, viewportMode);
  const out: Record<string, string> = {};
  for (const r of records) {
    out[r.name] = r.value;
  }
  return out;
}

export function tokensToCssBlock(
  theme: DesignThemeConfig,
  styleControls: UIStyleSheetControls,
  viewportMode: UIViewportMode
): string {
  const records = buildDesignTokenRecords(theme, styleControls, viewportMode);
  const selector = theme.mode === "dark" ? ":root.dark" : ":root";
  const lines = records.map(
    (r) => `  ${r.name}: ${r.value}; /* ${r.specSource} */`
  );
  return `/* AI OS UI Shell Design Tokens — ${theme.presetId} (${theme.mode}) */\n${selector} {\n${lines.join("\n")}\n}\n`;
}

export function tokensToW3CJson(
  theme: DesignThemeConfig,
  styleControls: UIStyleSheetControls,
  viewportMode: UIViewportMode
): string {
  const records = buildDesignTokenRecords(theme, styleControls, viewportMode);
  const tree: Record<string, unknown> = {
    $schema: "https://tr.designtokens.org/format/",
    $metadata: {
      generator: "AI OS UI Shell Token Engine",
      mode: theme.mode,
      presetId: theme.presetId,
      viewportMode,
      styleSheet: styleControls.styleSheet,
    },
  };

  for (const rec of records) {
    const parts = rec.path.split(".");
    let cursor = tree;
    for (let i = 0; i < parts.length - 1; i++) {
      const key = parts[i];
      if (!cursor[key] || typeof cursor[key] !== "object") {
        cursor[key] = {};
      }
      cursor = cursor[key] as Record<string, unknown>;
    }
    cursor[parts[parts.length - 1]] = {
      $value: rec.value,
      $type: rec.type,
      $description: `${rec.description} [${rec.specSource}]`,
      $extensions: {
        "com.aios.shell": {
          cssVariable: rec.name,
        },
      },
    };
  }

  return JSON.stringify(tree, null, 2);
}

export function tokensToTailwindTheme(theme: DesignThemeConfig): string {
  const font = FONT_PAIRINGS[theme.fontPairing] || FONT_PAIRINGS["jakarta-dm"];
  return `@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --font-display: ${font.display};
  --font-sans: ${font.sans};
  --font-mono: ${font.mono};
  --color-aios-canvas: var(--aios-canvas-bg);
  --color-aios-shell: var(--aios-surface-shell);
  --color-aios-elevated: var(--aios-surface-elevated);
  --color-aios-accent: var(--aios-accent);
  --color-aios-ink: var(--aios-text-primary);
  --color-aios-muted: var(--aios-text-muted);
  --radius-aios-sm: var(--aios-shell-radius-sm);
  --radius-aios-md: var(--aios-shell-radius-md);
  --radius-aios-lg: var(--aios-shell-radius-lg);
  --radius-aios-xl: var(--aios-shell-radius-xl);
}
`;
}

export interface ShellRegionTokenBinding {
  uiClass: UIActionClass;
  subClass: string;
  target: UITargetRegion;
  trigger: "Left Click" | "Right Click";
  surfaceToken: string;
  geometryToken: string;
  radiusToken: string;
}

export const SHELL_REGION_TOKEN_MATRIX: ShellRegionTokenBinding[] = [
  {
    uiClass: "App",
    subClass: "workspace_app · developer_tool · marketplace_plugin",
    target: "Center",
    trigger: "Left Click",
    surfaceToken: "--aios-surface-shell",
    geometryToken: "100vw × calc(100vh - var(--aios-shell-footer-height))",
    radiusToken: "--aios-shell-radius-lg",
  },
  {
    uiClass: "Notifications",
    subClass: "alert · single_action · consent_gate",
    target: "Center",
    trigger: "Left Click",
    surfaceToken: "--aios-surface-elevated",
    geometryToken: "max-width: var(--aios-shell-notif-max-width)",
    radiusToken: "--aios-shell-radius-xl",
  },
  {
    uiClass: "Menus",
    subClass: "admin_left_drawer",
    target: "Left Side",
    trigger: "Left Click",
    surfaceToken: "--aios-surface-shell",
    geometryToken: "width: var(--aios-shell-drawer-width)",
    radiusToken: "--aios-shell-radius-md",
  },
  {
    uiClass: "Menus",
    subClass: "user_right_drawer",
    target: "Right Side",
    trigger: "Left Click",
    surfaceToken: "--aios-surface-shell",
    geometryToken: "width: var(--aios-shell-drawer-width)",
    radiusToken: "--aios-shell-radius-md",
  },
  {
    uiClass: "Menus",
    subClass: "context_menu · hover_inspector",
    target: "Hover",
    trigger: "Right Click",
    surfaceToken: "--aios-surface-elevated",
    geometryToken: "padding: var(--aios-shell-pad-container)",
    radiusToken: "--aios-shell-radius-lg",
  },
];
