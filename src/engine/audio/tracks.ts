import type { Cue } from '../immersion';
import { themeFor } from '../sceneAudio';
import { EXPANDED_STAR_WARS_TRACKS } from './expandedTracks';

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
  | 'march_of_the_resistance'
  | 'princess_leias_theme'
  | 'the_asteroid_field'
  | 'han_solo_and_the_princess'
  | 'luke_and_leia'
  | 'parade_of_the_ewoks'
  | 'the_forest_battle'
  | 'victory_celebration'
  | 'anakins_theme'
  | 'love_pledge_and_the_arena'
  | 'anakins_betrayal'
  | 'reys_theme'
  | 'the_jedi_steps';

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

export type MusicPlaybackMode = 'movie_ost' | 'holo_synth' | 'local_files';

export type MusicStreamStatus =
  | 'idle'
  | 'loading'
  | 'streaming_ost'
  | 'custom_file'
  | 'local_error'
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
  ...EXPANDED_STAR_WARS_TRACKS,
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
