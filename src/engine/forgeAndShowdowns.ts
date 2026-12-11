import forgeUpgradesJson from '../data/forge_upgrades.json';
import {
  AGE_GATES,
  checkForceDuelAccess,
  checkSabaccAccess,
  checkStarshipHomeAccess,
} from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { getCanonDivergenceBonusSummary } from './canonDivergence';
import { recordNemesisEncounter } from './chronicleSystems';
import { getLivingCompanionBonuses } from './livingCompanions';
import type {
  BeskarArmorBuild,
  CharacterState,
  ShadowRivalDossier,
  StarshipDeckModuleId,
  TacticalShowdownMode,
  TacticalShowdownStats,
} from './types';

export interface BeskarAlloyDef {
  id: string;
  name: string;
  cost: number;
  combatBonus: number;
  defenseBonus: number;
  plateHex: string;
  sheenHex: string;
  summary: string;
}

export interface ClanSignetDef {
  id: string;
  name: string;
  cost: number;
  charismaBonus: number;
  accentHex: string;
  summary: string;
}

export interface BeskarModuleDef {
  id: string;
  name: string;
  cost: number;
  showdownBonus: number;
  summary: string;
}

export interface StarshipDeckModuleDef {
  id: StarshipDeckModuleId;
  name: string;
  deckZone: string;
  cost: number;
  smugglingYieldBonusPct: number;
  heatReduction: number;
  showdownBonus: number;
  summary: string;
}

const RAW_FORGE = forgeUpgradesJson as unknown as {
  beskarAlloys: BeskarAlloyDef[];
  clanSignets: ClanSignetDef[];
  tacticalModules: BeskarModuleDef[];
  starshipDeckModules: StarshipDeckModuleDef[];
};

