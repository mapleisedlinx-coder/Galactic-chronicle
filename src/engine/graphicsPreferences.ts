import type { GalacticAtmosphere } from './visualAtmosphere';
import type { JobThemeProfile } from './jobTheme';

export type GraphicsColorSchemeId =
  | 'auto'
  | 'republic_holocron'
  | 'jedi_kyber'
  | 'sith_crimson'
  | 'imperial_slate'
  | 'mandalorian_beskar'
  | 'outer_rim_syndicate'
  | 'rebel_starbird';

export type GraphicsAccentOverrideId =
  | 'scheme'
  | 'amber'
  | 'kyber'
  | 'crimson'
  | 'beskar'
  | 'emerald'
  | 'violet';

export type GraphicsLayoutDensity = 'compact' | 'balanced' | 'spacious';
export type GraphicsSurfaceStyle = 'glass' | 'solid' | 'minimal';
export type GraphicsVfxQuality = 'high' | 'medium' | 'performance';
export type GraphicsHolomap3dQuality = 'low' | 'high';

export interface GraphicsPreferences {
  oled?: boolean;
  largeText?: boolean;
  colorScheme: GraphicsColorSchemeId;
  accentOverride: GraphicsAccentOverrideId;
  layoutDensity: GraphicsLayoutDensity;
  surfaceStyle: GraphicsSurfaceStyle;
  vfxQuality: GraphicsVfxQuality;
  holomap3dQuality: GraphicsHolomap3dQuality;
  starfieldEnabled: boolean;
  /** When true and colorScheme is 'auto', active career job transforms Datapad UI palette & header identity */
  jobThemeEnabled: boolean;
}

export interface ColorSchemeDefinition {
  id: GraphicsColorSchemeId;
  name: string;
  tagline: string;
  canvasHex: string;
  surfaceHex: string;
  surfaceRgb: string;
  surfaceAltHex: string;
  surfaceAltRgb: string;
  barRgb: string;
  borderRgba: string;
  accentHex: string;
  accentRgb: string;
  secondaryHex: string;
  secondaryRgb: string;
  glowTop: string;
  glowBottom: string;
}

export interface AccentPresetDefinition {
  id: GraphicsAccentOverrideId;
  name: string;
  hex?: string;
  rgb?: string;
}

export interface ResolvedGraphicsTheme {
  schemeId: GraphicsColorSchemeId;
  schemeName: string;
  canvasHex: string;
  surfaceHex: string;
  surfaceRgb: string;
  surfaceAltHex: string;
  surfaceAltRgb: string;
  barRgb: string;
  borderRgba: string;
  accentHex: string;
  accentRgb: string;
  secondaryHex: string;
  secondaryRgb: string;
  glowTop: string;
  glowBottom: string;
  portraitRingColor: string;
  portraitGlowRgba: string;
}

export const GRAPHICS_PREFS_STORAGE_KEY = 'galactic_chronicle_graphics_prefs_v1';

export const DEFAULT_GRAPHICS_PREFS: GraphicsPreferences = {
  colorScheme: 'auto',
  accentOverride: 'scheme',
  layoutDensity: 'balanced',
  surfaceStyle: 'solid',
  vfxQuality: 'high',
  holomap3dQuality: 'high',
  starfieldEnabled: true,
  jobThemeEnabled: true,
};

