import { descriptions, skies, type Cue } from './immersion';
import { ambienceFor, soundscape, themeFor } from './sceneAudio';
import { isSoundMuted, subscribeSoundMute } from './sound';

export type StarWarsTrackId =
  | 'main_title'
  | 'force_theme'
  | 'imperial_march'
  | 'duel_of_the_fates'
  | 'cantina_band'
  | 'across_the_stars'
  | 'mandalorian_theme'
  | 'battle_of_the_heroes'
  | 'throne_room'
  | 'yodas_theme'
  | 'rogue_one_hope'
  | 'march_of_the_resistance';

export type StarWarsTrackSelection = 'auto' | StarWarsTrackId;

export type PlanetAmbienceBiome =
  | 'ecumenopolis'
  | 'desert_wind'
  | 'volcanic_forge'
  | 'ocean_rain'
  | 'force_forest';

export interface PlanetAmbienceDef {
  id: PlanetAmbienceBiome;
  name: string;
  subtitle: string;
  samplePlanets: string;
}

export const PLANET_AMBIENCE_BIOMES: PlanetAmbienceDef[] = [
  {
    id: 'ecumenopolis',
    name: 'Coruscant Skylane Traffic',
    subtitle: 'Sub-orbital skyhook hum & passing airspeeder sweeps',
    samplePlanets: 'Coruscant · Nar Shaddaa · Taris · Hosnian Prime',
  },
  {
    id: 'desert_wind',
    name: 'Tatooine Twin-Sun Winds',
    subtitle: 'Warm Dune Sea wind gusts & binary horizon resonance',
    samplePlanets: 'Tatooine · Jakku · Jedha · Korriban',
  },
  {
    id: 'volcanic_forge',
    name: 'Mustafar Magma & Beskar Forge',
    subtitle: 'Tectonic lava rumble & harmonic orbital foundry pulse',
    samplePlanets: 'Mustafar · Mandalore · Kuat · Geonosis',
  },
  {
    id: 'ocean_rain',
    name: 'Kamino Storm & Mon Cala Swell',
    subtitle: 'Tipoca City rainfall patter & deep oceanic waves',
    samplePlanets: 'Kamino · Mon Cala · Scarif · Ahch-To',
  },
  {
    id: 'force_forest',
    name: 'Dagobah Canopy & Kyber Sanctuary',
    subtitle: 'Mystic forest breeze & crystalline Kyber overtones',
    samplePlanets: 'Dagobah · Kashyyyk · Tython · Ilum · Dantooine',
  },
];

export type InstrumentVoice =
  | 'brass_fanfare'
  | 'french_horn'
  | 'imperial_brass'
  | 'cantina_reed'
  | 'choral_brass'
  | 'mando_recorder'
  | 'orchestral_strings'
  | 'warm_pad'
  | 'bass_pulse';

export interface MusicNoteEvent {
  /** Pitch in MIDI note numbers (e.g. 60 = C4, 69 = A4), or null for rest */
  midi: number | null;
  /** Duration in quarter-note beats */
  beats: number;
  /** Optional relative velocity 0..1 */
  velocity?: number;
  /** Optional staccato articulation ratio (0.35..0.95) */
  gate?: number;
}

export type MusicPlaybackMode = 'movie_ost' | 'holo_synth';

export type MusicStreamStatus =
  | 'idle'
  | 'loading'
  | 'streaming_ost'
  | 'custom_file'
  | 'synth_fallback'
  | 'holo_synth';

export interface StarWarsTrackDef {
  id: StarWarsTrackId;
  title: string;
  subtitle: string;
  composer: string;
  filmSource: string;
  eraTag: string;
  bpm: number;
  audioUrls: string[];
  leadVoice: InstrumentVoice;
  harmonyVoice: InstrumentVoice;
  leadNotes: MusicNoteEvent[];
  harmonyNotes: MusicNoteEvent[];
}

export interface AdaptiveMusicContext {
  scene?: Cue;
  phase?: 'title' | 'playing' | 'paused' | 'gameover';
  eraId?: string;
  factionId?: string;
  planetId?: string;
  forceSensitive?: boolean;
  forceAlignment?: number;
  inCombatOrCrisis?: boolean;
  inUnderworldOrCantina?: boolean;
  criminalRecord?: number;
  inquisitorScrutiny?: number;
  forceOrderTitle?: string | null;
}

const MUSIC_ENABLED_KEY = 'galactic_chronicle_music_enabled';
const MUSIC_TRACK_KEY = 'galactic_chronicle_music_track';
const MUSIC_VOLUME_KEY = 'galactic_chronicle_music_volume';
const MUSIC_MODE_KEY = 'galactic_chronicle_music_mode';
const AMBIENCE_ENABLED_KEY = 'galactic_chronicle_ambience_enabled';
const AMBIENCE_BIOME_KEY = 'galactic_chronicle_ambience_biome';

// Helper MIDI constants for readability
const N = {
  C2: 36,
  D2: 38,
  Eb2: 39,
  E2: 40,
  F2: 41,
  Fs2: 42,
  G2: 43,
  Ab2: 44,
  A2: 45,
  Bb2: 46,
  B2: 47,
  C3: 48,
  Cs3: 49,
  D3: 50,
  Eb3: 51,
  E3: 52,
  F3: 53,
  Fs3: 54,
  G3: 55,
  Ab3: 56,
  A3: 57,
  Bb3: 58,
  B3: 59,
  C4: 60,
  Cs4: 61,
  D4: 62,
  Eb4: 63,
  E4: 64,
  F4: 65,
  Fs4: 66,
  G4: 67,
  Ab4: 68,
  A4: 69,
  Bb4: 70,
  B4: 71,
  C5: 72,
  Cs5: 73,
  D5: 74,
  Eb5: 75,
  E5: 76,
  F5: 77,
  Fs5: 78,
  G5: 79,
  Ab5: 80,
  A5: 81,
  Bb5: 82,
};

