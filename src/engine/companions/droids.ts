import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { CharacterState, CustomDroidModelId, CustomDroidRecord, DroidTaskId } from '../types';
import { checkDroidWorkshopAccess } from '../ageAndRoleGates';
import { applyScaledStatMods } from '../statGrowth';
import { clampStat } from '../limits';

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
      chronicle: prependChronicle(entry, state.chronicle),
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
      chronicle: prependChronicle(entry, state.chronicle),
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
      chronicle: prependChronicle(entry, state.chronicle),
    },
    summary,
  };
}
