import type { RngFn } from './enginePrimitives';
import type { CharacterGender, CharacterOriginId, GameCatalog } from './types';
import { getActiveFactionsForEra } from './catalogIndex';
import { startingServiceFaction } from './serviceObligations';
import { ALL_ORIGIN_IDS } from './origins';

export type ForceSensitivityMode = 'random' | 'yes' | 'no';

export type NameGenerationStyle =
  | 'species_era'
  | 'curated'
  | 'synthesized'
  | 'callsign';

export interface NameGeneratorOptions {
  speciesId?: string;
  factionId?: string;
  eraId?: string;
  gender?: CharacterGender;
  style?: NameGenerationStyle;
  surnameOverride?: string;
}

export interface CharacterCreatorSetup {
  eraId: string;
  startingYear: number;
  name: string;
  gender: CharacterGender;
  speciesId: string;
  factionId: string;
  forceMode: ForceSensitivityMode;
  originId: CharacterOriginId;
}

/**
 * 168 curated Star Wars given names spanning Old Republic, High Republic,
 * Clone Wars, Reign of the Empire, Rebellion, New Republic, Mandalorian, and Outer Rim lore.
 */
export const RANDOM_FIRST_NAMES = [
  'Kaelen', 'Talia', 'Renn', 'Jaro', 'Sora', 'Varek', 'Nadia', 'Corran', 'Lyra', 'Dax',
  'Maren', 'Bram', 'Cal', 'Ahsoka', 'Cassian', 'Sabine', 'Ezra', 'Orson', 'Merrin', 'Zayne',
  'Bastila', 'Canderous', 'Kira', 'Torian', 'Avar', 'Elzar', 'Iden', 'Wedge', 'Revan', 'Satele',
  'Theron', 'Lana', 'Arcann', 'Vaylin', 'Senya', 'Koth', 'Jolee', 'Juhani', 'Carth', 'Mission',
  'Zaalbar', 'Atton', 'Visas', 'Mira', 'Brianna', 'Mical', 'Bao-Dur', 'Meetra', 'Nomi', 'Ulic',
  'Cay', 'Exar', 'Zannah', 'Bane', 'Tenebrous', 'Venamis', 'Stellan', 'Bell', 'Loden', 'Keeve',
  'Vernestra', 'Imri', 'Reath', 'Cohmac', 'Orla', 'Kantam', 'Affie', 'Leox', 'Marchion', 'Lourna',
  'Porter', 'Burryaga', 'Dagan', 'Santari', 'Bode', 'Cere', 'Eno', 'Greez', 'Trilla', 'Taron',
  'Quinlan', 'Asajj', 'Barriss', 'Luminara', 'Aayla', 'Kit', 'Plo', 'Shaak', 'Adi', 'Depa',
  'Caleb', 'Hera', 'Garazeb', 'Kanan', 'Rex', 'Fives', 'Echo', 'Hunter', 'Tech', 'Crosshair',
  'Wrecker', 'Omega', 'Gregor', 'Wolffe', 'Cody', 'Bly', 'Ponds', 'Fordo', 'Sev', 'Boss',
  'Fixer', 'Scorch', 'Boba', 'Jango', 'Din', 'Bo-Katan', 'Paz', 'Armorer', 'Fennec', 'Cad',
  'Embo', 'Aurra', 'Bossk', 'Dengar', 'Zuckuss', 'Dash', 'Kyle', 'Jan', 'Mara', 'Talon',
  'Jaina', 'Jacen', 'Anakin', 'Tahiri', 'Lowbacca', 'Tenel', 'Zekk', 'Jagged', 'Ganner', 'Kyp',
  'Kam', 'Tionne', 'Cilghal', 'Saba', 'Borsk', 'Garm', 'Mon', 'Bail', 'Breha', 'Winter',
  'Tycho', 'Wes', 'Hobbie', 'Gavin', 'Poe', 'Zorii', 'Jannah', 'Snap', 'Tallie', 'Kaydel',
  'Enfys', 'Qi’ra', 'Tobias', 'Val', 'Lando', 'Lobot', 'Sana', 'Aphra', 'Beilert', 'Ciena',
  'Thane', 'Rae', 'Sinjir', 'Norra', 'Temmin', 'Jas', 'Jom', 'Eli', 'Ar’alani', 'Thalias',
  'Che’ri', 'Vah’nya', 'Ferus', 'Siri', 'Garen', 'Bant', 'Serra', 'Dass', 'K’Kruhk', 'Zao',
  'Cade', 'Deliah', 'Jariah', 'Marasiah', 'Antares', 'Shado', 'Wolf', 'Roan',
] as const;

/**
 * 168 curated Star Wars family, clan, house, and dynasty surnames.
 */
