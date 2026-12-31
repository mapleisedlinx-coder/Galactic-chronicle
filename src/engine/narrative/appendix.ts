import type { CharacterState, ChronicleEntry, GameCatalog, StoryEngineState } from '../types';
import { formatGalacticYear, getForceAlignmentLabel } from '../enginePrimitives';
import type { HoloBiographyReport } from '../expansion/state';
import { archivedMomentKey } from '../chronicle/milestoneArchive';
import { capFirst, getPronouns, sanitizeThirdPerson, stripMarkdownAndNoise } from './prose';
import type { AuthoredAppendixSection, PronounSet } from './prose';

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
    `Birth: ${formatGalacticYear(state.currentYear - state.age)}`,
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

  const generations=(state.dynastyLegacy?.generations??[]).filter(g=>g.id!==state.id).slice().sort((a,b)=>a.generation-b.generation);
  if(generations.length){
    const lines=generations.flatMap(g=>[
      `Generation ${g.generation}: ${g.name} · ${g.speciesName} · ${g.homeworld} · age ${g.age} · ${g.highestTitle} · last recorded ${formatGalacticYear(g.endYear)} (${g.alive?'alive at handoff':'deceased at handoff'})`,
      ...(g.recordedMoments??[]).map(m=>`[${formatGalacticYear(m.year)} · Age ${m.age}] ${sanitizeThirdPerson(m.title,getPronouns(g.gender),g.name)} — ${sanitizeThirdPerson(m.body,getPronouns(g.gender),g.name)}`),
      ...(!g.recordedMoments?.length?['No preserved source milestones available.']:[])
    ]);
    sections.push({id:'appendix_family_chronicle',title:'Recorded Family Chronicle',lines});
  }
  // Keep exact career dates in the archive rather than repeating them in every scene.
  const careerLines = [...state.careerHistory]
    .sort((a, b) => a.startYear - b.startYear)
    .map((job) => {
      const faction = catalog.factions.find((f) => f.id === job.factionId)?.name ?? job.factionId;
      const range = job.endYear != null
        ? `${formatGalacticYear(job.startYear)} – ${formatGalacticYear(job.endYear)}`
        : `${formatGalacticYear(job.startYear)} onward`;
      return `[${range}] ${job.title} · ${faction} · ${job.yearsServed} year${job.yearsServed === 1 ? '' : 's'} served`;
    });
  if (careerLines.length) {
    sections.push({ id: 'appendix_careers', title: 'Career Ledger', lines: careerLines });
  }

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

  // 6. The full retained event index keeps labels and exact dates out of
  // the continuous prose. Repeated ambient notices share a line, including
  // every recorded occurrence, rather than repeating the same heading.
  const milestoneLines: string[] = [];
  const recentKeys = new Set(state.chronicle.map(archivedMomentKey));
  const ambient = new Map<string, { title: string; stamps: string[]; index: number }>();
  for (const entry of chronologicalEntries) {
    const rawTitle = stripMarkdownAndNoise(entry.title);
    const stamp = `${formatGalacticYear(entry.year)} · Age ${entry.age}`;
    const ambientMatch = /^(Era Shift|Faction Dispatch|Era Event):\s*(.+)$/i.exec(rawTitle);
    if (ambientMatch) {
      const [, category, name] = ambientMatch;
      const key = rawTitle.toLowerCase();
      const prev = ambient.get(key);
      if (prev) {
        if (!prev.stamps.includes(stamp)) prev.stamps.push(stamp);
      } else {
        ambient.set(key, { title: `${name} (${category.toLowerCase()})`, stamps: [stamp], index: milestoneLines.length });
        milestoneLines.push('');
      }
    } else {
      const detail = recentKeys.has(archivedMomentKey(entry)) ? '' : ' — ' + sanitizeThirdPerson(entry.body,p,state.name);
      milestoneLines.push(`[${stamp}] ${rawTitle}${detail}`);
    }
  }
  for (const item of ambient.values()) {
    milestoneLines[item.index] = `[${item.stamps.join(' / ')}] ${item.title}`;
  }
  if (milestoneLines.length > 0) {
    sections.push({
      id: 'appendix_milestones',
      title: 'Chronological Event Index',
      lines: milestoneLines,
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
