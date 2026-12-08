import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Globe2,
  Heart,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Skull,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CharacterState, EventCategory, EventData, GameCatalog } from '../engine/types';
import {
  DEFAULT_GRAPHICS_PREFS,
  getColorSchemeById,
  type GraphicsPreferences,
} from '../engine/graphicsPreferences';
import type { AppUpdaterController } from '../hooks/useAppUpdater';
import { AppUpdatesSettingsPanel } from './AppUpdateUI';
import { CollapsibleSection } from './CollapsibleSection';
import { GraphicsSettingsPanel } from './GraphicsSettingsPanel';
import {
  calculateChildInheritance,
  checkEventChoiceAvailable,
  evaluateChoiceStressPreview,
  evaluateStatCheck,
  formatGalacticYear,
  formatStatCheckLabel,
  getEffectiveEraData,
  getEventChoiceOutcomePreview,
  getFactionById,
  getForceAlignmentLabel,
  getLegacyScore,
  getLoreForEvent,
  getPlayableChildren,
} from '../engine/engine';
import { getEventEntranceClasses } from '../engine/eventAnimations';
import { resolveGalacticOrCareerEventScene } from '../engine/animatedEventScenes';
import { getEventSceneImage } from '../engine/visualAtmosphere';
import { AnimatedEventScene } from './AnimatedEventScene';
import { MusicPlayerControl } from './MusicPlayerControl';
import { PWAInstallButton } from './PWAInstall';

interface EventModalProps {
  event: EventData;
  state: CharacterState;
  catalog?: GameCatalog;
  onChoose: (choiceId: string) => void;
}

const EVENT_VISUAL_THEME: Record<
  EventCategory,
  {
    kindLabel: string;
    border: string;
    headerBg: string;
    kickerText: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  galactic: {
    kindLabel: 'Galactic Event',
    border: 'border-[#C84A4A]/80 shadow-[0_0_40px_rgba(200,74,74,0.24)]',
    headerBg: 'bg-gradient-to-r from-[#341117] via-[#1C1219] to-[#231910]',
    kickerText: 'text-[#F8B4B4]',
    Icon: Globe2,
  },
  force: {
    kindLabel: 'Character Event · The Force',
    border: 'border-[#38BDF8]/70 shadow-[0_0_36px_rgba(56,189,248,0.18)]',
    headerBg: 'bg-gradient-to-r from-[#0F2236] via-[#121A28] to-[#151A2B]',
    kickerText: 'text-[#7DD3FC]',
    Icon: Sparkles,
  },
  underworld: {
    kindLabel: 'Character Event · Underworld',
    border: 'border-[#E07A3E]/70 shadow-[0_0_34px_rgba(224,122,62,0.18)]',
    headerBg: 'bg-gradient-to-r from-[#2A170E] via-[#18141A] to-[#131720]',
    kickerText: 'text-[#FDBA74]',
    Icon: Skull,
  },
  career: {
    kindLabel: 'Character Event · Career',
    border: 'border-[#4EBA87]/65 shadow-[0_0_32px_rgba(78,186,135,0.16)]',
    headerBg: 'bg-gradient-to-r from-[#0F261D] via-[#121C22] to-[#141A23]',
    kickerText: 'text-[#86EFAC]',
    Icon: Briefcase,
  },
  faction: {
    kindLabel: 'Character Event · Faction',
    border: 'border-[#C084FC]/65 shadow-[0_0_32px_rgba(192,132,252,0.16)]',
    headerBg: 'bg-gradient-to-r from-[#21152E] via-[#161724] to-[#131822]',
    kickerText: 'text-[#E9D5FF]',
    Icon: Users,
  },
  personal: {
    kindLabel: 'Character Event · Personal',
    border: 'border-[#E0A43E]/65 shadow-[0_0_32px_rgba(224,164,62,0.16)]',
    headerBg: 'bg-gradient-to-r from-[#261D0F] via-[#171922] to-[#121821]',
    kickerText: 'text-[#F4D18C]',
    Icon: Heart,
  },
};

