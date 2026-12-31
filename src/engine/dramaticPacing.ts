import {resolveGuardianRescue} from './childMortality';
import { recordCharacterToHallOfLegends } from './storyEngine';
import { getLegacyScore } from './legacyAndCharity';
import { computeBusinessEmpireSnapshot, getBusinessStageMeta, getBusinessTierFromJobId, companyAuthorityKey } from './businessEmpire';
import { buildAuthorityReview, isAuthorityReview, pendingAuthorityReview, resolveAuthorityReview, tickAuthorityAccountability } from './powerAccountability';
import { clamp, formatGalacticYear, makeLogId, type RngFn } from './enginePrimitives';
import { getCurrentPlanet, getEraById, getJobById } from './catalogIndex';
import { applyScaledStatMods } from './statGrowth';
import { recentChronicle } from './chronicle/entries';
import type { CharacterState, EventData, GameCatalog, RelationshipRecord, RivalRecord } from './types';

export type DramaticTurningPointKind =
  | 'guardian_rescue'
  | 'war_homeworld'
  | 'friend_betrayal'
  | 'hostile_takeover'
  | 'force_trial'
  | 'board_confidence' | 'public_confidence' | 'command_confidence' | 'consortium_confidence';

export type YearCadenceMode = 'quiet' | 'active' | 'turning_point';
export type EventDramaLevel = 'standard' | 'major' | 'crucible';

export interface TurningPointChoice {
  id: string;
  label: string;
  stance: string;
  description: string;
  consequenceHint: string;
  tone: 'bold' | 'measured' | 'ruthless' | 'light' | 'dark';
}

export interface DramaticTurningPointRecord {
  id: string;
  kind: DramaticTurningPointKind;
  triggeredYear: number;
  triggeredAge: number;
  eyebrow: string;
  title: string;
  stakesLine: string;
  narrative: string;
  sceneKey: DramaticTurningPointKind;
  accentColor: string;
  subjectName?: string;
  subjectId?: string;
  choices: TurningPointChoice[];
}

export interface DramaticPacingState {
  quietYearStreak: number;
  lastTurningPointYear: number | null;
  resolvedTurningPointKinds: DramaticTurningPointKind[];
  resolvedCount: number;
  lastResolvedSummary?: string | null;
}

export interface QuietYearBeat {
  id: string;
  kind: 'routine_advance' | 'work' | 'bond' | 'study' | 'rest' | 'promotion';
  label: string;
  detail: string;
  actionTarget: 'advance_routine' | 'advance_year' | 'career' | 'people' | 'study' | 'medbay';
}

const VALID_KINDS = new Set<DramaticTurningPointKind>([
  'guardian_rescue',
  'war_homeworld',
  'friend_betrayal',
  'hostile_takeover',
  'force_trial',
  'board_confidence', 'public_confidence', 'command_confidence', 'consortium_confidence',
]);

const WARTIME_ERA_IDS = new Set([
  'mandalorian_wars',
  'jedi_civil_war',
  'new_sith_wars',
  'clone_wars',
  'imperial_dark_times',
  'age_of_rebellion',
  'rise_of_first_order',
]);

const TURNING_POINT_COOLDOWN_YEARS = 5;

export function createDefaultDramaticPacingState(): DramaticPacingState {
  return {
    quietYearStreak: 0,
    lastTurningPointYear: null,
    resolvedTurningPointKinds: [],
    resolvedCount: 0,
    lastResolvedSummary: null,
  };
}

export function sanitizeDramaticPacingState(
  raw: Partial<DramaticPacingState> | null | undefined
): DramaticPacingState {
  if (!raw || typeof raw !== 'object') return createDefaultDramaticPacingState();
  const resolvedKinds = Array.isArray(raw.resolvedTurningPointKinds)
    ? raw.resolvedTurningPointKinds.filter((k): k is DramaticTurningPointKind =>
        typeof k === 'string' && VALID_KINDS.has(k as DramaticTurningPointKind)
      )
    : [];
  return {
    quietYearStreak:
      typeof raw.quietYearStreak === 'number' && Number.isFinite(raw.quietYearStreak)
        ? Math.max(0, Math.floor(raw.quietYearStreak))
        : 0,
    lastTurningPointYear:
      typeof raw.lastTurningPointYear === 'number' && Number.isFinite(raw.lastTurningPointYear)
        ? Math.floor(raw.lastTurningPointYear)
        : null,
    resolvedTurningPointKinds: Array.from(new Set(resolvedKinds)),
    resolvedCount:
      typeof raw.resolvedCount === 'number' && Number.isFinite(raw.resolvedCount)
        ? Math.max(0, Math.floor(raw.resolvedCount))
        : resolvedKinds.length,
    lastResolvedSummary:
      typeof raw.lastResolvedSummary === 'string' ? raw.lastResolvedSummary.slice(0, 240) : null,
  };
}

