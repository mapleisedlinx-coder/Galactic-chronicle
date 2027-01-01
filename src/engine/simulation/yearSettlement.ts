import {tickCareerWork} from '../careerWork';
import { hardAnnualContributionBreakdown } from '../difficulty';
import { tickFormative } from '../people/formative';
import {tickRelationshipCallbacks} from '../people/stories';
import { tickInterwoven } from '../people/interwoven';
import { addAnnualLine } from '../annualReceipt';
import { tickCareerArcs } from '../careerArcs';
import { tickUnwrittenPaths } from '../unwritten';
import { tickFamilyRealism } from '../familyRealism';
import { syncServicePosting } from '../serviceObligations';
import { settleBusinessCareerExit } from '../businessExit';
import { tickSocialGalaxy } from '../people/network';
import { tickLocalChapters } from '../daily/localChapters';
import { tickSettlements,recordSettlementMigration } from '../settlements';
import { tickStoryDirector } from '../storyDirector';
import { syncServicePeople } from '../lifeSaga/service';
import { tickLifePath } from '../lifePath';
import { personalYear } from '../personalYear';
import type { SpouseIncomeSettlement } from '../everydayLife';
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
import { applySandboxRules, evolveWorld,worldIncome,worldIncomeExposures } from '../livingWorld';
import { localEconomy } from '../regions';
import { recordCharacterToHallOfLegends } from '../storyEngine';
import type { AnnualReceiptLine, AnnualHouseholdReceipt, CharacterState, GameCatalog } from '../types';
import { crystallizeAncestralEchoOnDeath } from '../ancestralEchoes';
import { enforceAttributeHardCaps } from '../statGrowth';
import { getLegacyScore } from '../legacyAndCharity';
import { advanceBusinessEmpireOnAgeUp } from '../businessEmpire';

