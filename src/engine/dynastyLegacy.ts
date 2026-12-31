import { readMilestoneArchive } from './chronicle/milestoneArchive';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { prependChronicle } from './chronicle/entries';
import {
  clamp,
  extractDynastySurname,
  formatGalacticYear,
  makeLogId,
} from './enginePrimitives';
import { ensureWorldStoryState } from './worldStory/standing';
import type {
  CharacterGender,
  CharacterState,
  GameCatalog,
  RelationshipRecord,
} from './types';

export type DynastyTieKind = 'political_ally' | 'family_rival';
export type DynastyTieStatus = 'active' | 'honored' | 'settled' | 'escalated';
export type AncestorLandmarkKind =
  | 'institution'
  | 'business'
  | 'venue'
  | 'monument'
  | 'stronghold'
  | 'conquest'
  | 'residence';

export interface DynastyGenerationRecord {
  id: string;
  generation: number;
  name: string;
  speciesId: string;
  speciesName: string;
  gender?: CharacterGender;
  age: number;
  eraId: string;
  eraName: string;
  factionId: string;
  factionName: string;
  homeworld: string;
  birthPlanetId?: string;
  birthYear: number;
  endYear: number;
  alive: boolean;
  highestTitle: string;
  peakCredits: number;
  alignmentLabel: string;
  notableDeed: string;
  recordedMoments?: {id:string;year:number;age:number;title:string;body:string}[];
  planetsShaped: string[];
  businessesFounded: string[];
  alliesCount: number;
  rivalsCount: number;
}

export interface DynastyInheritedTie {
  id: string;
  kind: DynastyTieKind;
  name: string;
  subtitle: string;
  originGeneration: number;
  originAncestorName: string;
  originYear: number;
  reason: string;
  factionId?: string;
  planetId?: string;
  planetName?: string;
  relationshipId?: string;
  intensity: number;
  status: DynastyTieStatus;
  resolvedGeneration?: number;
  resolvedYear?: number;
  resolvedNote?: string;
}

export interface AncestorWorldLandmark {
  id: string;
  label: string;
  kind: AncestorLandmarkKind;
  ancestorName: string;
  generation: number;
  year: number;
}

export type AncestorWorldReputationLabel =
  | 'Revered Benefactors'
  | 'Respected Family Name'
  | 'Known Local House'
  | 'Divisive Legacy'
  | 'Infamous Bloodline';

export interface AncestorWorldMark {
  planetId: string;
  planetName: string;
  reputationDelta: number;
  reputationLabel: AncestorWorldReputationLabel;
  landmarks: AncestorWorldLandmark[];
  lastUpdatedGeneration: number;
  visitedByGenerations: number[];
}

export interface DynastyLegacyState {
  dynastyName: string;
  generations: DynastyGenerationRecord[];
  inheritedTies: DynastyInheritedTie[];
  worldMarks: Record<string, AncestorWorldMark>;
  lastDiplomacyYear: number | null;
}

export interface SuccessionLegacyPreview {
  dynastyName: string;
  currentGeneration: number;
  politicalAllies: DynastyInheritedTie[];
  familyRivals: DynastyInheritedTie[];
  shapedWorlds: AncestorWorldMark[];
  totalLandmarks: number;
}

