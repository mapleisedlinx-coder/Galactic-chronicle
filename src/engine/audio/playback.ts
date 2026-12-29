import { descriptions, skies } from '../immersion';
import type { Cue } from '../immersion';
import { ShuffleBag } from './shuffle';
import { loadStoredLocalMusic, saveStoredLocalMusic, deleteStoredLocalMusic } from './localLibrary';
import { ambienceFor, soundscape } from '../sceneAudio';
import { isSoundMuted, subscribeSoundMute } from '../sound';
import {
  PLANET_AMBIENCE_BIOMES,
  STAR_WARS_TRACKS,
  getStarWarsTrackById,
  resolveAdaptiveStarWarsTrack,
  resolvePlanetAmbienceBiome,
} from './tracks';
import type {
  AdaptiveMusicContext,
  InstrumentVoice,
  MusicPlaybackMode,
  MusicStreamStatus,
  PlanetAmbienceBiome,
  PlanetAmbienceDef,
  StarWarsTrackDef,
  StarWarsTrackId,
  StarWarsTrackSelection,
} from './tracks';

// The newly hosted public browser game accepts user-provided audio only.
export const HOSTED_WEB_LOCAL_AUDIO = (import.meta as unknown as {env?: Record<string,unknown>}).env?.VITE_HOSTED_WEB === '1';

const MUSIC_ENABLED_KEY = 'galactic_chronicle_music_enabled';

const MUSIC_TRACK_KEY = 'galactic_chronicle_music_track';

const MUSIC_VOLUME_KEY = 'galactic_chronicle_music_volume';

const MUSIC_MODE_KEY = 'galactic_chronicle_music_mode';
const MUSIC_SHUFFLE_KEY = 'galactic_chronicle_music_shuffle';
const LOCAL_ACTIVE_KEY = 'galactic_chronicle_local_music_active';

const AMBIENCE_ENABLED_KEY = 'galactic_chronicle_ambience_enabled';

const AMBIENCE_BIOME_KEY = 'galactic_chronicle_ambience_biome';

// ============================================================================
// Persistent Music & Planet Ambience State & Subscriptions
// ============================================================================
let musicEnabledState: boolean | null = null;

let selectedTrackState: StarWarsTrackSelection | null = null;

let musicVolumeState: number | null = null;

let musicPlaybackModeState: MusicPlaybackMode | null = null;
let musicShuffleState: boolean | null = null;
const shuffleBag = new ShuffleBag<StarWarsTrackId>();
const localShuffleBag = new ShuffleBag<string>();

// User-selected files remain on the device. Never upload these files,
// request other recordings, or persist ephemeral object URLs.
export interface LocalMusicTrack {
  id: string;
  name: string;
}
const localTracks = new Map<string, LocalMusicTrack & { url: string; signature: string }>();
let activeLocalTrackId: string | null = null;
function localMusicId(signature: string): string {
  let hash = 2166136261;
  for (const char of signature) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return 'local-' + (hash >>> 0).toString(36);
}
let localPendingWrites = 0;
let localStorageState: 'loading' | 'persistent' | 'session' = 'loading';
let localRestorePromise: Promise<void> | undefined;
const localRemovedBeforeRestore = new Set<string>();

function persistActiveLocalTrack(id: string | null): void {
  activeLocalTrackId = id;
  try {
    if (id) localStorage.setItem(LOCAL_ACTIVE_KEY, id);
    else localStorage.removeItem(LOCAL_ACTIVE_KEY);
  } catch { /* selection still works */ }
}

export function getLocalMusicStorageStatus() {
  return localStorageState === 'persistent' && localPendingWrites > 0 ? 'loading' : localStorageState;
}

function localStorageFailed(): void {
  localStorageState = 'session';
  notifyMusicListeners();
}

/** Hydrate only local files; if the browser denies storage, allow session
 * playback and inform the user. Calling this twice never duplicates files. */