export const GRAPHICS_COLOR_SCHEMES: readonly ColorSchemeDefinition[] = [
  {
    id: 'auto',
    name: 'Tactical HUD (Auto)',
    tagline: 'Matte Andor tactical carbon with subtle planet & faction accent telemetry.',
    canvasHex: '#090B0E',
    surfaceHex: '#11151B',
    surfaceRgb: '17, 21, 27',
    surfaceAltHex: '#0D1015',
    surfaceAltRgb: '13, 16, 21',
    barRgb: '11, 14, 18',
    borderRgba: 'rgba(214, 224, 236, 0.12)',
    accentHex: '#D98A2B',
    accentRgb: '217, 138, 43',
    secondaryHex: '#6BA8D9',
    secondaryRgb: '107, 168, 217',
    glowTop: 'rgba(107, 168, 217, 0.08)',
    glowBottom: 'rgba(217, 138, 43, 0.07)',
  },
  {
    id: 'republic_holocron',
    name: 'Republic Holocron',
    tagline: 'Deep Core navy with Senate gold and holo cyan trim.',
    canvasHex: '#070B11',
    surfaceHex: '#101826',
    surfaceRgb: '16, 24, 38',
    surfaceAltHex: '#0A101A',
    surfaceAltRgb: '10, 16, 26',
    barRgb: '9, 14, 23',
    borderRgba: 'rgba(60, 82, 114, 0.72)',
    accentHex: '#E0A43E',
    accentRgb: '224, 164, 62',
    secondaryHex: '#4EA8DE',
    secondaryRgb: '78, 168, 222',
    glowTop: 'rgba(66, 133, 212, 0.16)',
    glowBottom: 'rgba(224, 164, 62, 0.12)',
  },
  {
    id: 'jedi_kyber',
    name: 'Jedi Temple Kyber',
    tagline: 'Midnight sanctuary indigo lit by kyber sky and temple gold.',
    canvasHex: '#060B14',
    surfaceHex: '#0E1726',
    surfaceRgb: '14, 23, 38',
    surfaceAltHex: '#09101C',
    surfaceAltRgb: '9, 16, 28',
    barRgb: '8, 14, 24',
    borderRgba: 'rgba(62, 102, 146, 0.68)',
    accentHex: '#56CCF2',
    accentRgb: '86, 204, 242',
    secondaryHex: '#E6B85C',
    secondaryRgb: '230, 184, 92',
    glowTop: 'rgba(86, 204, 242, 0.17)',
    glowBottom: 'rgba(230, 184, 92, 0.11)',
  },
  {
    id: 'sith_crimson',
    name: 'Sith Korriban Crimson',
    tagline: 'Volcanic obsidian slate forged in crimson and dark ember.',
    canvasHex: '#0C0709',
    surfaceHex: '#190E13',
    surfaceRgb: '25, 14, 19',
    surfaceAltHex: '#120A0D',
    surfaceAltRgb: '18, 10, 13',
    barRgb: '16, 9, 12',
    borderRgba: 'rgba(128, 56, 68, 0.68)',
    accentHex: '#F05A5A',
    accentRgb: '240, 90, 90',
    secondaryHex: '#E08A3E',
    secondaryRgb: '224, 138, 62',
    glowTop: 'rgba(224, 64, 64, 0.18)',
    glowBottom: 'rgba(196, 102, 42, 0.13)',
  },
  {
    id: 'imperial_slate',
    name: 'Imperial Star Destroyer',
    tagline: 'Cold bridge gunmetal with tactical ice steel and alert scarlet.',
    canvasHex: '#080B0F',
    surfaceHex: '#121821',
    surfaceRgb: '18, 24, 33',
    surfaceAltHex: '#0C1118',
    surfaceAltRgb: '12, 17, 24',
    barRgb: '10, 14, 20',
    borderRgba: 'rgba(74, 92, 118, 0.72)',
    accentHex: '#94C5F8',
    accentRgb: '148, 197, 248',
    secondaryHex: '#E85D68',
    secondaryRgb: '232, 93, 104',
    glowTop: 'rgba(148, 197, 248, 0.14)',
    glowBottom: 'rgba(232, 93, 104, 0.10)',
  },
  {
    id: 'mandalorian_beskar',
    name: 'Mandalorian Beskar Forge',
    tagline: 'Hammered iron armor plating accented in beskar gold and copper.',
    canvasHex: '#0A0B0D',
    surfaceHex: '#16181D',
    surfaceRgb: '22, 24, 29',
    surfaceAltHex: '#101216',
    surfaceAltRgb: '16, 18, 22',
    barRgb: '13, 15, 19',
    borderRgba: 'rgba(92, 96, 110, 0.72)',
    accentHex: '#E6AD47',
    accentRgb: '230, 173, 71',
    secondaryHex: '#D97742',
    secondaryRgb: '217, 119, 66',
    glowTop: 'rgba(230, 173, 71, 0.14)',
    glowBottom: 'rgba(217, 119, 66, 0.12)',
  },
  {
    id: 'outer_rim_syndicate',
    name: 'Outer Rim Syndicate',
    tagline: 'Shadow jade cantina slate with spiced amber and emerald neon.',
    canvasHex: '#070D0C',
    surfaceHex: '#101B19',
    surfaceRgb: '16, 27, 25',
    surfaceAltHex: '#0A1312',
    surfaceAltRgb: '10, 19, 18',
    barRgb: '9, 16, 15',
    borderRgba: 'rgba(58, 102, 94, 0.72)',
    accentHex: '#E89B42',
    accentRgb: '232, 155, 66',
    secondaryHex: '#4EBA87',
    secondaryRgb: '78, 186, 135',
    glowTop: 'rgba(78, 186, 135, 0.15)',
    glowBottom: 'rgba(232, 155, 66, 0.12)',
  },
  {
    id: 'rebel_starbird',
    name: 'Rebel Alliance Starbird',
    tagline: 'Flight-deck dusk charcoal with starbird orange and tactical sky.',
    canvasHex: '#0A0908',
    surfaceHex: '#171412',
    surfaceRgb: '23, 20, 18',
    surfaceAltHex: '#110E0C',
    surfaceAltRgb: '17, 14, 12',
    barRgb: '14, 12, 10',
    borderRgba: 'rgba(110, 88, 74, 0.72)',
    accentHex: '#F28B3C',
    accentRgb: '242, 139, 60',
    secondaryHex: '#56B6E8',
    secondaryRgb: '86, 182, 232',
    glowTop: 'rgba(242, 139, 60, 0.16)',
    glowBottom: 'rgba(86, 182, 232, 0.11)',
  },
] as const;