export const EventModal: React.FC<EventModalProps> = ({ event, state, catalog, onChoose }) => {
  const [loreExpanded, setLoreExpanded] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);

  const matchedLore = useMemo(
    () => (catalog ? getLoreForEvent(event, state, catalog) : null),
    [catalog, event, state]
  );
  const eraData = useMemo(
    () => (catalog ? getEffectiveEraData(state, catalog) : undefined),
    [catalog, state]
  );

  const theme = EVENT_VISUAL_THEME[event.category] ?? EVENT_VISUAL_THEME.personal;
  const cinema = getEventEntranceClasses('event', event.category);
  const EventIcon = theme.Icon;
  const eventKind = event.category === 'galactic' ? 'galactic' : 'character';
  const sceneImage = getEventSceneImage(event.category, eraData?.bannerImage);
  const animatedSceneProfile = useMemo(
    () =>
      resolveGalacticOrCareerEventScene({
        category: event.category,
        title: event.title,
        prompt: event.prompt,
      }),
    [event.category, event.title, event.prompt]
  );

  useEffect(() => {
    setLoreExpanded(false);
    setSceneFailed(false);
  }, [event.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx === -1 || idx >= event.choices.length) return;
      const choice = event.choices[idx];
      if (!choice) return;
      const check = checkEventChoiceAvailable(state, choice);
      if (check.eligible) {
        e.preventDefault();
        onChoose(choice.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, state, onChoose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-dialog-title"
      data-testid="event-modal"
      data-event-kind={eventKind}
      data-cinema-theme={cinema.theme}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md sm:p-6"
    >
      <div
        key={event.id}
        className={`${cinema.modalClass} w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-2xl sm:rounded-2xl border holo-glass text-[#E6EDF5] ${theme.border}`}
      >
        {animatedSceneProfile ? (
          <AnimatedEventScene
            profile={animatedSceneProfile}
            eraBannerFallback={eraData?.bannerImage}
            heightClass="h-40 sm:h-48"
            imageOpacityClass="opacity-85"
            headerEffectClass={cinema.headerEffectClass}
            accentLineClass={cinema.accentLineClass}
            className="border-b border-white/10"
          >
            <div className="h-full flex flex-col justify-end space-y-1.5 px-5 pb-4 pt-5 sm:px-6">
              <div className={`inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold ${theme.kickerText}`}>
                <EventIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {theme.kindLabel} · {formatGalacticYear(state.currentYear)} · Age {state.age}
                </span>
              </div>
              <h2
                id="event-dialog-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-tight"
              >
                {event.title}
              </h2>
            </div>
          </AnimatedEventScene>
        ) : (
          <div className={`relative h-36 sm:h-44 overflow-hidden border-b border-white/10 ${theme.headerBg} ${cinema.headerEffectClass}`}>
            {!sceneFailed && (
              <img
                src={sceneImage}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setSceneFailed(true)}
                className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(7,11,17,0.22) 0%, rgba(7,11,17,0.72) 55%, rgba(11,17,26,0.98) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-[2px] ${cinema.accentLineClass}`}
            />
            <div className="relative h-full flex flex-col justify-end space-y-1.5 px-5 pb-4 pt-5 sm:px-6">
              <div className={`inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold ${theme.kickerText}`}>
                <EventIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {theme.kindLabel} · {formatGalacticYear(state.currentYear)} · Age {state.age}
                </span>
              </div>
              <h2
                id="event-dialog-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-tight"
              >
                {event.title}
              </h2>
            </div>
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-5">
        {event.narrativeMeta && (
          <div
            data-testid="event-narrative-meta"
            className="rounded-xl border border-[#2A3B52] bg-[#0C1420] px-3.5 py-2.5 space-y-0.5"
          >
            <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E]">
              {event.narrativeMeta.kickerLabel}
            </div>
            <div className="text-xs text-[#A8B7C9] leading-snug">
              {event.narrativeMeta.originNote}
            </div>
          </div>
        )}
        <p className="text-sm sm:text-base leading-relaxed text-[#CBD5E1]">{event.prompt}</p>

        {matchedLore && (
          <div className="rounded-xl border border-[#223347] bg-[#0C121B]">
            <button
              type="button"
              data-testid="event-lore-toggle"
              aria-expanded={loreExpanded}
              onClick={() => setLoreExpanded((v) => !v)}
              className="w-full min-h-[40px] px-3.5 py-2 text-left flex items-center justify-between gap-2 text-xs font-medium text-[#8EC5E8] hover:text-white transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <BookOpen className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Archive Context: <span className="text-[#E6EDF5] font-semibold">{matchedLore.title}</span>
                </span>
              </span>
              {loreExpanded ? (
                <ChevronUp className="w-4 h-4 text-[#7B8BA0] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#7B8BA0] shrink-0" aria-hidden="true" />
              )}
            </button>
            {loreExpanded && (
              <div
                data-testid="event-lore-body"
                className="px-3.5 pb-3.5 pt-2 border-t border-[#1A2636] space-y-2 text-xs"
              >
                <div className="font-mono-tabular text-[11px] text-[#4EA8DE]">
                  {matchedLore.subtitle}
                </div>
                <p className="text-[#CBD5E1] leading-relaxed">{matchedLore.body}</p>
                {matchedLore.keyFigures.length > 0 && (
                  <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                    Key Figures: <span className="text-[#E0A43E]">{matchedLore.keyFigures.join(' · ')}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          {event.choices.map((choice, idx) => {
            const check = checkEventChoiceAvailable(state, choice);
            const statCheckResult = choice.stat_check
              ? evaluateStatCheck(state, choice.stat_check, catalog)
              : null;
            const preview = getEventChoiceOutcomePreview(state, choice, catalog);
            const stressPreview = evaluateChoiceStressPreview(state, event, choice);
            const hint = choice.risk_hint ?? choice.riskHint ?? '';

            const previewTokens: Array<{ text: string; tone: string }> = [];
            if (stressPreview.stressDelta !== 0 && stressPreview.label) {
              previewTokens.push({
                text: stressPreview.label,
                tone: stressPreview.stressDelta > 0 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]',
              });
            }
            if (preview.creditsDelta !== null) {
              previewTokens.push({
                text: `${preview.creditsDelta > 0 ? '+' : ''}${preview.creditsDelta.toLocaleString()} cr`,
                tone: preview.creditsDelta > 0 ? 'text-[#4EBA87]' : 'text-[#F4A6A6]',
              });
            }
            for (const sd of preview.statDeltas) {
              previewTokens.push({
                text: sd,
                tone: sd.startsWith('-') ? 'text-[#F4A6A6]' : 'text-[#7DD3FC]',
              });
            }
            for (const fr of preview.factionRepDeltas) {
              previewTokens.push({
                text: `${fr.delta > 0 ? '+' : ''}${fr.delta} ${fr.factionName} Rep`,
                tone: fr.delta > 0 ? 'text-[#E0A43E]' : 'text-[#F4A6A6]',
              });
            }
            if (preview.forceAlignmentLabel) {
              previewTokens.push({
                text: `Force ${preview.forceAlignmentLabel}`,
                tone: preview.forceAlignmentLabel.startsWith('+') ? 'text-[#7DD3FC]' : 'text-[#F4A6A6]',
              });
            }
            if (preview.fatalityRiskPct > 0) {
              previewTokens.push({
                text: `${preview.fatalityRiskPct}% Fatality Risk`,
                tone: 'text-[#FF8A8A]',
              });
            }
            for (const flag of preview.specialFlags) {
              previewTokens.push({ text: flag, tone: 'text-[#F4D18C]' });
            }

            return (
              <button
                key={choice.id}
                type="button"
                disabled={!check.eligible}
                onClick={() => onChoose(choice.id)}
                className={`w-full min-h-[54px] text-left rounded-xl border p-4 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                  check.eligible
                    ? 'border-white/12 bg-[#121B28]/85 hover:border-[#E0A43E] hover:bg-[#192638]/95'
                    : 'border-white/[0.06] bg-[#0B1018]/75 opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    <span className="hidden sm:inline font-mono-tabular text-[11px] text-[#E0A43E] mr-2">
                      [{idx + 1}]
                    </span>
                    {choice.label}
                  </span>
                  {choice.stat_check && statCheckResult && preview.statCheck && (
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        statCheckResult.passed ? 'text-[#4EBA87]' : 'text-[#F29C9C]'
                      }`}
                    >
                      {formatStatCheckLabel(choice.stat_check)} ({statCheckResult.current}) ·{' '}
                      {preview.statCheck.passed ? 'Pass 100%' : `Odds ${preview.statCheck.oddsPct}%`}
                    </span>
                  )}
                </div>
                {hint && (
                  <div className="font-mono-tabular text-xs text-[#94A3B8] mt-1">
                    {check.eligible ? hint : `Unavailable: ${check.reasons.join(' · ')}`}
                  </div>
                )}
                {!hint && !check.eligible && (
                  <div className="font-mono-tabular text-xs text-[#F29C9C] mt-1">
                    Unavailable: {check.reasons.join(' · ')}
                  </div>
                )}
                {check.eligible && previewTokens.length > 0 && (
                  <div
                    data-testid={`event-choice-preview-${choice.id}`}
                    className="font-mono-tabular text-[11px] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#CBD5E1]"
                  >
                    {previewTokens.map((tok, tIdx) => (
                      <React.Fragment key={tIdx}>
                        {tIdx > 0 && <span className="text-[#475569]" aria-hidden="true">·</span>}
                        <span className={tok.tone}>{tok.text}</span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  open: boolean;
  muted: boolean;
  reduceMotion: boolean;
  graphicsPrefs?: GraphicsPreferences;
  activePlanetName?: string;
  updater?: AppUpdaterController;
  onChangeGraphicsPrefs?: (next: GraphicsPreferences) => void;
  onResetGraphicsPrefs?: () => void;
  onToggleMute: () => void;
  onToggleReduceMotion: () => void;
  onOpenHallOfFame?: () => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onResetSave: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  muted,
  reduceMotion,
  graphicsPrefs = DEFAULT_GRAPHICS_PREFS,
  activePlanetName,
  updater,
  onChangeGraphicsPrefs,
  onResetGraphicsPrefs,
  onToggleMute,
  onToggleReduceMotion,
  onOpenHallOfFame,
  onResume,
  onReturnTitle,
  onResetSave,
}) => {
  const [openGraphics, setOpenGraphics] = useState(true);
  const [openAudio, setOpenAudio] = useState(false);
  const [openUpdates, setOpenUpdates] = useState(false);
  const [openSystem, setOpenSystem] = useState(false);

  useEffect(() => {
    if (open) {
      setOpenGraphics(true);
      setOpenAudio(false);
      setOpenUpdates(false);
      setOpenSystem(false);
    }
  }, [open]);

  if (!open) return null;

  const activeScheme = getColorSchemeById(graphicsPrefs.colorScheme);
  const densityLabel =
    graphicsPrefs.layoutDensity.charAt(0).toUpperCase() + graphicsPrefs.layoutDensity.slice(1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      data-testid="pause-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onResume();
      }}
    >
      <div className="modal-cinema-enter w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-white/12 holo-glass text-[#E6EDF5] shadow-2xl">
        <div className="shrink-0 flex items-center justify-between gap-4 border-b border-white/10 px-4 sm:px-5 py-3">
          <div className="min-w-0">
            <h2 id="pause-modal-title" className="font-display text-2xl font-bold tracking-wide text-white truncate">
              Datapad Menu
            </h2>
            <p className="font-mono-tabular text-[11px] text-[#94A6BA] truncate">
              {activeScheme.name} · {densityLabel} · {graphicsPrefs.surfaceStyle}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={onResume}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/[0.06] hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 max-h-[calc(90dvh-4.75rem)] overflow-y-auto overscroll-y-contain touch-pan-y p-4 space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[44px] rounded-xl text-sm font-bold text-[#0B0F14] transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--theme-accent, #E0A43E)' }}
          >
            Resume Life
          </button>

          {/* Main Section: Graphics & Display Settings (Starts Open) */}
          <CollapsibleSection
            title="Graphics & Display"
            meta={`${activeScheme.name.split(' ')[0]} · ${densityLabel}`}
            icon={<Palette className="w-4 h-4 text-[var(--theme-accent,#E0A43E)]" aria-hidden="true" />}
            open={openGraphics}
            onToggle={() => setOpenGraphics((prev) => !prev)}
            compact
            testId="menu-section-graphics"
          >
            <GraphicsSettingsPanel
              prefs={graphicsPrefs}
              reduceMotion={reduceMotion}
              activePlanetName={activePlanetName}
              onChangePrefs={(next) => onChangeGraphicsPrefs?.(next)}
              onResetPrefs={() => onResetGraphicsPrefs?.()}
              onToggleReduceMotion={onToggleReduceMotion}
            />
          </CollapsibleSection>

          {/* Secondary Section: Audio & Soundtrack (Starts Collapsed) */}
          <CollapsibleSection
            title="Audio & Soundtrack"
            meta={muted ? 'Muted' : 'Active'}
            metaAccentClass={muted ? 'text-[#F2A0A5]' : 'text-[#4EBA87]'}
            icon={
              muted ? (
                <VolumeX className="w-4 h-4 text-[#F2A0A5]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#4EBA87]" aria-hidden="true" />
              )
            }
            open={openAudio}
            onToggle={() => setOpenAudio((prev) => !prev)}
            compact
            testId="menu-section-audio"
          >
            <div className="p-3.5 space-y-2.5">
              <MusicPlayerControl variant="panel" />
              <button
                type="button"
                onClick={onToggleMute}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#0A1019]/75 text-sm font-medium text-[#E6EDF5] hover:border-white/25"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {muted ? 'Unmute All Datapad Audio' : 'Mute All Datapad Audio'}
              </button>
            </div>
          </CollapsibleSection>

          {/* Secondary Section: App Updates (Starts Collapsed) */}
          {updater && (
            <CollapsibleSection
              title="App Updates"
              meta={
                updater.status === 'available' || updater.status === 'native_required'
                  ? 'Update Ready'
                  : updater.status === 'downloading'
                    ? `${updater.downloadProgress}%`
                    : updater.status === 'checking'
                      ? 'Checking...'
                      : `v${updater.localBuild.appVersion}`
              }
              metaAccentClass={
                updater.status === 'available' || updater.status === 'native_required'
                  ? 'text-[var(--theme-accent,#E0A43E)]'
                  : updater.status === 'up_to_date'
                    ? 'text-[#67D69F]'
                    : 'text-[#94A6BA]'
              }
              icon={
                <RefreshCw
                  className={`w-4 h-4 text-[var(--theme-accent,#E0A43E)] ${
                    updater.status === 'checking' ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
              }
              open={openUpdates}
              onToggle={() => setOpenUpdates((prev) => !prev)}
              compact
              testId="menu-section-updates"
            >
              <AppUpdatesSettingsPanel updater={updater} />
            </CollapsibleSection>
          )}

          {/* Secondary Section: Save, Hall of Fame & System (Starts Collapsed) */}
          <CollapsibleSection
            title="Save, Hall of Fame & System"
            meta="Data & App"
            metaAccentClass="text-[#94A6BA]"
            icon={<Save className="w-4 h-4 text-[#94A6BA]" aria-hidden="true" />}
            open={openSystem}
            onToggle={() => setOpenSystem((prev) => !prev)}
            compact
            testId="menu-section-system"
          >
            <div className="p-3.5 space-y-2.5">
              {onOpenHallOfFame && (
                <button
                  type="button"
                  onClick={onOpenHallOfFame}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#0A1019]/75 text-sm font-medium text-[#F4D18C] hover:border-[var(--theme-accent,#E0A43E)]"
                >
                  <Trophy className="w-4 h-4 text-[var(--theme-accent,#E0A43E)]" aria-hidden="true" />
                  Dynasty Hall of Fame
                </button>
              )}

              <div className="flex justify-center">
                <PWAInstallButton />
              </div>

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full min-h-[44px] rounded-lg border border-white/12 bg-[#0A1019]/75 text-sm font-medium text-[#CBD5E1] hover:border-white/25"
              >
                Title Screen
              </button>

              <button
                type="button"
                onClick={onResetSave}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#4D262A] bg-[#211317] text-sm font-medium text-[#F2A0A5] hover:bg-[#2C181D]"
              >
                <RotateCcw className="w-4 h-4" />
                Erase Save & Start Fresh
              </button>
            </div>
          </CollapsibleSection>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  onStartFresh: () => void;
  onContinueAsChild: (childId: string) => void;
  onOpenHallOfFame?: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  catalog,
  onStartFresh,
  onContinueAsChild,
  onOpenHallOfFame,
}) => {
  const faction = getFactionById(catalog, state.factionId);
  const highestRank = state.careerHistory.reduce(
    (best, cur) => (cur.rankTier > best.rankTier ? cur : best),
    { title: 'Independent Citizen', rankTier: 0 }
  );
  const children = getPlayableChildren(state);
  const inheritance = calculateChildInheritance(state, true);
  const generation = state.generation ?? 1;
  const legacyScore = getLegacyScore(state, catalog);
  const ribbonsEarned = (state.unlockedRibbonIds ?? []).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="epitaph-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
    >
      <div className="modal-cinema-enter w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-2xl border border-white/15 holo-glass p-5 sm:p-6 text-[#E6EDF5] shadow-2xl space-y-5">
        <div className="space-y-1 border-b border-[#1E2937] pb-4">
          <div className="font-mono-tabular text-xs text-[#D65A5A]">
            Chronicle Concluded · {formatGalacticYear(state.currentYear)}
            {generation > 1 ? ` · Generation ${generation}` : ''}
          </div>
          <h2 id="epitaph-title" className="font-display text-3xl font-bold tracking-wide text-white">
            {state.name}
          </h2>
          <p className="text-sm text-[#B2C0D0] leading-relaxed pt-1">
            {state.causeOfDeath ?? 'Your journey across the galaxy has reached its final chapter.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3">
            <div className="text-[11px] text-[#7B8BA0]">Years Lived</div>
            <div className="font-mono-tabular text-xl font-bold text-white">{state.age}</div>
          </div>
          <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3">
            <div className="text-[11px] text-[#7B8BA0]">Peak Credits</div>
            <div className="font-mono-tabular text-xl font-bold text-[#E0A43E]">
              {state.peakCredits.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3 col-span-2 sm:col-span-1">
            <div className="text-[11px] text-[#7B8BA0]">Final Faction</div>
            <div className="text-sm font-semibold text-white truncate">
              {faction?.shortName ?? state.factionId}
            </div>
          </div>
        </div>

        <div className="text-xs text-[#94A3B8] space-y-1">
          <div>
            Highest Role Held: <span className="text-[#E6EDF5] font-medium">{highestRank.title}</span>
          </div>
          {state.forceSensitive && (
            <div>
              Force Legacy:{' '}
              <span className="text-[#4EA8DE] font-medium">
                Attunement {state.forceLevel}/100 ({getForceAlignmentLabel(state.forceAlignment)})
              </span>
            </div>
          )}
          <div>
            Criminal Record:{' '}
            <span className="text-[#E6EDF5] font-medium">{state.criminalRecord} offenses</span>
          </div>
          <div>
            Family &amp; Companions Remembered:{' '}
            <span className="text-[#E6EDF5] font-medium">{state.relationships.length}</span>
          </div>
          <div>
            Galactic Legacy Score:{' '}
            <span className="font-mono-tabular text-[#E0A43E] font-semibold">
              {legacyScore.toLocaleString()} pts · {ribbonsEarned}/{(catalog.life.ribbons ?? []).length} Ribbons
            </span>
          </div>
        </div>

        {children.length > 0 && (
          <section
            data-testid="gameover-heirs-section"
            aria-label="Continue dynasty as your child"
            className="rounded-xl border border-[#E0A43E]/40 bg-[#151D28] p-4 space-y-3"
          >
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 font-display text-lg font-bold tracking-wide text-[#F4D18C]">
                <Users className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span>Play as Your Child</span>
              </div>
              <p className="font-mono-tabular text-[11px] text-[#A5B4C6]">
                Generation {generation + 1} · Estate Share {inheritance.creditsShare.toLocaleString()} cr
                {inheritance.starshipIds.length > 0
                  ? ` · ${inheritance.starshipIds.length} Starship${inheritance.starshipIds.length === 1 ? '' : 's'}`
                  : ''}
              </p>
            </div>

            <div className="divide-y divide-[#243143]">
              {children.map((child) => {
                const firstName = child.name.split(' ')[0] ?? child.name;
                return (
                  <div
                    key={child.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{child.name}</div>
                      <div className="font-mono-tabular text-xs text-[#94A3B8]">
                        {child.role} · Age {child.age ?? 0} · {child.species}
                        {child.forceSensitive ? ' · Force-Attuned' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`play-child-gameover-${child.id}`}
                      onClick={() => onContinueAsChild(child.id)}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap shrink-0"
                    >
                      <span>Play as {firstName}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className="space-y-2">
          {children.length === 0 && (
            <p className="text-xs text-[#7B8BA0]">
              No living children to inherit this chronicle. Raise or adopt a child in the Life tab to build a multi-generation dynasty.
            </p>
          )}
          <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
            Recorded automatically in your Dynasty Hall of Fame archive.
          </div>
          {onOpenHallOfFame && (
            <button
              type="button"
              data-testid="gameover-hall-of-fame-btn"
              onClick={onOpenHallOfFame}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#2C3A4F] bg-[#161F2B] text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E]"
            >
              <Trophy className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
              <span>View Dynasty Hall of Fame</span>
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={onStartFresh}
            className={`w-full min-h-[48px] rounded-xl text-sm font-bold whitespace-nowrap ${
              children.length > 0
                ? 'border border-[#2C3A4F] bg-[#161F2B] text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E]'
                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
            }`}
          >
            Begin New Life
          </button>
        </div>
      </div>
    </div>
  );
};
