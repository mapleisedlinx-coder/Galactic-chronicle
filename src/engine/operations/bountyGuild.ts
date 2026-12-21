import { clampRange as clamp } from '../limits';
import { spendActionPoint } from '../actionPoints';
import { getDestinyBonuses } from '../destinies';
import type {
  BountyContractRecord,
  BountyDeliveryMode,
  BountyGuildRank,
  BountyGuildState,
  CharacterState,
} from '../types';
import { AGE_GATES } from '../ageAndRoleGates';
import { getCrewPassiveBonuses } from '../expandedSystems';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { applyScaledStatMods } from '../statGrowth';
import { makeChronicle } from './results';
import type { SystemActionResult } from './results';

// ============================================================================
// #4 BOUNTY HUNTERS' GUILD & CARBONITE QUARRY BOARD
// ============================================================================
const QUARRY_NAMES = [
  'Vexor Rann',
  'Kaelen Dro',
  'Sora Valen',
  'Dengar Krell',
  'Thrax Ordo',
  'Mira Solis',
  'Zoltan Greed',
  'Nyx Vane',
  'Tarkos Fenn',
  'Rylos Jek',
];

const QUARRY_SPECIES = ['Rodian', 'Trandoshan', 'Twi’lek', 'Weequay', 'Devaronian', 'Human', 'Duros', 'Nikto'];

const QUARRY_ROLES = [
  'Spice Cartel Quartermaster',
  'Rogue Sector Paymaster',
  'Black-Market Slicer',
  'Pirate Corvette Captain',
  'Syndicate Enforcer',
  'Defected Weapons Broker',
];

const QUARRY_PLANETS = ['Tatooine', 'Nar Shaddaa', 'Corellia', 'Ord Mantell', 'Ryloth', 'Nevarro', 'Lothal'];

export function getEraAccurateBountyPool(eraId?: string): {
  roles: string[];
  planets: string[];
  issuers: [string, string, string];
} {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return {
      roles: [
        'Rogue Flesh Raider Warlord',
        'Rakatan Hound-Master Defector',
        'Bogan Alchemy Relic Thief',
        'Shikaakwa Clan Embezzler',
        'Skahtul Poacher Chieftain',
        'Despot Army Mercenary Captain',
      ],
      planets: ['Tython', 'Shikaakwa', 'Kaleth', 'Kesh', 'Nox', 'Krev Coeur'],
      issuers: ['Tythonian Temple Bailiff', 'Je’daii Ranger Enclave', 'Shikaakwa Coalition Magistrate'],
    };
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return {
      roles: [
        'Czerka Corp Arms Embezzler',
        'Exchange Spice Broker',
        'Rogue Mandalorian Neo-Crusader',
        'Sith Intelligence Defector',
        'GenoHaradan Contract Target',
        'Black-Market Rakatan Slicer',
      ],
      planets: ['Taris', 'Nar Shaddaa', 'Onderon', 'Corellia', 'Dantooine', 'Tatooine', 'Manaan'],
      issuers: ['Old Republic Sector Bailiff', 'Bounty Brokers Association', 'Hutt & Exchange Magistrate'],
    };
  }
  if (era === 'high_republic' || era === 'fall_of_jedi' || era === 'late_republic') {
    return {
      roles: [
        'Nihil Tempest Runner Lieutenant',
        'Trade Federation Blockade Paymaster',
        'Bacta Cartel Hijacker',
        'Outer Rim Pirate Corvette Captain',
        'Black Sun Vigo Enforcer',
        'Defected Baktoid Weapons Broker',
      ],
      planets: ['Corellia', 'Ord Mantell', 'Nar Shaddaa', 'Eiram', 'Tatooine', 'Ryloth', 'Naboo'],
      issuers: ['Republic Judiciary Bailiff', 'Bounty Hunters’ Guild', 'Hutt & Sector Magistrate'],
    };
  }
  if (era === 'clone_wars') {
    return {
      roles: [
        'Separatist Munitions Paymaster',
        'Death Watch Saboteur',
        'Zygerrian Slaver Captain',
        'Black Sun Vigo Enforcer',
        'Techno Union Slicer Defector',
        'Crimson Nova Pirate Captain',
      ],
      planets: ['Tatooine', 'Nar Shaddaa', 'Ord Mantell', 'Ryloth', 'Christophsis', 'Mandalore', 'Corellia'],
      issuers: ['Republic Sector Provost', 'Bounty Hunters’ Guild', 'Hutt & Grand Army Contract Board'],
    };
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'rise_of_the_first_order' || era === 'new_jedi_order') {
    return {
      roles: [
        'Imperial Warlord Treasury Courier',
        'First Order Collaborator Baron',
        'Red Key Syndicate Enforcer',
        'Guavian Death Gang Quartermaster',
        'Remnant Moff Fugitive',
        'Black-Market Coaxium Slicer',
      ],
      planets: ['Nevarro', 'Tatooine', 'Nar Shaddaa', 'Corellia', 'Cantonica', 'Kijimi', 'Ord Mantell'],
      issuers: ['New Republic Marshal Bailiff', 'Bounty Hunters’ Guild', 'Hutt & Outer Rim Magistrate'],
    };
  }
  // Default: Reign of the Empire / Galactic Civil War / Age of Rebellion
  return {
    roles: [
      'Spice Cartel Quartermaster',
      'Rogue Imperial Moff Paymaster',
      'Black-Market HoloNet Slicer',
      'Pirate Corvette Captain',
      'Crimson Dawn Syndicate Enforcer',
      'Defected Kuat Weapons Broker',
    ],
    planets: QUARRY_PLANETS,
    issuers: ['Outer Rim Imperial Bailiff', 'Bounty Hunters’ Guild', 'Hutt & Sector Magistrate'],
  };
}

