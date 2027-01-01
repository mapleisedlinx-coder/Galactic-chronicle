import { lifeDecisionBusy } from './lifeAvailability';
import { identityFor,recordPersonInteraction } from './people/personality';
import { historyFor, isParent } from './sharedLife';
import { formativeRoute } from './people/formativeModel';
import { AGE_GATES, isAgeInRange } from './ageAndRoleGates';
import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import youthDataJson from '../data/youth_adventures.json';
import { applyAttributeModPatch } from './statGrowth';
import type {
  CharacterState,
  CharacterStats,
  ChronicleEntry,
  RelationshipRecord,
  YouthFocusTrackId,
} from './types';

export type YouthStageId = 'cradle' | 'youngling' | 'padawan_crew' | 'coming_of_age';

export interface YouthStageDef {
  id: YouthStageId;
  minAge: number;
  maxAge: number;
  title: string;
  tagline: string;
  accentHex: string;
  drillTitle: string;
  drillSubtitle: string;
  drillSpeed: number;
  drillStat: keyof CharacterStats;
  drillCredits: number;
}

export interface YouthKeepsakeDef {
  id: string;
  name: string;
  icon: 'rocket' | 'heart' | 'wrench' | 'sparkles' | 'shield';
  tagline: string;
  bonusSummary: string;
  statBonus: Partial<CharacterStats>;
  creditsBonus?: number;
  forceBonus?: number;
}

export interface YouthClubDef {
  id: string;
  name: string;
  subtitle: string;
  minAge: number;
  requiresForceSensitive?: boolean;
  accentHex: string;
  annualStats: Partial<CharacterStats>;
  annualCredits: number;
  annualForce?: number;
}

export interface YouthCaperChoiceDef {
  id: string;
  label: string;
  hint: string;
  checkStat?: keyof CharacterStats;
  difficulty?: number;
  successText: string;
  failText?: string;
  statDelta: Partial<CharacterStats>;
  failStatDelta?: Partial<CharacterStats>;
  creditsDelta?: number;
  forceBonus?: number;
  treasure?: string;
  makeFriend?: boolean;
  makeCrush?: boolean;
}

export interface YouthCaperDef {
  id: string;
  minAge: number;
  maxAge: number;
  title: string;
  category: string;
  prompt: string;
  choices: YouthCaperChoiceDef[];
}

export interface YouthRiteDef {
  id: string;
  title: string;
  badge: string;
  subtitle: string;
  requiresForceSensitive?: boolean;
  accentHex: string;
  statBonus: Partial<CharacterStats>;
  creditsBonus: number;
  forceBonus?: number;
  treasure: string;
}

export type YouthDrillGameId =
  | 'reflex_pulse'
  | 'holocron_memory'
  | 'holo_targets'
  | 'datapad_slicing';

export interface YouthDrillGameDef {
  id: YouthDrillGameId;
  rotationIndex: number;
  name: string;
  shortLabel: string;
  subtitle: string;
  statFocus: keyof CharacterStats;
  accentHex: string;
  goldHalfWidthByStage?: Record<YouthStageId, number>;
  silverHalfWidthByStage?: Record<YouthStageId, number>;
  sequenceLengthByStage?: Record<YouthStageId, number>;
  stepMsByStage?: Record<YouthStageId, number>;
  durationSec?: number;
  goldHitsByStage?: Record<YouthStageId, number>;
  silverHitsByStage?: Record<YouthStageId, number>;
  dwellMsByStage?: Record<YouthStageId, number>;
  tracksByStage?: Record<YouthStageId, number>;
  timeLimitSecByStage?: Record<YouthStageId, number>;
  lockHalfWidthByStage?: Record<YouthStageId, number>;
}

interface YouthCatalogFile {
  stages: YouthStageDef[];
  keepsakes: YouthKeepsakeDef[];
  clubs: YouthClubDef[];
  capers: YouthCaperDef[];
  ritesOfPassage: YouthRiteDef[];
  drillGames?: YouthDrillGameDef[];
}

export type YouthJourneyState = NonNullable<CharacterState['youthJourney']>;

export interface YouthActionResult {
  state: CharacterState;
  success: boolean;
  headline: string;
  narrative: string;
  rewardSummary: string;
  tone: 'confirm' | 'force' | 'credits' | 'promote' | 'alert';
}

const YOUTH_CATALOG = youthDataJson as YouthCatalogFile;

export const YOUTH_STAGES: YouthStageDef[] = YOUTH_CATALOG.stages;
export const YOUTH_KEEPSAKES: YouthKeepsakeDef[] = YOUTH_CATALOG.keepsakes;
export const YOUTH_CLUBS: YouthClubDef[] = YOUTH_CATALOG.clubs;
export const YOUTH_CAPERS: YouthCaperDef[] = YOUTH_CATALOG.capers;
export const YOUTH_RITES: YouthRiteDef[] = YOUTH_CATALOG.ritesOfPassage;
export const YOUTH_DRILL_GAMES: YouthDrillGameDef[] = YOUTH_CATALOG.drillGames ?? [];

const FRIEND_NAMES = [
  'Bex Tano',
  'Milo Vane',
  'Sora Kestrel',
  'Dax Ordo',
  'Lira Senn',
  'Renn Solis',
  'Kira Valen',
  'Tovin Marek',
];
const FRIEND_SPECIES = ['Human', "Twi'lek", 'Togruta', 'Rodian', 'Zabrak', 'Mirialan', 'Chiss'];

function formatStatRewards(
  delta: Partial<CharacterStats>,
  creditsDelta = 0,
  forceBonus = 0,
  extraTags: string[] = []
): string {
  const parts: string[] = [];
  if (delta.health) parts.push(`${delta.health > 0 ? '+' : ''}${delta.health} Health`);
  if (delta.morale) parts.push(`${delta.morale > 0 ? '+' : ''}${delta.morale} Morale`);
  if (delta.intellect) parts.push(`${delta.intellect > 0 ? '+' : ''}${delta.intellect} Intellect`);
  if (delta.combat) parts.push(`${delta.combat > 0 ? '+' : ''}${delta.combat} Combat`);
  if (delta.charisma) parts.push(`${delta.charisma > 0 ? '+' : ''}${delta.charisma} Charisma`);
  if (forceBonus > 0) parts.push(`+${forceBonus} Force`);
  if (creditsDelta > 0) parts.push(`+${creditsDelta.toLocaleString()} cr`);
  for (const tag of extraTags) {
    if (tag) parts.push(tag);
  }
  return parts.join(' · ') || 'Memory forged';
}

