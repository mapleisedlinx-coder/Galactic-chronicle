import { prependChronicle } from './chronicle/entries';
import { readMilestoneArchive } from './chronicle/milestoneArchive';
import { clampRange as clamp } from './limits';
import companionsJson from '../data/companions_living.json';
import { makeMonotonicChronicleId } from './chronicleIds';
import type {
  CharacterState,
  LivingCompanionDef,
  LivingCompanionSystemState,
  RecruitedLivingCompanion,
} from './types';

const COMPANION_CATALOG: LivingCompanionDef[] = (
  companionsJson as unknown as { companions: LivingCompanionDef[] }
).companions;

const MAX_ROSTER_SIZE = 4;

export function getAllLivingCompanions(): LivingCompanionDef[] {
  return COMPANION_CATALOG;
}

export function getLivingCompanionDef(id: string): LivingCompanionDef | undefined {
  return COMPANION_CATALOG.find((c) => c.id === id);
}

export function ensureLivingCompanionState(state: CharacterState): LivingCompanionSystemState {
  const raw = state.livingCompanions;
  if (!raw || !Array.isArray(raw.roster)) {
    return {
      roster: [],
      featuredCompanionId: null,
      lastBanterLine: null,
    };
  }
  const seen = new Set<string>();
  const roster: RecruitedLivingCompanion[] = [];
  const sanitize = (entries: RecruitedLivingCompanion[], cap: number): RecruitedLivingCompanion[] => {
    const result: RecruitedLivingCompanion[] = [];
    for (const entry of entries) {
      if (result.length >= cap) break;
      if (!entry || typeof entry.companionId !== 'string' || seen.has(entry.companionId)) continue;
      if (!getLivingCompanionDef(entry.companionId)) continue;
      seen.add(entry.companionId);
      const loyalty = clamp(Number.isFinite(entry.loyalty) ? Math.round(entry.loyalty) : 30, -100, 100);
      result.push({
        companionId: entry.companionId,
        recruitedYear: Number.isSafeInteger(entry.recruitedYear) && entry.recruitedYear <= state.currentYear ? entry.recruitedYear : state.currentYear,
        loyalty,
        stageOneCompleted: Boolean(entry.stageOneCompleted),
        stageTwoCompleted: Boolean(entry.stageTwoCompleted),
        bloodOathActive: Boolean(entry.bloodOathActive || (loyalty >= 88 && entry.stageTwoCompleted)),
        bloodOathUsed: Boolean(entry.bloodOathUsed),
        inheritedFromGeneration: entry.inheritedFromGeneration,
        lastBanterYear: entry.lastBanterYear,
        lastInteractionYear: entry.lastInteractionYear,
        lastRecruitYear: Number.isSafeInteger(entry.lastRecruitYear) && entry.lastRecruitYear! <= state.currentYear
          ? entry.lastRecruitYear : Number.isSafeInteger(entry.recruitedYear) && entry.recruitedYear <= state.currentYear ? entry.recruitedYear : state.currentYear,
      });
    }
    return result;
  };
  const hasHistory = raw.departed?.owner === state.id && Array.isArray(raw.departed.entries);
  for (const entry of sanitize(raw.roster, MAX_ROSTER_SIZE)) {
    const def = getLivingCompanionDef(entry.companionId);
    // A pre-upgrade active roster may already have been dismissed and rehired.
    // Recover only verified historical completion/consumption locks, not benefits.
    if (!hasHistory && def) {
      const known = knownCompanionHistory(state, def);
      entry.stageOneCompleted ||= known.stageOneCompleted;
      entry.stageTwoCompleted ||= known.stageTwoCompleted;
      entry.bloodOathUsed ||= known.bloodOathUsed;
    }
    roster.push(entry);
  }
  const departed = hasHistory ? sanitize(raw.departed!.entries, COMPANION_CATALOG.length) : [];
  const featuredCompanionId =
    raw.featuredCompanionId && roster.some((r) => r.companionId === raw.featuredCompanionId)
      ? raw.featuredCompanionId
      : roster[0]?.companionId ?? null;
  return {
    roster,
    departed: { owner: state.id, entries: departed },
    featuredCompanionId,
    lastBanterLine: typeof raw.lastBanterLine === 'string' ? raw.lastBanterLine : null,
  };
}

