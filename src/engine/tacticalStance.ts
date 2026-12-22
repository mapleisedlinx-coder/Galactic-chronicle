/**
 * Galactic Chronicle v7.0.0 · Tactical Stance Triangle, Enemy Tells & Rival Showdown Engine
 *
 * Pure, deterministic combat core shared across Military Tactical Rounds,
 * Force Duels, and Proactive Rival Showdowns:
 *   - PRESS   (Aggressive Surge)   beats COUNTER (disrupts coiled timing)
 *   - GUARD   (Fortified Bulwark)  beats PRESS   (absorbs assault & punishes overextension)
 *   - COUNTER (Precision Riposte)  beats GUARD   (pierces defensive shell)
 *
 * Non-color state cues are built into every tell via symbol + label + recommended counter.
 */

export type TacticalStance = 'press' | 'guard' | 'counter';

export interface StanceMeta {
  id: TacticalStance;
  label: string;
  shortLabel: string;
  symbol: string;
  beats: TacticalStance;
  beatenBy: TacticalStance;
  summary: string;
}

export const STANCE_META: Record<TacticalStance, StanceMeta> = {
  press: {
    id: 'press',
    label: 'Press',
    shortLabel: 'PRESS',
    symbol: '▲',
    beats: 'counter',
    beatenBy: 'guard',
    summary: 'Overwhelms coiled Counter stances; deflected by Guard.',
  },
  guard: {
    id: 'guard',
    label: 'Guard',
    shortLabel: 'GUARD',
    symbol: '■',
    beats: 'press',
    beatenBy: 'counter',
    summary: 'Absorbs Press surges and retaliates; pierced by Counter.',
  },
  counter: {
    id: 'counter',
    label: 'Counter',
    shortLabel: 'COUNTER',
    symbol: '◆',
    beats: 'guard',
    beatenBy: 'press',
    summary: 'Breaks through Guard shells for high momentum; disrupted by Press.',
  },
};

export interface StanceMatchupResult {
  outcome: 'advantage' | 'disadvantage' | 'clash';
  label: string;
  damageMultiplier: number;
  incomingMultiplier: number;
  momentumGain: number;
  staggeredEnemy: boolean;
}

export interface EnemyTellProfile {
  stance: TacticalStance;
  symbol: string;
  label: string;
  tellText: string;
  counterStance: TacticalStance;
  counterHint: string;
}

export function getCounterStance(enemyStance: TacticalStance): TacticalStance {
  return STANCE_META[enemyStance].beatenBy;
}

export function evaluateStanceAdvantage(
  playerStance: TacticalStance,
  enemyStance: TacticalStance,
): StanceMatchupResult {
  if (STANCE_META[playerStance].beats === enemyStance) {
    return {
      outcome: 'advantage',
      label: `${STANCE_META[playerStance].label} breaks ${STANCE_META[enemyStance].label}`,
      damageMultiplier: 1.4,
      incomingMultiplier: 0.62,
      momentumGain: 34,
      staggeredEnemy: true,
    };
  }
  if (STANCE_META[enemyStance].beats === playerStance) {
    return {
      outcome: 'disadvantage',
      label: `${STANCE_META[enemyStance].label} punishes ${STANCE_META[playerStance].label}`,
      damageMultiplier: 0.72,
      incomingMultiplier: 1.32,
      momentumGain: 10,
      staggeredEnemy: false,
    };
  }
  return {
    outcome: 'clash',
    label: `Even ${STANCE_META[playerStance].label} clash`,
    damageMultiplier: 1.0,
    incomingMultiplier: 0.95,
    momentumGain: 20,
    staggeredEnemy: false,
  };
}

/** Map legacy ForceDuelSession.enemyStance onto the v7.0 Stance Triangle */
export function mapForceDuelStanceToTriangle(
  enemyStance: 'overhead' | 'defensive_wall' | 'flurry' | 'heavy_blow' | 'force_surge' | string,
): EnemyTellProfile {
  if (enemyStance === 'defensive_wall') {
    return buildEnemyTell('guard', 'Fortified Soresu Shell — blade locked tight across center line.');
  }
  if (enemyStance === 'force_surge') {
    return buildEnemyTell('counter', 'Coiled Force Riposte — waiting to redirect a guarded parry.');
  }
  return buildEnemyTell('press', 'Aggressive Assault — full momentum committed forward.');
}

