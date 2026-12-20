import { clamp, formatGalacticYear, makeLogId } from './enginePrimitives';
import { recordLivingMemory } from './storyEngine';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  HoloNetNewsItem,
} from './types';

export type LivingGalaxyRoleLens = 'military' | 'merchant' | 'civilian';

export type WorldConditionKind =
  | 'stable'
  | 'blockade'
  | 'shortage'
  | 'famine'
  | 'rebellion'
  | 'migration'
  | 'boom'
  | 'government_shift';

export type LivingGalaxyStage =
  | 'youth_bond'
  | 'blockade_crisis'
  | 'tribunal_aftermath'
  | 'witness_return'
  | 'rebellion_ask'
  | 'classified_orders'
  | 'heir_reckoning';

export type LivingGalaxyNpcRole =
  | 'childhood_friend'
  | 'civilian_witness'
  | 'commanding_officer'
  | 'local_broker';

export interface AutonomousNpcHistoryEntry {
  year: number;
  age: number;
  summary: string;
  causedBy?: string;
}

export interface AutonomousNpc {
  id: string;
  name: string;
  role: LivingGalaxyNpcRole;
  roleLabel: string;
  homePlanetId: string;
  currentPlanetId: string;
  currentPlanetName: string;
  factionId: string;
  factionName: string;
  career: string;
  rankTier: number;
  ambition: string;
  fear: string;
  personality: string;
  loyalty: number; // -100..100 toward their faction/institution
  trust: number; // -100..100 toward the player
  income: number;
  savings: number;
  familyStatus: string;
  secret: string;
  rivalName: string;
  alive: boolean;
  age: number;
  deathYear: number | null;
  deathCause: string | null;
  lastAutonomousAction: string;
  history: AutonomousNpcHistoryEntry[];
}

export interface WorldConditionRecord {
  planetId: string;
  planetName: string;
  kind: WorldConditionKind;
  label: string;
  severity: 'low' | 'moderate' | 'high';
  startedYear: number;
  expiresYear: number;
  priceMultiplier: number; // e.g. 1.24 => +24% living cost
  salaryMultiplier: number; // e.g. 0.90 => -10% civilian pay
  travelRisk: number; // 0..100
  rulingFactionId: string;
  rulingFactionName: string;
  headline: string;
  summary: string;
  causedBy: string;
}

export interface TraceableDecisionRecord {
  id: string;
  stage: LivingGalaxyStage;
  year: number;
  age: number;
  planetId: string;
  planetName: string;
  roleLens: LivingGalaxyRoleLens;
  title: string;
  choiceId: string;
  choiceLabel: string;
  outcome: 'success' | 'mixed' | 'failed' | 'refused' | 'complied';
  summary: string;
  whyItMatters: string;
  peopleInvolved: string[];
  witnessIds: string[];
  immediateDeltaSummary: string;
}

export interface LivingGalaxyChoiceOption {
  id: string;
  label: string;
  summary: string;
  riskPreview: {
    civilians: string;
    supplies: string;
    trust: string;
    rank: string;
  };
  disabled?: boolean;
  disabledReason?: string;
}

export interface LivingGalaxyActiveBeat {
  id: string;
  stage: LivingGalaxyStage;
  year: number;
  planetId: string;
  planetName: string;
  roleLens: LivingGalaxyRoleLens;
  title: string;
  eyebrow: string;
  briefing: string;
  whyTriggered: string;
  featuredNpcIds: string[];
  choices: LivingGalaxyChoiceOption[];
}

export interface FuneralWitnessAccount {
  speakerId: string;
  speakerName: string;
  speakerRole: string;
  aliveAtFuneral: boolean;
  perspective: string;
  quote: string;
}

export interface InheritedClassifiedRecord {
  parentName: string;
  parentEraId: string;
  decisionYear: number;
  planetName: string;
  choiceLabel: string;
  outcome: TraceableDecisionRecord['outcome'];
  classifiedSummary: string;
  sealedStatus: 'unsealed' | 'sealed' | 'burned';
  funeralAccounts: FuneralWitnessAccount[];
}

export interface LivingGalaxyFeedback {
  year: number;
  title: string;
  summary: string;
  whoChangedMind: string;
  whatNext: string;
}

export interface LivingGalaxy5State {
  version: 5;
  contestedPlanetId: string;
  contestedPlanetName: string;
  opposingFactionId: string;
  opposingFactionName: string;
  lastTickYear: number;
  worldConditions: Record<string, WorldConditionRecord>;
  npcs: AutonomousNpc[];
  decisions: TraceableDecisionRecord[];
  firedBeatIds: string[];
  resolvedStages: LivingGalaxyStage[];
  activeBeat: LivingGalaxyActiveBeat | null;
  blockadeChoiceId: string | null;
  blockadeOutcome: TraceableDecisionRecord['outcome'] | null;
  blockadeYear: number | null;
  classifiedOrderSummary: string | null;
  classifiedStatus: 'none' | 'sealed' | 'unsealed' | 'burned';
  funeralAccounts: FuneralWitnessAccount[];
  inheritedLegacy: InheritedClassifiedRecord | null;
  lastFeedback: LivingGalaxyFeedback | null;
  worldHistory: Array<{
    year: number;
    planetName: string;
    kind: WorldConditionKind;
    summary: string;
    causedBy: string;
  }>;
}

export interface LivingGalaxyEconomyEffect {
  livingCostMultiplier: number;
  salaryMultiplier: number;
  travelRisk: number;
  activeCondition: WorldConditionRecord | null;
}

export interface LivingGalaxyDashboardBrief {
  currentPlanetName: string;
  currentCondition: WorldConditionRecord | null;
  contestedCondition: WorldConditionRecord | null;
  roleLens: LivingGalaxyRoleLens;
  roleLensLabel: string;
  activeBeat: LivingGalaxyActiveBeat | null;
  closestPeople: AutonomousNpc[];
  recentDecisions: TraceableDecisionRecord[];
  worldHistory: LivingGalaxy5State['worldHistory'];
  inheritedLegacy: InheritedClassifiedRecord | null;
  funeralAccounts: FuneralWitnessAccount[];
  lastFeedback: LivingGalaxyFeedback | null;
  nextMilestoneHint: string;
}

type RngFn = () => number;

const FRIEND_NAMES = [
  'Tarin Solis',
  'Kaelen Vane',
  'Maren Ordo',
  'Daxen Merrick',
  'Sora Valen',
  'Corin Halcyon',
];

const WITNESS_NAMES = [
  'Dr. Sela Renn',
  'Councilor Nara Korr',
  'Tovan Dray',
  'Dr. Lyra Tann',
  'Rennik Vos',
  'Brea Kast',
];

const OFFICER_NAMES = [
  'Commander Halric Voss',
  'Captain Oren Krell',
  'Commodore Vexen Tal',
  'Prefect Jorak Nale',
  'Captain Mirra Dant',
];

