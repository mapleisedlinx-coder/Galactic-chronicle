import React, { useMemo } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Crosshair,
  Crown,
  Dices,
  Eye,
  FileBadge2,
  Film,
  Flame,
  Gauge,
  Gavel,
  GitBranch,
  Hammer,
  HeartHandshake,
  HelpCircle,
  Lock,
  PackageCheck,
  Plane,
  Rocket,
  Route,
  ShieldAlert,
  Swords,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  AGE_GATES,
  checkAncestralEchoesAccess,
  checkBountyHuntAccess,
  checkCrewActionAccess,
  checkDynastyHeirAccess,
  checkForceDuelAccess,
  checkGalacticExchangeAccess,
  checkGearForgeAccess,
  checkHyperlaneConvoyAccess,
  checkLocalLoreMasterAccess,
  checkProxyEspionageAccess,
  checkRacingCircuitAccess,
  checkSabaccAccess,
  checkShadowAuctionAccess,
  checkSoloTravelAccess,
  checkStarshipHomeAccess,
} from '../engine/ageAndRoleGates';
import {
  ensureGalacticExpansionState,
  getCrewPassiveBonuses,
  getForgedGearBonuses,
} from '../engine/galacticExpansion';
import {
  ensureStoryEngineState,
  getCurrentPlanet,
  getLegacyScore,
} from '../engine/engine';
import { ensureSagaExpansionState } from '../engine/sagaExpansionEngine';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

export type GameActionId =
  | 'crew_stronghold'
  | 'cantina_sabacc'
  | 'lightsaber_forge'
  | 'force_duel'
  | 'bounty_hunt'
  | 'galaxy_map'
  | 'hyperlane_convoy'
  | 'proxy_espionage'
  | 'dynasty_vault'
  | 'dynasty_tree'
  | 'holo_biography'
  | 'smuggling_runs'
  | 'black_market_auction'
  | 'planet_travel'
  | 'ship_quarters'
  | 'personal_stories'
  | 'swoop_racing'
  | 'legacy_poster'
  | 'hall_of_fame'
  | 'planetary_conquest'
  | 'underworld_heists'
  | 'force_mando_paths'
  | 'story_engine'
  | 'tactical_showdowns'
  | 'canon_divergence'
  | 'living_companions'
  | 'galactic_exchange'
  | 'saga_crawl'
  | 'holocron_guide'
  | 'local_lore_master'
  | 'legacy_order_echoes'
  | 'skill_encounters'
  | 'diplomatic_summit'
  | 'run_for_office';

export type GameActionCategory = 'combat' | 'crew_life' | 'galaxy' | 'money' | 'legacy';

export interface GameActionMeta {
  id: GameActionId;
  category: GameActionCategory;
  title: string;
  hint: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColorClass: string;
  hoverBorderClass: string;
  highlight?: boolean;
  drawerTestId: string;
  getLiveStat: (state: CharacterState, catalog: GameCatalog) => string | null;
}

export const GAME_ACTION_CATEGORIES: Array<{
  id: GameActionCategory;
  label: string;
  shortLabel: string;
  accentClass: string;
}> = [
  {
    id: 'combat',
    label: 'Combat & Underworld',
    shortLabel: 'Combat',
    accentClass: 'text-[#FCA5A5]',
  },
  {
    id: 'crew_life',
    label: 'Crew & Daily Life',
    shortLabel: 'Crew & Life',
    accentClass: 'text-[#86EFAC]',
  },
  {
    id: 'galaxy',
    label: 'Galaxy & Warfare',
    shortLabel: 'Galaxy',
    accentClass: 'text-[#7DD3FC]',
  },
  {
    id: 'money',
    label: 'Ships, Travel & Money',
    shortLabel: 'Money',
    accentClass: 'text-[#FDE68A]',
  },
  {
    id: 'legacy',
    label: 'Legacy, Story & Records',
    shortLabel: 'Legacy',
    accentClass: 'text-[#C4B5FD]',
  },
];

