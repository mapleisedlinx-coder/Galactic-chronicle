import { afterInteraction, remember } from './sharedLife';
import { clampInteger as clamp } from './limits';
import deepLifeCatalogJson from '../data/deep_life_systems.json';
import type {
  ActiveIllnessRecord,
  ActiveScenarioProgress,
  AdultActivityDef,
  BodyModDef,
  CharacterState,
  ChildUpbringingRecord,
  ChronicleEntry,
  DeepLifeState,
  EpithetDef,
  GalacticLanguageDef,
  InsurancePlanDef,
  LifetimeAchievementDef,
  MentalWellnessActionDef,
  RelationshipRecord,
  SandboxRulesConfig,
  ScenarioDef,
  SpeciesHeritageDef,
  StarWarsIllnessDef,
  ViceDef,
  WardrobeStyleDef,
  WillDirectiveId,
} from './types';
import { readSafeJson, writeSafeJson } from './safeStorage';
import { makeUniqueChronicleId } from './chronicleIds';
import { generateInLawsForSpouse } from './livingGalaxyOverhaul';
import {
  computeChallengeLegacyScoreEstimate,
  getWeeklyChallengeByScenarioId,
  saveWeeklyChallengeRecord,
} from './weeklyChallenge';

interface DeepLifeCatalog {
  speciesHeritages: SpeciesHeritageDef[];
  languages: GalacticLanguageDef[];
  illnesses: StarWarsIllnessDef[];
  vices: ViceDef[];
  mentalWellnessActions: MentalWellnessActionDef[];
  wardrobeStyles: WardrobeStyleDef[];
  epithets: EpithetDef[];
  insurancePlans: InsurancePlanDef[];
  scenarios: ScenarioDef[];
  achievements: LifetimeAchievementDef[];
  adultActivities: AdultActivityDef[];
  bodyMods: BodyModDef[];
}

const CATALOG = deepLifeCatalogJson as unknown as DeepLifeCatalog;

export const ACHIEVEMENTS_STORAGE_KEY = 'galactic_chronicle_achievements_v1';
export const MIN_EPITHET_AGE = 18;

function appendChronicle(
  state: CharacterState,
  category: 'life' | 'family' | 'finance' | 'health' | 'milestone',
  text: string
): ChronicleEntry[] {
  const entryType: ChronicleEntry['type'] =
    category === 'milestone' ? 'milestone' : 'life';
  const titleMap: Record<'life' | 'family' | 'finance' | 'health' | 'milestone', string> = {
    life: 'Personal Milestone',
    family: 'Family & Household',
    finance: 'Financial Registry',
    health: 'Medbay & Wellness',
    milestone: 'Galactic Distinction',
  };
  return [
    ...state.chronicle,
    {
      id: makeUniqueChronicleId('deep', state.currentYear, state.chronicle, state.age),
      year: state.currentYear,
      age: state.age,
      type: entryType,
      title: titleMap[category],
      body: text,
    },
  ];
}

export function getDeepLifeCatalog(): DeepLifeCatalog {
  return CATALOG;
}

export function getSpeciesHeritageProfile(speciesId: string): SpeciesHeritageDef {
  return (
    CATALOG.speciesHeritages.find((h) => h.speciesId === speciesId) ??
    CATALOG.speciesHeritages[0]
  );
}

export function getWardrobeStyleById(styleId: string | null | undefined): WardrobeStyleDef {
  return (
    CATALOG.wardrobeStyles.find((w) => w.id === styleId) ??
    CATALOG.wardrobeStyles[0]
  );
}

export function getEpithetById(epithetId: string | null | undefined): EpithetDef | null {
  if (!epithetId) return null;
  return CATALOG.epithets.find((e) => e.id === epithetId) ?? null;
}

export function getScenarioById(scenarioId: string | null | undefined): ScenarioDef | null {
  if (!scenarioId) return null;
  const curated = CATALOG.scenarios.find((s) => s.id === scenarioId);
  if (curated) return curated;
  return getWeeklyChallengeByScenarioId(scenarioId)?.scenarioDef ?? null;
}

export function createInitialDeepLifeState(speciesId: string): DeepLifeState {
  const heritage = getSpeciesHeritageProfile(speciesId);
  const native = Array.from(new Set(['basic', ...heritage.nativeLanguages]));
  return {
    knownLanguages: native,
    speciesActionCooldowns: {},
    speciesActionsPerformed: 0,
    activeIllnesses: [],
    curedIllnessCount: 0,
    vices: {},
    rehabCompletedCount: 0,
    stress: 8,
    traumaNote: null,
    lastWellnessYear: null,
    ownedWardrobeIds: ['faction_default'],
    equippedWardrobeId: 'faction_default',
    showScarsOnPortrait: true,
    unlockedEpithetIds: [],
    equippedEpithetId: null,
    activeInsuranceIds: [],
    bankruptciesFiled: 0,
    lastBankruptcyYear: null,
    prenupSigned: false,
    divorceCount: 0,
    childFocusById: {},
    parentCareCount: 0,
    siblingReconcileCount: 0,
    lastFamilyActionYear: null,
    matureContentEnabled: true,
    ownedBodyModIds: [],
    willDirective: 'primary_heir',
    adultNightsCount: 0,
    scandalsSurvived: 0,
    lastAdultActivityYear: null,
  };
}

export function ensureDeepLifeState(state: CharacterState): DeepLifeState {
  const base = createInitialDeepLifeState(state.speciesId);
  const existing = state.deepLife;
  if (!existing) return base;
  const isMinor = state.age < MIN_EPITHET_AGE;
  return {
    ...base,
    ...existing,
    knownLanguages:
      Array.isArray(existing.knownLanguages) && existing.knownLanguages.length > 0
        ? Array.from(new Set(existing.knownLanguages))
        : base.knownLanguages,
    ownedWardrobeIds:
      Array.isArray(existing.ownedWardrobeIds) && existing.ownedWardrobeIds.length > 0
        ? Array.from(new Set(['faction_default', ...existing.ownedWardrobeIds]))
        : base.ownedWardrobeIds,
    activeIllnesses: Array.isArray(existing.activeIllnesses) ? existing.activeIllnesses : [],
    unlockedEpithetIds: isMinor
      ? []
      : Array.isArray(existing.unlockedEpithetIds)
        ? existing.unlockedEpithetIds
        : [],
    equippedEpithetId: isMinor ? null : existing.equippedEpithetId ?? null,
    activeInsuranceIds: Array.isArray(existing.activeInsuranceIds) ? existing.activeInsuranceIds : [],
    vices: existing.vices ?? {},
    speciesActionCooldowns: existing.speciesActionCooldowns ?? {},
    childFocusById: existing.childFocusById ?? {},
    stress: clamp(existing.stress ?? 8, 0, 100),
    matureContentEnabled: existing.matureContentEnabled ?? true,
    ownedBodyModIds: Array.isArray(existing.ownedBodyModIds) ? Array.from(new Set(existing.ownedBodyModIds)) : [],
    willDirective: existing.willDirective ?? 'primary_heir',
    adultNightsCount: existing.adultNightsCount ?? 0,
    scandalsSurvived: existing.scandalsSurvived ?? 0,
    lastAdultActivityYear: existing.lastAdultActivityYear ?? null,
  };
}