const BROKER_NAMES = [
  'Jessa Vale',
  'Rollo Fenn',
  'Kira Hesk',
  'Daro Pell',
  'Venni Sorr',
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickFrom<T>(list: readonly T[], seed: number): T {
  return list[Math.abs(seed) % list.length];
}

function getPlanetName(catalog: GameCatalog, planetId: string, fallback?: string): string {
  return (
    catalog.planets?.find((p) => p.id === planetId)?.name ??
    fallback ??
    planetId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function getFactionName(catalog: GameCatalog, factionId: string): string {
  return (
    catalog.factions?.find((f) => f.id === factionId)?.name ??
    factionId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function pickOpposingFaction(state: CharacterState, catalog: GameCatalog): { id: string; name: string } {
  const factions = catalog.factions ?? [];
  const current = factions.find((f) => f.id === state.factionId);
  const eraFactions = factions.filter(
    (f) => f.id !== state.factionId && (!f.eras?.length || f.eras.includes(state.eraId))
  );
  const preferredOpposites: Record<string, string[]> = {
    galactic_republic: ['cis', 'sith_empire', 'hutt_cartel'],
    jedi_order: ['cis', 'sith_empire', 'galactic_empire'],
    cis: ['galactic_republic', 'jedi_order'],
    galactic_empire: ['rebel_alliance', 'new_republic', 'mandalorians'],
    rebel_alliance: ['galactic_empire', 'first_order'],
    new_republic: ['first_order', 'imperial_remnant', 'yuuzhan_vong'],
    first_order: ['resistance', 'new_republic'],
    resistance: ['first_order'],
    old_republic: ['sith_empire', 'mandalorians'],
    sith_empire: ['old_republic', 'galactic_republic'],
  };

  const candidates = preferredOpposites[state.factionId] ?? [];
  for (const id of candidates) {
    const found = factions.find((f) => f.id === id);
    if (found) return { id: found.id, name: found.name };
  }
  const fallback = eraFactions[0] ?? factions.find((f) => f.id !== current?.id);
  if (fallback) return { id: fallback.id, name: fallback.name };
  return { id: 'outer_rim_coalition', name: 'Outer Rim Directorate' };
}

export function detectRoleLens(state: CharacterState, catalog: GameCatalog): LivingGalaxyRoleLens {
  const job = state.currentJobId
    ? catalog.jobs?.find((j) => j.id === state.currentJobId)
    : undefined;
  const text = `${job?.id ?? ''} ${job?.title ?? ''} ${job?.faction ?? ''}`.toLowerCase();

  if (
    /military|navy|fleet|admiral|captain|officer|trooper|pilot|soldier|commander|guard|jedi|sith|knight|mandalorian|bounty|security|inquisitor|ranger/.test(
      text
    ) ||
    Boolean(state.beacon) ||
    Boolean(state.pendingCourtMartial)
  ) {
    return 'military';
  }
  if (
    /merchant|trader|smuggl|freight|cargo|captain|broker|shipping|corporate|guild|pilot|exec|banker|commerce/.test(
      text
    ) ||
    (state.ownedStarshipIds?.length ?? 0) > 0 ||
    Boolean(state.winds?.manifest)
  ) {
    return 'merchant';
  }
  return 'civilian';
}

export function getRoleLensLabel(lens: LivingGalaxyRoleLens): string {
  switch (lens) {
    case 'military':
      return 'Military Officer Lens';
    case 'merchant':
      return 'Merchant & Spacer Lens';
    case 'civilian':
      return 'Civilian Resident Lens';
  }
}

function makeWorldCondition(
  planetId: string,
  planetName: string,
  kind: WorldConditionKind,
  startedYear: number,
  durationYears: number,
  rulingFactionId: string,
  rulingFactionName: string,
  causedBy: string
): WorldConditionRecord {
  const expiresYear = startedYear + Math.max(1, durationYears);
  switch (kind) {
    case 'blockade':
      return {
        planetId,
        planetName,
        kind,
        label: 'Orbital Blockade',
        severity: 'high',
        startedYear,
        expiresYear,
        priceMultiplier: 1.24,
        salaryMultiplier: 0.9,
        travelRisk: 78,
        rulingFactionId,
        rulingFactionName,
        headline: `Orbital Blockade Tightens Over ${planetName}; Essential Prices Surge`,
        summary: `Picket cruisers have sealed commercial approaches to ${planetName}. Food and fuel prices are up 24%, local wages are squeezed, and civilians face supply shortages.`,
        causedBy,
      };
    case 'shortage':
      return {
        planetId,
        planetName,
        kind,
        label: 'Supply Shortage',
        severity: 'moderate',
        startedYear,
        expiresYear,
        priceMultiplier: 1.15,
        salaryMultiplier: 0.95,
        travelRisk: 38,
        rulingFactionId,
        rulingFactionName,
        headline: `Rationing Declared Across ${planetName} Amid Freight Disruptions`,
        summary: `Delayed hyperspace convoys have pushed daily living costs up 15% on ${planetName} and tightened hiring at local ports.`,
        causedBy,
      };
    case 'famine':
      return {
        planetId,
        planetName,
        kind,
        label: 'Humanitarian Famine',
        severity: 'high',
        startedYear,
        expiresYear,
        priceMultiplier: 1.22,
        salaryMultiplier: 0.88,
        travelRisk: 52,
        rulingFactionId,
        rulingFactionName,
        headline: `Relief Agencies Warn of Severe Food Shortages on ${planetName}`,
        summary: `Prolonged disruptions have drained civic grain reserves on ${planetName}, driving prices up 22% and sparking outbound refugee flights.`,
        causedBy,
      };
    case 'rebellion':
      return {
        planetId,
        planetName,
        kind,
        label: 'Sector Rebellion',
        severity: 'high',
        startedYear,
        expiresYear,
        priceMultiplier: 1.14,
        salaryMultiplier: 0.94,
        travelRisk: 68,
        rulingFactionId,
        rulingFactionName,
        headline: `Local Uprising Challenges ${rulingFactionName} Rule on ${planetName}`,
        summary: `Underground cells and civic militias are contesting checkpoints on ${planetName}, unsettling trade and putting security forces on high alert.`,
        causedBy,
      };
    case 'migration':
      return {
        planetId,
        planetName,
        kind,
        label: 'Refugee Migration Wave',
        severity: 'moderate',
        startedYear,
        expiresYear,
        priceMultiplier: 1.07,
        salaryMultiplier: 0.96,
        travelRisk: 24,
        rulingFactionId,
        rulingFactionName,
        headline: `Displaced Families Pour Into ${planetName} Starports`,
        summary: `Thousands of newcomers fleeing rim skirmishes have settled on ${planetName}, crowding housing districts while boosting dockyard demand.`,
        causedBy,
      };
    case 'boom':
      return {
        planetId,
        planetName,
        kind,
        label: 'Reconstruction Boom',
        severity: 'low',
        startedYear,
        expiresYear,
        priceMultiplier: 0.92,
        salaryMultiplier: 1.12,
        travelRisk: 12,
        rulingFactionId,
        rulingFactionName,
        headline: `Trade & Reconstruction Boom Lifts ${planetName} Wages`,
        summary: `Reopened hyperlanes and relief investments have lowered daily costs by 8% and lifted wages by 12% across ${planetName}.`,
        causedBy,
      };
    case 'government_shift':
      return {
        planetId,
        planetName,
        kind,
        label: 'Regime Transition',
        severity: 'moderate',
        startedYear,
        expiresYear,
        priceMultiplier: 1.06,
        salaryMultiplier: 1.0,
        travelRisk: 34,
        rulingFactionId,
        rulingFactionName,
        headline: `${rulingFactionName} Assumes Planetary Administration on ${planetName}`,
        summary: `A new planetary council under ${rulingFactionName} has rewritten port charters and customs tariffs on ${planetName}.`,
        causedBy,
      };
    default:
      return {
        planetId,
        planetName,
        kind: 'stable',
        label: 'Steady Trade Lanes',
        severity: 'low',
        startedYear,
        expiresYear,
        priceMultiplier: 1.0,
        salaryMultiplier: 1.0,
        travelRisk: 10,
        rulingFactionId,
        rulingFactionName,
        headline: `${planetName} Maintains Steady Port Traffic`,
        summary: `Commercial lanes above ${planetName} remain open with normal tariffs and predictable food supplies.`,
        causedBy,
      };
  }
}

function buildInitialNpcs(
  state: CharacterState,
  catalog: GameCatalog,
  contestedPlanetId: string,
  contestedPlanetName: string,
  opposing: { id: string; name: string }
): AutonomousNpc[] {
  const seed = hashSeed(`${state.id}:${state.name}:${contestedPlanetId}:${state.eraId}`);
  const friendName = pickFrom(FRIEND_NAMES, seed);
  const witnessName = pickFrom(WITNESS_NAMES, seed + 1);
  const officerName = pickFrom(OFFICER_NAMES, seed + 2);
  const brokerName = pickFrom(BROKER_NAMES, seed + 3);
  const homeFactionName = getFactionName(catalog, state.factionId);
  const baseAge = Math.max(14, state.age);

  const friendStartsOpposing = state.age >= 22;
  const friendFactionId = friendStartsOpposing ? opposing.id : state.factionId;
  const friendFactionName = friendStartsOpposing ? opposing.name : homeFactionName;
  const friendCareer = friendStartsOpposing
    ? `${opposing.name} Fleet Commander`
    : state.age >= 18
      ? 'Naval Academy Cadet'
      : 'Dockyard Apprentice';

  return [
    {
      id: 'lg5_friend',
      name: friendName,
      role: 'childhood_friend',
      roleLabel: 'Childhood Friend',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: friendFactionId,
      factionName: friendFactionName,
      career: friendCareer,
      rankTier: friendStartsOpposing ? 4 : 1,
      ambition: 'Command a sector fleet and protect home on their own terms',
      fear: 'Watching their homeworld become a pawn in a distant war',
      personality: 'Disciplined, fiercely proud, slow to forgive broken promises',
      loyalty: friendStartsOpposing ? 62 : 44,
      trust: 62,
      income: friendStartsOpposing ? 4800 : 1200,
      savings: friendStartsOpposing ? 9200 : 1600,
      familyStatus: 'Supports younger siblings back on ' + contestedPlanetName,
      secret: `Quietly kept a private comm frequency linking back to ${state.name}`,
      rivalName: officerName,
      alive: true,
      age: baseAge,
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Growing up beside you on ${contestedPlanetName}, studying tactical charts at night.`,
      history: [
        {
          year: state.currentYear,
          age: baseAge,
          summary: `Met as childhood friends on ${contestedPlanetName}.`,
        },
      ],
    },
    {
      id: 'lg5_witness',
      name: witnessName,
      role: 'civilian_witness',
      roleLabel: 'Civic Medic & Assembly Advocate',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: state.factionId,
      factionName: homeFactionName,
      career: 'District Clinic Director',
      rankTier: 2,
      ambition: 'Win a seat on the planetary assembly to safeguard civilian relief',
      fear: 'Losing patients when orbital politics cut off medical shipments',
      personality: 'Principled, sharp-eyed, remembers every debt of conscience',
      loyalty: 50,
      trust: 28,
      income: 2600,
      savings: 4100,
      familyStatus: 'Married with two children in the lower starport ward',
      secret: 'Maintains an unredacted casualty ledger hidden from military censors',
      rivalName: officerName,
      alive: true,
      age: Math.max(24, baseAge + 5),
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Stockpiling bacta canisters at ${contestedPlanetName}'s civic ward.`,
      history: [
        {
          year: state.currentYear,
          age: Math.max(24, baseAge + 5),
          summary: `Organizing civilian emergency clinics on ${contestedPlanetName}.`,
        },
      ],
    },
    {
      id: 'lg5_officer',
      name: officerName,
      role: 'commanding_officer',
      roleLabel: 'Sector Security Commander',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: state.factionId,
      factionName: homeFactionName,
      career: /independent/i.test(homeFactionName)
        ? 'Planetary Security Officer'
        : `${homeFactionName} Sector Officer`,
      rankTier: 4,
      ambition: 'Earn a seat on High Command through spotless discipline',
      fear: 'A public tribunal scandal ruining thirty years of service',
      personality: 'By-the-book, calculating, respects results over speeches',
      loyalty: 82,
      trust: 18,
      income: 5400,
      savings: 14500,
      familyStatus: 'Widowed veteran from a career naval family',
      secret: 'Signed a sealed contingency order authorizing hard perimeter lockdowns',
      rivalName: friendName,
      alive: true,
      age: Math.max(34, baseAge + 14),
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Drafting orbital defense directives for ${contestedPlanetName}.`,
      history: [
        {
          year: state.currentYear,
          age: Math.max(34, baseAge + 14),
          summary: `Assigned to oversee garrison readiness on ${contestedPlanetName}.`,
        },
      ],
    },
    {
      id: 'lg5_broker',
      name: brokerName,
      role: 'local_broker',
      roleLabel: 'Port Broker & Archivist',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: 'independent',
      factionName: 'Independent Guild',
      career: 'Starport Cargo Broker',
      rankTier: 2,
      ambition: 'Keep independent freight lanes open no matter which banner flies overhead',
      fear: 'Bankruptcy or confiscation during martial law',
      personality: 'Pragmatic, gossipy, fiercely protective of old manifests',
      loyalty: 25,
      trust: 34,
      income: 3100,
      savings: 6800,
      familyStatus: 'Runs a family warehouse near Bay 4',
      secret: 'Copies every classified transit manifest onto offline datacards',
      rivalName: officerName,
      alive: true,
      age: Math.max(26, baseAge + 7),
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Tracking grain futures and freight tariffs across ${contestedPlanetName}.`,
      history: [
        {
          year: state.currentYear,
          age: Math.max(26, baseAge + 7),
          summary: `Opened independent freight ledgers on ${contestedPlanetName}.`,
        },
      ],
    },
  ];
}

function getNpc(lg: LivingGalaxy5State, role: LivingGalaxyNpcRole): AutonomousNpc | undefined {
  return lg.npcs.find((n) => n.role === role);
}

function createStageBeat(
  stage: LivingGalaxyStage,
  state: CharacterState,
  lg: LivingGalaxy5State,
  catalog: GameCatalog
): LivingGalaxyActiveBeat | null {
  const lens = detectRoleLens(state, catalog);
  const friend = getNpc(lg, 'childhood_friend');
  const witness = getNpc(lg, 'civilian_witness');
  const officer = getNpc(lg, 'commanding_officer');
  const broker = getNpc(lg, 'local_broker');
  const planetName = lg.contestedPlanetName;
  const planetId = lg.contestedPlanetId;
  const yearLabel = formatGalacticYear(state.currentYear);

  switch (stage) {
    case 'youth_bond': {
      if (!friend || !friend.alive) return null;
      return {
        id: `lg5_beat_youth_bond_${state.currentYear}`,
        stage: 'youth_bond',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `Crossroads with ${friend.name}`,
        eyebrow: `Youth & Allegiance · ${planetName}`,
        briefing: `You and ${friend.name} grew up watching bulk freighters rise over ${planetName}. Tonight ${friend.name} reveals an offer from recruiters tied to ${lg.opposingFactionName} — promising faster promotion than local docks will ever pay. Your answer shapes where they go next.`,
        whyTriggered: `You reached age ${state.age} on ${planetName} while ${friend.name} is deciding their career path.`,
        featuredNpcIds: [friend.id],
        choices: [
          {
            id: 'keep_pact',
            label: 'Swear a pact above any uniform',
            summary: `Promise ${friend.name} that if war ever splits your flags, your private comm channel stays open.`,
            riskPreview: {
              civilians: 'No immediate impact',
              supplies: 'Free (0 cr)',
              trust: `${friend.name} +18 trust`,
              rank: 'Neutral standing',
            },
          },
          {
            id: 'back_ambition',
            label: 'Help fund their officer tuition (400 cr)',
            summary: `Chip in 400 cr toward ${friend.name}'s navigation exams, accelerating their rise through the fleet.`,
            riskPreview: {
              civilians: 'No immediate impact',
              supplies: '-400 cr',
              trust: `${friend.name} +24 trust · +2,400 cr savings`,
              rank: 'Friend rises faster',
            },
            disabled: state.credits < 400,
            disabledReason: 'Requires 400 cr',
          },
          {
            id: 'urge_civilian',
            label: 'Urge them to stay civilian on the docks',
            summary: `Persuade ${friend.name} to turn down rival recruiters and build a commercial career with ${broker?.name ?? 'local brokers'}.`,
            riskPreview: {
              civilians: 'Keeps talent local',
              supplies: 'Free (0 cr)',
              trust: `${friend.name} stays closer to home`,
              rank: 'Friend may never become enemy admiral',
            },
          },
          {
            id: 'rival_vow',
            label: 'Challenge them as a future rival',
            summary: `Tell ${friend.name} that whoever serves ${lg.opposingFactionName} answers to you one day.`,
            riskPreview: {
              civilians: 'Higher tension later',
              supplies: 'Free (0 cr)',
              trust: `${friend.name} -14 trust, +ambition`,
              rank: `${officer?.name ?? 'Command'} +8 trust`,
            },
          },
        ],
      };
    }

    case 'blockade_crisis': {
      const friendIsBlockadeCommander = Boolean(
        friend &&
          friend.alive &&
          friend.factionId === lg.opposingFactionId &&
          friend.rankTier >= 3
      );
      const friendStatusNote = !friend
        ? ''
        : !friend.alive
          ? ` ${friend.name} died in ${formatGalacticYear(friend.deathYear ?? state.currentYear)}, so no familiar voice commands the picket line.`
          : friendIsBlockadeCommander
            ? ` Subspace IFF identifies the blockade flagship commander as ${friend.name} — now ${friend.career} for ${friend.factionName}.`
            : ` Meanwhile, ${friend.name} works as ${friend.career} (${friend.factionName}) and does not hold blockade command.`;

      const roleBrief =
        lens === 'military'
          ? `Orbital pickets have sealed ${planetName}. ${officer?.name ?? 'Sector Command'} issued a strict stand-down order while ${witness?.alive ? witness.name : 'civic clinics'} broadcast distress calls from the lower starport ward.`
          : lens === 'merchant'
            ? `An orbital blockade just slammed shut over ${planetName}. Dockyard prices jumped 24%, freight is stranded, and ${witness?.alive ? witness.name : 'local clinics'} desperately need bacta hauled past the picket line.`
            : `As a civilian on ${planetName}, you wake to air-raid sirens and ration lines. Food costs jumped 24% overnight, port wages dropped, and ${witness?.alive ? witness.name : 'district medics'} are calling for volunteers to smuggle relief into the quarantine ward.`;

      const rescueLabel =
        lens === 'military'
          ? 'Defy orders and launch the civilian rescue'
          : lens === 'merchant'
            ? 'Run relief supplies through the blockade'
            : 'Coordinate an underground civilian relief run';

      const complyLabel =
        lens === 'military'
          ? 'Follow stand-down orders and hold perimeter'
          : 'Comply with blockade rations and protect your household';

      const friendDisabledReason = !friend
        ? 'No childhood friend on record'
        : !friend.alive
          ? `Unavailable: ${friend.name} died in ${formatGalacticYear(friend.deathYear ?? state.currentYear)}`
          : !friendIsBlockadeCommander
            ? `Unavailable: ${friend.name} is ${friend.career}, not the blockade commander`
            : undefined;

      return {
        id: `lg5_beat_blockade_crisis_${state.currentYear}`,
        stage: 'blockade_crisis',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `The Blockade of ${planetName}`,
        eyebrow: `Living Crisis · ${getRoleLensLabel(lens)}`,
        briefing: `${roleBrief}${friendStatusNote}`,
        whyTriggered: `Escalating border tension in ${yearLabel} triggered an orbital blockade over ${planetName}.`,
        featuredNpcIds: [friend?.id, witness?.id, officer?.id].filter(Boolean) as string[],
        choices: [
          {
            id: 'attempt_rescue',
            label: rescueLabel,
            summary:
              lens === 'military'
                ? 'Break formation to evacuate trapped clinics. High chance to save civilians, but guarantees a court-martial review next year.'
                : 'Spend personal supplies (500 cr) to move food and bacta past checkpoints to trapped families.',
            riskPreview: {
              civilians: 'High chance to save ward',
              supplies: '-500 cr & hull/health risk',
              trust: `${witness?.alive ? witness.name : 'Public'} +28 · ${officer?.name ?? 'Authorities'} -22`,
              rank: lens === 'military' ? 'Court-martial next year' : 'Port fine / scrutiny',
            },
          },
          {
            id: 'negotiate_friend',
            label: friendIsBlockadeCommander
              ? `Open private comm to Admiral ${friend!.name}`
              : 'Negotiate via childhood friend in command',
            summary: friendIsBlockadeCommander
              ? `Use your old frequency with ${friend!.name} to broker a 6-hour medical corridor without firing a shot.`
              : 'Requires your childhood friend to be alive and commanding the blockading fleet.',
            riskPreview: {
              civilians: 'Safe relief corridor if bond holds',
              supplies: '-250 cr coordination',
              trust: `Tests bond with ${friend?.name ?? 'friend'}`,
              rank: lens === 'military' ? 'Tribunal suspicion risk' : 'Quiet political leverage',
            },
            disabled: Boolean(friendDisabledReason),
            disabledReason: friendDisabledReason,
          },
          {
            id: 'follow_orders',
            label: complyLabel,
            summary:
              lens === 'military'
                ? `Hold the cordon per ${officer?.name ?? 'Command'}'s orders. Your service record shines, though civilians pay the price.`
                : 'Keep your head down, pay wartime prices, and preserve your household savings while the blockade plays out.',
            riskPreview: {
              civilians: 'Severe ward casualties',
              supplies: 'Intact (+350 cr hazard pay / savings)',
              trust: `${witness?.alive ? witness.name : 'Civilians'} -24 · ${officer?.name ?? 'Command'} +18`,
              rank: lens === 'military' ? '+18 promotion merit' : 'Clean legal record',
            },
          },
          {
            id: 'profit_shortage',
            label: 'Sell scarce supplies at blockade markup',
            summary: `Move ration crates through ${broker?.name ?? 'gray brokers'} at wartime prices while shelves sit empty.`,
            riskPreview: {
              civilians: 'Worsens local famine',
              supplies: '+1,800 cr profit',
              trust: 'All local allies -20 trust',
              rank: '+18 galactic heat',
            },
          },
        ],
      };
    }

    case 'tribunal_aftermath': {
      const disobeyed =
        lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
      const witnessAlive = Boolean(witness?.alive);
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const originCite = blockadeDecision
        ? `Triggered by "${blockadeDecision.choiceLabel}" on ${blockadeDecision.planetName} in ${formatGalacticYear(blockadeDecision.year)}.`
        : `Triggered by the ${planetName} blockade aftermath.`;

      if (disobeyed) {
        return {
          id: `lg5_beat_tribunal_aftermath_${state.currentYear}`,
          stage: 'tribunal_aftermath',
          year: state.currentYear,
          planetId,
          planetName,
          roleLens: lens,
          title:
            lens === 'military'
              ? `Court-Martial Over ${planetName}`
              : `Port Security Inquiry on ${planetName}`,
          eyebrow: 'Consequence Returning · Accountability',
          briefing: witnessAlive
            ? `${officer?.name ?? 'The tribunal board'} has formally cited you for defying the ${planetName} blockade cordon. Outside the chamber, ${witness!.name} — who survived because of the relief run — has arrived to testify on your behalf.`
            : `${officer?.name ?? 'The tribunal board'} has formally cited you for defying the ${planetName} blockade cordon. Because ${witness?.name ?? 'your key witness'} is no longer alive to testify, the board has only cold operational logs and classified orders in front of them.`,
          whyTriggered: originCite,
          featuredNpcIds: [officer?.id, witnessAlive ? witness?.id : undefined].filter(
            Boolean
          ) as string[],
          choices: [
            {
              id: 'call_witness',
              label: witnessAlive
                ? `Call ${witness!.name} to testify`
                : 'Call rescue witness to testify',
              summary: witnessAlive
                ? `Put ${witness!.name} on the stand with verified ward survival logs to challenge ${officer?.name ?? 'the prosecutor'}.`
                : 'No surviving rescue witness is available to testify in person.',
              riskPreview: {
                civilians: 'Publicizes relief effort',
                supplies: 'Avoids heavy fine',
                trust: witnessAlive ? `${witness!.name} +14 · Public +12` : 'Unavailable',
                rank: 'Best chance for full exoneration',
              },
              disabled: !witnessAlive,
              disabledReason: witnessAlive
                ? undefined
                : `${witness?.name ?? 'Witness'} died in ${formatGalacticYear(witness?.deathYear ?? state.currentYear)} and cannot testify`,
            },
            {
              id: 'stand_on_conscience',
              label: 'Enter a formal defense of necessity',
              summary: 'Accept responsibility on the record and argue that saving civilians outweighed a rigid cordon.',
              riskPreview: {
                civilians: 'Inspires civic respect',
                supplies: '-450 cr fine',
                trust: 'Public +10 · Command -6',
                rank: 'Reprimand on record (no prison)',
              },
            },
            {
              id: 'quiet_settlement',
              label: 'Accept a sealed censure to close the file',
              summary: `Sign ${officer?.name ?? 'Command'}'s sealed report so the blockade orders remain classified.`,
              riskPreview: {
                civilians: 'Story stays buried',
                supplies: '-700 cr penalty',
                trust: `${officer?.name ?? 'Command'} +8`,
                rank: 'Preserves career access, seals dossier',
              },
            },
          ],
        };
      }

      return {
        id: `lg5_beat_tribunal_aftermath_${state.currentYear}`,
        stage: 'tribunal_aftermath',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `After the ${planetName} Blockade`,
        eyebrow: 'Consequence Returning · Local Fallout',
        briefing: `The orbital pickets over ${planetName} have thinned, leaving behind memorial walls and half-empty wards. ${witnessAlive ? `${witness!.name} remembers exactly what you did during the lockdown` : `Archived clinic logs recall who stood aside during the lockdown`}, and the planetary council is taking testimony on reconstruction.`,
        whyTriggered: originCite,
        featuredNpcIds: [witnessAlive ? witness?.id : broker?.id].filter(Boolean) as string[],
        choices: [
          {
            id: 'fund_relief',
            label: 'Donate 600 cr to ward reconstruction',
            summary: 'Put credits toward rebuilding the clinics that suffered during the blockade.',
            riskPreview: {
              civilians: 'Speeds planetary recovery',
              supplies: '-600 cr',
              trust: `${witnessAlive ? witness!.name : 'Local guild'} +18`,
              rank: '+8 public standing',
            },
            disabled: state.credits < 600,
            disabledReason: 'Requires 600 cr',
          },
          {
            id: 'defend_record',
            label: 'Stand by your blockade decision',
            summary: 'Insist that order and survival came first; make no apologies to the inquiry.',
            riskPreview: {
              civilians: 'Divides local opinion',
              supplies: 'Free (0 cr)',
              trust: `${officer?.name ?? 'Command'} +10 · Civilians -8`,
              rank: '+6 faction reputation',
            },
          },
        ],
      };
    }

    case 'witness_return': {
      const witnessAlive = Boolean(witness?.alive);
      const friendAlive = Boolean(friend?.alive);
      const contact = witnessAlive
        ? witness!
        : friendAlive
          ? friend!
          : broker?.alive
            ? broker!
            : null;
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const helpedCivilians =
        lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
      const originCite = blockadeDecision
        ? `Echo of "${blockadeDecision.choiceLabel}" (${formatGalacticYear(blockadeDecision.year)}, ${blockadeDecision.planetName}).`
        : `Years after the ${planetName} blockade.`;

      const contactName = contact ? contact.name : 'Planetary Assembly Clerk';
      const contactTitle = contact ? contact.career : 'Civic Archivist';

      return {
        id: `lg5_beat_witness_return_${state.currentYear}`,
        stage: 'witness_return',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: helpedCivilians
          ? `${contactName} Returns to Clear Your Name`
          : `${contactName} Reopens the Blockade Ledger`,
        eyebrow: 'Years Later · Reputation & Memory',
        briefing: helpedCivilians
          ? `${contactName} — now ${contactTitle} — sends an encrypted invitation from ${planetName}. "${!witnessAlive && witness ? `${witness.name} didn't live to see this day, so I'm honoring their ledger.` : `I never forgot what you risked in ${formatGalacticYear(lg.blockadeYear ?? state.currentYear)}.`} I have the votes to restore your public reputation and open a high-tier contract."`
          : `${contactName} (${contactTitle}) tracks you down with an old manifest from the ${planetName} blockade in ${formatGalacticYear(lg.blockadeYear ?? state.currentYear)}. They offer you a belated chance to sponsor civic protections — or walk away with your conscience untouched.`,
        whyTriggered: originCite,
        featuredNpcIds: contact ? [contact.id] : [],
        choices: [
          {
            id: 'accept_rehabilitation',
            label: helpedCivilians
              ? 'Accept public commendation & civic alliance'
              : 'Co-sign the civic relief charter',
            summary: helpedCivilians
              ? `Let ${contactName} formally restore your name, clear old heat, and grant a 1,500 cr civic retainer.`
              : `Repair damaged trust on ${planetName} by backing ${contactName}'s planetary relief safeguards.`,
            riskPreview: {
              civilians: 'Strengthens local safeguards',
              supplies: helpedCivilians ? '+1,500 cr retainer' : '-500 cr pledge',
              trust: contact ? `${contact.name} +16` : '+12 standing',
              rank: '+14 faction & public standing',
            },
          },
          {
            id: 'keep_quiet_bond',
            label: 'Decline the spotlight; keep it private',
            summary: 'Tell them you do not want political fanfare — just a quiet friend when hard years return.',
            riskPreview: {
              civilians: 'Quiet trust preserved',
              supplies: 'Free (0 cr)',
              trust: contact ? `${contact.name} +10` : '+6 morale',
              rank: 'Low profile (-10 heat)',
            },
          },
        ],
      };
    }

    case 'rebellion_ask': {
      const witnessAlive = Boolean(witness?.alive);
      const friendAlive = Boolean(friend?.alive);
      const envoy = witnessAlive
        ? witness!
        : friendAlive
          ? friend!
          : broker?.alive
            ? broker!
            : null;
      const envoyName = envoy ? envoy.name : 'An Underground Courier';
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const originCite = blockadeDecision
        ? `Because ${envoyName} remembered "${blockadeDecision.choiceLabel}" on ${blockadeDecision.planetName} (${formatGalacticYear(blockadeDecision.year)}).`
        : `Sparked by renewed unrest on ${planetName}.`;

      return {
        id: `lg5_beat_rebellion_ask_${state.currentYear}`,
        stage: 'rebellion_ask',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `${envoyName} Asks You to Back a Rebellion`,
        eyebrow: 'Decades Later · The Hard Ask',
        briefing: `Garrisons have tightened taxes and curfews across ${planetName} once again. Late at night, ${envoyName} arrives at your door asking you to back a sector rebellion with supplies, transit codes, or your name. You owe them nothing — you can commit, mediate, refuse outright, or warn authorities.`,
        whyTriggered: originCite,
        featuredNpcIds: envoy ? [envoy.id] : [],
        choices: [
          {
            id: 'back_rebellion',
            label: 'Fund and back the sector rebellion (1,200 cr)',
            summary: `Supply ${envoyName}'s network and help tip ${planetName} toward a new government.`,
            riskPreview: {
              civilians: 'Could topple harsh rule',
              supplies: '-1,200 cr',
              trust: envoy ? `${envoy.name} +24` : '+20 rebel trust',
              rank: '+16 heat · Shifts planet control',
            },
            disabled: state.credits < 1200,
            disabledReason: 'Requires 1,200 cr',
          },
          {
            id: 'refuse_rebellion',
            label: 'Refuse — stay out of another war',
            summary: `Tell ${envoyName} plainly that you will not gamble your family's peace on another uprising.`,
            riskPreview: {
              civilians: 'Rebellion proceeds without you',
              supplies: 'Intact (0 cr)',
              trust: envoy ? `${envoy.name} -12 (respects honesty)` : 'Neutral',
              rank: 'No heat · Preserves stability',
            },
          },
          {
            id: 'broker_ceasefire',
            label: 'Broker a quiet municipal truce',
            summary: 'Use your hard-won reputation to force tax concessions before street fighting starts.',
            riskPreview: {
              civilians: 'Prevents bloodshed',
              supplies: '-400 cr mediation',
              trust: 'All living contacts +10',
              rank: '+12 diplomacy & legacy',
            },
          },
          {
            id: 'report_plot',
            label: 'Warn sector authorities about the cell',
            summary: `Tip off ${officer?.alive ? officer.name : 'garrison intelligence'} to preserve imperial/sector order.`,
            riskPreview: {
              civilians: 'Crackdown on dissidents',
              supplies: '+1,500 cr informant bounty',
              trust: envoy ? `${envoy.name} -45 (permanent breach)` : '-30 civic trust',
              rank: '+18 faction loyalty',
            },
          },
        ],
      };
    }

    case 'classified_orders': {
      const livingChild = (state.relationships ?? []).find(
        (r) =>
          r.alive !== false &&
          (r.isChild || /daughter|son|child|heir/i.test(r.role ?? ''))
      );
      const discovererName = livingChild
        ? livingChild.name
        : broker?.alive
          ? `${broker.name}'s young apprentice`
          : 'your designated heir';
      const blockadeDecision = lg.decisions.find((d) => d.stage === 'blockade_crisis');
      const originCite = blockadeDecision
        ? `Classified dossier from ${formatGalacticYear(blockadeDecision.year)} on ${blockadeDecision.planetName}: "${blockadeDecision.choiceLabel}".`
        : `Sealed military-civic dossier from ${planetName}.`;

      return {
        id: `lg5_beat_classified_orders_${state.currentYear}`,
        stage: 'classified_orders',
        year: state.currentYear,
        planetId,
        planetName,
        roleLens: lens,
        title: `${discovererName} Finds the Classified Orders`,
        eyebrow: 'Late Life · Family Legacy',
        briefing: `While sorting your private datacards, ${discovererName} uncovers the original classified orders from the ${planetName} blockade${lg.blockadeYear ? ` (${formatGalacticYear(lg.blockadeYear)})` : ''}. They look up at you and ask what really happened — and what should be passed to the next generation.`,
        whyTriggered: originCite,
        featuredNpcIds: [],
        choices: [
          {
            id: 'tell_full_truth',
            label: 'Unseal the dossier and tell the full truth',
            summary: `Walk ${discovererName} through every name, risk, and consequence. Your heir inherits the unredacted archive.`,
            riskPreview: {
              civilians: 'Historical truth preserved',
              supplies: 'Free (0 cr)',
              trust: 'Heir bond +20 · +10 morale',
              rank: 'Unsealed record passed to heir',
            },
          },
          {
            id: 'seal_for_heir',
            label: 'Leave the dossier sealed until your passing',
            summary: 'Entrust the encrypted case to your heir to open and judge only when the torch passes.',
            riskPreview: {
              civilians: 'Deferred to next generation',
              supplies: 'Free (0 cr)',
              trust: 'Preserves family privacy',
              rank: 'Heir decides fate of dossier',
            },
          },
          {
            id: 'burn_orders',
            label: 'Erase the classified copy permanently',
            summary: 'Wipe the official order chip so no regime can weaponize it against your children — though surviving witnesses still remember.',
            riskPreview: {
              civilians: 'Only witness memory remains',
              supplies: 'Free (0 cr)',
              trust: 'Clears -15 galactic heat',
              rank: 'Protects family from reprisals',
            },
          },
        ],
      };
    }

    case 'heir_reckoning': {
      if (!lg.inheritedLegacy) return null;
      const legacy = lg.inheritedLegacy;
      return {
        id: `lg5_beat_heir_reckoning_${state.currentYear}`,
        stage: 'heir_reckoning',
        year: state.currentYear,
        planetId: state.currentPlanetId,
        planetName: getPlanetName(catalog, state.currentPlanetId, state.homeworld),
        roleLens: lens,
        title: `${legacy.parentName}'s Classified Blockade Dossier`,
        eyebrow: 'Inherited Legacy · Your Own Decision',
        briefing: `After ${legacy.parentName}'s funeral, the family estate placed a heavy datacase in your hands: the ${legacy.sealedStatus} dossier from ${legacy.planetName} (${formatGalacticYear(legacy.decisionYear)}), where ${legacy.parentName} chose "${legacy.choiceLabel}". Surviving witnesses told contradictory stories at the memorial. Now you decide what to do with it.`,
        whyTriggered: `Inherited from ${legacy.parentName}'s blockade decision in ${formatGalacticYear(legacy.decisionYear)}.`,
        featuredNpcIds: [],
        choices: [
          {
            id: 'publish_dossier',
            label: 'Publish the archive to the HoloNet',
            summary: 'Put your parent’s real decision and witness accounts into the public record, reshaping how the sector remembers your family name.',
            riskPreview: {
              civilians: 'Sets the historical record straight',
              supplies: '+1,000 cr book/archive grant',
              trust: 'Public standing +14',
              rank: 'Defines your dynasty’s public honor',
            },
          },
          {
            id: 'honor_privately',
            label: 'Honor the surviving witnesses quietly',
            summary: 'Keep the papers in the family vault and reach out privately to the people your parent knew.',
            riskPreview: {
              civilians: 'Strengthens local ties',
              supplies: '-300 cr memorial gift',
              trust: 'All living elders +16 trust',
              rank: '+10 morale & family cohesion',
            },
          },
          {
            id: 'forge_own_path',
            label: 'Archive it untouched and forge your own name',
            summary: 'Respect your parent’s chapter without letting it dictate your own friendships, travels, or politics.',
            riskPreview: {
              civilians: 'Clean generational slate',
              supplies: 'Free (0 cr)',
              trust: 'Independent standing',
              rank: '+8 intellect & +8 charisma',
            },
          },
        ],
      };
    }
  }
}

export function buildFuneralAccounts(lg: LivingGalaxy5State, characterName: string): FuneralWitnessAccount[] {
  const blockade = lg.decisions.find((d) => d.stage === 'blockade_crisis');
  const yearLabel = blockade ? formatGalacticYear(blockade.year) : 'the blockade year';
  const helped =
    lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
  const profiteered = lg.blockadeChoiceId === 'profit_shortage';

  const accounts: FuneralWitnessAccount[] = [];
  for (const npc of lg.npcs) {
    // Strictly never let a deceased NPC act as a living witness at the funeral
    if (!npc.alive) continue;
    if (npc.role === 'civilian_witness') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: npc.career,
        aliveAtFuneral: true,
        perspective: helped ? 'Gratitude' : profiteered ? 'Bitter Memory' : 'Sober Witness',
        quote: helped
          ? `"In ${yearLabel} on ${lg.contestedPlanetName}, ${characterName} risked everything when the clinics ran dry. Half the families standing here owe their lives to that night."`
          : profiteered
            ? `"I came out of respect for the living, not to rewrite ${yearLabel}. People went hungry on ${lg.contestedPlanetName} while rations were sold at wartime prices."`
            : `"${characterName} obeyed the cordon in ${yearLabel}. They kept order — and we buried the ward patients who couldn't wait for peace."`,
      });
    } else if (npc.role === 'childhood_friend') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: `${npc.career} (${npc.factionName})`,
        aliveAtFuneral: true,
        perspective: npc.trust >= 45 ? 'Old Bond' : 'Diverged Paths',
        quote:
          lg.blockadeChoiceId === 'negotiate_friend'
            ? `"We wore different flags over ${lg.contestedPlanetName} in ${yearLabel}, yet ${characterName} still trusted our childhood channel. Few officers ever had that courage."`
            : npc.trust >= 45
              ? `"Before anyone called ${characterName} a hero or a suspect, we were two kids watching freighters lift off ${lg.contestedPlanetName}. They never stopped trying to steer their own course."`
              : `"History split us at ${lg.contestedPlanetName}. I disagreed with their choice in ${yearLabel}, yet I still crossed three sectors to stand at their memorial."`,
      });
    } else if (npc.role === 'commanding_officer') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: npc.career,
        aliveAtFuneral: true,
        perspective: helped ? 'Reluctant Respect' : 'Institutional Praise',
        quote: helped
          ? `"${characterName} broke protocol over ${lg.contestedPlanetName} in ${yearLabel} and gave me grey hair at the tribunal. Looking back, the dossier looks harsher than the person."`
          : `"${characterName} understood that discipline holds a sector together when panic would tear it apart."`,
      });
    } else if (npc.role === 'local_broker') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: npc.career,
        aliveAtFuneral: true,
        perspective: 'Archivist',
        quote: `"Official histories tidy up ${yearLabel}, so I kept the unredacted manifests from ${lg.contestedPlanetName}. Their heir deserves the full story."`,
      });
    }
  }
  return accounts;
}

