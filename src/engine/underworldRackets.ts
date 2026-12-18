import underworldCantinaJson from '../data/underworld_cantina.json';
import { AGE_GATES } from './ageAndRoleGates';
import { ensureCombatProgression } from './acePerksEngine';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { makeMonotonicChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  ActiveRacketRecord,
  CantinaHotLead,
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

export interface CantinaNightOutChoiceDef {
  id: string;
  label: string;
  hint: string;
  stat?: 'intellect' | 'charisma' | 'combat' | 'piloting' | 'cunning';
  threshold?: number;
  costCredits: number;
  successText: string;
  failText: string;
  successCredits: number;
  failCredits: number;
  heatDelta: number;
  moraleDelta: number;
  statBonus?: Partial<Record<'intellect' | 'charisma' | 'combat' | 'piloting' | 'cunning', number>>;
  grantHotLead?: {
    kind: CantinaHotLead['kind'];
    title: string;
    summary: string;
    bonusPct: number;
  };
}

export interface CantinaNightOutEncounterDef {
  id: string;
  title: string;
  subtitle: string;
  choices: CantinaNightOutChoiceDef[];
}

export interface UnderworldHustleDef {
  id: string;
  name: string;
  subtitle: string;
  costCredits: number;
  basePayout: number;
  heatDelta: number;
  salvageParts: number;
  leadSynergyKind: CantinaHotLead['kind'] | null;
  statKey: 'piloting' | 'intellect' | 'cunning' | 'charisma';
}

interface UnderworldCantinaFile {
  rackets: SyndicateRacketDef[];
  cantinaRumors: RumorTemplateDef[];
  cantinaRegulars: CantinaRegularDef[];
  nightOutEncounters?: CantinaNightOutEncounterDef[];
  underworldHustles?: UnderworldHustleDef[];
}

const CATALOG = underworldCantinaJson as UnderworldCantinaFile;

export const SYNDICATE_RACKETS: SyndicateRacketDef[] = CATALOG.rackets;
export const CANTINA_RUMOR_TEMPLATES: RumorTemplateDef[] = CATALOG.cantinaRumors;
export const CANTINA_REGULARS: CantinaRegularDef[] = CATALOG.cantinaRegulars;
export const CANTINA_NIGHT_OUT_ENCOUNTERS: CantinaNightOutEncounterDef[] =
  CATALOG.nightOutEncounters ?? [];
export const UNDERWORLD_HUSTLES: UnderworldHustleDef[] = CATALOG.underworldHustles ?? [];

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
      hotLeads: [],
      lastNightOutYear: null,
      lastHustleYear: null,
    };
  }
  return {
    ...cur,
    rackets: cur.rackets.map((r) => ({ ...r })),
    activeRumors: cur.activeRumors.map((l) => ({ ...l })),
    bondedRegularIds: [...cur.bondedRegularIds],
    hotLeads: Array.isArray(cur.hotLeads) ? cur.hotLeads.map((h) => ({ ...h })) : [],
    lastNightOutYear: cur.lastNightOutYear ?? null,
    lastHustleYear: cur.lastHustleYear ?? null,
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

  const apSpend = spendActionPoint(state, `racket:skim:${racket.id}`);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }

  const payout = computeRacketAnnualPayout(racket, uc);
  const bonusCut = scaleRewardByMultiplier(
    Math.round(payout.income * (0.75 + rng() * 0.45)),
    apSpend.multiplier
  );
  const nextHeat = clamp(racket.heatLevel + payout.heatGain + 10, 0, 100);
  const busted = nextHeat >= 90 && rng() < 0.55;

  return {
    success: true,
    message: busted
      ? `Sector customs raided ${racket.name}! Shut down for 2 years (+${Math.round(bonusCut * 0.35).toLocaleString()} cr salvaged).`
      : `Skimmed ${bonusCut.toLocaleString()} cr from ${racket.name} (Racket Heat ${nextHeat}%).`,
    state: {
      ...apSpend.state,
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

export function getUnusedHotLeads(
  state: CharacterState,
  kind?: CantinaHotLead['kind']
): CantinaHotLead[] {
  const uc = ensureUnderworldCantinaState(state);
  const leads = (uc.hotLeads ?? []).filter((l) => !l.used);
  return kind ? leads.filter((l) => l.kind === kind) : leads;
}

export function consumeCantinaHotLead(
  state: CharacterState,
  kind: CantinaHotLead['kind']
): { state: CharacterState; consumedLead: CantinaHotLead | null } {
  const uc = ensureUnderworldCantinaState(state);
  const leads = uc.hotLeads ?? [];
  const target = leads.find((l) => !l.used && l.kind === kind);
  if (!target) return { state, consumedLead: null };

  return {
    consumedLead: target,
    state: {
      ...state,
      underworldCantina: {
        ...uc,
        hotLeads: leads.map((l) => (l.id === target.id ? { ...l, used: true } : l)),
      },
    },
  };
}

export function getCantinaNightOutEncounter(
  state: CharacterState
): CantinaNightOutEncounterDef | null {
  if (CANTINA_NIGHT_OUT_ENCOUNTERS.length === 0) return null;
  const uc = ensureUnderworldCantinaState(state);
  let hash = Math.abs(state.currentYear * 17 + state.age * 31 + uc.cantinaVisits * 13);
  for (let i = 0; i < state.currentPlanetId.length; i += 1) {
    hash = (hash + state.currentPlanetId.charCodeAt(i) * (i + 3)) % 997;
  }
  return CANTINA_NIGHT_OUT_ENCOUNTERS[hash % CANTINA_NIGHT_OUT_ENCOUNTERS.length];
}

export function resolveCantinaNightOutChoice(
  state: CharacterState,
  encounterId: string,
  choiceId: string,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string; grantedLead?: CantinaHotLead } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot visit cantinas while detained.' };

  const uc = ensureUnderworldCantinaState(state);
  if (uc.lastNightOutYear === state.currentYear) {
    return {
      state,
      success: false,
      message: 'Already finished tonight’s Cantina Night Out encounter this year.',
    };
  }

  const encounter = CANTINA_NIGHT_OUT_ENCOUNTERS.find((e) => e.id === encounterId);
  const choice = encounter?.choices.find((c) => c.id === choiceId);
  if (!encounter || !choice) {
    return { state, success: false, message: 'Cantina encounter choice not found.' };
  }

  if (state.credits < choice.costCredits) {
    return {
      state,
      success: false,
      message: `Need ${choice.costCredits.toLocaleString()} cr to take this cantina move.`,
    };
  }

  const resolveUnderworldCheckStat = (
    target: CharacterState,
    key: 'intellect' | 'charisma' | 'combat' | 'piloting' | 'cunning'
  ): number => {
    if (key === 'cunning') return Math.round((target.stats.intellect + target.stats.charisma) / 2);
    if (key === 'piloting') {
      return (
        Math.round((target.stats.combat + target.stats.intellect) / 2) +
        ((target.ownedStarshipIds?.length ?? 0) > 0 ? 8 : 0)
      );
    }
    return target.stats[key];
  };

  let passed = true;
  if (choice.stat && typeof choice.threshold === 'number') {
    const statVal = resolveUnderworldCheckStat(state, choice.stat);
    const hasShark = uc.bondedRegularIds.includes('sabacc_zara') ? 6 : 0;
    const roll = statVal + hasShark + Math.round((rng() - 0.35) * 26);
    passed = roll >= choice.threshold;
  }

  const creditGain = passed ? choice.successCredits : choice.failCredits;
  const netCredits = creditGain - choice.costCredits;
  const outcomeText = passed ? choice.successText : choice.failText;
  const planetName = formatPlanetName(state.currentPlanetId);

  const statMods: Record<string, number> = { morale: choice.moraleDelta };
  if (choice.statBonus) {
    for (const [k, v] of Object.entries(choice.statBonus)) {
      if (k === 'cunning') {
        statMods.intellect = (statMods.intellect ?? 0) + (v ?? 0);
      } else if (k === 'piloting') {
        statMods.combat = (statMods.combat ?? 0) + (v ?? 0);
      } else if (typeof v === 'number') {
        statMods[k] = (statMods[k] ?? 0) + v;
      }
    }
  }
  const scaled = applyScaledStatMods(state, statMods);

  let grantedLead: CantinaHotLead | undefined;
  const existingLeads = uc.hotLeads ?? [];
  let nextLeads = existingLeads;
  if (passed && choice.grantHotLead) {
    grantedLead = {
      id: `hot_${state.currentYear}_${existingLeads.length + 1}_${choice.grantHotLead.kind}`,
      kind: choice.grantHotLead.kind,
      title: choice.grantHotLead.title,
      summary: choice.grantHotLead.summary,
      yearFound: state.currentYear,
      bonusPct: choice.grantHotLead.bonusPct,
      used: false,
    };
    nextLeads = [grantedLead, ...existingLeads].slice(0, 8);
  }

  const leadNote = grantedLead ? ` Hot Lead gained: ${grantedLead.title}!` : '';
  const creditNote =
    netCredits > 0
      ? ` (+${netCredits.toLocaleString()} cr)`
      : netCredits < 0
        ? ` (${netCredits.toLocaleString()} cr)`
        : '';

  return {
    success: true,
    grantedLead,
    message: `${outcomeText}${creditNote}${leadNote}`,
    state: enforceAttributeHardCaps({
      ...state,
      credits: Math.max(0, state.credits + netCredits),
      galactic_heat: clamp((state.galactic_heat ?? 0) + choice.heatDelta, 0, 100),
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      underworldCantina: {
        ...uc,
        lastNightOutYear: state.currentYear,
        cantinaVisits: uc.cantinaVisits + 1,
        hotLeads: nextLeads,
      },
      chronicle: appendUnderworldChronicle(
        state,
        'cantina_night',
        `Cantina Night Out (${planetName}): ${encounter.title}`,
        `${outcomeText}${creditNote}${leadNote}`,
        'life'
      ),
    }),
  };
}

export function executeUnderworldHustle(
  state: CharacterState,
  hustleId: string,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while detained.' };
  if (state.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.ADULT_ROUTINES}+ for underworld side-hustles.`,
    };
  }

  const uc = ensureUnderworldCantinaState(state);
  if (uc.lastHustleYear === state.currentYear) {
    return {
      state,
      success: false,
      message: 'Already completed an Underworld Side-Hustle this year.',
    };
  }

  const hustle = UNDERWORLD_HUSTLES.find((h) => h.id === hustleId);
  if (!hustle) return { state, success: false, message: 'Side-hustle not found.' };

  let workingState = state;
  let consumedLead: CantinaHotLead | null = null;
  if (hustle.leadSynergyKind) {
    const consumed = consumeCantinaHotLead(workingState, hustle.leadSynergyKind);
    workingState = consumed.state;
    consumedLead = consumed.consumedLead;
  }

  const effectiveCost =
    hustle.id === 'hustle_customs_scrub' && consumedLead ? 0 : hustle.costCredits;
  if (workingState.credits < effectiveCost) {
    return {
      state,
      success: false,
      message: `Need ${effectiveCost.toLocaleString()} cr to fund ${hustle.name}.`,
    };
  }

  const statVal =
    hustle.statKey === 'cunning'
      ? Math.round((workingState.stats.intellect + workingState.stats.charisma) / 2)
      : hustle.statKey === 'piloting'
        ? Math.round((workingState.stats.combat + workingState.stats.intellect) / 2) +
          ((workingState.ownedStarshipIds?.length ?? 0) > 0 ? 8 : 0)
        : workingState.stats[hustle.statKey];
  const skillMult = 0.85 + Math.min(0.55, statVal / 160) + rng() * 0.18;
  const leadBonusMult = consumedLead ? 1 + consumedLead.bonusPct / 100 : 1;
  const payout = Math.round(hustle.basePayout * skillMult * leadBonusMult);

  let heatDelta = hustle.heatDelta;
  if (consumedLead && hustle.id === 'hustle_flash_drop') {
    heatDelta = Math.max(1, Math.round(heatDelta * 0.5));
  } else if (consumedLead && hustle.id === 'hustle_customs_scrub') {
    heatDelta = Math.round(heatDelta * 1.6);
  }

  const nextUc = ensureUnderworldCantinaState(workingState);
  const cooledRackets =
    hustle.id === 'hustle_customs_scrub'
      ? nextUc.rackets.map((r) => ({
          ...r,
          heatLevel: Math.max(0, r.heatLevel - (consumedLead ? 18 : 12)),
        }))
      : nextUc.rackets;

  let nextHotLeads = nextUc.hotLeads ?? [];
  let extraNote = '';
  if (hustle.id === 'hustle_shadow_fence') {
    const bountyLead: CantinaHotLead = {
      id: `hot_${workingState.currentYear}_${nextHotLeads.length + 1}_bounty_intel`,
      kind: 'bounty_intel',
      title: 'Shadow-Broker Bounty Dossier',
      summary: 'Unlocks +20% bonus payout on your next Bounty Hunt contract.',
      yearFound: workingState.currentYear,
      bonusPct: 20,
      used: false,
    };
    nextHotLeads = [bountyLead, ...nextHotLeads].slice(0, 8);
    extraNote = ' · +Bounty Intel Hot Lead';
  }

  let nextCombatProg = workingState.combatProgression;
  if (hustle.salvageParts > 0) {
    const prog = ensureCombatProgression(workingState);
    nextCombatProg = {
      ...prog,
      salvageParts: prog.salvageParts + hustle.salvageParts,
    };
    extraNote += ` · +${hustle.salvageParts} Salvage Part`;
  }

  const leadPrefix = consumedLead ? `[Used ${consumedLead.title}] ` : '';
  const summaryParts: string[] = [];
  if (payout > 0) summaryParts.push(`+${payout.toLocaleString()} cr`);
  if (effectiveCost > 0) summaryParts.push(`-${effectiveCost.toLocaleString()} cr`);
  if (heatDelta !== 0) summaryParts.push(`${heatDelta > 0 ? '+' : ''}${heatDelta} Heat`);

  const message = `${leadPrefix}${hustle.name} complete (${summaryParts.join(' · ')})${extraNote}.`;

  return {
    success: true,
    message,
    state: {
      ...workingState,
      credits: Math.max(0, workingState.credits - effectiveCost + payout),
      galactic_heat: clamp((workingState.galactic_heat ?? 0) + heatDelta, 0, 100),
      combatProgression: nextCombatProg,
      underworldCantina: {
        ...nextUc,
        rackets: cooledRackets,
        hotLeads: nextHotLeads,
        lastHustleYear: workingState.currentYear,
      },
      chronicle: appendUnderworldChronicle(
        workingState,
        'uw_hustle',
        `Underworld Hustle: ${hustle.name}`,
        message,
        heatDelta < 0 ? 'life' : 'faction'
      ),
    },
  };
}

