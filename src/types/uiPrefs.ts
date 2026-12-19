export type UiAccentTheme = 'teal' | 'moph' | 'blue' | 'olive' | 'indigo';
export type UiSurfaceMode = 'crisp' | 'warm' | 'contrast';
export type UiFontScale = 'normal' | 'large' | 'xlarge';
export type UiDensity = 'comfortable' | 'compact';
export type UiSidebarMode = 'expanded' | 'compact';

export interface UiPreferences {
  accent: UiAccentTheme;
  surface: UiSurfaceMode;
  fontScale: UiFontScale;
  density: UiDensity;
  sidebarMode: UiSidebarMode;
  reducedMotion: boolean;
}

export const DEFAULT_UI_PREFS: UiPreferences = {
  accent: 'teal',
  surface: 'crisp',
  fontScale: 'normal',
  density: 'comfortable',
  sidebarMode: 'expanded',
  reducedMotion: false,
};

const UI_PREFS_STORAGE_KEY = 'donphut_acp_ui_prefs_v1';

export function loadUiPrefs(): UiPreferences {
  try {
    const raw = window.localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_UI_PREFS;
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      accent:
        parsed.accent === 'moph' ||
        parsed.accent === 'blue' ||
        parsed.accent === 'olive' ||
        parsed.accent === 'indigo'
          ? parsed.accent
          : 'teal',
      surface:
        parsed.surface === 'warm' || parsed.surface === 'contrast' ? parsed.surface : 'crisp',
      fontScale:
        parsed.fontScale === 'large' || parsed.fontScale === 'xlarge'
          ? parsed.fontScale
          : 'normal',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      sidebarMode: parsed.sidebarMode === 'compact' ? 'compact' : 'expanded',
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return DEFAULT_UI_PREFS;
  }
}

export function saveUiPrefs(prefs: UiPreferences): void {
  try {
    window.localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function applyUiPrefsToDom(prefs: UiPreferences): void {
  const root = document.documentElement;
  root.setAttribute('data-accent', prefs.accent);
  root.setAttribute('data-surface', prefs.surface);
  root.setAttribute('data-density', prefs.density);
  root.setAttribute('data-reduced-motion', prefs.reducedMotion ? 'true' : 'false');

  const fontSizePx =
    prefs.fontScale === 'xlarge' ? '19px' : prefs.fontScale === 'large' ? '17.5px' : '16px';
  root.style.setProperty('--ui-font-size', fontSizePx);
}
