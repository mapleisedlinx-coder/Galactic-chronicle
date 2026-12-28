import { getCompanyVenues } from '../venuePortfolio';
import { getJobMinimumAge, isJobAgeEligible } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { spendActionPoint } from '../actionPoints';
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

const ARCHETYPE_OPERATIONS: Record<
  string,
  Array<{
    suffix: string;
    riskTier: 'routine' | 'tactical' | 'high_stakes';
    stat: 'combat' | 'intellect' | 'charisma' | 'forceLevel';
    title: string;
    subtitle: string;
    loreTag: string;
  }>
> = {
  military_combat: [
    {
      suffix: 'patrol',
      riskTier: 'routine',
      stat: 'combat',
      title: 'Sector Perimeter Sweep & Readiness Drill',
      subtitle: 'Run live drills with your squad to sharpen reflexes and log reliable service.',
      loreTag: 'Standard Garrison Protocol',
    },
    {
      suffix: 'breach',
      riskTier: 'tactical',
      stat: 'combat',
      title: 'Breach & Clear Hostile Stronghold',
      subtitle: 'Lead a tactical assault on entrenched enemy forward sensors for hazard pay.',
      loreTag: 'Assault Detachment Order',
    },
    {
      suffix: 'spearhead',
      riskTier: 'high_stakes',
      stat: 'combat',
      title: 'Spearhead Behind-the-Lines Decapitation Strike',
      subtitle: 'High-risk deep infiltration to capture enemy command codes and turn a front.',
      loreTag: 'Special Operations Priority',
    },
  ],
  pilot_navy: [
    {
      suffix: 'escort',
      riskTier: 'routine',
      stat: 'combat',
      title: 'Convoy Escort & Sensor Sweep',
      subtitle: 'Screen merchant lanes and calibrate deflector harmonics across orbital sectors.',
      loreTag: 'Fleet Patrol Wing',
    },
    {
      suffix: 'gauntlet',
      riskTier: 'tactical',
      stat: 'intellect',
      title: 'Thread Minefield & Ambush Raider Squadron',
      subtitle: 'Plot razor-tight micro-jumps through asteroid debris to bag enemy interceptors.',
      loreTag: 'Naval Intercept Doctrine',
    },
    {
      suffix: 'flagship_duel',
      riskTier: 'high_stakes',
      stat: 'combat',
      title: 'Break Enemy Capital Blockade',
      subtitle: 'Dive through turbolaser flak to cripple an opposing dreadnought bridge.',
      loreTag: 'Armada Ace Citation',
    },
  ],
  force_order: [
    {
      suffix: 'kata',
      riskTier: 'routine',
      stat: 'forceLevel',
      title: 'Temple Sparring & Force Meditation',
      subtitle: 'Refine lightsaber velocity and center your presence within the Living Force.',
      loreTag: 'Enclave Discipline',
    },
    {
      suffix: 'vergence',
      riskTier: 'tactical',
      stat: 'forceLevel',
      title: 'Investigate Disturbed Force Vergence',
      subtitle: 'Travel to a planetary anomaly to calm dark echoes and recover ancient temple lore.',
      loreTag: 'Wayseeker Investigation',
    },
    {
      suffix: 'duel_nexus',
      riskTier: 'high_stakes',
      stat: 'combat',
      title: 'Confront Rogue Force Adept at Ancient Nexus',
      subtitle: 'High-stakes duel over a volatile holocron vault—immense mastery on victory.',
      loreTag: 'Council Trial by Combat',
    },
  ],
  underworld_bounty: [
    {
      suffix: 'shake',
      riskTier: 'routine',
      stat: 'combat',
      title: 'Cantina Ledger Shakedown & Street Sweep',
      subtitle: 'Collect protection tributes and track low-level skips across the spaceport docks.',
      loreTag: 'Syndicate Street Work',
    },
    {
      suffix: 'bounty_hunt',
      riskTier: 'tactical',
      stat: 'combat',
      title: 'Execute High-Value Guild Fob Extraction',
      subtitle: 'Track an armed fugitive across orbital cantinas and haul them into carbon-stasis.',
      loreTag: 'Guild Priority Puck',
    },
    {
      suffix: 'vault_cap',
      riskTier: 'high_stakes',
      stat: 'intellect',
      title: 'Pull Unmarked Consortium Treasury Job',
      subtitle: 'Bypass armored syndicate vaults for a massive black-market payday and notoriety.',
      loreTag: 'High-Table Contract',
    },
  ],
  politics_intel: [
    {
      suffix: 'committee',
      riskTier: 'routine',
      stat: 'charisma',
      title: 'Sector Committee Briefing & Coalition Whip',
      subtitle: 'Build floor consensus across undecided delegates and secure committee credits.',
      loreTag: 'Chamber Protocol',
    },
    {
      suffix: 'sting',
      riskTier: 'tactical',
      stat: 'intellect',
      title: 'Run Counter-Intelligence Dossier Sting',
      subtitle: 'Expose rival kickbacks or foreign sleeper cells to elevate your faction clearance.',
      loreTag: 'Directorate Intel',
    },
    {
      suffix: 'treaty_coup',
      riskTier: 'high_stakes',
      stat: 'charisma',
      title: 'Broker Secret Multi-Sector Peace & Trade Accord',
      subtitle: 'Risk your political capital on a landmark summit that wins massive acclaim.',
      loreTag: 'Galactic Statecraft',
    },
  ],
  civilian_tech: [
    {
      suffix: 'diag',
      riskTier: 'routine',
      stat: 'intellect',
      title: 'Hyperdrive & Droid Core Overhaul',
      subtitle: 'Tune commercial propulsion rigs and submit clean technical certification logs.',
      loreTag: 'Engineering Guild Shift',
    },
    {
      suffix: 'salvage',
      riskTier: 'tactical',
      stat: 'intellect',
      title: 'Emergency Orbital Reactor Stabilization',
      subtitle: 'Enter a failing station core under radiation timers to earn triple hazard fees.',
      loreTag: 'Critical Field Contract',
    },
    {
      suffix: 'prototype',
      riskTier: 'high_stakes',
      stat: 'intellect',
      title: 'Patent & Pitch Next-Gen Starship Sub-System',
      subtitle: 'Present a breakthrough blueprint to shipyard barons for a huge licensing windfall.',
      loreTag: 'Core Worlds Patent Board',
    },
  ],
  artisan_merchant: [
    {
      suffix: 'guild_order',
      riskTier: 'routine',
      stat: 'charisma',
      title: 'Fulfill Priority Guild Craft & Freight Order',
      subtitle: 'Deliver bespoke gear or trade goods to regular Outer Rim clientele.',
      loreTag: 'Merchant Guild Ledger',
    },
    {
      suffix: 'caravan',
      riskTier: 'tactical',
      stat: 'charisma',
      title: 'Escort & Auction Rare Beskar/Spice Caravan',
      subtitle: 'Haggle fiercely at a high-stakes Rim bazaar while fending off opportunistic raiders.',
      loreTag: 'Perlemian Trade Run',
    },
    {
      suffix: 'monopoly',
      riskTier: 'high_stakes',
      stat: 'intellect',
      title: 'Corner Sector Kyber & Alloy Futures',
      subtitle: 'Time a daring planetary supply buyout for colossal guild dividends and prestige.',
      loreTag: 'Grand Consortium Coup',
    },
  ],
};

