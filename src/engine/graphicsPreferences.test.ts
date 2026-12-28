import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GRAPHICS_PREFS,
  GRAPHICS_COLOR_SCHEMES,
  GRAPHICS_ACCENT_PRESETS,
  sanitizeGraphicsPrefs,
  performancePreset,
  resolveActiveThemeTokens,
  buildEffectiveAtmosphere,
  type GraphicsPreferences,
} from './graphicsPreferences';
import type { GalacticAtmosphere } from './visualAtmosphere';

const SAMPLE_ATMOSPHERE: GalacticAtmosphere = {
  accentHex: '#56CCF2',
  accentRgb: '86, 204, 242',
  secondaryHex: '#E0A43E',
  secondaryRgb: '224, 164, 62',
  accentLabel: 'Light Side Resonance',
  biomeName: 'Glacial Expanse',
  biomeGlowTop: 'rgba(86, 204, 242, 0.16)',
  biomeGlowBottom: 'rgba(38, 92, 146, 0.12)',
  portraitRingColor: '#56CCF2',
  portraitGlowRgba: 'rgba(86, 204, 242, 0.32)',
};

describe('graphicsPreferences', () => {
  it('provides 8 curated Star Wars color schemes and 7 accent presets', () => {
    assert.equal(GRAPHICS_COLOR_SCHEMES.length, 8);
    assert.equal(GRAPHICS_ACCENT_PRESETS.length, 7);
    assert.ok(GRAPHICS_COLOR_SCHEMES.some((s) => s.id === 'auto'));
    assert.ok(GRAPHICS_COLOR_SCHEMES.some((s) => s.id === 'sith_crimson'));
    assert.ok(GRAPHICS_COLOR_SCHEMES.some((s) => s.id === 'jedi_kyber'));
    assert.ok(GRAPHICS_COLOR_SCHEMES.some((s) => s.id === 'mandalorian_beskar'));
  });

  it('sanitizes invalid, corrupted, or unknown preference fields back to safe defaults', () => {
    assert.deepEqual(sanitizeGraphicsPrefs(null), DEFAULT_GRAPHICS_PREFS);
    assert.deepEqual(sanitizeGraphicsPrefs('corrupt'), DEFAULT_GRAPHICS_PREFS);

    const sanitized = sanitizeGraphicsPrefs({
      colorScheme: 'invalid_scheme_xyz',
      accentOverride: 'neon_pink',
      layoutDensity: 'ultra_wide',
      surfaceStyle: 'plastic',
      vfxQuality: 'raytraced',
      starfieldEnabled: 'yes',
    });

    assert.deepEqual(sanitized, DEFAULT_GRAPHICS_PREFS);
  });

  it('preserves valid custom preferences during sanitization', () => {
    const custom: GraphicsPreferences = {
      colorScheme: 'sith_crimson',
      accentOverride: 'violet',
      layoutDensity: 'compact',
      surfaceStyle: 'solid',
      vfxQuality: 'performance',
      holomap3dQuality: 'low',
      starfieldEnabled: false,
      jobThemeEnabled: false,
    };

    assert.deepEqual(sanitizeGraphicsPrefs(custom), custom);
  });

  it('uses planet & faction atmosphere dynamically when colorScheme is auto', () => {
    const resolved = resolveActiveThemeTokens(DEFAULT_GRAPHICS_PREFS, SAMPLE_ATMOSPHERE);
    assert.equal(resolved.schemeId, 'auto');
    assert.equal(resolved.accentHex, SAMPLE_ATMOSPHERE.accentHex);
    assert.equal(resolved.glowTop, SAMPLE_ATMOSPHERE.biomeGlowTop);
    assert.equal(resolved.glowBottom, SAMPLE_ATMOSPHERE.biomeGlowBottom);
  });

  it('overrides planet tint when a specific faction palette is chosen', () => {
    const prefs: GraphicsPreferences = {
      ...DEFAULT_GRAPHICS_PREFS,
      colorScheme: 'sith_crimson',
    };
    const resolved = resolveActiveThemeTokens(prefs, SAMPLE_ATMOSPHERE);
    assert.equal(resolved.schemeId, 'sith_crimson');
    assert.equal(resolved.canvasHex, '#0C0709');
    assert.equal(resolved.accentHex, '#F05A5A');
    assert.notEqual(resolved.glowTop, SAMPLE_ATMOSPHERE.biomeGlowTop);
  });

  it('applies custom accent override on top of any palette and propagates to atmosphere', () => {
    const prefs: GraphicsPreferences = {
      ...DEFAULT_GRAPHICS_PREFS,
      colorScheme: 'imperial_slate',
      accentOverride: 'emerald',
    };
    const resolved = resolveActiveThemeTokens(prefs, SAMPLE_ATMOSPHERE);
    assert.equal(resolved.accentHex, '#4EBA87');
    assert.equal(resolved.accentRgb, '78, 186, 135');
    assert.equal(resolved.canvasHex, '#080B0F');

    const effectiveAtmo = buildEffectiveAtmosphere(SAMPLE_ATMOSPHERE, prefs);
    assert.equal(effectiveAtmo.accentHex, '#4EBA87');
    assert.equal(effectiveAtmo.portraitRingColor, '#4EBA87');
  });
});

it('mobile display presets preserve visual identity, reading settings and save-independent preferences',()=>{
 const original={...DEFAULT_GRAPHICS_PREFS, colorScheme:'sith_crimson' as const,largeText:true};
 const balanced=performancePreset(original,'balanced');
 assert.equal(balanced.vfxQuality,'medium');assert.equal(balanced.holomap3dQuality,'low');
 const battery=performancePreset(balanced,'battery');
 assert.equal(battery.starfieldEnabled,false);assert.equal(battery.largeText,true);assert.equal(battery.colorScheme,'sith_crimson');
 assert.deepEqual(sanitizeGraphicsPrefs(battery),battery);
 assert.equal(performancePreset(battery,'cinematic').vfxQuality,'high');
 assert.equal(original.vfxQuality,'high');
});
