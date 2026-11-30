/**
 * Massive Star Wars Canon & Legends Procedural Lore Banks
 * Powers Quality-Based Narrative (QBN) Storylets, Stellaris-style Archaeological Dig Sites & Relics,
 * Crusader Kings-style Emergent Galactic Rivals, Force Tradition Envoys, and Combinatorial Codex Chronicles.
 */

export interface ForceTraditionLore {
  id: string;
  name: string;
  homeworld: string;
  alignment: 'light' | 'balanced' | 'dark' | 'unaligned';
  canonSource: 'Canon' | 'Legends' | 'Canon & Legends';
  philosophy: string;
  signatureTechnique: string;
  statBonus: Partial<Record<'intellect' | 'combat' | 'charisma' | 'forceLevel' | 'morale', number>>;
  stabilityBonus: number;
  annualStipend: number;
}

export interface HyperspaceRouteLore {
  id: string;
  name: string;
  regions: string;
  keyNodes: string[];
  strategicValue: string;
  loreNote: string;
}

export interface PrecursorCivilizationLore {
  id: string;
  name: string;
  epoch: string;
  homeRegion: string;
  signatureTech: string;
  loreSummary: string;
}

export interface GalacticRelicTemplate {
  id: string;
  name: string;
  siteName: string;
  defaultPlanet: string;
  originCivilization: string;
  traditionTag: string;
  canonSource: 'Canon' | 'Legends' | 'Canon & Legends';
  passiveSummary: string;
  triumphName: string;
  triumphSummary: string;
  annualStipend: number;
  directiveOddsBonus: number;
  triumphEffect:
    | 'stability_force'
    | 'hegemony_annex'
    | 'credits_stability'
    | 'rival_crush'
    | 'hegemony_morale'
    | 'crisis_slash'
    | 'bonus_actions'
    | 'purge_all_heat'
    | 'all_faction_accord';
  stageTexts: [string, string, string];
  codexBody: string;
  keyFigures: string[];
}

export interface HistoricPrecedentLore {
  id: string;
  name: string;
  category: 'treaty' | 'superweapon' | 'doctrine' | 'conflict';
  eraNote: string;
  summary: string;
}