export const GAME_ACTION_CATALOG: Record<GameActionId, GameActionMeta> = {
  lightsaber_forge: {
    id: 'lightsaber_forge',
    category: 'combat',
    title: 'Craft Weapons & Gear',
    hint: 'Build custom Kyber lightsabers, Beskar armor, and blasters',
    keywords: 'forge lightsaber kyber crystal beskar armor blaster craft weapon gear workbench',
    icon: Hammer,
    iconColorClass: 'text-[#E0A43E]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-forge',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      const forged = getForgedGearBonuses(state);
      return forged.activeLightsaber?.customName ?? `${exp.forgedArsenal.length} crafted`;
    },
  },
  force_duel: {
    id: 'force_duel',
    category: 'combat',
    title: 'Fight a Force Duel',
    hint: 'Battle rivals using Lightsaber Forms I–VII and Force powers',
    keywords: 'force duel fight combat lightsaber forms shii-cho makashi soresu ataru djem so vaapad',
    icon: Swords,
    iconColorClass: 'text-[#C4B5FD]',
    hoverBorderClass: 'hover:border-[#A855F7]',
    drawerTestId: 'hub-card-duel',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      return `${exp.duelStats.duelsWon} wins`;
    },
  },
  bounty_hunt: {
    id: 'bounty_hunt',
    category: 'combat',
    title: 'Hunt Bounties',
    hint: 'Track targets by map sector and capture them alive or dead',
    keywords: 'bounty hunt hunter guild contract track target carbonite sector clues',
    icon: Crosshair,
    iconColorClass: 'text-[#FCA5A5]',
    hoverBorderClass: 'hover:border-[#F87171]',
    drawerTestId: 'hub-card-bounty',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      if (state.bountyGuild?.activeContract) return 'Active hunt';
      return `${exp.bountyStats.huntsCompleted} caught`;
    },
  },
  planetary_conquest: {
    id: 'planetary_conquest',
    category: 'galaxy',
    title: 'Planetary Conquest & Squad',
    hint: 'Lead Space RTS blockades & XCOM 2 veteran squad ground invasions',
    keywords: 'planetary conquest war room veteran squad xcom space rts invasion capture planet fleet',
    icon: ShieldAlert,
    iconColorClass: 'text-[#38BDF8]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    drawerTestId: 'hub-card-conquest',
    getLiveStat: (state, catalog) => {
      const saga = ensureSagaExpansionState(state, catalog);
      if (saga.activeConquest) {
        return saga.activeConquest.stage === 'orbital_blockade' ? 'Stage 1: Space' : 'Stage 2: Ground';
      }
      return `${saga.conqueredPlanetIds.length} conquered · ${saga.veteranSquad.length} vets`;
    },
  },
  underworld_heists: {
    id: 'underworld_heists',
    category: 'combat',
    title: 'Underworld Heists & Turf',
    hint: 'Plan multi-stage crew vault heists and claim syndicate districts',
    keywords: 'underworld heist vault syndicate turf empire slicer getaway xcom breakout crime',
    icon: Flame,
    iconColorClass: 'text-[#F59E0B]',
    hoverBorderClass: 'hover:border-[#F59E0B]',
    drawerTestId: 'hub-card-heists',
    getLiveStat: (state, catalog) => {
      const saga = ensureSagaExpansionState(state, catalog);
      if (saga.underworldEmpire.activeHeist) {
        return `Phase ${Math.max(1, saga.underworldEmpire.activeHeist.currentPhase)}/3`;
      }
      return `${saga.underworldEmpire.controlledTurfIds.length} turf · ${saga.underworldEmpire.completedHeistIds.length} jobs`;
    },
  },
  force_mando_paths: {
    id: 'force_mando_paths',
    category: 'combat',
    title: 'Force & Mandalorian Paths',
    hint: 'Unlock Jedi/Sith prestige, Grey Force balance, Beskar Forge & Darksaber',
    keywords: 'force specialization grey jedi bendu mandalorian creed beskar forge darksaber clans',
    icon: Swords,
    iconColorClass: 'text-[#A78BFA]',
    hoverBorderClass: 'hover:border-[#A78BFA]',
    drawerTestId: 'hub-card-force-mando',
    getLiveStat: (state, catalog) => {
      const saga = ensureSagaExpansionState(state, catalog);
      if (saga.mandalorianCreed.holdsDarksaber) return "Mand'alor";
      if (saga.greyForcePath.awakened) return 'Grey Balance';
      if (saga.forceSpecializationId) return 'Specialized';
      return saga.mandalorianCreed.sworn
        ? `${saga.mandalorianCreed.forgedPieceIds.length}/4 Beskar`
        : 'Open paths';
    },
  },
  swoop_racing: {
    id: 'swoop_racing',
    category: 'combat',
    title: 'Swoop Racing & Guild Jobs',
    hint: 'Race high-speed tracks and take bounty guild contracts',
    keywords: 'swoop race racing pod guild contracts credits speed track',
    icon: Gauge,
    iconColorClass: 'text-[#FDBA74]',
    hoverBorderClass: 'hover:border-[#FB923C]',
    drawerTestId: 'hub-card-swoop',
    getLiveStat: (state) => {
      if (state.bountyGuild?.activeContract) return 'Active fob';
      const wins = state.minigameStats?.won ?? 0;
      return `${wins} wins`;
    },
  },
  crew_stronghold: {
    id: 'crew_stronghold',
    category: 'crew_life',
    title: 'Manage Crew & Safe-House',
    hint: 'Recruit crewmates, build loyalty, or lay low to cool bounty heat',
    keywords: 'crew companion loyalty banter stronghold safehouse hide heat cover',
    icon: Users,
    iconColorClass: 'text-[#4EBA87]',
    hoverBorderClass: 'hover:border-[#4EBA87]',
    drawerTestId: 'hub-card-crew',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      const passives = getCrewPassiveBonuses(state);
      return `${exp.crew.length}/4 crew · ${passives.avgLoyalty}%`;
    },
  },
  cantina_sabacc: {
    id: 'cantina_sabacc',
    category: 'crew_life',
    title: 'Play Sabacc & Buy Tips',
    hint: 'Wager at cantina card tables or buy secret leads from brokers',
    keywords: 'sabacc cantina cards gamble wager rumor broker tips leads skifter',
    icon: Dices,
    iconColorClass: 'text-[#E0A43E]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-sabacc',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      const activeRumors = exp.activeRumors.filter((r) => !r.consumed).length;
      return activeRumors > 0
        ? `${activeRumors} lead${activeRumors === 1 ? '' : 's'}`
        : `${exp.sabaccHandsWon} wins`;
    },
  },
  personal_stories: {
    id: 'personal_stories',
    category: 'crew_life',
    title: 'Personal & Family Stories',
    hint: 'Play unfolding story chapters with family, rivals, and crew',
    keywords: 'personal story arc family spouse rival crew chapters relationships drama',
    icon: HeartHandshake,
    iconColorClass: 'text-[#F472B6]',
    hoverBorderClass: 'hover:border-[#F472B6]',
    drawerTestId: 'hub-card-personal-stories',
    getLiveStat: (state) => {
      const count = state.relationships.length;
      return `${count} bond${count === 1 ? '' : 's'}`;
    },
  },
  galaxy_map: {
    id: 'galaxy_map',
    category: 'galaxy',
    title: 'Open Galaxy Map',
    hint: 'Tap star systems, active front lines, or hyperlanes directly',
    keywords: 'galaxy map holomap front lines siege war star systems borders sectors',
    icon: Compass,
    iconColorClass: 'text-[#38BDF8]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    drawerTestId: 'hub-card-holomap',
    getLiveStat: (state) => {
      const sieges = (state.activeSieges ?? []).length;
      const flipped = Object.keys(state.galacticState?.planetControlOverrides ?? {}).length;
      if (sieges > 0) return `${sieges} active war${sieges === 1 ? '' : 's'}`;
      return flipped > 0 ? `${flipped} flipped` : 'Live map';
    },
  },
  hyperlane_convoy: {
    id: 'hyperlane_convoy',
    category: 'galaxy',
    title: 'Run Trade Convoys',
    hint: 'Send escorted cargo ships along the 5 major hyperlanes',
    keywords: 'trade convoy hyperlane cargo route profit escort credits shipping',
    icon: Route,
    iconColorClass: 'text-[#4EBA87]',
    hoverBorderClass: 'hover:border-[#4EBA87]',
    drawerTestId: 'hub-card-convoy',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      return `${exp.convoyHistory.length} run${exp.convoyHistory.length === 1 ? '' : 's'}`;
    },
  },
  proxy_espionage: {
    id: 'proxy_espionage',
    category: 'galaxy',
    title: 'Spy & Flip Worlds',
    hint: 'Plant moles, fund proxies, or trigger border-flipping coups',
    keywords: 'spy espionage covert intel mole proxy coup flip planet borders',
    icon: Eye,
    iconColorClass: 'text-[#E0A43E]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-espionage',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      return `${exp.proxyEspionage.covertIntel}/100 intel`;
    },
  },
  planet_travel: {
    id: 'planet_travel',
    category: 'money',
    title: 'Travel to Another Planet',
    hint: 'Jump to a new world for better jobs, safety, or market prices',
    keywords: 'travel planet jump hyperspace move relocate market prices world',
    icon: Plane,
    iconColorClass: 'text-[#38BDF8]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    drawerTestId: 'hub-card-travel',
    getLiveStat: (state, catalog) => {
      const planet = getCurrentPlanet(state, catalog);
      return planet?.name ?? state.homeworld;
    },
  },
  ship_quarters: {
    id: 'ship_quarters',
    category: 'money',
    title: 'Ship Quarters & Lounge',
    hint: 'Upgrade cabins, bacta tanks, and hang out with crew aboard ship',
    keywords: 'starship ship quarters cabin lounge upgrade dejarik bacta flagship home interior deck room duty station errands',
    icon: Rocket,
    iconColorClass: 'text-[#7DD3FC]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    drawerTestId: 'hub-card-ship-quarters',
    getLiveStat: (state) => {
      const count = (state.ownedStarshipIds ?? []).length;
      return `${count} ship${count === 1 ? '' : 's'}`;
    },
  },
  smuggling_runs: {
    id: 'smuggling_runs',
    category: 'money',
    title: 'Smuggling & Freight Runs',
    hint: 'Take high-pay legal cargo or risky contraband delivery contracts',
    keywords: 'smuggling contraband freight cargo delivery run spice coaxium money credits',
    icon: PackageCheck,
    iconColorClass: 'text-[#E0A43E]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-smuggling',
    getLiveStat: (state) => `${state.credits.toLocaleString()} cr`,
  },
  black_market_auction: {
    id: 'black_market_auction',
    category: 'money',
    title: 'Black Market Auctions',
    hint: 'Bid on rare relics, holocrons, and underground syndicate gear',
    keywords: 'auction black market shadow relic holocron beskar bid rare collectibles',
    icon: Gavel,
    iconColorClass: 'text-[#FDBA74]',
    hoverBorderClass: 'hover:border-[#FB923C]',
    drawerTestId: 'hub-card-auction',
    getLiveStat: (state) => `${state.ownedAssetIds.length} owned`,
  },
  dynasty_vault: {
    id: 'dynasty_vault',
    category: 'legacy',
    title: 'Pass Torch to Heir',
    hint: 'Store heirlooms and start a next-generation heir with your gear',
    keywords: 'dynasty vault heir heirloom legacy inheritance next generation family',
    icon: Crown,
    iconColorClass: 'text-[#0B0F14]',
    hoverBorderClass: 'hover:border-[#FDE68A]',
    highlight: true,
    drawerTestId: 'hub-card-dynasty',
    getLiveStat: (state, catalog) => {
      const exp = ensureGalacticExpansionState(state, catalog);
      return `Gen ${state.generation ?? exp.dynastyVault.generationNumber}`;
    },
  },
  dynasty_tree: {
    id: 'dynasty_tree',
    category: 'legacy',
    title: 'Family Tree & Heirlooms',
    hint: 'Explore your multi-generation bloodline SVG tree and upgrade Living Heirlooms',
    keywords: 'dynasty family tree bloodline ancestors force ghosts living heirlooms renown',
    icon: GitBranch,
    iconColorClass: 'text-[#F4D18C]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-dynasty-tree',
    getLiveStat: (state, catalog) => {
      const saga = ensureSagaExpansionState(state, catalog);
      return `${saga.dynastyTreeNodes.length} kin · ${saga.livingHeirlooms.length} relics`;
    },
  },
  holo_biography: {
    id: 'holo_biography',
    category: 'legacy',
    title: 'Export Life Story',
    hint: 'Read, copy, or download your readable .txt life story chronicle',
    keywords: 'biography holo bio export life story txt text history canon divergence chronicle',
    icon: BookOpen,
    iconColorClass: 'text-[#38BDF8]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    drawerTestId: 'hub-card-biography',
    getLiveStat: (state) => `${state.chronicle.length} entries`,
  },
  legacy_poster: {
    id: 'legacy_poster',
    category: 'legacy',
    title: 'View Stat Poster',
    hint: 'Open a shareable summary card of your life, career, and honors',
    keywords: 'stat poster legacy summary card holocron career record stats',
    icon: FileBadge2,
    iconColorClass: 'text-[#E0A43E]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-poster',
    getLiveStat: (state, catalog) => `${getLegacyScore(state, catalog).toLocaleString()} pts`,
  },
  hall_of_fame: {
    id: 'hall_of_fame',
    category: 'legacy',
    title: 'Hall of Fame',
    hint: 'Browse past lives, high scores, and completed dynasty records',
    keywords: 'hall of fame past lives high scores records ancestors history',
    icon: Award,
    iconColorClass: 'text-[#C4B5FD]',
    hoverBorderClass: 'hover:border-[#A855F7]',
    drawerTestId: 'hub-card-hall-of-fame',
    getLiveStat: () => 'Past lives',
  },
  story_engine: {
    id: 'story_engine',
    category: 'legacy',
    title: 'Chronicle Archive & Legends',
    hint: 'Living Memories, Battle Scars, Consequence Ripples & Cross-Run Hall of Legends',
    keywords: 'chronicle archive living memories scars legends callbacks ripples history',
    icon: BookOpen,
    iconColorClass: 'text-[#E0A43E]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-story-engine',
    getLiveStat: (state) => {
      const se = ensureStoryEngineState(state);
      return `${se.memories.length} memories · ${se.scars.length} scars`;
    },
  },
  holocron_guide: {
    id: 'holocron_guide',
    category: 'legacy',
    title: 'Holocron Field Guide & Tutorial',
    hint: 'Search game mechanics, 15 eras, career tips, or replay the 6-step coach',
    keywords: 'tutorial guide help how to play manual holocron field guide tips walkthrough',
    icon: HelpCircle,
    iconColorClass: 'text-[#38BDF8]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    drawerTestId: 'hub-card-holocron-guide',
    getLiveStat: () => '6-step coach',
  },
  tactical_showdowns: {
    id: 'tactical_showdowns',
    category: 'combat',
    title: '30-Sec Tactical Showdowns & Shadow Rivals',
    hint: 'Play Stance Duels, Senate Debates, Blockade Runs, Sabacc & challenge Shadow Rivals',
    keywords: 'tactical showdown duel senate debate blockade run sabacc shadow rival nemesis import export',
    icon: Swords,
    iconColorClass: 'text-[#E07A3E]',
    hoverBorderClass: 'hover:border-[#E07A3E]',
    highlight: true,
    drawerTestId: 'hub-card-tactical-showdowns',
    getLiveStat: (state) => {
      const wins = state.tacticalShowdownStats?.totalWins ?? 0;
      const defeated = state.shadowRivals?.totalRivalsDefeated ?? 0;
      return `${wins}W · ${defeated} rivals`;
    },
  },
  canon_divergence: {
    id: 'canon_divergence',
    category: 'galaxy',
    title: 'Timeline & Divergence Observatory',
    hint: 'Track how your elections, laws, wars & story turning points automatically rewrite Star Wars history',
    keywords: 'canon divergence butterfly effect observatory timeline history ripples automatic turning points',
    icon: GitBranch,
    iconColorClass: 'text-[#38BDF8]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    highlight: true,
    drawerTestId: 'hub-card-canon-divergence',
    getLiveStat: (state) => {
      const idx = state.divergenceEngine?.divergenceIndex ?? 0;
      const ripples = (state.divergenceEngine?.ripples.length ?? 0) + (state.canonDivergences?.length ?? 0);
      return `${idx}% shift · ${ripples} ripples`;
    },
  },
  living_companions: {
    id: 'living_companions',
    category: 'crew_life',
    title: 'Shipboard Companions & Droids',
    hint: 'Recruit iconic Star Wars allies & droids, build loyalty, complete personal quests & unlock Blood-Oath shields',
    keywords: 'companions droid astromech hk clone mandalorian loyalty quest blood oath banter crew',
    icon: Bot,
    iconColorClass: 'text-[#6EE7B7]',
    hoverBorderClass: 'hover:border-[#6EE7B7]',
    highlight: true,
    drawerTestId: 'hub-card-living-companions',
    getLiveStat: (state) => `${(state.livingCompanions?.roster ?? []).length}/4 aboard`,
  },
  galactic_exchange: {
    id: 'galactic_exchange',
    category: 'money',
    title: 'Galactic Commodities Exchange',
    hint: 'Trade Coaxium, Bacta, Beskar, Tibanna & Kyber across planetary biomes and wartime shortages',
    keywords: 'commodities market trade exchange coaxium bacta beskar tibanna kyber spice cargo profit',
    icon: TrendingUp,
    iconColorClass: 'text-[#E0A43E]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    highlight: true,
    drawerTestId: 'hub-card-galactic-exchange',
    getLiveStat: (state) => {
      const cargo = state.galacticMarket?.cargo ?? {};
      const units = Object.values(cargo).reduce((s, c) => s + (c?.units ?? 0), 0);
      return `${units} crates held`;
    },
  },
  saga_crawl: {
    id: 'saga_crawl',
    category: 'legacy',
    title: 'Saga Opening Crawl & Timeline',
    hint: 'Watch your dynamic Star Wars Opening Crawl, read auto-compiled Saga Chapters & scrub your Life Timeline',
    keywords: 'saga crawl opening episode chapters biography timeline holocron export story',
    icon: Film,
    iconColorClass: 'text-[#F4D18C]',
    hoverBorderClass: 'hover:border-[#F4D18C]',
    highlight: true,
    drawerTestId: 'hub-card-saga-crawl',
    getLiveStat: (state) => `Gen ${state.generation ?? 1} · Age ${state.age}`,
  },
  local_lore_master: {
    id: 'local_lore_master',
    category: 'legacy',
    title: 'Local AI Lore Master & Holocron',
    hint: 'Consult the offline AI Lore Master, hold Council Hearings, speak speeches & forge Chronicle Plates',
    keywords: 'local ai lore master oracle senate council cantina divergence chronicle plate narration',
    icon: BookOpen,
    iconColorClass: 'text-[#7DD3FC]',
    hoverBorderClass: 'hover:border-[#38BDF8]',
    highlight: true,
    drawerTestId: 'hub-card-local-lore-master',
    getLiveStat: (state) => `${state.localLoreMaster?.transcripts.length ?? 0} hearings`,
  },
  legacy_order_echoes: {
    id: 'legacy_order_echoes',
    category: 'legacy',
    title: 'Founded Order & Ancestral Echoes',
    hint: 'Found your own Jedi Enclave, Sith Academy, Clan or Syndicate & commune with Force Ghosts',
    keywords: 'legacy order clan enclave syndicate founded institution ancestral force echoes ghost phantom',
    icon: Crown,
    iconColorClass: 'text-[#C4B5FD]',
    hoverBorderClass: 'hover:border-[#A78BFA]',
    highlight: true,
    drawerTestId: 'hub-card-legacy-order-echoes',
    getLiveStat: (state) =>
      state.legacyInstitution
        ? `${state.legacyInstitution.name} · ${state.ancestralEchoes?.echoes.length ?? 0} echoes`
        : `${state.ancestralEchoes?.echoes.length ?? 0} echoes`,
  },
  skill_encounters: {
    id: 'skill_encounters',
    category: 'combat',
    title: 'Tactical Skill Encounters',
    hint: '15-second Lightsaber Form stances, Terminal Slicing & Senate Vote-Whipping (with Auto-Resolve)',
    keywords: 'skill encounter saber stance slicing terminal senate vote whip minigame auto resolve',
    icon: Crosshair,
    iconColorClass: 'text-[#FDE68A]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    drawerTestId: 'hub-card-skill-encounters',
    getLiveStat: (state) => {
      const s = state.skillEncounterStats;
      return s ? `${s.duelsWon + s.terminalsSliced + s.billsWhipped} cleared` : 'Ready';
    },
  },
  diplomatic_summit: {
    id: 'diplomatic_summit',
    category: 'galaxy',
    title: 'Diplomatic Summit & Treaties',
    hint: 'Convene multi-round summits, draft modular clauses & ratify trade, defense, or armistice accords',
    keywords: 'diplomatic summit treaty negotiation senate ambassador trade pact armistice accord politics',
    icon: HeartHandshake,
    iconColorClass: 'text-[#FDE68A]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    highlight: true,
    drawerTestId: 'hub-card-diplomatic-summit',
    getLiveStat: (state) => {
      const count = state.diplomaticSummitState?.activeTreaties.length ?? 0;
      return count > 0 ? `${count} active treaties` : 'Summit Chamber';
    },
  },
  run_for_office: {
    id: 'run_for_office',
    category: 'galaxy',
    title: 'Run for Political Office',
    hint: 'Campaign in 1-year elections, assume elected office as your full-time job & defend re-election',
    keywords: 'run for office election campaign senator governor chancellor re-election politics ballot',
    icon: Crown,
    iconColorClass: 'text-[#FDE68A]',
    hoverBorderClass: 'hover:border-[#E0A43E]',
    highlight: true,
    drawerTestId: 'hub-card-run-for-office',
    getLiveStat: (state) => {
      const active = state.electionState?.activeCampaign;
      if (active) return `${active.officeTitle} · ${active.playerPollPct}%`;
      const held = state.electionState?.heldOffice;
      if (held) {
        return held.termYearsLeft <= 1
          ? `Final Year · Re-Run`
          : `${held.officeTitle} (${held.termYearsLeft}y)`;
      }
      return 'Open Ballot';
    },
  },
};

