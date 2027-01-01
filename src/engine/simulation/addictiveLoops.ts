import { AGE_GATES } from '../ageAndRoleGates';
import { clampInteger as clamp } from '../limits';
import { getPlayableChildren, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { getEraById, getJobById } from '../catalogIndex';
import type {
  CharacterState,
  EventChoice,
  EventData,
  GameCatalog,
  MomentumState,
} from '../types';

export interface StreakTierInfo {
  tier: 'cold' | 'hot' | 'blazing' | 'unstoppable' | 'legend';
  label: string;
  multiplier: number;
  nextThreshold: number | null;
  nextLabel: string | null;
  progressPct: number;
  accentHex: string;
}

export interface NextYearHook {
  id: string;
  kind: 'promotion' | 'streak' | 'era' | 'rival' | 'wealth' | 'jackpot' | 'heir';
  label: string;
  detail: string;
  progressPct?: number;
  accentHex: string;
  urgent?: boolean;
}

export interface GambitOutcome {
  state: CharacterState;
  success: boolean;
  tier: 'bust' | 'win' | 'hot' | 'jackpot';
  label: string;
  message: string;
  creditsDelta: number;
  stake: number;
  multiplierApplied: number;
}

export interface NearMissGoal {
  id: string;
  label: string;
  currentText: string;
  targetText: string;
  progressPct: number;
}

const DEFAULT_MOMENTUM: MomentumState = {
  streak: 0,
  bestStreak: 0,
  shields: 0,
  yearsSinceWindfall: 0,
  lastGambitYear: undefined,
  lastGambitResult: null,
  totalJackpots: 0,
  lifetimeGambitNet: 0,
  milestoneFlags: [],
};

export function getMomentumState(state: CharacterState): MomentumState {
  const m = state.momentum;
  if (!m) return { ...DEFAULT_MOMENTUM, milestoneFlags: [] };
  return {
    streak: Math.max(0, Math.round(m.streak ?? 0)),
    bestStreak: Math.max(0, Math.round(m.bestStreak ?? 0)),
    shields: clamp(Math.round(m.shields ?? 0), 0, 2),
    yearsSinceWindfall: Math.max(0, Math.round(m.yearsSinceWindfall ?? 0)),
    lastGambitYear: m.lastGambitYear,
    lastGambitResult: m.lastGambitResult ?? null,
    totalJackpots: Math.max(0, Math.round(m.totalJackpots ?? 0)),
    lifetimeGambitNet: Math.round(m.lifetimeGambitNet ?? 0),
    milestoneFlags: Array.isArray(m.milestoneFlags) ? m.milestoneFlags : [],
  };
}

export function getStreakTierInfo(streak: number): StreakTierInfo {
  const s = Math.max(0, Math.round(streak));
  if (s >= 10) {
    return {
      tier: 'legend',
      label: 'Galactic Legend',
      multiplier: 2.25,
      nextThreshold: null,
      nextLabel: null,
      progressPct: 100,
      accentHex: '#FCD34D',
    };
  }
  if (s >= 7) {
    return {
      tier: 'unstoppable',
      label: 'Unstoppable',
      multiplier: 1.85,
      nextThreshold: 10,
      nextLabel: 'Galactic Legend (2.25x)',
      progressPct: Math.round(((s - 7) / 3) * 100),
      accentHex: '#FB923C',
    };
  }
  if (s >= 4) {
    return {
      tier: 'blazing',
      label: 'Blazing',
      multiplier: 1.5,
      nextThreshold: 7,
      nextLabel: 'Unstoppable (1.85x)',
      progressPct: Math.round(((s - 4) / 3) * 100),
      accentHex: '#F59E0B',
    };
  }
  if (s >= 2) {
    return {
      tier: 'hot',
      label: 'Hot Streak',
      multiplier: 1.25,
      nextThreshold: 4,
      nextLabel: 'Blazing (1.5x)',
      progressPct: Math.round(((s - 2) / 2) * 100),
      accentHex: '#E0A43E',
    };
  }
  return {
    tier: 'cold',
    label: s === 1 ? 'Spark' : 'Warming Up',
    multiplier: 1,
    nextThreshold: 2,
    nextLabel: 'Hot Streak (1.25x)',
    progressPct: Math.round((s / 2) * 100),
    accentHex: '#6BA8D9',
  };
}

/**
 * Updates Hot Streak momentum after an event choice resolves.
 * Winning outcomes boost the streak and grant a bonus credit surge once multiplier >= 1.25x.
 * Setbacks consume a Clutch Save shield before breaking the streak (high-tension mercy).
 */
export function applyMomentumFromOutcome(
  prevState: CharacterState,
  resolvedState: CharacterState,
  opts: { passed: boolean; eventId: string; isWindfall?: boolean; hadStatCheck?: boolean }
): CharacterState {
  if (!resolvedState.alive) return resolvedState;

  const m = getMomentumState(resolvedState.momentum ? resolvedState : prevState);
  const creditsDelta = resolvedState.credits - prevState.credits;
  const moraleDelta = resolvedState.stats.morale - prevState.stats.morale;
  const healthDelta = resolvedState.stats.health - prevState.stats.health;
  const meritDelta = (resolvedState.promotionMerit ?? 0) - (prevState.promotionMerit ?? 0);

  const severeSetback =
    !opts.passed ||
    healthDelta <= -10 ||
    moraleDelta <= -8 ||
    (creditsDelta <= -1500 && moraleDelta <= -2) ||
    (!prevState.prison && Boolean(resolvedState.prison));

  const isRoutineZeroRisk = opts.hadStatCheck === false && !opts.isWindfall;
  const minorFriction = healthDelta < 0 || moraleDelta < 0 || creditsDelta < 0;

  const positiveBeat =
    !severeSetback &&
    (opts.passed || creditsDelta > 0 || moraleDelta >= 3 || meritDelta > 0);

  let nextStreak = m.streak;
  let nextShields = m.shields;
  let nextBest = m.bestStreak;
  let bonusCredits = 0;
  let totalJackpots = m.totalJackpots;
  let yearsSinceWindfall = m.yearsSinceWindfall;
  const flags = new Set(m.milestoneFlags ?? []);
  const newLogs: CharacterState['chronicle'] = [];

  if (severeSetback) {
    if (m.shields > 0 && m.streak >= 3) {
      nextShields = m.shields - 1;
      newLogs.push({
        id: makeLogId('streak_shield', resolvedState.currentYear, resolvedState.age, resolvedState.chronicle.length + 1),
        year: resolvedState.currentYear,
        age: resolvedState.age,
        type: 'milestone',
        title: 'Clutch Save! Streak Preserved',
        body: `Your Momentum Shield absorbed a hard setback, keeping your ${m.streak}-choice streak alive.`,
      });
    } else {
      nextStreak = 0;
    }
  } else if (positiveBeat) {
    // Routine safe choices warm up streaks to x3; pushing into Blazing (x4+) requires real stat checks, windfalls, or gambits.
    // Above x5, playing it safe or taking minor hits cools momentum by 1 so high streaks stay genuinely tense!
    if (isRoutineZeroRisk && m.streak >= 3) {
      nextStreak = m.streak >= 6 ? m.streak - 1 : m.streak;
    } else if (m.streak >= 6 && minorFriction && !opts.isWindfall) {
      nextStreak = Math.max(4, m.streak - 1);
    } else {
      const streakStep = opts.isWindfall ? 2 : 1;
      nextStreak = m.streak + streakStep;
      nextBest = Math.max(nextBest, nextStreak);
    }
    // Grant Clutch Save shield when crossing 5 or 10 streak
    if (m.streak < 5 && nextStreak >= 5 && nextShields < 2) {
      nextShields += 1;
      newLogs.push({
        id: makeLogId('shield_earn', resolvedState.currentYear, resolvedState.age, resolvedState.chronicle.length + 1),
        year: resolvedState.currentYear,
        age: resolvedState.age,
        type: 'milestone',
        title: 'Clutch Save Shield Earned',
        body: `Hit a ${nextStreak}-choice Hot Streak! Your next setback will automatically be absorbed without resetting momentum.`,
      });
    } else if (m.streak < 10 && nextStreak >= 10 && nextShields < 2) {
      nextShields += 1;
    }

    const tierInfo = getStreakTierInfo(nextStreak);
    if (creditsDelta > 0 && tierInfo.multiplier > 1) {
      bonusCredits = Math.min(25000, Math.round(creditsDelta * (tierInfo.multiplier - 1)));
    }
    if (opts.isWindfall) {
      totalJackpots += 1;
      yearsSinceWindfall = 0;
    }
  }

  // Track notable lifetime credit/streak milestone flags for celebratory logs
  const finalCredits = resolvedState.credits + bonusCredits;
  if (finalCredits >= 100000 && !flags.has('cr_100k')) {
    flags.add('cr_100k');
    newLogs.push({
      id: makeLogId('ms_100k', resolvedState.currentYear, resolvedState.age, resolvedState.chronicle.length + 2),
      year: resolvedState.currentYear,
      age: resolvedState.age,
      type: 'milestone',
      title: 'Milestone: 100,000 Credits',
      body: `Your name now carries real weight across core banking Guilds.`,
    });
  } else if (finalCredits >= 1000000 && !flags.has('cr_1m')) {
    flags.add('cr_1m');
    newLogs.push({
      id: makeLogId('ms_1m', resolvedState.currentYear, resolvedState.age, resolvedState.chronicle.length + 2),
      year: resolvedState.currentYear,
      age: resolvedState.age,
      type: 'milestone',
      title: 'Milestone: Galactic Millionaire',
      body: `Seven figures secured! Few citizens in any era reach this crest.`,
    });
  }

  if (opts.eventId.startsWith('lucky_break_')) {
    yearsSinceWindfall = 0;
  }

  const nextMomentum: MomentumState = {
    ...m,
    streak: nextStreak,
    bestStreak: nextBest,
    shields: nextShields,
    yearsSinceWindfall,
    totalJackpots,
    milestoneFlags: Array.from(flags).slice(-24),
  };

  return {
    ...resolvedState,
    credits: finalCredits,
    // Record the actual settled receipt, including the earned momentum addition.
    peakCredits: Math.max(prevState.peakCredits, prevState.credits, resolvedState.peakCredits, finalCredits),
    momentum: nextMomentum,
    chronicle:
      newLogs.length > 0
        ? [...newLogs, ...resolvedState.chronicle].slice(0, 140)
        : resolvedState.chronicle,
  };
}

/**
 * Increments the windfall pity counter each galactic year so dry spells never drag.
 */
export function tickMomentumYear(state: CharacterState): CharacterState {
  if (!state.alive) return state;
  const m = getMomentumState(state);
  const cooledStreak = m.streak >= 9 ? m.streak - 1 : m.streak;
  return {
    ...state,
    momentum: {
      ...m,
      streak: cooledStreak,
      yearsSinceWindfall: m.yearsSinceWindfall + 1,
    },
  };
}

function makeChoice(
  id: string,
  label: string,
  text: string,
  opts: {
    credits_delta?: number;
    stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
    risk_hint?: string;
    death_chance?: number;
    galactic_heat_delta?: number;
    reputation_delta?: Record<string, number>;
  } = {}
): EventChoice {
  return {
    id,
    label,
    risk_hint: opts.risk_hint,
    success_outcome: {
      text,
      credits_delta: opts.credits_delta ?? 0,
      stat_changes: opts.stat_changes ?? {},
      death_chance: opts.death_chance ?? 0,
      heat_delta: opts.galactic_heat_delta,
      reputation_delta: opts.reputation_delta ?? {},
    },
  };
}

/**
 * Generates high-dopamine variable-ratio Lucky Break / Double-or-Nothing windfall events.
 * Uses a pity timer so players never go too long without a thrilling shot at a big win.
 */
export function evaluateLuckyBreakEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < 16) return null;
  const m = getMomentumState(state);
  const era = getEraById(catalog, state.eraId);
  const job = getJobById(catalog, state.currentJobId);
  const wealthScale = Math.max(1, Math.min(8, Math.round(Math.max(4000, state.credits) / 14000)));
  const pityBonus = m.yearsSinceWindfall >= 7 ? 0.55 : m.yearsSinceWindfall >= 4 ? 0.22 : 0.1;
  if (rng() > pityBonus) return null;

  const yr = state.currentYear;
  const roll = rng();
  const baseStake = Math.max(400, Math.round((job?.salary ?? 2600) * 0.22));
  const tierInfo = getStreakTierInfo(m.streak);
  const mult = tierInfo.multiplier;

  if (roll < 0.26 && state.age >= AGE_GATES.SABACC_GAMBLING) {
    const safePay = Math.round(2800 * wealthScale * mult);
    const bigPay = Math.round(9200 * wealthScale * mult);
    return {
      id: `lucky_break_sabacc_${yr}`,
      title: `High-Stakes Sabacc Invite`,
      category: 'personal',
      min_age: AGE_GATES.SABACC_GAMBLING,
      max_age: 150,
      force_sensitive_only: false,
      weight: 9,
      prompt: `A whispered message from the back room of a ${era?.shortName ?? 'local'} cantina offers a single seat at a sudden-death Sabacc pot. Your current multiplier is ${mult.toFixed(2)}x.`,
      choices: [
        makeChoice(
          'lb_sabacc_allin',
          `Push the Pot (${bigPay.toLocaleString()} cr upside)`,
          `You slap down an Idiot’s Array on the final shift! The room erupts as credits slide across the felt.`,
          {
            credits_delta: rng() < 0.56 ? bigPay : -Math.min(Math.max(0, state.credits), baseStake * 2),
            stat_changes: { morale: 12, charisma: 3 },
            risk_hint: 'High-stakes swing · ~56% win',
          }
        ),
        makeChoice(
          'lb_sabacc_side',
          `Take Guaranteed House Cut (+${safePay.toLocaleString()} cr)`,
          `You broker the table instead of gambling—pocketing a crisp, stress-free profit.`,
          { credits_delta: safePay, stat_changes: { morale: 5 }, risk_hint: 'Safe payout' }
        ),
      ],
    };
  }

  if (roll < 0.52) {
    const salvageSafe = Math.round(3200 * wealthScale * mult);
    const jackpot = Math.round(14500 * wealthScale * mult);
    return {
      id: `lucky_break_salvage_${yr}`,
      title: `Ghost Freighter Salvage Beacon`,
      category: 'career',
      min_age: 16,
      max_age: 150,
      force_sensitive_only: false,
      weight: 9,
      prompt: `Your sensors catch an unclaimed distress beacon drifting past the lane. Inside the hull waits intact cargo—or maybe a sealed vault worth a fortune.`,
      choices: [
        makeChoice(
          'lb_salvage_vault',
          `Crack the Sealed Vault (Up to +${jackpot.toLocaleString()} cr!)`,
          `The magnetic seal pops cleanly! Inside glints rare coaxium canisters and unmarked Republic ingots.`,
          {
            credits_delta: rng() < 0.6 ? jackpot : Math.round(salvageSafe * 0.4),
            stat_changes: { morale: 14, intellect: 3 },
            risk_hint: '60% mega jackpot · safe fallback',
          }
        ),
        makeChoice(
          'lb_salvage_sell',
          `Sell Beacon Coordinates (+${salvageSafe.toLocaleString()} cr)`,
          `A passing salvage guild pays top credit on the spot—clean, fast, zero risk.`,
          { credits_delta: salvageSafe, stat_changes: { morale: 6 }, risk_hint: 'Guaranteed win' }
        ),
      ],
    };
  }

  if (roll < 0.78) {
    const windfall = Math.round(4800 * wealthScale * mult);
    return {
      id: `lucky_break_patron_${yr}`,
      title: `Surprise HoloNet Break!`,
      category: 'personal',
      min_age: 16,
      max_age: 150,
      force_sensitive_only: false,
      weight: 9,
      prompt: `A raw holo-clip of your recent deeds goes wildly viral across the sector! Sponsors and influential patrons flood your inbox before dusk.`,
      choices: [
        makeChoice(
          'lb_patron_cash',
          `Sign Instant Sponsorship (+${windfall.toLocaleString()} cr)`,
          `Credits clear your account before the news cycle even turns over.`,
          { credits_delta: windfall, stat_changes: { morale: 10, charisma: 4 } }
        ),
        makeChoice(
          'lb_patron_clout',
          `Convert Hype Into Faction Standing`,
          `You decline fast cash to champion your faction openly—winning lasting prestige and cheers.`,
          {
            credits_delta: Math.round(windfall * 0.35),
            stat_changes: { charisma: 6, morale: 10 },
            reputation_delta: { [state.factionId]: 14 },
          }
        ),
      ],
    };
  }

  const dropPay = Math.round(11500 * wealthScale * mult);
  return {
    id: `lucky_break_relic_${yr}`,
    title: `Black-Market Relic Auction`,
    category: 'underworld',
    min_age: 16,
    max_age: 150,
    force_sensitive_only: false,
    weight: 9,
    prompt: `A hooded courier offers you first bid on an unverified locked crate stamped with pre-Republic markings. Inside could be scrap—or a priceless kyber artifact.`,
    choices: [
      makeChoice(
        'lb_relic_bid',
        `Open the Sealed Crate (-${baseStake.toLocaleString()} cr stake)`,
        `A soft cerulean gleam spills from the velvet lining. Collectors line up offering triple its weight in aurodium!`,
        {
          credits_delta: rng() < 0.62 ? dropPay : -baseStake,
          stat_changes: { morale: 15, intellect: 2 },
          galactic_heat_delta: 4,
          risk_hint: '62% jackpot · capped risk',
        }
      ),
      makeChoice(
        'lb_relic_broker',
        `Flip the Invitation (+${Math.round(2400 * wealthScale * mult).toLocaleString()} cr)`,
        `You sell your slot to an impatient Core collector and smile all the way to the docking bay.`,
        { credits_delta: Math.round(2400 * wealthScale * mult), stat_changes: { morale: 5 } }
      ),
    ],
  };
}

