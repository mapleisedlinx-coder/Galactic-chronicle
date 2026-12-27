import chronicleSystemsData from '../../data/chronicle_systems.json';
import type { CharacterState, ChronicleEntry, ChronicleSystemsState, GameCatalog } from '../types';
import { makeMonotonicChronicleId } from '../chronicleIds';

export type BlueEventContext =
  | 'combat_blockade'
  | 'political_diplomacy'
  | 'tech_engineering'
  | 'underworld_commerce'
  | 'force_mystic'
  | 'personal_civic';

export interface BlueOptionMatch {
  id: string;
  badge: string;
  label: string;
  description: string;
  sourceName: string;
  creditsBonus: number;
  repBonus: number;
  moraleBonus: number;
  context?: BlueEventContext;
  contextLabel?: string;
  outcomeSummary?: string;
}

export interface HolocronConceptDef {
  id: string;
  title: string;
  badge: string;
  summary: string;
  details: string;
  relatedTerms: string[];
}

export interface FleetLogisticsReport {
  combatReadiness: number;
  mothballed: boolean;
  activeWarships: number;
  activeSquadrons: number;
  baseAnnualUpkeep: number;
  effectiveAnnualUpkeep: number;
  mobilizationCost: number;
  refitToFullCost: number;
  readinessLabel: 'Combat Ready' | 'Degraded' | 'Low Readiness' | 'Mothballed';
}

export interface StarNpcProfile {
  id: string;
  name: string;
  role: string;
  kind: 'ally' | 'nemesis';
  bondOrThreat: number;
  synergyLabel: string;
  tags: string[];
}

export const DATA = chronicleSystemsData as {
  blueOptionTemplates: Array<{
    id: string;
    badge: string;
    requirementType:
      | 'droid_or_ship'
      | 'force_power'
      | 'beskar_armor'
      | 'starship_or_module'
      | 'living_companion'
      | 'underworld_rank';
    relevantContexts?: BlueEventContext[];
    label: string;
    description: string;
    creditsBonus: number;
    repBonus: number;
    variants?: Partial<
      Record<
        BlueEventContext,
        {
          badge?: string;
          label: string;
          description: string;
          outcomeSummary?: string;
          creditsMult?: number;
          repMult?: number;
          relevanceBoost?: number;
        }
      >
    >;
  }>;
  nemesisTags: Array<{ id: string; label: string; adaptation: string }>;
  transformationArcs: Array<{
    id: string;
    title: string;
    scarOrigin: string;
    bonusSummary: string;
  }>;
  concepts: Record<string, HolocronConceptDef>;
};

export function makeChronicleEntry(
  character: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeMonotonicChronicleId(
      prefix,
      character.currentYear,
      character.age,
      character.chronicle.length + 1
    ),
    year: character.currentYear,
    age: character.age,
    type,
    title,
    body,
  };
}

export function getHolocronConcept(termId: string): HolocronConceptDef | null {
  return DATA.concepts[termId] ?? null;
}

export function getAllHolocronConcepts(): HolocronConceptDef[] {
  return Object.values(DATA.concepts);
}

/**
 * Safely initializes or migrates ChronicleSystemsState on any new or legacy CharacterState.
 */
export function ensureChronicleSystems(
  character: CharacterState,
  _catalog?: GameCatalog,
  _rng?: () => number
): ChronicleSystemsState {
  const existing = character.chronicleSystems as Partial<ChronicleSystemsState> | undefined;
  if (existing) {
    return {
      nemesisLedger: Array.isArray(existing.nemesisLedger) ? existing.nemesisLedger : [],
      scarsAndTransformations: Array.isArray(existing.scarsAndTransformations)
        ? existing.scarsAndTransformations
        : [],
      fleetLogistics: existing.fleetLogistics ?? {
        combatReadiness: 100,
        mothballed: false,
        lastUpkeepPaid: 0,
        lastMobilizedYear: null,
      },
      blueOptionsUsedCount: existing.blueOptionsUsedCount ?? 0,
      failForwardCount: existing.failForwardCount ?? 0,
    };
  }

  return {
    nemesisLedger: [],
    scarsAndTransformations: [],
    fleetLogistics: {
      combatReadiness: 100,
      mothballed: false,
      lastUpkeepPaid: 0,
      lastMobilizedYear: null,
    },
    blueOptionsUsedCount: 0,
    failForwardCount: 0,
  };
}