export const BESKAR_ALLOYS = RAW_FORGE.beskarAlloys;
export const CLAN_SIGNETS = RAW_FORGE.clanSignets;
export const BESKAR_TACTICAL_MODULES = RAW_FORGE.tacticalModules;
export const STARSHIP_DECK_MODULES = RAW_FORGE.starshipDeckModules;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function forgeBeskarArmorSet(
  state: CharacterState,
  options: {
    alloyId: string;
    signetId: string;
    moduleId: string;
    customName?: string;
  }
): { state: CharacterState; success: boolean; message: string; armor?: BeskarArmorBuild } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot forge armor.' };
  }
  if (state.age < 14) {
    return { state, success: false, message: 'Must be age 14+ to forge custom Beskar armor.' };
  }
  const alloy = BESKAR_ALLOYS.find((a) => a.id === options.alloyId) ?? BESKAR_ALLOYS[0];
  const signet = CLAN_SIGNETS.find((s) => s.id === options.signetId) ?? CLAN_SIGNETS[0];
  const mod = BESKAR_TACTICAL_MODULES.find((m) => m.id === options.moduleId) ?? BESKAR_TACTICAL_MODULES[0];

  const totalCost = alloy.cost + signet.cost + mod.cost;
  if (state.credits < totalCost) {
    return {
      state,
      success: false,
      message: `Need ${totalCost.toLocaleString()} cr to forge this Beskar armor set.`,
    };
  }

  const cleanName =
    options.customName && options.customName.trim()
      ? options.customName.trim().slice(0, 44)
      : `${signet.name.split(' ')[0]} Beskar Cuirass`;

  const armor: BeskarArmorBuild = {
    id: `beskar_${Date.now().toString(36)}`,
    customName: cleanName,
    alloyId: alloy.id,
    alloyName: alloy.name,
    signetId: signet.id,
    signetName: signet.name,
    moduleId: mod.id,
    moduleName: mod.name,
    plateHex: alloy.plateHex,
    accentHex: signet.accentHex,
    combatBonus: alloy.combatBonus,
    defenseBonus: alloy.defenseBonus,
    charismaBonus: signet.charismaBonus,
    showdownBonus: mod.showdownBonus,
    forgedYear: state.currentYear,
    forgedByName: state.name,
  };

  const nextState: CharacterState = {
    ...state,
    credits: state.credits - totalCost,
    beskarArmorForge: armor,
    stats: {
      ...state.stats,
      combat: clamp(state.stats.combat + Math.min(4, Math.ceil(alloy.combatBonus / 4)), 0, 100),
      charisma: clamp(state.stats.charisma + Math.min(3, Math.ceil(signet.charismaBonus / 3)), 0, 100),
      morale: clamp(state.stats.morale + 6, 0, 100),
    },
    chronicle: [
      {
        id: makeMonotonicChronicleId('beskar', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Forged Beskar Armor: ${armor.customName}`,
        body: `Hammered ${alloy.name} bearing the ${signet.name} and fitted with ${mod.name} for ${totalCost.toLocaleString()} cr (+${armor.combatBonus} Combat, +${armor.defenseBonus} Defense, +${armor.showdownBonus} Showdown Edge).`,
      },
      ...state.chronicle,
    ].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    armor,
    message: `Forged "${armor.customName}" (${alloy.name} · ${mod.name})!`,
  };
}

export function installStarshipDeckModule(
  state: CharacterState,
  moduleId: StarshipDeckModuleId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot refit starships.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Starship deck refits are unavailable while imprisoned.' };
  }
  const shipGate = checkStarshipHomeAccess(state);
  if (!shipGate.allowed) {
    return {
      state,
      success: false,
      message: shipGate.reason ?? `Requires Age ${AGE_GATES.STARSHIP_COMMAND}+ to refit starships.`,
    };
  }
  if ((state.ownedStarshipIds ?? []).length === 0) {
    return {
      state,
      success: false,
      message: 'Purchase a starship first before installing custom deck modules.',
    };
  }
  const def = STARSHIP_DECK_MODULES.find((m) => m.id === moduleId);
  if (!def) {
    return { state, success: false, message: `Unknown starship deck module: ${moduleId}` };
  }
  const current = state.starshipDeckModules ?? [];
  if (current.includes(moduleId)) {
    return { state, success: false, message: `${def.name} is already installed on your ship.` };
  }
  if (state.credits < def.cost) {
    return {
      state,
      success: false,
      message: `Need ${def.cost.toLocaleString()} cr to install ${def.name}.`,
    };
  }

  const nextState: CharacterState = {
    ...state,
    credits: state.credits - def.cost,
    starshipDeckModules: [...current, moduleId],
    stats: {
      ...state.stats,
      intellect: clamp(state.stats.intellect + 1, 0, 100),
      morale: clamp(state.stats.morale + 4, 0, 100),
    },
    chronicle: [
      {
        id: makeMonotonicChronicleId('shipmod', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Starship Refit: ${def.name}`,
        body: `Installed ${def.name} in the ${def.deckZone} for ${def.cost.toLocaleString()} cr (+${def.smugglingYieldBonusPct}% smuggling yield, -${def.heatReduction} heat, +${def.showdownBonus} Blockade/Showdown edge).`,
      },
      ...state.chronicle,
    ].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    message: `Installed ${def.name} in your ship's ${def.deckZone}!`,
  };
}

export function getStarshipDeckBonuses(state: CharacterState): {
  installedIds: StarshipDeckModuleId[];
  smugglingYieldBonusPct: number;
  heatReduction: number;
  showdownBonus: number;
} {
  const installedIds = state.starshipDeckModules ?? [];
  let smugglingYieldBonusPct = 0;
  let heatReduction = 0;
  let showdownBonus = 0;
  for (const id of installedIds) {
    const def = STARSHIP_DECK_MODULES.find((m) => m.id === id);
    if (!def) continue;
    smugglingYieldBonusPct += def.smugglingYieldBonusPct;
    heatReduction += def.heatReduction;
    showdownBonus += def.showdownBonus;
  }
  return { installedIds, smugglingYieldBonusPct, heatReduction, showdownBonus };
}