/**
 * Once-per-year tactile "Holo-Spin / High-Wire Gambit" action available right from the Life tab.
 * Optional annual bonus: always zero AP, even with no action points remaining.
 * A minor can only use the non-staked version.
 */
export function spinYearlyGambit(
  state: CharacterState,
  rng: RngFn = Math.random
): GambitOutcome {
  const m = getMomentumState(state);
  if (!state.alive || state.prison) {
    return {
      state,
      success: false,
      tier: 'bust',
      label: 'Unavailable',
      message: 'Available only while free and active.',
      creditsDelta: 0,
      stake: 0,
      multiplierApplied: 1,
    };
  }
  if (m.lastGambitYear === state.currentYear) {
    return {
      state,
      success: false,
      tier: 'bust',
      label: 'Already spun',
      message: 'Advance 1 year to unlock your next Holo-Spin.',
      creditsDelta: 0,
      stake: 0,
      multiplierApplied: 1,
    };
  }

  const tierInfo = getStreakTierInfo(m.streak);
  const mult = tierInfo.multiplier;
  const stake = state.age < 18 || state.credits < 200
    ? 0
    : Math.min(Math.max(150, Math.round(state.credits * 0.08)), 3500);

  const roll = rng();
  let tier: GambitOutcome['tier'] = 'win';
  let baseReward = 0;
  let label = '';
  let moraleDelta = 0;
  let streakDelta = 0;
  let shieldDelta = 0;
  let jackpotHit = 0;

  if (roll < 0.24) {
    tier = 'bust';
    baseReward = stake === 0 ? 0 : -stake;
    label = stake === 0 ? 'Dry Run' : 'Missed the Shift';
    moraleDelta = -3;
    streakDelta = 0; // Don't hard-punish players on optional spin if they have a shield
  } else if (roll < 0.68) {
    tier = 'win';
    baseReward = Math.max(220, Math.round((stake || 250) * 1.65 * mult));
    label = 'Clean Win';
    moraleDelta = 4;
    streakDelta = 1;
  } else if (roll < 0.91) {
    tier = 'hot';
    baseReward = Math.max(650, Math.round((stake || 320) * 3.1 * mult));
    label = 'Hot Drop!';
    moraleDelta = 9;
    streakDelta = 1;
  } else {
    tier = 'jackpot';
    baseReward = Math.max(2400, Math.round((stake || 450) * 6.5 * mult));
    label = 'GALACTIC JACKPOT!';
    moraleDelta = 18;
    streakDelta = 2;
    shieldDelta = 1;
    jackpotHit = 1;
  }

  const nextStreak =
    tier === 'bust'
      ? m.shields > 0
        ? m.streak
        : Math.max(0, m.streak - 2)
      : m.streak + streakDelta;
  const nextShields =
    tier === 'bust' && m.shields > 0
      ? m.shields - 1
      : clamp(m.shields + shieldDelta, 0, 2);

  const creditsDelta = baseReward;
  const nextCredits = state.credits + creditsDelta;
  const msg =
    tier === 'jackpot'
      ? `JACKPOT! +${creditsDelta.toLocaleString()} cr (${mult.toFixed(2)}x streak bonus) · +2 Streak & +1 Clutch Save!`
      : tier === 'hot'
        ? `Hot Drop! +${creditsDelta.toLocaleString()} cr (${mult.toFixed(2)}x bonus) · Streak climbing!`
        : tier === 'win'
          ? `Clean Win! +${creditsDelta.toLocaleString()} cr · Streak +1.`
          : stake === 0
            ? 'No payout this cycle—advance a year for a fresh spin.'
            : m.shields > 0
              ? `Missed (−${Math.abs(creditsDelta).toLocaleString()} cr), but your Clutch Save protected your streak!`
              : `Tough draw (−${Math.abs(creditsDelta).toLocaleString()} cr). Next year brings better odds.`;

  const logEntry = {
    id: makeLogId('holo_spin', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: (tier === 'jackpot' || tier === 'hot' ? 'milestone' : 'life') as 'milestone' | 'life',
    title: `Holo-Spin: ${label}`,
    body: msg,
  };

  return {
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, state.credits, nextCredits),
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + moraleDelta, 0, 100),
      },
      momentum: {
        ...m,
        streak: nextStreak,
        bestStreak: Math.max(m.bestStreak, nextStreak),
        shields: nextShields,
        lastGambitYear: state.currentYear,
        lastGambitResult: { tier, label, creditsDelta },
        totalJackpots: m.totalJackpots + jackpotHit,
        lifetimeGambitNet: m.lifetimeGambitNet + creditsDelta,
        yearsSinceWindfall: tier === 'jackpot' ? 0 : m.yearsSinceWindfall,
      },
      chronicle: [logEntry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    tier,
    label,
    message: msg,
    creditsDelta,
    stake,
    multiplierApplied: mult,
  };
}

