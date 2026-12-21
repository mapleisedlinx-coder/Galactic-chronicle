import type { CharacterState, ChronicleEntry, GameCatalog, StoryEngineState } from '../types';
import { formatGalacticYear, getForceAlignmentLabel } from '../enginePrimitives';
import type { HoloBiographyReport } from '../expansion/state';
import { capFirst, sanitizeThirdPerson, stripMarkdownAndNoise } from './prose';
import type { AuthoredAppendixSection, PronounSet } from './prose';
import { isBirthOrPrologueEntry } from './chronology';

export function buildChronicleAppendix(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet,
  storyEngine: StoryEngineState,
  chronologicalEntries: ChronicleEntry[]
): AuthoredAppendixSection[] {
  const sections: AuthoredAppendixSection[] = [];
  const factionName = catalog.factions.find((f) => f.id === state.factionId)?.name ?? state.factionId;
  const currentPlanet = catalog.planets.find((pl) => pl.id === state.currentPlanetId)?.name ?? state.homeworld;

  // 1. Character Dossier
  const dossierLines: string[] = [
    `Subject: ${report.characterName} (House ${report.dynastyName}, Generation ${report.generation})`,
    `Species & Origin: ${report.speciesName} from ${state.homeworld || 'Coruscant'}${state.originName ? ` · ${state.originName}` : ''}`,
    `Era & Current Standing: ${report.eraName} · ${formatGalacticYear(state.currentYear)} (Age ${state.age}, ${state.alive ? 'Active' : 'Deceased'})`,
    `Allegiance & Title: ${factionName} — ${report.currentCareerTitle} · Stationed on ${currentPlanet}`,
    `Force Profile: ${state.forceSensitive ? `${getForceAlignmentLabel(state.forceAlignment)} (Level ${state.forceLevel}/100)` : 'Non-Force Sensitive'}`,
    `Treasury: ${state.credits.toLocaleString()} credits (Peak: ${(state.peakCredits ?? state.credits).toLocaleString()} credits)`,
  ];
  sections.push({
    id: 'appendix_dossier',
    title: 'Character Dossier',
    lines: dossierLines,
  });

  // 2. Battle Scars & Marks
  const scarLines: string[] = [];
  for (const scar of storyEngine.scars ?? []) {
    const kindLabel = scar.kind === 'physical_scar' ? 'Battle Scar' : 'Reputation Mark';
    const note = scar.originNote ? ` — ${sanitizeThirdPerson(scar.originNote, p, state.name)}` : '';
    scarLines.push(
      `${kindLabel} — ${scar.name} (${formatGalacticYear(scar.acquiredYear)}, Age ${scar.acquiredAge}, ${scar.planetName})${note}`
    );
  }
  if (scarLines.length > 0) {
    sections.push({
      id: 'appendix_scars',
      title: 'Battle Scars & Reputation Marks',
      lines: scarLines,
    });
  }

  // 3. Living Memories Ledger
  const sortedMemories = [...(storyEngine.memories ?? [])].sort((a, b) => a.year - b.year);
  if (sortedMemories.length > 0) {
    const memoryLines = sortedMemories.map((m) => {
      const npcTag = m.npcName ? ` · With ${m.npcName}` : '';
      const cleanSummary = sanitizeThirdPerson(m.summary, p, state.name);
      return `[${formatGalacticYear(m.year)} · Age ${m.age} · ${m.planetName}${npcTag} · Weight ${m.emotionalWeight}/10] ${stripMarkdownAndNoise(m.title)} — ${cleanSummary}`;
    });
    sections.push({
      id: 'appendix_memories',
      title: 'Living Memories Ledger',
      lines: memoryLines,
    });
  }

  // 4. Delayed Consequences & Pending Ripples
  const rippleLines: string[] = [];
  for (const ripple of storyEngine.pendingRipples ?? []) {
    rippleLines.push(
      `Pending Ripple [Due ~${formatGalacticYear(ripple.triggerYear)}] ${stripMarkdownAndNoise(ripple.title)} (from ${stripMarkdownAndNoise(ripple.originTitle)}) — ${sanitizeThirdPerson(ripple.narrative, p, state.name)}`
    );
  }
  if (rippleLines.length > 0) {
    sections.push({
      id: 'appendix_ripples',
      title: 'Delayed Consequences & Ripples',
      lines: rippleLines,
    });
  }

  // 5. Naval Armada, Bridge Officers & Relics
  const armadaLines: string[] = [];
  if (state.fleetCommand) {
    const fc = state.fleetCommand;
    armadaLines.push(
      `Flagship: ${fc.callsign} — ${fc.hullName} (Mark ${fc.upgradeLevel} · Readiness ${fc.readiness}% · ${fc.missionsCompleted} Sorties)`
    );
    if (fc.battleStats) {
      armadaLines.push(
        `Naval Record: ${fc.battleStats.sortiesWon} Sorties Won · ${fc.battleStats.majorBattlesWon} Major Fleet Victories · ${fc.battleStats.shipsCaptured} Prize Vessels Captured`
      );
    }
    if (fc.patrol?.sectorName) {
      armadaLines.push(
        `Active Patrol: ${fc.patrol.directiveId.replace(/_/g, ' ')} in ${fc.patrol.sectorName}`
      );
    }
    for (const esc of fc.escortShips ?? []) {
      const originLabel =
        esc.acquiredVia === 'captured'
          ? 'Captured Prize'
          : esc.acquiredVia === 'requisitioned'
            ? 'Requisitioned'
            : 'Purchased';
      armadaLines.push(
        `Escort Vessel: ${esc.name} — ${esc.hullName} (${esc.shipClass}, Power ${esc.power}, Integrity ${esc.integrity}%, ${originLabel})`
      );
    }
    for (const off of fc.officers ?? []) {
      armadaLines.push(
        `Bridge Officer: ${off.name} (${off.species}) — ${off.roleLabel} · Rank ${off.rank} · ${off.traitName} (${off.battlesFought} battles)`
      );
    }
  }
  for (const item of report.forgedHeirlooms) {
    armadaLines.push(
      `Forged Relic: ${item.customName} (${item.category.replace(/_/g, ' ')}${item.vaultedAsHeirloom ? ', Vaulted Dynasty Heirloom' : ''})`
    );
  }
  for (const lh of state.sagaExpansion?.livingHeirlooms ?? []) {
    armadaLines.push(`Living Heirloom: ${lh.customName} (Tier ${lh.tier} · ${lh.renownXp} Renown)`);
  }
  for (const relic of state.archaeology?.ownedRelics ?? []) {
    armadaLines.push(`Archaeological Relic: ${relic.name}`);
  }
  if (armadaLines.length > 0) {
    sections.push({
      id: 'appendix_armada_relics',
      title: 'Naval Armada, Bridge Officers & Relics',
      lines: armadaLines,
    });
  }

  // 6. Chronological Milestone Index (major non-ambient beats, deduplicated)
  const seenMilestoneTitles = new Set<string>();
  const milestoneLines: string[] = [];
  for (const entry of chronologicalEntries) {
    const rawTitle = stripMarkdownAndNoise(entry.title);
    if (/^(?:Era Shift|Faction Dispatch|Era Event):/i.test(rawTitle)) continue;
    if (entry.type === 'life' && !isBirthOrPrologueEntry(entry)) continue;
    const normKey = `${entry.year}:${rawTitle.toLowerCase()}`;
    if (seenMilestoneTitles.has(normKey)) continue;
    seenMilestoneTitles.add(normKey);
    milestoneLines.push(`[${formatGalacticYear(entry.year)} · Age ${entry.age}] ${rawTitle}`);
  }
  if (milestoneLines.length > 0) {
    sections.push({
      id: 'appendix_milestones',
      title: 'Chronological Milestone Index',
      lines: milestoneLines.slice(0, 25),
    });
  }

  return sections;
}

