import type { CareerAuthorityTrack } from '../types';

interface DivergenceTemplate {
  id: string;
  eraIds: string[];
  factions: string[];
  tracks?: CareerAuthorityTrack[];
  name: string;
  shortName: string;
  loreTradition: string;
  crisisVector: string;
  wartimeIntensity: 'peacetime_golden_age' | 'cold_war_standoff' | 'total_galactic_war';
  salaryMultiplier: number;
  livingCostModifier: number;
  summaryTemplate: string;
  sovereignJobTitle: string;
  sovereignRankLabel: string;
  codexTitle: string;
  codexBodyTemplate: string;
  keyFigures: string[];
}

export const CANON_LEGENDS_DIVERGENCE_MATRICES: DivergenceTemplate[] = [
  {
    id: 'div_lr_reformed_republic',
    eraIds: ['late_republic'],
    factions: ['galactic_republic'],
    name: 'The Reformed Constitutional Republic',
    shortName: 'Reformed Republic',
    loreTradition: 'Canon & Legends Synthesis — Pre-Geonosis Anti-Corruption & Anti-Sith Reformation',
    crisisVector: 'Shadow Trade Federation Armada & Count Dooku’s Rogue Dark Acolytes',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.4,
    livingCostModifier: 0.9,
    summaryTemplate:
      'By dismantling Trade Federation monopolies, auditing Kaminoan black budgets, and unmasking Darth Sidious before the Geonosis crisis, {name} ({title}) averted the Clone Wars entirely and ushered in the Reformed Constitutional Republic.',
    sovereignJobTitle: 'Supreme Constitutional Chancellor of the Republic',
    sovereignRankLabel: 'Tier XV · Supreme Constitutional Chancellor',
    codexTitle: 'The Geonosis Prevention & Constitutional Revival',
    codexBodyTemplate:
      'Acting before the Separatist Crisis spiraled into galactic war, {name} broke the mega-corporation voting blocs in the Galactic Senate, exposed the secret droid foundries of Geonosis, and saved billions of lives from the Clone Wars.',
    keyFigures: ['Finis Valorum', 'Padmé Amidala', 'Bail Organa', 'Qui-Gon Jinn', 'Mon Mothma'],
  },
  {
    id: 'div_cw_sovereign_republic',
    eraIds: ['late_republic', 'clone_wars'],
    factions: ['galactic_republic'],
    name: 'The Ruusan Sovereign Republic',
    shortName: 'Sovereign Republic',
    loreTradition: 'Canon & Legends Synthesis — Ruusan Reformation & Prevention of Order 66',
    crisisVector: 'Remnant Sith Shadow Cabal & Separatist Holdouts in the Outer Rim',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.35,
    livingCostModifier: 0.92,
    summaryTemplate:
      'By exposing Darth Sidious and deactivating the Kaminoan Order 66 bio-chips before the Siege of Coruscant, {name} ({title}) preserved the Galactic Republic, dismantled the Separatist Droid Directorate, and inaugurated the Second Ruusan Golden Age.',
    sovereignJobTitle: 'Supreme Arch-Chancellor of the Sovereign Republic',
    sovereignRankLabel: 'Tier XV · Arch-Chancellor & Protector of the Senate',
    codexTitle: 'The Unbroken Republic & Fall of Sidious',
    codexBodyTemplate:
      'In an alternate turning point of the Clone Wars, {name} marshaled loyal Republic fleets and Senate intelligence to expose the Sith conspiracy inside 500 Republica. With the inhibitor chip directive purged and the Techno Union nationalized, the Galactic Empire never rose.',
    keyFigures: ['Bail Organa', 'Mon Mothma', 'Admiral Yularen', 'Commander Rex', 'Padmé Amidala'],
  },
  {
    id: 'div_cw_jedi_concordat',
    eraIds: ['late_republic', 'clone_wars'],
    factions: ['jedi_order'],
    name: 'The Illuminated Jedi Concordat',
    shortName: 'Jedi Concordat',
    loreTradition: 'Canon & Legends Synthesis — High Council Regency & Tythonian Revival',
    crisisVector: 'Abeloth Maw Distortion & Korriban Dark Acolyte Schism',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.3,
    livingCostModifier: 0.9,
    summaryTemplate:
      'Guided by {name} ({title}), the Jedi High Council uncovered the Dark Lord of the Sith on Coruscant, purged the clone bio-chip protocol alongside loyal Clone Commanders, and established a balanced Jedi-Senate Concordat bridging Coruscant, Tython, and Ossus.',
    sovereignJobTitle: 'Supreme Grand Master of the Galactic Concordat',
    sovereignRankLabel: 'Tier XV · Grand Master of the Living Force',
    codexTitle: 'The Jedi Regency & Purification of Coruscant',
    codexBodyTemplate:
      'Rather than falling to Order 66, the Jedi Order under {name} acted decisively when the Force darkened over the Senate District. The Temple stood unbroken, and a new generation of Jedi Watchmen restored peace from the Core to the Outer Rim.',
    keyFigures: ['Mace Windu', 'Yoda', 'Anakin Skywalker', 'Ahsoka Tano', 'Obi-Wan Kenobi'],
  },
  {
    id: 'div_cw_confederate_commonwealth',
    eraIds: ['clone_wars'],
    factions: ['cis_separatists'],
    name: 'The Confederate Rim Commonwealth',
    shortName: 'CIS Commonwealth',
    loreTradition: 'Canon & Legends Synthesis — Separatist Parliament Triumph over Coruscant',
    crisisVector: 'Core Worlds Loyalist Insurgency & Techno Union AI Singularity',
    wartimeIntensity: 'cold_war_standoff',
    salaryMultiplier: 1.4,
    livingCostModifier: 0.95,
    summaryTemplate:
      'Spearheaded by {name} ({title}), Confederate armadas shattered the Coruscant Home Fleet along the Shawken Spur and severed Darth Sidious’s strings over Raxus. The Core signed the Treaty of Raxus Secundus, birthing a decentralized Confederacy of Sovereign Star Systems.',
    sovereignJobTitle: 'Supreme Head of State of the Confederate Commonwealth',
    sovereignRankLabel: 'Tier XV · Confederate Sovereign & Supreme Strategist',
    codexTitle: 'Triumph of Raxus & The Decentralized Galaxy',
    codexBodyTemplate:
      'When {name} uncovered the secret Mustafar shutdown relays and fortified Raxus Parliament with cortosis-armored dreadnoughts, the Confederacy of Independent Systems broke Core World hegemony forever.',
    keyFigures: ['Mina Bonteri', 'Admiral Trench', 'General Kalani', 'Avi Singh', 'Wat Tambor'],
  },
  {
    id: 'div_mandalorian_imperium',
    eraIds: ['mandalorian_wars', 'old_republic', 'late_republic', 'clone_wars', 'reign_of_empire', 'new_republic'],
    factions: ['mandalorians'],
    name: 'The Mandalorian Neo-Crusader Imperium',
    shortName: 'Mandalorian Imperium',
    loreTradition: 'Canon & Legends Synthesis — Supercommando Codex & Neo-Crusader Hegemony',
    crisisVector: 'Mass Shadow Anomaly & Corellian Dreadnought Coalition',
    wartimeIntensity: 'total_galactic_war',
    salaryMultiplier: 1.42,
    livingCostModifier: 1.0,
    summaryTemplate:
      'Under the Darksaber and beskar standard of {name} ({title}), the united clans of Mandalore, Concord Dawn, and Krownest forged an unstoppable Neo-Crusader armada—forcing both Core politicians and Force orders to bow to the Resol’nare.',
    sovereignJobTitle: "Mand'alor the Supreme Conqueror",
    sovereignRankLabel: "Tier XV · Sole Ruler of the Mandalorian Imperium",
    codexTitle: "The Beskar Ascendancy & Triumph of Mand'alor",
    codexBodyTemplate:
      'Uniting traditional Supercommandos, Death Watch veterans, and foundling legions across the Hydian Way, {name} restored the glory of Mandalore the Ultimate and Jaster Mereel on a galactic scale.',
    keyFigures: ['Canderous Ordo', 'Bo-Katan Kryze', 'Jaster Mereel', 'Fenn Shysa', 'Tarre Vizsla'],
  },
  {
    id: 'div_imp_thrawn_ascendancy',
    eraIds: ['reign_of_empire', 'age_of_rebellion', 'new_republic'],
    factions: ['galactic_empire'],
    tracks: ['military', 'political', 'corporate_science'],
    name: 'The Chiss-Imperial Strategic Ascendancy',
    shortName: 'Imperial Ascendancy',
    loreTradition: 'Legends & Canon Synthesis — Grand Admiral Thrawn’s Armada & Empire of the Hand',
    crisisVector: 'Yuuzhan Vong Scout Praetorite & Grysk Hegemony Invasion',
    wartimeIntensity: 'cold_war_standoff',
    salaryMultiplier: 1.45,
    livingCostModifier: 0.96,
    summaryTemplate:
      'Rejecting wasteful planet-killer superweapons in favor of TIE Defender wings, Interdictor task forces, and Chiss Ascendancy alliances, {name} ({title}) reformed the Galactic Empire into an undefeated strategic bulwark guarding the galaxy against extragalactic invaders.',
    sovereignJobTitle: 'Supreme Commander & Grand Regent of the Imperial Ascendancy',
    sovereignRankLabel: 'Tier XV · Supreme Warlord of the Empire of the Hand',
    codexTitle: 'The Thrawn-Pellaeon Reformation & Empire of the Hand',
    codexBodyTemplate:
      'By redirecting Death Star resources into mobile Star Destroyer battle groups and reinstating pragmatic meritocracy across the Imperial Navy, {name} crushed the insurgency and allied with Nirauan and Csilla.',
    keyFigures: ['Grand Admiral Thrawn', 'Gilad Pellaeon', 'Ar’alani', 'Baron Soontir Fel', 'Voss Parck'],
  },
  {
    id: 'div_sith_eternal_dominate',
    eraIds: ['old_republic', 'reign_of_empire', 'age_of_rebellion', 'rise_of_first_order'],
    factions: ['sith_empire', 'galactic_empire', 'first_order'],
    tracks: ['force'],
    name: 'The Reconstituted Sith Imperium',
    shortName: 'Sith Imperium',
    loreTradition: 'Legends & Canon Synthesis — Dark Council of Dromund Kaas, Byss & Korriban',
    crisisVector: 'Star Forge Dark Vergence & Secret Jedi Underground Covenant',
    wartimeIntensity: 'total_galactic_war',
    salaryMultiplier: 1.48,
    livingCostModifier: 1.05,
    summaryTemplate:
      'Ascending above rival Sith Lords in a decisive Kaggath, {name} ({title}) abolished the Rule of Two in favor of a sovereign Dark Council spanning Coruscant, Dromund Kaas, and Byss—ushering in an open Sith Magocracy.',
    sovereignJobTitle: 'Immortal Sith Emperor & Dark Council Sovereign',
    sovereignRankLabel: 'Tier XV · Dark Lord of the Sith Imperium',
    codexTitle: 'The Open Sith Magocracy & Citadel of Byss',
    codexBodyTemplate:
      'Drawing upon ancient holocrons of Naga Sadow, Revan, and Darth Marr, {name} forged a disciplined Sith Empire where Force-sensitive legions and alchemy-forged dreadnoughts rule the Core.',
    keyFigures: ['Darth Marr', 'Lana Beniko', 'Darth Jadus', 'Exar Kun', 'Marka Ragnos'],
  },
  {
    id: 'div_rebel_galactic_alliance',
    eraIds: ['reign_of_empire', 'age_of_rebellion', 'new_republic', 'rise_of_first_order', 'new_jedi_order'],
    factions: ['rebel_alliance', 'new_republic', 'resistance'],
    name: 'The Galactic Federation of Free Alliances (GFFA)',
    shortName: 'Galactic Alliance',
    loreTradition: 'Legends & Canon Synthesis — Galactic Alliance Triumvirate & Bastion Accords',
    crisisVector: 'Yuuzhan Vong Worldship Fleet & Centerpoint Station Crisis',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.38,
    livingCostModifier: 0.9,
    summaryTemplate:
      'Through the decisive leadership of {name} ({title}), the Alliance liberated Coruscant, averted demilitarization, and forged the Galactic Federation of Free Alliances—uniting the New Republic Defense Fleet, Reborn Jedi Order, and Imperial Remnant signatories under the Bastion Accords.',
    sovereignJobTitle: 'Supreme Chief of State & Triumvir of the Galactic Alliance',
    sovereignRankLabel: 'Tier XV · Chief of State of the GFFA',
    codexTitle: 'The Bastion Accords & Birth of the Galactic Alliance',
    codexBodyTemplate:
      'Avoiding the fatal complacency that led to the Hosnian Cataclysm in another timeline, {name} maintained a vigilant five-fleet Galactic Alliance Defense Force capable of repelling both First Order warlords and extragalactic armadas.',
    keyFigures: ['Leia Organa', 'Admiral Ackbar', 'Wedge Antilles', 'Luke Skywalker', 'Garm Bel Iblis'],
  },
  {
    id: 'div_underworld_shadow_consortium',
    eraIds: [
      'old_republic',
      'high_republic',
      'late_republic',
      'clone_wars',
      'reign_of_empire',
      'age_of_rebellion',
      'new_republic',
      'rise_of_first_order',
    ],
    factions: ['hutt_cartel', 'crimson_dawn', 'pyke_syndicate', 'bounty_hunters_guild'],
    name: 'The Nar Shaddaa Shadow Corporatocracy',
    shortName: 'Shadow Consortium',
    loreTradition: 'Canon & Legends Synthesis — Hutt Kajidics, Crimson Dawn & Zann Consortium',
    crisisVector: 'Banking Clan Hostile Takeover & Droid Gotra Uprising',
    wartimeIntensity: 'cold_war_standoff',
    salaryMultiplier: 1.5,
    livingCostModifier: 0.98,
    summaryTemplate:
      'By uniting the Hutt Grand Council, Crimson Dawn, the Pyke Syndicate, and the Bounty Hunters’ Guild into a single sovereign cartel, {name} ({title}) bought out the galaxy’s sovereign war debt and turned every major hyperlane from Kessel to Coruscant into a toll road.',
    sovereignJobTitle: 'Supreme Archon of the Shadow Consortium',
    sovereignRankLabel: 'Tier XV · Grand Sovereign of the Five Syndicates',
    codexTitle: 'The Golden Hutt-Crimson Concordat of Nar Shaddaa',
    codexBodyTemplate:
      'When warring galactic governments bankrupted their treasuries, {name} foreclosed on entire sector fleets, crowning Nar Shaddaa as the true financial capital of the galaxy.',
    keyFigures: ['Qi’ra', 'Jabba Desilijic Tiure', 'Tyber Zann', 'Prince Xizor', 'Greef Karga'],
  },
  {
    id: 'div_jedaii_balance_hegemony',
    eraIds: ['dawn_of_jedi', 'high_republic', 'late_republic', 'new_jedi_order'],
    factions: ['jedi_order', 'galactic_republic', 'independent_civilian'],
    name: "The Tythonian Je'daii Balance Hegemony",
    shortName: "Je'daii Hegemony",
    loreTradition: "Legends & Canon Synthesis — Ashla & Bogan Balance of Tython and Starlight",
    crisisVector: 'Rakatan Infinite Empire Star Forge & Nameless Planet X Awakening',
    wartimeIntensity: 'peacetime_golden_age',
    salaryMultiplier: 1.36,
    livingCostModifier: 0.9,
    summaryTemplate:
      'Under the stewardship of {name} ({title}), the twin moons Ashla and Bogan inspired a galaxy-wide order of balanced Force-wielders and hyperspace pathfinders—reverse-engineering Rakatan hyperdrives while banishing dogmatic schisms.',
    sovereignJobTitle: "Grand Temple Master of the Je'daii Hegemony",
    sovereignRankLabel: 'Tier XV · Sovereign Keeper of Ashla & Bogan',
    codexTitle: 'The Twin Moons Accord & Starlight Renaissance',
    codexBodyTemplate:
      'Bridging ancient Tythonian wisdom with High Republic hyperspace beacons, {name} prevented the Force Wars and forged an era of unmatched exploration into the Unknown Regions.',
    keyFigures: ['ketu', 'Avar Kriss', 'Stellan Gios', 'Daegen Lok', 'Rey Skywalker'],
  },
];