// ============================================================================
// 30-SECOND TACTICAL SHOWDOWNS (DUEL · SENATE · BLOCKADE · SABACC)
// ============================================================================

export interface TacticalMoveDef {
  id: string;
  label: string;
  tag: string;
  beats: string;
  summary: string;
  bonusSource?: string;
}

export const TACTICAL_SHOWDOWN_MOVES: Record<TacticalShowdownMode, TacticalMoveDef[]> = {
  duel: [
    {
      id: 'soresu',
      label: 'Form III: Soresu Ward',
      tag: 'Defense',
      beats: 'juyo',
      summary: 'Tight blade guard deflects ferocious strikes and drains rival stamina.',
    },
    {
      id: 'makashi',
      label: 'Form II: Makashi Riposte',
      tag: 'Precision',
      beats: 'soresu',
      summary: 'Surgical feints pierce defensive guards with minimal energy.',
    },
    {
      id: 'djem_so',
      label: 'Form V: Djem So Counter',
      tag: 'Power',
      beats: 'makashi',
      summary: 'Heavy kinetic counter-cuts overwhelm finesse duelists.',
    },
    {
      id: 'juyo',
      label: 'Form VII: Juyo Assault',
      tag: 'Fury',
      beats: 'djem_so',
      summary: 'Unpredictable high-tempo flurry shatters slow power stances.',
    },
  ],
  senate: [
    {
      id: 'filibuster',
      label: 'Constitutional Filibuster',
      tag: 'Procedure',
      beats: 'whip',
      summary: 'Tie up hostile bills in Core Worlds procedural subcommittees.',
    },
    {
      id: 'blackmail',
      label: 'Backroom Shadow Dossier',
      tag: 'Leverage',
      beats: 'filibuster',
      summary: 'Quietly slide encrypted financial records across the rival pod.',
    },
    {
      id: 'holo_appeal',
      label: 'Live HoloNet Appeal',
      tag: 'Populist',
      beats: 'blackmail',
      summary: 'Expose dirty backroom threats live to trillions of citizens.',
    },
    {
      id: 'whip',
      label: 'Coalition Sector Whip',
      tag: 'Votes',
      beats: 'holo_appeal',
      summary: 'Lock down disciplined delegation blocs before emotional speeches land.',
    },
  ],
  blockade: [
    {
      id: 'ghost_drift',
      label: 'Sensor-Ghost Drift',
      tag: 'Stealth',
      beats: 'ram',
      summary: 'Kill main thrusters and coast through debris past picket radars.',
    },
    {
      id: 'slingshot',
      label: 'Gravity Well Slingshot',
      tag: 'Speed',
      beats: 'ghost_drift',
      summary: 'Whip around a moon to overtake slow stealth cordons.',
    },
    {
      id: 'micro_jump',
      label: 'Tactical Micro-Jump',
      tag: 'Precision',
      beats: 'slingshot',
      summary: 'Snap-jump past Interdictor cones before pursuit locks vectors.',
    },
    {
      id: 'ram',
      label: 'Shield-Forward Broadside',
      tag: 'Firepower',
      beats: 'micro_jump',
      summary: 'Divert shields forward and blast interceptors off the exit lane.',
    },
  ],
  sabacc: [
    {
      id: 'pure_stand',
      label: 'Hold Pure Sabacc',
      tag: 'Discipline',
      beats: 'bluff_raise',
      summary: 'Call the table calmly and let overconfident bluffers burn chips.',
    },
    {
      id: 'draw_sylop',
      label: 'Draw From Shift Deck',
      tag: 'Calculation',
      beats: 'pure_stand',
      summary: 'Count card probabilities to chase a winning Idiot’s Array.',
    },
    {
      id: 'shift_token',
      label: 'Play Shift-Token Trick',
      tag: 'Sleight',
      beats: 'draw_sylop',
      summary: 'Force a sudden hand-swap right after the opponent draws high.',
    },
    {
      id: 'bluff_raise',
      label: 'All-In Shadow Bluff',
      tag: 'Intimidation',
      beats: 'shift_token',
      summary: 'Push a towering pot that forces cautious tricksters to fold.',
    },
  ],
};

