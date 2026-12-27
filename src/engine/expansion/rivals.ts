import { prependChronicle } from '../chronicle/entries';
import { clampRange as clamp } from '../limits';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  RivalKind,
  RivalRecord,
  RivalResolutionMethod,
  StatCheck,
} from '../types';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { applyScaledStatMods } from '../statGrowth';
import { getCrewPassiveBonuses } from './crew';
import type { RngFn } from './crew';
import { makeMonotonicChronicleId as makeEntryId } from '../chronicleIds';

export const MAX_ACTIVE_RIVALS = 3;

// ---------------------------------------------------------------------------
// 2. PERSISTENT RIVALS & BOUNTY CONTRACTS
// ---------------------------------------------------------------------------

const RIVAL_TEMPLATES: Array<{
  name: string;
  title: string;
  species: string;
  kind: RivalKind;
  reason: string;
}> = [
  {
    name: 'Vornak Krell',
    title: 'Guild Chain-Code Tracker',
    species: 'Trandoshan',
    kind: 'bounty_hunter',
    reason: 'Picked up an active sector puck issued against your transponder.',
  },
  {
    name: 'Sera Vexx',
    title: 'Crimson Dawn Enforcer',
    species: 'Mirialan',
    kind: 'syndicate_enforcer',
    reason: 'Seeks to collect tribute after your operations cut across syndicate lanes.',
  },
  {
    name: 'Kallus Dran',
    title: 'Ambitious Sector Rival',
    species: 'Human',
    kind: 'career_rival',
    reason: 'Vying for your exact command chair through backroom whispers and sabotage.',
  },
  {
    name: 'Zorik Fett-Bane',
    title: 'Armored Mercenary Hunter',
    species: 'Zabrak',
    kind: 'bounty_hunter',
    reason: 'Hired by off-world brokers to bring you in dead or alive.',
  },
  {
    name: 'Mirella Solis',
    title: 'Vigo Audit Assassin',
    species: 'Falleen',
    kind: 'syndicate_enforcer',
    reason: 'Dispatched after underworld rumors linked your name to missing vault ledgers.',
  },
  {
    name: 'Commodore Torin Vance',
    title: 'Hardline Flag Rival',
    species: 'Human',
    kind: 'career_rival',
    reason: 'Blames your meteoric rise for sidelining his own inner-circle promotions.',
  },
  {
    name: 'IG-74 Interceptor',
    title: 'Autonomous Bounty Droid',
    species: 'Assassin Droid',
    kind: 'bounty_hunter',
    reason: 'Locked onto your bio-signature after heightened Galactic Heat alerts.',
  },
  {
    name: 'Jarek Tann',
    title: 'Pyke Security Captain',
    species: 'Human',
    kind: 'syndicate_enforcer',
    reason: 'Hunting rivals accused of skimming spice tariffs along the Kessel corridor.',
  },
];

