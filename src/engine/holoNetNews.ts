import type { RngFn } from './enginePrimitives';
import type {
  CharacterState,
  GameCatalog,
  HoloNetNewsCategory,
  HoloNetNewsItem,
  PlanetData,
} from './types';



export const MAX_HOLONET_ARCHIVE_ITEMS = 28;

export const HOLONET_CATEGORY_LABELS: Record<HoloNetNewsCategory, string> = {
  conflict: 'Conflict & Fleet',
  politics: 'Senate & Politics',
  economy: 'Trade & Rim Economy',
  underworld: 'Underworld & Syndicates',
  culture: 'Culture & Science',
};

interface HoloNetHeadlineTemplate {
  id: string;
  category: HoloNetNewsCategory;
  bureau: string;
  eraIds?: string[];
  preferredPlanetIds?: string[];
  headline: string;
  summary: string;
}

const REGION_BUREAUS: Record<string, string> = {
  'Core Worlds': 'Coruscant Central Wire',
  'Colonies': 'Corellian Run Dispatch',
  'Inner Rim': 'Inner Rim Relay',
  'Expansion Region': 'Perlemian Trade Wire',
  'Mid Rim': 'Mid Rim Subspace Desk',
  'Outer Rim': 'Outer Rim Sector Relay',
  'Hutt Space': 'Nar Shaddaa Subspace Wire',
  'Unknown Regions': 'Deep Core & Frontier Buoy',
};