export function hasProtocolDroidTranslator(state: CharacterState): boolean {
  if (state.speciesId === 'droid') return true;
  const customDroids = state.customDroids ?? [];
  if (
    customDroids.some((d) =>
      /protocol|3po|translator|diplomat/i.test(`${d.designation} ${d.modelName} ${d.chassisClass} ${d.passiveBonusLabel}`)
    )
  ) {
    return true;
  }
  const crew = state.shipCrew ?? [];
  return crew.some((c) => /protocol|translator|droid/i.test(`${c.name} ${c.role}`));
}

export function getEffectiveLanguagesInfo(state: CharacterState): {
  knownIds: string[];
  protocolTranslatedIds: string[];
  totalEffectiveCount: number;
  tradeDiscountPct: number;
  diplomacyBonusPct: number;
} {
  const dl = ensureDeepLifeState(state);
  const knownSet = new Set(dl.knownLanguages);
  const hasDroid = hasProtocolDroidTranslator(state);
  const protocolTranslatedIds: string[] = [];

  for (const lang of CATALOG.languages) {
    if (!knownSet.has(lang.id) && hasDroid && lang.protocolDroidCovers) {
      protocolTranslatedIds.push(lang.id);
    }
  }

  const totalEffectiveCount = knownSet.size + protocolTranslatedIds.length;
  const nonBasicCount = Math.max(0, knownSet.size - 1) + Math.floor(protocolTranslatedIds.length / 2);
  const tradeDiscountPct = Math.min(18, nonBasicCount * 3);
  const diplomacyBonusPct = Math.min(20, nonBasicCount * 4);

  return {
    knownIds: Array.from(knownSet),
    protocolTranslatedIds,
    totalEffectiveCount,
    tradeDiscountPct,
    diplomacyBonusPct,
  };
}

export function performSpeciesHeritageAction(
  state: CharacterState,
  actionId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const heritage = getSpeciesHeritageProfile(state.speciesId);
  const action = heritage.actions.find((a) => a.id === actionId);
  if (!action) {
    return { state, ok: false, message: 'That species heritage action is unavailable.' };
  }

  const nextAvailableYear = dl.speciesActionCooldowns[action.id] ?? -999999;
  if (state.currentYear < nextAvailableYear) {
    return {
      state,
      ok: false,
      message: `${action.label} will be ready again in ${nextAvailableYear - state.currentYear} yr.`,
    };
  }
  if (state.credits < action.cost) {
    return { state, ok: false, message: `Requires ${action.cost.toLocaleString()} credits.` };
  }

  const eff = action.effects;
  const nextStats = {
    health: clamp(state.stats.health + (eff.health ?? 0), 0, 100),
    morale: clamp(state.stats.morale + (eff.morale ?? 0), 0, 100),
    intellect: clamp(state.stats.intellect + (eff.intellect ?? 0), 0, 100),
    combat: clamp(state.stats.combat + (eff.combat ?? 0), 0, 100),
    charisma: clamp(state.stats.charisma + (eff.charisma ?? 0), 0, 100),
  };

  const nextFactionRep = { ...state.factionRep };
  if (eff.factionRep) {
    nextFactionRep[state.factionId] = clamp(
      (nextFactionRep[state.factionId] ?? 0) + eff.factionRep,
      -100,
      100
    );
  }

  const nextRelationships = eff.relationshipBoost
    ? state.relationships.map((r) =>
        r.alive !== false ? { ...r, affinity: clamp(r.affinity + eff.relationshipBoost!, 0, 100) } : r
      )
    : state.relationships;

  const nextDeepLife: DeepLifeState = {
    ...dl,
    stress: clamp(dl.stress + (eff.stressDelta ?? 0), 0, 100),
    speciesActionsPerformed: dl.speciesActionsPerformed + 1,
    speciesActionCooldowns: {
      ...dl.speciesActionCooldowns,
      [action.id]: state.currentYear + action.cooldownYears,
    },
  };

  const nextCredits = Math.max(0, state.credits - action.cost + (eff.credits ?? 0));
  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: nextStats,
    factionRep: nextFactionRep,
    relationships: nextRelationships,
    deepLife: nextDeepLife,
    chronicle: appendChronicle(state, 'life', `${heritage.title}: ${action.chronicleText}`),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: action.chronicleText };
}

export function studyGalacticLanguage(
  state: CharacterState,
  languageId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const lang = CATALOG.languages.find((l) => l.id === languageId);
  if (!lang) return { state, ok: false, message: 'Language not found.' };
  if (dl.knownLanguages.includes(lang.id)) {
    return { state, ok: false, message: `You are already fluent in ${lang.name}.` };
  }
  const effectiveCost = state.speciesId === 'human' ? Math.round(lang.studyCost * 0.92) : lang.studyCost;
  if (state.stats.intellect < lang.minIntellect) {
    return {
      state,
      ok: false,
      message: `Requires Intellect ${lang.minIntellect}+ to master ${lang.name}.`,
    };
  }
  if (state.credits < effectiveCost) {
    return { state, ok: false, message: `Requires ${effectiveCost.toLocaleString()} credits.` };
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - effectiveCost,
    stats: {
      ...state.stats,
      intellect: clamp(state.stats.intellect + 2, 0, 100),
      charisma: clamp(state.stats.charisma + 2, 0, 100),
    },
    deepLife: {
      ...dl,
      knownLanguages: [...dl.knownLanguages, lang.id],
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Mastered ${lang.name} (${lang.region}). ${lang.bonusSummary}`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Fluent in ${lang.name}! ${lang.bonusSummary}` };
}

export function treatActiveIllness(
  state: CharacterState,
  illnessId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const active = dl.activeIllnesses.find((i) => i.id === illnessId);
  const def = CATALOG.illnesses.find((i) => i.id === illnessId);
  if (!active || !def) {
    return { state, ok: false, message: 'No active condition matching that record.' };
  }

  const hasMedInsurance = dl.activeInsuranceIds.includes('medbay_life');
  const effectiveCost = hasMedInsurance ? Math.round(def.cureCost * 0.35) : def.cureCost;
  if (state.credits < effectiveCost) {
    return { state, ok: false, message: `Treatment requires ${effectiveCost.toLocaleString()} credits.` };
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - effectiveCost,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health + 10, 0, 100),
      morale: clamp(state.stats.morale + 6, 0, 100),
    },
    deepLife: {
      ...dl,
      activeIllnesses: dl.activeIllnesses.filter((i) => i.id !== illnessId),
      curedIllnessCount: dl.curedIllnessCount + 1,
      stress: clamp(dl.stress - 8, 0, 100),
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Completed ${def.treatmentLabel} and fully recovered from ${def.name}${hasMedInsurance ? ' (covered by Med-Bay Insurance)' : ''}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Recovered from ${def.name} via ${def.treatmentLabel}.` };
}

export function indulgeVice(
  state: CharacterState,
  viceId: string
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Cantina vices and adult indulgences unlock at Age 18.' };
  }
  const dl = ensureDeepLifeState(state);
  const vice = CATALOG.vices.find((v) => v.id === viceId);
  if (!vice) return { state, ok: false, message: 'Unknown habit.' };
  if (state.speciesId === 'droid' && (vice.id === 'glitterstim_spice' || vice.id === 'death_sticks' || vice.id === 'corellian_whiskey')) {
    return { state, ok: false, message: 'Sentient droids are biologically immune to organic consumables.' };
  }
  if (state.credits < vice.costPerUse) {
    return { state, ok: false, message: `Requires ${vice.costPerUse.toLocaleString()} credits.` };
  }

  const prev = dl.vices[vice.id] ?? { id: vice.id, severity: 0, lastIndulgedYear: null };
  const nextSeverity = clamp(prev.severity + 22, 0, 100);
  const updated: CharacterState = {
    ...state,
    credits: state.credits - vice.costPerUse,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health - vice.healthRisk, 0, 100),
      morale: clamp(state.stats.morale + vice.moraleBoost, 0, 100),
    },
    deepLife: {
      ...dl,
      stress: clamp(dl.stress - vice.stressRelief, 0, 100),
      vices: {
        ...dl.vices,
        [vice.id]: {
          id: vice.id,
          severity: nextSeverity,
          lastIndulgedYear: state.currentYear,
        },
      },
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Turned to ${vice.name} to take the edge off—momentary relief, though dependence crept to ${nextSeverity}%.`
    ),
  };
  return {
    state: updated,
    ok: true,
    message: `Used ${vice.name}: stress eased (-${vice.stressRelief}), habit severity now ${nextSeverity}%.`,
  };
}

