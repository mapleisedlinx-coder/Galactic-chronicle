import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import {
  CharacterState,
  ChronicleEntry,
  CustomDroidModelId,
  CustomDroidRecord,
  DroidTaskId,
  ExoticCreatureSpeciesId,
  GameCatalog,
  HolocronActionId,
  HolocronArtifactRecord,
  HolocronLegacyState,
  HolocronTradition,
  OwnedVenueRecord,
  TamedCreatureRecord,
  VenueActionId,
  VenueOperatingPolicy,
  VenueTypeId,
} from './types';
import {
  formatMarketMultiplierPct,
  getPlanetMarketDemandByIdOrName,
  getVenueMarketDemandMultiplier,
} from './localMarketDemand';
import {
  checkDroidWorkshopAccess,
  checkExoticCreatureAccess,
  checkVenueBusinessAccess,
} from './ageAndRoleGates';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';

// ============================================================================
// 1. PERSONAL DROID WORKSHOP & EXOTIC STAR WARS CREATURES
// ============================================================================

export interface DroidModelDefinition {
  id: CustomDroidModelId;
  name: string;
  chassisClass: string;
  defaultPrefix: string;
  cost: number;
  baseAnnualDividend: number;
  passiveBonusLabel: string;
  description: string;
  signatureTaskId: DroidTaskId;
  signatureTaskLabel: string;
}

export const DROID_WORKSHOP_CATALOG: DroidModelDefinition[] = [
  {
    id: 'astromech_r_series',
    name: 'R-Series / BB-Unit Astromech',
    chassisClass: 'Astromech & Slicing Unit',
    defaultPrefix: 'R4-X',
    cost: 1200,
    baseAnnualDividend: 350,
    passiveBonusLabel: '+4 Intellect & Starship Navigation',
    description:
      'Equipped with a scomp-link electro-probe, holoprojector, and hyperspace nav-computer matrix. Unmatched at terminal slicing and starship overhaul.',
    signatureTaskId: 'slice_terminal',
    signatureTaskLabel: 'Slice Encrypted Databank (+Credits & Intellect)',
  },
  {
    id: 'protocol_3po',
    name: '3PO / RA-7 Protocol & Etiquette Unit',
    chassisClass: 'Diplomatic & Trade Envoy',
    defaultPrefix: 'C-8PO',
    cost: 1100,
    baseAnnualDividend: 450,
    passiveBonusLabel: '+5 Charisma & Trade Stipend',
    description:
      'Fluent in over six million forms of communication with Verpine trade-brokerage subroutines and Senatorial etiquette protocols.',
    signatureTaskId: 'diplomatic_protocol',
    signatureTaskLabel: 'Broker Trade & Diplomatic Accord (+Credits & Charisma)',
  },
  {
    id: 'assassin_hk_ig',
    name: 'HK / IG-Series Tactical Enforcer',
    chassisClass: 'Combat & Perimeter Security',
    defaultPrefix: 'HK-77',
    cost: 2400,
    baseAnnualDividend: 500,
    passiveBonusLabel: '+6 Combat & Bounty Security',
    description:
      'Armored durasteel chassis with threat-assessment optics, gyro-stabilized targeting arrays, and sardonic meatbag commentary.',
    signatureTaskId: 'tactical_sweep',
    signatureTaskLabel: 'Tactical Perimeter Sweep (+Combat, +Credits, -Heat)',
  },
  {
    id: 'explorer_bd_unit',
    name: 'BD-Series Companion Scout Unit',
    chassisClass: 'Relic Scanner & Stim Dispenser',
    defaultPrefix: 'BD-9',
    cost: 1450,
    baseAnnualDividend: 380,
    passiveBonusLabel: '+4 Health, +4 Morale & Holomap',
    description:
      'Shoulder-mounted exploratory companion equipped with emergency bacta-stim canisters, holomap projector, and ancient ruin scanners.',
    signatureTaskId: 'starship_overhaul',
    signatureTaskLabel: 'Field Salvage & Stim Synthesis (+Health, +Morale, +Credits)',
  },
  {
    id: 'med_21b_surgical',
    name: '2-1B / FX-Series Surgical Med-Droid',
    chassisClass: 'Bacta & Cybernetic Diagnostics',
    defaultPrefix: '2-1B',
    cost: 1750,
    baseAnnualDividend: 420,
    passiveBonusLabel: '+7 Health & Longevity Care',
    description:
      'Precision medical and cybernetic diagnostic droid capable of rapid tissue regeneration, toxin purging, and private clinic consultations.',
    signatureTaskId: 'starship_overhaul',
    signatureTaskLabel: 'Bacta Diagnostics & Clinic Consult (+12 Health, +Credits)',
  },
];

export interface ExoticCreatureDefinition {
  id: ExoticCreatureSpeciesId;
  name: string;
  homeworld: string;
  tameCost: number;
  annualUpkeep: number;
  moraleBonus: number;
  combatBonus: number;
  charismaBonus: number;
  description: string;
}

export const EXOTIC_CREATURES_CATALOG: ExoticCreatureDefinition[] = [
  {
    id: 'loth_cat',
    name: 'Loth-Cat (Lothal Prairie Feline)',
    homeworld: 'Lothal',
    tameCost: 350,
    annualUpkeep: 40,
    moraleBonus: 7,
    combatBonus: 1,
    charismaBonus: 3,
    description:
      'Independent, Force-attuned feline native to the plains of Lothal. Fiercely loyal once bonded and purrs like a sublight engine.',
  },
  {
    id: 'tooka',
    name: 'Coruscanti Tooka Companion',
    homeworld: 'Coruscant / Lothal',
    tameCost: 280,
    annualUpkeep: 35,
    moraleBonus: 6,
    combatBonus: 0,
    charismaBonus: 4,
    description:
      'Affectionate wide-eyed feline prized across starships and apartments from the Core Worlds to the Outer Rim.',
  },
  {
    id: 'voorpak',
    name: 'Naboo Royal Voorpak',
    homeworld: 'Naboo',
    tameCost: 500,
    annualUpkeep: 55,
    moraleBonus: 5,
    combatBonus: 0,
    charismaBonus: 6,
    description:
      'Eight-legged fluffy lap creature favored by Naboo royalty and Core World senators as a symbol of refined prestige.',
  },
  {
    id: 'massiff_tracker',
    name: 'Armored Massiff Tracker Hound',
    homeworld: 'Tatooine / Geonosis',
    tameCost: 850,
    annualUpkeep: 90,
    moraleBonus: 4,
    combatBonus: 6,
    charismaBonus: 1,
    description:
      'Spined reptilian sentry hound trained by Tusken Raiders and Clone ARF troopers for perimeter defense and tracking.',
  },
  {
    id: 'blurrg_mount',
    name: 'Outback Blurrg Saddle-Mount',
    homeworld: 'Ryloth / Arvala-7',
    tameCost: 1400,
    annualUpkeep: 140,
    moraleBonus: 6,
    combatBonus: 7,
    charismaBonus: 2,
    description:
      'Sturdy bipedal reptilian mount with surprising speed and resilience across harsh deserts and Twi’lek freedom fighter camps.',
  },
  {
    id: 'juvenile_rancor',
    name: 'Imprinted Juvenile Rancor',
    homeworld: 'Dathomir',
    tameCost: 3800,
    annualUpkeep: 320,
    moraleBonus: 9,
    combatBonus: 14,
    charismaBonus: 5,
    description:
      'Imprinted at hatching according to Dathomiri Nightsister and Mandalorian beastmaster lore. A terrifyingly loyal apex guardian.',
  },
];

