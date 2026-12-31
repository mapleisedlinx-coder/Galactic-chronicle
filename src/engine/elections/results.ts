import { settleBusinessCareerExit } from '../businessExit';
import { prependChronicle } from '../chronicle/entries';
import { clampRange as clamp } from '../limits';
import { makeMonotonicChronicleId } from '../chronicleIds';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import type {
  CareerHistoryEntry,
  CharacterState,
  ChronicleEntry,
  ElectionOutcomeBreakdown,
  GameCatalog,
  JobData,
  PendingElectionResolution,
} from '../types';
import {
  NON_POLITICAL_CAREER_FACTIONS,
  getElectionCatalog,
  resolveElectionRegimeMode,
  ensureElectionState,
} from './rules';
import type { RngFn } from './rules';
import {
  TIER_EXECUTIVE_SALARY_FLOOR,
  makeElectedOfficeJobId,
  registerElectedOfficeJob,
  getRegisteredElectedOfficeJob,
  roundToNearest500,
  computeElectedOfficeSalaryEquivalent,
  buildJobDataForHeldOffice,
  isPoliticalCatalogJob,
  jobMatchesEra,
} from './office';
import { campaignJurisdictionLock,civicController,civicSeatLock } from './jurisdiction';
import { lifeDecisionBusy } from '../lifeAvailability';
import { campaignAgeLock, getPlankRegimeBonus, requiredElectionCampaignActions, completedElectionCampaignActions } from './campaign';

export function findMatchingPoliticalJobForOffice(
  tierNumber: number,
  unlockedRankTier: number,
  factionId: string,
  eraId: string,
  catalog: GameCatalog
): JobData | null {
  if (NON_POLITICAL_CAREER_FACTIONS.has(factionId)) return null;
  const candidates = catalog.jobs.filter(
    (j) => jobMatchesEra(j, eraId) && j.faction === factionId && isPoliticalCatalogJob(j)
  );
  if (candidates.length === 0) return null;

  const targetTier = unlockedRankTier;
  const scored = candidates
    .map((job) => ({
      job,
      diff: Math.abs(job.rankTier - targetTier),
      inRange: job.rankTier >= Math.max(1, targetTier - 2) && job.rankTier <= targetTier + 2,
    }))
    .filter((item) => item.inRange || tierNumber >= 5)
    .sort((a, b) => a.diff - b.diff || b.job.rankTier - a.job.rankTier);

  return scored[0]?.job ?? null;
}

export function closeCareerEntries(
  history: CareerHistoryEntry[],
  endYear: number
): CareerHistoryEntry[] {
  return history.map((entry) =>
    entry.endYear === null
      ? {
          ...entry,
          endYear,
          yearsServed: Math.max(1, endYear - entry.startYear),
        }
      : entry
  );
}

export function resolveElectionDay(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; won: boolean; resolution: PendingElectionResolution | null } {
  return resolveElectionDayCore(state,catalog,rng,false);
}

/** Internal annual settlement seam: only an actual adjacent annual turn from a
 * decision-free opening state can tally an election alongside a newly due scene.
 * A public/manual resolution continues to reject every pending decision. */
export function resolveScheduledElectionDay(before:CharacterState,state:CharacterState,catalog:GameCatalog,rng:RngFn){
 const prior=before.electionState?.activeCampaign,active=state.electionState?.activeCampaign;
 const route=(s:CharacterState)=>s.timeline?.id??s.id;
 if(!prior||!active||prior.id!==active.id||before.id!==state.id||route(before)!==route(state)||state.currentYear!==before.currentYear+1||state.age!==before.age+1||
  active.electionYear!==state.currentYear||prior.electionYear!==state.currentYear||lifeDecisionBusy(before)||before.pendingProceduralEvent||state.electionState?.pendingResolution)
  return {state,won:false,resolution:null};
 return resolveElectionDayCore(state,catalog,rng,true);
}