/** Both transition years and ordinary years settle the world and the household once. */
export function finishYear(
  state: CharacterState, end: CharacterState, catalog: GameCatalog,
  totals: { recurring: number; events: number; transition: boolean; recurringPrivateNet:number;recurringDetained:boolean; annualLines:AnnualReceiptLine[]; openingForecast:AnnualHouseholdReceipt; spousePayment?:SpouseIncomeSettlement },
): CharacterState {
  const nextYear = state.currentYear + 1;
  const stage=(source:string,reason:string,after:CharacterState)=>{
    addAnnualLine(totals.annualLines,nextYear,source,reason,after.credits-end.credits);
    return after;
  };
  if (!totals.transition) end = stage('sandbox-rules','Sandbox difficulty adjustments',applySandboxRules(end));
  const beforeWorld=end.credits;
  const realizedWorldIncome=end.alive&&state.world?worldIncome(state,state.world,localEconomy(state,catalog).business,catalog):0;
  end = evolveWorld(state,end,catalog);
  addAnnualLine(totals.annualLines,nextYear,'world-income','World businesses, land and public work',realizedWorldIncome,worldIncomeExposures(state,catalog));
  // The world stage can also pay personal wish awards. Do not mislabel those
  // non-recurring outcomes as operating income or forecast their randomness.
  addAnnualLine(totals.annualLines,nextYear,'world-events','Other Living Galaxy annual outcomes',end.credits-beforeWorld-realizedWorldIncome);
  end = stage("mail","Annual correspondence effects",advanceMail(end));
  end = stage("freight","Freight delivery proceeds",advanceWinds(state, end, catalog));
  const beforeFarshore=end.credits;
  end = stage("farshore","Farshore production",advanceFarshore(end));
  const lateNet=realizedWorldIncome+end.credits-beforeFarshore;
  // These exact realized private receipts settle after the first recurring quote.
  // Assess only the marginal difference; no retained company or public funds are taxable here.
  const passive=(net:number)=>hardAnnualContributionBreakdown(state,0,0,net,end.age,totals.recurringDetained).passive;
  const marginal=passive(totals.recurringPrivateNet+lateNet)-passive(totals.recurringPrivateNet);
  if(marginal){end=stage('difficulty-passive-contribution','Harder difficulty contribution · realized later private net',{...end,credits:end.credits-marginal});totals.recurring-=marginal;}
  end = stage("legends","Legend annual effects",advanceLegends(end));
  if (!totals.transition && state.alive && !end.alive) {
    end = stage("ancestral-echo","Ancestral echo effects",crystallizeAncestralEchoOnDeath(end, catalog));
    recordCharacterToHallOfLegends(end, catalog, getLegacyScore(end, catalog));
  }
  end = stage("affairs","Annual political affairs",advanceAffairs(end, catalog));
  end = stage("galactic-pulse","Galactic pulse annual effects",advanceGalaxy(state, end, catalog));
  end = stage("homecoming","Home and workshop annual effects",advanceHome(end));
  end = stage("buyback-expiry","Asset buyback expiry",expireOverdueBuybacksOnAgeUp(end, nextYear));
  end = stage("senate-coalition","Coalition measure consequences",tickSenateCoalitionMeasuresOnAgeUp(end, nextYear));
  end = stage("era-prologue","Era prologue carryover effects",applyEraPrologueCarryoversOnAgeUp(end, nextYear));
  end = stage("legacy-scenario","Legacy scenario effects",syncLegacyScenarioBadges(end, catalog));
  end = stage("dockside","Dockside annual effects",dockYear(end));
  const beforeWorkplaceCredits=end.credits;
  end = stage("workplace","Workplace yearly consequences",tickWorkplaceYear(end, catalog));
  totals.events += end.credits-beforeWorkplaceCredits;
  end = stage("career-work","Work schedule and performance review",tickCareerWork(state,end,catalog,totals.annualLines.find(l=>l.sourceId==='salary')?.amount??0));
  const beforeExitCredits=end.credits;
  end=stage("business-exit","Business exit settlement",settleBusinessCareerExit(state,end,catalog,'forced exit'));
  totals.events += end.credits-beforeExitCredits;
  end = stage("business-annual","Enterprise annual effects",advanceBusinessEmpireOnAgeUp(state, end, catalog));
  end = stage("personal-year","Personal year effects",personalYear(state, end));
  if(!totals.transition) end=stage("service-posting","Service posting effects",syncServicePosting(end,catalog));
  end = stage("service-people","Service contacts annual effects",syncServicePeople(end));
  end = stage("settlement","Residence settlement effects",tickSettlements(state,end,catalog));
  end = stage("contacts","Contact life effects",tickContactLives(state,end,catalog,totals.spousePayment));
  end = stage("social-galaxy","Social galaxy effects",tickSocialGalaxy(state,end,catalog));
  end = stage("unwritten-paths","Unwritten path effects",tickUnwrittenPaths(state,end,catalog));
  end = stage("residence-migration","Residence migration effects",recordSettlementMigration(state,end,catalog));
  end = stage("life-path","Life path effects",tickLifePath(state,end));
  end = stage("family-realism","Family annual effects",tickFamilyRealism(state,end,catalog));
  end = stage("local-chapters","Local chapter follow-up",tickLocalChapters(state,end,catalog));
  end = stage("interwoven","Interwoven relationship chapters",tickInterwoven(state,end,catalog));
  end = stage("growing-up","Formative childhood and child interests",tickFormative(state,end,catalog));
  end = stage("relationship-callbacks","Factual relationship callback archive",tickRelationshipCallbacks(state,end,catalog));
  end = stage("story-director","Story director effects",tickStoryDirector(end,catalog));
  end = stage("career-arcs","Career arc effects",tickCareerArcs(end,catalog));

  const expected=totals.openingForecast.closingCredits-totals.openingForecast.openingCredits;
  const prior = state.winds;
  const shipment = prior?.manifest && end.winds && end.winds.completed === prior.completed + 1
    ? end.winds.net - prior.net + prior.manifest.cost : 0;
  end=stage("annual-followup","Annual contact follow-up",announceTies(followUp(end)));
  return enforceAttributeHardCaps({
    ...end,
    lastBudget: {
      year: nextYear, expected, recurring: totals.recurring, events: totals.events,
      actual: end.credits - state.credits, shipment,
    },
  });
}