export const STAR_WARS_TRACKS: StarWarsTrackDef[] = [
  {
    id: 'main_title',
    title: 'Star Wars Main Title & Rebel Fanfare',
    subtitle: 'John Williams · London Symphony Orchestra (1977 OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars: Episode IV – A New Hope (Original Motion Picture Soundtrack)',
    eraTag: 'Galactic Civil War · New Republic · Title Theme',
    bpm: 108,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0402%20Main%20Title%20%20Rebel%20Blockade%20Runner.mp3',
      'https://archive.org/download/101MainTitleFromStarWars1977/1-01%20-%20%27Main%20Title%27%20from%20Star%20Wars%20(1977).mp3',
      'https://archive.org/download/tvtunes_7011/Star%20Wars%20-%20Main%20Theme.mp3',
    ],
    leadVoice: 'brass_fanfare',
    harmonyVoice: 'warm_pad',
    leadNotes: [
      { midi: N.F4, beats: 0.33, velocity: 0.78, gate: 0.8 },
      { midi: N.F4, beats: 0.33, velocity: 0.82, gate: 0.8 },
      { midi: N.F4, beats: 0.34, velocity: 0.88, gate: 0.85 },
      { midi: N.Bb4, beats: 2.0, velocity: 0.95, gate: 0.92 },
      { midi: N.F5, beats: 2.0, velocity: 1.0, gate: 0.92 },
      { midi: N.Eb5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.D5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.C5, beats: 0.34, velocity: 0.86, gate: 0.85 },
      { midi: N.Bb5, beats: 2.0, velocity: 1.0, gate: 0.95 },
      { midi: N.F5, beats: 1.0, velocity: 0.9, gate: 0.9 },
      { midi: N.Eb5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.D5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.C5, beats: 0.34, velocity: 0.86, gate: 0.85 },
      { midi: N.Bb5, beats: 2.0, velocity: 1.0, gate: 0.95 },
      { midi: N.F5, beats: 1.0, velocity: 0.9, gate: 0.9 },
      { midi: N.Eb5, beats: 0.33, velocity: 0.88, gate: 0.85 },
      { midi: N.D5, beats: 0.33, velocity: 0.88, gate: 0.85 },
      { midi: N.Eb5, beats: 0.34, velocity: 0.9, gate: 0.85 },
      { midi: N.C5, beats: 2.0, velocity: 0.94, gate: 0.9 },
      { midi: N.F4, beats: 0.33, velocity: 0.78, gate: 0.8 },
      { midi: N.F4, beats: 0.33, velocity: 0.82, gate: 0.8 },
      { midi: N.F4, beats: 0.34, velocity: 0.86, gate: 0.85 },
      { midi: N.Bb4, beats: 2.0, velocity: 0.95, gate: 0.92 },
      { midi: N.F5, beats: 2.0, velocity: 1.0, gate: 0.92 },
      { midi: N.Eb5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.D5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.C5, beats: 0.34, velocity: 0.86, gate: 0.85 },
      { midi: N.Bb5, beats: 2.0, velocity: 1.0, gate: 0.95 },
      { midi: N.F5, beats: 1.0, velocity: 0.9, gate: 0.9 },
      { midi: N.Eb5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.D5, beats: 0.33, velocity: 0.86, gate: 0.85 },
      { midi: N.Eb5, beats: 0.34, velocity: 0.9, gate: 0.85 },
      { midi: N.C5, beats: 1.5, velocity: 0.92, gate: 0.9 },
      { midi: N.F4, beats: 0.5, velocity: 0.82, gate: 0.85 },
      { midi: N.G4, beats: 1.5, velocity: 0.88, gate: 0.9 },
      { midi: N.A4, beats: 0.5, velocity: 0.88, gate: 0.9 },
      { midi: N.Bb4, beats: 2.0, velocity: 0.98, gate: 0.92 },
      { midi: null, beats: 1.0 },
    ],
    harmonyNotes: [
      { midi: N.F3, beats: 1.0, velocity: 0.5 },
      { midi: N.Bb2, beats: 2.0, velocity: 0.65 },
      { midi: N.D3, beats: 2.0, velocity: 0.6 },
      { midi: N.Eb3, beats: 1.0, velocity: 0.58 },
      { midi: N.Bb2, beats: 3.0, velocity: 0.65 },
      { midi: N.Eb3, beats: 1.0, velocity: 0.58 },
      { midi: N.Bb2, beats: 3.0, velocity: 0.65 },
      { midi: N.Ab2, beats: 1.0, velocity: 0.6 },
      { midi: N.F2, beats: 3.0, velocity: 0.65 },
      { midi: N.Bb2, beats: 2.0, velocity: 0.65 },
      { midi: N.D3, beats: 2.0, velocity: 0.6 },
      { midi: N.Eb3, beats: 1.0, velocity: 0.58 },
      { midi: N.Bb2, beats: 3.0, velocity: 0.65 },
      { midi: N.C3, beats: 1.0, velocity: 0.6 },
      { midi: N.F2, beats: 2.0, velocity: 0.64 },
      { midi: N.Eb3, beats: 2.0, velocity: 0.6 },
      { midi: N.Bb2, beats: 3.0, velocity: 0.7 },
    ],
  },
  {
    id: 'force_theme',
    title: 'Binary Sunset (The Force Theme)',
    subtitle: 'John Williams · London Symphony Orchestra (1977 OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars: Episode IV – A New Hope (Binary Sunset)',
    eraTag: 'Jedi Order · Dawn of the Jedi · High Republic · The Force',
    bpm: 74,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0406%20The%20Hologram%20%20Binary%20Sunset.mp3',
      'https://archive.org/download/StarWarsMusicPickEpisodeIVTheForceTheme/Star%20Wars%20Music%20Pick%20Episode%20IV-%20The%20Force%20Theme.mp3',
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0408%20Tales%20Of%20A%20Jedi%20Knight%20%20Learn%20About%20The%20Force.mp3',
    ],
    leadVoice: 'french_horn',
    harmonyVoice: 'orchestral_strings',
    leadNotes: [
      { midi: N.D4, beats: 1.0, velocity: 0.76, gate: 0.95 },
      { midi: N.G4, beats: 2.5, velocity: 0.92, gate: 0.96 },
      { midi: N.A4, beats: 0.5, velocity: 0.84, gate: 0.94 },
      { midi: N.Bb4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.C5, beats: 0.5, velocity: 0.9, gate: 0.94 },
      { midi: N.Bb4, beats: 1.5, velocity: 0.92, gate: 0.95 },
      { midi: N.G4, beats: 1.5, velocity: 0.86, gate: 0.95 },
      { midi: N.D4, beats: 1.0, velocity: 0.78, gate: 0.95 },
      { midi: N.G4, beats: 2.5, velocity: 0.94, gate: 0.96 },
      { midi: N.A4, beats: 0.5, velocity: 0.85, gate: 0.94 },
      { midi: N.Bb4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.G4, beats: 0.5, velocity: 0.84, gate: 0.94 },
      { midi: N.Bb4, beats: 0.5, velocity: 0.9, gate: 0.94 },
      { midi: N.C5, beats: 0.5, velocity: 0.94, gate: 0.94 },
      { midi: N.D5, beats: 3.0, velocity: 1.0, gate: 0.96 },
      { midi: N.D4, beats: 1.0, velocity: 0.82, gate: 0.95 },
      { midi: N.G4, beats: 2.0, velocity: 0.95, gate: 0.96 },
      { midi: N.A4, beats: 0.5, velocity: 0.9, gate: 0.94 },
      { midi: N.Bb4, beats: 0.5, velocity: 0.94, gate: 0.94 },
      { midi: N.Eb5, beats: 1.5, velocity: 1.0, gate: 0.96 },
      { midi: N.D5, beats: 1.5, velocity: 0.96, gate: 0.96 },
      { midi: N.C5, beats: 1.0, velocity: 0.92, gate: 0.95 },
      { midi: N.Bb4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.A4, beats: 0.5, velocity: 0.86, gate: 0.94 },
      { midi: N.Bb4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.C5, beats: 0.5, velocity: 0.9, gate: 0.94 },
      { midi: N.A4, beats: 1.0, velocity: 0.88, gate: 0.95 },
      { midi: N.G4, beats: 3.0, velocity: 0.94, gate: 0.96 },
    ],
    harmonyNotes: [
      { midi: null, beats: 1.0 },
      { midi: N.G3, beats: 4.0, velocity: 0.52 },
      { midi: N.Eb3, beats: 4.0, velocity: 0.52 },
      { midi: N.G3, beats: 4.0, velocity: 0.54 },
      { midi: N.D3, beats: 4.0, velocity: 0.56 },
      { midi: N.G3, beats: 3.0, velocity: 0.56 },
      { midi: N.C3, beats: 3.0, velocity: 0.58 },
      { midi: N.Eb3, beats: 3.0, velocity: 0.54 },
      { midi: N.D3, beats: 1.0, velocity: 0.54 },
      { midi: N.G2, beats: 3.0, velocity: 0.6 },
    ],
  },
  {
    id: 'imperial_march',
    title: 'The Imperial March (Darth Vader’s Theme)',
    subtitle: 'John Williams · London Symphony Orchestra (1980 OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars: Episode V – The Empire Strikes Back (Original Soundtrack)',
    eraTag: 'Reign of the Empire · First Order · Sith Empire',
    bpm: 104,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0701%20The%20Imperial%20March%20(Darth%20Vader%27s%20Theme).mp3',
      'https://archive.org/download/101MainTitleFromStarWars1977/1-10%20-%20%27The%20Imperial%20March%27%20from%20The%20Empire%20Strikes%20Back%20(1980).mp3',
      'https://archive.org/download/tvtunes_16519/Star%20Wars%20-%20The%20Imperial%20March.mp3',
    ],
    leadVoice: 'imperial_brass',
    harmonyVoice: 'bass_pulse',
    leadNotes: [
      { midi: N.G4, beats: 1.0, velocity: 0.95, gate: 0.82 },
      { midi: N.G4, beats: 1.0, velocity: 0.95, gate: 0.82 },
      { midi: N.G4, beats: 1.0, velocity: 0.96, gate: 0.82 },
      { midi: N.Eb4, beats: 0.75, velocity: 0.92, gate: 0.8 },
      { midi: N.Bb4, beats: 0.25, velocity: 0.9, gate: 0.85 },
      { midi: N.G4, beats: 1.0, velocity: 0.96, gate: 0.84 },
      { midi: N.Eb4, beats: 0.75, velocity: 0.92, gate: 0.8 },
      { midi: N.Bb4, beats: 0.25, velocity: 0.9, gate: 0.85 },
      { midi: N.G4, beats: 2.0, velocity: 0.98, gate: 0.88 },
      { midi: N.D5, beats: 1.0, velocity: 0.98, gate: 0.82 },
      { midi: N.D5, beats: 1.0, velocity: 0.98, gate: 0.82 },
      { midi: N.D5, beats: 1.0, velocity: 1.0, gate: 0.82 },
      { midi: N.Eb5, beats: 0.75, velocity: 0.95, gate: 0.8 },
      { midi: N.Bb4, beats: 0.25, velocity: 0.9, gate: 0.85 },
      { midi: N.Fs4, beats: 1.0, velocity: 0.95, gate: 0.84 },
      { midi: N.Eb4, beats: 0.75, velocity: 0.92, gate: 0.8 },
      { midi: N.Bb4, beats: 0.25, velocity: 0.9, gate: 0.85 },
      { midi: N.G4, beats: 2.0, velocity: 0.98, gate: 0.88 },
      { midi: N.G5, beats: 1.0, velocity: 1.0, gate: 0.85 },
      { midi: N.G4, beats: 0.75, velocity: 0.88, gate: 0.78 },
      { midi: N.G4, beats: 0.25, velocity: 0.88, gate: 0.78 },
      { midi: N.G5, beats: 1.0, velocity: 1.0, gate: 0.85 },
      { midi: N.Fs5, beats: 0.75, velocity: 0.94, gate: 0.82 },
      { midi: N.F5, beats: 0.25, velocity: 0.92, gate: 0.82 },
      { midi: N.E5, beats: 0.25, velocity: 0.9, gate: 0.85 },
      { midi: N.Eb5, beats: 0.25, velocity: 0.9, gate: 0.85 },
      { midi: N.E5, beats: 0.5, velocity: 0.94, gate: 0.85 },
      { midi: null, beats: 0.5 },
      { midi: N.Ab4, beats: 0.5, velocity: 0.88, gate: 0.82 },
      { midi: N.Cs5, beats: 1.0, velocity: 0.96, gate: 0.85 },
      { midi: N.C5, beats: 0.75, velocity: 0.92, gate: 0.82 },
      { midi: N.B4, beats: 0.25, velocity: 0.9, gate: 0.82 },
      { midi: N.Bb4, beats: 0.25, velocity: 0.9, gate: 0.85 },
      { midi: N.A4, beats: 0.25, velocity: 0.88, gate: 0.85 },
      { midi: N.Bb4, beats: 0.5, velocity: 0.92, gate: 0.85 },
      { midi: null, beats: 0.5 },
      { midi: N.Eb4, beats: 0.5, velocity: 0.88, gate: 0.82 },
      { midi: N.Fs4, beats: 1.0, velocity: 0.94, gate: 0.84 },
      { midi: N.Eb4, beats: 0.75, velocity: 0.9, gate: 0.8 },
      { midi: N.Fs4, beats: 0.25, velocity: 0.9, gate: 0.82 },
      { midi: N.Bb4, beats: 1.0, velocity: 0.96, gate: 0.84 },
      { midi: N.G4, beats: 0.75, velocity: 0.92, gate: 0.8 },
      { midi: N.Bb4, beats: 0.25, velocity: 0.92, gate: 0.85 },
      { midi: N.D5, beats: 2.0, velocity: 1.0, gate: 0.9 },
    ],
    harmonyNotes: [
      { midi: N.G2, beats: 1.0, velocity: 0.72, gate: 0.65 },
      { midi: N.G2, beats: 0.5, velocity: 0.65, gate: 0.6 },
      { midi: N.G2, beats: 0.5, velocity: 0.65, gate: 0.6 },
      { midi: N.G2, beats: 1.0, velocity: 0.72, gate: 0.65 },
      { midi: N.Eb2, beats: 1.0, velocity: 0.7, gate: 0.7 },
      { midi: N.G2, beats: 1.0, velocity: 0.72, gate: 0.65 },
      { midi: N.Eb2, beats: 1.0, velocity: 0.7, gate: 0.7 },
      { midi: N.G2, beats: 2.0, velocity: 0.75, gate: 0.8 },
      { midi: N.G2, beats: 1.0, velocity: 0.72, gate: 0.65 },
      { midi: N.G2, beats: 0.5, velocity: 0.65, gate: 0.6 },
      { midi: N.G2, beats: 0.5, velocity: 0.65, gate: 0.6 },
      { midi: N.G2, beats: 1.0, velocity: 0.72, gate: 0.65 },
      { midi: N.Eb2, beats: 1.0, velocity: 0.7, gate: 0.7 },
      { midi: N.D2, beats: 1.0, velocity: 0.72, gate: 0.65 },
      { midi: N.Eb2, beats: 1.0, velocity: 0.7, gate: 0.7 },
      { midi: N.G2, beats: 2.0, velocity: 0.76, gate: 0.8 },
      { midi: N.G2, beats: 2.0, velocity: 0.72, gate: 0.75 },
      { midi: N.D2, beats: 2.0, velocity: 0.7, gate: 0.75 },
      { midi: N.C3, beats: 2.0, velocity: 0.7, gate: 0.75 },
      { midi: N.Cs3, beats: 2.0, velocity: 0.7, gate: 0.75 },
      { midi: N.Eb2, beats: 2.0, velocity: 0.7, gate: 0.75 },
      { midi: N.Fs2, beats: 2.0, velocity: 0.7, gate: 0.75 },
      { midi: N.G2, beats: 2.0, velocity: 0.74, gate: 0.75 },
      { midi: N.D2, beats: 2.0, velocity: 0.76, gate: 0.82 },
    ],
  },
  {
    id: 'duel_of_the_fates',
    title: 'Duel of the Fates',
    subtitle: 'John Williams · London Symphony Orchestra & Choir (1999 OST)',
    composer: 'John Williams · London Symphony Orchestra & London Voices',
    filmSource: 'Star Wars: Episode I – The Phantom Menace (Original Soundtrack)',
    eraTag: 'Old Republic · Mandalorian Wars · Clone Wars · Crisis & Combat',
    bpm: 138,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0102%20Duel%20Of%20The%20Fates.mp3',
      'https://archive.org/download/duel-of-the-fates-john-williams/Duel%20of%20the%20Fates.mp3',
    ],
    leadVoice: 'choral_brass',
    harmonyVoice: 'bass_pulse',
    leadNotes: [
      { midi: N.E4, beats: 0.5, velocity: 0.86, gate: 0.72 },
      { midi: N.Fs4, beats: 0.5, velocity: 0.86, gate: 0.72 },
      { midi: N.G4, beats: 0.5, velocity: 0.9, gate: 0.72 },
      { midi: N.D4, beats: 0.5, velocity: 0.84, gate: 0.72 },
      { midi: N.E4, beats: 1.0, velocity: 0.92, gate: 0.78 },
      { midi: N.E4, beats: 0.5, velocity: 0.86, gate: 0.72 },
      { midi: N.Fs4, beats: 0.5, velocity: 0.86, gate: 0.72 },
      { midi: N.G4, beats: 0.5, velocity: 0.9, gate: 0.72 },
      { midi: N.D4, beats: 0.5, velocity: 0.84, gate: 0.72 },
      { midi: N.E4, beats: 2.0, velocity: 0.94, gate: 0.82 },
      { midi: null, beats: 1.0 },
      { midi: N.B4, beats: 1.5, velocity: 1.0, gate: 0.88 },
      { midi: N.C5, beats: 1.5, velocity: 1.0, gate: 0.88 },
      { midi: N.B4, beats: 1.0, velocity: 0.94, gate: 0.88 },
      { midi: N.A4, beats: 1.5, velocity: 0.96, gate: 0.88 },
      { midi: N.G4, beats: 1.5, velocity: 0.94, gate: 0.88 },
      { midi: N.Fs4, beats: 1.0, velocity: 0.92, gate: 0.88 },
      { midi: N.E4, beats: 3.0, velocity: 0.98, gate: 0.9 },
      { midi: null, beats: 1.0 },
      { midi: N.B4, beats: 1.5, velocity: 1.0, gate: 0.88 },
      { midi: N.C5, beats: 1.5, velocity: 1.0, gate: 0.88 },
      { midi: N.D5, beats: 1.0, velocity: 0.98, gate: 0.88 },
      { midi: N.B4, beats: 1.5, velocity: 0.95, gate: 0.88 },
      { midi: N.E5, beats: 2.5, velocity: 1.0, gate: 0.92 },
    ],
    harmonyNotes: [
      { midi: N.E2, beats: 2.0, velocity: 0.72, gate: 0.85 },
      { midi: N.D2, beats: 1.0, velocity: 0.68, gate: 0.8 },
      { midi: N.E2, beats: 2.0, velocity: 0.72, gate: 0.85 },
      { midi: N.D2, beats: 1.0, velocity: 0.68, gate: 0.8 },
      { midi: N.E2, beats: 2.0, velocity: 0.74, gate: 0.85 },
      { midi: N.E2, beats: 1.5, velocity: 0.75, gate: 0.82 },
      { midi: N.A2, beats: 1.5, velocity: 0.75, gate: 0.82 },
      { midi: N.G2, beats: 1.0, velocity: 0.72, gate: 0.82 },
      { midi: N.F2, beats: 1.5, velocity: 0.72, gate: 0.82 },
      { midi: N.E2, beats: 1.5, velocity: 0.72, gate: 0.82 },
      { midi: N.D2, beats: 1.0, velocity: 0.72, gate: 0.82 },
      { midi: N.E2, beats: 4.0, velocity: 0.76, gate: 0.88 },
      { midi: N.E2, beats: 1.5, velocity: 0.75, gate: 0.82 },
      { midi: N.A2, beats: 1.5, velocity: 0.75, gate: 0.82 },
      { midi: N.B2, beats: 1.0, velocity: 0.74, gate: 0.82 },
      { midi: N.G2, beats: 1.5, velocity: 0.74, gate: 0.82 },
      { midi: N.E2, beats: 2.5, velocity: 0.78, gate: 0.88 },
    ],
  },
  {
    id: 'cantina_band',
    title: 'Mos Eisley Cantina Band (Mad About Me)',
    subtitle: 'John Williams · London Symphony Jazz Ensemble (1977 OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars: Episode IV – A New Hope (Mos Eisley Cantina)',
    eraTag: 'Underworld · Hutt Cartel · Smugglers · Sabacc Tables',
    bpm: 136,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0411%20Cantina%20Band.mp3',
      'https://archive.org/download/star-wars-john-williams-cantina-band-original_202004/star-wars-john-williams-cantina-band-original.mp3',
      'https://archive.org/download/tvtunes_17324/Star%20Wars%20-%20Cantina%20Song.mp3',
    ],
    leadVoice: 'cantina_reed',
    harmonyVoice: 'bass_pulse',
    leadNotes: [
      { midi: N.A4, beats: 0.75, velocity: 0.9, gate: 0.72 },
      { midi: N.D5, beats: 0.75, velocity: 0.95, gate: 0.72 },
      { midi: N.A4, beats: 0.75, velocity: 0.9, gate: 0.72 },
      { midi: N.D5, beats: 0.75, velocity: 0.95, gate: 0.72 },
      { midi: N.A4, beats: 0.5, velocity: 0.88, gate: 0.75 },
      { midi: N.D5, beats: 1.0, velocity: 0.96, gate: 0.78 },
      { midi: N.A4, beats: 0.5, velocity: 0.88, gate: 0.75 },
      { midi: null, beats: 0.25 },
      { midi: N.Ab4, beats: 0.25, velocity: 0.84, gate: 0.8 },
      { midi: N.A4, beats: 1.0, velocity: 0.94, gate: 0.8 },
      { midi: N.A4, beats: 0.5, velocity: 0.88, gate: 0.75 },
      { midi: N.Ab4, beats: 0.5, velocity: 0.85, gate: 0.75 },
      { midi: N.A4, beats: 0.5, velocity: 0.9, gate: 0.75 },
      { midi: N.G4, beats: 0.5, velocity: 0.86, gate: 0.75 },
      { midi: null, beats: 0.25 },
      { midi: N.Fs4, beats: 0.25, velocity: 0.84, gate: 0.78 },
      { midi: N.G4, beats: 0.5, velocity: 0.9, gate: 0.78 },
      { midi: N.F4, beats: 0.5, velocity: 0.88, gate: 0.78 },
      { midi: N.D4, beats: 1.5, velocity: 0.94, gate: 0.82 },
      { midi: N.A4, beats: 0.75, velocity: 0.9, gate: 0.72 },
      { midi: N.D5, beats: 0.75, velocity: 0.95, gate: 0.72 },
      { midi: N.A4, beats: 0.75, velocity: 0.9, gate: 0.72 },
      { midi: N.D5, beats: 0.75, velocity: 0.95, gate: 0.72 },
      { midi: N.A4, beats: 0.5, velocity: 0.88, gate: 0.75 },
      { midi: N.D5, beats: 1.0, velocity: 0.96, gate: 0.78 },
      { midi: N.C5, beats: 0.5, velocity: 0.9, gate: 0.75 },
      { midi: N.B4, beats: 0.5, velocity: 0.88, gate: 0.75 },
      { midi: N.C5, beats: 1.0, velocity: 0.94, gate: 0.8 },
      { midi: N.F5, beats: 1.0, velocity: 0.98, gate: 0.82 },
      { midi: N.D5, beats: 1.0, velocity: 0.94, gate: 0.8 },
      { midi: N.C5, beats: 1.0, velocity: 0.9, gate: 0.8 },
      { midi: N.A4, beats: 1.5, velocity: 0.92, gate: 0.85 },
      { midi: null, beats: 0.5 },
    ],
    harmonyNotes: [
      { midi: N.D2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.A2, beats: 1.0, velocity: 0.68, gate: 0.65 },
      { midi: N.D2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.A2, beats: 1.0, velocity: 0.68, gate: 0.65 },
      { midi: N.G2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.D3, beats: 1.0, velocity: 0.68, gate: 0.65 },
      { midi: N.A2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.E2, beats: 1.0, velocity: 0.68, gate: 0.65 },
      { midi: N.G2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.A2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.D2, beats: 2.0, velocity: 0.74, gate: 0.75 },
      { midi: N.D2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.A2, beats: 1.0, velocity: 0.68, gate: 0.65 },
      { midi: N.D2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.A2, beats: 1.0, velocity: 0.68, gate: 0.65 },
      { midi: N.F2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.C3, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.Bb2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.G2, beats: 1.0, velocity: 0.7, gate: 0.65 },
      { midi: N.A2, beats: 2.0, velocity: 0.74, gate: 0.78 },
      { midi: N.D2, beats: 2.0, velocity: 0.75, gate: 0.8 },
    ],
  },
  {
    id: 'across_the_stars',
    title: 'Across the Stars (Republic Elegy)',
    subtitle: 'John Williams · London Symphony Orchestra (2002 OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars: Episode II – Attack of the Clones (Original Soundtrack)',
    eraTag: 'Late Republic · Clone Wars · Senate & Dynasty',
    bpm: 82,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0202%20Across%20The%20Stars%20(Love%20Theme%20From%20Star%20Wars%20Episode%20II).mp3',
      'https://archive.org/download/AcrossTheStarsLoveTheme/Across%20the%20Stars-%20Love%20Theme.mp3',
      'https://archive.org/download/across-the-stars_202404/Across%20the%20Stars.mp3',
    ],
    leadVoice: 'french_horn',
    harmonyVoice: 'orchestral_strings',
    leadNotes: [
      { midi: N.D4, beats: 0.33, velocity: 0.78, gate: 0.94 },
      { midi: N.F4, beats: 0.33, velocity: 0.82, gate: 0.94 },
      { midi: N.A4, beats: 0.34, velocity: 0.88, gate: 0.95 },
      { midi: N.G4, beats: 2.0, velocity: 0.94, gate: 0.96 },
      { midi: N.F4, beats: 0.33, velocity: 0.85, gate: 0.94 },
      { midi: N.E4, beats: 0.33, velocity: 0.84, gate: 0.94 },
      { midi: N.D4, beats: 0.34, velocity: 0.84, gate: 0.94 },
      { midi: N.C4, beats: 1.0, velocity: 0.84, gate: 0.95 },
      { midi: N.D4, beats: 1.0, velocity: 0.88, gate: 0.95 },
      { midi: N.A4, beats: 2.0, velocity: 0.96, gate: 0.96 },
      { midi: N.Bb4, beats: 0.33, velocity: 0.9, gate: 0.94 },
      { midi: N.A4, beats: 0.33, velocity: 0.88, gate: 0.94 },
      { midi: N.G4, beats: 0.34, velocity: 0.86, gate: 0.94 },
      { midi: N.F4, beats: 1.5, velocity: 0.9, gate: 0.95 },
      { midi: N.G4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.A4, beats: 1.0, velocity: 0.92, gate: 0.95 },
      { midi: N.E4, beats: 2.0, velocity: 0.88, gate: 0.96 },
      { midi: N.D4, beats: 0.33, velocity: 0.82, gate: 0.94 },
      { midi: N.F4, beats: 0.33, velocity: 0.86, gate: 0.94 },
      { midi: N.A4, beats: 0.34, velocity: 0.9, gate: 0.95 },
      { midi: N.D5, beats: 2.0, velocity: 1.0, gate: 0.96 },
      { midi: N.C5, beats: 0.33, velocity: 0.94, gate: 0.94 },
      { midi: N.Bb4, beats: 0.33, velocity: 0.92, gate: 0.94 },
      { midi: N.A4, beats: 0.34, velocity: 0.9, gate: 0.94 },
      { midi: N.G4, beats: 1.0, velocity: 0.92, gate: 0.95 },
      { midi: N.F4, beats: 1.0, velocity: 0.88, gate: 0.95 },
      { midi: N.E4, beats: 1.0, velocity: 0.86, gate: 0.95 },
      { midi: N.D4, beats: 3.0, velocity: 0.94, gate: 0.96 },
    ],
    harmonyNotes: [
      { midi: null, beats: 1.0 },
      { midi: N.D3, beats: 3.0, velocity: 0.54 },
      { midi: N.F3, beats: 4.0, velocity: 0.54 },
      { midi: N.Bb2, beats: 3.0, velocity: 0.56 },
      { midi: N.A2, beats: 3.0, velocity: 0.56 },
      { midi: null, beats: 1.0 },
      { midi: N.Bb2, beats: 3.0, velocity: 0.58 },
      { midi: N.G2, beats: 2.0, velocity: 0.56 },
      { midi: N.A2, beats: 1.0, velocity: 0.56 },
      { midi: N.D3, beats: 3.0, velocity: 0.6 },
    ],
  },
  {
    id: 'mandalorian_theme',
    title: 'The Mandalorian (Way of the Mand’alor)',
    subtitle: 'Ludwig Göransson · Original Series Soundtrack (OST)',
    composer: 'Ludwig Göransson',
    filmSource: 'Star Wars: The Mandalorian (Original Soundtrack)',
    eraTag: 'Mandalorians · Bounty Hunters · Outer Rim Frontier',
    bpm: 88,
    audioUrls: [
      'https://archive.org/download/the-mandalorian-ost-main-theme/The%20Mandalorian%20OST%20-%20Main%20Theme.mp3',
      'https://archive.org/download/the-mandalorian-main-theme/The%20Mandalorian%20Main%20Theme.mp3',
    ],
    leadVoice: 'mando_recorder',
    harmonyVoice: 'bass_pulse',
    leadNotes: [
      // Iconic bass recorder call: G4 - Ab4 - G4 - F4 - Eb4 - D4 - C4
      { midi: N.G4, beats: 0.5, velocity: 0.95, gate: 0.92 },
      { midi: N.Ab4, beats: 0.5, velocity: 0.98, gate: 0.92 },
      { midi: N.G4, beats: 1.5, velocity: 0.96, gate: 0.94 },
      { midi: N.F4, beats: 0.5, velocity: 0.9, gate: 0.9 },
      { midi: N.Eb4, beats: 0.5, velocity: 0.92, gate: 0.9 },
      { midi: N.D4, beats: 0.5, velocity: 0.88, gate: 0.9 },
      { midi: N.C4, beats: 2.5, velocity: 0.95, gate: 0.95 },
      { midi: null, beats: 1.5 },
      // Second call: G3 - C4 - D4 - Eb4 -> G4 - F4 - Eb4 - D4 - C4
      { midi: N.G3, beats: 0.5, velocity: 0.84, gate: 0.88 },
      { midi: N.C4, beats: 1.0, velocity: 0.92, gate: 0.92 },
      { midi: N.D4, beats: 0.5, velocity: 0.9, gate: 0.9 },
      { midi: N.Eb4, beats: 1.5, velocity: 0.95, gate: 0.94 },
      { midi: N.G4, beats: 0.5, velocity: 0.96, gate: 0.92 },
      { midi: N.F4, beats: 1.0, velocity: 0.92, gate: 0.92 },
      { midi: N.Eb4, beats: 0.5, velocity: 0.9, gate: 0.9 },
      { midi: N.D4, beats: 0.5, velocity: 0.88, gate: 0.9 },
      { midi: N.C4, beats: 2.0, velocity: 0.96, gate: 0.95 },
      // Heroic brass answer: C5 - D5 - Eb5 - D5 - C5 - Bb4 - G4
      { midi: N.C5, beats: 1.5, velocity: 0.98, gate: 0.92 },
      { midi: N.D5, beats: 0.5, velocity: 0.94, gate: 0.9 },
      { midi: N.Eb5, beats: 1.5, velocity: 1.0, gate: 0.94 },
      { midi: N.D5, beats: 0.5, velocity: 0.94, gate: 0.9 },
      { midi: N.C5, beats: 1.0, velocity: 0.96, gate: 0.92 },
      { midi: N.Bb4, beats: 1.0, velocity: 0.92, gate: 0.9 },
      { midi: N.G4, beats: 2.0, velocity: 0.95, gate: 0.94 },
    ],
    harmonyNotes: [
      { midi: N.C2, beats: 1.0, velocity: 0.72, gate: 0.75 },
      { midi: N.C2, beats: 0.5, velocity: 0.65, gate: 0.7 },
      { midi: N.G2, beats: 0.5, velocity: 0.68, gate: 0.7 },
      { midi: N.C2, beats: 2.0, velocity: 0.74, gate: 0.8 },
      { midi: N.Ab2, beats: 2.0, velocity: 0.7, gate: 0.8 },
      { midi: N.G2, beats: 2.0, velocity: 0.7, gate: 0.8 },
      { midi: N.C2, beats: 2.0, velocity: 0.74, gate: 0.8 },
      { midi: N.Eb2, beats: 2.0, velocity: 0.7, gate: 0.8 },
      { midi: N.F2, beats: 2.0, velocity: 0.72, gate: 0.8 },
      { midi: N.G2, beats: 2.0, velocity: 0.74, gate: 0.8 },
      { midi: N.C2, beats: 2.0, velocity: 0.76, gate: 0.82 },
      { midi: N.Ab2, beats: 2.0, velocity: 0.72, gate: 0.82 },
      { midi: N.Bb2, beats: 2.0, velocity: 0.72, gate: 0.82 },
      { midi: N.G2, beats: 2.0, velocity: 0.75, gate: 0.85 },
    ],
  },
  {
    id: 'battle_of_the_heroes',
    title: 'Battle of the Heroes (Mustafar Fate)',
    subtitle: 'John Williams · London Symphony Orchestra & Choir (2005 OST)',
    composer: 'John Williams · London Symphony Orchestra & London Voices',
    filmSource: 'Star Wars: Episode III – Revenge of the Sith (Original Soundtrack)',
    eraTag: 'Jedi Trials · Sith Rule of Two · Order 66 · Mustafar',
    bpm: 124,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0303%20Battle%20Of%20The%20Heroes.mp3',
      'https://archive.org/download/battle-of-the-heroes-film-mix-remaster/Battle%20of%20the%20Heroes%20Film%20Mix%20Remaster.mp3',
      'https://archive.org/download/tvtunes_19103/Star%20Wars%20-%20Battle%20of%20the%20Heroes.mp3',
    ],
    leadVoice: 'choral_brass',
    harmonyVoice: 'orchestral_strings',
    leadNotes: [
      // Dramatic Mustafar choral motif: D5 - E5 - F5 - E5 - D5 - A4
      { midi: N.D5, beats: 1.5, velocity: 0.98, gate: 0.92 },
      { midi: N.E5, beats: 0.5, velocity: 0.94, gate: 0.9 },
      { midi: N.F5, beats: 1.5, velocity: 1.0, gate: 0.94 },
      { midi: N.E5, beats: 0.5, velocity: 0.95, gate: 0.9 },
      { midi: N.D5, beats: 1.0, velocity: 0.96, gate: 0.92 },
      { midi: N.A4, beats: 3.0, velocity: 0.94, gate: 0.94 },
      // Answering descent: Bb4 - A4 - G4 - F4 - E4 - D4
      { midi: N.Bb4, beats: 1.5, velocity: 0.96, gate: 0.92 },
      { midi: N.A4, beats: 0.5, velocity: 0.92, gate: 0.9 },
      { midi: N.G4, beats: 1.5, velocity: 0.94, gate: 0.92 },
      { midi: N.F4, beats: 0.5, velocity: 0.9, gate: 0.9 },
      { midi: N.E4, beats: 1.5, velocity: 0.92, gate: 0.92 },
      { midi: N.D4, beats: 2.5, velocity: 0.95, gate: 0.94 },
      // Soaring tragic climax: A4 - Bb4 - C5 - D5 - E5 - F5 - E5 - D5
      { midi: N.A4, beats: 1.0, velocity: 0.92, gate: 0.9 },
      { midi: N.Bb4, beats: 1.0, velocity: 0.94, gate: 0.9 },
      { midi: N.C5, beats: 1.0, velocity: 0.96, gate: 0.9 },
      { midi: N.D5, beats: 1.0, velocity: 0.98, gate: 0.92 },
      { midi: N.E5, beats: 1.5, velocity: 1.0, gate: 0.94 },
      { midi: N.F5, beats: 0.5, velocity: 1.0, gate: 0.92 },
      { midi: N.E5, beats: 1.0, velocity: 0.96, gate: 0.92 },
      { midi: N.D5, beats: 1.0, velocity: 0.98, gate: 0.95 },
    ],
    harmonyNotes: [
      { midi: N.D3, beats: 4.0, velocity: 0.64 },
      { midi: N.A2, beats: 4.0, velocity: 0.62 },
      { midi: N.Bb2, beats: 4.0, velocity: 0.64 },
      { midi: N.D3, beats: 4.0, velocity: 0.64 },
      { midi: N.F2, beats: 2.0, velocity: 0.62 },
      { midi: N.G2, beats: 2.0, velocity: 0.64 },
      { midi: N.A2, beats: 2.0, velocity: 0.66 },
      { midi: N.D2, beats: 2.0, velocity: 0.68 },
    ],
  },
  {
    id: 'throne_room',
    title: 'The Throne Room & End Title (Yavin IV Ceremony)',
    subtitle: 'John Williams · London Symphony Orchestra (1977 OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars: Episode IV – A New Hope (The Throne Room & End Title)',
    eraTag: 'High Sovereign Investiture · Rebel Triumph · Hall of Fame',
    bpm: 98,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0511%20The%20Throne%20Room%20%20End%20Title.mp3',
      'https://archive.org/download/StarWarsJohnWilliamsTheThroneRoomEndTitle/Star%20Wars%20-%20John%20Williams%20-%20The%20Throne%20Room%20End%20Title.mp3',
      'https://archive.org/download/tvtunes_31434/Star%20Wars%20-%20Return%20of%20the%20Jedi%20-%20Victory%20Celebration%20-%20End%20Title.mp3',
    ],
    leadVoice: 'brass_fanfare',
    harmonyVoice: 'orchestral_strings',
    leadNotes: [
      // Pickup C4 -> F4 - F4 - G4 - A4 - Bb4 - C5 - A4 - F4
      { midi: N.C4, beats: 1.0, velocity: 0.88, gate: 0.88 },
      { midi: N.F4, beats: 1.5, velocity: 0.96, gate: 0.92 },
      { midi: N.F4, beats: 0.5, velocity: 0.9, gate: 0.86 },
      { midi: N.G4, beats: 1.0, velocity: 0.92, gate: 0.9 },
      { midi: N.A4, beats: 1.0, velocity: 0.95, gate: 0.9 },
      { midi: N.Bb4, beats: 1.0, velocity: 0.96, gate: 0.92 },
      { midi: N.C5, beats: 1.0, velocity: 1.0, gate: 0.92 },
      { midi: N.A4, beats: 1.5, velocity: 0.94, gate: 0.92 },
      { midi: N.F4, beats: 0.5, velocity: 0.88, gate: 0.88 },
      // Soaring leap: D5 - C5 - Bb4 - A4 - G4 - F4 - G4 - C4
      { midi: N.D5, beats: 2.0, velocity: 1.0, gate: 0.94 },
      { midi: N.C5, beats: 1.0, velocity: 0.96, gate: 0.92 },
      { midi: N.Bb4, beats: 1.0, velocity: 0.94, gate: 0.9 },
      { midi: N.A4, beats: 1.0, velocity: 0.94, gate: 0.9 },
      { midi: N.G4, beats: 1.0, velocity: 0.92, gate: 0.9 },
      { midi: N.F4, beats: 1.0, velocity: 0.92, gate: 0.9 },
      { midi: N.G4, beats: 2.0, velocity: 0.94, gate: 0.92 },
      { midi: N.C4, beats: 1.0, velocity: 0.86, gate: 0.88 },
      // Final triumphant cadence: F4 - A4 - C5 - D5 -Eb5 - D5 - C5 - F5
      { midi: N.F4, beats: 1.0, velocity: 0.92, gate: 0.9 },
      { midi: N.A4, beats: 1.0, velocity: 0.95, gate: 0.9 },
      { midi: N.C5, beats: 1.5, velocity: 0.98, gate: 0.92 },
      { midi: N.D5, beats: 0.5, velocity: 0.96, gate: 0.9 },
      { midi: N.C5, beats: 1.0, velocity: 0.96, gate: 0.9 },
      { midi: N.F5, beats: 3.0, velocity: 1.0, gate: 0.95 },
    ],
    harmonyNotes: [
      { midi: N.C3, beats: 1.0, velocity: 0.56 },
      { midi: N.F2, beats: 4.0, velocity: 0.64 },
      { midi: N.Bb2, beats: 2.0, velocity: 0.62 },
      { midi: N.F2, beats: 2.0, velocity: 0.64 },
      { midi: N.Bb2, beats: 4.0, velocity: 0.64 },
      { midi: N.F2, beats: 2.0, velocity: 0.62 },
      { midi: N.C3, beats: 3.0, velocity: 0.64 },
      { midi: N.F2, beats: 2.0, velocity: 0.64 },
      { midi: N.C3, beats: 3.0, velocity: 0.64 },
      { midi: N.F2, beats: 3.0, velocity: 0.68 },
    ],
  },
  {
    id: 'yodas_theme',
    title: 'Yoda’s Theme (Luminous Beings Are We)',
    subtitle: 'John Williams · London Symphony Orchestra (1980 OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars: Episode V – The Empire Strikes Back (Yoda’s Theme)',
    eraTag: 'Jedi Master Lineage · Dagobah · Ahch-To · Force Wisdom',
    bpm: 76,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0702%20Yoda%27s%20Theme.mp3',
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0704%20Yoda%20And%20The%20Force.mp3',
    ],
    leadVoice: 'french_horn',
    harmonyVoice: 'warm_pad',
    leadNotes: [
      { midi: N.G4, beats: 0.5, velocity: 0.8, gate: 0.94 },
      { midi: N.E4, beats: 0.5, velocity: 0.8, gate: 0.94 },
      { midi: N.F4, beats: 0.5, velocity: 0.84, gate: 0.94 },
      { midi: N.G4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.A4, beats: 1.5, velocity: 0.92, gate: 0.96 },
      { midi: N.G4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.C5, beats: 3.0, velocity: 0.96, gate: 0.96 },
      { midi: N.B4, beats: 0.5, velocity: 0.88, gate: 0.94 },
      { midi: N.A4, beats: 0.5, velocity: 0.86, gate: 0.94 },
      { midi: N.G4, beats: 1.0, velocity: 0.9, gate: 0.95 },
      { midi: N.F4, beats: 1.0, velocity: 0.88, gate: 0.95 },
      { midi: N.E4, beats: 1.0, velocity: 0.86, gate: 0.95 },
      { midi: N.D4, beats: 1.0, velocity: 0.84, gate: 0.95 },
      { midi: N.G4, beats: 3.0, velocity: 0.92, gate: 0.96 },
      { midi: N.E4, beats: 0.5, velocity: 0.82, gate: 0.94 },
      { midi: N.F4, beats: 0.5, velocity: 0.86, gate: 0.94 },
      { midi: N.G4, beats: 1.0, velocity: 0.9, gate: 0.95 },
      { midi: N.A4, beats: 1.0, velocity: 0.92, gate: 0.95 },
      { midi: N.B4, beats: 1.0, velocity: 0.94, gate: 0.95 },
      { midi: N.C5, beats: 1.5, velocity: 0.98, gate: 0.96 },
      { midi: N.D5, beats: 0.5, velocity: 0.96, gate: 0.94 },
      { midi: N.C5, beats: 3.0, velocity: 0.96, gate: 0.96 },
    ],
    harmonyNotes: [
      { midi: null, beats: 2.0 },
      { midi: N.F3, beats: 2.0, velocity: 0.52 },
      { midi: N.C3, beats: 4.0, velocity: 0.54 },
      { midi: N.D3, beats: 2.0, velocity: 0.52 },
      { midi: N.E3, beats: 2.0, velocity: 0.52 },
      { midi: N.G2, beats: 4.0, velocity: 0.54 },
      { midi: N.A2, beats: 2.0, velocity: 0.54 },
      { midi: N.F2, beats: 2.0, velocity: 0.54 },
      { midi: N.G2, beats: 2.0, velocity: 0.56 },
      { midi: N.C3, beats: 3.0, velocity: 0.58 },
    ],
  },
  {
    id: 'rogue_one_hope',
    title: 'Imperial Attack & Rebel Hope (Death Star Suite)',
    subtitle: 'John Williams · London Symphony Orchestra (Film OST)',
    composer: 'John Williams · London Symphony Orchestra',
    filmSource: 'Star Wars Original Motion Picture Soundtrack (Imperial Attack)',
    eraTag: 'Inquisitorius Scrutiny · Hidden Path · Early Rebellion',
    bpm: 96,
    audioUrls: [
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0403%20Imperial%20Attack.mp3',
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0504%20The%20Death%20Star%20%20The%20Stormtroopers.mp3',
      'https://archive.org/download/tvtunes_23446/Star%20Wars%20-%20Revenge%20of%20the%20Sith%20-%20Execute%20Order%2066.mp3',
    ],
    leadVoice: 'imperial_brass',
    harmonyVoice: 'orchestral_strings',
    leadNotes: [
      // Imperial Suite motif: C4 - G4 - Eb4 - C4 - Ab4 - G4
      { midi: N.C4, beats: 1.0, velocity: 0.9, gate: 0.85 },
      { midi: N.G4, beats: 1.5, velocity: 0.96, gate: 0.88 },
      { midi: N.Eb4, beats: 0.5, velocity: 0.92, gate: 0.84 },
      { midi: N.C4, beats: 1.0, velocity: 0.9, gate: 0.85 },
      { midi: N.Ab4, beats: 1.5, velocity: 0.98, gate: 0.88 },
      { midi: N.G4, beats: 2.5, velocity: 0.95, gate: 0.9 },
      // Soaring Rebel Hope motif: G4 - C5 - D5 - Eb5 - D5 - C5 - Bb4 - G4
      { midi: N.G4, beats: 1.0, velocity: 0.88, gate: 0.92 },
      { midi: N.C5, beats: 2.0, velocity: 0.96, gate: 0.95 },
      { midi: N.D5, beats: 1.0, velocity: 0.96, gate: 0.94 },
      { midi: N.Eb5, beats: 2.0, velocity: 1.0, gate: 0.96 },
      { midi: N.D5, beats: 1.0, velocity: 0.96, gate: 0.94 },
      { midi: N.C5, beats: 1.0, velocity: 0.94, gate: 0.94 },
      { midi: N.Bb4, beats: 1.5, velocity: 0.92, gate: 0.94 },
      { midi: N.G4, beats: 2.5, velocity: 0.9, gate: 0.95 },
      // Final resolve: Ab4 - Bb4 - C5 - Eb5 - D5 - C5
      { midi: N.Ab4, beats: 1.0, velocity: 0.9, gate: 0.94 },
      { midi: N.Bb4, beats: 1.0, velocity: 0.92, gate: 0.94 },
      { midi: N.C5, beats: 1.5, velocity: 0.96, gate: 0.95 },
      { midi: N.Eb5, beats: 0.5, velocity: 0.98, gate: 0.94 },
      { midi: N.D5, beats: 1.0, velocity: 0.94, gate: 0.94 },
      { midi: N.C5, beats: 3.0, velocity: 0.96, gate: 0.96 },
    ],
    harmonyNotes: [
      { midi: N.C2, beats: 4.0, velocity: 0.64 },
      { midi: N.F2, beats: 2.0, velocity: 0.62 },
      { midi: N.G2, beats: 2.0, velocity: 0.64 },
      { midi: N.C3, beats: 4.0, velocity: 0.6 },
      { midi: N.Ab2, beats: 4.0, velocity: 0.62 },
      { midi: N.Eb2, beats: 4.0, velocity: 0.62 },
      { midi: N.Ab2, beats: 2.0, velocity: 0.62 },
      { midi: N.G2, beats: 2.0, velocity: 0.64 },
      { midi: N.C2, beats: 4.0, velocity: 0.66 },
    ],
  },
  {
    id: 'march_of_the_resistance',
    title: 'March of the Resistance',
    subtitle: 'John Williams · Symphonic Film Recording (2015 OST)',
    composer: 'John Williams',
    filmSource: 'Star Wars: Episode VII – The Force Awakens (Original Soundtrack)',
    eraTag: 'Rise of the First Order · Resistance Starfighters',
    bpm: 118,
    audioUrls: [
      'https://archive.org/download/john-williams-march-of-the-resistance-audio-only/john-williams-march-of-the-resistance-audio-only.mp3',
      'https://archive.org/download/0413BinarySunsetAlternate_201707/0510%20The%20Battle%20Of%20Yavin%20(Launch%20From%20The%20Fourth%20Moon%20%20X-Wings%20Draw%20Fire%20%20Use%20The%20Force).mp3',
    ],
    leadVoice: 'brass_fanfare',
    harmonyVoice: 'bass_pulse',
    leadNotes: [
      // Driving A minor march: A4 - B4 - C5 - A4 - E5 - D5 - C5 - B4
      { midi: N.A4, beats: 1.0, velocity: 0.94, gate: 0.82 },
      { midi: N.B4, beats: 0.5, velocity: 0.9, gate: 0.8 },
      { midi: N.C5, beats: 0.5, velocity: 0.92, gate: 0.8 },
      { midi: N.A4, beats: 1.0, velocity: 0.94, gate: 0.84 },
      { midi: N.E5, beats: 1.0, velocity: 1.0, gate: 0.86 },
      { midi: N.D5, beats: 1.0, velocity: 0.96, gate: 0.84 },
      { midi: N.C5, beats: 1.0, velocity: 0.94, gate: 0.84 },
      { midi: N.B4, beats: 2.0, velocity: 0.92, gate: 0.88 },
      // Second phrase: A4 - G#4 - A4 - B4 - C5 - D5 - E5 - C5 - A4
      { midi: N.A4, beats: 0.75, velocity: 0.92, gate: 0.8 },
      { midi: N.Ab4, beats: 0.25, velocity: 0.88, gate: 0.8 },
      { midi: N.A4, beats: 1.0, velocity: 0.94, gate: 0.84 },
      { midi: N.B4, beats: 1.0, velocity: 0.94, gate: 0.84 },
      { midi: N.C5, beats: 1.0, velocity: 0.96, gate: 0.85 },
      { midi: N.D5, beats: 1.0, velocity: 0.98, gate: 0.85 },
      { midi: N.E5, beats: 1.5, velocity: 1.0, gate: 0.88 },
      { midi: N.C5, beats: 0.5, velocity: 0.94, gate: 0.84 },
      { midi: N.A4, beats: 2.0, velocity: 0.96, gate: 0.9 },
    ],
    harmonyNotes: [
      { midi: N.A2, beats: 1.0, velocity: 0.72, gate: 0.7 },
      { midi: N.E2, beats: 1.0, velocity: 0.68, gate: 0.7 },
      { midi: N.A2, beats: 1.0, velocity: 0.72, gate: 0.7 },
      { midi: N.C3, beats: 1.0, velocity: 0.7, gate: 0.7 },
      { midi: N.D3, beats: 2.0, velocity: 0.72, gate: 0.75 },
      { midi: N.E2, beats: 2.0, velocity: 0.74, gate: 0.78 },
      { midi: N.A2, beats: 1.0, velocity: 0.72, gate: 0.7 },
      { midi: N.E2, beats: 1.0, velocity: 0.68, gate: 0.7 },
      { midi: N.F2, beats: 2.0, velocity: 0.72, gate: 0.75 },
      { midi: N.E2, beats: 2.0, velocity: 0.74, gate: 0.75 },
      { midi: N.A2, beats: 3.0, velocity: 0.76, gate: 0.82 },
    ],
  },
];