export function ensureLivingGalaxy5(
  state: CharacterState,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): LivingGalaxy5State {
  if (state.livingGalaxy5 && state.livingGalaxy5.version === 5) {
    return state.livingGalaxy5;
  }

  const contestedPlanetId = state.birthPlanetId || state.currentPlanetId || catalog.planets?.[0]?.id || 'corellia';
  const contestedPlanetName = getPlanetName(catalog, contestedPlanetId, state.homeworld);
  const opposing = pickOpposingFaction(state, catalog);
  const homeFactionName = getFactionName(catalog, state.factionId);
  const npcs = buildInitialNpcs(state, catalog, contestedPlanetId, contestedPlanetName, opposing);

  const initialCondition = makeWorldCondition(
    contestedPlanetId,
    contestedPlanetName,
    state.age >= 21 ? 'shortage' : 'stable',
    state.currentYear,
    3,
    state.factionId,
    homeFactionName,
    state.age >= 21
      ? `Border friction between ${homeFactionName} and ${opposing.name} strained local convoys.`
      : `Routine sector trade keeps ${contestedPlanetName} ports open.`
  );

  const lg: LivingGalaxy5State = {
    version: 5,
    contestedPlanetId,
    contestedPlanetName,
    opposingFactionId: opposing.id,
    opposingFactionName: opposing.name,
    lastTickYear: state.currentYear,
    worldConditions: {
      [contestedPlanetId]: initialCondition,
    },
    npcs,
    decisions: [],
    firedBeatIds: [],
    resolvedStages: [],
    activeBeat: null,
    blockadeChoiceId: null,
    blockadeOutcome: null,
    blockadeYear: null,
    classifiedOrderSummary: null,
    classifiedStatus: 'none',
    funeralAccounts: [],
    inheritedLegacy: null,
    lastFeedback: null,
    worldHistory: [
      {
        year: state.currentYear,
        planetName: contestedPlanetName,
        kind: initialCondition.kind,
        summary: initialCondition.summary,
        causedBy: initialCondition.causedBy,
      },
    ],
  };

  // If starting at age 16+, seed the opening Living Galaxy stage right away so the dashboard is immediately alive
  if (state.alive && state.age >= 16 && state.age < 22) {
    const beat = createStageBeat('youth_bond', state, lg, catalog);
    if (beat) {
      lg.activeBeat = beat;
      lg.firedBeatIds.push('youth_bond');
    }
  } else if (state.alive && state.age >= 22) {
    // Older start or legacy 4.9 save migrating into 5.0 gets an immediate active blockade crisis on their contested world
    const blockade = makeWorldCondition(
      contestedPlanetId,
      contestedPlanetName,
      'blockade',
      state.currentYear,
      3,
      opposing.id,
      opposing.name,
      `${opposing.name} picket cruisers sealed ${contestedPlanetName} during escalating border friction.`
    );
    lg.worldConditions[contestedPlanetId] = blockade;
    lg.worldHistory.unshift({
      year: state.currentYear,
      planetName: contestedPlanetName,
      kind: 'blockade',
      summary: blockade.summary,
      causedBy: blockade.causedBy,
    });
    const beat = createStageBeat('blockade_crisis', state, lg, catalog);
    if (beat) {
      lg.activeBeat = beat;
      lg.firedBeatIds.push('blockade_crisis');
    }
  }

  return lg;
}

