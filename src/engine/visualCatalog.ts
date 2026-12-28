export type PlanetBiomeKey = 'core' | 'desert' | 'ice' | 'forest' | 'volcanic' | 'unknown';

export type FactionCrestKey =
  | 'galactic_republic'
  | 'jedi_order'
  | 'sith_empire'
  | 'cis_separatists'
  | 'galactic_empire'
  | 'rebel_alliance'
  | 'new_republic'
  | 'first_order'
  | 'resistance'
  | 'mandalorians'
  | 'hutt_cartel'
  | 'crimson_dawn'
  | 'pyke_syndicate'
  | 'bounty_hunters_guild'
  | 'independent_civilian'
  | 'chiss_ascendancy'
  | 'black_sun'
  | 'corporate_sector_authority'
  | 'eternal_alliance';

export type RankPlaqueStyle =
  | 'imperial'
  | 'first_order'
  | 'chiss'
  | 'separatist'
  | 'republic'
  | 'rebel'
  | 'mandalorian'
  | 'jedi'
  | 'sith'
  | 'syndicate'
  | 'civilian';

export type RankTileTone = 'blue' | 'red' | 'amber' | 'cyan' | 'emerald' | 'silver';

export type MedalShapeKey = 'star' | 'chevron' | 'hexagon' | 'shield' | 'wings' | 'laurel';

export type ShipHullClassKey =
  | 'starfighter'
  | 'interceptor'
  | 'freighter'
  | 'gunship'
  | 'yacht'
  | 'corvette'
  | 'capital'
  | 'repulsor';

export type CommodityGlyphKey =
  | 'coaxium_hyperfuel'
  | 'bacta_vials'
  | 'tibanna_gas'
  | 'beskar_ingots'
  | 'kyber_shards'
  | 'ryll_spice'
  | 'doonium_plates'
  | 'aurodium_bullion'
  | 'generic_cargo';

export type GearIconKey =
  | 'weapon_bay'
  | 'shield_bay'
  | 'blaster'
  | 'lightsaber'
  | 'armor'
  | 'cybernetic'
  | 'relic'
  | 'estate'
  | 'vehicle'
  | 'droid'
  | 'gear';

export type CompanionPortraitKey =
  | 'astromech'
  | 'assassin_droid'
  | 'clone_trooper'
  | 'twilek_slicer'
  | 'mandalorian_armorer'
  | 'force_exile'
  | 'smuggler'
  | 'officer'
  | 'protocol_droid';

export type PetPortraitKey =
  | 'feline'
  | 'avian'
  | 'droid'
  | 'reptilian'
  | 'mammal'
  | 'burrower'
  | 'reptavian';

export interface PlanetBiomeMeta {
  key: PlanetBiomeKey;
  label: string;
  accentHex: string;
  glowTop: string;
  glowBottom: string;
  fallbackGradient: string;
}

export interface FactionCrestSpec {
  crestKey: FactionCrestKey;
  accentHex: string;
  secondaryHex: string;
  label: string;
}

export interface RankPlaqueSpec {
  style: RankPlaqueStyle;
  tier: number;
  rows: RankTileTone[][];
  codeCylinders: 0 | 1 | 2;
  accentHex: string;
  borderHex: string;
  insigniaLabel: string;
}

export interface MedalRibbonSpec {
  shape: MedalShapeKey;
  primaryHex: string;
  secondaryHex: string;
  stripeHex: string;
  accentHex: string;
}

export interface ShipHardpointNode {
  x: number;
  y: number;
  label: string;
}

export interface ShipBlueprintProfile {
  hullKey: ShipHullClassKey;
  label: string;
  accentHex: string;
  hardpoints: ShipHardpointNode[];
  shieldRx: number;
  shieldRy: number;
  engineNodes: Array<{ x: number; y: number }>;
}

export interface CommodityGlyphSpec {
  key: CommodityGlyphKey;
  accentHex: string;
  secondaryHex: string;
  shortCode: string;
}

export interface GearIconSpec {
  key: GearIconKey;
  accentHex: string;
  secondaryHex: string;
}

export interface CompanionPortraitSpec {
  key: CompanionPortraitKey;
  accentHex: string;
  secondaryHex: string;
  archetypeTag: string;
}

export interface PetPortraitSpec {
  key: PetPortraitKey;
  accentHex: string;
  secondaryHex: string;
  speciesTag: string;
}

export const DESERT_WORLD_IDS = new Set([
  'tatooine',
  'jakku',
  'geonosis',
  'ryloth',
  'jedha',
  'cantonica',
  'crait',
  'pasaana',
  'arvala_7',
  'utapau',
  'rattatak',
  'hypori',
  'mapuzo',
  'ambria',
  'dathomir_dunes',
  'korriban',
]);

export const ICE_WORLD_IDS = new Set([
  'hoth',
  'ilum',
  'csilla',
  'mygeeto',
  'kamino',
  'mon_cala',
  'manaan',
  'arkania',
  'pantora',
  'krownest',
  'ojom',
  'narkina_5',
  'ahch_to',
  'kef_bir',
  'champala',
  'obroa_skai',
  'aquaris',
  'kaller',
  'zeffo',
  'alderaan_peaks',
  'kijimi',
]);

export const FOREST_WORLD_IDS = new Set([
  'endor',
  'kashyyyk',
  'dagobah',
  'naboo',
  'yavin_4',
  'tython',
  'dantooine',
  'onderon',
  'felucia',
  'takodana',
  'odessen',
  'lothal',
  'thyferra',
  'ithor',
  'bimmisaari',
  'ossus',
  'aldhani',
  'bogano',
  'tanalorr',
  'wayland',
  'raxus',
  'serenno',
  'lira_san',
  'cerea',
  'taanab',
  'thustra',
  'rishi',
  'bakura',
  'zonama_sekot',
  'rakata_prime',
  'alderaan',
  'umbara',
  'dathomir',
  'nal_hutta',
  'mimban',
]);