export function getStarWarsTrackById(id: StarWarsTrackId): StarWarsTrackDef {
  return STAR_WARS_TRACKS.find((t) => t.id === id) ?? STAR_WARS_TRACKS[0];
}

/**
 * Infers the appropriate planet soundscape biome from a planet ID.
 */
export function resolvePlanetAmbienceBiome(planetId?: string): PlanetAmbienceBiome {
  const pid = (planetId ?? '').toLowerCase();
  if (
    pid.includes('tatooine') ||
    pid.includes('jakku') ||
    pid.includes('jedha') ||
    pid.includes('korriban') ||
    pid.includes('moraband') ||
    pid.includes('ryloth') ||
    pid.includes('mygeeto')
  ) {
    return 'desert_wind';
  }
  if (
    pid.includes('mustafar') ||
    pid.includes('mandalore') ||
    pid.includes('kuat') ||
    pid.includes('geonosis') ||
    pid.includes('sullust') ||
    pid.includes('corellia') ||
    pid.includes('nevarro')
  ) {
    return 'volcanic_forge';
  }
  if (
    pid.includes('kamino') ||
    pid.includes('mon_cala') ||
    pid.includes('scarif') ||
    pid.includes('ahch_to') ||
    pid.includes('manaan') ||
    pid.includes('naboo')
  ) {
    return 'ocean_rain';
  }
  if (
    pid.includes('dagobah') ||
    pid.includes('kashyyyk') ||
    pid.includes('tython') ||
    pid.includes('ilum') ||
    pid.includes('dantooine') ||
    pid.includes('yavin') ||
    pid.includes('endor') ||
    pid.includes('onderon') ||
    pid.includes('lothal') ||
    pid.includes('felucia') ||
    pid.includes('takodana') ||
    pid.includes('thyferra') ||
    pid.includes('umbara')
  ) {
    return 'force_forest';
  }
  return 'ecumenopolis';
}

