import type { CharacterState, GameCatalog } from './types';
import { getCharacterCareerTier, getJobById } from './catalogIndex';

export type StrategicSystemId =
  | 'fleet_covert'
  | 'syndicate'
  | 'sovereignty'
  | 'senate'
  | 'supremacy'
  | 'galactic_exchange';

export interface StrategicGateStatus {
  id: StrategicSystemId;
  title: string;
  unlocked: boolean;
  sandboxOverridden: boolean;
  requirementLabel: string;
  progressLabel: string;
  loreHint: string;
}

const UNDERWORLD_ARCHETYPES = new Set([
  'underworld',
  'bounty_hunter',
  'smuggler',
  'pirate',
  'criminal',
  'cartel',
  'syndicate',
]);

function hasUnderworldBackground(state: CharacterState, catalog: GameCatalog): boolean {
  const job = state.currentJobId ? getJobById(catalog, state.currentJobId) : null;
  if (job) {
    const factionKey = String(job.faction ?? '').toLowerCase();
    const idAndTitle = `${job.id ?? ''} ${job.title ?? ''} ${factionKey}`.toLowerCase();
    if (
      UNDERWORLD_ARCHETYPES.has(factionKey) ||
      /smuggl|cartel|syndicate|pirate|bounty|scoundrel|assassin|crime|vigo|underworld/.test(
        idAndTitle
      )
    ) {
      return true;
    }
  }
  const rep = state.factionRep ?? {};
  return (rep.hutt_cartel ?? 0) >= 15 || (rep.black_sun ?? 0) >= 15 || (rep.crimson_dawn ?? 0) >= 15;
}

