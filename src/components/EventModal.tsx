import { FamilyTrail } from './InfiniteLives';
import { CompareLives } from './LivingGalaxy';
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { SheetGrabHandle } from './UnifiedSheetModal';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  Globe2,
  Heart,
  Image as ImageIcon,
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
import {
  getGlobalMenusState,
  setAllMenusOpen,
  subscribeCollapsiblePrefs,
} from '../engine/collapsiblePrefs';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { useFocusModePreference } from '../hooks/useFocusModePreference';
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
import {
  LEGACY_PERKS,
  computeLifeScorecard,
  loadLegacyVault,
  recordCompletedLifeToVault,
  saveLegacyVault,
  toggleLegacyPerk,
  unlockLegacyPerk,
  type LegacyPerkVault,
} from '../engine/simulation/legacyScorecard';
import { resolveGalacticOrCareerEventScene } from '../engine/animatedEventScenes';
import { getEventSceneImage } from '../engine/visualAtmosphere';
import { AnimatedEventScene } from './AnimatedEventScene';
import { MusicPlayerControl } from './MusicPlayerControl';
import { PWAInstallButton } from './PWAInstall';
import { FactionCrestSvg, RankInsigniaPlaqueSvg } from './FactionAndRankSvg';
import {
  getBlueOptionsForEvent,
  type BlueOptionMatch,
} from '../engine/chronicleSystems';
import { ConceptToken } from './HolocronConceptPopover';
import { LightboxCueBadge, useOptionalLightbox } from './ImageLightbox';
import { buildHoloEpitaphFromCharacter } from '../engine/holoEpitaphCard';
import { getActiveSaveSlotId } from '../engine/saveSlots';
import { DynastyBackupSection } from './DynastyBackupSection';
import { HoloEpitaphModal } from './HoloEpitaphModal';