/**
 * Resolves the most fitting Star Wars musical theme based on current game context
 * when the player has selected 'auto' (Adaptive Score).
 */
export function resolveAdaptiveStarWarsTrack(ctx: AdaptiveMusicContext): StarWarsTrackId {
  if (!ctx || ctx.phase === 'title') {
    return 'main_title';
  }

  if (ctx.phase === 'gameover') {
    return 'throne_room';
  }

  const theme = ctx.scene && themeFor(ctx.scene);
  if (theme && (ctx.scene?.stage !== 'Surface' || !ctx.inCombatOrCrisis)) return theme;

  const faction = (ctx.factionId ?? '').toLowerCase();
  const era = (ctx.eraId ?? '').toLowerCase();
  const planet = (ctx.planetId ?? '').toLowerCase();

  if (ctx.inCombatOrCrisis) {
    if (era === 'clone_wars' || era === 'late_republic' || (ctx.forceSensitive && (ctx.forceAlignment ?? 0) <= -20)) {
      return 'battle_of_the_heroes';
    }
    return 'duel_of_the_fates';
  }

  if ((ctx.inquisitorScrutiny ?? 0) >= 50) {
    return 'rogue_one_hope';
  }

  if (
    faction.includes('mandalorian') ||
    faction.includes('bounty') ||
    planet === 'mandalore'
  ) {
    return 'mandalorian_theme';
  }

  if (
    ctx.inUnderworldOrCantina ||
    faction.includes('hutt') ||
    faction.includes('syndicate') ||
    faction.includes('crimson') ||
    faction.includes('smuggler') ||
    faction.includes('pirate') ||
    (ctx.criminalRecord ?? 0) >= 3
  ) {
    return 'cantina_band';
  }

  if (
    faction.includes('resistance') ||
    ((era === 'rise_of_first_order' || era === 'rise_of_the_first_order') &&
      !faction.includes('first_order'))
  ) {
    return 'march_of_the_resistance';
  }

  if (
    faction.includes('empire') ||
    faction.includes('imperial') ||
    faction.includes('first_order') ||
    faction.includes('sith') ||
    (ctx.forceSensitive && (ctx.forceAlignment ?? 0) <= -35) ||
    era === 'reign_of_empire' ||
    era === 'reign_of_the_empire'
  ) {
    return 'imperial_march';
  }

  if (
    ctx.forceOrderTitle === 'Jedi Grand Master' ||
    ctx.forceOrderTitle === 'Jedi Master' ||
    planet === 'dagobah' ||
    planet === 'ahch_to'
  ) {
    return 'yodas_theme';
  }

  if (
    faction.includes('jedi') ||
    faction.includes('je_daii') ||
    (ctx.forceSensitive && (ctx.forceAlignment ?? 0) >= 20) ||
    era === 'dawn_of_jedi' ||
    era === 'dawn_of_the_jedi' ||
    era === 'high_republic' ||
    era === 'new_jedi_order'
  ) {
    return 'force_theme';
  }

  if (era === 'mandalorian_wars' || era === 'old_republic') {
    return 'duel_of_the_fates';
  }

  if (era === 'late_republic' || era === 'clone_wars') {
    return 'across_the_stars';
  }

  return 'main_title';
}

