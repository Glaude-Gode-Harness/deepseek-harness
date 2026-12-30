import {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  DESIGN_THEME_STORAGE_KEY,
  SAVED_CUSTOM_THEMES_STORAGE_KEY,
  THEME_PRESETS,
  tokensToCssVariables,
  type ColorSchemeMode,
  type DesignThemeConfig,
  type SavedCustomTheme,
} from "../../shared/uiShellTokens";
import type { UIStyleSheetControls, UIViewportMode } from "../../shared/uiShellSpec";

export function loadSavedDesignTheme(): DesignThemeConfig {
  try {
    const raw = window.localStorage.getItem(DESIGN_THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DesignThemeConfig>;
      const fallback = parsed.mode === "light" ? DEFAULT_LIGHT_THEME : DEFAULT_DARK_THEME;
      return {
        ...fallback,
        ...parsed,
      };
    }
  } catch {
    // Fall back to default dark theme
  }
  return DEFAULT_DARK_THEME;
}

export function saveDesignTheme(config: DesignThemeConfig): void {
  try {
    window.localStorage.setItem(DESIGN_THEME_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadSavedCustomThemes(): SavedCustomTheme[] {
  try {
    const raw = window.localStorage.getItem(SAVED_CUSTOM_THEMES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as SavedCustomTheme[];
    }
  } catch {
    // Ignore parse error
  }
  return [];
}

export function persistSavedCustomThemes(themes: SavedCustomTheme[]): void {
  try {
    window.localStorage.setItem(SAVED_CUSTOM_THEMES_STORAGE_KEY, JSON.stringify(themes));
  } catch {
    // Ignore quota issues
  }
}

export function toggleColorSchemePreservingAccent(
  current: DesignThemeConfig,
  targetMode?: ColorSchemeMode
): DesignThemeConfig {
  const nextMode: ColorSchemeMode =
    targetMode ?? (current.mode === "dark" ? "light" : "dark");
  if (nextMode === current.mode) return current;

  // Map cleanly to counterpart preset while keeping user typography/radius/glass tweaks
  const targetPreset =
    nextMode === "light"
      ? THEME_PRESETS.find((p) => p.id === "daylight-porcelain")!
      : THEME_PRESETS.find((p) => p.id === "midnight-glass")!;

  // If user is on a non-custom preset, switch to the counterpart preset cleanly
  if (current.presetId !== "custom") {
    return {
      ...targetPreset.config,
      fontPairing: current.fontPairing,
      radiusScale: current.radiusScale,
      ambientMotion: current.ambientMotion,
      fontScale: current.fontScale,
    };
  }

  return {
    ...current,
    mode: nextMode,
    canvasBgHex: targetPreset.config.canvasBgHex,
    surfaceBaseHex: targetPreset.config.surfaceBaseHex,
  };
}

export function applyThemeTokensToDocument(
  theme: DesignThemeConfig,
  styleControls: UIStyleSheetControls,
  viewportMode: UIViewportMode
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  if (theme.mode === "dark") {
    root.classList.add("dark");
    root.classList.remove("light");
  } else {
    root.classList.remove("dark");
    root.classList.add("light");
  }

  root.dataset.theme = theme.mode;
  root.dataset.ambientMotion = theme.ambientMotion ? "true" : "false";
  root.dataset.styleSheet = styleControls.styleSheet;
  root.dataset.viewportMode = viewportMode;
  root.style.colorScheme = theme.mode;

  const vars = tokensToCssVariables(theme, styleControls, viewportMode);
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}