export const FORCE_TRADITIONS_BANK: ForceTraditionLore[] = [
  {
    id: 'ft_aing_tii',
    name: 'The Aing-Tii Monks',
    homeworld: 'Kathol Rift',
    alignment: 'balanced',
    canonSource: 'Legends',
    philosophy: 'Views the Force as a full spectrum rainbow rather than simple Light and Dark.',
    signatureTechnique: 'Fold-Space Teleportation & Flow-Walking',
    statBonus: { intellect: 4, forceLevel: 5, morale: 5 },
    stabilityBonus: 6,
    annualStipend: 1400,
  },
  {
    id: 'ft_baran_do',
    name: 'Baran Do Sages',
    homeworld: 'Dorin',
    alignment: 'light',
    canonSource: 'Canon & Legends',
    philosophy: 'Kel Dor mystics who read atmospheric currents and cosmic omens to avert disasters.',
    signatureTechnique: 'Tempest Foresight & Hassat-durr Concealment',
    statBonus: { intellect: 5, charisma: 3, forceLevel: 4 },
    stabilityBonus: 8,
    annualStipend: 1200,
  },
  {
    id: 'ft_matukai',
    name: 'The Matukai Order',
    homeworld: 'Karvoss II',
    alignment: 'light',
    canonSource: 'Legends',
    philosophy: 'Wandering martial adepts channeling the Force through physical perfection and the wan-shen polearm.',
    signatureTechnique: 'Kinetic Body Fortification & Wan-Shen Mastery',
    statBonus: { combat: 5, morale: 5, forceLevel: 4 },
    stabilityBonus: 5,
    annualStipend: 1100,
  },
  {
    id: 'ft_fallanassi',
    name: 'Fallanassi Adepts of the White Current',
    homeworld: 'Lucazec',
    alignment: 'light',
    canonSource: 'Legends',
    philosophy: 'Pacifist immersionists who perceive the Force as the illusory White Current.',
    signatureTechnique: 'Total Fleet Illusion & White Current Cloaking',
    statBonus: { intellect: 4, charisma: 4, forceLevel: 5 },
    stabilityBonus: 7,
    annualStipend: 1300,
  },
  {
    id: 'ft_jensaarai',
    name: 'The Jensaarai Defenders',
    homeworld: 'Susevfi',
    alignment: 'balanced',
    canonSource: 'Legends',
    philosophy: 'Secretive armored Force-users blending Sith alchemy craftsmanship with Jedi guardianship.',
    signatureTechnique: 'Cortosis-Woven Beast Armor & Concealment',
    statBonus: { combat: 5, intellect: 3, forceLevel: 4 },
    stabilityBonus: 5,
    annualStipend: 1500,
  },
  {
    id: 'ft_imperial_knights',
    name: 'Order of the Imperial Knights',
    homeworld: 'Bastion',
    alignment: 'balanced',
    canonSource: 'Legends',
    philosophy: 'Silver-bladed pragmatic Force guardians sworn to serve the Light through disciplined state order.',
    signatureTechnique: 'Cortosis Gauntlet Dueling & Praetorian Coordination',
    statBonus: { combat: 4, charisma: 4, forceLevel: 4 },
    stabilityBonus: 9,
    annualStipend: 1800,
  },
  {
    id: 'ft_nightsisters',
    name: 'Nightsisters of Dathomir',
    homeworld: 'Dathomir',
    alignment: 'dark',
    canonSource: 'Canon & Legends',
    philosophy: 'Matriarchal covens tapping the ichor-green Magick of Dathomir’s dark Force nexus.',
    signatureTechnique: 'Spirit Ichor Alchemy & Water of Life Divination',
    statBonus: { combat: 4, charisma: 4, forceLevel: 6 },
    stabilityBonus: 4,
    annualStipend: 1600,
  },
  {
    id: 'ft_whills',
    name: 'Guardians of the Whills',
    homeworld: 'Jedha',
    alignment: 'light',
    canonSource: 'Canon',
    philosophy: 'Devoted protectors of the Temple of the Kyber who listen to the Living Force without hubris.',
    signatureTechnique: 'Kyber Attunement & Unwavering Focus',
    statBonus: { morale: 8, charisma: 4, combat: 3 },
    stabilityBonus: 8,
    annualStipend: 1100,
  },
  {
    id: 'ft_zeffo',
    name: 'Zeffo Sages of the Life Wind',
    homeworld: 'Zeffo / Bogano',
    alignment: 'balanced',
    canonSource: 'Canon',
    philosophy: 'Ancient interstellar architects who revered the Force as the cosmic Life Wind.',
    signatureTechnique: 'Astrium Vault Geometry & Tomb Guardian Constructs',
    statBonus: { intellect: 6, forceLevel: 5, morale: 4 },
    stabilityBonus: 7,
    annualStipend: 1700,
  },
  {
    id: 'ft_luka_sene',
    name: 'The Luka Sene',
    homeworld: 'Alpheridies',
    alignment: 'light',
    canonSource: 'Legends',
    philosophy: 'Miraluka Force-sight academy dedicated to perception, diplomacy, and subtle intervention.',
    signatureTechnique: 'Deep Force Sight & Empathic Negotiation',
    statBonus: { intellect: 5, charisma: 5, forceLevel: 4 },
    stabilityBonus: 7,
    annualStipend: 1300,
  },
  {
    id: 'ft_wardens_sky',
    name: 'Wardens of the Sky',
    homeworld: 'Hyperlanes (Nomadic)',
    alignment: 'unaligned',
    canonSource: 'Legends',
    philosophy: 'Spacefaring Force martial artists protecting starports and hyperlane travelers from pirates.',
    signatureTechnique: 'Zero-G Unarmed Combat & Hyperlane Instinct',
    statBonus: { combat: 4, charisma: 4, morale: 6 },
    stabilityBonus: 7,
    annualStipend: 1500,
  },
  {
    id: 'ft_zeison_sha',
    name: 'Zeison Sha Survivalists',
    homeworld: 'Yanibar',
    alignment: 'balanced',
    canonSource: 'Legends',
    philosophy: 'Self-reliant frontier adepts forged by harsh worlds who master telekinetic discblades.',
    signatureTechnique: 'Telekinetic Discblade & Frontier Endurance',
    statBonus: { combat: 5, intellect: 3, morale: 5 },
    stabilityBonus: 5,
    annualStipend: 1200,
  },
  {
    id: 'ft_iron_knights',
    name: 'The Iron Knights (Shard Adepts)',
    homeworld: 'Dweem',
    alignment: 'light',
    canonSource: 'Legends',
    philosophy: 'Force-sensitive crystalline Shards housed within custom-forged droid chassis.',
    signatureTechnique: 'Crystalline Precision & Indomitable Chassis',
    statBonus: { combat: 5, intellect: 4, forceLevel: 4 },
    stabilityBonus: 6,
    annualStipend: 1400,
  },
  {
    id: 'ft_shapers_kro_var',
    name: 'Shapers of Kro Var',
    homeworld: 'Kro Var',
    alignment: 'unaligned',
    canonSource: 'Legends',
    philosophy: 'Elemental Force mystics who command air, earth, fire, and water through raw telekinesis.',
    signatureTechnique: 'Elemental Telekinetic Shaping',
    statBonus: { combat: 4, forceLevel: 5, morale: 4 },
    stabilityBonus: 5,
    annualStipend: 1200,
  },
  {
    id: 'ft_seyugi',
    name: 'Seyugi Dervishes',
    homeworld: 'Unknown Rim Sanctums',
    alignment: 'dark',
    canonSource: 'Legends',
    philosophy: 'Silent whirlwind assassins who harness the Dark Side for blinding speed and surgical strikes.',
    signatureTechnique: 'Shadow Step & Silent Assassination',
    statBonus: { combat: 6, intellect: 3, forceLevel: 4 },
    stabilityBonus: 3,
    annualStipend: 1600,
  },
  {
    id: 'ft_dai_bendu',
    name: 'Order of Dai Bendu',
    homeworld: 'Tython / Corellia',
    alignment: 'balanced',
    canonSource: 'Canon & Legends',
    philosophy: 'Ancient philosopher-monks who first studied the Tho Yor pyramids and Ashla-Bogan balance.',
    signatureTechnique: 'Harmonic Numerology & Ancient Meditation',
    statBonus: { intellect: 5, morale: 6, forceLevel: 5 },
    stabilityBonus: 8,
    annualStipend: 1400,
  },
  {
    id: 'ft_jal_shey',
    name: 'The Jal Shey Scholars',
    homeworld: 'Galactic Rim Archives',
    alignment: 'balanced',
    canonSource: 'Legends',
    philosophy: 'Intellectual diplomats and Force-imbued armor crafters who study the Force academically.',
    signatureTechnique: 'Force-Imbued Regalia & Galactic Arbitration',
    statBonus: { intellect: 5, charisma: 5, morale: 4 },
    stabilityBonus: 8,
    annualStipend: 1500,
  },
  {
    id: 'ft_knights_zakuul',
    name: 'Knights & Scions of Zakuul',
    homeworld: 'Zakuul',
    alignment: 'unaligned',
    canonSource: 'Legends',
    philosophy: 'Wild Space paladins who treat the Force as a tool of destiny and sovereign order.',
    signatureTechnique: 'Zakuulan Pike-Shield Phalanx & Scion Prophecy',
    statBonus: { combat: 5, charisma: 4, forceLevel: 4 },
    stabilityBonus: 7,
    annualStipend: 1700,
  },
];

