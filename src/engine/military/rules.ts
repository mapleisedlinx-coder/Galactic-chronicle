import { getSpecialistService } from '../careerCategories';
import type { RngFn } from '../enginePrimitives';
import militaryCombatJson from '../../data/military_combat.json';
import type {
  CharacterState,
  GameCatalog,
  JobData,
  MilitaryBattleStats,
  MilitaryBranchClassification,
  MilitaryCombatState,
  MilitaryCommandScale,
  MilitaryDeploymentOption,
  MilitaryEnemyIntentId,
  MilitaryKiaMemorial,
  MilitaryOrderOption,
  MilitaryOrderRole,
  MilitarySquadmateRecord,
  MilitaryTheater,
} from '../types';


/**
 * Original squad slots, shared by save hydration and live combat.
 */
export const partners = [
  { id: 'sol', name: 'Nia Sol', species: 'Human', role: 'Guard', attack: 0, defense: 6 },
  { id: 'orin', name: 'Tev Orin', species: 'Duros', role: 'Flank', attack: 6, defense: 0 },
  { id: 'renn', name: 'Ivo Renn', species: 'Zabrak', role: 'Escort', attack: 3, defense: 3 },
] as const;

export const missing = (v: MilitarySquadmateRecord) => ['captured','deserted','defected'].includes(v.status);

export type { RngFn } from '../enginePrimitives';

export const MAX_MILITARY_DEPLOYMENTS_PER_YEAR = 2;

export function computeMilitaryDefeatRepairCost(
  difficulty: MilitaryDeploymentOption['difficulty'],
  rankTier: number
): number {
  const base = difficulty === 'elite' ? 750 : difficulty === 'veteran' ? 450 : 240;
  return base + Math.max(1, rankTier) * 45;
}

export function computeMilitaryRetreatCost(rankTier: number): number {
  return 100 + Math.max(1, rankTier) * 20;
}

interface EnemyIntentDef {
  id: MilitaryEnemyIntentId;
  spaceLabel: string;
  spaceWarning: string;
  groundLabel: string;
  groundWarning: string;
  damageMult: number;
  incomingDamageMult: number;
  counteredByRole: MilitaryOrderRole;
}

interface RawOrderDef {
  id: string;
  role: MilitaryOrderRole;
  primaryStat: 'combat' | 'intellect' | 'charisma';
  countersIntent: MilitaryEnemyIntentId;
  resourceCost: number;
  resourceGain: number;
  baseDamage: number;
  selfRestore: number;
  defensePct: number;
  momentumGain: number;
  frontline: { title: string; subtitle: string };
  officer: { title: string; subtitle: string };
  high_command: { title: string; subtitle: string };
}

export interface RawScenarioDef {
  id: string;
  theater: MilitaryTheater;
  difficulty: 'standard' | 'veteran' | 'elite';
  minScale: MilitaryCommandScale;
  title: string;
  briefing: string;
  maxRounds: number;
  enemyIntegrity: number;
  enemyPower: number;
  rewardCredits: number;
  rewardMerit: number;
  rewardRep: number;
  warfrontShift: number;
  hegemonyShift: number;
}

interface AdversaryProfile {
  enemyFactionName: string;
  space: Record<MilitaryCommandScale, string>;
  ground: Record<MilitaryCommandScale, string>;
}

interface RawMedalDef {
  id: string;
  theater: MilitaryTheater;
  name: string;
  description: string;
  condition: 'first_win' | 'three_wins' | 'decisive_win' | 'high_command_win';
}

interface RawInjuryDef {
  name: string;
  severity: 'moderate' | 'severe';
  healthPenalty: number;
  combatPenalty: number;
  description: string;
}

interface MilitaryCombatCatalogData {
  enemyIntents: Record<MilitaryEnemyIntentId, EnemyIntentDef>;
  spaceOrders: RawOrderDef[];
  groundOrders: RawOrderDef[];
  spaceScenarios: RawScenarioDef[];
  groundScenarios: RawScenarioDef[];
  adversariesByFaction: Record<string, AdversaryProfile>;
  medals: RawMedalDef[];
  injuries: Record<MilitaryTheater, RawInjuryDef[]>;
}

export const COMBAT_CATALOG = militaryCombatJson as unknown as MilitaryCombatCatalogData;

const INTENT_POOL: MilitaryEnemyIntentId[] = [
  'heavy_assault',
  'defensive_brace',
  'flank_surge',
  'vulnerable_opening',
];