export const VOLCANIC_WORLD_IDS = new Set([
  'mustafar',
  'malachor',
  'exegol',
  'sullust',
  'nevarro',
  'prakith',
  'nkllon',
  'vjun',
  'lahmu',
  'florrum',
]);

export const PLANET_BIOME_META: Record<PlanetBiomeKey, PlanetBiomeMeta> = {
  core: {
    key: 'core',
    label: 'Core Ecumenopolis',
    accentHex: '#60A5FA',
    glowTop: 'rgba(66, 133, 212, 0.16)',
    glowBottom: 'rgba(224, 164, 62, 0.12)',
    fallbackGradient:
      'radial-gradient(circle at 72% 24%, rgba(96,165,250,0.34), transparent 58%), linear-gradient(135deg, #101E33 0%, #111826 55%, #090D14 100%)',
  },
  desert: {
    key: 'desert',
    label: 'Dune Frontier',
    accentHex: '#E8A849',
    glowTop: 'rgba(218, 138, 62, 0.16)',
    glowBottom: 'rgba(138, 72, 34, 0.12)',
    fallbackGradient:
      'radial-gradient(circle at 68% 26%, rgba(232,168,73,0.38), transparent 56%), linear-gradient(135deg, #2B1A0D 0%, #181318 55%, #0B0F16 100%)',
  },
  ice: {
    key: 'ice',
    label: 'Glacial & Oceanic Expanse',
    accentHex: '#56CCF2',
    glowTop: 'rgba(86, 204, 242, 0.16)',
    glowBottom: 'rgba(38, 92, 146, 0.12)',
    fallbackGradient:
      'radial-gradient(circle at 65% 24%, rgba(86,204,242,0.36), transparent 56%), linear-gradient(135deg, #0D2033 0%, #101A28 55%, #090E16 100%)',
  },
  forest: {
    key: 'forest',
    label: 'Verdant Wilds',
    accentHex: '#4EBA87',
    glowTop: 'rgba(58, 168, 122, 0.15)',
    glowBottom: 'rgba(34, 96, 84, 0.12)',
    fallbackGradient:
      'radial-gradient(circle at 64% 28%, rgba(78,186,135,0.34), transparent 56%), linear-gradient(135deg, #0E241C 0%, #111B20 55%, #090E14 100%)',
  },
  volcanic: {
    key: 'volcanic',
    label: 'Obsidian Ashworld',
    accentHex: '#F06464',
    glowTop: 'rgba(214, 78, 72, 0.16)',
    glowBottom: 'rgba(196, 102, 42, 0.12)',
    fallbackGradient:
      'radial-gradient(circle at 70% 24%, rgba(240,100,100,0.38), transparent 56%), linear-gradient(135deg, #2C1014 0%, #191017 55%, #0B0D14 100%)',
  },
  unknown: {
    key: 'unknown',
    label: 'Unknown Regions',
    accentHex: '#8B9CF8',
    glowTop: 'rgba(116, 98, 224, 0.15)',
    glowBottom: 'rgba(56, 164, 218, 0.12)',
    fallbackGradient:
      'radial-gradient(circle at 66% 24%, rgba(139,156,248,0.34), transparent 56%), linear-gradient(135deg, #161632 0%, #111524 55%, #090D14 100%)',
  },
};

export function resolvePlanetBiomeKey(
  planetId?: string | null,
  region?: string | null,
  biomeHint?: string | null
): PlanetBiomeKey {
  const id = (planetId ?? '').toLowerCase().trim();
  if (VOLCANIC_WORLD_IDS.has(id)) return 'volcanic';
  if (ICE_WORLD_IDS.has(id)) return 'ice';
  if (DESERT_WORLD_IDS.has(id)) return 'desert';
  if (FOREST_WORLD_IDS.has(id)) return 'forest';

  const hint = `${biomeHint ?? ''} ${region ?? ''}`.toLowerCase();
  if (/(volcan|lava|ash|obsidian)/i.test(hint)) return 'volcanic';
  if (/(ice|glaci|snow|ocean|water|aquat|storm)/i.test(hint)) return 'ice';
  if (/(desert|dune|arid|sand|canyon|mesa)/i.test(hint)) return 'desert';
  if (/(forest|jungle|verdant|grass|meadow|canopy|wood|temperate|swamp|wetland)/i.test(hint)) return 'forest';
  if (/(unknown|wild space|uncharted|nebula)/i.test(hint)) return 'unknown';

  return 'core';
}

