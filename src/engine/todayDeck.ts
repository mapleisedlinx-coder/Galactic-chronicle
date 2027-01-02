import {activeAssetBuybacks,assetBuybackQuote} from './recoveryArcs';
import {activeFreightManifest} from './freightManifest';
import {youthDrillReady} from './youthEngine';
import { startPromotionGoal,readPromotionGoal,goalAppointmentMatches,currentPromotionAppointment } from './promotionGoal';
import { checkPromotionEligibility } from './simulation/promotions';
import { actualCareerStation } from './careerNetwork';
import { getJobById } from './catalogIndex';
import { catalogForCharacter } from './governance/registry';
import { hasPendingRoutineDecision } from './lifeAvailability';
import { horizonPriority } from './horizonAtlas';
import { frontPriority } from './frontlines';
import { housePriority } from './bloodlines';
import { nextJourney, cardsFor } from './odyssey';
import { routes } from './wayfinder';
import type { PrimaryTabId } from './navigation';
import { ADULT_AGE, formatGalacticYear } from './enginePrimitives';
import { getActiveEraPrologue, getPendingEraPrologueCarryovers } from './eraPrologues';
import { getAvailableExpansionPacks } from './expansionPacks';
import { getForceChildEraPrompt } from './dynastyPactsAndMilestones';
import { getRelevantActiveCrises } from './galacticCrises';
import { getUnresolvedNpcMemories } from './npcMemory';
import { schoolOptions } from './fieldNotes';
import { alertFarshore } from './farshore';
import { boardAlert } from './companies';
import { computeBusinessEmpireSnapshot, getBusinessGovernmentContractPreview } from './businessEmpire';
import { due as hasDueLetter } from './letters';
import { getLivingGalaxy5DashboardBrief } from './livingGalaxy/legacy';
import type { CharacterState, GameCatalog, TodayGoalId } from './types';

export type TodayCardTier = 'danger' | 'decision' | 'story' | 'goal' | 'routine';

export interface TodayCardTarget {
  tab: PrimaryTabId;
  routeKey?: string;
  subTab?: string;
  scrollToId?: string;
}

// Story cards and Life priorities use the same destinations as Find and pinned shortcuts.
function destination(key: string): TodayCardTarget {
  const route = routes.find(([id]) => id === key);
  if (!route || route[3] === 'menu') throw new Error('Unknown game destination ' + key);
  return { routeKey: key, tab: route[3], subTab: route[4], scrollToId: route[6] };
}

export interface TodayPriorityCard {
  id: string;
  tier: TodayCardTier;
  tierLabel: string;
  title: string;
  detail: string;
  meta: string;
  ctaLabel: string;
  target: TodayCardTarget;
}

export interface TodayGoalOption {
  id: TodayGoalId;
  label: string;
  shortDesc: string;
  target: TodayCardTarget;
}

export const TODAY_GOAL_OPTIONS: readonly TodayGoalOption[] = [
  {
    id: 'earn_promotion',
    label: 'Earn Next Promotion',
    shortDesc: 'Earn the next appointment through actual duty and service',
    target: destination('role'),
  },
  {
    id: 'build_reserve',
    label: 'Build 10,000 cr Reserve',
    shortDesc: 'Grow savings through career, freight, or trade',
    target: destination('winds'),
  },
  {
    id: 'own_starship',
    label: 'Acquire a Starship',
    shortDesc: 'Buy a personal vessel to unlock hyperspace travel',
    target: destination('ships'),
  },
  {
    id: 'hone_skills',
    label: 'Hone Core Attributes',
    shortDesc: 'Train intellect, combat, charisma, or the Force',
    target: destination('daily'),
  },
  {
    id: 'family_legacy',
    label: 'Grow Family & Dynasty',
    shortDesc: 'Court allies, seal a marriage pact, or mentor an heir',
    target: destination('people'),
  },
  {
    id: 'galactic_influence',
    label: 'Shape Galactic Politics',
    shortDesc: 'Sponsor Senate coalition laws or intervene in crises',
    target: destination('factions'),
  },
] as const;