export interface TacticalShowdownSession {
  mode: TacticalShowdownMode;
  opponentName: string;
  opponentTitle: string;
  opponentPower: number;
  rivalId: string | null;
  stakeCredits: number;
  round: number;
  maxRounds: number;
  playerMomentum: number; // 0..100 (start 50)
  playerEdgeBonus: number;
  activeGearPerks: string[];
  finished: boolean;
  won: boolean | null;
  roundLog: Array<{
    round: number;
    playerMoveLabel: string;
    enemyMoveLabel: string;
    advantage: 'counter' | 'countered' | 'even';
    momentumDelta: number;
    narration: string;
  }>;
}

export function createTacticalShowdownSession(
  state: CharacterState,
  mode: TacticalShowdownMode,
  rival?: ShadowRivalDossier | null
): TacticalShowdownSession {
  const deckBonuses = getStarshipDeckBonuses(state);
  const canonBonuses = getCanonDivergenceBonusSummary(state);
  const companionBonuses = getLivingCompanionBonuses(state);
  const beskar = state.beskarArmorForge;
  const activeGearPerks: string[] = [];

  let baseStat = 50;
  let edgeBonus = canonBonuses.showdownCloutBonus + Math.min(14, companionBonuses.showdownBonus);
  if (canonBonuses.count > 0) {
    activeGearPerks.push(`Canon Clout (+${canonBonuses.showdownCloutBonus})`);
  }
  if (companionBonuses.showdownBonus > 0) {
    activeGearPerks.push(`Crew Support (+${Math.min(14, companionBonuses.showdownBonus)})`);
  }

  if (mode === 'duel') {
    baseStat = Math.round(state.stats.combat * 0.7 + (state.forceSensitive ? state.forceLevel * 0.35 : state.stats.intellect * 0.25));
    if (beskar) {
      edgeBonus += beskar.showdownBonus + Math.round(beskar.combatBonus * 0.5);
      activeGearPerks.push(`${beskar.customName} (+${beskar.showdownBonus})`);
    }
  } else if (mode === 'senate') {
    baseStat = Math.round(state.stats.charisma * 0.65 + state.stats.intellect * 0.35);
    if (beskar) {
      edgeBonus += beskar.charismaBonus;
      activeGearPerks.push(`${beskar.signetName} (+${beskar.charismaBonus})`);
    }
  } else if (mode === 'blockade') {
    baseStat = Math.round(state.stats.intellect * 0.5 + state.stats.combat * 0.5);
    if (deckBonuses.showdownBonus > 0) {
      edgeBonus += deckBonuses.showdownBonus;
      activeGearPerks.push(`Ship Deck Mods (+${deckBonuses.showdownBonus})`);
    }
  } else {
    baseStat = Math.round(state.stats.charisma * 0.55 + state.stats.intellect * 0.45);
    if (deckBonuses.installedIds.includes('hidden_smuggling_hold')) {
      edgeBonus += 8;
      activeGearPerks.push('Hidden Smuggling Hold (+8)');
    }
    if ((state.underworldNetwork?.routesControlledCount ?? 0) >= 2) {
      edgeBonus += 6;
      activeGearPerks.push('Syndicate Table Clout (+6)');
    }
  }

  const defaultOpponents: Record<TacticalShowdownMode, { name: string; title: string; power: number; stake: number }> = {
    duel: { name: 'Vanguard Blade-Master', title: 'Rival Sector Duelist', power: 68, stake: 12000 },
    senate: { name: 'Senator Orson Krell', title: 'Core Bloc Whip', power: 66, stake: 14000 },
    blockade: { name: 'Captain Vane’s Interdictor', title: 'Customs Blockade Wing', power: 70, stake: 16000 },
    sabacc: { name: 'Lady Sira of Canto Bight', title: 'High-Roller Sabacc Shark', power: 65, stake: 15000 },
  };

  const opponentPower = rival ? rival.powerRating : defaultOpponents[mode].power;
  const relativeStatEdge = Math.round((baseStat - opponentPower) * 0.35);

  return {
    mode,
    opponentName: rival?.name ?? defaultOpponents[mode].name,
    opponentTitle: rival?.title ?? defaultOpponents[mode].title,
    opponentPower,
    rivalId: rival?.id ?? null,
    stakeCredits: rival?.bountyReward ?? defaultOpponents[mode].stake,
    round: 1,
    maxRounds: 3,
    playerMomentum: 50,
    playerEdgeBonus: clamp(edgeBonus + relativeStatEdge, -15, 28),
    activeGearPerks,
    finished: false,
    won: null,
    roundLog: [],
  };
}