function advanceAutonomousNpc(
  npc: AutonomousNpc,
  nextYear: number,
  lg: LivingGalaxy5State,
  state: CharacterState,
  rng: RngFn
): AutonomousNpc {
  if (!npc.alive) return npc;

  const nextAge = npc.age + 1;
  // Realistic mortality check in old age or active wartime service
  const condition = lg.worldConditions[lg.contestedPlanetId];
  const wartimeHazard =
    condition?.kind === 'blockade' || condition?.kind === 'rebellion' ? 0.015 : 0.003;
  const ageHazard = nextAge >= 72 ? 0.08 : nextAge >= 62 ? 0.025 : 0;
  // Protect key cast before the blockade crisis unless extreme age, so scenario triggers organically;
  // after age 32 or extreme hazard, authentic mortality can occur.
  const canDie = nextAge >= 60 || (state.age >= 28 && lg.resolvedStages.includes('blockade_crisis'));
  if (canDie && rng() < wartimeHazard + ageHazard) {
    const deathCause =
      nextAge >= 65
        ? 'Natural causes'
        : npc.role === 'childhood_friend'
          ? `Fell in a border skirmish near ${lg.contestedPlanetName}`
          : npc.role === 'civilian_witness'
            ? `Lost during an orbital strike on ${lg.contestedPlanetName}'s lower ward`
            : `Killed in sector unrest on ${lg.contestedPlanetName}`;
    return {
      ...npc,
      age: nextAge,
      alive: false,
      deathYear: nextYear,
      deathCause,
      lastAutonomousAction: `Passed away (${deathCause}).`,
      history: [
        {
          year: nextYear,
          age: nextAge,
          summary: `Died: ${deathCause}.`,
        },
        ...npc.history,
      ].slice(0, 12),
    };
  }

  let career = npc.career;
  let rankTier = npc.rankTier;
  let factionId = npc.factionId;
  let factionName = npc.factionName;
  let income = npc.income;
  let loyalty = npc.loyalty;
  let familyStatus = npc.familyStatus;
  let action = '';

  const youthDecision = lg.decisions.find((d) => d.stage === 'youth_bond');

  if (npc.role === 'childhood_friend') {
    if (youthDecision?.choiceId === 'urge_civilian') {
      if (rankTier < 3 && nextAge >= 21) {
        rankTier = 3;
        career = 'Independent Relief Captain';
        income = 3800;
        action = `Turned down military recruitment and captained an independent cargo run out of ${lg.contestedPlanetName}.`;
      } else {
        action = `Expanded civilian freight contracts on ${lg.contestedPlanetName} while saving for a family hull.`;
      }
    } else {
      // Independent path toward rival faction fleet command
      if (factionId !== lg.opposingFactionId && nextAge >= 20) {
        factionId = lg.opposingFactionId;
        factionName = lg.opposingFactionName;
        rankTier = Math.max(rankTier, 2);
        career = `${lg.opposingFactionName} Naval Lieutenant`;
        income = 3400;
        loyalty = clamp(loyalty + 10, -100, 100);
        action = `Accepted a commission with ${lg.opposingFactionName}, leaving ${lg.contestedPlanetName} for fleet postings.`;
      } else if (factionId === lg.opposingFactionId && rankTier < 4 && nextAge >= 23) {
        rankTier = 4;
        career = `${lg.opposingFactionName} Fleet Admiral`;
        income = 6800;
        loyalty = clamp(loyalty + 8, -100, 100);
        action = `Promoted to ${career} and assigned to the ${lg.contestedPlanetName} sector task force.`;
      } else if (nextAge === 29 && !familyStatus.includes('Married')) {
        familyStatus = 'Married a fellow naval navigator; one child';
        action = `Celebrated a quiet wedding between deployments while commanding picket patrols.`;
      } else {
        action =
          factionId === lg.opposingFactionId
            ? `Led orbital readiness exercises for ${factionName} along the sector frontier.`
            : `Completed tactical navigation training while weighing competing faction offers.`;
      }
    }
  } else if (npc.role === 'civilian_witness') {
    if (lg.resolvedStages.includes('blockade_crisis') && rankTier < 4 && nextAge >= 30) {
      rankTier = 4;
      career = 'Planetary Assembly Councilor';
      income = 5200;
      action = `Won a seat on ${lg.contestedPlanetName}'s planetary assembly campaigning on civilian blockade protections.`;
    } else if (condition?.kind === 'blockade' || condition?.kind === 'famine') {
      action = `Coordinated emergency triage and ration queues across ${lg.contestedPlanetName}'s starport district.`;
    } else {
      action = `Published public health audits and pressed port authorities for emergency bacta reserves.`;
    }
  } else if (npc.role === 'commanding_officer') {
    if (rankTier < 5 && nextAge >= 44) {
      rankTier = 5;
      career = 'Sector Defense Marshal';
      income = 7200;
      action = `Elevated to ${career}, tightening customs inspections across the corridor.`;
    } else {
      action = `Reviewed garrison readiness reports and sealed border contingency directives.`;
    }
  } else {
    // local_broker
    if (condition?.kind === 'boom') {
      income = Math.round(npc.income * 1.06);
      action = `Profited from reconstruction freight pouring into ${lg.contestedPlanetName}.`;
    } else if (condition?.kind === 'blockade' || condition?.kind === 'shortage') {
      action = `Quietly archived wartime port manifests while keeping independent couriers flying.`;
    } else {
      action = `Brokered regional grain shipments and kept a weather eye on tariff changes.`;
    }
  }

  const netSavingsDelta = Math.round(income * 0.25);
  const savings = Math.max(0, npc.savings + netSavingsDelta);
  const history =
    action && npc.history[0]?.summary !== action
      ? [{ year: nextYear, age: nextAge, summary: action }, ...npc.history].slice(0, 12)
      : npc.history;

  return {
    ...npc,
    age: nextAge,
    factionId,
    factionName,
    career,
    rankTier,
    income,
    savings,
    loyalty,
    familyStatus,
    lastAutonomousAction: action,
    history,
  };
}