// ============================================================================
// Persistent Music & Planet Ambience State & Subscriptions
// ============================================================================

let musicEnabledState: boolean | null = null;
let selectedTrackState: StarWarsTrackSelection | null = null;
let musicVolumeState: number | null = null;
let musicPlaybackModeState: MusicPlaybackMode | null = null;
let musicStreamStatusState: MusicStreamStatus = 'idle';
let ambienceEnabledState: boolean | null = null;
let selectedAmbienceState: 'auto' | PlanetAmbienceBiome | null = null;
let currentContext: AdaptiveMusicContext = { phase: 'title' };
let activePlayingTrackId: StarWarsTrackId = 'main_title';
let isCurrentlyPlaying = false;

// Optional user-loaded custom local audio files per track (blob URLs)
const customTrackAudioUrls = new Map<StarWarsTrackId, { url: string; fileName: string }>();

const stateListeners = new Set<() => void>();

function notifyMusicListeners(): void {
  stateListeners.forEach((fn) => fn());
}

export function subscribeMusicState(listener: () => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function getMusicPlaybackMode(): MusicPlaybackMode {
  if (musicPlaybackModeState !== null) return musicPlaybackModeState;
  try {
    const raw = localStorage.getItem(MUSIC_MODE_KEY);
    musicPlaybackModeState = raw === 'holo_synth' ? 'holo_synth' : 'movie_ost';
  } catch {
    musicPlaybackModeState = 'movie_ost';
  }
  return musicPlaybackModeState;
}

export function setMusicPlaybackMode(mode: MusicPlaybackMode): void {
  musicPlaybackModeState = mode;
  try {
    localStorage.setItem(MUSIC_MODE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
  if (isMusicEnabled() && !isSoundMuted()) {
    restartMusicWithTrack(activePlayingTrackId);
  } else {
    stopMusicEngine();
  }
  notifyMusicListeners();
}

export function getMusicStreamStatus(): MusicStreamStatus {
  return musicStreamStatusState;
}

export function setCustomTrackAudioFile(
  trackId: StarWarsTrackId,
  blobUrl: string,
  fileName: string
): void {
  const prev = customTrackAudioUrls.get(trackId);
  if (prev && prev.url.startsWith('blob:') && prev.url !== blobUrl) {
    try {
      URL.revokeObjectURL(prev.url);
    } catch {
      // Ignore revoke errors
    }
  }
  customTrackAudioUrls.set(trackId, { url: blobUrl, fileName });
  if (activePlayingTrackId === trackId && isMusicEnabled() && !isSoundMuted()) {
    restartMusicWithTrack(trackId);
  }
  notifyMusicListeners();
}

export function clearCustomTrackAudioFile(trackId: StarWarsTrackId): void {
  const prev = customTrackAudioUrls.get(trackId);
  if (prev && prev.url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(prev.url);
    } catch {
      // Ignore
    }
  }
  customTrackAudioUrls.delete(trackId);
  if (activePlayingTrackId === trackId && isMusicEnabled() && !isSoundMuted()) {
    restartMusicWithTrack(trackId);
  }
  notifyMusicListeners();
}

export function getCustomTrackAudioName(trackId: StarWarsTrackId): string | null {
  return customTrackAudioUrls.get(trackId)?.fileName ?? null;
}

export function isMusicEnabled(): boolean {
  if (musicEnabledState !== null) return musicEnabledState;
  try {
    const raw = localStorage.getItem(MUSIC_ENABLED_KEY);
    musicEnabledState = raw === null ? true : raw === '1';
  } catch {
    musicEnabledState = true;
  }
  return musicEnabledState;
}

export function setMusicEnabled(enabled: boolean): void {
  musicEnabledState = enabled;
  try {
    localStorage.setItem(MUSIC_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
  if (enabled && !isSoundMuted()) {
    startMusicEngine();
  } else {
    stopMusicEngine();
  }
  notifyMusicListeners();
}

export function isPlanetAmbienceEnabled(): boolean {
  if (ambienceEnabledState !== null) return ambienceEnabledState;
  try {
    const raw = localStorage.getItem(AMBIENCE_ENABLED_KEY);
    ambienceEnabledState = raw === '1';
  } catch {
    ambienceEnabledState = false;
  }
  return ambienceEnabledState;
}

export function setPlanetAmbienceEnabled(enabled: boolean): void {
  ambienceEnabledState = enabled;
  try {
    localStorage.setItem(AMBIENCE_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore
  }
  if (enabled && !isSoundMuted()) {
    startPlanetAmbienceNode();
  } else {
    stopPlanetAmbienceNode();
  }
  notifyMusicListeners();
}

export function getSelectedAmbienceBiome(): 'auto' | PlanetAmbienceBiome {
  if (selectedAmbienceState !== null) return selectedAmbienceState;
  try {
    const raw = localStorage.getItem(AMBIENCE_BIOME_KEY) as 'auto' | PlanetAmbienceBiome | null;
    if (raw === 'auto' || (raw && PLANET_AMBIENCE_BIOMES.some((b) => b.id === raw))) {
      selectedAmbienceState = raw;
    } else {
      selectedAmbienceState = 'auto';
    }
  } catch {
    selectedAmbienceState = 'auto';
  }
  return selectedAmbienceState;
}

export function setSelectedAmbienceBiome(selection: 'auto' | PlanetAmbienceBiome): void {
  selectedAmbienceState = selection;
  try {
    localStorage.setItem(AMBIENCE_BIOME_KEY, selection);
  } catch {
    // Ignore
  }
  if (isPlanetAmbienceEnabled() && !isSoundMuted()) {
    startPlanetAmbienceNode();
  }
  notifyMusicListeners();
}

export function getActiveAmbienceDef(): PlanetAmbienceDef {
  const sel = getSelectedAmbienceBiome();
  const effectiveId =
    sel !== 'auto' ? sel : currentContext.scene ? ambienceFor(currentContext.scene) :
      resolvePlanetAmbienceBiome(currentContext.planetId);
  if (sel==='auto' && currentContext.scene) {
    const {stage,sky,light}=currentContext.scene;
    return { id:effectiveId, name:descriptions[stage], subtitle:light+' · '+skies[sky][0], samplePlanets:'' };
  }
  return (
    PLANET_AMBIENCE_BIOMES.find((b) => b.id === effectiveId) ??
    PLANET_AMBIENCE_BIOMES[0]
  );
}

export function getSelectedMusicTrack(): StarWarsTrackSelection {
  if (selectedTrackState !== null) return selectedTrackState;
  try {
    const raw = localStorage.getItem(MUSIC_TRACK_KEY) as StarWarsTrackSelection | null;
    if (
      raw === 'auto' ||
      (raw && STAR_WARS_TRACKS.some((t) => t.id === raw))
    ) {
      selectedTrackState = raw;
    } else {
      selectedTrackState = 'auto';
    }
  } catch {
    selectedTrackState = 'auto';
  }
  return selectedTrackState;
}

export function setSelectedMusicTrack(selection: StarWarsTrackSelection): void {
  selectedTrackState = selection;
  try {
    localStorage.setItem(MUSIC_TRACK_KEY, selection);
  } catch {
    // Ignore storage errors
  }
  const targetTrackId =
    selection === 'auto' ? resolveAdaptiveStarWarsTrack(currentContext) : selection;
  const trackChanged = targetTrackId !== activePlayingTrackId;
  activePlayingTrackId = targetTrackId;

  if (isMusicEnabled() && !isSoundMuted()) {
    if (trackChanged || !isCurrentlyPlaying) {
      restartMusicWithTrack(targetTrackId);
    }
  }
  notifyMusicListeners();
}

export function stepNextMusicTrack(): StarWarsTrackSelection {
  const order: StarWarsTrackSelection[] = [
    'auto',
    ...STAR_WARS_TRACKS.map((t) => t.id),
  ];
  const current = getSelectedMusicTrack();
  const idx = order.indexOf(current);
  const next = order[(idx + 1) % order.length];
  setSelectedMusicTrack(next);
  return next;
}

export function getMusicVolume(): number {
  if (musicVolumeState !== null) return musicVolumeState;
  try {
    const raw = localStorage.getItem(MUSIC_VOLUME_KEY);
    const parsed = raw !== null ? Number(raw) : 0.55;
    musicVolumeState = Number.isFinite(parsed)
      ? Math.max(0.05, Math.min(1, parsed))
      : 0.55;
  } catch {
    musicVolumeState = 0.55;
  }
  return musicVolumeState;
}

export function setMusicVolume(volume: number): void {
  const clamped = Math.max(0.05, Math.min(1, volume));
  musicVolumeState = clamped;
  try {
    localStorage.setItem(MUSIC_VOLUME_KEY, String(clamped));
  } catch {
    // Ignore storage errors
  }
  updateMasterMusicGain();
  if (ambienceLevel && musicAudioCtx) {
    ambienceLevel.gain.gain.setTargetAtTime(clamped * ambienceLevel.scale, musicAudioCtx.currentTime, 0.06);
  }
  notifyMusicListeners();
}

export function getActivePlayingTrack(): StarWarsTrackDef {
  const sel = getSelectedMusicTrack();
  const effectiveId =
    sel === 'auto' ? resolveAdaptiveStarWarsTrack(currentContext) : sel;
  activePlayingTrackId = effectiveId;
  return getStarWarsTrackById(effectiveId);
}

export function isMusicActivelyPlaying(): boolean {
  return isCurrentlyPlaying && isMusicEnabled() && !isSoundMuted();
}

// Resolve overlays by priority so dismissing a battle or viewer restores the underlying location.
let baseContext: AdaptiveMusicContext = {phase:'title'};
const overlays = new Map<symbol,{priority:number;cue:Cue}>();
let scheduled = false;
function refreshScene() {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => { scheduled=false; mixContext(); });
}
export function mountScene(cue:Cue, priority:number) {
  const key=Symbol();
  overlays.set(key,{priority,cue});
  refreshScene();
  return () => { overlays.delete(key); refreshScene(); };
}
export function setMusicContext(nextContext: AdaptiveMusicContext): void {
  baseContext={...nextContext};
  mixContext();
}
function mixContext() {
  const prevPlanet = currentContext.planetId;
  const prevScene=currentContext.scene;
  const top=Array.from(overlays.values()).sort((a,b)=>b.priority-a.priority)[0];
  currentContext = {...baseContext,scene:baseContext.phase==='playing' ? top?.cue ?? baseContext.scene : undefined};
  const scene=currentContext.scene;
  const changed=prevScene?.stage!==scene?.stage || prevScene?.light!==scene?.light || prevScene?.sky!==scene?.sky;
  if (getSelectedMusicTrack() === 'auto') {
    const resolved = resolveAdaptiveStarWarsTrack(currentContext);
    if (resolved !== activePlayingTrackId) {
      activePlayingTrackId = resolved;
      if (isCurrentlyPlaying && isMusicEnabled() && !isSoundMuted()) {
        restartMusicWithTrack(resolved);
      }
      notifyMusicListeners();
    }
  }
  if (
    (changed || prevPlanet !== currentContext.planetId) &&
    getSelectedAmbienceBiome() === 'auto' &&
    !isSoundMuted()
  ) {
    if (isPlanetAmbienceEnabled()) startPlanetAmbienceNode();
    notifyMusicListeners();
  }
}

// ============================================================================
// Movie OST HTML5 Audio Streamer & Web Audio Synthesizer Fallback
// ============================================================================

let movieAudioElement: HTMLAudioElement | null = null;
let movieAudioTrackId: StarWarsTrackId | null = null;
let movieAudioCandidateIndex = 0;
let movieAudioRequestGeneration = 0;

let musicAudioCtx: AudioContext | null = null;
let masterMusicGain: GainNode | null = null;
let reverbSendGain: GainNode | null = null;
let schedulerTimerId: ReturnType<typeof setInterval> | null = null;

// Active Planet Ambience nodes
let ambienceStopFn: (() => void) | null = null;

let leadCursorIndex = 0;
let leadNextNoteTime = 0;
let harmonyCursorIndex = 0;
let harmonyNextNoteTime = 0;

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function getOrCreateMovieAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!movieAudioElement) {
    try {
      movieAudioElement = new Audio();
      movieAudioElement.loop = true;
      movieAudioElement.preload = 'auto';
      movieAudioElement.volume = getMusicVolume();
    } catch {
      return null;
    }
  }
  return movieAudioElement;
}

function stopMovieAudioElement(): void {
  movieAudioRequestGeneration += 1;
  if (!movieAudioElement) return;
  try {
    movieAudioElement.onplaying = null;
    movieAudioElement.oncanplay = null;
    movieAudioElement.onerror = null;
    movieAudioElement.pause();
  } catch {
    // Ignore pause errors
  }
}

function stopSynthScheduler(): void {
  if (schedulerTimerId) {
    clearInterval(schedulerTimerId);
    schedulerTimerId = null;
  }
  if (musicAudioCtx && masterMusicGain) {
    try {
      masterMusicGain.gain.setTargetAtTime(0.0001, musicAudioCtx.currentTime, 0.03);
    } catch {
      // Ignore
    }
  }
}

function startSynthPlayback(status: 'holo_synth' | 'synth_fallback'): void {
  stopMovieAudioElement();
  const ctx = getOrCreateMusicContext();
  if (!ctx) return;

  musicStreamStatusState = status;
  if (!isCurrentlyPlaying || !schedulerTimerId) {
    isCurrentlyPlaying = true;
    leadCursorIndex = 0;
    harmonyCursorIndex = 0;
    leadNextNoteTime = ctx.currentTime + 0.05;
    harmonyNextNoteTime = ctx.currentTime + 0.05;
  }

  updateMasterMusicGain();

  if (!schedulerTimerId) {
    scheduleLookaheadNotes();
    schedulerTimerId = setInterval(scheduleLookaheadNotes, 160);
  }
  notifyMusicListeners();
}

function startMovieOstPlayback(trackId: StarWarsTrackId, forceReload = false): void {
  stopSynthScheduler();
  const audio = getOrCreateMovieAudioElement();
  if (!audio) {
    startSynthPlayback('synth_fallback');
    return;
  }

  const track = getStarWarsTrackById(trackId);
  const customOverride = customTrackAudioUrls.get(trackId);
  const candidates: Array<{ url: string; isCustom: boolean }> = [];
  if (customOverride) {
    candidates.push({ url: customOverride.url, isCustom: true });
  }
  for (const url of track.audioUrls) {
    candidates.push({ url, isCustom: false });
  }

  if (candidates.length === 0) {
    startSynthPlayback('synth_fallback');
    return;
  }

  // If the exact same track is already loaded and paused, just resume it
  if (
    !forceReload &&
    movieAudioTrackId === trackId &&
    audio.src &&
    movieAudioCandidateIndex < candidates.length
  ) {
    audio.volume = isMusicEnabled() && !isSoundMuted() ? getMusicVolume() : 0;
    const activeCand = candidates[movieAudioCandidateIndex];
    const playPromise = audio.play();
    isCurrentlyPlaying = true;
    musicStreamStatusState = activeCand?.isCustom ? 'custom_file' : 'streaming_ost';
    notifyMusicListeners();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err: unknown) => {
        const errName = (err as { name?: string })?.name ?? '';
        if (errName === 'NotAllowedError') {
          isCurrentlyPlaying = false;
          musicStreamStatusState = 'idle';
          notifyMusicListeners();
        }
      });
    }
    return;
  }

  movieAudioTrackId = trackId;
  movieAudioCandidateIndex = 0;
  const generation = ++movieAudioRequestGeneration;

  const tryLoadCandidate = (index: number) => {
    if (generation !== movieAudioRequestGeneration) return;
    if (!isMusicEnabled() || isSoundMuted()) return;

    if (index >= candidates.length) {
      // All movie OST streams failed (e.g., offline airplane mode) -> fall back to synth
      startSynthPlayback('synth_fallback');
      return;
    }

    movieAudioCandidateIndex = index;
    const candidate = candidates[index];
    musicStreamStatusState = 'loading';
    isCurrentlyPlaying = true;
    notifyMusicListeners();

    audio.onplaying = () => {
      if (generation !== movieAudioRequestGeneration) return;
      isCurrentlyPlaying = true;
      musicStreamStatusState = candidate.isCustom ? 'custom_file' : 'streaming_ost';
      notifyMusicListeners();
    };

    audio.onerror = () => {
      if (generation !== movieAudioRequestGeneration) return;
      tryLoadCandidate(index + 1);
    };

    try {
      audio.pause();
      audio.src = candidate.url;
      audio.loop = true;
      audio.volume = isMusicEnabled() && !isSoundMuted() ? getMusicVolume() : 0;
      audio.load();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          if (generation !== movieAudioRequestGeneration) return;
          const errName = (err as { name?: string })?.name ?? '';
          if (errName === 'NotAllowedError') {
            // Browser blocked autoplay prior to first user interaction; keep track armed
            isCurrentlyPlaying = false;
            musicStreamStatusState = 'idle';
            notifyMusicListeners();
            return;
          }
          if (errName === 'AbortError') {
            return;
          }
          tryLoadCandidate(index + 1);
        });
      }
    } catch {
      tryLoadCandidate(index + 1);
    }
  };

  tryLoadCandidate(0);
}

function getOrCreateMusicContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!musicAudioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    try {
      musicAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (musicAudioCtx && !masterMusicGain) {
    masterMusicGain = musicAudioCtx.createGain();
    masterMusicGain.gain.setValueAtTime(
      getMusicVolume() * 0.24,
      musicAudioCtx.currentTime
    );
    masterMusicGain.connect(musicAudioCtx.destination);

    try {
      reverbSendGain = musicAudioCtx.createGain();
      reverbSendGain.gain.setValueAtTime(0.22, musicAudioCtx.currentTime);

      const delayA = musicAudioCtx.createDelay(1.0);
      delayA.delayTime.setValueAtTime(0.19, musicAudioCtx.currentTime);
      const feedbackA = musicAudioCtx.createGain();
      feedbackA.gain.setValueAtTime(0.28, musicAudioCtx.currentTime);
      const dampFilter = musicAudioCtx.createBiquadFilter();
      dampFilter.type = 'lowpass';
      dampFilter.frequency.setValueAtTime(1600, musicAudioCtx.currentTime);

      reverbSendGain.connect(delayA);
      delayA.connect(dampFilter);
      dampFilter.connect(feedbackA);
      feedbackA.connect(delayA);
      dampFilter.connect(masterMusicGain);
    } catch {
      reverbSendGain = null;
    }
  }
  if (musicAudioCtx.state === 'suspended') {
    musicAudioCtx.resume().catch(() => {});
  }
  return musicAudioCtx;
}