export function getCompanionLoyaltyTier(loyalty: number, bloodOathActive: boolean): {
  label: string;
  toneClass: string;
} {
  if (bloodOathActive || loyalty >= 88) {
    return { label: 'Blood-Oath Sworn', toneClass: 'text-[#6EE7B7]' };
  }
  if (loyalty >= 55) {
    return { label: 'Devoted Ally', toneClass: 'text-[#7DD3FC]' };
  }
  if (loyalty >= 15) {
    return { label: 'Trusted Crew', toneClass: 'text-[#F4D18C]' };
  }
  if (loyalty >= -25) {
    return { label: 'Wary Partner', toneClass: 'text-[#CBD5E1]' };
  }
  return { label: 'Fractured Bond', toneClass: 'text-[#FCA5A5]' };
}

export function getLivingCompanionBonuses(state: CharacterState): {
  activeCount: number;
  smugglingYieldBonusPct: number;
  heatReduction: number;
  showdownBonus: number;
  annualCreditBonus: number;
  hasBloodOathShield: boolean;
  bloodOathGuardianName: string | null;
} {
  const sys = ensureLivingCompanionState(state);
  let smugglingYieldBonusPct = 0;
  let heatReduction = 0;
  let showdownBonus = 0;
  let annualCreditBonus = 0;
  let bloodOathGuardianName: string | null = null;

  for (const r of sys.roster) {
    const def = getLivingCompanionDef(r.companionId);
    if (!def) continue;
    const loyaltyScale = r.loyalty >= 55 ? 1.25 : r.loyalty >= 0 ? 1.0 : 0.45;
    smugglingYieldBonusPct += Math.round(def.smugglingYieldBonusPct * loyaltyScale);
    heatReduction += Math.round(def.heatReduction * loyaltyScale);
    showdownBonus += Math.round(def.showdownBonus * loyaltyScale);
    annualCreditBonus += Math.round(def.annualCreditBonus * loyaltyScale);
    if (r.bloodOathActive && !r.bloodOathUsed && !bloodOathGuardianName) {
      bloodOathGuardianName = def.name;
    }
  }

  return {
    activeCount: sys.roster.length,
    smugglingYieldBonusPct,
    heatReduction,
    showdownBonus,
    annualCreditBonus,
    hasBloodOathShield: Boolean(bloodOathGuardianName),
    bloodOathGuardianName,
  };
}

export function pickCompanionBanter(state: CharacterState): {
  companionName: string;
  archetype: string;
  line: string;
  loyalty: number;
  bloodOathActive: boolean;
} | null {
  const sys = ensureLivingCompanionState(state);
  if (sys.roster.length === 0) return null;
  const featured =
    sys.roster.find((r) => r.companionId === sys.featuredCompanionId) ?? sys.roster[0];
  const def = getLivingCompanionDef(featured.companionId);
  if (!def) return null;

  const isDark = state.forceSensitive && state.forceAlignment <= -40;
  const isUnderworld =
    (state.underworldNetwork?.routesControlledCount ?? 0) > 0 ||
    state.factionId === 'black_sun' ||
    state.factionId === 'hutt_cartel';
  const isWar =
    state.eraId === 'clone_wars' ||
    state.eraId === 'galactic_civil_war' ||
    state.eraId === 'great_galactic_war' ||
    (state.militaryCombat?.deploymentsUsedThisYear ?? 0) > 0;

  const contextKey: keyof LivingCompanionDef['banterByContext'] = isDark
    ? 'dark'
    : isUnderworld
      ? 'underworld'
      : isWar
        ? 'war'
        : 'peace';

  return {
    companionName: def.name,
    archetype: def.archetype,
    line: def.banterByContext[contextKey],
    loyalty: featured.loyalty,
    bloodOathActive: featured.bloodOathActive,
  };
}