function clampStat(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function makeChronicle(
  state: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeUniqueChronicleId(prefix, state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
}

export function buildOrPurchaseCustomDroid(
  state: CharacterState,
  modelId: CustomDroidModelId,
  customDesignation?: string
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot access the Droid Workshop while imprisoned.' };
  }
  const droidGate = checkDroidWorkshopAccess(state.age);
  if (!droidGate.allowed) {
    return { state, summary: droidGate.reason! };
  }
  const model = DROID_WORKSHOP_CATALOG.find((m) => m.id === modelId);
  if (!model) {
    return { state, summary: 'Droid schematic not found in workshop database.' };
  }

  const currentDroids = state.customDroids ?? [];
  if (currentDroids.length >= 4) {
    return {
      state,
      summary: 'Your droid workshop bay is at maximum capacity (4 active custom droids).',
    };
  }

  if (state.credits < model.cost) {
    return {
      state,
      summary: `Insufficient credits to assemble ${model.name} (${model.cost.toLocaleString()} cr required).`,
    };
  }

  const suffix = Math.floor(10 + ((state.age * 13 + currentDroids.length * 29) % 89));
  const designation =
    customDesignation?.trim() || `${model.defaultPrefix}${suffix}`;
  const gen = state.generation ?? 1;

  const newDroid: CustomDroidRecord = {
    id: `droid_${model.id}_${state.currentYear}_${currentDroids.length + 1}`,
    designation,
    modelId: model.id,
    modelName: model.name,
    chassisClass: model.chassisClass,
    markLevel: 1,
    personalityQuirk:
      model.id === 'assassin_hk_ig'
        ? 'Sardonic Statement Protocol'
        : model.id === 'astromech_r_series'
        ? 'Unwiped Sassy Binary Whistles'
        : model.id === 'protocol_3po'
        ? 'Anxious Odds Calculator'
        : model.id === 'explorer_bd_unit'
        ? 'Curious Holo-Chirp Scanner'
        : 'Dry Bedside Diagnostics',
    memoryYearsIntact: 1,
    inheritedFromGeneration: gen,
    annualDividend: model.baseAnnualDividend,
    passiveBonusLabel: model.passiveBonusLabel,
    lastTaskYear: undefined,
  };

  const statMods: Record<string, number> = {};
  if (model.id === 'astromech_r_series') statMods.intellect = 4;
  if (model.id === 'protocol_3po') statMods.charisma = 5;
  if (model.id === 'assassin_hk_ig') statMods.combat = 6;
  if (model.id === 'explorer_bd_unit') {
    statMods.health = 4;
    statMods.morale = 4;
  }
  if (model.id === 'med_21b_surgical') statMods.health = 7;
  const scaled = applyScaledStatMods(state, statMods);

  const summary = `Assembled and activated ${designation} (${model.name} Mk I)! Its memory core is locked against factory wipes so it will serve your lineage across generations.`;
  const entry = makeChronicle(
    state,
    'droid_build',
    'life',
    `Droid Activated: ${designation}`,
    summary
  );

  return {
    state: {
      ...state,
      credits: state.credits - model.cost,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      customDroids: [...currentDroids, newDroid],
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
    summary,
  };
}

export function upgradeCustomDroid(
  state: CharacterState,
  droidId: string
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot upgrade droids while imprisoned.' };
  }
  const droidGate = checkDroidWorkshopAccess(state.age);
  if (!droidGate.allowed) {
    return { state, summary: droidGate.reason! };
  }
  const currentDroids = state.customDroids ?? [];
  const target = currentDroids.find((d) => d.id === droidId);
  if (!target) {
    return { state, summary: 'Droid unit not found in your workshop.' };
  }

  if (target.markLevel >= 3) {
    return {
      state,
      summary: `${target.designation} is already upgraded to peak Mk III Verpine Heuristic Core specification.`,
    };
  }

  const nextMark = (target.markLevel + 1) as 1 | 2 | 3;
  const upgradeCost = nextMark === 2 ? 950 : 1850;
  if (state.credits < upgradeCost) {
    return {
      state,
      summary: `Insufficient credits to upgrade ${target.designation} to Mk ${nextMark === 2 ? 'II' : 'III'} (${upgradeCost.toLocaleString()} cr required).`,
    };
  }

  const dividendBoost = nextMark === 2 ? 250 : 450;
  const updatedDroid: CustomDroidRecord = {
    ...target,
    markLevel: nextMark,
    annualDividend: target.annualDividend + dividendBoost,
  };

  const scaled = applyScaledStatMods(state, {
    intellect: 2,
    combat: 2,
    morale: 2,
  });

  const summary = `Upgraded ${target.designation} to Mk ${nextMark === 2 ? 'II' : 'III'} heuristic core! Annual utility yield increased to +${updatedDroid.annualDividend} cr/yr.`;
  const entry = makeChronicle(
    state,
    'droid_upgrade',
    'life',
    `Droid Upgraded: ${target.designation} Mk ${nextMark === 2 ? 'II' : 'III'}`,
    summary
  );

  return {
    state: {
      ...state,
      credits: state.credits - upgradeCost,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      customDroids: currentDroids.map((d) => (d.id === droidId ? updatedDroid : d)),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
    summary,
  };
}

export function executeCustomDroidTask(
  state: CharacterState,
  droidId: string,
  taskId: DroidTaskId
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot dispatch droid operations while imprisoned.' };
  }
  const droidGate = checkDroidWorkshopAccess(state.age);
  if (!droidGate.allowed) {
    return { state, summary: droidGate.reason! };
  }
  const apPrecheck = spendActionPoint(state, `droid:task:${taskId}`);
  if (!apPrecheck.allowed) {
    return { state, summary: apPrecheck.message };
  }

  const currentDroids = state.customDroids ?? [];
  const target = currentDroids.find((d) => d.id === droidId);
  if (!target) {
    return { state, summary: 'Droid unit not found.' };
  }

  if (target.lastTaskYear === state.currentYear) {
    return {
      state,
      summary: `${target.designation} has already completed a primary field assignment this year.`,
    };
  }

  const mkMult = target.markLevel;
  const memoryBonus = Math.min(400, target.memoryYearsIntact * 25);
  let creditGain = 0;
  let heatDelta = 0;
  const statMods: Record<string, number> = {};
  let summary = '';

  if (taskId === 'slice_terminal') {
    creditGain = 450 * mkMult + memoryBonus;
    statMods.intellect = 2 + mkMult;
    summary = `${target.designation} sliced an encrypted sector terminal using ${target.memoryYearsIntact} yrs of unwiped heuristic memory, recovering +${creditGain.toLocaleString()} cr and valuable technical schematics!`;
  } else if (taskId === 'starship_overhaul') {
    creditGain = 350 * mkMult + memoryBonus;
    statMods.health = 6 + mkMult * 2;
    statMods.morale = 5;
    summary = `${target.designation} overhauled your life-support, cybernetics, and equipment diagnostics (+${6 + mkMult * 2} Health, +5 Morale, +${creditGain.toLocaleString()} cr saved).`;
  } else if (taskId === 'tactical_sweep') {
    creditGain = 520 * mkMult + memoryBonus;
    heatDelta = -(6 + mkMult * 3);
    statMods.combat = 3 + mkMult;
    summary = `${target.designation} executed a tactical perimeter sweep, neutralizing syndicate trackers (+${3 + mkMult} Combat, ${heatDelta} Heat, +${creditGain.toLocaleString()} cr bounty salvage).`;
  } else {
    creditGain = 500 * mkMult + memoryBonus;
    statMods.charisma = 3 + mkMult;
    statMods.morale = 4;
    summary = `${target.designation} translated a high-stakes offworld trade negotiation in 6 million dialects (+${3 + mkMult} Charisma, +${creditGain.toLocaleString()} cr broker fee).`;
  }

  const scaled = applyScaledStatMods(apPrecheck.state, statMods);
  const updatedDroid: CustomDroidRecord = {
    ...target,
    memoryYearsIntact: target.memoryYearsIntact + 1,
    lastTaskYear: state.currentYear,
  };
  const entry = makeChronicle(
    state,
    'droid_task',
    'life',
    `Droid Operation: ${target.designation}`,
    summary
  );

  return {
    state: {
      ...apPrecheck.state,
      credits: state.credits + scaleRewardByMultiplier(creditGain, apPrecheck.multiplier),
      peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(creditGain, apPrecheck.multiplier)),
      galactic_heat: clampStat((state.galactic_heat ?? 0) + heatDelta, 0, 100),
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      customDroids: currentDroids.map((d) => (d.id === droidId ? updatedDroid : d)),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
    summary,
  };
}

export function tameExoticCreature(
  state: CharacterState,
  speciesId: ExoticCreatureSpeciesId
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot tame exotic creatures while imprisoned.' };
  }
  const creatureGate = checkExoticCreatureAccess(state.age);
  if (!creatureGate.allowed) {
    return { state, summary: creatureGate.reason! };
  }
  const def = EXOTIC_CREATURES_CATALOG.find((c) => c.id === speciesId);
  if (!def) {
    return { state, summary: 'Creature species not found.' };
  }

  const currentCreatures = state.tamedCreatures ?? [];
  if (currentCreatures.some((c) => c.speciesId === speciesId)) {
    return { state, summary: `You have already bonded with a ${def.name}.` };
  }

  if (state.credits < def.tameCost) {
    return {
      state,
      summary: `Insufficient credits to acquire rations & paddock gear for ${def.name} (${def.tameCost.toLocaleString()} cr required).`,
    };
  }

  const callSigns: Record<ExoticCreatureSpeciesId, string> = {
    loth_cat: 'Merei',
    tooka: 'Pip',
    voorpak: 'Aurore',
    massiff_tracker: 'Krayt',
    blurrg_mount: 'Kuill-Runner',
    juvenile_rancor: 'Pateesa-Rex',
  };

  const newCreature: TamedCreatureRecord = {
    id: `creature_${def.id}_${state.currentYear}`,
    name: callSigns[def.id],
    speciesId: def.id,
    speciesName: def.name,
    homeworld: def.homeworld,
    bondLevel: 40,
    moraleBonus: def.moraleBonus,
    combatBonus: def.combatBonus,
    charismaBonus: def.charismaBonus,
    annualUpkeep: def.annualUpkeep,
    lastBondYear: state.currentYear,
  };

  const scaled = applyScaledStatMods(state, {
    morale: def.moraleBonus,
    combat: def.combatBonus,
    charisma: def.charismaBonus,
  });

  const summary = `Tamed and imprinted ${newCreature.name}, a ${def.name} from ${def.homeworld}! (+${def.moraleBonus} Morale, +${def.combatBonus} Combat, +${def.charismaBonus} Charisma).`;
  const entry = makeChronicle(
    state,
    'tame_creature',
    'life',
    `Exotic Creature Tamed: ${def.name}`,
    summary
  );

  return {
    state: {
      ...state,
      credits: state.credits - def.tameCost,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      tamedCreatures: [...currentCreatures, newCreature],
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
    summary,
  };
}

export function bondWithExoticCreature(
  state: CharacterState,
  creatureId: string
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot bond with exotic beasts while imprisoned.' };
  }
  const creatureGate = checkExoticCreatureAccess(state.age);
  if (!creatureGate.allowed) {
    return { state, summary: creatureGate.reason! };
  }
  const apPrecheck = spendActionPoint(state, `creature:bond:${creatureId}`);
  if (!apPrecheck.allowed) {
    return { state, summary: apPrecheck.message };
  }

  const currentCreatures = state.tamedCreatures ?? [];
  const target = currentCreatures.find((c) => c.id === creatureId);
  if (!target) {
    return { state, summary: 'Creature not found in your menagerie.' };
  }

  const nextBond = clampStat(target.bondLevel + 20, 0, 100);
  const updated: TamedCreatureRecord = {
    ...target,
    bondLevel: nextBond,
    lastBondYear: state.currentYear,
  };

  const scaled = applyScaledStatMods(apPrecheck.state, {
    morale: 6,
    combat: target.combatBonus > 0 ? 3 : 1,
    health: 4,
  });

  const summary = `Trained and patrolled the sector with ${target.name} (${target.speciesName}). Bond level reached ${nextBond}% (+6 Morale, +4 Health).`;
  const entry = makeChronicle(
    state,
    'bond_creature',
    'life',
    `Bonded with ${target.name}`,
    summary
  );

  return {
    state: {
      ...apPrecheck.state,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      tamedCreatures: currentCreatures.map((c) => (c.id === creatureId ? updated : c)),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
    summary,
  };
}

// ============================================================================
// 2. CANTINA BUSINESS & CRIMINAL SYNDICATE VENUE EMPIRE
// ============================================================================

export interface VenueDefinition {
  id: VenueTypeId;
  name: string;
  purchaseCost: number;
  baseAnnualProfit: number;
  description: string;
  specialtyEventLabel: string;
}

export const VENUE_EMPIRE_CATALOG: VenueDefinition[] = [
  {
    id: 'spaceport_cantina',
    name: 'Outer Rim Spaceport Cantina & Lounge',
    purchaseCost: 3500,
    baseAnnualProfit: 1150,
    description:
      'Dimly lit jizz-wailer stage, Corellian ale taps, and private smuggling booths where pilots, bounty hunters, and locals spend their credits.',
    specialtyEventLabel: 'Host Jizz-Band Gala & Broker Booths',
  },
  {
    id: 'nar_shaddaa_casino',
    name: 'High-Stakes Sabacc & Pazaak Casino',
    purchaseCost: 7500,
    baseAnnualProfit: 2450,
    description:
      'Glittering neon gaming floor hosting Corellian Spike Sabacc tables, hologram lugjack machines, and VIP Hutt high-rollers.',
    specialtyEventLabel: 'Host Sector Championship Sabacc Night',
  },
  {
    id: 'corellian_drydock',
    name: 'Orbital Starship Repair & Mod Drydock',
    purchaseCost: 11000,
    baseAnnualProfit: 3400,
    description:
      'Private orbital berth servicing freighters, hyperdrive overhauls, and discreet transponder modifications for independent captains.',
    specialtyEventLabel: 'Fulfill Fleet Hyperdrive Overhaul Contract',
  },
  {
    id: 'spice_bacta_refinery',
    name: 'Medical Bacta & Exotic Spice Refinery',
    purchaseCost: 16500,
    baseAnnualProfit: 5200,
    description:
      'High-volume industrial synthesizer capable of refining pure medical-grade bacta by day or illicit syndicate spice shipments by night.',
    specialtyEventLabel: 'Export Bulk Sector Supply Shipment',
  },
];

export const BUSINESS_OWNER_PROFIT_BONUS = 0.25;
export const UNDERWORLD_FRONT_BONUS = 0.1;
export const BUSINESS_OWNER_DEED_DISCOUNT = 0.15;

export const UNDERWORLD_FRONT_FACTIONS = new Set<string>([
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'black_sun',
  'bounty_hunters_guild',
]);

export function isBusinessOwnerJob(jobId: string | null | undefined): boolean {
  return Boolean(jobId && /_civ_business_owner$/i.test(jobId));
}

export function isUnderworldFrontOperator(
  state: Pick<CharacterState, 'currentJobId' | 'factionId' | 'ownedVenues'>
): boolean {
  if (!isBusinessOwnerJob(state.currentJobId)) return false;
  return (
    UNDERWORLD_FRONT_FACTIONS.has(state.factionId) ||
    (state.ownedVenues ?? []).some((v) => v.operatingPolicy === 'shadow_front')
  );
}

export function getEffectiveVenuePurchaseCost(
  state: Pick<CharacterState, 'currentJobId'>,
  baseCost: number
): number {
  if (isBusinessOwnerJob(state.currentJobId)) {
    return Math.round(baseCost * (1 - BUSINESS_OWNER_DEED_DISCOUNT));
  }
  return baseCost;
}

export function computeVenueAnnualNetProfit(
  venue: OwnedVenueRecord,
  state?: CharacterState | Pick<CharacterState, 'currentJobId' | 'factionId'>,
  catalog?: GameCatalog
): number {
  const securityMultiplier =
    venue.securityTier === 3 ? 1.35 : venue.securityTier === 2 ? 1.15 : 1.0;
  const policyMultiplier =
    venue.operatingPolicy === 'shadow_front'
      ? 1.65
      : venue.operatingPolicy === 'high_roller'
      ? 1.3
      : 1.0;
  let proprietorMultiplier = 1.0;
  if (state && isBusinessOwnerJob(state.currentJobId)) {
    proprietorMultiplier += BUSINESS_OWNER_PROFIT_BONUS;
    if (
      venue.operatingPolicy === 'shadow_front' &&
      UNDERWORLD_FRONT_FACTIONS.has(state.factionId)
    ) {
      proprietorMultiplier += UNDERWORLD_FRONT_BONUS;
    }
  }
  const marketMultiplier =
    state && catalog && 'eraId' in state
      ? getVenueMarketDemandMultiplier(venue, state, catalog)
      : 1.0;
  return Math.round(
    venue.baseAnnualProfit *
      securityMultiplier *
      policyMultiplier *
      proprietorMultiplier *
      marketMultiplier
  );
}

export interface BusinessOwnerPortfolioSummary {
  isBusinessOwner: boolean;
  isUnderworldFront: boolean;
  isUnderworldFaction: boolean;
  ownedCount: number;
  shadowFrontCount: number;
  deedDiscountPct: number;
  baseProfitBonusPct: number;
  syndicateFrontBonusPct: number;
  totalAnnualVenueProfit: number;
  totalAnnualVenueHeat: number;
  localMarketMultiplier: number;
  localMarketTierLabel: string;
  localMarketPlanetName: string;
}

export function getBusinessOwnerPortfolioSummary(
  state: CharacterState,
  catalog?: GameCatalog
): BusinessOwnerPortfolioSummary {
  const venues = state.ownedVenues ?? [];
  const isBusinessOwner = isBusinessOwnerJob(state.currentJobId);
  const isUnderworldFaction = UNDERWORLD_FRONT_FACTIONS.has(state.factionId);
  const shadowFrontCount = venues.filter((v) => v.operatingPolicy === 'shadow_front').length;
  const isUnderworldFront = isBusinessOwner && (isUnderworldFaction || shadowFrontCount > 0);
  const totalAnnualVenueProfit = venues.reduce(
    (sum, v) => sum + computeVenueAnnualNetProfit(v, state, catalog),
    0
  );
  const totalAnnualVenueHeat = venues.reduce(
    (sum, v) => sum + (v.operatingPolicy === 'shadow_front' ? 3 : 0),
    0
  );
  const localDemand = catalog
    ? getPlanetMarketDemandByIdOrName(state.currentPlanetId, state, catalog)
    : null;
  return {
    isBusinessOwner,
    isUnderworldFront,
    isUnderworldFaction,
    ownedCount: venues.length,
    shadowFrontCount,
    deedDiscountPct: isBusinessOwner ? Math.round(BUSINESS_OWNER_DEED_DISCOUNT * 100) : 0,
    baseProfitBonusPct: isBusinessOwner ? Math.round(BUSINESS_OWNER_PROFIT_BONUS * 100) : 0,
    syndicateFrontBonusPct:
      isBusinessOwner && isUnderworldFaction ? Math.round(UNDERWORLD_FRONT_BONUS * 100) : 0,
    totalAnnualVenueProfit,
    totalAnnualVenueHeat,
    localMarketMultiplier: localDemand?.ledgerMultiplier ?? 1.0,
    localMarketTierLabel: localDemand?.tierLabel ?? 'Steady',
    localMarketPlanetName: localDemand?.planetName ?? formatPlanetLabel(state.currentPlanetId),
  };
}

function formatPlanetLabel(planetId: string): string {
  return planetId
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function acquireVenueBusiness(
  state: CharacterState,
  typeId: VenueTypeId,
  catalog?: GameCatalog
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot acquire business venues while imprisoned.' };
  }
  const venueGate = checkVenueBusinessAccess(state.age);
  if (!venueGate.allowed) {
    return { state, summary: venueGate.reason! };
  }
  const def = VENUE_EMPIRE_CATALOG.find((v) => v.id === typeId);
  if (!def) {
    return { state, summary: 'Venue deed not found.' };
  }

  const planetLabel = formatPlanetLabel(state.currentPlanetId);
  const currentVenues = state.ownedVenues ?? [];
  if (currentVenues.some((v) => v.typeId === typeId && v.planet === planetLabel)) {
    return {
      state,
      summary: `You already own a ${def.name} on ${planetLabel}.`,
    };
  }

  const effectiveCost = getEffectiveVenuePurchaseCost(state, def.purchaseCost);
  const discounted = effectiveCost < def.purchaseCost;

  if (state.credits < effectiveCost) {
    return {
      state,
      summary: `Insufficient credits to purchase ${def.name} (${effectiveCost.toLocaleString()} cr required).`,
    };
  }

  const newVenue: OwnedVenueRecord = {
    id: `venue_${def.id}_${state.currentYear}_${currentVenues.length + 1}`,
    name: `${planetLabel} ${def.name}`,
    typeId: def.id,
    planet: planetLabel,
    securityTier: 1,
    operatingPolicy: 'legitimate',
    baseAnnualProfit: def.baseAnnualProfit,
    lastEventYear: undefined,
  };

  const projectedYield = computeVenueAnnualNetProfit(newVenue, state, catalog);
  const localMult = getVenueMarketDemandMultiplier(newVenue, state, catalog);
  const marketNote =
    catalog && localMult !== 1
      ? ` · Local Market ${formatMarketMultiplierPct(localMult)}`
      : '';
  const discountNote = discounted ? ' (15% Business Owner discount applied)' : '';
  const summary = `Purchased ${newVenue.name} for ${effectiveCost.toLocaleString()} cr${discountNote}! Projected annual net profit: +${projectedYield.toLocaleString()} cr/yr${marketNote}.`;
  const entry = makeChronicle(
    state,
    'venue_buy',
    'career',
    `Venue Acquired: ${newVenue.name}`,
    summary
  );

  return {
    state: {
      ...state,
      credits: state.credits - effectiveCost,
      ownedVenues: [...currentVenues, newVenue],
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
    summary,
  };
}

export function manageVenueBusiness(
  state: CharacterState,
  venueId: string,
  actionId: VenueActionId,
  catalog?: GameCatalog
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot manage business venues while imprisoned.' };
  }
  const venueGate = checkVenueBusinessAccess(state.age);
  if (!venueGate.allowed) {
    return { state, summary: venueGate.reason! };
  }
  const currentVenues = state.ownedVenues ?? [];
  const venue = currentVenues.find((v) => v.id === venueId);
  if (!venue) {
    return { state, summary: 'Venue not found in your portfolio.' };
  }

  if (actionId === 'upgrade_security') {
    if (venue.securityTier >= 3) {
      return {
        state,
        summary: `${venue.name} already has Tier 3 Mandalorian & IG-Droid Perimeter Security.`,
      };
    }
    const nextTier = (venue.securityTier + 1) as 1 | 2 | 3;
    const cost = nextTier === 2 ? 1600 : 3200;
    if (state.credits < cost) {
      return {
        state,
        summary: `Insufficient credits to upgrade security to Tier ${nextTier} (${cost.toLocaleString()} cr required).`,
      };
    }

    const updated: OwnedVenueRecord = {
      ...venue,
      securityTier: nextTier,
    };
    const tierName =
      nextTier === 2 ? 'Tier 2 Gamorrean Enforcers' : 'Tier 3 Mandalorian & IG-Security Grid';
    const summary = `Upgraded ${venue.name} security to ${tierName}! Shakedown protection & annual profits increased (+${computeVenueAnnualNetProfit(updated, state, catalog).toLocaleString()} cr/yr).`;

    return {
      state: {
        ...state,
        credits: state.credits - cost,
        ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      },
      summary,
    };
  }

  if (actionId === 'cycle_policy') {
    const order: VenueOperatingPolicy[] = ['legitimate', 'high_roller', 'shadow_front'];
    const nextPolicy = order[(order.indexOf(venue.operatingPolicy) + 1) % order.length];
    const updated: OwnedVenueRecord = {
      ...venue,
      operatingPolicy: nextPolicy,
    };
    const policyLabel =
      nextPolicy === 'legitimate'
        ? 'Legitimate Hospitality (0 Heat, steady yield)'
        : nextPolicy === 'high_roller'
        ? 'High-Roller House Odds (1.3x profit)'
        : 'Shadow Syndicate Smuggler Front (1.65x profit, +3 Heat/yr)';

    const summary = `${venue.name} operating policy switched to ${policyLabel}. Projected yield: +${computeVenueAnnualNetProfit(updated, state, catalog).toLocaleString()} cr/yr.`;

    return {
      state: {
        ...state,
        ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      },
      summary,
    };
  }

  // host_special_event
  const apPrecheck = spendActionPoint(state, `venue:event:${venueId}`);
  if (!apPrecheck.allowed) {
    return { state, summary: apPrecheck.message };
  }

  if (venue.lastEventYear === state.currentYear) {
    return {
      state,
      summary: `${venue.name} has already hosted its flagship special event this year.`,
    };
  }

  const netBonus = Math.round(computeVenueAnnualNetProfit(venue, state, catalog) * 0.85);
  const heatDelta =
    venue.operatingPolicy === 'shadow_front'
      ? 4
      : venue.securityTier === 3
      ? -3
      : 0;

  const updated: OwnedVenueRecord = {
    ...venue,
    lastEventYear: state.currentYear,
  };

  const summary = `Hosted flagship event at ${venue.name}! Netted +${netBonus.toLocaleString()} cr in direct house proceeds and boosted local standing (+4 Charisma).`;
  const entry = makeChronicle(
    state,
    'venue_event',
    'career',
    `Venue Gala: ${venue.name}`,
    summary
  );

  const venueScaled = applyScaledStatMods(apPrecheck.state, { charisma: 4, morale: 4 });
  return {
    state: enforceAttributeHardCaps({
      ...apPrecheck.state,
      credits: state.credits + scaleRewardByMultiplier(netBonus, apPrecheck.multiplier),
      peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(netBonus, apPrecheck.multiplier)),
      galactic_heat: clampStat((state.galactic_heat ?? 0) + heatDelta, 0, 100),
      stats: venueScaled.stats,
      statProgress: venueScaled.statProgress,
      annualStatGains: venueScaled.annualStatGains,
      ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    }),
    summary,
  };
}