export function evaluateStrategicGate(
  state: CharacterState,
  catalog: GameCatalog,
  systemId: StrategicSystemId,
  sandboxUnlockAll = false
): StrategicGateStatus {
  const rankTier = getCharacterCareerTier(state, catalog);
  const age = state.age;
  const currentFactionRep = state.factionRep?.[state.factionId] ?? 0;
  const shipCount = state.ownedStarshipIds?.length ?? 0;
  const crimeHeat = state.galactic_heat ?? 0;
  const crimeKillsOrOps = (state.careerHistory?.length ?? 0) + (state.fleetCommand ? 1 : 0);

  if (sandboxUnlockAll) {
    const base = evaluateStrategicGate(state, catalog, systemId, false);
    return {
      ...base,
      unlocked: true,
      sandboxOverridden: !base.unlocked,
    };
  }

  switch (systemId) {
    case 'fleet_covert': {
      const hasOps = Boolean(state.fleetCommand) || Boolean(state.espionage?.active);
      const unlocked = age >= 17 && (rankTier >= 3 || hasOps || shipCount >= 1);
      return {
        id: 'fleet_covert',
        title: 'Fleet Command & Covert Ops',
        unlocked,
        sandboxOverridden: false,
        requirementLabel: 'Age 17+ and Career Tier III+, Starship Owner, or Active Commission',
        progressLabel: `Age ${age}/17 · Rank Tier ${rankTier}/3 · Ships ${shipCount}/1`,
        loreHint:
          'Earn your wings as a spacer or reach Tier III in any galactic service before commanding capital task forces and deep-cover intelligence cells.',
      };
    }

    case 'syndicate': {
      const hasRoutes =
        (state.underworldNetwork?.routesControlledCount ?? 0) > 0 ||
        (state.underworldCantina?.rackets?.length ?? 0) > 0;
      const underworldCareer = hasUnderworldBackground(state, catalog);
      const unlocked =
        age >= 17 && (rankTier >= 3 || underworldCareer || hasRoutes || crimeHeat >= 15);
      return {
        id: 'syndicate',
        title: 'Underworld Syndicate & Rackets',
        unlocked,
        sandboxOverridden: false,
        requirementLabel: 'Age 17+ and Underworld/Smuggler Path, Heat 15+, or Rank Tier III+',
        progressLabel: `Age ${age}/17 · Rank Tier ${rankTier}/3 · Heat ${crimeHeat}/15`,
        loreHint:
          'Establish your street reputation through shadow contracts, smuggling runs, or Tier III prominence before carving up Outer Rim spice lanes.',
      };
    }

    case 'sovereignty': {
      const hasSubordinates = (state.commandState?.subordinates?.length ?? 0) > 0;
      const hasOffice = Boolean(state.electionState?.heldOffice);
      const unlocked = age >= 18 && (rankTier >= 4 || hasSubordinates || hasOffice);
      return {
        id: 'sovereignty',
        title: 'Command & Doctrine Cabinet',
        unlocked,
        sandboxOverridden: false,
        requirementLabel: 'Age 18+ and Career Tier IV+, Held Office, or Officer Staff',
        progressLabel: `Age ${age}/18 · Rank Tier ${rankTier}/4`,
        loreHint:
          'Prove your mettle in the mid-ranks first—sector officers, masters, and executives unlock subordinate councils and policy doctrines at Tier IV.',
      };
    }

    case 'senate': {
      const hasOffice = Boolean(state.electionState?.heldOffice || state.electionState?.activeCampaign);
      const hasSenateStanding =
        (state.senateChamberState?.billsPassedCount ?? 0) > 0 ||
        (state.senateChamberState?.history?.length ?? 0) > 0;
      const unlocked =
        age >= 18 &&
        (rankTier >= 4 || hasOffice || hasSenateStanding || currentFactionRep >= 35);
      return {
        id: 'senate',
        title: 'Galactic Senate & Charters',
        unlocked,
        sandboxOverridden: false,
        requirementLabel: 'Age 18+ and Rank Tier IV+, Elected Office, or Faction Standing 35+',
        progressLabel: `Age ${age}/18 · Tier ${rankTier}/4 · Standing ${currentFactionRep}/35`,
        loreHint:
          'Coruscant floor votes and sector charters require political clout—build faction trust, run for office, or rise to Tier IV.',
      };
    }

    case 'supremacy': {
      const isSovereign = Boolean(
        state.galacticState?.activeAlternateEra &&
          state.galacticState.activeAlternateEra.sovereignClaimed !== false
      );
      const instWings = state.legacyInstitution?.wings?.length ?? 0;
      const instPrestige = state.legacyInstitution?.prestige ?? 0;
      const unlocked =
        age >= 21 && (rankTier >= 7 || isSovereign || instWings >= 2 || instPrestige >= 60);
      return {
        id: 'supremacy',
        title: 'Supremacy & Apex Echelon',
        unlocked,
        sandboxOverridden: false,
        requirementLabel: 'Age 21+ and High Command Rank Tier VII+ or Sovereign Mandate',
        progressLabel: `Age ${age}/21 · Rank Tier ${rankTier}/7`,
        loreHint:
          'Shape entire sectors, reform faction doctrines, and ascend toward Grand Moff, Grand Master, or Supreme Chancellor authority at Tier VII+.',
      };
    }

    case 'galactic_exchange': {
      const unlocked =
        age >= 17 &&
        (rankTier >= 2 || state.credits >= 5000 || shipCount >= 1 || crimeKillsOrOps >= 2);
      return {
        id: 'galactic_exchange',
        title: 'Galactic Exchange & Cartel Markets',
        unlocked,
        sandboxOverridden: false,
        requirementLabel: 'Age 17+ and 5,000+ Credits, Starship Owner, or Rank Tier II+',
        progressLabel: `Age ${age}/17 · Credits ${state.credits.toLocaleString()}/5,000 · Tier ${rankTier}/2`,
        loreHint:
          'Accumulate starter capital or commercial standing before trading hyperlane futures, guild bonds, and beskar futures.',
      };
    }
  }
}

export function evaluateAllStrategicGates(
  state: CharacterState,
  catalog: GameCatalog,
  sandboxUnlockAll = false
): Record<StrategicSystemId, StrategicGateStatus> {
  return {
    fleet_covert: evaluateStrategicGate(state, catalog, 'fleet_covert', sandboxUnlockAll),
    syndicate: evaluateStrategicGate(state, catalog, 'syndicate', sandboxUnlockAll),
    sovereignty: evaluateStrategicGate(state, catalog, 'sovereignty', sandboxUnlockAll),
    senate: evaluateStrategicGate(state, catalog, 'senate', sandboxUnlockAll),
    supremacy: evaluateStrategicGate(state, catalog, 'supremacy', sandboxUnlockAll),
    galactic_exchange: evaluateStrategicGate(state, catalog, 'galactic_exchange', sandboxUnlockAll),
  };
}
