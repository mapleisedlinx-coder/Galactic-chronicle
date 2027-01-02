import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CloudDownload,
  HardDrive,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Stars,
  Zap,
  ZapOff,
} from 'lucide-react';
import {
  isHapticsEnabled,
  setHapticsEnabled,
  subscribeHaptics,
} from '../engine/haptics';
import {
  GRAPHICS_ACCENT_PRESETS,
  GRAPHICS_COLOR_SCHEMES,
  performancePreset,
  type GraphicsLayoutDensity,
  type GraphicsPreferences,
  type GraphicsSurfaceStyle,
  type GraphicsVfxQuality,
} from '../engine/graphicsPreferences';
import { BASE_CATALOG } from '../engine/catalog';
import {
  getOfflinePackStatus,
  checkOfflinePackStatus,
  buildOfflineAssetManifest,
  precacheAllErasForOffline,
  type OfflinePackStatus,
  type OfflinePrecacheProgress,
} from '../engine/offlinePrecache';
import {
  getStorageHealthStatus,
  subscribeStorageHealth,
  type StorageHealthStatus,
} from '../engine/saveSlots';
import { playDatapadTone } from '../engine/sound';

interface GraphicsSettingsPanelProps {
  prefs: GraphicsPreferences;
  reduceMotion: boolean;
  activePlanetName?: string;
  activeJobThemeLabel?: string;
  onChangePrefs: (next: GraphicsPreferences) => void;
  onResetPrefs: () => void;
  onToggleReduceMotion: () => void;
}

const DENSITY_OPTIONS: { id: GraphicsLayoutDensity; label: string; hint: string }[] = [
  { id: 'compact', label: 'Compact', hint: 'More on screen' },
  { id: 'balanced', label: 'Balanced', hint: 'Default rhythm' },
  { id: 'spacious', label: 'Spacious', hint: 'Extra breathing room' },
];

const SURFACE_OPTIONS: { id: GraphicsSurfaceStyle; label: string; hint: string }[] = [
  { id: 'glass', label: 'Holo Glass', hint: 'Translucent sheen' },
  { id: 'solid', label: 'Solid', hint: 'Opaque matte' },
  { id: 'minimal', label: 'Minimal', hint: 'Flat hairline' },
];

const VFX_OPTIONS: { id: GraphicsVfxQuality; label: string; hint: string }[] = [
  { id: 'high', label: 'High', hint: 'Full holo VFX' },
  { id: 'medium', label: 'Medium', hint: 'Balanced glow' },
  { id: 'performance', label: 'Perf', hint: 'Battery saver' },
];

