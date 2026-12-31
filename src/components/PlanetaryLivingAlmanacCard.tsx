import React, { useMemo } from 'react';
import { CloudSun, ShieldAlert, Sparkles, Utensils } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  AGE_GATES,
  celebrateActiveFestival,
  enjoyLocalPlanetaryMeal,
  ensureDailyLifeState,
  getAnnualSliceOfLifeScene,
  getPlanetaryLivingAlmanac,
  resolveSliceOfLifeScene,
} from '../engine/engine';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { CollapsibleSection } from './CollapsibleSection';
import { WorldWindow } from './WorldWindow';
import { getActiveWorldStoryChapter } from '../engine/worldStoryEngine';
import { WorldTiesAndStorylineSection } from './WorldTiesAndStorylineSection';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

interface PlanetaryLivingAlmanacCardProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitExpansionState?: ExpansionCommitFn;
  onOpenDailyLife?: () => void;
  onTravelPlanet?: (planetId: string) => void;
  open?: boolean;
  onToggle?: () => void;
  defaultOpen?: boolean;
}

const CURFEW_TONE: Record<string, string> = {
  open: 'text-[#4EBA87]',
  cautious: 'text-[#E0A43E]',
  curfew: 'text-[#E07A3E]',
  martial: 'text-[#F07171]',
};