const INSTITUTION_LABELS: Record<'clinic' | 'school' | 'market' | 'housing', string> = {
  clinic: 'Community Clinic Expansion',
  school: 'Learning Cooperative',
  market: 'Market & Workshops',
  housing: 'Affordable Housing Quarter',
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function classifyWorldReputation(delta: number): AncestorWorldReputationLabel {
  if (delta >= 26) return 'Revered Benefactors';
  if (delta >= 12) return 'Respected Family Name';
  if (delta <= -22) return 'Infamous Bloodline';
  if (delta <= -8) return 'Divisive Legacy';
  return 'Known Local House';
}

function resolveAlignmentLabel(state: CharacterState): string {
  if (!state.forceSensitive) return 'Non-Sensitive';
  if (state.forceAlignment >= 25) return 'Light Side';
  if (state.forceAlignment <= -25) return 'Dark Side';
  return 'Grey Balance';
}

function resolveHighestTitle(state: CharacterState, catalog: GameCatalog): string {
  const currentJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const bestCareer = state.careerHistory.reduce(
    (best, cur) => (cur.rankTier > best.rankTier ? cur : best),
    { title: currentJob?.title ?? 'Independent Citizen', rankTier: currentJob?.rankTier ?? 0 },
  );
  if (currentJob && currentJob.rankTier >= bestCareer.rankTier) {
    return currentJob.title;
  }
  return bestCareer.title;
}

function resolveNotableDeed(state: CharacterState, catalog: GameCatalog): string {
  const saga = state.sagaExpansion;
  if (saga?.mandalorianCreed.isMandalore) return "Mand'alor — Wielder of the Darksaber";
  if ((saga?.conqueredPlanetIds.length ?? 0) > 0) {
    const n = saga!.conqueredPlanetIds.length;
    return `House held records of ${n} conquered world${n === 1 ? '' : 's'}`;
  }
  if (state.businessEmpire) {
    return `Held ${state.businessEmpire.companyName} (${state.businessEmpire.branches.length} branch${state.businessEmpire.branches.length === 1 ? '' : 'es'})`;
  }
  if (state.bloodlines?.monument) {
    return `House ${state.bloodlines.name} monument recorded`;
  }
  const completedProjects = Object.values(state.settlements?.worlds ?? {}).reduce(
    (sum, w) =>
      sum +
      (w.improvements?.clinic ?? 0) +
      (w.improvements?.school ?? 0) +
      (w.improvements?.market ?? 0) +
      (w.improvements?.housing ?? 0),
    0,
  );
  if (completedProjects > 0) {
    return `Civic records include ${completedProjects} landmark${completedProjects === 1 ? '' : 's'} across the galaxy`;
  }
  const bestTitle = resolveHighestTitle(state, catalog);
  if (bestTitle !== 'Independent Citizen') {
    return `Served as ${bestTitle}`;
  }
  return state.alive ? 'Shaping the family legacy' : (state.causeOfDeath ?? 'Entered the family chronicle');
}

function planetNameFor(catalog: GameCatalog, planetId: string, fallback?: string): string {
  return catalog.planets.find((p) => p.id === planetId)?.name ?? fallback ?? planetId;
}

function extractCurrentGenerationWorldMarks(
  state: CharacterState,
  catalog: GameCatalog,
): Record<string, AncestorWorldMark> {
  const gen = state.generation ?? 1;
  const marks: Record<string, AncestorWorldMark> = {};

  const ensureMark = (planetId: string, fallbackName?: string): AncestorWorldMark => {
    if (!marks[planetId]) {
      marks[planetId] = {
        planetId,
        planetName: planetNameFor(catalog, planetId, fallbackName),
        reputationDelta: 0,
        reputationLabel: 'Known Local House',
        landmarks: [],
        lastUpdatedGeneration: gen,
        visitedByGenerations: [],
      };
    }
    return marks[planetId];
  };

  const addLandmark = (
    planetId: string,
    landmark: AncestorWorldLandmark,
    repBoost: number,
    fallbackName?: string,
  ) => {
    const m = ensureMark(planetId, fallbackName);
    if (!m.landmarks.some((l) => l.id === landmark.id)) {
      m.landmarks.push(landmark);
    }
    m.reputationDelta = clamp(m.reputationDelta + repBoost, -35, 45);
    m.reputationLabel = classifyWorldReputation(m.reputationDelta);
  };

  // 1. Settlement community projects & completed improvements
  const settlements = state.settlements?.worlds ?? {};
  for (const [planetId, world] of Object.entries(settlements)) {
    const imp = world.improvements;
    for (const kind of ['clinic', 'school', 'market', 'housing'] as const) {
      const count = imp?.[kind] ?? 0;
      if (count > 0) {
        addLandmark(
          planetId,
          {
            id: `inst_${planetId}_${kind}_g${gen}`,
            label:
              count > 1
                ? `${INSTITUTION_LABELS[kind]} (Tier ${count})`
                : INSTITUTION_LABELS[kind],
            kind: 'institution',
            ancestorName: state.name,
            generation: gen,
            year: world.lastYear ?? state.currentYear,
          },
          count * 8,
        );
      }
    }
    if (world.project && (world.project.labor > 0 || world.project.funds > 0)) {
      addLandmark(
        planetId,
        {
          id: `proj_${planetId}_${world.project.kind}_g${gen}`,
          label: `${INSTITUTION_LABELS[world.project.kind]} (${world.project.progress}% underway)`,
          kind: 'institution',
          ancestorName: state.name,
          generation: gen,
          year: world.project.started,
        },
        4,
      );
    }
  }

  // 2. Business Empire HQ & Branches
  if (state.businessEmpire) {
    const emp = state.businessEmpire;
    for (const branch of emp.branches) {
      addLandmark(
        branch.planetId,
        {
          id: `biz_${branch.planetId}_${emp.ticker}_g${gen}`,
          label: branch.isHeadquarters
            ? `${emp.companyName} Headquarters`
            : `${emp.companyName} Regional Branch`,
          kind: 'business',
          ancestorName: state.name,
          generation: gen,
          year: branch.openedYear || emp.foundedYear,
        },
        branch.isHeadquarters ? 10 : 6,
        branch.planetName,
      );
    }
  }

  // 3. Owned Venues
  for (const venue of state.ownedVenues ?? []) {
    const planetId = venue.planetId || state.currentPlanetId;
    addLandmark(
      planetId,
      {
        id: `venue_${venue.id}_g${gen}`,
        label: venue.name,
        kind: 'venue',
        ancestorName: state.name,
        generation: gen,
        year: state.currentYear,
      },
      6,
    );
  }

  // 4. Bloodlines Family Monument
  if (state.bloodlines?.monument) {
    const homeId =
      state.settlements?.residence?.planet || state.birthPlanetId || state.currentPlanetId;
    addLandmark(
      homeId,
      {
        id: `monument_${homeId}_g${gen}`,
        label: `House ${state.bloodlines.name} Monument: “${state.bloodlines.monument.inscription.slice(0, 48)}”`,
        kind: 'monument',
        ancestorName: state.bloodlines.monument.author || state.name,
        generation: gen,
        year: state.bloodlines.monument.year,
      },
      12,
    );
  }

  // 5. Stronghold
  if (state.stronghold) {
    const planetId = state.stronghold.planetId || state.currentPlanetId;
    addLandmark(
      planetId,
      {
        id: `stronghold_${planetId}_g${gen}`,
        label: `${state.stronghold.name} Stronghold`,
        kind: 'stronghold',
        ancestorName: state.name,
        generation: gen,
        year: state.currentYear,
      },
      8,
    );
  }

  // 6. Conquered Worlds
  for (const planetId of state.sagaExpansion?.conqueredPlanetIds ?? []) {
    addLandmark(
      planetId,
      {
        id: `conquest_${planetId}_g${gen}`,
        label: `Claimed Banner of House ${state.dynastyName ?? extractDynastySurname(state.name)}`,
        kind: 'conquest',
        ancestorName: state.name,
        generation: gen,
        year: state.currentYear,
      },
      -6,
    );
  }

  // 7. Strong World Story Standing (both Revered Benefactors AND Infamous Bloodlines!)
  const ws = state.worldStory?.worldRecords ?? {};
  for (const [planetId, rec] of Object.entries(ws)) {
    if (rec.standing >= 35 || rec.standing <= -20 || (rec.yearsLived >= 8 && Math.abs(rec.standing) >= 15)) {
      const m = ensureMark(planetId, rec.planetName);
      const standingEcho = clamp(Math.round(rec.standing * 0.45), -30, 30);
      m.reputationDelta = clamp(m.reputationDelta + standingEcho, -35, 45);
      m.reputationLabel = classifyWorldReputation(m.reputationDelta);
      if (m.landmarks.length === 0) {
        m.landmarks.push({
          id: `res_${planetId}_g${gen}`,
          label:
            rec.standing >= 20
              ? `Remembered home of ${state.name} (${rec.yearsLived} yrs)`
              : `Notorious past of ${state.name} (${rec.yearsLived} yrs)`,
          kind: 'residence',
          ancestorName: state.name,
          generation: gen,
          year: rec.lastVisitYear ?? state.currentYear,
        });
      }
    }
  }

  // 8. Criminal Notoriety darkens homeworld/current world memory if infamous
  if ((state.crimeNotoriety ?? 0) >= 45 || (state.galactic_heat ?? 0) >= 65) {
    const m = ensureMark(state.currentPlanetId, state.homeworld);
    m.reputationDelta = clamp(m.reputationDelta - 16, -35, 45);
    m.reputationLabel = classifyWorldReputation(m.reputationDelta);
  }

  return marks;
}

function extractCurrentGenerationTies(
  state: CharacterState,
  catalog: GameCatalog,
): DynastyInheritedTie[] {
  const gen = state.generation ?? 1;
  const eraName = catalog.eras.find((e) => e.id === state.eraId)?.shortName ?? state.eraId;
  const ties: DynastyInheritedTie[] = [];
  const seenIds = new Set<string>();

  const pushTie = (tie: DynastyInheritedTie) => {
    if (seenIds.has(tie.id)) return;
    seenIds.add(tie.id);
    ties.push(tie);
  };

  // 1. Political Allies from strong faction standing (>= 45)
  const factionPairs = Object.entries(state.factionRep ?? {})
    .map(([factionId, rep]) => ({
      factionId,
      rep,
      faction: catalog.factions.find((f) => f.id === factionId),
    }))
    .filter((entry) => Boolean(entry.faction));

  for (const { factionId, rep, faction } of factionPairs
    .filter((x) => x.rep >= 45)
    .sort((a, b) => b.rep - a.rep)
    .slice(0, 3)) {
    pushTie({
      id: `tie_ally_fac_${factionId}`,
      kind: 'political_ally',
      name: `${faction!.name} Patrons`,
      subtitle: `Political Ally · +${rep} Standing`,
      originGeneration: gen,
      originAncestorName: state.name,
      originYear: state.currentYear,
      reason: `${faction!.name} remembers ${state.name}'s loyal service (+${rep} standing) during ${eraName}.`,
      factionId,
      intensity: clamp(rep, 40, 100),
      status: 'active',
    });
  }

  // 2. Hostile Political Rivalries from low faction standing (<= -35)
  for (const { factionId, rep, faction } of factionPairs
    .filter((x) => x.rep <= -35)
    .sort((a, b) => a.rep - b.rep)
    .slice(0, 2)) {
    pushTie({
      id: `tie_rival_fac_${factionId}`,
      kind: 'family_rival',
      name: `${faction!.name} Hardliners`,
      subtitle: `Political Enmity · ${rep} Standing`,
      originGeneration: gen,
      originAncestorName: state.name,
      originYear: state.currentYear,
      reason: `Hostility with ${faction!.name} (${rep} standing) outlived ${state.name}'s tenure in ${eraName}.`,
      factionId,
      intensity: clamp(Math.abs(rep), 35, 100),
      status: 'active',
    });
  }

  // 3. Living Non-Kin Personal Allies (affinity >= 72)
  const isKin = (r: RelationshipRecord) =>
    Boolean(
      r.isChild ||
        r.married ||
        /parent|guardian|mother|father|sibling|brother|sister|spouse|partner|child/i.test(r.role),
    );

  const personalAllies = state.relationships
    .filter((r) => r.alive !== false && !isKin(r) && r.affinity >= 72 && (r.age ?? 25) >= 16)
    .sort((a, b) => b.affinity - a.affinity)
    .slice(0, 2);

  for (const ally of personalAllies) {
    pushTie({
      id: `tie_ally_rel_${ally.id}`,
      kind: 'political_ally',
      name: ally.name,
      subtitle: `${ally.occupation || ally.role} · Family Friend`,
      originGeneration: gen,
      originAncestorName: state.name,
      originYear: state.currentYear,
      reason: `${ally.name} stood beside ${state.name} (${ally.affinity}% bond) on ${ally.currentHomeworld || state.homeworld}.`,
      planetId: ally.currentPlanetId,
      planetName: ally.currentHomeworld,
      relationshipId: ally.id,
      intensity: clamp(ally.affinity, 50, 100),
      status: 'active',
    });
  }

  // 4. Personal Rivals from relationships (role Rival or affinity <= 25)
  const personalRivals = state.relationships
    .filter(
      (r) =>
        r.alive !== false &&
        !isKin(r) &&
        (/rival|enemy|nemesis/i.test(r.role) || r.affinity <= 25),
    )
    .sort((a, b) => a.affinity - b.affinity)
    .slice(0, 2);

  for (const rival of personalRivals) {
    pushTie({
      id: `tie_rival_rel_${rival.id}`,
      kind: 'family_rival',
      name: rival.name,
      subtitle: `${rival.occupation || rival.role} · Family Rivalry`,
      originGeneration: gen,
      originAncestorName: state.name,
      originYear: state.currentYear,
      reason: `A bitter feud between ${state.name} and ${rival.name} on ${rival.currentHomeworld || state.homeworld} now shadows the next generation.`,
      planetId: rival.currentPlanetId,
      planetName: rival.currentHomeworld,
      relationshipId: rival.id,
      intensity: clamp(100 - rival.affinity, 45, 100),
      status: 'active',
    });
  }

  // 5. Shadow Galaxy Blood Feud Rivals
  const shadowFeuds = (state.shadowRivals?.rivals ?? [])
    .filter((r) => Boolean(r.bloodFeudGeneration) || (r.grudgeIntensity ?? 0) >= 35)
    .sort((a, b) => (b.grudgeIntensity ?? 50) - (a.grudgeIntensity ?? 50))
    .slice(0, 2);

  for (const sr of shadowFeuds) {
    pushTie({
      id: `tie_rival_shadow_${sr.id}`,
      kind: 'family_rival',
      name: sr.name,
      subtitle: `${sr.title} · Blood Feud`,
      originGeneration: sr.bloodFeudGeneration ?? gen,
      originAncestorName: state.name,
      originYear: state.currentYear,
      reason: sr.grudgeHistory?.[0] ?? `${sr.name} swore a generational vendetta against House ${state.dynastyName ?? extractDynastySurname(state.name)}.`,
      factionId: sr.factionId,
      intensity: clamp(sr.grudgeIntensity ?? 65, 45, 100),
      status: 'active',
    });
  }

  return ties;
}

export function buildGenerationRecord(
  state: CharacterState,
  catalog: GameCatalog,
  aliveOverride?: boolean,
): DynastyGenerationRecord {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const worldMarks = extractCurrentGenerationWorldMarks(state, catalog);
  const ties = extractCurrentGenerationTies(state, catalog);
  const businessesFounded: string[] = [];
  if (state.businessEmpire) {
    businessesFounded.push(state.businessEmpire.companyName);
  }
  for (const v of state.ownedVenues ?? []) {
    if (!businessesFounded.includes(v.name)) businessesFounded.push(v.name);
  }

  return {
    id: state.id,
    generation: state.generation ?? 1,
    name: state.name,
    speciesId: state.speciesId,
    speciesName: state.speciesName,
    gender: state.gender,
    age: state.age,
    eraId: state.eraId,
    eraName: era?.shortName ?? era?.name ?? state.eraId,
    factionId: state.factionId,
    factionName: faction?.name ?? 'Independent',
    homeworld: state.homeworld,
    birthPlanetId: state.birthPlanetId,
    birthYear: state.currentYear - state.age,
    endYear: state.currentYear,
    alive: aliveOverride ?? state.alive,
    highestTitle: resolveHighestTitle(state, catalog),
    peakCredits: Math.max(state.peakCredits ?? 0, state.credits),
    alignmentLabel: resolveAlignmentLabel(state),
    notableDeed: resolveNotableDeed(state, catalog),
    recordedMoments: (readMilestoneArchive(state.milestoneArchive,state.id,state.currentYear,state.age)?.entries??[]).filter(e=>e.type!=='death').slice(0,3).map(({id,year,age,title,body})=>({id,year,age,title,body:body.slice(0,400)})),
    planetsShaped: Object.values(worldMarks)
      .map((m) => m.planetName)
      .slice(0, 6),
    businessesFounded: businessesFounded.slice(0, 6),
    alliesCount: ties.filter((t) => t.kind === 'political_ally').length,
    rivalsCount: ties.filter((t) => t.kind === 'family_rival').length,
  };
}

/**
 * Computes what the current generation is actively shaping to leave behind for the next generation.
 */
export function getSuccessionLegacyPreview(
  state: CharacterState,
  catalog: GameCatalog,
): SuccessionLegacyPreview {
  const dynastyName = state.dynastyName || extractDynastySurname(state.name);
  const currentTies = extractCurrentGenerationTies(state, catalog);
  const priorTies = (state.dynastyLegacy?.inheritedTies ?? []).filter((t) => t.status === 'active');

  const mergedTieMap = new Map<string, DynastyInheritedTie>();
  for (const t of priorTies) mergedTieMap.set(t.id, t);
  for (const t of currentTies) mergedTieMap.set(t.id, t);
  const allTies = Array.from(mergedTieMap.values());

  const mergedWorldMarks = mergeWorldMarks(
    state.dynastyLegacy?.worldMarks ?? {},
    extractCurrentGenerationWorldMarks(state, catalog),
  );
  const shapedWorlds = Object.values(mergedWorldMarks).sort(
    (a, b) => b.landmarks.length - a.landmarks.length || Math.abs(b.reputationDelta) - Math.abs(a.reputationDelta),
  );

  return {
    dynastyName,
    currentGeneration: state.generation ?? 1,
    politicalAllies: allTies.filter((t) => t.kind === 'political_ally'),
    familyRivals: allTies.filter((t) => t.kind === 'family_rival'),
    shapedWorlds,
    totalLandmarks: shapedWorlds.reduce((sum, w) => sum + w.landmarks.length, 0),
  };
}

function landmarkSemanticKey(lm: AncestorWorldLandmark): string {
  const baseLabel = lm.label.replace(/\s*\(Tier\s+\d+\)/i, '').trim().toLowerCase();
  return `${lm.kind}:${baseLabel}`;
}

function mergeWorldMarks(
  existing: Record<string, AncestorWorldMark>,
  incoming: Record<string, AncestorWorldMark>,
): Record<string, AncestorWorldMark> {
  const out: Record<string, AncestorWorldMark> = {};
  for (const [pid, mark] of Object.entries(existing)) {
    out[pid] = {
      ...mark,
      landmarks: mark.landmarks.map((l) => ({ ...l })),
      visitedByGenerations: [...(mark.visitedByGenerations ?? [])],
    };
  }
  for (const [pid, inc] of Object.entries(incoming)) {
    const prev = out[pid];
    if (!prev) {
      out[pid] = {
        ...inc,
        landmarks: inc.landmarks.map((l) => ({ ...l })),
        visitedByGenerations: [...(inc.visitedByGenerations ?? [])],
      };
      continue;
    }
    const landmarkMap = new Map<string, AncestorWorldLandmark>();
    for (const lm of prev.landmarks) {
      landmarkMap.set(landmarkSemanticKey(lm), { ...lm });
    }
    for (const lm of inc.landmarks) {
      const key = landmarkSemanticKey(lm);
      const prior = landmarkMap.get(key);
      if (prior) {
        // Preserve original founding ancestor & generation, but update label if upgraded (e.g. higher Tier)
        landmarkMap.set(key, {
          ...prior,
          label: lm.label.length >= prior.label.length ? lm.label : prior.label,
        });
      } else {
        landmarkMap.set(key, { ...lm });
      }
    }
    const blendedDelta = clamp(
      Math.round(prev.reputationDelta * 0.6 + inc.reputationDelta),
      -35,
      45,
    );
    out[pid] = {
      ...prev,
      planetName: inc.planetName || prev.planetName,
      reputationDelta: blendedDelta,
      reputationLabel: classifyWorldReputation(blendedDelta),
      landmarks: Array.from(landmarkMap.values()).slice(0, 12),
      lastUpdatedGeneration: Math.max(prev.lastUpdatedGeneration, inc.lastUpdatedGeneration),
      visitedByGenerations: [...prev.visitedByGenerations],
    };
  }
  return out;
}

function tieSemanticKey(tie: DynastyInheritedTie): string {
  if (tie.factionId) return `${tie.kind}:fac:${tie.factionId}`;
  return `${tie.kind}:name:${tie.name.trim().toLowerCase()}`;
}

/**
 * Transfers Generation N's rivalries, political allies, shaped planets, and generational record
 * to Generation N+1 during continueAsChild().
 */
export function inheritDynastyLegacyForHeir(
  parentState: CharacterState,
  heirState: CharacterState,
  catalog: GameCatalog,
): CharacterState {
  const dynastyName =
    heirState.dynastyName || parentState.dynastyName || extractDynastySurname(parentState.name);
  const parentRecord = buildGenerationRecord(parentState, catalog, parentState.alive);

  const prevGenerations = parentState.dynastyLegacy?.generations ?? [];
  const generationsMap = new Map<string, DynastyGenerationRecord>();
  for (const g of prevGenerations) {
    generationsMap.set(g.id, { ...g });
  }
  generationsMap.set(parentRecord.id, parentRecord);
  const generations = Array.from(generationsMap.values()).sort(
    (a, b) => a.generation - b.generation || a.birthYear - b.birthYear,
  );

  // Merge prior unresolved/honored ties with parent's newly forged ties (deduplicated by faction or person)
  const tieMap = new Map<string, DynastyInheritedTie>();
  for (const oldTie of parentState.dynastyLegacy?.inheritedTies ?? []) {
    const key = tieSemanticKey(oldTie);
    if (oldTie.status === 'active' || oldTie.status === 'escalated') {
      tieMap.set(key, {
        ...oldTie,
        intensity: clamp(Math.round(oldTie.intensity * 0.85), 25, 100),
      });
    } else {
      tieMap.set(key, { ...oldTie });
    }
  }
  const freshTies = extractCurrentGenerationTies(parentState, catalog);
  for (const t of freshTies) {
    const key = tieSemanticKey(t);
    const existing = tieMap.get(key);
    if (existing && existing.status === 'settled') continue;
    if (existing) {
      tieMap.set(key, {
        ...t,
        id: existing.id,
        originGeneration: Math.min(existing.originGeneration, t.originGeneration),
        originAncestorName:
          existing.originGeneration <= t.originGeneration
            ? existing.originAncestorName
            : t.originAncestorName,
        intensity: Math.max(existing.intensity, t.intensity),
        reason:
          existing.originGeneration < t.originGeneration
            ? `${existing.name} carried a multi-generation ${t.kind === 'political_ally' ? 'pact' : 'feud'} from ${existing.originAncestorName} (Gen ${existing.originGeneration}) through ${parentState.name} (Gen ${parentState.generation ?? 1}).`
            : t.reason,
      });
    } else {
      tieMap.set(key, t);
    }
  }
  const inheritedTies = Array.from(tieMap.values()).slice(0, 16);

  // Merge shaped worlds from previous generations + parent's generation
  const parentMarks = extractCurrentGenerationWorldMarks(parentState, catalog);
  const worldMarks = mergeWorldMarks(parentState.dynastyLegacy?.worldMarks ?? {}, parentMarks);

  // Carry up to 2 living Family Allies & 2 living Family Rivals directly into heir's circle
  const existingRelNames = new Set(heirState.relationships.map((r) => r.name.toLowerCase()));
  const inheritedContacts: RelationshipRecord[] = [];
  const addInheritedContact = (
    parentRel: RelationshipRecord,
    role: 'Family Ally' | 'Family Rival',
    affinity: number,
  ) => {
    if (existingRelNames.has(parentRel.name.toLowerCase())) return;
    existingRelNames.add(parentRel.name.toLowerCase());
    inheritedContacts.push({
      id: `dyn_${role === 'Family Ally' ? 'ally' : 'rival'}_${parentRel.id}`,
      name: parentRel.name,
      role,
      relationTitle: role,
      species: parentRel.species,
      speciesId: parentRel.speciesId,
      gender: parentRel.gender,
      affinity: clamp(affinity, 5, 95),
      age: parentRel.age ?? 35,
      alive: parentRel.alive !== false,
      currentPlanetId: parentRel.currentPlanetId,
      currentHomeworld: parentRel.currentHomeworld,
      occupation: parentRel.occupation,
      forceSensitive: parentRel.forceSensitive,
      loreBio:
        role === 'Family Ally'
          ? `Longtime ally of ${parentState.name} (Gen ${parentState.generation ?? 1}) who remembers House ${dynastyName}'s loyalty.`
          : `Sworn rival of ${parentState.name} (Gen ${parentState.generation ?? 1}) carrying an unfinished vendetta against House ${dynastyName}.`,
    });
  };

  for (const tie of freshTies) {
    if (!tie.relationshipId) continue;
    const orig = parentState.relationships.find((r) => r.id === tie.relationshipId);
    if (!orig || orig.alive === false) continue;
    if (tie.kind === 'political_ally') {
      addInheritedContact(orig, 'Family Ally', Math.max(58, Math.round(orig.affinity * 0.72)));
    } else {
      addInheritedContact(orig, 'Family Rival', Math.min(28, Math.max(10, orig.affinity)));
    }
  }

  // Apply inherited local world reputation echoes (positive OR negative) to heir's worldStory records
  const childWs = ensureWorldStoryState(heirState, catalog);
  const nextWorldRecords = { ...childWs.worldRecords };
  for (const [pid, mark] of Object.entries(worldMarks)) {
    const existing = nextWorldRecords[pid];
    const echoStanding = clamp(Math.round(mark.reputationDelta * 0.8), -30, 40);
    const landmarkNote =
      mark.landmarks[0]
        ? `${mark.reputationLabel}: ${mark.landmarks[0].label} (${mark.landmarks[0].ancestorName}, Gen ${mark.landmarks[0].generation})`
        : `${mark.reputationLabel} of House ${dynastyName}`;
    if (existing) {
      const blendedStanding = clamp(
        echoStanding >= 0
          ? Math.max(existing.standing, existing.standing + Math.round(echoStanding * 0.5))
          : Math.min(existing.standing, existing.standing + Math.round(echoStanding * 0.6)),
        -100,
        100,
      );
      nextWorldRecords[pid] = {
        ...existing,
        standing: blendedStanding,
        notableMemories: Array.from(new Set([...existing.notableMemories, landmarkNote])).slice(0, 10),
      };
    } else if (Math.abs(echoStanding) >= 8 || mark.landmarks.length > 0) {
      nextWorldRecords[pid] = {
        planetId: pid,
        planetName: mark.planetName,
        standing: echoStanding,
        yearsLived: 0,
        visits: 0,
        lastSeenControllerId: heirState.factionId,
        storyChapter: 1 as const,
        storyCompleted: false,
        notableMemories: [landmarkNote],
        firstVisitYear: heirState.currentYear,
        lastVisitYear: heirState.currentYear,
      };
    }
  }

  const activeAllies = inheritedTies.filter((t) => t.kind === 'political_ally' && t.status === 'active');
  const activeRivals = inheritedTies.filter((t) => t.kind === 'family_rival' && t.status === 'active');
  const shapedWorldList = Object.values(worldMarks);

  let nextChronicle = heirState.chronicle;
  if (activeAllies.length > 0 || activeRivals.length > 0 || shapedWorldList.length > 0) {
    const parts: string[] = [];
    if (shapedWorldList.length > 0) {
      parts.push(
        `Worlds bearing House ${dynastyName}'s mark: ${shapedWorldList
          .slice(0, 3)
          .map((w) => `${w.planetName} (${w.reputationLabel})`)
          .join(', ')}`,
      );
    }
    if (activeAllies.length > 0) {
      parts.push(
        `Inherited allies: ${activeAllies
          .slice(0, 2)
          .map((a) => a.name)
          .join(', ')}`,
      );
    }
    if (activeRivals.length > 0) {
      parts.push(
        `Inherited rivalries: ${activeRivals
          .slice(0, 2)
          .map((r) => r.name)
          .join(', ')}`,
      );
    }
    nextChronicle = prependChronicle(
      {
        id: makeLogId('dyn_legacy', heirState.currentYear, heirState.age, nextChronicle.length + 1),
        year: heirState.currentYear,
        age: heirState.age,
        type: 'milestone',
        title: `The World ${parentState.name} Left Behind`,
        body: `${parts.join('. ')}.`,
      },
      nextChronicle,
    );
  }

  return {
    ...heirState,
    relationships: [...heirState.relationships, ...inheritedContacts],
    worldStory: {
      ...childWs,
      worldRecords: nextWorldRecords,
    },
    dynastyLegacy: {
      dynastyName,
      generations,
      inheritedTies,
      worldMarks,
      lastDiplomacyYear: null,
    },
    chronicle: nextChronicle,
  };
}

/**
 * Returns the ancestral legacy mark for a specific planet (combining prior generations' marks
 * with any live current-generation projects/businesses for preview).
 */
export function getPlanetAncestorLegacy(
  state: CharacterState,
  catalog: GameCatalog,
  planetId: string,
): {
  inheritedMark: AncestorWorldMark | null;
  liveMark: AncestorWorldMark | null;
  canVisitLandmark: boolean;
  visitLockReason: string | null;
} {
  const inheritedMark = state.dynastyLegacy?.worldMarks?.[planetId] ?? null;
  const currentMarks = extractCurrentGenerationWorldMarks(state, catalog);
  const liveMark = currentMarks[planetId] ?? null;
  const gen = state.generation ?? 1;

  if (!inheritedMark || inheritedMark.landmarks.length === 0) {
    return { inheritedMark, liveMark, canVisitLandmark: false, visitLockReason: null };
  }
  if (!state.alive || state.prison) {
    return { inheritedMark, liveMark, canVisitLandmark: false, visitLockReason: 'Unavailable while detained.' };
  }
  if (state.currentPlanetId !== planetId) {
    return { inheritedMark, liveMark, canVisitLandmark: false, visitLockReason: `Travel to ${inheritedMark.planetName} first.` };
  }
  if (state.age < 8) {
    return { inheritedMark, liveMark, canVisitLandmark: false, visitLockReason: 'Available from Age 8.' };
  }
  if ((inheritedMark.visitedByGenerations ?? []).includes(gen)) {
    return { inheritedMark, liveMark, canVisitLandmark: false, visitLockReason: 'Already visited in this generation.' };
  }

  return { inheritedMark, liveMark, canVisitLandmark: true, visitLockReason: null };
}

/**
 * Lets an heir visit an ancestor's physical landmark/business/monument on the current world
 * once per planet per generation (0 AP), grounding the local world's history in gameplay.
 */
export function visitAncestralLandmark(
  state: CharacterState,
  catalog: GameCatalog,
  planetId: string,
): { state: CharacterState; success: boolean; message: string } {
  const info = getPlanetAncestorLegacy(state, catalog, planetId);
  if (!info.inheritedMark || !info.canVisitLandmark) {
    return {
      state,
      success: false,
      message: info.visitLockReason ?? 'No ancestral landmark to visit on this world.',
    };
  }

  const gen = state.generation ?? 1;
  const mark = info.inheritedMark;
  const landmark = mark.landmarks[0];
  const ws = ensureWorldStoryState(state, catalog);
  const existingRec = ws.worldRecords[planetId];
  const standingGain = mark.reputationDelta < 0 ? 4 : 6;
  const moraleGain = 5;

  const updatedMark: AncestorWorldMark = {
    ...mark,
    visitedByGenerations: [...(mark.visitedByGenerations ?? []), gen],
  };

  const summary =
    mark.reputationDelta < 0
      ? `You walked through ${landmark.label} on ${mark.planetName}, acknowledging ${landmark.ancestorName}'s controversial mark and easing local suspicion (+${standingGain} local standing, +${moraleGain} morale).`
      : `Locals at ${landmark.label} on ${mark.planetName} recognized the ${state.dynastyName ?? extractDynastySurname(state.name)} name from ${landmark.ancestorName}'s generation (+${standingGain} local standing, +${moraleGain} morale).`;

  const updatedWs = {
    ...ws,
    worldRecords: {
      ...ws.worldRecords,
      [planetId]: existingRec
        ? {
            ...existingRec,
            standing: clamp(existingRec.standing + standingGain, -100, 100),
            notableMemories: [
              `Visited ${landmark.label} (${landmark.ancestorName}, Gen ${landmark.generation})`,
              ...existingRec.notableMemories,
            ].slice(0, 10),
          }
        : {
            planetId,
            planetName: mark.planetName,
            standing: standingGain,
            yearsLived: 0,
            visits: 1,
            lastSeenControllerId: state.factionId,
            storyChapter: 1 as const,
            storyCompleted: false,
            notableMemories: [`Visited ${landmark.label} (${landmark.ancestorName}, Gen ${landmark.generation})`],
            firstVisitYear: state.currentYear,
            lastVisitYear: state.currentYear,
          },
    },
  };

  const nextState: CharacterState = {
    ...state,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + moraleGain, 0, 100),
    },
    worldStory: updatedWs,
    dynastyLegacy: {
      ...state.dynastyLegacy!,
      worldMarks: {
        ...state.dynastyLegacy!.worldMarks,
        [planetId]: updatedMark,
      },
    },
    chronicle: prependChronicle(
      {
        id: makeLogId('dyn_visit', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone',
        title: `Ancestral Footprint · ${mark.planetName}`,
        body: summary,
      },
      state.chronicle,
    ),
  };

  return { state: nextState, success: true, message: summary };
}