export { formatGalacticYear as formatYear } from '../enginePrimitives';

export function createDefaultBattleStats(): MilitaryBattleStats {
  return {
    damageDealt: 0,
    damageTaken: 0,
    integrityRestored: 0,
    countersLanded: 0,
    countersAttempted: 0,
    criticalHitsLanded: 0,
    criticalHitsTaken: 0,
    highestSingleHit: 0,
    roundsFought: 0,
  };
}

export function createDefaultMilitaryCombatState(): MilitaryCombatState {
  return {
    battlesWon: 0,
    battlesLost: 0,
    battlesRetreated: 0,
    spaceWins: 0,
    groundWins: 0,
    currentStreak: 0,
    bestStreak: 0,
    medals: [],
    deploymentsUsedThisYear: 0,
    lastSurpriseYear: null,
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalCountersLanded: 0,
    totalRoundsFought: 0,
    criticalHitsLanded: 0,
    highestSingleHit: 0,
  };
}

export function ensureMilitaryCombatState(
  raw?: Partial<MilitaryCombatState> | null
): MilitaryCombatState {
  const base = createDefaultMilitaryCombatState();
  if (!raw || typeof raw !== 'object') return base;
  const wingRecord: MilitaryCombatState['wingRecord'] = {};
  for (const { id } of partners) {
    const v = raw.wingRecord?.[id];
    if (
      v &&
      Number.isSafeInteger(v.tours) &&
      v.tours >= 0 &&
      Number.isInteger(v.readyYear) &&
      typeof v.lastPost === 'string'
    ) {
      wingRecord[id] = v;
    }
  }
  const squadmates: MilitarySquadmateRecord[] | undefined = Array.isArray(raw.squadmates)
    ? raw.squadmates.filter(
        (m): m is MilitarySquadmateRecord =>
          Boolean(
            m &&
              typeof m.id === 'string' &&
              typeof m.name === 'string' &&
              typeof m.role === 'string' &&
              typeof m.tours === 'number' &&
              typeof m.trust === 'number'
          )
      )
    : undefined;
  const kiaMemorials: MilitaryKiaMemorial[] | undefined = Array.isArray(raw.kiaMemorials)
    ? raw.kiaMemorials.filter(
        (k): k is MilitaryKiaMemorial =>
          Boolean(k && typeof k.name === 'string' && typeof k.battleTitle === 'string')
      )
    : undefined;
  return {
    ...(Object.keys(wingRecord).length ? { wingRecord } : {}),
    ...(squadmates && squadmates.length > 0 ? { squadmates } : {}),
    ...(kiaMemorials && kiaMemorials.length > 0 ? { kiaMemorials } : {}),
    ...(Array.isArray(raw.receipts)
      ? { receipts: raw.receipts.filter((v) => typeof v === 'string').slice(0, 40) }
      : {}),
    battlesWon: typeof raw.battlesWon === 'number' ? raw.battlesWon : 0,
    battlesLost: typeof raw.battlesLost === 'number' ? raw.battlesLost : 0,
    battlesRetreated: typeof raw.battlesRetreated === 'number' ? raw.battlesRetreated : 0,
    spaceWins: typeof raw.spaceWins === 'number' ? raw.spaceWins : 0,
    groundWins: typeof raw.groundWins === 'number' ? raw.groundWins : 0,
    currentStreak: typeof raw.currentStreak === 'number' ? raw.currentStreak : 0,
    bestStreak: typeof raw.bestStreak === 'number' ? raw.bestStreak : 0,
    medals: Array.isArray(raw.medals) ? raw.medals : [],
    ...(Array.isArray(raw.campaignRibbons) ? { campaignRibbons: raw.campaignRibbons } : {}),
    deploymentsUsedThisYear:
      typeof raw.deploymentsUsedThisYear === 'number' ? raw.deploymentsUsedThisYear : 0,
    lastSurpriseYear: typeof raw.lastSurpriseYear === 'number' ? raw.lastSurpriseYear : null,
    totalDamageDealt: typeof raw.totalDamageDealt === 'number' ? raw.totalDamageDealt : 0,
    totalDamageTaken: typeof raw.totalDamageTaken === 'number' ? raw.totalDamageTaken : 0,
    totalCountersLanded: typeof raw.totalCountersLanded === 'number' ? raw.totalCountersLanded : 0,
    totalRoundsFought: typeof raw.totalRoundsFought === 'number' ? raw.totalRoundsFought : 0,
    criticalHitsLanded: typeof raw.criticalHitsLanded === 'number' ? raw.criticalHitsLanded : 0,
    highestSingleHit: typeof raw.highestSingleHit === 'number' ? raw.highestSingleHit : 0,
  };
}

