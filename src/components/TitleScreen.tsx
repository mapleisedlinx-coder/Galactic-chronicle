import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Crown, Dice5, Download, Edit3, HelpCircle, Minus, Plus, RotateCcw, Shuffle, Trash2, Trophy, Upload, Users } from 'lucide-react';
import type {
  CharacterGender,
  CharacterOriginId,
  CharacterState,
  CreateCharacterOptions,
  FamilyBackgroundSeed,
  FamilyStructureType,
  GameCatalog,
  HallOfFameEntry,
  StorytellerDirectorId,
} from '../engine/types';
import {
  TOTAL_CHARTED_WORLDS,
  TOTAL_MINIGAME_TYPES,
  TOTAL_PLAYABLE_EVENTS,
  TOTAL_PLAYABLE_JOBS,
} from '../engine/catalog';
import {
  CHARACTER_GENDERS,
  clampStartYearForEra,
  deleteSaveSlot,
  exportCharacterSaveJson,
  formatGalacticYear,
  generateFamilyBackgroundSeed,
  getActiveFactionsForEra,
  getActiveSaveSlotId,
  getFamilyStructureLabel,
  getGenderLabel,
  getOriginTraits,
  getUnlockedHeirlooms,
  importGameStateFromJson,
  listSaveSlots,
  loadGameState,
  loadHallOfFame,
  STORYTELLER_DIRECTORS,
  rebuildFamilyPrologue,
  setActiveSaveSlotId,
} from '../engine/engine';
import type { SaveSlotId } from '../engine/saveSlots';
import {
  generateRandomCharacterSetup,
  generateRandomCitizenName,
  generateRandomNameBatch,
  type ForceSensitivityMode,
  type NameGenerationStyle,
} from '../engine/characterRandomizer';
import { playDatapadTone } from '../engine/sound';
import { CharacterAvatar } from './CharacterAvatar';
import { DatapadEmblem, EraBackdropImage } from './DatapadEmblem';
import { HallOfFameModal } from './HallOfFameModal';
import { HolocronGuideModal } from './HolocronGuideModal';
import { MusicPlayerControl } from './MusicPlayerControl';
import { PWAInstallButton } from './PWAInstall';

const TITLE_BG_SRC = './src/assets/images/title_bg_1795898379941.jpg';