const FACTION_CREST_MAP: Record<FactionCrestKey, FactionCrestSpec> = {
  galactic_republic: {
    crestKey: 'galactic_republic',
    accentHex: '#E0A43E',
    secondaryHex: '#60A5FA',
    label: 'Galactic Republic',
  },
  jedi_order: {
    crestKey: 'jedi_order',
    accentHex: '#56CCF2',
    secondaryHex: '#E2E8F0',
    label: 'Jedi Order',
  },
  sith_empire: {
    crestKey: 'sith_empire',
    accentHex: '#F05252',
    secondaryHex: '#FB923C',
    label: 'Sith Empire',
  },
  cis_separatists: {
    crestKey: 'cis_separatists',
    accentHex: '#60A5FA',
    secondaryHex: '#94A3B8',
    label: 'Confederacy of Independent Systems',
  },
  galactic_empire: {
    crestKey: 'galactic_empire',
    accentHex: '#CBD5E1',
    secondaryHex: '#EF4444',
    label: 'Galactic Empire',
  },
  rebel_alliance: {
    crestKey: 'rebel_alliance',
    accentHex: '#F59E0B',
    secondaryHex: '#EF4444',
    label: 'Alliance to Restore the Republic',
  },
  new_republic: {
    crestKey: 'new_republic',
    accentHex: '#38BDF8',
    secondaryHex: '#E0A43E',
    label: 'New Republic',
  },
  first_order: {
    crestKey: 'first_order',
    accentHex: '#F43F5E',
    secondaryHex: '#CBD5E1',
    label: 'First Order',
  },
  resistance: {
    crestKey: 'resistance',
    accentHex: '#FB923C',
    secondaryHex: '#FDE68A',
    label: 'Resistance',
  },
  mandalorians: {
    crestKey: 'mandalorians',
    accentHex: '#E6AD47',
    secondaryHex: '#94A3B8',
    label: 'Mandalorian Clans',
  },
  hutt_cartel: {
    crestKey: 'hutt_cartel',
    accentHex: '#A3E635',
    secondaryHex: '#E0A43E',
    label: 'Hutt Cartel',
  },
  crimson_dawn: {
    crestKey: 'crimson_dawn',
    accentHex: '#E11D48',
    secondaryHex: '#F59E0B',
    label: 'Crimson Dawn',
  },
  pyke_syndicate: {
    crestKey: 'pyke_syndicate',
    accentHex: '#C084FC',
    secondaryHex: '#94A3B8',
    label: 'Pyke Syndicate',
  },
  bounty_hunters_guild: {
    crestKey: 'bounty_hunters_guild',
    accentHex: '#F59E0B',
    secondaryHex: '#94A3B8',
    label: 'Bounty Hunters Guild',
  },
  independent_civilian: {
    crestKey: 'independent_civilian',
    accentHex: '#4EBA87',
    secondaryHex: '#94A3B8',
    label: 'Independent Citizen',
  },
  chiss_ascendancy: {
    crestKey: 'chiss_ascendancy',
    accentHex: '#38BDF8',
    secondaryHex: '#F43F5E',
    label: 'Chiss Ascendancy',
  },
  black_sun: {
    crestKey: 'black_sun',
    accentHex: '#F59E0B',
    secondaryHex: '#DC2626',
    label: 'Black Sun',
  },
  corporate_sector_authority: {
    crestKey: 'corporate_sector_authority',
    accentHex: '#34D399',
    secondaryHex: '#60A5FA',
    label: 'Corporate Sector Authority',
  },
  eternal_alliance: {
    crestKey: 'eternal_alliance',
    accentHex: '#FBBF24',
    secondaryHex: '#38BDF8',
    label: 'Eternal Alliance',
  },
};

export function resolveFactionCrestSpec(
  factionId?: string | null,
  factionName?: string | null
): FactionCrestSpec {
  const normalizedId = (factionId ?? '').toLowerCase().trim() as FactionCrestKey;
  if (normalizedId in FACTION_CREST_MAP) {
    return FACTION_CREST_MAP[normalizedId];
  }

  const combined = `${factionId ?? ''} ${factionName ?? ''}`.toLowerCase();
  if (combined.includes('jedi')) return FACTION_CREST_MAP.jedi_order;
  if (combined.includes('sith') || combined.includes('final order')) return FACTION_CREST_MAP.sith_empire;
  if (combined.includes('first_order') || combined.includes('first order')) return FACTION_CREST_MAP.first_order;
  if (combined.includes('empire') || combined.includes('imperial')) return FACTION_CREST_MAP.galactic_empire;
  if (combined.includes('new_republic') || combined.includes('new republic')) return FACTION_CREST_MAP.new_republic;
  if (combined.includes('rebel') || combined.includes('alliance to restore')) return FACTION_CREST_MAP.rebel_alliance;
  if (combined.includes('resistance')) return FACTION_CREST_MAP.resistance;
  if (combined.includes('separatist') || combined.includes('cis')) return FACTION_CREST_MAP.cis_separatists;
  if (combined.includes('republic')) return FACTION_CREST_MAP.galactic_republic;
  if (combined.includes('mandalor')) return FACTION_CREST_MAP.mandalorians;
  if (combined.includes('hutt')) return FACTION_CREST_MAP.hutt_cartel;
  if (combined.includes('crimson')) return FACTION_CREST_MAP.crimson_dawn;
  if (combined.includes('pyke')) return FACTION_CREST_MAP.pyke_syndicate;
  if (combined.includes('bounty')) return FACTION_CREST_MAP.bounty_hunters_guild;
  if (combined.includes('chiss')) return FACTION_CREST_MAP.chiss_ascendancy;
  if (combined.includes('black_sun') || combined.includes('black sun')) return FACTION_CREST_MAP.black_sun;
  if (combined.includes('corporate') || combined.includes('csa')) return FACTION_CREST_MAP.corporate_sector_authority;
  if (combined.includes('eternal') || combined.includes('zakuul')) return FACTION_CREST_MAP.eternal_alliance;

  return FACTION_CREST_MAP.independent_civilian;
}