const CIVILIAN_EXCLUSION_RE =
  /\b(senator|senate|diplomat|diplomatic|chancellor|minister|commerce|merchant|trader|banker|magnate|proprietor|doctor|medic|surgeon|healer|journalist|holonet|media|podracer|swoop racer|motorsport|cantina|bartender|farmer|homestead|archivist|librarian|scholar|scientist|professor|engineer|mechanic|droidsmith|smuggler|spice runner|freighter captain|blockade-runner|bounty hunter|assassin|crime lord|vigo|kajidic|syndicate boss|clerk|magistrate|jurist|lawyer|actor|musician|chef|hospitality)\b/i;

const COMBINED_ARMS_RE =
  /\b(jedi knight & general|jedi master & high general|jedi general|first general|high commander|supreme commander|grand moff|theater directorate|mythic ascendancy|alliance general|marshal commander|warmaster|mand'alor|mandalor|alor|crusader commander|sith lord of war)\b/i;

const NAVY_RE =
  /\b(navy|naval|fleet|armada|admiral|commodore|starfighter|wing commander|squadron|x-wing|y-wing|a-wing|b-wing|tie\b|tie\/|v-wing|arc-170|bomber|interceptor|venator|star destroyer|cruiser|frigate|corvette|dreadnought|carrier|helmsman|bridge officer|picket|patrol wing|defense fleet|navigation corps|ensign|gunnery officer|orbital defense|spacecraft commander|capital ship|mon calamari cruiser)\b/i;

const ARMY_RE =
  /\b(army|gar\b|clone trooper|clone corporal|clone sergeant|clone lieutenant|clone captain|clone major|clone commander|arc trooper|stormtrooper|death trooper|shock trooper|scout trooper|snowtrooper|shoretrooper|rebel trooper|rebel soldier|infantry|commando|specforce|spec-ops|pathfinder|marine|legion|battalion|platoon|regiment|sergeant|corporal|private|artillery|walker|at-at|at-te|at-st|garrison|espos tactical|beskar|mandalorian|nite owl|death watch|vanguard|trooper|rifleman|sniper|heavy gunner|ground forces|sith trooper|havoc squad|colonel|brigadier|army major|army captain|army lieutenant)\b/i;

/**
 * Classifies any job from the 11-era catalog into Space Navy, Ground Army,
 * Combined-Arms (both theaters), or null (non-military career).
 */
export function classifyMilitaryCareer(
  job: JobData | null | undefined
): MilitaryBranchClassification | null {
  if (!job) return null;
  const specialist = getSpecialistService(job);
  if (specialist !== undefined) return specialist;

  const titleAndLabel = `${job.title ?? ''} ${job.rankLabel ?? ''} ${job.id ?? ''}`;
  const fullText = `${titleAndLabel} ${job.description ?? ''}`;

  // Description mentions of armed factions, e.g. wreck salvagers or syndicate
  // contractors, are not service commissions.
  if (job.faction === 'independent_civilian' || ['black_sun','pyke_syndicate','hutt_cartel','bounty_hunters_guild','crimson_dawn'].includes(job.faction)) return null;
  if (/\b(walker|at-at|at-st|at-te)\b/i.test(job.title) && !/\b(medic|doctor|engineer|mechanic|technician)\b/i.test(job.title)) return 'army';

  // Strong rankLabel / canonical army-navy ID branch overrides
  const labelSuffix = (job.rankLabel ?? '').split('·')[1]?.trim() ?? '';
  const jobIdLower = (job.id ?? '').toLowerCase();
  if (
    /\b(Republic Navy|Imperial Navy|Alliance Fleet|First Order Navy|Expansionary Defense Fleet|Chiss Patrol Wing|Chiss Picket Division|Chiss Heavy Cruiser Command|Chiss Task Force Command|Chiss Sector Fleet|Chiss Fleet High Command|CSA Picket Armada|Mythic Grand Armada)\b/i.test(
      labelSuffix
    ) ||
    /_navy_t\d+/.test(jobIdLower)
  ) {
    return 'navy';
  }
  if (
    /\b(Imperial Army|GAR Clone Army|GAR Spec-Ops|Alliance Army|Republic Army|First Order Army|Mandalorian Army|Sith Imperial Army|Separatist Army|Espos Tactical Division)\b/i.test(
      labelSuffix
    ) ||
    /_army_t\d+/.test(jobIdLower)
  ) {
    return 'army';
  }
  if (/\b(GAR High Command|Mythic Theater Directorate)\b/i.test(labelSuffix)) {
    return 'combined';
  }

  // Exclude clearly civilian / underworld / political titles unless explicitly combined-arms
  if (CIVILIAN_EXCLUSION_RE.test(titleAndLabel) && !COMBINED_ARMS_RE.test(titleAndLabel)) {
    return null;
  }

  if (COMBINED_ARMS_RE.test(titleAndLabel)) {
    return 'combined';
  }

  const isNavy = NAVY_RE.test(titleAndLabel) || (NAVY_RE.test(fullText) && !ARMY_RE.test(titleAndLabel));
  const isArmy = ARMY_RE.test(titleAndLabel) || (ARMY_RE.test(fullText) && !NAVY_RE.test(titleAndLabel));

  if (isNavy && isArmy) return 'combined';
  if (isNavy) return 'navy';
  if (isArmy) return 'army';

  return null;
}

export function getCombatCommandScale(rankTier: number): MilitaryCommandScale {
  if (rankTier >= 9) return 'high_command';
  if (rankTier >= 5) return 'officer';
  return 'frontline';
}

export function getCommandScaleLabel(
  scale: MilitaryCommandScale,
  theater: MilitaryTheater
): string {
  if (theater === 'space') {
    if (scale === 'high_command') return 'Armada High Command';
    if (scale === 'officer') return 'Capital Ship Officer';
    return 'Frontline Flight / Crew';
  }
  if (scale === 'high_command') return 'Theater Army Command';
  if (scale === 'officer') return 'Battalion / Company Officer';
  return 'Frontline Infantry / Spec-Ops';
}

export function getAdversaryProfile(factionId: string): AdversaryProfile {
  return (
    COMBAT_CATALOG.adversariesByFaction[factionId] ??
    COMBAT_CATALOG.adversariesByFaction.default
  );
}

export function pickTargetLocation(
  state: CharacterState,
  catalog: GameCatalog
): { locationName: string; targetPlanetId: string | null } {
  const activeSieges = state.activeSieges ?? [];
  const factionSiege = activeSieges.find(
    (s) => s.defenderFactionId === state.factionId || s.attackerFactionId === state.factionId
  );
  if (factionSiege) {
    return { locationName: factionSiege.planetName, targetPlanetId: factionSiege.planetId };
  }
  const currentPlanet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  if (currentPlanet) {
    return { locationName: currentPlanet.name, targetPlanetId: currentPlanet.id };
  }
  return { locationName: 'Contested Sector', targetPlanetId: null };
}

export function scaleValueForRank(base: number, rankTier: number): number {
  const mult = 1 + Math.max(0, rankTier - 1) * 0.14;
  return Math.round(base * mult);
}

export function buildScaledOrders(
  theater: MilitaryTheater,
  scale: MilitaryCommandScale
): MilitaryOrderOption[] {
  const rawOrders =
    theater === 'space' ? COMBAT_CATALOG.spaceOrders : COMBAT_CATALOG.groundOrders;
  return rawOrders.map((ord) => ({
    id: ord.id,
    role: ord.role,
    primaryStat: ord.primaryStat,
    countersIntent: ord.countersIntent,
    resourceCost: ord.resourceCost,
    resourceGain: ord.resourceGain,
    baseDamage: ord.baseDamage,
    selfRestore: ord.selfRestore,
    defensePct: ord.defensePct,
    momentumGain: ord.momentumGain,
    title: ord[scale].title,
    subtitle: ord[scale].subtitle,
  }));
}

export function pickEnemyIntent(
  theater: MilitaryTheater,
  round: number,
  rng: RngFn,
  previousIntent?: MilitaryEnemyIntentId
): { intent: MilitaryEnemyIntentId; label: string; warning: string } {
  const candidates =
    round === 1
      ? (['heavy_assault', 'defensive_brace', 'flank_surge'] as MilitaryEnemyIntentId[])
      : INTENT_POOL.filter((i) => i !== previousIntent);
  const idx = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
  const intent = candidates[idx] ?? 'heavy_assault';
  const def = COMBAT_CATALOG.enemyIntents[intent];
  return {
    intent,
    label: theater === 'space' ? def.spaceLabel : def.groundLabel,
    warning: theater === 'space' ? def.spaceWarning : def.groundWarning,
  };
}
