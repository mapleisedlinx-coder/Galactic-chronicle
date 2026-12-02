import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Globe2,
  Music,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getActiveAmbienceDef,
  getActivePlayingTrack,
  getMusicVolume,
  getSelectedAmbienceBiome,
  getSelectedMusicTrack,
  isMusicActivelyPlaying,
  isMusicEnabled,
  isPlanetAmbienceEnabled,
  PLANET_AMBIENCE_BIOMES,
  setMusicEnabled,
  setMusicVolume,
  setPlanetAmbienceEnabled,
  setSelectedAmbienceBiome,
  setSelectedMusicTrack,
  STAR_WARS_TRACKS,
  startMusicEngine,
  stepNextMusicTrack,
  subscribeMusicState,
  type PlanetAmbienceBiome,
  type StarWarsTrackSelection,
} from '../engine/music';
import { isSoundMuted, playDatapadTone, setSoundMuted } from '../engine/sound';

interface MusicPlayerControlProps {
  /** Compact header pill vs full menu card */
  variant?: 'compact' | 'panel';
}

export const MusicPlayerControl: React.FC<MusicPlayerControlProps> = ({
  variant = 'compact',
}) => {
  const [enabled, setEnabled] = useState<boolean>(() => isMusicEnabled());
  const [playing, setPlaying] = useState<boolean>(() => isMusicActivelyPlaying());
  const [selection, setSelection] = useState<StarWarsTrackSelection>(() =>
    getSelectedMusicTrack()
  );
  const [activeTrack, setActiveTrack] = useState(() => getActivePlayingTrack());
  const [volume, setVolume] = useState<number>(() => getMusicVolume());
  const [ambienceEnabled, setAmbienceEnabled] = useState<boolean>(() =>
    isPlanetAmbienceEnabled()
  );
  const [ambienceSelection, setAmbienceSelection] = useState<
    'auto' | PlanetAmbienceBiome
  >(() => getSelectedAmbienceBiome());
  const [activeAmbience, setActiveAmbience] = useState(() =>
    getActiveAmbienceDef()
  );
  const [popoverOpen, setPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => {
      setEnabled(isMusicEnabled());
      setPlaying(isMusicActivelyPlaying());
      setSelection(getSelectedMusicTrack());
      setActiveTrack(getActivePlayingTrack());
      setVolume(getMusicVolume());
      setAmbienceEnabled(isPlanetAmbienceEnabled());
      setAmbienceSelection(getSelectedAmbienceBiome());
      setActiveAmbience(getActiveAmbienceDef());
    };
    sync();
    return subscribeMusicState(sync);
  }, []);

  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [popoverOpen]);

  const handleTogglePlay = () => {
    if (isSoundMuted()) {
      setSoundMuted(false);
    }
    if (!enabled) {
      setMusicEnabled(true);
      startMusicEngine();
    } else if (!playing) {
      startMusicEngine();
    } else {
      setMusicEnabled(false);
    }
  };

  const handleSelectTrack = (nextSelection: StarWarsTrackSelection) => {
    playDatapadTone('tap');
    if (isSoundMuted()) {
      setSoundMuted(false);
    }
    if (!enabled) {
      setMusicEnabled(true);
    }
    setSelectedMusicTrack(nextSelection);
    startMusicEngine();
  };

  const handleNextTrack = () => {
    playDatapadTone('nav');
    if (isSoundMuted()) {
      setSoundMuted(false);
    }
    if (!enabled) {
      setMusicEnabled(true);
    }
    stepNextMusicTrack();
    startMusicEngine();
  };

  const handleToggleAmbience = () => {
    playDatapadTone('tap');
    if (isSoundMuted()) {
      setSoundMuted(false);
    }
    setPlanetAmbienceEnabled(!ambienceEnabled);
  };

  const handleSelectAmbience = (nextBiome: 'auto' | PlanetAmbienceBiome) => {
    playDatapadTone('tap');
    if (isSoundMuted()) {
      setSoundMuted(false);
    }
    if (!ambienceEnabled) {
      setPlanetAmbienceEnabled(true);
    }
    setSelectedAmbienceBiome(nextBiome);
  };

  if (variant === 'panel') {
    return (
      <div
        data-testid="music-player-panel"
        className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E0A43E]">
              <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Star Wars Holo-Symphony (12 Themes)</span>
            </div>
            <div className="text-xs font-semibold text-white truncate mt-0.5">
              {activeTrack.title}
            </div>
            <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
              {selection === 'auto' ? 'Auto Adaptive Score · ' : ''}
              {activeTrack.subtitle}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="music-panel-toggle-btn"
              onClick={handleTogglePlay}
              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors ${
                enabled && playing
                  ? 'border-[#E0A43E] bg-[#E0A43E] text-[#0B0F14]'
                  : 'border-[#2B3B4E] bg-[#16202C] text-[#E6EDF5] hover:border-[#E0A43E]'
              }`}
            >
              {enabled && playing ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Playing</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Play Score</span>
                </>
              )}
            </button>
            <button
              type="button"
              data-testid="music-panel-next-btn"
              onClick={handleNextTrack}
              title="Next Star Wars Theme"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-[#2B3B4E] bg-[#16202C] text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white"
            >
              <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Track Selector List */}
        <div className="space-y-1.5">
          <label
            htmlFor="datapad-music-track-select"
            className="block font-mono-tabular text-[11px] text-[#8FA0B5]"
          >
            Select Star Wars Theme ({STAR_WARS_TRACKS.length} Iconic Tracks):
          </label>
          <select
            id="datapad-music-track-select"
            data-testid="music-track-select"
            value={selection}
            onChange={(e) =>
              handleSelectTrack(e.target.value as StarWarsTrackSelection)
            }
            className="w-full min-h-[38px] rounded-lg border border-[#283548] bg-[#141D28] px-2.5 text-xs font-medium text-[#E6EDF5] focus:border-[#E0A43E] focus:outline-none"
          >
            <option value="auto">
              ★ Adaptive Score (Auto-Matches Era, Faction &amp; Force)
            </option>
            {STAR_WARS_TRACKS.map((track) => (
              <option key={track.id} value={track.id}>
                ♫ {track.title}
              </option>
            ))}
          </select>
        </div>

        {/* Ambient Planet Soundscape Layer */}
        <div className="rounded-lg border border-[#1E2937] bg-[#121A24] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#38BDF8]">
                <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ambient Planet Soundscape</span>
              </div>
              <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                {activeAmbience.name} · {activeAmbience.subtitle}
              </div>
            </div>
            <button
              type="button"
              data-testid="planet-ambience-toggle-btn"
              onClick={handleToggleAmbience}
              className={`min-h-[32px] rounded-lg border px-2.5 text-[11px] font-bold shrink-0 ${
                ambienceEnabled
                  ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#7DD3FC]'
                  : 'border-[#283548] bg-[#16202C] text-[#94A3B8] hover:text-white'
              }`}
            >
              {ambienceEnabled ? 'Ambience ON' : 'Ambience OFF'}
            </button>
          </div>
          <select
            aria-label="Planet Ambience Biome"
            data-testid="planet-ambience-select"
            value={ambienceSelection}
            onChange={(e) =>
              handleSelectAmbience(
                e.target.value as 'auto' | PlanetAmbienceBiome
              )
            }
            className="w-full min-h-[34px] rounded-lg border border-[#283548] bg-[#0F1620] px-2 text-[11px] text-[#CBD5E1]"
          >
            <option value="auto">
              ★ Auto-Match Current World ({activeAmbience.name})
            </option>
            {PLANET_AMBIENCE_BIOMES.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.samplePlanets})
              </option>
            ))}
          </select>
        </div>

        {/* Music Volume Slider */}
        <div className="flex items-center gap-2.5 pt-0.5">
          <Volume2 className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            aria-label="Star Wars Music Volume"
            value={volume}
            onChange={(e) => setMusicVolume(Number(e.target.value))}
            className="w-full accent-[#E0A43E] cursor-pointer"
          />
          <span className="font-mono-tabular text-[11px] text-[#94A3B8] w-9 text-right">
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <div className="inline-flex items-center rounded-lg border border-[#283548] bg-[#111720]/95 overflow-hidden">
        <button
          type="button"
          data-testid="music-toggle-btn"
          onClick={handleTogglePlay}
          aria-label={
            enabled && playing
              ? 'Pause Star Wars Music'
              : 'Play Star Wars Music'
          }
          title={
            enabled && playing
              ? `Playing: ${activeTrack.title} (Click to pause)`
              : `Play Star Wars Music (${activeTrack.title})`
          }
          className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold transition-colors ${
            enabled && playing
              ? 'bg-[#E0A43E]/15 text-[#F4D18C] hover:bg-[#E0A43E]/25'
              : 'text-[#94A3B8] hover:text-white hover:bg-[#19222E]'
          }`}
        >
          {enabled && playing ? (
            <Music className="w-3.5 h-3.5 text-[#E0A43E] animate-pulse shrink-0" aria-hidden="true" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
          )}
          <span className="hidden md:inline max-w-[145px] truncate font-mono-tabular text-[11px]">
            {enabled
              ? activeTrack.title
                  .replace(' (Darth Vader’s Theme)', '')
                  .replace(' (The Force Theme)', '')
                  .replace(' (Mad About Me)', '')
                  .replace(' (Way of the Mand’alor)', '')
                  .replace(' (Yavin IV Ceremony)', '')
              : 'Music Off'}
          </span>
        </button>

        <button
          type="button"
          data-testid="music-jukebox-open-btn"
          onClick={() => setPopoverOpen((v) => !v)}
          aria-label="Open Star Wars Soundtrack Selector"
          aria-expanded={popoverOpen}
          title="Select Star Wars Theme & Planet Ambience"
          className="min-h-[36px] px-1.5 border-l border-[#223042] text-[#94A3B8] hover:text-[#E0A43E] hover:bg-[#19222E] inline-flex items-center justify-center"
        >
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {popoverOpen && (
        <div
          data-testid="music-jukebox-popover"
          className="absolute right-0 top-full mt-2 z-50 w-72 sm:w-80 rounded-xl border border-[#2C3C52] bg-[#0F151E] p-3.5 shadow-2xl space-y-3 text-[#E6EDF5]"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#1E2937] pb-2.5">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#E0A43E]">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Star Wars Holo-Jukebox (12 Themes)</span>
              </div>
              <div className="text-xs font-bold text-white truncate mt-0.5">
                {activeTrack.title}
              </div>
              <div className="font-mono-tabular text-[10px] text-[#8FA0B5] truncate">
                {activeTrack.subtitle}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`min-h-[32px] inline-flex items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold ${
                  enabled && playing
                    ? 'bg-[#E0A43E] text-[#0B0F14]'
                    : 'border border-[#2B3B4E] bg-[#16202C] text-white'
                }`}
              >
                {enabled && playing ? (
                  <>
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Play</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleNextTrack}
                title="Next Theme"
                className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-[#2B3B4E] bg-[#16202C] text-[#CBD5E1] hover:text-white"
              >
                <SkipForward className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="space-y-1 max-h-52 overflow-y-auto pr-0.5">
            <button
              type="button"
              data-testid="music-track-option-auto"
              onClick={() => handleSelectTrack('auto')}
              className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors ${
                selection === 'auto'
                  ? 'border-[#E0A43E]/70 bg-[#1B2432] text-white'
                  : 'border-[#1E2937] bg-[#121923] text-[#CBD5E1] hover:border-[#33445C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F4D18C]">
                  ★ Adaptive Star Wars Score (Auto)
                </span>
                {selection === 'auto' && (
                  <span className="font-mono-tabular text-[10px] text-[#4EBA87]">
                    ACTIVE
                  </span>
                )}
              </div>
              <div className="font-mono-tabular text-[10px] text-[#8FA0B5]">
                Shifts theme by Era, Jedi/Sith, Mandalorian &amp; Cantina
              </div>
            </button>

            {STAR_WARS_TRACKS.map((track) => {
              const isSelected = selection === track.id;
              const isCurrentActive = activeTrack.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  data-testid={`music-track-option-${track.id}`}
                  onClick={() => handleSelectTrack(track.id)}
                  className={`w-full text-left rounded-lg border px-2.5 py-1.5 transition-colors ${
                    isSelected
                      ? 'border-[#E0A43E]/70 bg-[#1B2432] text-white'
                      : 'border-[#1E2937] bg-[#121923] text-[#CBD5E1] hover:border-[#33445C]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      ♫ {track.title}
                    </span>
                    {isCurrentActive && (
                      <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">
                        {enabled && playing ? 'PLAYING' : 'SELECTED'}
                      </span>
                    )}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#8FA0B5] truncate">
                    {track.eraTag}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Planet Ambience Soundscape Controls */}
          <div className="rounded-lg border border-[#1E2937] bg-[#121923] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#38BDF8]">
                <Globe2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Planet Ambience</span>
              </span>
              <button
                type="button"
                data-testid="popover-ambience-toggle-btn"
                onClick={handleToggleAmbience}
                className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${
                  ambienceEnabled
                    ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#7DD3FC]'
                    : 'border-[#283548] bg-[#16202C] text-[#94A3B8]'
                }`}
              >
                {ambienceEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <select
              aria-label="Planet Ambience Biome"
              value={ambienceSelection}
              onChange={(e) =>
                handleSelectAmbience(
                  e.target.value as 'auto' | PlanetAmbienceBiome
                )
              }
              className="w-full min-h-[30px] rounded border border-[#283548] bg-[#0D131B] px-2 text-[10px] text-[#CBD5E1]"
            >
              <option value="auto">
                ★ Auto-Match World ({activeAmbience.name})
              </option>
              {PLANET_AMBIENCE_BIOMES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 border-t border-[#1E2937] pt-2.5">
            <Volume2 className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              aria-label="Star Wars Music Volume"
              value={volume}
              onChange={(e) => setMusicVolume(Number(e.target.value))}
              className="w-full accent-[#E0A43E] cursor-pointer"
            />
            <span className="font-mono-tabular text-[10px] text-[#94A3B8] w-8 text-right">
              {Math.round(volume * 100)}%
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