export function buildFallbackReport(
  state: CharacterState,
  catalog: GameCatalog
): HoloBiographyReport {
  const exp = state.expansionState;
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const overrides = state.galacticState?.planetControlOverrides ?? {};
  const visitedIds = exp?.visitedPlanetIds?.length
    ? exp.visitedPlanetIds
    : [state.currentPlanetId || 'coruscant'];

  const visitedPlanets = visitedIds.slice(0, 24).map((pid) => {
    const pl = catalog.planets.find((item) => item.id === pid);
    return pl
      ? { id: pl.id, name: pl.name, gridCoord: pl.gridCoord ?? 'L-9' }
      : { id: pid, name: pid, gridCoord: '—' };
  });

  const flippedWorldSummaries = Object.entries(overrides).map(([pid, fid]) => {
    const pl = catalog.planets.find((item) => item.id === pid);
    const fa = catalog.factions.find((item) => item.id === fid);
    return {
      planetName: pl?.name ?? capFirst(pid.replace(/_/g, ' ')),
      gridCoord: pl?.gridCoord ?? '—',
      newController: fa?.shortName ?? fid,
    };
  });

  const totalPlanets = Math.max(1, catalog.planets.length);
  const canonDivergenceCount = flippedWorldSummaries.length;
  const canonDivergencePct = Math.min(100, Math.round((canonDivergenceCount / totalPlanets) * 100));

  const currentJobTitle = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId)?.title ??
      (state.careerHistory.length > 0
        ? state.careerHistory[state.careerHistory.length - 1]!.title
        : 'Galactic Citizen')
    : state.careerHistory.length > 0
      ? state.careerHistory[state.careerHistory.length - 1]!.title
      : state.retirement
        ? `Retired (${state.retirement.formerJobTitle})`
        : 'Galactic Citizen';

  const mc = state.militaryCombat;
  const militaryBattles = mc ? mc.battlesWon + mc.battlesLost + mc.battlesRetreated : 0;
  const nameParts = state.name.trim().split(/\s+/);
  const fallbackDynasty = state.dynastyName || nameParts[nameParts.length - 1] || 'Voss';

  return {
    characterName: state.name,
    dynastyName: exp?.dynastyVault?.dynastyName ?? fallbackDynasty,
    generation: state.generation ?? exp?.dynastyVault?.generationNumber ?? 1,
    speciesName: state.speciesName || state.speciesId,
    eraName: era?.name ?? state.eraId,
    age: state.age,
    alive: state.alive,
    currentYear: state.currentYear,
    credits: state.credits,
    currentCareerTitle: currentJobTitle,
    visitedPlanets,
    factionsServed: (exp?.factionsServed ?? []).map(
      (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
    ),
    factionsBetrayed: (exp?.factionsBetrayed ?? []).map(
      (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
    ),
    forgedHeirlooms: exp?.forgedArsenal ?? [],
    militaryWins: mc?.battlesWon ?? 0,
    militaryBattles,
    duelsWon: exp?.duelStats?.duelsWon ?? 0,
    duelsFought: exp?.duelStats?.duelsFought ?? 0,
    bountiesCompleted: exp?.bountyStats?.huntsCompleted ?? 0,
    bountiesAlive: exp?.bountyStats?.capturedAliveCount ?? 0,
    sabaccWins: exp?.sabaccHandsWon ?? 0,
    convoysCompleted: exp?.convoyHistory?.length ?? 0,
    coupsExecuted: exp?.proxyEspionage?.coupsExecuted ?? 0,
    canonDivergenceCount,
    canonDivergencePct,
    flippedWorldSummaries,
    ancestors: exp?.dynastyVault?.ancestors ?? [],
  };
}