export const ALL_GAME_ACTION_IDS: GameActionId[] = [
  'run_for_office',
  'diplomatic_summit',
  'local_lore_master',
  'legacy_order_echoes',
  'skill_encounters',
  'living_companions',
  'galactic_exchange',
  'saga_crawl',
  'tactical_showdowns',
  'canon_divergence',
  'story_engine',
  'holocron_guide',
  'planetary_conquest',
  'underworld_heists',
  'force_mando_paths',
  'lightsaber_forge',
  'force_duel',
  'bounty_hunt',
  'swoop_racing',
  'crew_stronghold',
  'cantina_sabacc',
  'personal_stories',
  'galaxy_map',
  'hyperlane_convoy',
  'proxy_espionage',
  'planet_travel',
  'ship_quarters',
  'smuggling_runs',
  'black_market_auction',
  'dynasty_tree',
  'dynasty_vault',
  'holo_biography',
  'legacy_poster',
  'hall_of_fame',
];

interface ActionLauncherButtonProps {
  actionId: GameActionId;
  state: CharacterState;
  catalog: GameCatalog;
  onSelect: (actionId: GameActionId) => void;
  testId?: string;
}

export function getActionLockTag(actionId: GameActionId, state: CharacterState): string | null {
  const formatGate = (gate: { allowed: boolean; minAge?: number }) => {
    if (gate.allowed) return null;
    if (!state.alive) return 'Deceased';
    if (state.prison) return 'In Prison';
    return gate.minAge ? `Age ${gate.minAge}+` : 'Locked';
  };

  switch (actionId) {
    case 'run_for_office':
      return state.prison ? 'In prison' : state.age < 18 ? 'Age 18+' : null;
    case 'lightsaber_forge':
      return formatGate(checkGearForgeAccess(state));
    case 'force_duel':
      return formatGate(checkForceDuelAccess(state));
    case 'bounty_hunt':
      return formatGate(checkBountyHuntAccess(state));
    case 'swoop_racing':
      return formatGate(checkRacingCircuitAccess(state.age));
    case 'crew_stronghold':
      return formatGate(checkCrewActionAccess(state));
    case 'cantina_sabacc':
      return formatGate(checkSabaccAccess(state));
    case 'hyperlane_convoy':
      return formatGate(checkHyperlaneConvoyAccess(state));
    case 'proxy_espionage':
      return formatGate(checkProxyEspionageAccess(state));
    case 'planet_travel':
      return state.prison ? 'In Prison' : formatGate(checkSoloTravelAccess(state.age));
    case 'ship_quarters':
      return formatGate(checkStarshipHomeAccess(state));
    case 'smuggling_runs':
      return state.prison
        ? 'In Prison'
        : state.age < AGE_GATES.LICENSED_FREIGHT_CONTRACT
          ? `Age ${AGE_GATES.LICENSED_FREIGHT_CONTRACT}+`
          : null;
    case 'black_market_auction':
      return state.prison ? 'In Prison' : formatGate(checkShadowAuctionAccess(state.age));
    case 'galactic_exchange':
      if (!state.alive) return 'Deceased';
      if (state.prison) return 'In Prison';
      return formatGate(checkGalacticExchangeAccess(state.age));
    case 'tactical_showdowns':
      return formatGate(checkForceDuelAccess(state));
    case 'canon_divergence':
      if (!state.alive) return 'Deceased';
      if (state.prison) return 'In Prison';
      if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
        return `Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+`;
      }
      return null;
    case 'living_companions':
      if (!state.alive) return 'Deceased';
      if (state.prison) return 'In Prison';
      if (state.age < AGE_GATES.CUSTOM_DROID_WORKSHOP) {
        return `Age ${AGE_GATES.CUSTOM_DROID_WORKSHOP}+`;
      }
      return null;
    case 'planetary_conquest':
    case 'underworld_heists':
      if (!state.alive) return 'Deceased';
      if (state.prison) return 'In Prison';
      if (state.age < AGE_GATES.ADULT_ROUTINES) return `Age ${AGE_GATES.ADULT_ROUTINES}+`;
      return null;
    case 'force_mando_paths':
      if (!state.alive) return 'Deceased';
      if (state.prison) return 'In Prison';
      if (state.age < AGE_GATES.JEDI_PADAWAN) return `Age ${AGE_GATES.JEDI_PADAWAN}+`;
      return null;
    case 'skill_encounters':
      if (!state.alive) return 'Deceased';
      if (state.prison) return 'In Prison';
      if (state.age < AGE_GATES.ADULT_ROUTINES) return `Age ${AGE_GATES.ADULT_ROUTINES}+`;
      return null;
    case 'diplomatic_summit':
      if (!state.alive) return 'Deceased';
      if (state.prison) return 'In Prison';
      if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) return `Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+`;
      return null;
    case 'local_lore_master':
      return formatGate(checkLocalLoreMasterAccess(state));
    case 'legacy_order_echoes':
      return formatGate(checkAncestralEchoesAccess(state));
    case 'dynasty_tree':
      return null;
    case 'dynasty_vault': {
      const gate = checkDynastyHeirAccess(state);
      if (gate.allowed) return null;
      if (state.prison && state.alive) return 'In Prison';
      if (state.age < AGE_GATES.DYNASTY_HEIR) return `Age ${AGE_GATES.DYNASTY_HEIR}+`;
      return 'Need Heir / 25+';
    }
    default:
      return null;
  }
}