export type InheritedTieAction = 'invoke_ally' | 'press_feud' | 'settle_feud';

/**
 * Lets Gen 2+ actively engage inherited political allies or family rivalries (1 AP, once per year).
 */
export function actOnInheritedTie(
  state: CharacterState,
  catalog: GameCatalog,
  tieId: string,
  action: InheritedTieAction,
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot conduct family diplomacy right now.' };
  }
  if (state.age < 16) {
    return { state, success: false, message: 'Dynastic diplomacy opens at Age 16.' };
  }
  const legacy = state.dynastyLegacy;
  if (!legacy) {
    return { state, success: false, message: 'No inherited dynasty ties are active yet.' };
  }
  if (legacy.lastDiplomacyYear === state.currentYear) {
    return {
      state,
      success: false,
      message: 'You already handled a generational tie this year. Wait until next year.',
    };
  }
  const tie = legacy.inheritedTies.find((t) => t.id === tieId);
  if (!tie) {
    return { state, success: false, message: 'That inherited family tie could not be found.' };
  }
  if (tie.status === 'settled' || tie.status === 'honored') {
    return { state, success: false, message: `${tie.name} has already been resolved.` };
  }
  if (action === 'invoke_ally' && tie.kind !== 'political_ally') {
    return { state, success: false, message: 'You can only invoke an alliance with a political ally.' };
  }
  if ((action === 'press_feud' || action === 'settle_feud') && tie.kind !== 'family_rival') {
    return { state, success: false, message: 'Rivalry actions require an active family rival.' };
  }

  const settleCost = action === 'settle_feud' ? clamp(Math.round(tie.intensity * 18), 400, 1800) : 0;
  if (settleCost > 0 && state.credits < settleCost) {
    return {
      state,
      success: false,
      message: `Settling the feud with ${tie.name} requires ${settleCost.toLocaleString()} cr.`,
    };
  }

  if (!hasActionPoints(state, 1)) {
    return { state, success: false, message: 'Needs 1 AP.' };
  }
  const paid = spendActionPoint(state, `dynasty_tie:${action}`, 1);
  if (!paid.allowed) {
    return { state, success: false, message: 'Needs 1 AP.' };
  }

  let next = paid.state;
  const gen = next.generation ?? 1;
  const factionRep = { ...next.factionRep };
  let relationships = next.relationships;
  let stats = { ...next.stats };
  let credits = next.credits;
  let heat = next.galactic_heat ?? 0;
  let updatedTie: DynastyInheritedTie = { ...tie };
  let title = '';
  let body = '';

  if (action === 'invoke_ally') {
    if (tie.factionId && factionRep[tie.factionId] !== undefined) {
      factionRep[tie.factionId] = clamp(factionRep[tie.factionId] + 10, -100, 100);
    }
    if (tie.relationshipId) {
      relationships = relationships.map((r) =>
        r.name === tie.name ? { ...r, affinity: clamp(r.affinity + 10, 0, 100) } : r,
      );
    }
    const patronage = clamp(Math.round(tie.intensity * 15), 500, 1500);
    credits += patronage;
    stats = {
      ...stats,
      charisma: clamp(stats.charisma + 2, 0, 100),
      morale: clamp(stats.morale + 5, 0, 100),
    };
    updatedTie = {
      ...tie,
      status: 'honored',
      resolvedGeneration: gen,
      resolvedYear: next.currentYear,
      resolvedNote: `Honored by ${next.name} (Gen ${gen}) in ${formatGalacticYear(next.currentYear)}.`,
    };
    title = `Ancestral Alliance Honored · ${tie.name}`;
    body = `${tie.name} honored ${tie.originAncestorName}'s old pact (+2 Charisma, +5 Morale, +${patronage.toLocaleString()} cr patronage${tie.factionId ? ', +10 Faction Standing' : ''}).`;
  } else if (action === 'settle_feud') {
    credits -= settleCost;
    if (tie.factionId && factionRep[tie.factionId] !== undefined) {
      factionRep[tie.factionId] = clamp(factionRep[tie.factionId] + 14, -100, 100);
    }
    if (tie.relationshipId) {
      relationships = relationships.map((r) =>
        r.name === tie.name
          ? { ...r, role: 'Reconciled Rival', affinity: clamp(r.affinity + 28, 0, 100) }
          : r,
      );
    }
    stats = {
      ...stats,
      charisma: clamp(stats.charisma + 2, 0, 100),
      morale: clamp(stats.morale + 7, 0, 100),
    };
    updatedTie = {
      ...tie,
      status: 'settled',
      resolvedGeneration: gen,
      resolvedYear: next.currentYear,
      resolvedNote: `Reconciled by ${next.name} (Gen ${gen}) in ${formatGalacticYear(next.currentYear)}.`,
    };
    title = `Blood Feud Settled · ${tie.name}`;
    body = `${next.name} met ${tie.name} and closed the generational feud begun under ${tie.originAncestorName} (−${settleCost.toLocaleString()} cr accord, +7 Morale, +2 Charisma${tie.factionId ? ', +14 Faction Standing' : ''}).`;
  } else {
    // press_feud: deterministic check against rival intensity
    const prowess = Math.round(next.stats.combat * 0.55 + next.stats.intellect * 0.45);
    const won = prowess >= Math.max(38, Math.round(tie.intensity * 0.72));
    if (won) {
      stats = {
        ...stats,
        combat: clamp(stats.combat + 2, 0, 100),
        morale: clamp(stats.morale + 8, 0, 100),
      };
      if (factionRep[next.factionId] !== undefined) {
        factionRep[next.factionId] = clamp(factionRep[next.factionId] + 6, -100, 100);
      }
      updatedTie = {
        ...tie,
        status: 'settled',
        resolvedGeneration: gen,
        resolvedYear: next.currentYear,
        resolvedNote: `Defeated by ${next.name} (Gen ${gen}) in ${formatGalacticYear(next.currentYear)}.`,
      };
      title = `Family Rivalry Settled by Strength · ${tie.name}`;
      body = `You outmaneuvered ${tie.name} and avenged ${tie.originAncestorName}'s name (+2 Combat, +8 Morale, +6 Faction Standing).`;
    } else {
      stats = {
        ...stats,
        health: clamp(stats.health - 6, 10, 100),
        morale: clamp(stats.morale - 4, 0, 100),
      };
      heat = clamp(heat + 6, 0, 100);
      updatedTie = {
        ...tie,
        status: 'escalated',
        intensity: clamp(tie.intensity + 8, 10, 100),
        resolvedNote: `Escalated against ${next.name} in ${formatGalacticYear(next.currentYear)}.`,
      };
      title = `Family Feud Escalated · ${tie.name}`;
      body = `${tie.name} countered your move and vowed the feud against House ${legacy.dynastyName} is far from over (−6 Health, −4 Morale, +6 Heat).`;
    }
  }

  const nextTies = legacy.inheritedTies.map((t) => (t.id === tieId ? updatedTie : t));
  next = {
    ...next,
    credits,
    peakCredits: Math.max(next.peakCredits, credits),
    stats,
    factionRep,
    relationships,
    galactic_heat: heat,
    dynastyLegacy: {
      ...legacy,
      inheritedTies: nextTies,
      lastDiplomacyYear: next.currentYear,
    },
    chronicle: prependChronicle(
      {
        id: makeLogId('dyn_tie', next.currentYear, next.age, next.chronicle.length + 1),
        year: next.currentYear,
        age: next.age,
        type: 'faction',
        title,
        body,
      },
      next.chronicle,
    ),
  };

  // Ensure catalog param is referenced cleanly for future era-aware formatting
  void catalog;
  return { state: next, success: true, message: body };
}