export const GRAPHICS_ACCENT_PRESETS: readonly AccentPresetDefinition[] = [
  { id: 'scheme', name: 'Palette Default' },
  { id: 'amber', name: 'Holocron Amber', hex: '#E0A43E', rgb: '224, 164, 62' },
  { id: 'kyber', name: 'Kyber Cyan', hex: '#56CCF2', rgb: '86, 204, 242' },
  { id: 'crimson', name: 'Sith Crimson', hex: '#F05A5A', rgb: '240, 90, 90' },
  { id: 'beskar', name: 'Beskar Gold', hex: '#E6AD47', rgb: '230, 173, 71' },
  { id: 'emerald', name: 'Consular Emerald', hex: '#4EBA87', rgb: '78, 186, 135' },
  { id: 'violet', name: 'Amethyst Kyber', hex: '#B784F7', rgb: '183, 132, 247' },
] as const;

const ALLOWED_COLOR_SCHEMES = new Set<string>(GRAPHICS_COLOR_SCHEMES.map((s) => s.id));
const ALLOWED_ACCENTS = new Set<string>(GRAPHICS_ACCENT_PRESETS.map((a) => a.id));
const ALLOWED_DENSITIES = new Set<string>(['compact', 'balanced', 'spacious']);
const ALLOWED_SURFACES = new Set<string>(['glass', 'solid', 'minimal']);
const ALLOWED_VFX = new Set<string>(['high', 'medium', 'performance']);

export function sanitizeGraphicsPrefs(input: unknown): GraphicsPreferences {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_GRAPHICS_PREFS };
  }
  const rec = input as Record<string, unknown>;
  return {
    ...(rec.oled===true?{oled:true}:{}),
    ...(rec.largeText===true?{largeText:true}:{}),
    colorScheme:
      typeof rec.colorScheme === 'string' && ALLOWED_COLOR_SCHEMES.has(rec.colorScheme)
        ? (rec.colorScheme as GraphicsColorSchemeId)
        : DEFAULT_GRAPHICS_PREFS.colorScheme,
    accentOverride:
      typeof rec.accentOverride === 'string' && ALLOWED_ACCENTS.has(rec.accentOverride)
        ? (rec.accentOverride as GraphicsAccentOverrideId)
        : DEFAULT_GRAPHICS_PREFS.accentOverride,
    layoutDensity:
      typeof rec.layoutDensity === 'string' && ALLOWED_DENSITIES.has(rec.layoutDensity)
        ? (rec.layoutDensity as GraphicsLayoutDensity)
        : DEFAULT_GRAPHICS_PREFS.layoutDensity,
    surfaceStyle:
      typeof rec.surfaceStyle === 'string' && ALLOWED_SURFACES.has(rec.surfaceStyle)
        ? (rec.surfaceStyle as GraphicsSurfaceStyle)
        : DEFAULT_GRAPHICS_PREFS.surfaceStyle,
    vfxQuality:
      typeof rec.vfxQuality === 'string' && ALLOWED_VFX.has(rec.vfxQuality)
        ? (rec.vfxQuality as GraphicsVfxQuality)
        : DEFAULT_GRAPHICS_PREFS.vfxQuality,
    holomap3dQuality:
      rec.holomap3dQuality === 'low' || rec.holomap3dQuality === 'high'
        ? rec.holomap3dQuality
        : DEFAULT_GRAPHICS_PREFS.holomap3dQuality,
    starfieldEnabled:
      typeof rec.starfieldEnabled === 'boolean'
        ? rec.starfieldEnabled
        : DEFAULT_GRAPHICS_PREFS.starfieldEnabled,
    jobThemeEnabled:
      typeof rec.jobThemeEnabled === 'boolean'
        ? rec.jobThemeEnabled
        : DEFAULT_GRAPHICS_PREFS.jobThemeEnabled,
  };
}