export function getTodayGoalOption(goalId: TodayGoalId | null | undefined): TodayGoalOption | null {
  if (!goalId) return null;
  return TODAY_GOAL_OPTIONS.find((g) => g.id === goalId) ?? null;
}

export function goalDestination(state: CharacterState, option: TodayGoalOption) {
  return option.id === 'earn_promotion' && !state.currentJobId
    ? destination('jobs')
    : option.target;
}

export function setPinnedTodayGoal(
  state: CharacterState,
  goalId: TodayGoalId | null
): CharacterState {
  return {
    ...state,
    pinnedTodayGoalId: goalId,
    promotionGoal:goalId==='earn_promotion'?startPromotionGoal(state):undefined,
  };
}

export function evaluatePinnedGoalProgress(
  state: CharacterState,
  goalId: TodayGoalId,
  catalog: GameCatalog
): { progressText: string; detail: string; completed: boolean; status?:'seek-post'|'working'|'ready'|'complete'|'reselect'|'unavailable'; gaps?:string[] } {
  switch (goalId) {
    case 'earn_promotion': {
      const c=catalogForCharacter(catalog,state);
      const job=getJobById(c,state.currentJobId);
      const goal=readPromotionGoal(state.promotionGoal,state);
      if(goal?.completed){const receipt=goal.completed;return {progressText:'Promotion earned',detail:`Promoted to ${state.careerHistory[receipt.to.index].title} in ${formatGalacticYear(receipt.year)}. Re-pin to work toward the next appointment.`,completed:true,status:'complete'};}
      if(!job)return {progressText:'Unassigned · Browse careers',detail:'Take a lawful entry-level post in Career, then earn its next appointment.',completed:false,status:'seek-post'};
      if(goal&&!goalAppointmentMatches(goal,state))return {progressText:'Appointment changed',detail:'The pinned appointment ended or changed. Re-pin to pursue advancement in your current career.',completed:false,status:'reselect'};
      const appointment=currentPromotionAppointment(state);
      if(!appointment||(state.age>=18&&!actualCareerStation(state,c)))return {progressText:`Tier ${job.rankTier} · Appointment unverified`,detail:'A documented current appointment is required to assess readiness.',completed:false,status:'unavailable'};
      if(hasPendingRoutineDecision(state)||state.pendingProceduralEvent||state.prison||!state.alive||(state.fleetCommand?.activeBattle&&state.fleetCommand.activeBattle.phase<=3))return {progressText:`Tier ${job.rankTier} · Decision pending`,detail:'Resolve the current decision before advancing this appointment.',completed:false,status:'working',gaps:['Resolve the current decision']};
      const eligibility=checkPromotionEligibility(state,c);
      if(!eligibility.nextJob)return {progressText:`Tier ${job.rankTier} · No linked advancement`,detail:'This appointment has no lawful linked promotion in the current catalog. Choose another goal or explore a new career.',completed:false,status:'unavailable'};
      const gaps=eligibility.reasons.slice(0,4);
      return {progressText:eligibility.eligible?`Ready for ${eligibility.nextJob.title}`:`Tier ${job.rankTier} · ${state.promotionMerit??0}/100 merit`,detail:eligibility.eligible?'All current promotion requirements are met. Choose the actual promotion in Career to complete this goal.':`Next appointment: ${eligibility.nextJob.title}. ${gaps[0]??'Complete the required work and service.'}`,completed:false,status:eligibility.eligible?'ready':'working',gaps};
    }
    case 'build_reserve': {
      const target = 10_000;
      const pct = Math.min(100, Math.round((Math.max(0, state.credits) / target) * 100));
      return {
        progressText: `${state.credits.toLocaleString()} / ${target.toLocaleString()} cr (${pct}%)`,
        detail:
          state.credits >= target
            ? 'Reserve target reached. Consider a starship, property, or war bonds.'
            : 'Build disposable credits via salary, Trade Winds freight, or market trades.',
        completed: state.credits >= target,
      };
    }
    case 'own_starship': {
      const count = state.ownedStarshipIds?.length ?? 0;
      return {
        progressText: count > 0 ? `${count} ship${count === 1 ? '' : 's'} in hangar` : '0 ships owned',
        detail:
          count > 0
            ? 'Hangar active. Upgrade hardware in Gear or plot jumps in Galaxy > Map.'
            : 'Save credits and visit Assets → Gear to acquire your first vessel.',
        completed: count > 0,
      };
    }
    case 'hone_skills': {
      const top = Math.max(
        state.stats?.intellect ?? 0,
        state.stats?.combat ?? 0,
        state.stats?.charisma ?? 0,
        state.forceSensitive ? state.forceLevel ?? 0 : 0
      );
      return {
        progressText: `Peak stat ${top}/100`,
        detail:
          state.age < ADULT_AGE
            ? 'Use school drills, youth clubs, and capers to build lasting aptitude.'
            : 'Train attributes in Daily Life or Force & Gear to unlock higher tiers.',
        completed: top >= 75,
      };
    }
    case 'family_legacy': {
      const livingRels = (state.relationships ?? []).filter((r) => r.alive !== false).length;
      const hasPact = Boolean(state.activeMarriagePact);
      return {
        progressText: `${livingRels} living ${livingRels === 1 ? 'tie' : 'ties'}${hasPact ? ' · House Pact' : ''}`,
        detail: hasPact
          ? `House alliance active with ${state.activeMarriagePact?.spouseName}. Mentor heirs for succession.`
          : 'Strengthen bonds, court a partner, or seal a House Marriage Pact in Family.',
        completed: hasPact && livingRels >= 3,
      };
    }
    case 'galactic_influence': {
      const rep = state.factionRep?.[state.factionId] ?? 0;
      const activeLaws = (state.senateCoalitionMeasures ?? []).filter(
        (m) => m.expiresYear > state.currentYear
      ).length;
      return {
        progressText: `${rep >= 0 ? `+${rep}` : rep} Rep · ${activeLaws} coalition law${activeLaws === 1 ? '' : 's'}`,
        detail: 'Sponsor Senate coalition measures or intervene in active sector crises.',
        completed: rep >= 50 || activeLaws >= 1,
      };
    }
  }
}