function buildLivingGalaxyNewsItem(
  condition: WorldConditionRecord,
  year: number,
  eraId: string
): HoloNetNewsItem {
  const category =
    condition.kind === 'blockade' || condition.kind === 'rebellion'
      ? 'conflict'
      : condition.kind === 'government_shift'
        ? 'politics'
        : 'economy';
  return {
    id: `lg5_news_${condition.planetId}_${condition.kind}_${year}`,
    year,
    eraId,
    category,
    bureau: `${condition.planetName} Sector Relay`,
    headline: condition.headline,
    summary: `${condition.summary} (${condition.causedBy})`,
    planetId: condition.planetId,
    planetName: condition.planetName,
  };
}

/**
 * Advances the Living Galaxy 5.0 simulation by one year inside ageUpYear().
 * Runs even for civilians so planetary crises impact local prices, wages, and HoloNet news.
 */
export function tickLivingGalaxy5Year(
  prevState: CharacterState,
  nextState: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  const hydrated = ensureLivingGalaxy5(prevState, catalog, rng);
  // Idempotency guard: never double-tick the exact same year
  if (hydrated.lastTickYear === nextState.currentYear && prevState.livingGalaxy5) {
    return { ...nextState, livingGalaxy5: hydrated };
  }

  const nextYear = nextState.currentYear;
  const nextAge = nextState.age;
  let lg: LivingGalaxy5State = {
    ...hydrated,
    lastTickYear: nextYear,
    worldConditions: { ...hydrated.worldConditions },
    npcs: hydrated.npcs.map((n) => ({ ...n, history: [...n.history] })),
    decisions: [...hydrated.decisions],
    firedBeatIds: [...hydrated.firedBeatIds],
    resolvedStages: [...hydrated.resolvedStages],
    worldHistory: [...hydrated.worldHistory],
  };

  // 1. Advance all autonomous NPCs independently
  lg.npcs = lg.npcs.map((npc) => advanceAutonomousNpc(npc, nextYear, lg, nextState, rng));

  // If the character died this year, capture funeral accounts strictly from surviving witnesses
  if (!nextState.alive) {
    lg.funeralAccounts = buildFuneralAccounts(lg, nextState.name);
    lg.activeBeat = null;
    return {
      ...nextState,
      livingGalaxy5: lg,
    };
  }

  // 2. Evolve planetary conditions (borders, governments, rebellions, booms, shortages, famine, migration)
  const contestedId = lg.contestedPlanetId;
  const contestedName = lg.contestedPlanetName;
  const existingCondition = lg.worldConditions[contestedId];
  let newHeadlineCondition: WorldConditionRecord | null = null;
  let nextPlanetControlOverrides = nextState.galacticState?.planetControlOverrides;

  const shouldTriggerBlockade =
    !lg.firedBeatIds.includes('blockade_crisis') &&
    nextAge >= 23 &&
    (lg.resolvedStages.includes('youth_bond') || nextAge >= 24);

  if (shouldTriggerBlockade) {
    const blockade = makeWorldCondition(
      contestedId,
      contestedName,
      'blockade',
      nextYear,
      3,
      lg.opposingFactionId,
      lg.opposingFactionName,
      `${lg.opposingFactionName} deployed orbital picket cruisers around ${contestedName}, cutting commercial lanes.`
    );
    lg.worldConditions[contestedId] = blockade;
    newHeadlineCondition = blockade;
  } else if (!existingCondition || nextYear >= existingCondition.expiresYear) {
    const cyclePool: WorldConditionKind[] =
      existingCondition?.kind === 'blockade'
        ? lg.blockadeChoiceId === 'profit_shortage' || lg.blockadeChoiceId === 'follow_orders'
          ? ['famine', 'shortage']
          : ['migration', 'boom']
        : existingCondition?.kind === 'famine' || existingCondition?.kind === 'shortage'
          ? ['migration', 'boom', 'rebellion']
          : existingCondition?.kind === 'rebellion'
            ? ['government_shift', 'boom']
            : ['shortage', 'boom', 'migration', 'government_shift', 'rebellion'];

    const rolled = cyclePool[Math.floor(rng() * cyclePool.length) % cyclePool.length] ?? 'stable';
    const pickedKind = nextState.sandboxRules?.history === 'fixed' && rolled === 'government_shift'
      ? 'migration' : rolled;
    const switchesGovernment = pickedKind === 'government_shift';
    const rulingId = switchesGovernment
      ? existingCondition?.rulingFactionId === nextState.factionId
        ? lg.opposingFactionId
        : nextState.factionId
      : existingCondition?.rulingFactionId ?? nextState.factionId;
    const rulingName = getFactionName(catalog, rulingId);

    const cause =
      existingCondition?.kind === 'blockade'
        ? `Direct aftermath of the ${contestedName} blockade (${formatGalacticYear(existingCondition.startedYear)}).`
        : switchesGovernment
          ? `Regional political realignment shifted administration of ${contestedName} to ${rulingName}.`
          : `Shifting galactic trade routes and sector politics reshaped ${contestedName} in ${formatGalacticYear(nextYear)}.`;

    const updatedCondition = makeWorldCondition(
      contestedId,
      contestedName,
      pickedKind,
      nextYear,
      pickedKind === 'boom' ? 3 : 2,
      rulingId,
      rulingName,
      cause
    );
    lg.worldConditions[contestedId] = updatedCondition;
    newHeadlineCondition = updatedCondition;

    if (switchesGovernment && nextState.galacticState) {
      nextPlanetControlOverrides = {
        ...(nextState.galacticState.planetControlOverrides ?? {}),
        [contestedId]: rulingId,
      };
    }
  }

  // Also simulate a mild regional condition on the player's current planet if they moved away
  if (
    nextState.currentPlanetId &&
    nextState.currentPlanetId !== contestedId &&
    (!lg.worldConditions[nextState.currentPlanetId] ||
      nextYear >= lg.worldConditions[nextState.currentPlanetId].expiresYear)
  ) {
    const curName = getPlanetName(catalog, nextState.currentPlanetId);
    const localKinds: WorldConditionKind[] = ['stable', 'boom', 'shortage', 'migration'];
    const kind = localKinds[Math.floor(rng() * localKinds.length) % localKinds.length] ?? 'stable';
    const curCond = makeWorldCondition(
      nextState.currentPlanetId,
      curName,
      kind,
      nextYear,
      3,
      nextState.factionId,
      getFactionName(catalog, nextState.factionId),
      `Local sector traffic and regional supply lines shifted around ${curName}.`
    );
    lg.worldConditions[nextState.currentPlanetId] = curCond;
  }

  let updatedNews = nextState.holoNetNews ?? [];
  let updatedChronicle: ChronicleEntry[] = nextState.chronicle;

  if (newHeadlineCondition) {
    lg.worldHistory = [
      {
        year: nextYear,
        planetName: newHeadlineCondition.planetName,
        kind: newHeadlineCondition.kind,
        summary: newHeadlineCondition.summary,
        causedBy: newHeadlineCondition.causedBy,
      },
      ...lg.worldHistory,
    ].slice(0, 16);

    const newsItem = buildLivingGalaxyNewsItem(newHeadlineCondition, nextYear, nextState.eraId);
    if (!updatedNews.some((item) => item.id === newsItem.id)) {
      updatedNews = [newsItem, ...updatedNews].slice(0, 28);
    }

    if (nextState.currentPlanetId === newHeadlineCondition.planetId && newHeadlineCondition.kind !== 'stable') {
      const entryType: ChronicleEntry['type'] =
        newHeadlineCondition.severity === 'high' ? 'warning' : 'event';
      updatedChronicle = [
        {
          id: makeLogId('lg5_world', nextYear, nextAge, updatedChronicle.length + 1),
          year: nextYear,
          age: nextAge,
          type: entryType,
          title: `${newHeadlineCondition.planetName}: ${newHeadlineCondition.label}`,
          body: `${newHeadlineCondition.summary} (${newHeadlineCondition.causedBy})`,
        },
        ...updatedChronicle,
      ].slice(0, 120);
    }
  }

  // 3. Queue the next due story stage strictly once (fire-once semantics)
  if (!lg.activeBeat || (shouldTriggerBlockade && lg.activeBeat.stage === 'youth_bond')) {
    const nextDueStage = shouldTriggerBlockade
      ? 'blockade_crisis'
      : determineNextDueStage(nextState, lg);
    if (nextDueStage && !lg.firedBeatIds.includes(nextDueStage)) {
      const beat = createStageBeat(nextDueStage, nextState, lg, catalog);
      if (beat) {
        lg.activeBeat = beat;
        lg.firedBeatIds.push(nextDueStage);
      }
    }
  } else {
    // Refresh active beat role lens & living-witness availability if the player aged a year before deciding
    const refreshed = createStageBeat(lg.activeBeat.stage, nextState, lg, catalog);
    if (refreshed) {
      lg.activeBeat = {
        ...refreshed,
        id: lg.activeBeat.id,
        year: lg.activeBeat.year,
      };
    }
  }

  return {
    ...nextState,
    holoNetNews: updatedNews,
    chronicle: updatedChronicle,
    galacticState:
      nextPlanetControlOverrides && nextState.galacticState
        ? {
            ...nextState.galacticState,
            planetControlOverrides: nextPlanetControlOverrides,
          }
        : nextState.galacticState,
    livingGalaxy5: lg,
  };
}

function determineNextDueStage(
  state: CharacterState,
  lg: LivingGalaxy5State
): LivingGalaxyStage | null {
  if (lg.inheritedLegacy && !lg.firedBeatIds.includes('heir_reckoning') && state.age >= 16) {
    return 'heir_reckoning';
  }
  if (!lg.firedBeatIds.includes('youth_bond') && state.age >= 16 && state.age < 23) {
    return 'youth_bond';
  }
  if (!lg.firedBeatIds.includes('blockade_crisis') && state.age >= 23) {
    return 'blockade_crisis';
  }
  if (
    lg.resolvedStages.includes('blockade_crisis') &&
    !lg.firedBeatIds.includes('tribunal_aftermath') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 1
  ) {
    return 'tribunal_aftermath';
  }
  if (
    lg.resolvedStages.includes('tribunal_aftermath') &&
    !lg.firedBeatIds.includes('witness_return') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 5 &&
    state.age >= 30
  ) {
    return 'witness_return';
  }
  if (
    lg.resolvedStages.includes('witness_return') &&
    !lg.firedBeatIds.includes('rebellion_ask') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 12 &&
    state.age >= 40
  ) {
    return 'rebellion_ask';
  }
  if (
    lg.resolvedStages.includes('blockade_crisis') &&
    !lg.firedBeatIds.includes('classified_orders') &&
    lg.blockadeYear !== null &&
    state.currentYear >= lg.blockadeYear + 18 &&
    state.age >= 53
  ) {
    return 'classified_orders';
  }
  return null;
}

/**
 * Resolves the currently active Living Galaxy 5.0 decision.
 * Enforces fire-once semantics, real stat/credit/rank/NPC consequences, and traceable memory.
 */