export function getAnnualVenueAndDroidEconomy(
  state: CharacterState,
  catalog?: GameCatalog
): {
  venueIncome: number;
  droidIncome: number;
  creatureUpkeep: number;
  venueHeatDelta: number;
} {
  const venueIncome = (state.ownedVenues ?? []).reduce(
    (sum, v) => sum + computeVenueAnnualNetProfit(v, state, catalog),
    0
  );
  const droidIncome = (state.customDroids ?? []).reduce(
    (sum, d) => sum + d.annualDividend,
    0
  );
  const creatureUpkeep = (state.tamedCreatures ?? []).reduce(
    (sum, c) => sum + c.annualUpkeep,
    0
  );
  const venueHeatDelta = (state.ownedVenues ?? []).reduce(
    (sum, v) => sum + (v.operatingPolicy === 'shadow_front' ? 3 : 0),
    0
  );

  return { venueIncome, droidIncome, creatureUpkeep, venueHeatDelta };
}

// ============================================================================
// 3. FORCE GHOST & HOLOCRON LEGACY SYSTEM (MULTI-GENERATION DYNASTY)
// ============================================================================

const DEFAULT_ANCIENT_POWERS_LIGHT = ['force_push', 'mind_trick', 'force_heal', 'battle_meditation'];
const DEFAULT_ANCIENT_POWERS_DARK = ['force_push', 'force_choke', 'force_lightning', 'force_drain'];