export function resolveTacticalShowdownRound(
  session: TacticalShowdownSession,
  playerMoveId: string,
  rng: () => number = Math.random
): TacticalShowdownSession {
  if (session.finished) return session;
  const moves = TACTICAL_SHOWDOWN_MOVES[session.mode];
  const playerMove = moves.find((m) => m.id === playerMoveId) ?? moves[0];
  const enemyMove = moves[Math.floor(rng() * moves.length) % moves.length];

  let advantage: 'counter' | 'countered' | 'even' = 'even';
  let baseDelta = 0;
  if (playerMove.beats === enemyMove.id) {
    advantage = 'counter';
    baseDelta = 18;
  } else if (enemyMove.beats === playerMove.id) {
    advantage = 'countered';
    baseDelta = -14;
  } else {
    baseDelta = 2;
  }

  const variance = Math.round((rng() - 0.45) * 10);
  const edgeShift = Math.round(session.playerEdgeBonus * 0.45);
  const momentumDelta = baseDelta + edgeShift + variance;
  const nextMomentum = clamp(session.playerMomentum + momentumDelta, 0, 100);

  const narration =
    advantage === 'counter'
      ? `Your ${playerMove.label} cleanly countered ${session.opponentName}'s ${enemyMove.label} (+${momentumDelta} momentum).`
      : advantage === 'countered'
        ? `${session.opponentName}'s ${enemyMove.label} caught your ${playerMove.label} off-balance (${momentumDelta >= 0 ? `+${momentumDelta}` : momentumDelta} momentum).`
        : `Deadlock clash: ${playerMove.label} met ${enemyMove.label} (${momentumDelta >= 0 ? `+${momentumDelta}` : momentumDelta} momentum).`;

  const nextLog = [
    ...session.roundLog,
    {
      round: session.round,
      playerMoveLabel: playerMove.label,
      enemyMoveLabel: enemyMove.label,
      advantage,
      momentumDelta,
      narration,
    },
  ];

  const isLastRound = session.round >= session.maxRounds || nextMomentum >= 92 || nextMomentum <= 8;
  const won = isLastRound ? nextMomentum >= 50 : null;

  return {
    ...session,
    round: isLastRound ? session.round : session.round + 1,
    playerMomentum: nextMomentum,
    finished: isLastRound,
    won,
    roundLog: nextLog,
  };
}