export const RANDOM_LAST_NAMES = [
  'Vey', 'Ordo', 'Sol', 'Dorn', 'Vos', 'Kestrel', 'Nall', 'Tal', 'Rendar', 'Lind',
  'Kryze', 'Halcyon', 'Carrick', 'Shan', 'Wren', 'Bridger', 'Andor', 'Versio', 'Antilles', 'Kriss',
  'Mann', 'Kestis', 'Syndulla', 'Fett', 'Valorum', 'Tarkin', 'Sunrider', 'Qel-Droma', 'Kun', 'Bindo',
  'Onasi', 'Vao', 'Rand', 'Marr', 'Surik', 'Beniko', 'Vortena', 'Tirall', 'Zettifar', 'Greatstorm',
  'Trennis', 'Rwoh', 'Cantos', 'Silas', 'Vitus', 'Jareni', 'Ro', 'Dee', 'Engle', 'Gera',
  'Khri', 'Akuna', 'Junda', 'Cordova', 'Dritus', 'Suduri', 'Malicos', 'Ventress', 'Offee', 'Unduli',
  'Secura', 'Fisto', 'Koon', 'Ti', 'Gallia', 'Billaba', 'Dume', 'Orrelios', 'Jarrus', 'Vizsla',
  'Saxon', 'Rook', 'Eldar', 'Skirata', 'Bralor', 'Mereel', 'Awaud', 'Keldau', 'Farr', 'Shand',
  'Bane', 'Sing', 'Katarn', 'Ors', 'Jade', 'Karrde', 'Solo', 'Fel', 'Rhysode', 'Durron',
  'Solusar', 'Sebatyne', 'Fey’lya', 'Bel Iblis', 'Mothma', 'Organa', 'Celchu', 'Janson', 'Klivian', 'Darklighter',
  'Dameron', 'Bliss', 'Wexley', 'Lintra', 'Connix', 'Nest', 'Beckett', 'Calrissian', 'Starros', 'Valance',
  'Ree', 'Kyrell', 'Sloane', 'Rath_Velus', 'Emari', 'Barell', 'Vanto', 'Nuruodo', 'Sabosen', 'Astov',
  'Mitth', 'Irizi', 'Csapla', 'Chaf', 'Olin', 'Tachi', 'Muln', 'Eerin', 'Keto', 'Jennir',
  'Skywalker', 'Blue', 'Syn', 'Draco', 'Vao-Fel', 'Krayt', 'Nadd', 'Ragnos', 'Sadow', 'Kressh',
  'Hord', 'Muur', 'Dreypa', 'Pall', 'Malgus', 'Baras', 'Jadus', 'Thanaton', 'Zash', 'Nox',
  'Wrath', 'Kallig', 'Piett', 'Veers', 'Tagge', 'Motti', 'Krennic', 'Gideon', 'Pellaeon', 'Daala',
  'Isard', 'Thrawn', 'Hux', 'Pryde', 'Phasma', 'Kanata', 'Xizor', 'Durga',
] as const;

export const STAR_WARS_CALLSIGNS = [
  'Nova', 'Wraith', 'Vanguard', 'Rogue', 'Red-Five', 'Gold-Leader', 'Fulcrum', 'Beskar',
  'Kyber', 'Phantom', 'Sabacc', 'Kessel', 'Corona', 'Banshee', 'Ion', 'Stardust',
  'Valkyrie', 'Nebula', 'Eclipse', 'Talon', 'Razor', 'Outrider', 'Suncrusher', 'Mynock',
  'Gundark', 'Krayt', 'Mythosaur', 'Starhawk', 'Hammerhead', 'Rancor', 'Viper', 'Spectre',
  'Ghost', 'Cobalt', 'Obsidian', 'Hyperion', 'Corellia', 'Mandalore', 'Tython', 'Korriban',
] as const;

interface SpeciesNameProfile {
  firstNames: readonly string[];
  lastNames: readonly string[];
  firstPrefixes: readonly string[];
  firstMiddles: readonly string[];
  firstSuffixes: readonly string[];
  lastPrefixes: readonly string[];
  lastSuffixes: readonly string[];
  useApostrophe?: boolean;
}