function knownCompanionHistory(state: CharacterState, def: LivingCompanionDef) {
  const entries = [...state.chronicle,
    ...(readMilestoneArchive(state.milestoneArchive, state.id, state.currentYear, state.age)?.entries ?? [])];
  const completed = (quest: LivingCompanionDef['stageOneQuest']) => entries.some(e =>
    e.type === 'milestone' && e.id.startsWith('comp_q_') && e.year <= state.currentYear &&
    e.title === `${def.name}: ${quest.title}` && typeof e.body === 'string' && quest.choices.some(c => e.body.startsWith(c.outcome)));
  const stageTwoCompleted = completed(def.stageTwoQuest);
  const stageOneCompleted = stageTwoCompleted || completed(def.stageOneQuest);
  const bloodOathUsed = entries.some(e => e.type === 'milestone' && e.id.startsWith('oath_save_') &&
    e.year <= state.currentYear && e.title === `Blood-Oath Kept: ${def.name}`);
  const joinedThisYear = entries.some(e => e.type === 'life' && e.id.startsWith('comp_join_') &&
    e.year === state.currentYear && e.title === `Companion Joined: ${def.name}`);
  return { stageOneCompleted, stageTwoCompleted, bloodOathUsed, joinedThisYear };
}

export function recruitLivingCompanion(
  state: CharacterState,
  companionId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot recruit companions.' };
  }
  if (state.age < 14) {
    return { state, success: false, message: 'Must be age 14+ to recruit dedicated companions.' };
  }
  const def = getLivingCompanionDef(companionId);
  if (!def) {
    return { state, success: false, message: `Unknown companion: ${companionId}` };
  }
  const sys = ensureLivingCompanionState(state);
  if (sys.roster.some((r) => r.companionId === companionId)) {
    return { state, success: false, message: `${def.name} is already aboard your ship.` };
  }
  if (sys.roster.length >= MAX_ROSTER_SIZE) {
    return {
      state,
      success: false,
      message: `Your quarters are full (${MAX_ROSTER_SIZE}/${MAX_ROSTER_SIZE} companions). Dismiss one first to make room.`,
    };
  }
  if (state.credits < def.hireCost) {
    return {
      state,
      success: false,
      message: `Need ${def.hireCost.toLocaleString()} cr to recruit ${def.name}.`,
    };
  }

  const former = sys.departed?.entries.find(r => r.companionId === companionId);
  const known = knownCompanionHistory(state, def);
  if (former?.lastRecruitYear === state.currentYear || known.joinedThisYear) {
    return { state, success: false, message: `${def.name} can rejoin next year.` };
  }
  const initialLoyalty = 30;
  const newEntry: RecruitedLivingCompanion = {
    companionId: def.id,
    recruitedYear: state.currentYear,
    loyalty: initialLoyalty,
    bloodOathActive: false,
    ...former,
    stageOneCompleted: !!(former?.stageOneCompleted || known.stageOneCompleted),
    stageTwoCompleted: !!(former?.stageTwoCompleted || known.stageTwoCompleted),
    bloodOathUsed: !!(former?.bloodOathUsed || known.bloodOathUsed),
    lastRecruitYear: state.currentYear,
    lastBanterYear: state.currentYear,
  };

  const nextSys: LivingCompanionSystemState = {
    ...sys,
    departed: { owner: state.id, entries: (sys.departed?.entries ?? []).filter(r => r.companionId !== companionId) },
    roster: [...sys.roster, newEntry],
    featuredCompanionId: def.id,
    lastBanterLine: def.greeting,
  };

  const nextState: CharacterState = {
    ...state,
    credits: state.credits - def.hireCost,
    livingCompanions: nextSys,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + (former || known.stageOneCompleted ? 0 : 5), 0, 100),
    },
    chronicle: prependChronicle({
        id: makeMonotonicChronicleId('comp_join', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Companion Joined: ${def.name}`,
        body: `${def.name} (${def.archetype}) joined your crew for ${def.hireCost.toLocaleString()} cr. "${def.greeting}"`,
      }, state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: `${def.name} joined your ship! (${def.perkLabel})`,
  };
}

export function dismissLivingCompanion(
  state: CharacterState,
  companionId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Deceased characters cannot dismiss companions.' };
  const sys = ensureLivingCompanionState(state);
  const exists = sys.roster.find((r) => r.companionId === companionId);
  if (!exists) {
    return { state, success: false, message: 'Companion is not currently in your crew.' };
  }
  const def = getLivingCompanionDef(companionId);
  const nextRoster = sys.roster.filter((r) => r.companionId !== companionId);
  const nextState: CharacterState = {
    ...state,
    livingCompanions: {
      ...sys,
      departed: { owner: state.id, entries: [...(sys.departed?.entries ?? []), exists] },
      roster: nextRoster,
      featuredCompanionId:
        sys.featuredCompanionId === companionId ? nextRoster[0]?.companionId ?? null : sys.featuredCompanionId,
      lastBanterLine: null,
    },
  };
  return {
    state: nextState,
    success: true,
    message: `${def?.name ?? 'Companion'} parted ways with your crew.`,
  };
}

export function bondWithLivingCompanion(
  state: CharacterState,
  companionId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot interact with companions.' };
  }
  const sys = ensureLivingCompanionState(state);
  const target = sys.roster.find((r) => r.companionId === companionId);
  const def = getLivingCompanionDef(companionId);
  if (!target || !def) {
    return { state, success: false, message: 'Companion not found in your crew.' };
  }
  if (target.lastInteractionYear === state.currentYear) {
    return {
      state,
      success: false,
      message: `Already shared a shipboard briefing with ${def.name} this year.`,
    };
  }

  const gain = 10 + (state.stats.charisma >= 70 ? 4 : 0);
  const nextLoyalty = clamp(target.loyalty + gain, -100, 100);
  const nextBloodOath = Boolean(target.bloodOathActive || (nextLoyalty >= 88 && target.stageTwoCompleted));

  const nextRoster = sys.roster.map((r) =>
    r.companionId === companionId
      ? {
          ...r,
          loyalty: nextLoyalty,
          bloodOathActive: nextBloodOath,
          lastInteractionYear: state.currentYear,
        }
      : r
  );

  const banter = pickCompanionBanter({
    ...state,
    livingCompanions: { ...sys, roster: nextRoster, featuredCompanionId: companionId },
  });

  const nextState: CharacterState = {
    ...state,
    livingCompanions: {
      ...sys,
      roster: nextRoster,
      featuredCompanionId: companionId,
      lastBanterLine: banter?.line ?? def.greeting,
    },
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 4, 0, 100),
    },
  };

  return {
    state: nextState,
    success: true,
    message: `Bonded with ${def.name} (+${gain} Loyalty -> ${nextLoyalty}).`,
  };
}

/** The same current loyalty, stage and affordability terms used by notices and settlement. */
export function quoteLivingCompanionQuest(state:CharacterState,companionId:string,stage:1|2){
 const target=ensureLivingCompanionState(state).roster.find(r=>r.companionId===companionId),def=getLivingCompanionDef(companionId);
 const reason=!state.alive?'Deceased characters cannot run companion quests.':!target||!def?'Companion not found in your crew.':stage!==1&&stage!==2?'Invalid quest stage.':stage===1?target.stageOneCompleted?`${def.name}'s Stage I personal quest is already complete.`:target.loyalty<40?`Reach Loyalty 40+ with ${def.name} to unlock Stage I quest.`:'':!target.stageOneCompleted?`Complete ${def.name}'s Stage I quest first.`:target.stageTwoCompleted?`${def.name}'s Stage II Blood-Oath quest is already complete.`:target.loyalty<70?`Reach Loyalty 70+ with ${def.name} to unlock Stage II quest.`:'';
 const unlocked=!reason;
 const choices=unlocked&&def?(stage===1?def.stageOneQuest:def.stageTwoQuest).choices.map(choice=>({...choice,affordable:choice.creditsDelta>=0||state.credits>=Math.abs(choice.creditsDelta)})):[];
 return {unlocked,reason,choices,ready:unlocked&&choices.some(ch=>ch.affordable)};
}
export function resolveLivingCompanionQuest(
  state: CharacterState,
  companionId: string,
  stage: 1 | 2,
  choiceId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Deceased characters cannot run companion quests.' };
  }
  const sys = ensureLivingCompanionState(state);
  const target = sys.roster.find((r) => r.companionId === companionId);
  const def = getLivingCompanionDef(companionId);
  if (!target || !def) {
    return { state, success: false, message: 'Companion not found in your crew.' };
  }

  const quote=quoteLivingCompanionQuest(state,companionId,stage);
  if(!quote.unlocked)return {state,success:false,message:quote.reason};
  const quest=stage===1?def.stageOneQuest:def.stageTwoQuest;
  const choice=quote.choices.find(c=>c.id===choiceId);
  if(!choice)return {state,success:false,message:'Invalid quest choice.'};
  if(!choice.affordable)return {state,success:false,message:`Need ${Math.abs(choice.creditsDelta).toLocaleString()} cr for this choice.`};

  const nextLoyalty = clamp(target.loyalty + choice.loyaltyDelta, -100, 100);
  const nextStageOne = stage === 1 ? true : target.stageOneCompleted;
  const nextStageTwo = stage === 2 ? true : target.stageTwoCompleted;
  const unlockedBloodOath = Boolean(
    target.bloodOathActive || (nextStageTwo && nextLoyalty >= 85)
  );

  const nextRoster = sys.roster.map((r) =>
    r.companionId === companionId
      ? {
          ...r,
          loyalty: nextLoyalty,
          stageOneCompleted: nextStageOne,
          stageTwoCompleted: nextStageTwo,
          bloodOathActive: unlockedBloodOath,
        }
      : r
  );

  const nextCredits = state.credits + choice.creditsDelta;
  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    livingCompanions: {
      ...sys,
      roster: nextRoster,
      featuredCompanionId: companionId,
      lastBanterLine: choice.outcome,
    },
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + choice.moraleDelta, 0, 100),
      charisma: clamp(state.stats.charisma + (choice.loyaltyDelta >= 20 ? 1 : 0), 0, 100),
    },
    chronicle: prependChronicle({
        id: makeMonotonicChronicleId('comp_q', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `${def.name}: ${quest.title}`,
        body: `${choice.outcome}${unlockedBloodOath && !target.bloodOathActive ? ` ${def.name} swore a lifelong Blood-Oath to shield your life from fatal harm.` : ''}`,
      }, state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: unlockedBloodOath && !target.bloodOathActive
      ? `${quest.title} complete — ${def.name} swore a Blood-Oath!`
      : `${quest.title} complete (${choice.loyaltyDelta >= 0 ? `+${choice.loyaltyDelta}` : choice.loyaltyDelta} Loyalty).`,
  };
}