export const ActionLauncherButton: React.FC<ActionLauncherButtonProps> = ({
  actionId,
  state,
  catalog,
  onSelect,
  testId,
}) => {
  const meta = GAME_ACTION_CATALOG[actionId];
  const Icon = meta.icon;
  const liveStat = useMemo(() => meta.getLiveStat(state, catalog), [meta, state, catalog]);
  const lockTag = useMemo(() => getActionLockTag(actionId, state), [actionId, state]);

  const handleClick = () => {
    playDatapadTone(lockTag ? 'nav' : 'confirm');
    onSelect(actionId);
  };

  if (meta.highlight && !lockTag) {
    return (
      <button
        type="button"
        data-testid={testId ?? `action-btn-${actionId}`}
        onClick={handleClick}
        className="w-full min-w-0 min-h-[60px] rounded-xl border border-[#F5C563]/65 bg-gradient-to-r from-[#E0A43E] to-[#D4942E] hover:from-[#EBBA61] hover:to-[#E0A43E] px-3.5 py-2.5 text-left flex items-center gap-3 transition-colors"
      >
        <span className="w-9 h-9 rounded-lg bg-[#0B0F14]/15 flex items-center justify-center shrink-0">
          <Icon className="w-4.5 h-4.5 text-[#0B0F14]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span className="text-xs sm:text-sm font-bold text-[#0B0F14] leading-snug">
              {meta.title}
            </span>
            {liveStat && (
              <span className="font-mono-tabular text-[11px] font-semibold text-[#1E1608]/85 whitespace-nowrap shrink-0">
                {liveStat}
              </span>
            )}
          </span>
          <span className="block text-[11px] text-[#1E1608]/85 leading-snug mt-0.5 line-clamp-1">
            {meta.hint}
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-[#0B0F14]/75 shrink-0" aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId ?? `action-btn-${actionId}`}
      onClick={handleClick}
      className={`w-full min-w-0 min-h-[60px] rounded-xl border px-3.5 py-2.5 text-left flex items-center gap-3 transition-colors ${
        lockTag
          ? 'border-[#1C2736] bg-[#0B111A] hover:border-[#2C3C52] opacity-75'
          : `border-[#243449] bg-[#0F1723] ${meta.hoverBorderClass} hover:bg-[#142031]`
      }`}
    >
      <span className="w-9 h-9 rounded-lg border border-white/10 bg-[#0A1018] flex items-center justify-center shrink-0">
        {lockTag ? (
          <Lock className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
        ) : (
          <Icon className={`w-4.5 h-4.5 ${meta.iconColorClass}`} aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <span
            className={`text-xs sm:text-sm font-semibold leading-snug ${
              lockTag ? 'text-[#9FB0C3]' : 'text-white'
            }`}
          >
            {meta.title}
          </span>
          {(lockTag || liveStat) && (
            <span
              className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${
                lockTag ? 'text-[#F5C563]' : 'text-[#9FB0C3]'
              }`}
            >
              {lockTag ?? liveStat}
            </span>
          )}
        </span>
        <span className="block text-[11px] text-[#8FA0B5] leading-snug mt-0.5 line-clamp-1">
          {meta.hint}
        </span>
      </span>
      <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
    </button>
  );
};

interface ActionLauncherGridProps {
  heading?: string;
  subtitle?: string;
  actionIds: GameActionId[];
  state: CharacterState;
  catalog: GameCatalog;
  onSelectAction: (actionId: GameActionId) => void;
  columns?: 1 | 2;
  testId?: string;
  useDrawerTestIds?: boolean;
  collapsible?: boolean;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: () => void;
}

export const ActionLauncherGrid: React.FC<ActionLauncherGridProps> = ({
  heading,
  subtitle,
  actionIds,
  state,
  catalog,
  onSelectAction,
  columns = 2,
  testId,
  useDrawerTestIds = false,
  collapsible = true,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
}) => {
  const resolvedHeading = heading ?? 'Quick Actions';
  const prefKey = `menu_launcher_${testId ?? resolvedHeading.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const [persistedOpen, togglePersistedOpen] = useCollapsiblePreference(prefKey, defaultOpen);
  if (actionIds.length === 0) return null;

  const isCollapsible = collapsible;
  const isOpen = isCollapsible ? (controlledOpen ?? persistedOpen) : true;
  const handleToggle = () => {
    playDatapadTone('nav');
    if (onToggle) {
      onToggle();
    } else {
      togglePersistedOpen();
    }
  };

  if (isCollapsible) {
    return (
      <section
        data-testid={testId}
        data-collapsed={isOpen ? 'false' : 'true'}
        className="rounded-2xl border border-white/10 holo-glass overflow-hidden transition-colors"
      >
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={handleToggle}
          className="w-full datapad-collapsible-header flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#E0A43E)]"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <h3 className="text-xs sm:text-sm font-bold text-white leading-snug truncate">
                {resolvedHeading}
              </h3>
              <span className="font-mono-tabular text-[11px] font-semibold text-[var(--theme-accent,#E0A43E)] whitespace-nowrap shrink-0">
                {actionIds.length} {actionIds.length === 1 ? 'Tool' : 'Tools'}
              </span>
            </div>
            {subtitle && (
              <p className="text-[11px] text-[#8FA0B5] leading-snug line-clamp-1">{subtitle}</p>
            )}
          </div>
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-lg border border-white/10 bg-[#0A1019]/80 flex items-center justify-center text-[#9FB0C3] shrink-0"
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>
        {isOpen && (
          <div
            className={`border-t border-white/[0.07] datapad-card-body grid gap-2 ${
              columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {actionIds.map((id) => (
              <ActionLauncherButton
                key={id}
                actionId={id}
                state={state}
                catalog={catalog}
                onSelect={onSelectAction}
                testId={useDrawerTestIds ? GAME_ACTION_CATALOG[id].drawerTestId : undefined}
              />
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      data-testid={testId}
      className="rounded-xl border border-white/10 holo-glass p-3.5 sm:p-4 space-y-2.5"
    >
      {(heading || subtitle) && (
        <div className="space-y-0.5">
          {heading && (
            <h3 className="text-xs sm:text-sm font-bold text-white leading-snug">
              {heading}
            </h3>
          )}
          {subtitle && (
            <p className="text-[11px] text-[#8FA0B5] leading-snug">
              {subtitle}
            </p>
          )}
        </div>
      )}
      <div
        className={`grid gap-2 ${
          columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {actionIds.map((id) => (
          <ActionLauncherButton
            key={id}
            actionId={id}
            state={state}
            catalog={catalog}
            onSelect={onSelectAction}
            testId={useDrawerTestIds ? GAME_ACTION_CATALOG[id].drawerTestId : undefined}
          />
        ))}
      </div>
    </section>
  );
};