export function getEraAccurateRivalTemplates(eraId?: string): Array<{
  name: string;
  title: string;
  species: string;
  kind: RivalKind;
  reason: string;
}> {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return [
      {
        name: 'Vornak Krell',
        title: 'Tythonian Blood-Tracker',
        species: 'Cathar',
        kind: 'bounty_hunter',
        reason: 'Picked up a temple bailiff writ issued against your caravan.',
      },
      {
        name: 'Sera Vexx',
        title: 'Shikaakwa Clan Enforcer',
        species: 'Mirialan',
        kind: 'syndicate_enforcer',
        reason: 'Seeks to collect tribute after your operations cut across Despot clan lanes.',
      },
      {
        name: 'Kallus Dran',
        title: 'Ambitious Temple Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Vying for your exact council seat through backroom whispers and sabotage.',
      },
      {
        name: 'Zorik Kaleth',
        title: 'Flesh Raider Mercenary Hunter',
        species: 'Zabrak',
        kind: 'bounty_hunter',
        reason: 'Hired by off-world brokers to bring you in dead or alive.',
      },
      {
        name: 'Mirella Solis',
        title: 'Kesh Syndicate Assassin',
        species: 'Sith Pureblood',
        kind: 'syndicate_enforcer',
        reason: 'Dispatched after underworld rumors linked your name to missing vault ledgers.',
      },
      {
        name: 'Master Torin Vance',
        title: 'Hardline Conclave Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Blames your meteoric rise for sidelining his own inner-circle promotions.',
      },
    ];
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return [
      {
        name: 'Vornak Krell',
        title: 'Bounty Brokers Tracker',
        species: 'Trandoshan',
        kind: 'bounty_hunter',
        reason: 'Picked up an active Exchange bounty puck issued against your transponder.',
      },
      {
        name: 'Sera Vexx',
        title: 'Exchange Syndicate Enforcer',
        species: 'Mirialan',
        kind: 'syndicate_enforcer',
        reason: 'Seeks to collect tribute after your operations cut across Exchange spice lanes.',
      },
      {
        name: 'Kallus Dran',
        title: 'Ambitious Sector Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Vying for your exact command chair through backroom whispers and sabotage.',
      },
      {
        name: 'Zorik Ordo',
        title: 'Mandalorian Mercenary Hunter',
        species: 'Zabrak',
        kind: 'bounty_hunter',
        reason: 'Hired by Czerka & off-world brokers to bring you in dead or alive.',
      },
      {
        name: 'Mirella Solis',
        title: 'GenoHaradan Audit Assassin',
        species: 'Falleen',
        kind: 'syndicate_enforcer',
        reason: 'Dispatched after underworld rumors linked your name to missing vault ledgers.',
      },
      {
        name: 'Commodore Torin Vance',
        title: 'Hardline Flag Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Blames your meteoric rise for sidelining his own inner-circle promotions.',
      },
      {
        name: 'HK-49 Interceptor',
        title: 'Autonomous Hunter-Killer Droid',
        species: 'Assassin Droid',
        kind: 'bounty_hunter',
        reason: 'Locked onto your bio-signature after heightened Galactic Heat alerts.',
      },
    ];
  }
  if (era === 'high_republic') {
    return RIVAL_TEMPLATES.map((t) =>
      t.title === 'Crimson Dawn Enforcer'
        ? { ...t, title: 'Nihil Tempest Enforcer' }
        : t.name === 'Zorik Fett-Bane'
          ? { ...t, name: 'Zorik San-Bane', title: 'Outer Rim Mercenary Hunter' }
          : t
    );
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'new_jedi_order') {
    return RIVAL_TEMPLATES.map((t) =>
      t.title === 'Crimson Dawn Enforcer'
        ? { ...t, title: 'Imperial Remnant Warlord Enforcer' }
        : t.title === 'Ambitious Sector Rival'
          ? { ...t, title: 'New Republic Sector Rival' }
          : t
    );
  }
  return RIVAL_TEMPLATES;
}

export function getEffectiveStatForExpanded(
  state: CharacterState,
  check: StatCheck | StatCheck['stat']
): number {
  const statKey = typeof check === 'string' ? check : check.stat;
  const crew = getCrewPassiveBonuses(state);
  const loadout = getLoadoutCheckBonuses(state);
  let base = 0;
  if (statKey === 'forceLevel') base = state.forceLevel;
  else if (statKey === 'intelligence' || statKey === 'intellect') base = state.stats.intellect;
  else base = state.stats[statKey];

  let bonus = crew.allChecks + loadout.all;
  if (statKey === 'combat') bonus += crew.combatChecks + loadout.combat;
  if (statKey === 'charisma') bonus += crew.charismaChecks + loadout.charisma;
  if (statKey === 'intellect' || statKey === 'intelligence') {
    bonus += crew.intellectChecks + loadout.intellect;
  }
  if (statKey === 'forceLevel') {
    bonus += loadout.forceLevel;
  }

  for (const gear of state.ownedUniqueGear ?? []) {
    if (gear.passiveBonus.type === 'all_checks') bonus += gear.passiveBonus.value;
    if (statKey === 'combat' && gear.passiveBonus.type === 'combat_check') {
      bonus += gear.passiveBonus.value;
    }
    if (statKey === 'charisma' && gear.passiveBonus.type === 'diplomacy_check') {
      bonus += gear.passiveBonus.value;
    }
    if (
      (statKey === 'intellect' || statKey === 'intelligence') &&
      gear.passiveBonus.type === 'intellect_check'
    ) {
      bonus += gear.passiveBonus.value;
    }
  }
  return base + bonus;
}

