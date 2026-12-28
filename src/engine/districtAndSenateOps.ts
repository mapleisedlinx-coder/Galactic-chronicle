import { prependChronicle } from './chronicle/entries';
import type { CharacterState, ChronicleEntry, GameCatalog } from './types';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { checkSenateFloorDutyAccess } from './ageAndRoleGates';
import { clamp, type RngFn } from './enginePrimitives';
import { makeUniqueChronicleId } from './chronicleIds';
import { evaluateBorderShiftImpact } from './borderShiftImpact';
import {
  computeActiveSenateLawEffects,
  ensureSenateChamberState,
} from './institutions/senate';

export type DistrictLawLevel = 'Lax' | 'Standard' | 'Tight' | 'Martial Law';
export type DistrictEconomyStatus = 'Booming' | 'Stable' | 'Strained' | 'Blockaded';

export interface PlanetDistrictProfile {
  planetId: string;
  planetName: string;
  authorityFactionId: string;
  authorityName: string;
  lawLevel: DistrictLawLevel;
  livingCostStatus: DistrictEconomyStatus;
  costDeltaPct: number;
  localHeadline: string;
  localHeadlineKind: 'festival' | 'hazard' | 'trade';
  borderFlag: string;
  smugglingQuote: {
    routeName: string;
    payoutCredits: number;
    stakeCredits: number;
    customsRiskPct: number;
    heatGain: number;
    unlocked: boolean;
    lockReason?: string;
  };
  civicWatchQuote: {
    title: string;
    payoutCredits: number;
    heatRelief: number;
    repGain: number;
    unlocked: boolean;
    lockReason?: string;
  };
}

const DISTRICT_FESTIVALS = [
  'Starport Guild Trade Fair — surplus parts & bustling cantinas',
  'Sector Founders Gala — luxury venues booming across the upper ward',
  'Swoop Circuit Qualifiers — wager rings active in the lower docks',
  'Planetary Harvest Exchange — steady merchant foot traffic',
] as const;

const DISTRICT_HAZARDS = [
  'Customs Sweep on Docking Bay 94 — heightened cargo inspections',
  'Dockyard Labor Slowdown — elevated transit & docking tariffs',
  'Syndicate Turf Skirmish — black-market payouts spiked with heat',
  'Orbital Sensor Fog — smugglers running silent along outer lanes',
] as const;

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Computes deterministic, era-and-border-aware local district conditions,
 * smuggling ring quotes, and civic watch work for the character's current planet.
 */