export const GraphicsSettingsPanel: React.FC<GraphicsSettingsPanelProps> = ({
  prefs,
  reduceMotion,
  activePlanetName,
  activeJobThemeLabel,
  onChangePrefs,
  onResetPrefs,
  onToggleReduceMotion,
}) => {
  const [offlineStatus, setOfflineStatus] = useState<OfflinePackStatus>(() => getOfflinePackStatus());
  const [cachingOffline, setCachingOffline] = useState(false);
  const [checkingOffline, setCheckingOffline] = useState(true);
  const offlineRequest = useRef(0);
  const offlineBusy = useRef(false);
  const requiredAssets = buildOfflineAssetManifest(BASE_CATALOG.eras).length;
  const [cacheProgress, setCacheProgress] = useState<OfflinePrecacheProgress | null>(null);
  const [storageHealth, setStorageHealth] = useState<StorageHealthStatus>(() => getStorageHealthStatus());
  const [hapticsOn, setHapticsOn] = useState<boolean>(() => isHapticsEnabled());

  useEffect(() => {
    setStorageHealth(getStorageHealthStatus());
    const unsubStorage = subscribeStorageHealth((next) => setStorageHealth(next));
    const unsubHaptics = subscribeHaptics((next) => setHapticsOn(next));
    return () => {
      unsubStorage();
      unsubHaptics();
    };
  }, []);

  const update = (patch: Partial<GraphicsPreferences>) => {
    playDatapadTone('nav');
    onChangePrefs({ ...prefs, ...patch });
  };

  const verifyOffline = async () => {
    if (offlineBusy.current) return;
    const request = ++offlineRequest.current;
    setCheckingOffline(true);
    setOfflineStatus(getOfflinePackStatus());
    try {
      const status = await checkOfflinePackStatus(BASE_CATALOG.eras);
      if (offlineRequest.current === request) setOfflineStatus(status);
    } catch {
      if (offlineRequest.current === request) setOfflineStatus({...getOfflinePackStatus(),cached:false,playReady:false,phase:'error',reason:'The stored offline archive could not be verified.'});
    } finally {
      if (offlineRequest.current === request) setCheckingOffline(false);
    }
  };
  useEffect(() => {
    void verifyOffline();
    const refresh = () => { if (document.visibilityState === 'visible') void verifyOffline(); };
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    return () => {
      ++offlineRequest.current;
      window.removeEventListener('focus',refresh);
      document.removeEventListener('visibilitychange',refresh);
    };
  }, []);

  const handleDownloadAllEras = async () => {
    if (offlineBusy.current || checkingOffline) return;
    playDatapadTone('confirm');
    offlineBusy.current = true;
    const request = ++offlineRequest.current;
    setCachingOffline(true);
    setCacheProgress({ completed: 0, total: requiredAssets, failed: 0, currentLabel: 'Starting...' });
    try {
      const res = await precacheAllErasForOffline(BASE_CATALOG.eras, (prog) => {
        if (offlineRequest.current === request) setCacheProgress(prog);
      });
      if (offlineRequest.current !== request) return;
      setOfflineStatus(res.status);
      setCacheProgress({completed:res.completed+res.failed,total:res.total,failed:res.failed,currentLabel:res.success?'Verified':'Download incomplete'});
      playDatapadTone(res.status.playReady ? 'victory' : 'confirm');
    } catch {
      if (offlineRequest.current === request) setOfflineStatus({...getOfflinePackStatus(),cached:false,playReady:false,phase:'error',reason:'The offline preparation failed. Existing saves were not changed.'});
    } finally {
      offlineBusy.current = false;
      if (offlineRequest.current === request) setCachingOffline(false);
    }
  };
  const archiveReady = !checkingOffline && !cachingOffline && offlineStatus.cached && offlineStatus.phase==='ready';
  const offlinePlayReady = archiveReady && offlineStatus.playReady;
  const archivePhase = cachingOffline?'downloading':checkingOffline?'checking':offlineStatus.phase;

  return (
    <div data-testid="graphics-settings-panel" className="p-4 space-y-4">
      {/* Career Job-Reactive Theme Toggle */}
      <div className="rounded-xl border border-white/10 bg-[#0A1019]/80 p-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-bold text-white">Faction &amp; career display</div>
          <div className="text-[11px] text-[#94A6BA] leading-snug">
            {prefs.jobThemeEnabled && prefs.colorScheme === 'auto'
              ? activeJobThemeLabel
                ? `Active: ${activeJobThemeLabel}`
                : 'Matches your allegiance and current work'
              : prefs.jobThemeEnabled && prefs.colorScheme !== 'auto'
                ? 'Paused while a custom Color Scheme is selected (tap to reactivate)'
                : 'Classic Datapad override active'}
          </div>
        </div>
        <button
          type="button"
          data-testid="toggle-job-theme-btn"
          aria-pressed={prefs.jobThemeEnabled && prefs.colorScheme === 'auto'}
          onClick={() => {
            const turningOn = !(prefs.jobThemeEnabled && prefs.colorScheme === 'auto');
            update(
              turningOn
                ? { jobThemeEnabled: true, colorScheme: 'auto', accentOverride: 'scheme' }
                : { jobThemeEnabled: false }
            );
          }}
          className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            prefs.jobThemeEnabled && prefs.colorScheme === 'auto'
              ? 'border-[var(--theme-accent,#E0A43E)] bg-white/[0.08] text-white'
              : 'border-white/15 bg-[#11151B] text-[#94A6BA] hover:text-white'
          }`}
        >
          {prefs.jobThemeEnabled && prefs.colorScheme === 'auto' ? 'Flight Deck' : 'Classic'}
        </button>
      </div>

      {/* Color Scheme Picker */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-white inline-flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[var(--theme-accent,#E0A43E)]" aria-hidden="true" />
            <span>Color Scheme</span>
          </div>
          {prefs.colorScheme === 'auto' && activePlanetName && (
            <span className="font-mono-tabular text-[11px] text-[#94A6BA] truncate">
              Tint: {prefs.jobThemeEnabled && activeJobThemeLabel ? activeJobThemeLabel : activePlanetName}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {GRAPHICS_COLOR_SCHEMES.map((scheme) => {
            const active = prefs.colorScheme === scheme.id;
            return (
              <button
                key={scheme.id}
                type="button"
                data-testid={`color-scheme-${scheme.id}`}
                aria-pressed={active}
                onClick={() => update({ colorScheme: scheme.id })}
                className={`min-h-[56px] w-full rounded-xl border p-2.5 text-left transition-colors flex items-center gap-2.5 ${
                  active
                    ? 'border-[var(--theme-accent,#E0A43E)] bg-white/[0.06]'
                    : 'border-white/10 bg-[#0A1019]/75 hover:border-white/25'
                }`}
              >
                {/* Live Dual-Swatch Mini Preview */}
                <span
                  aria-hidden="true"
                  className="w-9 h-9 rounded-lg border border-white/15 shrink-0 flex flex-col overflow-hidden"
                  style={{ backgroundColor: scheme.canvasHex }}
                >
                  <span
                    className="h-1/2 w-full"
                    style={{
                      background: `linear-gradient(135deg, ${scheme.surfaceHex} 55%, ${scheme.accentHex} 55%)`,
                    }}
                  />
                  <span
                    className="h-1/2 w-full flex items-center justify-end pr-1"
                    style={{ backgroundColor: scheme.canvasHex }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: scheme.secondaryHex }}
                    />
                  </span>
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-white truncate">{scheme.name}</span>
                    {active && (
                      <Check
                        className="w-3.5 h-3.5 text-[var(--theme-accent,#E0A43E)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="block text-[11px] text-[#94A6BA] leading-tight line-clamp-1 mt-0.5">
                    {scheme.tagline}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Accent Highlight Override */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-white">Accent Trim</div>
        <div className="flex flex-wrap gap-1.5">
          {GRAPHICS_ACCENT_PRESETS.map((preset) => {
            const active = prefs.accentOverride === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`accent-preset-${preset.id}`}
                aria-pressed={active}
                onClick={() => update({ accentOverride: preset.id })}
                className={`min-h-[40px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[var(--theme-accent,#E0A43E)] bg-white/[0.08] text-white'
                    : 'border-white/10 bg-[#0A1019]/75 text-[#CBD5E1] hover:border-white/25'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                  style={{
                    backgroundColor: preset.hex ?? 'var(--theme-accent, #E0A43E)',
                  }}
                />
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <button type="button" data-testid="oled-preset" aria-pressed={!!prefs.oled} onClick={()=>update({oled:!prefs.oled})}
        className="w-full rounded-xl text-left bg-black border border-slate-700 p-3 min-h-12">
        <strong>OLED · {prefs.oled?'On':'Off'}</strong>
        <span className="block text-xs text-slate-300">Black surfaces, fewer effects and no starfield. Keeps your motion preference.</span>
      </button>
      {/* Layout Density */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-white inline-flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[var(--theme-secondary,#4EA8DE)]" aria-hidden="true" />
          <span>Layout Density</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Layout Density">
          {DENSITY_OPTIONS.map((opt) => {
            const active = prefs.layoutDensity === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`density-${opt.id}`}
                aria-pressed={active}
                onClick={() => update({ layoutDensity: opt.id })}
                className={`min-h-[48px] px-2 py-1.5 rounded-xl border text-center transition-colors ${
                  active
                    ? 'border-[var(--theme-accent,#E0A43E)] bg-white/[0.08] text-white'
                    : 'border-white/10 bg-[#0A1019]/75 text-[#CBD5E1] hover:border-white/25'
                }`}
              >
                <span className="block text-xs font-bold whitespace-nowrap">{opt.label}</span>
                <span className="block text-[10px] text-[#8FA0B5] truncate">{opt.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Card Surface Style */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-white">Card Surface Style</div>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Card Surface Style">
          {SURFACE_OPTIONS.map((opt) => {
            const active = prefs.surfaceStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`surface-${opt.id}`}
                aria-pressed={active}
                onClick={() => update({ surfaceStyle: opt.id })}
                className={`min-h-[48px] px-2 py-1.5 rounded-xl border text-center transition-colors ${
                  active
                    ? 'border-[var(--theme-accent,#E0A43E)] bg-white/[0.08] text-white'
                    : 'border-white/10 bg-[#0A1019]/75 text-[#CBD5E1] hover:border-white/25'
                }`}
              >
                <span className="block text-xs font-bold whitespace-nowrap">{opt.label}</span>
                <span className="block text-[10px] text-[#8FA0B5] truncate">{opt.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 9.2 one-tap render profiles; no art or character data changes. */}
      <div className="space-y-2 rounded-xl border border-[#34465b] p-3" data-testid="performance-presets">
        <h3 className="text-sm font-semibold text-white">Display presets</h3>
        <p className="text-xs text-[#b6c9dc]">Keep every illustration. Reduce animation and 3D work for smoother phone play.</p>
        <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2" role="group" aria-label="Display performance presets">
          {([['cinematic','Cinematic'],['balanced','Balanced mobile'],['battery','Battery saver']] as const).map(([mode,label]) => {
            const next=performancePreset(prefs,mode);
            const active=next.vfxQuality===prefs.vfxQuality&&next.holomap3dQuality===prefs.holomap3dQuality&&next.starfieldEnabled===prefs.starfieldEnabled;
            return <button key={mode} type="button" data-testid={'performance-preset-'+mode} aria-pressed={active} onClick={()=>update(next)}
              className={`min-h-[44px] px-2 py-2 rounded-lg text-xs font-semibold border ${active?'border-[#E0A43E] text-[#F4D18C] bg-[#162333]':'border-[#34465b] text-[#d3e0ec]'}`}>{label}</button>;
          })}
        </div>
        <button type="button" data-testid="toggle-large-text" aria-pressed={!!prefs.largeText} onClick={()=>update({largeText:!prefs.largeText})}
          className="min-h-[44px] w-full rounded-lg border border-[#34465b] text-sm text-[#e3edf8]">Larger reading text: {prefs.largeText?'On':'Off'}</button>
      </div>
      {/* Visual Effects Quality */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-white inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--theme-accent,#E0A43E)]" aria-hidden="true" />
          <span>Visual Effects Quality</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Visual Effects Quality">
          {VFX_OPTIONS.map((opt) => {
            const active = prefs.vfxQuality === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`vfx-${opt.id}`}
                aria-pressed={active}
                onClick={() => update({ vfxQuality: opt.id })}
                className={`min-h-[48px] px-2 py-1.5 rounded-xl border text-center transition-colors ${
                  active
                    ? 'border-[var(--theme-accent,#E0A43E)] bg-white/[0.08] text-white'
                    : 'border-white/10 bg-[#0A1019]/75 text-[#CBD5E1] hover:border-white/25'
                }`}
              >
                <span className="block text-xs font-bold whitespace-nowrap">{opt.label}</span>
                <span className="block text-[10px] text-[#8FA0B5] truncate">{opt.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3D Holomap Quality (Manual Low / High Toggle) */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-white">
            3D Holomap Quality
          </div>
          <span className="font-mono-tabular text-[11px] text-[#94A6BA]">
            {prefs.holomap3dQuality === 'low' ? 'Mobile battery mode' : 'Full PBR & orbits'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="3D Holomap Quality">
          {(
            [
              { id: 'low', label: 'Low (3D Lite)', hint: 'Lighter stars & shaders' },
              { id: 'high', label: 'High (Full 3D)', hint: 'Full starfield & shadows' },
            ] as const
          ).map((opt) => {
            const active = (prefs.holomap3dQuality ?? 'high') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`holomap-quality-${opt.id}`}
                aria-pressed={active}
                onClick={() => update({ holomap3dQuality: opt.id })}
                className={`min-h-[48px] px-2 py-1.5 rounded-xl border text-center transition-colors ${
                  active
                    ? 'border-[var(--theme-accent,#E0A43E)] bg-white/[0.08] text-white'
                    : 'border-white/10 bg-[#0A1019]/75 text-[#CBD5E1] hover:border-white/25'
                }`}
              >
                <span className="block text-xs font-bold whitespace-nowrap">{opt.label}</span>
                <span className="block text-[10px] text-[#8FA0B5] truncate">{opt.hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Starfield & Reduce Motion Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          data-testid="toggle-starfield-btn"
          aria-pressed={prefs.starfieldEnabled}
          onClick={() => update({ starfieldEnabled: !prefs.starfieldEnabled })}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
            prefs.starfieldEnabled && prefs.vfxQuality !== 'performance'
              ? 'border-[var(--theme-secondary,#4EA8DE)]/65 bg-white/[0.06] text-white'
              : 'border-white/10 bg-[#0A1019]/75 text-[#94A6BA]'
          }`}
        >
          <Stars className="w-4 h-4 text-[var(--theme-secondary,#4EA8DE)] shrink-0" aria-hidden="true" />
          <span>
            Starfield: {prefs.vfxQuality === 'performance' ? 'Off (Perf)' : prefs.starfieldEnabled ? 'On' : 'Off'}
          </span>
        </button>

        <button
          type="button"
          data-testid="toggle-reduce-motion-btn"
          aria-pressed={reduceMotion}
          onClick={onToggleReduceMotion}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
            reduceMotion
              ? 'border-[#38BDF8]/65 bg-[#102033] text-[#BAE6FD]'
              : 'border-white/10 bg-[#0A1019]/75 text-[#CBD5E1] hover:border-white/25'
          }`}
        >
          {reduceMotion ? (
            <ZapOff className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
          ) : (
            <Zap className="w-4 h-4 text-[var(--theme-accent,#E0A43E)] shrink-0" aria-hidden="true" />
          )}
          <span>Reduce Motion: {reduceMotion ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          data-testid="toggle-haptics-btn"
          aria-pressed={hapticsOn}
          onClick={() => setHapticsEnabled(!hapticsOn)}
          className={`sm:col-span-2 min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
            hapticsOn
              ? 'border-[#3FA372]/65 bg-[#0E2018] text-[#A7F3D0]'
              : 'border-white/10 bg-[#0A1019]/75 text-[#94A6BA] hover:border-white/25'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Android Tactile Haptics: {hapticsOn ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Offline Play & Save Storage Safety */}
      <div
        data-testid="offline-and-storage-panel"
        className="rounded-xl border border-white/10 bg-[#0A1019]/85 p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-white inline-flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-[#6BA8D9]" aria-hidden="true" />
            <span>Offline Play &amp; Save Vault</span>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#94A6BA]">
            {storageHealth.idbAvailable ? 'IndexedDB + Local' : 'Local Storage'}
          </span>
        </div>

        {/* Storage Quota Meter */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#94A6BA]">Local Save Mirror Usage</span>
            <span className="font-mono-tabular text-[#E2E8F0]">
              {Math.max(1, Math.round(storageHealth.localBytes / 1024))} KB ({storageHealth.usagePct}%)
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                storageHealth.mode === 'healthy'
                  ? 'bg-[#3FA372]'
                  : storageHealth.mode === 'warning'
                    ? 'bg-[#D98A2B]'
                    : 'bg-[#DC4C4C]'
              }`}
              style={{ width: `${Math.min(100, Math.max(4, storageHealth.usagePct))}%` }}
            />
          </div>
          {storageHealth.message && (
            <div className="flex items-start gap-1.5 pt-1 text-[11px] text-[#F4D18C] leading-snug">
              <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{storageHealth.message}</span>
            </div>
          )}
        </div>

        {/* Download All 15 Eras for Offline Play */}
        <div className="border-t border-white/[0.08] pt-2.5 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">Offline Era Archive</div>
              <div data-testid="offline-pack-status" data-phase={archivePhase} data-play-ready={String(offlinePlayReady)} role="status" aria-live="polite" className="text-[11px] text-[#94A6BA] leading-snug break-words">
                {checkingOffline?'Checking the installed archive. Offline readiness is not yet verified.':
                  cachingOffline?'Preparing and checking each required asset. Offline readiness is not yet verified.':
                  archiveReady?offlineStatus.mode==='packaged'
                    ? `Verified ${offlineStatus.assetCount}/${offlineStatus.requiredCount} assets packaged on this device. All ${offlineStatus.eraCount} eras available locally.`
                    : `Verified ${offlineStatus.assetCount}/${offlineStatus.requiredCount} installed assets across ${offlineStatus.eraCount} eras. ${offlinePlayReady?'The archive and app shell are ready for offline play on this version.':'The installed archive is complete, but offline app startup is not yet verified.'}`
                  : `Offline archive not ready · ${offlineStatus.assetCount}/${offlineStatus.requiredCount||requiredAssets} assets verified.`}
                {!offlinePlayReady&&!checkingOffline&&!cachingOffline&&offlineStatus.reason&&<p className="text-[#F4D18C] mt-1">{offlineStatus.reason}</p>}
              </div>
            </div>
            {offlinePlayReady && (
              <CheckCircle2 className="w-4 h-4 text-[#3FA372] shrink-0 mt-0.5" aria-hidden="true" />
            )}
          </div>

          {cacheProgress && (
            <div data-testid="offline-pack-progress" role="status" aria-live="polite" className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-[#A8D8FF]">
                <span className="truncate">{cacheProgress.currentLabel}</span>
                <span className="font-mono-tabular shrink-0 ml-2">
                  {cacheProgress.completed}/{cacheProgress.total}
                </span>
              </div>
              {cacheProgress.failed>0&&<p data-testid="offline-pack-failed" className="text-[#F4D18C]">{cacheProgress.failed} required asset(s) failed verification or storage.</p>}
              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#6BA8D9] transition-all"
                  style={{
                    width: `${Math.round(
                      (cacheProgress.completed / Math.max(1, cacheProgress.total)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          <button
            type="button"
            data-testid="download-all-eras-offline-btn"
            disabled={cachingOffline||checkingOffline}
            onClick={handleDownloadAllEras}
            className="w-full min-h-[44px] px-3 rounded-lg border border-[#6BA8D9]/45 bg-[#0F1824] hover:border-[#6BA8D9] text-[#BAE6FD] text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            {cachingOffline ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <CloudDownload className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {cachingOffline
                ? 'Preparing Offline Archive...'
                : checkingOffline?'Checking Offline Archive...':offlineStatus.mode==='packaged'?'Verify Packaged Era Data':archiveReady
                  ? 'Refresh Offline Era Cache'
                  : 'Download All 15 Eras for Offline Play'}
            </span>
          </button>
          <button type="button" data-testid="recheck-offline-pack-btn" disabled={checkingOffline||cachingOffline} onClick={()=>void verifyOffline()} className="w-full min-h-[44px] rounded-lg border border-white/20 px-3 text-xs font-semibold text-[#CBD5E1] disabled:opacity-50">
            Verify installed archive
          </button>
        </div>
      </div>

      {/* Reset Visual Defaults */}
      <button
        type="button"
        data-testid="reset-graphics-prefs-btn"
        onClick={() => {
          playDatapadTone('nav');
          onResetPrefs();
        }}
        className="w-full min-h-[44px] rounded-xl border border-white/12 bg-[#0A1019]/70 hover:border-white/25 text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center justify-center gap-2"
      >
        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Reset Visual Defaults</span>
      </button>
    </div>
  );
};