export function restoreLocalMusicLibrary(): Promise<void> {
  return localRestorePromise ??= (async () => {
    let savedId: string | null = null;
    try { savedId = localStorage.getItem(LOCAL_ACTIVE_KEY); } catch { /* ignore */ }
    try {
      for (const track of await loadStoredLocalMusic()) {
        if (!track || !(track.file instanceof Blob) || typeof track.id !== 'string' ||
          typeof track.name !== 'string' || typeof track.signature !== 'string' ||
          localRemovedBeforeRestore.has(track.id)) continue;
        if ([...localTracks.values()].some(entry => entry.signature === track.signature)) continue;
        localTracks.set(track.id, {
          id: track.id, name: track.name, signature: track.signature, url: URL.createObjectURL(track.file),
        });
      }
      localStorageState = 'persistent';
    } catch {
      localStorageState = 'session';
    }
    if (!activeLocalTrackId) {
      persistActiveLocalTrack(savedId && localTracks.has(savedId) ? savedId : localTracks.keys().next().value ?? null);
    }
    localShuffleBag.reset();
    if (getMusicPlaybackMode() === 'local_files' && isMusicEnabled() && !isSoundMuted()) {
      if (activeLocalTrackId && !isCurrentlyPlaying) startLocalMusicPlayback();
      else if (!activeLocalTrackId) {
        setMusicEnabled(false);
        setMusicPlaybackMode('holo_synth');
      }
    }
    notifyMusicListeners();
  })();
}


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
  if (HOSTED_WEB_LOCAL_AUDIO) return 'local_files';
  if (musicPlaybackModeState !== null) return musicPlaybackModeState;
  try {
    const raw = localStorage.getItem(MUSIC_MODE_KEY);
    musicPlaybackModeState = raw === 'local_files' || raw === 'holo_synth' ? raw : 'movie_ost';
  } catch {
    musicPlaybackModeState = 'movie_ost';
  }
  return musicPlaybackModeState;
}

