import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CharacterState, EventData, GameCatalog } from '../engine/types';
import {
  calculateChildInheritance,
  checkEventChoiceAvailable,
  evaluateStatCheck,
  formatGalacticYear,
  formatStatCheckLabel,
  getFactionById,
  getForceAlignmentLabel,
  getLegacyScore,
  getLoreForEvent,
  getPlayableChildren,
} from '../engine/engine';
import { PWAInstallButton } from './PWAInstall';

interface EventModalProps {
  event: EventData;
  state: CharacterState;
  catalog?: GameCatalog;
  onChoose: (choiceId: string) => void;
}

export const EventModal: React.FC<EventModalProps> = ({ event, state, catalog, onChoose }) => {
  const [loreExpanded, setLoreExpanded] = useState(false);

  const matchedLore = useMemo(
    () => (catalog ? getLoreForEvent(event, state, catalog) : null),
    [catalog, event, state]
  );

  useEffect(() => {
    setLoreExpanded(false);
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-6"
    >
      <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#2C3A4F] bg-[#111720] p-5 sm:p-6 text-[#E6EDF5] shadow-2xl space-y-5">
        <div className="space-y-1.5 border-b border-[#1E2937] pb-4">
          <div className="font-mono-tabular text-xs font-medium text-[#E0A43E]">
            {formatGalacticYear(state.currentYear)} · Age {state.age} ·{' '}
            {event.category[0].toUpperCase() + event.category.slice(1)} Event
          </div>
          <h2
            id="event-dialog-title"
            className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white"
          >
            {event.title}
          </h2>
        </div>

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
              ? evaluateStatCheck(state, choice.stat_check)
              : null;
            const hint = choice.risk_hint ?? choice.riskHint ?? '';

            return (
              <button
                key={choice.id}
                type="button"
                disabled={!check.eligible}
                onClick={() => onChoose(choice.id)}
                className={`w-full min-h-[54px] text-left rounded-xl border p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                  check.eligible
                    ? 'border-[#2B3A4F] bg-[#16202C] hover:border-[#E0A43E] hover:bg-[#1B2736]'
                    : 'border-[#1E2733] bg-[#0F151D] opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    <span className="hidden sm:inline font-mono-tabular text-[11px] text-[#E0A43E] mr-2">
                      [{idx + 1}]
                    </span>
                    {choice.label}
                  </span>
                  {choice.stat_check && statCheckResult && (
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        statCheckResult.passed ? 'text-[#4EBA87]' : 'text-[#F29C9C]'
                      }`}
                    >
                      {formatStatCheckLabel(choice.stat_check)} ({statCheckResult.current})
                    </span>
                  )}
                </div>
                <div className="font-mono-tabular text-xs text-[#94A3B8] mt-1">
                  {check.eligible ? hint : `Unavailable: ${check.reasons.join(' · ')}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  open: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenHallOfFame?: () => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onResetSave: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  muted,
  onToggleMute,
  onOpenHallOfFame,
  onResume,
  onReturnTitle,
  onResetSave,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#253142] bg-[#111720] p-5 text-[#E6EDF5] shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-4 border-b border-[#1E2937] pb-3">
          <h2 id="pause-modal-title" className="font-display text-2xl font-bold tracking-wide text-white">
            Datapad Menu
          </h2>
          <button
            type="button"
            aria-label="Close menu"
            onClick={onResume}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[44px] rounded-lg bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
          >
            Resume Life
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#253142] bg-[#161F2B] text-sm font-medium text-[#E6EDF5] hover:border-[#3A4C66]"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {muted ? 'Unmute Datapad Audio' : 'Mute Datapad Audio'}
          </button>

          {onOpenHallOfFame && (
            <button
              type="button"
              onClick={onOpenHallOfFame}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#253142] bg-[#161F2B] text-sm font-medium text-[#F4D18C] hover:border-[#E0A43E]"
            >
              <Trophy className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
              Dynasty Hall of Fame
            </button>
          )}

          <div className="flex justify-center">
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full min-h-[44px] rounded-lg border border-[#253142] bg-[#161F2B] text-sm font-medium text-[#CBD5E1] hover:border-[#3A4C66]"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-[#2C3A4F] bg-[#111720] p-5 sm:p-6 text-[#E6EDF5] shadow-2xl space-y-5">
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