export function getAvailableJobOperations(
  state: CharacterState,
  catalog: GameCatalog
): JobOperationDef[] {
  const job = getJobById(catalog, state.currentJobId);
  if (!job || !isJobAgeEligible(state.age, job)) return [];
  if (isJediYounglingJob(job)) {
    return buildTempleYounglingDrills(job, state);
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
    const isFront = isUnderworldFrontOperator(state);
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
    return ops;
  }

  const arch = getJobArchetype(job);
  const templates = ARCHETYPE_OPERATIONS[arch] ?? ARCHETYPE_OPERATIONS.civilian_tech;

  return templates.map((tpl) => {
    const isRoutine = tpl.riskTier === 'routine';
    const isHigh = tpl.riskTier === 'high_stakes';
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

    return {
      id: `${job.id}__op_${tpl.suffix}`,
      title: tpl.title,
      subtitle: tpl.subtitle,
      riskTier: tpl.riskTier,
      statCheck: threshold ? { stat: statKey, threshold } : undefined,
      meritReward,
      creditReward,
      repReward,
      statDeltaSummary,
      loreTag: tpl.loreTag,
    };
  });
}

export function executeJobOperation(
  state: CharacterState,
  operationId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; passed: boolean; message: string } {
  if (!state.alive) return { state, success: false, passed: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, passed: false, message: 'Unavailable while incarcerated.' };
  const apJobOp = spendActionPoint(state, `job_op:${operationId}`);
  if (!apJobOp.allowed) {
    return { state, success: false, passed: false, message: apJobOp.message };
  }
  const job = getJobById(catalog, state.currentJobId);
  if (!job) return { state, success: false, passed: false, message: 'No active career assignment.' };
  if (!isJobAgeEligible(state.age, job)) return { state, success: false, passed: false, message: `Requires Age ${getJobMinimumAge(job)}+ for this assignment.` };

  const ops = getAvailableJobOperations(state, catalog);
  const op = ops.find((o) => o.id === operationId);
  if (!op) return { state, success: false, passed: false, message: 'Career operation not found.' };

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
  const curMerit = clamp(state.promotionMerit ?? 0, 0, 100);
  const targetStatKey = op.statCheck?.stat ?? 'morale';
  const younglingDrill = isTempleYounglingDrillId(op.id)
    ? getTempleYounglingDrillConfig(op.id)
    : null;

  if (passed) {
    const nextCredits = state.credits + op.creditReward;
    const nextMerit = clamp(curMerit + op.meritReward, 0, 100);
    nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) + op.repReward, -100, 100);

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
    const mods: StatModifiers = { morale: moraleGain };
    const effectiveStat = younglingDrill ? younglingDrill.stat : targetStatKey;
    if (effectiveStat === 'combat') mods.combat = statGain;
    else if (effectiveStat === 'charisma') mods.charisma = statGain;
    else if (effectiveStat === 'forceLevel' && state.forceSensitive) mods.forceLevel = statGain;
    else mods.intellect = statGain;

    const updatedStats = applyScaledStatMods(
      state,
      mods,
      younglingDrill ? younglingDrill.forceAlignmentDelta : 0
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
      ? clamp((state.galactic_heat ?? 0) - 6, 0, 100)
      : state.galactic_heat;
    const heatNote = isFrontLedgerOp ? ' · -6 Galactic Heat' : '';
    const lightNote = younglingDrill ? ` · +${younglingDrill.forceAlignmentDelta} Light` : '';

    const entry: ChronicleEntry = {
      id: makeLogId('job_op', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: younglingDrill
        ? `Temple Drill Complete: ${op.title}`
        : `Operation Complete: ${op.title}`,
      body: younglingDrill
        ? `Completed ${op.title} as ${job.title} at the Coruscant Jedi Temple — earned +${op.creditReward.toLocaleString()} cr Temple stipend, +${op.repReward} Order Standing, and +${op.meritReward} Duty Merit (${nextMerit}/100)${opStatNote}${lightNote}.`
        : `Executed ${op.title} as ${job.title} — earned +${op.creditReward.toLocaleString()} cr hazard payout, +${op.repReward} Standing, and +${op.meritReward} Duty Merit (${nextMerit}/100)${opStatNote}${heatNote}.`,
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

    return {
      success: true,
      passed: true,
      message: younglingDrill
        ? `${op.title} complete! +${op.creditReward.toLocaleString()} cr stipend · +${op.meritReward} Merit (${nextMerit}/100) · +${op.repReward} Jedi Rep${opStatNote}${lightNote}.`
        : `${op.title} succeeded! +${op.creditReward.toLocaleString()} cr · +${op.meritReward} Merit (${nextMerit}/100) · +${op.repReward} Rep${opStatNote}${heatNote}.`,
      state: nextState,
    };
  }

  // Safe instructor feedback for Temple Youngling drills vs. adult setback
  if (younglingDrill) {
    const meritConsolation = 6;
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
  const meritConsolation = op.riskTier === 'high_stakes' ? 6 : 8;
  const nextMerit = clamp(curMerit + meritConsolation, 0, 100);
  const healthLoss = op.riskTier === 'high_stakes' ? -12 : -7;
  const moraleLoss = op.riskTier === 'high_stakes' ? -8 : -5;
  nextRep[job.faction] = clamp((nextRep[job.faction] ?? 0) - 3, -100, 100);

  const entry: ChronicleEntry = {
    id: makeLogId('job_op_fail', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Operation Setback: ${op.title}`,
    body: `${op.title} encountered heavy resistance—you extracted safely (+${meritConsolation} Duty Merit for effort, ${healthLoss} Health).`,
  };

  return {
    success: true,
    passed: false,
    message: `${op.title} hit resistance (${healthLoss} Health, ${moraleLoss} Morale, +${meritConsolation} grit Merit).`,
    state: {
      ...apJobOp.state,
      promotionMerit: nextMerit,
      factionRep: nextRep,
      stats: {
        ...apJobOp.state.stats,
        health: clamp(apJobOp.state.stats.health + healthLoss, 5, 100),
        morale: clamp(apJobOp.state.stats.morale + moraleLoss, 0, 100),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
