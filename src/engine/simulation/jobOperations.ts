import {careerAttendance} from '../careerNetwork';
import { isScenarioCurrentJob } from '../sovereignScenario/model';
import {replayActionRng} from '../replay/model';
import { recordApexOutcome } from '../governance/apexProof';
import { catalogForCharacter } from '../governance/registry';
import { lifeDecisionBusy } from '../lifeAvailability';
import { getCompanyVenues } from '../venuePortfolio';
import { getJobMinimumAge, isJobAgeEligible } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import type { CharacterState, ChronicleEntry, GameCatalog, JobOperationDef, StatModifiers } from '../types';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import {
  buildTempleYounglingDrills,
  getTempleYounglingDrillConfig,
  isJediYounglingJob,
  isTempleYounglingDrillId,
} from '../jediYounglingRecruitment';
import { applyScaledStatMods } from '../statGrowth';
import { isBusinessOwnerJob, isUnderworldFrontOperator } from '../droidsVenuesHolocrons';
import { getPlanetMarketDemandByIdOrName, getVenueMarketDemandMultiplier } from '../localMarketDemand';
import { clamp, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { evaluateStatCheck, getJobArchetype, getJobById } from '../catalogIndex';

import { getMeritAssignments, meritRoleContext } from './jobMeritProfiles';
import { recordMasteryFieldProof, withMasteryMerit } from '../professionMastery';

function appointmentOperationLock(state:CharacterState,catalog:GameCatalog){
  const attendance=careerAttendance(state,catalog);
  if(state.age>=18&&state.sandboxRules?.challenge==null&&!attendance.station)return 'An actual current appointment and workplace must be recorded before adult duty.';
  return attendance.dutyLock;
}
export function getAvailableJobOperations(
  state: CharacterState,
  catalog: GameCatalog
): JobOperationDef[] {
  catalog = catalogForCharacter(catalog,state);
  const job = getJobById(catalog, state.currentJobId);
  if (!job || isScenarioCurrentJob(state) || lifeDecisionBusy(state) || state.pendingProceduralEvent || state.retirement || !job.era.includes(state.eraId) || !isJobAgeEligible(state.age, job)) return [];
  if(appointmentOperationLock(state,catalog))return [];
  if (isJediYounglingJob(job)) {
    return buildTempleYounglingDrills(job, state).map((drill, index) => {
      const coruscant = /^(cw_|lr_)/.test(job.id);
      const ancient = job.id.includes('jedaii');
      const title = coruscant ? drill.title : [
        ancient ? 'Wooden-blade form and balance' : 'Supervised training-blade and remote kata',
        ancient ? 'Ashla and Bogan meditation' : 'Enclave meditation and concentration',
        ancient ? 'Great Temple star-chart recitation' : 'Enclave archive and clan recitation',
      ][index];
      const subtitle = coruscant ? drill.subtitle : [
        'Rehearse safe stances and reaction drills with a clan instructor.',
        'Practice controlled concentration in the presence of a mentor.',
        'Recite the order’s teachings and review star charts with a keeper.',
      ][index];
      return withMasteryMerit(state,job,{ ...drill, title: `${title} — ${job.title}`, subtitle: `${subtitle} Role brief: ${meritRoleContext(job)}`, loreTag: coruscant ? drill.loreTag : `${job.title} · Instructor-supervised` });
    });
  }
  const tier = clamp(job.rankTier, 1, 20);
  const salaryBase = Math.max(320, Math.round(job.salary * 0.12));

  if (isBusinessOwnerJob(job.id)) {
    const ownedVenues = getCompanyVenues(state,catalog);
    const ownedCount = ownedVenues.length;
    const companyName = state.businessEmpire?.companyName ?? 'Your Venture';
    const branchCount = Math.max(1, state.businessEmpire?.branches.length ?? 1);
    const staffCount = Math.max(1, state.businessEmpire?.staffCount ?? 1);
    const venueBonus = Math.min(6, ownedCount) * 280 + (branchCount - 1) * 350;
    const isFront = state.age >= 18 && isUnderworldFrontOperator(state);
    const localDemand = getPlanetMarketDemandByIdOrName(state.currentPlanetId, state, catalog);
    const localLedgerMult = localDemand?.ledgerMultiplier ?? 1.0;
    const portfolioAvgMult =
      ownedCount > 0
        ? ownedVenues.reduce(
            (sum, v) => sum + getVenueMarketDemandMultiplier(v, state, catalog),
            0
          ) / ownedCount
        : localLedgerMult;
    const effectiveLedgerMult = Number(
      (localLedgerMult * 0.6 + portfolioAvgMult * 0.4).toFixed(2)
    );
    const marketTag = localDemand
      ? `×${effectiveLedgerMult.toFixed(2)} ${localDemand.tierLabel} (${localDemand.planetName})`
      : `×${effectiveLedgerMult.toFixed(2)} Market`;
    const routinePay = Math.round((salaryBase + venueBonus) * effectiveLedgerMult);
    const tacticalPay = Math.round((salaryBase + venueBonus) * 1.85 * effectiveLedgerMult);
    const highPay = Math.round((salaryBase + venueBonus) * 2.75 * effectiveLedgerMult);
    const tacticalThreshold = clamp(24 + tier * 2, 26, 62);
    const highThreshold = clamp(32 + tier * 2, 34, 72);

    const ops: JobOperationDef[] = [
      {
        id: `${job.id}__op_floor_audit`,
        title:
          tier === 1
            ? `Run Solo Counter & Client Books (${companyName})`
            : tier >= 15
              ? `Chair Megacorp Board & Margin Audit (${companyName})`
              : `Audit Operations & Margins (${companyName})`,
        subtitle:
          tier === 1
            ? `Handle every sale, invoice, and supplier call personally at your one-person shop · ${marketTag}.`
            : `Review ${staffCount.toLocaleString()} staff across ${branchCount} branch${branchCount === 1 ? '' : 'es'}${ownedCount > 0 ? ` and ${ownedCount} owned venue${ownedCount === 1 ? '' : 's'}` : ''} · ${marketTag}.`,
        riskTier: 'routine',
        trainingStat: 'charisma',
        meritReward: 16,
        creditReward: routinePay,
        repReward: 3,
        statDeltaSummary: '+3 Charisma, +4 Morale',
        loreTag: `Company Ledger · ${marketTag}`,
      },
      {
        id: `${job.id}__op_supply_charter`,
        title:
          tier >= 10
            ? 'Negotiate Inter-Sector Supply & Equity Charter'
            : 'Negotiate Bulk Supply & Freight Charter',
        subtitle:
          `Lock in preferential supply lanes for ${companyName} aligned to local demand (${marketTag}).`,
        riskTier: 'tactical',
        statCheck: { stat: 'intellect', threshold: tacticalThreshold },
        meritReward: 26,
        creditReward: tacticalPay,
        repReward: 7,
        statDeltaSummary: '+4 Intellect, +6 Morale',
        loreTag: `Corporate Charter · ${marketTag}`,
      },
      isFront
        ? {
            id: `${job.id}__op_front_ledger`,
            title: 'Wash Syndicate Credits Through Corporate Ledgers',
            subtitle:
              `Route cartel proceeds cleanly through ${companyName} receipts (${marketTag}) to earn big payouts and cool galactic heat (-6 Heat).`,
            riskTier: 'high_stakes',
            statCheck: { stat: 'intellect', threshold: highThreshold },
            meritReward: 38,
            creditReward: highPay,
            repReward: 12,
            statDeltaSummary: '+6 Intellect, +9 Morale, -6 Heat',
            loreTag: `Underworld Front Ledger · ${marketTag}`,
          }
        : {
            id: `${job.id}__op_sector_franchise`,
            title:
              tier >= 15
                ? 'Host Core-World Megacorporation Summit & Buyout'
                : tier >= 10
                  ? 'Host Institutional Investor Roadshow & Deal Close'
                  : 'Host Sector Trade Showcase & Client Expansion',
            subtitle:
              `Pitch ${companyName} contracts and franchise rights to affluent factors (${marketTag}).`,
            riskTier: 'high_stakes',
            statCheck: { stat: 'charisma', threshold: highThreshold },
            meritReward: 38,
            creditReward: highPay,
            repReward: 12,
            statDeltaSummary: '+6 Charisma, +9 Morale',
            loreTag: `Executive Deal Desk · ${marketTag}`,
          },
    ];
    return ops.map(op => withMasteryMerit(state,job,{
      ...op, title: `${op.title} — ${job.title}`,
      trainingStat: op.trainingStat ?? op.statCheck?.stat as JobOperationDef['trainingStat'],
      setback: { detail: 'The company review did not meet its target.', healthLoss: 0, moraleLoss: op.riskTier === 'high_stakes' ? -8 : -5, repLoss: 3 },
    }));
  }

  const arch = getJobArchetype(job);
  const templates = getMeritAssignments(job, state.age, arch);

  return templates.map((tpl, index): JobOperationDef => {
    const riskTier = (['routine', 'tactical', 'high_stakes'] as const)[index];
    const isRoutine = index === 0;
    const isHigh = index === 2;
    const threshold = isRoutine
      ? undefined
      : Math.min(92, (isHigh ? 44 : 32) + Math.round(tier * 2.4));
    const creditReward = isRoutine
      ? salaryBase
      : isHigh
        ? Math.round(salaryBase * 2.8)
        : Math.round(salaryBase * 1.85);
    const meritReward = isRoutine ? 14 : isHigh ? 36 : 24;
    const repReward = isRoutine ? 3 : isHigh ? 12 : 7;
    const statKey =
      tpl.stat === 'forceLevel' && !state.forceSensitive ? 'intellect' : tpl.stat;
    const statLabel = statKey === 'forceLevel' ? 'Force' : statKey[0].toUpperCase() + statKey.slice(1);
    const statDeltaSummary = isRoutine
      ? `+3 ${statLabel}, +4 Morale`
      : isHigh
        ? `+6 ${statLabel}, +9 Morale`
        : `+4 ${statLabel}, +6 Morale`;

    return withMasteryMerit(state,job,{
      id: `${job.id}__op_${tpl.specialty}_${riskTier}`,
      title: `${tpl.title} — ${job.title}`,
      subtitle: `${tpl.subtitle} Role brief: ${meritRoleContext(job)}`,
      riskTier,
      trainingStat: statKey,
      setback: { detail: tpl.setback, healthLoss: tpl.field ? (isHigh ? -12 : -7) : 0, moraleLoss: isHigh ? -8 : -5, repLoss: tpl.youth ? 0 : 3 },
      statCheck: threshold ? { stat: statKey, threshold } : undefined,
      meritReward,
      creditReward,
      repReward,
      statDeltaSummary,
      loreTag: tpl.loreTag,
    });
  });
}

export function quoteJobOperation(state:CharacterState,raw:GameCatalog,operationId:string):{operation?:JobOperationDef;lock?:string}{
  const catalog=catalogForCharacter(raw,state);
  if(!state.alive)return {lock:'Character is deceased.'};
  if(state.prison)return {lock:'Unavailable while incarcerated.'};
  if(lifeDecisionBusy(state)||state.pendingProceduralEvent||state.retirement)return {lock:'Resolve active alert first.'};
  const job=getJobById(catalog,state.currentJobId);
  if(!job||!job.era.includes(state.eraId)||isScenarioCurrentJob(state))return {lock:'No active career assignment in this era.'};
  if(!isJobAgeEligible(state.age,job))return {lock:`Requires Age ${getJobMinimumAge(job)}+ for this assignment.`};
  const dutyLock=appointmentOperationLock(state,catalog);if(dutyLock)return {lock:dutyLock};
  const operation=getAvailableJobOperations(state,catalog).find(o=>o.id===operationId);
  if(!operation)return {lock:'Career operation not found.'};
  const ap=spendActionPoint(state,'job_op:'+operationId);
  return {operation,...(!ap.allowed?{lock:ap.message}:{})};
}
export function executeJobOperation(
  state: CharacterState,
  operationId: string,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,"operation:"+operationId)
): { state: CharacterState; success: boolean; passed: boolean; message: string } {
  catalog = catalogForCharacter(catalog,state);
  const quoted=quoteJobOperation(state,catalog,operationId);
  if(quoted.lock||!quoted.operation)return {state,success:false,passed:false,message:quoted.lock??'Career operation not found.'};
  const op=quoted.operation;
  const job=getJobById(catalog,state.currentJobId)!;
  const apJobOp=spendActionPoint(state,'job_op:'+operationId);
  if(!apJobOp.allowed)return {state,success:false,passed:false,message:apJobOp.message};

  let passed = true;
  if (op.statCheck) {
    const chk = evaluateStatCheck(state, op.statCheck, catalog);
    if (!chk.passed) {
      // Allow narrow underdog upset roll when within 10 points of threshold
      const gap = chk.threshold - chk.current;
      passed = gap <= 10 ? rng() < Math.max(0.12, 0.45 - gap * 0.03) : false;
    }
  }

  const nextRep = { ...state.factionRep };
  const gain=(value:number)=>scaleRewardByMultiplier(value,apJobOp.multiplier);
  const curMerit = clamp(state.promotionMerit ?? 0, 0, 100);
  const targetStatKey = op.trainingStat ?? op.statCheck?.stat ?? 'intellect';
  const younglingDrill = isTempleYounglingDrillId(op.id)
    ? getTempleYounglingDrillConfig(op.id)
    : null;

  if (passed) {
    const creditReward=gain(op.creditReward), meritReward=gain(op.meritReward), repReward=gain(op.repReward);
    const nextCredits = state.credits + creditReward;
    const nextMerit = clamp(curMerit + meritReward, 0, 100);
    nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + repReward, -100, 100);

    const statGain = younglingDrill
      ? op.riskTier === 'high_stakes'
        ? 5
        : op.riskTier === 'tactical'
          ? 4
          : 3
      : op.riskTier === 'high_stakes'
        ? 6
        : op.riskTier === 'tactical'
          ? 4
          : 3;
    const moraleGain = younglingDrill
      ? op.riskTier === 'high_stakes'
        ? 8
        : op.riskTier === 'tactical'
          ? 6
          : 4
      : op.riskTier === 'high_stakes'
        ? 9
        : op.riskTier === 'tactical'
          ? 6
          : 4;
    const mods: StatModifiers = { morale: gain(moraleGain) };
    const effectiveStat = younglingDrill ? younglingDrill.stat : targetStatKey;
    if (effectiveStat === 'combat') mods.combat = gain(statGain);
    else if (effectiveStat === 'charisma') mods.charisma = gain(statGain);
    else if (effectiveStat === 'forceLevel' && state.forceSensitive) mods.forceLevel = gain(statGain);
    else mods.intellect = gain(statGain);

    const updatedStats = applyScaledStatMods(
      state,
      mods,
      younglingDrill ? gain(younglingDrill.forceAlignmentDelta) : 0
    );
    const opStatKey: 'intellect' | 'combat' | 'charisma' | 'forceLevel' =
      effectiveStat === 'combat'
        ? 'combat'
        : effectiveStat === 'charisma'
          ? 'charisma'
          : effectiveStat === 'forceLevel' && state.forceSensitive
            ? 'forceLevel'
            : 'intellect';
    const actualStatGain = updatedStats.applied[opStatKey];
    const opStatLabel =
      opStatKey === 'forceLevel' ? 'FRC' : opStatKey === 'combat' ? 'CBM' : opStatKey === 'charisma' ? 'CHR' : 'INT';
    const opStatNote = actualStatGain > 0 ? ` · +${actualStatGain} ${opStatLabel}` : '';

    const isFrontLedgerOp = op.id.endsWith('__op_front_ledger');
    const nextHeat = isFrontLedgerOp
      ? clamp((state.galactic_heat ?? 0) - gain(6), 0, 100)
      : state.galactic_heat;
    const heatNote = isFrontLedgerOp ? (' · -'+gain(6)+' Galactic Heat') : '';
    const lightNote = younglingDrill ? ` · +${gain(younglingDrill.forceAlignmentDelta)} Light` : '';

    const entry: ChronicleEntry = {
      id: makeLogId('job_op', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: younglingDrill
        ? `Temple Drill Complete: ${op.title}`
        : `Operation Complete: ${op.title}`,
      body: younglingDrill
        ? `Completed ${op.title} as ${job.title} under a Temple instructor — earned +${creditReward.toLocaleString()} cr Temple stipend, +${repReward} Order Standing, and +${meritReward} Duty Merit (${nextMerit}/100)${opStatNote}${lightNote}.`
        : `Executed ${op.title} as ${job.title} — earned +${creditReward.toLocaleString()} cr assignment payout, +${repReward} Standing, and +${meritReward} Duty Merit (${nextMerit}/100)${opStatNote}${heatNote}.`,
    };

    let nextState: CharacterState = {
      ...apJobOp.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat: nextHeat,
      promotionMerit: nextMerit,
      factionRep: nextRep,
      stats: updatedStats.stats,
      statProgress: updatedStats.statProgress,
      forceLevel: updatedStats.forceLevel,
      forceAlignment: updatedStats.forceAlignment,
      chronicle: prependChronicle(entry, state.chronicle),
    };

    if (!younglingDrill && job.rankTier >= 4) {
      nextState = recordGameplayDivergenceSignal(
        nextState,
        {
          kind: 'career_milestone',
          title: job.title,
          rankTier: job.rankTier,
          isPromotion: false,
        },
        catalog
      );
    }

    nextState = recordApexOutcome(recordMasteryFieldProof(nextState,job,op,catalog),job.rankTier,'field',op.id,op.riskTier!=='routine',catalog,job);

    return {
      success: true,
      passed: true,
      message: younglingDrill
        ? `${op.title} complete! +${creditReward.toLocaleString()} cr stipend · +${meritReward} Merit (${nextMerit}/100) · +${repReward} Jedi Rep${opStatNote}${lightNote}.`
        : `${op.title} succeeded! +${creditReward.toLocaleString()} cr · +${meritReward} Merit (${nextMerit}/100) · +${repReward} Rep${opStatNote}${heatNote}.`,
      state: nextState,
    };
  }

  // Safe instructor feedback for Temple Youngling drills vs. adult setback
  if (younglingDrill) {
    const meritConsolation = gain(6);
    const nextMerit = clamp(curMerit + meritConsolation, 0, 100);
    const entry: ChronicleEntry = {
      id: makeLogId('job_op_fail', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Temple Drill Practice: ${op.title}`,
      body: `Your Temple instructor paused ${op.title} to help refine your focus and posture (+${meritConsolation} Duty Merit for perseverance).`,
    };
    return {
      success: true,
      passed: false,
      message: `${op.title} needed more focus — your instructor guided your form (+${meritConsolation} Merit, -2 Health fatigue, -3 Morale).`,
      state: {
        ...apJobOp.state,
        promotionMerit: nextMerit,
        stats: {
          ...apJobOp.state.stats,
          health: clamp(apJobOp.state.stats.health - 2, 10, 100),
          morale: clamp(apJobOp.state.stats.morale - 3, 0, 100),
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // Failed high-stakes or tactical operation: modest grit merit, minor injury/morale bruise
  const meritConsolation = gain(op.riskTier === 'high_stakes' ? 6 : 8);
  const nextMerit = clamp(curMerit + meritConsolation, 0, 100);
  const healthLoss = op.setback?.healthLoss ?? 0;
  const moraleLoss = op.setback?.moraleLoss ?? -5;
  const detail = op.setback?.detail ?? 'The assignment required further review.';
  const setbackEffects = [healthLoss ? `${healthLoss} Health` : '', `${moraleLoss} Morale`, `+${meritConsolation} practice Merit`].filter(Boolean).join(' · ');
  nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - (op.setback?.repLoss ?? 3), -100, 100);

  const entry: ChronicleEntry = {
    id: makeLogId('job_op_fail', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Operation Setback: ${op.title}`,
    body: `${detail} Completed ${op.title} with lessons learned (${setbackEffects}).`,
  };

  return {
    success: true,
    passed: false,
    message: `${op.title}: ${detail} ${setbackEffects}.`,
    state: {
      ...apJobOp.state,
      promotionMerit: nextMerit,
      factionRep: nextRep,
      stats: {
        ...apJobOp.state.stats,
        health: healthLoss ? Math.max(Math.min(apJobOp.state.stats.health, 5), apJobOp.state.stats.health + healthLoss) : apJobOp.state.stats.health,
        morale: clamp(apJobOp.state.stats.morale + moraleLoss, 0, 100),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
