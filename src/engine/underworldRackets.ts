import underworldCantinaJson from '../data/underworld_cantina.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  ActiveRacketRecord,
  CantinaRegularDef,
  CantinaRumorLead,
  CharacterState,
  ChronicleEntry,
  SyndicateRacketDef,
  UnderworldCantinaState,
} from './types';

interface RumorTemplateDef {
  id: string;
  title: string;
  category: CantinaRumorLead['category'];
  summary: string;
  creditBonus: number;
  heatDelta: number;
}

interface UnderworldCantinaFile {
  rackets: SyndicateRacketDef[];
  cantinaRumors: RumorTemplateDef[];
  cantinaRegulars: CantinaRegularDef[];
}

const CATALOG = underworldCantinaJson as UnderworldCantinaFile;

export const SYNDICATE_RACKETS: SyndicateRacketDef[] = CATALOG.rackets;
export const CANTINA_RUMOR_TEMPLATES: RumorTemplateDef[] = CATALOG.cantinaRumors;
export const CANTINA_REGULARS: CantinaRegularDef[] = CATALOG.cantinaRegulars;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function formatPlanetName(planetId: string): string {
  return planetId
    .split(/[_-]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function appendUnderworldChronicle(
  state: CharacterState,
  prefix: string,
  title: string,
  body: string,
  type: ChronicleEntry['type'] = 'faction'
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: makeMonotonicChronicleId(prefix, state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return [entry, ...(state.chronicle ?? [])].slice(0, 150);
}

export function ensureUnderworldCantinaState(state: CharacterState): UnderworldCantinaState {
  const cur = state.underworldCantina;
  if (!cur) {
    return {
      rackets: [],
      lastCantinaYear: null,
      cantinaVisits: 0,
      stageStreak: 0,
      activeRumors: [],
      bondedRegularIds: [],
      totalRacketRevenue: 0,
    };
  }
  return {
    ...cur,
    rackets: cur.rackets.map((r) => ({ ...r })),
    activeRumors: cur.activeRumors.map((l) => ({ ...l })),
    bondedRegularIds: [...cur.bondedRegularIds],
  };
}

export function computeRacketAnnualPayout(
  racket: ActiveRacketRecord,
  uc: UnderworldCantinaState
): { income: number; heatGain: number; busted: boolean } {
  const def = SYNDICATE_RACKETS.find((d) => d.id === racket.racketId);
  if (!def) return { income: 0, heatGain: 0, busted: false };
  const hasFixer = uc.bondedRegularIds.includes('fixer_dorn');
  const hasBarkeep = uc.bondedRegularIds.includes('barkeep_kora');
  const tierMult = racket.tier === 3 ? 2.15 : racket.tier === 2 ? 1.5 : 1.0;
  const fixerMult = hasFixer ? 1.15 : 1.0;
  const income = Math.round(def.baseIncome * tierMult * fixerMult);
  const rawHeat = Math.max(1, def.baseHeat + (racket.tier - 1) * 2 - (hasBarkeep ? 1 : 0));
  return { income, heatGain: rawHeat, busted: false };
}

export function openSyndicateRacket(
  state: CharacterState,
  racketId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot establish rackets from detention.' };
  if (state.age < AGE_GATES.ADULT_ROUTINES) {
    return { state, success: false, message: `Requires Age ${AGE_GATES.ADULT_ROUTINES}+ to run syndicate rackets.` };
  }

  const def = SYNDICATE_RACKETS.find((r) => r.id === racketId);
  if (!def) return { state, success: false, message: 'Racket blueprint not found.' };

  const uc = ensureUnderworldCantinaState(state);
  if (uc.rackets.some((r) => r.racketId === racketId)) {
    return { state, success: false, message: `${def.name} is already operating in your network.` };
  }
  if (state.credits < def.setupCost) {
    return {
      state,
      success: false,
      message: `Need ${def.setupCost.toLocaleString()} cr seed capital for ${def.name}.`,
    };
  }

  const planetName = formatPlanetName(state.currentPlanetId);
  const record: ActiveRacketRecord = {
    id: `rack_${state.currentYear}_${racketId}`,
    racketId: def.id,
    name: `${def.name} (${planetName})`,
    planetId: state.currentPlanetId,
    planetName,
    tier: 1,
    heatLevel: 12,
    bustedUntilYear: null,
    totalEarned: 0,
    lastOpYear: state.currentYear,
  };

  return {
    success: true,
    message: `Opened ${def.name} on ${planetName}!`,
    state: {
      ...state,
      credits: state.credits - def.setupCost,
      galactic_heat: clamp((state.galactic_heat ?? 0) + 4, 0, 100),
      underworldCantina: {
        ...uc,
        rackets: [...uc.rackets, record],
      },
      chronicle: appendUnderworldChronicle(
        state,
        'rack_open',
        `Racket Opened: ${def.name}`,
        `Funded ${record.name} for ${def.setupCost.toLocaleString()} cr. Expect ~${def.baseIncome.toLocaleString()} cr/yr before heat pressure.`
      ),
    },
  };
}

export function upgradeSyndicateRacket(
  state: CharacterState,
  racketInstanceId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const uc = ensureUnderworldCantinaState(state);
  const racket = uc.rackets.find((r) => r.id === racketInstanceId);
  if (!racket) return { state, success: false, message: 'Racket not found.' };
  if (racket.tier >= 3) return { state, success: false, message: `${racket.name} is already Tier III.` };

  const def = SYNDICATE_RACKETS.find((d) => d.id === racket.racketId);
  const upgradeCost = def?.upgradeCosts[racket.tier as 1 | 2] ?? 6000;
  if (state.credits < upgradeCost) {
    return {
      state,
      success: false,
      message: `Need ${upgradeCost.toLocaleString()} cr to expand ${racket.name} to Tier ${racket.tier + 1}.`,
    };
  }

  const nextTier = (racket.tier + 1) as 2 | 3;
  return {
    success: true,
    message: `Expanded ${racket.name} to Tier ${nextTier}!`,
    state: {
      ...state,
      credits: state.credits - upgradeCost,
      underworldCantina: {
        ...uc,
        rackets: uc.rackets.map((r) =>
          r.id === racketInstanceId ? { ...r, tier: nextTier } : r
        ),
      },
      chronicle: appendUnderworldChronicle(
        state,
        'rack_upg',
        `Racket Expanded (Tier ${nextTier}): ${racket.name}`,
        `Invested ${upgradeCost.toLocaleString()} cr to scale ${racket.name} operations.`
      ),
    },
  };
}

export function operateSyndicateRacket(
  state: CharacterState,
  racketInstanceId: string,
  mode: 'skim_profit' | 'lay_low',
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while detained.' };

  const uc = ensureUnderworldCantinaState(state);
  const racket = uc.rackets.find((r) => r.id === racketInstanceId);
  if (!racket) return { state, success: false, message: 'Racket not found.' };
  if (racket.lastOpYear === state.currentYear) {
    return { state, success: false, message: `${racket.name} already ran a manual operation this year.` };
  }
  if (racket.bustedUntilYear && state.currentYear < racket.bustedUntilYear) {
    return {
      state,
      success: false,
      message: `${racket.name} is shuttered under customs seal until ${racket.bustedUntilYear}.`,
    };
  }

  if (mode === 'lay_low') {
    const bribeCost = 350 * racket.tier;
    if (state.credits < bribeCost) {
      return {
        state,
        success: false,
        message: `Need ${bribeCost.toLocaleString()} cr to scrub logs and lay low.`,
      };
    }
    const cooled = Math.max(0, racket.heatLevel - 28);
    return {
      success: true,
      message: `${racket.name} laid low (-28 racket heat, -4 Galactic Heat).`,
      state: {
        ...state,
        credits: state.credits - bribeCost,
        galactic_heat: Math.max(0, (state.galactic_heat ?? 0) - 4),
        underworldCantina: {
          ...uc,
          rackets: uc.rackets.map((r) =>
            r.id === racketInstanceId
              ? { ...r, heatLevel: cooled, lastOpYear: state.currentYear }
              : r
          ),
        },
      },
    };
  }

  if (state.actionsRemaining <= 0) {
    return { state, success: false, message: 'No annual actions remaining for an active skim.' };
  }

  const payout = computeRacketAnnualPayout(racket, uc);
  const bonusCut = Math.round(payout.income * (0.75 + rng() * 0.45));
  const nextHeat = clamp(racket.heatLevel + payout.heatGain + 10, 0, 100);
  const busted = nextHeat >= 90 && rng() < 0.55;

  return {
    success: true,
    message: busted
      ? `Sector customs raided ${racket.name}! Shut down for 2 years (+${Math.round(bonusCut * 0.35).toLocaleString()} cr salvaged).`
      : `Skimmed ${bonusCut.toLocaleString()} cr from ${racket.name} (Racket Heat ${nextHeat}%).`,
    state: {
      ...state,
      actionsRemaining: Math.max(0, state.actionsRemaining - 1),
      credits: state.credits + (busted ? Math.round(bonusCut * 0.35) : bonusCut),
      galactic_heat: clamp((state.galactic_heat ?? 0) + (busted ? 8 : 4), 0, 100),
      underworldCantina: {
        ...uc,
        totalRacketRevenue:
          uc.totalRacketRevenue + (busted ? Math.round(bonusCut * 0.35) : bonusCut),
        rackets: uc.rackets.map((r) =>
          r.id === racketInstanceId
            ? {
                ...r,
                heatLevel: busted ? 30 : nextHeat,
                bustedUntilYear: busted ? state.currentYear + 2 : null,
                totalEarned: r.totalEarned + (busted ? Math.round(bonusCut * 0.35) : bonusCut),
                lastOpYear: state.currentYear,
              }
            : r
        ),
      },
      chronicle: appendUnderworldChronicle(
        state,
        'rack_skim',
        busted ? `Customs Raid: ${racket.name}` : `Syndicate Cut: ${racket.name}`,
        busted
          ? `Customs inspectors sealed ${racket.name} after heat hit ${nextHeat}%.`
          : `Collected ${bonusCut.toLocaleString()} cr off-ledger from ${racket.name}.`,
        busted ? 'warning' : 'faction'
      ),
    },
  };
}

export function interactCantinaLife(
  state: CharacterState,
  action: 'buy_round' | 'stage_set' | 'bond_regular' | 'claim_rumor',
  targetId?: string,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot visit cantinas while detained.' };

  const uc = ensureUnderworldCantinaState(state);
  const planetName = formatPlanetName(state.currentPlanetId);

  if (action === 'claim_rumor') {
    const rumor = uc.activeRumors.find((r) => r.id === targetId && !r.claimed);
    if (!rumor) return { state, success: false, message: 'Rumor lead already expired or claimed.' };
    return {
      success: true,
      message: `Acted on "${rumor.title}" (+${rumor.creditBonus.toLocaleString()} cr${rumor.heatDelta < 0 ? `, ${rumor.heatDelta} Heat` : ''}).`,
      state: {
        ...state,
        credits: state.credits + rumor.creditBonus,
        galactic_heat: clamp((state.galactic_heat ?? 0) + rumor.heatDelta, 0, 100),
        underworldCantina: {
          ...uc,
          activeRumors: uc.activeRumors.map((r) =>
            r.id === rumor.id ? { ...r, claimed: true } : r
          ),
        },
        chronicle: appendUnderworldChronicle(
          state,
          'cantina_lead',
          `Cantina Lead Resolved: ${rumor.title}`,
          `${rumor.summary} Paid out ${rumor.creditBonus.toLocaleString()} cr.`
        ),
      },
    };
  }

  if (action === 'bond_regular') {
    const regular = CANTINA_REGULARS.find((reg) => reg.id === targetId);
    if (!regular) return { state, success: false, message: 'Regular not found.' };
    if (uc.bondedRegularIds.includes(regular.id)) {
      return { state, success: false, message: `${regular.name} is already in your regular circle.` };
    }
    if (state.credits < regular.giftCost) {
      return {
        state,
        success: false,
        message: `Need ${regular.giftCost.toLocaleString()} cr to buy drinks & bond with ${regular.name}.`,
      };
    }
    const scaled = applyScaledStatMods(state, { charisma: 2, morale: 4 });
    return {
      success: true,
      message: `Bonded with ${regular.name} (${regular.role}): ${regular.perkSummary}`,
      state: enforceAttributeHardCaps({
        ...state,
        credits: state.credits - regular.giftCost,
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        underworldCantina: {
          ...uc,
          bondedRegularIds: [...uc.bondedRegularIds, regular.id],
          cantinaVisits: uc.cantinaVisits + 1,
        },
        chronicle: appendUnderworldChronicle(
          state,
          'cantina_reg',
          `Cantina Ally: ${regular.name}`,
          `Shared Corellian reserve with ${regular.name} (${regular.role}) on ${planetName}. ${regular.perkSummary}`,
          'life'
        ),
      }),
    };
  }

  if (uc.lastCantinaYear === state.currentYear) {
    return { state, success: false, message: 'Already worked the cantina floor this year.' };
  }

  if (action === 'buy_round') {
    const cost = 180;
    if (state.credits < cost) {
      return { state, success: false, message: `Need ${cost} cr to buy a round for dockside spacers.` };
    }
    const template =
      CANTINA_RUMOR_TEMPLATES[Math.floor(rng() * CANTINA_RUMOR_TEMPLATES.length)] ??
      CANTINA_RUMOR_TEMPLATES[0];
    const lead: CantinaRumorLead = {
      id: `lead_${state.currentYear}_${uc.activeRumors.length + 1}_${template.id}`,
      title: template.title,
      category: template.category,
      summary: template.summary,
      yearHeard: state.currentYear,
      planetName,
      claimed: false,
      creditBonus: template.creditBonus,
      heatDelta: template.heatDelta,
    };
    const scaled = applyScaledStatMods(state, { morale: 5, charisma: 2 });
    return {
      success: true,
      message: `Heard fresh lead: "${lead.title}" (+5 Morale, +2 Charisma)!`,
      state: enforceAttributeHardCaps({
        ...state,
        credits: state.credits - cost,
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        underworldCantina: {
          ...uc,
          lastCantinaYear: state.currentYear,
          cantinaVisits: uc.cantinaVisits + 1,
          activeRumors: [lead, ...uc.activeRumors].slice(0, 6),
        },
        chronicle: appendUnderworldChronicle(
          state,
          'cantina_rnd',
          `Cantina Whisper: ${lead.title}`,
          `${lead.summary} (Tap Claim Lead in Cantina Life whenever ready.)`,
          'life'
        ),
      }),
    };
  }

  // action === 'stage_set'
  const streak = uc.stageStreak + 1;
  const hasBith = uc.bondedRegularIds.includes('bith_sax');
  const tips = Math.round((240 + streak * 110 + state.stats.charisma * 4) * (hasBith ? 1.25 : 1));
  const scaled = applyScaledStatMods(state, { charisma: 3, morale: 6 });

  return {
    success: true,
    message: `Brought the cantina house down! Earned ${tips.toLocaleString()} cr in tips (Streak ${streak}).`,
    state: enforceAttributeHardCaps({
      ...state,
      credits: state.credits + tips,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      underworldCantina: {
        ...uc,
        lastCantinaYear: state.currentYear,
        cantinaVisits: uc.cantinaVisits + 1,
        stageStreak: streak,
      },
      chronicle: appendUnderworldChronicle(
        state,
        'cantina_gig',
        `Cantina Live Set (${planetName})`,
        `Played an unforgettable twilight set in ${planetName} (+${tips.toLocaleString()} cr tips, +3 Charisma, +6 Morale).`,
        'life'
      ),
    }),
  };
}

export function tickAnnualRacketsAndCantina(
  state: CharacterState,
  rng: () => number = Math.random
): CharacterState {
  if (!state.alive || !state.underworldCantina) return state;
  const uc = ensureUnderworldCantinaState(state);
  if (uc.rackets.length === 0) return state;

  let totalNet = 0;
  let totalHeatDelta = 0;
  let chronicle = state.chronicle;

  const updatedRackets = uc.rackets.map((r) => {
    if (r.bustedUntilYear && state.currentYear < r.bustedUntilYear) {
      return {
        ...r,
        heatLevel: Math.max(10, r.heatLevel - 15),
      };
    }

    const payout = computeRacketAnnualPayout(r, uc);
    const nextHeat = clamp(r.heatLevel + payout.heatGain - 3, 0, 100);
    if (nextHeat >= 88 && rng() < 0.35) {
      chronicle = appendUnderworldChronicle(
        { ...state, chronicle },
        'rack_bust',
        `Racket Audited: ${r.name}`,
        `Imperial/sector auditors temporarily locked ${r.name} after heat hit ${nextHeat}%.`,
        'warning'
      );
      return {
        ...r,
        heatLevel: 28,
        bustedUntilYear: state.currentYear + 2,
      };
    }

    totalNet += payout.income;
    totalHeatDelta += Math.max(1, Math.round(payout.heatGain * 0.4));
    return {
      ...r,
      heatLevel: nextHeat,
      bustedUntilYear: null,
      totalEarned: r.totalEarned + payout.income,
    };
  });

  return {
    ...state,
    credits: state.credits + totalNet,
    galactic_heat: clamp((state.galactic_heat ?? 0) + totalHeatDelta, 0, 100),
    underworldCantina: {
      ...uc,
      rackets: updatedRackets,
      totalRacketRevenue: uc.totalRacketRevenue + totalNet,
    },
    chronicle,
  };
}