export function sanitizePendingTurningPoint(
  raw: Partial<DramaticTurningPointRecord> | null | undefined
): DramaticTurningPointRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.kind !== 'string' || !VALID_KINDS.has(raw.kind as DramaticTurningPointKind)) {
    return null;
  }
  if (typeof raw.title !== 'string' || !raw.title) return null;
  if (!Array.isArray(raw.choices) || raw.choices.length < 2) return null;
  const choices: TurningPointChoice[] = raw.choices
    .filter(
      (c): c is TurningPointChoice =>
        Boolean(c) &&
        typeof c.id === 'string' &&
        typeof c.label === 'string' &&
        typeof c.description === 'string'
    )
    .map((c) => ({
      id: c.id,
      label: c.label,
      stance: typeof c.stance === 'string' ? c.stance : 'Decide',
      description: c.description,
      consequenceHint: typeof c.consequenceHint === 'string' ? c.consequenceHint : '',
      tone:
        c.tone === 'bold' ||
        c.tone === 'measured' ||
        c.tone === 'ruthless' ||
        c.tone === 'light' ||
        c.tone === 'dark'
          ? c.tone
          : 'measured',
    }));
  if (choices.length < 2) return null;
  return {
    id: raw.id,
    kind: raw.kind as DramaticTurningPointKind,
    triggeredYear: typeof raw.triggeredYear === 'number' ? raw.triggeredYear : 0,
    triggeredAge: typeof raw.triggeredAge === 'number' ? raw.triggeredAge : 18,
    eyebrow: typeof raw.eyebrow === 'string' ? raw.eyebrow : 'MAJOR TURNING POINT',
    title: raw.title,
    stakesLine: typeof raw.stakesLine === 'string' ? raw.stakesLine : 'A decisive year arrives.',
    narrative: typeof raw.narrative === 'string' ? raw.narrative : '',
    sceneKey: raw.kind as DramaticTurningPointKind,
    accentColor: typeof raw.accentColor === 'string' ? raw.accentColor : '#D98A2B',
    subjectName: typeof raw.subjectName === 'string' ? raw.subjectName : undefined,
    subjectId: typeof raw.subjectId === 'string' ? raw.subjectId : undefined,
    choices,
  };
}

/**
 * Classify how dramatic an incoming event is so major turning points can
 * claim center-stage spotlight focus without competing with side panels.
 */
export function classifyEventDramaLevel(
  event: EventData | null | undefined,
  state?: CharacterState | null
): EventDramaLevel {
  if (!event) return 'standard';
  const id = event.id.toLowerCase();
  const cat = (event.category ?? '').toLowerCase();
  const title = (event.title ?? '').toLowerCase();

  if (
    id.includes('turning_point') ||
    id.includes('divergence') ||
    id.includes('nemesis') ||
    id.includes('betrayal') ||
    id.includes('takeover') ||
    id.includes('trial') ||
    id.includes('crisis') ||
    id.includes('order_66') ||
    id.includes('inquisitor') ||
    cat === 'galactic' ||
    cat === 'crisis' ||
    (cat === 'force' && (state?.forceLevel ?? 0) >= 20) ||
    /\b(war|siege|betrayal|takeover|coup|trial|assassination|purge|invasion|ambush)\b/.test(title)
  ) {
    return 'crucible';
  }
  if (cat === 'faction' || cat === 'conflict' || cat === 'career' || cat === 'underworld') {
    return 'major';
  }
  return 'standard';
}

export function isDramaticFocusActive(params: {
  state: CharacterState | null;
  pendingEvent?: EventData | null;
  hasPendingTransition?: boolean;
  hasPendingSurpriseBattle?: boolean;
}): boolean {
  const { state, pendingEvent, hasPendingTransition, hasPendingSurpriseBattle } = params;
  if (!state || !state.alive) return false;
  if (state.pendingTurningPoint) return true;
  if (hasPendingTransition || state.pendingTransitionId) return true;
  if (hasPendingSurpriseBattle) return true;
  if (pendingEvent && classifyEventDramaLevel(pendingEvent, state) === 'crucible') {
    return true;
  }
  return false;
}

function findLongtimeFriendForBetrayal(state: CharacterState): RelationshipRecord | null {
  const kinRoles = new Set(['parent', 'mother', 'father', 'child', 'son', 'daughter', 'sibling', 'brother', 'sister']);
  const candidates = (state.relationships ?? []).filter((r) => {
    if (!r || r.alive === false) return false;
    const roleLower = (r.role ?? '').toLowerCase();
    if (kinRoles.has(roleLower)) return false;
    return (r.affinity ?? 0) >= 45;
  });
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (b.affinity ?? 0) - (a.affinity ?? 0));
  return candidates[0] ?? null;
}

function hasCorporateTarget(state: CharacterState, catalog?:GameCatalog): { name: string; valuation: number } | null {
  if (state.businessEmpire) {
    const val = catalog?computeBusinessEmpireSnapshot(state,catalog).valuation:Math.max(0,state.businessEmpire.peakValuation||0);
    return { name: state.businessEmpire.companyName, valuation: val };
  }
  return null;
}

function canFaceTakeover(s: CharacterState,c: GameCatalog): boolean {
  const job = getJobById(c,s.currentJobId);
  return Boolean(s.alive && !s.prison && !s.retirement && s.sandboxRules?.challenge == null && s.age>=20 &&
    s.businessEmpire?.isPublic && s.businessEmpire.founderEquityPct>1 && job?.era.includes(s.eraId) &&
    getBusinessTierFromJobId(job?.id)>=4 && hasCorporateTarget(s));
}