export const SPECIES_NAME_PROFILES: Record<string, SpeciesNameProfile> = {
  human: {
    firstNames: [
      'Kaelen', 'Corran', 'Cassian', 'Iden', 'Wedge', 'Carth', 'Atton', 'Zayne', 'Stellan', 'Elzar',
      'Avar', 'Cal', 'Kyle', 'Mara', 'Jaina', 'Jacen', 'Jagged', 'Ciena', 'Thane', 'Eli',
      'Bram', 'Maren', 'Talia', 'Varek', 'Nadia', 'Orson', 'Kira', 'Torian', 'Theron', 'Lana',
    ],
    lastNames: [
      'Vey', 'Halcyon', 'Andor', 'Versio', 'Antilles', 'Onasi', 'Rand', 'Carrick', 'Gios', 'Mann',
      'Kriss', 'Kestis', 'Katarn', 'Jade', 'Solo', 'Fel', 'Ree', 'Kyrell', 'Vanto', 'Rendar',
      'Shan', 'Sunrider', 'Qel-Droma', 'Valorum', 'Tarkin', 'Kestrel', 'Sol', 'Dorn',
    ],
    firstPrefixes: ['Kae', 'Cor', 'Var', 'Tal', 'Mar', 'Cass', 'Bren', 'Tor', 'Elz', 'Stel', 'Dar', 'Sor', 'Jal', 'Rov'],
    firstMiddles: ['', 'a', 'e', 'i', 'o', 'en', 'ar', 'el'],
    firstSuffixes: ['len', 'ran', 'ek', 'ia', 'en', 'on', 'is', 'an', 'or', 'yn', 'as', 'in'],
    lastPrefixes: ['Vey', 'Hal', 'Kar', 'Val', 'Ant', 'Sol', 'Kest', 'Ren', 'Dor', 'Sun', 'Star', 'Vors'],
    lastSuffixes: ['cyon', 'rick', 'illes', 'dar', 'orum', 'trel', 'ros', 'lon', 'vane', 'gard', 'horn', 'mark'],
  },
  twilek: {
    firstNames: [
      'Hera', 'Aayla', 'Cham', 'Numa', 'Oola', 'Mission', 'Bib', 'Orn', 'Lyn’ra', 'Vette',
      'Tann’el', 'Dia', 'Xiaan', 'Tott', 'Nolaa', 'Koyi', 'Sinya', 'Astraal', 'Shakka', 'Rianna',
    ],
    lastNames: [
      'Syndulla', 'Secura', 'Vao', 'Fortuna', 'Taa', 'Doneeta', 'Tarkona', 'Mateil', 'Saren', 'Koth',
      'Ryl', 'Kala’un', 'Lonay', 'Nabat', 'Fenn', 'Vencu', 'Olan', 'Suul', 'Bora', 'Leth',
    ],
    firstPrefixes: ['He', 'Aay', 'Num', 'Mis', 'Lyn', 'Tann', 'Xia', 'Sin', 'Ria', 'Vett', 'Sha', 'Koy'],
    firstMiddles: ['’', '', 'a', 'i', 'ra'],
    firstSuffixes: ['ra', 'la', 'ma', 'el', 'an', 'ya', 'na', 'ri', 'aa', 'ette'],
    lastPrefixes: ['Syn', 'Sec', 'For', 'Don', 'Tar', 'Kal', 'Lon', 'Ven', 'Nab', 'Mate'],
    lastSuffixes: ['dulla', 'ura', 'tuna', 'eeta', 'kona', 'a’un', 'ay', 'cu', 'at', 'eil'],
    useApostrophe: true,
  },
  sith_pureblood: {
    firstNames: [
      'Exar', 'Marka', 'Naga', 'Ludo', 'Vitiate', 'Vowrawn', 'Scourge', 'Adas', 'Kaox', 'Simus',
      'Tulak', 'Kallig', 'Vindican', 'Lana', 'Malgus', 'Zash', 'Baras', 'Jadus', 'Acina', 'Xalek',
    ],
    lastNames: [
      'Ragnos', 'Sadow', 'Kressh', 'Hord', 'Nadd', 'Dreypa', 'Muur', 'Pall', 'Krayt', 'Zannah',
      'Bane', 'Tenebrous', 'Marr', 'Thanaton', 'Valkorion', 'Nox', 'Qel-Droma', 'Kun', 'Sion', 'Nihilus',
    ],
    firstPrefixes: ['Mark', 'Nag', 'Lud', 'Vow', 'Vin', 'Mal', 'Than', 'Kal', 'Ten', 'Valk', 'Sor', 'Zor'],
    firstMiddles: ['', 'a', 'o', 'i', 'u'],
    firstSuffixes: ['rawn', 'gus', 'ican', 'lig', 'aton', 'orion', 'ash', 'adus', 'aras', 'os', 'ax', 'ul'],
    lastPrefixes: ['Rag', 'Sad', 'Kres', 'Drey', 'Than', 'Valk', 'Mor', 'Zan', 'Kor', 'Zi'],
    lastSuffixes: ['nos', 'dow', 'sh', 'pa', 'aton', 'nah', 'riban', 'ost', 'kesh', 'thos'],
  },
  zabrak: {
    firstNames: [
      'Bao-Dur', 'Maul', 'Savage', 'Feral', 'Eeth', 'Agen', 'Kao', 'Sugi', 'Maris', 'Kass',
      'Irid', 'Dorn', 'Varek', 'Jaro', 'Taron', 'Zev', 'Garr', 'Renn', 'Bram', 'Koth',
    ],
    lastNames: [
      'Koth', 'Kolar', 'Cen', 'Opress', 'Brood', 'Darach', 'Iridonia', 'Dathomir', 'Vosa', 'Malicos',
      'Sol', 'Dorn', 'Tal', 'Vey', 'Ordo', 'Vex', 'Karr', 'Drak', 'Zor', 'Marek',
    ],
    firstPrefixes: ['Bao', 'Sav', 'Fer', 'Ag', 'Kao', 'Sug', 'Mar', 'Dar', 'Tar', 'Gar', 'Zev', 'Kor'],
    firstMiddles: ['', '-', 'a', 'o', 'i'],
    firstSuffixes: ['dur', 'age', 'al', 'en', 'is', 'on', 'ek', 'oth', 'ak', 'ul'],
    lastPrefixes: ['Kol', 'Op', 'Dar', 'Mal', 'Ir', 'Bro', 'Vor', 'Karr', 'Drak', 'Mar'],
    lastSuffixes: ['ar', 'ress', 'ach', 'icos', 'don', 'od', 'ath', 'ek', 'os', 'an'],
  },
  miraluka: {
    firstNames: [
      'Visas', 'Jerec', 'Sho’an', 'Q’Anilia', 'Zez-Kai', 'Noab', 'Krynda', 'Lucien', 'Alpheridies', 'Sera',
      'Vela', 'Olya', 'Ilan', 'Aryn', 'Lira', 'Soren', 'Elen', 'Nera', 'Mical', 'Kira',
    ],
    lastNames: [
      'Marr', 'Draay', 'Ell', 'Hulis', 'Katarr', 'Vao', 'Shan', 'Surik', 'Solari', 'Vitus',
      'Jareni', 'Trennis', 'Zettifar', 'Nall', 'Lind', 'Sol', 'Vey', 'Kestrel', 'Halcyon', 'Lira',
    ],
    firstPrefixes: ['Vis', 'Jer', 'Q’An', 'Kry', 'Luc', 'Ser', 'Vel', 'Il', 'Ar', 'Sor'],
    firstMiddles: ['’', '', 'a', 'i', 'e'],
    firstSuffixes: ['as', 'ec', 'ilia', 'nda', 'ien', 'ra', 'an', 'yn', 'en', 'is'],
    lastPrefixes: ['Marr', 'Dra', 'Hul', 'Kat', 'Sol', 'Vit', 'Jar', 'Tren', 'Zet', 'Lin'],
    lastSuffixes: ['ay', 'is', 'arr', 'ari', 'us', 'eni', 'nis', 'tifar', 'el', 'on'],
  },
  kel_dor: {
    firstNames: [
      'Plo', 'Sha', 'Gnost', 'Tol', 'Chora', 'Zym', 'Tor', 'Koon’a', 'Dorin', 'Baran',
      'Varn', 'Kael', 'Dorn', 'Orin', 'Tavin', 'Quin', 'Bryn', 'Fenn', 'Garr', 'Renn',
    ],
    lastNames: [
      'Koon', 'Dural', 'Braga', 'Soh', 'Do', 'Oba', 'Taa', 'Sol', 'Varn', 'Dor',
      'Kestrel', 'Vos', 'Nall', 'Tal', 'Ordo', 'Dorn', 'Kriss', 'Mann', 'Junda', 'Cordova',
    ],
    firstPrefixes: ['Plo', 'Sha', 'Gnost', 'Tol', 'Chor', 'Bar', 'Dor', 'Koon', 'Var', 'Zym'],
    firstMiddles: ['', '-', '’', 'a', 'o'],
    firstSuffixes: ['o', 'a', 'al', 'in', 'an', 'ym', 'or', 'el', 'un', 'ar'],
    lastPrefixes: ['Koon', 'Dur', 'Brag', 'Bar', 'Dor', 'Sol', 'Var', 'Ob', 'Kal', 'Tor'],
    lastSuffixes: ['al', 'ga', 'in', 'an', 'do', 'ba', 'on', 'un', 'ar', 'ek'],
  },
  mirialan: {
    firstNames: [
      'Luminara', 'Barriss', 'Vernestra', 'Hylo', 'Azlin', 'Oliviah', 'Zevon', 'Sora', 'Nadia', 'Lyra',
      'Maren', 'Kira', 'Aryn', 'Dara', 'Elen', 'Lira', 'Nera', 'Pella', 'Reya', 'Yara',
    ],
    lastNames: [
      'Unduli', 'Offee', 'Rwoh', 'Visz', 'Zeveron', 'Rell', 'Solari', 'Trennis', 'Jareni', 'Vitus',
      'Nall', 'Lind', 'Vey', 'Sol', 'Kestrel', 'Halcyon', 'Shan', 'Sunrider', 'Cantos', 'Silas',
    ],
    firstPrefixes: ['Lum', 'Bar', 'Vern', 'Hyl', 'Oliv', 'Zev', 'Sor', 'Nad', 'Lyr', 'Mar'],
    firstMiddles: ['', 'i', 'e', 'a', 'in'],
    firstSuffixes: ['nara', 'riss', 'estra', 'lo', 'iah', 'on', 'ra', 'ia', 'en', 'is'],
    lastPrefixes: ['Und', 'Off', 'Rw', 'Vis', 'Zev', 'Sol', 'Tren', 'Jar', 'Cant', 'Sil'],
    lastSuffixes: ['uli', 'ee', 'oh', 'isz', 'eron', 'ari', 'nis', 'eni', 'os', 'as'],
  },
  rodian: {
    firstNames: [
      'Greedo', 'Onaconda', 'Bolla', 'Wald', 'Tsoklo', 'Jakoli', 'Greeata', 'Navik', 'Beedo', 'Doda',
      'Neela', 'Kee', 'Teeku', 'Veebo', 'Snook', 'Pako', 'Reelo', 'Jannik', 'Chido', 'Mako',
    ],
    lastNames: [
      'Farr', 'Ropal', 'Jendowanian', 'Tetsu', 'Bodona', 'Baruk', 'Chattza', 'Bomu', 'SoBilles', 'Koi',
      'Rodia', 'Tyrius', 'Vee', 'Nall', 'Tal', 'Kestrel', 'Ordo', 'Sol', 'Dorn', 'Vos',
    ],
    firstPrefixes: ['Gree', 'Ona', 'Bol', 'Tsok', 'Jak', 'Nav', 'Bee', 'Dod', 'Reel', 'Pak'],
    firstMiddles: ['', 'a', 'o', 'e', 'i'],
    firstSuffixes: ['do', 'conda', 'la', 'lo', 'oli', 'ik', 'ata', 'ku', 'bo', 'ko'],
    lastPrefixes: ['Farr', 'Rop', 'Tet', 'Bod', 'Bar', 'Chat', 'Bom', 'Tyr', 'Jend', 'Koi'],
    lastSuffixes: ['al', 'su', 'ona', 'uk', 'tza', 'mu', 'ius', 'wan', 'do', 'la'],
  },
  chiss: {
    firstNames: [
      'Thrawn', 'Ar’alani', 'Thalias', 'Che’ri', 'Vah’nya', 'Borika', 'Sev’rance', 'Maris', 'Irizi’ar', 'Mitth’raw',
      'Csapla’kero', 'Nuru’odo', 'Stybla’kris', 'Chaf’orm', 'Inrokini', 'Prard’ras', 'Ufsa’mak', 'Ziara', 'Kres’ten', 'Vorn’el',
    ],
    lastNames: [
      'Nuruodo', 'Sabosen', 'Astov', 'Mitth', 'Irizi', 'Csapla', 'Chaf', 'Tann', 'Inrokini', 'Stybla',
      'Prard', 'Ufsa', 'Odo', 'Bintrano', 'Klev', 'Csilla', 'Sarvchi', 'Nuru', 'Vana', 'Scura',
    ],
    firstPrefixes: ['Mitth', 'Irizi', 'Csapla', 'Chaf', 'Stybla', 'Nuru', 'Ar', 'Sev', 'Vah', 'Che', 'Thal', 'Kres'],
    firstMiddles: ['’raw’', '’al', '’va', '’kero', '’ri', '’nya', '’ran', '’el'],
    firstSuffixes: ['ani', 'ias', 'odo', 'nce', 'ar', 'ten', 'mak', 'orm', 'ris', 'ra'],
    lastPrefixes: ['Nuru', 'Sabo', 'Ast', 'Mitth', 'Iriz', 'Csap', 'Styb', 'Inrok', 'Sarv', 'Bint'],
    lastSuffixes: ['odo', 'sen', 'ov', 'ini', 'la', 'chi', 'rano', 'scura', 'vana', 'tann'],
    useApostrophe: true,
  },
  wookiee: {
    firstNames: [
      'Chewbacca', 'Tarfful', 'Zaalbar', 'Lowbacca', 'Krrsantan', 'Gungi', 'Burryaga', 'Attichitcuk', 'Lumpawaroo', 'Mallatobuck',
      'Rorworr', 'Dewlanna', 'Hanharr', 'Yarua', 'Chalmun', 'Merumeru', 'Salporin', 'Tojjevvuk', 'Wullffwarro', 'Freyyr',
    ],
    lastNames: [
      'Kashyyyk', 'Rwookrrorro', 'Kachirho', 'Wroshyr', 'Agaburry', 'Chitcuk', 'Bacca', 'Krrsantan', 'Tarfful', 'Zaalbar',
      'Claw', 'Roar', 'Shadowforest', 'Ironbark', 'Starbough', 'Bowcaster', 'Canopy', 'Karryntora', 'Thikkiiana', 'Wawaatt',
    ],
    firstPrefixes: ['Chew', 'Tarf', 'Zaal', 'Low', 'Krr', 'Burr', 'Lump', 'Mall', 'Ror', 'Dew', 'Han', 'Wullff'],
    firstMiddles: ['', 'a', 'o', 'u', 'wa', 'y'],
    firstSuffixes: ['bacca', 'fful', 'bar', 'santan', 'yaga', 'waroo', 'worr', 'lanna', 'harr', 'warro', 'ggi', 'mun'],
    lastPrefixes: ['Kash', 'Rwook', 'Kach', 'Wrosh', 'Bacc', 'Krr', 'Tarf', 'Waw', 'Thikk', 'Karr'],
    lastSuffixes: ['yyyk', 'rrorro', 'irho', 'yr', 'acca', 'tan', 'fful', 'aatt', 'iiana', 'tora'],
  },
  togruta: {
    firstNames: [
      'Ahsoka', 'Shaak', 'Kirak', 'Roshti', 'Ashla', 'Raana', 'Bela', 'Chantique', 'Kiros', 'Shili',
      'Talia', 'Sora', 'Nadia', 'Lyra', 'Kira', 'Aryn', 'Dara', 'Lira', 'Reya', 'Vela',
    ],
    lastNames: [
      'Tano', 'Ti', 'Infil’a', 'Tey', 'Kiros', 'Shili', 'Montral', 'Akul', 'Fulcrum', 'Kryze',
      'Vey', 'Sol', 'Nall', 'Tal', 'Kestrel', 'Shan', 'Sunrider', 'Junda', 'Trennis', 'Rwoh',
    ],
    firstPrefixes: ['Ah', 'Sha', 'Kir', 'Rosh', 'Ash', 'Raa', 'Chan', 'Bel', 'Tal', 'Sor'],
    firstMiddles: ['', 'so', 'a', 'i', 'o'],
    firstSuffixes: ['ka', 'ak', 'ti', 'la', 'na', 'os', 'ia', 'ra', 'yn', 'el'],
    lastPrefixes: ['Tan', 'Infil', 'Mont', 'Ak', 'Kyr', 'Shil', 'Ful', 'Sol', 'Kes', 'Vor'],
    lastSuffixes: ['o', '’a', 'ral', 'ul', 'os', 'li', 'crum', 'ari', 'trel', 'na'],
    useApostrophe: true,
  },
  lasat: {
    firstNames: [
      'Garazeb', 'Chava', 'Gron', 'Jaro', 'Kael', 'Dorn', 'Bram', 'Garr', 'Torian', 'Varek',
      'Lasan', 'LiraSan', 'BoRifle', 'Karr', 'Drak', 'Zev', 'Renn', 'Fenn', 'Orin', 'Tavin',
    ],
    lastNames: [
      'Orrelios', 'Tapal', 'Lasan', 'Lira-San', 'Honor-Guard', 'Dorn', 'Ordo', 'Sol', 'Vey', 'Tal',
      'Kestrel', 'Vos', 'Nall', 'Bralor', 'Skirata', 'Kryze', 'Wren', 'Vizsla', 'Rook', 'Saxon',
    ],
    firstPrefixes: ['Gara', 'Chav', 'Gron', 'Jar', 'Tap', 'Las', 'Vor', 'Kar', 'Bran', 'Tor'],
    firstMiddles: ['', 'z', 'a', 'o'],
    firstSuffixes: ['zeb', 'va', 'on', 'ro', 'al', 'an', 'ek', 'ar', 'am', 'or'],
    lastPrefixes: ['Orrel', 'Tap', 'Las', 'Lir', 'Vor', 'Dar', 'Kor', 'Bran', 'Gar', 'Sol'],
    lastSuffixes: ['ios', 'al', 'an', 'san', 'os', 'ach', 'on', 'ek', 'or', 'ar'],
  },
  mon_calamari: {
    firstNames: [
      'Gial', 'Raddus', 'Eekar', 'Nahdar', 'Cilghal', 'Ibtisam', 'Meena', 'Lee-Char', 'Bant', 'Nossor',
      'Ackbar', 'Karbin', 'Jesmin', 'Dac', 'Calamar', 'Coral', 'Tide', 'Orin', 'Soren', 'Kieran',
    ],
    lastNames: [
      'Ackbar', 'Raddus', 'Oki', 'Vebb', 'Tills', 'Eerin', 'Ri', 'Char', 'Mon-Cala', 'Dac',
      'Coral', 'Depths', 'Nall', 'Lind', 'Sol', 'Vey', 'Kestrel', 'Antilles', 'Celchu', 'Vitus',
    ],
    firstPrefixes: ['Gi', 'Rad', 'Eek', 'Nah', 'Cil', 'Ibti', 'Mee', 'Lee', 'Nos', 'Ack'],
    firstMiddles: ['', '-', 'a', 'o', 'i'],
    firstSuffixes: ['al', 'dus', 'ar', 'dar', 'ghal', 'sam', 'na', 'char', 'sor', 'bar'],
    lastPrefixes: ['Ack', 'Rad', 'Ok', 'Veb', 'Til', 'Eer', 'Cal', 'Mon', 'Cor', 'Dep'],
    lastSuffixes: ['bar', 'dus', 'ki', 'bb', 'ls', 'in', 'amar', 'cala', 'al', 'or'],
  },
  bothan: {
    firstNames: [
      'Borsk', 'Liska', 'Asyr', 'Karka', 'Traest', 'Peshk', 'Gavin', 'Tav', 'Koth', 'Dax',
      'Renn', 'Varek', 'Corran', 'Bram', 'Milo', 'Quin', 'Soren', 'Tavin', 'Zev', 'Fenn',
    ],
    lastNames: [
      'Fey’lya', 'Sei’lar', 'Kre’fey', 'Vri’syk', 'Mel’an', 'Bwua’tu', 'Karr’de', 'Bothawui', 'Koth’mel', 'Dar’lya',
      'Sol', 'Vey', 'Kestrel', 'Nall', 'Tal', 'Lind', 'Dorn', 'Vos', 'Rendar', 'Carrick',
    ],
    firstPrefixes: ['Borsk', 'Lisk', 'As', 'Kark', 'Tra', 'Pesh', 'Tav', 'Koth', 'Vor', 'Dar'],
    firstMiddles: ['', 'a', 'e', 'y'],
    firstSuffixes: ['a', 'yr', 'est', 'k', 'in', 'av', 'en', 'or', 'is', 'an'],
    lastPrefixes: ['Fey', 'Sei', 'Kre', 'Vri', 'Mel', 'Bwua', 'Koth', 'Dar', 'Tav', 'Bor'],
    lastSuffixes: ['’lya', '’lar', '’fey', '’syk', '’an', '’tu', '’mel', '’kor', '’vui', '’sen'],
    useApostrophe: true,
  },
  nautolan: {
    firstNames: [
      'Kit', 'Zeph', 'Knox', 'Darsin', 'Caij', 'Bolin', 'Sora', 'Nadia', 'Lyra', 'Maren',
      'Glee', 'Anselm', 'Orin', 'Kieran', 'Milo', 'Pella', 'Reya', 'Vela', 'Wren', 'Yara',
    ],
    lastNames: [
      'Fisto', 'Vanda', 'Anselm', 'Glee-Anselm', 'Tidewalker', 'Reef', 'Sol', 'Vey', 'Nall', 'Tal',
      'Kestrel', 'Lind', 'Halcyon', 'Shan', 'Sunrider', 'Trennis', 'Rwoh', 'Junda', 'Farr', 'Oki',
    ],
    firstPrefixes: ['Kit', 'Zeph', 'Knox', 'Dar', 'Caij', 'Bol', 'Ans', 'Or', 'Kier', 'Vel'],
    firstMiddles: ['', 'a', 'i', 'e'],
    firstSuffixes: ['o', 'sin', 'in', 'elm', 'an', 'ia', 'ra', 'en', 'is', 'yn'],
    lastPrefixes: ['Fist', 'Vand', 'Ans', 'Reef', 'Tid', 'Cor', 'Sol', 'Kes', 'Nal', 'Vor'],
    lastSuffixes: ['o', 'da', 'elm', 'walker', 'al', 'on', 'trel', 'ar', 'is', 'en'],
  },
  droid: {
    firstNames: [
      'HK-47', 'K-2SO', 'IG-11', 'AP-5', 'L3-37', 'T3-M4', 'C1-10P', 'R2-D9', 'BB-9', 'ND-5',
      'PROXY', '4-LOM', '0-0-0', 'BT-1', 'AZI-3', 'EV-9D9', 'KX-7', 'R5-K6', 'TC-14', 'V1-X',
    ],
    lastNames: [
      'Unit', 'Prime', 'Vanguard', 'Core', 'Mark-IV', 'Protocol', 'Slicer', 'Sentinel', 'Automaton', 'Chassis',
      'Series-9', 'Directive', 'Module', 'Vectra', 'Kuat-Spec', 'Cybot', 'Industrial', 'Arakyd', 'Holowan', 'Free',
    ],
    firstPrefixes: ['HK', 'IG', 'KX', 'R4', 'L3', 'T7', 'C2', 'ND', 'EV', 'AZ'],
    firstMiddles: ['-'],
    firstSuffixes: ['47', '11', '88', '2S', '37', 'M4', '5D', '9X', '07', 'K9'],
    lastPrefixes: ['Mark', 'Unit', 'Spec', 'Core', 'Dir', 'Mod', 'Sys', 'Vec', 'Opt', 'Arc'],
    lastSuffixes: ['-II', '-IV', '-IX', 'Prime', 'Free', 'Zero', 'One', 'Ops', 'Net', 'Bot'],
  },
  clone: {
    firstNames: [
      'Rex', 'Cody', 'Fives', 'Echo', 'Wolffe', 'Gregor', 'Bly', 'Ponds', 'Gree', 'Fox',
      'Jesse', 'Kix', 'Hardcase', 'Tup', 'Dogma', 'Waxer', 'Boil', 'Howzer', 'Mayday', 'Crosshair',
      'Hunter', 'Tech', 'Wrecker', 'Omega', 'Fordo', 'Sev', 'Scorch', 'Fixer', 'Boss', 'Thorn',
    ],
    lastNames: [
      'CT-7567', 'CC-2224', 'ARC-5555', 'CT-1409', 'CC-3636', 'CC-5576', 'CC-5052', 'CT-5597', 'CT-6116', 'CT-9904',
      '501st', '212th', '104th', '327th', '41st', '99th', 'Kamino', 'Fett-Line', 'Vanguard', 'Brotherhood',
    ],
    firstPrefixes: ['CT', 'CC', 'ARC', 'RC'],
    firstMiddles: ['-'],
    firstSuffixes: ['7567', '2224', '5555', '3636', '1409', '8821', '4410', '9901', '6116', '3042'],
    lastPrefixes: ['501', '212', '104', '327', '91', '41', '99', '187', '21', '7th'],
    lastSuffixes: ['st', 'nd', 'th', ' Corps', ' Legion', ' Guard', ' Squad', ' Recon', ' Line', ' Unit'],
  },
};

