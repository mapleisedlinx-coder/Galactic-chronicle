import { checkedOrder, missing, settleFront } from './frontlines';
import { currentPlan, settleBeacon } from './beacon';
import militaryCombatJson from '../data/military_combat.json';
import { makeUniqueChronicleId } from './chronicleIds';
import { generateRandomCitizenName } from './characterRandomizer';
import { getDestinyBonuses } from './destinies';
import { getCrewPassiveBonuses } from './expandedSystems';
import { getActiveModularShipBonuses } from './frontier';
import { benefit as hasLastLightBenefit } from './lastLight';
import { getMilitarySpecializationCombatBonus } from './livingGalaxyOverhaul';
import { getUnresolvedNpcMemories, recordNpcMemory } from './npcMemory';
import { ensureGalacticTimelineState } from './proceduralLoreEngine';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import { getShipRoomTier } from './shipInteriorEngine';
import { applyScaledStatMods } from './statGrowth';
import type {
  ActiveInjuryState,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  JobData,
  MilitaryApproachTacticId,
  MilitaryBattleCommitResult,
  MilitaryBattleSession,
  MilitaryBattleStats,
  MilitaryBranchClassification,
  MilitaryCombatState,
  MilitaryCommandScale,
  MilitaryDeploymentOption,
  MilitaryEnemyIntentId,
  MilitaryKiaMemorial,
  MilitaryMedalRecord,
  MilitaryObjectiveDirectiveId,
  MilitaryOrderOption,
  MilitaryOrderRole,
  MilitaryRoundLogEntry,
  MilitaryShipBayBuffs,
  MilitarySquadmateRecord,
  MilitaryTheater,
  SectorSiegeRecord,
  WartimeSurpriseEngagement,
} from './types';

type RngFn = () => number;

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

