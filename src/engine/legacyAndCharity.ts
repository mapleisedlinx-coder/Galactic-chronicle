import { prependChronicle } from './chronicle/entries';
import { checkCharityEndowmentAccess, checkEndgameProjectAccess } from './ageAndRoleGates';
import { getCharacterCareerTier } from './catalogIndex';
import { clamp, isChildRelationship, makeLogId } from './enginePrimitives';
import { applyScaledStatMods } from './statGrowth';
import type { CharacterState, ChronicleEntry, GameCatalog } from './types';

export function fundEndgameProject(
  state: CharacterState,
  projectId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable right now.' };
  }
  const proj = (catalog.life.endgameProjects ?? []).find((p) => p.id === projectId);
  if (!proj) return { state, success: false, message: 'Endgame project not found.' };
  const projectGate = checkEndgameProjectAccess(proj, state.age);
  if (!projectGate.allowed) {
    return { state, success: false, message: projectGate.reason! };
  }
  const owned = state.ownedEndgameProjectIds ?? [];
  if (owned.includes(proj.id)) {
    return { state, success: false, message: 'Already constructed.' };
  }
  if (proj.requiresForceSensitive && !state.forceSensitive) {
    return { state, success: false, message: 'Requires Force sensitivity.' };
  }
  const tier = getCharacterCareerTier(state, catalog);
  if (tier < proj.minRankTier) {
    return { state, success: false, message: `Requires Career Rank Tier ${proj.minRankTier}+.` };
  }
  if (state.credits < proj.cost) {
    return { state, success: false, message: `Requires ${proj.cost.toLocaleString()} credits.` };
  }
  const sb = proj.statBonus ?? {};
  const endVitals = applyScaledStatMods(state, { ...sb, morale: sb.morale ?? 10 });
  const entry: ChronicleEntry = {
    id: makeLogId('endgame', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Endgame Monument Completed: ${proj.name}`,
    body: `Invested ${proj.cost.toLocaleString()} credits to establish ${proj.name} (+${proj.annualIncome.toLocaleString()} cr/yr, +${proj.legacyPoints} Legacy Score).`,
  };
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - proj.cost,
    ownedEndgameProjectIds: [...owned, proj.id],
    stats: endVitals.stats,
    statProgress: endVitals.statProgress,
    forceLevel: endVitals.forceLevel,
    chronicle: prependChronicle(entry, state.chronicle),
  };
  const rib = evaluateLifeRibbons(nextState, catalog);
  nextState.unlockedRibbonIds = rib.unlockedRibbonIds;
  return {
    success: true,
    message: `Constructed ${proj.name}! +${proj.annualIncome.toLocaleString()} cr/yr.`,
    state: nextState,
  };
}

export function publishHoloMemoirs(state: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  if (!state.alive || state.prison) return { state, success: false, message: 'Unavailable right now.' };
  if (state.memoirsPublished) return { state, success: false, message: 'Holo-Memoirs already published.' };
  if (state.age < 35) return { state, success: false, message: 'Requires age 35+ to publish memoirs.' };
  const royalties =
    8000 + state.stats.charisma * 180 + state.stats.intellect * 120 + state.unlockedMilestoneIds.length * 4500;
  const nextCredits = state.credits + royalties;
  const memVitals = applyScaledStatMods(state, { charisma: 6, morale: 10 });
  const entry: ChronicleEntry = {
    id: makeLogId('memoirs', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: 'Bestselling Holo-Memoirs Published!',
    body: `Your life chronicle topped the Core Worlds HoloNet charts, earning ${royalties.toLocaleString()} credits in royalties.`,
  };
  return {
    success: true,
    message: `Memoirs published! Earned +${royalties.toLocaleString()} cr in royalties.`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      memoirsPublished: true,
      stats: memVitals.stats,
      statProgress: memVitals.statProgress,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function donateGalacticCharity(
  state: CharacterState,
  amount: number
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison || amount <= 0) {
    return { state, success: false, message: 'Unavailable.' };
  }
  const charityGate = checkCharityEndowmentAccess(state.age);
  if (!charityGate.allowed) {
    return { state, success: false, message: charityGate.reason! };
  }
  if (state.credits < amount) {
    return { state, success: false, message: `Requires ${amount.toLocaleString()} cr.` };
  }
  const repBoost = Math.min(25, Math.max(4, Math.floor(amount / 2500)));
  const nextRep = { ...state.factionRep };
  nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + repBoost, -100, 100);
  const charVitals = applyScaledStatMods(state, { morale: 10, charisma: 4 }, 8);
  const entry: ChronicleEntry = {
    id: makeLogId('charity', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: 'Galactic Philanthropy Donation',
    body: `Donated ${amount.toLocaleString()} credits to Outer Rim refugee relief (+${repBoost} Faction Rep, +10 Morale).`,
  };
  return {
    success: true,
    message: `Donated ${amount.toLocaleString()} cr! (+${repBoost} Rep, +10 Morale)`,
    state: {
      ...state,
      credits: state.credits - amount,
      factionRep: nextRep,
      forceAlignment: charVitals.forceAlignment,
      stats: charVitals.stats,
      statProgress: charVitals.statProgress,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function evaluateLifeRibbons(
  state: CharacterState,
  catalog: GameCatalog
): { unlockedRibbonIds: string[]; newlyUnlocked: Array<{ id: string; name: string; description: string }> } {
  const existing = new Set(state.unlockedRibbonIds ?? []);
  const ribbons = catalog.life.ribbons ?? [];
  const tier = getCharacterCareerTier(state, catalog);
  const childrenCount = state.relationships.filter((r) => isChildRelationship(r)).length;
  const totalHoldings = (state.ownedAssetIds?.length ?? 0) + (state.ownedEndgameProjectIds?.length ?? 0);
  const marketCount = Object.values(state.portfolio ?? {}).filter((h) => h.shares > 0).length;
  const cumulativeCareerYears =
    (state.careerHistory ?? []).reduce(
      (sum, h) => sum + Math.max(1, (h.endYear ?? state.currentYear) - h.startYear),
      0
    ) + (state.currentJobId ? state.yearsInCurrentJob : 0);
  const endgameCount = state.ownedEndgameProjectIds?.length ?? 0;
  const divergenceCount = Math.max(
    state.galacticState?.divergenceCount ?? 0,
    (state.canonDivergences ?? []).length
  );
  const directiveCount = state.galacticState?.activeGalacticDecrees?.length ?? 0;

  const checks: Record<string, boolean> = {
    rib_tycoon: state.peakCredits >= 250000,
    rib_galactic_billionaire: state.peakCredits >= 1500000,
    rib_mogul: totalHoldings >= 5,
    rib_grand_collector: (state.ownedAssetIds?.length ?? 0) >= 12,
    rib_grand_master: state.forceSensitive && state.forceLevel >= 80 && state.forceAlignment >= 50,
    rib_dark_lord: state.forceSensitive && state.forceLevel >= 80 && state.forceAlignment <= -50,
    rib_force_balance:
      state.forceSensitive &&
      state.forceLevel >= 85 &&
      state.forceAlignment >= -20 &&
      state.forceAlignment <= 20,
    rib_kingpin:
      (state.crimeNotoriety ?? 0) >= 80 ||
      state.criminalRecord >= 8 ||
      (state.underworldNetwork?.routesControlledCount ?? 0) >= 3,
    rib_prison_legend: state.prison !== null || (state.crimeNotoriety ?? 0) >= 35,
    rib_war_hero: state.stats.combat >= 90 && tier >= 4,
    rib_supreme_politician: state.stats.charisma >= 90 && tier >= 4,
    rib_mythic_ascendant: tier >= 11,
    rib_timeline_architect:
      divergenceCount >= 1 || state.galacticState?.timelineMode === 'divergent',
    rib_galactic_statesman: directiveCount >= 3,
    rib_veteran_career: cumulativeCareerYears >= 25,
    rib_scholar: (state.completedEducationIds?.length ?? 0) >= 2 || state.stats.intellect >= 95,
    rib_centenarian: state.age >= 100,
    rib_dynasty: childrenCount >= 3 || (state.generation ?? 1) >= 2,
    rib_fleet_admiral: (state.ownedStarshipIds?.length ?? 0) >= 4,
    rib_pet_whisperer: (state.ownedPets?.length ?? 0) >= 3,
    rib_philanthropist:
      Boolean(state.memoirsPublished) ||
      (state.ownedEndgameProjectIds ?? []).includes('end_bacta_conglomerate') ||
      (state.ownedEndgameProjectIds ?? []).includes('end_starlight_beacon'),
    rib_endgame_builder: endgameCount >= 2,
    rib_mega_architect: endgameCount >= 5,
    rib_force_ascendant: (state.learnedForcePowerIds?.length ?? 0) >= 6,
    rib_retired_legend: Boolean(state.retirement),
    rib_market_shark:
      marketCount >= 3 || (state.galacticMarket?.tradesCompleted ?? 0) >= 5,
    rib_milestone_hunter: (state.unlockedMilestoneIds?.length ?? 0) >= 2,
    rib_survivor: (state.triggeredTransitions?.length ?? 0) >= 1,
    rib_story_weaver: (state.completedStoryArcIds?.length ?? 0) >= 1,
    rib_crew_captain:
      (state.shipCrew?.length ?? 0) + (state.livingCompanions?.roster?.length ?? 0) >= 3,
    rib_rival_bane:
      (state.rivals ?? []).filter((r) => r.status === 'defeated' || r.status === 'allied').length >= 2,
    rib_hyperspace_pioneer:
      state.eraId === 'great_hyperspace_war' ||
      (state.ownedStarshipIds?.length ?? 0) >= 3,
    rib_star_forge_veteran:
      (state.eraId === 'jedi_civil_war' && tier >= 6) ||
      (state.ownedStarshipIds?.length ?? 0) >= 6 ||
      (state.ownedEndgameProjectIds ?? []).includes('end_sovereign_star_forge'),
    rib_ruusan_reformer:
      state.eraId === 'new_sith_wars' ||
      (state.stats.charisma >= 85 && (state.completedEducationIds?.length ?? 0) >= 2),
    rib_triumvirate_champion:
      state.eraId === 'legacy_era' ||
      (state.careerHistory ?? []).filter((h) => h.rankTier >= 6).length >= 2,
    rib_pazaak_master:
      state.peakCredits >= 100000 && state.stats.charisma >= 75 && state.stats.intellect >= 75,
    rib_droid_overlord:
      (state.ownedAssetIds ?? []).filter((id) => id.startsWith('droid_')).length +
        (state.customDroids?.length ?? 0) >=
      3,
    rib_galactic_wayfarer:
      (state.ownedStarshipIds ?? []).some((sid) => {
        const ship = (catalog.starships ?? []).find((s) => s.id === sid);
        return Boolean(ship && ship.hyperdrive_rating !== null && ship.hyperdrive_rating <= 1.0);
      }) && (state.shipCrew?.length ?? 0) >= 2,
    rib_storyteller_conqueror:
      (state.storyEngine?.scars?.length ?? 0) >= 1 ||
      (state.storyEngine?.memories?.length ?? 0) >= 4,
    rib_cyber_transcendent:
      (state.ownedAssetIds ?? []).filter((id) => id.startsWith('cyber_') || id.startsWith('gear_')).length >= 3,
    rib_syndicate_don:
      (state.ownedVenues?.length ?? 0) >= 2 ||
      (state.factionRep?.hutt_cartel ?? 0) >= 80 ||
      (state.factionRep?.black_sun ?? 0) >= 80 ||
      (state.factionRep?.crimson_dawn ?? 0) >= 80,
    rib_youngling_prodigy:
      (state.forceSensitive && state.forceLevel >= 95) ||
      (state.careerHistory ?? []).some(
        (h) => h.jobId.includes('youngling') || h.jobId.includes('padawan')
      ),
    rib_holocron_sage:
      Boolean(state.holocronLegacy?.personalHolocron) ||
      (state.ownedAssetIds ?? []).filter((id) => id.startsWith('collect_')).length >= 3,
  };

  const newlyUnlocked: Array<{ id: string; name: string; description: string }> = [];
  for (const r of ribbons) {
    if (!existing.has(r.id) && checks[r.id]) {
      existing.add(r.id);
      newlyUnlocked.push({ id: r.id, name: r.name, description: r.description });
    }
  }
  return { unlockedRibbonIds: Array.from(existing), newlyUnlocked };
}

export function getLegacyScore(state: CharacterState, catalog: GameCatalog): number {
  let score = 0;
  const tier = getCharacterCareerTier(state, catalog);
  score += Math.floor(state.peakCredits / 2500);
  score += (state.unlockedRibbonIds?.length ?? 0) * 120;
  score += (state.unlockedMilestoneIds?.length ?? 0) * 150;
  score += (state.completedEducationIds?.length ?? 0) * 80;
  score += (state.ownedStarshipIds?.length ?? 0) * 60;
  score += (state.ownedAssetIds?.length ?? 0) * 40;
  score += (state.generation ?? 1) * 100;
  score +=
    Math.max(state.galacticState?.divergenceCount ?? 0, (state.canonDivergences ?? []).length) * 250;
  score += (state.completedStoryArcIds?.length ?? 0) * 180;
  score +=
    (state.rivals ?? []).filter((r) => r.status === 'defeated' || r.status === 'allied').length * 60;
  score += (state.mentorship?.completedMasterIds?.length ?? 0) * 120;
  if (state.stronghold) {
    const wingsTotal = Object.values(state.stronghold.wingLevels ?? {}).reduce((s, v) => s + v, 0);
    score += 180 + wingsTotal * 70;
  }
  score += Math.floor((state.tradeManifest?.totalProfitEarned ?? 0) / 1000) * 15;
  score += Math.floor(Math.max(0, state.galacticMarket?.totalProfitEarned ?? 0) / 1000) * 15;
  score += (state.tacticalShowdownStats?.totalWins ?? 0) * 35;
  score += (state.shadowRivals?.totalRivalsDefeated ?? 0) * 75;
  if (state.beskarArmorForge) score += 180;
  score += (state.starshipDeckModules?.length ?? 0) * 60;
  score += (state.underworldNetwork?.routesControlledCount ?? 0) * 120;
  score += (state.underworldNetwork?.monopolyCount ?? 0) * 200;
  const companionRoster = state.livingCompanions?.roster ?? [];
  score += companionRoster.length * 40;
  score += companionRoster.filter((c) => c.bloodOathActive).length * 150;
  if (tier >= 11) score += 300;
  if (tier >= 16) score += 400;
  for (const pid of state.ownedEndgameProjectIds ?? []) {
    const p = (catalog.life.endgameProjects ?? []).find((x) => x.id === pid);
    if (p) score += p.legacyPoints;
  }
  return score;
}
