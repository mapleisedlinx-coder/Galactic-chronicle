import { isScenarioCurrentJob } from '../sovereignScenario/model';
import { getEarnedCareerPromotionGate, recordApexOutcome } from '../governance/apexProof';
import { catalogForCharacter } from '../governance/registry';
import { settleBusinessCareerExit } from '../businessExit';
import { prependChronicle } from '../chronicle/entries';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { getLegislativeBills } from '../elections';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  JobData,
  PoliticalActionId,
  PoliticalActionResult,
  PoliticalMenuSummary,
} from '../types';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import { applyScaledStatMods } from '../statGrowth';
import { getChamberTitleForEra, registerEnactedSenateLaw } from '../institutions/senate';
import { AGE_GATES } from '../ageAndRoleGates';
import { clamp, closeCurrentCareerEntry, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import {
  evaluateStatCheck,
  findTriggeredCareerMilestone,
  getFactionById,
  getJobArchetype,
  getJobById,
} from '../catalogIndex';
import { incarcerateCharacter } from '../prisonAndCrime';

const NON_POLITICAL_FACTIONS = new Set([
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'bounty_hunters_guild',
  'jedi_order',
  'mandalorians',
]);

const CORPORATE_BRIBE_PATRONS_BY_ERA: Record<string, string[]> = {
  dawn_of_jedi: ['Deep Core Hyperspace Guild', 'Tythonian Forge Charter', 'Core Founders Syndicate'],
  mandalorian_wars: ['Czerka Arms Division', 'Tarisian Merchant Cartel', 'Rendili StarDrive Consortium'],
  old_republic: ['Czerka Corporation', 'Exchange Core Lobby', 'Kuat Foundry Consortium'],
  high_republic: ['San Tekka Prospecting Guild', 'Byne Guild Freight Cartel', 'Core Worlds Banking Trust'],
  late_republic: ['Trade Federation Directorate', 'InterGalactic Banking Clan', 'Commerce Guild Lobby'],
  clone_wars: ['Trade Federation Directorate', 'InterGalactic Banking Clan', 'Techno Union Lobby'],
  reign_of_empire: ['Sienar Fleet Systems', 'Kuat Drive Yards', 'TaggeCo Directorate'],
  age_of_rebellion: ['Kuat Drive Yards', 'Corporate Sector Authority', 'BlasTech Industries'],
  new_republic: ['Corellian Engineering Lobby', 'SoroSuub Conglomerate', 'Canto Bight Arms Brokers'],
  rise_of_first_order: ['Canto Bight Munitions Syndicate', 'Sienar-Jaemus Fleet Systems', 'Sonn-Blas Corporation'],
  new_jedi_order: ['Core Reconstruction Trust', 'Free Systems Trade League', 'Mon Cala Shipyards Guild'],
};

const AUTHORITARIAN_FACTIONS = new Set(['galactic_empire', 'sith_empire', 'first_order']);

/**
 * Returns true when a data-driven job belongs to a legislative, diplomatic,
 * civic governance, or executive political career track.
 */
export function isPoliticalJob(job: JobData | undefined): boolean {
  if (!job) return false;
  if (job.requirements.force.requiredSensitive) return false;
  if (NON_POLITICAL_FACTIONS.has(job.faction)) return false;
  if (getJobArchetype(job)!=='politics_intel') return false;

  const combined = `${job.title} ${job.rankLabel}`.toLowerCase();
  if (
    /death trooper|cell courier|dispatch courier|marshal aide|blockade runner|spice|pilot|trooper|commando|sergeant|fleet admiral|grand admiral|vice admiral|rear admiral|army general|high general|major general|brigadier general|lieutenant general|jedi general|rebel general|resistance general/.test(
      combined
    )
  ) {
    return false;
  }

  return (
    job.id.includes('_pol_') ||
    getJobArchetype(job) === 'politics_intel' ||
    /_(senat|chancellor|moff|governor|minister|ambassador|vizier|chief_of_state|head_of_state|high_chair|parliament|legislat|diplomat)/.test(
      job.id.toLowerCase()
    ) ||
    /senat|chancellor|moff|governor|minister|ambassador|representative|magistrate|mayor|vizier|prefect|commissar|councilor|chief of state|head of state|parliament|legislat|diplomat|lobbyist|civic|policy|envoy|delegate/.test(
      combined
    )
  );
}

/**
 * Walks the current political career ladder to find the supreme executive office
 * (e.g., Supreme Chancellor, Head of State, Grand Vizier, Chief of State, High Chair).
 */
export function getPoliticalApexJob(
  job: JobData | undefined,
  catalog: GameCatalog
): JobData | null {
  if (!isPoliticalJob(job) || !job) return null;
  let current: JobData = job;
  const visited = new Set<string>([current.id]);
  let hops = 0;

  while (hops < 25) {
    if (current.rankTier >= 15) break;
    const nextId = current.promotionPath.nextJobId;
    if (!nextId || visited.has(nextId)) break;
    const nextJob = getJobById(catalog, nextId);
    if (!nextJob || !isPoliticalJob(nextJob) || nextJob.rankTier >= 15) break;
    visited.add(nextJob.id);
    current = nextJob;
    hops += 1;
  }

  return current;
}

/**
 * Returns true when the character holds a Galactic Senator-tier or higher political
 * office (strictly below the supreme apex) eligible to call a Vote of No Confidence.
 */
export function isSenatorTierOrHigher(
  job: JobData | undefined,
  catalog: GameCatalog
): boolean {
  if (!isPoliticalJob(job) || !job) return false;
  const apex = getPoliticalApexJob(job, catalog);
  if (!apex || apex.id === job.id) return false;

  const titleLower = job.title.toLowerCase();
  if (
    /senator|committee chair|vice chair|first senator|majority leader|cabinet minister|minister of|supreme court|high court justice|ruling council|moff|grand moff|prime minister|summit envoy|shadow minister|coalition speaker|sector governor|sector administrator|council chair|allied.*delegate|sector delegate|high minister/.test(
      titleLower
    )
  ) {
    return true;
  }

  const requiredTier = apex.rankTier >= 9 ? 6 : 4;
  return job.rankTier >= requiredTier;
}

/**
 * Computes all dynamic costs, payouts, thresholds, and odds for the Politics action menu.
 */
export function getPoliticalMenuSummary(
  state: CharacterState,
  catalog: GameCatalog
): PoliticalMenuSummary {
  catalog = catalogForCharacter(catalog,state);
  const currentJob = getJobById(catalog, state.currentJobId) ?? null;
  const isPoliticalRole = isPoliticalJob(currentJob ?? undefined);
  const corruptionRisk = clamp(state.politicalCorruption ?? 0, 0, 100);
  const promotionBoost = clamp(state.politicalPromotionBoost ?? 0, 0, 60);

  if (!isPoliticalRole || !currentJob || isScenarioCurrentJob(state)) {
    return {
      isPoliticalRole: false,
      currentJob,
      apexJob: null,
      isAtApex: false,
      canCallVoteOfNoConfidence: false,
      voteUnlockReason: null,
      campaignCost: 0,
      bribePayout: 0,
      legislationThreshold: 50,
      voteSuccessChance: 0,
      corruptionRisk,
      promotionBoost,
    };
  }

  const apexJob = getPoliticalApexJob(currentJob, catalog);
  const isAtApex = Boolean(apexJob && apexJob.id === currentJob.id);
  const eligibleSenator = !isAtApex && isSenatorTierOrHigher(currentJob, catalog);
  const voteProof=getEarnedCareerPromotionGate(state,6,catalog,currentJob);
  const canCallVote = eligibleSenator&&voteProof.met;

  let voteUnlockReason: string | null = null;
  if (isAtApex) {
    voteUnlockReason = currentJob.rankTier >= 15 ? 'You already hold the supreme executive office of this chamber.' : 'You hold the highest office available through a chamber vote; sovereign ranks require earned career advancement.';
  } else if (eligibleSenator&&!voteProof.met) {
    voteUnlockReason=voteProof.required===2&&voteProof.requiredYears===1?"Require two distinct successful career outcomes including a substantial one and a completed service year before a chamber leadership vote.":`Require ${voteProof.required} distinct successful career outcomes including a substantial one across ${voteProof.requiredYears} work years before a chamber leadership vote.`;
  } else if (!canCallVote) {
    let probe: JobData | undefined = currentJob;
    const seen = new Set<string>([currentJob.id]);
    let unlockTarget: JobData | null = null;
    while (probe?.promotionPath.nextJobId && !seen.has(probe.promotionPath.nextJobId)) {
      seen.add(probe.promotionPath.nextJobId);
      const next = getJobById(catalog, probe.promotionPath.nextJobId);
      if (!next || !isPoliticalJob(next)) break;
      if (isSenatorTierOrHigher(next, catalog)) {
        unlockTarget = next;
        break;
      }
      probe = next;
    }
    voteUnlockReason = unlockTarget
      ? `Unlocks at ${unlockTarget.title} (Tier ${unlockTarget.rankTier}+)`
      : 'Unlocks at Galactic Senator tier or higher';
  }

  const campaignCost = Math.max(800, Math.round((currentJob.salary * 0.22) / 50) * 50);
  const bribePayout = Math.max(4500, Math.round((currentJob.salary * 0.78) / 100) * 100);
  const legislationThreshold = clamp(42 + currentJob.rankTier * 4, 46, 78);

  // Vote of No Confidence odds: high-risk political gambit boosted by Charisma, Intellect,
  // Faction Standing, Campaign Leverage, and Diplomacy Force/Milestone passives, penalized by Corruption.
  const facRep = state.factionRep[currentJob.faction] ?? 0;
  const effCharisma = evaluateStatCheck(state, { stat: 'charisma', threshold: 0 }, catalog).current;
  const effIntellect = evaluateStatCheck(state, { stat: 'intellect', threshold: 0 }, catalog).current;
  const tierProximityBonus = apexJob
    ? Math.max(0, 14 - Math.max(0, apexJob.rankTier - currentJob.rankTier) * 3)
    : 0;
  const rawVoteChance =
    14 +
    Math.round((effCharisma - 45) * 0.35) +
    Math.round((effIntellect - 45) * 0.2) +
    Math.round(Math.max(-20, facRep) * 0.22) +
    Math.round(promotionBoost * 0.45) +
    tierProximityBonus -
    Math.round(corruptionRisk * 0.35);

  const voteSuccessChance = clamp(rawVoteChance, 8, 78);

  return {
    isPoliticalRole: true,
    currentJob,
    apexJob,
    isAtApex,
    canCallVoteOfNoConfidence: canCallVote,
    voteUnlockReason,
    campaignCost,
    bribePayout,
    legislationThreshold,
    voteSuccessChance,
    corruptionRisk,
    promotionBoost,
  };
}

/**
 * Executes a political action from the Politics menu:
 * - `campaign_lobby`: Spends credits to boost faction reputation & promotion odds/leverage.
 * - `accept_bribe`: Big credit gain from era-authentic megacorps, raising corruption/scandal risk.
 * - `draft_legislation`: Intellect check for major reputation gain & reform credibility.
 * - `vote_no_confidence`: High-risk Senator+ gambit to jump directly to Chancellor / Head of State.
 */
export function performPoliticalAction(
  state: CharacterState,
  actionId: PoliticalActionId,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  billId?: string
): PoliticalActionResult {
  catalog = catalogForCharacter(catalog,state);
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, success: false, outcome: 'blocked', message: 'Political actions unavailable while incarcerated.' };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Political actions require Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`,
    };
  }
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    return { state, success: false, outcome: 'blocked', message: 'Resolve active galactic alert first.' };
  }
  const summary = getPoliticalMenuSummary(state, catalog);
  if (!summary.isPoliticalRole || !summary.currentJob) {
    return { state, success: false, outcome: 'blocked', message: 'Requires an active political office.' };
  }

  if (actionId === 'campaign_lobby' && state.credits < summary.campaignCost) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: `Need ${summary.campaignCost.toLocaleString()} credits to fund a lobbying campaign.`,
    };
  }

  const apPol = spendActionPoint(state, `politics:${actionId}`);
  if (!apPol.allowed) {
    return { state, success: false, outcome: 'blocked', message: apPol.message };
  }

  const job = summary.currentJob;
  const faction = getFactionById(catalog, job.faction);
  const facName = faction?.shortName ?? job.faction;
  const nextRep = { ...state.factionRep };

  if (actionId === 'campaign_lobby') {
    const baseRepGain = 7 + (state.stats.charisma >= 65 ? 4 : state.stats.charisma >= 45 ? 2 : 0);
    const repGain = scaleRewardByMultiplier(baseRepGain, apPol.multiplier);
    const boostGain = scaleRewardByMultiplier(15, apPol.multiplier);
    const nextBoost = clamp((state.politicalPromotionBoost ?? 0) + boostGain, 0, 60);
    nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + repGain, -100, 100);
    const nextCredits = state.credits - summary.campaignCost;
    const polRepeatNote =
      (apPol.priorUses > 0 || apPol.overtimePenaltyApplied) && apPol.multiplier < 1
        ? ` (${apPol.priorUses > 0 ? `Repeat ${apPol.nextUseNumber}/yr` : 'Overtime #2'} · ${Math.round(apPol.multiplier * 100)}% gain)`
        : '';

    const scaled = applyScaledStatMods(apPol.state, {
      charisma: scaleRewardByMultiplier(2, apPol.multiplier),
      morale: scaleRewardByMultiplier(2, apPol.multiplier),
    });
    const entry: ChronicleEntry = {
      id: makeLogId('pol_camp', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Political Campaign & Lobbying — ${facName}`,
      body: `Invested ${summary.campaignCost.toLocaleString()} credits in sector holo-broadcasts and delegation receptions. ${facName} standing +${repGain}, Promotion Leverage now +${nextBoost}%.${polRepeatNote}`,
    };

    return {
      success: true,
      outcome: 'success',
      message: `Campaign succeeded! ${facName} Rep +${repGain}, Promotion Leverage +${nextBoost}% (-${summary.campaignCost.toLocaleString()} cr).${polRepeatNote}`,
      state: recordApexOutcome({
        ...apPol.state,
        credits: nextCredits,
        factionRep: nextRep,
        politicalPromotionBoost: nextBoost,
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        chronicle: prependChronicle(entry, state.chronicle),
      },job.rankTier,"directive","politics:campaign-lobby",false,catalog,job),
    };
  }

  if (actionId === 'accept_bribe') {
    const patrons =
      CORPORATE_BRIBE_PATRONS_BY_ERA[state.eraId] ?? ['Galactic Trade Consortium'];
    const patron = patrons[Math.floor(rng() * patrons.length)] ?? patrons[0];
    const corruptionDelta = 22 + Math.floor(rng() * 7);
    const nextCorruption = clamp((state.politicalCorruption ?? 0) + corruptionDelta, 0, 100);
    const nextForceAlign = state.forceSensitive
      ? clamp(state.forceAlignment - 6, -100, 100)
      : state.forceAlignment;

    // High-corruption immediate whistleblower check
    const instantLeakChance = nextCorruption >= 65 ? (nextCorruption - 50) * 0.6 : 0;
    const leaked = instantLeakChance > 0 && rng() * 100 < instantLeakChance;

    if (leaked) {
      nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 18, -100, 100);
      const entry: ChronicleEntry = {
        id: makeLogId('pol_bribe_leak', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Slush Fund Leak — ${patron}`,
        body: `Pocketed ${summary.bribePayout.toLocaleString()} credits from ${patron}, but a whistleblowing aide leaked encrypted transfer logs to the HoloNet! ${facName} Rep -18, Scandal Risk now ${nextCorruption}%.`,
      };
      return {
        success: true,
        outcome: 'fail',
        message: `Received +${summary.bribePayout.toLocaleString()} cr from ${patron}, but a whistleblower leaked it! (${facName} Rep -18, Scandal Risk ${nextCorruption}%)`,
        state: {
          ...apPol.state,
          credits: state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier),
          peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier)),
          factionRep: nextRep,
          politicalCorruption: nextCorruption,
          criminalRecord: state.criminalRecord + 1,
          forceAlignment: nextForceAlign,
          stats: {
            ...apPol.state.stats,
            morale: clamp(apPol.state.stats.morale - 10, 0, 100),
          },
          chronicle: prependChronicle(entry, state.chronicle),
        },
      };
    }

    const entry: ChronicleEntry = {
      id: makeLogId('pol_bribe', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'warning',
      title: `Off-Ledger Contribution — ${patron}`,
      body: `Quietly steered subcommittee votes for ${patron} in exchange for ${summary.bribePayout.toLocaleString()} untraceable credits. Scandal Risk rose to ${nextCorruption}%.`,
    };

    return {
      success: true,
      outcome: 'success',
      message: `Accepted +${summary.bribePayout.toLocaleString()} cr from ${patron}. Scandal Risk is now ${nextCorruption}%.`,
      state: {
        ...apPol.state,
        credits: state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier),
        peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(summary.bribePayout, apPol.multiplier)),
        politicalCorruption: nextCorruption,
        forceAlignment: nextForceAlign,
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  if (actionId === 'draft_legislation') {
    const bills = getLegislativeBills(catalog);
    const selectedBill =
      (billId ? bills.find((b) => b.id === billId) : undefined) ?? bills[0];

    const effectiveThreshold = selectedBill
      ? clamp(summary.legislationThreshold + selectedBill.thresholdOffset, 38, 84)
      : summary.legislationThreshold;

    const check = evaluateStatCheck(
      state,
      { stat: 'intellect', threshold: effectiveThreshold },
      catalog
    );

    if (check.passed) {
      const repBase = selectedBill?.repGainBase ?? 18;
      const repGain = repBase + Math.min(8, Math.floor((check.current - check.threshold) / 7));
      const promoDelta = selectedBill?.promotionBoostDelta ?? 12;
      const corruptionDelta = selectedBill?.corruptionDelta ?? -4;
      const creditReward = selectedBill
        ? selectedBill.creditRewardBase + job.rankTier * selectedBill.creditPerRankTier
        : 2400 + job.rankTier * 600;
      const heatDelta = selectedBill?.heatDelta ?? 0;

      const nextBoost = clamp((state.politicalPromotionBoost ?? 0) + promoDelta, 0, 60);
      const nextCorruption = clamp((state.politicalCorruption ?? 0) + corruptionDelta, 0, 100);
      const nextCredits = state.credits + creditReward;
      const nextHeat = clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100);
      nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + repGain, -100, 100);

      const scaled = applyScaledStatMods(apPol.state, {
        intellect: selectedBill?.intellectGain ?? 3,
        charisma: selectedBill?.charismaGain ?? 2,
        combat: selectedBill?.combatGain ?? 0,
        morale: selectedBill?.moraleGain ?? 5,
      });

      let nextElectionState = state.electionState;
      const synergyNotes: string[] = [];
      if (nextElectionState && selectedBill) {
        let updatedCampaign = nextElectionState.activeCampaign;
        let updatedOffice = nextElectionState.heldOffice;

        if (updatedCampaign && (selectedBill.campaignPollBonus !== 0 || selectedBill.campaignScandalDelta !== 0)) {
          const nextPoll = clamp(updatedCampaign.playerPollPct + selectedBill.campaignPollBonus, 5, 88);
          const nextRival =
            nextPoll + updatedCampaign.rivalPollPct > 96
              ? Math.max(4, 96 - nextPoll)
              : updatedCampaign.rivalPollPct;
          const nextScandal = clamp(
            updatedCampaign.scandalExposure + selectedBill.campaignScandalDelta,
            0,
            100
          );
          updatedCampaign = {
            ...updatedCampaign,
            playerPollPct: nextPoll,
            rivalPollPct: nextRival,
            scandalExposure: nextScandal,
          };
          if (selectedBill.campaignPollBonus > 0) {
            synergyNotes.push(`Campaign Polling +${selectedBill.campaignPollBonus}%`);
          }
          if (selectedBill.campaignScandalDelta < 0) {
            synergyNotes.push(`Campaign Scandal ${selectedBill.campaignScandalDelta}%`);
          }
        }

        if (updatedOffice && selectedBill.incumbentApprovalBonus !== 0) {
          const nextApproval = clamp(
            updatedOffice.approvalRating + selectedBill.incumbentApprovalBonus,
            0,
            100
          );
          updatedOffice = {
            ...updatedOffice,
            approvalRating: nextApproval,
          };
          synergyNotes.push(`Office Approval +${selectedBill.incumbentApprovalBonus}%`);
        }

        nextElectionState = {
          ...nextElectionState,
          activeCampaign: updatedCampaign,
          heldOffice: updatedOffice,
        };
      }

      let nextSenateChamberState = state.senateChamberState;
      let ongoingLawNote = '';
      if (selectedBill?.ongoingLaw) {
        const ol = selectedBill.ongoingLaw;
        const mappedCategory =
          selectedBill.id === 'trade_defense_charter'
            ? 'taxation'
            : selectedBill.id === 'sector_defense_appropriation'
              ? 'military'
              : 'executive';
        nextSenateChamberState = registerEnactedSenateLaw(state, {
          id: `law_${Math.abs(state.currentYear)}_${ol.lawKey}`,
          lawKey: ol.lawKey,
          title: ol.title,
          chamberName: getChamberTitleForEra(state),
          source: 'draft_legislation',
          category: mappedCategory,
          enactedYear: state.currentYear,
          expiresYear: state.currentYear + ol.durationYears,
          durationYears: ol.durationYears,
          scope: ol.scope,
          appliesToLabel: ol.appliesToLabel,
          effectSummary: ol.effectSummary,
          effects: { ...ol.effects },
        });
        ongoingLawNote = ` Active Law (${ol.durationYears} yrs): ${ol.title} (${ol.effectSummary}).`;
      }

      const intNote = scaled.applied.intellect > 0 ? `, Intellect +${scaled.applied.intellect}` : '';
      const creditNote = creditReward > 0 ? `, +${creditReward.toLocaleString()} cr` : '';
      const heatNote = heatDelta < 0 ? `, Heat ${heatDelta}` : heatDelta > 0 ? `, Heat +${heatDelta}` : '';
      const synergyNote = synergyNotes.length > 0 ? `, ${synergyNotes.join(', ')}` : '';
      const billTitle = selectedBill?.title ?? 'Hyperspace Trade & Tariff Charter';
      const entry: ChronicleEntry = {
        id: makeLogId('pol_bill_ok', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'career',
        title: selectedBill?.passTitle ?? 'Landmark Legislation Enacted',
        body: `[Intellect ${effectiveThreshold}+ Passed (${check.current})] ${selectedBill?.passBody ?? 'Your hyperspace trade and defense charter passed the chamber floor by a wide margin.'} ${facName} Rep +${repGain}${creditNote}${intNote}, Promotion Leverage +${nextBoost}%${heatNote}${synergyNote}.${ongoingLawNote}`,
      };

      let enactedState: CharacterState = {
        ...apPol.state,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        galactic_heat: nextHeat,
        factionRep: nextRep,
        politicalPromotionBoost: nextBoost,
        politicalCorruption: nextCorruption,
        electionState: nextElectionState,
        senateChamberState: nextSenateChamberState,
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        chronicle: prependChronicle(entry, state.chronicle),
      };
      enactedState = recordApexOutcome(enactedState,job.rankTier,"directive","politics:bill:"+(selectedBill?.id??"default"),true,catalog,job);
      enactedState = recordGameplayDivergenceSignal(
        enactedState,
        {
          kind: 'legislation_enacted',
          lawTitle: billTitle,
          lawKey: selectedBill?.ongoingLaw?.lawKey ?? selectedBill?.id,
        },
        catalog
      );

      return {
        success: true,
        outcome: 'success',
        billId: selectedBill?.id,
        message: `${billTitle} passed! ${facName} Rep +${repGain}${creditNote}${intNote}${synergyNote}.${ongoingLawNote}`,
        state: enactedState,
      };
    }

    nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 5, -100, 100);
    const failScaled = applyScaledStatMods(apPol.state, { intellect: 1, morale: -4 });
    const billTitle = selectedBill?.title ?? 'Legislation';
    const entry: ChronicleEntry = {
      id: makeLogId('pol_bill_fail', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: selectedBill?.failTitle ?? 'Legislation Stalled in Committee',
      body: `[Intellect ${effectiveThreshold}+ Failed (${check.current})] ${selectedBill?.failBody ?? "Rival delegations dismantled your bill's budget projections on the floor."} ${facName} Rep -5${failScaled.applied.intellect > 0 ? `, though you sharpened your policy grasp (+${failScaled.applied.intellect} Intellect)` : ''}.`,
    };

    return {
      success: true,
      outcome: 'fail',
      billId: selectedBill?.id,
      message: `${billTitle} stalled in committee (Intellect ${check.current}/${effectiveThreshold}). ${facName} Rep -5.`,
      state: {
        ...apPol.state,
        factionRep: nextRep,
        stats: failScaled.stats,
        statProgress: failScaled.statProgress,
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // Action 4: Call Vote of No Confidence (Senator tier or higher)
  if (!summary.canCallVoteOfNoConfidence || !summary.apexJob || summary.apexJob.rankTier >= 15) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: summary.voteUnlockReason ?? 'Vote of No Confidence is unavailable at your current rank.',
    };
  }

  const apexJob = summary.apexJob;
  const roll = rng() * 100;
  const succeeded = roll < summary.voteSuccessChance;

  if (succeeded) {
    const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
    updatedHistory.push({
      jobId: apexJob.id,
      title: apexJob.title,
      factionId: apexJob.faction,
      rankTier: apexJob.rankTier,
      startYear: state.currentYear,
      endYear: null,
      yearsServed: 0,
    });
    nextRep[apexJob.faction] = clamp((nextRep[apexJob.faction] ?? 0) + 15, -100, 100);

    const entry: ChronicleEntry = {
      id: makeLogId('pol_vonc_win', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Vote of No Confidence Carried — ${apexJob.title}!`,
      body: `With thunderous applause across the rotunda, your Vote of No Confidence toppled the incumbent leadership. The chamber elected you immediately as ${apexJob.title} (${apexJob.salary.toLocaleString()} cr/yr)!`,
    };

    const voncScaled = applyScaledStatMods(apPol.state, { charisma: 4, morale: 18 });
    const nextState: CharacterState = {
      ...apPol.state,
      factionId: apexJob.faction !== 'independent_civilian' ? apexJob.faction : state.factionId,
      factionRep: nextRep,
      currentJobId: apexJob.id,
      apexPromotionProof: undefined,
      highestRankTier: Math.max(state.highestRankTier ?? 1, apexJob.rankTier),
      yearsInCurrentJob: 0,
      politicalPromotionBoost: 0,
      careerHistory: updatedHistory,
      stats: voncScaled.stats,
      statProgress: voncScaled.statProgress,
      chronicle: prependChronicle(entry, state.chronicle),
    };

    const triggeredMilestone = findTriggeredCareerMilestone(nextState, apexJob, catalog);
    if (triggeredMilestone && !nextState.pendingCareerMilestoneId) {
      nextState.pendingCareerMilestoneId = triggeredMilestone.id;
    }

    return {
      success: true,
      outcome: 'success',
      message: triggeredMilestone
        ? `Vote of No Confidence carried! You are now ${apexJob.title} — Milestone unlocked: ${triggeredMilestone.title}!`
        : `Vote of No Confidence carried! Elected early as ${apexJob.title}!`,
      state: settleBusinessCareerExit(state,nextState,catalog,'forced exit'),
    };
  }

  // Failed Vote of No Confidence: heavy backlash, expulsion risk, and authoritarian sedition risk
  const isAuthoritarian = AUTHORITARIAN_FACTIONS.has(job.faction);
  const expulsionChance = isAuthoritarian ? 0.65 : 0.45;
  const expelled = rng() < expulsionChance;
  const arrested = expelled && isAuthoritarian && rng() < 0.35;

  nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 24, -100, 100);
  const nextCorruption = clamp((state.politicalCorruption ?? 0) + 10, 0, 100);

  let updatedHistory = state.careerHistory;
  let nextJobId: string | null = state.currentJobId;
  let nextYearsInJob = state.yearsInCurrentJob;

  if (expelled) {
    updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
    nextJobId = null;
    nextYearsInJob = 0;
  }

  const entry: ChronicleEntry = {
    id: makeLogId('pol_vonc_fail', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'warning',
    title: expelled
      ? `Vote of No Confidence Defeated — Expelled from Office`
      : `Vote of No Confidence Defeated — Formal Censure`,
    body: expelled
      ? `The incumbent rallied loyalist blocs and crushed your Vote of No Confidence. You were stripped of your seat as ${job.title} (${facName} Rep -24).`
      : `Your Vote of No Confidence fell short on the floor. Rival whips censured your delegation and wiped out your political leverage (${facName} Rep -24).`,
  };

  let nextState: CharacterState = {
    ...apPol.state,
    factionRep: nextRep,
    currentJobId: nextJobId,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory: updatedHistory,
    politicalPromotionBoost: 0,
    politicalCorruption: nextCorruption,
    stats: {
      ...apPol.state.stats,
      morale: clamp(apPol.state.stats.morale - 14, 0, 100),
    },
    chronicle: prependChronicle(entry, state.chronicle),
  };

  if (arrested) {
    nextState = incarcerateCharacter(
      nextState,
      2,
      'Failed Vote of No Confidence — Sedition Indictment',
      catalog
    );
  }

  return {
    success: true,
    outcome: 'fail',
    message: arrested
      ? `Vote of No Confidence crushed! Stripped of office and arrested for sedition (${facName} Rep -24).`
      : expelled
        ? `Vote of No Confidence backfired! Expelled from ${job.title} (${facName} Rep -24).`
        : `Vote of No Confidence failed! Formally censured on the floor (${facName} Rep -24).`,
    state: settleBusinessCareerExit(state,nextState,catalog,'forced exit'),
  };
}
