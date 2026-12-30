import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { SheetGrabHandle } from '../UnifiedSheetModal';
import {
  BookOpen,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Globe2,
  Heart,
  Skull,
  Sparkles,
  Users,
} from 'lucide-react';
import type { CharacterState, EventCategory, EventData, GameCatalog } from '../../engine/types';
import {
  checkEventChoiceAvailable,
  evaluateStatCheck,
  formatGalacticYear,
  formatStatCheckLabel,
  getEffectiveEraData,
  getEventChoiceOutcomePreview,
  getLoreForEvent,
} from '../../engine/engine';
import { getVisibleEventChoices } from '../../engine/simulation/eventSelection';
import { getEventEntranceClasses } from '../../engine/eventAnimations';
import { resolveGalacticOrCareerEventScene } from '../../engine/animatedEventScenes';
import { getEventSceneImage } from '../../engine/visualAtmosphere';
import { AnimatedEventScene } from '../AnimatedEventScene';
import { getBlueOptionsForEvent, type BlueOptionMatch } from '../../engine/chronicleSystems';
import { ConceptToken } from '../HolocronConceptPopover';
import { LightboxCueBadge, useOptionalLightbox } from '../ImageLightbox';
import { classifyEventDramaLevel } from '../../engine/dramaticPacing';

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
  const visibleChoices = useMemo(() => getVisibleEventChoices(state,event,catalog), [state,event,catalog]);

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
      const target = e.target as HTMLElement | null;
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey ||
        target?.closest('input, textarea, select, [contenteditable="true"]') ||
        document.querySelector('[data-testid="holocron-concept-sheet"], [role="dialog"][aria-modal="true"]:not([data-testid="event-modal"])')) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx === -1 || idx >= visibleChoices.length) return;
      const choice = visibleChoices[idx];
      if (!choice) return;
      const check = checkEventChoiceAvailable(state, choice, catalog, event);
      if (check.eligible) {
        e.preventDefault();
        onChoose(choice.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visibleChoices, event, state, catalog, onChoose]);

  const dramaLevel = classifyEventDramaLevel(event, state);
  const isCrucible = dramaLevel === 'crucible';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-dialog-title"
      data-testid="event-modal"
      data-event-kind={eventKind}
      data-drama-level={dramaLevel}
      data-cinema-theme={cinema.theme}
      className={`fixed inset-0 z-[65] flex items-end sm:items-center justify-center backdrop-blur-md sm:p-6 ${
        isCrucible ? 'bg-[#04060A]/92' : 'bg-black/75'
      }`}
    >
      <div
        key={event.id}
        className={`${cinema.modalClass} datapad-sheet-card w-full ${
          isCrucible ? 'max-w-2xl' : 'max-w-xl'
        } max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-3xl sm:rounded-2xl border holo-glass text-[#E6EDF5] pb-safe-bottom ${theme.border}`}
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

          {state.age < 18 && !event.choices.some(c => checkEventChoiceAvailable(state,c,catalog,event).eligible) && (
            <button type="button" data-testid="event-age-safe-observe" onClick={()=>onChoose('age_safe_observe')} className="w-full min-h-[54px] rounded-xl border border-sky-300/25 bg-[#102235] p-4 text-left text-sm text-sky-100">Stay safe and let your guardians handle it</button>
          )}
          {visibleChoices.some(choice => choice.stat_check) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-1 text-xs text-slate-300">
              <span>Stat checks show your actual odds.</span>
              <ConceptToken termId="fail_forward" label="How Fail-Forward works" className="min-h-[44px] py-2" />
            </div>
          )}
          {visibleChoices.map((choice, idx) => {
            const check = checkEventChoiceAvailable(state, choice, catalog, event);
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
                data-testid={`event-choice-${choice.id}`}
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
                          Odds {preview.statCheck.oddsPct}% · <span className="text-amber-300">Fail-Forward</span>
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