function updateMasterMusicGain(): void {
  if (movieAudioElement) {
    try {
      movieAudioElement.volume =
        isMusicEnabled() && !isSoundMuted() ? getMusicVolume() : 0;
    } catch {
      // Ignore volume assignment errors
    }
  }
  if (!musicAudioCtx || !masterMusicGain) return;
  const synthActive =
    getMusicPlaybackMode() === 'holo_synth' ||
    musicStreamStatusState === 'synth_fallback' ||
    musicStreamStatusState === 'holo_synth';
  const target =
    synthActive && isMusicEnabled() && !isSoundMuted()
      ? getMusicVolume() * 0.24
      : 0.0001;
  masterMusicGain.gain.setTargetAtTime(target, musicAudioCtx.currentTime, 0.04);
}

let cachedAmbienceNoiseBuffer: AudioBuffer | null = null;
let cachedAmbienceNoiseSampleRate = 0;

function getOrCreateAmbienceNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (
    cachedAmbienceNoiseBuffer &&
    cachedAmbienceNoiseSampleRate === ctx.sampleRate
  ) {
    return cachedAmbienceNoiseBuffer;
  }
  const bufferSize = ctx.sampleRate * 3;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let lastOut = 0, seed = 701;
  for (let i = 0; i < bufferSize; i++) {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    const white = seed/2147483648 - 1;
    lastOut = (lastOut + 0.03 * white) / 1.03;
    data[i] = lastOut * 3.2;
  }
  cachedAmbienceNoiseBuffer = noiseBuffer;
  cachedAmbienceNoiseSampleRate = ctx.sampleRate;
  return noiseBuffer;
}

let ambienceLevel: {gain:GainNode;scale:number}|undefined;
function startPlanetAmbienceNode(): void {
  stopPlanetAmbienceNode();
  if (typeof window === 'undefined' || !isPlanetAmbienceEnabled() || isSoundMuted()) {
    return;
  }
  const ctx = getOrCreateMusicContext();
  if (!ctx) return;

  try {
    const biome = getActiveAmbienceDef().id;
    const now = ctx.currentTime;

    const noiseBuffer = getOrCreateAmbienceNoiseBuffer(ctx);

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const droneOsc = ctx.createOscillator();
    const droneGain = ctx.createGain();
    const outGain = ctx.createGain();

    const cue=getSelectedAmbienceBiome()==='auto' ? currentContext.scene : undefined;
    const mix=cue && soundscape(cue);
    const scale=0.075*(mix?.[4] ?? 1);
    ambienceLevel={gain:outGain,scale};
    const baseVol = getMusicVolume() * scale;
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.linearRampToValueAtTime(baseVol, now + 0.4);

    if (mix) {
      const [center,sweep,rate,pitch]=mix;
      filter.type = center < 300 ? 'lowpass' : 'bandpass';
      filter.frequency.setValueAtTime(center,now);
      filter.Q.setValueAtTime(1.4,now);
      lfo.frequency.setValueAtTime(rate,now);
      lfoGain.gain.setValueAtTime(sweep,now);
      droneOsc.type = center < 300 ? 'triangle' : 'sine';
      droneOsc.frequency.setValueAtTime(pitch,now);
      droneGain.gain.setValueAtTime(0.14,now);
    } else if (biome === 'desert_wind') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.setValueAtTime(2.8, now);
      lfo.frequency.setValueAtTime(0.18, now);
      lfoGain.gain.setValueAtTime(220, now);
      droneOsc.type = 'sine';
      droneOsc.frequency.setValueAtTime(146.8, now); // D3 warm desert horizon
      droneGain.gain.setValueAtTime(0.12, now);
    } else if (biome === 'volcanic_forge') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(190, now);
      filter.Q.setValueAtTime(1.5, now);
      lfo.frequency.setValueAtTime(0.28, now);
      lfoGain.gain.setValueAtTime(85, now);
      droneOsc.type = 'sawtooth';
      droneOsc.frequency.setValueAtTime(65.4, now); // C2 deep tectonic rumble
      droneGain.gain.setValueAtTime(0.18, now);
    } else if (biome === 'ocean_rain') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(780, now);
      filter.Q.setValueAtTime(1.1, now);
      lfo.frequency.setValueAtTime(0.14, now);
      lfoGain.gain.setValueAtTime(380, now);
      droneOsc.type = 'triangle';
      droneOsc.frequency.setValueAtTime(110, now);
      droneGain.gain.setValueAtTime(0.08, now);
    } else if (biome === 'force_forest') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(540, now);
      filter.Q.setValueAtTime(3.2, now);
      lfo.frequency.setValueAtTime(0.22, now);
      lfoGain.gain.setValueAtTime(180, now);
      droneOsc.type = 'sine';
      droneOsc.frequency.setValueAtTime(528, now); // Crystalline Kyber harmonic
      droneGain.gain.setValueAtTime(0.09, now);
    } else {
      // ecumenopolis: Coruscant sub-orbital skylane hum
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);
      filter.Q.setValueAtTime(2.0, now);
      lfo.frequency.setValueAtTime(0.32, now);
      lfoGain.gain.setValueAtTime(140, now);
      droneOsc.type = 'triangle';
      droneOsc.frequency.setValueAtTime(98, now); // G2 reactor hum
      droneGain.gain.setValueAtTime(0.16, now);
    }

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    noiseSource.connect(filter);
    droneOsc.connect(droneGain);
    droneGain.connect(filter);
    filter.connect(outGain);
    outGain.connect(ctx.destination);

    noiseSource.start(now);
    lfo.start(now);
    droneOsc.start(now);

    ambienceStopFn = () => {
      try {
        const time=ctx.currentTime;
        const end=time+(isSoundMuted() || !isPlanetAmbienceEnabled() ? 0 : 0.12);
        outGain.gain.cancelScheduledValues(time);
        outGain.gain.setValueAtTime(outGain.gain.value,time);
        outGain.gain.linearRampToValueAtTime(0,end);
        noiseSource.onended=()=>outGain.disconnect();
        noiseSource.stop(end);
        lfo.stop(end);
        droneOsc.stop(end);
      } catch {
        // Ignore already stopped
      }
    };
  } catch {
    ambienceStopFn = null;
  }
}