export function resolveBountyGuildRank(standing: number): BountyGuildRank {
  if (standing >= 120) return 'Mythosaur Legend';
  if (standing >= 75) return 'Guild Master';
  if (standing >= 40) return 'Licensed Hunter';
  if (standing >= 15) return 'Tracker';
  return 'Initiate';
}

export function generateBountyBoard(
  year: number,
  rng: () => number = Math.random,
  eraId?: string
): BountyContractRecord[] {
  const pool = getEraAccurateBountyPool(eraId);
  const tiers = [
    { diff: 46, warm: 5500, cold: 6800, issuer: pool.issuers[0] },
    { diff: 68, warm: 11500, cold: 14500, issuer: pool.issuers[1] },
    { diff: 86, warm: 22000, cold: 27500, issuer: pool.issuers[2] },
  ];
  return tiers.map((t, idx) => {
    const targetName = QUARRY_NAMES[Math.floor(rng() * QUARRY_NAMES.length)] ?? QUARRY_NAMES[idx];
    const targetSpecies = QUARRY_SPECIES[Math.floor(rng() * QUARRY_SPECIES.length)] ?? 'Rodian';
    const targetRole = pool.roles[Math.floor(rng() * pool.roles.length)] ?? QUARRY_ROLES[0];
    const planetName = pool.planets[Math.floor(rng() * pool.planets.length)] ?? 'Tatooine';
    return {
      id: `bty_${year}_${idx}_${Math.floor(rng() * 9999)}`,
      targetName,
      targetSpecies,
      targetRole,
      planetName,
      difficulty: t.diff,
      warmPayout: t.warm,
      coldPayout: t.cold,
      trackingStage: 0,
      issuerLabel: t.issuer,
    };
  });
}

export function ensureBountyGuildState(
  state: CharacterState,
  rng: () => number = Math.random
): BountyGuildState {
  if (state.bountyGuild) return state.bountyGuild;
  return {
    isMember: false,
    guildStanding: 0,
    guildRank: 'Initiate',
    completedWarm: 0,
    completedCold: 0,
    activeContract: null,
    availableBoard: generateBountyBoard(state.currentYear, rng, state.eraId),
    lastBoardRefreshYear: state.currentYear,
  };
}