export function loadGraphicsPrefs(): GraphicsPreferences {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const raw = window.localStorage.getItem(GRAPHICS_PREFS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_GRAPHICS_PREFS };
      return sanitizeGraphicsPrefs(JSON.parse(raw));
    }
  } catch {
    // Fallback safely to defaults on storage or parse errors
  }
  return { ...DEFAULT_GRAPHICS_PREFS };
}

export function saveGraphicsPrefs(prefs: GraphicsPreferences): GraphicsPreferences {
  const clean = sanitizeGraphicsPrefs(prefs);
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(GRAPHICS_PREFS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota or restricted mode errors
  }
  return clean;
}

export function resetGraphicsPrefs(): GraphicsPreferences {
  const defaults = { ...DEFAULT_GRAPHICS_PREFS };
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.removeItem(GRAPHICS_PREFS_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

export function getColorSchemeById(id: GraphicsColorSchemeId): ColorSchemeDefinition {
  return GRAPHICS_COLOR_SCHEMES.find((s) => s.id === id) ?? GRAPHICS_COLOR_SCHEMES[0];
}

export function resolveActiveThemeTokens(
  prefs: GraphicsPreferences,
  atmosphere?: GalacticAtmosphere | null,
  jobTheme?: JobThemeProfile | null
): ResolvedGraphicsTheme {
  const scheme = getColorSchemeById(prefs.colorScheme);
  const isAuto = prefs.colorScheme === 'auto';
  const useJobTheme =
    isAuto && prefs.jobThemeEnabled && Boolean(jobTheme) && (jobTheme?.flightDeck || jobTheme?.id !== 'civilian_classic');

  const canvasHex = useJobTheme && jobTheme ? jobTheme.canvasHex : scheme.canvasHex;
  const surfaceHex = useJobTheme && jobTheme ? jobTheme.surfaceHex : scheme.surfaceHex;
  const surfaceRgb = useJobTheme && jobTheme ? jobTheme.surfaceRgb : scheme.surfaceRgb;
  const surfaceAltHex = useJobTheme && jobTheme ? jobTheme.surfaceAltHex : scheme.surfaceAltHex;
  const surfaceAltRgb = useJobTheme && jobTheme ? jobTheme.surfaceAltRgb : scheme.surfaceAltRgb;
  const barRgb = useJobTheme && jobTheme ? jobTheme.barRgb : scheme.barRgb;
  const borderRgba = useJobTheme && jobTheme ? jobTheme.borderRgba : scheme.borderRgba;

  let accentHex =
    useJobTheme && jobTheme
      ? jobTheme.accentHex
      : isAuto && atmosphere
        ? atmosphere.accentHex
        : scheme.accentHex;
  let accentRgb =
    useJobTheme && jobTheme
      ? jobTheme.accentRgb
      : isAuto && atmosphere
        ? atmosphere.accentRgb
        : scheme.accentRgb;
  const secondaryHex =
    useJobTheme && jobTheme
      ? jobTheme.secondaryHex
      : isAuto && atmosphere
        ? atmosphere.secondaryHex
        : scheme.secondaryHex;
  const secondaryRgb =
    useJobTheme && jobTheme
      ? jobTheme.secondaryRgb
      : isAuto && atmosphere
        ? atmosphere.secondaryRgb
        : scheme.secondaryRgb;
  const glowTop =
    useJobTheme && jobTheme
      ? jobTheme.glowTop
      : isAuto && atmosphere
        ? atmosphere.biomeGlowTop
        : scheme.glowTop;
  const glowBottom =
    useJobTheme && jobTheme
      ? jobTheme.glowBottom
      : isAuto && atmosphere
        ? atmosphere.biomeGlowBottom
        : scheme.glowBottom;

  if (prefs.accentOverride !== 'scheme') {
    const override = GRAPHICS_ACCENT_PRESETS.find((a) => a.id === prefs.accentOverride);
    if (override?.hex && override?.rgb) {
      accentHex = override.hex;
      accentRgb = override.rgb;
    }
  }

  return {
    schemeId: scheme.id,
    schemeName: useJobTheme && jobTheme ? `${jobTheme.label} (Job Theme)` : scheme.name,
    canvasHex,
    surfaceHex,
    surfaceRgb,
    surfaceAltHex,
    surfaceAltRgb,
    barRgb,
    borderRgba,
    accentHex,
    accentRgb,
    secondaryHex,
    secondaryRgb,
    glowTop,
    glowBottom,
    portraitRingColor: accentHex,
    portraitGlowRgba: `rgba(${accentRgb}, 0.32)`,
  };
}

export function applyGraphicsPrefsToDocument(
  prefs: GraphicsPreferences,
  atmosphere?: GalacticAtmosphere | null,
  jobTheme?: JobThemeProfile | null
): ResolvedGraphicsTheme {
  const theme = resolveActiveThemeTokens(prefs, atmosphere, jobTheme);
  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    const isJobThemeActive =
      prefs.colorScheme === 'auto' &&
      prefs.jobThemeEnabled &&
      Boolean(jobTheme) &&
      (jobTheme?.flightDeck || jobTheme?.id !== 'civilian_classic');

    root.dataset.colorScheme = prefs.colorScheme;
    root.dataset.accentOverride = prefs.accentOverride;
    root.dataset.layoutDensity = prefs.layoutDensity;
    root.dataset.oled = prefs.oled?'true':'false';
    root.dataset.largeText=prefs.largeText?'true':'false';
    root.dataset.surfaceStyle = prefs.oled?'solid':prefs.surfaceStyle;
    root.dataset.vfxQuality = prefs.oled?'performance':prefs.vfxQuality;
    root.dataset.holomapQuality = prefs.holomap3dQuality ?? 'high';
    root.dataset.jobTheme = isJobThemeActive && jobTheme ? jobTheme.id : 'classic';
    root.dataset.starfield =
      !prefs.oled && prefs.starfieldEnabled && prefs.vfxQuality !== 'performance' ? 'true' : 'false';

    root.style.setProperty('--theme-canvas', theme.canvasHex);
    root.style.setProperty('--theme-surface', theme.surfaceHex);
    root.style.setProperty('--theme-surface-rgb', theme.surfaceRgb);
    root.style.setProperty('--theme-surface-alt', theme.surfaceAltHex);
    root.style.setProperty('--theme-surface-alt-rgb', theme.surfaceAltRgb);
    root.style.setProperty('--theme-bar-rgb', theme.barRgb);
    root.style.setProperty('--theme-border', theme.borderRgba);
    root.style.setProperty('--theme-accent', theme.accentHex);
    root.style.setProperty('--theme-accent-rgb', theme.accentRgb);
    root.style.setProperty('--theme-accent-tint', `rgba(${theme.accentRgb}, 0.16)`);
    root.style.setProperty('--theme-accent-border', `rgba(${theme.accentRgb}, 0.52)`);
    root.style.setProperty('--theme-secondary', theme.secondaryHex);
    root.style.setProperty('--theme-secondary-rgb', theme.secondaryRgb);
  }
  return theme;
}

export function buildEffectiveAtmosphere(
  atmosphere: GalacticAtmosphere,
  prefs: GraphicsPreferences,
  jobTheme?: JobThemeProfile | null
): GalacticAtmosphere {
  const resolved = resolveActiveThemeTokens(prefs, atmosphere, jobTheme);
  return {
    ...atmosphere,
    accentHex: resolved.accentHex,
    accentRgb: resolved.accentRgb,
    secondaryHex: resolved.secondaryHex,
    secondaryRgb: resolved.secondaryRgb,
    biomeGlowTop: resolved.glowTop,
    biomeGlowBottom: resolved.glowBottom,
    portraitRingColor: resolved.portraitRingColor,
    portraitGlowRgba: resolved.portraitGlowRgba,
  };
}

export type PerformancePreset='cinematic'|'balanced'|'battery';
/** Preserve art, accessibility choices and faction palette; adjust only render workload. */
export function performancePreset(prefs:GraphicsPreferences,preset:PerformancePreset):GraphicsPreferences {
  if(preset==='cinematic')return {...prefs,vfxQuality:'high',holomap3dQuality:'high',starfieldEnabled:true};
  if(preset==='balanced')return {...prefs,vfxQuality:'medium',holomap3dQuality:'low',starfieldEnabled:true};
  return {...prefs,vfxQuality:'performance',holomap3dQuality:'low',starfieldEnabled:false};
}