export function applyTacticalShowdownOutcome(
  state: CharacterState,
  session: TacticalShowdownSession
): { state: CharacterState; creditsDelta: number; meritDelta: number; summary: string } {
  const gate =
    session.mode === 'sabacc'
      ? checkSabaccAccess(state)
      : session.mode === 'senate'
        ? state.age < AGE_GATES.SENATE_FLOOR_POLITICS
          ? {
              allowed: false,
              reason: `Senate Debate showdowns require Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`,
            }
          : { allowed: true, reason: null }
        : checkForceDuelAccess(state);
  if (!gate.allowed) {
    return {
      state,
      creditsDelta: 0,
      meritDelta: 0,
      summary: gate.reason ?? 'Too young for tactical showdowns.',
    };
  }
  const won = Boolean(session.won);
  const creditsDelta = won ? session.stakeCredits : -Math.min(state.credits, Math.round(session.stakeCredits * 0.25));
  const meritDelta = won ? 10 : 2;
  const prevStats: TacticalShowdownStats = state.tacticalShowdownStats ?? {
    totalWins: 0,
    totalLosses: 0,
    winsByMode: { duel: 0, senate: 0, blockade: 0, sabacc: 0 },
  };
  const nextStats: TacticalShowdownStats = {
    totalWins: prevStats.totalWins + (won ? 1 : 0),
    totalLosses: prevStats.totalLosses + (won ? 0 : 1),
    winsByMode: {
      ...prevStats.winsByMode,
      [session.mode]: (prevStats.winsByMode[session.mode] ?? 0) + (won ? 1 : 0),
    },
    lastShowdownYear: state.currentYear,
  };

  const modeTitle: Record<TacticalShowdownMode, string> = {
    duel: 'Stance Duel',
    senate: 'Senate Debate',
    blockade: 'Blockade Run',
    sabacc: 'High-Stakes Sabacc',
  };

  const summary = won
    ? `Won the ${modeTitle[session.mode]} against ${session.opponentName} (${session.playerMomentum}% momentum), securing +${creditsDelta.toLocaleString()} cr and +${meritDelta} Duty Merit.`
    : `Lost the ${modeTitle[session.mode]} against ${session.opponentName} (${session.playerMomentum}% momentum), dropping ${Math.abs(creditsDelta).toLocaleString()} cr.`;

  const nextCredits = Math.max(0, state.credits + creditsDelta);
  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    promotionMerit: clamp((state.promotionMerit ?? 0) + meritDelta, 0, 100),
    stats: {
      ...state.stats,
      combat: clamp(state.stats.combat + (won && (session.mode === 'duel' || session.mode === 'blockade') ? 2 : 0), 0, 100),
      charisma: clamp(state.stats.charisma + (won && (session.mode === 'senate' || session.mode === 'sabacc') ? 2 : 0), 0, 100),
      intellect: clamp(state.stats.intellect + (won ? 1 : 0), 0, 100),
      morale: clamp(state.stats.morale + (won ? 6 : -4), 0, 100),
    },
    tacticalShowdownStats: nextStats,
    chronicle: [
      {
        id: makeMonotonicChronicleId('showdown', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: (won ? 'milestone' : 'warning') as 'milestone' | 'warning',
        title: `${modeTitle[session.mode]} ${won ? 'Victory' : 'Defeat'}: ${session.opponentName}`,
        body: summary,
      },
      ...state.chronicle,
    ].slice(0, 120),
  };

  const nemesisTagId = won
    ? session.mode === 'duel'
      ? 'scarred_by_saber'
      : session.mode === 'senate'
        ? 'outfoxed_politically'
        : session.mode === 'blockade'
          ? 'fleet_humiliated'
          : 'bounty_escaped'
    : 'bounty_escaped';
  const rivalRecord = session.rivalId
    ? state.shadowRivals?.rivals.find((r) => r.id === session.rivalId)
    : undefined;
  const finalState = recordNemesisEncounter(
    nextState,
    session.opponentName,
    rivalRecord?.factionId ?? state.factionId,
    nemesisTagId
  );

  return { state: finalState, creditsDelta, meritDelta, summary };
}

export function inheritForgeAssetsForHeir(parentState: CharacterState): {
  beskarArmorForge: BeskarArmorBuild | null;
  starshipDeckModules: StarshipDeckModuleId[];
} {
  const beskarArmorForge = parentState.beskarArmorForge
    ? {
        ...parentState.beskarArmorForge,
        inheritedFromGeneration:
          parentState.beskarArmorForge.inheritedFromGeneration ?? (parentState.generation ?? 1),
      }
    : null;
  const starshipDeckModules = [...(parentState.starshipDeckModules ?? [])];
  return { beskarArmorForge, starshipDeckModules };
}