const HOLONET_TEMPLATES: readonly HoloNetHeadlineTemplate[] = [
  // ======================== CONFLICT & FLEET ========================
  {
    id: 'hn_conf_hyper_pirates',
    category: 'conflict',
    bureau: 'Hydian Way Patrol Desk',
    preferredPlanetIds: ['ord_mantell', 'taris', 'lothal', 'corellia'],
    headline: 'Pirate Flotilla Dispersed Along the Hydian Way Near {planet}',
    summary:
      'Sector patrol corvettes intercepted three modified marauder frigates attempting to board bulk ore haulers outside the {planet} gravity well.',
  },
  {
    id: 'hn_conf_mandalore_skirmish',
    category: 'conflict',
    bureau: 'Mandalore Sector Relay',
    eraIds: ['mandalorian_wars', 'old_republic', 'clone_wars', 'reign_of_empire', 'new_republic'],
    preferredPlanetIds: ['mandalore', 'onderon', 'taris'],
    headline: 'Beskar-Clad Raiders Clash With Garrison Patrols Over {planet}',
    summary:
      'High-altitude jetpack strike teams targeted orbital munitions depots above {planet} before slipping past picket sensors into hyperspace.',
  },
  {
    id: 'hn_conf_korriban_tremor',
    category: 'conflict',
    bureau: 'Stygian Caldera Watch',
    eraIds: ['dawn_of_jedi', 'mandalorian_wars', 'old_republic', 'late_republic', 'clone_wars'],
    preferredPlanetIds: ['korriban', 'dathomir', 'malachor', 'exegol'],
    headline: 'Armed Expedition Vanishes in the Valley of the Dark Lords on {planet}',
    summary:
      'Long-range distress transponders ceased broadcasting after a heavily armed excavation convoy triggered ancient ward obelisks on {planet}.',
  },
  {
    id: 'hn_conf_nihil_storm',
    category: 'conflict',
    bureau: 'Starlight Frontier Beacon',
    eraIds: ['high_republic'],
    preferredPlanetIds: ['lothal', 'dantooine', 'ord_mantell', 'naboo'],
    headline: 'Path-Drive Marauders Ambush Frontier Convoy Bound for {planet}',
    summary:
      'Republic Longbeam cruisers scrambled from the nearest relay outpost after raiders emerged from an uncharted hyperspace vector near {planet}.',
  },
  {
    id: 'hn_conf_lr_judicial_patrol',
    category: 'conflict',
    bureau: 'Republic Judicial Dispatch',
    eraIds: ['late_republic'],
    preferredPlanetIds: ['naboo', 'ord_mantell', 'taris', 'corellia'],
    headline: 'Judicial Consular Cruisers Disperse Rogue Trade Privateers Near {planet}',
    summary:
      'Crimson-hulled Republic Judicial forces escorted commercial bacta haulers past unauthorized corporate toll pickets along the approaches to {planet}.',
  },
  {
    id: 'hn_conf_cw_orbital_duel',
    category: 'conflict',
    bureau: 'Grand Army Frontline Wire',
    eraIds: ['clone_wars'],
    preferredPlanetIds: ['christophsis', 'geonosis', 'ryloth', 'kamino', 'mon_cala'],
    headline: 'Venator Task Force Breaks Droid Blockade Ring Above {planet}',
    summary:
      'Heavy turbolaser exchanges lit up the upper atmosphere of {planet} as carrier squadrons punched a relief corridor through Separatist dreadnoughts.',
  },
  {
    id: 'hn_conf_imp_garrison_lockdown',
    category: 'conflict',
    bureau: 'Imperial Sector Command Wire',
    eraIds: ['reign_of_empire', 'age_of_rebellion'],
    preferredPlanetIds: ['lothal', 'scarif', 'kashyyyk', 'corellia', 'tatooine'],
    headline: 'Star Destroyer Task Force Conducts Orbital Inspection Over {planet}',
    summary:
      'All civilian starport traffic on {planet} was held for six standard hours while Imperial customs teams swept outbound freighters for rebel contraband.',
  },
  {
    id: 'hn_conf_rebel_hit_and_run',
    category: 'conflict',
    bureau: 'Outer Rim Subspace Intercept',
    eraIds: ['age_of_rebellion'],
    preferredPlanetIds: ['hoth', 'endor', 'mon_cala', 'lothal', 'dantooine'],
    headline: 'Hit-and-Run Starfighter Strike Cripples Fuel Depot Near {planet}',
    summary:
      'Unmarked snubfighters disable orbital coaxium tanks at {planet} and jump to lightspeed seconds before interceptor squadrons launch.',
  },
  {
    id: 'hn_conf_remnant_convoy',
    category: 'conflict',
    bureau: 'New Republic Defense Net',
    eraIds: ['new_republic'],
    preferredPlanetIds: ['mandalore', 'jakku', 'tatooine', 'corellia'],
    headline: 'New Republic Rangers Seize Decommissioned Imperial Cruiser Near {planet}',
    summary:
      'Adelphi patrol wings forced an unregistered Arquitens-class light cruiser to heave to after tracking illicit weapons transfers outside {planet}.',
  },
  {
    id: 'hn_conf_first_order_probe',
    category: 'conflict',
    bureau: 'Unknown Regions Listening Post',
    eraIds: ['rise_of_first_order'],
    preferredPlanetIds: ['ilum', 'exegol', 'csilla', 'jakku', 'canto_bight'],
    headline: 'Unidentified Resurgence-Class Silhouette Logged Near {planet}',
    summary:
      'Deep-space sensor buoys on the {planet} perimeter recorded high-output sublight signatures and jammed frequencies before losing telemetry.',
  },
  {
    id: 'hn_conf_chiss_border_patrol',
    category: 'conflict',
    bureau: 'Chaos Frontier Buoy',
    preferredPlanetIds: ['csilla'],
    headline: 'Chiss Expansionary Defense Fleet Repels Nomad Incursion Near {planet}',
    summary:
      'Precision spectrum-laser broadsides neutralized an unidentified marauder vanguard along the icy hyperlane approaches to {planet}.',
  },
  {
    id: 'hn_conf_wookiee_canopy_patrol',
    category: 'conflict',
    bureau: 'Mytaranor Sector Wire',
    preferredPlanetIds: ['kashyyyk'],
    headline: 'Kachirho Militia Drives Trandoshan Poacher Skiffs From {planet}',
    summary:
      'Bowcaster gunships patrolling the lower Wroshyr canopy on {planet} intercepted three camouflaged slaver dropships before dawn.',
  },
  {
    id: 'hn_conf_mon_cala_shipyard_drill',
    category: 'conflict',
    bureau: 'Calamari Orbital Relay',
    preferredPlanetIds: ['mon_cala'],
    headline: 'Deep-Water Drydocks on {planet} Complete Heavy Shield Trials',
    summary:
      'Mon Calamari naval engineers tested redundant overlapping deflector arrays across the northern orbital ring of {planet}.',
  },

  // ======================== SENATE & POLITICS ========================
  {
    id: 'hn_pol_tariff_filibuster',
    category: 'politics',
    bureau: 'Senate Rotunda Desk',
    preferredPlanetIds: ['coruscant', 'alderaan', 'naboo', 'corellia'],
    headline: 'Mid Rim Delegation Stages Midnight Filibuster Over {planet} Trade Charter',
    summary:
      'Repulsorpods crowded the central floor on {planet} as sector envoys debated emergency customs exemptions for independent Rimward haulers.',
  },
  {
    id: 'hn_pol_lr_trade_federation_vote',
    category: 'politics',
    bureau: 'Coruscant Rotunda Wire',
    eraIds: ['late_republic'],
    preferredPlanetIds: ['coruscant', 'naboo', 'alderaan', 'kuat'],
    headline: 'Trade Federation Lobby Clashes With Mid Rim Senators Over {planet} Tariff Bill',
    summary:
      'Floor debate grew heated in the Grand Convocation Chamber as Outer Rim delegates accused mega-corporations of weaponizing private droid freighters near {planet}.',
  },
  {
    id: 'hn_pol_alderaan_summit',
    category: 'politics',
    bureau: 'Core Worlds Diplomatic Wire',
    preferredPlanetIds: ['alderaan', 'naboo', 'coruscant'],
    headline: 'Noble Houses Convene Humanitarian Relief Accord on {planet}',
    summary:
      'Diplomatic envoys gathered in the mountain pavilions of {planet} to pledge medical convoys and refugee transit corridors for war-torn sectors.',
  },
  {
    id: 'hn_pol_naboo_elective',
    category: 'politics',
    bureau: 'Chommell Sector Bureau',
    preferredPlanetIds: ['naboo'],
    headline: 'Royal Advisory Council on {planet} Ratifies Plasma Export Treaty',
    summary:
      'Theed palace ministers signed a five-year cultural and energy exchange pact with neighboring Mid Rim agricultural worlds.',
  },
  {
    id: 'hn_pol_onderon_nobles',
    category: 'politics',
    bureau: 'Japrael Sector Chronicle',
    preferredPlanetIds: ['onderon'],
    headline: 'Walled City of Iziz Tightens Royal Decree Enforcement on {planet}',
    summary:
      'Beast-rider delegates from the highlands and palace councillors on {planet} agreed to a fragile border demarcation outside the capital gates.',
  },
  {
    id: 'hn_pol_corellia_autonomy',
    category: 'politics',
    bureau: 'Corellian Sector Desk',
    preferredPlanetIds: ['corellia'],
    headline: 'CorSec & Diktat Ministers Invoke Contemplanys Hermi Clause on {planet}',
    summary:
      'Shipyard representatives on {planet} asserted historic sector autonomy privileges during heated budget hearings with Core auditors.',
  },
  {
    id: 'hn_pol_kuat_aristocracy',
    category: 'politics',
    bureau: 'Kuat Sector Herald',
    preferredPlanetIds: ['kuat'],
    headline: 'Ten-Family Directorate Reshuffles Orbital Board Seats Above {planet}',
    summary:
      'Hereditary merchant houses on {planet} concluded closed-door succession votes governing next season’s capital hull allocations.',
  },
  {
    id: 'hn_pol_taris_restoration',
    category: 'politics',
    bureau: 'Ojoster Sector Wire',
    preferredPlanetIds: ['taris'],
    headline: 'Upper-Spire Civic Assembly Debates Lower-Level Zoning on {planet}',
    summary:
      'Urban reclamation committees on {planet} approved new skybridge transit permits while postponing Undercity infrastructure petitions.',
  },
  {
    id: 'hn_pol_ryloth_clan_council',
    category: 'politics',
    bureau: 'Gaulus Sector Relay',
    preferredPlanetIds: ['ryloth'],
    headline: 'Lessu Clan Elders Sign Subterranean Water-Sharing Compact on {planet}',
    summary:
      'Twi’lek regional syndics on {planet} finalized a mutual defense and aquifer treaty across the nightside canyon settlements.',
  },
  {
    id: 'hn_pol_imperial_governor_decree',
    category: 'politics',
    bureau: 'Oversector Proclamation Wire',
    eraIds: ['reign_of_empire', 'age_of_rebellion'],
    preferredPlanetIds: ['coruscant', 'lothal', 'corellia', 'taris', 'kuat'],
    headline: 'Sector Moff Announces New Industrial Quota Mandate for {planet}',
    summary:
      'Regional administrative bureaus on {planet} extended shift schedules at planetary spaceports to meet fleet logistics targets.',
  },
  {
    id: 'hn_pol_new_republic_chancellery',
    category: 'politics',
    bureau: 'Galactic Senate Press Corps',
    eraIds: ['new_republic'],
    preferredPlanetIds: ['coruscant', 'mon_cala', 'alderaan', 'naboo'],
    headline: 'Centrist & Populist Coalitions Clash Over Fleet Demilitarization Near {planet}',
    summary:
      'Committee votes on {planet} split sharply over whether sector defense funds should remain with local planetary guard fleets.',
  },

  // ======================== TRADE & RIM ECONOMY ========================
  {
    id: 'hn_eco_bespin_tibanna',
    category: 'economy',
    bureau: 'Anoat Sector Commodity Desk',
    preferredPlanetIds: ['bespin'],
    headline: 'Spin-Sealed Tibanna Futures Surge 14% at Cloud City Exchange on {planet}',
    summary:
      'High-pressure storm fronts in the lower gas strata of {planet} temporarily slowed harvesting barges, driving spot prices higher across the Rim.',
  },
  {
    id: 'hn_eco_kessel_coaxium',
    category: 'economy',
    bureau: 'Kessel Run Mercantile Wire',
    preferredPlanetIds: ['kessel', 'corellia'],
    headline: 'Raw Coaxium Spot Rates Spike Following Maelstrom Flare Near {planet}',
    summary:
      'Ionized carbon-berg shifts along the 18-parsec corridor outside {planet} forced hyperfuel refiners to ration grade-A hypermatter cylinders.',
  },
  {
    id: 'hn_eco_kuat_drydock_launch',
    category: 'economy',
    bureau: 'Core Shipyard Ticker',
    preferredPlanetIds: ['kuat', 'corellia', 'mon_cala'],
    headline: 'Orbital Yards at {planet} Report Record Sublight Engine Backlog',
    summary:
      'Civilian and sector defense orders pushed slipway utilization above 96% across the primary equatorial construction ring of {planet}.',
  },
  {
    id: 'hn_eco_dantooine_harvest',
    category: 'economy',
    bureau: 'Raioballo Agri-Combine Wire',
    preferredPlanetIds: ['dantooine', 'naboo', 'lothal'],
    headline: 'Bumper Golden-Savanna Grain Harvest Lowers Food Tariffs on {planet}',
    summary:
      'Automated bulk freighters queued in low orbit over {planet} as agricultural estates exported surplus rations along the Perlemian Trade Route.',
  },
  {
    id: 'hn_eco_kamino_cloning_med',
    category: 'economy',
    bureau: 'Kaminoan Bio-Science Index',
    preferredPlanetIds: ['kamino'],
    headline: 'Tipoca City Bio-Labs on {planet} License Synthetic Bacta Catalysts',
    summary:
      'Deep-ocean medical foundries on {planet} unveiled accelerated cellular-regeneration serums for Outer Rim trauma centers.',
  },
  {
    id: 'hn_eco_geonosis_foundry',
    category: 'economy',
    bureau: 'Arkanis Industrial Wire',
    preferredPlanetIds: ['geonosis', 'mustafar'],
    headline: 'Automated Smelting Spires on {planet} Double Durasteel Alloy Output',
    summary:
      'Subterranean droid foundries beneath the red mesas of {planet} tapped a new deep-mantle ore vein, flooding regional markets.',
  },
  {
    id: 'hn_eco_lr_boonta_podrace',
    category: 'culture',
    bureau: 'Outer Rim Racing Wire',
    eraIds: ['late_republic'],
    preferredPlanetIds: ['tatooine', 'nar_shaddaa', 'ord_mantell'],
    headline: 'Record Purse Announced Ahead of Boonta Eve Podrace Season on {planet}',
    summary:
      'Custom twin-turbine racing teams and Hutt bookmakers flooded the cantinas of {planet} as spectators wagered millions on the coming Rim circuit.',
  },
  {
    id: 'hn_eco_mustafar_lava_miners',
    category: 'economy',
    bureau: 'Atravis Extraction Bulletin',
    preferredPlanetIds: ['mustafar'],
    headline: 'Obsidian-Mineral Harvesters on {planet} Survive Magma Surge',
    summary:
      'Deflector-shielded lava skiffs at {planet} recovered high-purity hyperconductors after a tectonic vent eruption.',
  },
  {
    id: 'hn_eco_canto_bight_bullion',
    category: 'economy',
    bureau: 'Corporate Sector Financial Wire',
    preferredPlanetIds: ['canto_bight', 'coruscant'],
    headline: 'Aurodium Bullion Reserves Hit Five-Year Peak in {planet} Vaults',
    summary:
      'Private merchant syndicates transferred high-denomination credit ingots into coastal clearinghouses on {planet}.',
  },
  {
    id: 'hn_eco_jakku_salvage_boom',
    category: 'economy',
    bureau: 'Western Reaches Salvage Wire',
    preferredPlanetIds: ['jakku', 'ord_mantell', 'taris'],
    headline: 'Pre-War Hyperdrive Core Salvaged From Dune Wreckage on {planet}',
    summary:
      'Scavenger guilds on {planet} auctioned an intact Class-1 military motivator assembly, sparking a rush of independent prospectors.',
  },

  // ======================== UNDERWORLD & SYNDICATES ========================
  {
    id: 'hn_und_nar_shaddaa_kajidic',
    category: 'underworld',
    bureau: 'Smuggler’s Moon Subspace',
    preferredPlanetIds: ['nar_shaddaa', 'tatooine'],
    headline: 'Rival Hutt Kajidics Declare 30-Day Promenade Truce on {planet}',
    summary:
      'Neon cantinas across the Corellian Sector of {planet} reopened around the clock after cartel envoys settled a docking-bay toll dispute.',
  },
  {
    id: 'hn_und_tatooine_mos_eisley',
    category: 'underworld',
    bureau: 'Arkanis Rim Tip-Line',
    preferredPlanetIds: ['tatooine'],
    headline: 'Customs Slicers Uncover Phantom Transponder Ring at {planet} Spaceport',
    summary:
      'Port authorities on {planet} impounded two unregistered light freighters carrying forged Imperial and Republic boosk-codes.',
  },
  {
    id: 'hn_und_ord_mantell_bounty',
    category: 'underworld',
    bureau: 'Bright Jewel Guild Board',
    preferredPlanetIds: ['ord_mantell', 'nar_shaddaa', 'tatooine'],
    headline: 'Bounty Hunters’ Guild Posts 80,000-Credit Puck on {planet} Syndicate Slicer',
    summary:
      'Licensed trackers converged on the scrapyards of {planet} after an elusive data-broker siphoned cartel escrow accounts.',
  },
  {
    id: 'hn_und_coruscant_1313',
    category: 'underworld',
    bureau: 'Sub-Surface Portal Wire',
    preferredPlanetIds: ['coruscant', 'taris'],
    headline: 'Security Droids Raid Illicit Cybernetics Clinic in Lower {planet}',
    summary:
      'Underworld fixers beneath the municipal grid of {planet} scattered after patrol gunships sealed an unlicensed combat-implant market.',
  },
  {
    id: 'hn_und_kessel_spice_cache',
    category: 'underworld',
    bureau: 'Outer Rim Contraband Watch',
    preferredPlanetIds: ['kessel', 'ryloth', 'nar_shaddaa'],
    headline: 'Smuggler Corvette Outruns Customs Interdictor Near {planet}',
    summary:
      'A modified blockade runner dumped decoy sensor buoys outside {planet} and jumped to lightspeed through an unmapped asteroid field.',
  },
  {
    id: 'hn_und_canto_sabacc_heist',
    category: 'underworld',
    bureau: 'Cantonica Casino Wire',
    preferredPlanetIds: ['canto_bight', 'nar_shaddaa', 'bespin'],
    headline: 'High-Stakes Sabacc Pot Vanishes During Power Flicker on {planet}',
    summary:
      'House security on {planet} detained three card-sharks after a 250,000-credit Idiot’s Array pot was swapped with holographic decoys.',
  },

  // ======================== CULTURE & SCIENCE ========================
  {
    id: 'hn_cul_tython_holocron',
    category: 'culture',
    bureau: 'Deep Core Archive Relay',
    preferredPlanetIds: ['tython', 'odessen', 'dantooine', 'coruscant'],
    headline: 'Archivists Catalog Pre-Republic Star-Map Stele Unearthed on {planet}',
    summary:
      'Xeno-archaeologists on {planet} translated weathered hyperlane glyphs pointing toward forgotten Deep Core waystations.',
  },
  {
    id: 'hn_cul_podrace_classic',
    category: 'culture',
    bureau: 'Outer Rim Sports HoloNet',
    preferredPlanetIds: ['tatooine', 'ord_mantell', 'taris'],
    headline: 'Rookie Pilot Wins Boonta Qualifier on {planet} by Three Milliseconds',
    summary:
      'Over ninety thousand spectators packed the canyon grandstands on {planet} as a twin-turbine custom pod survived a final-lap flameout.',
  },
  {
    id: 'hn_cul_dagobah_survey',
    category: 'culture',
    bureau: 'Sluis Sector Ecological Buoy',
    preferredPlanetIds: ['dagobah', 'kashyyyk', 'dathomir'],
    headline: 'Botanical Survey Drone Logs Rare Bioluminescent Spore Bloom on {planet}',
    summary:
      'Automated atmospheric probes above the mist-shrouded wetlands of {planet} transmitted high-resolution flora telemetry before losing signal.',
  },
  {
    id: 'hn_cul_ilum_kyber_aurora',
    category: 'culture',
    bureau: '7G Sector Astrographic Desk',
    preferredPlanetIds: ['ilum', 'hoth', 'csilla'],
    headline: 'Crystalline Ion Aurora Illuminates the Polar Trench of {planet}',
    summary:
      'Deep-space observatories recorded a rare harmonic magnetic storm refracting through the ice caverns of {planet}.',
  },
  {
    id: 'hn_cul_alderaan_symphony',
    category: 'culture',
    bureau: 'Core Cultural Broadcast',
    preferredPlanetIds: ['alderaan', 'naboo', 'coruscant'],
    headline: 'Grand Opera House on {planet} Premieres Centennial Holodrama',
    summary:
      'Patrons from across the Core Worlds attended the opening gala on {planet}, streamed live across twelve thousand sector relays.',
  },
  {
    id: 'hn_cul_scarif_archive_tower',
    category: 'culture',
    bureau: 'Abrion Sector Engineering Wire',
    preferredPlanetIds: ['scarif', 'kuat', 'corellia'],
    headline: 'Sub-Orbital Data Vaults on {planet} Upgrade High-Density Optical Beams',
    summary:
      'Tropical research complexes on {planet} commissioned a new deep-crust cooling array for sector-wide starship schematics.',
  },
];