export function setMusicPlaybackMode(mode: MusicPlaybackMode): void {
  if (HOSTED_WEB_LOCAL_AUDIO && mode !== 'local_files') return;
  if (mode === 'local_files' && !localTracks.size) return;
  const changed = getMusicPlaybackMode() !== mode;
  musicPlaybackModeState = mode;
  try {
    localStorage.setItem(MUSIC_MODE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
  if (mode !== 'local_files') {
    if (isMusicShuffleEnabled() && getSelectedMusicTrack() === 'auto') {
      persistMusicTrack(resolveAdaptiveStarWarsTrack(currentContext));
    }
    activePlayingTrackId = getActivePlayingTrack().id;
  }
  if (changed) {
    shuffleBag.reset();
    localShuffleBag.reset();
  }
  if (isMusicEnabled() && !isSoundMuted()) {
    if (mode === 'local_files') startLocalMusicPlayback(true);
    else restartMusicWithTrack(activePlayingTrackId);
  } else {
    stopMusicEngine();
  }
  notifyMusicListeners();
}

export function isMusicShuffleEnabled(): boolean {
  if (musicShuffleState === null) {
    try { musicShuffleState = localStorage.getItem(MUSIC_SHUFFLE_KEY) === '1'; }
    catch { musicShuffleState = false; }
  }
  return musicShuffleState;
}

export function setMusicShuffleEnabled(enabled: boolean): void {
  if (enabled === isMusicShuffleEnabled()) return;
  musicShuffleState = enabled;
  try { localStorage.setItem(MUSIC_SHUFFLE_KEY, enabled ? '1' : '0'); }
  catch { /* preferences still work for this session */ }
  shuffleBag.reset();
  localShuffleBag.reset();
  // Shuffle and adaptive selection are distinct modes. Keep the current
  // score, then let it finish instead of interrupting it on scene changes.
  if (enabled && getMusicPlaybackMode() !== 'local_files' && getSelectedMusicTrack() === 'auto') {
    activePlayingTrackId = resolveAdaptiveStarWarsTrack(currentContext);
    persistMusicTrack(activePlayingTrackId);
  }
  if (movieAudioElement) {
    movieAudioElement.loop = getMusicPlaybackMode() !== 'local_files' && !enabled;
  }
  notifyMusicListeners();
}

export function getLocalMusicTracks(): LocalMusicTrack[] {
  return [...localTracks.values()].map(({ id, name }) => ({ id, name }));
}

export function getActiveLocalMusicTrack(): LocalMusicTrack | null {
  const track = activeLocalTrackId ? localTracks.get(activeLocalTrackId) : undefined;
  return track ? { id: track.id, name: track.name } : null;
}

export function addLocalMusicFiles(files: Iterable<File>): number {
  let added = 0;
  for (const file of files) {
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(file.name)) continue;
    const signature = `${file.name}:${file.size}:${file.lastModified}`;
    if ([...localTracks.values()].some(track => track.signature === signature)) continue;
    try {
      const url = URL.createObjectURL(file);
      let id = localMusicId(signature);
      while (localTracks.has(id)) id += '-';
      localRemovedBeforeRestore.delete(id);
      localTracks.set(id, { id, name: file.name, signature, url });
      if (!activeLocalTrackId) persistActiveLocalTrack(id);
      localPendingWrites++;
      void restoreLocalMusicLibrary().then(() => {
        if (localTracks.has(id)) return saveStoredLocalMusic({ id, name: file.name, signature, file });
      }).catch(localStorageFailed).finally(() => { localPendingWrites--; notifyMusicListeners(); });
      added++;
    } catch { /* unavailable object URL: leave the current playlist intact */ }
  }
  if (added) {
    localShuffleBag.reset();
    if (getMusicPlaybackMode() !== 'local_files') setMusicPlaybackMode('local_files');
    else notifyMusicListeners();
  }
  return added;
}

export function selectLocalMusicTrack(id: string): void {
  if (!localTracks.has(id)) return;
  const changed = activeLocalTrackId !== id;
  persistActiveLocalTrack(id);
  if (getMusicPlaybackMode() !== 'local_files') setMusicPlaybackMode('local_files');
  else if (changed && isMusicEnabled() && !isSoundMuted()) startLocalMusicPlayback(true);
  notifyMusicListeners();
}

export function removeLocalMusicTrack(id: string): void {
  const track = localTracks.get(id);
  if (!track) return;
  const current = activeLocalTrackId === id;
  localTracks.delete(id);
  localRemovedBeforeRestore.add(id);
  localPendingWrites++;
  void restoreLocalMusicLibrary().then(() => {
    if (!localTracks.has(id)) return deleteStoredLocalMusic(id);
  }).catch(localStorageFailed).finally(() => { localPendingWrites--; notifyMusicListeners(); });
  localShuffleBag.reset();
  if (current) {
    persistActiveLocalTrack(localTracks.keys().next().value ?? null);
    if (getMusicPlaybackMode() === 'local_files') {
      if (activeLocalTrackId && isMusicEnabled() && !isSoundMuted()) {
        startLocalMusicPlayback(true);
      } else if (!activeLocalTrackId) {
        // Do not unexpectedly switch to a network stream after removing the
        // last local recording. Pause, leaving the user to choose another mode.
        setMusicEnabled(false);
        setMusicPlaybackMode('holo_synth');
      }
    }
  }
  URL.revokeObjectURL(track.url);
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
    musicEnabledState = raw === null ? !HOSTED_WEB_LOCAL_AUDIO : raw === '1';
  } catch {
    musicEnabledState = !HOSTED_WEB_LOCAL_AUDIO;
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

function persistMusicTrack(selection: StarWarsTrackSelection): void {
  selectedTrackState = selection;
  try { localStorage.setItem(MUSIC_TRACK_KEY, selection); }
  catch { /* Ignore storage errors */ }
}

export function setSelectedMusicTrack(selection: StarWarsTrackSelection): void {
  if (selection === 'auto') setMusicShuffleEnabled(false);
  persistMusicTrack(selection);
  const targetTrackId =
    selection === 'auto' ? resolveAdaptiveStarWarsTrack(currentContext) : selection;
  const trackChanged = targetTrackId !== activePlayingTrackId;
  activePlayingTrackId = targetTrackId;

  if (getMusicPlaybackMode() !== 'local_files' && isMusicEnabled() && !isSoundMuted()) {
    if (trackChanged || !isCurrentlyPlaying) {
      restartMusicWithTrack(targetTrackId);
    }
  }
  notifyMusicListeners();
}

export function stepNextMusicTrack(): StarWarsTrackSelection {
  if (getMusicPlaybackMode() === 'local_files') {
    const order = [...localTracks.keys()];
    const current = activeLocalTrackId;
    const next = isMusicShuffleEnabled()
      ? localShuffleBag.next(order, current)
      : order[(order.indexOf(current ?? '') + 1) % order.length];
    if (next) {
      persistActiveLocalTrack(next);
      if (isMusicEnabled() && !isSoundMuted()) startLocalMusicPlayback(true);
      notifyMusicListeners();
    }
    return getSelectedMusicTrack();
  }
  if (isMusicShuffleEnabled()) {
    const next = shuffleBag.next(STAR_WARS_TRACKS.map(t => t.id), activePlayingTrackId);
    if (next) {
      setSelectedMusicTrack(next);
      return next;
    }
  }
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
  if (getMusicPlaybackMode() !== 'local_files' && !isMusicShuffleEnabled() && getSelectedMusicTrack() === 'auto') {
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

let movieAudioTrackId: string | null = null;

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
    movieAudioElement.onended = null;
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
  if (HOSTED_WEB_LOCAL_AUDIO) return;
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

function startLocalMusicPlayback(forceReload = false): void {
  if (!isMusicEnabled() || isSoundMuted()) return;
  stopSynthScheduler();
  const track = activeLocalTrackId ? localTracks.get(activeLocalTrackId) : undefined;
  const audio = getOrCreateMovieAudioElement();
  if (!audio || !track) return;
  const resume = !forceReload && movieAudioTrackId === track.id && audio.src === track.url;
  const generation = ++movieAudioRequestGeneration;
  movieAudioTrackId = track.id;
  movieAudioCandidateIndex = 0;
  const fail = (error?: unknown) => {
    if (generation !== movieAudioRequestGeneration) return;
    const name = (error as { name?: string })?.name;
    if (name === 'AbortError') return;
    isCurrentlyPlaying = false;
    musicStreamStatusState = name === 'NotAllowedError' ? 'idle' : 'local_error';
    notifyMusicListeners();
  };
  audio.onplaying = () => {
    if (generation !== movieAudioRequestGeneration) return;
    isCurrentlyPlaying = true;
    musicStreamStatusState = 'custom_file';
    notifyMusicListeners();
  };
  audio.onerror = () => fail();
  audio.onended = () => {
    if (generation === movieAudioRequestGeneration && isMusicEnabled() && !isSoundMuted()) stepNextMusicTrack();
  };
  try {
    audio.loop = false;
    audio.volume = getMusicVolume();
    musicStreamStatusState = 'loading';
    isCurrentlyPlaying = true;
    if (!resume) {
      audio.pause();
      audio.src = track.url;
      audio.load();
    }
    audio.play()?.catch(fail);
  } catch (error) { fail(error); }
  notifyMusicListeners();
}

function startMovieOstPlayback(trackId: StarWarsTrackId, forceReload = false): void {
  if (HOSTED_WEB_LOCAL_AUDIO) return;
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
    const generation = ++movieAudioRequestGeneration;
    audio.loop = !isMusicShuffleEnabled();
    audio.onplaying = () => {
      if (generation !== movieAudioRequestGeneration) return;
      isCurrentlyPlaying = true;
      musicStreamStatusState = candidates[movieAudioCandidateIndex]?.isCustom ? 'custom_file' : 'streaming_ost';
      notifyMusicListeners();
    };
    audio.onerror = () => {
      if (generation === movieAudioRequestGeneration) startMovieOstPlayback(trackId, true);
    };
    audio.onended = () => {
      if (generation === movieAudioRequestGeneration && isMusicShuffleEnabled() && isMusicEnabled() && !isSoundMuted()) stepNextMusicTrack();
    };
    audio.volume = isMusicEnabled() && !isSoundMuted() ? getMusicVolume() : 0;
    const activeCand = candidates[movieAudioCandidateIndex];
    const playPromise = audio.play();
    isCurrentlyPlaying = true;
    musicStreamStatusState = activeCand?.isCustom ? 'custom_file' : 'streaming_ost';
    notifyMusicListeners();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err: unknown) => {
        if (generation !== movieAudioRequestGeneration) return;
        const errName = (err as { name?: string })?.name ?? '';
        if (errName === 'NotAllowedError') {
          isCurrentlyPlaying = false;
          musicStreamStatusState = 'idle';
          notifyMusicListeners();
        } else if (errName !== 'AbortError') {
          startMovieOstPlayback(trackId, true);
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
      audio.loop = !isMusicShuffleEnabled();
      audio.onended = () => {
        if (generation === movieAudioRequestGeneration && isMusicShuffleEnabled() && isMusicEnabled() && !isSoundMuted()) stepNextMusicTrack();
      };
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

  const shuffle = isMusicShuffleEnabled();
  while (leadNextNoteTime < now + lookaheadWindowSec && (!shuffle || leadCursorIndex < track.leadNotes.length)) {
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
    leadCursorIndex = shuffle ? leadCursorIndex + 1 : (leadCursorIndex + 1) % track.leadNotes.length;
  }

  while (harmonyNextNoteTime < now + lookaheadWindowSec && (!shuffle || harmonyCursorIndex < track.harmonyNotes.length)) {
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
    harmonyCursorIndex = shuffle ? harmonyCursorIndex + 1 : (harmonyCursorIndex + 1) % track.harmonyNotes.length;
  }
  if (shuffle && leadCursorIndex >= track.leadNotes.length && harmonyCursorIndex >= track.harmonyNotes.length
    && now >= Math.max(leadNextNoteTime, harmonyNextNoteTime) + 0.2) {
    stepNextMusicTrack();
  }
}

export function startMusicEngine(): void {
  if (typeof window === 'undefined') return;
  if (!isMusicEnabled() || isSoundMuted()) return;

  let sel = getSelectedMusicTrack();
  if (getMusicPlaybackMode() !== 'local_files' && isMusicShuffleEnabled() && sel === 'auto') {
    sel = resolveAdaptiveStarWarsTrack(currentContext);
    persistMusicTrack(sel);
  }
  activePlayingTrackId =
    sel === 'auto' ? resolveAdaptiveStarWarsTrack(currentContext) : sel;

  if (getMusicPlaybackMode() === 'local_files') {
    void restoreLocalMusicLibrary();
    startLocalMusicPlayback();
  } else if (getMusicPlaybackMode() === 'movie_ost') {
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

  if (getMusicPlaybackMode() === 'local_files') {
    startLocalMusicPlayback(true);
  } else if (getMusicPlaybackMode() === 'movie_ost') {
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
  void restoreLocalMusicLibrary();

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