interface RawScenarioDef {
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

const COMBAT_CATALOG = militaryCombatJson as unknown as MilitaryCombatCatalogData;

const INTENT_POOL: MilitaryEnemyIntentId[] = [
  'heavy_assault',
  'defensive_brace',
  'flank_surge',
  'vulnerable_opening',
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function formatYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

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
  /\b(jedi knight & general|jedi master & high general|jedi general|high general|supreme commander|grand moff|theater directorate|mythic ascendancy|alliance general|marshal commander|warmaster|mand'alor|mandalor|alor|crusader commander|sith lord of war)\b/i;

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

  const titleAndLabel = `${job.title ?? ''} ${job.rankLabel ?? ''} ${job.id ?? ''}`;
  const fullText = `${titleAndLabel} ${job.description ?? ''}`;

  // Strong rankLabel branch overrides (most accurate signal across all 1,582 careers)
  const labelSuffix = (job.rankLabel ?? '').split('·')[1]?.trim() ?? '';
  if (
    /\b(Republic Navy|Imperial Navy|Alliance Fleet|First Order Navy|Expansionary Defense Fleet|Chiss Patrol Wing|Chiss Picket Division|Chiss Heavy Cruiser Command|Chiss Task Force Command|Chiss Sector Fleet|Chiss Fleet High Command|CSA Picket Armada|Mythic Grand Armada)\b/i.test(
      labelSuffix
    )
  ) {
    return 'navy';
  }
  if (
    /\b(Imperial Army|GAR Clone Army|GAR Spec-Ops|Alliance Army|Republic Army|First Order Army|Mandalorian Army|Sith Imperial Army|Separatist Army|Espos Tactical Division)\b/i.test(
      labelSuffix
    )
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

function getAdversaryProfile(factionId: string): AdversaryProfile {
  return (
    COMBAT_CATALOG.adversariesByFaction[factionId] ??
    COMBAT_CATALOG.adversariesByFaction.default
  );
}

function pickTargetLocation(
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

function scaleValueForRank(base: number, rankTier: number): number {
  const mult = 1 + Math.max(0, rankTier - 1) * 0.14;
  return Math.round(base * mult);
}

/**
 * Returns 3 tailored Space (Navy) or Ground (Army) combat deployments for Active Duty.
 */
export function getAvailableMilitaryDeployments(
  state: CharacterState,
  catalog: GameCatalog,
  theater: MilitaryTheater
): MilitaryDeploymentOption[] {
  const job = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ?? null
    : null;
  const rankTier = Math.max(1, job?.rankTier ?? state.highestRankTier ?? 1);
  const scale = getCombatCommandScale(rankTier);
  const adversary = getAdversaryProfile(state.factionId);
  const { locationName, targetPlanetId } = pickTargetLocation(state, catalog);

  const rawPool =
    theater === 'space' ? COMBAT_CATALOG.spaceScenarios : COMBAT_CATALOG.groundScenarios;

  // Pick 3 rank-appropriate scenarios: Frontline gets first 3 (if available) or standard/veteran; Officer/High Command gets escalated ladder
  let selected: RawScenarioDef[];
  if (scale === 'high_command') {
    selected = rawPool.slice(-3);
  } else if (scale === 'officer') {
    selected = [rawPool[0], rawPool[2], rawPool[3]].filter(Boolean);
  } else {
    selected = rawPool.slice(0, 3);
  }

  return selected.map((scen) => {
    const scenScale: MilitaryCommandScale =
      scen.difficulty === 'elite'
        ? 'high_command'
        : scen.minScale === 'officer' && scale !== 'frontline'
          ? 'officer'
          : scale;
    const enemyForceName =
      theater === 'space' ? adversary.space[scenScale] : adversary.ground[scenScale];

    return {
      id: scen.id,
      theater,
      difficulty: scen.difficulty,
      minScale: scen.minScale,
      title: scen.title,
      briefing: scen.briefing,
      locationName:
        theater === 'space' ? `Orbit of ${locationName}` : `${locationName} Front`,
      targetPlanetId,
      enemyFactionName: adversary.enemyFactionName,
      enemyForceName,
      maxRounds: scen.maxRounds,
      enemyIntegrity: scen.enemyIntegrity,
      enemyPower: scen.enemyPower,
      rewardCredits: scaleValueForRank(scen.rewardCredits, rankTier),
      rewardMerit: scen.rewardMerit,
      rewardRep: scen.rewardRep,
      warfrontShift: scen.warfrontShift,
      hegemonyShift: scen.hegemonyShift,
    };
  });
}

function buildScaledOrders(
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

function pickEnemyIntent(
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

/**
 * Persistent squadmate templates, traits, ship bay buffs, and 3-phase tactical hooks.
 */
export const partners = [
  { id: 'sol', name: 'Nia Sol', species: 'Human', role: 'Guard', attack: 0, defense: 6 },
  { id: 'orin', name: 'Tev Orin', species: 'Duros', role: 'Flank', attack: 6, defense: 0 },
  { id: 'renn', name: 'Ivo Renn', species: 'Zabrak', role: 'Escort', attack: 3, defense: 3 },
] as const;

const PARTNER_TRAITS: Record<'sol' | 'orin' | 'renn', string> = {
  sol: 'Shield Wall · -6% incoming dmg',
  orin: 'Sensor Spoofer · +12% counter crit',
  renn: 'Breach Specialist · +5 opening volley',
};

const REPLACEMENT_SPECIES = ['Twi\'lek', 'Mirialan', 'Rodian', 'Chiss', 'Zabrak', 'Kel Dor'] as const;

export function computeMilitaryShipBayBuffs(state: CharacterState): MilitaryShipBayBuffs {
  const ownsShip = (state.ownedStarshipIds ?? []).length > 0;
  const medbayTier: 1 | 2 | 3 = ownsShip ? getShipRoomTier(state, 'medbay') : 1;
  const armoryTier: 1 | 2 | 3 = ownsShip ? getShipRoomTier(state, 'cargo_hold') : 1;
  const holoTableTier: 1 | 2 | 3 = ownsShip ? getShipRoomTier(state, 'holotable') : 1;

  const medbayHealBonus = medbayTier === 3 ? 22 : medbayTier === 2 ? 10 : 0;
  const armoryAttackBonus = armoryTier === 3 ? 6 : armoryTier === 2 ? 3 : 0;
  const holoDefenseBonus = holoTableTier === 3 ? 8 : holoTableTier === 2 ? 4 : 0;
  const holoStartingMomentum = holoTableTier === 3 ? 20 : holoTableTier === 2 ? 10 : 0;

  const summaryParts: string[] = [];
  if (medbayHealBonus > 0) summaryParts.push(`Med-Bay T${medbayTier} (+${medbayHealBonus} Hull)`);
  if (armoryAttackBonus > 0) summaryParts.push(`Armory T${armoryTier} (+${armoryAttackBonus} Atk)`);
  if (holoDefenseBonus > 0) {
    summaryParts.push(`Holo-Table T${holoTableTier} (+${holoDefenseBonus}% Mit, +${holoStartingMomentum} Mom)`);
  }

  return {
    medbayTier,
    armoryTier,
    holoTableTier,
    medbayHealBonus,
    armoryAttackBonus,
    holoDefenseBonus,
    holoStartingMomentum,
    summaryParts,
  };
}

export function ensureMilitarySquadmates(state: CharacterState): MilitarySquadmateRecord[] {
  const mc = ensureMilitaryCombatState(state.militaryCombat);
  const existingById = new Map((mc.squadmates ?? []).map((m) => [m.id, m]));

  return partners.map((member, i) => {
    const existing = existingById.get(member.id);
    const prevWing = mc.wingRecord?.[member.id];
    const trustSeed = clamp(45 + (sTrustValue(state, i) * 12), 20, 100);
    if (existing) {
      const readyYear = prevWing ? Math.max(existing.readyYear, prevWing.readyYear) : existing.readyYear;
      const status: MilitarySquadmateRecord['status'] =
        existing.status === 'kia' || missing(existing) ? existing.status : readyYear > state.currentYear ? 'wounded' : 'ready';
      return {
        ...existing,
        morale: Number.isFinite(existing.morale) ? clamp(existing.morale!,0,100) : 70,
        tours: prevWing ? Math.max(existing.tours, prevWing.tours) : existing.tours,
        readyYear,
        lastPost: prevWing?.lastPost ?? existing.lastPost,
        status,
      };
    }
    const readyYear = prevWing?.readyYear ?? state.currentYear;
    return {
      id: member.id,
      name: member.name,
      species: member.species,
      role: member.role,
      specialtyTrait: PARTNER_TRAITS[member.id],
      morale: 70,
      trust: clamp(trustSeed + (prevWing?.tours ?? 0) * 5, 25, 100),
      tours: prevWing?.tours ?? 0,
      readyYear,
      lastPost: prevWing?.lastPost ?? '',
      status: readyYear > state.currentYear ? 'wounded' : 'ready',
    };
  });
}

function sTrustValue(state: CharacterState, idx: number): number {
  return state.serviceRecord?.trust?.[idx] ?? 0;
}

export function recruitReplacementSquadmate(
  state: CharacterState,
  slotId: 'sol' | 'orin' | 'renn',
  rng: RngFn = Math.random
): CharacterState {
  const squad = ensureMilitarySquadmates(state);
  const targetIdx = squad.findIndex((m) => m.id === slotId);
  if (targetIdx < 0 || squad[targetIdx].status !== 'kia') return state;
  return fillBillet(state, squad, targetIdx, slotId, rng);
}

export function relieveVeteran(state:CharacterState,id:string):CharacterState {
  const squad=ensureMilitarySquadmates(state);
  const index=squad.findIndex(m=>m.id===id && m.status==='ready' && m.tours>0);
  if(index<0 || (id!=='sol' && id!=='orin' && id!=='renn')) return state;
  return fillBillet(state,squad,index,id,Math.random);
}
function fillBillet(state:CharacterState,squad:MilitarySquadmateRecord[],targetIdx:number,
  slotId:'sol'|'orin'|'renn',rng:RngFn):CharacterState {
  const mc=ensureMilitaryCombatState(state.militaryCombat);
  const template = partners[targetIdx];
  const recruitName = generateRandomCitizenName(undefined, rng, {
    factionId: state.factionId,
    eraId: state.eraId,
    style: 'species_era',
  });
  const species = REPLACEMENT_SPECIES[Math.floor(rng() * REPLACEMENT_SPECIES.length)] ?? 'Human';
  const updatedMember: MilitarySquadmateRecord = {
    id: template.id,
    name: recruitName,
    replacementNumber: (squad[targetIdx].replacementNumber ?? 0) + 1,
    species,
    role: template.role,
    specialtyTrait: PARTNER_TRAITS[template.id],
    trust: 35,
    tours: 0,
    readyYear: state.currentYear,
    lastPost: 'Fresh Replacement',
    status: 'ready',
  };
  const nextSquad = squad.map((m, idx) => (idx === targetIdx ? updatedMember : m));
  const nextWingRecord = { ...(mc.wingRecord ?? {}) };
  delete nextWingRecord[slotId];

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_mil_recruit', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `New ${template.role} Officer Assigned — ${recruitName}`,
    body: `[${formatYear(state.currentYear)}] ${recruitName} (${species} · ${PARTNER_TRAITS[template.id]}) reported for duty to fill the vacant ${template.role} billet.`,
  };

  return {
    ...state,
    serviceRecord: state.serviceRecord ? {
      ...state.serviceRecord,
      trust: state.serviceRecord.trust.map((n,i) => i===targetIdx ? 0 : n) as [number,number,number],
    } : undefined,
    militaryCombat: {
      ...mc,
      wingRecord: nextWingRecord,
      squadmates: nextSquad,
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
}

export function supportOptions(s: CharacterState) {
  const mc = ensureMilitaryCombatState(s.militaryCombat);
  const roster = mc.wingRecord;
  const squad = ensureMilitarySquadmates(s);
  return partners.map((member, i) => {
    const prev = roster?.[member.id];
    const sq = squad[i];
    const isKia = sq?.status === 'kia';
    const tours = prev?.tours ?? sq?.tours ?? 0;
    const trustBonus = Math.floor(Math.max(0, (sq?.trust ?? 45) - 45) / 20);
    const skill = Math.min(4, Math.floor(tours / 2) + (s.serviceRecord?.trust[i] ?? 0) + trustBonus);
    const readyYear = prev?.readyYear ?? sq?.readyYear ?? s.currentYear;
    const rest = isKia || missing(sq) ? 99 : Math.max(0, readyYear - s.currentYear);
    return {
      ...member,
      name: sq?.name ?? member.name,
      species: sq?.species ?? member.species,
      specialtyTrait: sq?.specialtyTrait ?? PARTNER_TRAITS[member.id],
      trust: sq?.trust ?? 45,
      status: sq?.status ?? (rest > 0 ? 'wounded' : 'ready'),
      tours,
      post: prev?.lastPost ?? (sq?.lastPost || undefined),
      rest,
      attack: member.attack + (member.attack ? skill : 0),
      defense: member.defense + (member.defense ? skill : 0),
    };
  });
}

export function pickSupport(
  s: CharacterState,
  base: MilitaryBattleSession,
  wing: MilitaryBattleSession['wing']
) {
  const officer = supportOptions(s).find((v) => v.id === wing);
  if (
    !officer ||
    officer.rest > 0 ||
    officer.status === 'kia' ||
    base.wing ||
    base.round !== 1 ||
    base.outcome !== 'ongoing'
  ) {
    return base;
  }
  return {
    ...base,
    wing,
    playerAttackBonus: base.playerAttackBonus + officer.attack,
    playerDefenseBonus: base.playerDefenseBonus + officer.defense,
    statBonusesSummary:
      base.statBonusesSummary +
      ' · ' +
      officer.name +
      ' (+' +
      officer.attack +
      ' attack, +' +
      officer.defense +
      ' defense)',
  };
}

export interface MilitaryApproachOption {
  id: MilitaryApproachTacticId;
  title: string;
  subtitle: string;
  summary: string;
  attackDelta: number;
  defenseDelta: number;
  momentumBonus: number;
  resourceDelta: number;
  enemyPowerMult: number;
}

export function getMilitaryApproachOptions(theater: MilitaryTheater): MilitaryApproachOption[] {
  if (theater === 'space') {
    return [
      {
        id: 'stealth_spoof',
        title: 'Transponder Spoof & Cold Drift',
        subtitle: 'Suppress sensor signatures and open from ambush angles.',
        summary: '+2 Atk · +6% Mitigation · +1 Tactical Energy · -10% Enemy Firepower',
        attackDelta: 2,
        defenseDelta: 6,
        momentumBonus: 0,
        resourceDelta: 1,
        enemyPowerMult: 0.9,
      },
      {
        id: 'spearhead_assault',
        title: 'Wedge Spearhead Charge',
        subtitle: 'Full sublight burn straight into the hostile formation center.',
        summary: '+7 Atk · -4% Mitigation · +15 Opening Momentum',
        attackDelta: 7,
        defenseDelta: -4,
        momentumBonus: 15,
        resourceDelta: 0,
        enemyPowerMult: 1,
      },
      {
        id: 'recon_lock',
        title: 'Telemetry Overmatch & Sensor Lock',
        subtitle: 'Map enemy firing arcs before committing main turbolasers.',
        summary: '+4 Atk · +3% Mitigation · +10 Opening Momentum',
        attackDelta: 4,
        defenseDelta: 3,
        momentumBonus: 10,
        resourceDelta: 0,
        enemyPowerMult: 0.95,
      },
    ];
  }
  return [
    {
      id: 'stealth_spoof',
      title: 'Night Infiltration & Comms Jamming',
      subtitle: 'Mask squad beacons and slip inside hostile perimeter arcs.',
      summary: '+2 Atk · +6% Cover Mitigation · +1 Command Energy · -10% Enemy Firepower',
      attackDelta: 2,
      defenseDelta: 6,
      momentumBonus: 0,
      resourceDelta: 1,
      enemyPowerMult: 0.9,
    },
    {
      id: 'spearhead_assault',
      title: 'Armored Spearhead Breach',
      subtitle: 'Shock-assault forward firing lanes under concentrated suppression.',
      summary: '+7 Atk · -4% Cover Mitigation · +15 Opening Momentum',
      attackDelta: 7,
      defenseDelta: -4,
      momentumBonus: 15,
      resourceDelta: 0,
      enemyPowerMult: 1,
    },
    {
      id: 'recon_lock',
      title: 'Forward Recon & Kill-Zone Overmatch',
      subtitle: 'Designate priority targets and stagger crossfire angles.',
      summary: '+4 Atk · +3% Cover Mitigation · +10 Opening Momentum',
      attackDelta: 4,
      defenseDelta: 3,
      momentumBonus: 10,
      resourceDelta: 0,
      enemyPowerMult: 0.95,
    },
  ];
}

export function applyMilitaryApproachToSession(
  session: MilitaryBattleSession,
  approachId: MilitaryApproachTacticId
): MilitaryBattleSession {
  if (session.round !== 1 || session.outcome !== 'ongoing') return session;
  if (session.approachId === approachId) return session;
  const options = getMilitaryApproachOptions(session.theater);
  const next = options.find((o) => o.id === approachId);
  if (!next) return session;

  const prev = session.approachId ? options.find((o) => o.id === session.approachId) : undefined;
  const prevPowerMult = prev?.enemyPowerMult ?? 1;
  const baseEnemyPower = Math.max(1, Math.round(session.deployment.enemyPower / prevPowerMult));

  const nextAttackBonus = clamp(
    session.playerAttackBonus - (prev?.attackDelta ?? 0) + next.attackDelta,
    -12,
    56
  );
  const nextDefenseBonus = clamp(
    session.playerDefenseBonus - (prev?.defenseDelta ?? 0) + next.defenseDelta,
    -10,
    44
  );
  const nextMomentum = clamp(
    session.momentum - (prev?.momentumBonus ?? 0) + next.momentumBonus,
    0,
    100
  );
  const nextResource = clamp(
    session.tacticalResource - (prev?.resourceDelta ?? 0) + next.resourceDelta,
    0,
    session.maxTacticalResource
  );

  return {
    ...session,
    approachId: next.id,
    approachLabel: next.title,
    playerAttackBonus: nextAttackBonus,
    playerDefenseBonus: nextDefenseBonus,
    momentum: nextMomentum,
    tacticalResource: nextResource,
    deployment: {
      ...session.deployment,
      enemyPower: Math.max(6, Math.round(baseEnemyPower * next.enemyPowerMult)),
    },
  };
}

export interface MilitaryObjectiveOption {
  id: MilitaryObjectiveDirectiveId;
  title: string;
  subtitle: string;
  effectsSummary: string;
}

export function getMilitaryObjectiveOptions(
  outcome: Exclude<MilitaryBattleSession['outcome'], 'ongoing'>
): MilitaryObjectiveOption[] {
  if (outcome === 'victory') {
    return [
      {
        id: 'secure_primary',
        title: 'Consolidate Strategic Objective',
        subtitle: 'Lock down command uplinks and hand sector control to faction command.',
        effectsSummary: '+20% Faction Standing · +2 Duty Merit',
      },
      {
        id: 'salvage_intel',
        title: 'Extract War Salvage & Encrypted Intel',
        subtitle: 'Strip derelict hulls and cipher cores before allied quartermasters arrive.',
        effectsSummary: '+25% Combat Stipend Credits · Standard Merit',
      },
      {
        id: 'protect_squad',
        title: 'Prioritize Medevac & Squad Commendations',
        subtitle: 'Dedicate transports to wounded crews and cite your wingman personally.',
        effectsSummary: '+12 Squad Trust · +6 Health · Clears wound risk',
      },
    ];
  }
  return [
    {
      id: 'protect_squad',
      title: 'Cover Squad Evacuation',
      subtitle: 'Hold the rear ramp so every trooper and pilot makes extraction alive.',
      effectsSummary: 'Prevents Squadmate KIA · Halves injury risk · +8 Squad Trust',
    },
    {
      id: 'salvage_intel',
      title: 'Snatch Black-Box Telemetry',
      subtitle: 'Grab damaged sensor cores and salvage canisters on the way out.',
      effectsSummary: '+140 cr salvage offset against repair/extraction bills',
    },
    {
      id: 'secure_primary',
      title: 'Scorched-Earth Denial Protocol',
      subtitle: 'Scuttle tactical caches so hostile forces gain minimal strategic footing.',
      effectsSummary: 'Standard withdrawal log · Mitigates faction backlash (+1 Standing)',
    },
  ];
}

export function applyMilitaryObjectiveToSession(
  session: MilitaryBattleSession,
  objectiveId: MilitaryObjectiveDirectiveId
): MilitaryBattleSession {
  return {
    ...session,
    objectiveId,
  };
}

export function createMilitaryBattleSession(
  state: CharacterState,
  deployment: MilitaryDeploymentOption,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): MilitaryBattleSession {
  const job = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ?? null
    : null;
  const rankTier = Math.max(1, job?.rankTier ?? state.highestRankTier ?? 1);
  const scale = getCombatCommandScale(rankTier);

  const crewBonus = getCrewPassiveBonuses(state);
  const loadoutBonus = getLoadoutCheckBonuses(state);
  const injuryPenalty = state.activeInjury ? Math.round(state.activeInjury.combatPenalty * 0.5) : 0;

  const combatVal = clamp(
    (state.stats.combat ?? 50) + crewBonus.combatChecks + loadoutBonus.combat + loadoutBonus.all - injuryPenalty,
    10,
    130
  );
  const intellectVal = clamp(
    (state.stats.intellect ?? 50) + crewBonus.intellectChecks + loadoutBonus.intellect + loadoutBonus.all,
    10,
    130
  );
  const charismaVal = clamp(
    (state.stats.charisma ?? 50) + crewBonus.charismaChecks + loadoutBonus.charisma + loadoutBonus.all,
    10,
    130
  );

  // Owned starships & installed refits directly strengthen Space Navy combat
  const ownedShipIds = state.ownedStarshipIds ?? [];
  const ownedShipCount = ownedShipIds.length;
  const refitCount = ownedShipIds.reduce(
    (sum, shipId) => sum + (state.shipUpgradesByShipId?.[shipId]?.length ?? 0),
    0
  );
  const shipBonus = deployment.theater === 'space' ? Math.min(12, ownedShipCount * 2 + refitCount * 2) : 0;
  const shipBayBuffs = computeMilitaryShipBayBuffs(state);
  const forceBonus = state.forceSensitive && state.forceLevel >= 25 ? Math.min(8, Math.floor(state.forceLevel / 15)) : 0;
  const rankBonus = Math.min(14, Math.floor(rankTier * 0.7));

  const modularBonuses = deployment.theater === 'space' ? getActiveModularShipBonuses(state, catalog) : null;
  const modularSpaceAtk = modularBonuses?.spaceCombatBonus ?? 0;
  const modularSpaceDef = modularBonuses ? Math.round(modularBonuses.mitigationPct * 0.55) : 0;
  const modularSpaceHull = modularBonuses?.hullIntegrityBonus ?? 0;

  const specBonus = getMilitarySpecializationCombatBonus(state);
  const specAtk = deployment.theater === 'space' ? specBonus.spaceAttackBonus : specBonus.groundAttackBonus;
  const specDef = deployment.theater === 'space' ? specBonus.spaceDefenseBonus : specBonus.groundDefenseBonus;

  const destinyBonuses = getDestinyBonuses(state);
  const destinyAtk =
    deployment.theater === 'space'
      ? destinyBonuses.spaceCombatPower
      : destinyBonuses.groundCombatPower;
  const lastLightEscortBonus = hasLastLightBenefit(state, 2) ? 2 : 0;
  const pilotingScore = Math.round((combatVal + intellectVal) / 2);
  const pilotingSpaceBonus =
    deployment.theater === 'space' && pilotingScore >= 65
      ? Math.min(4, Math.floor((pilotingScore - 55) / 10))
      : 0;

  const playerAttackBonus = clamp(
    Math.round(
      (combatVal - 50) * 0.22 +
        (intellectVal - 50) * 0.1 +
        shipBonus * 0.6 +
        forceBonus +
        rankBonus * 0.5 +
        specAtk +
        modularSpaceAtk +
        shipBayBuffs.armoryAttackBonus +
        destinyAtk +
        lastLightEscortBonus +
        pilotingSpaceBonus
    ),
    -8,
    46
  );
  const playerDefenseBonus = clamp(
    Math.round(
      (intellectVal - 50) * 0.14 +
        (charismaVal - 50) * 0.1 +
        shipBonus * 0.5 +
        forceBonus * 0.5 +
        specDef +
        modularSpaceDef +
        shipBayBuffs.holoDefenseBonus +
        Math.floor(destinyAtk * 0.5) +
        lastLightEscortBonus
    ),
    -6,
    34
  );

  const playerMaxIntegrity =
    100 +
    shipBayBuffs.medbayHealBonus +
    (deployment.theater === 'space'
      ? shipBonus + modularSpaceHull + lastLightEscortBonus * 3
      : Math.min(12, Math.round(loadoutBonus.all + loadoutBonus.combat * 0.4 + lastLightEscortBonus * 2)));
  const firstIntent = pickEnemyIntent(deployment.theater, 1, rng);

  const campaign = deployment.front && checkedOrder(state,catalog,deployment);
  const plan = campaign ?? (deployment.beacon && currentPlan(state, catalog, deployment));
  const bonusParts: string[] = [];
  if (plan) bonusParts.push(plan.label + ' (+' + plan.attack + ' attack, +' + plan.defense + '% defense)');
  if (specBonus.specName) bonusParts.push(`${specBonus.specName}`);
  if (playerAttackBonus > 0) bonusParts.push(`+${playerAttackBonus} Firepower`);
  if (playerDefenseBonus > 0) bonusParts.push(`+${playerDefenseBonus}% Mitigation`);
  if (shipBonus > 0) bonusParts.push(`Ship & Refits +${shipBonus}`);
  if (shipBayBuffs.summaryParts.length > 0) bonusParts.push(...shipBayBuffs.summaryParts);
  if (pilotingSpaceBonus > 0) bonusParts.push(`Ace Piloting +${pilotingSpaceBonus}`);
  if (modularBonuses && (modularBonuses.weaponModules.length > 0 || modularBonuses.shieldModules.length > 0)) {
    bonusParts.push(`Ship Bays +${modularSpaceAtk} Atk / +${modularBonuses.shieldCapacityBonus} Shd`);
  }
  if (destinyAtk > 0) bonusParts.push(`Destiny Titles +${destinyAtk}`);
  if (lastLightEscortBonus > 0) bonusParts.push(`Last Light Fleet +${lastLightEscortBonus}`);
  if (forceBonus > 0) bonusParts.push(`Force Reflex +${forceBonus}`);
  if (injuryPenalty > 0) bonusParts.push(`Injury -${injuryPenalty}`);

  const unitDesignation = job?.title ?? (deployment.theater === 'space' ? 'Naval Officer' : 'Army Trooper');

  const session: MilitaryBattleSession = {
    id: `battle_${deployment.id}_${state.currentYear}_${Math.floor(rng() * 100000)}`,
    theater: deployment.theater,
    scale,
    rankTier,
    deployment,
    shipBayBuffs,
    unitDesignation,
    round: 1,
    maxRounds: deployment.maxRounds,
    playerIntegrity: playerMaxIntegrity,
    playerMaxIntegrity,
    enemyIntegrity: deployment.enemyIntegrity,
    enemyMaxIntegrity: deployment.enemyIntegrity,
    tacticalResource: 1 + (shipBayBuffs.armoryTier >= 3 ? 1 : 0),
    maxTacticalResource: 4,
    momentum: shipBayBuffs.holoStartingMomentum,
    enemyIntent: firstIntent.intent,
    enemyIntentLabel: firstIntent.label,
    enemyIntentWarning: firstIntent.warning,
    orders: buildScaledOrders(deployment.theater, scale),
    log: [],
    stats: createDefaultBattleStats(),
    outcome: 'ongoing',
    statBonusesSummary: bonusParts.length > 0 ? bonusParts.join(' · ') : 'Standard Combat Readiness',
    playerAttackBonus: playerAttackBonus + (plan?.attack ?? 0),
    playerDefenseBonus: playerDefenseBonus + (plan?.defense ?? 0),
  };
  return campaign ? pickSupport(state,session,deployment.front!.wing) : session;
}

/**
 * Resolves a single tactical round in the active Space or Ground combat session.
 */
export function resolveBattleRound(
  session: MilitaryBattleSession,
  orderId: string,
  rng: RngFn = Math.random
): MilitaryBattleSession {
  if (session.outcome !== 'ongoing') return session;

  const order = session.orders.find((o) => o.id === orderId);
  if (!order) return session;
  if (session.tacticalResource < order.resourceCost) return session;

  const intentDef = COMBAT_CATALOG.enemyIntents[session.enemyIntent];
  const countered =
    order.countersIntent === session.enemyIntent ||
    (order.role === 'special' && session.enemyIntent === 'vulnerable_opening');

  // Critical hit determination (player crits reward tactical counters, momentum & decisive finishers)
  const orinCritBonus = countered && session.wing === 'orin' ? 0.12 : 0;
  const playerCritChance =
    (countered
      ? order.role === 'special'
        ? 0.65
        : session.momentum >= 25
          ? 0.52
          : 0.36
      : order.role === 'special'
        ? 0.3
        : 0.08) + orinCritBonus;
  const playerCritical = rng() < playerCritChance;

  // Player damage calculation
  const variance = 0.9 + rng() * 0.22; // 0.90x to 1.12x
  const momentumMult = 1 + session.momentum / 200; // up to +50% at 100 momentum
  const counterDamageMult = countered ? 1.35 : 1.0;
  const critDamageMult = playerCritical ? 1.25 : 1.0;
  const enemyMitigationMult = countered && session.enemyIntent === 'defensive_brace'
    ? 1.15
    : intentDef.incomingDamageMult;
  const rennOpeningBonus = session.wing === 'renn' && session.round === 1 ? 5 : 0;

  const rawPlayerDamage =
    (order.baseDamage + session.playerAttackBonus + rennOpeningBonus) *
    variance *
    momentumMult *
    counterDamageMult *
    critDamageMult *
    enemyMitigationMult;
  const damageDealt = Math.max(4, Math.round(rawPlayerDamage));

  // Enemy critical hit check (un-countered heavy assaults or flank surges can land heavy crits)
  const enemyCritChance = countered
    ? 0
    : session.enemyIntent === 'heavy_assault' || session.enemyIntent === 'flank_surge'
      ? 0.26
      : 0.08;
  const enemyCritical = rng() < enemyCritChance;

  // Enemy damage calculation
  const enemyVariance = 0.88 + rng() * 0.24;
  const counterDefenseBonus = countered ? 0.32 : 0;
  const solShieldBonus = session.wing === 'sol' ? 0.06 : 0;
  const totalDefense = Math.min(
    0.82,
    order.defensePct + session.playerDefenseBonus / 100 + counterDefenseBonus + solShieldBonus
  );
  const rawEnemyDamage =
    session.deployment.enemyPower *
    intentDef.damageMult *
    (enemyCritical ? 1.22 : 1.0) *
    enemyVariance *
    (1 - totalDefense);
  const damageTaken = Math.max(2, Math.round(rawEnemyDamage));

  // Restore (shields / unit morale)
  const restored = order.selfRestore > 0 ? Math.round(order.selfRestore * (countered ? 1.25 : 1)) : 0;

  const nextEnemyIntegrity = clamp(
    session.enemyIntegrity - damageDealt,
    0,
    session.enemyMaxIntegrity
  );
  const nextPlayerIntegrity = clamp(
    session.playerIntegrity - damageTaken + restored,
    0,
    session.playerMaxIntegrity
  );
  const nextResource = clamp(
    session.tacticalResource - order.resourceCost + order.resourceGain,
    0,
    session.maxTacticalResource
  );
  const nextMomentum = clamp(
    session.momentum + order.momentumGain + (countered ? 12 : 0) + (playerCritical ? 6 : 0) - (order.role === 'special' ? 15 : 0),
    0,
    100
  );

  let nextOutcome: MilitaryBattleSession['outcome'] = 'ongoing';
  if (nextEnemyIntegrity <= 0) {
    nextOutcome = 'victory';
  } else if (nextPlayerIntegrity <= 0) {
    nextOutcome = 'defeat';
  } else if (session.round >= session.maxRounds) {
    const playerPct = nextPlayerIntegrity / session.playerMaxIntegrity;
    const enemyPct = nextEnemyIntegrity / session.enemyMaxIntegrity;
    nextOutcome = playerPct >= enemyPct ? 'victory' : 'defeat';
  }

  const prevStats = session.stats ?? createDefaultBattleStats();
  const nextStats: MilitaryBattleStats = {
    damageDealt: prevStats.damageDealt + damageDealt,
    damageTaken: prevStats.damageTaken + damageTaken,
    integrityRestored: prevStats.integrityRestored + restored,
    countersLanded: prevStats.countersLanded + (countered ? 1 : 0),
    countersAttempted: prevStats.countersAttempted + 1,
    criticalHitsLanded: prevStats.criticalHitsLanded + (playerCritical ? 1 : 0),
    criticalHitsTaken: prevStats.criticalHitsTaken + (enemyCritical ? 1 : 0),
    highestSingleHit: Math.max(prevStats.highestSingleHit, damageDealt),
    roundsFought: prevStats.roundsFought + 1,
  };

  const prefixParts: string[] = [];
  if (playerCritical) prefixParts.push('CRITICAL HIT!');
  if (countered) prefixParts.push('TACTICAL COUNTER!');
  const prefixText = prefixParts.length > 0 ? `${prefixParts.join(' ')} ` : '';
  const enemyCritText = enemyCritical ? ' [Enemy Critical!]' : '';
  const restoreText =
    restored > 0
      ? ` Recovered +${restored} ${session.theater === 'space' ? 'Shields' : 'Readiness'}.`
      : '';
  const summary = `${prefixText}${order.title} dealt ${damageDealt} dmg against ${session.enemyIntentLabel} (took ${damageTaken} dmg${enemyCritText}).${restoreText}`;

  const logEntry: MilitaryRoundLogEntry = {
    round: session.round,
    orderTitle: order.title,
    enemyIntentLabel: session.enemyIntentLabel,
    countered,
    playerCritical,
    enemyCritical,
    damageDealt,
    damageTaken,
    restored,
    summary,
  };

  const nextRound = nextOutcome === 'ongoing' ? session.round + 1 : session.round;
  const nextIntent =
    nextOutcome === 'ongoing'
      ? pickEnemyIntent(session.theater, nextRound, rng, session.enemyIntent)
      : {
          intent: session.enemyIntent,
          label: session.enemyIntentLabel,
          warning: session.enemyIntentWarning,
        };

  return {
    ...session,
    round: nextRound,
    playerIntegrity: nextPlayerIntegrity,
    enemyIntegrity: nextEnemyIntegrity,
    tacticalResource: nextResource,
    momentum: nextMomentum,
    enemyIntent: nextIntent.intent,
    enemyIntentLabel: nextIntent.label,
    enemyIntentWarning: nextIntent.warning,
    log: [logEntry, ...session.log],
    stats: nextStats,
    outcome: nextOutcome,
  };
}

/**
 * Executes an orderly tactical retreat so commanders can save their lives and avoid injury.
 */
export function retreatFromMilitaryBattle(
  session: MilitaryBattleSession
): MilitaryBattleSession {
  if (session.outcome !== 'ongoing') return session;
  const retreatEntry: MilitaryRoundLogEntry = {
    round: session.round,
    orderTitle: 'Emergency Tactical Retreat',
    enemyIntentLabel: session.enemyIntentLabel,
    countered: false,
    playerCritical: false,
    enemyCritical: false,
    damageDealt: 0,
    damageTaken: 0,
    restored: 0,
    summary:
      session.theater === 'space'
        ? 'Ordered emergency hyperspace jump to preserve ships and crew.'
        : 'Ordered smoke-screened extraction back to secure allied lines.',
  };
  return {
    ...session,
    log: [retreatEntry, ...session.log],
    outcome: 'retreat',
  };
}

function evaluateNewMedal(
  theater: MilitaryTheater,
  scale: MilitaryCommandScale,
  difficulty: MilitaryDeploymentOption['difficulty'],
  playerIntegrityPct: number,
  nextTheaterWins: number,
  existingMedals: MilitaryMedalRecord[],
  year: number,
  battleTitle: string
): MilitaryMedalRecord | null {
  const ownedIds = new Set(existingMedals.map((m) => m.id));
  const candidates = COMBAT_CATALOG.medals.filter((m) => m.theater === theater && !ownedIds.has(m.id));

  for (const medal of candidates) {
    const qualified =
      (medal.condition === 'first_win' && nextTheaterWins >= 1) ||
      (medal.condition === 'three_wins' && nextTheaterWins >= 3) ||
      (medal.condition === 'decisive_win' && playerIntegrityPct >= 0.75) ||
      (medal.condition === 'high_command_win' &&
        (scale === 'high_command' || difficulty === 'elite'));

    if (qualified) {
      return {
        id: medal.id,
        name: medal.name,
        theater: medal.theater,
        description: medal.description,
        awardedYear: year,
        battleTitle,
      };
    }
  }
  return null;
}

/**
 * Commits a completed Space or Ground battle session into CharacterState:
 * awards credits, promotion merit, stat growth, medals, galactic warfront shifts,
 * or combat injuries, and writes a unique chronicle record.
 */
export function applyMilitaryBattleOutcome(
  state: CharacterState,
  session: MilitaryBattleSession,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): MilitaryBattleCommitResult {
  const outcome: Exclude<MilitaryBattleSession['outcome'], 'ongoing'> =
    session.outcome === 'ongoing' ? 'retreat' : session.outcome;

  const mc = ensureMilitaryCombatState(state.militaryCombat);
  const campaign = session.deployment.front && checkedOrder(state,catalog,session.deployment);
  if(mc.receipts?.includes(session.id) ||
     (session.deployment.front && (!campaign || session.wing !== session.deployment.front.wing ||
       session.theater !== session.deployment.theater || session.outcome==='ongoing')) ||
     (session.deployment.beacon && !currentPlan(state,catalog,session.deployment))) return { state,summary:{
    outcome,creditsDelta:0,meritDelta:0,repDelta:0,repairCost:0,warfrontNote:null,newMedal:null,
    injurySustained:null,headline:'Already in the service record',battleStats:session.stats
  }};
  const gState = ensureGalacticTimelineState(state, catalog);
  const isSurprise = Boolean(session.deployment.isSurpriseEngagement);
  const actionsSpent = isSurprise || state.sandboxRules?.unlimitedActions ? 0 : 1;
  const nextActionsRemaining = Math.max(0, state.actionsRemaining - actionsSpent);

  let creditsDelta = 0;
  let meritDelta = 0;
  let repDelta = 0;
  let repairCost = 0;
  let streakBonusCredits = 0;
  let forgedNpcSummary: string | null = null;
  let statMods: Partial<Record<'combat' | 'intellect' | 'charisma' | 'morale' | 'health', number>> = {};
  let warfrontNote: string | null = null;
  let newMedal: MilitaryMedalRecord | null = null;
  let injurySustained: ActiveInjuryState | null = null;

  const rankTier = Math.max(1, session.rankTier ?? state.highestRankTier ?? 1);
  const battleStats = session.stats ?? createDefaultBattleStats();
  let nextActiveSieges: SectorSiegeRecord[] | undefined = state.activeSieges;
  const nextPower = { ...gState.factionPowerBalance };
  const nextPlanetOverrides = { ...(gState.planetControlOverrides ?? {}) };
  let nextStability = gState.galacticStability;

  let nextMilitary: MilitaryCombatState = {
    ...mc,
    deploymentsUsedThisYear: isSurprise ? mc.deploymentsUsedThisYear : mc.deploymentsUsedThisYear + 1,
    lastSurpriseYear: isSurprise ? state.currentYear : mc.lastSurpriseYear,
    totalDamageDealt: mc.totalDamageDealt + battleStats.damageDealt,
    totalDamageTaken: mc.totalDamageTaken + battleStats.damageTaken,
    totalCountersLanded: mc.totalCountersLanded + battleStats.countersLanded,
    totalRoundsFought: mc.totalRoundsFought + battleStats.roundsFought,
    criticalHitsLanded: mc.criticalHitsLanded + battleStats.criticalHitsLanded,
    highestSingleHit: Math.max(mc.highestSingleHit, battleStats.highestSingleHit),
  };

  if (outcome === 'victory') {
    const surpriseBonusMult = isSurprise ? 1.25 : 1.0;
    const objectiveSalvageMult = session.objectiveId === 'salvage_intel' ? 1.25 : 1.0;
    const nextStreak = mc.currentStreak + 1;
    const streakSteps = Math.min(3, Math.max(0, nextStreak - 1));
    const baseCredits = Math.round(session.deployment.rewardCredits * surpriseBonusMult * objectiveSalvageMult);
    streakBonusCredits = streakSteps > 0 ? Math.round(baseCredits * streakSteps * 0.15) : 0;
    creditsDelta = baseCredits + streakBonusCredits;
    meritDelta =
      Math.round(session.deployment.rewardMerit * surpriseBonusMult) +
      (nextStreak >= 3 ? 1 : 0) +
      (session.objectiveId === 'secure_primary' ? 2 : 0);
    repDelta = Math.round(
      session.deployment.rewardRep *
        surpriseBonusMult *
        (session.objectiveId === 'secure_primary' ? 1.2 : 1.0)
    );
    statMods =
      session.theater === 'space'
        ? {
            intellect: 3,
            combat: 2,
            charisma: 2,
            morale: 5,
            ...(session.objectiveId === 'protect_squad' ? { health: 6 } : {}),
          }
        : {
            combat: 3,
            intellect: 2,
            charisma: 2,
            morale: 5,
            ...(session.objectiveId === 'protect_squad' ? { health: 6 } : {}),
          };

    const nextSpaceWins = mc.spaceWins + (session.theater === 'space' ? 1 : 0);
    const nextGroundWins = mc.groundWins + (session.theater === 'ground' ? 1 : 0);
    const playerPct = session.playerIntegrity / Math.max(1, session.playerMaxIntegrity);

    newMedal = evaluateNewMedal(
      session.theater,
      session.scale,
      session.deployment.difficulty,
      playerPct,
      session.theater === 'space' ? nextSpaceWins : nextGroundWins,
      mc.medals,
      state.currentYear,
      session.deployment.title
    );

    nextMilitary = {
      ...nextMilitary,
      battlesWon: mc.battlesWon + 1,
      spaceWins: nextSpaceWins,
      groundWins: nextGroundWins,
      currentStreak: nextStreak,
      bestStreak: Math.max(mc.bestStreak, nextStreak),
      medals: newMedal ? [newMedal, ...mc.medals] : mc.medals,
    };

    // Galactic warfront shift: push active sieges, boost faction hegemony, and capture border worlds on Elite wins
    const hegemonyGain = session.deployment.hegemonyShift;
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) + hegemonyGain, 5, 100);
    nextStability = clamp(nextStability + 2, 0, 100);

    if (Array.isArray(state.activeSieges) && state.activeSieges.length > 0) {
      let shiftedPlanet: string | null = null;
      nextActiveSieges = state.activeSieges.map((s) => {
        if (
          !shiftedPlanet &&
          (session.deployment.beacon || campaign
            ? s.planetId === session.deployment.targetPlanetId &&
              (s.defenderFactionId === state.factionId || s.attackerFactionId === state.factionId)
            : s.planetId === session.deployment.targetPlanetId ||
            s.defenderFactionId === state.factionId ||
            s.attackerFactionId === state.factionId)
        ) {
          shiftedPlanet = s.planetName;
          const delta =
            s.defenderFactionId === state.factionId
              ? -session.deployment.warfrontShift
              : session.deployment.warfrontShift;
          return {
            ...s,
            warfrontProgress: clamp(s.warfrontProgress + delta, 5, 95),
          };
        }
        return s;
      });
      if (shiftedPlanet) {
        warfrontNote = `Shifted ${shiftedPlanet} warfront by ${session.deployment.warfrontShift}% and +${hegemonyGain}% Faction Hegemony.`;
      }
    }

    // Elite victories on non-allied worlds flip sector control live on the Galaxy Holomap
    if (
      !warfrontNote && !campaign && !session.deployment.beacon && state.sandboxRules?.history !== 'fixed' &&
      session.deployment.difficulty === 'elite' &&
      session.deployment.targetPlanetId
    ) {
      const targetPlanet = catalog.planets.find((p) => p.id === session.deployment.targetPlanetId);
      const currentOwner =
        nextPlanetOverrides[session.deployment.targetPlanetId] ??
        targetPlanet?.controlling_faction_by_era?.[state.eraId];
      if (targetPlanet && currentOwner && currentOwner !== state.factionId) {
        nextPlanetOverrides[targetPlanet.id] = state.factionId;
        warfrontNote = `Secured ${targetPlanet.name} for your faction on the Galaxy Map (+${hegemonyGain}% Hegemony).`;
      }
    }

    if (!warfrontNote) {
      warfrontNote = `Boosted Faction Hegemony +${hegemonyGain}% and Galactic Stability +2.`;
    }
  } else if (outcome === 'defeat') {
    const rawRepairCost = computeMilitaryDefeatRepairCost(session.deployment.difficulty, rankTier);
    const salvageOffset = session.objectiveId === 'salvage_intel' ? 140 : 0;
    repairCost = Math.max(0, Math.min(Math.max(0, state.credits), rawRepairCost) - salvageOffset);
    creditsDelta = -repairCost;
    meritDelta = -5;
    repDelta = session.objectiveId === 'secure_primary' ? -4 : -5;
    statMods = {
      combat: 1,
      morale: -9,
      health: session.objectiveId === 'protect_squad' ? -3 : -8,
    };

    nextMilitary = {
      ...nextMilitary,
      battlesLost: mc.battlesLost + 1,
      currentStreak: 0,
    };

    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) - 2, 5, 100);
    warfrontNote = 'Enemy forces seized local initiative (-2% Faction Hegemony).';

    // Bounded combat injury check (only if not already injured)
    const medbayReduction = session.shipBayBuffs?.medbayTier === 3 ? 0.12 : session.shipBayBuffs?.medbayTier === 2 ? 0.05 : 0;
    const baseInjuryChance = Math.max(0.08, (session.deployment.difficulty === 'elite' ? 0.5 : 0.35) - medbayReduction);
    const injuryChance = session.objectiveId === 'protect_squad' ? baseInjuryChance * 0.5 : baseInjuryChance;
    if (!state.activeInjury && rng() < injuryChance) {
      const pool = COMBAT_CATALOG.injuries[session.theater];
      const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0];
      if (chosen) {
        injurySustained = {
          id: `inj_mil_${session.theater}_${state.currentYear}`,
          name: chosen.name,
          severity: chosen.severity,
          sustainedYear: state.currentYear,
          healthPenalty: chosen.healthPenalty,
          combatPenalty: chosen.combatPenalty,
          description: chosen.description,
        };
      }
    }
  } else {
    // Tactical Retreat — preserves life & avoids combat injury, but incurs extraction & refuel costs
    const rawRetreatCost = computeMilitaryRetreatCost(rankTier);
    const salvageOffset = session.objectiveId === 'salvage_intel' ? 140 : 0;
    repairCost = Math.max(0, Math.min(Math.max(0, state.credits), rawRetreatCost) - salvageOffset);
    creditsDelta = -repairCost;
    meritDelta = -2;
    repDelta = session.objectiveId === 'secure_primary' ? -2 : -3;
    statMods = {
      morale: -3,
      ...(session.objectiveId === 'protect_squad' ? { health: 4 } : {}),
    };

    nextMilitary = {
      ...nextMilitary,
      battlesRetreated: mc.battlesRetreated + 1,
      currentStreak: 0,
    };
    warfrontNote = 'Orderly extraction preserved unit survival without combat casualties.';
  }

  const scaled = applyScaledStatMods(state, statMods);
  const nextCredits = Math.max(0, state.credits + creditsDelta);
  const nextMerit = clamp((state.promotionMerit ?? 0) + meritDelta, 0, 100);
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
  };

  let stateWithNpcMemory: CharacterState = state;
  const unresolvedCount = getUnresolvedNpcMemories(state).length;
  if (unresolvedCount < 10 && (outcome === 'defeat' || (outcome === 'victory' && session.deployment.difficulty === 'elite'))) {
    const npcName = generateRandomCitizenName(undefined, rng, {
      factionId: state.factionId,
      eraId: state.eraId,
      style: 'species_era',
    });
    const isRival = outcome === 'defeat';
    const role = isRival
      ? session.theater === 'space'
        ? `${session.deployment.enemyFactionName} Flotilla Commander`
        : `${session.deployment.enemyFactionName} Assault Commander`
      : session.theater === 'space'
        ? 'Veteran Squadron Wingman'
        : 'Frontline Shock Sergeant';
    const summary = isRival
      ? `Outmaneuvered your command during ${session.deployment.title} at ${session.deployment.locationName}.`
      : `Held the line beside you during ${session.deployment.title} at ${session.deployment.locationName}.`;
    stateWithNpcMemory = recordNpcMemory(state, {
      npcName,
      role,
      factionId: state.factionId,
      planetId: session.deployment.targetPlanetId ?? state.currentPlanetId,
      kind: isRival ? 'rivalry' : 'alliance',
      intensity: isRival ? 84 : 74,
      originAge: state.age,
      originYear: state.currentYear,
      summary,
      minWaitYears: 4,
      arcStage: 1,
    });
    forgedNpcSummary = isRival
      ? `Sworn battlefield rivalry with ${npcName} (${role}) — expect a reckoning in future years.`
      : `Forged a wartime bond with ${npcName} (${role}) — they will remember your command.`;
  }

  const theaterTag = session.theater === 'space' ? 'Space Combat' : 'Ground Combat';
  const headline =
    outcome === 'victory'
      ? `${theaterTag} Victory — ${session.deployment.title}`
      : outcome === 'defeat'
        ? `${theaterTag} Defeat — ${session.deployment.title}`
        : `${theaterTag} Tactical Retreat — ${session.deployment.title}`;

  const bodyParts = [
    `[${theaterTag} · ${session.deployment.locationName} · ${formatYear(state.currentYear)}]`,
    `Engaged ${session.deployment.enemyForceName} (${session.deployment.enemyFactionName}) over ${session.round} round${session.round === 1 ? '' : 's'} (${battleStats.damageDealt} dmg dealt, ${battleStats.countersLanded} counters, ${battleStats.criticalHitsLanded} crits).`,
  ];
  if (creditsDelta > 0) {
    bodyParts.push(
      streakBonusCredits > 0
        ? `+${creditsDelta.toLocaleString()} cr combat stipend (includes +${streakBonusCredits.toLocaleString()} cr win-streak salvage).`
        : `+${creditsDelta.toLocaleString()} cr combat stipend.`
    );
  } else if (repairCost > 0) {
    bodyParts.push(
      outcome === 'defeat'
        ? `-${repairCost.toLocaleString()} cr emergency hull & medevac repairs.`
        : `-${repairCost.toLocaleString()} cr tactical extraction & refuel cost.`
    );
  }
  if (meritDelta !== 0) bodyParts.push(`${meritDelta > 0 ? '+' : ''}${meritDelta} Duty Merit.`);
  if (warfrontNote) bodyParts.push(warfrontNote);
  if (newMedal) bodyParts.push(`Awarded ${newMedal.name}!`);
  if (injurySustained) bodyParts.push(`Sustained ${injurySustained.name} — seek Bacta therapy.`);
  if (forgedNpcSummary) bodyParts.push(forgedNpcSummary);
  nextMilitary.receipts = [session.id, ...(mc.receipts ?? [])].slice(0, 40);
  const squadSnapshot = ensureMilitarySquadmates(state);
  const partner = supportOptions(state).find((v) => v.id === session.wing);
  if (partner && partner.rest === 0 && partner.status !== 'kia') {
    const wounded = outcome === 'defeat';
    const tours = partner.tours + 1;
    const lastPost = session.deployment.locationName;
    const isKia =
      wounded &&
      session.deployment.difficulty === 'elite' &&
      session.objectiveId !== 'protect_squad' &&
      rng() < 0.14;
    const trustDelta =
      (outcome === 'victory' ? 6 : outcome === 'retreat' ? 2 : -4) +
      (session.objectiveId === 'protect_squad' ? 10 : 0);
    const stabilizedByMedbay =
      wounded && session.objectiveId === 'protect_squad' && session.shipBayBuffs?.medbayTier === 3;
    const readyYear = state.currentYear + (wounded && !stabilizedByMedbay ? 1 : 0);

    nextMilitary.wingRecord = {
      ...mc.wingRecord,
      [partner.id]: {
        tours,
        lastPost,
        readyYear,
      },
    };
    nextMilitary.squadmates = squadSnapshot.map((sq) =>
      sq.id === partner.id
        ? {
            ...sq,
            tours,
            lastPost,
            readyYear,
            trust: clamp(sq.trust + trustDelta, 0, 100),
            status: isKia ? 'kia' : wounded && !stabilizedByMedbay ? 'wounded' : 'ready',
            ...(isKia ? { kiaYear: state.currentYear, kiaLocation: lastPost } : {}),
          }
        : sq
    );

    if (isKia) {
      const memorial: MilitaryKiaMemorial = {
        squadmateId: partner.id,
        name: partner.name,
        species: partner.species,
        role: partner.role,
        toursCompleted: tours,
        year: state.currentYear,
        locationName: lastPost,
        battleTitle: session.deployment.title,
      };
      nextMilitary.kiaMemorials = [memorial, ...(mc.kiaMemorials ?? [])].slice(0, 20);
      bodyParts.push(
        `${partner.name} fell in action at ${lastPost} after ${tours} tour${tours === 1 ? '' : 's'} — remembered on the Squad Memorial Wall.`
      );
    } else {
      bodyParts.push(
        partner.name +
          ' · ' +
          lastPost +
          ' · ' +
          tours +
          ' deployments. ' +
          (campaign && wounded && session.objectiveId !== 'protect_squad'
            ? 'Contact lost during extraction.'
            : wounded
            ? stabilizedByMedbay
              ? 'Stabilized in Tier-3 Bacta Med-Bay.'
              : 'Wounded. Returns next year.'
            : outcome === 'retreat'
              ? 'Extracted alive. Objective lost.'
              : 'Returned to duty.')
      );
    }
  } else {
    nextMilitary.squadmates = squadSnapshot;
  }

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_mil_${session.theater}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: outcome === 'victory' ? 'career' : 'warning',
    title: headline,
    body: bodyParts.join(' '),
  };

  const nextState: CharacterState = {
    ...stateWithNpcMemory,
    actionsRemaining: nextActionsRemaining,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    promotionMerit: nextMerit,
    factionRep: nextRep,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    activeSieges: nextActiveSieges,
    activeInjury: injurySustained ?? state.activeInjury ?? null,
    galacticState: {
      ...gState,
      galacticStability: nextStability,
      factionPowerBalance: nextPower,
      planetControlOverrides: nextPlanetOverrides,
    },
    militaryCombat: nextMilitary,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  return {
    state: campaign ? settleFront(state,nextState,catalog,session,campaign,repairCost) :
      session.deployment.beacon ? settleBeacon(state,nextState,catalog,session) : nextState,
    summary: {
      outcome,
      creditsDelta,
      meritDelta,
      repDelta,
      warfrontNote,
      newMedal,
      injurySustained,
      headline,
      battleStats,
      repairCost,
      streakBonusCredits,
      forgedNpcSummary,
    },
  };
}

/**
 * Checks whether aging up triggers a Wartime Surprise Engagement for an active military character.
 */
export function rollWartimeSurpriseEngagement(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): WartimeSurpriseEngagement | null {
  if (!state.alive || state.prison || state.age < 16 || !state.currentJobId) return null;

  const job = catalog.jobs.find((j) => j.id === state.currentJobId) ?? null;
  const branch = classifyMilitaryCareer(job);
  if (!branch) return null;

  const mc = ensureMilitaryCombatState(state.militaryCombat);
  // Respect a 3-year cooldown between surprise wartime flashpoints
  if (mc.lastSurpriseYear !== null && state.currentYear - mc.lastSurpriseYear < 3) {
    return null;
  }

  const hasActiveSiege = (state.activeSieges ?? []).some(
    (s) => s.defenderFactionId === state.factionId || s.attackerFactionId === state.factionId
  );
  const gState = ensureGalacticTimelineState(state, catalog);
  const lowStability = gState.galacticStability <= 62;
  const highRiskJob = (job?.risk_level ?? 0) >= 35;

  const triggerChance = hasActiveSiege ? 0.42 : lowStability || highRiskJob ? 0.24 : 0.14;
  if (rng() >= triggerChance) return null;

  const theater: MilitaryTheater =
    branch === 'navy' ? 'space' : branch === 'army' ? 'ground' : rng() < 0.5 ? 'space' : 'ground';

  const deployments = getAvailableMilitaryDeployments(state, catalog, theater);
  const chosen = deployments[Math.min(deployments.length - 1, Math.floor(rng() * deployments.length))];
  if (!chosen) return null;

  const rankTier = Math.max(1, job?.rankTier ?? state.highestRankTier ?? 1);
  const scale = getCombatCommandScale(rankTier);

  const surpriseDeployment: MilitaryDeploymentOption = {
    ...chosen,
    id: `surprise_${chosen.id}`,
    title: `Flashpoint: ${chosen.title}`,
    isSurpriseEngagement: true,
  };

  return {
    deployment: surpriseDeployment,
    scale,
    branch,
    alertHeadline:
      theater === 'space'
        ? `Red Alert — Hostile Fleet Detected Over ${chosen.locationName.replace(/^Orbit of /i, '')}`
        : `Flashpoint Alert — Enemy Ground Assault at ${chosen.locationName}`,
    alertBody: `${chosen.enemyForceName} (${chosen.enemyFactionName}) has launched a surprise offensive. Take immediate ${
      theater === 'space' ? 'orbital fleet' : 'ground combat'
    } command for +25% bonus warfront & merit rewards, or hold in reserve.`,
  };
}

/**
 * Cleanly resolves declining a Wartime Surprise Engagement (Hold Reserve / Delegate).
 */
export function declineWartimeSurpriseEngagement(
  state: CharacterState,
  alert: WartimeSurpriseEngagement
): CharacterState {
  const mc = ensureMilitaryCombatState(state.militaryCombat);
  const nextRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) - 3, -100, 100),
  };
  const nextMerit = clamp((state.promotionMerit ?? 0) - 2, 0, 100);
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_mil_reserve', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Held Reserve — ${alert.deployment.title}`,
    body: `[${formatYear(state.currentYear)}] Delegated immediate response against ${alert.deployment.enemyForceName} to sector reserves (-3 Standing, -2 Duty Merit).`,
  };

  return {
    ...state,
    promotionMerit: nextMerit,
    factionRep: nextRep,
    militaryCombat: {
      ...mc,
      lastSurpriseYear: state.currentYear,
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
}