export const PlanetaryLivingAlmanacCard: React.FC<PlanetaryLivingAlmanacCardProps> = ({
  state,
  catalog,
  onCommitExpansionState,
  onOpenDailyLife,
  onTravelPlanet,
  open: controlledOpen,
  onToggle,
  defaultOpen = false,
}) => {
  const [persistedOpen, togglePersistedOpen] = useCollapsiblePreference(
    'self_planetary_almanac',
    defaultOpen
  );
  const almanac = useMemo(
    () => getPlanetaryLivingAlmanac(state, catalog),
    [state, catalog]
  );
  const daily = useMemo(() => ensureDailyLifeState(state), [state]);
  const activeScene = useMemo(
    () => getAnnualSliceOfLifeScene(state, catalog),
    [state, catalog]
  );
  const worldStoryStatus = useMemo(
    () => getActiveWorldStoryChapter(state, catalog),
    [state, catalog]
  );

  if (!state.alive) return null;

  const isOpen = controlledOpen ?? persistedOpen;
  const handleToggle = () => {
    if (onToggle) onToggle();
    else togglePersistedOpen();
  };

  const isLocked = Boolean(state.prison) || !state.alive;
  const isChildFamilyAge = state.age < AGE_GATES.ADULT_LOCAL_LEISURE;
  const mealCost = almanac.localDish.price;
  const festivalCost = almanac.activeFestival ? almanac.activeFestival.cost : 0;
  const mealDoneThisYear = daily.lastMealYear === state.currentYear;
  const festivalDoneThisYear = daily.lastFestivalYear === state.currentYear;
  const curfewTone = CURFEW_TONE[almanac.curfewLevel] ?? 'text-[#94A3B8]';

  const handleOrderMeal = () => {
    if (!onCommitExpansionState) return;
    const res = enjoyLocalPlanetaryMeal(state, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'heal' : 'alert');
  };

  const handleCelebrateFestival = () => {
    if (!onCommitExpansionState) return;
    const res = celebrateActiveFestival(state, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleResolveScene = (sceneId: string, choiceId: string) => {
    if (!onCommitExpansionState) return;
    const res = resolveSliceOfLifeScene(state, sceneId, choiceId, catalog);
    onCommitExpansionState(
      res.state,
      res.message,
      res.success ? (res.passed ? 'confirm' : 'alert') : 'alert'
    );
  };

  return (
    <CollapsibleSection
      testId="planetary-living-almanac"
      title={`Living on ${almanac.planetName}`}
      subtitle={`${almanac.weather} · ${almanac.curfewLabel} · ${almanac.housingName}`}
      meta={
        worldStoryStatus.canAdvanceThisYear
          ? `Story Ch. ${worldStoryStatus.chapterNumber}/3`
          : activeScene
            ? 'Scene Ready'
            : almanac.curfewLabel
      }
      metaAccentClass={
        worldStoryStatus.canAdvanceThisYear || activeScene
          ? 'text-[var(--theme-accent,#E0A43E)]'
          : curfewTone
      }
      icon={<CloudSun className="w-5 h-5 text-[#7DD3FC]" aria-hidden="true" />}
      open={isOpen}
      onToggle={handleToggle}
    >
      <div className="datapad-card-body space-y-3.5">
      {catalog.planets.filter(p => p.id === almanac.planetId).map(p =>
        <WorldWindow key={p.id} planet={p} catalog={catalog} />
      )}

      {/* Header & Planetary Climate Telemetry */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
          <div>
            {almanac.roommate
              ? `Roommate: ${almanac.roommate.name}${
                  almanac.rentSavings > 0 ? ` (-${almanac.rentSavings.toLocaleString()} cr/yr)` : ''
                }`
              : `${almanac.housingName} · ${almanac.effectiveAnnualRent.toLocaleString()} cr/yr rent`}
          </div>
        </div>
      </div>

      {/* Sensory Dispatch */}
      <p className="text-sm text-[#D6E0EC] leading-relaxed">
        {almanac.sensoryDispatch}
      </p>

      {/* Street Context Metadata (Zero-Pill) */}
      <div className="font-mono-tabular text-[11px] text-[#8FA0B5] flex flex-wrap items-center gap-x-2 gap-y-1">
        {!isChildFamilyAge && <span>Local Haunt: {almanac.cantinaName}</span>}
        <span aria-hidden="true">·</span>
        <span>On Patrol: {almanac.patrolPresence}</span>
        <span aria-hidden="true">·</span>
        <span>Trending Holo: {almanac.trendingHoloDrama}</span>
      </div>

      {/* Active Festival Callout + Local Table Rituals */}
      {onCommitExpansionState && !isLocked && (
        <div className="border-t border-[#1E2A3A] pt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="almanac-local-meal-btn"
              disabled={mealDoneThisYear || state.credits < mealCost}
              onClick={handleOrderMeal}
              className="min-h-[44px] max-w-full px-3.5 py-2 rounded-lg border border-[#2B3E54] bg-[#0D1520] text-xs font-semibold text-[#E2E8F0] hover:border-[#4EA8DE] disabled:opacity-45 inline-flex items-center gap-1.5 text-left transition-colors"
            >
              <Utensils className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
              <span>
                {mealDoneThisYear
                  ? `Meal complete (-${mealCost} cr)`
                  : state.credits < mealCost
                    ? `${almanac.localDish.name} (Need ${mealCost} cr)`
                    : isChildFamilyAge
                      ? `Family Table: ${almanac.localDish.name} (${mealCost} cr)`
                      : `${almanac.localDish.name} (${mealCost} cr)`}
              </span>
            </button>

            {almanac.activeFestival && (
              <button
                type="button"
                data-testid="almanac-festival-btn"
                disabled={festivalDoneThisYear || state.credits < festivalCost}
                onClick={handleCelebrateFestival}
                className="min-h-[44px] max-w-full px-3.5 py-2 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-45 inline-flex items-center gap-1.5 text-left transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {festivalDoneThisYear
                    ? `Celebrated ${almanac.activeFestival.name} (-${festivalCost} cr)`
                    : state.credits < festivalCost
                      ? `${almanac.activeFestival.name} (Need ${festivalCost} cr)`
                      : isChildFamilyAge
                        ? `Family Outing: ${almanac.activeFestival.name} (${festivalCost} cr)`
                        : `Celebrate ${almanac.activeFestival.name} (${festivalCost} cr)`}
                </span>
              </button>
            )}
          </div>

          {onOpenDailyLife && (
            <button
              type="button"
              onClick={onOpenDailyLife}
              className="min-h-[44px] px-3 text-xs font-semibold text-[#4EA8DE] hover:text-[#7DD3FC] whitespace-nowrap"
            >
              Routines, Hobbies &amp; Neighbors →
            </button>
          )}
        </div>
      )}

      {/* Interactive Annual Slice-of-Life Scene */}
      {activeScene && onCommitExpansionState ? (
        <div
          data-testid="annual-slice-of-life-scene"
          className="border-t border-[#1E2A3A] pt-3.5 space-y-2.5"
        >
          <div className="space-y-1">
            <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E] inline-flex items-center gap-1.5">
              {activeScene.category === 'checkpoint_law' && (
                <ShieldAlert className="w-3.5 h-3.5 text-[#F07171] shrink-0" aria-hidden="true" />
              )}
              <span>Slice of Life · {activeScene.categoryLabel}</span>
            </div>
            <h4 className="text-sm font-bold text-white leading-snug">
              {activeScene.title}
            </h4>
            <p className="text-xs text-[#B6C4D4] leading-relaxed">
              {activeScene.prompt}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {activeScene.choices.map((choice) => {
              const choiceCost = Math.max(0, choice.creditCost ?? 0);
              const requiredCredits=choice.requiredCredits;
              const canAffordChoice = requiredCredits===0||state.credits >= requiredCredits;
              return (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`daily-scene-choice-${choice.id}`}
                  disabled={!canAffordChoice}
                  onClick={() => handleResolveScene(activeScene.id, choice.id)}
                  className="min-h-[44px] w-full rounded-xl border border-[#28384D] bg-[#0D141F] px-3.5 py-2.5 text-left hover:border-[#E0A43E]/70 hover:bg-[#141E2C] disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-xs font-semibold text-white">
                    {choice.label}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {requiredCredits > 0 && (
                      <span
                        className={`font-mono-tabular text-[11px] whitespace-nowrap ${
                          canAffordChoice ? 'text-[#E0A43E]' : 'text-[#F07171]'
                        }`}
                      >
                        {canAffordChoice ? requiredCredits>choiceCost?`Up to ${requiredCredits} cr`:`-${choiceCost} cr` : `Need ${requiredCredits} cr`}
                      </span>
                    )}
                    {choice.statCheck && choice.checkChancePct !== null && (
                      <span className="font-mono-tabular text-[11px] text-[#7DD3FC] whitespace-nowrap shrink-0">
                        {choice.statCheck.stat[0].toUpperCase() + choice.statCheck.stat.slice(1)}{' '}
                        {choice.checkChancePct}%
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : daily.resolvedSceneYear === state.currentYear && daily.lastSceneSummary ? (
        <div
          data-testid="annual-slice-of-life-resolved"
          className="border-t border-[#1E2A3A] pt-3 text-xs text-[#9FB0C3] leading-relaxed"
        >
          <span className="font-mono-tabular text-[#4EBA87] font-semibold">
            This Year&apos;s Street Memory:{' '}
          </span>
          {daily.lastSceneSummary}
        </div>
      ) : null}

      {/* Homeworld Roots, Local Standing, 3-Chapter World Storyline & Galaxy Footprints */}
      <WorldTiesAndStorylineSection
        state={state}
        catalog={catalog}
        onCommitExpansionState={onCommitExpansionState}
        onTravelPlanet={onTravelPlanet}
      />
      </div>
    </CollapsibleSection>
  );
};
