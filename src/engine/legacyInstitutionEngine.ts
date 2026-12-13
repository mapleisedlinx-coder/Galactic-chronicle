import { checkLegacyOrderAccess } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { recordDivergenceInput } from './divergenceEngine';
import type {
  CharacterState,
  GameCatalog,
  LegacyApprenticeRecord,
  LegacyInstitutionKind,
  LegacyInstitutionState,
  LegacyInstitutionWingId,
} from './types';

export interface InstitutionKindMeta {
  id: LegacyInstitutionKind;
  title: string;
  tagline: string;
  foundingCost: number;
  baseIncome: number;
}

export const INSTITUTION_KINDS: InstitutionKindMeta[] = [
  {
    id: 'jedi_enclave',
    title: 'Independent Jedi Enclave',
    tagline: 'Train Force students in balanced philosophy beyond Core Senate oversight.',
    foundingCost: 12000,
    baseIncome: 2200,
  },
  {
    id: 'sith_academy',
    title: 'Sith & Shadow Academy',
    tagline: 'Forged in ambition, dark holocrons, and brutal crucible trials.',
    foundingCost: 12000,
    baseIncome: 2800,
  },
  {
    id: 'mando_covert',
    title: 'Mandalorian Beskar Covert',
    tagline: 'Preserve the Creed, smelt pure beskar, and raise armored foundlings.',
    foundingCost: 12000,
    baseIncome: 2500,
  },
  {
    id: 'trade_syndicate',
    title: 'Freeport Trade Syndicate',
    tagline: 'Control neutral smuggling lanes, droid drydocks, and customs ledgers.',
    foundingCost: 12000,
    baseIncome: 3400,
  },
  {
    id: 'rebel_cell',
    title: 'Outer Rim Liberation Cell',
    tagline: 'Coordinate covert starfighter wings and civilian relief networks.',
    foundingCost: 12000,
    baseIncome: 2100,
  },
];

export interface InstitutionWingMeta {
  id: LegacyInstitutionWingId;
  title: string;
  cost: number;
  prestigeBonus: number;
  benefitText: string;
}

export const INSTITUTION_WINGS: InstitutionWingMeta[] = [
  {
    id: 'holocron_archives',
    title: 'Crystal Holocron Vault & Library',
    cost: 6000,
    prestigeBonus: 14,
    benefitText: '+14 Prestige, +1 Intellect/yr while guiding scholars.',
  },
  {
    id: 'sparring_arena',
    title: 'Duels & Martial Crucible Ring',
    cost: 6000,
    prestigeBonus: 12,
    benefitText: '+12 Prestige, +1 Combat/yr and faster apprentice mastery.',
  },
  {
    id: 'beskar_foundry',
    title: 'Beskar & Kyber Foundry Wing',
    cost: 7500,
    prestigeBonus: 16,
    benefitText: '+16 Prestige, +1,400 cr/yr artisanal forge stipend.',
  },
  {
    id: 'shadow_vault',
    title: 'Encrypted Slicing & Intelligence Deck',
    cost: 6500,
    prestigeBonus: 13,
    benefitText: '+13 Prestige, +1,800 cr/yr covert broker contracts.',
  },
  {
    id: 'med_bay_sanctum',
    title: 'Bacta & Refugee Sanctum Wing',
    cost: 5500,
    prestigeBonus: 12,
    benefitText: '+12 Prestige, +2 Health & +2 Morale recovery annually.',
  },
];

const APPRENTICE_NAMES = [
  'Sera Keth',
  'Orin Vex',
  'Kalyx Ordo',
  'Talia Dax',
  'Varek Sol',
  'Nera Vos',
  'Dorian Shan',
  'Zora Wren',
];

