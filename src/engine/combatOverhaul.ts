import {GEAR_STIPEND} from './gearStipendTerms';
import type { RngFn } from './enginePrimitives';
import type { CharacterState, CharacterStats, UnlockedMilestoneItem } from './types';

export type CombatArenaMode =
  | 'force_duel'
  | 'showdown_duel'
  | 'showdown_blockade'
  | 'showdown_senate'
  | 'showdown_sabacc'
  | 'bounty_hunt'
  | 'space_fleet'
  | 'ground_squad';

export type TimingStrikeGrade = 'perfect' | 'focused' | 'standard';

export interface TimingStrikeResult {
  grade: TimingStrikeGrade;
  label: string;
  multiplier: number;
  bonusMomentum: number;
  guaranteedCrit: boolean;
  accentHex: string;
}

export interface CombatMomentumState {
  meter: number; // 0..100
  streak: number;
  overdriveReady: boolean;
  overdriveUsedCount: number;
}

export type HazardIconKind = 'reactor' | 'kyber' | 'shield' | 'detonator' | 'snare' | 'mine' | 'dossier' | 'thruster';

export interface CombatArenaHazard {
  id: string;
  name: string;
  iconKind: HazardIconKind;
  description: string;
  effectLabel: string;
  used: boolean;
  accentHex: string;
  /** Direct enemy HP / integrity damage */
  enemyDamage: number;
  /** Direct player HP / shield / stability restore */
  playerRestore: number;
  /** Momentum boost on trigger */
  momentumGain: number;
  /** Temporary damage multiplier bonus for next player action */
  nextHitBonusPct: number;
  /** Normalized arena coordinates (0..1) for Canvas explosion/arc VFX */
  stageX: number;
  stageY: number;
}

export interface CombatPhaseTwist {
  id: string;
  phaseNumber: number;
  headline: string;
  speaker: string;
  narrative: string;
  effectTag: string;
  counterHint: string;
  accentHex: string;
  playerBonusMomentum: number;
  enemySurgeDamage: number;
}

export type CombatLootRarity = 'common' | 'rare' | 'legendary';

export interface CombatLootDrop {
  id: string;
  title: string;
  rarity: CombatLootRarity;
  description: string;
  credits: number;
  statKey?: keyof CharacterStats | 'forceLevel';
  statDelta?: number;
  factionRepDelta?: number;
  trophyGear?: {
    itemId: string;
    itemName: string;
    itemDescription: string;
    annualStipend: number;
  };
}

const TIMING_PREF_KEY = 'gc_combat_timing_bar_v1';