export const HYPERSPACE_ROUTES_BANK: HyperspaceRouteLore[] = [
  {
    id: 'hr_hydian_way',
    name: 'The Hydian Way',
    regions: 'Outer Rim to Core Worlds',
    keyNodes: ['Bonadan', 'Brentaal IV', 'Coruscant', 'Eriadu'],
    strategicValue: 'The longest super-hyperlane bisecting the entire galaxy; whoever holds Brentaal IV controls Core-Rim logistics.',
    loreNote: 'Mapped by Freia Kallea during the Great Manifest Period; decisive in every galactic war.',
  },
  {
    id: 'hr_perlemian',
    name: 'Perlemian Trade Route',
    regions: 'Core Worlds to Outer Rim',
    keyNodes: ['Coruscant', 'Alsakan', 'Brentaal IV', 'Ossus', 'Raxus'],
    strategicValue: 'Ancient spine linking Coruscant to the Tion Cluster and Ossus.',
    loreNote: 'Witnessed the Alsakan Conflicts, the Great Hyperspace War, and Clone Wars spearheads.',
  },
  {
    id: 'hr_corellian_run',
    name: 'Corellian Run',
    regions: 'Core Worlds to Outer Rim',
    keyNodes: ['Coruscant', 'Corellia', 'Denon', 'Ryloth', 'Tatooine'],
    strategicValue: 'Primary artery between Coruscant, Corellian shipyards, and Hutt Space.',
    loreNote: 'The backbone of Corellian commercial power and smugglers’ fortunes.',
  },
  {
    id: 'hr_corellian_spine',
    name: 'Corellian Trade Spine',
    regions: 'Core Worlds to Outer Rim',
    keyNodes: ['Corellia', 'Duro', 'Bespin', 'Hoth', 'Yag’Dhul'],
    strategicValue: 'Industrial tibanna-gas and shipbuilding highway through the Trailing Sectors.',
    loreNote: 'Heavily contested during the Galactic Civil War and Thrawn’s campaigns.',
  },
  {
    id: 'hr_rimma',
    name: 'Rimma Trade Route',
    regions: 'Inner Rim to Outer Rim',
    keyNodes: ['Abregado-rae', 'Thyferra', 'Sullust', 'Eriadu', 'Dagobah'],
    strategicValue: 'Controls the galaxy’s Bacta supply from Thyferra and SoroSuub foundries on Sullust.',
    loreNote: 'Sparked the Stark Hyperspace War and Bacta War.',
  },
  {
    id: 'hr_braxant',
    name: 'Braxant Run',
    regions: 'New Territories to Outer Rim',
    keyNodes: ['Bastion', 'Muunilinst', 'Yaga Minor', 'Mygeeto'],
    strategicValue: 'Financial and shipyard lifeline of the InterGalactic Banking Clan and Imperial Remnant.',
    loreNote: 'Fortified to near-impregnability during the Bastion Accords era.',
  },
  {
    id: 'hr_triellus',
    name: 'Triellus Trade Route',
    regions: 'Outer Rim & Hutt Space',
    keyNodes: ['Tatooine', 'Ryloth', 'Sluis Van', 'Nal Hutta'],
    strategicValue: 'Primary shadow-economy and spice corridor bypassing Core customs patrols.',
    loreNote: 'Lifeblood of the Hutt Kajidics, Pyke Syndicate, and Crimson Dawn.',
  },
  {
    id: 'hr_mara_corridor',
    name: 'Mara Corridor',
    regions: 'Mid Rim to Outer Rim',
    keyNodes: ['Bothawui', 'Kothlis', 'Mon Cala'],
    strategicValue: 'Links Bothan Spynet listening hubs directly to Mon Calamari starshipyards.',
    loreNote: 'Crucial covert highway during the Rebellion and New Republic eras.',
  },
  {
    id: 'hr_daragon_trail',
    name: 'The Daragon Trail',
    regions: 'Deep Core to Sith Space',
    keyNodes: ['Empress Teta', 'Korriban', 'Ziost'],
    strategicValue: 'Ancient perilous route connecting the Deep Core directly to the old Sith Empire.',
    loreNote: 'Blazed by Gav and Jori Daragon in 5,000 BBY, triggering the Great Hyperspace War.',
  },
  {
    id: 'hr_namadii',
    name: 'Namadii Corridor',
    regions: 'Core Worlds to Unknown Regions',
    keyNodes: ['Coruscant', 'Bilbringi', 'Csilla Border'],
    strategicValue: 'Gateway to Bilbringi shipyards and the Chiss Ascendancy frontier.',
    loreNote: 'Key staging lane for Grand Admiral Thrawn’s defense of the Unknown Regions.',
  },
  {
    id: 'hr_salin_corridor',
    name: 'Salin Corridor',
    regions: 'Outer Rim (Tion to Hutt Space)',
    keyNodes: ['Kessel', 'Saleucami', 'Tion Cluster'],
    strategicValue: 'High-risk coaxium and spice transit lane threading the Akkadese Maelstrom.',
    loreNote: 'Site of the legendary Kessel Run and Pyke Syndicate toll stations.',
  },
  {
    id: 'hr_enarc_run',
    name: 'Enarc Run',
    regions: 'Mid Rim to Outer Rim',
    keyNodes: ['Naboo', 'Enarc', 'Sullust', 'Kessel'],
    strategicValue: 'Plasma-mining and diplomatic corridor across the Chommell Sector.',
    loreNote: 'Central to the Trade Federation’s Naboo blockade crisis.',
  },
];