export function maybeSpawnAnnualRival(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { newRival: RivalRecord | null; logEntry: ChronicleEntry | null } {
  if (!state.alive || state.prison || state.age < 18) {
    return { newRival: null, logEntry: null };
  }
  const existing = state.rivals ?? [];
  const active = existing.filter((r) => r.status === 'active');
  if (active.length >= MAX_ACTIVE_RIVALS) {
    return { newRival: null, logEntry: null };
  }

  const heat = state.galactic_heat ?? 0;
  const corruption = state.politicalCorruption ?? 0;
  const notoriety = state.crimeNotoriety ?? 0;
  const rankTier = state.highestRankTier ?? 1;

  let candidateKind: RivalKind | null = null;
  let spawnChance = 0;
  if (heat >= 40 || notoriety >= 35) {
    candidateKind = 'bounty_hunter';
    spawnChance = 0.34;
  } else if (corruption >= 35 || state.criminalRecord >= 2) {
    candidateKind = 'syndicate_enforcer';
    spawnChance = 0.28;
  } else if (rankTier >= 5 || (state.currentJobId && rng() < 0.14)) {
    candidateKind = 'career_rival';
    spawnChance = 0.22;
  }

  if (!candidateKind || rng() >= spawnChance) {
    return { newRival: null, logEntry: null };
  }

  const templates = getEraAccurateRivalTemplates(state.eraId);
  const usedNames = new Set(existing.map((r) => r.name));
  const pool = templates.filter((t) => t.kind === candidateKind && !usedNames.has(t.name));
  const fallbackPool = templates.filter((t) => !usedNames.has(t.name));
  const picked =
    pool[Math.floor(rng() * pool.length)] ??
    fallbackPool[Math.floor(rng() * fallbackPool.length)];
  if (!picked) return { newRival: null, logEntry: null };

  const era = catalog.eras.find((e) => e.id === state.eraId);
  const rivalFactions = (era?.activeFactions ?? [state.factionId]).filter(
    (fid) => fid !== state.factionId
  );
  const factionId =
    candidateKind === 'bounty_hunter'
      ? 'bounty_hunters_guild'
      : candidateKind === 'career_rival'
        ? state.factionId
        : rivalFactions[Math.floor(rng() * Math.max(1, rivalFactions.length))] ?? 'hutt_cartel';

  const threatLevel = clamp(36 + rankTier * 5 + Math.floor(heat * 0.25) + Math.floor(rng() * 14), 35, 92);
  const bountyAmount = Math.round((2400 + threatLevel * 75 + rankTier * 500) / 100) * 100;

  const newRival: RivalRecord = {
    id: `rival_${state.currentYear}_${Math.floor(rng() * 100000)}`,
    name: picked.name,
    title: picked.title,
    species: picked.species,
    factionId,
    kind: picked.kind,
    threatLevel,
    bountyAmount,
    status: 'active',
    spawnYear: state.currentYear,
    lastEncounterYear: state.currentYear,
    reason: picked.reason,
  };

  const logEntry: ChronicleEntry = {
    id: makeEntryId('rival_spawn', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'warning',
    title: `Rival Marked: ${picked.name}`,
    body: `${picked.name} (${picked.title}) has entered the sector targeting you. ${picked.reason}`,
  };

  return { newRival, logEntry };
}

export function resolveAnnualRivalPressure(
  rivals: RivalRecord[],
  state: CharacterState,
  rng: RngFn = Math.random
): {
  rivals: RivalRecord[];
  healthDelta: number;
  moraleDelta: number;
  creditsDelta: number;
  repDelta: number;
  logEntries: ChronicleEntry[];
} {
  let healthDelta = 0;
  let moraleDelta = 0;
  let creditsDelta = 0;
  let repDelta = 0;
  const logEntries: ChronicleEntry[] = [];

  const updated = rivals.map((rival) => {
    if (rival.status !== 'active' || state.prison) return rival;
    // Escalate pressure every 2+ years if ignored
    if (state.currentYear - rival.lastEncounterYear < 1 || rng() >= 0.36) {
      return rival;
    }

    if (rival.kind === 'bounty_hunter') {
      const dmg = 6 + Math.floor(rng() * 8);
      healthDelta -= dmg;
      moraleDelta -= 5;
      logEntries.push({
        id: makeEntryId('rival_ambush', state.currentYear, state.age, logEntries.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Ambush by ${rival.name}`,
        body: `Bounty hunter ${rival.name} staged a starport ambush! You fought clear (-${dmg} Health), though the contract remains live.`,
      });
    } else if (rival.kind === 'syndicate_enforcer') {
      const loss = Math.min(Math.max(0, state.credits), 1200 + rival.threatLevel * 20);
      creditsDelta -= loss;
      moraleDelta -= 4;
      logEntries.push({
        id: makeEntryId('rival_extort', state.currentYear, state.age, logEntries.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Syndicate Squeeze: ${rival.name}`,
        body: `${rival.name} disrupted your off-world shipments, costing ${loss.toLocaleString()} credits.`,
      });
    } else {
      repDelta -= 6;
      moraleDelta -= 4;
      logEntries.push({
        id: makeEntryId('rival_smear', state.currentYear, state.age, logEntries.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Backroom Sabotage: ${rival.name}`,
        body: `${rival.name} leaked damaging reports to faction command (-6 Faction Standing).`,
      });
    }

    return {
      ...rival,
      threatLevel: clamp(rival.threatLevel + 3, 25, 96),
      lastEncounterYear: state.currentYear,
    };
  });

  return { rivals: updated, healthDelta, moraleDelta, creditsDelta, repDelta, logEntries };
}

export function scanForRivalLead(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < 18) return { state, success: false, message: 'Requires Age 18+.' };
  const apPrecheck = spendActionPoint(state, 'rival:scan_lead');
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const existing = state.rivals ?? [];
  const active = existing.filter((r) => r.status === 'active');
  if (active.length >= MAX_ACTIVE_RIVALS) {
    return {
      state,
      success: false,
      message: `Already tracking ${MAX_ACTIVE_RIVALS} active rivals — resolve one first.`,
    };
  }

  const templates = getEraAccurateRivalTemplates(state.eraId);
  const usedNames = new Set(existing.map((r) => r.name));
  const pool = templates.filter((t) => !usedNames.has(t.name));
  const picked = pool[Math.floor(rng() * pool.length)] ?? templates[0]!;
  const rankTier = state.highestRankTier ?? 1;
  const threatLevel = clamp(38 + rankTier * 4 + Math.floor(rng() * 14), 35, 90);
  const bountyAmount = Math.round((2600 + threatLevel * 85) / 100) * 100;
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const factionId =
    picked.kind === 'bounty_hunter'
      ? 'bounty_hunters_guild'
      : picked.kind === 'career_rival'
        ? state.factionId
        : era?.activeFactions.find((f) => f !== state.factionId) ?? 'hutt_cartel';

  const newRival: RivalRecord = {
    id: `rival_${state.currentYear}_${Math.floor(rng() * 100000)}`,
    name: picked.name,
    title: picked.title,
    species: picked.species,
    factionId,
    kind: picked.kind,
    threatLevel,
    bountyAmount,
    status: 'active',
    spawnYear: state.currentYear,
    lastEncounterYear: state.currentYear,
    reason: picked.reason,
  };

  const entry: ChronicleEntry = {
    id: makeEntryId('rival_scan', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Bounty Target Intercepted: ${picked.name}`,
    body: `Your sensors locked onto ${picked.name} (${picked.title}). Threat rating ${threatLevel}/100 · Bounty ${bountyAmount.toLocaleString()} cr.`,
  };

  return {
    success: true,
    message: `Located rival ${picked.name} (${picked.title}) — bounty ${bountyAmount.toLocaleString()} cr.`,
    state: {
      ...apPrecheck.state,
      rivals: [newRival, ...existing],
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function resolveRivalEncounter(
  state: CharacterState,
  rivalId: string,
  method: RivalResolutionMethod,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; won: boolean; message: string } {
  if (!state.alive) return { state, success: false, won: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, won: false, message: 'Unavailable while incarcerated.' };
  const apPrecheck = spendActionPoint(state, `rival:encounter:${method}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, won: false, message: apPrecheck.message };
  }

  const rivals = state.rivals ?? [];
  const target = rivals.find((r) => r.id === rivalId);
  if (!target || target.status !== 'active') {
    return { state, success: false, won: false, message: 'Active rival not found.' };
  }

  if (method === 'bribe') {
    if (state.credits < target.bountyAmount) {
      return {
        state,
        success: false,
        won: false,
        message: `Need ${target.bountyAmount.toLocaleString()} credits to buy off this contract.`,
      };
    }
    const updated = rivals.map((r) =>
      r.id === rivalId ? { ...r, status: 'bought_off' as const, lastEncounterYear: state.currentYear } : r
    );
    const entry: ChronicleEntry = {
      id: makeEntryId('rival_bribe', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Contract Bought Off: ${target.name}`,
      body: `Paid ${target.bountyAmount.toLocaleString()} cr through an off-world escrow broker to clear ${target.name}'s pursuit (-12 Heat).`,
    };
    return {
      success: true,
      won: true,
      message: `Bought off ${target.name} for ${target.bountyAmount.toLocaleString()} cr (-12 Heat).`,
      state: {
        ...apPrecheck.state,
        credits: state.credits - target.bountyAmount,
        galactic_heat: Math.max(0, (state.galactic_heat ?? 0) - 12),
        rivals: updated,
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  const check: StatCheck =
    method === 'confront'
      ? { stat: 'combat', threshold: target.threatLevel }
      : method === 'outmaneuver'
        ? { stat: 'intellect', threshold: Math.max(25, target.threatLevel - 6) }
        : { stat: 'charisma', threshold: Math.max(28, target.threatLevel - 4) };

  const currentStat = getEffectiveStatForExpanded(state, check);
  const diff = currentStat - check.threshold;
  const winProb = clamp(0.55 + diff * 0.015, 0.2, 0.96);
  const won = rng() < winProb;

  if (!won) {
    const wound = method === 'confront' ? 12 : 4;
    const fine = method === 'outmaneuver' ? Math.min(state.credits, 900) : 0;
    const updated = rivals.map((r) =>
      r.id === rivalId
        ? {
            ...r,
            threatLevel: clamp(r.threatLevel + 6, 20, 96),
            lastEncounterYear: state.currentYear,
          }
        : r
    );
    const entry: ChronicleEntry = {
      id: makeEntryId('rival_fail', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'warning',
      title: `Escaped by ${target.name}`,
      body: `${target.name} countered your ${method} attempt! (-${wound} Health${fine > 0 ? `, -${fine} cr` : ''}).`,
    };
    return {
      success: true,
      won: false,
      message: `${target.name} slipped the trap! (-${wound} Health${fine > 0 ? `, -${fine} cr` : ''}).`,
      state: {
        ...apPrecheck.state,
        credits: state.credits - fine,
        stats: {
          ...apPrecheck.state.stats,
          health: clamp(apPrecheck.state.stats.health - wound, 5, 100),
          morale: clamp(apPrecheck.state.stats.morale - 6, 0, 100),
        },
        rivals: updated,
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // Victory path!
  if (method === 'flip') {
    const updated = rivals.map((r) =>
      r.id === rivalId ? { ...r, status: 'allied' as const, lastEncounterYear: state.currentYear } : r
    );
    const newCompanion = {
      id: `rel_rival_${rivalId}`,
      name: target.name,
      role: `Former Rival (${target.title})`,
      species: target.species,
      affinity: 68,
    };
    const nextRels = state.relationships.some((r) => r.name === target.name)
      ? state.relationships
      : [...state.relationships, newCompanion];

    const flipScaled = applyScaledStatMods(apPrecheck.state, {
      charisma: Math.max(1, scaleRewardByMultiplier(4, apPrecheck.multiplier)),
      morale: scaleRewardByMultiplier(10, apPrecheck.multiplier),
    });
    const entry: ChronicleEntry = {
      id: makeEntryId('rival_flip', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Turned Rival Into Ally: ${target.name}`,
      body: `Through sharp diplomacy you persuaded ${target.name} to abandon the vendetta and join your inner circle (+${flipScaled.applied.charisma} Charisma, +7 Merit).`,
    };
    return {
      success: true,
      won: true,
      message: `Flipped ${target.name} into a loyal ally! (+${flipScaled.applied.charisma} Charisma, +7 Merit)`,
      state: {
        ...apPrecheck.state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(7, apPrecheck.multiplier), 0, 100),
        stats: flipScaled.stats,
        statProgress: flipScaled.statProgress,
        relationships: nextRels,
        rivals: updated,
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  const reward = scaleRewardByMultiplier(target.bountyAmount, apPrecheck.multiplier);
  const updated = rivals.map((r) =>
    r.id === rivalId ? { ...r, status: 'defeated' as const, lastEncounterYear: state.currentYear } : r
  );
  const nextCredits = state.credits + reward;
  const winScaled = applyScaledStatMods(apPrecheck.state, {
    combat: method === 'confront' ? Math.max(1, scaleRewardByMultiplier(4, apPrecheck.multiplier)) : 0,
    intellect: method === 'outmaneuver' ? Math.max(1, scaleRewardByMultiplier(4, apPrecheck.multiplier)) : 0,
    morale: scaleRewardByMultiplier(8, apPrecheck.multiplier),
  });
  const entry: ChronicleEntry = {
    id: makeEntryId('rival_win', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Neutralized Rival: ${target.name}`,
    body:
      method === 'confront'
        ? `Defeated ${target.name} in decisive action and claimed ${reward.toLocaleString()} cr in seized bounty gear (+${winScaled.applied.combat} Combat, +6 Merit).`
        : `Outmaneuvered ${target.name}'s network, clearing your trail and seizing ${reward.toLocaleString()} cr (+${winScaled.applied.intellect} Intellect, -10 Heat, +5 Merit).`,
  };

  return {
    success: true,
    won: true,
    message: `Neutralized ${target.name}! +${reward.toLocaleString()} cr`,
    state: {
      ...apPrecheck.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat:
        method === 'outmaneuver'
          ? Math.max(0, (state.galactic_heat ?? 0) - 10)
          : state.galactic_heat ?? 0,
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(method === 'confront' ? 6 : 5, apPrecheck.multiplier), 0, 100),
      stats: winScaled.stats,
      statProgress: winScaled.statProgress,
      rivals: updated,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