/**
 * Builds a bounded, scannable Today priority deck of 4 to 6 cards ordered by:
 * 1. Immediate Danger (injury, court-martial, asset lien, prison, high heat)
 * 2. Due Decisions & Era Prologues (Order 66 / Endor / Vong / Starkiller, letters, alerts)
 * 3. Active Storylines (crises, Bacta Line, Last Light, expansion dispatches, recurring ties)
 * 4. Pinned Goal (always included in the top 6 when set)
 * 5. Smart Routine Fillers (youth/adult/prison-aware so Today stays 4–6 cards cleanly)
 */
export function buildTodayPriorityDeck(
  state: CharacterState,
  catalog: GameCatalog,
  maxCards = 6
): { cards: TodayPriorityCard[]; overflowCount: number } {
  const cap = Math.max(4, Math.min(6, maxCards));
  if (!state.alive) {
    return {
      cards: [
        {
          id: 'today_deceased_legacy',
          tier: 'decision',
          tierLabel: 'Succession',
          title: 'Chronicle Concluded',
          detail: 'Review your family milestones or pass the torch to a living heir in the Dynasty Vault.',
          meta: `Age ${state.age} · ${formatGalacticYear(state.currentYear)}`,
          ctaLabel: 'Open People',
          target: { tab: 'self', subTab: 'family' },
        },
      ],
      overflowCount: 0,
    };
  }

  const dangerCards: TodayPriorityCard[] = [];
  const decisionCards: TodayPriorityCard[] = [];
  const storyCards: TodayPriorityCard[] = [];
  const routineCards: TodayPriorityCard[] = [];

  // 1. IMMEDIATE DANGER
  if (state.prison) {
    dangerCards.push({
      id: 'today_prison',
      tier: 'danger',
      tierLabel: 'Detained',
      title: `Incarcerated · ${state.prison.facilityName}`,
      detail: `${state.prison.yearsRemaining} yr${state.prison.yearsRemaining === 1 ? '' : 's'} remaining on your sentence. Survive, appeal, or plan an escape.`,
      meta: `${state.prison.yearsRemaining}y left`,
      ctaLabel: 'Open Cell',
      target: destination('cell'),
    });
    // Detained characters can still follow the outside world and review their records.
    return {
      cards: [
        ...dangerCards,
        {
          id: 'today_record', tier: 'routine', tierLabel: 'Records',
          title: 'Review your life history', detail: 'Read the events leading to your detention.',
          meta: 'Age ' + state.age, ctaLabel: 'Open history', target: destination('log'),
        },
        {
          id: 'today_news', tier: 'routine', tierLabel: 'HoloNet',
          title: 'News from outside', detail: 'Check the latest dispatches while you serve your sentence.',
          meta: formatGalacticYear(state.currentYear), ctaLabel: 'Read news', target: destination('dispatch'),
        },
        {
          id: 'today_map', tier: 'routine', tierLabel: 'Galaxy',
          title: 'Study the star map', detail: 'Explore the worlds you can visit after release.',
          meta: catalog.planets.length + ' worlds', ctaLabel: 'Open atlas', target: destination('atlas'),
        },
      ],
      overflowCount: 0,
    };
  }

  if (state.activeInjury) {
    dangerCards.push({
      id: 'today_injury',
      tier: 'danger',
      tierLabel: 'Medical Alert',
      title: `Untreated Injury · ${state.activeInjury.name}`,
      detail: 'Visit the orbital med-bay for bacta immersion to clear this acute warning into a healed scar.',
      meta: `HP ${state.stats.health}/100`,
      ctaLabel: 'Med-Bay',
      target: destination('bacta'),
    });
  } else if (state.stats.health < 75) {
    dangerCards.push({
      id: 'today_low_health',
      tier: 'danger',
      tierLabel: 'Low Health',
      title: `Low health (${state.stats.health}/100)`,
      detail: 'Schedule clinic care or rest before advancing the year to avoid complications.',
      meta: `${state.credits.toLocaleString()} cr available`,
      ctaLabel: 'Treat Health',
      target: destination('bacta'),
    });
  }

  if (state.pendingCourtMartial) {
    dangerCards.push({
      id: 'today_court_martial',
      tier: 'danger',
      tierLabel: 'Tribunal',
      title: `Court-Martial Pending · ${state.pendingCourtMartial.currentJobTitle}`,
      detail: `Charge: ${state.pendingCourtMartial.charge}. File a personal defense or retain counsel before sentence executes.`,
      meta: `${state.pendingCourtMartial.penaltyCredits.toLocaleString()} cr fine`,
      ctaLabel: 'Appeal',
      target: destination('tribunal'),
    });
  }

  const activeLiens=activeAssetBuybacks(state);
  if (activeLiens.length > 0) {
    const lien=activeLiens[0],q=assetBuybackQuote(state,lien.id);
    dangerCards.push({
      id: 'today_buyback',
      tier: 'danger',
      tierLabel: 'Foreclosure Lien',
      title: `Lien on ${lien.assetName}`,
      detail: `${lien.lenderName} placed a foreclosure lien. Pay by ${formatGalacticYear(lien.deadlineYear)} to keep title.${q.lock?' '+q.lock:''}`,
      meta: `${lien.buybackPrice.toLocaleString()} cr due`,
      ctaLabel:q.lock?'Review lien':'Redeem',
      target: destination('recovery'),
    });
  }

  if ((state.galactic_heat ?? 0) >= 65) {
    dangerCards.push({
      id: 'today_high_heat',
      tier: 'danger',
      tierLabel: 'Wanted',
      title: `High Galactic Heat (${state.galactic_heat}/100)`,
      detail: 'Sector patrols are closing in. Lay low or adopt an Outer Rim alias to clear local warrants.',
      meta: state.outerRimAlias?.active ? `Alias: ${state.outerRimAlias.aliasName}` : 'Sweep risk',
      ctaLabel: 'Cool Heat',
      target: { tab: 'assets', subTab: 'wealth' },
    });
  }

  // 2. DUE DECISIONS & ERA PROLOGUES
  const activePrologue = getActiveEraPrologue(state, catalog);
  if (activePrologue) {
    decisionCards.push({
      id: `today_prologue_${activePrologue.prologue.id}`,
      tier: 'decision',
      tierLabel: 'Era Prologue',
      title: activePrologue.prologue.title,
      detail: activePrologue.tailoredBriefing,
      meta: `${activePrologue.careerLensLabel.replace(/ Lens$/, '')} · 1 AP`,
      ctaLabel: 'Decide Below',
      target: { tab: 'self', subTab: 'year', scrollToId: 'era-prologue-card' },
    });
  }

  const front = frontPriority(state);
  if (front) decisionCards.push({
    id:'today_frontlines', tier:'decision', tierLabel:'Frontlines',
    title:front.title, detail:front.detail, meta:'Operation Meridian',
    ctaLabel:'Review orders', target:destination('frontlines'),
  });
  const estate = housePriority(state);
  if (estate) decisionCards.push({
    id: 'today_bloodlines',
    tier: 'decision',
    tierLabel: 'House ' + state.bloodlines!.name,
    title: estate.title,
    detail: estate.detail,
    meta: '1 AP · Family estate',
    ctaLabel: 'Review deed',
    target: destination('bloodlines'),
  });

  const lg5Brief = state.livingGalaxy5 ? getLivingGalaxy5DashboardBrief(state, catalog) : null;
  if (lg5Brief?.activeBeat) {
    decisionCards.push({
      id: `today_lg5_${lg5Brief.activeBeat.stage}`,
      tier: 'decision',
      tierLabel: 'Living Galaxy',
      title: lg5Brief.activeBeat.title,
      detail: lg5Brief.activeBeat.whyTriggered,
      meta: `${lg5Brief.activeBeat.planetName} · ${lg5Brief.roleLensLabel.replace(/ Lens$/, '')}`,
      ctaLabel: 'Open Decision',
      target: destination('living-galaxy'),
    });
  } else if (
    lg5Brief?.currentCondition &&
    lg5Brief.currentCondition.kind !== 'stable' &&
    lg5Brief.currentCondition.severity === 'high'
  ) {
    const cond = lg5Brief.currentCondition;
    const pct = Math.round((cond.priceMultiplier - 1) * 100);
    storyCards.push({
      id: `today_lg5_cond_${cond.kind}`,
      tier: 'story',
      tierLabel: 'World Shift',
      title: `${cond.label} on ${cond.planetName}`,
      detail: cond.summary,
      meta: `${pct >= 0 ? `+${pct}%` : `${pct}%`} prices · ${cond.rulingFactionName}`,
      ctaLabel: 'Inspect World',
      target: destination('living-galaxy'),
    });
  }

  const pendingCarryovers = getPendingEraPrologueCarryovers(state);
  if (!activePrologue && pendingCarryovers.length > 0) {
    const nextCarry = pendingCarryovers[0];
    storyCards.push({
      id: `today_carryover_${nextCarry.prologueId}`,
      tier: 'story',
      tierLabel: 'Queued Carryover',
      title: `${nextCarry.title} Ripples`,
      detail: `Your decision ("${nextCarry.choiceLabel}") takes effect in ${formatGalacticYear(nextCarry.carryoverYear)}.`,
      meta: `Triggers ${formatGalacticYear(nextCarry.carryoverYear)}`,
      ctaLabel: 'History',
      target: { tab: 'chronicle', subTab: 'feed', scrollToId: 'chronicle-log' },
    });
  }

  const journey = state.odyssey?.length && state.age >= 16 && !state.prison && nextJourney(state);
  if (journey) {
    const stop = journey.stops[cardsFor(state.odyssey, journey).length];
    const world = catalog.planets.find(p => p.id === stop.id);
    if (world) storyCards.push({
      id: 'today_odyssey',
      tier: 'story',
      tierLabel: 'Odyssey',
      title: journey.title + ' · ' + world.name,
      detail: stop.title,
      meta: state.odyssey!.length + '/9 postcards',
      ctaLabel: 'Open journal',
      target: destination('odyssey'),
    });
  }
  const site = horizonPriority(state);
  if (site) decisionCards.push({
    id:'today_horizons', tier:'decision', tierLabel:'Horizons',
    title:site.title, detail:site.detail, meta:'Local discovery · 1 AP',
    ctaLabel:'Return to the site', target:destination('horizons'),
  });
  const cargo = activeFreightManifest(state,catalog);
  if (cargo) {
    decisionCards.push({
      id: 'today_delivery',
      tier: 'decision',
      tierLabel: 'Cargo in transit',
      title: cargo.item,
      detail: 'Check the delivery and review your route in Trade Winds.',
      meta: 'Freight',
      ctaLabel: 'Track delivery',
      target: destination('winds'),
    });
  }

  const forceChildPending = (state.relationships ?? [])
    .filter((r) => r.alive !== false && (r.isChild || /child|son|daughter|heir/i.test(r.role ?? '')))
    .map((child) => getForceChildEraPrompt(state, child, catalog))
    .find((p) => p && !p.existingDecision);
  if (forceChildPending) {
    decisionCards.push({
      id: `today_force_child_${forceChildPending.childId}`,
      tier: 'decision',
      tierLabel: 'Family Choice',
      title: `Force Guidance for ${forceChildPending.childName}`,
      detail: `${forceChildPending.eraContextLabel}. Your child expressed a clear preference.`,
      meta: `Age ${forceChildPending.childAge}`,
      ctaLabel: 'Choose path',
      target: destination('people'),
    });
  }

  if (hasDueLetter(state)) {
    decisionCards.push({
      id: 'today_due_letter',
      tier: 'decision',
      tierLabel: 'Correspondence',
      title: 'Unanswered Holo-Letter Due',
      detail: 'A contact expects your reply before the year closes.',
      meta: 'Reply due',
      ctaLabel: 'Read Mail',
      target: destination('letters'),
    });
  }

  const apprenticeships = schoolOptions(state, catalog);
  if (apprenticeships.length > 0) {
    decisionCards.push({
      id: 'today_apprenticeship',
      tier: 'decision',
      tierLabel: 'Youth Track',
      title: 'Choose an Apprenticeship (Ages 12–15)',
      detail: 'Earn a mentor reference that grants +10 merit in your first matching Tier 1–2 career.',
      meta: `${apprenticeships.length} tracks open`,
      ctaLabel: 'Pick Track',
      target: { tab: 'self', subTab: 'living', scrollToId: 'life-youth-study' },
    });
  }

  const pending = state.affairs;
  if (pending && !state.prison && state.alive) {
    const danger = pending.witness !== undefined;
    const t = pending.seat;
    if (danger || (t && !t.order)) decisionCards.push({
      id:'today_affairs', tier:'decision', tierLabel:danger ? 'Shadows' : 'Ascendancy',
      title:danger ? 'Your informant is exposed' : t!.remaining ? t!.name+' needs a budget vote' : 'Polls close this year',
      detail:danger ? 'Choose safe passage, testimony or betrayal. Silence costs your source and every lead.' :
        t!.remaining ? 'Choose a policy before the year ends or lose 8 public trust.' : 'Count the votes or concede to '+t!.rival+'.',
      meta:'Before next year', ctaLabel:danger ? 'Reach source' : 'Open council',
      target:destination(danger ? 'shadows' : 'ascendancy'),
    });
  }

  const holdingNotice = boardAlert(state);
  if (holdingNotice) decisionCards.push({
    id: 'today_holding_decision', tier: 'decision', tierLabel: 'Enterprise',
    title: 'A holding requires a decision', detail: holdingNotice, meta: 'Before next year',
    ctaLabel: 'Open Company HQ', target: destination('board'),
  });
  if (state.businessEmpire && state.age >= 16 && !state.prison) {
    const company = computeBusinessEmpireSnapshot(state, catalog);
    const tender = getBusinessGovernmentContractPreview(state, catalog);
    if (company.marketAdjustmentPct <= -10 || tender.canFulfill) {
      storyCards.push({
        id: 'today_company',
        tier: 'story',
        tierLabel: 'Your Company',
        title: company.marketAdjustmentPct <= -10 ? 'Branch markets under pressure' : 'Government tender available',
        detail: company.marketAdjustmentPct <= -10
          ? `Regional conditions reduce your company's revenue by ${-company.marketAdjustmentPct}%. Forecast dividend: ${company.annualDividend.toLocaleString()} cr.`
          : `${tender.agencyName} offers ${tender.payout.toLocaleString()} cr net for one annual action.`,
        meta: 'This year · optional',
        ctaLabel: 'Open Company HQ',
        target: destination('board'),
      });
    }
  }

  if (alertFarshore(state)) {
    decisionCards.push({
      id: 'today_farshore',
      tier: 'decision',
      tierLabel: 'Frontier',
      title: 'Farshore Outpost Alert',
      detail: 'Your frontier sector settlement requires oversight.',
      meta: 'Outpost item',
      ctaLabel: 'Inspect Map',
      target: destination('farshore'),
    });
  }

  // 3. ACTIVE STORYLINES & CRISES
  const relevantCrises = state.age >= ADULT_AGE ? getRelevantActiveCrises(state) : [];
  if (relevantCrises.length > 0) {
    const lead = relevantCrises[0];
    storyCards.push({
      id: `today_crisis_${lead.id}`,
      tier: 'story',
      tierLabel: 'Galactic Crisis',
      title: lead.title,
      detail: `Yr ${lead.yearsElapsed + 1}/${lead.totalYears} · ${lead.escalation}% escalation across ${lead.worldsAtStake.map((w) => w.planetName).join(', ')}.`,
      meta: `${lead.escalation}% escalation`,
      ctaLabel: 'Intervene',
      target: destination('crises'),
    });
  }

  const expansionCards = getAvailableExpansionPacks(state, catalog);
  if (expansionCards.length > 0) {
    const leadPack = expansionCards[0];
    storyCards.push({
      id: `today_expansion_${leadPack.pack.id}`,
      tier: 'story',
      tierLabel: 'Sector Dispatch',
      title: leadPack.pack.title,
      detail: leadPack.step.prompt,
      meta: `Beat ${leadPack.stepIndex + 1}/${leadPack.totalSteps} · 1 AP`,
      ctaLabel: 'Open Dispatch',
      target: destination('adventures'),
    });
  }

  const unresolvedTies = getUnresolvedNpcMemories(state);
  if (unresolvedTies.length > 0) {
    const topTie = unresolvedTies[0];
    storyCards.push({
      id: `today_tie_${topTie.id}`,
      tier: 'story',
      tierLabel: 'Personal Tie',
      title: `${topTie.npcName} · ${topTie.role}`,
      detail: topTie.summary,
      meta: `${unresolvedTies.length} active tie${unresolvedTies.length === 1 ? '' : 's'}`,
      ctaLabel: 'View people',
      target: destination('people'),
    });
  }

  // 4. PINNED GOAL (guaranteed slot when configured)
  const pinnedOpt = getTodayGoalOption(state.pinnedTodayGoalId);
  let pinnedCard: TodayPriorityCard | null = null;
  if (pinnedOpt) {
    const progress = evaluatePinnedGoalProgress(state, pinnedOpt.id, catalog);
    pinnedCard = {
      id: `today_goal_${pinnedOpt.id}`,
      tier: 'goal',
      tierLabel: progress.completed ? 'Goal Complete' : 'Pinned Goal',
      title: pinnedOpt.label,
      detail: progress.detail,
      meta: progress.progressText,
      ctaLabel: 'Go Now',
      target: goalDestination(state, pinnedOpt),
    };
  }

  // 5. SMART ROUTINE FALLBACKS (so Today always presents 4 useful cards without empty voids)
  const isYouth = state.age < ADULT_AGE;
  if (isYouth) {
    routineCards.push(
      {
        id: 'today_youth_path',
        tier: 'routine',
        tierLabel: 'Youth Growth',
        title: youthDrillReady(state)?'School Drills & Coming-of-Age':'Growing Up · Optional Activities',
        detail: youthDrillReady(state)?'Complete this year’s youth drill, club activity, or neighborhood caper.':'Explore age-appropriate optional activities when available.',
        meta: `Age ${state.age} / 16`,
        ctaLabel: 'Open Youth',
        target: { tab: 'path' },
      },
      {
        id: 'today_youth_family',
        tier: 'routine',
        tierLabel: 'Household',
        title: 'Spend Time with Family & Friends',
        detail: 'Strengthen early bonds before adulthood opens careers and pacts.',
        meta: `${(state.relationships ?? []).length} ${(state.relationships ?? []).length === 1 ? 'tie' : 'ties'}`,
        ctaLabel: 'Open Family',
        target: destination('people'),
      },
      {
        id: 'today_youth_galaxy',
        tier: 'routine',
        tierLabel: 'Galactic Atlas',
        title: 'Watch the Changing Galaxy',
        detail: 'Inspect active borders, planets, and era milestones on the holomap.',
        meta: formatGalacticYear(state.currentYear),
        ctaLabel: 'Open Map',
        target: destination('atlas'),
      },
      {
        id: 'today_youth_daily',
        tier: 'routine',
        tierLabel: 'Living',
        title: 'Hone Early Talents',
        detail: `You have ${state.actionsRemaining} annual action${state.actionsRemaining === 1 ? '' : 's'} remaining this year.`,
        meta: `${state.actionsRemaining} AP`,
        ctaLabel: 'Open Living',
        target: destination('daily'),
      }
    );
  } else {
    const job = state.currentJobId
      ? catalog.jobs?.find((j) => j.id === state.currentJobId)
      : undefined;
    routineCards.push(
      {
        id: 'today_career_post',
        tier: 'routine',
        tierLabel: 'Career & Duty',
        title: job ? `${job.title} · Duty Ops` : 'Browse Era Careers',
        detail: job
          ? `Build promotion merit (${state.promotionMerit ?? 0}/100) or take a tactical operation.`
          : 'Apply for a faction career or independent trade post for steady income.',
        meta: job ? `Tier ${job.rankTier}` : 'Unemployed',
        ctaLabel: job ? 'My role' : 'Browse careers',
        target: destination(job ? 'role' : 'jobs'),
      },
      {
        id: 'today_economy_trade',
        tier: 'routine',
        tierLabel: 'Credits & Freight',
        title: 'Economy, Freight & Assets',
        detail: 'Run Trade Winds relief freight, check regional markets, or invest reserves.',
        meta: `${state.credits.toLocaleString()} cr`,
        ctaLabel: 'Open Wealth',
        target: destination('winds'),
      },
      {
        id: 'today_senate_galaxy',
        tier: 'routine',
        tierLabel: 'Galaxy & Politics',
        title: 'Borders, Crises & Factions',
        detail: 'Review governing authorities, active border wars, and faction diplomacy.',
        meta: formatGalacticYear(state.currentYear),
        ctaLabel: 'Open Galaxy',
        target: destination('crises'),
      },
      {
        id: 'today_family_circle',
        tier: 'routine',
        tierLabel: 'Household',
        title: 'Relationships & Dynasty',
        detail: 'Court companions, seal a House Marriage Pact, or prepare succession.',
        meta: (() => {
          const count = (state.relationships ?? []).filter((r) => r.alive !== false).length;
          return `${count} ${count === 1 ? 'tie' : 'ties'}`;
        })(),
        ctaLabel: 'Open People',
        target: { tab: 'self', subTab: 'family' },
      }
    );
  }

  // Assemble ordered priority list, guaranteeing Pinned Goal stays inside the top `cap`
  const urgentPool = [...dangerCards, ...decisionCards, ...storyCards];
  const selected: TodayPriorityCard[] = [];
  const reservedForGoal = pinnedCard ? 1 : 0;
  const maxBeforeGoal = Math.max(1, cap - reservedForGoal);

  for (const card of urgentPool) {
    if (selected.length < maxBeforeGoal) {
      selected.push(card);
    }
  }
  if (pinnedCard) {
    selected.push(pinnedCard);
  }

  // Fill up to minimum 4 cards (never exceeding `cap`) with non-duplicating routine cards
  const desiredMin = 4;
  for (const rCard of routineCards) {
    if (selected.length >= desiredMin) break;
    if (selected.some((c) => c.target.tab === rCard.target.tab && c.target.subTab === rCard.target.subTab)) {
      continue;
    }
    selected.push(rCard);
  }

  const totalImportant = urgentPool.length + (pinnedCard ? 1 : 0);
  const overflowCount = Math.max(0, totalImportant - selected.length);

  return {
    cards: selected.slice(0, cap),
    overflowCount,
  };
}