export function getPlanetDistrictProfile(
  state: CharacterState,
  catalog: GameCatalog
): PlanetDistrictProfile | null {
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  if (!planet) return null;

  const border = evaluateBorderShiftImpact(state, catalog, planet.id);
  const senateEffects = computeActiveSenateLawEffects(state, catalog);
  const hash = deterministicHash(`${planet.id}:${state.currentYear}:${state.eraId}`);

  const isBlockaded = border.underSiege;
  const isFlipped = border.isFlipped;
  const lawTightness =
    (isBlockaded ? 3 : 0) +
    (isFlipped ? 2 : 0) +
    (planet.region === 'Core Worlds' ? 2 : planet.region === 'Outer Rim' ? 0 : 1) +
    (state.galactic_heat >= 50 ? 1 : 0) +
    (senateEffects.activeLaws.length >= 2 ? 1 : 0);

  const lawLevel: DistrictLawLevel =
    lawTightness >= 5
      ? 'Martial Law'
      : lawTightness >= 3
        ? 'Tight'
        : lawTightness >= 2
          ? 'Standard'
          : 'Lax';

  const livingCostStatus: DistrictEconomyStatus = isBlockaded
    ? 'Blockaded'
    : isFlipped
      ? 'Strained'
      : hash % 4 === 0
        ? 'Booming'
        : 'Stable';

  const costDeltaPct =
    livingCostStatus === 'Blockaded'
      ? 28
      : livingCostStatus === 'Strained'
        ? 14
        : livingCostStatus === 'Booming'
          ? -6
          : 0;

  const useHazard = isBlockaded || isFlipped || hash % 3 === 0;
  const localHeadline = useHazard
    ? DISTRICT_HAZARDS[hash % DISTRICT_HAZARDS.length]
    : DISTRICT_FESTIVALS[hash % DISTRICT_FESTIVALS.length];
  const localHeadlineKind: 'festival' | 'hazard' | 'trade' = useHazard
    ? 'hazard'
    : hash % 2 === 0
      ? 'festival'
      : 'trade';

  const baseCustomsRisk =
    lawLevel === 'Martial Law'
      ? 48
      : lawLevel === 'Tight'
        ? 34
        : lawLevel === 'Standard'
          ? 22
          : 14;
  const customsRiskPct = clamp(
    Math.round(baseCustomsRisk * 0.6 + border.inspectionRiskPct * 0.4 + state.galactic_heat * 0.15),
    10,
    78
  );

  const smugglingBonusMult = 1 + (isBlockaded ? 0.45 : isFlipped ? 0.25 : 0);
  const payoutCredits = Math.round((420 + (hash % 5) * 95) * smugglingBonusMult);
  const stakeCredits = Math.round(payoutCredits * 0.35);
  const heatGain = lawLevel === 'Martial Law' ? 12 : lawLevel === 'Tight' ? 9 : 6;

  const smugglingUnlocked = state.alive && !state.prison && state.age >= 16 && state.credits >= stakeCredits;
  const smugglingLockReason = !state.alive
    ? 'Unavailable'
    : state.prison
      ? 'Detained'
      : state.age < 16
        ? 'Requires Age 16+'
        : state.credits < stakeCredits
          ? `Need ${stakeCredits.toLocaleString()} cr stake`
          : undefined;

  const civicUnlocked = state.alive && !state.prison && state.age >= 14;
  const civicLockReason = !state.alive
    ? 'Unavailable'
    : state.prison
      ? 'Detained'
      : state.age < 14
        ? 'Requires Age 14+'
        : undefined;

  const borderFlag = border.underSiege
    ? 'Active Siege'
    : border.isFlipped
      ? `Border Shift (${border.controllerName})`
      : border.canonLocked
        ? 'Canon Locked'
        : 'Stable Sector';

  return {
    planetId: planet.id,
    planetName: planet.name,
    authorityFactionId: border.controllerFactionId,
    authorityName: border.controllerName,
    lawLevel,
    livingCostStatus,
    costDeltaPct,
    localHeadline,
    localHeadlineKind,
    borderFlag,
    smugglingQuote: {
      routeName: `${planet.name} Undercity → Rim Drop`,
      payoutCredits,
      stakeCredits,
      customsRiskPct,
      heatGain,
      unlocked: smugglingUnlocked,
      lockReason: smugglingLockReason,
    },
    civicWatchQuote: {
      title: `${planet.name} Civic Watch Patrol`,
      payoutCredits: 180 + (hash % 3) * 45,
      heatRelief: 6,
      repGain: 4,
      unlocked: civicUnlocked,
      lockReason: civicLockReason,
    },
  };
}

export interface DistrictOpResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

/**
 * Executes either a District Smuggling Ring Run (high credits + heat vs customs sweep)
 * or a Civic Watch Patrol (lawful credits + faction standing + heat relief).
 */
