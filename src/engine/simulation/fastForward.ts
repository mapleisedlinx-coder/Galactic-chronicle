import {hasPendingMobility} from '../lifeAvailability';
import { legendAlert } from '../legends';
import { alertFarshore } from '../farshore';
import { affairsAlert } from '../shadows';
import { boardAlert } from '../companies';
import { due } from '../letters';
import type { CharacterState, FastForwardResult, GameCatalog } from '../types';
import { ADULT_AGE, clamp, formatGalacticYear } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { checkPromotionEligibility } from './promotions';
import { ageUpYear } from './advanceYear';

/**
 * Safely fast-forwards up to `maxYears` (default 5) one year at a time, automatically
 * pausing whenever an important decision, turning point, promotion, injury, or adulthood occurs.
 */
export function fastForwardYears(
  state: CharacterState,
  maxYears: number,
  catalog: GameCatalog,
  rng?: RngFn
): FastForwardResult {
  const targetYears = clamp(maxYears, 1, 10);
  let cur = state;
  let yearsAdvanced = 0;

  for (let i = 0; i < targetYears; i += 1) {
    if(hasPendingMobility(cur)) return {state:cur,yearsAdvanced,stoppedEarly:true,stopReason:"Resolve the current passage or arrival before advancing."};
    const meeting = affairsAlert(cur) ?? boardAlert(cur) ?? alertFarshore(cur) ?? legendAlert(cur);
    if (meeting) return {state:cur,yearsAdvanced,stoppedEarly:true,stopReason:meeting};
    const promise = due(cur);
    if (promise) return {state:cur,yearsAdvanced,stoppedEarly:true,stopReason:`You promised to meet ${promise.name}. Open Letters in Story.`};
    if (
      !cur.alive ||
      cur.pendingTurningPoint ||
      cur.pendingTransitionId ||
      cur.pendingEventId ||
      cur.pendingCareerMilestoneId
    ) {
      break;
    }

    const prevAge = cur.age;
    const prevHadInjury = Boolean(cur.activeInjury);
    const prevWasPromoReady =
      Boolean(cur.currentJobId) && checkPromotionEligibility(cur, catalog).eligible;
    const prevWasInPrison = Boolean(cur.prison);
    const prevWasFinalTermYear = Boolean(
      cur.electionState?.heldOffice?.termYearsLeft === 1 && !cur.electionState?.activeCampaign
    );

    const next=ageUpYear(cur,catalog,rng);
    if(next===cur) return {state:cur,yearsAdvanced,stoppedEarly:true,stopReason:"Resolve the current decision before advancing."};
    cur=next;
    yearsAdvanced+=1;

    if (!cur.alive) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Stopped after ${yearsAdvanced} yr: ${cur.name} passed away (${cur.causeOfDeath ?? 'final chapter'}).`,
      };
    }
    if (cur.pendingTurningPoint) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Major Turning Point — ${cur.pendingTurningPoint.title}.`,
      };
    }
    if (cur.pendingTransitionId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Galactic Era Turning Point triggered!`,
      };
    }
    if (cur.pendingCareerMilestoneId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Career Milestone unlocked!`,
      };
    }
    if (cur.pendingEventId) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Branching Encounter awaits your decision.`,
      };
    }
    if (cur.electionState?.pendingResolution) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: ${cur.electionState.pendingResolution.decisionDayLabel} results are in!`,
      };
    }
    if (!prevWasInPrison && cur.prison) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Detained at ${cur.prison.facilityName}.`,
      };
    }
    if (prevAge < ADULT_AGE && cur.age >= ADULT_AGE) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Coming of Age (${ADULT_AGE}) — adult careers & housing unlocked!`,
      };
    }
    if (!prevHadInjury && cur.activeInjury) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Sustained injury (${cur.activeInjury.name}).`,
      };
    }
    if (cur.stats.health <= 38) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Low Health warning (${cur.stats.health}/100).`,
      };
    }
    const nowFinalTermOffice = cur.electionState?.heldOffice;
    const nowIsFinalTermYear = Boolean(
      nowFinalTermOffice &&
        nowFinalTermOffice.termYearsLeft === 1 &&
        !cur.electionState?.activeCampaign
    );
    if (!prevWasFinalTermYear && nowIsFinalTermYear && nowFinalTermOffice) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Final year as ${nowFinalTermOffice.officeTitle} — re-election window is open!`,
      };
    }
    const nowPromoReady =
      Boolean(cur.currentJobId) && checkPromotionEligibility(cur, catalog).eligible;
    if (!prevWasPromoReady && nowPromoReady) {
      return {
        state: cur,
        yearsAdvanced,
        stoppedEarly: yearsAdvanced < targetYears,
        stopReason: `Paused after ${yearsAdvanced} yr: Promotion Ready in Careers!`,
      };
    }
  }

  return {
    state: cur,
    yearsAdvanced,
    stoppedEarly: false,
    stopReason: `Fast-forwarded ${yearsAdvanced} year${yearsAdvanced === 1 ? '' : 's'} to ${formatGalacticYear(cur.currentYear)} (Age ${cur.age}).`,
  };
}