function resolveElectionDayCore(state:CharacterState,catalog:GameCatalog,rng:RngFn,annualSettlement:boolean):{state:CharacterState;won:boolean;resolution:PendingElectionResolution|null}{
  const es=ensureElectionState(state),campaign=es.activeCampaign;
  const lock=campaign&&(annualSettlement?civicSeatLock(state,catalog,campaign)||state.currentYear!==campaign.electionYear||!!es.pendingResolution:campaignJurisdictionLock(state,catalog,campaign,'resolution'));
  if (!campaign || !state.alive || state.prison || campaignAgeLock(state, campaign, catalog) || lock) {
    return { state, won: false, resolution: null };
  }

  const ec = getElectionCatalog(catalog);
  const regime = resolveElectionRegimeMode(campaign.factionId, catalog);
  const rep = state.factionRep?.[campaign.factionId] ?? 0;
  const fame = state.celebrity?.fame ?? 0;

  const platformFit = campaign.selectedPlankIds.reduce((sum, pid) => {
    const p = ec.planks.find((item) => item.id === pid);
    return sum + (p ? getPlankRegimeBonus(p, regime.id) : 0);
  }, 0);

  const debateMomentum = campaign.debatesWon * 3;
  const standingBonus = Math.round(clamp(rep / 12, -5, 8) + clamp(fame / 25, 0, 4));
  const scandalPenalty = Math.round(campaign.scandalExposure * 0.28);
  const incumbencyBonus =
    es.heldOffice && es.heldOffice.tierNumber >= campaign.tierNumber ? 3 : 0;

  const undecided = Math.max(0, 100 - campaign.playerPollPct - campaign.rivalPollPct);
  const netEdge =
    platformFit +
    debateMomentum +
    standingBonus +
    incumbencyBonus -
    scandalPenalty +
    (rng() - 0.5) * 6;
  const undecidedPlayerShare = clamp(0.5 + netEdge * 0.02, 0.15, 0.85);
  const rawPlayerShare =
    campaign.playerPollPct + undecided * undecidedPlayerShare + netEdge * 0.35;
  let finalPlayerSharePct = clamp(Math.round(rawPlayerShare), 18, 84);
  if (finalPlayerSharePct === 50) {
    finalPlayerSharePct = netEdge >= 0 ? 51 : 49;
  }
  const requiredCampaignActions=requiredElectionCampaignActions(campaign.tierNumber,state);
  const completedCampaignActions=completedElectionCampaignActions(campaign.totalActionsTaken);
  const neglectedCampaign=completedCampaignActions<requiredCampaignActions;
  if(neglectedCampaign)finalPlayerSharePct=Math.min(49,finalPlayerSharePct);
  const finalRivalSharePct = 100 - finalPlayerSharePct;
  const won = finalPlayerSharePct > finalRivalSharePct;
  const marginPct = Math.abs(finalPlayerSharePct - finalRivalSharePct);

  const breakdown: ElectionOutcomeBreakdown = {
    basePolling: campaign.playerPollPct,
    platformFit,
    debateMomentum,
    standingBonus,
    scandalPenalty,
    incumbencyBonus,
    finalPlayerSharePct,
    finalRivalSharePct,
    undecidedSplitPct: Math.round(undecided * undecidedPlayerShare),
  };

  let nextJobId = state.currentJobId;
  let nextYearsInJob = state.yearsInCurrentJob;
  let nextCareerHistory = state.careerHistory;
  let nextRetirement = state.retirement;
  let nextHighestRank = state.highestRankTier ?? 1;
  let nextPoliticalPromotionBoost = state.politicalPromotionBoost ?? 0;
  let nextPendingPromotionOffer = state.pendingPromotionOffer ?? null;
  let inductedJobTitle: string | null = null;
  let resignedPriorJobTitle: string | null = null;
  let equivalentSalary: number | undefined;
  const grantedAdditiveMandate = false;
  let nextHeldOffice = es.heldOffice;

  const currentJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ??
      getRegisteredElectedOfficeJob(state.currentJobId,state,catalog)
    : undefined;
  const tierDef = ec.tiers.find((t) => t.id === campaign.tierId);
  // Office grants come from the canonical election tier, not an old campaign payload.
  const electedRank = clamp(tierDef?.unlockedPoliticalRankTier ?? campaign.unlockedPoliticalRankTier, 1, 14);

  let nextRep = { ...state.factionRep };
  let nextCharisma = state.stats.charisma;
  let nextMorale = state.stats.morale;
  let nextCelebrity = state.celebrity;

  if (won) {
    const prevTerms =
      es.heldOffice && es.heldOffice.tierId === campaign.tierId
        ? es.heldOffice.termsServed
        : 0;
    const electedJobId = makeElectedOfficeJobId(
      campaign.tierId,
      campaign.factionId,
      campaign.eraId
    );
    equivalentSalary = tierDef
      ? computeElectedOfficeSalaryEquivalent(tierDef, campaign.factionId, campaign.eraId, catalog)
      : roundToNearest500(
          Math.max(
            campaign.annualStipend,
            TIER_EXECUTIVE_SALARY_FLOOR[campaign.tierNumber] ??
              campaign.unlockedPoliticalRankTier * 6000
          )
        );

    const isSameSeatReelection = Boolean(
      state.currentJobId && state.currentJobId === electedJobId
    );

    if (state.currentJobId && !isSameSeatReelection) {
      resignedPriorJobTitle =
        currentJob?.title ??
        es.heldOffice?.officeTitle ??
        state.careerHistory.find((entry) => entry.endYear === null)?.title ??
        'Previous Role';
    }

    nextHeldOffice = {
      owner:state.id,route:state.timeline?.id??state.id,sourceCampaignId:campaign.id,
      tierId: campaign.tierId,
      tierNumber: campaign.tierNumber,
      tierRoman: campaign.tierRoman,
      officeTitle: campaign.officeTitle,
      factionId: campaign.factionId,
      eraId: campaign.eraId,
      regimeMode: campaign.regimeMode,
      planetId: campaign.planetId,
      planetName: campaign.planetName,
      electedYear: state.currentYear,
      termYears: campaign.termYears,
      termYearsLeft: campaign.termYears,
      annualStipend: campaign.annualStipend,
      equivalentSalary,
      unlockedPoliticalRankTier: electedRank,
      approvalRating: clamp(54 + Math.round(marginPct * 0.6), 46, 94),
      inductedAsJob: true,
      linkedJobId: electedJobId,
      termsServed: prevTerms + 1,
    };

    const officeJob = buildJobDataForHeldOffice(nextHeldOffice, catalog);
    registerElectedOfficeJob(officeJob);

    if (!isSameSeatReelection) {
      nextCareerHistory = closeCareerEntries(nextCareerHistory, state.currentYear);
      nextCareerHistory = [
        ...nextCareerHistory,
        {
          jobId: officeJob.id,
          title: officeJob.title,
          factionId: officeJob.faction,
          rankTier: officeJob.rankTier,
          startYear: state.currentYear,
          endYear: null,
          yearsServed: 0,
        },
      ];
      nextJobId = officeJob.id;
      nextYearsInJob = 0;
      nextPoliticalPromotionBoost = 0;
      nextPendingPromotionOffer = null;
    }

    nextRetirement = null;
    nextHighestRank = Math.max(
      nextHighestRank,
      officeJob.rankTier,
      electedRank
    );
    inductedJobTitle = officeJob.title;

    nextRep[campaign.factionId] = clamp(
      (nextRep[campaign.factionId] ?? 0) + 8 + campaign.tierNumber,
      -100,
      100
    );
    nextCharisma = clamp(nextCharisma + 3, 0, 100);
    nextMorale = clamp(nextMorale + 10, 0, 100);
    if (nextCelebrity) {
      nextCelebrity = {
        ...nextCelebrity,
        fame: clamp(nextCelebrity.fame + 4 + campaign.tierNumber * 2, 0, 100),
      };
    }
  } else {
    nextCharisma = clamp(nextCharisma + 2, 0, 100);
    nextMorale = clamp(nextMorale - 4, 0, 100);
  }

  const headline = won
    ? `${state.name} ${regime.victoryVerb} as ${campaign.officeTitle}`
    : `${campaign.rival.name} Defeats ${state.name} for ${campaign.officeTitle}`;

  const salaryText = equivalentSalary ? `${equivalentSalary.toLocaleString()} cr/yr` : '';
  const summary = won
    ? `Secured ${finalPlayerSharePct}% of the ${regime.seatHolderNoun.toLowerCase()} against ${campaign.rival.name} (${finalRivalSharePct}%).${
        resignedPriorJobTitle
          ? ` Automatically resigned from ${resignedPriorJobTitle} and assumed full-time office as ${campaign.officeTitle} (${salaryText}).`
          : nextHeldOffice && nextHeldOffice.termsServed > 1
            ? ` Re-elected to Term #${nextHeldOffice.termsServed} as ${campaign.officeTitle} (${salaryText}).`
            : ` Assumed full-time office as ${campaign.officeTitle} (${salaryText}).`
      }`
    : `Fell short at ${finalPlayerSharePct}% against ${campaign.rival.name}'s ${finalRivalSharePct}%. Your public profile grew (+2 Charisma), leaving a mark for future campaigns.`+(neglectedCampaign?` You completed ${completedCampaignActions}/${requiredCampaignActions} required campaign actions; an inactive campaign cannot secure office.`:'');

  const pendingResolution: PendingElectionResolution = {
    campaignId: campaign.id,
    tierId: campaign.tierId,
    tierNumber: campaign.tierNumber,
    tierRoman: campaign.tierRoman,
    officeTitle: campaign.officeTitle,
    factionId: campaign.factionId,
    regimeMode: campaign.regimeMode,
    decisionDayLabel: regime.decisionDayLabel,
    victoryVerb: regime.victoryVerb,
    year: state.currentYear,
    won,
    marginPct,
    rivalName: campaign.rival.name,
    rivalArchetype: campaign.rival.archetype,
    breakdown,
    inductedJobTitle,
    resignedPriorJobTitle,
    equivalentSalary,
    grantedAdditiveMandate,
    annualStipend: equivalentSalary ?? campaign.annualStipend,
    termYears: campaign.termYears,
    headline,
    summary,
  };

  const historyEntry = {
    id: campaign.id,owner:state.id,route:state.timeline?.id??state.id,eraId:state.eraId,planetId:campaign.planetId,controllerId:civicController(state,catalog,campaign.planetId),
    year: state.currentYear,
    tierId: campaign.tierId,
    tierNumber: campaign.tierNumber,
    officeTitle: campaign.officeTitle,
    factionId: campaign.factionId,
    regimeMode: campaign.regimeMode,
    won,
    playerSharePct: finalPlayerSharePct,
    rivalSharePct: finalRivalSharePct,
    rivalName: campaign.rival.name,
    inductedJobTitle,
  };

  const chronicleEntry: ChronicleEntry = {
    id: makeMonotonicChronicleId(
      won ? 'elec_win' : 'elec_loss',
      state.currentYear,
      state.age,
      state.chronicle.length + 1
    ),
    year: state.currentYear,
    age: state.age,
    type: won ? 'milestone' : 'career',
    title: `${regime.decisionDayLabel}: ${headline}`,
    body: summary,
  };

  let nextState: CharacterState = {
    ...state,
    currentJobId: nextJobId,
    apexPromotionProof: nextJobId===state.currentJobId?state.apexPromotionProof:undefined,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory: nextCareerHistory,
    retirement: nextRetirement,
    highestRankTier: nextHighestRank,
    politicalPromotionBoost: nextPoliticalPromotionBoost,
    pendingPromotionOffer: nextPendingPromotionOffer,
    factionRep: nextRep,
    celebrity: nextCelebrity,
    stats: {
      ...state.stats,
      charisma: nextCharisma,
      morale: nextMorale,
    },
    electionState: {
      activeCampaign: null,
      heldOffice: nextHeldOffice,
      pendingResolution,
      history: [historyEntry, ...es.history].slice(0, 30),authorityTransitions:es.authorityTransitions,
    },
    chronicle: prependChronicle(chronicleEntry, state.chronicle),
  };

  if (won) {
    nextState = recordGameplayDivergenceSignal(
      nextState,
      {
        kind: 'election_win',
        officeTitle: campaign.officeTitle,
        tierNumber: campaign.tierNumber,
        regimeMode: campaign.regimeMode,
      },
      catalog
    );
  }

  return { state: settleBusinessCareerExit(state,nextState,catalog), won, resolution: pendingResolution };
}

export function dismissPendingElectionResolution(state: CharacterState): CharacterState {
  const es = ensureElectionState(state);
  if (!es.pendingResolution) return state;
  return {
    ...state,
    electionState: {
      ...es,
      pendingResolution: null,
    },
  };
}
