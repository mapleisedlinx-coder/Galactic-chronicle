import factionDossiersRaw from '../data/faction_dossiers.json';
import type {
  CharacterState,
  FactionAlignment,
  FactionData,
  ForcePolicy,
  GameCatalog,
} from './types';

export interface FactionLeaderProfile {
  name: string;
  title: string;
  species: string;
  reignNote: string;
  bio: string;
}

export interface FactionHighCommandMember {
  name: string;
  title: string;
  species: string;
  specialty: string;
}

export interface FactionEraLeadershipProfile {
  leader: FactionLeaderProfile;
  highCommand: FactionHighCommandMember[];
  eraCapitalOverride?: string;
  eraNote?: string;
}

export interface FactionDossierRecord {
  factionId: string;
  motto: string;
  governmentType: string;
  ideology: string;
  lawsAndJustice: string;
  dailyLife: string;
  capitalWorld: string;
  strongholds: string[];
  signatureFleets: string[];
  groundForces: string[];
  specialUnits: string[];
  defaultLeadership: FactionEraLeadershipProfile;
  leadershipByEra: Record<string, FactionEraLeadershipProfile>;
}

export interface ResolvedFactionLeader extends FactionLeaderProfile {
  isPlayer: boolean;
}

export interface ResolvedFactionRankItem {
  tier: number;
  title: string;
  isCurrent: boolean;
  isApex: boolean;
}

export interface ResolvedFactionRelation {
  id: string;
  name: string;
  shortName: string;
}

export interface PlayerFactionRankStatus {
  tier: number;
  title: string;
  isTopLeader: boolean;
  topThreshold: number;
}

export interface ResolvedFactionDossier {
  factionId: string;
  eraId: string;
  motto: string;
  governmentType: string;
  ideology: string;
  lawsAndJustice: string;
  dailyLife: string;
  capitalWorld: string;
  strongholds: string[];
  signatureFleets: string[];
  groundForces: string[];
  specialUnits: string[];
  eraNote: string | null;
  activeLeader: ResolvedFactionLeader;
  canonicalLeader: FactionLeaderProfile;
  canonicalPredecessor: FactionLeaderProfile | null;
  playerIsLeader: boolean;
  playerActiveRankTier: number | null;
  playerActiveRankTitle: string | null;
  topLeadershipThreshold: number;
  highCommand: FactionHighCommandMember[];
  rankLadder: ResolvedFactionRankItem[];
  allies: ResolvedFactionRelation[];
  rivals: ResolvedFactionRelation[];
  canDefectTo: ResolvedFactionRelation[];
  defectionRules: FactionData['defectionRules'];
  forcePolicy: ForcePolicy;
  alignment: FactionAlignment;
}

const FACTION_DOSSIERS: Record<string, FactionDossierRecord> =
  factionDossiersRaw as Record<string, FactionDossierRecord>;

export function getFactionDossierRecord(
  factionId: string
): FactionDossierRecord | undefined {
  return FACTION_DOSSIERS[factionId];
}

export function getAllFactionDossierRecords(): Record<string, FactionDossierRecord> {
  return FACTION_DOSSIERS;
}

export function getFactionTopLeadershipThreshold(faction: FactionData): number {
  const ladderLen = faction.rank_ladder?.length ?? 12;
  return Math.min(12, Math.max(10, ladderLen));
}

export function getPlayerActiveFactionRank(
  state: CharacterState | undefined,
  faction: FactionData,
  catalog: GameCatalog
): PlayerFactionRankStatus | null {
  if (!state || !state.alive || state.factionId !== faction.id) {
    return null;
  }

  const topThreshold = getFactionTopLeadershipThreshold(faction);

  const currentJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId)
    : undefined;

  if (currentJob && currentJob.faction === faction.id) {
    const tier = Math.max(1, currentJob.rankTier);
    const ladderFallback =
      faction.rank_ladder[
        Math.min(faction.rank_ladder.length - 1, Math.max(0, tier - 1))
      ];
    const title = currentJob.title || currentJob.rankLabel || ladderFallback || 'Officer';
    return {
      tier,
      title,
      isTopLeader: tier >= topThreshold,
      topThreshold,
    };
  }

  // Fallback to active CareerHistoryEntry when catalog jobs for an era aren't loaded in memory
  const matchingHistory = [...(state.careerHistory ?? [])]
    .reverse()
    .find(
      (entry) =>
        entry.factionId === faction.id &&
        (entry.endYear === null ||
          (state.currentJobId !== null && entry.jobId === state.currentJobId))
    );

  if (matchingHistory) {
    const tier = Math.max(1, matchingHistory.rankTier);
    const ladderFallback =
      faction.rank_ladder[
        Math.min(faction.rank_ladder.length - 1, Math.max(0, tier - 1))
      ];
    const title = matchingHistory.title || ladderFallback || 'Officer';
    return {
      tier,
      title,
      isTopLeader: tier >= topThreshold,
      topThreshold,
    };
  }

  return null;
}