export function attendRehabForVice(
  state: CharacterState,
  viceId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const vice = CATALOG.vices.find((v) => v.id === viceId);
  const active = dl.vices[viceId];
  if (!vice || !active || active.severity <= 0) {
    return { state, ok: false, message: 'No active dependence to treat.' };
  }
  const hasMedInsurance = dl.activeInsuranceIds.includes('medbay_life');
  const effectiveCost = hasMedInsurance ? Math.round(vice.rehabCost * 0.5) : vice.rehabCost;
  if (state.credits < effectiveCost) {
    return { state, ok: false, message: `Rehabilitation requires ${effectiveCost.toLocaleString()} credits.` };
  }

  const nextVices = { ...dl.vices };
  delete nextVices[viceId];

  let updated: CharacterState = {
    ...state,
    credits: state.credits - effectiveCost,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health + 8, 0, 100),
      morale: clamp(state.stats.morale + 10, 0, 100),
    },
    deepLife: {
      ...dl,
      vices: nextVices,
      rehabCompletedCount: dl.rehabCompletedCount + 1,
      stress: clamp(dl.stress - 16, 0, 100),
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Completed ${vice.rehabLabel}, breaking free from ${vice.name}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Broke free from ${vice.name} via ${vice.rehabLabel}.` };
}

export function takeMentalWellnessAction(
  state: CharacterState,
  actionId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const action = CATALOG.mentalWellnessActions.find((a) => a.id === actionId);
  if (!action) return { state, ok: false, message: 'Wellness option unavailable.' };
  if (dl.lastWellnessYear === state.currentYear) {
    return { state, ok: false, message: 'You already took a restorative wellness break this year.' };
  }
  if (state.credits < action.cost) {
    return { state, ok: false, message: `Requires ${action.cost.toLocaleString()} credits.` };
  }

  const nextStress = clamp(dl.stress + action.stressDelta, 0, 100);
  let updated: CharacterState = {
    ...state,
    credits: state.credits - action.cost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + action.moraleDelta, 0, 100),
      health: clamp(state.stats.health + action.healthDelta, 0, 100),
    },
    deepLife: {
      ...dl,
      stress: nextStress,
      traumaNote: nextStress <= 25 ? null : dl.traumaNote,
      lastWellnessYear: state.currentYear,
    },
    chronicle: appendChronicle(
      state,
      'life',
      `${action.label}: stepped back from the galaxy's pace, lowering stress to ${nextStress}%.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `${action.label} lowered stress to ${nextStress}%.` };
}

export function selectOrBuyWardrobeStyle(
  state: CharacterState,
  styleId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const style = CATALOG.wardrobeStyles.find((w) => w.id === styleId);
  if (!style) return { state, ok: false, message: 'Wardrobe style not found.' };

  const alreadyOwned = dl.ownedWardrobeIds.includes(style.id);
  if (!alreadyOwned && state.credits < style.cost) {
    return { state, ok: false, message: `Requires ${style.cost.toLocaleString()} credits.` };
  }

  const nextOwned = alreadyOwned ? dl.ownedWardrobeIds : [...dl.ownedWardrobeIds, style.id];
  const nextCredits = alreadyOwned ? state.credits : state.credits - style.cost;
  const charismaBoost = !alreadyOwned && style.charismaBonus > 0 ? Math.min(3, style.charismaBonus) : 0;

  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    stats: {
      ...state.stats,
      charisma: clamp(state.stats.charisma + charismaBoost, 0, 100),
    },
    deepLife: {
      ...dl,
      ownedWardrobeIds: nextOwned,
      equippedWardrobeId: style.id,
    },
    chronicle: alreadyOwned
      ? state.chronicle
      : appendChronicle(state, 'life', `Acquired and tailored ${style.name} for your personal wardrobe.`),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: alreadyOwned ? `Now wearing ${style.name}.` : `Purchased & equipped ${style.name}.`,
  };
}

export function togglePortraitScarsVisibility(state: CharacterState): CharacterState {
  const dl = ensureDeepLifeState(state);
  return {
    ...state,
    deepLife: {
      ...dl,
      showScarsOnPortrait: !dl.showScarsOnPortrait,
    },
  };
}

export function evaluateUnlockedEpithets(state: CharacterState): string[] {
  if (state.age < MIN_EPITHET_AGE) {
    return [];
  }
  const dl = ensureDeepLifeState(state);
  const unlocked = new Set<string>(dl.unlockedEpithetIds);
  const worldsVisited = Object.keys(state.worldStory?.worldRecords ?? {}).length;
  const completedWorldStory = Object.values(state.worldStory?.worldRecords ?? {}).some((w) => w.storyCompleted);
  const maxWorldStanding = Object.values(state.worldStory?.worldRecords ?? {}).reduce(
    (max, w) => Math.max(max, w.standing),
    0
  );
  const childrenCount = state.relationships.filter((r) => r.isChild || /child|son|daughter|heir/i.test(r.role)).length;
  const ownedProps = (state.realEstate?.properties?.length ?? 0) + (state.ownedVenues?.length ?? 0);

  if (worldsVisited >= 3) unlocked.add('epithet_horizon_walker');
  if (state.galactic_heat >= 40 || (state.crimeNotoriety ?? 0) >= 40) unlocked.add('epithet_ghost_outer_rim');
  if (state.credits >= 100000 || ownedProps >= 2) unlocked.add('epithet_architect_fortune');
  if (state.stats.combat >= 75) unlocked.add('epithet_ironclad_duelist');
  if (state.stats.charisma >= 75 || maxWorldStanding >= 70) unlocked.add('epithet_voice_of_the_people');
  if (dl.knownLanguages.length >= 3) unlocked.add('epithet_polyglot_envoy');
  if (state.forceSensitive && state.forceAlignment >= 60) unlocked.add('epithet_beacon_of_light');
  if (state.forceSensitive && state.forceAlignment <= -60) unlocked.add('epithet_shadow_sovereign');
  if (dl.curedIllnessCount >= 1 || state.criminalRecord >= 1 || dl.rehabCompletedCount >= 1) {
    unlocked.add('epithet_unbroken');
  }
  if (childrenCount >= 2 || (state.generation ?? 1) >= 2) unlocked.add('epithet_pillar_dynasty');
  if (completedWorldStory) unlocked.add('epithet_world_champion');
  if (state.stats.intellect >= 80) unlocked.add('epithet_grand_savant');
  if (state.speciesId === 'droid' && (dl.speciesActionsPerformed >= 1 || state.age >= 25)) {
    unlocked.add('epithet_free_automaton');
  }
  if (state.speciesId === 'clone' && (dl.speciesActionsPerformed >= 1 || state.age >= 18)) {
    unlocked.add('epithet_brother_unbroken');
  }
  if ((state.underworldCantina?.rackets?.length ?? 0) >= 1) unlocked.add('epithet_syndicate_kingpin');
  if ((state.highestRankTier ?? 1) >= 6 || state.age >= 70) unlocked.add('epithet_living_legend');

  return Array.from(unlocked);
}