interface TitleScreenProps {
  catalog: GameCatalog;
  savedState: CharacterState | null;
  onStartNew: (options: CreateCharacterOptions) => void;
  onContinue: (overrideState?: CharacterState) => void;
  onSaveSlotChanged?: (nextState: CharacterState | null) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  catalog,
  savedState,
  onStartNew,
  onContinue,
  onSaveSlotChanged,
}) => {
  const [selectedEraId, setSelectedEraId] = useState<string>(catalog.eras[0]?.id ?? 'clone_wars');
  const [startingYear, setStartingYear] = useState<number>(catalog.eras[0]?.startYear ?? -22);
  const [speciesId, setSpeciesId] = useState<string>(catalog.eras[0]?.speciesPool[0]?.id ?? 'human');
  const [homeworld, setHomeworld] = useState<string>(
    catalog.eras[0]?.speciesPool[0]?.homeworlds[0] ?? 'Coruscant'
  );
  const [factionId, setFactionId] = useState<string>(catalog.eras[0]?.defaultFactionId ?? 'galactic_republic');
  const [nameStyle, setNameStyle] = useState<NameGenerationStyle>('species_era');
  const [name, setName] = useState<string>(() =>
    generateRandomCitizenName(undefined, Math.random, {
      speciesId: catalog.eras[0]?.speciesPool[0]?.id ?? 'human',
      factionId: catalog.eras[0]?.defaultFactionId ?? 'galactic_republic',
      eraId: catalog.eras[0]?.id ?? 'clone_wars',
      style: 'species_era',
    })
  );
  const [suggestedNames, setSuggestedNames] = useState<string[]>(() =>
    generateRandomNameBatch(4, {
      speciesId: catalog.eras[0]?.speciesPool[0]?.id ?? 'human',
      factionId: catalog.eras[0]?.defaultFactionId ?? 'galactic_republic',
      eraId: catalog.eras[0]?.id ?? 'clone_wars',
      style: 'species_era',
    })
  );
  const [forceMode, setForceMode] = useState<ForceSensitivityMode>('random');
  const [gender, setGender] = useState<CharacterGender>('male');
  const [originId, setOriginId] = useState<CharacterOriginId>('core_aristocrat');
  const [storytellerId, setStorytellerId] = useState<StorytellerDirectorId>('archivist_classic');
  const [selectedHeirloomId, setSelectedHeirloomId] = useState<string>('');
  const [isFamilyCustomEdited, setIsFamilyCustomEdited] = useState<boolean>(false);
  const [editFamilyOpen, setEditFamilyOpen] = useState<boolean>(false);
  const [familySeed, setFamilySeed] = useState<FamilyBackgroundSeed>(() =>
    generateFamilyBackgroundSeed(catalog, {
      characterName: 'Kaelen Vey',
      eraId: catalog.eras[0]?.id ?? 'clone_wars',
      speciesId: catalog.eras[0]?.speciesPool[0]?.id ?? 'human',
      homeworld: catalog.eras[0]?.speciesPool[0]?.homeworlds[0] ?? 'Coruscant',
      factionId: catalog.eras[0]?.defaultFactionId ?? 'galactic_republic',
      originId: 'core_aristocrat',
      startingAge: 0,
      forceSensitive: false,
    })
  );
  const [hallOfFameEntries, setHallOfFameEntries] = useState<HallOfFameEntry[]>(() =>
    loadHallOfFame()
  );
  const [hallOfFameOpen, setHallOfFameOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);
  const [activeSlotId, setActiveSlotId] = useState<SaveSlotId>(() => getActiveSaveSlotId());
  const [slotTick, setSlotTick] = useState(0);
  const [showBackupBox, setShowBackupBox] = useState(false);
  const [importText, setImportText] = useState('');
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);

  const saveSlots = useMemo(() => {
    void slotTick;
    void savedState;
    return listSaveSlots(catalog);
  }, [catalog, slotTick, savedState]);

  const handleSelectSlot = (slotId: SaveSlotId) => {
    playDatapadTone('nav');
    setActiveSaveSlotId(slotId);
    setActiveSlotId(slotId);
    const loaded = loadGameState(slotId);
    onSaveSlotChanged?.(loaded);
  };

  const handleLoadAndPlaySlot = (slotId: SaveSlotId) => {
    playDatapadTone('confirm');
    setActiveSaveSlotId(slotId);
    setActiveSlotId(slotId);
    const loaded = loadGameState(slotId);
    if (loaded) {
      onSaveSlotChanged?.(loaded);
      onContinue(loaded);
    }
  };

  const handleDeleteSlot = (slotId: SaveSlotId) => {
    playDatapadTone('alert');
    deleteSaveSlot(slotId);
    setSlotTick((n) => n + 1);
    if (slotId === activeSlotId) {
      onSaveSlotChanged?.(null);
    }
    setBackupFeedback(`Cleared ${slotId.replace('_', ' ').toUpperCase()}.`);
  };

  const handleExportActiveSlot = () => {
    const current = loadGameState(activeSlotId) ?? savedState;
    if (!current) {
      setBackupFeedback('Select a populated slot to export.');
      return;
    }
    const json = exportCharacterSaveJson(current);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `galactic-chronicle-${current.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupFeedback(`Exported ${current.name} backup (.json).`);
    } catch {
      setImportText(json);
      setBackupFeedback('Save JSON placed in box below for copying.');
    }
  };

  const handleImportJson = () => {
    const res = importGameStateFromJson(importText, activeSlotId);
    setBackupFeedback(res.message);
    if (res.success && res.state) {
      playDatapadTone('promote');
      setImportText('');
      setSlotTick((n) => n + 1);
      onSaveSlotChanged?.(res.state);
    } else {
      playDatapadTone('alert');
    }
  };

  const originTraits = useMemo(() => getOriginTraits(), []);
  const heirloomStatuses = useMemo(
    () => getUnlockedHeirlooms(hallOfFameEntries),
    [hallOfFameEntries]
  );
  const unlockedHeirlooms = useMemo(
    () => heirloomStatuses.filter((h) => h.unlocked),
    [heirloomStatuses]
  );

  const selectedEra = useMemo(
    () => catalog.eras.find((e) => e.id === selectedEraId) ?? catalog.eras[0],
    [catalog.eras, selectedEraId]
  );

  const activeFactions = useMemo(
    () => getActiveFactionsForEra(catalog, selectedEra.id),
    [catalog, selectedEra.id]
  );

  const minEraYear = Math.min(selectedEra.startYear, selectedEra.endYear);
  const maxEraYear = Math.max(selectedEra.startYear, selectedEra.endYear);
  const clampedStartYear = clampStartYearForEra(selectedEra, startingYear);
  const hasYearRange = maxEraYear > minEraYear;

  const yearMilestoneShortcuts = useMemo(() => {
    const seen = new Set<number>();
    const items: Array<{ year: number; title: string }> = [];
    for (const ms of selectedEra.galacticMilestones) {
      if (ms.year >= minEraYear && ms.year <= maxEraYear && !seen.has(ms.year)) {
        seen.add(ms.year);
        items.push({ year: ms.year, title: ms.title });
      }
      if (items.length >= 3) break;
    }
    return items;
  }, [selectedEra.galacticMilestones, minEraYear, maxEraYear]);

  const activeMilestoneAtYear = useMemo(
    () => selectedEra.galacticMilestones.find((ms) => ms.year === clampedStartYear) ?? null,
    [selectedEra.galacticMilestones, clampedStartYear]
  );

  const selectedSpecies = useMemo(
    () =>
      selectedEra.speciesPool.find((s) => s.id === speciesId) ?? selectedEra.speciesPool[0],
    [selectedEra.speciesPool, speciesId]
  );

  useEffect(() => {
    if (!selectedEra.speciesPool.some((s) => s.id === speciesId)) {
      const fallbackSpecies = selectedEra.speciesPool[0];
      setSpeciesId(fallbackSpecies?.id ?? 'human');
      setHomeworld(fallbackSpecies?.homeworlds[0] ?? 'Coruscant');
    } else if (
      selectedSpecies &&
      selectedSpecies.homeworlds.length > 0 &&
      !selectedSpecies.homeworlds.includes(homeworld)
    ) {
      setHomeworld(selectedSpecies.homeworlds[0]);
    }
    if (!activeFactions.some((f) => f.id === factionId)) {
      setFactionId(selectedEra.defaultFactionId);
    }
  }, [selectedEra, selectedSpecies, activeFactions, speciesId, factionId, homeworld]);

  const handleSelectEra = (eraId: string) => {
    playDatapadTone('hyperspace');
    const nextEra = catalog.eras.find((e) => e.id === eraId);
    setSelectedEraId(eraId);
    if (nextEra) {
      setStartingYear(nextEra.startYear);
    }
  };

  const handleStepYear = (delta: number) => {
    playDatapadTone('nav');
    setStartingYear(clampStartYearForEra(selectedEra, clampedStartYear + delta));
  };

  useEffect(() => {
    setSuggestedNames(
      generateRandomNameBatch(
        4,
        {
          speciesId,
          factionId,
          eraId: selectedEra.id,
          style: nameStyle,
        },
        [name]
      )
    );
  }, [speciesId, factionId, selectedEra.id, nameStyle]);

  useEffect(() => {
    if (isFamilyCustomEdited) return;
    setFamilySeed(
      generateFamilyBackgroundSeed(catalog, {
        characterName: name.trim() || 'Kaelen Vey',
        eraId: selectedEra.id,
        speciesId,
        homeworld: homeworld || selectedSpecies?.homeworlds[0] || 'Coruscant',
        factionId,
        originId,
        startingAge: 0,
        forceSensitive: forceMode === 'yes',
      })
    );
  }, [
    catalog,
    name,
    selectedEra.id,
    speciesId,
    homeworld,
    selectedSpecies,
    factionId,
    originId,
    forceMode,
    isFamilyCustomEdited,
  ]);

  const handleRerollFamily = (forcedStructure?: FamilyStructureType) => {
    playDatapadTone(forcedStructure ? 'nav' : 'sabacc');
    setIsFamilyCustomEdited(Boolean(forcedStructure));
    setFamilySeed(
      generateFamilyBackgroundSeed(catalog, {
        characterName: name.trim() || 'Kaelen Vey',
        eraId: selectedEra.id,
        speciesId,
        homeworld: homeworld || selectedSpecies?.homeworlds[0] || 'Coruscant',
        factionId,
        originId,
        startingAge: 0,
        forceSensitive: forceMode === 'yes',
        forcedStructure,
      })
    );
  };

  const handleUpdateParentField = (
    parentId: string,
    patch: { name?: string; occupation?: string; alive?: boolean }
  ) => {
    setIsFamilyCustomEdited(true);
    const activeFac =
      activeFactions.find((f) => f.id === factionId) ??
      catalog.factions.find((f) => f.id === factionId);
    const activeOriginName =
      originTraits.find((t) => t.id === originId)?.name ?? 'Core World Aristocrat';
    setFamilySeed((prev) => {
      const nextParents = prev.parents.map((p) =>
        p.id === parentId
          ? {
              ...p,
              ...patch,
              causeOfDeath:
                patch.alive === false
                  ? p.causeOfDeath ?? 'Passed prior to the chronicle'
                  : patch.alive === true
                    ? undefined
                    : p.causeOfDeath,
            }
          : p
      );
      return {
        ...prev,
        parents: nextParents,
        familyPrologue: rebuildFamilyPrologue(
          { structure: prev.structure, parents: nextParents },
          {
            characterName: name.trim() || 'Kaelen Vey',
            homeworld: homeworld || selectedSpecies?.homeworlds[0] || 'Coruscant',
            eraName: selectedEra.name,
            factionName: activeFac?.name ?? 'Galactic Citizens',
            originName: activeOriginName,
          }
        ),
      };
    });
  };

  const handleRandomizeName = () => {
    playDatapadTone('sabacc');
    const nextName = generateRandomCitizenName(name, Math.random, {
      speciesId,
      factionId,
      eraId: selectedEra.id,
      style: nameStyle,
    });
    setName(nextName);
    setSuggestedNames(
      generateRandomNameBatch(
        4,
        {
          speciesId,
          factionId,
          eraId: selectedEra.id,
          style: nameStyle,
        },
        [nextName, ...suggestedNames]
      )
    );
  };

  const handleCreateMoreNames = () => {
    playDatapadTone('nav');
    const freshBatch = generateRandomNameBatch(
      4,
      {
        speciesId,
        factionId,
        eraId: selectedEra.id,
        style: nameStyle,
      },
      [name, ...suggestedNames]
    );
    setSuggestedNames(freshBatch);
    if (freshBatch[0]) {
      setName(freshBatch[0]);
    }
  };

  const handleSelectNameStyle = (nextStyle: NameGenerationStyle) => {
    playDatapadTone('nav');
    setNameStyle(nextStyle);
    const nextName = generateRandomCitizenName(name, Math.random, {
      speciesId,
      factionId,
      eraId: selectedEra.id,
      style: nextStyle,
    });
    setName(nextName);
  };

  const handleRandomizeCharacter = () => {
    playDatapadTone('sabacc');
    const next = generateRandomCharacterSetup(catalog, {
      eraId: selectedEraId,
      startingYear: clampedStartYear,
      name,
      gender,
      speciesId,
      factionId,
      forceMode,
      originId,
    });
    setSelectedEraId(next.eraId);
    setStartingYear(next.startingYear);
    setName(next.name);
    setGender(next.gender);
    setSpeciesId(next.speciesId);
    const nextEraObj = catalog.eras.find((e) => e.id === next.eraId) ?? selectedEra;
    const nextSpeciesObj = nextEraObj.speciesPool.find((s) => s.id === next.speciesId);
    const homePool = nextSpeciesObj?.homeworlds ?? [];
    if (homePool.length > 0) {
      setHomeworld(homePool[Math.floor(Math.random() * homePool.length)]);
    }
    setFactionId(next.factionId);
    setForceMode(next.forceMode);
    setOriginId(next.originId);
    setIsFamilyCustomEdited(false);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    onStartNew({
      name: name.trim() || 'Kaelen Vey',
      gender,
      eraId: selectedEra.id,
      startingYear: clampedStartYear,
      speciesId,
      homeworld: homeworld || undefined,
      factionId,
      originId,
      heirloomId: selectedHeirloomId || undefined,
      forceSensitive: forceMode === 'random' ? undefined : forceMode === 'yes',
      familySeed,
      storytellerId,
    });
  };

  // Support Enter / Space start handshake while on title screen outside form inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip bg-[#070A0F] text-[#E6EDF5] datapad-shell m-0 sm:m-2 rounded-none sm:rounded-2xl">
      <div className="datapad-corner-bracket datapad-corner-tl z-20"></div>
      <div className="datapad-corner-bracket datapad-corner-tr z-20"></div>
      <div className="datapad-corner-bracket datapad-corner-bl z-20"></div>
      <div className="datapad-corner-bracket datapad-corner-br z-20"></div>
      {/* Key-Art Backdrop + Deep-Space Starfield & Measured Negative-Space Scrim */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden">
        {!bgFailed ? (
          <img
            src={TITLE_BG_SRC}
            alt="Galactic capital orbital horizon"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full object-cover object-right opacity-50"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#0E1520] via-[#0B0F14] to-[#080B0F]" />
        )}
        <div className="starfield-layer starfield-layer-far" aria-hidden="true" />
        <div className="starfield-layer starfield-layer-near" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(ellipse 65% 50% at 80% 18%, rgba(78, 168, 222, 0.2), transparent 70%), radial-gradient(ellipse 55% 45% at 14% 85%, rgba(224, 164, 62, 0.14), transparent 70%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070B11] via-[#070B11]/82 to-[#070B11]/38" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070B11] via-transparent to-[#070B11]/65" />
      </div>

      {/* Main Content Layout (Android status-banner safe top padding) */}
      <main className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-6xl flex-col justify-between px-4 pb-6 pt-safe-page sm:px-6 lg:px-10 lg:py-10">
        {/* Top Utility Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <DatapadEmblem className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
            <span className="font-display text-xl font-bold tracking-wider text-[#F8FAFC] whitespace-nowrap">
              GALACTIC CHRONICLE
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <MusicPlayerControl variant="compact" />
            <button
              type="button"
              data-testid="open-how-to-play-btn"
              onClick={() => {
                playDatapadTone('nav');
                setGuideOpen(true);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#2C3F57] bg-[#111C2B]/90 px-3 text-xs font-semibold text-[#93D5FF] hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span>How to Play</span>
            </button>
            <button
              type="button"
              data-testid="open-hall-of-fame-btn"
              onClick={() => {
                playDatapadTone('nav');
                setHallOfFameEntries(loadHallOfFame());
                setHallOfFameOpen(true);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#283548] bg-[#111720]/90 px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] hover:text-white whitespace-nowrap shrink-0"
            >
              <Trophy className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>
                Hall of Fame{hallOfFameEntries.length > 0 ? ` (${hallOfFameEntries.length})` : ''}
              </span>
            </button>
            <PWAInstallButton compact />
          </div>
        </div>

        {/* Asymmetric Split: Title & Era Choice + Origin Configuration */}
        <div className="my-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Column: Title Lockup & Era Selection */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="font-mono-tabular text-xs font-medium tracking-widest text-[#E0A43E] uppercase">
                Star Wars Life Simulator · Data-Driven Datapad
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.03] tracking-tight text-[#F8FAFC]"
                style={{ textWrap: 'balance' }}
              >
                Chart a Life Across a Divided Galaxy
              </h1>
              <p className="max-w-lg text-sm sm:text-base leading-relaxed text-[#B2C0D0]">
                Choose your era and origin across {catalog.planets.length || TOTAL_CHARTED_WORLDS} charted worlds, command flagship crews, pursue multi-year story arcs, confront bounty rivals, and build a multi-generation dynasty.
              </p>
            </div>

            {/* 5-Slot Save Profile Manager & JSON Backup */}
            <div
              data-testid="save-slots-manager"
              className="rounded-xl border border-white/10 holo-glass p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#E0A43E]">
                    Datapad Save Profiles (5 Slots)
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Active Target: {activeSlotId.replace('_', ' ').toUpperCase()} · Switch lives or export JSON backups
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportActiveSlot}
                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-[#283548] bg-[#16202C] px-2.5 text-[11px] font-semibold text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Export
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBackupBox((v) => !v)}
                    className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-[#283548] bg-[#16202C] px-2.5 text-[11px] font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    Import
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {saveSlots.map((slot) => {
                  const sid = slot.slotId as SaveSlotId;
                  const isActive = sid === activeSlotId;
                  return (
                    <div
                      key={slot.slotId}
                      className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                        isActive
                          ? 'border-[#E0A43E]/70 bg-[#191F2B]'
                          : 'border-[#1E2937] bg-[#0D131B]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSlot(sid)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono-tabular text-[10px] font-bold uppercase text-[#E0A43E]">
                            {slot.label}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">
                            {slot.isEmpty ? 'Empty Slot' : slot.characterName}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                          {slot.isEmpty
                            ? 'Click to target for new character'
                            : `${formatGalacticYear(slot.currentYear ?? 0)} · Age ${slot.age} · Tier ${slot.rankTier ?? 1} · ${(slot.credits ?? 0).toLocaleString()} cr`}
                        </div>
                      </button>
                      {!slot.isEmpty && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadAndPlaySlot(sid)}
                            className="min-h-[36px] rounded-md bg-[#E0A43E] px-2.5 text-[11px] font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
                          >
                            Play
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${slot.label}`}
                            onClick={() => handleDeleteSlot(sid)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md border border-[#3B262B] bg-[#1C1216] text-[#F4A6A6] hover:border-[#F87171]"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {showBackupBox && (
                <div className="space-y-2 border-t border-[#1E2937] pt-2.5">
                  <textarea
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    rows={3}
                    placeholder="Paste exported Galactic Chronicle JSON save here to restore into the active slot..."
                    className="w-full rounded-lg border border-[#283548] bg-[#0B1017] p-2 font-mono-tabular text-[11px] text-[#E6EDF5] placeholder:text-[#64748B]"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#94A3B8]">
                      Restores into {activeSlotId.replace('_', ' ').toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={handleImportJson}
                      className="min-h-[36px] rounded-lg bg-[#38BDF8] px-3 text-xs font-bold text-[#0B0F14] hover:bg-[#7DD3FC]"
                    >
                      Restore Save JSON
                    </button>
                  </div>
                </div>
              )}

              {backupFeedback && (
                <p className="font-mono-tabular text-[11px] text-[#7DD3FC]">{backupFeedback}</p>
              )}

              {savedState && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-[#1E2937] pt-2.5">
                  <div className="text-xs text-[#CBD5E1] truncate">
                    Active Profile: <strong className="text-white">{savedState.name}</strong> ·{' '}
                    <span className="font-mono-tabular text-[#94A3B8]">
                      {formatGalacticYear(savedState.currentYear)} · Age {savedState.age} · Tier {savedState.highestRankTier ?? 1}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playDatapadTone('confirm');
                      onContinue(savedState);
                    }}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Continue Saved Life
                  </button>
                </div>
              )}
            </div>

            {/* 7-Era Selector: Featured Preview + Compact Grid */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#94A3B8]">
                  Select Starting Era ({catalog.eras.length} Eras)
                </span>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E] whitespace-nowrap">
                  {formatGalacticYear(selectedEra.startYear)} – {formatGalacticYear(selectedEra.endYear)}
                </span>
              </div>

              {/* Featured Selected Era Preview */}
              <div className="rounded-xl border border-white/10 holo-glass overflow-hidden">
                <div className="relative h-32 sm:h-36 w-full overflow-hidden">
                  <EraBackdropImage
                    src={selectedEra.bannerImage}
                    alt={selectedEra.name}
                    title={selectedEra.name}
                    className="h-full w-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B111A] via-[#0B111A]/45 to-transparent" />
                  <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-baseline justify-between gap-2">
                    <span className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white drop-shadow truncate">
                      {selectedEra.name}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-[#F4CA74] whitespace-nowrap shrink-0">
                      {formatGalacticYear(selectedEra.startYear)}
                    </span>
                  </div>
                </div>
                <div className="px-3.5 py-2.5">
                  <p className="text-xs leading-relaxed text-[#A5B4C6] line-clamp-2">
                    {selectedEra.summary}
                  </p>
                </div>
              </div>

              {/* Compact Multi-Era Selection Buttons */}
              <div
                className="grid grid-cols-2 sm:grid-cols-3 gap-2"
                role="radiogroup"
                aria-label="Galactic Era Selection"
              >
                {catalog.eras.map((era) => {
                  const selected = era.id === selectedEra.id;
                  return (
                    <button
                      key={era.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectEra(era.id)}
                      className={`min-h-[46px] text-left rounded-lg border px-2.5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                        selected
                          ? 'border-[#E0A43E] bg-[#192433] text-white'
                          : 'border-[#253142] bg-[#111720]/85 text-[#CBD5E1] hover:border-[#3A4D66] hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-tight truncate">
                        {era.name}
                      </div>
                      <div
                        className={`font-mono-tabular text-[11px] mt-0.5 ${
                          selected ? 'text-[#E0A43E]' : 'text-[#7B8BA0]'
                        }`}
                      >
                        {formatGalacticYear(era.startYear)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Character Dossier Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-6 relative overflow-hidden rounded-2xl border border-white/10 holo-glass p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-60"
              style={{
                background:
                  factionId === 'sith_empire' || factionId === 'first_order'
                    ? 'radial-gradient(ellipse 85% 90% at 18% 0%, rgba(214, 90, 90, 0.28), transparent 72%)'
                    : forceMode === 'yes' || factionId === 'jedi_order'
                      ? 'radial-gradient(ellipse 85% 90% at 18% 0%, rgba(78, 168, 222, 0.28), transparent 72%)'
                      : 'radial-gradient(ellipse 85% 90% at 18% 0%, rgba(224, 164, 62, 0.24), transparent 72%)',
              }}
            />
            <div className="relative flex items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-4 min-w-0">
                {(() => {
                  const previewAccent =
                    factionId === 'sith_empire' || factionId === 'first_order'
                      ? '#E05252'
                      : forceMode === 'yes' || factionId === 'jedi_order'
                        ? '#56CCF2'
                        : '#E0A43E';
                  return (
                    <div
                      className="shrink-0 rounded-[18px] p-[2.5px]"
                      style={{
                        background: `linear-gradient(135deg, ${previewAccent}, rgba(255,255,255,0.2) 50%, ${previewAccent}55)`,
                        boxShadow: `0 0 24px ${previewAccent}45`,
                      }}
                    >
                      <div className="holo-portrait-frame rounded-[15px] bg-[#0B111A]">
                        <CharacterAvatar
                          name={name || 'Kaelen Vey'}
                          gender={gender}
                          speciesId={speciesId}
                          factionId={factionId}
                          age={20}
                          forceSensitive={forceMode === 'yes'}
                          forceAlignment={
                            factionId === 'sith_empire' || factionId === 'first_order'
                              ? -40
                              : factionId === 'jedi_order' || factionId === 'rebel_alliance' || factionId === 'resistance'
                                ? 40
                                : 0
                          }
                          showFaceInPreview
                          size="xl"
                          className="border-0"
                          dataTestId="creator-character-avatar"
                        />
                      </div>
                    </div>
                  );
                })()}
                <div className="min-w-0 space-y-0.5">
                  <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                    Live Holographic Preview
                  </div>
                  <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-wide text-white leading-tight truncate">
                    New Citizen Dossier
                  </h2>
                  <span
                    data-testid="creator-birth-summary"
                    className="font-mono-tabular text-xs text-[#9FB0C3] whitespace-nowrap"
                  >
                    Born Age 0 · {getGenderLabel(gender)} · {formatGalacticYear(clampedStartYear)} · {homeworld || selectedSpecies?.homeworlds[0] || 'Coruscant'}
                  </span>
                </div>
              </div>
            </div>

            {/* Name & Name Generator Studio */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="citizen-name" className="block text-xs font-medium text-[#CBD5E1]">
                  Character Name
                </label>
                <div
                  className="inline-flex items-center gap-1"
                  role="group"
                  aria-label="Name generator mode"
                >
                  {(
                    [
                      { id: 'species_era', label: 'Species' },
                      { id: 'curated', label: 'Archive' },
                      { id: 'synthesized', label: 'Forged' },
                      { id: 'callsign', label: 'Callsign' },
                    ] as const
                  ).map((mode) => {
                    const active = nameStyle === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => handleSelectNameStyle(mode.id)}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono-tabular transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#E0A43E]/20 text-[#E0A43E] border border-[#E0A43E]/60'
                            : 'bg-[#0B0F14] text-[#94A3B8] border border-[#1E293B] hover:text-white'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="citizen-name"
                  type="text"
                  maxLength={36}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter character name"
                  className="w-full min-h-[44px] rounded-lg border border-[#283548] bg-[#0B0F14] px-3.5 text-sm text-white placeholder-[#64748B] focus:border-[#E0A43E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRandomizeName}
                  aria-label="Randomize character name"
                  title="Roll a random name"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#283548] bg-[#161F2B] text-[#CBD5E1] hover:border-[#E0A43E] hover:text-[#E0A43E] shrink-0"
                >
                  <Dice5 className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  data-testid="create-more-names-btn"
                  onClick={handleCreateMoreNames}
                  aria-label="Create more random names"
                  title="Create 4 new random names"
                  className="min-h-[44px] px-3 flex items-center justify-center gap-1.5 rounded-lg border border-[#283548] bg-[#161F2B] text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-[#E0A43E] shrink-0 whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                  <span>More Names</span>
                </button>
              </div>
              <div
                data-testid="random-name-suggestions"
                className="grid grid-cols-2 gap-1.5 pt-0.5"
              >
                {suggestedNames.map((suggestion) => {
                  const isSelected = name === suggestion;
                  return (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => {
                        playDatapadTone('nav');
                        setName(suggestion);
                      }}
                      className={`min-h-[32px] px-2.5 py-1 rounded-md border text-left text-xs font-mono-tabular truncate transition-colors ${
                        isSelected
                          ? 'border-[#E0A43E] bg-[#E0A43E]/15 text-[#F6C86E]'
                          : 'border-[#1E293B] bg-[#0B0F14]/80 text-[#94A3B8] hover:border-[#3B4C63] hover:text-white'
                      }`}
                    >
                      {suggestion}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gender Identity Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-medium text-[#CBD5E1]">
                  Gender Identity
                </span>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  {getGenderLabel(gender)}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Character gender"
                data-testid="gender-selector"
                className="grid grid-cols-3 gap-2"
              >
                {CHARACTER_GENDERS.map((gOption) => {
                  const selected = gender === gOption;
                  return (
                    <button
                      key={gOption}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`gender-btn-${gOption}`}
                      onClick={() => {
                        playDatapadTone('nav');
                        setGender(gOption);
                      }}
                      className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                        selected
                          ? 'border-[#E0A43E] bg-[#192433] text-white shadow-[0_0_12px_rgba(224,164,62,0.18)]'
                          : 'border-[#283548] bg-[#0B0F14] text-[#94A3B8] hover:border-[#3A4D66] hover:text-white'
                      }`}
                    >
                      {getGenderLabel(gOption)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Species, Birth Homeworld & Faction */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <label htmlFor="citizen-species" className="block text-xs font-medium text-[#CBD5E1]">
                  Species
                </label>
                <select
                  id="citizen-species"
                  value={speciesId}
                  onChange={(e) => {
                    const nextSpId = e.target.value;
                    setSpeciesId(nextSpId);
                    const nextSp = selectedEra.speciesPool.find((sp) => sp.id === nextSpId);
                    if (nextSp?.homeworlds[0]) {
                      setHomeworld(nextSp.homeworlds[0]);
                    }
                  }}
                  className="w-full min-h-[44px] rounded-lg border border-[#283548] bg-[#0B0F14] pl-3 pr-8 text-sm text-white focus:border-[#E0A43E] focus:outline-none truncate"
                >
                  {selectedEra.speciesPool.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="citizen-homeworld" className="block text-xs font-medium text-[#CBD5E1]">
                  Birth Planet
                </label>
                <select
                  id="citizen-homeworld"
                  data-testid="citizen-homeworld-select"
                  value={homeworld}
                  onChange={(e) => {
                    playDatapadTone('nav');
                    setHomeworld(e.target.value);
                  }}
                  className="w-full min-h-[44px] rounded-lg border border-[#283548] bg-[#0B0F14] pl-3 pr-8 text-sm text-white focus:border-[#E0A43E] focus:outline-none truncate"
                >
                  {(selectedSpecies?.homeworlds ?? ['Coruscant']).map((hw) => (
                    <option key={hw} value={hw}>
                      {hw}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="citizen-faction" className="block text-xs font-medium text-[#CBD5E1]">
                  Starting Allegiance
                </label>
                <select
                  id="citizen-faction"
                  value={factionId}
                  onChange={(e) => setFactionId(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#283548] bg-[#0B0F14] pl-3 pr-8 text-sm text-white focus:border-[#E0A43E] focus:outline-none truncate"
                >
                  {activeFactions.map((fac) => (
                    <option key={fac.id} value={fac.id}>
                      {fac.shortName} — {fac.headquarters}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Starting Year Selector */}
            <div className="space-y-2 rounded-xl border border-[#253142] bg-[#0B0F14]/90 p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="citizen-start-year" className="text-xs font-medium text-[#CBD5E1]">
                  Starting Year
                </label>
                <span
                  data-testid="start-year-display"
                  className="font-mono-tabular text-xs font-semibold text-[#E0A43E] whitespace-nowrap"
                >
                  {formatGalacticYear(clampedStartYear)}
                </span>
              </div>

              {hasYearRange && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepYear(-1)}
                    disabled={clampedStartYear <= minEraYear}
                    aria-label="Earlier start year"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#283548] bg-[#161F2B] text-[#CBD5E1] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 shrink-0"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <input
                    id="citizen-start-year"
                    type="range"
                    min={minEraYear}
                    max={maxEraYear}
                    step={1}
                    value={clampedStartYear}
                    onChange={(e) => setStartingYear(Number(e.target.value))}
                    aria-label="Starting year"
                    className="datapad-range w-full h-6"
                  />
                  <button
                    type="button"
                    onClick={() => handleStepYear(1)}
                    disabled={clampedStartYear >= maxEraYear}
                    aria-label="Later start year"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#283548] bg-[#161F2B] text-[#CBD5E1] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 shrink-0"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#7B8BA0]">
                <span>{formatGalacticYear(minEraYear)}</span>
                <span className="truncate px-2 text-center text-[#94A3B8]">
                  {activeMilestoneAtYear ? activeMilestoneAtYear.title : selectedEra.shortName}
                </span>
                <span>{formatGalacticYear(maxEraYear)}</span>
              </div>

              {yearMilestoneShortcuts.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {yearMilestoneShortcuts.map((ms) => {
                    const isActive = clampedStartYear === ms.year;
                    return (
                      <button
                        key={ms.year}
                        type="button"
                        onClick={() => {
                          playDatapadTone('nav');
                          setStartingYear(ms.year);
                        }}
                        className={`min-h-[32px] rounded-md border px-2 text-[11px] font-mono-tabular transition-colors ${
                          isActive
                            ? 'border-[#E0A43E] bg-[#192433] text-[#E0A43E]'
                            : 'border-[#253142] bg-[#111720] text-[#94A3B8] hover:border-[#3A4D66] hover:text-white'
                        }`}
                      >
                        {formatGalacticYear(ms.year)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Character Origin Background Selector */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[#CBD5E1]">Origin Background</span>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  {originTraits.find((t) => t.id === originId)?.summary}
                </span>
              </div>
              <div
                className="grid grid-cols-2 sm:grid-cols-3 gap-1.5"
                role="radiogroup"
                aria-label="Character origin background"
              >
                {originTraits.map((trait) => {
                  const selected = originId === trait.id;
                  return (
                    <button
                      key={trait.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`origin-opt-${trait.id}`}
                      onClick={() => {
                        playDatapadTone('nav');
                        setOriginId(trait.id);
                      }}
                      className={`min-h-[44px] rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                        selected
                          ? 'border-[#E0A43E] bg-[#192433] text-white'
                          : 'border-[#253142] bg-[#0B0F14] text-[#94A3B8] hover:border-[#3A4D66] hover:text-white'
                      }`}
                    >
                      <div className="text-[11px] font-semibold leading-tight truncate">
                        {trait.name}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#7B8BA0] truncate mt-0.5">
                        +{trait.startingCreditsBonus} cr
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Force Sensitivity Selector */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#CBD5E1]">Force Sensitivity</span>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#0B0F14] p-1 border border-[#253142]">
                {[
                  { id: 'random', label: 'Chance Roll' },
                  { id: 'yes', label: 'Sensitive' },
                  { id: 'no', label: 'Standard' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playDatapadTone(opt.id === 'yes' ? 'force' : 'nav');
                      setForceMode(opt.id as 'random' | 'yes' | 'no');
                    }}
                    aria-pressed={forceMode === opt.id}
                    className={`min-h-[40px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      forceMode === opt.id
                        ? 'bg-[#253142] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynasty Heirloom Perk Selector */}
            <div className="space-y-1.5" data-testid="heirloom-selector-block">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="citizen-heirloom" className="text-xs font-medium text-[#CBD5E1] inline-flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  <span>Dynasty Heirloom Perk</span>
                </label>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  {unlockedHeirlooms.length}/{heirloomStatuses.length} Unlocked
                </span>
              </div>
              {unlockedHeirlooms.length > 0 ? (
                <select
                  id="citizen-heirloom"
                  value={selectedHeirloomId}
                  onChange={(e) => {
                    playDatapadTone('nav');
                    setSelectedHeirloomId(e.target.value);
                  }}
                  className="w-full min-h-[42px] rounded-lg border border-[#283548] bg-[#0B0F14] pl-3 pr-8 text-xs text-white focus:border-[#E0A43E] focus:outline-none truncate"
                >
                  <option value="">None (Standard Start)</option>
                  {unlockedHeirlooms.map(({ heirloom }) => (
                    <option key={heirloom.id} value={heirloom.id}>
                      {heirloom.name} — {heirloom.summary}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-lg border border-[#1E2937] bg-[#0B0F14]/80 px-3 py-2 text-[11px] text-[#8FA0B5]">
                  Complete a chronicle to unlock permanent Dynasty Heirloom Perks for future lives.
                </div>
              )}
            </div>

            {/* Family & Pre-Game Lore Dossier */}
            <div
              data-testid="creator-family-card"
              className="rounded-xl border border-[#233246] bg-[#0B1018]/90 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Users className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                    <span>Family & Pre-Game Lore</span>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {familySeed.structureLabel} · {homeworld || selectedSpecies?.homeworlds[0] || 'Coruscant'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="reroll-family-btn"
                    onClick={() => handleRerollFamily()}
                    className="min-h-[40px] px-2.5 rounded-lg border border-[#283548] bg-[#131C28] text-[11px] font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-[#E0A43E] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Dice5 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Reroll
                  </button>
                  <button
                    type="button"
                    data-testid="edit-family-btn"
                    aria-expanded={editFamilyOpen}
                    onClick={() => {
                      playDatapadTone('nav');
                      setEditFamilyOpen((v) => !v);
                    }}
                    className="min-h-[40px] px-2.5 rounded-lg border border-[#283548] bg-[#131C28] text-[11px] font-semibold text-[#CBD5E1] hover:border-[#4EA8DE] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {editFamilyOpen ? 'Done' : 'Edit'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 divide-y divide-[#182230]">
                {familySeed.parents.map((p) => (
                  <div key={p.id} className="pt-1.5 first:pt-0 text-xs">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="font-semibold text-white">{p.name}</span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {p.roleLabel} · {p.occupation} ·{' '}
                        {p.alive ? `Living, Age ${p.age}` : 'Deceased'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <p
                data-testid="creator-family-prologue"
                className="text-xs text-[#B2C0D0] leading-relaxed border-t border-[#182230] pt-2"
              >
                {familySeed.familyPrologue}
              </p>

              {editFamilyOpen && (
                <div
                  data-testid="creator-family-editor"
                  className="border-t border-[#233246] pt-2.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        'two_parents',
                        'single_parent',
                        'adoptive_guardians',
                        'orphan',
                      ] as FamilyStructureType[]
                    ).map((st) => {
                      const active = familySeed.structure === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          data-testid={`family-structure-${st}`}
                          onClick={() => handleRerollFamily(st)}
                          className={`min-h-[36px] px-2.5 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'border-[#E0A43E] bg-[#1D1810] text-[#F4D18C]'
                              : 'border-[#253142] bg-[#0B0F14] text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          {getFamilyStructureLabel(st)}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    {familySeed.parents.map((p) => (
                      <div
                        key={p.id}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-1.5 items-center"
                      >
                        <input
                          type="text"
                          value={p.name}
                          aria-label={`${p.roleLabel} name`}
                          onChange={(e) =>
                            handleUpdateParentField(p.id, { name: e.target.value })
                          }
                          placeholder={`${p.roleLabel} name`}
                          className="min-h-[40px] rounded-lg border border-[#283548] bg-[#0B0F14] px-2.5 text-xs text-white focus:border-[#E0A43E] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={p.occupation}
                          aria-label={`${p.roleLabel} occupation`}
                          onChange={(e) =>
                            handleUpdateParentField(p.id, { occupation: e.target.value })
                          }
                          placeholder="Occupation"
                          className="min-h-[40px] rounded-lg border border-[#283548] bg-[#0B0F14] px-2.5 text-xs text-white focus:border-[#E0A43E] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateParentField(p.id, { alive: !p.alive })
                          }
                          className={`min-h-[40px] px-3 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                            p.alive
                              ? 'border-[#2B664E] bg-[#10241C] text-[#9BEBC5]'
                              : 'border-[#5A2D35] bg-[#221316] text-[#F4A6A6]'
                          }`}
                        >
                          {p.alive ? 'Living' : 'Deceased'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Storyteller AI Director Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-medium text-[#CBD5E1]">
                  Storyteller AI Director
                </span>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  Switchable mid-run
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Storyteller AI Director"
                data-testid="storyteller-selector"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                {STORYTELLER_DIRECTORS.map((dir) => {
                  const selected = storytellerId === dir.id;
                  return (
                    <button
                      key={dir.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`storyteller-btn-${dir.id}`}
                      onClick={() => {
                        playDatapadTone('nav');
                        setStorytellerId(dir.id);
                      }}
                      className={`min-h-[52px] rounded-lg border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-[#E0A43E] bg-[#192433] text-white'
                          : 'border-[#283548] bg-[#0B0F14] text-[#94A3B8] hover:border-[#3A4D66] hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-tight">{dir.shortLabel}</div>
                      <div className="text-[10px] text-[#8FA0B5] leading-snug mt-0.5 line-clamp-1">
                        {dir.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <p data-testid="creator-aptitude-note" className="text-[11px] leading-snug text-[#8FA0B5]">
              Birth rolls a random Aptitude Archetype, upbringing, and genetic variance combined with Species, Origin, Homeworld, and Heirloom to set unique stat growth rates (0.45x–1.85x) and ceilings (62–100).
            </p>

            {/* Randomize & Primary Start CTAs */}
            <div className="flex items-stretch gap-2.5">
              <button
                type="button"
                onClick={handleRandomizeCharacter}
                aria-label="Randomize character"
                data-testid="randomize-character-btn"
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#2E3D52] bg-[#161F2B] px-4 py-3 text-sm font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] whitespace-nowrap shrink-0"
              >
                <Shuffle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Randomize</span>
              </button>

              <button
                type="submit"
                data-start="true"
                data-no-global-sound="true"
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F0C468] to-[#D6942B] px-5 py-3 text-sm font-bold text-[#0B0F14] shadow-[0_4px_18px_rgba(224,164,62,0.3)] hover:from-[#F6D282] hover:to-[#E0A23A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] whitespace-nowrap"
              >
                <span>Start Life</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>

        {/* Quiet Flat Footer Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-[#7B8BA0]">
          <span>Auto-saved locally on your device · Works offline</span>
          <span className="font-mono-tabular">
            {catalog.eras.length} Eras · {catalog.planets.length || TOTAL_CHARTED_WORLDS} Worlds · {TOTAL_PLAYABLE_JOBS} Careers · {TOTAL_PLAYABLE_EVENTS} Events · {TOTAL_MINIGAME_TYPES} Minigames · {catalog.crimes.length} Crimes · {catalog.life.assets.length} Shop Assets · {(catalog.life.ribbons ?? []).length} Ribbons
          </span>
        </div>
      </main>

      <HallOfFameModal
        open={hallOfFameOpen}
        entries={hallOfFameEntries}
        onEntriesChange={(next) => {
          setHallOfFameEntries(next);
          if (!next.some((e) => e.legacyScore >= 0) && selectedHeirloomId) {
            setSelectedHeirloomId('');
          }
        }}
        onClose={() => setHallOfFameOpen(false)}
      />

      <HolocronGuideModal
        open={guideOpen}
        catalog={catalog}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
};