function buildFallbackDossierRecord(faction: FactionData): FactionDossierRecord {
  return {
    factionId: faction.id,
    motto: `${faction.shortName} Charter`,
    governmentType: 'Galactic Power',
    ideology: faction.description,
    lawsAndJustice: `Enforced across ${faction.headquarters} and aligned worlds according to ${faction.shortName} decree.`,
    dailyLife: `Citizens and operatives under ${faction.name} balance regional commerce, security patrols, and faction service.`,
    capitalWorld: faction.headquarters,
    strongholds: [faction.headquarters],
    signatureFleets: [`${faction.shortName} Patrol & Strike Flotillas`],
    groundForces: [`${faction.shortName} Planetary Garrisons`],
    specialUnits: [`${faction.shortName} Honor Guard`],
    defaultLeadership: {
      leader: {
        name: `Supreme Leader of ${faction.shortName}`,
        title: faction.rank_ladder[faction.rank_ladder.length - 1] ?? 'Supreme Commander',
        species: 'Various',
        reignNote: `Seated at ${faction.headquarters}`,
        bio: faction.description,
      },
      highCommand: [
        {
          name: `${faction.shortName} High Council`,
          title: 'Executive Directorate',
          species: 'Various',
          specialty: 'Grand Strategy & Governance',
        },
        {
          name: `${faction.shortName} Fleet Command`,
          title: 'Naval High Command',
          species: 'Various',
          specialty: 'Sector Patrols & Operations',
        },
      ],
    },
    leadershipByEra: {},
  };
}

function resolveFactionRelations(
  ids: string[],
  catalog: GameCatalog
): ResolvedFactionRelation[] {
  return ids.map((id) => {
    const found = catalog.factions.find((f) => f.id === id);
    return {
      id,
      name: found?.name ?? id,
      shortName: found?.shortName ?? id,
    };
  });
}

export function resolveFactionDossier(
  faction: FactionData,
  eraId: string,
  catalog: GameCatalog,
  state?: CharacterState
): ResolvedFactionDossier {
  const record = getFactionDossierRecord(faction.id) ?? buildFallbackDossierRecord(faction);
  const eraLeadership = record.leadershipByEra[eraId] ?? record.defaultLeadership;
  const canonicalLeader = eraLeadership.leader;
  const topThreshold = getFactionTopLeadershipThreshold(faction);
  const playerRank = getPlayerActiveFactionRank(state, faction, catalog);
  const playerIsLeader = Boolean(playerRank?.isTopLeader);

  let activeLeader: ResolvedFactionLeader = {
    ...canonicalLeader,
    isPlayer: false,
  };
  let canonicalPredecessor: FactionLeaderProfile | null = null;
  let highCommand: FactionHighCommandMember[] = [...eraLeadership.highCommand];

  if (playerIsLeader && state && playerRank) {
    const dynastyLabel = state.dynastyName ? `House ${state.dynastyName}` : 'Founder Lineage';
    const generationLabel = `Gen ${state.generation ?? 1}`;
    const eraName = catalog.eras.find((e) => e.id === eraId)?.name ?? eraId;

    activeLeader = {
      name: state.name,
      title: playerRank.title,
      species: state.speciesName || state.speciesId,
      reignNote: `Your Reign · ${dynastyLabel} (${generationLabel})`,
      bio: `Rose through the ranks of ${faction.name} during ${eraName} to assume supreme authority from ${eraLeadership.eraCapitalOverride ?? record.capitalWorld}, commanding the faction's fleets, policy, and high command.`,
      isPlayer: true,
    };
    canonicalPredecessor = canonicalLeader;

    // Keep the canonical predecessor visible as Senior Advisor / Former Leader without duplicating
    const alreadyListed = highCommand.some(
      (m) => m.name.toLowerCase() === canonicalLeader.name.toLowerCase()
    );
    if (!alreadyListed) {
      highCommand = [
        {
          name: canonicalLeader.name,
          title: `Former ${canonicalLeader.title}`,
          species: canonicalLeader.species,
          specialty: 'Predecessor & Senior High Command Advisor',
        },
        ...highCommand,
      ];
    }
  }

  const capitalWorld =
    eraLeadership.eraCapitalOverride || record.capitalWorld || faction.headquarters;

  const strongholds = record.strongholds.includes(capitalWorld)
    ? record.strongholds
    : [capitalWorld, ...record.strongholds];

  const ladder = faction.rank_ladder ?? [];
  const rankLadder: ResolvedFactionRankItem[] = ladder.map((title, idx) => {
    const tier = idx + 1;
    const isApex = tier >= topThreshold || idx === ladder.length - 1;
    const isCurrent =
      playerRank !== null &&
      (playerRank.tier === tier ||
        (idx === ladder.length - 1 && playerRank.tier > ladder.length));
    return {
      tier,
      title,
      isCurrent,
      isApex,
    };
  });

  return {
    factionId: faction.id,
    eraId,
    motto: record.motto,
    governmentType: record.governmentType,
    ideology: record.ideology,
    lawsAndJustice: record.lawsAndJustice,
    dailyLife: record.dailyLife,
    capitalWorld,
    strongholds,
    signatureFleets: record.signatureFleets,
    groundForces: record.groundForces,
    specialUnits: record.specialUnits,
    eraNote: eraLeadership.eraNote ?? null,
    activeLeader,
    canonicalLeader,
    canonicalPredecessor,
    playerIsLeader,
    playerActiveRankTier: playerRank?.tier ?? null,
    playerActiveRankTitle: playerRank?.title ?? null,
    topLeadershipThreshold: topThreshold,
    highCommand,
    rankLadder,
    allies: resolveFactionRelations(faction.alliedFactions ?? [], catalog),
    rivals: resolveFactionRelations(faction.rivals ?? [], catalog),
    canDefectTo: resolveFactionRelations(faction.can_defect_to ?? [], catalog),
    defectionRules: faction.defectionRules,
    forcePolicy: faction.forcePolicy,
    alignment: faction.alignment,
  };
}
