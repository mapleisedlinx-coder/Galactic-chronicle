import { AGE_GATES } from '../engine/ageAndRoleGates';
import React, { useMemo } from 'react';
import { BookOpen, Compass, Globe, Home, MapPin, ShieldAlert } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  advanceWorldStoryChapter,
  computeWorldChoiceChance,
  getActiveWorldStandingInfo,
  getActiveWorldStoryChapter,
  getHomeworldRootTrait,
  getWorldFootprintsSummary,
} from '../engine/worldStoryEngine';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { CollapsibleSection } from './CollapsibleSection';

interface WorldTiesAndStorylineSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitExpansionState?: ExpansionCommitFn;
  onTravelPlanet?: (planetId: string) => void;
  compact?: boolean;
}

const FRICTION_TONE: Record<string, string> = {
  allied: 'text-[#4EBA87]',
  neutral: 'text-[#7DD3FC]',
  tense: 'text-[#E0A43E]',
  hostile: 'text-[#F07171]',
};

const STAT_LABELS: Record<string, string> = {
  intellect: 'Intellect',
  combat: 'Combat',
  charisma: 'Charisma',
  forceLevel: 'Force',
};

export const WorldTiesAndStorylineSection: React.FC<WorldTiesAndStorylineSectionProps> = ({
  state,
  catalog,
  onCommitExpansionState,
  onTravelPlanet,
  compact = false,
}) => {
  const homeRoot = useMemo(() => getHomeworldRootTrait(state, catalog), [state, catalog]);
  const standingInfo = useMemo(
    () => getActiveWorldStandingInfo(state, state.currentPlanetId, catalog),
    [state, catalog]
  );
  const storyStatus = useMemo(() => getActiveWorldStoryChapter(state, catalog), [state, catalog]);
  const footprints = useMemo(() => getWorldFootprintsSummary(state, catalog), [state, catalog]);

  if (!state.alive) return null;

  const isLocked = Boolean(state.prison) || !state.alive;
  const frictionTone = FRICTION_TONE[standingInfo.regime.frictionLevel] ?? 'text-[#94A3B8]';
  const standingDisplay =
    standingInfo.standing > 0 ? `+${standingInfo.standing}` : `${standingInfo.standing}`;
  const barFillPct = Math.max(0, Math.min(100, Math.round(((standingInfo.standing + 100) / 200) * 100)));

  const handleAdvanceChapter = (choiceId: string) => {
    if (!onCommitExpansionState) return;
    const res = advanceWorldStoryChapter(state, choiceId, catalog);
    onCommitExpansionState(
      res.state,
      res.message,
      res.success ? (res.completedStoryline ? 'victory' : 'confirm') : 'alert'
    );
  };

  return (
    <div
      id="world-ties-storyline-section"
      data-testid="world-ties-storyline-section"
      className="border-t border-[#1E2A3A] pt-3.5 space-y-4"
    >
      {/* 1. Homeworld Root Trait + Local Standing & Regime Strip */}
      <CollapsibleSection
        sectionKey="world_ties_roots_standing"
        defaultOpen
        compact
        title={`Roots & Standing · ${standingInfo.planetName}`}
        meta={`${standingInfo.tier.label} · ${standingDisplay}`}
        metaAccentClass="text-[#7DD3FC]"
        icon={<Home className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />}
        borderClass="border-[#223042]"
        bgClass="bg-[#0B1119]"
      >
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div
            data-testid="homeworld-root-card"
            className="rounded-xl border border-[#223042] bg-[#0D141F] p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#E0A43E] inline-flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Homeworld Root · {homeRoot.homeworldName}</span>
              </div>
              {!homeRoot.isCurrentlyHome && onTravelPlanet && !isLocked && state.age >= AGE_GATES.SOLO_TRAVEL && (
                <button
                  type="button"
                  data-testid="return-homeworld-btn"
                  onClick={() => onTravelPlanet(homeRoot.homeworldPlanetId)}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#2B3E54] text-[11px] font-semibold text-[#7DD3FC] hover:border-[#4EA8DE] hover:text-white whitespace-nowrap"
                >
                  Return Home
                </button>
              )}
            </div>
            <div className="text-sm font-bold text-white">{homeRoot.trait.name}</div>
            <p className="text-xs text-[#9FB0C3] leading-snug">{homeRoot.trait.tagline}</p>
            <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
              {homeRoot.trait.bonusSummary}
            </div>
          </div>

          <div
            data-testid="local-standing-card"
            className="rounded-xl border border-[#223042] bg-[#0D141F] p-3 space-y-2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#94A3B8] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                <span>{standingInfo.planetName} Standing</span>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-white whitespace-nowrap">
                {standingInfo.tier.label} · {standingDisplay}
              </span>
            </div>

            <div
              className="h-1.5 w-full rounded-full bg-[#192330] overflow-hidden"
              aria-label={`Local standing ${standingDisplay} out of 100`}
            >
              <div
                className="h-full rounded-full bg-[#4EA8DE] transition-all duration-300"
                style={{ width: `${barFillPct}%` }}
              />
            </div>

            <div className="font-mono-tabular text-[11px] text-[#9FB0C3] leading-snug">
              {standingInfo.tier.perkSummary}
            </div>

            <div className="font-mono-tabular text-[11px] space-y-0.5 text-[#8FA0B5]">
              <div className={`font-semibold ${frictionTone}`}>
                {standingInfo.regime.controllerName} · {standingInfo.regime.frictionLabel}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>{standingInfo.record.yearsLived} yr lived</span>
                <span>· {standingInfo.regime.curfewLabel}</span>
                {standingInfo.regime.frictionLevel === 'hostile' && (
                  <span className="text-[#F07171] inline-flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {standingInfo.regime.checkpointRiskPct}% checkpoint risk
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* 2. Active 3-Chapter World Storyline */}
      {!compact && state.age >= AGE_GATES.PLANETARY_STORYLINE && (
        <CollapsibleSection
          sectionKey="world_ties_storyline"
          defaultOpen
          compact
          testId="world-storyline-card"
          title={`World Storyline · ${storyStatus.storylineTitle}`}
          meta={
            storyStatus.completed
              ? '3/3 Completed'
              : `Ch. ${storyStatus.chapterNumber}/${storyStatus.totalChapters}`
          }
          icon={<BookOpen className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />}
          borderClass="border-[#243447]"
          bgClass="bg-[#0B121B]"
        >
          <div className="p-3.5 space-y-3">
            {storyStatus.completed ? (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#4EBA87]">
                  You completed {storyStatus.planetName}&apos;s planetary storyline.
                </div>
                {storyStatus.notableMemories.length > 0 && (
                  <div className="text-xs text-[#9FB0C3] leading-relaxed">
                    Remembered here for: {storyStatus.notableMemories.join(' · ')}
                  </div>
                )}
              </div>
            ) : storyStatus.chapter ? (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    Landmark: {storyStatus.chapter.landmark}
                  </div>
                  <h4 className="text-sm font-bold text-white leading-snug">
                    Ch. {storyStatus.chapter.chapter}: {storyStatus.chapter.title}
                  </h4>
                  <p className="text-xs text-[#B6C4D4] leading-relaxed">
                    {storyStatus.chapter.prompt}
                  </p>
                </div>

                {onCommitExpansionState && !isLocked ? (
                  storyStatus.canAdvanceThisYear ? (
                    <div className="grid grid-cols-1 gap-2">
                      {storyStatus.chapter.choices.map((choice) => {
                        const cost = choice.costCredits ?? 0;
                        const canAfford = state.credits >= cost;
                        const chance = choice.statCheck
                          ? computeWorldChoiceChance(state, choice.statCheck)
                          : null;
                        const statName = choice.statCheck
                          ? STAT_LABELS[choice.statCheck.stat] ?? 'Skill'
                          : null;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            data-testid={`world-story-choice-${choice.id}`}
                            disabled={!canAfford}
                            onClick={() => handleAdvanceChapter(choice.id)}
                            className="min-h-[44px] w-full rounded-xl border border-[#28384D] bg-[#0F1724] px-3.5 py-2.5 text-left hover:border-[#E0A43E]/75 hover:bg-[#162131] disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex flex-wrap items-center justify-between gap-2"
                          >
                            <span className="text-xs font-semibold text-white">{choice.label}</span>
                            <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-[11px]">
                              {cost > 0 && (
                                <span className={canAfford ? 'text-[#E0A43E]' : 'text-[#F07171]'}>
                                  {canAfford ? `-${cost} cr` : `Need ${cost} cr`}
                                </span>
                              )}
                              {statName && chance !== null && (
                                <span className="text-[#7DD3FC]">
                                  {statName} {chance}%
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      data-testid="world-story-stepped-notice"
                      className="text-xs text-[#94A3B8] font-mono-tabular"
                    >
                      {storyStatus.lockReason ?? `You already advanced a planetary storyline this year · Age up to play Chapter ${storyStatus.chapterNumber}.`}
                    </div>
                  )
                ) : null}
              </div>
            ) : null}
          </div>
        </CollapsibleSection>
      )}

      {/* 3. Footprints Across the Galaxy */}
      {footprints.length > 0 && (
        <CollapsibleSection
          sectionKey="world_ties_footprints"
          defaultOpen
          compact
          testId="galaxy-footprints-list"
          title="Footprints Across the Galaxy"
          meta={`${footprints.length} World${footprints.length === 1 ? '' : 's'}`}
          metaAccentClass="text-[#8FA0B5]"
          icon={<Globe className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />}
          borderClass="border-[#202E40]"
          bgClass="bg-[#0B1119]"
        >
          <div className="divide-y divide-[#1A2535]">
            {footprints.slice(0, compact ? 4 : 6).map((fp) => {
              const fpTone = FRICTION_TONE[fp.frictionLevel] ?? 'text-[#8FA0B5]';
              return (
                <div
                  key={fp.planetId}
                  className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-semibold text-white">
                      {fp.planetName}
                      {fp.isHomeworld ? ' · Homeworld' : ''}
                      {fp.isCurrent ? ' · Here Now' : ''}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#9FB0C3] leading-snug">
                      {fp.tierLabel} ({fp.standing >= 0 ? `+${fp.standing}` : fp.standing}) ·{' '}
                      {fp.yearsLived} yr · Story {fp.storyStepsDone}/3
                    </div>
                    <div className={`font-mono-tabular text-[11px] ${fpTone}`}>
                      {fp.controllerName} · {fp.frictionLabel}
                    </div>
                  </div>
                  {!fp.isCurrent && onTravelPlanet && !isLocked && state.age >= AGE_GATES.SOLO_TRAVEL && (
                    <button
                      type="button"
                      data-testid={`footprint-travel-${fp.planetId}`}
                      onClick={() => onTravelPlanet(fp.planetId)}
                      className="min-h-[44px] px-3 rounded-lg border border-[#2B3E54] bg-[#0F1722] text-xs font-semibold text-[#7DD3FC] hover:border-[#4EA8DE] hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Travel</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
};