export function runDistrictOperation(
  state: CharacterState,
  catalog: GameCatalog,
  mode: 'contraband' | 'civic_watch',
  rng: RngFn = Math.random
): DistrictOpResult {
  const profile = getPlanetDistrictProfile(state, catalog);
  if (!profile) {
    return { state, success: false, message: 'No charted planet found for district operations.' };
  }

  if (mode === 'contraband') {
    if (!profile.smugglingQuote.unlocked) {
      return {
        state,
        success: false,
        message: profile.smugglingQuote.lockReason ?? 'Smuggling run unavailable.',
      };
    }
    const ap = spendActionPoint(state, `district:smuggling:${profile.planetId}`);
    if (!ap.allowed) {
      return { state, success: false, message: 'No annual actions remaining.' };
    }

    const roll = rng() * 100;
    const busted = roll < profile.smugglingQuote.customsRiskPct;
    const nextCredits = busted
      ? Math.max(0, ap.state.credits - profile.smugglingQuote.stakeCredits)
      : ap.state.credits + profile.smugglingQuote.payoutCredits;
    const nextHeat = clamp(
      ap.state.galactic_heat + (busted ? profile.smugglingQuote.heatGain + 5 : profile.smugglingQuote.heatGain),
      0,
      100
    );

    const title = busted
      ? `Customs Sweep on ${profile.planetName}`
      : `Smuggling Run Cleared: ${profile.planetName}`;
    const body = busted
      ? `${profile.authorityName} customs intercepted your contraband crate in the docks (-${profile.smugglingQuote.stakeCredits.toLocaleString()} cr, +${profile.smugglingQuote.heatGain + 5} Heat).`
      : `Moved black-market cargo past ${profile.lawLevel.toLowerCase()} patrols on ${profile.planetName} (+${profile.smugglingQuote.payoutCredits.toLocaleString()} cr, +${profile.smugglingQuote.heatGain} Heat).`;

    const nextState: CharacterState = {
      ...ap.state,
      credits: nextCredits,
      peakCredits: Math.max(ap.state.peakCredits, nextCredits),
      galactic_heat: nextHeat,
      chronicle: prependChronicle({
          id: makeUniqueChronicleId('district_smug', ap.state.currentYear, ap.state.chronicle, ap.state.age),
          age: ap.state.age,
          year: ap.state.currentYear,
          title,
          body,
          type: busted ? ('warning' as const) : ('life' as const),
        }, ap.state.chronicle),
    };
    return { state: nextState, success: !busted, message: body };
  }

  // Lawful Civic Watch Patrol
  if (!profile.civicWatchQuote.unlocked) {
    return {
      state,
      success: false,
      message: profile.civicWatchQuote.lockReason ?? 'Civic Watch unavailable.',
    };
  }
  const ap = spendActionPoint(state, `district:civic:${profile.planetId}`);
  if (!ap.allowed) {
    return { state, success: false, message: 'No annual actions remaining.' };
  }

  const nextCredits = ap.state.credits + profile.civicWatchQuote.payoutCredits;
  const nextHeat = clamp(ap.state.galactic_heat - profile.civicWatchQuote.heatRelief, 0, 100);
  const repGain = scaleRewardByMultiplier(profile.civicWatchQuote.repGain, ap.multiplier);
  const targetFactionId = profile.authorityFactionId;
  const nextFactionRep = { ...(ap.state.factionRep ?? {}) };
  if (targetFactionId && repGain > 0) {
    nextFactionRep[targetFactionId] = clamp(
      (nextFactionRep[targetFactionId] ?? 0) + repGain,
      -100,
      100
    );
  }
  const repNote = repGain > 0 ? `, +${repGain} ${profile.authorityName} Rep` : '';
  const body = `Assisted ${profile.authorityName} civic watch on ${profile.planetName} (+${profile.civicWatchQuote.payoutCredits.toLocaleString()} cr, -${profile.civicWatchQuote.heatRelief} Heat${repNote}).`;

  const civicEntry: ChronicleEntry = {
    id: makeUniqueChronicleId('district_civic', ap.state.currentYear, ap.state.chronicle, ap.state.age),
    age: ap.state.age,
    year: ap.state.currentYear,
    title: profile.civicWatchQuote.title,
    body,
    type: 'life',
  };
  const nextState: CharacterState = {
    ...ap.state,
    credits: nextCredits,
    peakCredits: Math.max(ap.state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    factionRep: nextFactionRep,
    chronicle: prependChronicle(civicEntry, ap.state.chronicle),
  };
  return { state: nextState, success: true, message: body };
}

export type SenatePolicyWarTacticId =
  | 'coalition_whip'
  | 'syndicate_backchannel'
  | 'public_floor_speech';

export interface SenatePolicyWarTactic {
  id: SenatePolicyWarTacticId;
  label: string;
  costCredits: number;
  projectedSwingPct: number;
  heatDelta: number;
  detail: string;
  canAfford: boolean;
}

export interface SenatePolicyWarBrief {
  billTitle: string;
  playerStance: 'aye' | 'nay';
  currentSupportPct: number;
  housePactLabel: string | null;
  housePactVotesBonus: number;
  factionCoalitionBonus: number;
  activeSiegeCount: number;
  ripplePreview: string;
  tactics: SenatePolicyWarTactic[];
}

/**
 * Evaluates Senate Policy War coalition leverage—explicitly crediting House Marriage
 * Pacts, Charisma, Faction Standing, and active frontier sieges.
 */
export function getSenatePolicyWarBrief(
  state: CharacterState,
  catalog: GameCatalog
): SenatePolicyWarBrief {
  const chamber = ensureSenateChamberState(state, catalog);
  const bill = chamber.activeBill!;
  const pact = state.activeMarriagePact;
  const housePactVotesBonus = pact?.votesBonus ?? 0;
  const factionRep = state.factionRep?.[state.factionId] ?? 0;
  const factionCoalitionBonus = Math.max(0, Math.floor(factionRep / 20));
  const activeSiegeCount = state.activeSieges?.length ?? 0;

  const whipSwing = clamp(5 + Math.round(housePactVotesBonus * 0.6) + factionCoalitionBonus, 5, 16);
  const syndicateSwing = clamp(9 + (activeSiegeCount > 0 ? 2 : 0), 8, 14);
  const speechSwing = clamp(4 + Math.floor(state.stats.charisma / 22), 4, 10);

  const ripplePreview =
    bill.category === 'taxation' || bill.category === 'superproject'
      ? 'Passage shifts planetary trade tariffs, district living costs, and smuggling profit margins.'
      : bill.category === 'military' || bill.category === 'force_oversight'
        ? 'Passage tightens sector customs enforcement and changes wartime convoy escort readiness.'
        : 'Passage reshapes Senate faction standing, civic stipends, and district public trust.';

  const tactics: SenatePolicyWarTactic[] = [
    {
      id: 'coalition_whip',
      label: pact ? `Whip ${pact.houseLabel} Coalition` : 'Whip Faction Coalition',
      costCredits: 300,
      projectedSwingPct: whipSwing,
      heatDelta: 0,
      detail: pact
        ? `Leverages +${housePactVotesBonus} House Pact votes & faction standing to swing roll call ${whipSwing}%.`
        : `Mobilizes faction delegates (+${factionCoalitionBonus} bonus) to swing roll call ${whipSwing}%.`,
      canAfford: state.credits >= 300,
    },
    {
      id: 'syndicate_backchannel',
      label: 'Syndicate Backchannel',
      costCredits: 450,
      projectedSwingPct: syndicateSwing,
      heatDelta: 7,
      detail: `Uses outer-rim lobbyists for a +${syndicateSwing}% swing (+7 Galactic Heat).`,
      canAfford: state.credits >= 450,
    },
    {
      id: 'public_floor_speech',
      label: 'HoloNet Floor Address',
      costCredits: 0,
      projectedSwingPct: speechSwing,
      heatDelta: 0,
      detail: `No-credit-cost Charisma-backed speech (+${speechSwing}% swing, +3 Morale).`,
      canAfford: true,
    },
  ];

  return {
    billTitle: bill.title,
    playerStance: bill.playerStance,
    currentSupportPct: bill.supportPct,
    housePactLabel: pact?.houseLabel ?? null,
    housePactVotesBonus,
    factionCoalitionBonus,
    activeSiegeCount,
    ripplePreview,
    tactics,
  };
}

export function executeSenatePolicyWarTactic(
  state: CharacterState,
  catalog: GameCatalog,
  tacticId: SenatePolicyWarTacticId
): DistrictOpResult {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot lobby on the Senate floor right now.' };
  }
  const senateGate = checkSenateFloorDutyAccess(state, catalog);
  if (!senateGate.allowed) {
    return { state, success: false, message: senateGate.reason! };
  }
  const brief = getSenatePolicyWarBrief(state, catalog);
  const tactic = brief.tactics.find((t) => t.id === tacticId);
  if (!tactic) {
    return { state, success: false, message: 'Unknown Senate policy maneuver.' };
  }
  if (!tactic.canAfford) {
    return {
      state,
      success: false,
      message: `Need ${tactic.costCredits.toLocaleString()} cr for ${tactic.label}.`,
    };
  }

  const ap = spendActionPoint(state, `senate:policy_war:${tacticId}`);
  if (!ap.allowed) {
    return { state, success: false, message: 'No annual actions remaining.' };
  }

  const chamber = ensureSenateChamberState(ap.state, catalog);
  const bill = chamber.activeBill!;
  const direction = bill.playerStance === 'aye' ? 1 : -1;
  const effectiveSwing =
    ap.multiplier < 1
      ? Math.max(1, Math.round(tactic.projectedSwingPct * ap.multiplier))
      : tactic.projectedSwingPct;
  const nextSupport = clamp(bill.supportPct + direction * effectiveSwing, 5, 95);
  const nextCredits = Math.max(0, ap.state.credits - tactic.costCredits);
  const nextHeat = clamp(ap.state.galactic_heat + tactic.heatDelta, 0, 100);
  const moraleGain =
    tacticId === 'public_floor_speech' ? scaleRewardByMultiplier(3, ap.multiplier) : 0;
  const nextMorale = clamp(ap.state.stats.morale + moraleGain, 0, 100);

  const summary = `${tactic.label} moved "${bill.title}" to ${nextSupport}% Aye (${bill.playerStance.toUpperCase()} stance).`;
  const warEntry: ChronicleEntry = {
    id: makeUniqueChronicleId('senate_war', ap.state.currentYear, ap.state.chronicle, ap.state.age),
    age: ap.state.age,
    year: ap.state.currentYear,
    title: `Senate Policy War: ${tactic.label}`,
    body: summary,
    type: 'faction',
  };
  const nextState: CharacterState = {
    ...ap.state,
    credits: nextCredits,
    galactic_heat: nextHeat,
    stats: { ...ap.state.stats, morale: nextMorale },
    senateChamberState: {
      ...chamber,
      activeBill: {
        ...bill,
        supportPct: nextSupport,
        lobbyActionsThisBill: bill.lobbyActionsThisBill + 1,
      },
    },
    chronicle: prependChronicle(warEntry, ap.state.chronicle),
  };

  return { state: nextState, success: true, message: summary };
}