export function resolveLivingGalaxy5Decision(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; resolved: boolean; error?: string } {
  const hydrated = ensureLivingGalaxy5(state, catalog, rng);
  const beat = hydrated.activeBeat;
  if (!beat) {
    return { state, resolved: false, error: 'No active Living Galaxy decision.' };
  }
  if (hydrated.resolvedStages.includes(beat.stage)) {
    return {
      state: { ...state, livingGalaxy5: { ...hydrated, activeBeat: null } },
      resolved: false,
      error: 'This decision was already resolved.',
    };
  }

  const option = beat.choices.find((c) => c.id === choiceId);
  if (!option) {
    return { state, resolved: false, error: 'Invalid choice.' };
  }
  if (option.disabled) {
    return {
      state,
      resolved: false,
      error: option.disabledReason ?? 'Choice unavailable.',
    };
  }

  let nextCredits = state.credits;
  let nextHeat = state.galactic_heat ?? 0;
  let nextMerit = state.promotionMerit ?? 0;
  const nextStats = { ...state.stats };
  const nextFactionRep = { ...state.factionRep };
  let nextPendingCourtMartial = state.pendingCourtMartial ?? null;
  let nextPlanetControlOverrides = state.galacticState?.planetControlOverrides
    ? { ...state.galacticState.planetControlOverrides }
    : undefined;

  const lg: LivingGalaxy5State = {
    ...hydrated,
    worldConditions: { ...hydrated.worldConditions },
    npcs: hydrated.npcs.map((n) => ({ ...n, history: [...n.history] })),
    decisions: [...hydrated.decisions],
    firedBeatIds: [...hydrated.firedBeatIds],
    resolvedStages: [...hydrated.resolvedStages, beat.stage],
    activeBeat: null,
    worldHistory: [...hydrated.worldHistory],
  };

  const updateNpc = (
    role: LivingGalaxyNpcRole,
    updater: (npc: AutonomousNpc) => Partial<AutonomousNpc>,
    historyNote?: string,
    causedBy?: string
  ) => {
    const idx = lg.npcs.findIndex((n) => n.role === role);
    if (idx < 0 || !lg.npcs[idx].alive) return;
    const current = lg.npcs[idx];
    const patch = updater(current);
    const updated: AutonomousNpc = {
      ...current,
      ...patch,
      trust: clamp(patch.trust ?? current.trust, -100, 100),
      loyalty: clamp(patch.loyalty ?? current.loyalty, -100, 100),
      savings: Math.max(0, patch.savings ?? current.savings),
      history: historyNote
        ? [{ year: state.currentYear, age: state.age, summary: historyNote, causedBy }, ...current.history].slice(0, 12)
        : current.history,
    };
    lg.npcs[idx] = updated;
  };

  let outcome: TraceableDecisionRecord['outcome'] = 'success';
  let summary = '';
  let whyItMatters = '';
  let immediateDeltaSummary = '';
  let whoChangedMind = '';
  let whatNext = '';
  const peopleInvolved: string[] = [];
  const witnessIds: string[] = [];

  const friend = getNpc(lg, 'childhood_friend');
  const witness = getNpc(lg, 'civilian_witness');
  const officer = getNpc(lg, 'commanding_officer');
  const broker = getNpc(lg, 'local_broker');

  switch (beat.stage) {
    case 'youth_bond': {
      if (friend) peopleInvolved.push(friend.name);
      if (choiceId === 'keep_pact') {
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + 18,
            factionId: lg.opposingFactionId,
            factionName: lg.opposingFactionName,
            career: `${lg.opposingFactionName} Officer Cadet`,
            rankTier: Math.max(n.rankTier, 2),
          }),
          `Swore a private pact with ${state.name} before leaving for ${lg.opposingFactionName}'s academy.`,
          'Youth crossroads pact'
        );
        nextStats.morale = clamp(nextStats.morale + 5, 0, 100);
        summary = `You and ${friend?.name ?? 'your friend'} exchanged encrypted comm codes before they departed for ${lg.opposingFactionName}'s fleet.`;
        whyItMatters = 'If your childhood friend rises to command a blockade, that channel may be the only way to avoid bloodshed.';
        immediateDeltaSummary = '+18 friend trust · +5 morale';
        whoChangedMind = `${friend?.name ?? 'Your friend'} left trusting you even across rival banners.`;
        whatNext = 'Follow their independent career in People in Motion as tensions build.';
      } else if (choiceId === 'back_ambition') {
        nextCredits -= 400;
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + 24,
            savings: n.savings + 2400,
            factionId: lg.opposingFactionId,
            factionName: lg.opposingFactionName,
            career: `${lg.opposingFactionName} Fast-Track Officer`,
            rankTier: Math.max(n.rankTier, 3),
          }),
          `Received 400 cr tuition backing from ${state.name} and entered ${lg.opposingFactionName}'s command track.`,
          'Funded officer tuition'
        );
        summary = `Your 400 cr gift put ${friend?.name ?? 'your friend'} onto ${lg.opposingFactionName}'s fast-track command roster.`;
        whyItMatters = 'They will climb faster than their peers — and remember who paid for their first charts.';
        immediateDeltaSummary = '-400 cr · +24 friend trust · Friend promoted';
        whoChangedMind = `${friend?.name ?? 'Your friend'} gained rapid naval rank and lasting gratitude.`;
        whatNext = 'Watch their rank climb over the next several years.';
      } else if (choiceId === 'urge_civilian') {
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + 10,
            factionId: 'independent',
            factionName: 'Independent Guild',
            career: 'Independent Dockyard Pilot',
            rankTier: 2,
          }),
          `Turned down ${lg.opposingFactionName} recruiters at ${state.name}'s urging and stayed on civilian freight routes.`,
          'Urged to stay civilian'
        );
        summary = `${friend?.name ?? 'Your friend'} turned down the military recruiters and signed onto local civilian freight lanes instead.`;
        whyItMatters = 'Because they stayed civilian, they will NOT command an enemy blockade fleet against you later.';
        immediateDeltaSummary = '+10 friend trust · Friend stays civilian';
        whoChangedMind = `${friend?.name ?? 'Your friend'} chose independent commercial life over military command.`;
        whatNext = 'When conflict hits your homeworld, you will face unfamiliar officers instead.';
      } else {
        // rival_vow
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust - 14,
            loyalty: n.loyalty + 16,
            factionId: lg.opposingFactionId,
            factionName: lg.opposingFactionName,
            career: `${lg.opposingFactionName} Tactical Officer`,
            rankTier: Math.max(n.rankTier, 3),
          }),
          `Parted as proud rivals with ${state.name} and enlisted with ${lg.opposingFactionName}.`,
          'Rivalry vow'
        );
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 8 }));
        nextMerit = clamp(nextMerit + 8, 0, 100);
        summary = `You challenged ${friend?.name ?? 'your friend'} openly; they enlisted with ${lg.opposingFactionName} determined to prove you wrong.`;
        whyItMatters = 'When you meet again across a blockade line, trust will be scarce.';
        immediateDeltaSummary = '-14 friend trust · +8 officer trust · +8 merit';
        whoChangedMind = `${friend?.name ?? 'Your friend'} hardened into a driven rival; ${officer?.name ?? 'Command'} admired your resolve.`;
        whatNext = 'Prepare your standing and resources before border tensions boil over.';
      }
      break;
    }

    case 'blockade_crisis': {
      lg.blockadeChoiceId = choiceId;
      lg.blockadeYear = state.currentYear;
      if (friend) peopleInvolved.push(friend.name);
      if (witness?.alive) {
        peopleInvolved.push(witness.name);
        witnessIds.push(witness.id);
      }
      if (officer?.alive) peopleInvolved.push(officer.name);

      if (choiceId === 'attempt_rescue') {
        nextCredits -= 500;
        // Rescue can succeed or partially fail depending on readiness + roll, yet BOTH create rich stories!
        const readiness =
          (state.stats.combat + state.stats.intellect + state.stats.charisma) / 300 +
          ((state.ownedStarshipIds?.length ?? 0) > 0 ? 0.18 : 0);
        const succeeded = rng() < clamp(0.55 + readiness * 0.35, 0.45, 0.92);
        outcome = succeeded ? 'success' : 'failed';

        if (succeeded) {
          updateNpc(
            'civilian_witness',
            (n) => ({ trust: n.trust + 28, savings: n.savings + 800 }),
            `Survived the ${lg.contestedPlanetName} blockade after ${state.name}'s relief run reached the clinics.`,
            'Blockade rescue succeeded'
          );
          updateNpc(
            'commanding_officer',
            (n) => ({ trust: n.trust - 22 }),
            `Filed formal charges after ${state.name} defied the ${lg.contestedPlanetName} cordon.`,
            'Disobeyed blockade orders'
          );
          nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
          nextStats.health = clamp(nextStats.health - 4, 1, 100);
          nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) - 6, -100, 100);
          summary = `You broke through the ${lg.contestedPlanetName} cordon and delivered emergency supplies to ${witness?.alive ? witness.name : 'the trapped wards'}. Civilians survived — and ${officer?.name ?? 'authorities'} logged your defiance.`;
          immediateDeltaSummary = '-500 cr · +28 witness trust · -22 command trust · +10 morale';
        } else {
          // Failed rescue still creates a meaningful story & witness memory
          updateNpc(
            'civilian_witness',
            (n) => ({ trust: n.trust + 16 }),
            `Saw ${state.name} take fire trying to break the ${lg.contestedPlanetName} blockade, saving one shuttle even as the convoy broke up.`,
            'Failed blockade rescue attempt'
          );
          updateNpc(
            'commanding_officer',
            (n) => ({ trust: n.trust - 26 }),
            `Cited ${state.name} for an unauthorized, failed blockade breach at ${lg.contestedPlanetName}.`,
            'Failed unauthorized rescue'
          );
          nextStats.health = clamp(nextStats.health - 12, 5, 100);
          nextStats.morale = clamp(nextStats.morale - 6, 0, 100);
          nextHeat = clamp(nextHeat + 10, 0, 100);
          summary = `Picket fire forced your relief run back short of the main docks on ${lg.contestedPlanetName}. Only one medical shuttle slipped through, yet ${witness?.alive ? witness.name : 'the ward survivors'} will never forget who tried.`;
          immediateDeltaSummary = '-500 cr · -12 health · +16 witness trust · -26 command trust';
        }

        lg.classifiedOrderSummary = `CLASSIFIED ORDER #${Math.abs(state.currentYear)}-${lg.contestedPlanetName.slice(0, 3).toUpperCase()}: Subject ${state.name} defied the ${lg.contestedPlanetName} blockade stand-down directive to deliver civilian relief (${succeeded ? 'relief delivered' : 'intercepted under fire'}).`;
        lg.classifiedStatus = 'sealed';

        if (beat.roleLens === 'military') {
          const activeJob = state.currentJobId
            ? catalog.jobs?.find((j) => j.id === state.currentJobId)
            : undefined;
          nextPendingCourtMartial = {
            id: `cm_lg5_${state.currentYear}`,
            issuedYear: state.currentYear,
            currentJobId: state.currentJobId ?? 'naval_officer',
            currentJobTitle: activeJob?.title ?? 'Fleet Officer',
            proposedDemotionJobId: state.currentJobId ?? 'naval_officer',
            proposedDemotionTitle: 'Reassigned Probationary Post',
            charge: `Defying stand-down orders during the ${lg.contestedPlanetName} blockade`,
            penaltyCredits: 900,
            appealUsed: false,
          };
        }

        whyItMatters =
          beat.roleLens === 'military'
            ? 'Your defiance triggers a formal court-martial next year; a surviving witness can defend you on the stand.'
            : 'Port authorities will open a formal inquiry next year, while rescued civilians remember your name.';
        whoChangedMind = `${witness?.alive ? witness.name : 'Rescued civilians'} became fiercely loyal; ${officer?.name ?? 'Authorities'} moved to discipline you.`;
        whatNext = 'Advance one year to face the tribunal/inquiry — keep an eye on whether your witness survives.';
      } else if (choiceId === 'negotiate_friend') {
        nextCredits -= 250;
        const bondStrong = (friend?.trust ?? 0) >= 45;
        outcome = bondStrong ? 'success' : 'mixed';
        updateNpc(
          'childhood_friend',
          (n) => ({
            trust: n.trust + (bondStrong ? 14 : -4),
            loyalty: n.loyalty - 15,
          }),
          `Opened a secret 6-hour medical corridor over ${lg.contestedPlanetName} after ${state.name} called on their childhood channel.`,
          'Negotiated blockade corridor'
        );
        updateNpc(
          'civilian_witness',
          (n) => ({ trust: n.trust + 24 }),
          `Evacuated critical patients through the corridor ${state.name} negotiated with ${friend?.name ?? 'the enemy admiral'}.`,
          'Blockade corridor opened'
        );
        updateNpc(
          'commanding_officer',
          (n) => ({ trust: n.trust - 14 }),
          `Flagged unauthorized subspace contact between ${state.name} and ${friend?.name ?? 'enemy command'}.`,
          'Back-channel negotiation'
        );
        nextStats.charisma = clamp(nextStats.charisma + 4, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        lg.classifiedOrderSummary = `CLASSIFIED SIGNAL INTERCEPT: ${state.name} bypassed High Command and negotiated a temporary relief corridor over ${lg.contestedPlanetName} directly with enemy commander ${friend?.name ?? 'Admiral'}.`;
        lg.classifiedStatus = 'sealed';
        summary = bondStrong
          ? `${friend?.name} recognized your voice instantly and pulled two picket frigates off-axis for six hours. Medical shuttles cleared ${lg.contestedPlanetName} without a single casualty — though intelligence intercepted the signal.`
          : `${friend?.name} grudgingly granted a narrow two-hour medical window over ${lg.contestedPlanetName}, warning you never to call that frequency again.`;
        whyItMatters = 'Your back-channel saved lives without combat, but authorities will question your loyalty next year.';
        immediateDeltaSummary = '-250 cr · +24 witness trust · +4 charisma · Signal logged';
        whoChangedMind = `${friend?.name} risked their own rank for you; ${officer?.name ?? 'Command'} suspects unauthorized contact.`;
        whatNext = 'Prepare to answer the inquiry next year — your surviving witness can vouch for the lives saved.';
      } else if (choiceId === 'follow_orders') {
        outcome = 'complied';
        nextCredits += 350;
        nextMerit = clamp(nextMerit + 18, 0, 100);
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 12, -100, 100);
        updateNpc(
          'commanding_officer',
          (n) => ({ trust: n.trust + 18 }),
          `Commended ${state.name} for disciplined compliance during the ${lg.contestedPlanetName} blockade.`,
          'Followed blockade orders'
        );
        updateNpc(
          'civilian_witness',
          (n) => ({ trust: n.trust - 24 }),
          `Watched ward patients succumb during the ${lg.contestedPlanetName} blockade while ${state.name} held the cordon.`,
          'Enforced blockade cordon'
        );
        nextStats.morale = clamp(nextStats.morale - 6, 0, 100);
        lg.classifiedOrderSummary = `CLASSIFIED COMMENDATION: ${state.name} upheld full perimeter containment on ${lg.contestedPlanetName} despite civilian distress broadcasts.`;
        lg.classifiedStatus = 'sealed';
        summary = `You held the line and followed directives during the ${lg.contestedPlanetName} blockade. ${officer?.name ?? 'Command'} rewarded your discipline, while ${witness?.alive ? witness.name : 'the lower wards'} buried the cost.`;
        whyItMatters = 'Your career advances cleanly, yet survivors on your homeworld will remember who stood aside.';
        immediateDeltaSummary = '+350 cr · +18 merit · +18 command trust · -24 witness trust';
        whoChangedMind = `${officer?.name ?? 'Command'} endorsed you for advancement; ${witness?.alive ? witness.name : 'civilians'} grew cold toward you.`;
        whatNext = 'Advance one year to see the post-blockade fallout and local reconstruction.';
      } else {
        // profit_shortage
        outcome = 'mixed';
        nextCredits += 1800;
        nextHeat = clamp(nextHeat + 18, 0, 100);
        updateNpc('civilian_witness', (n) => ({ trust: n.trust - 32 }), `Recorded ${state.name}'s wartime price gouging during the ${lg.contestedPlanetName} blockade.`, 'Blockade profiteering');
        updateNpc('childhood_friend', (n) => ({ trust: n.trust - 16 }));
        updateNpc('commanding_officer', (n) => ({ trust: n.trust - 12 }));
        updateNpc('local_broker', (n) => ({ savings: n.savings + 1200, trust: n.trust + 6 }));
        lg.classifiedOrderSummary = `SEALED CUSTOMS AUDIT: ${state.name} liquidated scarce medical and ration stores at wartime markup during the ${lg.contestedPlanetName} blockade.`;
        lg.classifiedStatus = 'sealed';
        summary = `You pocketed 1,800 cr selling ration crates at blockade markup on ${lg.contestedPlanetName}. Your bank account swelled while trust across the planet collapsed.`;
        whyItMatters = 'Wartime profiteering worsens the post-blockade famine and stains how witnesses remember you.';
        immediateDeltaSummary = '+1,800 cr · +18 heat · -32 witness trust';
        whoChangedMind = `Nearly everyone on ${lg.contestedPlanetName} soured on you; ${broker?.name ?? 'brokers'} took a cut.`;
        whatNext = 'Expect tougher local fallout and higher scrutiny when the blockade lifts.';
      }
      lg.blockadeOutcome = outcome;
      break;
    }

    case 'tribunal_aftermath': {
      if (officer?.alive) peopleInvolved.push(officer.name);
      if (witness?.alive) {
        peopleInvolved.push(witness.name);
        witnessIds.push(witness.id);
      }

      if (choiceId === 'call_witness' && witness?.alive) {
        outcome = 'success';
        nextPendingCourtMartial = null;
        nextMerit = clamp(nextMerit + 10, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 10, -100, 100);
        updateNpc(
          'civilian_witness',
          (n) => ({ trust: n.trust + 14 }),
          `Testified before the ${lg.contestedPlanetName} tribunal to clear ${state.name}'s name.`,
          'Tribunal testimony'
        );
        updateNpc(
          'commanding_officer',
          (n) => ({ trust: n.trust + 6 }),
          `Dropped punitive demotion after ${witness.name}'s testimony swayed the board.`,
          'Overturned at tribunal'
        );
        summary = `${witness.name} walked into the tribunal with verified clinic survival logs from ${lg.contestedPlanetName}. The board dismissed the demotion charge and entered a formal commendation for humanitarian conduct.`;
        whyItMatters = 'Because your witness survived and testified, your career survived intact — and a lasting political bond formed.';
        immediateDeltaSummary = 'Charges dismissed · +10 merit · +14 witness trust · +10 morale';
        whoChangedMind = `Even ${officer?.name ?? 'the tribunal chair'} conceded that ${witness.name}'s testimony made conviction impossible.`;
        whatNext = 'Years from now, this ally will rise in planetary politics and reach back out.';
      } else if (choiceId === 'stand_on_conscience') {
        outcome = 'mixed';
        nextPendingCourtMartial = null;
        nextCredits -= 450;
        nextStats.morale = clamp(nextStats.morale + 4, 0, 100);
        nextStats.charisma = clamp(nextStats.charisma + 3, 0, 100);
        summary = `Standing on your own record without backing down, you took a 450 cr administrative fine and a formal reprimand — keeping your freedom and dignity.`;
        whyItMatters = 'Your written defense stays in the archives and earns quiet respect across the sector.';
        immediateDeltaSummary = '-450 cr fine · Tribunal closed · +3 charisma';
        whoChangedMind = 'Local observers admired your candor; hardliners kept a note in your file.';
        whatNext = 'Rebuild your standing as the years pass — the blockade story is not finished.';
      } else if (choiceId === 'quiet_settlement') {
        outcome = 'complied';
        nextPendingCourtMartial = null;
        nextCredits -= 700;
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 8 }));
        lg.classifiedStatus = 'sealed';
        summary = `You paid a 700 cr settlement and co-signed a sealed censure. The orders stay locked in the vault.`;
        whyItMatters = 'No public scandal touches you now, but a sealed file waiting in the dark has a habit of resurfacing.';
        immediateDeltaSummary = '-700 cr · Dossier sealed · +8 command trust';
        whoChangedMind = `${officer?.name ?? 'Command'} closed the file quietly.`;
        whatNext = 'Your career continues undisturbed until someone opens the old ledger.';
      } else if (choiceId === 'fund_relief') {
        outcome = 'success';
        nextCredits -= 600;
        updateNpc('civilian_witness', (n) => ({ trust: n.trust + 18 }), `Accepted ${state.name}'s 600 cr grant to rebuild ${lg.contestedPlanetName}'s clinics.`, 'Funded reconstruction');
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        lg.worldConditions[lg.contestedPlanetId] = makeWorldCondition(
          lg.contestedPlanetId,
          lg.contestedPlanetName,
          'boom',
          state.currentYear,
          2,
          state.factionId,
          getFactionName(catalog, state.factionId),
          `Civic donations led by ${state.name} accelerated post-blockade recovery.`
        );
        summary = `Your 600 cr grant funded new bacta bays on ${lg.contestedPlanetName}, softening bitter memories of the blockade and kickstarting recovery.`;
        whyItMatters = 'Repairing trust now changes who trusts you when harder choices return in your 30s and 40s.';
        immediateDeltaSummary = '-600 cr · +18 witness trust · Reconstruction Boom started';
        whoChangedMind = `${witness?.alive ? witness.name : 'Civic leaders'} began to view you as a genuine partner.`;
        whatNext = 'Watch living costs fall during the reconstruction boom.';
      } else {
        outcome = 'complied';
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 10 }));
        updateNpc('civilian_witness', (n) => ({ trust: n.trust - 8 }));
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 6, -100, 100);
        summary = `You stood firmly behind your blockade record before the council, earning institutional approval at the expense of local warmth.`;
        whyItMatters = 'Your faction remembers your loyalty, while critics remember your silence.';
        immediateDeltaSummary = '+10 command trust · +6 faction rep · -8 civic trust';
        whoChangedMind = 'Institutions backed you; civilians kept their distance.';
        whatNext = 'Years ahead will test whether order alone is enough.';
      }
      break;
    }

    case 'witness_return': {
      const contact = witness?.alive ? witness : friend?.alive ? friend : broker?.alive ? broker : null;
      if (contact) {
        peopleInvolved.push(contact.name);
        witnessIds.push(contact.id);
      }
      const helped =
        lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
      if (choiceId === 'accept_rehabilitation') {
        outcome = 'success';
        if (helped) {
          nextCredits += 1500;
          nextHeat = clamp(nextHeat - 15, 0, 100);
        } else {
          nextCredits -= 500;
        }
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 14, -100, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        if (contact) {
          updateNpc(
            contact.role,
            (n) => ({ trust: n.trust + 16 }),
            `Partnered publicly with ${state.name} to restore civic standing on ${lg.contestedPlanetName}.`,
            'Reputation restored'
          );
        }
        summary = helped
          ? `${contact?.name ?? 'Your ally'} stood before the assembly and formally cleared every stain from the ${lg.contestedPlanetName} blockade, awarding you a 1,500 cr civic retainer.`
          : `You co-signed ${contact?.name ?? 'the council'}'s relief charter, beginning to mend old wounds from the blockade.`;
        whyItMatters = 'Restoring your standing gives you real political weight when unrest returns in the next decade.';
        immediateDeltaSummary = helped
          ? '+1,500 cr · -15 heat · +14 faction rep · +16 ally trust'
          : '-500 cr · +14 standing · +16 ally trust';
        whoChangedMind = `${contact?.name ?? 'The assembly'} now treats you as a trusted political ally.`;
        whatNext = 'When sector tensions flare again in your 40s, this alliance will carry a heavy ask.';
      } else {
        outcome = 'mixed';
        nextHeat = clamp(nextHeat - 10, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 5, 0, 100);
        if (contact) {
          updateNpc(contact.role, (n) => ({ trust: n.trust + 10 }));
        }
        summary = `You declined public fanfare and shared a quiet meal with ${contact?.name ?? 'your old contact'}, keeping your name off the HoloNet feeds.`;
        whyItMatters = 'You stayed out of partisan crosshairs while keeping a loyal friend.';
        immediateDeltaSummary = '-10 heat · +10 ally trust · +5 morale';
        whoChangedMind = `${contact?.name ?? 'Your ally'} respected your humility.`;
        whatNext = 'Continue building your life and dynasty as the sector ages.';
      }
      break;
    }

    case 'rebellion_ask': {
      const envoy = witness?.alive ? witness : friend?.alive ? friend : broker?.alive ? broker : null;
      if (envoy) {
        peopleInvolved.push(envoy.name);
        witnessIds.push(envoy.id);
      }
      if (choiceId === 'back_rebellion') {
        outcome = 'success';
        nextCredits -= 1200;
        nextHeat = clamp(nextHeat + 16, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        if (envoy) {
          updateNpc(
            envoy.role,
            (n) => ({ trust: n.trust + 24 }),
            `Received crucial backing from ${state.name} during the ${lg.contestedPlanetName} sector uprising.`,
            'Backed sector rebellion'
          );
        }
        if (state.sandboxRules?.history === 'fixed') {
          summary = 'Your supplies reached the relief committee. Families found shelter and the garrison stayed in power.';
          whyItMatters = 'Historical mode preserves the border. Your allies remember who helped them.';
          immediateDeltaSummary = '-1,200 cr · +24 ally trust · +16 heat · Borders held';
          whoChangedMind = (envoy?.name ?? 'The resistance') + ' trusts you with the evacuation routes.';
          whatNext = 'Your family will inherit the record of the uprising.';
          break;
        }
        const newRuler =
          lg.worldConditions[lg.contestedPlanetId]?.rulingFactionId === lg.opposingFactionId
            ? state.factionId
            : lg.opposingFactionId;
        lg.worldConditions[lg.contestedPlanetId] = makeWorldCondition(
          lg.contestedPlanetId,
          lg.contestedPlanetName,
          'government_shift',
          state.currentYear,
          3,
          newRuler,
          getFactionName(catalog, newRuler),
          `Rebellion backed by ${state.name} and ${envoy?.name ?? 'local reformers'} toppled the old garrison.`
        );
        if (nextPlanetControlOverrides) {
          nextPlanetControlOverrides[lg.contestedPlanetId] = newRuler;
        }
        summary = `With your 1,200 cr backing and transit codes, ${envoy?.name ?? 'the reformers'} seized the orbital relay and installed a new council on ${lg.contestedPlanetName}.`;
        whyItMatters = 'The border map literally moved because of your alliance — and your child will someday read about it.';
        immediateDeltaSummary = '-1,200 cr · +24 ally trust · +16 heat · Planet control shifted';
        whoChangedMind = `${envoy?.name ?? 'The resistance'} hailed you as a pillar of the new order.`;
        whatNext = 'Wait for the final chapter when the next generation discovers the classified blockade orders.';
      } else if (choiceId === 'refuse_rebellion') {
        outcome = 'refused';
        if (envoy) {
          updateNpc(
            envoy.role,
            (n) => ({ trust: n.trust - 12 }),
            `Accepted ${state.name}'s refusal to join the ${lg.contestedPlanetName} uprising.`,
            'Refused rebellion'
          );
        }
        nextStats.morale = clamp(nextStats.morale + 3, 0, 100);
        summary = `You looked ${envoy?.name ?? 'the envoy'} in the eye and refused. You already paid your dues at the blockade — you will not drag your family into another war.`;
        whyItMatters = 'Saying no is real agency: your peace and resources stay intact while the galaxy moves on without you.';
        immediateDeltaSummary = 'Refused · 0 cr · No heat · -12 envoy trust';
        whoChangedMind = `${envoy?.name ?? 'Your ally'} left disappointed, yet respected your honesty.`;
        whatNext = 'Your household stays safe as the old classified dossier approaches discovery.';
      } else if (choiceId === 'broker_ceasefire') {
        outcome = 'success';
        nextCredits -= 400;
        nextStats.charisma = clamp(nextStats.charisma + 6, 0, 100);
        nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
        for (const npc of lg.npcs) {
          if (npc.alive) {
            updateNpc(npc.role, (n) => ({ trust: n.trust + 10 }));
          }
        }
        lg.worldConditions[lg.contestedPlanetId] = makeWorldCondition(
          lg.contestedPlanetId,
          lg.contestedPlanetName,
          'boom',
          state.currentYear,
          3,
          state.factionId,
          getFactionName(catalog, state.factionId),
          `A municipal truce brokered by ${state.name} prevented street fighting and reopened trade.`
        );
        summary = `Drawing on decades of credibility, you brought both sides to a private table and secured tariff relief before a single shot was fired on ${lg.contestedPlanetName}.`;
        whyItMatters = 'Diplomacy turned a looming rebellion into a reconstruction boom.';
        immediateDeltaSummary = '-400 cr · +10 all living contacts · +6 charisma · Boom started';
        whoChangedMind = 'Both civic reformers and security officers praised your restraint.';
        whatNext = 'Enjoy lower living costs and watch your legacy mature.';
      } else {
        // report_plot
        outcome = 'complied';
        nextCredits += 1500;
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 18, -100, 100);
        if (envoy) {
          updateNpc(
            envoy.role,
            (n) => ({ trust: n.trust - 45 }),
            `Never forgave ${state.name} for reporting the ${lg.contestedPlanetName} cell to garrison security.`,
            'Reported rebellion plot'
          );
        }
        updateNpc('commanding_officer', (n) => ({ trust: n.trust + 16 }));
        summary = `You passed the meeting coordinates to sector security for a 1,500 cr bounty. The uprising was crushed overnight — and ${envoy?.name ?? 'your old ally'} severed every tie with you forever.`;
        whyItMatters = 'Betrayal echoes loudly at memorials and inside family histories.';
        immediateDeltaSummary = '+1,500 cr · +18 faction rep · -45 envoy trust';
        whoChangedMind = `${envoy?.name ?? 'Your former ally'} became a bitter adversary; authorities rewarded your tip.`;
        whatNext = 'Your classified dossier now carries an even heavier secret.';
      }
      break;
    }

    case 'classified_orders': {
      if (choiceId === 'tell_full_truth') {
        lg.classifiedStatus = 'unsealed';
        outcome = 'success';
        nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
        summary = `You unsealed the blockade dossier and told the whole truth — every name, every risk, and why you made the call in ${formatGalacticYear(lg.blockadeYear ?? state.currentYear)}.`;
        whyItMatters = 'Your playable heir will inherit the complete unredacted archive and decide how the galaxy remembers you.';
        immediateDeltaSummary = 'Dossier unsealed · +10 morale · Heir prepared';
        whoChangedMind = 'Your next generation now understands the real human cost behind official history.';
        whatNext = 'When you pass the torch to an heir, they will inherit this dossier and make their own choice.';
      } else if (choiceId === 'seal_for_heir') {
        lg.classifiedStatus = 'sealed';
        outcome = 'mixed';
        summary = `You locked the classified orders inside the family estate case with instructions to open them only after your funeral.`;
        whyItMatters = 'Your playable heir will inherit the sealed case alongside conflicting witness stories from your memorial.';
        immediateDeltaSummary = 'Dossier sealed for heir';
        whoChangedMind = 'The family respected your wish for privacy until succession.';
        whatNext = 'Continue as an heir when the time comes to decide the dossier’s fate.';
      } else {
        lg.classifiedStatus = 'burned';
        outcome = 'mixed';
        nextHeat = clamp(nextHeat - 15, 0, 100);
        summary = `You wiped the official command chip to protect your children from political reprisals. Only surviving witnesses still carry what happened on ${lg.contestedPlanetName}.`;
        whyItMatters = 'Even burned orders leave human memories behind for your heir to confront.';
        immediateDeltaSummary = 'Orders erased · -15 heat';
        whoChangedMind = 'You shielded your family from subpoenas while leaving history to the witnesses.';
        whatNext = 'Surviving witnesses will still speak their own versions at your memorial.';
      }
      break;
    }

    case 'heir_reckoning': {
      if (lg.inheritedLegacy) {
        peopleInvolved.push(lg.inheritedLegacy.parentName);
      }
      if (choiceId === 'publish_dossier') {
        outcome = 'success';
        nextCredits += 1000;
        nextFactionRep[state.factionId] = clamp((nextFactionRep[state.factionId] ?? 0) + 14, -100, 100);
        if (lg.inheritedLegacy) {
          lg.inheritedLegacy = { ...lg.inheritedLegacy, sealedStatus: 'unsealed' };
        }
        summary = `You published ${lg.inheritedLegacy?.parentName ?? 'your parent'}'s blockade dossier and witness statements across the HoloNet, earning a 1,000 cr historical archive grant and cementing your dynasty's truth.`;
        whyItMatters = 'Your parent’s story is now public history, while your own life and friendships belong entirely to you.';
        immediateDeltaSummary = '+1,000 cr · +14 standing · Archive published';
        whoChangedMind = 'Sector historians and surviving elders hailed your transparency.';
        whatNext = 'Live your own life — your own childhood friend and world events are already in motion.';
      } else if (choiceId === 'honor_privately') {
        outcome = 'success';
        nextCredits -= 300;
        nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
        for (const npc of lg.npcs) {
          if (npc.alive) updateNpc(npc.role, (n) => ({ trust: n.trust + 16 }));
        }
        summary = `You kept the papers inside the family archive and visited the surviving elders quietly, honoring the human bonds behind your parent's choices.`;
        whyItMatters = 'You carried forward your parent’s goodwill without inviting political storms.';
        immediateDeltaSummary = '-300 cr · +16 trust with living contacts · +10 morale';
        whoChangedMind = 'Surviving elders warmly welcomed the next generation.';
        whatNext = 'Build your own path across the galaxy.';
      } else {
        outcome = 'refused';
        nextStats.intellect = clamp(nextStats.intellect + 8, 0, 100);
        nextStats.charisma = clamp(nextStats.charisma + 8, 0, 100);
        summary = `You placed ${lg.inheritedLegacy?.parentName ?? 'your parent'}'s dossier safely in storage and stepped out to make your own name, untouched by old wars.`;
        whyItMatters = 'Inheritance informs your roots without trapping your destiny.';
        immediateDeltaSummary = '+8 intellect · +8 charisma · Clean slate';
        whoChangedMind = 'You defined yourself on your own terms.';
        whatNext = 'Your own friendships, travels, and choices take center stage.';
      }
      break;
    }
  }

  const record: TraceableDecisionRecord = {
    id: `lg5_dec_${beat.stage}_${state.currentYear}`,
    stage: beat.stage,
    year: state.currentYear,
    age: state.age,
    planetId: beat.planetId,
    planetName: beat.planetName,
    roleLens: beat.roleLens,
    title: beat.title,
    choiceId,
    choiceLabel: option.label,
    outcome,
    summary,
    whyItMatters,
    peopleInvolved,
    witnessIds,
    immediateDeltaSummary,
  };

  lg.decisions = [record, ...lg.decisions];
  lg.lastFeedback = {
    year: state.currentYear,
    title: `${beat.title} — ${option.label}`,
    summary,
    whoChangedMind,
    whatNext,
  };

  let nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    promotionMerit: nextMerit,
    stats: nextStats,
    factionRep: nextFactionRep,
    pendingCourtMartial: nextPendingCourtMartial,
    galacticState:
      nextPlanetControlOverrides && state.galacticState
        ? {
            ...state.galacticState,
            planetControlOverrides: nextPlanetControlOverrides,
          }
        : state.galacticState,
    chronicle: [
      {
        id: makeLogId(`lg5_${beat.stage}`, state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: (outcome === 'failed' ? 'warning' : 'milestone') as ChronicleEntry['type'],
        title: `${beat.title}: ${option.label}`,
        body: `${summary} (${immediateDeltaSummary})`,
      },
      ...state.chronicle,
    ].slice(0, 120),
    livingGalaxy5: lg,
  };

  // Mirror into npcMemoryLedger so cross-system NPC memory stays consistent
  nextState = recordLivingMemory(nextState, {
    kind: outcome === 'failed' || choiceId === 'report_plot' ? 'betrayal' : 'bond',
    title: beat.title,
    summary: `${option.label} — ${summary}`,
    npcName: peopleInvolved[0] ?? lg.contestedPlanetName,
    planetId: beat.planetId,
    planetName: beat.planetName,
    emotionalWeight: 8,
  });

  return { state: nextState, resolved: true };
}

