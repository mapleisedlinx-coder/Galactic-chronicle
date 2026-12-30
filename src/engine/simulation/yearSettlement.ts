import { tickCareerArcs } from '../careerArcs';
import { tickUnwrittenPaths } from '../unwritten';
import { tickFamilyRealism } from '../familyRealism';
import { syncServicePosting } from '../serviceObligations';
import { settleBusinessCareerExit } from '../businessExit';
import { tickSocialGalaxy } from '../people/network';
import { tickSettlements,recordSettlementMigration } from '../settlements';
import { tickStoryDirector } from '../storyDirector';
import { syncServicePeople } from '../lifeSaga/service';
import { tickLifePath } from '../lifePath';
import { personalYear } from '../personalYear';
import { tickContactLives } from '../contactLives';
import { dockYear } from '../dockside';
import { advanceHome } from '../homecoming';
import { advanceGalaxy } from '../galaxyPulse';
import { announceTies } from '../closeTies';
import { tickWorkplaceYear } from '../workplaceStories';
import { followUp } from '../fieldNotes';
import { expireOverdueBuybacksOnAgeUp } from '../recoveryArcs';
import { tickSenateCoalitionMeasuresOnAgeUp } from '../senateCoalition';
import { syncLegacyScenarioBadges } from '../expansionPacks';
import { applyEraPrologueCarryoversOnAgeUp } from '../eraPrologues';
import { advanceLegends } from '../legends';
import { advanceFarshore } from '../farshore';
import { advanceAffairs } from '../shadows';
import { advanceWinds } from '../freight';
import { advanceMail } from '../letters';
import { applySandboxRules, evolveWorld } from '../livingWorld';
import { recordCharacterToHallOfLegends } from '../storyEngine';
import type { CharacterState, GameCatalog } from '../types';
import { crystallizeAncestralEchoOnDeath } from '../ancestralEchoes';
import { enforceAttributeHardCaps } from '../statGrowth';
import { getLegacyScore } from '../legacyAndCharity';
import { getAnnualEconomyBreakdown } from './annualEconomy';
import { advanceBusinessEmpireOnAgeUp } from '../businessEmpire';

/** Both transition years and ordinary years settle the world and the household once. */
export function finishYear(
  state: CharacterState, end: CharacterState, catalog: GameCatalog,
  totals: { recurring: number; events: number; transition: boolean },
): CharacterState {
  const nextYear = state.currentYear + 1;
  if (!totals.transition) end = applySandboxRules(end);
  end = evolveWorld(state, end, catalog);
  end = advanceMail(end);
  end = advanceWinds(state, end, catalog);
  end = advanceFarshore(end);
  end = advanceLegends(end);
  if (!totals.transition && state.alive && !end.alive) {
    end = crystallizeAncestralEchoOnDeath(end, catalog);
    recordCharacterToHallOfLegends(end, catalog, getLegacyScore(end, catalog));
  }
  end = advanceAffairs(end, catalog);
  end = advanceGalaxy(state, end, catalog);
  end = advanceHome(end);
  end = expireOverdueBuybacksOnAgeUp(end, nextYear);
  end = tickSenateCoalitionMeasuresOnAgeUp(end, nextYear);
  end = applyEraPrologueCarryoversOnAgeUp(end, nextYear);
  end = syncLegacyScenarioBadges(end, catalog);
  end = dockYear(end);
  const beforeWorkplaceCredits=end.credits;
  end = tickWorkplaceYear(end, catalog);
  totals.events += end.credits-beforeWorkplaceCredits;
  const beforeExitCredits=end.credits;
  end=settleBusinessCareerExit(state,end,catalog,'forced exit');
  totals.events += end.credits-beforeExitCredits;
  end = advanceBusinessEmpireOnAgeUp(state, end, catalog);
  end = personalYear(state, end);
  if(!totals.transition) end=syncServicePosting(end,catalog);
  end = syncServicePeople(end);
  end = tickSettlements(state,end,catalog);
  end = tickContactLives(state,end,catalog);
  end = tickSocialGalaxy(state,end,catalog);
  end = tickUnwrittenPaths(state,end,catalog);
  end = recordSettlementMigration(state,end,catalog);
  end = tickLifePath(state,end);
  end = tickFamilyRealism(state,end,catalog);
  end = tickStoryDirector(end,catalog);
  end = tickCareerArcs(end,catalog);

  const expected = getAnnualEconomyBreakdown(state, catalog, true).net;
  const prior = state.winds;
  const shipment = prior?.manifest && end.winds && end.winds.completed === prior.completed + 1
    ? end.winds.net - prior.net + prior.manifest.cost : 0;
  return enforceAttributeHardCaps({
    ...announceTies(followUp(end)),
    lastBudget: {
      year: nextYear, expected, recurring: totals.recurring, events: totals.events,
      actual: end.credits - state.credits, shipment,
    },
  });
}