function isHomeworldWarEligible(state: CharacterState, catalog: GameCatalog): boolean {
  if (state.age < 16) return false;
  if (WARTIME_ERA_IDS.has(state.eraId)) return true;
  if ((state.activeSieges?.length ?? 0) > 0) return true;
  if ((state.galacticState?.activeCrises?.length ?? 0) > 0) return true;
  if ((state.galacticState?.galacticStability ?? 70) <= 55) return true;
  const era = getEraById(catalog, state.eraId);
  return Boolean(era && /war|rebellion|dark|crisis|conflict|siege/i.test(`${era.name} ${era.summary}`));
}

export function buildTurningPointRecord(
  kind: DramaticTurningPointKind,
  state: CharacterState,
  catalog: GameCatalog
): DramaticTurningPointRecord {
  if (isAuthorityReview(kind)) {
    const review = buildAuthorityReview(kind,state,catalog);
    if (review) return review;
    throw new Error("No matching institution for the confidence review");
  }
  const year = state.currentYear;
  const age = state.age;
  const planet = getCurrentPlanet(state, catalog);
  const homeName = state.homeworld || planet?.name || 'your homeworld';
  const eraName = getEraById(catalog, state.eraId)?.name ?? 'the current conflict';
  const id = `tp_${kind}_${year}_${age}`;

  if (kind === 'war_homeworld') {
    return {
      id,
      kind,
      triggeredYear: year,
      triggeredAge: age,
      eyebrow: `TURNING POINT · ${formatGalacticYear(year)}`,
      title: `War Reaches ${homeName}`,
      stakesLine: `Orbital sirens over ${homeName} — the fighting of ${eraName} has arrived on your doorstep.`,
      narrative: `Drop-ships cut through the upper atmosphere above ${homeName} as defense batteries open fire across the skyline. Quiet seasons are over; what you do in the next forty-eight hours will mark your name across the sector.`,
      sceneKey: 'war_homeworld',
      accentColor: '#E05A4F',
      subjectName: homeName,
      subjectId: state.birthPlanetId ?? state.currentPlanetId,
      choices: [
        {
          id: 'defend_home',
          label: `Hold the Line on ${homeName}`,
          stance: 'Stand & Defend',
          description: `Join the local defense militia along the starport perimeter and keep the bombardment off the civilian wards.`,
          consequenceHint: '+Combat, +Faction Standing, +Homeworld Renown · High injury risk',
          tone: 'bold',
        },
        {
          id: 'evacuate_kin',
          label: 'Run Civilian & Family Corridors',
          stance: 'Protect the Living',
          description: `Charter transport skiffs and guide neighbors and loved ones safely past the blockade checkpoints.`,
          consequenceHint: '+Charisma, +Morale, +Family & Close Bonds · Costs up to 2,000 cr',
          tone: 'measured',
        },
        {
          id: 'war_profiteer',
          label: 'Control the Blockade Supply Lines',
          stance: 'Seize the Crisis',
          description: `Broker scarce tibanna, medpacs, and forged transit papers to whichever command pays in hard credits.`,
          consequenceHint: '+8,500 cr windfall · +14 Heat, -Faction Standing',
          tone: 'ruthless',
        },
      ],
    };
  }

  if (kind === 'friend_betrayal') {
    const friend = findLongtimeFriendForBetrayal(state);
    const friendName = friend?.name ?? 'Vex Calder';
    const friendRole = friend?.role ?? 'Longtime Confidant';
    return {
      id,
      kind,
      triggeredYear: year,
      triggeredAge: age,
      eyebrow: `TURNING POINT · BROKEN TRUST`,
      title: `Betrayal by ${friendName}`,
      stakesLine: `Your trusted ${friendRole.toLowerCase()} has quietly traded your private ledger and movements to rivals.`,
      narrative: `An encrypted HoloNet intercept leaves no room for doubt: ${friendName} has been feeding details of your affairs to hostile brokers for months. You meet face-to-face in an empty hangar bay before dawn.`,
      sceneKey: 'friend_betrayal',
      accentColor: '#D97706',
      subjectName: friendName,
      subjectId: friend?.id,
      choices: [
        {
          id: 'confront_break',
          label: `Expose ${friendName} & Burn the Bridge`,
          stance: 'Final Reckoning',
          description: `Broadcast the proof to mutual contacts, sever the bond permanently, and brace for open rivalry.`,
          consequenceHint: '+Combat, +Standing · Turns friend into a bitter Rival',
          tone: 'bold',
        },
        {
          id: 'forgive_bound',
          label: 'Hear Their Debt & Offer Mercy',
          stance: 'Costly Forgiveness',
          description: `Accept that syndicate pressure cornered them, clear the air, and test whether loyalty can survive a scar.`,
          consequenceHint: '+Charisma, +Morale · Preserves a strained bond',
          tone: 'light',
        },
        {
          id: 'counter_trap',
          label: 'Feed False Coordinates & Profit',
          stance: 'Cold Counterplay',
          description: `Say nothing until the rival ambush springs on an empty decoy — then confiscate their escrow.`,
          consequenceHint: '+Intellect, +5,000 cr · +8 Heat, turns friend into Rival',
          tone: 'ruthless',
        },
      ],
    };
  }

  if (kind === 'hostile_takeover') {
    const corp = hasCorporateTarget(state,catalog) ?? { name: 'Your Enterprise', valuation: 60_000 };
    const firm=state.businessEmpire;
    const defenseCost=Math.min(25000,Math.max(1000,Math.round(corp.valuation*.03)));
    const raidCost=12000;
    const vacantStaff=Math.max(0,getBusinessStageMeta(getBusinessTierFromJobId(state.currentJobId)||firm?.peakTier||1).maxStaff-(firm?.staffCount??0));
    const newStaff=Math.min(25,vacantStaff);
    const stockSale=Math.min(14,Math.max(0,(firm?.founderEquityPct??0)-1));
    const payout=Math.max(0,Math.min(85000,Math.round(corp.valuation*stockSale/100*.85)));

    return {
      id,
      kind,
      triggeredYear: year,
      triggeredAge: age,
      eyebrow: `TURNING POINT · BOARDROOM SIEGE`,
      title: `Hostile Takeover of ${corp.name}`,
      stakesLine: `A Core Worlds syndicate has quietly amassed a predatory stake and called an emergency buyout vote.`,
      narrative: `Before the Coruscant markets open, a rival consortium freezes your credit lines and tables a hostile tender offer for ${corp.name}. Your board is split and waiting for your countermove before the closing bell.`,
      sceneKey: 'hostile_takeover',
      accentColor: '#38BDF8',
      subjectName: corp.name,
      subjectId: firm?companyAuthorityKey(firm):undefined,
      choices: [
        ...(firm&&state.credits>=defenseCost?[{
          id: 'poison_pill',
          label: 'Trigger the Poison Pill Defense',
          stance: 'Defend Control',
          description: `Deploy liquid reserves to dilute the raiders, lock down founder voting shares, and rally loyal managers.`,
          consequenceHint: 'Protects Equity, +Valuation Multiplier, +Intellect · −'+defenseCost.toLocaleString()+' cr',
          tone: 'measured' as const,
        }]:[]),
        ...(firm&&state.credits>=raidCost&&newStaff>0?[{
          id: 'counter_acquire',
          label: 'Launch a Counter-Raid on the Raider',
          stance: 'Pac-Man Counterplay',
          description: `Leverage aggressive financing to buy out their regional logistics arm while they are overextended.`,
          consequenceHint: '+'+newStaff+' staff · −'+raidCost.toLocaleString()+' cr · +6 Heat, +Charisma, +Morale',
          tone: 'bold' as const,
        }]:[]),
        ...(stockSale>0?[{
          id: 'golden_parachute',
          label: 'Sell founder shares',
          stance: 'Lock In Cash',
          description: 'Accept a discounted offer for existing shares rather than risk cash reserves.',
          consequenceHint: '+'+payout.toLocaleString()+' cr; founder equity −'+stockSale+' percentage points.',
          tone: 'ruthless' as const,
        }]:[]),
        {
          id: 'decline_bid',
          label: 'Decline and weather the market reaction',
          stance: 'Keep ownership',
          description: 'Avoid spending or selling shares, but accept the market rebuke.',
          consequenceHint: 'No credit charge; valuation multiplier −0.15 and −6 morale.',
          tone: 'measured',
        },
      ],
    };
  }

  // force_trial
  const alignmentTone =
    state.forceAlignment >= 25
      ? 'A luminous vergence pulls at your restraint'
      : state.forceAlignment <= -25
        ? 'A freezing shadow whispers through the stone'
        : 'Light and shadow collide inside an ancient nexus';
  return {
    id,
    kind: 'force_trial',
    triggeredYear: year,
    triggeredAge: age,
    eyebrow: `TURNING POINT · THE FORCE TRIAL`,
    title: 'Crucible of the Living Force',
    stakesLine: `${alignmentTone} — your next choice permanently reshapes your Force mastery and alignment.`,
    narrative: `Beneath the quiet streets of ${homeName}, the Force seals the chamber behind you and mirrors every fear, ambition, and rival you have ever carried. You cannot step out of this trial unchanged.`,
    sceneKey: 'force_trial',
    accentColor: '#8B5CF6',
    subjectName: homeName,
    choices: [
      {
        id: 'embrace_clarity',
        label: 'Release Fear & Step Into Stillness',
        stance: 'Path of Light',
        description: `Lower your guard, let the phantom strike pass through you, and anchor yourself in serene clarity.`,
        consequenceHint: '+Force Mastery, +18 Light Alignment, +Morale, +Intellect',
        tone: 'light',
      },
      {
        id: 'seize_dominion',
        label: 'Shatter the Vision & Claim Its Power',
        stance: 'Path of Passion',
        description: `Channel every wound and ambition into raw telekinetic fury until the nexus bends to your command.`,
        consequenceHint: '++Force Mastery, -22 Dark Alignment, +Combat · -6 Health',
        tone: 'dark',
      },
      {
        id: 'walk_balance',
        label: 'Hold Both Light and Shadow in Equilibrium',
        stance: 'Way of Balance',
        description: `Acknowledge both mercy and fire without kneeling to either extreme, forging an unorthodox mastery.`,
        consequenceHint: '+Force Mastery, Balanced Alignment, +Intellect, +Charisma',
        tone: 'measured',
      },
    ],
  };
}