export const PRECURSOR_CIVILIZATIONS_BANK: PrecursorCivilizationLore[] = [
  {
    id: 'prec_celestials',
    name: 'The Celestials (Architects)',
    epoch: '100,000+ BBY',
    homeRegion: 'Corellian Sector & The Maw',
    signatureTech: 'Centerpoint Station, The Maw Black Hole Cluster, Hyperspace Barrier',
    loreSummary: 'Near-mythic cosmic engineers who moved entire star systems and imprisoned Abeloth.',
  },
  {
    id: 'prec_rakata',
    name: 'The Rakatan Infinite Empire',
    epoch: '36,453 – 25,200 BBY',
    homeRegion: 'Lehon (Unknown Regions)',
    signatureTech: 'Force-Powered Hyperdrives, Star Forge, Mind Traps, Star Maps',
    loreSummary: 'First galaxy-spanning empire fueled by the Dark Side before a Force-severing plague shattered their rule.',
  },
  {
    id: 'prec_gree',
    name: 'The Gree Enclave',
    epoch: '30,000+ BBY',
    homeRegion: 'Outer Rim (Gree Sector)',
    signatureTech: 'Quantum Hypergates, Gray Secant Megaship, Dimensional Stabilizers',
    loreSummary: 'Enigmatic cephalopod master-engineers whose pre-Republic hypergates defy modern physics.',
  },
  {
    id: 'prec_kwa',
    name: 'The Kwa Star-Builders',
    epoch: '100,000 – 30,000 BBY',
    homeRegion: 'Dathomir',
    signatureTech: 'Infinity Gates & Star Temples',
    loreSummary: 'Reptilian Force-sages who uplifted the Rakata before sealing their galaxy-shattering Infinity Gates.',
  },
  {
    id: 'prec_zeffo',
    name: 'The Zeffo Civilization',
    epoch: 'Ancient Pre-Republic',
    homeRegion: 'Zeffo, Bogano & Dathomir',
    signatureTech: 'Astrium Vaults, Tomb Guardians, Life-Wind Monoliths',
    loreSummary: 'Force-attuned philosopher-engineers who vanished into the Unknown Regions after falling to hubris.',
  },
  {
    id: 'prec_killiks',
    name: 'The Ancient Killik Hives',
    epoch: '100,000 – 35,000 BBY',
    homeRegion: 'Alderaan & Utegetu Nebula',
    signatureTech: 'Castle Lands Megastructures & Hive-Mind Pheromone Networks',
    loreSummary: 'Insectoid hive builders who served the Celestials in raising Alderaan’s spires and Centerpoint.',
  },
  {
    id: 'prec_columi',
    name: 'The Columi Ascendancy',
    epoch: '100,000+ BBY',
    homeRegion: 'Columus (Mid Rim)',
    signatureTech: 'Hyper-Cognitive Calculation Engines & Gravity Scanners',
    loreSummary: 'Hyper-intelligent early interstellar explorers who surveyed Coruscant millennia before the Republic.',
  },
  {
    id: 'prec_sharu',
    name: 'The Sharu Architects',
    epoch: '100,000+ BBY',
    homeRegion: 'Rafa System',
    signatureTech: 'Life-Crystals & Plastic Pyramids',
    loreSummary: 'Ancient masters who hid their own intellect inside crystalline pyramids to escape Celestial wrath.',
  },
  {
    id: 'prec_taung',
    name: 'The Ancient Taung (First Mandalorians)',
    epoch: '25,000 – 7,000 BBY',
    homeRegion: 'Coruscant (Notron) -> Mandalore',
    signatureTech: 'Mythosaur Beskar Forging & Crusader War Droids',
    loreSummary: 'Warrior founders of Mandalorian culture driven from ancient Coruscant by the Battalions of Zhell.',
  },
  {
    id: 'prec_sith_purebloods',
    name: 'The Old Sith Kingdom of Korriban',
    epoch: '27,700 – 5,000 BBY',
    homeRegion: 'Korriban & Ziost',
    signatureTech: 'Sith Alchemy, Thought Bombs, Crystal Holocrons',
    loreSummary: 'Force-attuned species conquered by the Hundred-Year Darkness exiles to birth the original Sith Lords.',
  },
];