function createDeterministicRng(seedStr: string): RngFn {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let state = (h % 2147483646) + 1;
  return () => {
    state = (state * 48271) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function pickNewsPlanet(
  template: HoloNetHeadlineTemplate,
  catalog: GameCatalog,
  rng: RngFn
): PlanetData {
  const planets = catalog.planets ?? [];
  if (template.preferredPlanetIds && template.preferredPlanetIds.length > 0) {
    const preferred = planets.filter((p) => template.preferredPlanetIds!.includes(p.id));
    if (preferred.length > 0 && rng() < 0.78) {
      return preferred[Math.floor(rng() * preferred.length)] ?? preferred[0];
    }
  }
  if (planets.length > 0) {
    return planets[Math.floor(rng() * planets.length)] ?? planets[0];
  }
  return {
    id: 'coruscant',
    name: 'Coruscant',
    region: 'Core Worlds',
    controlling_faction_by_era: {},
    cost_of_living: 1000,
    crime_rate: 20,
    force_nexus: false,
    available_services: [],
    description: 'Galactic capital.',
  };
}

function resolveMatchingLoreIdForNews(
  planetId: string,
  eraId: string,
  category: HoloNetNewsCategory,
  catalog: GameCatalog
): string | null {
  const loreList = catalog.lore ?? [];
  if (loreList.length === 0) return null;

  const planetMatch = loreList.find((l) => l.planetIds?.includes(planetId));
  if (planetMatch) return planetMatch.id;

  const eraCategoryMatch = loreList.find(
    (l) =>
      l.eraIds?.includes(eraId) &&
      ((category === 'conflict' && l.category === 'battles_legends') ||
        (category === 'underworld' && l.category === 'underworld') ||
        (category === 'politics' && l.category === 'factions'))
  );
  if (eraCategoryMatch) return eraCategoryMatch.id;

  const eraMatch = loreList.find((l) => l.eraIds?.includes(eraId));
  return eraMatch?.id ?? null;
}

function synthesizeRandomFlavorNewsItem(
  eventYear: number,
  eraId: string,
  catalog: GameCatalog,
  excludedHeadlines: Set<string>,
  seq: number,
  rng: RngFn
): HoloNetNewsItem {
  const eligibleTemplates = HOLONET_TEMPLATES.filter(
    (tpl) => !tpl.eraIds || tpl.eraIds.includes(eraId)
  );
  const pool = eligibleTemplates.length > 0 ? eligibleTemplates : HOLONET_TEMPLATES;

  let chosenTemplate = pool[Math.floor(rng() * pool.length)] ?? pool[0];
  let chosenPlanet = pickNewsPlanet(chosenTemplate, catalog, rng);
  let headline = chosenTemplate.headline.replace(/\{planet\}/g, chosenPlanet.name);

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidateTpl = pool[Math.floor(rng() * pool.length)] ?? pool[0];
    const candidatePlanet = pickNewsPlanet(candidateTpl, catalog, rng);
    const candidateHeadline = candidateTpl.headline.replace(/\{planet\}/g, candidatePlanet.name);
    if (!excludedHeadlines.has(candidateHeadline)) {
      chosenTemplate = candidateTpl;
      chosenPlanet = candidatePlanet;
      headline = candidateHeadline;
      break;
    }
  }

  const summary = chosenTemplate.summary.replace(/\{planet\}/g, chosenPlanet.name);
  const bureau =
    chosenTemplate.bureau ||
    REGION_BUREAUS[chosenPlanet.region] ||
    'Galactic HoloNet Relay';

  return {
    id: `hn_${eventYear}_${seq}_${chosenTemplate.id}_${chosenPlanet.id}`,
    year: eventYear,
    eraId,
    category: chosenTemplate.category,
    bureau,
    planetId: chosenPlanet.id,
    planetName: chosenPlanet.name,
    headline,
    summary,
    relatedLoreId: resolveMatchingLoreIdForNews(
      chosenPlanet.id,
      eraId,
      chosenTemplate.category,
      catalog
    ),
  };
}

/**
 * Generates initial past-turn Holo-Net News dispatches for a newly created character
 * covering the 4 turns prior to `startYear` (`startYear - 1` down to `startYear - 4`).
 */
export function seedInitialHoloNetNews(
  eraId: string,
  startYear: number,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): HoloNetNewsItem[] {
  const items: HoloNetNewsItem[] = [];
  const usedHeadlines = new Set<string>();

  for (let offset = 1; offset <= 4; offset += 1) {
    const pastYear = startYear - offset;
    const item = synthesizeRandomFlavorNewsItem(
      pastYear,
      eraId,
      catalog,
      usedHeadlines,
      offset,
      rng
    );
    usedHeadlines.add(item.headline);
    items.push(item);
  }

  return items;
}

/**
 * Called at the end of `ageUpYear` when transitioning from `prevState.currentYear`
 * to `nextState.currentYear`.
 * Generates 1–2 short, flavor-text Holo-Net News headlines about random galactic events
 * (plus any notable galactic siege/milestone/market events) that occurred during the
 * turn that just concluded (`prevState.currentYear`, which is now a previous turn).
 */
export function stepTurnHoloNetNews(
  prevState: CharacterState,
  nextState: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): HoloNetNewsItem[] {
  const concludedTurnYear = prevState.currentYear;
  const eraId = prevState.eraId;
  const existing = getHoloNetNewsHistory(prevState, catalog);
  const usedHeadlines = new Set<string>(existing.map((i) => i.headline));
  const newTurnItems: HoloNetNewsItem[] = [];

  // 1. Always generate at least one purely random galactic event headline from the turn that just passed
  const randomFlavor1 = synthesizeRandomFlavorNewsItem(
    concludedTurnYear,
    eraId,
    catalog,
    usedHeadlines,
    1,
    rng
  );
  usedHeadlines.add(randomFlavor1.headline);
  newTurnItems.push(randomFlavor1);

  // 2. Check if a sector siege or major market move occurred on the turn that just passed,
  //    or roll a second random galactic flavor headline (65% chance) from another sector
  const activeSieges = prevState.activeSieges ?? [];
  if (activeSieges.length > 0 && rng() < 0.45) {
    const siege = activeSieges[Math.floor(rng() * activeSieges.length)] ?? activeSieges[0];
    const attacker = catalog.factions.find((f) => f.id === siege.attackerFactionId);
    const defender = catalog.factions.find((f) => f.id === siege.defenderFactionId);
    const headline = `${attacker?.shortName ?? 'Assault'} Task Force Presses Siege Lines on ${siege.planetName}`;
    if (!usedHeadlines.has(headline)) {
      usedHeadlines.add(headline);
      newTurnItems.push({
        id: `hn_siege_${concludedTurnYear}_${siege.planetId}`,
        year: concludedTurnYear,
        eraId,
        category: 'conflict',
        bureau: 'Sector Warfront Relay',
        planetId: siege.planetId,
        planetName: siege.planetName,
        headline,
        summary: `Orbital correspondents report ${defender?.shortName ?? 'garrison'} batteries trading heavy fire with ${attacker?.shortName ?? 'task force'} landing groups (${siege.warfrontProgress}% front control).`,
        relatedLoreId: resolveMatchingLoreIdForNews(siege.planetId, eraId, 'conflict', catalog),
      });
    }
  } else if (rng() < 0.65) {
    const randomFlavor2 = synthesizeRandomFlavorNewsItem(
      concludedTurnYear,
      eraId,
      catalog,
      usedHeadlines,
      2,
      rng
    );
    usedHeadlines.add(randomFlavor2.headline);
    newTurnItems.push(randomFlavor2);
  }

  return [...newTurnItems, ...existing]
    .filter((item) => item.year < nextState.currentYear)
    .sort((a, b) => b.year - a.year)
    .slice(0, MAX_HOLONET_ARCHIVE_ITEMS);
}

/**
 * Returns the character's past-turn Holo-Net News archive, guaranteeing that all items
 * are strictly from previous turns (`item.year < state.currentYear`).
 * Backfills deterministically if an older save does not have `holoNetNews` yet.
 */
export function getHoloNetNewsHistory(
  state: CharacterState,
  catalog: GameCatalog
): HoloNetNewsItem[] {
  const raw = (state.holoNetNews ?? []).filter((item) => item.year < state.currentYear);
  if (raw.length >= 3) {
    return [...raw].sort((a, b) => b.year - a.year);
  }

  const fallbackRng = createDeterministicRng(`${state.id || state.name}_${state.eraId}_${state.currentYear}`);
  const seeded = seedInitialHoloNetNews(state.eraId, state.currentYear, catalog, fallbackRng);
  const mergedMap = new Map<string, HoloNetNewsItem>();
  for (const item of [...raw, ...seeded]) {
    if (item.year < state.currentYear && !mergedMap.has(item.headline)) {
      mergedMap.set(item.headline, item);
    }
  }
  return Array.from(mergedMap.values()).sort((a, b) => b.year - a.year);
}

export function formatTurnsAgoLabel(currentYear: number, itemYear: number): string {
  const diff = Math.max(1, currentYear - itemYear);
  return diff === 1 ? '1 Turn Ago' : `${diff} Turns Ago`;
}