/**
 * Called at the end of a settled year to maintain the quiet-year rhythm and
 * fire a signature center-stage turning point when narrative tension peaks.
 */
export function evaluateDramaticPacingOnAgeUp(
  previous: CharacterState,
  next: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  next = tickAuthorityAccountability(next,catalog);
  const pacing = sanitizeDramaticPacingState(next.dramaticPacing ?? previous.dramaticPacing);

  // If dead, detained, or another blocking modal already took this year, reset streak cleanly if major
  const hasOtherBlocking = Boolean(
    !next.alive ||
      next.prison ||
      next.pendingTransitionId ||
      next.pendingEventId ||
      next.pendingCareerMilestoneId ||
      next.electionState?.pendingResolution ||
      next.pendingTurningPoint
  );

  if (hasOtherBlocking) {
    const isMajorYear = Boolean(
      next.pendingTransitionId ||
        (next.pendingProceduralEvent &&
          classifyEventDramaLevel(next.pendingProceduralEvent, next) === 'crucible')
    );
    return {
      ...next,
      dramaticPacing: {
        ...pacing,
        quietYearStreak: isMajorYear ? 0 : pacing.quietYearStreak,
      },
    };
  }

  const reviewKind = pendingAuthorityReview(next,catalog);
  if (reviewKind && !next.pendingPromotionOffer && !next.worldStory?.pendingArrival && !next.frontier?.pendingTransit && !next.pendingCourtMartial && !(next.fleetCommand?.activeBattle && next.fleetCommand.activeBattle.phase <= 3) && (pacing.lastTurningPointYear == null || next.currentYear - pacing.lastTurningPointYear >= 2)) {
    return {...next,pendingTurningPoint:buildAuthorityReview(reviewKind,next,catalog),dramaticPacing:{...pacing,quietYearStreak:0,lastTurningPointYear:next.currentYear}};
  }
  const yearsSinceLast =
    pacing.lastTurningPointYear == null
      ? 99
      : next.currentYear - pacing.lastTurningPointYear;
  const nextStreak = pacing.quietYearStreak + 1;

  // Respect cooldown & let quiet years breathe before striking
  if (yearsSinceLast < TURNING_POINT_COOLDOWN_YEARS || nextStreak < 2) {
    return {
      ...next,
      dramaticPacing: {
        ...pacing,
        quietYearStreak: nextStreak,
      },
    };
  }

  // Gather eligible signature turning points, favoring kinds not yet experienced in this life
  const eligible: { kind: DramaticTurningPointKind; weight: number }[] = [];
  const seen = new Set(pacing.resolvedTurningPointKinds);

  if (isHomeworldWarEligible(next, catalog)) {
    eligible.push({ kind: 'war_homeworld', weight: seen.has('war_homeworld') ? 0.35 : 1.3 });
  }
  if (next.age >= 18 && findLongtimeFriendForBetrayal(next)) {
    eligible.push({ kind: 'friend_betrayal', weight: seen.has('friend_betrayal') ? 0.25 : 1.25 });
  }
  if (canFaceTakeover(next,catalog)) {
    eligible.push({ kind: 'hostile_takeover', weight: seen.has('hostile_takeover') ? 0.35 : 1.4 });
  }
  if (next.forceSensitive && next.age >= 14 && (next.forceLevel >= 18 || next.age >= 18)) {
    eligible.push({ kind: 'force_trial', weight: seen.has('force_trial') ? 0.3 : 1.45 });
  }

  if (eligible.length === 0) {
    return {
      ...next,
      dramaticPacing: {
        ...pacing,
        quietYearStreak: nextStreak,
      },
    };
  }

  // Controlled escalation: rare on streak 2, likely by streak 5–6, never spammy
  const frequency = next.sandboxRules?.frequency ?? 1;
  const baseChance = clamp((0.12 + (nextStreak - 2) * 0.08) * frequency, 0.05, 0.45);
  if (rng() >= baseChance) {
    return {
      ...next,
      dramaticPacing: {
        ...pacing,
        quietYearStreak: nextStreak,
      },
    };
  }

  const totalWeight = eligible.reduce((sum, item) => sum + item.weight, 0);
  let pickRoll = rng() * totalWeight;
  let chosenKind = eligible[0].kind;
  for (const item of eligible) {
    pickRoll -= item.weight;
    if (pickRoll <= 0) {
      chosenKind = item.kind;
      break;
    }
  }

  const turningPoint = buildTurningPointRecord(chosenKind, next, catalog);
  return {
    ...next,
    pendingTurningPoint: turningPoint,
    dramaticPacing: {
      ...pacing,
      quietYearStreak: 0,
      lastTurningPointYear: next.currentYear,
    },
  };
}

