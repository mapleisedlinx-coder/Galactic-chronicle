import { personalYear } from '../personalYear';
import { dockYear } from '../dockside';
import { accidentRisk, rememberDraw } from '../infiniteLives';
import { getDeadEndEraAftermathMilestone } from './eraPacing';
import { evaluateLivingArcEvent, tickDynastyRolesOnAgeUp } from './livingArcs';
import { advanceBeacon } from '../beacon';
import { advanceHome } from '../homecoming';
import { advanceGalaxy } from '../galaxyPulse';
import { calculateYearlyApCapacity, createEmptyAnnualApLedger } from '../actionPoints';
import { announceTies } from '../closeTies';
import { tickWorkplaceYear } from '../workplaceStories';
import { followUp } from '../fieldNotes';
import { settleYear } from '../annualBudget';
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
import { tickLivingGalaxy5Year } from '../livingGalaxy/annualSimulation';
import { ensureMilitaryCombatState } from '../military/rules';
import { tickSagaExpansionYear } from '../saga/chapters';
import { recordCharacterToHallOfLegends, tickStoryEngineYear } from '../storyEngine';
import { tickChronicleSystemsOnAgeUp } from '../chronicleSystems';
import { getAnnualOfficeStipend, tickElectionsOnAgeUp } from '../elections';
import {
  applyAnnualYouthFocusGrowth,
  getAnnualYouthClubProgression,
  graduateYouthToAdulthood,
} from '../youthEngine';
import { tickAnnualRealEstate } from '../realEstateHousehold';
import { tickAnnualShipOperations } from '../shipInteriorEngine';
import { tickAnnualRacketsAndCantina } from '../underworldRackets';
import { tickAnnualWorldStory } from '../worldStoryEngine';
import { getAnnualInsurancePremiumTotal, tickAnnualDeepLife } from '../deepLifeEngine';
import {
  evaluateAnnualEraPressure,
  resolveDueDecisionRipples,
  sanitizeDecisionRipples,
} from '../livingHistory';
import { processAnnualDebtAndCollectors } from '../creditSinks';
import type {
  ActiveEducationState,
  ActiveTempEraEvent,
  CharacterState,
  ChronicleEntry,
  EraCycleTempEventDef,
  GameCatalog,
  OwnedPetRecord,
  RelationshipRecord,
  StatModifiers,
} from '../types';
import { advanceUnderworldRoutesOnAgeUp } from '../underworldSmuggling';
import {
  advanceCanonDivergencesOnAgeUp,
  evaluateAutomatedDivergenceTurningPointEvent,
} from '../canonDivergence';
import { getAnnualTreatyDividendTotal, tickDiplomaticSummitsOnAgeUp } from '../diplomaticSummit';
import { evaluateNemesisRetaliationEvent } from '../shadowGalaxyRivals';
import { evaluateLuckyBreakEvent, tickMomentumYear } from './addictiveLoops';
import {
  evaluateTycoonRivalEvent,
  getTycoonAnnualEconomy,
  tickTycoonEmpireYear,
} from './tycoonEmpire';
import { evaluateNpcBetrayalEvent, tickNpcAutonomyYear } from './npcAutonomy';
import {
  evaluateChildhoodPulseEvent,
  evaluateOrganicCareerEvent,
  evaluateRomanticFamilyPulseEvent,
  evaluateWildcardLifeEvent,
  tickLivingCastYear,
} from './livingPulse';
import { advanceReactiveDivergenceOnAgeUp, evaluateDivergenceAftermathEvent } from '../divergenceEngine';
import { crystallizeAncestralEchoOnDeath } from '../ancestralEchoes';
import { advanceLegacyInstitutionOnAgeUp } from '../legacyInstitutionEngine';
import { advanceEverydayExpandedOnAgeUp, districtBill } from '../everydayExpanded';
import { advanceLivingCompanionsOnAgeUp, tryConsumeBloodOathShield } from '../livingCompanions';
import { tickCommandHierarchyYear } from '../commandHierarchy';
import {
  AGE_UP_ERA_EVENTS,
  applyAgeUpPromotionCheck,
  getActiveEventRiskLevelDelta,
  handleAgeUpEraEvent,
  stepActiveTempEraEventAtCycleStart,
} from '../../engine.js';
import { getEffectiveEraData } from '../governance/timeline';
import {
  getRegisteredProceduralEvent,
  registerProceduralJobsAndEvents,
  registerProceduralStateContent,
} from '../governance/registry';
import { getWarAndDiplomacyEconomyModifiers } from '../economyModifiers';
import { stepProceduralGalacticYear } from '../governance/annualPolitics';
import {
  evaluateSupremacyGalaxyReaction,
  getSupremacyThronePerks,
} from '../governance/supremacy';
import {
  createInjuryForCharacter,
  getHousingTierById,
  getSpouseCareerInfo,
  getSpouseHouseholdIncome,
  getYouthTrackById,
} from '../everydayLife';
import { buildAge4JediSeekerEvent, shouldTriggerAge4JediSeekerEvent } from '../jediYounglingRecruitment';
import { evaluateReactiveConsequenceEvent } from '../reactiveConsequences';
import {
  getCrewPassiveBonuses,
  maybeSpawnAnnualRival,
  resolveAnnualRivalPressure,
} from '../expandedSystems';
import { applyScaledStatMods, enforceAttributeHardCaps } from '../statGrowth';
import { getDailyRoutines, getEffectiveAnnualHousingCost } from '../dailyLife';
import { tickFrontierYear } from '../frontier/annualFrontier';
import { ensureMentorshipState, stepAnnualMentorship } from '../sandbox/mentorship';
import { getStrongholdAnnualEconomy } from '../sandbox/strongholds';
import { stepAnnualSectorSieges } from '../sandbox/sieges';
import { stepAnnualGalacticCrises } from '../galacticCrises';
import { stepTurnHoloNetNews } from '../holoNetNews';
import { ensureForcePathState, tickForcePathYear } from '../institutions/forcePath';
import { tickActiveSenateLawsOnAgeUp } from '../institutions/senate';
import { getAnnualVenueAndDroidEconomy } from '../droidsVenuesHolocrons';
import { getAnnualSystems2To7Economy, tickSystems2To7Year } from '../operations/annualOperations';
import { tickLivingGalaxyOverhaulYear } from '../livingGalaxyOverhaul';
import {
  ADULT_AGE,
  clamp,
  closeCurrentCareerEntry,
  formatGalacticYear,
  isChildRelationship,
  makeLogId,
} from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import {
  getAnnualPensionTotal,
  getCurrentPlanet,
  getEraById,
  getFactionById,
  getForcePowerPassiveBonusTotal,
  getJobById,
  getMilestoneAnnualStipendTotal,
  getMilestonePassiveBonusTotal,
} from '../catalogIndex';
import { evaluateLifeRibbons, getLegacyScore } from '../legacyAndCharity';
import { RANDOM_EVENT_CHANCE, selectWeightedEvent } from './eventSelection';
import { isPoliticalJob } from './politicalActions';
import { computeBandCharterAnnualEffects } from '../bandThresholdDilemmas';
import { applyRegimeStabilityBoost } from '../sovereignAgenda';
import { annualHoldings, annualRates, getAnnualEconomyBreakdown } from './annualEconomy';

/**
 * Step 4C Age-Up Order of Operations:
 * 1. Advance the galactic year by 1 (counting down for BBY toward 0, then up for ABY).
 * 2. Check `data/transitions.json` FIRST: if the new year matches a `trigger_year`,
 *    pause the turn (`pendingTransitionId`) so the UI displays the full-screen
 *    red/gold Galactic Alert modal before hydrating the new era's jobs & events.
 * 3. Otherwise apply annual life/prison/career/premature-death simulation and roll
 *    a 65% chance to trigger a weighted eligible event from `data/events_[era_id].json`.
 */
