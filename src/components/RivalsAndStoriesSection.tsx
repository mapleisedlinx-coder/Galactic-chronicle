import React, { useState } from 'react';
import { BookMarked, CheckCircle2, Crosshair, Lock, Radar, ShieldAlert, Swords } from 'lucide-react';
import type { CharacterState, GameCatalog, RivalKind, RivalResolutionMethod } from '../engine/types';
import {
  MAX_ACTIVE_RIVALS,
  MAX_ACTIVE_STORY_ARCS,
  STORY_ARCS_CATALOG,
  advanceStoryArcStage,
  checkStoryArcStartEligibility,
  evaluateLifeRibbons,
  evaluateStatCheck,
  formatStatCheckLabel,
  getFactionById,
  resolveRivalEncounter,
  scanForRivalLead,
  startStoryArc,
} from '../engine/engine';
import { type DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

export type RivalsStoriesCommitFn = (
  next: CharacterState,
  message: string,
  tone?: DatapadToneKind
) => void;

interface RivalsAndStoriesSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: RivalsStoriesCommitFn;
}

const RIVAL_KIND_LABEL: Record<RivalKind, string> = {
  bounty_hunter: 'Bounty Hunter',
  syndicate_enforcer: 'Syndicate Enforcer',
  career_rival: 'Career Rival',
};

const ARC_CATEGORY_LABEL: Record<string, string> = {
  force: 'Force Lore',
  underworld: 'Underworld',
  political: 'Political',
  military: 'Military',
  exploration: 'Deep Space',
};

