import { addAnnualLine } from '../annualReceipt';
import { checkEventAgeAccess } from '../ageAndRoleGates';
import { rememberDraw } from '../infiniteLives';
import { evaluateLivingArcEvent } from './livingArcs';
import { tickSagaExpansionYear } from '../saga/chapters';
import { tickStoryEngineYear } from '../storyEngine';
import { tickChronicleSystemsOnAgeUp } from '../chronicleSystems';
import type { AnnualReceiptLine, CharacterState, EventData, GameCatalog } from '../types';
import { evaluateAutomatedDivergenceTurningPointEvent } from '../canonDivergence';
import { evaluateNemesisRetaliationEvent } from '../shadowGalaxyRivals';
import { evaluateLuckyBreakEvent, tickMomentumYear } from './addictiveLoops';
import { evaluateTycoonRivalEvent, tickTycoonEmpireYear } from './tycoonEmpire';
import { evaluateNpcBetrayalEvent, tickNpcAutonomyYear } from './npcAutonomy';
import {
  evaluateChildhoodPulseEvent,
  evaluateOrganicCareerEvent,
  evaluateRomanticFamilyPulseEvent,
  evaluateWildcardLifeEvent,
  tickLivingCastYear,
} from './livingPulse';
import { evaluateDivergenceAftermathEvent } from '../divergenceEngine';
import { applyAgeUpPromotionCheck } from './promotionOffer';
import { getEventById } from '../catalogIndex';
import { buildAge4JediSeekerEvent, shouldTriggerAge4JediSeekerEvent } from '../jediYounglingRecruitment';
import { evaluateReactiveConsequenceEvent } from '../reactiveConsequences';
import type { RngFn } from '../enginePrimitives';
import { RANDOM_EVENT_CHANCE, selectWeightedEvent, getVisibleEventChoices } from './eventSelection';
import { applyRegimeStabilityBoost } from '../sovereignAgenda';


function queueEvent(s: CharacterState, event: EventData | null | undefined, catalog: GameCatalog): CharacterState {
  if (!event || !checkEventAgeAccess(s.age,event).allowed || (s.age < 18 && !getVisibleEventChoices(s,event,catalog).length)) return s;
  return { ...s, pendingEventId: event.id, pendingProceduralEvent: event };
}

// Short-circuiting preserves both priority and the number of random draws in seeded lives.
function firstEvent(
  s: CharacterState, catalog: GameCatalog, rng: RngFn, crisisEvent: EventData | undefined,
  age: number, frequency: number,
): CharacterState {
  if (shouldTriggerAge4JediSeekerEvent(s, catalog)) {
    return queueEvent(s, buildAge4JediSeekerEvent(s, catalog), catalog);
  }
  if (crisisEvent) {
    return { ...s, pendingEventId: crisisEvent.id, pendingProceduralEvent: crisisEvent };
  }
  if(s.guardianRescue)return s;
  const turningPoint = evaluateAutomatedDivergenceTurningPointEvent(s, catalog);
  if (turningPoint) return queueEvent(turningPoint.stateWithCooldown, turningPoint.event, catalog);
  if (age >= 18) {
    const event = evaluateTycoonRivalEvent(s, rng) ??
      evaluateNpcBetrayalEvent(s, rng) ??
      evaluateOrganicCareerEvent(s, catalog, rng) ??
      evaluateRomanticFamilyPulseEvent(s, catalog, rng) ??
      (rng() < 0.18 ? evaluateWildcardLifeEvent(s, catalog, rng) : null);
    if (event) return queueEvent(s, event, catalog);
  }
  const chance = (age < 4 ? 0.3 : RANDOM_EVENT_CHANCE) * frequency;
  if (rng() < chance) {
    const picked = selectWeightedEvent(s, catalog, rng);
    if (picked) return {
      ...s, lifeLine: rememberDraw(s, picked.id), pendingEventId: picked.id,
      pendingProceduralEvent: getEventById(catalog,picked.id) ? null : picked,
    };
  }
  return s;
}

function available(s: CharacterState) {
  return !s.pendingEventId && !s.pendingTransitionId&&!s.guardianRescue;
}

function resolveAftermath(s: CharacterState, catalog: GameCatalog, rng: RngFn, year: number) {
  const event = evaluateDivergenceAftermathEvent(s, catalog, rng);
  if (!event) {
    const retaliation = evaluateNemesisRetaliationEvent(s, catalog, rng);
    return retaliation ? queueEvent(retaliation.state, retaliation.event, catalog) : s;
  }
  const history = s.divergenceEngine;
  return {
    ...queueEvent(s, event, catalog),
    divergenceEngine: history ? {
      ...history, lastAftermathYear: year, aftermathCount: (history.aftermathCount ?? 0) + 1,
    } : undefined,
  };
}

export function resolveAnnualEvents(
  previous: CharacterState, s: CharacterState, catalog: GameCatalog, rng: RngFn,
  eligible: boolean, crisisEvent: EventData | undefined, stabilityDelta: number, annualLines:AnnualReceiptLine[] = [],
): CharacterState {
  const age = previous.age + 1;
  const stage=(source:string,reason:string,after:CharacterState)=>{
    addAnnualLine(annualLines,previous.currentYear+1,source,reason,after.credits-s.credits);
    return after;
  };
  if (eligible) {
    s = stage("living-cast","Living cast annual effects",tickLivingCastYear(s, catalog, rng));
    s = stage("first-event","Annual event selection effects",firstEvent(s, catalog, rng, crisisEvent, age, previous.sandboxRules?.frequency ?? 1));
  }
  s = stage("saga","Saga chapter annual effects",tickSagaExpansionYear(previous, s, catalog));
  if (!eligible) return { ...s, pendingPromotionOffer: null };

  const story = tickStoryEngineYear(s, catalog, rng);
  s = stage("story-ripples","Matured story ripple consequences",story.state);
  if (available(s) && age >= 4) s = queueEvent(s, story.emergentEvent, catalog);
  if (available(s) && age >= 12) s = queueEvent(s, evaluateReactiveConsequenceEvent(s, catalog, rng), catalog);

  // A living arc may supersede a regular draw, but never a procedural crisis.
  if (!s.pendingTransitionId&&!s.guardianRescue && age >= 10 && !crisisEvent &&
      (!s.pendingEventId || (!s.pendingProceduralEvent && rng() < 0.45))) {
    s = queueEvent(s, evaluateLivingArcEvent(s, catalog, rng), catalog);
  }
  s = stage("momentum","Annual momentum effects",tickMomentumYear(s));
  s = stage("tycoon","Tycoon annual effects",tickTycoonEmpireYear(s));
  s = stage("npc-autonomy","Autonomous contacts annual effects",tickNpcAutonomyYear(s, rng));
  if (available(s) && age >= 16) s = queueEvent(s, evaluateLuckyBreakEvent(s, catalog, rng), catalog);
  if (available(s) && age >= 5 && age <= 17 && rng() < 0.94) {
    s = queueEvent(s, evaluateChildhoodPulseEvent(s, catalog, rng), catalog);
  }
  if (available(s) && age >= 16) s = stage("aftermath","Divergence aftermath",resolveAftermath(s, catalog, rng, previous.currentYear + 1));
  s = stage("fleet-logistics","Actual fleet logistics upkeep",tickChronicleSystemsOnAgeUp(s, catalog, rng));
  if (stabilityDelta !== 0) {
    s = { ...s, sovereignAgenda: applyRegimeStabilityBoost(s, catalog, stabilityDelta) };
  }
  return s.guardianRescue?s:stage("career-promotion","Annual career promotion effects",applyAgeUpPromotionCheck(s, catalog));
}