const APPRENTICE_SPECIES = ['Human', 'Togruta', "Twi'lek", 'Zabrak', 'Mirialan', 'Chiss'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function formatPlanetName(catalog: GameCatalog, planetId: string): string {
  return (
    catalog.planets.find((p) => p.id === planetId)?.name ??
    planetId
      .split(/[_-]/)
      .map((s) => (s ? s[0].toUpperCase() + s.slice(1) : ''))
      .join(' ')
  );
}

export function foundLegacyInstitution(
  state: CharacterState,
  catalog: GameCatalog,
  opts: { name: string; kind: LegacyInstitutionKind; tenets: string[] }
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkLegacyOrderAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Legacy Order founding locked.' };
  }
  if (state.legacyInstitution) {
    return {
      state,
      success: false,
      message: `Your dynasty already stewards ${state.legacyInstitution.name}.`,
    };
  }
  const cleanName = opts.name.trim();
  if (!cleanName) {
    return { state, success: false, message: 'Enter a name for your Order, Clan, or Syndicate.' };
  }
  const meta = INSTITUTION_KINDS.find((k) => k.id === opts.kind) ?? INSTITUTION_KINDS[0];
  if (state.credits < meta.foundingCost) {
    return {
      state,
      success: false,
      message: `Founding a ${meta.title} requires ${meta.foundingCost.toLocaleString()} cr.`,
    };
  }

  const planetName = formatPlanetName(catalog, state.currentPlanetId);
  const inst: LegacyInstitutionState = {
    id: `inst_${state.currentYear}_${Math.abs(cleanName.length * 97)}`,
    name: cleanName.slice(0, 60),
    kind: opts.kind,
    tenets: opts.tenets.slice(0, 4),
    planetId: state.currentPlanetId,
    planetName,
    foundedYear: state.currentYear,
    foundedByName: state.name,
    generationsEndured: 1,
    prestige: 25,
    treasury: 5000,
    wings: [],
    apprentices: [],
  };

  let nextState: CharacterState = {
    ...state,
    credits: state.credits - meta.foundingCost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 8, 0, 100),
      charisma: clamp(state.stats.charisma + 3, 0, 100),
    },
    legacyInstitution: inst,
    chronicle: [
      {
        id: makeMonotonicChronicleId('inst_fnd', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Founded ${inst.name}`,
        body: `Established ${inst.name} (${meta.title}) on ${planetName} with tenets: ${inst.tenets.join(', ') || 'Honor & Endurance'}.`,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  const threadMap: Record<LegacyInstitutionKind, 'order_survival' | 'beskar_ascendancy' | 'syndicate_dominance' | 'rim_independence'> = {
    jedi_enclave: 'order_survival',
    sith_academy: 'order_survival',
    mando_covert: 'beskar_ascendancy',
    trade_syndicate: 'syndicate_dominance',
    rebel_cell: 'rim_independence',
  };
  nextState = recordDivergenceInput(nextState, {
    source: 'decree',
    threadId: threadMap[opts.kind],
    pressureDelta: 10,
    divergenceDelta: 4,
    summary: `${state.name} founded ${inst.name} on ${planetName}.`,
  });

  return {
    state: nextState,
    success: true,
    message: `Founded ${inst.name} (${meta.title}) on ${planetName}!`,
  };
}

export function buildInstitutionWing(
  state: CharacterState,
  wingId: LegacyInstitutionWingId
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkLegacyOrderAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Institution construction locked.' };
  }
  const inst = state.legacyInstitution;
  if (!inst) {
    return { state, success: false, message: 'Found your institution before constructing wings.' };
  }
  if (inst.wings.includes(wingId)) {
    return { state, success: false, message: 'That architectural wing is already complete.' };
  }
  const meta = INSTITUTION_WINGS.find((w) => w.id === wingId);
  if (!meta) return { state, success: false, message: 'Unknown wing blueprint.' };
  if (state.credits < meta.cost) {
    return {
      state,
      success: false,
      message: `Need ${meta.cost.toLocaleString()} cr to construct ${meta.title}.`,
    };
  }

  const nextInst: LegacyInstitutionState = {
    ...inst,
    prestige: clamp(inst.prestige + meta.prestigeBonus, 0, 100),
    wings: [...inst.wings, wingId],
  };

  return {
    state: {
      ...state,
      credits: state.credits - meta.cost,
      legacyInstitution: nextInst,
      chronicle: [
        {
          id: makeMonotonicChronicleId('inst_wing', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'life' as const,
          title: `${inst.name}: Built ${meta.title}`,
          body: `Commissioned ${meta.title} at ${inst.name} on ${inst.planetName} (+${meta.prestigeBonus} Prestige).`,
        },
        ...state.chronicle,
      ].slice(0, 150),
    },
    success: true,
    message: `Constructed ${meta.title} at ${inst.name} (+${meta.prestigeBonus} Prestige).`,
  };
}

export function recruitInstitutionApprentice(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkLegacyOrderAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Initiate recruitment locked.' };
  }
  const inst = state.legacyInstitution;
  if (!inst) {
    return { state, success: false, message: 'Found your institution first before recruiting apprentices.' };
  }
  if (inst.apprentices.length >= 6) {
    return { state, success: false, message: `${inst.name} already hosts the maximum 6 senior initiates.` };
  }
  const recruitCost = 2000;
  if (state.credits < recruitCost) {
    return { state, success: false, message: `Need ${recruitCost.toLocaleString()} cr stipend to sponsor an initiate.` };
  }

  const idx = inst.apprentices.length + Math.abs(state.currentYear);
  const name = APPRENTICE_NAMES[idx % APPRENTICE_NAMES.length];
  const speciesName = APPRENTICE_SPECIES[(idx + 2) % APPRENTICE_SPECIES.length];
  const roleTitle =
    inst.kind === 'jedi_enclave'
      ? 'Wayfinder Initiate'
      : inst.kind === 'sith_academy'
        ? 'Shadow Acolyte'
        : inst.kind === 'mando_covert'
          ? 'Beskar Foundling'
          : inst.kind === 'trade_syndicate'
            ? 'Freeport Factor'
            : 'Vanguard Courier';

  const apprentice: LegacyApprenticeRecord = {
    id: `app_${state.currentYear}_${inst.apprentices.length + 1}`,
    name,
    speciesName,
    roleTitle,
    skill: 38 + ((idx * 7) % 24),
    recruitedYear: state.currentYear,
  };

  return {
    state: {
      ...state,
      credits: state.credits - recruitCost,
      legacyInstitution: {
        ...inst,
        prestige: clamp(inst.prestige + 5, 0, 100),
        apprentices: [...inst.apprentices, apprentice],
      },
      chronicle: [
        {
          id: makeMonotonicChronicleId('inst_app', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'life' as const,
          title: `${inst.name} Inducted ${apprentice.name}`,
          body: `${apprentice.name} (${apprentice.speciesName} ${apprentice.roleTitle}) joined ${inst.name}.`,
        },
        ...state.chronicle,
      ].slice(0, 150),
    },
    success: true,
    message: `Recruited ${apprentice.name} (${apprentice.speciesName} ${apprentice.roleTitle}) to ${inst.name}.`,
  };
}

export function advanceLegacyInstitutionOnAgeUp(state: CharacterState): CharacterState {
  if (!state.alive || !state.legacyInstitution) return state;
  const inst = state.legacyInstitution;
  const kindMeta = INSTITUTION_KINDS.find((k) => k.id === inst.kind) ?? INSTITUTION_KINDS[0];

  const wingStipend =
    (inst.wings.includes('beskar_foundry') ? 1400 : 0) +
    (inst.wings.includes('shadow_vault') ? 1800 : 0);
  const annualPayout = kindMeta.baseIncome + inst.apprentices.length * 450 + wingStipend;

  const trainedApprentices = inst.apprentices.map((a) => ({
    ...a,
    skill: clamp(a.skill + 3, 1, 100),
  }));

  const nextInst: LegacyInstitutionState = {
    ...inst,
    prestige: clamp(inst.prestige + 2, 0, 100),
    treasury: inst.treasury + Math.round(annualPayout * 0.4),
    apprentices: trainedApprentices,
  };

  return {
    ...state,
    credits: state.credits + annualPayout,
    peakCredits: Math.max(state.peakCredits, state.credits + annualPayout),
    stats: {
      ...state.stats,
      intellect: clamp(
        state.stats.intellect + (inst.wings.includes('holocron_archives') ? 1 : 0),
        0,
        100
      ),
      combat: clamp(
        state.stats.combat + (inst.wings.includes('sparring_arena') ? 1 : 0),
        0,
        100
      ),
      health: clamp(
        state.stats.health + (inst.wings.includes('med_bay_sanctum') ? 2 : 0),
        0,
        100
      ),
      morale: clamp(
        state.stats.morale + (inst.wings.includes('med_bay_sanctum') ? 2 : 0),
        0,
        100
      ),
    },
    legacyInstitution: nextInst,
  };
}

export function inheritLegacyInstitutionForHeir(
  parentState: CharacterState
): LegacyInstitutionState | null {
  if (!parentState.legacyInstitution) return null;
  const inst = parentState.legacyInstitution;
  return {
    ...inst,
    generationsEndured: inst.generationsEndured + 1,
    prestige: clamp(inst.prestige + 6, 0, 100),
    wings: [...inst.wings],
    apprentices: inst.apprentices.map((a) => ({
      ...a,
      skill: clamp(a.skill + 8, 1, 100),
    })),
  };
}