export const FACTION_SURNAME_POOLS: Record<string, readonly string[]> = {
  mandalorians: [
    'Ordo', 'Kryze', 'Vizsla', 'Wren', 'Fett', 'Saxon', 'Rook', 'Eldar', 'Skirata', 'Bralor',
    'Mereel', 'Awaud', 'Keldau', 'Vencu', 'Priest', 'Farr', 'Solus', 'Lok', 'Kyr', 'Vevut',
  ],
  sith_empire: [
    'Ragnos', 'Sadow', 'Kressh', 'Hord', 'Nadd', 'Dreypa', 'Muur', 'Pall', 'Krayt', 'Zannah',
    'Bane', 'Malgus', 'Marr', 'Thanaton', 'Nox', 'Kallig', 'Jadus', 'Baras', 'Valkorion', 'Kun',
  ],
  jedi_order: [
    'Shan', 'Sunrider', 'Qel-Droma', 'Bindo', 'Surik', 'Halcyon', 'Kestis', 'Junda', 'Cordova', 'Gios',
    'Kriss', 'Mann', 'Zettifar', 'Rwoh', 'Trennis', 'Unduli', 'Secura', 'Fisto', 'Koon', 'Dume',
  ],
  chiss_ascendancy: [
    'Nuruodo', 'Sabosen', 'Astov', 'Mitth', 'Irizi', 'Csapla', 'Chaf', 'Inrokini', 'Stybla', 'Prard',
    'Ufsa', 'Bintrano', 'Sarvchi', 'Scura', 'Vana', 'Vanto',
  ],
  hutt_cartel: [
    'Fortuna', 'Desilijic', 'Besadii', 'Anjiliac', 'Qunaalac', 'Karrde', 'Xizor', 'Bane', 'Sing', 'Ziro',
    'Rendar', 'Beckett', 'Starros', 'Valance', 'Dengar', 'Baruk',
  ],
  bounty_hunters_guild: [
    'Fett', 'Shand', 'Bane', 'Sing', 'Embo', 'Bossk', 'Dengar', 'Valance', 'Rendar', 'Ordo',
    'Kryze', 'Wren', 'Skirata', 'Rook', 'Kestrel', 'Vey',
  ],
  galactic_empire: [
    'Tarkin', 'Krennic', 'Versio', 'Piett', 'Veers', 'Tagge', 'Pellaeon', 'Sloane', 'Gideon', 'Thrawn',
    'Daala', 'Isard', 'Motti', 'Ree', 'Vanto', 'Valorum',
  ],
  rebel_alliance: [
    'Andor', 'Antilles', 'Syndulla', 'Bridger', 'Wren', 'Mothma', 'Organa', 'Celchu', 'Janson', 'Klivian',
    'Darklighter', 'Katarn', 'Ors', 'Dameron', 'Wexley', 'Halcyon',
  ],
};