export function resolveRankPlaqueSpec(params: {
  rankTier?: number;
  factionId?: string | null;
  jobCategory?: string | null;
  department?: string | null;
  forceRequired?: boolean;
}): RankPlaqueSpec {
  const tier = Math.max(1, Math.min(20, Math.round(params.rankTier ?? 1)));
  const combined = `${params.factionId ?? ''} ${params.jobCategory ?? ''} ${params.department ?? ''}`.toLowerCase();

  let style: RankPlaqueStyle = 'civilian';
  if (combined.includes('sith')) style = 'sith';
  else if (combined.includes('jedi') || params.forceRequired) style = 'jedi';
  else if (combined.includes('first_order')||combined.includes('first order')) style='first_order';
  else if(combined.includes('chiss')) style='chiss';
  else if(combined.includes('cis')||combined.includes('separatist')) style='separatist';
  else if(combined.includes('empire')) style='imperial';
  else if (combined.includes('mandalor')) style = 'mandalorian';
  else if (combined.includes('rebel') || combined.includes('resistance')) style = 'rebel';
  else if (combined.includes('republic') || combined.includes('cis') || combined.includes('eternal')) style = 'republic';
  else if (combined.includes('hutt') || combined.includes('crimson') || combined.includes('pyke') || combined.includes('bounty') || combined.includes('black_sun') || combined.includes('underworld')) {
    style = 'syndicate';
  }

  const paletteByStyle: Record<
    RankPlaqueStyle,
    { primary: RankTileTone; secondary: RankTileTone; accentHex: string; borderHex: string; label: string }
  > = {
    imperial: { primary: 'red', secondary: 'blue', accentHex: '#94C5F8', borderHex: '#94A3B8', label: 'IMPERIAL-INSPIRED GAME TIER' },
    first_order:{primary:'silver',secondary:'red',accentHex:'#D0D6DE',borderHex:'#9EA8B4',label:'FIRST ORDER GAME TIER'},
    chiss:{primary:'silver',secondary:'blue',accentHex:'#A7CBF0',borderHex:'#7196B7',label:'ASCENDANCY GAME TIER'},
    separatist:{primary:'blue',secondary:'silver',accentHex:'#9BBFDC',borderHex:'#587B9A',label:'SEPARATIST GAME TIER'},
    republic: { primary: 'blue', secondary: 'amber', accentHex: '#E0A43E', borderHex: '#60A5FA', label: 'REPUBLIC GAME COMMISSION' },
    rebel: { primary: 'amber', secondary: 'red', accentHex: '#F59E0B', borderHex: '#F59E0B', label: 'ALLIANCE GAME TIER' },
    mandalorian: { primary: 'amber', secondary: 'silver', accentHex: '#E6AD47', borderHex: '#D97742', label: 'CLAN HONOR SIGIL' },
    jedi: { primary: 'cyan', secondary: 'amber', accentHex: '#56CCF2', borderHex: '#38BDF8', label: 'ORDER RANK CIPHER' },
    sith: { primary: 'red', secondary: 'amber', accentHex: '#F05252', borderHex: '#DC2626', label: 'DARK ORDER SIGIL' },
    syndicate: { primary: 'amber', secondary: 'emerald', accentHex: '#E89B42', borderHex: '#A3E635', label: 'SYNDICATE STANDING' },
    civilian: { primary: 'emerald', secondary: 'blue', accentHex: '#4EBA87', borderHex: '#64748B', label: 'GUILD CREDENTIAL' },
  };

  const cfg = paletteByStyle[style];

  // 1-row plaque for Tiers 1-8 (2 to 6 tiles); 2-row senior/flag plaque for Tiers 9-20 (up to 6x2 tiles)
  const rows: RankTileTone[][] = [];
  if (tier <= 8) {
    const count = Math.max(2, Math.min(6, Math.ceil((tier + 1) * 0.7)));
    const row: RankTileTone[] = [];
    for (let i = 0; i < count; i += 1) {
      row.push(i < Math.ceil(count / 2) ? cfg.primary : cfg.secondary);
    }
    rows.push(row);
  } else {
    const cols = Math.max(3, Math.min(6, Math.ceil((tier - 4) / 2.6)));
    const topRow: RankTileTone[] = [];
    const bottomRow: RankTileTone[] = [];
    for (let i = 0; i < cols; i += 1) {
      topRow.push(tier >= 18 && i === cols - 1 ? 'amber' : cfg.primary);
      bottomRow.push(i < Math.ceil(cols / 2) ? cfg.secondary : tier >= 15 ? 'amber' : cfg.secondary);
    }
    rows.push(topRow, bottomRow);
  }

  const codeCylinders: 0 | 1 | 2 = params.factionId==='galactic_empire' ? (tier >= 14 ? 2 : tier >= 7 ? 1 : 0) : 0;

  return {
    style,
    tier,
    rows,
    codeCylinders,
    accentHex: cfg.accentHex,
    borderHex: cfg.borderHex,
    insigniaLabel: cfg.label,
  };
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const MEDAL_PALETTES: Array<{ primaryHex: string; secondaryHex: string; stripeHex: string; accentHex: string }> = [
  { primaryHex: '#E0A43E', secondaryHex: '#9A6316', stripeHex: '#1D4ED8', accentHex: '#FDE68A' },
  { primaryHex: '#38BDF8', secondaryHex: '#0369A1', stripeHex: '#E0A43E', accentHex: '#BAE6FD' },
  { primaryHex: '#F43F5E', secondaryHex: '#9F1239', stripeHex: '#F59E0B', accentHex: '#FECDD3' },
  { primaryHex: '#4EBA87', secondaryHex: '#0F766E', stripeHex: '#E0A43E', accentHex: '#A7F3D0' },
  { primaryHex: '#C084FC', secondaryHex: '#6B21A8', stripeHex: '#38BDF8', accentHex: '#E9D5FF' },
  { primaryHex: '#CBD5E1', secondaryHex: '#475569', stripeHex: '#EF4444', accentHex: '#F8FAFC' },
];

const MEDAL_SHAPES: MedalShapeKey[] = ['star', 'chevron', 'hexagon', 'shield', 'wings', 'laurel'];

export function resolveMedalRibbonSpec(idOrTitle: string, category?: string): MedalRibbonSpec {
  const key = `${idOrTitle} ${category ?? ''}`.toLowerCase();
  const h = stableHash(key || 'commendation');

  let shape: MedalShapeKey = MEDAL_SHAPES[h % MEDAL_SHAPES.length];
  if (/(valor|hero|star|admiral|grand|supreme|legend)/i.test(key)) shape = 'star';
  else if (/(pilot|wing|fleet|ace|starfighter|sky)/i.test(key)) shape = 'wings';
  else if (/(defense|shield|bastion|guard|siege)/i.test(key)) shape = 'shield';
  else if (/(senate|diplomat|chancellor|peace|laurel|order|force|jedi|master)/i.test(key)) shape = 'laurel';
  else if (/(command|rank|officer|veteran|campaign)/i.test(key)) shape = 'chevron';
  else if (/(guild|trade|tech|engineer|slicer|bounty)/i.test(key)) shape = 'hexagon';

  let palette = MEDAL_PALETTES[h % MEDAL_PALETTES.length];
  if (/(jedi|kyber|force|light)/i.test(key)) palette = MEDAL_PALETTES[1];
  else if (/(sith|blood|war|combat|crimson|assault)/i.test(key)) palette = MEDAL_PALETTES[2];
  else if (/(trade|merchant|guild|civil|explore|medical)/i.test(key)) palette = MEDAL_PALETTES[3];
  else if (/(senate|gold|grand|legend|sovereign|chancellor)/i.test(key)) palette = MEDAL_PALETTES[0];

  return {
    shape,
    ...palette,
  };
}

const SHIP_BLUEPRINT_PROFILES: Record<ShipHullClassKey, ShipBlueprintProfile> = {
  starfighter: {
    hullKey: 'starfighter',
    label: 'Strike Starfighter Schematic',
    accentHex: '#56CCF2',
    hardpoints: [
      { x: 64, y: 36, label: 'PORT WINGTIP CANNON' },
      { x: 64, y: 124, label: 'STBD WINGTIP CANNON' },
      { x: 176, y: 80, label: 'PROTON TORPEDO TUBE' },
    ],
    shieldRx: 112,
    shieldRy: 62,
    engineNodes: [
      { x: 56, y: 62 },
      { x: 56, y: 98 },
    ],
  },
  interceptor: {
    hullKey: 'interceptor',
    label: 'High-Velocity Interceptor Schematic',
    accentHex: '#38BDF8',
    hardpoints: [
      { x: 184, y: 40, label: 'PORT DAGGER LASER' },
      { x: 184, y: 120, label: 'STBD DAGGER LASER' },
      { x: 158, y: 80, label: 'CHIN BLASTER ARRAY' },
    ],
    shieldRx: 108,
    shieldRy: 58,
    engineNodes: [
      { x: 62, y: 70 },
      { x: 62, y: 90 },
    ],
  },
  freighter: {
    hullKey: 'freighter',
    label: 'Corellian-Class Freighter Schematic',
    accentHex: '#E0A43E',
    hardpoints: [
      { x: 150, y: 80, label: 'DORSAL QUAD TURRET' },
      { x: 204, y: 66, label: 'MANDIBLE LAUNCHER' },
      { x: 132, y: 118, label: 'VENTRAL POINT DEFENSE' },
    ],
    shieldRx: 116,
    shieldRy: 66,
    engineNodes: [
      { x: 54, y: 64 },
      { x: 52, y: 80 },
      { x: 54, y: 96 },
    ],
  },
  gunship: {
    hullKey: 'gunship',
    label: 'Armored Patrol Gunship Schematic',
    accentHex: '#F59E0B',
    hardpoints: [
      { x: 188, y: 58, label: 'PORT HEAVY BLASTER' },
      { x: 188, y: 102, label: 'STBD HEAVY BLASTER' },
      { x: 130, y: 80, label: 'SEISMIC / MISSILE BAY' },
    ],
    shieldRx: 114,
    shieldRy: 64,
    engineNodes: [
      { x: 58, y: 56 },
      { x: 58, y: 104 },
    ],
  },
  yacht: {
    hullKey: 'yacht',
    label: 'Diplomatic Star Yacht Schematic',
    accentHex: '#7DD3FC',
    hardpoints: [
      { x: 186, y: 74, label: 'CONCEALED LASER POD' },
      { x: 146, y: 80, label: 'DEFENSIVE ECM ARRAY' },
    ],
    shieldRx: 120,
    shieldRy: 54,
    engineNodes: [
      { x: 50, y: 66 },
      { x: 50, y: 94 },
    ],
  },
  corvette: {
    hullKey: 'corvette',
    label: 'Blockade Runner / Frigate Schematic',
    accentHex: '#4EBA87',
    hardpoints: [
      { x: 162, y: 62, label: 'PORT TURBOLASER BATTERY' },
      { x: 162, y: 98, label: 'STBD TURBOLASER BATTERY' },
      { x: 214, y: 80, label: 'BOW ION BATTERY' },
    ],
    shieldRx: 124,
    shieldRy: 60,
    engineNodes: [
      { x: 46, y: 56 },
      { x: 44, y: 72 },
      { x: 44, y: 88 },
      { x: 46, y: 104 },
    ],
  },
  capital: {
    hullKey: 'capital',
    label: 'Capital Star Cruiser Schematic',
    accentHex: '#F06464',
    hardpoints: [
      { x: 140, y: 52, label: 'PORT HEAVY TURBOLASERS' },
      { x: 140, y: 108, label: 'STBD HEAVY TURBOLASERS' },
      { x: 196, y: 80, label: 'PROW TORPEDO & ION BATTERY' },
    ],
    shieldRx: 128,
    shieldRy: 66,
    engineNodes: [
      { x: 42, y: 54 },
      { x: 40, y: 80 },
      { x: 42, y: 106 },
    ],
  },
  repulsor: {
    hullKey: 'repulsor',
    label: 'Planetary Repulsorcraft Schematic',
    accentHex: '#94A3B8',
    hardpoints: [
      { x: 186, y: 80, label: 'LIGHT REPEATER MOUNT' },
    ],
    shieldRx: 98,
    shieldRy: 50,
    engineNodes: [
      { x: 64, y: 68 },
      { x: 64, y: 92 },
    ],
  },
};

export function resolveShipBlueprintProfile(
  shipClass?: string | null,
  shipName?: string | null
): ShipBlueprintProfile {
  const combined = `${shipClass ?? ''} ${shipName ?? ''}`.toLowerCase();
  if (/(capital|cruiser|destroyer|dreadnought|carrier|star destroyer|venator|mon calamari)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.capital;
  }
  if (/(corvette|frigate|blockade|hammerhead|nebulon)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.corvette;
  }
  if (/(yacht|diplomatic|nubian|luxury|royal)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.yacht;
  }
  if (/(interceptor|stealth|tie|a-wing|eta-2|delta-7|v-wing|clawcraft|n-1)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.interceptor;
  }
  if (/(starfighter|fighter|x-wing|y-wing|b-wing|arc-170|z-95|fang)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.starfighter;
  }
  if (/(gunship|patrol|assault|troop|transport|shuttle|firespray|razor|lambda|laat|u-wing)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.gunship;
  }
  if (/(repulsor|speeder|swoop|podracer|skiff)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.repulsor;
  }
  if (/(freighter|explorer|yt-|vcx|ebon|hawk|mantis|cargo|hauler|ghost)/i.test(combined)) {
    return SHIP_BLUEPRINT_PROFILES.freighter;
  }
  return SHIP_BLUEPRINT_PROFILES.freighter;
}

const COMMODITY_GLYPH_MAP: Record<CommodityGlyphKey, CommodityGlyphSpec> = {
  coaxium_hyperfuel: { key: 'coaxium_hyperfuel', accentHex: '#38BDF8', secondaryHex: '#F59E0B', shortCode: 'CXM' },
  bacta_vials: { key: 'bacta_vials', accentHex: '#2DD4BF', secondaryHex: '#38BDF8', shortCode: 'BCT' },
  tibanna_gas: { key: 'tibanna_gas', accentHex: '#FB923C', secondaryHex: '#F43F5E', shortCode: 'TBN' },
  beskar_ingots: { key: 'beskar_ingots', accentHex: '#CBD5E1', secondaryHex: '#E6AD47', shortCode: 'BSK' },
  kyber_shards: { key: 'kyber_shards', accentHex: '#7DD3FC', secondaryHex: '#C084FC', shortCode: 'KYB' },
  ryll_spice: { key: 'ryll_spice', accentHex: '#F43F5E', secondaryHex: '#FBBF24', shortCode: 'RYL' },
  doonium_plates: { key: 'doonium_plates', accentHex: '#94A3B8', secondaryHex: '#60A5FA', shortCode: 'DNM' },
  aurodium_bullion: { key: 'aurodium_bullion', accentHex: '#FBBF24', secondaryHex: '#E0A43E', shortCode: 'AUR' },
  generic_cargo: { key: 'generic_cargo', accentHex: '#E0A43E', secondaryHex: '#94A3B8', shortCode: 'CRG' },
};

export function resolveCommodityGlyphSpec(commodityId?: string | null): CommodityGlyphSpec {
  const id = (commodityId ?? '').toLowerCase().trim() as CommodityGlyphKey;
  if (id in COMMODITY_GLYPH_MAP) {
    return COMMODITY_GLYPH_MAP[id];
  }
  if (id.includes('coaxium') || id.includes('fuel')) return COMMODITY_GLYPH_MAP.coaxium_hyperfuel;
  if (id.includes('bacta') || id.includes('med')) return COMMODITY_GLYPH_MAP.bacta_vials;
  if (id.includes('tibanna') || id.includes('gas')) return COMMODITY_GLYPH_MAP.tibanna_gas;
  if (id.includes('beskar')) return COMMODITY_GLYPH_MAP.beskar_ingots;
  if (id.includes('kyber') || id.includes('crystal')) return COMMODITY_GLYPH_MAP.kyber_shards;
  if (id.includes('spice') || id.includes('ryll')) return COMMODITY_GLYPH_MAP.ryll_spice;
  if (id.includes('doonium') || id.includes('durasteel') || id.includes('alloy')) return COMMODITY_GLYPH_MAP.doonium_plates;
  if (id.includes('aurodium') || id.includes('gold') || id.includes('bullion')) return COMMODITY_GLYPH_MAP.aurodium_bullion;
  return COMMODITY_GLYPH_MAP.generic_cargo;
}

export function resolveGearIconSpec(item: {
  id?: string | null;
  name?: string | null;
  category?: string | null;
  slot?: string | null;
}): GearIconSpec {
  const combined = `${item.id ?? ''} ${item.name ?? ''} ${item.category ?? ''} ${item.slot ?? ''}`.toLowerCase();
  if (combined.includes('weapon_bay') || combined.includes('turbolaser') || combined.includes('laser cannon') || combined.includes('torpedo')) {
    return { key: 'weapon_bay', accentHex: '#F43F5E', secondaryHex: '#F59E0B' };
  }
  if (combined.includes('shield_bay') || combined.includes('deflector') || combined.includes('shield generator')) {
    return { key: 'shield_bay', accentHex: '#38BDF8', secondaryHex: '#56CCF2' };
  }
  if (combined.includes('lightsaber') || combined.includes('saber') || combined.includes('kyber') || combined.includes('darksaber')) {
    return { key: 'lightsaber', accentHex: '#56CCF2', secondaryHex: '#E0A43E' };
  }
  if (combined.includes('blaster') || combined.includes('rifle') || combined.includes('carbine') || combined.includes('pistol') || combined.includes('vibro') || combined.includes('weapon')) {
    return { key: 'blaster', accentHex: '#FB923C', secondaryHex: '#94A3B8' };
  }
  if (combined.includes('armor') || combined.includes('beskar') || combined.includes('helmet') || combined.includes('robe') || combined.includes('plate') || combined.includes('flightsuit')) {
    return { key: 'armor', accentHex: '#E6AD47', secondaryHex: '#94A3B8' };
  }
  if (combined.includes('cyber') || combined.includes('implant') || combined.includes('bionic') || combined.includes('prosthetic') || combined.includes('neural')) {
    return { key: 'cybernetic', accentHex: '#2DD4BF', secondaryHex: '#38BDF8' };
  }
  if (combined.includes('holocron') || combined.includes('relic') || combined.includes('artifact') || combined.includes('talisman') || combined.includes('amulet')) {
    return { key: 'relic', accentHex: '#C084FC', secondaryHex: '#38BDF8' };
  }
  if (combined.includes('estate') || combined.includes('penthouse') || combined.includes('villa') || combined.includes('cantina') || combined.includes('stronghold') || combined.includes('homestead') || combined.includes('housing') || combined.includes('apartment')) {
    return { key: 'estate', accentHex: '#4EBA87', secondaryHex: '#E0A43E' };
  }
  if (combined.includes('droid') || combined.includes('astromech') || combined.includes('protocol')) {
    return { key: 'droid', accentHex: '#60A5FA', secondaryHex: '#E0A43E' };
  }
  if (combined.includes('speeder') || combined.includes('vehicle') || combined.includes('swoop') || combined.includes('ship') || combined.includes('transport')) {
    return { key: 'vehicle', accentHex: '#94A3B8', secondaryHex: '#56CCF2' };
  }
  return { key: 'gear', accentHex: '#E0A43E', secondaryHex: '#94A3B8' };
}

export function resolveCompanionPortraitSpec(companion: {
  id?: string | null;
  name?: string | null;
  role?: string | null;
  species?: string | null;
}): CompanionPortraitSpec {
  const combined = `${companion.id ?? ''} ${companion.name ?? ''} ${companion.role ?? ''} ${companion.species ?? ''}`.toLowerCase();

  if (combined.includes('r7') || combined.includes('r2') || combined.includes('astromech') || combined.includes('bb-')) {
    return { key: 'astromech', accentHex: '#56CCF2', secondaryHex: '#E0A43E', archetypeTag: 'ASTROMECH' };
  }
  if (combined.includes('hk') || combined.includes('assassin') || combined.includes('ig-') || combined.includes('kx')) {
    return { key: 'assassin_droid', accentHex: '#F43F5E', secondaryHex: '#E6AD47', archetypeTag: 'COMBAT DROID' };
  }
  if (combined.includes('protocol') || combined.includes('c-3po') || combined.includes('droid')) {
    return { key: 'protocol_droid', accentHex: '#FBBF24', secondaryHex: '#94A3B8', archetypeTag: 'DROID UNIT' };
  }
  if (combined.includes('clone') || combined.includes('trooper') || combined.includes('arc') || combined.includes('commando')) {
    return { key: 'clone_trooper', accentHex: '#60A5FA', secondaryHex: '#CBD5E1', archetypeTag: 'VETERAN TROOPER' };
  }
  if (combined.includes('twi') || combined.includes('slicer') || combined.includes('hacker') || combined.includes('intel')) {
    return { key: 'twilek_slicer', accentHex: '#2DD4BF', secondaryHex: '#C084FC', archetypeTag: 'SHADOW SLICER' };
  }
  if (combined.includes('mando') || combined.includes('armorer') || combined.includes('beskar') || combined.includes('bounty')) {
    return { key: 'mandalorian_armorer', accentHex: '#E6AD47', secondaryHex: '#F43F5E', archetypeTag: 'MANDALORIAN' };
  }
  if (combined.includes('force') || combined.includes('jedi') || combined.includes('sith') || combined.includes('mirialan') || combined.includes('exile') || combined.includes('mystic')) {
    return { key: 'force_exile', accentHex: '#7DD3FC', secondaryHex: '#4EBA87', archetypeTag: 'FORCE ADEPT' };
  }
  if (combined.includes('officer') || combined.includes('admiral') || combined.includes('captain') || combined.includes('diplomat') || combined.includes('senator')) {
    return { key: 'officer', accentHex: '#94C5F8', secondaryHex: '#E0A43E', archetypeTag: 'FLEET OFFICER' };
  }
  return { key: 'smuggler', accentHex: '#E0A43E', secondaryHex: '#94A3B8', archetypeTag: 'CREW SPECIALIST' };
}

export function resolvePetPortraitSpec(pet: {
  id?: string | null;
  name?: string | null;
  species?: string | null;
}): PetPortraitSpec {
  const combined = `${pet.id ?? ''} ${pet.name ?? ''} ${pet.species ?? ''}`.toLowerCase();

  if (combined.includes('droid') || combined.includes('bd-') || combined.includes('mouse') || combined.includes('mse') || combined.includes('probe')) {
    return { key: 'droid', accentHex: '#56CCF2', secondaryHex: '#E0A43E', speciesTag: 'COMPANION DROID' };
  }
  if (combined.includes('reptavian') || combined.includes('varactyl') || combined.includes('boga')) {
    return { key: 'reptavian', accentHex: '#4EBA87', secondaryHex: '#F59E0B', speciesTag: 'REPTAVIAN' };
  }
  if (combined.includes('feline') || combined.includes('loth-cat') || combined.includes('loth cat') || combined.includes('nexu') || combined.includes('strill') || combined.includes('cat') || combined.includes('voorpak')) {
    return { key: 'feline', accentHex: '#E6AD47', secondaryHex: '#FB923C', speciesTag: 'FELINE' };
  }
  if (combined.includes('avian') || combined.includes('porg') || combined.includes('convor') || combined.includes('bird') || combined.includes('owl') || combined.includes('hawk')) {
    return { key: 'avian', accentHex: '#7DD3FC', secondaryHex: '#FDE68A', speciesTag: 'AVIAN' };
  }
  if (combined.includes('reptil') || combined.includes('lizard') || combined.includes('kowakian') || combined.includes('bogling') || combined.includes('gorg') || combined.includes('acklay')) {
    return { key: 'reptilian', accentHex: '#A3E635', secondaryHex: '#4EBA87', speciesTag: 'REPTILIAN' };
  }
  if (combined.includes('burrow') || combined.includes('vulptex') || combined.includes('crystal fox') || combined.includes('ferret')) {
    return { key: 'burrower', accentHex: '#BAE6FD', secondaryHex: '#60A5FA', speciesTag: 'BURROWER' };
  }
  return { key: 'mammal', accentHex: '#E0A43E', secondaryHex: '#94A3B8', speciesTag: 'COMPANION' };
}

export type ActivitySceneKey =
  | 'opera_gala'
  | 'podrace_arena'
  | 'holonet_archives'
  | 'military_ops'
  | 'medbay_wellness'
  | 'cantina_gambling'
  | 'underworld_ops'
  | 'force_sanctum'
  | 'dark_sanctum'
  | 'spaceport_hangar'
  | 'ground_assault'
  | 'diplomatic_senate'
  | 'wilderness_frontier'
  | 'homestead_life'
  | 'deep_space_frontier';

export function resolveActivitySceneKey(params: {
  id?: string | null;
  name?: string | null;
  category?: string | null;
  description?: string | null;
}): ActivitySceneKey {
  const combined = `${params.id ?? ''} ${params.name ?? ''} ${params.category ?? ''} ${params.description ?? ''}`.toLowerCase();

  if (/(opera|gala|banquet|holodrama|ballroom|concert|symphony|theater|theatre)/i.test(combined)) {
    return 'opera_gala';
  }
  if (/(podrace|swoop|fathier|racing|race track|boonta|circuit|speeder race|grav-ball|gravball)/i.test(combined)) {
    return 'podrace_arena';
  }
  if (/(archive|library|holonet|university|lecture|tutor|scholarship|symposium|study|vlog|broadcast|holo-vlog|research|holocron study|academy|museum|docent)/i.test(combined)) {
    return 'holonet_archives';
  }
  if (/(bacta|med-bay|medbay|\bspa\b|springs|longevity|infusion|clinic|cybernetic|medical|wellness|heal|massage)/i.test(combined)) {
    return 'medbay_wellness';
  }
  if (/(sith|dark side|dark crucible|alchemy|korriban|exegol|inquisitor|bleed kyber|dathomir|nightsister|crimson blade)/i.test(combined)) {
    return 'dark_sanctum';
  }
  if (/(force|jedi|holocron|meditat|sparring|kata|pilgrimage|temple|kyber|youngling|ancient_tombs|ancient planetary ruins)/i.test(combined)) {
    return 'force_sanctum';
  }
  if (/(unknown regions|nebula|hyperdrive chart|astrogation|deep space|star chart|uncharted|survey expedition)/i.test(combined)) {
    return 'deep_space_frontier';
  }
  if (/(underworld|transponder|forge identity|contraband|fence|bribe|shadow broker|black market|black_market|stim|pit_droid|brawl|smuggl|heat|slicer|launder|serial_scrub|black_mods|bounty_board)/i.test(combined)) {
    return 'underworld_ops';
  }
  if (/(family|homestead|dinner|garden|arboretum|conservatory|pet|childhood|youth|play|park|festival|picnic|home|retreat|courtyard|mentor visit|romance|date)/i.test(combined)) {
    return 'homestead_life';
  }
  if (/(cantina|sabacc|pazaak|dejarik|hintaro|lottery|ale|tavern|gambl|wager|high-roller|meal|food crawl|delicacies|jizz|swap meet)/i.test(combined)) {
    return 'cantina_gambling';
  }
  if (/(war effort|combat sim|blaster|armory|firing range|marksmanship|teras kasi|martial|escort|tactical|patrol|fleet|military|garrison|sector watch)/i.test(combined)) {
    return 'military_ops';
  }
  if (/(shipyard|hangar|starship|hull|scrap-droid|scrapyard|droid|workshop|dock|observation deck|speeder-bike)/i.test(combined)) {
    return 'spaceport_hangar';
  }
  if (/(wilderness|survival|trek|badlands|forest|expedition|frontier)/i.test(combined)) {
    return 'wilderness_frontier';
  }
  if (/(refugee|senate|charity|patronage|social|diplom|council|civic|treaty|trade_exchange|commendation|guild mixer)/i.test(combined)) {
    return 'diplomatic_senate';
  }
  return 'spaceport_hangar';
}

export function resolveOperationSceneKey(params: {
  id?: string | null;
  title?: string | null;
  loreTag?: string | null;
  riskTier?: string | null;
  theater?: 'space' | 'ground' | null;
}): ActivitySceneKey {
  if (params.theater === 'ground') return 'ground_assault';
  if (params.theater === 'space') return 'military_ops';

  const combined = `${params.id ?? ''} ${params.title ?? ''} ${params.loreTag ?? ''}`.toLowerCase();
  if (/(opera|gala|ballroom|concert)/i.test(combined)) {
    return 'opera_gala';
  }
  if (/(summit|treaty|senate|diplomat|embassy|lobby|patron|charter|council|civic)/i.test(combined)) {
    return 'diplomatic_senate';
  }
  if (/(sith|dark side|inquisitor|korriban|exegol|alchemy|purge)/i.test(combined)) {
    return 'dark_sanctum';
  }
  if (/(jedi|force|holocron|kyber|temple|nexus|light side|youngling)/i.test(combined)) {
    return 'force_sanctum';
  }
  if (/(syndicate|smuggl|spice|heist|shadow|black market|slicer|cartel|underworld|assassin|extort|contraband|bounty)/i.test(combined)) {
    return 'underworld_ops';
  }
  if (/(ground|siege|infantry|trooper|beachhead|assault|garrison|platoon|trenches|drop)/i.test(combined)) {
    return 'ground_assault';
  }
  if (/(unknown regions|nebula|uncharted|hyperspace scout|survey)/i.test(combined)) {
    return 'deep_space_frontier';
  }
  if (/(archive|intel|research|audit|academy|holonet|decode|science|medical|clinic)/i.test(combined)) {
    return 'holonet_archives';
  }
  if (/(podrace|swoop|race|cantina|sabacc|casino|venue)/i.test(combined)) {
    return 'cantina_gambling';
  }
  if (/(fleet|naval|cruiser|dreadnought|blockade|starfighter|convoy|escort|command|patrol|tactical|ops)/i.test(combined)) {
    return 'military_ops';
  }
  return params.riskTier === 'high_stakes' ? 'military_ops' : 'spaceport_hangar';
}