export function joinBountyGuild(
  state: CharacterState,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot join the Guild while incarcerated.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Guild puck licenses require Age 16+.' };
  }
  const bg = ensureBountyGuildState(state, rng);
  if (bg.isMember) {
    return { state, success: false, message: 'Already a sworn member of the Bounty Hunters’ Guild.' };
  }
  const fee = 1500;
  if (state.credits < fee) {
    return { state, success: false, message: `Guild puck registration costs ${fee.toLocaleString()} cr.` };
  }
  const nextBg: BountyGuildState = {
    ...bg,
    isMember: true,
    availableBoard:
      bg.availableBoard.length > 0
        ? bg.availableBoard
        : generateBountyBoard(state.currentYear, rng, state.eraId),
    lastBoardRefreshYear: state.currentYear,
  };
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - fee,
    bountyGuild: nextBg,
    chronicle: [
      makeChronicle(
        state,
        'bounty_join',
        'milestone',
        'Sworn to the Bounty Hunters’ Guild',
        'Registered your Guild chain-code and received a holo-puck reader for active sector quarries.'
      ),
      ...state.chronicle,
    ].slice(0, 120),
  };
  return { state: nextState, success: true, message: 'Joined the Bounty Hunters’ Guild.' };
}

export function acceptBountyContract(
  state: CharacterState,
  contractId: string
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot accept bounty contracts from prison.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Guild puck licenses require Age 16+.' };
  }
  const bg = ensureBountyGuildState(state);
  if (!bg.isMember) {
    return { state, success: false, message: 'Join the Bounty Hunters’ Guild first.' };
  }
  if (bg.activeContract) {
    return { state, success: false, message: 'Resolve your current active quarry first.' };
  }
  const target = bg.availableBoard.find((c) => c.id === contractId);
  if (!target) {
    return { state, success: false, message: 'Bounty puck no longer available.' };
  }
  const nextState: CharacterState = {
    ...state,
    bountyGuild: {
      ...bg,
      activeContract: { ...target, trackingStage: 0 },
      availableBoard: bg.availableBoard.filter((c) => c.id !== contractId),
    },
  };
  return {
    state: nextState,
    success: true,
    message: `Accepted quarry puck: ${target.targetName} on ${target.planetName}.`,
  };
}