export function ageUpYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (
    !state.alive ||
    state.pendingEventId ||
    state.pendingTransitionId ||
    state.pendingCareerMilestoneId
  ) {
    return state;
  }

  let era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const nextAge = state.age + 1;
  const nextYear = state.currentYear + 1;

  // Step or expire any active temporary era-cycle event from a previous turn
  const tempCycleStep = stepActiveTempEraEventAtCycleStart(state, state.eraId);
  const baseCycleState = tempCycleStep.state as CharacterState;

  let nextEraId = baseCycleState.eraId;
  let nextFactionId = baseCycleState.factionId;
  let nextJobId = baseCycleState.currentJobId;
  let nextYearsInJob = baseCycleState.yearsInCurrentJob;
  let careerHistory = [...baseCycleState.careerHistory];
  const nextRep = { ...baseCycleState.factionRep };
  const chronicle = [...baseCycleState.chronicle];
  const triggeredMilestones = [...baseCycleState.triggeredMilestones];
  let nextPrison = baseCycleState.prison ? { ...baseCycleState.prison } : null;

  let health = baseCycleState.stats.health;
  let morale = baseCycleState.stats.morale;
  let intellect = baseCycleState.stats.intellect;
  let combat = baseCycleState.stats.combat;
  let charisma = baseCycleState.stats.charisma;
  let forceLevel = baseCycleState.forceLevel;
  let statProgress = { ...(baseCycleState.statProgress ?? {}) };
  let credits = baseCycleState.credits;
  let politicalCorruption = clamp(baseCycleState.politicalCorruption ?? 0, 0, 100);
  let politicalPromotionBoost = clamp(baseCycleState.politicalPromotionBoost ?? 0, 0, 60);
  let galacticHeat = clamp(baseCycleState.galactic_heat ?? 0, 0, 100);
  let criminalRecord = baseCycleState.criminalRecord;
  let activeTempEvent: ActiveTempEraEvent | null = baseCycleState.activeTempEvent ?? null;

  const applyYearScaled = (mods: StatModifiers, minHealth = 1) => {
    const res = applyScaledStatMods(
      {
        ...state,
        age: nextAge,
        stats: { health, morale, intellect, combat, charisma },
        forceLevel,
        statProgress,
      },
      mods,
      0,
      { minHealth }
    );
    health = res.stats.health;
    morale = res.stats.morale;
    intellect = res.stats.intellect;
    combat = res.stats.combat;
    charisma = res.stats.charisma;
    forceLevel = res.forceLevel;
    statProgress = res.statProgress;
    return res.applied;
  };

  const pushLog = (
    type: ChronicleEntry['type'],
    title: string,
    body: string
  ) => {
    chronicle.unshift({
      id: makeLogId(type, nextYear, nextAge, chronicle.length + 1),
      year: nextYear,
      age: nextAge,
      type,
      title,
      body,
    });
  };

  // Prison sentence progression if incarcerated
  if (nextPrison) {
    nextPrison.yearsRemaining -= 1;
    if (nextPrison.yearsRemaining <= 0) {
      pushLog(
        'milestone',
        `Released from ${nextPrison.facilityName}`,
        `Your sentence in ${nextPrison.facilityName} has concluded. You reclaim your belongings and step back into the galaxy.`
      );
      nextPrison = null;
      morale = clamp(morale + 14, 0, 100);
    } else {
      health = clamp(health - 3, 5, 100);
      morale = clamp(morale - 4, 0, 100);
      pushLog(
        'warning',
        `Incarcerated — ${nextPrison.facilityName}`,
        `Another year passes behind ray-shielded walls (${nextPrison.yearsRemaining} year${nextPrison.yearsRemaining === 1 ? '' : 's'} remaining).`
      );
    }
  }

  registerProceduralStateContent(state);
  era = getEffectiveEraData(state, catalog) ?? getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const isDivergentTimeline = state.galacticState?.timelineMode === 'divergent';

  // STEP 2 (PRIORITY): Check data/transitions.json FIRST (suspended once player has forged an alternate divergent timeline)
  const matchedTransition = isDivergentTimeline
    ? undefined
    : catalog.transitions.find(
        (tr) =>
          tr.trigger_year === nextYear &&
          !state.triggeredTransitions.includes(tr.id) &&
          (tr.from_era === state.eraId || tr.to_era !== state.eraId)
      );

  // Fallback cross-era check ONLY when no explicit transition JSON matched and timeline is canonical
  if (!matchedTransition && !isDivergentTimeline && nextYear > era.endYear && era.nextEraId) {
    const nextEra = getEraById(catalog, era.nextEraId);
    if (nextEra && nextYear >= nextEra.startYear) {
      const transitionMap = era.factionTransitions ?? {};
      era = nextEra;
      nextEraId = nextEra.id;

      const oldFaction = getFactionById(catalog, nextFactionId);
      if (!oldFaction || !nextEra.activeFactions.includes(nextFactionId)) {
        const mapped = transitionMap[nextFactionId];
        nextFactionId =
          mapped && nextEra.activeFactions.includes(mapped)
            ? mapped
            : nextEra.defaultFactionId;
      }

      const activeJob = getJobById(catalog, nextJobId);
      if (activeJob && !activeJob.era.includes(nextEra.id)) {
        careerHistory = closeCurrentCareerEntry(careerHistory, nextYear);
        nextJobId = null;
        nextYearsInJob = 0;
      }

      pushLog(
        'milestone',
        `New Galactic Era: ${nextEra.name}`,
        `History turns a new page. ${nextEra.summary}`
      );
    }
  }

  // Historical flavor milestones for years that are NOT a major interactive transition
  if (!matchedTransition) {
    for (const ms of era.galacticMilestones) {
      const key = `${era.id}:${ms.year}`;
      if (ms.year === nextYear && !triggeredMilestones.includes(key)) {
        triggeredMilestones.push(key);
        if (ms.moraleDelta) morale = clamp(morale + ms.moraleDelta, 0, 100);
        if (ms.factionRepShift) {
          for (const [fid, delta] of Object.entries(ms.factionRepShift)) {
            nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
          }
        }
        pushLog('milestone', ms.title, ms.description);
      }
    }
    if (!isDivergentTimeline) {
      const hasOutgoingTransition = catalog.transitions.some((tr) => tr.from_era === era.id);
      const aftermath = getDeadEndEraAftermathMilestone(
        era,
        nextYear,
        nextAge,
        triggeredMilestones,
        hasOutgoingTransition
      );
      if (aftermath) {
        triggeredMilestones.push(aftermath.key);
        pushLog('milestone', aftermath.entry.title, aftermath.entry.body);
      }
    }
  }

  // Childhood maturation vs Adult economy
  const isNowAdult = nextAge >= ADULT_AGE;
  if (nextAge === ADULT_AGE) {
    pushLog(
      'life',
      'Coming of Age — Full Galactic Citizenship',
      `At age ${ADULT_AGE}, you step out on your own. Adult careers, underworld sidegigs, independent apartments, and annual living expenses now apply.`
    );
  }
  if (!isNowAdult) {
    if (nextAge >= 4) {
      credits += 120;
    }
    applyYearScaled({ intellect: 1, combat: 1, charisma: 1 }, 1);
    const activeYouth = getYouthTrackById(state.youthTrackId);
    if (activeYouth) {
      applyYearScaled(activeYouth.annualStatBonus, 1);
      if (activeYouth.annualCreditsDelta !== 0) {
        credits += activeYouth.annualCreditsDelta;
      }
    }
    const youthProg = getAnnualYouthClubProgression(state, nextAge);
    applyYearScaled(youthProg.statDelta, 1);
    if (youthProg.creditsDelta !== 0) {
      credits += youthProg.creditsDelta;
    }
    if (youthProg.forceDelta > 0 && state.forceSensitive) {
      applyYearScaled({ forceLevel: youthProg.forceDelta }, 1);
    }
    if (youthProg.milestoneEntry) {
      pushLog('milestone', youthProg.milestoneEntry.title, youthProg.milestoneEntry.text);
    }
  }

  // Salary, planetary living costs, asset & starship upkeep + hauling income (suspended while incarcerated)
  const activeJob = nextPrison ? undefined : getJobById(catalog, nextJobId);
  const currentPlanet = getCurrentPlanet(state, catalog);
  const portfolioIncome = annualHoldings(state,catalog);
  let { assetUpkeep, assetMorale, bestShipCombat } = portfolioIncome;
  let assetIncome = portfolioIncome.assetIncome + portfolioIncome.starshipIncome + portfolioIncome.endgameIncome;
  const {senateLawFx, salary:salaryEarned, livingCost:baseLivingCost} =
    annualRates(state,catalog,activeJob?.salary,Boolean(nextPrison),nextEraId,era.costOfLivingBase);

  // Pet upkeep, aging & morale bonuses
  const nextPets: OwnedPetRecord[] = [];
  for (const pet of state.ownedPets ?? []) {
    const aged = pet.age + 1;
    if (aged > pet.maxLifespan) {
      pushLog(
        'life',
        `Farewell, ${pet.name}`,
        `Your loyal ${pet.species} companion ${pet.name} passed away peacefully at age ${pet.age}.`
      );
      morale = clamp(morale - 6, 0, 100);
    } else {
      assetUpkeep += pet.annualUpkeep;
      assetMorale += Math.ceil(pet.moraleBonus / 2);
      nextPets.push({
        ...pet,
        age: aged,
        happiness: clamp(pet.happiness - 4, 20, 100),
      });
    }
  }

  // Everyday Life: Housing tier (with roommate rent split), daily routine, spouse income, and diplomatic trade
  const activeHousing = getHousingTierById(state.housingTierId);
  const housingRent = getEffectiveAnnualHousingCost(state);
  if (isNowAdult && !nextPrison) {
    assetUpkeep += housingRent.effectiveCost;
    assetMorale += activeHousing.annualMoraleDelta;
    if (activeHousing.annualCharismaDelta > 0) {
      applyYearScaled({ charisma: activeHousing.annualCharismaDelta }, 1);
    }
    if (state.dailyLife) {
      const activeRoutine = getDailyRoutines(catalog).find(
        (r) => r.id === state.dailyLife?.routineId
      );
      if (activeRoutine) {
        const rd = activeRoutine.annualDeltas;
        if (rd.credits && rd.credits > 0) assetIncome += rd.credits;
        if (rd.credits && rd.credits < 0) assetUpkeep += Math.abs(rd.credits);
        if (rd.morale) assetMorale += rd.morale;
        if (rd.health || rd.intellect || rd.charisma) {
          applyYearScaled(
            {
              health: rd.health,
              intellect: rd.intellect,
              charisma: rd.charisma,
            },
            1
          );
        }
        if (rd.forceIfSensitive && state.forceSensitive) {
          applyYearScaled({ forceLevel: rd.forceIfSensitive }, 1);
        }
      }
    }
    const spouseIncome = getSpouseHouseholdIncome(state);
    if (spouseIncome > 0) {
      assetIncome += spouseIncome;
    }
    const dipTradeIncome = state.galacticState?.diplomaticTradeIncome ?? 0;
    if (dipTradeIncome > 0) {
      assetIncome += dipTradeIncome;
    }
  }

  // Active Injury tracking & severe health wound check
  let nextActiveInjury = state.activeInjury ?? null;
  if (nextActiveInjury && !nextPrison) {
    health = clamp(health - 2, 1, 100);
  } else if (!nextActiveInjury && !nextPrison && isNowAdult && health <= 28 && rng() < 0.25) {
    nextActiveInjury = createInjuryForCharacter({ ...state, currentYear: nextYear }, rng);
    pushLog(
      'warning',
      `Medical Alert: ${nextActiveInjury.name}`,
      `${nextActiveInjury.description} Visit the Med-Bay in the Life tab for Bacta Tank Therapy or a Cybernetic Prosthetic.`
    );
  }

  // Galactic Exchange annual price step & dividend payout (reactive to wars, sieges, pacts & decrees)
  const warEcon = getWarAndDiplomacyEconomyModifiers(state);
  const nextMarketPrices: Record<string, number> = { ...(state.marketPrices ?? {}) };
  const portfolio = state.portfolio ?? {};
  for (const sec of catalog.life.galacticMarket ?? []) {
    const prevPrice = nextMarketPrices[sec.id] ?? sec.basePrice;
    const sectorLower = (sec.sector ?? '').toLowerCase();
    const isDefenseStock = /defense|military|shipyard|weapons|arms|imperial|naval/.test(sectorLower);
    const isCommerceStock = /bank|trade|commerce|finance|transport|medical|media/.test(sectorLower);
    const targetBase = isDefenseStock
      ? Math.round(sec.basePrice * warEcon.defenseStockMultiplier)
      : isCommerceStock
        ? Math.round(sec.basePrice * warEcon.commerceStockMultiplier)
        : sec.basePrice;
    const drift = (rng() * 2 - 0.94) * sec.volatility;
    const meanRev = ((targetBase - prevPrice) / Math.max(1, targetBase)) * 0.18;
    const updatedPrice = Math.max(
      Math.round(sec.basePrice * 0.25),
      Math.round(prevPrice * (1 + drift + meanRev))
    );
    nextMarketPrices[sec.id] = updatedPrice;
    const holding = portfolio[sec.id];
    if (holding && holding.shares > 0 && !nextPrison) {
      assetIncome += Math.round(holding.shares * updatedPrice * sec.dividendYield);
    }
  }

  // Active Education progression & graduation
  let nextActiveEducation: ActiveEducationState | null = state.activeEducation ?? null;
  let nextCompletedEducationIds = [...(state.completedEducationIds ?? [])];
  if (nextActiveEducation && !nextPrison) {
    const remaining = nextActiveEducation.yearsRemaining - 1;
    if (remaining <= 0) {
      const prog = (catalog.life.educationPrograms ?? []).find(
        (p) => p.id === nextActiveEducation?.programId
      );
      if (prog && !nextCompletedEducationIds.includes(prog.id)) {
        nextCompletedEducationIds.push(prog.id);
        applyYearScaled(
          {
            ...prog.statBonus,
            morale: prog.statBonus.morale ?? 8,
          },
          1
        );
        pushLog(
          'milestone',
          `Graduated: ${prog.name}`,
          `You completed ${prog.name}! Career salary permanently boosted by +${prog.salaryBonusPct}%.`
        );
      }
      nextActiveEducation = null;
    } else {
      nextActiveEducation = { ...nextActiveEducation, yearsRemaining: remaining };
    }
  }
  const procStep = stepProceduralGalacticYear(state, catalog, nextYear, nextAge, rng);
  for (const disp of procStep.dispatchEntries) {
    chronicle.unshift(disp);
  }
  const crewBonus = getCrewPassiveBonuses(state);
  const strongholdEco = nextPrison
    ? { income: 0, upkeep: 0, healthRegen: 0, moraleRegen: 0, heatReduction: 0 }
    : getStrongholdAnnualEconomy(state);
  const venueDroidEco = nextPrison
    ? { venueIncome: 0, droidIncome: 0, creatureUpkeep: 0, venueHeatDelta: 0 }
    : getAnnualVenueAndDroidEconomy(state, catalog);
  const systems27Eco = nextPrison
    ? { sponsorshipIncome: 0, hyperlaneRoyalties: 0, fleetUpkeep: 0, fleetPatrolIncome: 0 }
    : getAnnualSystems2To7Economy(state);
  assetUpkeep +=
    strongholdEco.upkeep +
    venueDroidEco.creatureUpkeep +
    systems27Eco.fleetUpkeep +
    (nextPrison ? 0 : procStep.decreeUpkeep);
  assetIncome +=
    strongholdEco.income +
    venueDroidEco.venueIncome +
    venueDroidEco.droidIncome +
    systems27Eco.sponsorshipIncome +
    systems27Eco.hyperlaneRoyalties +
    systems27Eco.fleetPatrolIncome;
  if (venueDroidEco.venueHeatDelta > 0) {
    galacticHeat = clamp(galacticHeat + venueDroidEco.venueHeatDelta, 0, 100);
  }
  if (!nextPrison && procStep.annualHeatDelta !== 0) {
    galacticHeat = clamp(galacticHeat + procStep.annualHeatDelta, 0, 100);
  }
  if (!nextPrison && procStep.annualCorruptionDelta !== 0) {
    politicalCorruption = clamp(politicalCorruption + procStep.annualCorruptionDelta, 0, 100);
  }
  if (!nextPrison && senateLawFx.annualHeatDelta !== 0) {
    galacticHeat = clamp(galacticHeat + senateLawFx.annualHeatDelta, 0, 100);
  }
  const pensionEarned = nextPrison ? 0 : getAnnualPensionTotal(state);
  const senateStipend = nextPrison
    ? 0
    : (state.senateChamberState?.annualSenateStipendBonus ?? 0) +
      senateLawFx.annualStipendDelta +
      getAnnualTreatyDividendTotal(state) +
      getAnnualOfficeStipend(state);
  const charterFx = nextPrison ? null : computeBandCharterAnnualEffects(state);
  const charterStipend =
    charterFx && charterFx.annualStipendBonusPct > 0 && salaryEarned > 0
      ? Math.round((salaryEarned * charterFx.annualStipendBonusPct) / 100)
      : 0;
  if (charterFx && charterFx.annualHeatDelta !== 0) {
    galacticHeat = clamp(galacticHeat + charterFx.annualHeatDelta, 0, 100);
  }
  if (charterFx && charterFx.annualRepDelta !== 0) {
    nextRep[nextFactionId] = clamp((nextRep[nextFactionId] ?? 0) + charterFx.annualRepDelta, -100, 100);
  }
  const supremacyPerks = nextPrison ? null : getSupremacyThronePerks(state, catalog);
  const supremacyStipend = supremacyPerks?.isActive ? supremacyPerks.annualStipendCredits : 0;
  const milestoneStipend =
    (nextPrison ? 0 : getMilestoneAnnualStipendTotal(state)) +
    (nextPrison ? 0 : procStep.decreeRevenue) +
    senateStipend +
    supremacyStipend +
    charterStipend;
  const tycoonEco = nextPrison ? { annualDividend: 0, annualCloutYield: 0, taxReliefPct: 0, annualMorale: 0 } : getTycoonAnnualEconomy(state);
  if (!nextPrison && tycoonEco.annualDividend > 0) {
    assetIncome += tycoonEco.annualDividend;
  }
  const { taxAndInterest, net:netCredits } = settleYear(
    state, credits, Boolean(nextPrison), salaryEarned, senateLawFx.taxCostPct - tycoonEco.taxReliefPct,
    pensionEarned + milestoneStipend, assetIncome + crewBonus.annualCargoIncome,
    baseLivingCost, assetUpkeep + crewBonus.annualUpkeep
  );
  credits += netCredits;

  const debtTick = processAnnualDebtAndCollectors(
    { ...state, credits, chronicle },
    nextYear,
    nextAge,
    Boolean(nextPrison),
    taxAndInterest,
    rng
  );
  if (debtTick.creditsDelta !== 0) {
    credits += debtTick.creditsDelta;
  }
  if (debtTick.healthDelta !== 0) {
    health = clamp(health + debtTick.healthDelta, 1, 100);
  }
  if (debtTick.moraleDelta !== 0) {
    morale = clamp(morale + debtTick.moraleDelta, 0, 100);
  }
  if (debtTick.heatDelta !== 0) {
    galacticHeat = clamp(galacticHeat + debtTick.heatDelta, 0, 100);
  }
  for (const dlog of debtTick.logs) {
    chronicle.unshift(dlog);
  }

  if (credits < 0) {
    morale = clamp(morale - 6, 0, 100);
  } else if (!nextPrison) {
    const retirementMorale = state.retirement ? 2 : 0;
    morale = clamp(morale + Math.min(4, Math.floor(assetMorale / 2)) + retirementMorale, 0, 100);
  }

  // Passive Force power + Career Milestone unique gear + Ship Crew + Stronghold + natural annual rest regeneration
  if (!nextPrison) {
    const naturalRestRegen =
      health >= 30 && !nextActiveInjury && nextAge < state.lifespanMin - 15 ? 4 : 0;
    const fpHealthRegen =
      naturalRestRegen +
      (state.forceSensitive ? getForcePowerPassiveBonusTotal(state, catalog, 'health_regen') : 0) +
      getMilestonePassiveBonusTotal(state, 'health_regen') +
      crewBonus.healthRegen +
      strongholdEco.healthRegen;
    const fpMoraleRegen =
      (state.forceSensitive ? getForcePowerPassiveBonusTotal(state, catalog, 'morale_regen') : 0) +
      getMilestonePassiveBonusTotal(state, 'morale_regen') +
      strongholdEco.moraleRegen;
    if (fpHealthRegen > 0) health = clamp(health + fpHealthRegen, 1, 100);
    if (fpMoraleRegen + senateLawFx.moraleAnnualDelta !== 0) {
      morale = clamp(morale + fpMoraleRegen + senateLawFx.moraleAnnualDelta, 0, 100);
    }
    const totalHeatMitigation = crewBonus.annualHeatMitigation + strongholdEco.heatReduction;
    if (totalHeatMitigation > 0 && galacticHeat > 0) {
      galacticHeat = Math.max(0, galacticHeat - totalHeatMitigation);
    }
    if (state.forceSensitive && (state.learnedForcePowerIds ?? []).includes('fp_battle_meditation')) {
      nextRep[nextFactionId] = clamp((nextRep[nextFactionId] ?? 0) + 5, -100, 100);
    }
  }

  let alive = true;
  let causeOfDeath: string | null = null;

  // Job annual growth & occupational hazard checks (mitigated by Force combat survival & starship rating)
  if (activeJob) {
    nextYearsInJob += 1;
    if (careerHistory.length > 0) {
      const last = careerHistory[careerHistory.length - 1];
      if (last && last.jobId === activeJob.id && last.endYear === null) {
        careerHistory[careerHistory.length - 1] = {
          ...last,
          yearsServed: last.yearsServed + 1,
        };
      }
    }

    applyYearScaled(
      {
        intellect: activeJob.annualStatGrowth.intellect ?? 0,
        combat: activeJob.annualStatGrowth.combat ?? 0,
        charisma: activeJob.annualStatGrowth.charisma ?? 0,
        forceLevel:
          state.forceSensitive && activeJob.annualStatGrowth.forceLevel
            ? activeJob.annualStatGrowth.forceLevel + (currentPlanet?.force_nexus ? 2 : 0)
            : 0,
      },
      1
    );
    if (activeJob.annualStatGrowth.factionRep) {
      nextRep[activeJob.faction] = clamp(
        (nextRep[activeJob.faction] ?? 0) + activeJob.annualStatGrowth.factionRep,
        -100,
        100
      );
    }

    if (!matchedTransition) {
      // Political corruption & ethics scandal audit when holding political office
      if (isPoliticalJob(activeJob) && politicalCorruption > 0) {
        const scandalProb = (politicalCorruption / 100) * 0.45;
        if (rng() < scandalProb) {
          politicalPromotionBoost = 0;
          criminalRecord += 1;
          if (politicalCorruption >= 60) {
            nextRep[activeJob.faction] = clamp((nextRep[activeJob.faction] ?? 0) - 30, -100, 100);
            morale = clamp(morale - 18, 0, 100);
            careerHistory = closeCurrentCareerEntry(careerHistory, nextYear);
            nextJobId = null;
            nextYearsInJob = 0;
            const facility = catalog.prisonsByEra[nextEraId] ?? {
              facilityName: 'Sector Maximum Security Detention',
              rulingFactionId: activeJob.faction,
              securityLevel: 75,
              flavorText: 'Ray-shielded detention cells deep in the sector core.',
            };
            nextPrison = {
              facilityName: facility.facilityName,
              rulingFactionId: facility.rulingFactionId,
              yearsRemaining: 2,
              totalSentence: 2,
              securityLevel: facility.securityLevel,
              crimeReason: 'Galactic Corruption & Corporate Bribery Indictment',
              escapeAttempts: 0,
            };
            politicalCorruption = Math.max(0, Math.round(politicalCorruption * 0.5));
            pushLog(
              'warning',
              `Corruption Indictment — Expelled & Jailed`,
              `Ethics investigators exposed your off-ledger corporate bribes across the HoloNet! You were expelled from ${activeJob.title} and sentenced to 2 years in ${facility.facilityName}.`
            );
          } else {
            const fine = Math.min(Math.max(0, credits), 4500);
            credits -= fine;
            nextRep[activeJob.faction] = clamp((nextRep[activeJob.faction] ?? 0) - 20, -100, 100);
            morale = clamp(morale - 12, 0, 100);
            politicalCorruption = Math.max(0, politicalCorruption - 15);
            pushLog(
              'warning',
              `HoloNet Ethics Scandal — Formal Censure`,
              `Auditors flagged suspicious corporate donations tied to your office. Paid ${fine.toLocaleString()} credits in ethics fines and lost 20 faction standing.`
            );
          }
        } else {
          politicalCorruption = Math.max(0, politicalCorruption - 3);
        }
      } else if (politicalCorruption > 0) {
        politicalCorruption = Math.max(0, politicalCorruption - 4);
      }

      const personalStatMitigation =
        combat * 0.0035 +
        intellect * 0.0015 +
        (state.forceSensitive ? forceLevel * 0.0025 : 0);
      const survivalBonus =
        personalStatMitigation +
        (getForcePowerPassiveBonusTotal(state, catalog, 'combat_survival') +
          getMilestonePassiveBonusTotal(state, 'combat_survival')) /
          100 +
        bestShipCombat * 0.001;
      const eventRiskShift = getActiveEventRiskLevelDelta(baseCycleState);
      const eventRiskMultiplier = clamp(1 + eventRiskShift * 0.25, 0.55, 1.75);
      const difficultyRiskMult =
        state.sandboxRules?.difficulty === 'casual'
          ? 0.55
          : state.sandboxRules?.difficulty === 'survival'
            ? 2.2
            : 1;
      const fatalityChance = Math.max(
        0.0004,
        activeJob.riskLevel.annualFatalityChance *
          0.28 *
          eventRiskMultiplier *
          difficultyRiskMult *
          (1 - Math.min(0.82, survivalBonus))
      );
      const injuryChance = Math.max(
        0.005,
        activeJob.riskLevel.annualInjuryChance *
          0.65 *
          eventRiskMultiplier *
          difficultyRiskMult *
          (1 - Math.min(0.65, survivalBonus))
      );

      if (rng() < fatalityChance) {
        const rescueHealthThreshold =
          state.sandboxRules?.difficulty === 'survival' ? 65 : nextAge < 56 ? 15 : 38;
        if (health >= rescueHealthThreshold) {
          // Second-chance survival: healthy characters survive a lethal career roll with a severe wound instead of instant death
          const severeWound = 16 + Math.floor(rng() * 8);
          health = Math.max(22, health - severeWound);
          pushLog(
            'warning',
            `Narrow Escape in the Line of Duty — ${activeJob.title}`,
            `You survived a near-fatal ambush on assignment (-${severeWound} Health). Emergency med-evac stabilized your vitals.`
          );
        } else {
          alive = false;
          health = 0;
          causeOfDeath = `Killed in the line of duty serving as ${activeJob.title} (${formatGalacticYear(nextYear)}).`;
          pushLog('death', `Fallen in Service`, causeOfDeath);
        }
      } else if (rng() < injuryChance) {
        const wound = 5 + Math.floor(rng() * 8);
        health = clamp(health - wound, 1, 100);
        pushLog(
          'warning',
          `Duty Injury — ${activeJob.title}`,
          `Sustained combat or operational wounds on assignment (-${wound} Health). Consider a bacta tank recovery session.`
        );
      }
    }
  }

  // Natural annual physical recovery for young & prime-age citizens (prevents minor wounds from snowballing into early death)
  if (alive && !matchedTransition && !nextPrison && nextAge < 60 && health >= 25 && health < 86) {
    const activeIllnessCount = state.deepLife?.activeIllnesses?.length ?? 0;
    const naturalRecovery = activeIllnessCount === 0 ? 6 : 3;
    health = clamp(health + naturalRecovery, 1, 86);
  }

  // Lore-accurate premature death & natural aging checks (skipped during fixed era crisis pause)
  if (alive && !matchedTransition) {
    const wartimeEras = ['mandalorian_wars', 'clone_wars', 'age_of_rebellion', 'rise_of_first_order'];
    const isWartime = wartimeEras.includes(nextEraId);
    const prematureRisk = accidentRisk(state,health,isWartime);

    if (rng() < prematureRisk) {
      const canSurviveNearMiss =
        state.sandboxRules?.difficulty !== 'survival' &&
        state.sandboxRules?.challenge == null &&
        nextAge < 58 &&
        health >= 28;
      if (canSurviveNearMiss) {
        const injuryHit = 12 + Math.floor(rng() * 8);
        health = clamp(health - injuryHit, 30, 100);
        morale = clamp(morale - 6, 0, 100);
        pushLog(
          'warning',
          'Narrow Escape from Disaster',
          `A sudden hazard on ${state.homeworld} nearly turned fatal, but emergency bacta med-droids stabilized you in time (−${injuryHit} Health).`
        );
      } else {
        alive = false;
        health = 0;
        const prematureCauses =
          nextAge < 16
            ? [
                `Succumbed to an Outer Rim Krytos-strain fever on ${state.homeworld} at age ${nextAge}.`,
                `Caught in stray orbital skirmish debris during a turbulent year on ${state.homeworld}.`,
              ]
            : isWartime
              ? [
                  `Perished in an unexpected starport orbital bombardment during wartime (${formatGalacticYear(nextYear)}).`,
                  `Lost when a commercial shuttle's hyperdrive ruptured mid-jump along the Rim (${formatGalacticYear(nextYear)}).`,
                ]
              : [
                  `Killed in a high-speed swoop canyon collision on ${state.homeworld} (${formatGalacticYear(nextYear)}).`,
                  `Succumbed suddenly to untreated Blue Shadow toxin exposure in the lower levels (${formatGalacticYear(nextYear)}).`,
                ];
        causeOfDeath = prematureCauses[Math.floor(rng() * prematureCauses.length)] ?? prematureCauses[0];
        pushLog('death', 'Untimely Passing', causeOfDeath);
      }
    }
  }

  if (alive && !state.sandboxRules?.noAgeLimit && nextAge >= state.lifespanMin - 15) {
    const diff = state.sandboxRules?.difficulty;
    const baseAgeDecay = nextAge >= state.lifespanMin ? 6 : 2;
    const ageDecay =
      diff === 'casual'
        ? Math.max(1, baseAgeDecay - 1)
        : diff === 'survival'
          ? baseAgeDecay + 2
          : baseAgeDecay;
    const naturalMult = diff === 'casual' ? 0.7 : diff === 'survival' ? 1.45 : 1;
    health = clamp(health - ageDecay, 0, 100);
    if (health <= 0 || nextAge >= state.lifespanMax) {
      alive = false;
      causeOfDeath = `Passed peacefully at age ${nextAge} in ${formatGalacticYear(nextYear)}, leaving behind a lasting galactic legacy.`;
      pushLog('death', 'Into the Force', causeOfDeath);
    } else if (nextAge >= state.lifespanMin) {
      const span = Math.max(1, state.lifespanMax - state.lifespanMin);
      const naturalChance = ((nextAge - state.lifespanMin) / span) * 0.38 * naturalMult;
      if (rng() < naturalChance) {
        alive = false;
        health = 0;
        causeOfDeath = `Passed peacefully of old age at ${nextAge} in ${formatGalacticYear(nextYear)}.`;
        pushLog('death', 'Into the Force', causeOfDeath);
      }
    }
  }

  // Galactic Heat annual patrol / bounty-hunter crackdown or natural cooldown
  if (alive && !matchedTransition && !nextPrison && galacticHeat > 0) {
    if (galacticHeat >= 70) {
      const crackdownProb = ((galacticHeat - 55) / 100) * 0.65;
      if (rng() < crackdownProb) {
        if (galacticHeat >= 85) {
          const facility = catalog.prisonsByEra[nextEraId] ?? {
            facilityName: 'Sector Maximum Security Detention',
            rulingFactionId: nextFactionId,
            securityLevel: 75,
            flavorText: 'Ray-shielded detention cells deep in the sector core.',
          };
          nextPrison = {
            facilityName: facility.facilityName,
            rulingFactionId: facility.rulingFactionId,
            yearsRemaining: 2,
            totalSentence: 2,
            securityLevel: facility.securityLevel,
            crimeReason: 'Galactic Bounty Warrant & High Sector Heat',
            escapeAttempts: 0,
          };
          careerHistory = closeCurrentCareerEntry(careerHistory, nextYear);
          nextJobId = null;
          nextYearsInJob = 0;
          galacticHeat = Math.max(0, galacticHeat - 40);
          criminalRecord += 1;
          morale = clamp(morale - 15, 0, 100);
          pushLog(
            'warning',
            `Sector Warrant Executed — Detained`,
            `Your Galactic Heat reached critical levels. Sector patrol & bounty trackers cornered you at the starport and committed you to ${facility.facilityName} for 2 years.`
          );
        } else {
          const fine = Math.min(Math.max(0, credits), 2500);
          credits -= fine;
          galacticHeat = Math.max(0, galacticHeat - 22);
          morale = clamp(morale - 8, 0, 100);
          pushLog(
            'warning',
            `Bounty Hunter Shakedown — Paid Off`,
            `With Galactic Heat flaring across the sector, you paid ${fine.toLocaleString()} credits in emergency port bribes to slip past customs checkpoints.`
          );
        }
      } else {
        galacticHeat = Math.max(0, galacticHeat - 5);
      }
    } else {
      galacticHeat = Math.max(0, galacticHeat - 5);
    }
  }

  // Age up living children, parents, and any relationship tracking an explicit age
  const agedRelationships: RelationshipRecord[] = state.relationships.map((rel) => {
    if (rel.alive === false) {
      return rel;
    }
    if (typeof rel.age === 'number') {
      const nextRelAge = rel.age + 1;
      const isParentOrGuardian = rel.role === 'Parent' || rel.role === 'Guardian';
      if (isParentOrGuardian && alive) {
        const parentSpeciesSpan =
          era.speciesPool.find((s) => s.id === (rel.speciesId ?? state.speciesId))?.lifespanMax ??
          state.lifespanMax ??
          88;
        const pastElderlyThreshold = nextRelAge >= Math.max(76, parentSpeciesSpan - 4);
        const oldAgePassChance =
          nextRelAge >= parentSpeciesSpan + 8 ? 1 : pastElderlyThreshold ? 0.24 : 0;
        if (oldAgePassChance > 0 && rng() < oldAgePassChance) {
          const keepsakeCredits =
            rel.affinity >= 55
              ? rel.careerTier === 'elite'
                ? 1400
                : rel.careerTier === 'established'
                  ? 750
                  : 350
              : 0;
          if (keepsakeCredits > 0) {
            credits += keepsakeCredits;
          }
          chronicle.unshift({
            id: makeLogId('parent_pass', nextYear, nextAge, chronicle.length + 1),
            year: nextYear,
            age: nextAge,
            type: 'life',
            title: `${rel.relationTitle ?? rel.role} ${rel.name} Passed Away`,
            body: `${rel.name}${
              rel.occupation ? ` (${rel.occupation})` : ''
            } passed peacefully of old age at Age ${nextRelAge} in ${formatGalacticYear(
              nextYear
            )}.${
              keepsakeCredits > 0
                ? ` You inherited a family keepsake worth ${keepsakeCredits.toLocaleString()} credits.`
                : ''
            }`,
          });
          return {
            ...rel,
            age: nextRelAge,
            alive: false,
            deceasedYear: nextYear,
            causeOfDeath: 'Passed peacefully of old age',
          };
        }
      }
      return { ...rel, age: nextRelAge };
    }
    if (isChildRelationship(rel)) {
      return { ...rel, isChild: true, age: 1 };
    }
    return rel;
  });

  // Persistent Rivals & Bounty Contracts pressure + spontaneous spawn
  let nextRivals = [...(state.rivals ?? [])];
  if (alive && !matchedTransition && !nextPrison && nextAge >= ADULT_AGE) {
    const pressure = resolveAnnualRivalPressure(
      nextRivals,
      { ...state, currentYear: nextYear, age: nextAge, credits, prison: nextPrison },
      rng
    );
    nextRivals = pressure.rivals;
    if (pressure.healthDelta !== 0) health = clamp(health + pressure.healthDelta, 1, 100);
    if (pressure.moraleDelta !== 0) morale = clamp(morale + pressure.moraleDelta, 0, 100);
    if (pressure.creditsDelta !== 0) credits = Math.max(0, credits + pressure.creditsDelta);
    if (pressure.repDelta !== 0) {
      nextRep[nextFactionId] = clamp((nextRep[nextFactionId] ?? 0) + pressure.repDelta, -100, 100);
    }
    for (const rlog of pressure.logEntries) {
      chronicle.unshift(rlog);
    }
    const spawnRes = maybeSpawnAnnualRival(
      {
        ...state,
        currentYear: nextYear,
        age: nextAge,
        alive,
        prison: nextPrison,
        galactic_heat: galacticHeat,
        politicalCorruption,
        rivals: nextRivals,
      },
      catalog,
      rng
    );
    if (spawnRes.newRival) {
      nextRivals = [spawnRes.newRival, ...nextRivals];
    }
    if (spawnRes.logEntry) {
      chronicle.unshift(spawnRes.logEntry);
    }
  }

  const nextMentorship = !nextPrison && alive ? stepAnnualMentorship(state) : ensureMentorshipState(state);

  let nextActiveSieges = state.activeSieges ?? [];
  let finalGalacticState = procStep.galacticState;
  if (alive && !matchedTransition && !nextPrison && nextAge >= ADULT_AGE) {
    const siegeStep = stepAnnualSectorSieges(
      { ...state, eraId: nextEraId, currentYear: nextYear, galacticState: finalGalacticState },
      catalog,
      nextYear,
      nextAge,
      rng
    );
    nextActiveSieges = siegeStep.activeSieges;
    finalGalacticState = {
      ...finalGalacticState,
      planetControlOverrides: siegeStep.planetControlOverrides,
    };
    for (const slog of siegeStep.logEntries) {
      chronicle.unshift(slog);
    }
  }

  let nextGalaxyReaction = state.lastGalaxyReaction ?? null;
  if (alive && !matchedTransition && !nextPrison && supremacyPerks?.isActive) {
    const annualReaction = evaluateSupremacyGalaxyReaction(
      { ...state, eraId: nextEraId, currentYear: nextYear, galacticState: finalGalacticState },
      catalog,
      'annual',
      nextYear,
      rng
    );
    if (annualReaction) {
      nextGalaxyReaction = annualReaction;
      credits = Math.max(0, credits + annualReaction.tributeDelta);
      finalGalacticState = {
        ...finalGalacticState,
        galacticStability: clamp(
          finalGalacticState.galacticStability + annualReaction.stabilityDelta,
          0,
          100
        ),
      };
      pushLog(
        'faction',
        `Galaxy Reaction: ${annualReaction.headline}`,
        annualReaction.summary
      );
    }
  }

  if (alive && !matchedTransition && !nextPrison) {
    const crisisStep = stepAnnualGalacticCrises(
      {
        ...state,
        eraId: nextEraId,
        currentYear: nextYear,
        factionId: nextFactionId,
        galacticState: finalGalacticState,
      },
      catalog,
      nextYear,
      nextAge,
      rng
    );
    finalGalacticState = crisisStep.galacticState;
    if (nextAge >= ADULT_AGE) {
      for (const clog of crisisStep.logEntries) {
        chronicle.unshift(clog);
      }
    }
  }

  // Annual live era conditions (war drafts, Jedi Purge surveillance) & due personal decision ripples
  const eraPressureTick = alive
    ? evaluateAnnualEraPressure(
        { ...state, eraId: nextEraId, credits, galactic_heat: galacticHeat, prison: nextPrison, chronicle },
        nextYear,
        nextAge,
        catalog,
        rng
      )
    : { creditsDelta: 0, moraleDelta: 0, heatDelta: 0, repDelta: {}, logs: [] };
  if (eraPressureTick.creditsDelta !== 0) credits += eraPressureTick.creditsDelta;
  if (eraPressureTick.moraleDelta !== 0) morale = clamp(morale + eraPressureTick.moraleDelta, 0, 100);
  if (eraPressureTick.heatDelta !== 0) galacticHeat = clamp(galacticHeat + eraPressureTick.heatDelta, 0, 100);
  for (const plog of eraPressureTick.logs) chronicle.unshift(plog);

  const rippleTick = alive
    ? resolveDueDecisionRipples({ ...state, chronicle }, nextYear, nextAge)
    : {
        nextRipples: sanitizeDecisionRipples(state.decisionRipples),
        creditsDelta: 0,
        moraleDelta: 0,
        healthDelta: 0,
        heatDelta: 0,
        statBonuses: { intellect: 0, combat: 0, charisma: 0 },
        repDeltas: {},
        logs: [],
      };
  if (rippleTick.creditsDelta !== 0) credits += rippleTick.creditsDelta;
  if (rippleTick.moraleDelta !== 0) morale = clamp(morale + rippleTick.moraleDelta, 0, 100);
  if (rippleTick.healthDelta !== 0) health = clamp(health + rippleTick.healthDelta, 1, 100);
  if (rippleTick.heatDelta !== 0) galacticHeat = clamp(galacticHeat + rippleTick.heatDelta, 0, 100);
  if (rippleTick.statBonuses.intellect) intellect = clamp(intellect + rippleTick.statBonuses.intellect, 0, 100);
  if (rippleTick.statBonuses.combat) combat = clamp(combat + rippleTick.statBonuses.combat, 0, 100);
  if (rippleTick.statBonuses.charisma) charisma = clamp(charisma + rippleTick.statBonuses.charisma, 0, 100);
  for (const [rfid, rdelta] of Object.entries(rippleTick.repDeltas)) {
    nextRep[rfid] = clamp((nextRep[rfid] ?? 0) + rdelta, -100, 100);
  }
  for (const rlog of rippleTick.logs) chronicle.unshift(rlog);

  let nextState: CharacterState = {
    ...state,
    eraId: nextEraId,
    currentYear: nextYear,
    age: nextAge,
    activeTempEvent,
    alive,
    causeOfDeath,
    factionId: nextFactionId,
    factionRep: nextRep,
    stats: { health, morale, intellect, combat, charisma },
    statProgress,
    credits,
    peakCredits: Math.max(state.peakCredits, credits),
    forceLevel,
    currentJobId: nextJobId,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory,
    relationships: agedRelationships,
    actionsRemaining: calculateYearlyApCapacity(
      {
        age: nextAge,
        highestRankTier: state.highestRankTier,
        currentJobId: nextJobId,
      },
      catalog
    ),
    maxActionsPerYear: calculateYearlyApCapacity(
      {
        age: nextAge,
        highestRankTier: state.highestRankTier,
        currentJobId: nextJobId,
      },
      catalog
    ),
    annualApLedger: createEmptyAnnualApLedger(),
    triggeredMilestones,
    pendingTransitionId: matchedTransition && alive ? matchedTransition.id : null,
    pendingEventId: null,
    pendingProceduralEvent: null,
    prison: nextPrison,
    criminalRecord,
    politicalCorruption,
    politicalPromotionBoost,
    galactic_heat: galacticHeat,
    activities_this_year: {},
    annualStatGains: {},
    ownedPets: nextPets,
    marketPrices: nextMarketPrices,
    activeEducation: nextActiveEducation,
    completedEducationIds: nextCompletedEducationIds,
    galacticState: finalGalacticState,
    lastGalaxyReaction: nextGalaxyReaction,
    rivals: nextRivals,
    mentorship: nextMentorship,
    activeSieges: nextActiveSieges,
    activeInjury: nextActiveInjury,
    youthTrackId: isNowAdult ? null : (state.youthTrackId ?? null),
    spouseCareer: getSpouseCareerInfo({ ...state, relationships: agedRelationships }),
    mythicActionsUsedThisYear: [],
    sovereigntyActionsUsedThisYear: [],
    militaryCombat: state.militaryCombat
      ? {
          ...ensureMilitaryCombatState(state.militaryCombat),
          deploymentsUsedThisYear: 0,
        }
      : undefined,
    customDroids: (state.customDroids ?? []).map((d) => ({
      ...d,
      memoryYearsIntact: d.memoryYearsIntact + 1,
    })),
    debtState: debtTick.debtState,
    decisionRipples: rippleTick.nextRipples,
    chronicle: chronicle.slice(0, 120),
  };

  if (alive && !nextPrison) {
    nextState = tickForcePathYear(nextState, catalog, rng);
    if (nextState.forceSensitive && senateLawFx.inquisitorScrutinyDelta !== 0) {
      const fp = ensureForcePathState(nextState);
      nextState = {
        ...nextState,
        forcePathState: {
          ...fp,
          inquisitorScrutiny: clamp(
            fp.inquisitorScrutiny + senateLawFx.inquisitorScrutinyDelta,
            0,
            100
          ),
        },
      };
    }
    nextState = tickCommandHierarchyYear(nextState, catalog);
  }
  let districtAndInsurance=0;
  if (alive) {
    const senateLawTick = tickActiveSenateLawsOnAgeUp(nextState, nextYear, nextAge);
    if (senateLawTick.expiredChronicleEntries.length > 0) {
      nextState = {
        ...nextState,
        senateChamberState: senateLawTick.senateChamberState,
        chronicle: [
          ...senateLawTick.expiredChronicleEntries,
          ...nextState.chronicle,
        ].slice(0, 120),
      };
    }
    nextState = tickSystems2To7Year(nextState, catalog, rng);
    nextState = tickFrontierYear(nextState, netCredits, catalog);
    nextState = advanceUnderworldRoutesOnAgeUp(nextState, catalog, rng);
    nextState = advanceCanonDivergencesOnAgeUp(nextState);
    nextState = advanceReactiveDivergenceOnAgeUp(nextState, catalog);
    const summitTick = tickDiplomaticSummitsOnAgeUp(nextState, nextYear, nextAge);
    if (summitTick.diplomaticSummitState) {
      nextState = {
        ...nextState,
        diplomaticSummitState: summitTick.diplomaticSummitState,
        chronicle:
          summitTick.expiredChronicleEntries.length > 0
            ? [...summitTick.expiredChronicleEntries, ...nextState.chronicle].slice(0, 120)
            : nextState.chronicle,
      };
    }
    nextState = advanceLegacyInstitutionOnAgeUp(nextState);
    districtAndInsurance=districtBill(nextState);
    nextState = advanceEverydayExpandedOnAgeUp(nextState, rng);
    nextState = advanceLivingCompanionsOnAgeUp(nextState);
    nextState = tickLivingGalaxyOverhaulYear(nextState, catalog, rng);
    nextState = tickAnnualRealEstate(nextState, rng);
    nextState = tickAnnualShipOperations(nextState);
    nextState = tickAnnualRacketsAndCantina(nextState, rng);
    nextState = tickAnnualWorldStory(nextState, catalog).state;
    const premium=getAnnualInsurancePremiumTotal(nextState);
    if(nextState.credits>=premium) districtAndInsurance+=premium;
    nextState = tickAnnualDeepLife(nextState, rng);
    nextState = tickDynastyRolesOnAgeUp(nextState);
    if (nextAge <= 16) {
      nextState = applyAnnualYouthFocusGrowth(nextState, nextAge);
    }
    if (nextAge === ADULT_AGE && state.age < ADULT_AGE) {
      const grad = graduateYouthToAdulthood(nextState, nextAge);
      nextState = grad.state;
      if (grad.milestoneEntry) {
        nextState = {
          ...nextState,
          chronicle: [
            {
              id: makeLogId('youth_grad', nextYear, nextAge, nextState.chronicle.length + 1),
              year: nextYear,
              age: nextAge,
              type: 'milestone' as const,
              title: grad.milestoneEntry.title,
              body: grad.milestoneEntry.text,
            },
            ...nextState.chronicle,
          ].slice(0, 120),
        };
      }
    }
    nextState = tickElectionsOnAgeUp(nextState, catalog, rng);
  }
  if (!nextState.alive) {
    nextState = tryConsumeBloodOathShield(nextState);
  }

  nextState.holoNetNews = stepTurnHoloNetNews(state, nextState, catalog, rng);
  nextState = tickLivingGalaxy5Year(state, nextState, catalog, rng);

  // Evaluate newly earned BitLife-style Life Ribbons
  const ribbonCheck = evaluateLifeRibbons(nextState, catalog);
  nextState.unlockedRibbonIds = ribbonCheck.unlockedRibbonIds;
  if (ribbonCheck.newlyUnlocked.length > 0) {
    nextState.chronicle = [
      ...ribbonCheck.newlyUnlocked.map((r, i) => ({
        id: makeLogId(`rib_${i}`, nextYear, nextAge, nextState.chronicle.length + 1 + i),
        year: nextYear,
        age: nextAge,
        type: 'milestone' as const,
        title: `Life Ribbon Earned: ${r.name}`,
        body: r.description,
      })),
      ...nextState.chronicle,
    ].slice(0, 120);
  }

  // Randomly select an era- and faction-matched event from events.json at the end of every age-up cycle
  // to affect credits, promotion eligibility, risk level, stats, and current job salary.
  const beforeDispatch=nextState.credits;
  if (alive) {
    nextState = handleAgeUpEraEvent(nextState, {
      rng,
      eraId: nextEraId,
      factionId: nextState.factionId,
      events: AGE_UP_ERA_EVENTS as unknown as EraCycleTempEventDef[],
    }) as CharacterState;
  }

  const dispatchCredits=nextState.credits-beforeDispatch;
  // Yearly Galactic Expansion maintenance: cool down safe-house cover, prune consumed rumors, track visited planet
  if (alive && nextState.expansionState) {
    const exp = nextState.expansionState;
    const nextVisited =
      nextState.currentPlanetId && !exp.visitedPlanetIds.includes(nextState.currentPlanetId)
        ? [...exp.visitedPlanetIds, nextState.currentPlanetId]
        : exp.visitedPlanetIds;
    nextState = {
      ...nextState,
      expansionState: {
        ...exp,
        crew: exp.crew.map((member) =>
          member.interactedThisYear ? { ...member, interactedThisYear: false } : member
        ),
        strongholdSafeHouseActive: false,
        activeRumors: exp.activeRumors.filter((r) => !r.consumed),
        visitedPlanetIds: nextVisited,
      },
    };
  }

  const finishBudget = (end: CharacterState) => {
    end = advanceAffairs(end, catalog);
    end = advanceBeacon(advanceHome(advanceGalaxy(state, end, catalog)));
    end = expireOverdueBuybacksOnAgeUp(end, nextYear);
    end = tickSenateCoalitionMeasuresOnAgeUp(end, nextYear);
    end = applyEraPrologueCarryoversOnAgeUp(end, nextYear);
    end = syncLegacyScenarioBadges(end, catalog);
    end = dockYear(end);
    end = personalYear(state, tickWorkplaceYear(end, catalog));
    const expected = getAnnualEconomyBreakdown(state,catalog,true).net;
    const shipped = state.winds?.manifest && end.winds?.completed === state.winds.completed+1;
    const shipment = shipped ? end.winds!.net - state.winds!.net + state.winds!.manifest!.cost : 0;
    return enforceAttributeHardCaps({...announceTies(followUp(end)), lastBudget: {
      year:nextYear, expected, recurring:netCredits-districtAndInsurance, events:dispatchCredits+eraPressureTick.creditsDelta+rippleTick.creditsDelta, actual:end.credits-state.credits, shipment,
    }});
  };

  // If a major galactic transition fired, pause the turn for the Red/Gold Galactic Alert modal
  if (matchedTransition && alive) {
    return finishBudget(advanceLegends(advanceFarshore(advanceWinds(state, advanceMail(evolveWorld(state, nextState, catalog)), catalog))));
  }

  // STEP 3: Grow Living Cast organically & trigger guaranteed/high-drama/weighted events
  if (alive && !nextPrison) {
    nextState = tickLivingCastYear(nextState, catalog, rng);

    if (shouldTriggerAge4JediSeekerEvent(nextState, catalog)) {
      const seekerEvent = buildAge4JediSeekerEvent(nextState, catalog);
      if (seekerEvent) {
        registerProceduralJobsAndEvents([], [seekerEvent]);
        nextState.pendingEventId = seekerEvent.id;
        nextState.pendingProceduralEvent = seekerEvent;
      }
    } else if (procStep.triggeredAnnualCrisisEventId) {
      nextState.pendingEventId = procStep.triggeredAnnualCrisisEventId;
      nextState.pendingProceduralEvent =
        getRegisteredProceduralEvent(procStep.triggeredAnnualCrisisEventId) ?? null;
    } else {
      const turningPoint = evaluateAutomatedDivergenceTurningPointEvent(nextState, catalog);
      if (turningPoint) {
        registerProceduralJobsAndEvents([], [turningPoint.event]);
        nextState = {
          ...turningPoint.stateWithCooldown,
          pendingEventId: turningPoint.event.id,
          pendingProceduralEvent: turningPoint.event,
        };
      } else {
        // Unstarved priority lane for personal drama: Betrayals, Proxy Raids, Career Popups, Romance/Family & Wildcards
        let personalPulseEv = null;
        if (nextAge >= 18) {
          personalPulseEv =
            evaluateTycoonRivalEvent(nextState, rng) ??
            evaluateNpcBetrayalEvent(nextState, rng) ??
            evaluateOrganicCareerEvent(nextState, catalog, rng) ??
            evaluateRomanticFamilyPulseEvent(nextState, catalog, rng) ??
            (rng() < 0.18 ? evaluateWildcardLifeEvent(nextState, catalog, rng) : null);
        }

        if (personalPulseEv) {
          registerProceduralJobsAndEvents([], [personalPulseEv]);
          nextState.pendingEventId = personalPulseEv.id;
          nextState.pendingProceduralEvent = personalPulseEv;
        } else {
          const eventChance = (nextAge < 4 ? 0.3 : RANDOM_EVENT_CHANCE) * (state.sandboxRules?.frequency ?? 1);
          if (rng() < eventChance) {
            const picked = selectWeightedEvent(nextState, catalog, rng);
            if (picked) {
              nextState.lifeLine = rememberDraw(nextState, picked.id);
              nextState.pendingEventId = picked.id;
              nextState.pendingProceduralEvent = getRegisteredProceduralEvent(picked.id) ?? null;
            }
          }
        }
      }
    }
  }

  // Major Saga Expansion annual tick (turf dividends, veteran med-bay healing, Grey Force balance, Year-End Digest)
  nextState = tickSagaExpansionYear(state, nextState, catalog);

  // 5-Pillar Emergent Story Engine annual tick (Storyteller pacing, Countdown Clocks, Delayed Ripples, NPC Schemes, QBN Storylets)
  if (alive && !nextPrison) {
    const seStep = tickStoryEngineYear(nextState, catalog, rng);
    nextState = seStep.state;
    if (
      seStep.emergentEvent &&
      !nextState.pendingEventId &&
      !nextState.pendingTransitionId &&
      nextAge >= 4
    ) {
      registerProceduralJobsAndEvents([], [seStep.emergentEvent]);
      nextState = {
        ...nextState,
        pendingEventId: seStep.emergentEvent.id,
        pendingProceduralEvent: seStep.emergentEvent,
      };
    }
    // Reactive domestic, defection fallout, Dark Side plea, and growing-child milestone events
    if (!nextState.pendingEventId && !nextState.pendingTransitionId && nextAge >= 12) {
      const reactiveEvent = evaluateReactiveConsequenceEvent(nextState, catalog, rng);
      if (reactiveEvent) {
        registerProceduralJobsAndEvents([], [reactiveEvent]);
        nextState = {
          ...nextState,
          pendingEventId: reactiveEvent.id,
          pendingProceduralEvent: reactiveEvent,
        };
      }
    }
    const canRunLivingArc =
      !nextState.pendingTransitionId &&
      nextAge >= 10 &&
      !procStep.triggeredAnnualCrisisEventId &&
      (!nextState.pendingEventId || (!nextState.pendingProceduralEvent && rng() < 0.45));
    if (canRunLivingArc) {
      const livingArcEvent = evaluateLivingArcEvent(nextState, catalog, rng);
      if (livingArcEvent) {
        registerProceduralJobsAndEvents([], [livingArcEvent]);
        nextState = {
          ...nextState,
          pendingEventId: livingArcEvent.id,
          pendingProceduralEvent: livingArcEvent,
        };
      }
    }
    // Variable-ratio Lucky Break / High-Stakes windfall events with pity timer
    nextState = tickMomentumYear(nextState);
    nextState = tickTycoonEmpireYear(nextState);
    nextState = tickNpcAutonomyYear(nextState, rng);
    if (!nextState.pendingEventId && !nextState.pendingTransitionId && nextAge >= 16) {
      const luckyEv = evaluateLuckyBreakEvent(nextState, catalog, rng);
      if (luckyEv) {
        registerProceduralJobsAndEvents([], [luckyEv]);
        nextState = {
          ...nextState,
          pendingEventId: luckyEv.id,
          pendingProceduralEvent: luckyEv,
        };
      }
    }
    // Zero Dead Childhood Years: ages 5-17 receive crisp Star Wars childhood/teen beats whenever a year would be empty
    if (!nextState.pendingEventId && !nextState.pendingTransitionId && nextAge >= 5 && nextAge <= 17 && rng() < 0.94) {
      const childPulse = evaluateChildhoodPulseEvent(nextState, catalog, rng);
      if (childPulse) {
        registerProceduralJobsAndEvents([], [childPulse]);
        nextState = {
          ...nextState,
          pendingEventId: childPulse.id,
          pendingProceduralEvent: childPulse,
        };
      }
    }
    if (!nextState.pendingEventId && !nextState.pendingTransitionId && nextAge >= 16) {
      const aftermathEvent = evaluateDivergenceAftermathEvent(nextState, catalog, rng);
      if (aftermathEvent) {
        registerProceduralJobsAndEvents([], [aftermathEvent]);
        nextState = {
          ...nextState,
          pendingEventId: aftermathEvent.id,
          pendingProceduralEvent: aftermathEvent,
          divergenceEngine: nextState.divergenceEngine
            ? {
                ...nextState.divergenceEngine,
                lastAftermathYear: nextYear,
                aftermathCount: (nextState.divergenceEngine.aftermathCount ?? 0) + 1,
              }
            : undefined,
        };
      } else {
        const retaliation = evaluateNemesisRetaliationEvent(nextState, catalog, rng);
        if (retaliation) {
          registerProceduralJobsAndEvents([], [retaliation.event]);
          nextState = {
            ...retaliation.state,
            pendingEventId: retaliation.event.id,
            pendingProceduralEvent: retaliation.event,
          };
        }
      }
    }
    // Interlocking Chronicle Systems annual tick (Annual Fate Dice, Sawtooth Galactic Director, Relief Years, Fleet Logistics)
    nextState = tickChronicleSystemsOnAgeUp(nextState, catalog, rng);
    if (charterFx && charterFx.annualStabilityDelta !== 0) {
      nextState = {
        ...nextState,
        sovereignAgenda: applyRegimeStabilityBoost(
          nextState,
          catalog,
          charterFx.annualStabilityDelta
        ),
      };
    }
  }

  // Run automatic Age-Up Promotion Check after stats, tenure, and era/faction event resolve
  if (alive && !nextPrison) {
    nextState = applyAgeUpPromotionCheck(nextState, catalog) as CharacterState;
  } else {
    nextState = {
      ...nextState,
      pendingPromotionOffer: null,
    };
  }

  nextState = advanceLegends(advanceFarshore(advanceWinds(state, advanceMail(evolveWorld(state, applySandboxRules(nextState), catalog)), catalog)));

  // Crystallize Ancestral Force Echo & archive completed lives into Galactic Hall of Legends
  if (state.alive && !nextState.alive) {
    nextState = crystallizeAncestralEchoOnDeath(nextState, catalog);
    recordCharacterToHallOfLegends(nextState, catalog, getLegacyScore(nextState, catalog));
  }

  return finishBudget(nextState);
}