export function equipEpithet(
  state: CharacterState,
  epithetId: string | null
): { state: CharacterState; ok: boolean; message: string } {
  if (epithetId && state.age < MIN_EPITHET_AGE) {
    return {
      state,
      ok: false,
      message: 'Public titles and epithets unlock once you reach adulthood (Age 18).',
    };
  }
  const dl = ensureDeepLifeState(state);
  const unlocked = evaluateUnlockedEpithets(state);
  if (epithetId && !unlocked.includes(epithetId)) {
    return { state, ok: false, message: 'That epithet has not been earned yet.' };
  }
  const def = getEpithetById(epithetId);
  let updated: CharacterState = {
    ...state,
    deepLife: {
      ...dl,
      unlockedEpithetIds: unlocked,
      equippedEpithetId: epithetId,
    },
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: def ? `Equipped public title: "${def.title}".` : 'Cleared public epithet.',
  };
}

export function toggleInsurancePlan(
  state: CharacterState,
  planId: 'medbay_life' | 'starship_hull' | 'property_siege'
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const plan = CATALOG.insurancePlans.find((p) => p.id === planId);
  if (!plan) return { state, ok: false, message: 'Insurance plan not found.' };

  const active = dl.activeInsuranceIds.includes(planId);
  if (active) {
    return {
      state: {
        ...state,
        deepLife: {
          ...dl,
          activeInsuranceIds: dl.activeInsuranceIds.filter((id) => id !== planId),
        },
      },
      ok: true,
      message: `Cancelled ${plan.name}.`,
    };
  }

  if (state.credits < plan.annualPremium) {
    return {
      state,
      ok: false,
      message: `Need ${plan.annualPremium.toLocaleString()} credits for initial ${plan.name} premium.`,
    };
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - plan.annualPremium,
    deepLife: {
      ...dl,
      activeInsuranceIds: [...dl.activeInsuranceIds, planId],
    },
    chronicle: appendChronicle(
      state,
      'finance',
      `Enrolled in ${plan.name} (${plan.annualPremium.toLocaleString()} cr/yr). ${plan.coverageSummary}`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Active: ${plan.name}.` };
}

export function getAnnualInsurancePremiumTotal(state: CharacterState): number {
  const dl = ensureDeepLifeState(state);
  return dl.activeInsuranceIds.reduce((sum, id) => {
    const plan = CATALOG.insurancePlans.find((p) => p.id === id);
    return sum + (plan?.annualPremium ?? 0);
  }, 0);
}

export function fileGalacticBankruptcy(
  state: CharacterState
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Galactic Bankruptcy restructuring requires Age 18+.' };
  }
  const dl = ensureDeepLifeState(state);
  const activeLoans = state.debtState?.activeLoans ?? [];
  const totalDebt = activeLoans.reduce((s, l) => s + l.principalRemaining, 0);
  if (totalDebt <= 0 && state.credits >= 500) {
    return {
      state,
      ok: false,
      message: 'Bankruptcy restructuring is only available when carrying debt or insolvent (< 500 cr).',
    };
  }
  if (dl.lastBankruptcyYear !== null && state.currentYear - dl.lastBankruptcyYear < 5) {
    return { state, ok: false, message: 'Must wait 5 years between Galactic Bankruptcy filings.' };
  }

  const nextCredits = Math.max(800, Math.round(state.credits * 0.4));
  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    stats: {
      ...state.stats,
      charisma: clamp(state.stats.charisma - 4, 0, 100),
      morale: clamp(state.stats.morale + 5, 0, 100),
    },
    debtState: state.debtState
      ? {
          ...state.debtState,
          activeLoans: [],
        }
      : state.debtState,
    deepLife: {
      ...dl,
      bankruptciesFiled: dl.bankruptciesFiled + 1,
      lastBankruptcyYear: state.currentYear,
      stress: clamp(dl.stress - 15, 0, 100),
    },
    chronicle: appendChronicle(
      state,
      'finance',
      `Filed formal Galactic Bankruptcy restructuring, discharging ${totalDebt.toLocaleString()} cr in loans for a fresh start with ${nextCredits.toLocaleString()} cr.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: `Bankruptcy finalized: discharged ${totalDebt.toLocaleString()} cr in loans and stabilized finances.`,
  };
}

/** Shared living-spouse & romance-eligibility predicates */
export function isLivingSpouseRelationship(rel: RelationshipRecord): boolean {
  if (rel.alive === false) return false;
  if (/\bformer\b/i.test(rel.role) && !rel.married) return false;
  return Boolean(rel.married) || /^\s*(spouse|husband|wife)\s*$/i.test(rel.role);
}

// Older adult contact records sometimes omit age.
export function isAdultCompanion(rel: RelationshipRecord): boolean {
  return rel.alive !== false && !rel.detained && (rel.age ?? 18) >= 18 &&
    !/^droid$/i.test(rel.species);
}

export function isKinIneligibleForRomance(rel: RelationshipRecord): boolean {
  return Boolean(
    rel.isChild ||
      rel.isInLaw ||
      /\b(child|son|daughter|heir|parent|mother|father|guardian|sibling|brother|sister|cousin|in-law)\b/i.test(
        rel.role
      )
  );
}

export function getActiveLivingSpouse(state: CharacterState): RelationshipRecord | null {
  return (state.relationships ?? []).find(isLivingSpouseRelationship) ?? null;
}

/** Deep Romance & Family Actions */
export function proposeWithVows(
  state: CharacterState,
  partnerId: string,
  withPrenup: boolean
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Marriage proposals and prenuptial contracts require Age 18+.' };
  }
  if (!state.alive || state.prison) {
    return { state, ok: false, message: 'Cannot propose marriage right now.' };
  }
  const dl = ensureDeepLifeState(state);
  const partner = state.relationships.find((r) => r.id === partnerId && r.alive !== false);
  if (!partner) return { state, ok: false, message: 'Partner not found.' };
  if (!isAdultCompanion(partner)) {
    return { state, ok: false, message: 'Select an available adult companion.' };
  }
  if (isKinIneligibleForRomance(partner)) {
    return { state, ok: false, message: 'Cannot propose marriage to immediate family or in-laws.' };
  }
  if (isLivingSpouseRelationship(partner)) {
    return { state, ok: false, message: `You are already married to ${partner.name}.` };
  }
  const existingSpouse = getActiveLivingSpouse(state);
  if (existingSpouse && existingSpouse.id !== partnerId) {
    return {
      state,
      ok: false,
      message: `You are already married to ${existingSpouse.name}. File for divorce first before proposing again.`,
    };
  }
  if (partner.affinity < 55) {
    return { state, ok: false, message: `Build affinity with ${partner.name} to 55+ before proposing.` };
  }
  const ringCost = withPrenup ? 650 : 400;
  if (state.credits < ringCost) {
    return { state, ok: false, message: `Requires ${ringCost.toLocaleString()} credits for ceremonial band & registry.` };
  }

  const nextRels = state.relationships.map((r) =>
    r.id === partnerId
      ? afterInteraction(state, {
          ...r,
          role: 'Spouse',
          married: true,
          alive: true,
          affinity: clamp(r.affinity + (withPrenup ? 6 : 12), 0, 100),
        }, 'wedding', 'You exchanged vows.')
      : r
  );
  const weddedSpouse = nextRels.find((r) => r.id === partnerId);
  if (weddedSpouse) {
    const inLaws = generateInLawsForSpouse({ ...state, relationships: nextRels }, weddedSpouse);
    if (inLaws.length > 0) {
      nextRels.push(...inLaws);
    }
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - ringCost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 10, 0, 100),
    },
    relationships: nextRels,
    deepLife: {
      ...dl,
      prenupSigned: withPrenup,
      stress: clamp(dl.stress - 10, 0, 100),
    },
    chronicle: appendChronicle(
      state,
      'family',
      `Proposed and wed ${partner.name}${withPrenup ? ' with a registered Galactic Asset Prenuptial Agreement' : ' in an open-hearted vows ceremony'}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: `Married ${partner.name}${withPrenup ? ' (Prenup registered)' : ''}!`,
  };
}

export function divorceSpouse(
  state: CharacterState,
  spouseId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const spouse = state.relationships.find(
    (r) => r.id === spouseId && isLivingSpouseRelationship(r)
  );
  if (!spouse) return { state, ok: false, message: 'No active spouse found.' };

  const settlementPct = dl.prenupSigned ? 0.1 : 0.35;
  const settlement = Math.round(state.credits * settlementPct);
  const nextRels = state.relationships.map((r) =>
    r.id === spouseId
      ? afterInteraction(state, { ...r, role: 'Former Spouse', married: false, alive: true,
          affinity: clamp(r.affinity - 45, 5, 100) }, 'breakup', 'You finalised your divorce.')
      : r
  );

  let updated: CharacterState = {
    ...state,
    credits: Math.max(0, state.credits - settlement),
    spouseCareer: null,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale - 12, 0, 100),
    },
    relationships: nextRels,
    deepLife: {
      ...dl,
      prenupSigned: false,
      divorceCount: dl.divorceCount + 1,
      stress: clamp(dl.stress + 18, 0, 100),
      traumaNote: `Divorce proceedings with ${spouse.name}`,
    },
    chronicle: appendChronicle(
      state,
      'family',
      `Finalized separation and divorce from ${spouse.name} (${dl.prenupSigned ? 'prenup limited' : 'court set'} settlement at ${settlement.toLocaleString()} cr).`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: `Divorced ${spouse.name}. Settlement: ${settlement.toLocaleString()} cr.`,
  };
}

const CHILD_TRAIT_BY_FOCUS: Record<ChildUpbringingRecord['focus'], { trait: string; cost: number; log: string }> = {
  academy: {
    trait: 'Scholarly Prodigy',
    cost: 420,
    log: 'enrolled them in Core-grade astrogation and history seminars',
  },
  trade: {
    trait: 'Resourceful Spacer',
    cost: 220,
    log: 'taught them engine diagnostics, bartering, and starport street-smarts',
  },
  force_watch: {
    trait: 'Quietly Attuned',
    cost: 150,
    log: 'guided mindful breathing and quiet Force-sensitivity assessments',
  },
  compassion: {
    trait: 'Warm Diplomat',
    cost: 120,
    log: 'spent evenings listening to their dreams and modeling steady empathy',
  },
  martial: {
    trait: 'Resolute Defender',
    cost: 260,
    log: 'trained self-defense discipline and calm composure under pressure',
  },
};

export function guideChildUpbringing(
  state: CharacterState,
  childId: string,
  focus: ChildUpbringingRecord['focus']
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const child = state.relationships.find(
    (r) => r.id === childId && r.alive !== false && (r.isChild || /child|son|daughter|heir/i.test(r.role))
  );
  if (!child) return { state, ok: false, message: 'Living child not found.' };

  const prev = dl.childFocusById[childId];
  if (prev && prev.lastGuidedYear === state.currentYear) {
    return { state, ok: false, message: `Already guided ${child.name}'s upbringing this year.` };
  }

  const spec = CHILD_TRAIT_BY_FOCUS[focus];
  if (state.credits < spec.cost) {
    return { state, ok: false, message: `Requires ${spec.cost.toLocaleString()} credits.` };
  }

  const nextRecord: ChildUpbringingRecord = {
    childId,
    focus,
    personalityTrait: spec.trait,
    lastGuidedYear: state.currentYear,
    sessionsCount: (prev?.sessionsCount ?? 0) + 1,
  };

  let updated: CharacterState = {
    ...state,
    credits: state.credits - spec.cost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 5, 0, 100),
      charisma: clamp(state.stats.charisma + 1, 0, 100),
    },
    relationships: state.relationships.map((r) =>
      r.id === childId ? remember(state, { ...r, affinity: clamp(r.affinity + 10, 0, 100) },
        `You helped ${child.name} develop the ${spec.trait} trait.`) : r
    ),
    deepLife: {
      ...dl,
      stress: clamp(dl.stress - 5, 0, 100),
      childFocusById: {
        ...dl.childFocusById,
        [childId]: nextRecord,
      },
    },
    chronicle: appendChronicle(
      state,
      'family',
      `Guided ${child.name}: ${spec.log}. They are growing into a ${spec.trait}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: `${child.name} is shaping into a ${spec.trait} (+10 closeness).`,
  };
}

export function careForAgingParentOrSibling(
  state: CharacterState,
  relativeId: string,
  mode: 'care_parent' | 'reconcile_sibling'
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const rel = state.relationships.find((r) => r.id === relativeId && r.alive !== false);
  if (!rel) return { state, ok: false, message: 'Family member not found.' };
  if (dl.lastFamilyActionYear === state.currentYear) {
    return { state, ok: false, message: 'You already dedicated a major family visit this year.' };
  }
  const cost = mode === 'care_parent' ? 350 : 120;
  if (state.credits < cost) {
    return { state, ok: false, message: `Requires ${cost.toLocaleString()} credits.` };
  }

  const text =
    mode === 'care_parent'
      ? `Arranged private med-droid checkups and spent unhurried evenings caring for ${rel.name} (${rel.role}).`
      : `Sat down with ${rel.name} (${rel.role}) to settle old rivalries and strengthen your family bond.`;

  let updated: CharacterState = {
    ...state,
    credits: state.credits - cost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 7, 0, 100),
      charisma: clamp(state.stats.charisma + 2, 0, 100),
    },
    relationships: state.relationships.map((r) =>
      r.id === relativeId ? remember(state, { ...r, affinity: clamp(r.affinity + 14, 0, 100) }, text) : r
    ),
    deepLife: {
      ...dl,
      stress: clamp(dl.stress - 8, 0, 100),
      parentCareCount: dl.parentCareCount + (mode === 'care_parent' ? 1 : 0),
      siblingReconcileCount: dl.siblingReconcileCount + (mode === 'reconcile_sibling' ? 1 : 0),
      lastFamilyActionYear: state.currentYear,
    },
    chronicle: appendChronicle(state, 'family', text),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: text };
}

/** Annual tick wired into ageUpYear */
export function tickAnnualDeepLife(
  state: CharacterState,
  rng: () => number = Math.random
): CharacterState {
  const dl = ensureDeepLifeState(state);
  let nextHealth = state.stats.health;
  let nextMorale = state.stats.morale;
  let nextCredits = state.credits;
  let nextStress = dl.stress;
  let traumaNote = dl.traumaNote;
  const logs: string[] = [];

  // 1. Annual insurance premiums
  const premiumTotal = getAnnualInsurancePremiumTotal(state);
  if (premiumTotal > 0 && nextCredits >= premiumTotal) {
    nextCredits -= premiumTotal;
  }

  // 2. Active illnesses drain health/morale until treated (with natural immune recovery for non-terminal cases)
  const activeIllnesses: ActiveIllnessRecord[] = [];
  for (const item of dl.activeIllnesses) {
    const def = CATALOG.illnesses.find((d) => d.id === item.id);
    const nextYears = item.yearsActive + 1;
    const canSelfRecover =
      state.sandboxRules?.difficulty !== 'survival' &&
      ((item.severity !== 'severe' && nextYears >= 2 && rng() < 0.45) ||
        (state.age < 60 && nextYears >= 4 && rng() < 0.6));
    if (canSelfRecover) {
      logs.push(`Recovery: Your immune system cleared ${item.name} naturally.`);
      continue;
    }
    if (def) {
      const scaledPenalty = Math.max(2, Math.round(def.annualHealthPenalty * 0.55));
      nextHealth -= scaledPenalty;
      nextMorale -= Math.max(1, Math.round(def.annualMoralePenalty * 0.65));
    }
    activeIllnesses.push({ ...item, yearsActive: nextYears });
  }

  // 3. Organic plague / illness exposure (droids are immune; Kel Dor antiox lowers risk)
  const isDroid = state.speciesId === 'droid';
  const baseIllnessChance = isDroid
    ? 0
    : state.speciesId === 'kel_dor'
      ? 0.02
      : state.speciesId === 'zabrak'
        ? 0.024
        : state.age >= 60
          ? 0.065
          : 0.032;
  if (!isDroid && activeIllnesses.length < 2 && state.age >= 10 && rng() < baseIllnessChance) {
    const cyberCount = (state.loadout?.ownedItemIds ?? []).filter((id) => /cyber|implant|prosthetic/i.test(id)).length;
    const pool = CATALOG.illnesses.filter((ill) => {
      if (activeIllnesses.some((a) => a.id === ill.id)) return false;
      if (ill.id === 'cybernetic_rejection' && cyberCount === 0) return false;
      return true;
    });
    if (pool.length > 0) {
      const picked = pool[Math.floor(rng() * pool.length)];
      activeIllnesses.push({
        id: picked.id,
        name: picked.name,
        severity: picked.severity,
        contractedYear: state.currentYear,
        yearsActive: 0,
      });
      nextStress = clamp(nextStress + 8, 0, 100);
      logs.push(`Health Alert: Contracted ${picked.name}. ${picked.loreFlavor}`);
    }
  }

  // 4. Vices annual toll
  const nextVices: Record<string, { id: string; severity: number; lastIndulgedYear: number | null }> = {};
  for (const [id, rec] of Object.entries(dl.vices)) {
    if (rec.severity <= 0) continue;
    const def = CATALOG.vices.find((v) => v.id === id);
    if (rec.severity >= 35 && def) {
      nextHealth -= Math.ceil(def.healthRisk / 2);
      nextStress = clamp(nextStress + 4, 0, 100);
    }
    // Slight natural decay if not indulged recently
    const decayed = rec.lastIndulgedYear !== state.currentYear ? Math.max(0, rec.severity - 4) : rec.severity;
    if (decayed > 0) {
      nextVices[id] = { ...rec, severity: decayed };
    }
  }

  // 5. Mental stress from war, prison, heat, or dark side
  let stressDelta = -3; // natural baseline recovery
  if (state.prison) {
    stressDelta += 14;
    traumaNote = 'Incarceration & confinement pressure';
  }
  if (state.galactic_heat >= 45) {
    stressDelta += 8;
    traumaNote = 'Living under active galactic bounty pressure';
  }
  if (state.forceSensitive && state.forceAlignment <= -50) {
    stressDelta += 6;
  }
  if (state.activeInjury) {
    stressDelta += 6;
  }
  nextStress = clamp(nextStress + stressDelta, 0, 100);
  if (nextStress >= 80) {
    nextMorale -= 6;
    nextHealth -= 2;
    logs.push('Burnout Warning: Accumulated stress and trauma are weighing heavily on your morale—consider a sanctuary retreat or counseling.');
  }

  let nextChronicle = state.chronicle;
  for (const msg of logs) {
    nextChronicle = appendChronicle({ ...state, chronicle: nextChronicle }, 'life', msg);
  }

  const healthFloor =
    state.age < 60 && !state.prison && state.sandboxRules?.difficulty !== 'survival' ? 18 : 0;

  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    stats: {
      ...state.stats,
      health: clamp(nextHealth, healthFloor, 100),
      morale: clamp(nextMorale, 0, 100),
    },
    deepLife: {
      ...dl,
      activeIllnesses,
      vices: nextVices,
      stress: nextStress,
      traumaNote: nextStress <= 25 ? null : traumaNote,
    },
    chronicle: nextChronicle,
  };

  updated = syncDeepLifeMilestones(updated);
  return updated;
}

export function evaluateScenarioProgress(state: CharacterState): ActiveScenarioProgress | null {
  const active = state.activeScenario;
  if (!active) return null;
  const def = getScenarioById(active.scenarioId);
  if (!def) return active;

  const dl = ensureDeepLifeState(state);
  const worldsVisited = Object.keys(state.worldStory?.worldRecords ?? {}).length;
  const completedWorldStories = Object.values(state.worldStory?.worldRecords ?? {}).filter(
    (w) => w.storyCompleted
  ).length;
  const maxStanding = Object.values(state.worldStory?.worldRecords ?? {}).reduce(
    (m, w) => Math.max(m, w.standing),
    0
  );
  const hasFamilyOrHome =
    state.relationships.some((r) => (r.alive !== false && r.isChild) || isLivingSpouseRelationship(r)) ||
    (state.realEstate?.properties?.length ?? 0) > 0;

  const completedGoalIds = new Set<string>(active.completedGoalIds);
  for (const goal of def.goals) {
    let met = false;
    switch (goal.type) {
      case 'worlds_visited':
        met = worldsVisited >= goal.target;
        break;
      case 'reach_age':
        met = state.age >= goal.target && state.alive;
        break;
      case 'force_or_world_story':
        met = state.forceLevel >= goal.target || completedWorldStories >= 1;
        break;
      case 'learn_language':
        met = Boolean(goal.targetStr && dl.knownLanguages.includes(goal.targetStr));
        break;
      case 'credits':
        met = state.credits >= goal.target || state.peakCredits >= goal.target;
        break;
      case 'world_story_complete':
        met = completedWorldStories >= goal.target;
        break;
      case 'species_action':
        met = dl.speciesActionsPerformed >= goal.target;
        break;
      case 'languages_count':
        met = dl.knownLanguages.length >= goal.target;
        break;
      case 'tier_or_credits':
        met = (state.highestRankTier ?? 1) >= 3 || state.credits >= goal.target;
        break;
      case 'family_or_home':
        met = hasFamilyOrHome;
        break;
      case 'local_standing':
        met = maxStanding >= goal.target;
        break;
      case 'stat_intellect':
        met = state.stats.intellect >= goal.target;
        break;
      case 'stat_combat':
        met = state.stats.combat >= goal.target;
        break;
      case 'epithets_count':
        met = dl.unlockedEpithetIds.length >= goal.target;
        break;
      case 'wardrobe':
        met = Boolean(goal.targetStr && dl.equippedWardrobeId === goal.targetStr);
        break;
      case 'min_rank_tier': {
        const histMax = (state.careerHistory ?? []).reduce(
          (m, e) => Math.max(m, e.rankTier ?? 1),
          1
        );
        met = Math.max(1, histMax, state.highestRankTier ?? 1) >= goal.target;
        break;
      }
      case 'min_legacy_score':
        met = computeChallengeLegacyScoreEstimate(state) >= goal.target;
        break;
      default:
        break;
    }
    if (met) completedGoalIds.add(goal.id);
  }

  const allDone = def.goals.every((g) => completedGoalIds.has(g.id));
  return {
    ...active,
    completedGoalIds: Array.from(completedGoalIds),
    completed: allDone,
    completedYear: allDone ? active.completedYear ?? state.currentYear : null,
  };
}

export function loadUnlockedAchievements(): Record<string, string> {
  const parsed = readSafeJson<unknown>(ACHIEVEMENTS_STORAGE_KEY, {});
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === 'string') clean[k] = v;
  }
  return clean;
}

export function saveUnlockedAchievements(map: Record<string, string>): void {
  writeSafeJson(ACHIEVEMENTS_STORAGE_KEY, map);
}

export function evaluateLifetimeAchievements(
  state: CharacterState,
  existingMap: Record<string, string> = loadUnlockedAchievements()
): { unlockedMap: Record<string, string>; newlyUnlockedIds: string[] } {
  const dl = ensureDeepLifeState(state);
  const next = { ...existingMap };
  const newlyUnlockedIds: string[] = [];
  const nowIso = new Date().toISOString();

  const check = (id: string, condition: boolean) => {
    if (condition && !next[id]) {
      next[id] = nowIso;
      newlyUnlockedIds.push(id);
    }
  };

  const worldsVisited = Object.keys(state.worldStory?.worldRecords ?? {}).length;
  const completedWorldStory = Object.values(state.worldStory?.worldRecords ?? {}).some((w) => w.storyCompleted);

  check('ach_first_world_story', completedWorldStory);
  check('ach_galaxy_hopper', worldsVisited >= 5);
  check('ach_polyglot', dl.knownLanguages.length >= 4);
  check('ach_species_pride', dl.speciesActionsPerformed >= 3);
  check('ach_bespoke_style', dl.equippedWardrobeId !== 'faction_default');
  check('ach_titled_legend', Boolean(dl.equippedEpithetId));
  check('ach_plague_survivor', dl.curedIllnessCount >= 1);
  check('ach_clean_slate', dl.rehabCompletedCount >= 1 || (dl.lastWellnessYear !== null && dl.stress <= 15));
  check('ach_insured_mogul', dl.activeInsuranceIds.length >= 1);
  check('ach_phoenix_bankruptcy', dl.bankruptciesFiled >= 1);
  check('ach_guided_heir', Object.keys(dl.childFocusById).length >= 1);
  check('ach_family_keeper', dl.parentCareCount >= 1 || dl.siblingReconcileCount >= 1);
  check('ach_romance_drama', dl.prenupSigned || dl.divorceCount >= 1 || state.relationships.some((r) => /spouse/i.test(r.role)));
  check('ach_millionaire', state.credits >= 250000 || state.peakCredits >= 250000);
  check('ach_force_paragon', state.forceSensitive && state.forceLevel >= 70 && Math.abs(state.forceAlignment) >= 60);
  check('ach_ironman_veteran', Boolean(state.sandboxRules?.ironman && state.age >= 40 && state.alive));
  check('ach_scenario_victor', Boolean(state.activeScenario?.completed));
  check('ach_sentient_free', (state.speciesId === 'droid' || state.speciesId === 'clone') && state.age >= 25);

  if (newlyUnlockedIds.length > 0) {
    saveUnlockedAchievements(next);
  }
  return { unlockedMap: next, newlyUnlockedIds };
}

export function syncDeepLifeMilestones(state: CharacterState): CharacterState {
  const dl = ensureDeepLifeState(state);
  const unlockedEpithetIds = evaluateUnlockedEpithets(state);
  const nextDl: DeepLifeState = {
    ...dl,
    unlockedEpithetIds,
    equippedEpithetId: state.age < MIN_EPITHET_AGE ? null : dl.equippedEpithetId,
  };
  const withEpithets: CharacterState = {
    ...state,
    deepLife: nextDl,
  };
  const nextScenario = evaluateScenarioProgress(withEpithets);
  if (nextScenario && nextScenario.scenarioId.startsWith('weekly_')) {
    const def = getScenarioById(nextScenario.scenarioId);
    const weekId = nextScenario.scenarioId.replace(/^weekly_/, '');
    saveWeeklyChallengeRecord({
      weekId,
      title: def?.title ?? nextScenario.title,
      completedGoals: nextScenario.completedGoalIds.length,
      totalGoals: def?.goals.length ?? 3,
      completed: nextScenario.completed,
      bestLegacyScore: computeChallengeLegacyScoreEstimate(withEpithets),
      characterName: withEpithets.name,
      updatedAt: new Date().toISOString(),
    });
  }
  const updated: CharacterState = {
    ...withEpithets,
    activeScenario: nextScenario,
  };
  evaluateLifetimeAchievements(updated);
  return updated;
}

export function createScenarioInitialProgress(scenarioId: string): ActiveScenarioProgress | null {
  const def = getScenarioById(scenarioId);
  if (!def) return null;
  return {
    scenarioId: def.id,
    title: def.title,
    subtitle: def.subtitle,
    completedGoalIds: [],
    completed: false,
    completedYear: null,
  };
}

export function buildSandboxRulesSummary(rules: SandboxRulesConfig | undefined): string[] {
  if (!rules) return [];
  const notes: string[] = [];
  if (rules.ironman) notes.push('Ironman Mode');
  if (rules.noAgeLimit) notes.push('No Age Cap');
  if (rules.startingCreditsOverride && rules.startingCreditsOverride > 0) {
    notes.push(`${rules.startingCreditsOverride.toLocaleString()} cr Start`);
  }
  if (rules.forceLock === 'always') notes.push('Force Locked On');
  if (rules.forceLock === 'never') notes.push('Non-Force Locked');
  return notes;
}

/** 18+ Adult Life, Nightlife, Romance Drama, Body Mods & Last Will */
export function toggleMatureContentMode(state: CharacterState): CharacterState {
  const dl = ensureDeepLifeState(state);
  return {
    ...state,
    deepLife: {
      ...dl,
      matureContentEnabled: !dl.matureContentEnabled,
    },
  };
}

export function performAdultActivity(
  state: CharacterState,
  activityId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Adult nightlife and 18+ activities unlock at Age 18.' };
  }
  const dl = ensureDeepLifeState(state);
  if (!dl.matureContentEnabled) {
    return { state, ok: false, message: 'Enable 18+ Mature Content to access adult nightlife & drama.' };
  }
  const act = CATALOG.adultActivities.find((a) => a.id === activityId);
  if (!act) return { state, ok: false, message: 'Adult activity not found.' };
  if (dl.lastAdultActivityYear === state.currentYear) {
    return { state, ok: false, message: 'You already had a major late-night outing this year.' };
  }
  if (state.credits < act.cost) {
    return { state, ok: false, message: `Requires ${act.cost.toLocaleString()} credits.` };
  }

  const activeSpouseOrPartner = state.relationships.find(
    (r) =>
      isLivingSpouseRelationship(r) ||
      (r.alive !== false && /\b(partner|lover)\b/i.test(r.role))
  );
  if (act.requiresPartnerOrSpouse && !activeSpouseOrPartner) {
    return { state, ok: false, message: 'Requires an active spouse or romantic partner.' };
  }

  let nextCredits = state.credits - act.cost;
  let nextMorale = clamp(state.stats.morale + act.moraleDelta, 0, 100);
  let nextHealth = clamp(state.stats.health - (act.healthRisk ?? 0), 0, 100);
  let nextCharisma = clamp(state.stats.charisma + (act.charismaDelta ?? 0), 0, 100);
  let nextCombat = clamp(state.stats.combat + (act.combatDelta ?? 0), 0, 100);
  let nextStress = clamp(dl.stress + act.stressDelta, 0, 100);
  let nextHeat = clamp(state.galactic_heat + (act.heatDelta ?? 0), 0, 100);
  let scandalsSurvived = dl.scandalsSurvived;
  let traumaNote = dl.traumaNote;
  let nextRels = state.relationships;
  const nextVices = { ...dl.vices };

  const outcomeParts: string[] = [];

  if (act.gambleWinChance !== undefined && act.gambleWinMin !== undefined && act.gambleWinMax !== undefined) {
    const won = rng() < act.gambleWinChance;
    if (won) {
      const span = Math.max(1, act.gambleWinMax - act.gambleWinMin);
      const payout = act.gambleWinMin + Math.round(rng() * span);
      nextCredits += payout;
      nextMorale = clamp(nextMorale + 6, 0, 100);
      outcomeParts.push(`walked away with +${payout.toLocaleString()} cr`);
    } else {
      nextStress = clamp(nextStress + 10, 0, 100);
      nextMorale = clamp(nextMorale - 8, 0, 100);
      if (act.id === 'holo_blackmail_leverage') {
        nextHeat = clamp(nextHeat + 14, 0, 100);
        nextCharisma = clamp(nextCharisma - 4, 0, 100);
        scandalsSurvived += 1;
        outcomeParts.push('the mark burned your cover—sector heat spiked');
      } else {
        outcomeParts.push('the house took your buy-in');
      }
    }
  }

  if (act.scandalChance && activeSpouseOrPartner && rng() < act.scandalChance) {
    scandalsSurvived += 1;
    nextStress = clamp(nextStress + 20, 0, 100);
    nextMorale = clamp(nextMorale - 14, 0, 100);
    traumaNote = `Domestic scandal with ${activeSpouseOrPartner.name}`;
    nextRels = state.relationships.map((r) =>
      r.id === activeSpouseOrPartner.id
        ? { ...r, affinity: clamp(r.affinity - 38, 5, 100) }
        : r
    );
    outcomeParts.push(`${activeSpouseOrPartner.name} caught wind of the rendezvous (-38 bond)`);
  }

  if (act.viceRiskId) {
    const isOrganicVice = act.viceRiskId !== 'high_stakes_sabacc';
    if (!(state.speciesId === 'droid' && isOrganicVice) && rng() < 0.35) {
      const prev = nextVices[act.viceRiskId] ?? { id: act.viceRiskId, severity: 0, lastIndulgedYear: null };
      nextVices[act.viceRiskId] = {
        id: act.viceRiskId,
        severity: clamp(prev.severity + 12, 0, 100),
        lastIndulgedYear: state.currentYear,
      };
    }
  }

  const summarySuffix = outcomeParts.length > 0 ? ` — ${outcomeParts.join('; ')}.` : '.';
  const chronicleMsg = `${act.name}${summarySuffix}`;

  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    stats: {
      ...state.stats,
      health: nextHealth,
      morale: nextMorale,
      charisma: nextCharisma,
      combat: nextCombat,
    },
    relationships: nextRels,
    deepLife: {
      ...dl,
      stress: nextStress,
      traumaNote,
      vices: nextVices,
      adultNightsCount: dl.adultNightsCount + 1,
      scandalsSurvived,
      lastAdultActivityYear: state.currentYear,
    },
    chronicle: appendChronicle(state, 'life', chronicleMsg),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: chronicleMsg };
}

export function getBodyModOrTattoo(
  state: CharacterState,
  modId: string
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Tattoos and cosmetic body modifications require Age 18+.' };
  }
  const dl = ensureDeepLifeState(state);
  const mod = CATALOG.bodyMods.find((m) => m.id === modId);
  if (!mod) return { state, ok: false, message: 'Body modification not found.' };
  if (dl.ownedBodyModIds.includes(mod.id)) {
    return { state, ok: false, message: `You already bear ${mod.name}.` };
  }
  if (state.credits < mod.cost) {
    return { state, ok: false, message: `Requires ${mod.cost.toLocaleString()} credits.` };
  }

  const b = mod.statBonuses;
  const nextForceAlignment =
    state.forceSensitive && mod.alignmentDelta
      ? clamp(state.forceAlignment + mod.alignmentDelta, -100, 100)
      : state.forceAlignment;

  let updated: CharacterState = {
    ...state,
    credits: state.credits - mod.cost,
    forceAlignment: nextForceAlignment,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + (b.morale ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (b.intellect ?? 0), 0, 100),
      combat: clamp(state.stats.combat + (b.combat ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (b.charisma ?? 0), 0, 100),
    },
    deepLife: {
      ...dl,
      ownedBodyModIds: [...dl.ownedBodyModIds, mod.id],
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Visited an 18+ parlor for ${mod.name} (${mod.kind === 'tattoo' ? 'permanent ink' : 'aesthetic cyber-mod'}).`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Acquired ${mod.name}.` };
}

export function updateWillDirective(
  state: CharacterState,
  directive: WillDirectiveId
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Filing a formal Last Will & Testament requires Age 18+.' };
  }
  const dl = ensureDeepLifeState(state);
  const labelMap: Record<WillDirectiveId, string> = {
    primary_heir: 'Primary Heir (100% Estate)',
    equal_children: 'Equal Split Among Living Children',
    spouse_and_heirs: '50% Spouse / 50% Heirs',
    galactic_charity: 'Galactic Relief Endowment (Charity)',
  };
  const mappedPlan =
    directive === 'primary_heir'
      ? 'eldest_heir_vault'
      : directive === 'galactic_charity'
        ? 'charitable_relief'
        : 'balanced_family';
  const updated: CharacterState = {
    ...state,
    deepLife: {
      ...dl,
      willDirective: directive,
      willFiled: true,
    },
    everydayExpanded: state.everydayExpanded
      ? {
          ...state.everydayExpanded,
          estateWillPlan: mappedPlan,
        }
      : undefined,
    chronicle: appendChronicle(
      state,
      'finance',
      `Updated notarized Last Will & Testament directive: ${labelMap[directive]}.`
    ),
  };
  return {
    state: updated,
    ok: true,
    message: `Will updated: ${labelMap[directive]}.`,
  };
}