/**
 * Computes crisp "One More Year" cliffhanger & near-miss teasers directly from live state.
 * Always surfaces the highest-tension reason to click Advance 1 Year right now.
 */
export function getNextYearHooks(state: CharacterState, catalog: GameCatalog): NextYearHook[] {
  if (!state.alive) return [];
  const hooks: NextYearHook[] = [];
  const m = getMomentumState(state);
  const tier = getStreakTierInfo(m.streak);

  // 1. Hot Streak / Next Multiplier hook
  if (m.streak >= 2) {
    hooks.push({
      id: 'streak',
      kind: 'streak',
      label: `${tier.label} · ${tier.multiplier.toFixed(2)}x`,
      detail:
        tier.nextThreshold !== null
          ? `${m.streak} win streak · ${tier.nextThreshold - m.streak} more to ${tier.nextLabel}`
          : `${m.streak} win streak · Max multiplier active${m.shields > 0 ? ` · ${m.shields} Shield` : ''}`,
      progressPct: tier.progressPct,
      accentHex: tier.accentHex,
      urgent: m.streak >= 4,
    });
  }

  // 2. Promotion Near-Miss
  const merit = Math.round(state.promotionMerit ?? 0);
  if (state.currentJobId && merit >= 35) {
    const job = getJobById(catalog, state.currentJobId);
    const target = Math.min(100, Math.max(60, (job?.rankTier ?? 1) >= 14 ? 85 : 65));
    const pct = Math.min(100, Math.round((merit / target) * 100));
    hooks.push({
      id: 'promotion',
      kind: 'promotion',
      label: pct >= 100 ? 'Promotion Ready!' : `Promotion ${pct}%`,
      detail:
        pct >= 100
          ? 'Advance 1 Year to check for rank elevation'
          : `${merit}/${target} merit — ${Math.max(1, target - merit)} more for next rank`,
      progressPct: pct,
      accentHex: pct >= 100 ? '#6EE7B7' : '#38BDF8',
      urgent: pct >= 85,
    });
  }

  // 3. Historic Turning Point Countdown
  const era = getEraById(catalog, state.eraId);
  const nextTp = (era?.galacticMilestones ?? [])
    .filter((ms) => ms.year > state.currentYear)
    .sort((a, b) => a.year - b.year)[0];
  if (nextTp && nextTp.year - state.currentYear <= 5) {
    const yrs = nextTp.year - state.currentYear;
    hooks.push({
      id: 'era',
      kind: 'era',
      label: yrs <= 1 ? 'Turning Point Next Yr!' : `Turning Point in ${yrs} yrs`,
      detail: `${nextTp.title ?? 'Galactic crisis approaching'}`,
      accentHex: '#F87171',
      urgent: yrs <= 2,
    });
  }

  // 4. Rival Story Chain Teaser
  const seen = new Set(state.triggeredUniqueEvents ?? []);
  if (seen.has('arc_chain_rival_1') && !seen.has('arc_chain_rival_2')) {
    hooks.push({
      id: 'rival',
      kind: 'rival',
      label: 'Act II Brewing',
      detail: state.age < 30 ? `Rival returns near Age 30` : 'Audit Crossfire imminent',
      accentHex: '#FB923C',
    });
  } else if (seen.has('arc_chain_rival_2') && !seen.has('arc_chain_rival_3')) {
    hooks.push({
      id: 'rival',
      kind: 'rival',
      label: 'Act III Finale Ahead',
      detail: state.age < 36 ? `Final Reckoning near Age 36` : 'Legacy charter showdown looms',
      accentHex: '#FBBF24',
      urgent: state.age >= 36,
    });
  }

  // 5. Heir Turning 18 Countdown
  const upcomingHeir = getPlayableChildren(state).find((c) => (c.age ?? 0) >= 14 && (c.age ?? 0) < 18);
  if (upcomingHeir) {
    const yrs = Math.max(1, 18 - (upcomingHeir.age ?? 14));
    hooks.push({
      id: 'heir',
      kind: 'heir',
      label: `${upcomingHeir.name} → Role in ${yrs} yr`,
      detail: 'Unlocks Fleet, Business & Political dynasty income',
      progressPct: Math.round((((upcomingHeir.age ?? 14) - 14) / 4) * 100),
      accentHex: '#A78BFA',
    });
  }

  // 6. Wealth Milestone Near-Miss
  const nextWealthTarget = [10000, 50000, 100000, 250000, 500000, 1000000, 5000000].find(
    (t) => t > state.credits
  );
  if (nextWealthTarget && state.credits >= nextWealthTarget * 0.55) {
    const pct = Math.min(99, Math.round((state.credits / nextWealthTarget) * 100));
    hooks.push({
      id: 'wealth',
      kind: 'wealth',
      label: `${(nextWealthTarget - state.credits).toLocaleString()} cr to ${
        nextWealthTarget >= 1000000 ? `${nextWealthTarget / 1000000}M` : `${nextWealthTarget / 1000}k`
      }`,
      detail: `${pct}% of next wealth crest`,
      progressPct: pct,
      accentHex: '#6EE7B7',
    });
  }

  // 7. Jackpot Pity Meter Rising
  if (state.age >= 16 && m.yearsSinceWindfall >= 4) {
    hooks.push({
      id: 'jackpot',
      kind: 'jackpot',
      label: m.yearsSinceWindfall >= 7 ? 'Lucky Break Primed!' : 'Luck Meter Heating',
      detail: `${m.yearsSinceWindfall} yrs since last windfall`,
      progressPct: Math.min(100, Math.round((m.yearsSinceWindfall / 7) * 100)),
      accentHex: '#FCD34D',
      urgent: m.yearsSinceWindfall >= 7,
    });
  }

  return hooks
    .sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0))
    .slice(0, 3);
}