export function ensureHolocronLegacyState(state: CharacterState): HolocronLegacyState {
  if (state.holocronLegacy) {
    return state.holocronLegacy;
  }
  return {
    personalHolocron: undefined,
    inheritedHolocrons: [],
    attunedForceGhost: false,
    ghostTradition: undefined,
    ancestorGhost: undefined,
    lastCommuneYear: undefined,
  };
}

export function executeHolocronLegacyAction(
  state: CharacterState,
  actionId: HolocronActionId,
  catalog?: GameCatalog
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot perform Holocron legacy rituals while imprisoned.' };
  }
  const minHolocronAge =
    actionId === 'record_personal_holocron' || actionId === 'attune_force_ghost' ? 14 : 6;
  if (state.age < minHolocronAge) {
    return {
      state,
      summary: `Requires Age ${minHolocronAge}+ for this Holocron legacy action.`,
    };
  }
  const apPrecheck = spendActionPoint(state, `holocron:${actionId}`);
  if (!apPrecheck.allowed) {
    return { state, summary: apPrecheck.message };
  }

  const legacy = ensureHolocronLegacyState(state);
  const tradition: HolocronTradition =
    state.forceAlignment <= -25 ? 'sith' : state.forceAlignment >= 20 ? 'jedi' : 'unaligned';
  const gen = state.generation ?? 1;

  if (actionId === 'record_personal_holocron') {
    if (!state.forceSensitive || state.forceLevel < 30) {
      return {
        state,
        summary: 'Recording a Force Holocron requires Force Sensitivity and at least Force Level 30.',
      };
    }

    const existing = legacy.personalHolocron;
    if (existing && existing.chaptersRecorded >= 3) {
      return {
        state,
        summary: `${existing.title} is already inscribed to Chapter III (Complete Master Codex).`,
      };
    }

    const nextChapter = existing ? Math.min(3, existing.chaptersRecorded + 1) : 1;
    const powersToStore = Array.from(
      new Set([
        ...(existing?.recordedPowerIds ?? []),
        ...(state.learnedForcePowerIds ?? []),
        ...(tradition === 'sith'
          ? DEFAULT_ANCIENT_POWERS_DARK.slice(0, nextChapter + 1)
          : DEFAULT_ANCIENT_POWERS_LIGHT.slice(0, nextChapter + 1)),
      ])
    );

    const holocronTitle =
      tradition === 'sith'
        ? `Sith Pyramid Holocron of ${state.name}`
        : tradition === 'jedi'
        ? `Jedi Great Holocron of ${state.name}`
        : `Grey Force Holocron of ${state.name}`;

    const updatedHolocron: HolocronArtifactRecord = {
      id: existing?.id ?? `holocron_gen_${gen}_${state.currentYear}`,
      title: holocronTitle,
      creatorName: state.name,
      creatorGeneration: gen,
      tradition,
      recordedPowerIds: powersToStore,
      wisdomBonus: nextChapter * 5,
      chaptersRecorded: nextChapter,
      createdYear: existing?.createdYear ?? state.currentYear,
    };

    const recScaled = applyScaledStatMods(apPrecheck.state, { forceLevel: 5, intellect: 4 });
    const summary = `Inscribed Chapter ${nextChapter === 1 ? 'I' : nextChapter === 2 ? 'II' : 'III'} into the ${holocronTitle} (${powersToStore.length} Force techniques encoded for your heirs).`;
    const entry = makeChronicle(
      state,
      'holocron_record',
      'milestone',
      `Holocron Inscribed: Chapter ${nextChapter}`,
      summary
    );

    return {
      state: enforceAttributeHardCaps({
        ...apPrecheck.state,
        forceLevel: recScaled.forceLevel,
        stats: recScaled.stats,
        statProgress: recScaled.statProgress,
        annualStatGains: recScaled.annualStatGains,
        holocronLegacy: {
          ...legacy,
          personalHolocron: updatedHolocron,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      }),
      summary,
    };
  }

  if (actionId === 'attune_force_ghost') {
    if (!state.forceSensitive || state.forceLevel < 65) {
      return {
        state,
        summary: 'Attuning to immortal Force Consciousness requires Force Level 65+.',
      };
    }

    if (legacy.attunedForceGhost) {
      return {
        state,
        summary: 'You have already transcended physical mortality and attuned your spirit to the Cosmic Force.',
      };
    }

    const spiritName =
      tradition === 'sith'
        ? 'Sith Holocron Essence Wraith'
        : 'Luminous Force Ghost Consciousness';

    const summary = `Through deep meditation in the Living and Cosmic Force, you mastered ${spiritName}! When your mortal life ends, your luminous spirit will endure to directly mentor and pass Force techniques to your descendants.`;
    const entry = makeChronicle(
      state,
      'force_ghost_attune',
      'milestone',
      `Transcendence: ${spiritName}`,
      summary
    );

    const ghostScaled = applyScaledStatMods(apPrecheck.state, { forceLevel: 8, morale: 10 });
    return {
      state: enforceAttributeHardCaps({
        ...apPrecheck.state,
        forceLevel: ghostScaled.forceLevel,
        stats: ghostScaled.stats,
        statProgress: ghostScaled.statProgress,
        annualStatGains: ghostScaled.annualStatGains,
        holocronLegacy: {
          ...legacy,
          attunedForceGhost: true,
          ghostTradition: tradition,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      }),
      summary,
    };
  }

  if (actionId === 'study_holocron') {
    let holocrons = [...legacy.inheritedHolocrons];
    if (holocrons.length === 0) {
      const discovered: HolocronArtifactRecord = {
        id: `holocron_ancient_${state.currentYear}`,
        title:
          tradition === 'sith'
            ? 'Ancient Korriban Sith Pyramid Holocron'
            : 'Ancient Ossus Jedi Great Holocron',
        creatorName:
          tradition === 'sith' ? 'Darth Revan & Naga Sadow Archive' : 'Master Odan-Urr Archive',
        creatorGeneration: 0,
        tradition,
        recordedPowerIds:
          tradition === 'sith' ? DEFAULT_ANCIENT_POWERS_DARK : DEFAULT_ANCIENT_POWERS_LIGHT,
        wisdomBonus: 8,
        chaptersRecorded: 3,
        createdYear: state.currentYear - 400,
      };
      holocrons = [discovered];
    }

    const activeHolocron = holocrons[0];
    const currentPowers = new Set(state.learnedForcePowerIds ?? []);
    const candidatePowerId = activeHolocron.recordedPowerIds.find((pid) => !currentPowers.has(pid));

    const nextLearnedPowers = [...(state.learnedForcePowerIds ?? [])];
    let unlockedPowerName = '';
    if (candidatePowerId) {
      nextLearnedPowers.push(candidatePowerId);
      const powerDef = catalog?.forcePowers?.find((p) => p.id === candidatePowerId);
      unlockedPowerName = powerDef?.name ?? candidatePowerId.replace(/_/g, ' ').toUpperCase();
    }

    const awakenedState: CharacterState = {
      ...state,
      forceSensitive: true,
      forceLevel: state.forceSensitive ? state.forceLevel : Math.max(18, state.forceLevel),
    };
    const studyScaled = applyScaledStatMods(awakenedState, { forceLevel: 7, intellect: 5 });

    const summary = unlockedPowerName
      ? `Activated ${activeHolocron.title}! Its crystalline gatekeeper projection taught you ${unlockedPowerName} and deepened your Force sensitivity.`
      : `Studied the gatekeeper teachings of ${activeHolocron.title} by ${activeHolocron.creatorName}.`;
    const entry = makeChronicle(
      state,
      'holocron_study',
      'milestone',
      `Studied ${activeHolocron.title}`,
      summary
    );

    return {
      state: enforceAttributeHardCaps({
        ...awakenedState,
        actionsRemaining: apPrecheck.state.actionsRemaining,
        annualApLedger: apPrecheck.state.annualApLedger,
        forceLevel: studyScaled.forceLevel,
        learnedForcePowerIds: nextLearnedPowers,
        stats: studyScaled.stats,
        statProgress: studyScaled.statProgress,
        annualStatGains: studyScaled.annualStatGains,
        holocronLegacy: {
          ...legacy,
          inheritedHolocrons: holocrons,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      }),
      summary,
    };
  }

  // commune_ancestor_ghost
  if (legacy.lastCommuneYear === state.currentYear) {
    return {
      state,
      summary: 'You have already communed with the Force spirit realm this year.',
    };
  }

  const ghost =
    legacy.ancestorGhost ??
    ({
      ancestorName:
        tradition === 'sith' ? 'Ancient Sith Lord Spirit' : 'Luminous Jedi Master Spirit',
      ancestorGeneration: Math.max(1, gen - 1),
      tradition,
      forceLevelAtPassing: 85,
      masteredPowerIds:
        tradition === 'sith' ? DEFAULT_ANCIENT_POWERS_DARK : DEFAULT_ANCIENT_POWERS_LIGHT,
      epitaph:
        tradition === 'sith'
          ? 'Peace is a lie; through passion and lineage, power endures.'
          : 'Luminous beings are we, not this crude matter.',
    });

  const currentPowers = new Set(state.learnedForcePowerIds ?? []);
  const inheritedPowerId = ghost.masteredPowerIds.find((pid) => !currentPowers.has(pid));
  const nextLearnedPowers = [...(state.learnedForcePowerIds ?? [])];
  let learnedLabel = '';
  if (inheritedPowerId) {
    nextLearnedPowers.push(inheritedPowerId);
    const powerDef = catalog?.forcePowers?.find((p) => p.id === inheritedPowerId);
    learnedLabel = powerDef?.name ?? inheritedPowerId.replace(/_/g, ' ').toUpperCase();
  }

  const communeAwakened: CharacterState = {
    ...state,
    forceSensitive: true,
    forceLevel: state.forceSensitive ? state.forceLevel : Math.max(20, state.forceLevel),
  };
  const communeScaled = applyScaledStatMods(communeAwakened, { forceLevel: 9, morale: 9 });

  const summary = learnedLabel
    ? `Communed with the ${ghost.tradition === 'sith' ? 'Sith Wraith' : 'Luminous Force Ghost'} of ${ghost.ancestorName}! Their spirit imparted mastery of ${learnedLabel}.`
    : `Communed with the ${ghost.tradition === 'sith' ? 'Sith Wraith' : 'Luminous Force Ghost'} of ${ghost.ancestorName} ("${ghost.epitaph}").`;
  const entry = makeChronicle(
    state,
    'force_ghost_commune',
    'milestone',
    `Force Ghost Communion: ${ghost.ancestorName}`,
    summary
  );

  return {
    state: enforceAttributeHardCaps({
      ...communeAwakened,
      actionsRemaining: apPrecheck.state.actionsRemaining,
      annualApLedger: apPrecheck.state.annualApLedger,
      forceLevel: communeScaled.forceLevel,
      learnedForcePowerIds: nextLearnedPowers,
      stats: communeScaled.stats,
      statProgress: communeScaled.statProgress,
      annualStatGains: communeScaled.annualStatGains,
      holocronLegacy: {
        ...legacy,
        ancestorGhost: ghost,
        lastCommuneYear: state.currentYear,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    }),
    summary,
  };
}

/**
 * Helper called during `continueAsChild` in `engine.ts` to pass down:
 * 1) Family custom droids with unwiped memory banks intact!
 * 2) Family Cantina & Syndicate Venue Empire properties!
 * 3) Recorded Jedi/Sith Holocrons and the parent's Luminous Force Ghost / Sith Wraith spirit!
 */
export function buildInheritedHolocronAndDroidsForChild(
  parentState: CharacterState,
  allowedVenueIds?: string[]
): {
  inheritedDroids: CustomDroidRecord[];
  inheritedHolocronLegacy: HolocronLegacyState;
  inheritedVenues: OwnedVenueRecord[];
} {
  const inheritedDroids = (parentState.customDroids ?? []).map((d) => ({
    ...d,
    memoryYearsIntact: d.memoryYearsIntact + 5,
    annualDividend: d.annualDividend + 100,
    lastTaskYear: undefined,
  }));

  const venueFilter = allowedVenueIds ? new Set(allowedVenueIds) : null;
  const inheritedVenues = (parentState.ownedVenues ?? [])
    .filter((v) => !venueFilter || venueFilter.has(v.id))
    .map((v) => ({
      ...v,
      lastEventYear: undefined,
    }));

  const parentLegacy = ensureHolocronLegacyState(parentState);
  const inheritedHolocrons: HolocronArtifactRecord[] = [
    ...(parentLegacy.personalHolocron ? [parentLegacy.personalHolocron] : []),
    ...parentLegacy.inheritedHolocrons,
  ];

  const parentTradition: HolocronTradition =
    parentState.forceAlignment <= -25
      ? 'sith'
      : parentState.forceAlignment >= 20
      ? 'jedi'
      : 'unaligned';

  const parentGen = parentState.generation ?? 1;
  const parentBecomesGhost =
    parentLegacy.attunedForceGhost ||
    (parentState.forceSensitive && parentState.forceLevel >= 65);

  const ancestorGhost = parentBecomesGhost
    ? {
        ancestorName: parentState.name,
        ancestorGeneration: parentGen,
        tradition: parentLegacy.ghostTradition ?? parentTradition,
        forceLevelAtPassing: parentState.forceLevel,
        masteredPowerIds:
          (parentState.learnedForcePowerIds ?? []).length > 0
            ? parentState.learnedForcePowerIds
            : parentTradition === 'sith'
            ? DEFAULT_ANCIENT_POWERS_DARK
            : DEFAULT_ANCIENT_POWERS_LIGHT,
        epitaph:
          parentTradition === 'sith'
            ? `Through the Dark Side, Dynasty Generation ${parentGen} commands from beyond.`
            : `The Force will be with our lineage, always. — ${parentState.name}`,
      }
    : parentLegacy.ancestorGhost;

  return {
    inheritedDroids,
    inheritedVenues,
    inheritedHolocronLegacy: {
      personalHolocron: undefined,
      inheritedHolocrons,
      attunedForceGhost: false,
      ghostTradition: undefined,
      ancestorGhost,
      lastCommuneYear: undefined,
    },
  };
}