const FORCE_MODES: readonly ForceSensitivityMode[] = ['random', 'yes', 'no'];

const GENDER_POOL: readonly CharacterGender[] = ['male', 'female', 'non-binary'];

const ORIGIN_IDS: readonly CharacterOriginId[] = ALL_ORIGIN_IDS;

function pickIndex(length: number, rng: RngFn): number {
  if (length <= 1) return 0;
  const r = Math.min(0.9999999, Math.max(0, rng()));
  return Math.floor(r * length);
}

function capitalizeNameToken(raw: string): string {
  if (!raw) return 'Vey';
  return raw
    .split(/(['’-])/)
    .map((segment, idx) => {
      if (segment === "'" || segment === '’' || segment === '-') return segment;
      if (/^[A-Z0-9]+$/.test(segment)) return segment;
      if (idx === 0) return segment.charAt(0).toUpperCase() + segment.slice(1);
      return segment.length > 2
        ? segment.charAt(0).toUpperCase() + segment.slice(1)
        : segment.toLowerCase();
    })
    .join('');
}

/**
 * Procedurally synthesizes a brand-new, lore-authentic Star Wars first and last name
 * using species-specific phonetic syllables, apostrophes, and clan surname rules.
 */
export function synthesizeStarWarsName(
  options?: NameGeneratorOptions,
  rng: RngFn = Math.random
): string {
  const speciesKey = options?.speciesId && SPECIES_NAME_PROFILES[options.speciesId]
    ? options.speciesId
    : 'human';
  const profile = SPECIES_NAME_PROFILES[speciesKey] ?? SPECIES_NAME_PROFILES.human;

  const fp = profile.firstPrefixes[pickIndex(profile.firstPrefixes.length, rng)];
  const fm = profile.firstMiddles[pickIndex(profile.firstMiddles.length, rng)];
  const fs = profile.firstSuffixes[pickIndex(profile.firstSuffixes.length, rng)];
  const firstName = capitalizeNameToken(`${fp}${fm}${fs}`);

  if (options?.surnameOverride?.trim()) {
    return `${firstName} ${options.surnameOverride.trim()}`;
  }

  // If faction has strong clan tradition and rng rolls high, blend faction surname
  const factionPool = options?.factionId ? FACTION_SURNAME_POOLS[options.factionId] : undefined;
  if (factionPool && factionPool.length > 0 && rng() < 0.35) {
    const factionLast = factionPool[pickIndex(factionPool.length, rng)];
    return `${firstName} ${factionLast}`;
  }

  const lp = profile.lastPrefixes[pickIndex(profile.lastPrefixes.length, rng)];
  const ls = profile.lastSuffixes[pickIndex(profile.lastSuffixes.length, rng)];
  const lastName = capitalizeNameToken(`${lp}${ls}`);

  return `${firstName} ${lastName}`;
}

/**
 * Generates a Star Wars citizen name with support for:
 * - Curated 168x168 Galactic Archive pool
 * - Species & Allegiance cultural name pools (all 15 playable species + faction clans)
 * - Procedural phonetic Star Wars name synthesis
 * - Pilot / Scoundrel / Bounty callsign format
 */
export function generateRandomCitizenName(
  previousName?: string,
  rng: RngFn = Math.random,
  options?: NameGeneratorOptions
): string {
  const style: NameGenerationStyle = options?.style ?? (options?.speciesId ? 'species_era' : 'curated');
  const speciesKey = options?.speciesId && SPECIES_NAME_PROFILES[options.speciesId]
    ? options.speciesId
    : undefined;
  const profile = speciesKey ? SPECIES_NAME_PROFILES[speciesKey] : undefined;
  const factionPool = options?.factionId ? FACTION_SURNAME_POOLS[options.factionId] : undefined;

  let candidate = '';
  for (let attempt = 0; attempt < 10; attempt++) {
    if (style === 'synthesized') {
      candidate = synthesizeStarWarsName(options, rng);
    } else if (style === 'callsign') {
      const firstPool = profile ? profile.firstNames : RANDOM_FIRST_NAMES;
      const lastPool =
        factionPool && rng() < 0.5
          ? factionPool
          : profile
            ? profile.lastNames
            : RANDOM_LAST_NAMES;
      const first = firstPool[pickIndex(firstPool.length, rng)];
      const callsign = STAR_WARS_CALLSIGNS[pickIndex(STAR_WARS_CALLSIGNS.length, rng)];
      const last = options?.surnameOverride?.trim() || lastPool[pickIndex(lastPool.length, rng)];
      candidate = `${first} "${callsign}" ${last}`;
    } else if (style === 'species_era' && profile) {
      // 70% species/faction curated pool, 30% procedural species phonetic synthesis
      if (rng() < 0.3) {
        candidate = synthesizeStarWarsName(options, rng);
      } else {
        const first = profile.firstNames[pickIndex(profile.firstNames.length, rng)];
        const useFactionLast = factionPool && factionPool.length > 0 && rng() < 0.45;
        const lastPool = useFactionLast ? factionPool : profile.lastNames;
        const last =
          options?.surnameOverride?.trim() || lastPool[pickIndex(lastPool.length, rng)];
        candidate = `${first} ${last}`;
      }
    } else {
      // Curated galactic archive (with 20% procedural synthesis if no options passed for even greater variety)
      const first = RANDOM_FIRST_NAMES[pickIndex(RANDOM_FIRST_NAMES.length, rng)];
      const last =
        options?.surnameOverride?.trim() ||
        RANDOM_LAST_NAMES[pickIndex(RANDOM_LAST_NAMES.length, rng)];
      candidate = `${first} ${last}`;
    }

    if (!previousName || candidate !== previousName) {
      return candidate;
    }
  }
  return candidate;
}

/**
 * Creates a batch of unique random Star Wars names for the Character Creator or Heir/Companion generators.
 */
export function generateRandomNameBatch(
  count: number = 4,
  options?: NameGeneratorOptions,
  excludeNames: readonly string[] = [],
  rng: RngFn = Math.random
): string[] {
  const seen = new Set<string>(excludeNames.map((n) => n.trim().toLowerCase()));
  const batch: string[] = [];
  const target = Math.max(1, Math.min(20, count));

  for (let i = 0; i < target; i++) {
    let picked = '';
    for (let attempt = 0; attempt < 12; attempt++) {
      // Mix curated, species-matched, and synthesized if style is not locked
      const effectiveStyle: NameGenerationStyle =
        options?.style ??
        (i === target - 1 ? 'synthesized' : options?.speciesId ? 'species_era' : 'curated');
      const next = generateRandomCitizenName(undefined, rng, {
        ...options,
        style: effectiveStyle,
      });
      if (!seen.has(next.toLowerCase())) {
        picked = next;
        break;
      }
      picked = next;
    }
    seen.add(picked.toLowerCase());
    batch.push(picked);
  }

  return batch;
}

/**
 * Generates a lore-consistent random character setup for the Character Creator,
 * ensuring the chosen species, starting year, origin, and starting allegiance belong to the chosen era.
 */
export function generateRandomCharacterSetup(
  catalog: GameCatalog,
  current?: Partial<CharacterCreatorSetup>,
  rng: RngFn = Math.random
): CharacterCreatorSetup {
  const eras = catalog.eras;
  const eraPool =
    eras.length > 1 && current?.eraId
      ? eras.filter((e) => e.id !== current.eraId)
      : eras;
  const chosenEra = eraPool[pickIndex(eraPool.length, rng)] ?? eras[0];

  const minYear = Math.min(chosenEra.startYear, chosenEra.endYear);
  const maxYear = Math.max(chosenEra.startYear, chosenEra.endYear);
  const span = Math.max(1, maxYear - minYear + 1);
  const chosenYear = minYear + pickIndex(span, rng);

  const activeFactions = getActiveFactionsForEra(catalog, chosenEra.id);
  const chosenSpecies =
    chosenEra.speciesPool[pickIndex(chosenEra.speciesPool.length, rng)]?.id ?? 'human';
  const randomFaction =
    activeFactions[pickIndex(activeFactions.length, rng)]?.id ?? chosenEra.defaultFactionId;
  const chosenFaction = startingServiceFaction(chosenEra.id,chosenSpecies,randomFaction);
  const chosenForceMode = FORCE_MODES[pickIndex(FORCE_MODES.length, rng)];
  const chosenOrigin = ORIGIN_IDS[pickIndex(ORIGIN_IDS.length, rng)];
  const chosenGender = GENDER_POOL[pickIndex(GENDER_POOL.length, rng)];
  const chosenName = generateRandomCitizenName(current?.name, rng, {
    speciesId: chosenSpecies,
    factionId: chosenFaction,
    eraId: chosenEra.id,
    gender: chosenGender,
    style: 'species_era',
  });

  return {
    eraId: chosenEra.id,
    startingYear: chosenYear,
    name: chosenName,
    gender: chosenGender,
    speciesId: chosenSpecies,
    factionId: chosenFaction,
    forceMode: chosenForceMode,
    originId: chosenOrigin,
  };
}