/**
 * Surfaces 2–3 tight "Almost Unlocked" progress targets to spark instant replays / next-turn push.
 */
export function getNearMissGoals(state: CharacterState, catalog: GameCatalog): NearMissGoal[] {
  const goals: NearMissGoal[] = [];
  const m = getMomentumState(state);

  const nextStreakGoal = [5, 10, 15].find((t) => t > m.bestStreak) ?? 15;
  goals.push({
    id: 'streak_master',
    label: 'Streak Mastery',
    currentText: `Best ${m.bestStreak}`,
    targetText: `${nextStreakGoal}`,
    progressPct: Math.min(100, Math.round((m.bestStreak / nextStreakGoal) * 100)),
  });

  const ribCount = (state.unlockedRibbonIds ?? []).length;
  const totalRibbons = Math.max(12, catalog.life?.ribbons?.length ?? 20);
  goals.push({
    id: 'ribbons',
    label: 'Life Ribbons',
    currentText: `${ribCount}`,
    targetText: `${totalRibbons}`,
    progressPct: Math.min(100, Math.round((ribCount / totalRibbons) * 100)),
  });

  const nextRankTarget = Math.min(20, Math.max(state.highestRankTier ?? 1, 1) + 1);
  if ((state.highestRankTier ?? 1) < 20) {
    goals.push({
      id: 'rank',
      label: 'Apex Rank Climb',
      currentText: `Tier ${state.highestRankTier ?? 1}`,
      targetText: `Tier 20 (Next: ${nextRankTarget})`,
      progressPct: Math.min(100, Math.round(((state.highestRankTier ?? 1) / 20) * 100)),
    });
  }

  return goals.slice(0, 3);
}