export const GALACTIC_RELICS_BANK: GalacticRelicTemplate[] = [
  {
    id: 'relic_heart_guardian',
    name: 'Heart of the Guardian Kyber',
    siteName: 'Sunken Shrine of the First Watchman',
    defaultPlanet: 'Ossus',
    originCivilization: 'Order of Dai Bendu',
    traditionTag: 'Jedi / Kyber Lore',
    canonSource: 'Legends',
    passiveSummary: '+6% Directive Odds · +1,800 cr/yr Archival Endowment',
    triumphName: 'Resonance of the Guardian',
    triumphSummary: 'Boosts Galactic Stability +12%, Intellect +4, Force/Morale +6',
    annualStipend: 1800,
    directiveOddsBonus: 6,
    triumphEffect: 'stability_force',
    stageTexts: [
      'Survey droids unearth bronze Dai Bendu relief panels pulsing with bronze-gold kyber harmonics beneath ruined Ossus aqueducts.',
      'Your expedition decodes the harmonic lock protecting the inner reliquary, bypassing millennia-old kinetic stasis wards.',
      'The Heart of the Guardian is recovered intact—its radiant bronze lattice amplifying strategic clarity across your command!',
    ],
    codexBody:
      'Long thought lost since the Great Sith War, the Heart of the Guardian is a legendary bronze-gold kyber crystal revered by ancient Jedi weapon-masters for sharpening focus and harmonizing allied command networks.',
    keyFigures: ['Odan-Urr', 'Revan', 'Exar Kun'],
  },
  {
    id: 'relic_rakatan_starmap',
    name: 'Rakatan Star Map Fragment',
    siteName: 'Obsidian Spire of the Infinite Predor',
    defaultPlanet: 'Dantooine',
    originCivilization: 'The Rakatan Infinite Empire',
    traditionTag: 'Precursor Astrogation',
    canonSource: 'Canon & Legends',
    passiveSummary: '+5% Directive Odds · +2,200 cr/yr Hyperlane Royalties',
    triumphName: 'Chart Forgotten Hyperlanes',
    triumphSummary: 'Flips a Rival World to your faction & surges Hegemony +12%',
    annualStipend: 2200,
    directiveOddsBonus: 5,
    triumphEffect: 'hegemony_annex',
    stageTexts: [
      'Deep-core seismic scans expose a sunken Rakatan obsidian obelisk humming with dormant Force-driven astrogation vectors.',
      'Expedition slicers interface with the ancient holographic projector, illuminating forgotten bypass routes past enemy blockades.',
      'The Star Map Fragment is extracted—unlocking secret military and commercial shortcuts across the galaxy!',
    ],
    codexBody:
      'Forged by the Rakatan Infinite Empire over 30,000 years ago, Star Maps encoded hyper-routes to the Lehon system and hidden Corellian bypasses—granting any faction that deciphers them unmatched fleet mobility.',
    keyFigures: ['Revan', 'Darth Malak', 'Bastila Shan'],
  },
  {
    id: 'relic_gree_hypergate',
    name: 'Gree Hypergate Telemetry Key',
    siteName: 'Gray Secant Vault of Asation',
    defaultPlanet: 'Corellia',
    originCivilization: 'The Gree Enclave',
    traditionTag: 'Precursor Engineering',
    canonSource: 'Legends',
    passiveSummary: '+5% Directive Odds · +2,600 cr/yr Quantum Freight Dividends',
    triumphName: 'Open Quantum Trade Aperture',
    triumphSummary: 'Generates +14,000 cr treasury windfall & +10% Galactic Stability',
    annualStipend: 2600,
    directiveOddsBonus: 5,
    triumphEffect: 'credits_stability',
    stageTexts: [
      'Anomalous blue-bisector energy signatures lead your engineers to a sealed Gree maintenance conduit orbiting the sector rim.',
      'Your technicians solve the famous Gree color-geometry riddles ("Black Bisector / Blue Tangent"), stabilizing the quantum seal.',
      'You claim the Gree Hypergate Telemetry Key—dramatically accelerating cargo relays and treasury revenues!',
    ],
    codexBody:
      'Built by the Gree Master Operators before the founding of the Republic, Gree hypergate keys bend subspace to connect distant star systems instantaneously.',
    keyFigures: ['Gree Grand Enclave', 'Master Operators'],
  },
  {
    id: 'relic_andeddu_holocron',
    name: 'Holocron of Darth Andeddu',
    siteName: 'Tomb of the Immortal God-King',
    defaultPlanet: 'Korriban',
    originCivilization: 'The Old Sith Kingdom of Korriban',
    traditionTag: 'Sith Holocron Archive',
    canonSource: 'Canon & Legends',
    passiveSummary: '+6% Directive Odds · +2,000 cr/yr Forbidden Lore Value',
    triumphName: 'Unleash Dread Doctrine',
    triumphSummary: 'Slashes Rival Faction Hegemony -18% & grants +5 Combat/Intellect',
    annualStipend: 2000,
    directiveOddsBonus: 6,
    triumphEffect: 'rival_crush',
    stageTexts: [
      'Scouts penetrate the storm-swept catacombs of Prakith and Korriban, uncovering crimson Sith runes warning of the Immortal King.',
      'Your containment team neutralizes the ancient spirit-wards guarding the pyramidal capstone.',
      'The Holocron of Darth Andeddu is secured—its ruthless tactical and psychological treatises terrorizing rival commanders!',
    ],
    codexBody:
      'Darth Andeddu was among the earliest Sith Lords to record secrets of essence preservation and psychological warfare inside a crimson pyramid holocron prized by Darth Bane and Quinlan Vos alike.',
    keyFigures: ['Darth Andeddu', 'Darth Bane', 'Darth Wyyrlok'],
  },
  {
    id: 'relic_darksaber_standard',
    name: 'The Darksaber Command Standard',
    siteName: 'Forgotten Beskar Vault of Sundari',
    defaultPlanet: 'Mandalore',
    originCivilization: 'The Ancient Taung (First Mandalorians)',
    traditionTag: 'Mandalorian Sovereignty',
    canonSource: 'Canon & Legends',
    passiveSummary: '+6% Directive Odds · +2,400 cr/yr Clan Tribute',
    triumphName: 'Rally the Iron Clans',
    triumphSummary: 'Surges Faction Hegemony +15% & Morale +15 across your command',
    annualStipend: 2400,
    directiveOddsBonus: 6,
    triumphEffect: 'hegemony_morale',
    stageTexts: [
      'Mandalorian lore-keepers point your expedition to a collapsed beskar forge hidden beneath Mandalore’s glassed plains.',
      'Overcoming automated Basilisk sentry husks, your vanguard recovers ancient clan banners forged in Tarre Vizsla’s era.',
      'The Darksaber Command Standard is raised—uniting veteran warriors and projecting unmistakable martial authority!',
    ],
    codexBody:
      'Forged in the tradition of Tarre Vizsla—the first Mandalorian inducted into the Jedi Order—the Darksaber standard symbolizes legitimate martial leadership across every clan from Concord Dawn to Krownest.',
    keyFigures: ['Tarre Vizsla', 'Bo-Katan Kryze', 'Pre Vizsla', 'Din Djarin'],
  },
  {
    id: 'relic_centerpoint_core',
    name: 'Celestial Centerpoint Telemetry Core',
    siteName: 'Hollowpoint Drift Station',
    defaultPlanet: 'Corellia',
    originCivilization: 'The Celestials (Architects)',
    traditionTag: 'Celestial Megastructure',
    canonSource: 'Legends',
    passiveSummary: '+7% Directive Odds · +3,200 cr/yr Gravity-Well Patents',
    triumphName: 'Activate Repulsor Deterrence',
    triumphSummary: 'Slashes Crisis Threat -28% & boosts Galactic Stability +14%',
    annualStipend: 3200,
    directiveOddsBonus: 7,
    triumphEffect: 'crisis_slash',
    stageTexts: [
      'Deep-space gravimetric arrays detect an untouched Celestial relay pod drifting near the Corellian Double Worlds.',
      'Engineers translate the hyperspace tractor-beam harmonics used by the Architects to sculpt entire star clusters.',
      'The Centerpoint Telemetry Core comes online—giving your faction an unmatched deterrent against extragalactic crises!',
    ],
    codexBody:
      'Centerpoint Station was an ancient Celestial hyperspace tractor-repulsor capable of moving planets across light-years and halting invading armadas at the edge of the Core.',
    keyFigures: ['The Celestials', 'Anakin Solo', 'Thracken Sal-Solo'],
  },
  {
    id: 'relic_aing_tii_prism',
    name: 'Aing-Tii Flow-Walking Prism',
    siteName: 'Rift Monastery of the Rainbow Force',
    defaultPlanet: 'Tatooine',
    originCivilization: 'The Aing-Tii Monks',
    traditionTag: 'Kathol Rift Mysticism',
    canonSource: 'Legends',
    passiveSummary: '+7% Directive Odds · +2,100 cr/yr Astrogation Charter',
    triumphName: 'Fold-Space Strategic Surge',
    triumphSummary: 'Grants +2 immediate Annual Actions this cycle & +5 Intellect',
    annualStipend: 2100,
    directiveOddsBonus: 7,
    triumphEffect: 'bonus_actions',
    stageTexts: [
      'Navigators returning from the Kathol Rift deliver a prismatic crystal that bends starlight into impossible colors.',
      'Contemplating the prism reveals nonlinear glimpses of incoming tactical windows across the next galactic cycle.',
      'The Aing-Tii Flow-Walking Prism attunes to your office—allowing you to execute rapid multi-front decrees in a single year!',
    ],
    codexBody:
      'Used by the reclusive Aing-Tii Monks to fold space and peer across time’s currents, the Prism grants its bearer extraordinary operational tempo.',
    keyFigures: ['Aing-Tii Monks', 'Jorj Car’das', 'Luke Skywalker'],
  },
  {
    id: 'relic_white_current_codex',
    name: 'Fallanassi White Current Codex',
    siteName: 'Veiled Cloister of Lucazec',
    defaultPlanet: 'Naboo',
    originCivilization: 'Fallanassi Adepts',
    traditionTag: 'White Current Stealth',
    canonSource: 'Legends',
    passiveSummary: '+5% Directive Odds · +1,800 cr/yr Diplomatic Trust',
    triumphName: 'Veil of the White Current',
    triumphSummary: 'Resets Galactic Heat & Scandal Risk to 0% & boosts Charisma +5',
    annualStipend: 1800,
    directiveOddsBonus: 5,
    triumphEffect: 'purge_all_heat',
    stageTexts: [
      'Archivists trace whispers of an invisible cloister hidden in plain sight behind harmonic Force illusions.',
      'Showing humility and restraint, your envoys are permitted to transcribe the Fallanassi doctrines of perceptual mastery.',
      'The White Current Codex is bound into your private archive—allowing you to erase scrutiny and mask entire fleets!',
    ],
    codexBody:
      'The Fallanassi viewed the Force as an ocean of perception called the White Current, capable of concealing entire capital ship armadas from hostile sensors.',
    keyFigures: ['Akanah Norand Goss Pell', 'Wialu'],
  },
  {
    id: 'relic_zeffo_astrium',
    name: 'Zeffo Astrium Vault',
    siteName: 'Tomb of Sage Miktrull',
    defaultPlanet: 'Coruscant',
    originCivilization: 'The Zeffo Civilization',
    traditionTag: 'Canon Precursor Lore',
    canonSource: 'Canon',
    passiveSummary: '+6% Directive Odds · +2,300 cr/yr Research Grants',
    triumphName: 'Unlock the Life Wind',
    triumphSummary: 'Boosts Galactic Stability +12%, Intellect +5, Force/Morale +6',
    annualStipend: 2300,
    directiveOddsBonus: 6,
    triumphEffect: 'stability_force',
    stageTexts: [
      'Explorers uncover a colossal Zeffo wind-chime spire carved with reliefs of the ancient Sage Eilram and Sage Miktrull.',
      'Aligning the sphere-puzzles awakens dormant Tomb Guardians, which your escort neutralizes with precision.',
      'The metallic Zeffo Astrium opens—revealing star-charts of untouched Force nexuses and ancient engineering!',
    ],
    codexBody:
      'Zeffo Astriums were intricate bronze-and-crystal keys used by the ancient Zeffo sages to seal sacred vaults on Bogano and Zeffo against the corrupting pull of the Dark Side.',
    keyFigures: ['Eno Cordova', 'Cal Kestis', 'Sage Eilram', 'Sage Kujet'],
  },
  {
    id: 'relic_kwa_infinity_matrix',
    name: 'Kwa Infinity Gate Matrix',
    siteName: 'Star Temple of Dathomir',
    defaultPlanet: 'Dathomir',
    originCivilization: 'The Kwa Star-Builders',
    traditionTag: 'Precursor Teleportation',
    canonSource: 'Legends',
    passiveSummary: '+6% Directive Odds · +2,800 cr/yr Gate Transit Monopoly',
    triumphName: 'Project Star-Temple Vanguard',
    triumphSummary: 'Instantly flips a Rival Planet & boosts Faction Hegemony +12%',
    annualStipend: 2800,
    directiveOddsBonus: 6,
    triumphEffect: 'hegemony_annex',
    stageTexts: [
      'Beneath Dathomir’s crimson mists, your survey team locates a stepped Star Temple guarded by ancient Whuffa legends.',
      'Decoding the Kwa glyph-locks prevents the Infinity Wave self-destruct protocol from firing.',
      'The Infinity Gate Matrix is calibrated—enabling instantaneous strategic projection onto contested worlds!',
    ],
    codexBody:
      'Built by the Kwa over 100,000 years ago, the Star Temples housed Infinity Gates capable of transporting armies across the galaxy or unleashing planet-rending energy waves.',
    keyFigures: ['A’nang', 'Quinlan Vos'],
  },
  {
    id: 'relic_starlight_core',
    name: 'Starlight Beacon Master Relay',
    siteName: 'Drifting Spire of the Great Works',
    defaultPlanet: 'Mon Cala',
    originCivilization: 'High Republic Architects',
    traditionTag: 'High Republic Canon',
    canonSource: 'Canon',
    passiveSummary: '+6% Directive Odds · +2,600 cr/yr Hypercomm Royalties',
    triumphName: 'Broadcast the Galactic Beacon',
    triumphSummary: 'Raises Standing +8 with ALL Factions & Galactic Stability +16%',
    annualStipend: 2600,
    directiveOddsBonus: 6,
    triumphEffect: 'all_faction_accord',
    stageTexts: [
      'Deep-space salvage teams recover a pristine kyber-relay core engineered during Chancellor Lina Soh’s Great Works.',
      'Your engineers synchronize the relay with Outer Rim nav-buoys, cutting dark-zone communication lag to zero.',
      'The Starlight Beacon Master Relay illuminates the HoloNet—uniting distant sectors in diplomatic harmony!',
    ],
    codexBody:
      'Constructed as the crown jewel of the High Republic’s expansion into the Outer Rim, Starlight Beacon served as a shining lighthouse for travelers, healers, and Jedi peacekeepers.',
    keyFigures: ['Chancellor Lina Soh', 'Avar Kriss', 'Stellan Gios'],
  },
  {
    id: 'relic_thrawn_cipher',
    name: 'Chiss-Anaxes Strategic Cipher Archive',
    siteName: 'Hidden Listening Outpost of Nirauan',
    defaultPlanet: 'Kuat',
    originCivilization: 'Chiss Ascendancy & Anaxes War College',
    traditionTag: 'Grand Strategy Lore',
    canonSource: 'Canon & Legends',
    passiveSummary: '+7% Directive Odds · +2,500 cr/yr Strategic Consultancy',
    triumphName: 'Execute Marg Sabl Grand Pincer',
    triumphSummary: 'Boosts Hegemony +14% & slashes Crisis Threat -18%',
    annualStipend: 2500,
    directiveOddsBonus: 7,
    triumphEffect: 'crisis_slash',
    stageTexts: [
      'Intelligence intercepts lead your flagship to an abandoned Hand of Thrawn data-vault carved into Nirauan’s cliffs.',
      'Cryptographers unlock thousands of tactical dossiers analyzing the art, psychology, and fleet doctrines of every galactic species.',
      'The Chiss-Anaxes Cipher Archive is integrated into your war room—giving your command unmatched foresight!',
    ],
    codexBody:
      'Combining Chiss Unknown Regions cartography with Anaxes War College fleet simulations, the Archive represents the apex of galactic military-strategic analysis.',
    keyFigures: ['Grand Admiral Thrawn', 'Admiral Ar’alani', 'Gilad Pellaeon'],
  },
];