export function advanceLivingCompanionsOnAgeUp(state: CharacterState): CharacterState {
  const sys = ensureLivingCompanionState(state);
  if (sys.roster.length === 0) return state;

  let annualBonus = 0;
  let moraleDelta = 0;

  const nextRoster = sys.roster.map((entry) => {
    const def = getLivingCompanionDef(entry.companionId);
    if (!def) return entry;
    let drift = 1;
    if (state.forceSensitive) {
      if (def.preferredAlignment === 'light' && state.forceAlignment <= -45) drift = -4;
      else if (def.preferredAlignment === 'light' && state.forceAlignment >= 35) drift = 3;
      else if (def.preferredAlignment === 'dark' && state.forceAlignment <= -35) drift = 4;
      else if (def.preferredAlignment === 'dark' && state.forceAlignment >= 45) drift = -3;
    }
    const loyalty = clamp(entry.loyalty + drift, -100, 100);
    const scale = loyalty >= 55 ? 1.25 : loyalty >= 0 ? 1.0 : 0.45;
    annualBonus += Math.round(def.annualCreditBonus * scale);
    if (def.id === 'comp_force_exile' && loyalty >= 30) moraleDelta += 3;

    return {
      ...entry,
      loyalty,
      bloodOathActive: Boolean(entry.bloodOathActive || (loyalty >= 88 && entry.stageTwoCompleted)),
    };
  });

  const nextCredits = state.credits + annualBonus;
  const rotatedIdx = nextRoster.length > 0 ? Math.abs(state.currentYear) % nextRoster.length : 0;
  const featuredId = nextRoster[rotatedIdx]?.companionId ?? sys.featuredCompanionId;

  const updatedState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + moraleDelta, 0, 100),
    },
    livingCompanions: {
      ...sys,
      roster: nextRoster,
      featuredCompanionId: featuredId,
      lastBanterLine: sys.lastBanterLine,
    },
  };

  const banter = pickCompanionBanter(updatedState);
  if (banter && updatedState.livingCompanions) {
    updatedState.livingCompanions.lastBanterLine = banter.line;
  }

  return updatedState;
}