interface EventModalProps {
  event: EventData;
  state: CharacterState;
  catalog?: GameCatalog;
  onChoose: (choiceId: string) => void;
  onChooseBlueOption?: (blueOption: BlueOptionMatch) => void;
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

export const EventModal: React.FC<EventModalProps> = ({
  event,
  state,
  catalog,
  onChoose,
  onChooseBlueOption,
}) => {
  const [loreExpanded, setLoreExpanded] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const lightbox = useOptionalLightbox();

  const blueOptions = useMemo(
    () => (catalog && onChooseBlueOption ? getBlueOptionsForEvent(state, event, catalog) : []),
    [catalog, onChooseBlueOption, state, event]
  );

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
  const sceneImage = getEventSceneImage(event.category, eraData?.bannerImage, {
    title: event.title,
    prompt: event.prompt,
    planetId: state.currentPlanetId,
  });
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
      const check = checkEventChoiceAvailable(state, choice, catalog);
      if (check.eligible) {
        e.preventDefault();
        onChoose(choice.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, state, catalog, onChoose]);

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
        className={`${cinema.modalClass} datapad-sheet-card w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-3xl sm:rounded-2xl border holo-glass text-[#E6EDF5] pb-safe-bottom ${theme.border}`}
      >
        <SheetGrabHandle className="bg-[#0B111A]" />
        {animatedSceneProfile ? (
          <AnimatedEventScene
            profile={animatedSceneProfile}
            eraBannerFallback={eraData?.bannerImage}
            heightClass="h-40 sm:h-48"
            imageOpacityClass="opacity-85"
            headerEffectClass={cinema.headerEffectClass}
            accentLineClass={cinema.accentLineClass}
            className="border-b border-white/10"
            lightboxTitle={event.title}
            lightboxSubtitle={`${theme.kindLabel} · ${formatGalacticYear(state.currentYear)}`}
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
                alt={event.title}
                referrerPolicy="no-referrer"
                onError={() => setSceneFailed(true)}
                className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(7,11,17,0.22) 0%, rgba(7,11,17,0.72) 55%, rgba(11,17,26,0.98) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${cinema.accentLineClass}`}
            />
            {lightbox && (
              <button
                type="button"
                onClick={() =>
                  lightbox.openLightbox(
                    [
                      {
                        kind: 'image',
                        src: sceneImage,
                        alt: event.title,
                        title: event.title,
                        subtitle: `${theme.kindLabel} · ${formatGalacticYear(state.currentYear)}`,
                      },
                    ],
                    0
                  )
                }
                aria-label={`Enlarge scene: ${event.title}`}
                data-testid="event-scene-inspect-btn"
                className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
              >
                <LightboxCueBadge position="top-right" />
              </button>
            )}
            <div className="relative z-20 pointer-events-none h-full flex flex-col justify-end space-y-1.5 px-5 pb-4 pt-5 sm:px-6">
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
          {blueOptions.length > 0 && onChooseBlueOption && (
            <div data-testid="event-blue-options" className="space-y-2 pb-1">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] font-mono text-sky-300">
                <span className="inline-flex items-center gap-1.5 uppercase tracking-[0.12em] whitespace-nowrap">
                  <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <ConceptToken termId="blue_options" label="Build-Reactive Blue Options" />
                </span>
                <span className="text-sky-400/80 whitespace-nowrap">Deterministic Payoff</span>
              </div>
              {blueOptions.map((blue) => {
                return (
                  <button
                    key={blue.id}
                    type="button"
                    data-testid={`blue-option-${blue.id}`}
                    onClick={() => onChooseBlueOption(blue)}
                    className="w-full min-h-[54px] text-left rounded-xl border border-sky-400/65 bg-sky-950/35 hover:border-sky-300 hover:bg-sky-900/45 p-4 transition-all active:scale-[0.98]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-sky-100">{blue.label}</span>
                      <span className="font-mono-tabular text-[11px] font-semibold text-sky-300">
                        Unlocked via {blue.sourceName}
                      </span>
                    </div>
                    {blue.contextLabel && (
                      <div className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-sky-400/90 mt-0.5">
                        {blue.contextLabel} · {blue.badge}
                      </div>
                    )}
                    <div className="text-xs text-sky-200/80 mt-1 leading-snug">{blue.description}</div>
                    <div className="font-mono-tabular text-[11px] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-emerald-300">
                      <span>+{blue.creditsBonus.toLocaleString()} cr</span>
                      <span className="text-slate-500">·</span>
                      <span>+{blue.repBonus} Faction Rep</span>
                      {blue.moraleBonus > 0 && (
                        <>
                          <span className="text-slate-500">·</span>
                          <span className="text-sky-300">+{blue.moraleBonus} Morale</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {event.choices.map((choice, idx) => {
            const check = checkEventChoiceAvailable(state, choice, catalog);
            const preview = getEventChoiceOutcomePreview(state, choice, catalog, event);
            const statCheckResult = preview.statCheck
              ? { passed: preview.statCheck.passed, current: preview.statCheck.current }
              : choice.stat_check
                ? evaluateStatCheck(state, choice.stat_check, catalog)
                : null;
            const hint = choice.risk_hint ?? choice.riskHint ?? '';

            const previewTokens: Array<{ text: string; tone: string }> = [];
            if (preview.loreBonusLabel) {
              previewTokens.push({
                text: preview.loreBonusLabel,
                tone: 'text-[#56CCF2]',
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
            if (preview.impactScopeLabel) {
              previewTokens.push({ text: preview.impactScopeLabel, tone: 'text-[#94A3B8]' });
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
                      {preview.statCheck.passed ? (
                        'Pass 100%'
                      ) : (
                        <>
                          Odds {preview.statCheck.oddsPct}% ·{' '}
                          <ConceptToken
                            termId="fail_forward"
                            label="Fail-Forward"
                            asSpan
                            className="text-amber-300 border-amber-400/60"
                          />
                        </>
                      )}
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
  activeState?: CharacterState | null;
  graphicsPrefs?: GraphicsPreferences;
  activePlanetName?: string;
  activeJobThemeLabel?: string;
  updater?: AppUpdaterController;
  showAllUnlocked?: boolean;
  onToggleShowAllUnlocked?: () => void;
  disableTabSwipe?: boolean;
  onToggleDisableTabSwipe?: () => void;
  onOpenCommandSheet?: () => void;
  onOpenGuide?: () => void;
  onChangeGraphicsPrefs?: (next: GraphicsPreferences) => void;
  onResetGraphicsPrefs?: () => void;
  onToggleMute: () => void;
  onToggleReduceMotion: () => void;
  onOpenHallOfFame?: () => void;
  onBackupRestored?: (primaryState: CharacterState | null) => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onResetSave: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  muted,
  reduceMotion,
  activeState = null,
  graphicsPrefs = DEFAULT_GRAPHICS_PREFS,
  activePlanetName,
  activeJobThemeLabel,
  updater,
  showAllUnlocked = false,
  onToggleShowAllUnlocked,
  disableTabSwipe = false,
  onToggleDisableTabSwipe,
  onOpenCommandSheet,
  onOpenGuide,
  onChangeGraphicsPrefs,
  onResetGraphicsPrefs,
  onToggleMute,
  onToggleReduceMotion,
  onOpenHallOfFame,
  onBackupRestored,
  onResume,
  onReturnTitle,
  onResetSave,
}) => {
  const [openQuickActions, toggleQuickActions] = useCollapsiblePreference(
    'menu_pause_quick_actions',
    false
  );
  const [openGraphics, toggleGraphics] = useCollapsiblePreference('menu_pause_graphics', false);
  const [openAudio, toggleAudio] = useCollapsiblePreference('menu_pause_audio', false);
  const [openUpdates, toggleUpdates] = useCollapsiblePreference('menu_pause_updates', false);
  const [openSystem, toggleSystem] = useCollapsiblePreference('menu_pause_system', false);
  const [focusMode, toggleFocusMode] = useFocusModePreference();
  const globalMenusState = useSyncExternalStore(
    subscribeCollapsiblePrefs,
    getGlobalMenusState,
    () => 'mixed'
  );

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
      className="fixed inset-0 z-50 pt-safe-top flex items-end sm:items-center justify-end sm:justify-center bg-black/80 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onResume();
      }}
    >
      <div className="modal-cinema-enter w-full sm:max-w-lg max-h-[calc(100dvh-var(--safe-top,0px)-0.5rem)] sm:max-h-[92dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-lg border border-white/[0.14] bg-[#0F1319] text-[#ECEFF4] shadow-2xl">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0B0E12]">
          <div className="w-10 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>

        <div className="shrink-0 flex items-center justify-between gap-4 border-b border-white/[0.1] bg-[#0B0E12] px-4 sm:px-5 py-3.5">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] text-[#D98A2B] tracking-[0.06em]">
              GALACTIC CHRONICLE
            </div>
            <h2
              id="pause-modal-title"
              className="font-display text-2xl font-bold tracking-wide text-[#ECEFF4] truncate"
            >
              Game menu
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={onResume}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-md border border-white/[0.12] bg-[#11151B] text-[#96A3B3] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 space-y-3">
          {/* Primary Resume + Global Menu Collapse Controls */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={onResume}
              className="w-full min-h-[46px] rounded-md bg-[#D98A2B] text-[#090B0E] text-sm font-bold hover:bg-[#E59B3E]"
            >
              Resume Chronicle
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="menu-collapse-all-btn"
                aria-pressed={globalMenusState === 'collapsed'}
                onClick={() => {
                  playDatapadTone('nav');
                  setAllMenusOpen(false);
                }}
                className={`min-h-[44px] rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 px-2.5 transition-colors ${
                  globalMenusState === 'collapsed'
                    ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                    : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1] hover:border-[#D98A2B]'
                }`}
              >
                <ChevronsDownUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Collapse all</span>
              </button>

              <button
                type="button"
                data-testid="menu-expand-all-btn"
                aria-pressed={globalMenusState === 'open'}
                onClick={() => {
                  playDatapadTone('nav');
                  setAllMenusOpen(true);
                }}
                className={`min-h-[44px] rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1.5 px-2.5 transition-colors ${
                  globalMenusState === 'open'
                    ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                    : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1] hover:border-[#6BA8D9]'
                }`}
              >
                <ChevronsUpDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Expand all</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="menu-focus-mode-toggle"
              aria-pressed={focusMode}
              onClick={() => {
                playDatapadTone('nav');
                toggleFocusMode();
              }}
              className={`w-full min-h-[44px] rounded-md border text-xs font-semibold inline-flex items-center justify-between gap-2 px-3 transition-colors ${
                focusMode
                  ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                  : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1] hover:border-[#D98A2B]'
              }`}
            >
              <span>Feed Focus Mode</span>
              <span className="font-mono-tabular text-[11px]">
                {focusMode ? 'FOCUSED' : 'FULL DATAPAD'}
              </span>
            </button>
          </div>

          {/* Collapsible Quick Commands & Datapad Shortcuts */}
          <CollapsibleSection
            title="Shortcuts & controls"
            meta="Datapad"
            metaAccentClass="text-[#6BA8D9]"
            open={openQuickActions}
            onToggle={toggleQuickActions}
            compact
            testId="menu-section-quick-actions"
          >
            <div className="p-3 grid grid-cols-2 gap-2">
              {onOpenCommandSheet && (
                <button
                  type="button"
                  onClick={() => {
                    onResume();
                    onOpenCommandSheet();
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B]"
                >
                  Command Search (/)
                </button>
              )}

              {onOpenGuide && (
                <button
                  type="button"
                  data-testid="menu-open-guide-btn"
                  onClick={() => {
                    onResume();
                    onOpenGuide();
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#6BA8D9] hover:border-[#6BA8D9]"
                >
                  Holocron Field Guide
                </button>
              )}

              {onOpenHallOfFame && (
                <button
                  type="button"
                  onClick={onOpenHallOfFame}
                  className="min-h-[44px] rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#F4D18C] inline-flex items-center justify-center gap-1.5 hover:border-[#D98A2B]"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                  <span>Hall of Fame</span>
                </button>
              )}

              {onToggleShowAllUnlocked && (
                <button
                  type="button"
                  data-testid="menu-toggle-sandbox-unlock-btn"
                  onClick={onToggleShowAllUnlocked}
                  className={`min-h-[44px] rounded-md border text-xs font-semibold px-2 ${
                    showAllUnlocked
                      ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                      : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1]'
                  }`}
                >
                  {showAllUnlocked ? 'Sandbox Unlock All: On' : 'Sandbox Unlock: Off'}
                </button>
              )}

              {onChangeGraphicsPrefs && (
                <button
                  type="button"
                  data-testid="menu-toggle-job-theme-btn"
                  onClick={() => {
                    const isCurrentlyActive =
                      graphicsPrefs.jobThemeEnabled && graphicsPrefs.colorScheme === 'auto';
                    onChangeGraphicsPrefs(
                      isCurrentlyActive
                        ? { ...graphicsPrefs, jobThemeEnabled: false }
                        : {
                            ...graphicsPrefs,
                            jobThemeEnabled: true,
                            colorScheme: 'auto',
                            accentOverride: 'scheme',
                          }
                    );
                  }}
                  className={`col-span-2 min-h-[44px] rounded-md border text-xs font-semibold px-3 ${
                    graphicsPrefs.jobThemeEnabled && graphicsPrefs.colorScheme === 'auto'
                      ? 'border-[var(--theme-accent,#D98A2B)] bg-[var(--theme-accent-tint,rgba(217,138,43,0.16))] text-white'
                      : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1]'
                  }`}
                >
                  {graphicsPrefs.jobThemeEnabled && graphicsPrefs.colorScheme === 'auto'
                    ? `Job UI Theme: Auto${activeJobThemeLabel ? ` (${activeJobThemeLabel})` : ''}`
                    : 'Job UI Theme: Classic Datapad'}
                </button>
              )}

              {onToggleDisableTabSwipe && (
                <button
                  type="button"
                  data-testid="menu-toggle-tab-swipe-btn"
                  onClick={onToggleDisableTabSwipe}
                  className={`col-span-2 min-h-[44px] rounded-md border text-xs font-semibold px-3 ${
                    disableTabSwipe
                      ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                      : 'border-white/[0.12] bg-[#11151B] text-[#CBD5E1]'
                  }`}
                >
                  {disableTabSwipe ? 'Tab Swipe Gestures: Off (Tap Only)' : 'Tab Swipe Gestures: On'}
                </button>
              )}
            </div>
          </CollapsibleSection>

          {/* Display & HUD Settings */}
          <CollapsibleSection
            title="Display & accessibility"
            meta={`${activeScheme.name.split(' ')[0]} · ${densityLabel}`}
            icon={<Palette className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            open={openGraphics}
            onToggle={toggleGraphics}
            compact
            testId="menu-section-graphics"
          >
            <GraphicsSettingsPanel
              prefs={graphicsPrefs}
              reduceMotion={reduceMotion}
              activePlanetName={activePlanetName}
              activeJobThemeLabel={activeJobThemeLabel}
              onChangePrefs={(next) => onChangeGraphicsPrefs?.(next)}
              onResetPrefs={() => onResetGraphicsPrefs?.()}
              onToggleReduceMotion={onToggleReduceMotion}
            />
          </CollapsibleSection>

          {/* Audio & Soundtrack */}
          <CollapsibleSection
            title="Audio & Soundtrack"
            meta={muted ? 'Muted' : 'Active'}
            metaAccentClass={muted ? 'text-[#F5A3A3]' : 'text-[#7FE0AE]'}
            icon={
              muted ? (
                <VolumeX className="w-4 h-4 text-[#F5A3A3]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#7FE0AE]" aria-hidden="true" />
              )
            }
            open={openAudio}
            onToggle={toggleAudio}
            compact
            testId="menu-section-audio"
          >
            <div className="p-3.5 space-y-2.5">
              <MusicPlayerControl variant="panel" />
              <button
                type="button"
                onClick={onToggleMute}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md border border-white/[0.12] bg-[#090B0E] text-sm font-medium text-[#ECEFF4] hover:border-white/25"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {muted ? 'Unmute All Datapad Audio' : 'Mute All Datapad Audio'}
              </button>
            </div>
          </CollapsibleSection>

          {/* App Updates */}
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
                  ? 'text-[#D98A2B]'
                  : updater.status === 'up_to_date'
                    ? 'text-[#7FE0AE]'
                    : 'text-[#96A3B3]'
              }
              icon={
                <RefreshCw
                  className={`w-4 h-4 text-[#D98A2B] ${
                    updater.status === 'checking' ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
              }
              open={openUpdates}
              onToggle={toggleUpdates}
              compact
              testId="menu-section-updates"
            >
              <AppUpdatesSettingsPanel updater={updater} />
            </CollapsibleSection>
          )}

          {/* Save & Session */}
          <CollapsibleSection
            title="Saves, backups & title"
            meta="Session"
            metaAccentClass="text-[#96A3B3]"
            icon={<Save className="w-4 h-4 text-[#96A3B3]" aria-hidden="true" />}
            open={openSystem}
            onToggle={toggleSystem}
            compact
            testId="menu-section-system"
          >
            <div className="p-3.5 space-y-3">
              <div className="flex justify-center">
                <PWAInstallButton updater={updater} />
              </div>

              <DynastyBackupSection
                compact
                activeSlotId={getActiveSaveSlotId()}
                activeState={activeState}
                onRestored={(primaryState) => {
                  onBackupRestored?.(primaryState);
                }}
              />

              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full min-h-[44px] rounded-md border border-white/[0.12] bg-[#090B0E] text-sm font-medium text-[#CBD5E1] hover:border-white/25"
              >
                Return to Title Screen
              </button>

              <button
                type="button"
                onClick={onResetSave}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md border border-[#DC4C4C]/45 bg-[#231215] text-sm font-medium text-[#F5A3A3] hover:bg-[#2E171B]"
              >
                <RotateCcw className="w-4 h-4" />
                Erase Active Save &amp; Start Fresh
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
  onReplayEra?: (eraId: string, factionId: string, speciesId: string, dynastySurname: string) => void;
  onOpenHallOfFame?: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  catalog,
  onStartFresh,
  onContinueAsChild,
  onReplayEra,
  onOpenHallOfFame,
}) => {
  const [epitaphOpen, setEpitaphOpen] = useState(false);
  const scorecard = useMemo(() => computeLifeScorecard(state, catalog), [state, catalog]);
  const [vault, setVault] = useState<LegacyPerkVault>(() => loadLegacyVault());
  const [newlyAwardedTokens, setNewlyAwardedTokens] = useState<number>(0);
  const [perkNotice, setPerkNotice] = useState<string | null>(null);

  useEffect(() => {
    const current = loadLegacyVault();
    const { vault: nextVault, newlyAwarded } = recordCompletedLifeToVault(current, state, scorecard);
    if (newlyAwarded) {
      saveLegacyVault(nextVault);
      setNewlyAwardedTokens(scorecard.tokensEarned);
    }
    setVault(nextVault);
  }, [state, scorecard]);

  const handleUnlockPerk = (perkId: string) => {
    const res = unlockLegacyPerk(vault, perkId);
    setPerkNotice(res.message);
    if (!res.success) {
      playDatapadTone('alert');
      return;
    }
    saveLegacyVault(res.vault);
    setVault(res.vault);
    playDatapadTone('tycoon_deal');
  };

  const handleTogglePerk = (perkId: string) => {
    const next = toggleLegacyPerk(vault, perkId);
    saveLegacyVault(next);
    setVault(next);
    playDatapadTone('nav');
  };

  const epitaphData = useMemo(
    () => (epitaphOpen ? buildHoloEpitaphFromCharacter(state, catalog) : null),
    [epitaphOpen, state, catalog]
  );
  const faction = getFactionById(catalog, state.factionId);
  const highestRank = state.careerHistory.reduce(
    (best, cur) => (cur.rankTier > best.rankTier ? cur : best),
    { title: 'Independent Citizen', rankTier: 0 }
  );
  const children = getPlayableChildren(state);
  const dynastySurname =
    state.dynastyName || state.name.trim().split(/\s+/).slice(-1)[0] || 'Voss';

  const generation = state.generation ?? 1;
  const legacyScore = getLegacyScore(state, catalog);
  const ribbonsEarned = (state.unlockedRibbonIds ?? []).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="epitaph-title"
      data-testid="gameover-dossier-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 sm:p-4"
    >
      <div className="datapad-sheet-card w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-white/[0.16] bg-[#0F1319] text-[#ECEFF4] shadow-2xl pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0B0E12]" />
        {/* Archival Case Header */}
        <div className="shrink-0 border-b border-white/[0.1] bg-[#0B0E12] px-5 py-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px]">
            <span className="text-[#DC4C4C] font-semibold tracking-[0.06em]">
              ARCHIVAL CASE CLOSED
            </span>
            <span className="text-[#96A3B3]">
              {formatGalacticYear(state.currentYear)} · GEN {generation}
            </span>
          </div>
          <div className="flex items-center gap-3 pt-0.5">
            <FactionCrestSvg factionId={state.factionId} factionName={faction?.name ?? state.factionId} size={40} />
            <div className="min-w-0 flex-1">
              <h2 id="epitaph-title" className="font-display text-3xl font-bold tracking-wide text-[#ECEFF4] truncate">
                {state.name}
              </h2>
              {highestRank.rankTier > 0 && (
                <div className="mt-1">
                  <RankInsigniaPlaqueSvg rankTier={highestRank.rankTier} factionId={state.factionId} compact />
                </div>
              )}
            </div>
          </div>
          <p className="text-sm text-[#96A3B3] leading-relaxed">
            {state.causeOfDeath ?? 'Your journey across the galaxy has reached its final chapter.'}
          </p>
        </div>

        {/* Scrollable Archival Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-5 space-y-4">
          {/* Telemetry Grid */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-md border border-white/[0.1] bg-[#11151B] p-3">
              <div className="font-mono-tabular text-[10px] text-[#64748B]">LIFESPAN</div>
              <div className="font-mono-tabular text-xl font-bold text-[#ECEFF4]">
                {state.age} yrs
              </div>
            </div>
            <div className="rounded-md border border-white/[0.1] bg-[#11151B] p-3">
              <div className="font-mono-tabular text-[10px] text-[#64748B]">PEAK CREDITS</div>
              <div className="font-mono-tabular text-xl font-bold text-[#D98A2B] truncate">
                {state.peakCredits.toLocaleString()}
              </div>
            </div>
            <div className="rounded-md border border-white/[0.1] bg-[#11151B] p-3">
              <div className="font-mono-tabular text-[10px] text-[#64748B]">LEGACY PTS</div>
              <div className="font-mono-tabular text-xl font-bold text-[#6BA8D9]">
                {legacyScore.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Executive Dynasty Scorecard (v7.5) */}
          <section
            data-testid="gameover-scorecard-section"
            aria-label="Executive Dynasty Scorecard"
            className="rounded-lg border border-[#E0A43E]/35 bg-[#12161F] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F0C468]">
                  Executive Dynasty Scorecard
                </div>
                <p className="text-xs text-[#CBD5E1] mt-0.5 leading-snug">
                  {scorecard.headline}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <div
                  data-testid="gameover-grade-badge"
                  className="font-display text-3xl font-black leading-none text-[#FCD34D]"
                >
                  {scorecard.grade}
                </div>
                <div className="font-mono-tabular text-[10px] text-[#96A3B3] mt-0.5">
                  {scorecard.totalScore}/100
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {scorecard.axes.map((axis) => (
                <div key={axis.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[#ECEFF4]">{axis.label}</span>
                    <span className="font-mono-tabular text-[#9BB0C6] truncate">
                      {axis.highlight} · {axis.score}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#090C12] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D98A2B] to-[#FCD34D]"
                      style={{ width: `${Math.max(6, axis.score)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Persistent Legacy Perks Vault */}
            <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-[#F5F8FC]">
                  Dynasty Legacy Perks
                </span>
                <span className="font-mono-tabular text-[11px] text-[#F0C468]" data-testid="legacy-token-balance">
                  {vault.tokens} Tokens
                  {newlyAwardedTokens > 0 ? ` (+${newlyAwardedTokens} earned)` : ''}
                  {vault.livesCompleted > 0 ? ` · ${vault.livesCompleted} lives` : ''}
                </span>
              </div>

              {perkNotice && (
                <div className="text-[11px] text-[#FDE68A]">{perkNotice}</div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LEGACY_PERKS.map((perk) => {
                  const unlocked = vault.unlockedPerkIds.includes(perk.id);
                  const active = vault.activePerkIds.includes(perk.id);
                  const canAfford = vault.tokens >= perk.cost;
                  return (
                    <div
                      key={perk.id}
                      className={`rounded-md border p-2.5 flex flex-col justify-between gap-2 ${
                        active
                          ? 'border-[#4EBA87]/45 bg-[#0D1E17]'
                          : unlocked
                            ? 'border-white/15 bg-[#10151F]'
                            : 'border-white/[0.08] bg-[#0B0F17]'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-1.5">
                          <span className="text-[11px] font-bold text-[#ECEFF4]">
                            {perk.name}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-[#F0C468]">
                            {unlocked ? (active ? 'Active' : 'Off') : `${perk.cost} tok`}
                          </span>
                        </div>
                        <div className="text-[10px] font-semibold text-[#CBD5E1] mt-0.5">
                          {perk.shortEffect}
                        </div>
                        <p className="text-[10px] text-[#96A3B3] leading-snug mt-0.5">
                          {perk.description}
                        </p>
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleTogglePerk(perk.id)}
                          className="min-h-[30px] rounded border border-white/15 bg-[#151D2B] text-[10px] font-semibold text-[#ECEFF4] hover:border-[#E0A43E]/60"
                        >
                          {active ? 'Disable for Next Life' : 'Enable for Next Life'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleUnlockPerk(perk.id)}
                          className={`min-h-[30px] rounded border text-[10px] font-semibold ${
                            canAfford
                              ? 'border-[#E0A43E]/70 bg-[#251B09] text-[#FEF08A] hover:brightness-110'
                              : 'border-white/10 bg-[#0D121B] text-[#64748B] cursor-not-allowed'
                          }`}
                        >
                          Unlock Perk ({perk.cost} Tokens)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {state.lifeLine && (state.lifeLine.goal || state.lifeLine.history?.length) ? <FamilyTrail s={state}/> : null}
          {state.world && <CompareLives state={state} />}
          {/* Service Record Table */}
          <div className="rounded-md border border-white/[0.1] bg-[#11151B] divide-y divide-white/[0.06] text-xs">
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">Final Allegiance</span>
              <span className="font-semibold text-[#ECEFF4] truncate">
                {faction?.name ?? state.factionId}
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">Highest Rank Held</span>
              <span className="font-semibold text-[#ECEFF4] truncate">{highestRank.title}</span>
            </div>
            {state.forceSensitive && (
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[#96A3B3]">Force Attunement</span>
                <span className="font-mono-tabular font-semibold text-[#6BA8D9]">
                  {state.forceLevel}/100 ({getForceAlignmentLabel(state.forceAlignment)})
                </span>
              </div>
            )}
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">Honors &amp; Bonds</span>
              <span className="font-mono-tabular text-[#ECEFF4]">
                {ribbonsEarned}/{(catalog.life.ribbons ?? []).length} Ribbons ·{' '}
                {state.relationships.length} Bonds
              </span>
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-[#96A3B3]">Criminal Record</span>
              <span className="font-mono-tabular text-[#ECEFF4]">
                {state.criminalRecord} offenses
              </span>
            </div>
          </div>

          {/* Heir Succession Section */}
          {children.length > 0 && (
            <section
              data-testid="gameover-heirs-section"
              aria-label="Continue dynasty as your child"
              className="rounded-md border border-[#D98A2B]/45 bg-[#141922] p-4 space-y-3"
            >
              <div>
                <div className="inline-flex items-center gap-1.5 font-display text-lg font-bold tracking-wide text-[#F4D18C]">
                  <Users className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
                  <span>Continue Bloodline</span>
                </div>
                <p className="font-mono-tabular text-[11px] text-[#96A3B3]">
                  Generation {generation + 1} · Shares after debts and gifts
                </p>
              </div>

              <div className="divide-y divide-white/[0.08]">
                {children.map((child) => {
                  const share = calculateChildInheritance(state,true,child.id);
                  const propsCount =
                    share.assetIds.length +
                    (share.realEstatePropertyIds?.length ?? 0) +
                    (share.venueIds?.length ?? 0);
                  const firstName = child.name.split(' ')[0] ?? child.name;
                  return (
                    <div
                      key={child.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#ECEFF4] truncate">
                          {child.name}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          {child.role} · Age {child.age ?? 0} · {child.species} · {share.creditsShare.toLocaleString()} cr · {share.starshipIds.length} ships · {propsCount} properties
                          {child.forceSensitive ? ' · Force-Attuned' : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`play-child-gameover-${child.id}`}
                        onClick={() => onContinueAsChild(child.id)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D98A2B] px-4 text-xs font-bold text-[#090B0E] hover:bg-[#E59B3E] whitespace-nowrap shrink-0"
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

          {children.length === 0 && (
            <p className="text-xs text-[#96A3B3]">
              No living heirs remain to inherit this estate. Raise or adopt a child under My Life → People to forge a multi-generation dynasty.
            </p>
          )}
        </div>

        {/* Fixed Footer Actions */}
        <div className="shrink-0 border-t border-white/[0.1] bg-[#0B0E12] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tabular text-[11px] text-[#7FE0AE]">
              Recorded in Dynasty Hall of Fame archive.
            </div>
            <button
              type="button"
              data-testid="gameover-holo-epitaph-btn"
              onClick={() => setEpitaphOpen(true)}
              className="min-h-[34px] px-3 rounded-md border border-[#E0A43E]/55 bg-[#1B150B] text-[11px] font-bold text-[#F4D18C] hover:border-[#E0A43E] inline-flex items-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Holo-Epitaph (.png)</span>
            </button>
          </div>
          <div className={`grid grid-cols-1 ${onReplayEra ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2`}>
            {onOpenHallOfFame && (
              <button
                type="button"
                data-testid="gameover-hall-of-fame-btn"
                onClick={onOpenHallOfFame}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-md border border-white/[0.14] bg-[#11151B] text-xs font-semibold text-[#F4D18C] hover:border-[#D98A2B]"
              >
                <Trophy className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />
                <span>Hall of Fame</span>
              </button>
            )}
            {onReplayEra && (
              <button
                type="button"
                data-testid="gameover-replay-era-btn"
                onClick={() =>
                  onReplayEra(state.eraId, state.factionId, state.speciesId, dynastySurname)
                }
                className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E0A43E]/65 bg-[#231A0B] text-xs font-bold text-[#FEF08A] hover:brightness-110 whitespace-nowrap px-3"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Replay Era</span>
              </button>
            )}
            <button
              type="button"
              data-start="true"
              onClick={onStartFresh}
              className={`min-h-[46px] rounded-md text-sm font-bold whitespace-nowrap ${
                !onOpenHallOfFame && !onReplayEra ? 'sm:col-span-2' : ''
              } ${
                children.length > 0
                  ? 'border border-white/[0.16] bg-[#171D26] text-[#ECEFF4] hover:border-[#D98A2B]'
                  : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59B3E]'
              }`}
            >
              Begin New Life
            </button>
          </div>
        </div>
      </div>

      <HoloEpitaphModal
        open={epitaphOpen}
        data={epitaphData}
        onClose={() => setEpitaphOpen(false)}
      />
    </div>
  );
};