export function resolveTurningPointChoice(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog
): { state: CharacterState; summary: string } {
  const tp = state.pendingTurningPoint;
  if (!tp) return { state, summary: 'No active turning point.' };
  if(tp.kind==='guardian_rescue'){const result=resolveGuardianRescue(state,choiceId,catalog);if(state.alive&&!result.state.alive)recordCharacterToHallOfLegends(result.state,catalog,getLegacyScore(result.state,catalog));return result;}
  if (isAuthorityReview(tp.kind)) {
    const result = resolveAuthorityReview(state,choiceId,catalog);
    if (!result.resolved) return {state:result.state,summary:result.summary};
    const pacing = sanitizeDramaticPacingState(state.dramaticPacing);
    return {...result,state:{...result.state,dramaticPacing:{...pacing,quietYearStreak:0,lastTurningPointYear:state.currentYear,resolvedTurningPointKinds:[...new Set([...pacing.resolvedTurningPointKinds,tp.kind])],resolvedCount:pacing.resolvedCount+1,lastResolvedSummary:result.summary}}};
  }

  const choice = tp.choices.find((c) => c.id === choiceId);
  if(!choice) return {state,summary:'That choice is not available.'};
  let credits = state.credits;
  let health = state.stats.health;
  let morale = state.stats.morale;
  let intellect = state.stats.intellect;
  let combat = state.stats.combat;
  let charisma = state.stats.charisma;
  let forceLevel = state.forceLevel;
  let forceAlignment = state.forceAlignment;
  let statProgress = { ...(state.statProgress ?? {}) };
  let galacticHeat = state.galactic_heat ?? 0;
  const factionRep = { ...state.factionRep };
  let relationships = [...(state.relationships ?? [])];
  let rivals = [...(state.rivals ?? [])];
  let businessEmpire = state.businessEmpire ? { ...state.businessEmpire } : undefined;
  let summary = '';

  const applyMods = (mods: Parameters<typeof applyScaledStatMods>[1]) => {
    const res = applyScaledStatMods(
      {
        ...state,
        stats: { health, morale, intellect, combat, charisma },
        forceLevel,
        statProgress,
      },
      mods,
      0,
      { minHealth: 10 }
    );
    health = res.stats.health;
    morale = res.stats.morale;
    intellect = res.stats.intellect;
    combat = res.stats.combat;
    charisma = res.stats.charisma;
    forceLevel = res.forceLevel;
    statProgress = res.statProgress;
  };

  if (tp.kind === 'war_homeworld') {
    const home = tp.subjectName ?? state.homeworld;
    if (choice.id === 'defend_home') {
      applyMods({ combat: 4, morale: 8, health: -10 });
      const spend = Math.min(Math.max(0, credits), 1500);
      credits -= spend;
      factionRep[state.factionId] = clamp((factionRep[state.factionId] ?? 0) + 16, -100, 100);
      summary = `Stood on the perimeter of ${home}. +Combat, +16 Faction Standing, -10 Health.`;
    } else if (choice.id === 'evacuate_kin') {
      applyMods({ charisma: 4, morale: 10 });
      const spend = Math.min(Math.max(0, credits), 2000);
      credits -= spend;
      relationships = relationships.map((r) =>
        r.alive === false ? r : { ...r, affinity: clamp(r.affinity + 12, 0, 100) }
      );
      summary = `Guided civilians and loved ones safely off ${home}. +Charisma, +10 Morale, +12 Bonds.`;
    } else {
      credits += 8500;
      galacticHeat = clamp(galacticHeat + 14, 0, 100);
      factionRep[state.factionId] = clamp((factionRep[state.factionId] ?? 0) - 10, -100, 100);
      applyMods({ morale: -6 });
      summary = `Profited from the blockade over ${home}. +8,500 cr, +14 Heat, -10 Standing.`;
    }
  } else if (tp.kind === 'friend_betrayal') {
    const friendName = tp.subjectName ?? 'Former Friend';
    const targetRel = tp.subjectId
      ? relationships.find((r) => r.id === tp.subjectId)
      : relationships.find((r) => r.name === friendName);

    const addRival = (grudge: string) => {
      if (rivals.some((r) => r.name === friendName && r.status === 'active')) return;
      const newRival: RivalRecord = {
        id: `rival_tp_${state.currentYear}_${rivals.length + 1}`,
        name: friendName,
        title: 'Estranged Confidant',
        species: targetRel?.species ?? 'Human',
        factionId: state.factionId,
        kind: 'syndicate_enforcer',
        threatLevel: clamp(45 + Math.round(state.age * 0.5), 40, 88),
        bountyAmount: 0,
        status: 'active',
        spawnYear: state.currentYear,
        lastEncounterYear: state.currentYear,
        reason: grudge,
        grudgeScore: 78,
      };
      rivals = [newRival, ...rivals];
    };

    if (choice.id === 'confront_break') {
      applyMods({ combat: 3, morale: -4 });
      factionRep[state.factionId] = clamp((factionRep[state.factionId] ?? 0) + 8, -100, 100);
      if (targetRel) {
        relationships = relationships.map((r) =>
          r.id === targetRel.id
            ? { ...r, affinity: clamp(r.affinity - 65, 0, 100), role: 'Estranged Rival' }
            : r
        );
      }
      addRival(`Exposed ${friendName}'s betrayal in ${formatGalacticYear(state.currentYear)}.`);
      summary = `Exposed ${friendName} and severed ties. +Combat, +8 Standing — ${friendName} is now an active Rival.`;
    } else if (choice.id === 'forgive_bound') {
      applyMods({ charisma: 4, morale: 6 });
      if (state.forceSensitive) {
        forceAlignment = clamp(forceAlignment + 8, -100, 100);
      }
      if (targetRel) {
        relationships = relationships.map((r) =>
          r.id === targetRel.id ? { ...r, affinity: clamp(r.affinity - 18, 15, 100) } : r
        );
      }
      summary = `Granted ${friendName} a second chance under watch. +Charisma, +6 Morale.`;
    } else {
      applyMods({ intellect: 4 });
      credits += 5000;
      galacticHeat = clamp(galacticHeat + 8, 0, 100);
      if (targetRel) {
        relationships = relationships.map((r) =>
          r.id === targetRel.id
            ? { ...r, affinity: clamp(r.affinity - 45, 0, 100), role: 'Burned Asset' }
            : r
        );
      }
      addRival(`Outmaneuvered ${friendName}'s double-cross and seized their escrow.`);
      summary = `Sprung a counter-trap on ${friendName}'s backers. +Intellect, +5,000 cr, +8 Heat.`;
    }
  } else if (tp.kind === 'hostile_takeover') {
    if(!businessEmpire||!canFaceTakeover(state,catalog)||tp.triggeredYear!==state.currentYear||tp.triggeredAge!==state.age||tp.subjectId!==companyAuthorityKey(businessEmpire))return {state:{...state,pendingTurningPoint:null},summary:'That company review no longer applies.'};
    const corp = hasCorporateTarget(state,catalog)!;
    const corpName = corp.name;
    const current = buildTurningPointRecord('hostile_takeover',state,catalog);
    if(!current.choices.some(c=>c.id===choiceId))return {state,summary:'That option is no longer affordable or available.'};
    if (choice.id === 'poison_pill') {
      const defenseCost = Math.min(25000,Math.max(1000,Math.round(corp.valuation*.03)));
      credits -= defenseCost;
      applyMods({ intellect: 3, morale: 8 });
      if (businessEmpire) {
        businessEmpire = {
          ...businessEmpire,
          valuationMultiplier: Number(
            Math.min(3.5, (businessEmpire.valuationMultiplier ?? 1) + 0.18).toFixed(2)
          ),
        };
      }
      summary = `Repelled the hostile raid on ${corpName} (-${defenseCost.toLocaleString()} cr). Founder control secured & valuation strengthened.`;
    } else if (choice.id === 'counter_acquire') {
      const raidCost = 12_000;
      const staffGain=Math.max(0,Math.min(25,getBusinessStageMeta(getBusinessTierFromJobId(state.currentJobId)||businessEmpire.peakTier).maxStaff-businessEmpire.staffCount));
      credits -= raidCost;
      galacticHeat = clamp(galacticHeat + 6, 0, 100);
      applyMods({ charisma: 4, morale: 12 });
      if (businessEmpire) {
        businessEmpire = {
          ...businessEmpire,
          staffCount: businessEmpire.staffCount + staffGain,
          valuationMultiplier: Number(
            Math.min(3.5, (businessEmpire.valuationMultiplier ?? 1) + 0.24).toFixed(2)
          ),
        };
      }
      summary = `${corpName} acquired ${staffGain} staff places for ${raidCost.toLocaleString()} cr.`;
    } else if(choice.id==='decline_bid') {
      businessEmpire={...businessEmpire,valuationMultiplier:Number(Math.max(.85,(businessEmpire.valuationMultiplier??1)-.15).toFixed(2))};
      applyMods({morale:-6});
      summary='Retained ownership without spending cash; company valuation and morale fell.';
    } else {
      const stockSale=Math.min(14,Math.max(0,businessEmpire.founderEquityPct-1));
      const payout=Math.max(0,Math.min(85000,Math.round(corp.valuation*stockSale/100*.85)));
      credits += payout;
      applyMods({ morale: -4 });
      if (businessEmpire) {
        businessEmpire = {
          ...businessEmpire,
          founderEquityPct: Math.max(1, businessEmpire.founderEquityPct - stockSale),
        };
      }
      summary = `Sold ${stockSale} percentage points of founder equity in ${corpName} for +${payout.toLocaleString()} cr.`;
    }
  } else {
    // force_trial
    if (choice.id === 'embrace_clarity') {
      applyMods({ forceLevel: 7, morale: 12, intellect: 2 });
      forceAlignment = clamp(forceAlignment + 18, -100, 100);
      summary = `Passed the Force Trial in serene clarity. +Force Mastery, +18 Light Alignment, +12 Morale.`;
    } else if (choice.id === 'seize_dominion') {
      applyMods({ forceLevel: 9, combat: 3, health: -6, morale: 4 });
      forceAlignment = clamp(forceAlignment - 22, -100, 100);
      summary = `Dominated the Force Trial through raw will. ++Force Mastery, -22 Dark Alignment, +Combat.`;
    } else {
      applyMods({ forceLevel: 8, intellect: 3, charisma: 2, morale: 8 });
      if (forceAlignment > 0) forceAlignment = Math.max(0, forceAlignment - 12);
      else if (forceAlignment < 0) forceAlignment = Math.min(0, forceAlignment + 12);
      summary = `Held light and shadow in balance through the Force Trial. +Force Mastery, +Intellect, +Charisma.`;
    }
  }

  const prevPacing = sanitizeDramaticPacingState(state.dramaticPacing);
  const nextResolvedKinds = prevPacing.resolvedTurningPointKinds.includes(tp.kind)
    ? prevPacing.resolvedTurningPointKinds
    : [...prevPacing.resolvedTurningPointKinds, tp.kind];

  const chronicle = [
    {
      id: makeLogId('milestone', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone' as const,
      title: `Turning Point: ${tp.title} — ${choice.stance}`,
      body: summary,
    },
    ...state.chronicle,
  ];

  // Reference catalog subtly so signature stays aligned with other resolvers
  void catalog;

  return {
    state: {
      ...state,
      credits,
      peakCredits: Math.max(state.peakCredits, credits),
      stats: { health, morale, intellect, combat, charisma },
      statProgress,
      forceLevel,
      forceAlignment,
      galactic_heat: galacticHeat,
      factionRep,
      relationships,
      rivals,
      businessEmpire,
      pendingTurningPoint: null,
      dramaticPacing: {
        quietYearStreak: 0,
        lastTurningPointYear: state.currentYear,
        resolvedTurningPointKinds: nextResolvedKinds,
        resolvedCount: prevPacing.resolvedCount + 1,
        lastResolvedSummary: summary,
      },
      chronicle: recentChronicle(chronicle),
    },
    summary,
  };
}

/**
 * Classifies the current year's dramatic cadence so routine years stay crisp
 * and effortless (1–2 beats) while major moments stand out.
 */
export function classifyYearCadence(
  state: CharacterState,
  catalog: GameCatalog
): YearCadenceMode {
  if (
    state.pendingTurningPoint ||
    state.pendingTransitionId ||
    state.pendingCareerMilestoneId ||
    state.electionState?.pendingResolution
  ) {
    return 'turning_point';
  }
  if (state.pendingEventId) {
    const ev =
      state.pendingProceduralEvent ??
      catalog.events.find((e) => e.id === state.pendingEventId) ??
      null;
    return classifyEventDramaLevel(ev, state) === 'crucible' ? 'turning_point' : 'active';
  }
  if (
    !state.alive ||
    state.prison ||
    state.stats.health < 45 ||
    state.activeInjury ||
    state.pendingPromotionOffer ||
    (state.galactic_heat ?? 0) >= 65
  ) {
    return 'active';
  }
  return 'quiet';
}

/**
 * Returns 1–2 crisp, effortless beats for a quiet routine year so the player
 * can glide smoothly through calm cycles without reading walls of banners.
 */
export function buildQuietYearBeats(
  state: CharacterState,
  catalog: GameCatalog
): QuietYearBeat[] {
  if (!state.alive || state.prison) return [];

  const job = getJobById(catalog, state.currentJobId);
  const beats: QuietYearBeat[] = [];

  // Beat 1: Effortless Routine & Advance
  beats.push({
    id: 'quiet-routine-advance',
    kind: 'routine_advance',
    label: `Run Routine & Advance to Age ${state.age + 1}`,
    detail: job
      ? `Complete a steady year as ${job.title} and step cleanly into ${formatGalacticYear(state.currentYear + 1)}.`
      : state.age < 18
        ? `Keep up with studies and step cleanly into Age ${state.age + 1}.`
        : `Settle living expenses and step cleanly into ${formatGalacticYear(state.currentYear + 1)}.`,
    actionTarget: 'advance_routine',
  });

  // Beat 2: Single focused personal pulse (never more than 2 beats total)
  if (state.stats.health < 75) {
    beats.push({
      id: 'quiet-rest',
      kind: 'rest',
      label: 'Quick Med-Bay Checkup',
      detail: `Health is at ${state.stats.health}%. Top up before the next big turn.`,
      actionTarget: 'medbay',
    });
  } else {
    const closePerson = (state.relationships ?? [])
      .filter((r) => r.alive !== false)
      .sort((a, b) => (b.affinity ?? 0) - (a.affinity ?? 0))[0];
    if (closePerson && closePerson.affinity < 88) {
      beats.push({
        id: 'quiet-bond',
        kind: 'bond',
        label: `Check In With ${closePerson.name}`,
        detail: `${closePerson.role} · Bond ${closePerson.affinity}% — keep ties warm during calm years.`,
        actionTarget: 'people',
      });
    } else if (job) {
      beats.push({
        id: 'quiet-work',
        kind: 'work',
        label: `Focus on ${job.title}`,
        detail: `Open Career to push promotion merit or take a duty shift.`,
        actionTarget: 'career',
      });
    } else if (state.age >= 18) {
      beats.push({
        id: 'quiet-career',
        kind: 'work',
        label: 'Browse Careers',
        detail: 'Find a calling before the next galactic storm arrives.',
        actionTarget: 'career',
      });
    }
  }

  return beats.slice(0, 2);
}