export function sanitizeDynastyLegacyState(raw: unknown): DynastyLegacyState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<DynastyLegacyState>;
  const dynastyName =
    typeof obj.dynastyName === 'string' && obj.dynastyName.trim()
      ? obj.dynastyName.trim().slice(0, 48)
      : 'Voss';

  const generations: DynastyGenerationRecord[] = Array.isArray(obj.generations)
    ? obj.generations
        .filter((g): g is DynastyGenerationRecord => Boolean(g) && typeof g === 'object' && typeof g.id === 'string' && typeof g.name === 'string')
        .slice(0, 32)
        .map((g) => ({
          id: g.id.slice(0, 80),
          generation: Number.isFinite(g.generation) ? Math.max(1, Math.round(g.generation)) : 1,
          name: g.name.slice(0, 64),
          speciesId: typeof g.speciesId === 'string' ? g.speciesId.slice(0, 40) : 'human',
          speciesName: typeof g.speciesName === 'string' ? g.speciesName.slice(0, 40) : 'Human',
          gender: g.gender,
          age: Number.isFinite(g.age) ? clamp(Math.round(g.age), 0, 1000) : 25,
          eraId: typeof g.eraId === 'string' ? g.eraId.slice(0, 48) : 'clone_wars',
          eraName: typeof g.eraName === 'string' ? g.eraName.slice(0, 64) : 'Galactic Era',
          factionId: typeof g.factionId === 'string' ? g.factionId.slice(0, 48) : 'independent_civilian',
          factionName: typeof g.factionName === 'string' ? g.factionName.slice(0, 64) : 'Independent',
          homeworld: typeof g.homeworld === 'string' ? g.homeworld.slice(0, 64) : 'Coruscant',
          birthPlanetId: typeof g.birthPlanetId === 'string' ? g.birthPlanetId.slice(0, 64) : undefined,
          birthYear: Number.isFinite(g.birthYear) ? Math.round(g.birthYear) : 0,
          endYear: Number.isFinite(g.endYear) ? Math.round(g.endYear) : 0,
          alive: Boolean(g.alive),
          highestTitle: typeof g.highestTitle === 'string' ? g.highestTitle.slice(0, 80) : 'Citizen',
          peakCredits: Number.isFinite(g.peakCredits) ? Math.max(0, Math.round(g.peakCredits)) : 0,
          alignmentLabel: typeof g.alignmentLabel === 'string' ? g.alignmentLabel.slice(0, 32) : 'Non-Sensitive',
          recordedMoments: Array.isArray(g.recordedMoments)?g.recordedMoments.filter(m=>m&&typeof m.id==='string'&&typeof m.title==='string'&&typeof m.body==='string'&&Number.isSafeInteger(m.age)&&m.age>=0&&m.age<=g.age&&Number.isSafeInteger(m.year)&&m.year>=g.birthYear&&m.year<=g.endYear).slice(0,3).map(m=>({id:m.id.slice(0,400),title:m.title.slice(0,240),body:m.body.slice(0,400),year:m.year,age:m.age})):undefined,
          notableDeed: typeof g.notableDeed === 'string' ? g.notableDeed.slice(0, 180) : '',
          planetsShaped: Array.isArray(g.planetsShaped)
            ? g.planetsShaped.filter((p): p is string => typeof p === 'string').slice(0, 8)
            : [],
          businessesFounded: Array.isArray(g.businessesFounded)
            ? g.businessesFounded.filter((b): b is string => typeof b === 'string').slice(0, 8)
            : [],
          alliesCount: Number.isFinite(g.alliesCount) ? Math.max(0, Math.round(g.alliesCount)) : 0,
          rivalsCount: Number.isFinite(g.rivalsCount) ? Math.max(0, Math.round(g.rivalsCount)) : 0,
        }))
    : [];

  const validKinds = new Set<DynastyTieKind>(['political_ally', 'family_rival']);
  const validStatuses = new Set<DynastyTieStatus>(['active', 'honored', 'settled', 'escalated']);
  const inheritedTies: DynastyInheritedTie[] = Array.isArray(obj.inheritedTies)
    ? obj.inheritedTies
        .filter((t): t is DynastyInheritedTie => Boolean(t) && typeof t === 'object' && typeof t.id === 'string' && typeof t.name === 'string')
        .slice(0, 24)
        .map((t) => ({
          id: t.id.slice(0, 80),
          kind: validKinds.has(t.kind) ? t.kind : 'political_ally',
          name: t.name.slice(0, 64),
          subtitle: typeof t.subtitle === 'string' ? t.subtitle.slice(0, 80) : '',
          originGeneration: Number.isFinite(t.originGeneration) ? Math.max(1, Math.round(t.originGeneration)) : 1,
          originAncestorName: typeof t.originAncestorName === 'string' ? t.originAncestorName.slice(0, 64) : 'Ancestor',
          originYear: Number.isFinite(t.originYear) ? Math.round(t.originYear) : 0,
          reason: typeof t.reason === 'string' ? t.reason.slice(0, 240) : '',
          factionId: typeof t.factionId === 'string' ? t.factionId.slice(0, 64) : undefined,
          planetId: typeof t.planetId === 'string' ? t.planetId.slice(0, 64) : undefined,
          planetName: typeof t.planetName === 'string' ? t.planetName.slice(0, 64) : undefined,
          relationshipId: typeof t.relationshipId === 'string' ? t.relationshipId.slice(0, 80) : undefined,
          intensity: Number.isFinite(t.intensity) ? clamp(Math.round(t.intensity), 1, 100) : 50,
          status: validStatuses.has(t.status) ? t.status : 'active',
          resolvedGeneration: Number.isFinite(t.resolvedGeneration) ? Math.round(t.resolvedGeneration!) : undefined,
          resolvedYear: Number.isFinite(t.resolvedYear) ? Math.round(t.resolvedYear!) : undefined,
          resolvedNote: typeof t.resolvedNote === 'string' ? t.resolvedNote.slice(0, 160) : undefined,
        }))
    : [];

  const worldMarks: Record<string, AncestorWorldMark> = {};
  if (obj.worldMarks && typeof obj.worldMarks === 'object') {
    for (const [pid, m] of Object.entries(obj.worldMarks)) {
      if (FORBIDDEN_KEYS.has(pid) || !m || typeof m !== 'object') continue;
      const repDelta = Number.isFinite(m.reputationDelta) ? clamp(Math.round(m.reputationDelta), -35, 45) : 0;
      worldMarks[pid] = {
        planetId: pid.slice(0, 64),
        planetName: typeof m.planetName === 'string' ? m.planetName.slice(0, 64) : pid,
        reputationDelta: repDelta,
        reputationLabel: classifyWorldReputation(repDelta),
        landmarks: Array.isArray(m.landmarks)
          ? m.landmarks
              .filter((l): l is AncestorWorldLandmark => Boolean(l) && typeof l === 'object' && typeof l.id === 'string' && typeof l.label === 'string')
              .slice(0, 12)
              .map((l) => ({
                id: l.id.slice(0, 80),
                label: l.label.slice(0, 120),
                kind: l.kind,
                ancestorName: typeof l.ancestorName === 'string' ? l.ancestorName.slice(0, 64) : 'Ancestor',
                generation: Number.isFinite(l.generation) ? Math.max(1, Math.round(l.generation)) : 1,
                year: Number.isFinite(l.year) ? Math.round(l.year) : 0,
              }))
          : [],
        lastUpdatedGeneration: Number.isFinite(m.lastUpdatedGeneration)
          ? Math.max(1, Math.round(m.lastUpdatedGeneration))
          : 1,
        visitedByGenerations: Array.isArray(m.visitedByGenerations)
          ? m.visitedByGenerations.filter((v): v is number => typeof v === 'number' && Number.isFinite(v)).slice(0, 24)
          : [],
      };
    }
  }

  return {
    dynastyName,
    generations,
    inheritedTies,
    worldMarks,
    lastDiplomacyYear:
      typeof obj.lastDiplomacyYear === 'number' && Number.isFinite(obj.lastDiplomacyYear)
        ? Math.round(obj.lastDiplomacyYear)
        : null,
  };
}