function prependLog(
  state: CharacterState,
  title: string,
  body: string,
  type: ChronicleEntry['type'] = 'life'
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: `youth_${state.age}_${state.currentYear}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return prependChronicle(entry, state.chronicle ?? []);
}

export interface YouthFocusTrackDef {
  id: YouthFocusTrackId;
  label: string;
  subtitle: string;
  statDelta: Partial<CharacterStats>;
  creditsDelta: number;
  forceDelta: number;
  requiresForceSensitive?: boolean;
}

export const YOUTH_FOCUS_TRACKS: YouthFocusTrackDef[] = [
  {
    id: 'scholarly',
    label: 'Scholarly',
    subtitle: 'Tutoring, holocron archives & astrogation studies (+2 INT, +1 MOR/yr)',
    statDelta: { intellect: 2, morale: 1 },
    creditsDelta: 0,
    forceDelta: 0,
  },
  {
    id: 'scrappy',
    label: 'Scrappy',
    subtitle: 'Sparring yards, swoop drills & physical grit (+2 CMB, +1 HP/yr)',
    statDelta: { combat: 2, health: 1 },
    creditsDelta: 60,
    forceDelta: 0,
  },
  {
    id: 'force_attuned',
    label: 'Force Attuned',
    subtitle: 'Quiet breathwork, reflex spheres & kyber attunement (+2 Force, +1 INT, +1 MOR/yr)',
    statDelta: { intellect: 1, morale: 1 },
    creditsDelta: 0,
    forceDelta: 2,
    requiresForceSensitive: true,
  },
  {
    id: 'streetwise',
    label: 'Streetwise',
    subtitle: 'Dockyard errands, droid tinkering & pocket savings (+150 cr, +1 INT, +1 CHR/yr)',
    statDelta: { intellect: 1, charisma: 1 },
    creditsDelta: 150,
    forceDelta: 0,
  },
  {
    id: 'social',
    label: 'Social',
    subtitle: 'Crew friendships, holo-drama skits & envoy poise (+2 CHR, +2 MOR/yr)',
    statDelta: { charisma: 2, morale: 2 },
    creditsDelta: 40,
    forceDelta: 0,
  },
];

export function ensureYouthJourneyState(state: CharacterState): YouthJourneyState {
  const existing = state.youthJourney;
  const validAge=(v:unknown):v is number=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<=Math.min(state.age,AGE_GATES.YOUTH_JOURNEY_MAX);
  const validYear=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)<=state.currentYear;
  const tier=(v:unknown):YouthDrillTier=>['none','standard','silver','gold'].includes(v as string)?v as YouthDrillTier:'none';
  const knownClub=YOUTH_CLUBS.find(c=>c.id===existing?.clubId&&state.age>=c.minAge&&(!c.requiresForceSensitive||state.forceSensitive));
  const knownRite=state.age>=15?YOUTH_RITES.find(r=>r.id===existing?.riteCompletedId&&(!r.requiresForceSensitive||state.forceSensitive)):undefined;
  const knownFocus=YOUTH_FOCUS_TRACKS.find(t=>t.id===existing?.focusTrackId&&(!t.requiresForceSensitive||state.forceSensitive));
  const knownKeep=YOUTH_KEEPSAKES.find(k=>k.id===existing?.firstKeepsakeId);
  const played=validAge(existing?.drillPlayedAge)?existing!.drillPlayedAge:null;
  const explicitDrill=existing?.lastDrillGameId;
  const knownDrill=YOUTH_DRILL_GAMES.some(d=>d.id===explicitDrill);
  const validDrill=explicitDrill==null||knownDrill;
  const best=validDrill?tier(existing?.drillBestTier):'none';
  const wins=best==='gold'&&played!=null&&Number.isFinite(existing?.drillWins)?Math.min(played+1,Math.max(0,Math.floor(existing!.drillWins))):0;
  const completed=Array.isArray(existing?.completedCaperIds)?[...new Set(existing!.completedCaperIds.filter(id=>YOUTH_CAPERS.some(c=>c.id===id&&state.age>=c.minAge)))]:[];
  const grad=existing?.youthGraduation;
  const graduation=grad&&state.age>=16&&grad.graduatedAge===16&&validYear(grad.graduatedYear)&&typeof grad.honorsTitle==='string'&&typeof grad.summary==='string'&&Number.isFinite(grad.meritHeadStart)&&Number.isFinite(grad.bonusCredits)?
    {...grad,honorsTitle:grad.honorsTitle.slice(0,200),summary:grad.summary.slice(0,800),meritHeadStart:Math.min(25,Math.max(0,Math.round(grad.meritHeadStart))),bonusCredits:Math.min(4800,Math.max(0,Math.round(grad.bonusCredits)))}:null;
  return {
    firstKeepsakeId:knownKeep?.id??null,
    clubId:knownClub?.id??null,
    clubJoinedYear:knownClub&&validYear(existing?.clubJoinedYear)?existing!.clubJoinedYear:undefined,
    focusTrackId:knownFocus?.id??(state.forceSensitive?'force_attuned':'scholarly'),
    treasures:Array.isArray(existing?.treasures)?[...new Set(existing!.treasures.filter(v=>typeof v==='string'&&v.length>0).map(v=>v.slice(0,200)))].slice(0,100):[],
    completedCaperIds:completed,
    caperPlayedAge:validAge(existing?.caperPlayedAge)?existing!.caperPlayedAge:null,
    drillPlayedAge:validDrill?played:null,
    drillBestTier:best,
    drillYearTier:validDrill&&played===state.age?tier(existing?.drillYearTier??best):'none',
    lastDrillGameId:knownDrill?explicitDrill:null,
    drillWins:wins,
    riteCompletedId:knownRite?.id??null,
    riteBadgeTitle:knownRite?.badge??null,
    youthGraduation:graduation,
  };
}

function youthActionLock(state: CharacterState): YouthActionResult | undefined {
  if (!lifeDecisionBusy(state) && isAgeInRange(state.age, 0, AGE_GATES.YOUTH_JOURNEY_MAX)) return;
  return { state, success:false, headline:'Youth action unavailable',
    narrative:`Youth journey actions apply at Ages 0–${AGE_GATES.YOUTH_JOURNEY_MAX} while alive, free and with no blocking decision.`,
    rewardSummary:'', tone:'alert' };
}

export function setYouthFocusTrack(
  state: CharacterState,
  focusId: YouthFocusTrackId
): YouthActionResult {
  const ageLock = youthActionLock(state);
  if (ageLock) return ageLock;
  const track = YOUTH_FOCUS_TRACKS.find((t) => t.id === focusId);
  if (!track) {
    return {
      state,
      success: false,
      headline: 'Focus Unavailable',
      narrative: 'Unknown youth focus track.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (track.requiresForceSensitive && !state.forceSensitive) {
    return {
      state,
      success: false,
      headline: 'Force Sensitivity Required',
      narrative: 'Force Attuned focus requires innate Force sensitivity.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  const journey = ensureYouthJourneyState(state);
  return {
    state: {
      ...state,
      youthJourney: {
        ...journey,
        focusTrackId: focusId,
      },
    },
    success: true,
    headline: `${state.age<=5?'Caregiver-led focus':'Yearly Focus'}: ${track.label}`,
    narrative: state.age<=5?'The household guides age-appropriate play and learning. '+track.subtitle:track.subtitle,
    rewardSummary: track.subtitle,
    tone: track.requiresForceSensitive ? 'force' : 'confirm',
  };
}

export function applyAnnualYouthFocusGrowth(
  state: CharacterState,
  nextAge: number
): CharacterState {
  if (!state.alive || nextAge > 16) return state;
  const journey = ensureYouthJourneyState(state);
  const focusId = journey.focusTrackId ?? (state.forceSensitive ? 'force_attuned' : 'scholarly');
  const track = YOUTH_FOCUS_TRACKS.find((t) => t.id === focusId) ?? YOUTH_FOCUS_TRACKS[0];
  const forceDelta = state.forceSensitive ? track.forceDelta : 0;
  const patch = applyAttributeModPatch(state, {
    ...track.statDelta,
    forceLevel: forceDelta,
  });
  return {
    ...state,
    ...patch,
    credits: state.credits + track.creditsDelta,
    youthJourney: journey,
  };
}

export type YouthDrillTier = 'none' | 'standard' | 'silver' | 'gold';

export function getYouthDrillYearTier(state: CharacterState): YouthDrillTier {
  const journey = ensureYouthJourneyState(state);
  if (journey.drillPlayedAge !== state.age) return 'none';
  return journey.drillYearTier ?? journey.drillBestTier ?? 'none';
}

/**
 * Deterministically rotates through all 4 yearly youth drills so every consecutive
 * age presents a completely different skill challenge.
 */
export function getYearlyYouthDrill(age: number): YouthDrillGameDef {
  const pool = YOUTH_DRILL_GAMES;
  const idx = ((Math.floor(Math.max(0, age)) % pool.length) + pool.length) % pool.length;
  return pool[idx] ?? pool[0];
}

export function getYouthDrillById(id: YouthDrillGameId): YouthDrillGameDef {
  return YOUTH_DRILL_GAMES.find((g) => g.id === id) ?? YOUTH_DRILL_GAMES[0];
}

export function getReflexDrillZones(stageId: YouthStageId): {
  goldHalfWidth: number;
  silverHalfWidth: number;
} {
  const reflexDef = getYouthDrillById('reflex_pulse');
  const goldHalfWidth = reflexDef.goldHalfWidthByStage?.[stageId] ?? 0.062;
  const silverHalfWidth = reflexDef.silverHalfWidthByStage?.[stageId] ?? 0.142;
  return { goldHalfWidth, silverHalfWidth };
}

export function evaluateMemoryDrillTier(mistakes: number, completed: boolean): 'gold' | 'silver' | 'standard' {
  if (!completed) return 'standard';
  if (mistakes <= 0) return 'gold';
  if (mistakes === 1) return 'silver';
  return 'standard';
}

export function evaluateTargetVolleyTier(
  hits: number,
  decoyHits: number,
  stageId: YouthStageId
): 'gold' | 'silver' | 'standard' {
  const def = getYouthDrillById('holo_targets');
  const goldReq = def.goldHitsByStage?.[stageId] ?? 8;
  const silverReq = def.silverHitsByStage?.[stageId] ?? 6;
  const netScore = hits - decoyHits * 2;
  if (netScore >= goldReq && decoyHits === 0) return 'gold';
  if (netScore >= silverReq) return 'silver';
  return 'standard';
}

export type VolleyCellKind = 'empty' | 'target' | 'decoy';

export const VOLLEY_MINE_GRACE_MS = 180;

/**
 * Generates the next 3x3 Holo-Target Volley wave while preventing unfair
 * bait-and-switch mines on the cell that was just a target or just tapped.
 */
export function generateVolleyWave(
  age: number,
  prevTargetIdx: number | null = null,
  lastTappedIdx: number | null = null,
  rng: RngFn = Math.random
): VolleyCellKind[] {
  const next: VolleyCellKind[] = Array(9).fill('empty');

  const targetCandidates: number[] = [];
  for (let i = 0; i < 9; i += 1) {
    if (i !== prevTargetIdx && i !== lastTappedIdx) {
      targetCandidates.push(i);
    }
  }
  const targetPool = targetCandidates.length > 0 ? targetCandidates : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const targetIdx = targetPool[Math.floor(rng() * targetPool.length)] ?? targetPool[0];
  next[targetIdx] = 'target';

  const decoyCount = age >= 8 ? 2 : 1;
  const decoyCandidates: number[] = [];
  for (let i = 0; i < 9; i += 1) {
    if (next[i] === 'empty' && i !== prevTargetIdx && i !== lastTappedIdx) {
      decoyCandidates.push(i);
    }
  }
  for (let d = 0; d < decoyCount && decoyCandidates.length > 0; d += 1) {
    const pickPos = Math.floor(rng() * decoyCandidates.length);
    const decoyIdx = decoyCandidates.splice(pickPos, 1)[0];
    if (decoyIdx !== undefined) {
      next[decoyIdx] = 'decoy';
    }
  }

  return next;
}

/**
 * Computes smooth, skill-based sweep speed for Reflex Pulse without
 * an unfair acceleration spike directly inside the narrow center Gold gate.
 */
export function getReflexPulseSpeed(
  stageDrillSpeed: number,
  roundIndex: number,
  reduceMotion: boolean
): number {
  const base = Math.max(0.4, stageDrillSpeed) * 0.58;
  const roundMultiplier = 1 + Math.max(0, roundIndex) * 0.08;
  return base * roundMultiplier * (reduceMotion ? 0.62 : 1);
}

/**
 * Starts every Datapad Slicing track cleanly at an alternating outer edge
 * so no cipher ever begins pre-positioned inside the center lock band.
 */
export function getSlicingTrackStart(trackIndex: number): { pos: number; dir: 1 | -1 } {
  return trackIndex % 2 === 0 ? { pos: 0.1, dir: 1 } : { pos: 0.9, dir: -1 };
}

export function getSlicingTrackSpeed(trackIndex: number, reduceMotion: boolean): number {
  const base = 0.74 + Math.max(0, trackIndex) * 0.12;
  return base * (reduceMotion ? 0.62 : 1);
}

export function evaluateSlicingDrillTier(
  perfectLocks: number,
  totalTracks: number,
  timedOut: boolean
): 'gold' | 'silver' | 'standard' {
  if (timedOut) {
    return perfectLocks >= Math.max(2, totalTracks - 1) ? 'silver' : 'standard';
  }
  if (perfectLocks >= totalTracks) return 'gold';
  if (perfectLocks >= Math.max(2, totalTracks - 1)) return 'silver';
  return 'standard';
}

export function getYouthStageForAge(age: number): YouthStageDef {
  const clamped = Math.max(0, Math.min(16, Math.floor(age)));
  return (
    YOUTH_STAGES.find((s) => clamped >= s.minAge && clamped <= s.maxAge) ??
    YOUTH_STAGES[YOUTH_STAGES.length - 1]
  );
}

export function getYouthClubById(clubId: string | null | undefined): YouthClubDef | undefined {
  if (!clubId) return undefined;
  return YOUTH_CLUBS.find((c) => c.id === clubId);
}

/** An actual available local adult, never an invented caregiver. */
export function getYouthCaregiver(state: CharacterState): RelationshipRecord | undefined {
  return state.relationships.filter(r=>r.alive!==false&&!r.detained&&!r.isChild&&(r.age??0)>=18&&!!state.currentPlanetId&&r.currentPlanetId===state.currentPlanetId&&(isParent(r)||/guardian|mentor/i.test(r.role))&&!historyFor(state,r).estranged&&state.relationships.filter(x=>x.id===r.id).length===1&&state.relationships.filter(x=>identityFor(x).key===identityFor(r).key).length===1)
    .sort((a,b)=>b.affinity-a.affinity||a.id.localeCompare(b.id))[0];
}
/** Shared availability for actual drill controls, routine and notification. */
export function youthDrillAvailable(state: CharacterState): boolean {
  return !lifeDecisionBusy(state) && isAgeInRange(state.age,0,AGE_GATES.YOUTH_JOURNEY_MAX) && (state.age>5 || !!getYouthCaregiver(state));
}
export function youthDrillReady(state: CharacterState): boolean {
  return youthDrillAvailable(state) && ensureYouthJourneyState(state).drillPlayedAge!==state.age;
}
export function youthActivityReadiness(state: CharacterState) {
  const j=ensureYouthJourneyState(state),available=!youthActionLock(state);
  return {keepsake:available&&!j.firstKeepsakeId&&YOUTH_KEEPSAKES.length>0,
    drill:youthDrillReady(state),
    caper:available&&j.caperPlayedAge!==state.age&&getAvailableCapersForState(state).length>0,
    rite:available&&state.age>=15&&state.age<=16&&!j.riteCompletedId&&YOUTH_RITES.some(r=>!r.requiresForceSensitive||state.forceSensitive),
    club:available&&state.age>=6&&!j.clubId&&j.clubJoinedYear!==state.currentYear&&YOUTH_CLUBS.some(c=>state.age>=c.minAge&&(!c.requiresForceSensitive||state.forceSensitive))};
}
export function getAvailableCapersForState(state: CharacterState): YouthCaperDef[] {
  if(youthActionLock(state))return [];
  const journey = ensureYouthJourneyState(state);
  const completed = new Set(journey.completedCaperIds);
  const quietOnly=state.age<=5&&!getYouthCaregiver(state);
  // Young children without an available caregiver still have one safe,
  // age-appropriate optional activity without fictional supervision.
  const stagePool = YOUTH_CAPERS.filter((c) => state.age >= c.minAge && state.age <= c.maxAge && (quietOnly?c.id==='cradle_quiet_play':c.id!=='cradle_quiet_play'));
  const fresh = stagePool.filter((c) => !completed.has(c.id));
  const pool = fresh.length > 0 ? fresh : stagePool;
  // Deterministic 2-caper daily spread per age so choices feel fresh each year
  if (pool.length <= 2) return pool;
  const seed = Math.abs((state.age * 7 + (state.currentYear || 0) + state.name.length * 3) % pool.length);
  const first = pool[seed % pool.length];
  const second = pool[(seed + 1) % pool.length];
  return first.id === second.id ? [first] : [first, second];
}

export function selectYouthFirstKeepsake(
  state: CharacterState,
  keepsakeId: string
): YouthActionResult {
  const ageLock = youthActionLock(state);
  if (ageLock) return ageLock;
  const journey = ensureYouthJourneyState(state);
  const item = YOUTH_KEEPSAKES.find((k) => k.id === keepsakeId);
  if (!item) {
    return {
      state,
      success: false,
      headline: 'Keepsake Not Found',
      narrative: 'That childhood keepsake is unavailable.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (journey.firstKeepsakeId) {
    return {
      state,
      success: false,
      headline: 'First Keepsake Already Chosen',
      narrative: 'You already chose your cherished childhood keepsake.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  const creditsDelta = item.creditsBonus ?? 0;
  const forceBonus = state.forceSensitive ? (item.forceBonus ?? 0) : 0;
  const keepsakePatch = applyAttributeModPatch(state, {
    ...item.statBonus,
    forceLevel: forceBonus,
  });
  const treasures = journey.treasures.includes(item.name)
    ? journey.treasures
    : [...journey.treasures, item.name];

  const nextState: CharacterState = {
    ...state,
    ...keepsakePatch,
    credits: state.credits + creditsDelta,
    youthJourney: {
      ...journey,
      firstKeepsakeId: item.id,
      treasures,
    },
    chronicle: prependLog(
      state,
      `Childhood Keepsake: ${item.name}`,
      `${item.tagline} You tuck it into your satchel—a talisman that stays with you into adulthood.`,
      'milestone'
    ),
  };

  return {
    state: nextState,
    success: true,
    headline: `Kept: ${item.name}`,
    narrative: item.tagline,
    rewardSummary: formatStatRewards(item.statBonus, creditsDelta, forceBonus, ['Saved in Satchel']),
    tone: forceBonus > 0 ? 'force' : 'confirm',
  };
}

export function joinYouthClub(state: CharacterState, clubId: string): YouthActionResult {
  const ageLock = youthActionLock(state);
  if (ageLock) return ageLock;
  const journey = ensureYouthJourneyState(state);
  const club = YOUTH_CLUBS.find((c) => c.id === clubId);
  if (!club) {
    return {
      state,
      success: false,
      headline: 'Club Not Found',
      narrative: 'That youth crew is unavailable.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (state.age < club.minAge) {
    return {
      state,
      success: false,
      headline: `Unlocks at Age ${club.minAge}`,
      narrative: `Wait until age ${club.minAge} to join ${club.name}.`,
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (club.requiresForceSensitive && !state.forceSensitive) {
    return {
      state,
      success: false,
      headline: 'Force Sensitivity Required',
      narrative: 'Only Force-sensitive younglings are invited to this circle.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  if(journey.clubId===club.id||journey.clubJoinedYear===state.currentYear)return {state,success:false,headline:'Youth crew already chosen',narrative:'You already made a club choice this year; a repeated tap or switch has no reward.',rewardSummary:'',tone:'alert'};
  const clubPatch = applyAttributeModPatch(state, { morale: 3 });
  const nextState: CharacterState = {
    ...state,
    ...clubPatch,
    youthJourney: {
      ...journey,
      clubId: club.id,clubJoinedYear:state.currentYear,
    },
    chronicle: prependLog(
      state,
      `Joined Youth Crew: ${club.name}`,
      `${club.subtitle}. You now earn annual crew growth and pocket credits while growing up!`,
      'life'
    ),
  };

  return {
    state: nextState,
    success: true,
    headline: `Joined ${club.name}`,
    narrative: club.subtitle,
    rewardSummary: formatStatRewards(club.annualStats, club.annualCredits, club.annualForce ?? 0, [
      'Annual Crew Bonus',
    ]),
    tone: 'promote',
  };
}

function buildYouthPeerRelationship(
  state: CharacterState,
  isCrush: boolean,
  rng: RngFn
): RelationshipRecord {
  const existingNames = new Set((state.relationships ?? []).map((r) => r.name));
  const pool = FRIEND_NAMES.filter((n) => !existingNames.has(n));
  const pickList = pool.length > 0 ? pool : FRIEND_NAMES;
  const name = pickList[Math.floor(rng() * pickList.length)] ?? 'Bex Tano';
  const species = FRIEND_SPECIES[Math.floor(rng() * FRIEND_SPECIES.length)] ?? 'Human';
  const id = `youth_peer_${state.id}_${state.age}_${Math.floor(rng() * 100000)}`;
  const peer:RelationshipRecord={
    id,
    name,
    role: isCrush ? 'First Crush' : 'Childhood Best Friend',
    species,
    affinity: isCrush ? 82 : 78,
    age: state.age,alive:true,currentPlanetId:state.currentPlanetId,currentHomeworld:state.homeworld,
    youthPeerOrigin:{owner:state.id,contactId:id,year:state.currentYear,age:state.age,planetId:state.currentPlanetId},
    relationTitle: isCrush ? 'Childhood Crush' : 'Childhood Friend',
    loreBio: isCrush
      ? `Met under twilight holofilms at age ${state.age} on ${state.homeworld}.`
      : `Became inseparable partners-in-mischief at age ${state.age} on ${state.homeworld}.`,
  };
  return recordPersonInteraction(state,{...peer,personality:identityFor(peer)},'shared','You met '+peer.name+' in a childhood caper.');
}

export function resolveYouthCaperChoice(
  state: CharacterState,
  caperId: string,
  choiceId: string,
  rng: RngFn = Math.random
): YouthActionResult {
  const ageLock = youthActionLock(state);
  if (ageLock) return ageLock;
  const journey = ensureYouthJourneyState(state);
  if (journey.caperPlayedAge === state.age) {
    return {
      state,
      success: false,
      headline: 'Already Explored This Year',
      narrative: 'Age up one year to unlock your next childhood adventure!',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  const caper = getAvailableCapersForState(state).find((c) => c.id === caperId);
  const choice = caper?.choices.find((ch) => ch.id === choiceId);
  if (!caper || !choice || !isAgeInRange(state.age, caper.minAge, caper.maxAge)) {
    return {
      state,
      success: false,
      headline: 'Adventure Unavailable',
      narrative: caper ? `Available at Ages ${caper.minAge}–${caper.maxAge}.` : 'Could not resolve that childhood choice.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  let succeeded = true;
  if (choice.checkStat && typeof choice.difficulty === 'number') {
    const statVal = state.stats[choice.checkStat] ?? 20;
    const roll = statVal + Math.floor(rng() * 34);
    succeeded = roll >= choice.difficulty;
  }

  const appliedDelta = succeeded ? choice.statDelta : (choice.failStatDelta ?? { morale: 1 });
  const creditsDelta = succeeded ? (choice.creditsDelta ?? 0) : 0;
  const forceBonus = succeeded && state.forceSensitive ? (choice.forceBonus ?? 0) : 0;
  const caperPatch = applyAttributeModPatch(state, {
    ...appliedDelta,
    forceLevel: forceBonus,
  });

  const treasures = [...journey.treasures];
  const extraTags: string[] = [];
  if (succeeded && choice.treasure && !treasures.includes(choice.treasure)) {
    treasures.push(choice.treasure);
    extraTags.push(`Keepsake: ${choice.treasure}`);
  }

  let nextRelationships = state.relationships ?? [];
  let peerNote = '';
  if (succeeded && (choice.makeFriend || choice.makeCrush)) {
    const alreadyHasRole = nextRelationships.find(
      (r) => r.role === (choice.makeCrush ? 'First Crush' : 'Childhood Best Friend')&&r.alive!==false&&!r.detained&&!historyFor(state,r).estranged&&r.currentPlanetId===state.currentPlanetId
    );
    if (!alreadyHasRole) {
      const peer = buildYouthPeerRelationship(state, Boolean(choice.makeCrush), rng);
      nextRelationships = [peer, ...nextRelationships];
      extraTags.push(`${peer.role}: ${peer.name}`);
      peerNote = ` ${peer.name} (${peer.species}) is now in your Life Bonds!`;
    } else {
      nextRelationships = nextRelationships.map((r) =>
        r.id===alreadyHasRole.id
          ? recordPersonInteraction(state,{ ...r, affinity: Math.min(100, r.affinity + 12) },'shared','You spent another childhood outing together.')
          : r
      );
      extraTags.push('+12 Peer Bond');
    }
  }

  const narrative = `${succeeded ? choice.successText : (choice.failText ?? choice.successText)}${peerNote}`;
  const completedCaperIds = journey.completedCaperIds.includes(caper.id)
    ? journey.completedCaperIds
    : [...journey.completedCaperIds, caper.id];

  const nextState: CharacterState = {
    ...state,
    ...caperPatch,
    credits: state.credits + creditsDelta,
    relationships: nextRelationships,
    youthJourney: {
      ...journey,
      treasures,
      completedCaperIds,
      caperPlayedAge: state.age,
    },
    chronicle: prependLog(
      state,
      `${caper.title}${succeeded ? '' : ' (Scrappy Attempt)'}`,
      narrative,
      succeeded ? 'event' : 'life'
    ),
  };

  return {
    state: nextState,
    success: succeeded,
    headline: succeeded ? caper.title : `${caper.title} — Close Call!`,
    narrative,
    rewardSummary: formatStatRewards(appliedDelta, creditsDelta, forceBonus, extraTags),
    tone: forceBonus > 0 ? 'force' : creditsDelta > 0 ? 'credits' : succeeded ? 'confirm' : 'alert',
  };
}

function getDrillTierReward(
  tier: YouthDrillTier,
  drillCredits: number,
  forceSensitive: boolean
): { stat: number; morale: number; credits: number; force: number } {
  if (tier === 'gold') {
    return { stat: 4, morale: 5, credits: drillCredits, force: forceSensitive ? 2 : 0 };
  }
  if (tier === 'silver') {
    return { stat: 2, morale: 3, credits: Math.round(drillCredits * 0.75), force: 0 };
  }
  if (tier === 'standard') {
    return { stat: 1, morale: 1, credits: Math.round(drillCredits * 0.4), force: 0 };
  }
  return { stat: 0, morale: 0, credits: 0, force: 0 };
}

/** Maximum extra credits still payable this year, using the settlement rounding. */
export function remainingYouthDrillCredits(state: CharacterState): number {
  const { drillCredits } = getYouthStageForAge(state.age);
  const paid = getDrillTierReward(getYouthDrillYearTier(state), drillCredits, state.forceSensitive);
  return drillCredits - paid.credits;
}

export function resolveYouthDrillOutcome(
  state: CharacterState,
  drillGameId: YouthDrillGameId,
  tier: 'gold' | 'silver' | 'standard',
  detailSummary?: string
): YouthActionResult {
  const ageLock = youthActionLock(state);
  if (ageLock) return ageLock;
  if(!youthDrillAvailable(state))return {state,success:false,headline:'Drill unavailable',narrative:'A local available adult caregiver is needed for this supervised drill.',rewardSummary:'',tone:'alert'};
  if (!state.alive) {
    return {
      state,
      success: false,
      headline: 'Drill Unavailable',
      narrative: 'Character is no longer living.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  const journey = ensureYouthJourneyState(state);
  const prevYearTier = getYouthDrillYearTier(state);
  if (prevYearTier === 'gold') {
    return {
      state,
      success: false,
      headline: 'Gold Drill Completed This Year',
      narrative: 'You already aced this year’s skill drill with Gold! Age up for the next rotating drill.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  if(!['gold','silver','standard'].includes(tier)||getYearlyYouthDrill(state.age).id!==drillGameId)return {state,success:false,headline:'Drill unavailable',narrative:'Only the actual rotating drill for this year can record a result.',rewardSummary:'',tone:'alert'};
  const stage = getYouthStageForAge(state.age);
  const drillDef = getYouthDrillById(drillGameId);
  const drillLabel = drillGameId === 'reflex_pulse' ? stage.drillTitle : drillDef.name;
  const primaryStat: keyof CharacterStats =
    drillGameId === 'reflex_pulse' ? stage.drillStat : drillDef.statFocus;

  const tierRank: Record<YouthDrillTier, number> = { none: 0, standard: 1, silver: 2, gold: 3 };
  const improvedThisYear = tierRank[tier] > tierRank[prevYearTier];
  const nextYearTier: YouthDrillTier = improvedThisYear ? tier : prevYearTier;
  const nextBestTier: YouthDrillTier =
    tierRank[tier] > tierRank[journey.drillBestTier] ? tier : journey.drillBestTier;

  const prevReward = getDrillTierReward(prevYearTier, stage.drillCredits, state.forceSensitive);
  const targetReward = getDrillTierReward(nextYearTier, stage.drillCredits, state.forceSensitive);
  const statGain = Math.max(0, targetReward.stat - prevReward.stat);
  const moraleGain = Math.max(0, targetReward.morale - prevReward.morale);
  const creditsGain = Math.max(0, targetReward.credits - prevReward.credits);
  const forceBonus = Math.max(0, targetReward.force - prevReward.force);

  const delta: Partial<CharacterStats> = {};
  if (statGain > 0) delta[primaryStat] = statGain;
  if (moraleGain > 0) delta.morale = moraleGain;

  const headline =
    tier === 'gold'
      ? `GOLD PERFECT! ${drillLabel}`
      : tier === 'silver'
        ? `Sharp Run! ${drillLabel}`
        : `Practice Logged — ${drillLabel}`;

  const detailSuffix = detailSummary ? ` (${detailSummary})` : '';
  const narrative = !improvedThisYear
    ? `Close attempt${detailSuffix}. Keep pushing for Gold — your best mark this year remains ${prevYearTier.toUpperCase()}.`
    : tier === 'gold'
      ? `Flawless mastery at age ${state.age}${detailSuffix}! Everyone watching goes wild.`
      : tier === 'silver'
        ? `Strong discipline${detailSuffix}! One notch sharper will crack the Gold threshold.`
        : `Tough drill${detailSuffix}, but every attempt builds real grit — retry anytime for Gold!`;

  const nextCredits = state.credits + creditsGain;
  const drillPatch = improvedThisYear
    ? applyAttributeModPatch(state, { ...delta, forceLevel: forceBonus })
    : {};
  const nextState: CharacterState = {
    ...state,
    ...drillPatch,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    youthJourney: {
      ...journey,
      drillPlayedAge: state.age,
      drillYearTier: nextYearTier,
      drillBestTier: nextBestTier,
      lastDrillGameId: drillGameId,
      drillWins: journey.drillWins + (tier === 'gold' ? 1 : 0),
    },
    chronicle: improvedThisYear ? prependLog(state, headline, narrative, 'life') : state.chronicle,
  };

  return {
    state: nextState,
    success: true,
    headline,
    narrative,
    rewardSummary: improvedThisYear
      ? formatStatRewards(delta, creditsGain, forceBonus)
      : `Best this year: ${nextYearTier.toUpperCase()} — retry for Gold!`,
    tone: tier === 'gold' ? 'promote' : improvedThisYear ? 'confirm' : 'alert',
  };
}

export const REFLEX_PULSE_ROUNDS = 3;

export function evaluateReflexPulseAttempt(
  cursorPos: number,
  stageId: YouthStageId
): { tier: 'gold' | 'silver' | 'standard'; offsetPct: number } {
  const { goldHalfWidth, silverHalfWidth } = getReflexDrillZones(stageId);
  const clampedPos = Math.max(0, Math.min(1, Number.isFinite(cursorPos) ? cursorPos : 0.5));
  const distFromCenter = Math.abs(clampedPos - 0.5);
  const tier: 'gold' | 'silver' | 'standard' =
    distFromCenter <= goldHalfWidth ? 'gold' : distFromCenter <= silverHalfWidth ? 'silver' : 'standard';
  return {
    tier,
    offsetPct: Math.round(distFromCenter * 100),
  };
}

export function evaluateReflexPulseSeriesTier(
  positions: number[],
  stageId: YouthStageId
): {
  tier: 'gold' | 'silver' | 'standard';
  goldCount: number;
  silverOrBetterCount: number;
  avgOffsetPct: number;
} {
  if (!Array.isArray(positions) || positions.length === 0) {
    return { tier: 'standard', goldCount: 0, silverOrBetterCount: 0, avgOffsetPct: 50 };
  }
  let goldCount = 0;
  let silverOrBetterCount = 0;
  let totalOffset = 0;

  for (const pos of positions) {
    const res = evaluateReflexPulseAttempt(pos, stageId);
    if (res.tier === 'gold') {
      goldCount += 1;
      silverOrBetterCount += 1;
    } else if (res.tier === 'silver') {
      silverOrBetterCount += 1;
    }
    totalOffset += res.offsetPct;
  }

  const avgOffsetPct = Math.round(totalOffset / positions.length);
  const completeSeries = positions.length >= REFLEX_PULSE_ROUNDS;
  const tier: 'gold' | 'silver' | 'standard' =
    completeSeries && goldCount >= 2 && silverOrBetterCount >= REFLEX_PULSE_ROUNDS
      ? 'gold'
      : silverOrBetterCount >= 2 || goldCount >= 1
        ? 'silver'
        : 'standard';

  return {
    tier,
    goldCount,
    silverOrBetterCount,
    avgOffsetPct,
  };
}

export function resolveYouthReflexPulseSeries(
  state: CharacterState,
  positions: number[]
): YouthActionResult {
  const stage = getYouthStageForAge(state.age);
  const evaluation = evaluateReflexPulseSeriesTier(positions, stage.id);
  const total = Math.max(1, positions.length);
  const detail =
    evaluation.avgOffsetPct === 0
      ? `${evaluation.goldCount}/${total} gold · dead center`
      : `${evaluation.goldCount}/${total} gold · avg ${evaluation.avgOffsetPct}% off`;
  return resolveYouthDrillOutcome(state, 'reflex_pulse', evaluation.tier, detail);
}

export function resolveYouthReflexDrill(
  state: CharacterState,
  cursorPos: number
): YouthActionResult {
  const stage = getYouthStageForAge(state.age);
  const { tier, offsetPct } = evaluateReflexPulseAttempt(cursorPos, stage.id);
  return resolveYouthDrillOutcome(
    state,
    'reflex_pulse',
    tier,
    offsetPct === 0 ? 'dead center' : `${offsetPct}% off center`
  );
}

export function completeYouthRiteOfPassage(
  state: CharacterState,
  riteId: string
): YouthActionResult {
  const ageLock = youthActionLock(state);
  if (ageLock) return ageLock;
  const journey = ensureYouthJourneyState(state);
  const rite = YOUTH_RITES.find((r) => r.id === riteId);
  if (!rite) {
    return {
      state,
      success: false,
      headline: 'Rite Not Found',
      narrative: 'That Coming-of-Age Rite is unavailable.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (state.age < 15 || state.age > 16) {
    return {
      state,
      success: false,
      headline: 'Available at Ages 15–16',
      narrative: 'Your Coming-of-Age Rite of Passage unlocks at age 15.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (journey.riteCompletedId) {
    return {
      state,
      success: false,
      headline: 'Rite Already Completed',
      narrative: `You already earned your ${journey.riteBadgeTitle ?? 'Coming-of-Age'} honor!`,
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (rite.requiresForceSensitive && !state.forceSensitive) {
    return {
      state,
      success: false,
      headline: 'Force Sensitivity Required',
      narrative: 'The Kyber Gathering requires innate Force sensitivity.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  const forceBonus = state.forceSensitive ? (rite.forceBonus ?? 0) : 0;
  const treasures = journey.treasures.includes(rite.treasure)
    ? journey.treasures
    : [...journey.treasures, rite.treasure];

  const ritePatch = applyAttributeModPatch(state, {
    ...rite.statBonus,
    forceLevel: forceBonus,
  });
  const nextState: CharacterState = {
    ...state,
    ...ritePatch,
    credits: state.credits + rite.creditsBonus,
    youthJourney: {
      ...journey,
      riteCompletedId: rite.id,
      riteBadgeTitle: rite.badge,
      treasures,
    },
    chronicle: prependLog(
      state,
      `Coming-of-Age Rite: ${rite.title}`,
      `${rite.subtitle} You emerge into young adulthood bearing the permanent title "${rite.badge}" and ${rite.creditsBonus.toLocaleString()} starting credits!`,
      'milestone'
    ),
  };

  return {
    state: nextState,
    success: true,
    headline: `Rite Complete: ${rite.badge}!`,
    narrative: rite.subtitle,
    rewardSummary: formatStatRewards(rite.statBonus, rite.creditsBonus, forceBonus, [
      `Keepsake: ${rite.treasure}`,
    ]),
    tone: forceBonus > 0 ? 'force' : 'promote',
  };
}

export interface YouthPacingSummary {
  currentStage: YouthStageDef;
  nextMilestoneAge: number | null;
  nextMilestoneLabel: string;
  yearsToMilestone: number;
  yearsToAdulthood: number;
  projectedCreditsBonus: number;
  projectedMeritHeadStart: number;
  readinessPct: number;
}

export function getYouthPacingSummary(state: CharacterState): YouthPacingSummary {
  const journey = ensureYouthJourneyState(state);
  const currentStage = getYouthStageForAge(state.age);
  const milestones: Array<{ age: number; label: string }> = [
    { age: 4, label: 'Youngling Chapter' },
    { age: 8, label: 'Academy & Youth Crew' },
    { age: 13, label: 'Teen Prodigy Chapter' },
    { age: 15, label: 'Coming-of-Age Rite' },
    { age: 16, label: 'First-work eligibility' },
  ];
  const next = milestones.find((m) => m.age > state.age) ?? null;

  const hasKeepsake = Boolean(journey.firstKeepsakeId);
  const hasClub = Boolean(journey.clubId);
  const goldDrills = Math.max(0, journey.drillWins ?? 0);
  const capers = journey.completedCaperIds.length;
  const hasRite = Boolean(journey.riteCompletedId);

  const projectedCreditsBonus =
    (hasKeepsake ? 300 : 0) +
    (hasClub ? 500 : 0) +
    Math.min(2500, goldDrills * 250) +
    Math.min(900, capers * 150) +
    (hasRite ? 600 : 0);

  const projectedMeritHeadStart =
    (hasClub ? 4 : 0) +
    Math.min(12, goldDrills * 2) +
    (hasRite ? 6 : 0) +
    (capers >= 3 ? 3 : 0);

  const checklistScore =
    (hasKeepsake ? 20 : 0) +
    (hasClub ? 20 : 0) +
    Math.min(30, goldDrills * 10) +
    Math.min(15, capers * 5) +
    (hasRite ? 15 : 0);

  return {
    currentStage,
    nextMilestoneAge: next ? next.age : null,
    nextMilestoneLabel: next ? next.label : 'Age-eligible first work',
    yearsToMilestone: next ? Math.max(0, next.age - state.age) : 0,
    yearsToAdulthood: Math.max(0, 16 - state.age),
    projectedCreditsBonus,
    projectedMeritHeadStart,
    readinessPct: Math.min(100, checklistScore),
  };
}

/**
 * Transitions childhood accomplishments into concrete adult starting advantages at Age 16:
 * grants accumulated Youth Stipend credits, starting Career Merit, focus stat spark,
 * and carries childhood friend/crush peers into adult relationships & NPC memory ledger.
 */
export function graduateYouthToAdulthood(
  state: CharacterState,
  nextAge: number
): {
  state: CharacterState;
  milestoneEntry: { title: string; text: string } | null;
} {
  if (!state.alive || nextAge !== 16 || state.age!==16) {
    return { state, milestoneEntry: null };
  }
  const journey = ensureYouthJourneyState(state);
  if (journey.youthGraduation) {
    return { state, milestoneEntry: null };
  }

  const pacing = getYouthPacingSummary({ ...state, age: 15 });
  const club = getYouthClubById(journey.clubId);
  const focusId = journey.focusTrackId ?? (state.forceSensitive ? 'force_attuned' : 'scholarly');
  const focusTrack = YOUTH_FOCUS_TRACKS.find((t) => t.id === focusId) ?? YOUTH_FOCUS_TRACKS[0];

  const honorsTitle =
    journey.riteBadgeTitle ??
    (pacing.readinessPct >= 70
      ? `${focusTrack.label} Prodigy`
      : club
        ? `${club.name.split(' ')[0]} Graduate`
        : 'Galactic Coming-of-Age Graduate');

  const bonusCredits = Math.max(400, pacing.projectedCreditsBonus);
  const meritHeadStart = Math.max(3, pacing.projectedMeritHeadStart);

  const gradStatDelta: Partial<CharacterStats> = { ...focusTrack.statDelta };
  if (club?.annualStats.intellect) gradStatDelta.intellect = (gradStatDelta.intellect ?? 0) + 1;
  if (club?.annualStats.combat) gradStatDelta.combat = (gradStatDelta.combat ?? 0) + 1;
  if (club?.annualStats.charisma) gradStatDelta.charisma = (gradStatDelta.charisma ?? 0) + 1;

  const statPatch = applyAttributeModPatch(state, gradStatDelta);
  const nextCredits = state.credits + bonusCredits;

  // Age 16 is first-work eligibility, not universal adulthood or automatic romance.
  const eligiblePeer=(r:RelationshipRecord)=>r.alive!==false&&!r.detained&&!historyFor(state,r).estranged;
  const upgradedRels=state.relationships.map(rel=>{
    if(rel.role==='Childhood Best Friend'&&eligiblePeer(rel))return {...rel,role:'Lifelong Friend',relationTitle:'Childhood Ally'};
    if(rel.role==='First Crush'&&eligiblePeer(rel))return {...rel,relationTitle:'Remembered childhood crush'};
    return rel;
  });
  const peers=upgradedRels.filter(r=>eligiblePeer(r)&&(r.role==='Lifelong Friend'||r.role==='First Crush'));
  const peerForLedger=peers[0];
  const existingLedger=state.npcMemoryLedger??[];
  const newMemories=peers.flatMap(r=>{
    if(existingLedger.some(m=>m.contactId===r.id&&m.owner===state.id&&m.id.startsWith('youth_peer_ledger_')))return [];
    const source=r.youthPeerOrigin?.owner===state.id&&r.youthPeerOrigin.contactId===r.id&&r.youthPeerOrigin.age>=0&&r.youthPeerOrigin.age<=15&&r.youthPeerOrigin.year<=state.currentYear?r.youthPeerOrigin:undefined;
    return [{id:'youth_peer_ledger_'+r.id+'_'+state.currentYear,contactId:r.id,identityKey:identityFor(r).key,owner:state.id,route:formativeRoute(state),npcName:r.name,role:r.relationTitle??r.role,factionId:state.factionId,planetId:source?.planetId??r.currentPlanetId,
      kind:'alliance' as const,intensity:45,originAge:source?.age??state.age,originYear:source?.year??state.currentYear,summary:source?'Grew up together after a recorded childhood outing at age '+source.age+'. The friendship or remembered interest is not an adult commitment.':'A childhood contact remains in the current circle. Earlier meeting details are unknown.',resolved:true}];
  });
  const nextLedger=[...newMemories,...existingLedger].slice(0,36);
  const summary = `+${bonusCredits.toLocaleString()} cr stipend · +${meritHeadStart} starting Career Merit · "${honorsTitle}"${peerForLedger ? ` · Ally ${peerForLedger.name}` : ''}`;

  const nextState: CharacterState = {
    ...state,
    ...statPatch,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    promotionMerit: Math.min(100, (state.promotionMerit ?? 0) + meritHeadStart),
    relationships: upgradedRels,
    npcMemoryLedger: nextLedger,
    youthJourney: {
      ...journey,
      youthGraduation: {
        graduatedAge: nextAge,
        graduatedYear: state.currentYear,
        honorsTitle,
        meritHeadStart,
        bonusCredits,
        summary,
      },
    },
  };

  return {
    state: nextState,
    milestoneEntry: {
      title: `Youth Graduation: ${honorsTitle}`,
      text: `Your years of ${focusTrack.label.toLowerCase()} upbringing paid off (${summary}). Age-eligible first-work and training opportunities are open. Adult-only careers, relationships and authority still require their actual gates.`,
    },
  };
}

/**
 * Called by ageUpYear() during childhood (ages 1-16) to grant Youth Club annual bonuses
 * and milestone chapter unlock chronicle entries + chapter milestone allowances.
 */
export function getAnnualYouthClubProgression(
  state: CharacterState,
  nextAge: number
): {
  statDelta: Partial<CharacterStats>;
  creditsDelta: number;
  forceDelta: number;
  milestoneEntry: { title: string; text: string } | null;
} {
  const journey = ensureYouthJourneyState(state);
  const enrolled = nextAge <= AGE_GATES.YOUTH_JOURNEY_MAX ? getYouthClubById(journey.clubId) : undefined;
  const club = enrolled && nextAge >= enrolled.minAge && (!enrolled.requiresForceSensitive || state.forceSensitive) ? enrolled : undefined;
  const statDelta: Partial<CharacterStats> = club ? { ...club.annualStats } : {};
  let creditsDelta = club ? club.annualCredits : 0;
  const forceDelta = club && state.forceSensitive ? (club.annualForce ?? 0) : 0;

  let milestoneEntry: { title: string; text: string } | null = null;
  if (nextAge === 4) {
    statDelta.morale = (statDelta.morale ?? 0) + 3;
    creditsDelta += 150;
    milestoneEntry = {
      title: 'New Childhood Chapter: Youngling Years (Ages 4–7)',
      text: 'You outgrow the nursery (+150 cr pocket gift, +3 Morale)! Scrapyard adventures, training-stick spars, and childhood friendships are now open.',
    };
  } else if (nextAge === 8) {
    statDelta.intellect = (statDelta.intellect ?? 0) + 2;
    creditsDelta += 350;
    milestoneEntry = {
      title: 'New Childhood Chapter: Academy & Street Crew (Ages 8–12)',
      text: 'You earn a +350 cr academy stipend (+2 Intellect)! Junk-droid derbies, Beggar’s Canyon sims, and Youth Crews await.',
    };
  } else if (nextAge === 13) {
    statDelta.charisma = (statDelta.charisma ?? 0) + 2;
    statDelta.combat = (statDelta.combat ?? 0) + 1;
    creditsDelta += 600;
    milestoneEntry = {
      title: 'New Childhood Chapter: Teen Rebel & Prodigy (Ages 13–15)',
      text: 'Stepping into adolescence (+600 cr, +2 Charisma, +1 Combat)! Swoop sprints, first crushes, and dockside apprentice gigs await.',
    };
  } else if (nextAge === 15 && !journey.riteCompletedId) {
    creditsDelta += 400;
    milestoneEntry = {
      title: 'Coming-of-Age Rite of Passage Unlocked!',
      text: 'At age 15 (+400 cr preparation gift), open your Growing Up Hub to complete your signature Coming-of-Age Rite before stepping into adulthood at 16.',
    };
  }

  return { statDelta, creditsDelta, forceDelta, milestoneEntry };
}