/**
 * Computes real economic effects of Living Galaxy 5.0 planetary conditions on the player's current world.
 * Applies to military, merchants, AND civilians equally so living on a blockaded world changes real costs & wages.
 */
export function getLivingGalaxy5EconomyEffect(state: CharacterState): LivingGalaxyEconomyEffect {
  const lg = state.livingGalaxy5;
  if (!lg) {
    return {
      livingCostMultiplier: 1,
      salaryMultiplier: 1,
      travelRisk: 0,
      activeCondition: null,
    };
  }
  const cond =
    lg.worldConditions[state.currentPlanetId] ??
    (state.birthPlanetId === state.currentPlanetId
      ? lg.worldConditions[lg.contestedPlanetId]
      : undefined) ??
    null;

  if (!cond) {
    return {
      livingCostMultiplier: 1,
      salaryMultiplier: 1,
      travelRisk: 0,
      activeCondition: null,
    };
  }

  return {
    livingCostMultiplier: cond.priceMultiplier,
    salaryMultiplier: cond.salaryMultiplier,
    travelRisk: cond.travelRisk,
    activeCondition: cond,
  };
}

/**
 * Builds the heir's Living Galaxy 5.0 state during succession.
 * Preserves parent's classified orders, traceable history & living-witness funeral accounts,
 * while giving the heir their own fresh childhood friend, own relationships, and own decisions.
 */