export const HISTORIC_PRECEDENTS_BANK: HistoricPrecedentLore[] = [
  {
    id: 'prec_ruusan',
    name: 'The Ruusan Reformation',
    category: 'treaty',
    eraNote: '1,000 BBY',
    summary: 'Demilitarized the Republic and reorganized the galaxy into 1,024 Senate sectors after the New Sith Wars.',
  },
  {
    id: 'prec_treaty_coruscant',
    name: 'The Treaty of Coruscant',
    category: 'treaty',
    eraNote: '3,653 BBY',
    summary: 'Ended the Great Galactic War following the Sacking of Coruscant, partitioning the galaxy into a tense Cold War.',
  },
  {
    id: 'prec_bastion_accords',
    name: 'The Pellaeon–Gavrisom (Bastion) Accords',
    category: 'treaty',
    eraNote: '19 ABY',
    summary: 'Historic peace treaty formally ending the Galactic Civil War between the New Republic and the Imperial Remnant.',
  },
  {
    id: 'prec_vontor',
    name: 'The Treaty of Vontor',
    category: 'treaty',
    eraNote: '25,100 BBY',
    summary: 'Bound the Nikto, Klatooinian, and Vodran worlds in perpetual service to the Hutt Kajidics.',
  },
  {
    id: 'prec_corellian_treaty',
    name: 'The Corellian Treaty',
    category: 'treaty',
    eraNote: '2 BBY',
    summary: 'United the Alderaanian, Chandrilan, and Corellian resistance cells into the Alliance to Restore the Republic.',
  },
  {
    id: 'prec_galactic_concordance',
    name: 'The Galactic Concordance',
    category: 'treaty',
    eraNote: '5 ABY',
    summary: 'Post-Jakku armistice imposing strict demilitarization and war reparations on the defeated Galactic Empire.',
  },
  {
    id: 'prec_star_forge',
    name: 'The Rakatan Star Forge',
    category: 'superweapon',
    eraNote: '30,000 – 3,956 BBY',
    summary: 'A solar-draining Dark Side automated shipyard capable of printing limitless dreadnought armadas.',
  },
  {
    id: 'prec_sun_crusher',
    name: 'The Sun Crusher & Maw Installation',
    category: 'superweapon',
    eraNote: '11 ABY',
    summary: 'Quantum-armored resonance torpedo craft designed to trigger supernovas in entire star systems.',
  },
  {
    id: 'prec_world_devastators',
    name: 'World Devastators of Mon Cala',
    category: 'superweapon',
    eraNote: '10 ABY',
    summary: 'Self-upgrading molecular furnaces that consumed planetary crusts to fabricate automated TIE Droid legions.',
  },
  {
    id: 'prec_thought_bomb',
    name: 'Lord Kaan’s Thought Bomb',
    category: 'superweapon',
    eraNote: '1,000 BBY',
    summary: 'Forbidden Sith ritual annihilating every Force-sensitive soul on Ruusan and birthing Darth Bane’s Rule of Two.',
  },
  {
    id: 'prec_tarkin_doctrine',
    name: 'The Tarkin Doctrine (Rule Through Fear)',
    category: 'doctrine',
    eraNote: '18 BBY',
    summary: 'Elevated monumental terror weapons and oversector Moff autonomy over conventional fleet agility.',
  },
  {
    id: 'prec_thrawn_defender',
    name: 'Thrawn’s TIE Defender & Interdictor Doctrine',
    category: 'doctrine',
    eraNote: '2 BBY – 9 ABY',
    summary: 'Prioritized shielded elite starfighters, gravity-well interdiction, and cultural intelligence over superweapons.',
  },
  {
    id: 'prec_alsakan',
    name: 'The Seventeen Alsakan Conflicts',
    category: 'conflict',
    eraNote: '17,000 – 3,017 BBY',
    summary: 'Millennia-long political and naval rivalry between Coruscant and Alsakan for dominance over the Perlemian Trade Route.',
  },
  {
    id: 'prec_pius_dea',
    name: 'The Pius Dea Crusades',
    category: 'conflict',
    eraNote: '11,987 – 10,966 BBY',
    summary: 'A millennium of zealot cathedral-ship crusades ended only when the Jedi and Alsakani united in the Seventh Battle of Alsakan.',
  },
  {
    id: 'prec_stark_war',
    name: 'The Stark Hyperspace War',
    category: 'conflict',
    eraNote: '44 BBY',
    summary: 'Bacta-cartel proxy war along the Rimma Trade Route that exposed the Republic’s military unpreparedness.',
  },
  {
    id: 'prec_caamas_crisis',
    name: 'The Caamas Document Crisis',
    category: 'conflict',
    eraNote: '19 ABY',
    summary: 'Leaked Bothan complicity in the orbital devastation of Caamas nearly tore the New Republic apart in civil war.',
  },
];

export const RIVAL_FIRST_NAMES = [
  'Vaelor',
  'Malgus',
  'Krennic',
  'Solaar',
  'Draven',
  'Zsinj',
  'Trench',
  'Veyra',
  'Kaelen',
  'Orlov',
  'Dromund',
  'Xizor',
  'Rax',
  'Sloane',
  'Cylo',
  'Nihilus',
];

export const RIVAL_SURNAMES = [
  'Voss',
  'Tarkin-Vane',
  'Korr',
  'Dooku-Rei',
  'Isard',
  'Huxton',
  'Terrik',
  'Vornskr',
  'Calriss',
  'Daala',
  'Vanto-Krell',
  'Djo',
  'Vizsla',
  'Desilijic',
  'Pryde',
  'Malak',
];

export const RIVAL_DOCTRINES = [
  'Tarkin Oversector Iron-Fist Doctrine',
  'Kajidic Hyperlane Extortion Network',
  'Shadow-Cabinet Slicer Sabotage',
  'Sith Alchemical Vanguard Tactics',
  'Nihil Path-Engine Ambush Warfare',
  'Banking Clan Sovereign Debt Foreclosure',
  'Mandalorian Neo-Crusader Shock Drops',
  'Chiss Predictive Pincer Strategy',
];