/**
 * If a character would die from a non-old-age hazard while a companion has an unused Blood-Oath,
 * that companion intercepts the lethal blow and keeps the character alive at 25 Health!
 */
export function tryConsumeBloodOathShield(state: CharacterState): CharacterState {
  if (state.alive || state.age >= 85) return state;
  const sys = ensureLivingCompanionState(state);
  const guardian = sys.roster.find((r) => r.bloodOathActive && !r.bloodOathUsed);
  if (!guardian) return state;

  const def = getLivingCompanionDef(guardian.companionId);
  const nextRoster = sys.roster.map((r) =>
    r.companionId === guardian.companionId ? { ...r, bloodOathUsed: true } : r
  );

  return {
    ...state,
    alive: true,
    causeOfDeath: null,
    stats: {
      ...state.stats,
      health: Math.max(25, state.stats.health),
      morale: clamp(state.stats.morale + 10, 0, 100),
    },
    livingCompanions: {
      ...sys,
      roster: nextRoster,
      featuredCompanionId: guardian.companionId,
      lastBanterLine: `${def?.name ?? 'Your sworn companion'} pulled you clear of the lethal blast—honoring their Blood-Oath!`,
    },
    chronicle: prependChronicle({
        id: makeMonotonicChronicleId('oath_save', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Blood-Oath Kept: ${def?.name ?? 'Sworn Guardian'}`,
        body: `${def?.name ?? 'Your sworn companion'} threw themselves into the line of fire to save your life from a fatal blow, pulling you back to the medbay alive!`,
      }, state.chronicle),
  };
}

/**
 * Droids endure across generations! When continuing as an heir, loyal Droid companions
 * (like R7-K4 or HK-88) pass directly into the heir's hangar as generational family droids.
 */
export function inheritLivingCompanionsForHeir(
  parentState: CharacterState
): LivingCompanionSystemState {
  const sys = ensureLivingCompanionState(parentState);
  const inheritedDroids: RecruitedLivingCompanion[] = [];
  for (const r of sys.roster) {
    const def = getLivingCompanionDef(r.companionId);
    if (!def || !def.isDroid) continue;
    inheritedDroids.push({
      ...r,
      loyalty: clamp(Math.max(40, Math.round(r.loyalty * 0.85)), 20, 100),
      bloodOathUsed: false,
      inheritedFromGeneration: r.inheritedFromGeneration ?? (parentState.generation ?? 1),
    });
  }
  return {
    roster: inheritedDroids,
    featuredCompanionId: inheritedDroids[0]?.companionId ?? null,
    lastBanterLine:
      inheritedDroids.length > 0
        ? `${getLivingCompanionDef(inheritedDroids[0].companionId)?.name ?? 'Family Droid'} powered up to serve the next generation of your bloodline.`
        : null,
  };
}