/** Map legacy MilitaryBattleSession.enemyIntent onto the v7.0 Stance Triangle */
export function mapMilitaryIntentToTriangle(
  enemyIntent: string,
): EnemyTellProfile {
  if (
    enemyIntent === 'shield_wall' ||
    enemyIntent === 'fortify_shields' ||
    enemyIntent === 'dig_in' ||
    enemyIntent === 'defensive_screen'
  ) {
    return buildEnemyTell('guard', 'Hardened defensive formation holding fire lanes.');
  }
  if (
    enemyIntent === 'flank_ambush' ||
    enemyIntent === 'feint_retreat' ||
    enemyIntent === 'ambush_trap' ||
    enemyIntent === 'vulnerable_opening'
  ) {
    return buildEnemyTell('counter', 'Coiled counter-ambush reading your formation.');
  }
  return buildEnemyTell('press', 'Heavy forward push committing primary firepower.');
}

export function buildEnemyTell(
  stance: TacticalStance,
  tellText: string,
): EnemyTellProfile {
  const meta = STANCE_META[stance];
  const counter = STANCE_META[getCounterStance(stance)];
  return {
    stance,
    symbol: meta.symbol,
    label: `${meta.symbol} ${meta.label.toUpperCase()} TELL`,
    tellText,
    counterStance: counter.id,
    counterHint: `Counter with ${counter.symbol} ${counter.label}`,
  };
}

export interface RivalShowdownRoundLog {
  round: number;
  playerStance: TacticalStance | 'overdrive';
  enemyStance: TacticalStance;
  matchup: StanceMatchupResult['outcome'] | 'overdrive';
  damageDealt: number;
  damageTaken: number;
  summary: string;
}

export interface RivalShowdownSession {
  id: string;
  dispatchId: string;
  rivalId: string;
  rivalName: string;
  rivalTitle: string;
  location: string;
  round: number;
  maxRounds: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  playerPower: number;
  enemyPower: number;
  momentum: number; // 0..100; 100 unlocks Overdrive Finisher
  overdriveUsed: boolean;
  enemyTell: EnemyTellProfile;
  outcome: 'ongoing' | 'victory' | 'defeat' | 'truce';
  countersLanded: number;
  log: RivalShowdownRoundLog[];
}

const SHOWDOWN_TELLS: Record<TacticalStance, string[]> = {
  press: [
    'Steps forward with weapon raised — committing to a reckless rush.',
    'Overcharges primary weapon for an all-out frontal surge.',
  ],
  guard: [
    'Drops low behind cover, locking in a disciplined defensive brace.',
    'Raises shield guard and waits to deflect a careless assault.',
  ],
  counter: [
    'Circles half-turned with blade angled — baiting a guarded stall.',
    'Tracks your stance shifts closely, coiled to spring a riposte.',
  ],
};

function pickNextEnemyTell(seed: number, round: number, prev?: TacticalStance): EnemyTellProfile {
  const stances: TacticalStance[] = ['press', 'guard', 'counter'];
  const rawIdx = Math.abs(seed + round * 7) % 3;
  let chosen = stances[rawIdx];
  if (prev && chosen === prev && round % 2 === 0) {
    chosen = stances[(rawIdx + 1) % 3];
  }
  const pool = SHOWDOWN_TELLS[chosen];
  const tell = pool[Math.abs(seed + round) % pool.length];
  return buildEnemyTell(chosen, tell);
}

export function createRivalShowdownSession(params: {
  dispatchId: string;
  rivalId: string;
  rivalName: string;
  rivalTitle: string;
  location: string;
  playerCombat: number;
  playerHealth: number;
  rivalThreat?: number; // 1..100
  seed?: number;
}): RivalShowdownSession {
  const threat = Math.max(20, Math.min(95, Math.round(params.rivalThreat ?? 48)));
  const playerMaxHp = Math.max(70, Math.min(140, 75 + Math.round(params.playerHealth * 0.45)));
  const enemyMaxHp = Math.max(70, Math.min(145, 70 + Math.round(threat * 0.65)));
  const playerPower = Math.max(12, Math.round(14 + params.playerCombat * 0.24));
  const enemyPower = Math.max(10, Math.round(11 + threat * 0.2));
  const seed = params.seed ?? (params.rivalName.length * 17 + threat);

  return {
    id: `showdown_${params.rivalId}_${seed}`,
    dispatchId: params.dispatchId,
    rivalId: params.rivalId,
    rivalName: params.rivalName,
    rivalTitle: params.rivalTitle,
    location: params.location,
    round: 1,
    maxRounds: 7,
    playerHp: playerMaxHp,
    playerMaxHp,
    enemyHp: enemyMaxHp,
    enemyMaxHp,
    playerPower,
    enemyPower,
    momentum: 25,
    overdriveUsed: false,
    enemyTell: pickNextEnemyTell(seed, 1),
    outcome: 'ongoing',
    countersLanded: 0,
    log: [],
  };
}

