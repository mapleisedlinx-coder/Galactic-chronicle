import { conditions, skies } from '../engine/immersion';
import { landscape } from '../engine/reimagined';
import { Weather } from './Weather';
import React, { useMemo } from 'react';
import { Compass, ShieldAlert, Sparkles } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { computeWorldChoiceChance, resolveWorldArrivalChoice, getWorldArrivalView } from '../engine/worldStoryEngine';
import { resolvePlanetBiomeVisual } from '../engine/visualAtmosphere';
import { AGE_GATES } from '../engine/ageAndRoleGates';
import { SceneBackdropBanner } from './SceneBackdropBanner';
import {useGameState} from '../context/GameStateContext';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface WorldArrivalVignetteModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: ExpansionCommitFn;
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

export const WorldArrivalVignetteModal: React.FC<WorldArrivalVignetteModalProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const {latestStateRef,showFeedback}=useGameState();
  const arrival = useMemo(() => getWorldArrivalView(state,catalog), [state,catalog]);

  const biomeVisual = useMemo(() => {
    if (!arrival) return null;
    return resolvePlanetBiomeVisual(arrival.planetId, arrival.planetName, arrival.region);
  }, [arrival]);

  if (!arrival || !biomeVisual) return null;

  const forecast=conditions(arrival.planetId,state.currentYear);
  const frictionTone = FRICTION_TONE[arrival.frictionLevel] ?? 'text-[#94A3B8]';
  const reasonLabel = arrival.recovery?'Review interrupted arrival':
    arrival.reason === 'regime_change' ? 'Regime Shifted Since Last Visit' : 'First Landing';

  const handleChoose = (choice: NonNullable<typeof arrival>['choices'][number]) => {
    if(latestStateRef.current!==state){showFeedback('The arrival has changed. Review the current options.');return;}
    const res = resolveWorldArrivalChoice(state, choice.ticket, catalog);
    if(res.success)onCommitState(res.state,res.message,'confirm');else showFeedback(res.message);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-[#06090E]/82 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-arrival-title"
      data-testid="world-arrival-vignette-modal"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#243447] bg-[#0D131C] shadow-2xl">
        <SceneBackdropBanner
          src={landscape(catalog.planets.find(p=>p.id===arrival.planetId))}
          environment={<Weather cue={{stage:'Surface',sky:forecast.sky,light:forecast.light}}/>}
          alt={biomeVisual.altText}
          accentHex={biomeVisual.accentHex}
          fallbackGradient={biomeVisual.fallbackGradient}
          heightClass="h-40 sm:h-48"
        >
          <div className="space-y-1">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#CBD5E1]">
              {arrival.region} · {reasonLabel} · {skies[forecast.sky][0]}
            </div>
            <h2
              id="world-arrival-title"
              className="font-display text-xl sm:text-2xl font-bold text-white leading-tight"
            >
              Arrival on {arrival.planetName}
            </h2>
            <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{arrival.landmark}</span>
              <span aria-hidden="true">·</span>
              <span className={frictionTone}>{arrival.controllerName}</span>
              <span aria-hidden="true">·</span>
              <span>{arrival.curfewLabel}</span>
            </div>
          </div>
        </SceneBackdropBanner>

        <div className="p-4 sm:p-5 space-y-4">
          <p className="text-sm text-[#DCE6F2] leading-relaxed">{arrival.introProse}</p>

          <div className="rounded-xl border border-[#1E2C3E] bg-[#0A1018] px-3.5 py-2.5 flex items-start gap-2.5">
            {arrival.frictionLevel === 'hostile' || arrival.frictionLevel === 'tense' ? (
              <ShieldAlert className={`w-4 h-4 mt-0.5 shrink-0 ${frictionTone}`} aria-hidden="true" />
            ) : (
              <Compass className={`w-4 h-4 mt-0.5 shrink-0 ${frictionTone}`} aria-hidden="true" />
            )}
            <div className="text-xs text-[#B6C5D6] leading-relaxed">
              <div className={`font-semibold ${frictionTone}`}>{arrival.checkpointNote}</div>
              <div className="mt-0.5 text-[#8FA0B5]">
                {arrival.recovery?'Keep your recorded journey and continue from your actual location.':state.age < AGE_GATES.SOLO_TRAVEL
                  ? 'Your guardians help your family get settled.'
                  : state.age < AGE_GATES.PLANETARY_STORYLINE
                    ? `Get oriented and make a first impression. Local civic stories unlock at age ${AGE_GATES.PLANETARY_STORYLINE}.`
                    : arrival.reason === 'first_visit'
                      ? 'Your first steps shape local standing. Explore the local civic storyline after settling in.'
                      : 'Your return can reshape local standing and how the community remembers you.'}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#94A3B8] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
              <span>Choose Your Approach</span>
            </div>

            {arrival.choices.map((choice) => {
              const cost = choice.costCredits ?? 0;
              const canAfford = cost <= 0 || state.credits >= cost;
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
                  data-testid={`world-arrival-choice-${choice.id}`}
                  disabled={!canAfford}
                  onClick={() => handleChoose(choice)}
                  className="min-h-[52px] w-full rounded-xl border border-[#26374B] bg-[#111926] px-3.5 py-3 text-left hover:border-[#E0A43E]/80 hover:bg-[#172233] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-white leading-snug">
                      {choice.label}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-xs">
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
                  </div>
                  <div className="mt-1 text-xs text-[#94A3B8] leading-snug">{choice.hint}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