function stopPlanetAmbienceNode(): void {
  ambienceLevel=undefined;
  if (ambienceStopFn) {
    ambienceStopFn();
    ambienceStopFn = null;
  }
}

function synthesizeStarWarsNote(
  ctx: AudioContext,
  voice: InstrumentVoice,
  midi: number,
  startTime: number,
  durationSec: number,
  velocity = 0.85,
  gate = 0.88
): void {
  if (!masterMusicGain) return;

  const freq = midiToHz(midi);
  const noteGateSec = Math.max(0.06, durationSec * gate);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc2Gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  let peakGain = 0.22 * velocity;
  let attack = 0.03;
  let decay = 0.12;
  let sustainRatio = 0.72;
  let release = 0.14;
  let useVibrato = false;

  switch (voice) {
    case 'brass_fanfare': {
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc2.detune.setValueAtTime(7, startTime);
      osc2Gain.gain.setValueAtTime(0.55, startTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 1.8, startTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.min(4200, freq * 4.5),
        startTime + 0.06
      );
      filter.frequency.exponentialRampToValueAtTime(
        Math.min(2600, freq * 2.8),
        startTime + noteGateSec
      );
      filter.Q.setValueAtTime(1.4, startTime);
      attack = 0.025;
      decay = 0.1;
      sustainRatio = 0.78;
      release = 0.14;
      useVibrato = noteGateSec >= 0.45;
      break;
    }
    case 'french_horn': {
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc2.detune.setValueAtTime(-5, startTime);
      osc2Gain.gain.setValueAtTime(0.38, startTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 1.3, startTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.min(2200, freq * 2.9),
        startTime + 0.09
      );
      filter.Q.setValueAtTime(1.2, startTime);
      attack = 0.055;
      decay = 0.16;
      sustainRatio = 0.82;
      release = 0.22;
      useVibrato = true;
      break;
    }
    case 'imperial_brass': {
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc2.detune.setValueAtTime(9, startTime);
      osc2Gain.gain.setValueAtTime(0.5, startTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq * 2.0, startTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.min(3600, freq * 3.8),
        startTime + 0.04
      );
      filter.Q.setValueAtTime(1.6, startTime);
      attack = 0.018;
      decay = 0.09;
      sustainRatio = 0.75;
      release = 0.11;
      break;
    }
    case 'choral_brass': {
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc2.detune.setValueAtTime(11, startTime);
      osc2Gain.gain.setValueAtTime(0.65, startTime);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(2400, freq * 2.4), startTime);
      filter.Q.setValueAtTime(0.95, startTime);
      attack = 0.02;
      decay = 0.08;
      sustainRatio = 0.8;
      release = 0.14;
      useVibrato = noteGateSec >= 0.4;
      break;
    }
    case 'mando_recorder': {
      osc1.type = 'triangle';
      osc2.type = 'square';
      osc2.detune.setValueAtTime(14, startTime);
      osc2Gain.gain.setValueAtTime(0.28, startTime);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(2200, freq * 2.2), startTime);
      filter.Q.setValueAtTime(2.2, startTime);
      peakGain = 0.24 * velocity;
      attack = 0.018;
      decay = 0.09;
      sustainRatio = 0.78;
      release = 0.16;
      useVibrato = true;
      break;
    }
    case 'cantina_reed': {
      osc1.type = 'square';
      osc2.type = 'triangle';
      osc2.detune.setValueAtTime(6, startTime);
      osc2Gain.gain.setValueAtTime(0.45, startTime);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(Math.min(2500, freq * 2.5), startTime);
      filter.Q.setValueAtTime(1.5, startTime);
      peakGain = 0.19 * velocity;
      attack = 0.012;
      decay = 0.07;
      sustainRatio = 0.65;
      release = 0.08;
      useVibrato = noteGateSec >= 0.35;
      break;
    }
    case 'orchestral_strings':
    case 'warm_pad': {
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc2.detune.setValueAtTime(-8, startTime);
      osc2Gain.gain.setValueAtTime(0.6, startTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(1400, freq * 2.4), startTime);
      filter.Q.setValueAtTime(0.7, startTime);
      peakGain = 0.14 * velocity;
      attack = 0.09;
      decay = 0.2;
      sustainRatio = 0.85;
      release = 0.28;
      break;
    }
    case 'bass_pulse': {
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc2.detune.setValueAtTime(4, startTime);
      osc2Gain.gain.setValueAtTime(0.32, startTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(650, freq * 3.2), startTime);
      filter.Q.setValueAtTime(1.1, startTime);
      peakGain = 0.2 * velocity;
      attack = 0.015;
      decay = 0.08;
      sustainRatio = 0.6;
      release = 0.1;
      break;
    }
  }

  osc1.frequency.setValueAtTime(freq, startTime);
  osc2.frequency.setValueAtTime(freq, startTime);

  let lfo: OscillatorNode | null = null;
  if (useVibrato) {
    try {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(5.2, startTime);
      lfoGain.gain.setValueAtTime(3.2, startTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);
      lfo.start(startTime + 0.08);
      lfo.stop(startTime + noteGateSec + release);
    } catch {
      lfo = null;
    }
  }

  const sustainLevel = Math.max(0.001, peakGain * sustainRatio);
  amp.gain.setValueAtTime(0.0001, startTime);
  amp.gain.linearRampToValueAtTime(peakGain, startTime + attack);
  amp.gain.exponentialRampToValueAtTime(
    sustainLevel,
    startTime + attack + decay
  );
  amp.gain.setValueAtTime(
    sustainLevel,
    Math.max(startTime + attack + decay, startTime + noteGateSec)
  );
  amp.gain.exponentialRampToValueAtTime(
    0.0001,
    startTime + noteGateSec + release
  );

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(amp);
  amp.connect(masterMusicGain);
  if (reverbSendGain && voice !== 'bass_pulse') {
    amp.connect(reverbSendGain);
  }

  const stopAt = startTime + noteGateSec + release + 0.02;
  osc1.onended = () => {
    try {
      amp.disconnect();
      filter.disconnect();
      osc1.disconnect();
      osc2.disconnect();
      osc2Gain.disconnect();
    } catch {
      // Ignore already disconnected
    }
  };
  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(stopAt);
  osc2.stop(stopAt);
}

function scheduleLookaheadNotes(): void {
  if (!isCurrentlyPlaying || !isMusicEnabled() || isSoundMuted()) return;
  const ctx = getOrCreateMusicContext();
  if (!ctx) return;

  const track = getStarWarsTrackById(activePlayingTrackId);
  const secondsPerBeat = 60 / track.bpm;
  const lookaheadWindowSec = 0.42;
  const now = ctx.currentTime;

  if (leadNextNoteTime < now - 0.5) {
    leadNextNoteTime = now + 0.04;
  }
  if (harmonyNextNoteTime < now - 0.5) {
    harmonyNextNoteTime = now + 0.04;
  }

  while (leadNextNoteTime < now + lookaheadWindowSec) {
    const ev = track.leadNotes[leadCursorIndex % track.leadNotes.length];
    const durSec = ev.beats * secondsPerBeat;
    if (ev.midi !== null) {
      synthesizeStarWarsNote(
        ctx,
        track.leadVoice,
        ev.midi,
        leadNextNoteTime,
        durSec,
        ev.velocity ?? 0.9,
        ev.gate ?? 0.88
      );
    }
    leadNextNoteTime += durSec;
    leadCursorIndex = (leadCursorIndex + 1) % track.leadNotes.length;
  }

  while (harmonyNextNoteTime < now + lookaheadWindowSec) {
    const ev = track.harmonyNotes[harmonyCursorIndex % track.harmonyNotes.length];
    const durSec = ev.beats * secondsPerBeat;
    if (ev.midi !== null) {
      synthesizeStarWarsNote(
        ctx,
        track.harmonyVoice,
        ev.midi,
        harmonyNextNoteTime,
        durSec,
        ev.velocity ?? 0.6,
        ev.gate ?? 0.92
      );
    }
    harmonyNextNoteTime += durSec;
    harmonyCursorIndex = (harmonyCursorIndex + 1) % track.harmonyNotes.length;
  }
}

export function startMusicEngine(): void {
  if (typeof window === 'undefined') return;
  if (!isMusicEnabled() || isSoundMuted()) return;

  const sel = getSelectedMusicTrack();
  activePlayingTrackId =
    sel === 'auto' ? resolveAdaptiveStarWarsTrack(currentContext) : sel;

  if (getMusicPlaybackMode() === 'movie_ost') {
    startMovieOstPlayback(activePlayingTrackId, false);
  } else {
    startSynthPlayback('holo_synth');
  }

  if (isPlanetAmbienceEnabled()) {
    startPlanetAmbienceNode();
  }
  notifyMusicListeners();
}

export function stopMusicEngine(): void {
  isCurrentlyPlaying = false;
  musicStreamStatusState = 'idle';
  stopMovieAudioElement();
  stopSynthScheduler();
  notifyMusicListeners();
}

function restartMusicWithTrack(trackId: StarWarsTrackId): void {
  activePlayingTrackId = trackId;
  if (typeof window === 'undefined') return;
  if (!isMusicEnabled() || isSoundMuted()) return;

  if (getMusicPlaybackMode() === 'movie_ost') {
    startMovieOstPlayback(trackId, true);
  } else {
    leadCursorIndex = 0;
    harmonyCursorIndex = 0;
    const ctx = getOrCreateMusicContext();
    if (ctx) {
      leadNextNoteTime = ctx.currentTime + 0.06;
      harmonyNextNoteTime = ctx.currentTime + 0.06;
    }
    startSynthPlayback('holo_synth');
  }
}

let autoStartInstalled = false;

export function installMusicAutoStart(): () => void {
  if (typeof window === 'undefined' || autoStartInstalled) {
    return () => {};
  }
  autoStartInstalled = true;

  const onFirstGesture = () => {
    if (!isSoundMuted()) {
      if (isMusicEnabled() && !isCurrentlyPlaying) {
        startMusicEngine();
      }
      if (isPlanetAmbienceEnabled() && !ambienceStopFn) {
        startPlanetAmbienceNode();
      }
    }
  };

  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true });

  const unsubMute = subscribeSoundMute((muted) => {
    if (muted) {
      stopMusicEngine();
      stopPlanetAmbienceNode();
    } else {
      if (isMusicEnabled()) {
        startMusicEngine();
      }
      if (isPlanetAmbienceEnabled()) {
        startPlanetAmbienceNode();
      }
    }
    notifyMusicListeners();
  });

  return () => {
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
    unsubMute();
    stopPlanetAmbienceNode();
    stopMusicEngine();
    autoStartInstalled = false;
  };
}