export function resolveRivalShowdownRound(
  session: RivalShowdownSession,
  playerStance: TacticalStance,
): RivalShowdownSession {
  if (session.outcome !== 'ongoing') return session;

  const enemyStance = session.enemyTell.stance;
  const matchup = evaluateStanceAdvantage(playerStance, enemyStance);

  const damageDealt = Math.max(6, Math.round(session.playerPower * matchup.damageMultiplier));
  const damageTaken = Math.max(4, Math.round(session.enemyPower * matchup.incomingMultiplier));

  const nextEnemyHp = Math.max(0, session.enemyHp - damageDealt);
  const nextPlayerHp = nextEnemyHp <= 0 ? session.playerHp : Math.max(0, session.playerHp - damageTaken);
  const nextMomentum = Math.min(100, session.momentum + matchup.momentumGain);
  const nextCounters = session.countersLanded + (matchup.outcome === 'advantage' ? 1 : 0);

  let outcome: RivalShowdownSession['outcome'] = 'ongoing';
  if (nextEnemyHp <= 0) outcome = 'victory';
  else if (nextPlayerHp <= 0) outcome = 'defeat';
  else if (session.round >= session.maxRounds) {
    outcome = nextEnemyHp <= nextPlayerHp ? 'victory' : 'defeat';
  }

  const nextRound = outcome === 'ongoing' ? session.round + 1 : session.round;
  const seed = session.rivalName.length * 13 + session.enemyMaxHp;
  const nextTell =
    outcome === 'ongoing'
      ? pickNextEnemyTell(seed, nextRound, enemyStance)
      : session.enemyTell;

  const summary =
    matchup.outcome === 'advantage'
      ? `${STANCE_META[playerStance].symbol} ${matchup.label}! Dealt ${damageDealt} dmg${nextEnemyHp > 0 ? `, took ${damageTaken}` : ''} (+${matchup.momentumGain} Momentum).`
      : matchup.outcome === 'disadvantage'
        ? `${STANCE_META[enemyStance].symbol} ${matchup.label}. Dealt ${damageDealt} dmg, took ${damageTaken}.`
        : `Even ${STANCE_META[playerStance].label} exchange — dealt ${damageDealt} dmg, took ${damageTaken} (+${matchup.momentumGain} Momentum).`;

  return {
    ...session,
    round: nextRound,
    playerHp: nextPlayerHp,
    enemyHp: nextEnemyHp,
    momentum: nextMomentum,
    enemyTell: nextTell,
    outcome,
    countersLanded: nextCounters,
    log: [
      {
        round: session.round,
        playerStance,
        enemyStance,
        matchup: matchup.outcome,
        damageDealt,
        damageTaken: nextEnemyHp <= 0 ? 0 : damageTaken,
        summary,
      },
      ...session.log,
    ],
  };
}

export function unleashRivalOverdrive(session: RivalShowdownSession): RivalShowdownSession {
  if (session.outcome !== 'ongoing' || session.momentum < 100) return session;

  const damageDealt = Math.max(24, Math.round(session.playerPower * 2.15));
  const nextEnemyHp = Math.max(0, session.enemyHp - damageDealt);
  const outcome: RivalShowdownSession['outcome'] = nextEnemyHp <= 0 ? 'victory' : 'ongoing';
  const nextRound = outcome === 'ongoing' ? Math.min(session.maxRounds, session.round + 1) : session.round;
  const seed = session.rivalName.length * 19 + session.enemyMaxHp;

  return {
    ...session,
    round: nextRound,
    enemyHp: nextEnemyHp,
    momentum: 0,
    overdriveUsed: true,
    enemyTell: outcome === 'ongoing' ? pickNextEnemyTell(seed, nextRound, session.enemyTell.stance) : session.enemyTell,
    outcome,
    log: [
      {
        round: session.round,
        playerStance: 'overdrive',
        enemyStance: session.enemyTell.stance,
        matchup: 'overdrive',
        damageDealt,
        damageTaken: 0,
        summary: `★ OVERDRIVE FINISHER! Shattered ${session.rivalName}’s stance for ${damageDealt} unblocked damage.`,
      },
      ...session.log,
    ],
  };
}

export function offerRivalTruce(session: RivalShowdownSession): RivalShowdownSession {
  if (session.outcome !== 'ongoing') return session;
  return {
    ...session,
    outcome: 'truce',
    log: [
      {
        round: session.round,
        playerStance: 'guard',
        enemyStance: session.enemyTell.stance,
        matchup: 'clash',
        damageDealt: 0,
        damageTaken: 0,
        summary: `Lowered weapons and struck a tense stand-down with ${session.rivalName}.`,
      },
      ...session.log,
    ],
  };
}