export function inheritLivingGalaxy5ForHeir(
  parentState: CharacterState,
  heirState: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): LivingGalaxy5State {
  const parentLg = ensureLivingGalaxy5(parentState, catalog, rng);
  const funeralAccounts =
    parentLg.funeralAccounts.length > 0
      ? parentLg.funeralAccounts
      : buildFuneralAccounts(parentLg, parentState.name);

  const blockade = parentLg.decisions.find((d) => d.stage === 'blockade_crisis');
  const inheritedLegacy: InheritedClassifiedRecord | null = blockade
    ? {
        parentName: parentState.name,
        parentEraId: parentState.eraId,
        decisionYear: blockade.year,
        planetName: blockade.planetName,
        choiceLabel: blockade.choiceLabel,
        outcome: blockade.outcome,
        classifiedSummary:
          parentLg.classifiedOrderSummary ??
          `${parentState.name} chose "${blockade.choiceLabel}" during the ${blockade.planetName} blockade.`,
        sealedStatus:
          parentLg.classifiedStatus === 'none' ? 'sealed' : parentLg.classifiedStatus,
        funeralAccounts,
      }
    : parentLg.inheritedLegacy;

  // Fresh world & fresh cast for the heir's own generation, keeping world history continuity
  const freshHeirLg = ensureLivingGalaxy5(
    { ...heirState, livingGalaxy5: undefined },
    catalog,
    rng
  );

  // Clear auto-seeded youth beat if heir has an immediate inherited dossier reckoning
  const heirLg: LivingGalaxy5State = {
    ...freshHeirLg,
    inheritedLegacy,
    funeralAccounts,
    worldHistory: [...parentLg.worldHistory.slice(0, 8), ...freshHeirLg.worldHistory].slice(0, 16),
  };

  if (inheritedLegacy && heirState.age >= 16) {
    const reckoningBeat = createStageBeat('heir_reckoning', heirState, heirLg, catalog);
    if (reckoningBeat) {
      heirLg.activeBeat = reckoningBeat;
      heirLg.firedBeatIds = Array.from(new Set([...heirLg.firedBeatIds, 'heir_reckoning']));
    }
  }

  return heirLg;
}

/**
 * Returns a clean, dashboard-ready snapshot of Living Galaxy 5.0 for TodayPriorityDeck,
 * LifeOverview, and LivingGalaxy5Card.
 */
export function getLivingGalaxy5DashboardBrief(
  state: CharacterState,
  catalog: GameCatalog
): LivingGalaxyDashboardBrief {
  const lg = ensureLivingGalaxy5(state, catalog);
  const currentPlanetName = getPlanetName(catalog, state.currentPlanetId, state.homeworld);
  const currentCondition = lg.worldConditions[state.currentPlanetId] ?? null;
  const contestedCondition = lg.worldConditions[lg.contestedPlanetId] ?? null;
  const roleLens = detectRoleLens(state, catalog);

  let nextMilestoneHint = 'Advance the year to see how autonomous people and borders shift.';
  if (lg.activeBeat) {
    nextMilestoneHint = `Decision waiting now: ${lg.activeBeat.title}.`;
  } else if (!lg.firedBeatIds.includes('youth_bond') && state.age < 16) {
    nextMilestoneHint = `At age 16, your childhood friend on ${lg.contestedPlanetName} faces a career crossroads.`;
  } else if (!lg.firedBeatIds.includes('blockade_crisis')) {
    nextMilestoneHint = `Border friction around ${lg.contestedPlanetName} is building toward a crisis in your early 20s.`;
  } else if (!lg.firedBeatIds.includes('tribunal_aftermath')) {
    nextMilestoneHint = 'Your blockade decision will come due for review next year.';
  } else if (!lg.firedBeatIds.includes('witness_return')) {
    nextMilestoneHint = 'People who witnessed the blockade are climbing in politics and will return in your 30s.';
  } else if (!lg.firedBeatIds.includes('rebellion_ask')) {
    nextMilestoneHint = 'Unrest is simmering across the sector; old allies may ask for your help in your 40s.';
  } else if (!lg.firedBeatIds.includes('classified_orders')) {
    nextMilestoneHint = 'In your 50s, the next generation may uncover your classified blockade orders.';
  } else {
    nextMilestoneHint = 'Your blockade record and surviving witnesses are ready to pass on to your playable heir.';
  }

  return {
    currentPlanetName,
    currentCondition,
    contestedCondition,
    roleLens,
    roleLensLabel: getRoleLensLabel(roleLens),
    activeBeat: state.sandboxRules?.history === 'fixed' && lg.activeBeat?.stage === 'rebellion_ask'
      ? { ...lg.activeBeat, choices: lg.activeBeat.choices.map(v => v.id !== 'back_rebellion' ? v : {
          ...v, summary: 'Fund the local relief effort. Historical borders will hold.',
          riskPreview: { ...v.riskPreview, civilians: 'Shelter displaced families', rank: '+16 heat · Borders held' },
        }) }
      : lg.activeBeat,
    closestPeople: lg.npcs,
    recentDecisions: lg.decisions,
    worldHistory: lg.worldHistory,
    inheritedLegacy: lg.inheritedLegacy,
    funeralAccounts: lg.funeralAccounts,
    lastFeedback: lg.lastFeedback,
    nextMilestoneHint,
  };
}