export const RivalsAndStoriesSection: React.FC<RivalsAndStoriesSectionProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const [openRivals, setOpenRivals] = useState(true);
  const [openArcs, setOpenArcs] = useState(true);

  if (!onCommitState) return null;

  const rivals = state.rivals ?? [];
  const activeRivals = rivals.filter((r) => r.status === 'active');
  const resolvedRivals = rivals.filter((r) => r.status !== 'active');

  const activeArcs = state.activeStoryArcs ?? [];
  const completedArcIds = state.completedStoryArcIds ?? [];

  const commitSynced = (
    nextState: CharacterState,
    message: string,
    tone: DatapadToneKind
  ) => {
    const synced = {
      ...nextState,
      unlockedRibbonIds: evaluateLifeRibbons(nextState, catalog).unlockedRibbonIds,
    };
    onCommitState(synced, message, tone);
  };

  const canAct = !state.prison && state.alive && state.actionsRemaining > 0;
  const canScanRival = canAct && state.age >= 18 && activeRivals.length < MAX_ACTIVE_RIVALS;

  const handleScanRival = () => {
    const res = scanForRivalLead(state, catalog);
    commitSynced(res.state, res.message, res.success ? 'crime' : 'alert');
  };

  const handleResolveRival = (rivalId: string, method: RivalResolutionMethod) => {
    const res = resolveRivalEncounter(state, rivalId, method);
    if (!res.success) {
      commitSynced(res.state, res.message, 'alert');
      return;
    }
    const tone: DatapadToneKind = res.won
      ? method === 'flip'
        ? 'promote'
        : 'victory'
      : 'hazard';
    commitSynced(res.state, res.message, tone);
  };

  const handleStartArc = (arcId: string) => {
    const res = startStoryArc(state, arcId);
    commitSynced(res.state, res.message, res.success ? 'hyperspace' : 'alert');
  };

  const handleAdvanceArc = (arcId: string, mode: 'skill' | 'cautious') => {
    const res = advanceStoryArcStage(state, arcId, mode);
    if (!res.success) {
      commitSynced(res.state, res.message, 'alert');
      return;
    }
    const tone: DatapadToneKind = res.completed ? 'victory' : 'promote';
    commitSynced(res.state, res.message, tone);
  };

  return (
    <div className="space-y-4">
      {/* 1. Persistent Rivals & Bounty Contracts */}
      <CollapsibleSection
        id="activities-rivals"
        testId="rivals-section"
        title="Rivals & Bounty Contracts"
        subtitle="Counter bounty hunters, syndicate enforcers, and command rivals before they ambush you on Age Up"
        meta={`${activeRivals.length} Active · ${resolvedRivals.length} Resolved`}
        metaAccentClass={activeRivals.length > 0 ? 'text-[#F07171]' : 'text-[#4EBA87]'}
        icon={<Crosshair className="w-5 h-5 text-[#F07171]" aria-hidden="true" />}
        open={openRivals}
        onToggle={() => setOpenRivals((v) => !v)}
        borderClass="border-[#3B262B]"
      >
        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular text-xs text-[#94A3B8]">
              {activeRivals.length}/{MAX_ACTIVE_RIVALS} Active Pursuits ·{' '}
              {resolvedRivals.length} Cleared / Flipped
            </span>
            <button
              type="button"
              data-testid="scan-rival-btn"
              disabled={!canScanRival}
              onClick={handleScanRival}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#3B4B62] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E] hover:text-[#E0A43E] inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Radar className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>Scan Target (1 Action)</span>
            </button>
          </div>

          {activeRivals.length === 0 ? (
            <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 text-xs text-[#94A3B8]">
              {state.age < 18
                ? 'Active rivals and guild bounties emerge once you reach Age 18.'
                : 'No active rivals hunting your transponder right now. High Heat, Notoriety, or senior rank draws challengers—or scan a sector lead above.'}
            </div>
          ) : (
            <div className="space-y-3">
              {activeRivals.map((rival) => {
                const fac = getFactionById(catalog, rival.factionId);
                const combatCheck = evaluateStatCheck(
                  state,
                  { stat: 'combat', threshold: rival.threatLevel },
                  catalog
                );
                const intellectCheck = evaluateStatCheck(
                  state,
                  { stat: 'intellect', threshold: Math.max(25, rival.threatLevel - 6) },
                  catalog
                );
                const charismaCheck = evaluateStatCheck(
                  state,
                  { stat: 'charisma', threshold: Math.max(28, rival.threatLevel - 4) },
                  catalog
                );

                return (
                  <article
                    key={rival.id}
                    data-testid={`rival-card-${rival.id}`}
                    className="rounded-xl border border-[#47252C] bg-[#150E12] p-3.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <h4 className="text-sm font-bold text-white">{rival.name}</h4>
                          <span className="font-mono-tabular text-xs font-semibold text-[#F07171]">
                            {RIVAL_KIND_LABEL[rival.kind]}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          {rival.title} · {rival.species} · {fac?.shortName ?? rival.factionId}
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular text-xs shrink-0">
                        <div className="font-bold text-[#E0A43E]">
                          {rival.bountyAmount.toLocaleString()} cr
                        </div>
                        <div className="text-[11px] text-[#D68989]">
                          Threat {rival.threatLevel}/100
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#C7B3B7] leading-relaxed">{rival.reason}</p>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid={`rival-confront-${rival.id}`}
                        disabled={!canAct}
                        onClick={() => handleResolveRival(rival.id, 'confront')}
                        className="min-h-[42px] rounded-lg border border-[#7F2D33] bg-[#2D1418] px-2.5 text-xs font-semibold text-[#FFB4B4] hover:border-[#F07171] disabled:opacity-40 whitespace-nowrap"
                      >
                        Confront ({combatCheck.current}/{rival.threatLevel})
                      </button>
                      <button
                        type="button"
                        data-testid={`rival-outmaneuver-${rival.id}`}
                        disabled={!canAct}
                        onClick={() => handleResolveRival(rival.id, 'outmaneuver')}
                        className="min-h-[42px] rounded-lg border border-[#2C4C6E] bg-[#112233] px-2.5 text-xs font-semibold text-[#93D5FF] hover:border-[#4EA8DE] disabled:opacity-40 whitespace-nowrap"
                      >
                        Outmaneuver ({intellectCheck.current}/{Math.max(25, rival.threatLevel - 6)})
                      </button>
                      <button
                        type="button"
                        data-testid={`rival-bribe-${rival.id}`}
                        disabled={!canAct || state.credits < rival.bountyAmount}
                        onClick={() => handleResolveRival(rival.id, 'bribe')}
                        className="min-h-[42px] rounded-lg border border-[#5B4521] bg-[#241C10] px-2.5 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                      >
                        Bribe ({rival.bountyAmount.toLocaleString()} cr)
                      </button>
                      <button
                        type="button"
                        data-testid={`rival-flip-${rival.id}`}
                        disabled={!canAct}
                        onClick={() => handleResolveRival(rival.id, 'flip')}
                        className="min-h-[42px] rounded-lg border border-[#245242] bg-[#10261F] px-2.5 text-xs font-semibold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                      >
                        Flip Ally ({charismaCheck.current}/{Math.max(28, rival.threatLevel - 4)})
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* 2. Multi-Year Branching Story Arcs */}
      <CollapsibleSection
        id="activities-story-arcs"
        testId="story-arcs-section"
        title="Galactic Story Arcs"
        subtitle="Multi-year 3-stage expeditions and conspiracies with skill checks and capstone rewards"
        meta={`${completedArcIds.length}/${STORY_ARCS_CATALOG.length} Completed · ${activeArcs.length}/${MAX_ACTIVE_STORY_ARCS} Active`}
        metaAccentClass="text-[#4EA8DE]"
        icon={<BookMarked className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
        open={openArcs}
        onToggle={() => setOpenArcs((v) => !v)}
        borderClass="border-[#26384E]"
      >
        <div className="p-4 sm:p-5 space-y-4">
          {/* Active In-Progress Story Arcs */}
          {activeArcs.length > 0 && (
            <div className="space-y-3">
              <div className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                Active Story Arcs ({activeArcs.length}/{MAX_ACTIVE_STORY_ARCS})
              </div>
              {activeArcs.map((active) => {
                const arc = STORY_ARCS_CATALOG.find((a) => a.id === active.arcId);
                if (!arc) return null;
                const stage = arc.stages[active.currentStageIndex];
                if (!stage) return null;
                const statEval = evaluateStatCheck(state, stage.statCheck, catalog);

                return (
                  <article
                    key={arc.id}
                    data-testid={`active-arc-card-${arc.id}`}
                    className="rounded-xl border border-[#E0A43E]/55 bg-[#121A26] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-white">{arc.title}</h4>
                        <div className="font-mono-tabular text-xs text-[#4EA8DE]">
                          {stage.title} ({active.currentStageIndex + 1}/{arc.stages.length})
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs text-[#E0A43E]">
                        Finale: {arc.finaleCredits.toLocaleString()} cr
                      </span>
                    </div>

                    <p className="text-xs text-[#B2C0D0] leading-relaxed">{stage.prompt}</p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        data-testid={`arc-skill-btn-${arc.id}`}
                        disabled={!canAct}
                        onClick={() => handleAdvanceArc(arc.id, 'skill')}
                        className="min-h-[42px] px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                      >
                        <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Skill Approach ({formatStatCheckLabel(stage.statCheck)} · {statEval.current})
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid={`arc-cautious-btn-${arc.id}`}
                        disabled={!canAct || state.credits < stage.cautiousCost}
                        onClick={() => handleAdvanceArc(arc.id, 'cautious')}
                        className="min-h-[42px] px-3.5 rounded-lg border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-[#CBD5E1] hover:border-[#4EA8DE] hover:text-white disabled:opacity-40 whitespace-nowrap"
                      >
                        Cautious Route ({stage.cautiousCost.toLocaleString()} cr)
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Story Arc Registry */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {STORY_ARCS_CATALOG.map((arc) => {
              const isCompleted = completedArcIds.includes(arc.id);
              const isActive = activeArcs.some((a) => a.arcId === arc.id);
              const check = checkStoryArcStartEligibility(state, arc);
              const canStart = check.eligible && !state.prison && state.alive;

              return (
                <article
                  key={arc.id}
                  data-testid={`story-arc-catalog-${arc.id}`}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                    isCompleted
                      ? 'border-[#224739] bg-[#0D1A16]'
                      : isActive
                        ? 'border-[#E0A43E]/45 bg-[#121A24]'
                        : 'border-[#1E2937] bg-[#0D131B]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-semibold text-white">{arc.title}</h4>
                      <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                        {ARC_CATEGORY_LABEL[arc.category] ?? arc.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-snug">{arc.subtitle}</p>
                    <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      {arc.finaleSummary}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                      Start {arc.startCost.toLocaleString()} cr · Age {arc.minAge}+
                      {arc.requiresForceSensitive ? ' · Force-Sensitive' : ''}
                      {arc.requiresStarship ? ' · Starship Required' : ''}
                    </div>
                  </div>

                  {isCompleted ? (
                    <span className="min-h-[38px] rounded-lg border border-[#275442] bg-[#122B22] px-3 text-xs font-semibold text-[#4EBA87] inline-flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Completed Saga
                    </span>
                  ) : isActive ? (
                    <span className="min-h-[38px] rounded-lg border border-[#4EA8DE]/45 bg-[#102233] px-3 text-xs font-semibold text-[#7DD3FC] inline-flex items-center justify-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      In Progress Above
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid={`start-arc-btn-${arc.id}`}
                      disabled={!canStart}
                      onClick={() => handleStartArc(arc.id)}
                      className={`min-h-[38px] rounded-lg px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                        canStart
                          ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          : 'bg-[#151D27] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      {!canStart && <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                      <span>
                        {canStart
                          ? `Start Story Arc (${arc.startCost.toLocaleString()} cr)`
                          : check.reasons[0] ?? 'Unavailable'}
                      </span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
};
