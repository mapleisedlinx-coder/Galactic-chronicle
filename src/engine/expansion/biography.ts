import { ensureGalacticExpansionState } from '../travelLog';
import { composeLifeStory } from '../narrative/lifeStory';
import type { CharacterState, GameCatalog } from '../types';
import { resolveCurrentJobTitle } from './state';
import type { HoloBiographyReport } from './state';

export function buildHoloBiographyReport(
  state: CharacterState,
  catalog: GameCatalog
): HoloBiographyReport {
  const exp = ensureGalacticExpansionState(state, catalog);
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const overrides = state.galacticState?.planetControlOverrides ?? {};

  const visitedPlanets = exp.visitedPlanetIds
    .map((pid) => {
      const p = catalog.planets.find((pl) => pl.id === pid);
      return p
        ? { id: p.id, name: p.name, gridCoord: p.gridCoord ?? 'L-9' }
        : { id: pid, name: pid, gridCoord: '—' };
    })
    .slice(0, 24);

  const flippedWorldSummaries = Object.entries(overrides).map(([pid, fid]) => {
    const p = catalog.planets.find((pl) => pl.id === pid);
    const f = catalog.factions.find((fa) => fa.id === fid);
    const fallbackPlanet = pid.replace(/_/g, ' ');
    return {
      planetName: p?.name ?? fallbackPlanet.charAt(0).toUpperCase() + fallbackPlanet.slice(1),
      gridCoord: p?.gridCoord ?? '—',
      newController: f?.shortName ?? fid,
    };
  });

  const totalPlanets = Math.max(1, catalog.planets.length);
  const canonDivergenceCount = flippedWorldSummaries.length;
  const canonDivergencePct = Math.min(100, Math.round((canonDivergenceCount / totalPlanets) * 100));

  const servedNames = exp.factionsServed.map(
    (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
  );
  const betrayedNames = exp.factionsBetrayed.map(
    (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
  );

  const mc = state.militaryCombat;
  const militaryBattles = mc ? mc.battlesWon + mc.battlesLost + mc.battlesRetreated : 0;

  return {
    characterName: state.name,
    dynastyName: exp.dynastyVault.dynastyName,
    generation: state.generation ?? exp.dynastyVault.generationNumber,
    speciesName: state.speciesName || state.speciesId,
    eraName: era?.name ?? state.eraId,
    age: state.age,
    alive: state.alive,
    currentYear: state.currentYear,
    credits: state.credits,
    currentCareerTitle: resolveCurrentJobTitle(state, catalog),
    visitedPlanets,
    factionsServed: servedNames,
    factionsBetrayed: betrayedNames,
    forgedHeirlooms: exp.forgedArsenal,
    militaryWins: mc?.battlesWon ?? 0,
    militaryBattles,
    duelsWon: exp.duelStats.duelsWon,
    duelsFought: exp.duelStats.duelsFought,
    bountiesCompleted: exp.bountyStats.huntsCompleted,
    bountiesAlive: exp.bountyStats.capturedAliveCount,
    sabaccWins: exp.sabaccHandsWon,
    convoysCompleted: exp.convoyHistory.length,
    coupsExecuted: exp.proxyEspionage.coupsExecuted,
    canonDivergenceCount,
    canonDivergencePct,
    flippedWorldSummaries,
    ancestors: exp.dynastyVault.ancestors,
  };
}

export function exportHoloBiographyMarkdown(report: HoloBiographyReport): string {
  const lines: string[] = [
    `# Holo-Biography: ${report.characterName}`,
    `**House ${report.dynastyName} (Generation ${report.generation})** · ${report.speciesName} · ${report.eraName}`,
    `Age: ${report.age} (${report.alive ? 'Active' : 'Deceased'}) · Liquid Wealth: ${report.credits.toLocaleString()} cr · Title: ${report.currentCareerTitle}`,
    '',
    '## Lifetime Service & Combat Record',
    `- Military Battles Won: ${report.militaryWins} / ${report.militaryBattles}`,
    `- Lightsaber & Force Duels Won: ${report.duelsWon} / ${report.duelsFought}`,
    `- Bounty Contracts Completed: ${report.bountiesCompleted} (${report.bountiesAlive} Carbonite Alive)`,
    `- Hyperlane Convoys Completed: ${report.convoysCompleted}`,
    `- Cantina Sabacc Hands Won: ${report.sabaccWins}`,
    `- Proxy Espionage Coups Executed: ${report.coupsExecuted}`,
    '',
    '## Worlds Visited',
    report.visitedPlanets.map((p) => `${p.name} [${p.gridCoord}]`).join(', ') || 'Coruscant [L-9]',
    '',
    '## Forged Arsenal & Heirlooms',
    report.forgedHeirlooms.length > 0
      ? report.forgedHeirlooms
          .map(
            (i) =>
              `- **${i.customName}** (${i.category.replace('_', ' ')}) — +${i.combatBonus} Combat / +${i.duelBonus} Duel${
                i.vaultedAsHeirloom ? ' [Dynasty Heirloom]' : ''
              }`
          )
          .join('\n')
      : '- None forged yet.',
    '',
    `## Galactic Canon Divergence (${report.canonDivergenceCount} Worlds Reshaped · ${report.canonDivergencePct}%)`,
    report.flippedWorldSummaries.length > 0
      ? report.flippedWorldSummaries
          .map((w) => `- ${w.planetName} [${w.gridCoord}] → Now controlled by ${w.newController}`)
          .join('\n')
      : '- Galactic borders remain aligned with baseline era canon.',
  ];

  if (report.ancestors.length > 0) {
    lines.push('', '## Dynasty Bloodline');
    for (const anc of report.ancestors) {
      lines.push(
        `- Gen ${anc.generation}: **${anc.name}** (${anc.eraName}, ${anc.careerTitle}) — ${anc.battlesWon} Battles, ${anc.duelsWon} Duels, ${anc.bountiesCompleted} Bounties`
      );
    }
  }

  return lines.join('\n');
}

export function exportLifeStoryText(
  state: CharacterState,
  catalog: GameCatalog,
  reportArg?: HoloBiographyReport
): string {
  const report = reportArg ?? buildHoloBiographyReport(state, catalog);
  return composeLifeStory(state, catalog, report).text;
}