export function trackBountyQuarry(
  state: CharacterState,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot track bounties from prison.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Bounty hunting requires Age 16+.' };
  }
  const apPrecheck = spendActionPoint(state, 'bounty:track');
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  const bg = ensureBountyGuildState(state);
  const active = bg.activeContract;
  if (!active) {
    return { state, success: false, message: 'Accept a bounty contract from the board first.' };
  }
  if (active.trackingStage >= 2) {
    return { state, success: false, message: 'Quarry is already cornered! Choose Warm or Cold delivery.' };
  }

  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect + crew.allChecks + crew.intellectChecks;
  const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;

  const skill = effCombat * 0.55 + effIntellect * 0.45 + (state.forceSensitive ? effForce * 0.25 : 0);
  const successRoll = skill + rng() * 40 >= active.difficulty * 0.72;
  const nextStage = successRoll ? active.trackingStage + 1 : active.trackingStage;
  const stageText =
    nextStage === 1
      ? `Picked up ${active.targetName}’s transponder ping near ${active.planetName} spaceport (Stage 1/2).`
      : nextStage === 2
        ? `Cornered ${active.targetName} inside a cantina safehouse on ${active.planetName}! Ready for Warm or Cold extraction (Stage 2/2).`
        : `${active.targetName} slipped your sensor sweep on ${active.planetName}; regroup and track again.`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    combat: 1,
    health: successRoll ? 0 : -5,
  });

  const nextState: CharacterState = {
    ...apPrecheck.state,
    stats: {
      ...scaled.stats,
      health: Math.max(1, scaled.stats.health),
    },
    statProgress: scaled.statProgress,
    bountyGuild: {
      ...bg,
      activeContract: { ...active, trackingStage: nextStage },
    },
    chronicle: [
      makeChronicle(state, 'bounty_track', 'life', `Quarry Tracking: ${active.targetName}`, stageText),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return { state: nextState, success: true, message: stageText };
}

export function resolveBountyContract(
  state: CharacterState,
  mode: BountyDeliveryMode,
  rng: () => number = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot turn in bounties from prison.' };
  if (state.age < AGE_GATES.BOUNTY_GUILD) {
    return { state, success: false, message: 'Bounty hunting requires Age 16+.' };
  }
  const apPrecheck = spendActionPoint(state, `bounty:resolve:${mode}`);
  if (!apPrecheck.allowed) return { state, success: false, message: apPrecheck.message };
  const bg = ensureBountyGuildState(state);
  const active = bg.activeContract;
  if (!active || active.trackingStage < 2) {
    return { state, success: false, message: 'Corner your quarry (Stage 2/2) before closing the contract.' };
  }

  const isWarm = mode === 'warm_carbonite';
  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;
  const combatPower =
    effCombat +
    (state.forceSensitive ? effForce * 0.35 : 0) +
    (isWarm ? -4 : 6); // Bringing in alive is slightly harder
  const succeeded = combatPower + rng() * 38 >= active.difficulty;

  if (!succeeded) {
    const nextState: CharacterState = {
      ...apPrecheck.state,
      stats: {
        ...apPrecheck.state.stats,
        health: clamp(apPrecheck.state.stats.health - 12, 1, 100),
        morale: clamp(apPrecheck.state.stats.morale - 5, 0, 100),
      },
      bountyGuild: {
        ...bg,
        activeContract: { ...active, trackingStage: 1 },
      },
      chronicle: [
        makeChronicle(
          state,
          'bounty_slip',
          'warning',
          `Quarry Escaped Ambush: ${active.targetName}`,
          `${active.targetName} detonated a thermal charge and fled across ${active.planetName} (-12 Health). Track back to Stage 2.`
        ),
        ...state.chronicle,
      ].slice(0, 120),
    };
    return { state: nextState, success: false, message: `${active.targetName} escaped! Track them down again.` };
  }

  const basePayout = isWarm ? active.warmPayout : active.coldPayout;
  const bountyBonusPct = getDestinyBonuses(state).bountyPayoutPct;
  const payout =
    bountyBonusPct > 0 ? Math.round(basePayout * (1 + bountyBonusPct / 100)) : basePayout;
  const standingGain = isWarm ? 18 : 8;
  const heatGain = isWarm ? 3 : 14;
  const nextStanding = bg.guildStanding + standingGain;
  const nextRank = resolveBountyGuildRank(nextStanding);
  const nextCredits = state.credits + payout;

  const title = isWarm
    ? `Carbonite Delivery (Warm): ${active.targetName}`
    : `Bounty Terminated (Cold): ${active.targetName}`;
  const bonusTag = bountyBonusPct > 0 ? ` (includes +${bountyBonusPct}% Guild Legend bonus)` : '';
  const body = isWarm
    ? `Froze ${active.targetName} in carbonite and delivered them to ${active.issuerLabel}. Earned ${payout.toLocaleString()} cr${bonusTag} and +${standingGain} Guild Standing (${nextRank}).`
    : `Neutralized ${active.targetName} cold for ${active.issuerLabel}. Collected ${payout.toLocaleString()} cr${bonusTag} (+${heatGain} Galactic Heat).`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    combat: 2,
    morale: 5,
  });

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: clamp(state.galactic_heat + heatGain, 0, 100),
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    bountyGuild: {
      ...bg,
      guildStanding: nextStanding,
      guildRank: nextRank,
      completedWarm: bg.completedWarm + (isWarm ? 1 : 0),
      completedCold: bg.completedCold + (isWarm ? 0 : 1),
      activeContract: null,
      availableBoard:
        bg.availableBoard.length > 0
          ? bg.availableBoard
          : generateBountyBoard(state.currentYear, rng, state.eraId),
    },
    chronicle: [
      makeChronicle(state, 'bounty_done', 'milestone', title, body),
      ...state.chronicle,
    ].slice(0, 120),
  };

  return { state: nextState, success: true, message: title };
}