export function isCombatTimingBarEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(TIMING_PREF_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setCombatTimingBarEnabled(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TIMING_PREF_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Evaluates the 0..100 sliding strike/parry cursor position.
 * Center sweet spot (43..57) = PERFECT CRIT (+40% dmg, +28 momentum, guaranteed crit)
 * Inner band (30..70) = FOCUSED HIT (+15% dmg, +16 momentum)
 * Outer band = STANDARD (1.0x dmg, +10 momentum — never punishing!)
 */
export function evaluateTimingStrike(cursorPos: number): TimingStrikeResult {
  const clamped = Math.max(0, Math.min(100, cursorPos));
  const distFromCenter = Math.abs(clamped - 50);

  if (distFromCenter <= 7) {
    return {
      grade: 'perfect',
      label: 'PERFECT CRIT +40%',
      multiplier: 1.4,
      bonusMomentum: 28,
      guaranteedCrit: true,
      accentHex: '#FDE047',
    };
  }
  if (distFromCenter <= 20) {
    return {
      grade: 'focused',
      label: 'FOCUSED STRIKE +15%',
      multiplier: 1.15,
      bonusMomentum: 16,
      guaranteedCrit: false,
      accentHex: '#4EBA87',
    };
  }
  return {
    grade: 'standard',
    label: 'SOLID HIT',
    multiplier: 1.0,
    bonusMomentum: 10,
    guaranteedCrit: false,
    accentHex: '#93C5FD',
  };
}

export function createInitialMomentumState(): CombatMomentumState {
  return {
    meter: 0,
    streak: 0,
    overdriveReady: false,
    overdriveUsedCount: 0,
  };
}

export function advanceMomentum(
  prev: CombatMomentumState,
  delta: number,
  extendsStreak: boolean
): CombatMomentumState {
  const nextStreak = extendsStreak ? prev.streak + 1 : 0;
  const streakBonus = extendsStreak && nextStreak >= 2 ? Math.min(14, nextStreak * 4) : 0;
  const meter = Math.max(0, Math.min(100, Math.round(prev.meter + delta + streakBonus)));
  return {
    meter,
    streak: nextStreak,
    overdriveReady: meter >= 100,
    overdriveUsedCount: prev.overdriveUsedCount,
  };
}

export function consumeOverdriveMomentum(prev: CombatMomentumState): CombatMomentumState {
  return {
    meter: 0,
    streak: prev.streak + 1,
    overdriveReady: false,
    overdriveUsedCount: prev.overdriveUsedCount + 1,
  };
}

const HAZARD_POOL_BY_MODE: Record<CombatArenaMode, Omit<CombatArenaHazard, 'used'>[]> = {
  force_duel: [
    {
      id: 'reactor_conduit',
      name: 'Reactor Conduit',
      iconKind: 'reactor',
      description: 'Sever a live plasma pipe to blast the rival with arcing energy.',
      effectLabel: '18 DMG · +22% Mom.',
      accentHex: '#F59E0B',
      enemyDamage: 18,
      playerRestore: 0,
      momentumGain: 22,
      nextHitBonusPct: 15,
      stageX: 0.62,
      stageY: 0.48,
    },
    {
      id: 'kyber_pillar',
      name: 'Kyber Resonance Pillar',
      iconKind: 'kyber',
      description: 'Channel Force echoes through cracked sanctuary crystals to restore poise.',
      effectLabel: '+16 HP · +25% Mom.',
      accentHex: '#38BDF8',
      enemyDamage: 6,
      playerRestore: 16,
      momentumGain: 25,
      nextHitBonusPct: 10,
      stageX: 0.34,
      stageY: 0.42,
    },
    {
      id: 'steam_vent',
      name: 'Pressurized Steam Vent',
      iconKind: 'detonator',
      description: 'Slice the coolant valve to blind the adversary and open their guard.',
      effectLabel: '14 DMG · Next +25%',
      accentHex: '#A78BFA',
      enemyDamage: 14,
      playerRestore: 4,
      momentumGain: 18,
      nextHitBonusPct: 25,
      stageX: 0.5,
      stageY: 0.62,
    },
  ],
  showdown_duel: [
    {
      id: 'flash_charge',
      name: 'Concussion Flash-Charge',
      iconKind: 'detonator',
      description: 'Drop a tactical flash-charge to shatter your rival’s stance.',
      effectLabel: '16 DMG · +24% Mom.',
      accentHex: '#F59E0B',
      enemyDamage: 16,
      playerRestore: 0,
      momentumGain: 24,
      nextHitBonusPct: 20,
      stageX: 0.64,
      stageY: 0.52,
    },
    {
      id: 'beskar_parry_brace',
      name: 'Cortosis Guard Brace',
      iconKind: 'shield',
      description: 'Lock in a reinforced stance to recover integrity and counter hard.',
      effectLabel: '+14 HP · Next +20%',
      accentHex: '#38BDF8',
      enemyDamage: 5,
      playerRestore: 14,
      momentumGain: 20,
      nextHitBonusPct: 20,
      stageX: 0.32,
      stageY: 0.54,
    },
  ],
  showdown_blockade: [
    {
      id: 'micro_thruster',
      name: 'Overdrive Micro-Thrusters',
      iconKind: 'thruster',
      description: 'Ignite emergency vernier jets to shear past interceptor fire.',
      effectLabel: '+16 Shield · +25% Mom.',
      accentHex: '#4EBA87',
      enemyDamage: 10,
      playerRestore: 16,
      momentumGain: 25,
      nextHitBonusPct: 15,
      stageX: 0.35,
      stageY: 0.5,
    },
    {
      id: 'ion_decoy',
      name: 'Ion Chaff & Mine Drop',
      iconKind: 'mine',
      description: 'Vent sensor-scrambling chaff straight into pursuing gunships.',
      effectLabel: '18 DMG · Next +20%',
      accentHex: '#38BDF8',
      enemyDamage: 18,
      playerRestore: 0,
      momentumGain: 22,
      nextHitBonusPct: 20,
      stageX: 0.68,
      stageY: 0.45,
    },
  ],
  showdown_senate: [
    {
      id: 'leaked_dossier',
      name: 'Leaked Holo-Dossier',
      iconKind: 'dossier',
      description: 'Broadcast encrypted financial records across every Senate repulsorpod.',
      effectLabel: '18 Impact · +24% Mom.',
      accentHex: '#E0A43E',
      enemyDamage: 18,
      playerRestore: 0,
      momentumGain: 24,
      nextHitBonusPct: 20,
      stageX: 0.58,
      stageY: 0.46,
    },
    {
      id: 'coalition_rally',
      name: 'Mid-Rim Caucus Rally',
      iconKind: 'shield',
      description: 'Call allied delegation speakers to bolster your standing on the floor.',
      effectLabel: '+15 Standing · +20% Mom.',
      accentHex: '#4EBA87',
      enemyDamage: 6,
      playerRestore: 15,
      momentumGain: 20,
      nextHitBonusPct: 15,
      stageX: 0.35,
      stageY: 0.52,
    },
  ],
  showdown_sabacc: [
    {
      id: 'magnetic_shift',
      name: 'Magnetic Shift-Token',
      iconKind: 'kyber',
      description: 'Trigger a precision table shift right as your rival commits chips.',
      effectLabel: '16 Edge · +25% Mom.',
      accentHex: '#FB923C',
      enemyDamage: 16,
      playerRestore: 4,
      momentumGain: 25,
      nextHitBonusPct: 20,
      stageX: 0.52,
      stageY: 0.5,
    },
    {
      id: 'cantina_bluff_cue',
      name: 'Droid Tell Scan',
      iconKind: 'dossier',
      description: 'Read micro-expressions through your concealed datapad optic.',
      effectLabel: '+14 Poise · Next +22%',
      accentHex: '#38BDF8',
      enemyDamage: 6,
      playerRestore: 14,
      momentumGain: 18,
      nextHitBonusPct: 22,
      stageX: 0.36,
      stageY: 0.48,
    },
  ],
  bounty_hunt: [
    {
      id: 'whipcord_snare',
      name: 'Whipcord Snare',
      iconKind: 'snare',
      description: 'Entangle the quarry mid-sprint to expose them for capture or kill.',
      effectLabel: '+22% Capture · +26% Mom.',
      accentHex: '#38BDF8',
      enemyDamage: 20,
      playerRestore: 0,
      momentumGain: 26,
      nextHitBonusPct: 22,
      stageX: 0.65,
      stageY: 0.54,
    },
    {
      id: 'tibanna_barrel',
      name: 'Tibanna Fuel Canister',
      iconKind: 'detonator',
      description: 'Shoot a pressurized dockside tank to scatter bodyguards and shatter cover.',
      effectLabel: '24 Blast DMG · +24% Mom.',
      accentHex: '#F97316',
      enemyDamage: 24,
      playerRestore: 0,
      momentumGain: 24,
      nextHitBonusPct: 18,
      stageX: 0.55,
      stageY: 0.44,
    },
  ],
  space_fleet: [
    {
      id: 'orbital_mines',
      name: 'Orbital Proximity Mines',
      iconKind: 'mine',
      description: 'Detonate cloaked seismic mines beneath the enemy battle line.',
      effectLabel: 'Fleet AOE · +28% Mom.',
      accentHex: '#F97316',
      enemyDamage: 22,
      playerRestore: 0,
      momentumGain: 28,
      nextHitBonusPct: 18,
      stageX: 0.64,
      stageY: 0.48,
    },
    {
      id: 'reactor_capacitor',
      name: 'Reactor Shield Capacitor',
      iconKind: 'reactor',
      description: 'Flush auxiliary capacitors across flagship deflectors and weapon banks.',
      effectLabel: '+Shields · +24% Mom.',
      accentHex: '#38BDF8',
      enemyDamage: 8,
      playerRestore: 22,
      momentumGain: 24,
      nextHitBonusPct: 15,
      stageX: 0.28,
      stageY: 0.5,
    },
  ],
  ground_squad: [
    {
      id: 'fuel_cell_blast',
      name: 'Tibanna Fuel Cell',
      iconKind: 'detonator',
      description: 'Ignite volatile fuel canisters near hostile cover positions.',
      effectLabel: 'AOE Blast · +28% Mom.',
      accentHex: '#F97316',
      enemyDamage: 6,
      playerRestore: 0,
      momentumGain: 28,
      nextHitBonusPct: 20,
      stageX: 0.68,
      stageY: 0.45,
    },
    {
      id: 'ray_shield_pylon',
      name: 'Deployable Ray-Shield Pylon',
      iconKind: 'shield',
      description: 'Activate a field generator restoring squad HP and bracing cover.',
      effectLabel: '+Squad HP · +22% Mom.',
      accentHex: '#4EBA87',
      enemyDamage: 0,
      playerRestore: 5,
      momentumGain: 22,
      nextHitBonusPct: 15,
      stageX: 0.3,
      stageY: 0.55,
    },
  ],
};

export function generateArenaHazards(
  mode: CombatArenaMode,
  eraId = 'clone_wars',
  seed = 0
): CombatArenaHazard[] {
  const pool = HAZARD_POOL_BY_MODE[mode] ?? HAZARD_POOL_BY_MODE.force_duel;
  const hash =
    seed +
    eraId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const firstIdx = Math.abs(hash) % pool.length;
  const secondIdx = (firstIdx + 1) % pool.length;
  const chosen = pool.length === 1 ? [pool[0]] : [pool[firstIdx], pool[secondIdx]];
  return chosen.map((h) => ({ ...h, used: false }));
}

export function getCombatPhaseTwist(
  mode: CombatArenaMode,
  phaseNumber: number,
  enemyName: string,
  eraId = 'clone_wars'
): CombatPhaseTwist {
  const isSithEra =
    eraId.includes('sith') || eraId.includes('old_republic') || eraId.includes('empire');

  if (mode === 'force_duel') {
    if (phaseNumber === 2) {
      return {
        id: 'duel_phase_2',
        phaseNumber: 2,
        headline: isSithEra ? 'DARK SIDE TEMPEST!' : 'SECOND STANCE UNLEASHED!',
        speaker: enemyName,
        narrative: `${enemyName} shatters the chamber floor with a shockwave and accelerates into a relentless counter-form!`,
        effectTag: 'Boss Phase 2 · +20% Momentum Opening',
        counterHint: 'Hit the gold Timing sweet spot or fire an Arena Prop to break their surge.',
        accentHex: '#F97316',
        playerBonusMomentum: 20,
        enemySurgeDamage: 4,
      };
    }
    return {
      id: 'duel_phase_3',
      phaseNumber: 3,
      headline: 'SHATTERPOINT CLIMAX!',
      speaker: enemyName,
      narrative: `Sparks rain from collapsing catwalks as ${enemyName} channels everything into one final, desperate assault!`,
      effectTag: 'Final Phase · Overdrive Surge +30%',
      counterHint: 'Trigger Overdrive Finisher or Force Surge to end the duel dramatically!',
      accentHex: '#EF4444',
      playerBonusMomentum: 30,
      enemySurgeDamage: 6,
    };
  }

  if (mode === 'showdown_blockade') {
    return {
      id: 'showdown_blockade_twist',
      phaseNumber: 2,
      headline: 'INTERCEPTOR SQUADRON LOCK-ON!',
      speaker: enemyName,
      narrative: `${enemyName} seals the hyperlane vector with an orbital fighter screen—push thrusters or blow past with a timed strike!`,
      effectTag: 'Round 2 Twist · +22% Momentum',
      counterHint: 'Time the gold sweet spot to slip past the cordon for bonus damage.',
      accentHex: '#38BDF8',
      playerBonusMomentum: 22,
      enemySurgeDamage: 3,
    };
  }

  if (mode === 'showdown_senate') {
    return {
      id: 'showdown_senate_twist',
      phaseNumber: 2,
      headline: 'EMERGENCY MOTION ON THE FLOOR!',
      speaker: enemyName,
      narrative: `${enemyName} calls a surprise point of order as cameras swing toward your repulsorpod!`,
      effectTag: 'Round 2 Twist · High-Stakes Rebuttal',
      counterHint: 'Use the Holo-Dossier prop or nail a Perfect timing rebuttal.',
      accentHex: '#E0A43E',
      playerBonusMomentum: 22,
      enemySurgeDamage: 3,
    };
  }

  if (mode === 'showdown_sabacc') {
    return {
      id: 'showdown_sabacc_twist',
      phaseNumber: 2,
      headline: 'SUDDEN SABACC SHIFT!',
      speaker: enemyName,
      narrative: `The dealer cube flashes crimson—cards randomize across the felt as ${enemyName} shoves a stack of gold ingots all-in!`,
      effectTag: 'Round 2 Twist · Double-Tension Pot',
      counterHint: 'Trigger your Magnetic Shift-Token or hit Perfect Timing to own the pot.',
      accentHex: '#FB923C',
      playerBonusMomentum: 24,
      enemySurgeDamage: 3,
    };
  }

  if (mode === 'bounty_hunt') {
    return {
      id: 'bounty_twist_escape',
      phaseNumber: 2,
      headline: 'ESCAPE THRUSTERS & AMBUSH!',
      speaker: enemyName,
      narrative: `${enemyName} kicks over a cargo skiff and primes a getaway thruster pack while syndicate lookout fire erupts overhead!`,
      effectTag: 'Mid-Hunt Twist · Capture Bonus +25%',
      counterHint: 'Fire your Whipcord Snare or hit Perfect Timing on Carbonite Freeze!',
      accentHex: '#F59E0B',
      playerBonusMomentum: 25,
      enemySurgeDamage: 0,
    };
  }

  if (mode === 'space_fleet') {
    return {
      id: 'space_fleet_twist',
      phaseNumber: 2,
      headline: 'ION STORM & FLANKING DROP!',
      speaker: enemyName,
      narrative: `Static crackles across tactical holo-displays as enemy escorts surge forward—your flagship weapons capacitors spike to 100%!`,
      effectTag: 'Fleet Twist · +30% Fleet Momentum',
      counterHint: 'Unleash Flagship Overdrive Salvo or detonate Orbital Proximity Mines!',
      accentHex: '#38BDF8',
      playerBonusMomentum: 30,
      enemySurgeDamage: 0,
    };
  }

  if (mode === 'ground_squad') {
    return {
      id: 'ground_squad_twist',
      phaseNumber: 2,
      headline: 'SMOKE BARRAGE & BREACH WINDOW!',
      speaker: enemyName,
      narrative: `Artillery smoke sweeps the plaza—visibility shifts and your squad spots exposed hostile flanks!`,
      effectTag: 'Tactical Twist · +30% Squad Momentum',
      counterHint: 'Trigger Tibanna Fuel Cell or Coordinated Focus-Fire Overdrive!',
      accentHex: '#F97316',
      playerBonusMomentum: 30,
      enemySurgeDamage: 0,
    };
  }

  return {
    id: 'showdown_duel_twist',
    phaseNumber: 2,
    headline: 'RIVAL’S DESPERATE GAMBIT!',
    speaker: enemyName,
    narrative: `${enemyName} drops their guard into an aggressive lunge, betting everything on breaking your poise!`,
    effectTag: 'Round 2 Twist · Counter Crit Window',
    counterHint: 'Snap the Timing Bar on Gold to counter-crit and fill Overdrive!',
    accentHex: '#EF4444',
    playerBonusMomentum: 22,
    enemySurgeDamage: 3,
  };
}

export function rollCombatLoot(params: {
  mode: CombatArenaMode;
  eraId: string;
  enemyName: string;
  crushingVictory?: boolean;
  overdriveUsed?: boolean;
  forceSensitive?: boolean;
  rng?: RngFn;
}): CombatLootDrop[] {
  const rng = params.rng ?? Math.random;
  const qualityRoll = rng() + (params.crushingVictory ? 0.22 : 0) + (params.overdriveUsed ? 0.14 : 0);
  const rarity: CombatLootRarity =
    qualityRoll >= 0.88 ? 'legendary' : qualityRoll >= 0.45 ? 'rare' : 'common';

  const baseCredits =
    params.mode === 'space_fleet'
      ? 2400
      : params.mode === 'bounty_hunt'
        ? 1800
        : params.mode === 'force_duel'
          ? 1400
          : params.mode === 'ground_squad'
            ? 1500
            : 1100;

  const mult = rarity === 'legendary' ? 1.8 : rarity === 'rare' ? 1.3 : 1.0;
  const credits = Math.round((baseCredits * mult) / 50) * 50;

  const loot: CombatLootDrop[] = [];

  if (params.mode === 'force_duel') {
    loot.push({
      id: `loot_duel_${Date.now()}_${Math.floor(rng() * 1000)}`,
      title:
        rarity === 'legendary'
          ? 'Attuned Ilum Kyber Shard'
          : rarity === 'rare'
            ? 'Duelist’s Focusing Lens'
            : 'Recovered Saber Power Cell',
      rarity,
      description: `Claimed after defeating ${params.enemyName} in ritual combat.`,
      credits,
      statKey: params.forceSensitive ? 'forceLevel' : 'combat',
      statDelta: rarity === 'legendary' ? 3 : rarity === 'rare' ? 2 : 1,
      factionRepDelta: rarity === 'legendary' ? 6 : 3,
      trophyGear:
        rarity === 'legendary'
          ? {
              itemId: `trophy_kyber_${params.eraId}`,
              itemName: 'Duelist’s Attuned Kyber Reliquary',
              itemDescription: `Legendary crystal trophy won from ${params.enemyName}.`,
              annualStipend: GEAR_STIPEND.trophy.kyber,
            }
          : undefined,
    });
  } else if (params.mode === 'bounty_hunt') {
    loot.push({
      id: `loot_bounty_${Date.now()}_${Math.floor(rng() * 1000)}`,
      title:
        rarity === 'legendary'
          ? 'Beskar-Trimmed Guild Gauntlet'
          : rarity === 'rare'
            ? 'Encrypted Cartel Credit Puck'
            : 'Underworld Contraband Stash',
      rarity,
      description: `Confiscated field spoils from tracking down ${params.enemyName}.`,
      credits,
      statKey: 'combat',
      statDelta: rarity === 'legendary' ? 3 : 1,
      factionRepDelta: 4,
      trophyGear:
        rarity === 'legendary'
          ? {
              itemId: `trophy_bounty_${params.eraId}`,
              itemName: 'Guild Master’s Beskar Tracking Vambrace',
              itemDescription: `Earned from a high-risk bounty takedown of ${params.enemyName}.`,
              annualStipend: GEAR_STIPEND.trophy.bounty,
            }
          : undefined,
    });
  } else if (params.mode === 'space_fleet') {
    loot.push({
      id: `loot_fleet_${Date.now()}_${Math.floor(rng() * 1000)}`,
      title:
        rarity === 'legendary'
          ? 'Flagship Tactical Astromech Core'
          : rarity === 'rare'
            ? 'Capital Ship Hyperdrive Salvage'
            : 'Orbital Wreckage Alloy',
      rarity,
      description: `Salvaged from the debris field after routing ${params.enemyName}.`,
      credits,
      statKey: 'intellect',
      statDelta: rarity === 'legendary' ? 3 : 1,
      factionRepDelta: rarity === 'legendary' ? 7 : 4,
      trophyGear:
        rarity === 'legendary'
          ? {
              itemId: `trophy_fleet_${params.eraId}`,
              itemName: 'Admiral’s Battle-Scarred Command Pennant',
              itemDescription: `Awarded after breaking ${params.enemyName} in orbital combat.`,
              annualStipend: GEAR_STIPEND.trophy.fleet,
            }
          : undefined,
    });
  } else if (params.mode === 'ground_squad') {
    loot.push({
      id: `loot_ground_${Date.now()}_${Math.floor(rng() * 1000)}`,
      title:
        rarity === 'legendary'
          ? 'Prototype Commando Optics'
          : rarity === 'rare'
            ? 'Plastoid Field Med-Crate'
            : 'Captured Munitions Cache',
      rarity,
      description: `Secured on the ground after breaking ${params.enemyName}.`,
      credits,
      statKey: 'combat',
      statDelta: rarity === 'legendary' ? 3 : 2,
      factionRepDelta: 4,
      trophyGear:
        rarity === 'legendary'
          ? {
              itemId: `trophy_ground_${params.eraId}`,
              itemName: 'Vanguard Squad Tactical Visor',
              itemDescription: `Masterwork battlefield trophy won against ${params.enemyName}.`,
              annualStipend: GEAR_STIPEND.trophy.ground,
            }
          : undefined,
    });
  } else {
    loot.push({
      id: `loot_showdown_${Date.now()}_${Math.floor(rng() * 1000)}`,
      title:
        rarity === 'legendary'
          ? 'High-Roller’s Beskar Signet'
          : rarity === 'rare'
            ? 'Holo-Coded Rival Datacard'
            : 'Arena Purse & Spoils',
      rarity,
      description: `Claimed from outplaying ${params.enemyName} in the arena.`,
      credits,
      statKey:
        params.mode === 'showdown_senate' || params.mode === 'showdown_sabacc'
          ? 'charisma'
          : 'combat',
      statDelta: rarity === 'legendary' ? 2 : 1,
      factionRepDelta: 3,
      trophyGear:
        rarity === 'legendary'
          ? {
              itemId: `trophy_arena_${params.mode}`,
              itemName: 'Champion’s Corellian Signet',
              itemDescription: `Rare arena trophy claimed from ${params.enemyName}.`,
              annualStipend: GEAR_STIPEND.trophy.arena,
            }
          : undefined,
    });
  }

  return loot;
}

export function applyCombatLootToCharacter(
  state: CharacterState,
  lootDrops: CombatLootDrop[]
): { state: CharacterState; summary: string } {
  if (!lootDrops.length) {
    return { state, summary: '' };
  }

  let nextCredits = state.credits;
  let nextStats = { ...state.stats };
  let nextForceLevel = state.forceLevel;
  const nextFactionRep = { ...state.factionRep };
  const nextUniqueGear = [...(state.ownedUniqueGear ?? [])];
  const titles: string[] = [];

  for (const drop of lootDrops) {
    nextCredits += drop.credits;
    titles.push(`${drop.title} (+${drop.credits.toLocaleString()} cr)`);

    if (drop.statKey && drop.statDelta) {
      if (drop.statKey === 'forceLevel') {
        if (state.forceSensitive) {
          nextForceLevel = Math.min(100, nextForceLevel + drop.statDelta);
        }
      } else {
        const curVal = nextStats[drop.statKey] ?? 50;
        nextStats[drop.statKey] = Math.min(100, curVal + drop.statDelta);
      }
    }

    if (drop.factionRepDelta && state.factionId) {
      const curRep = nextFactionRep[state.factionId] ?? 0;
      nextFactionRep[state.factionId] = Math.min(100, curRep + drop.factionRepDelta);
    }

    if (
      drop.trophyGear &&
      !nextUniqueGear.some((g) => g.itemId === drop.trophyGear!.itemId)
    ) {
      const trophy: UnlockedMilestoneItem = {
        milestoneId: `combat_loot_${drop.trophyGear.itemId}`,
        path: 'military',
        rewardType: 'unique_gear',
        itemId: drop.trophyGear.itemId,
        itemName: drop.trophyGear.itemName,
        itemDescription: drop.trophyGear.itemDescription,
        annualStipend: drop.trophyGear.annualStipend,
        passiveBonus: {
          type: 'combat_check',
          value: 4,
          summary: '+4% Combat Checks',
        },
        unlockedYear: state.currentYear,
        unlockedJobTitle: 'Combat Spoils',
      };
      nextUniqueGear.push(trophy);
    }
  }

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: nextStats,
    forceLevel: nextForceLevel,
    factionRep: nextFactionRep,
    ownedUniqueGear: nextUniqueGear,
  };

  return {
    state: nextState,
    summary: `Combat Loot: ${titles.join(', ')}`,
  };
}
