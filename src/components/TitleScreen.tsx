import { resumeFocus, landscape } from '../engine/reimagined';
import { Starhaven } from './Starhaven';
import { GhostSignal } from './GhostSignal';
import { Redline } from './Redline';
import { playerPortrait } from '../engine/starlight';
import {OpeningSky} from './OpeningSky';
import { Pause } from 'lucide-react';
import { LastLight } from './LastLight';
import { Butterfly } from './Butterfly';
import { WorldSetup, ChallengeStart } from './WorldSetup';
import { CollapsibleSection } from './CollapsibleSection';
import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Compass,
  Crown,
  Dice5,
  Edit3,
  FolderOpen,
  HelpCircle,
  Minus,
  Play,
  Plus,
  Search,
  Shuffle,
  Sliders,
  Trash2,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  CharacterGender,
  CharacterOriginId,
  CharacterState,
  CreateCharacterOptions,
  FamilyBackgroundSeed,
  FamilyStructureType,
  GameCatalog,
  HallOfFameEntry,
  OriginCategoryId,
  SandboxRulesConfig,
  ScenarioDef,
} from '../engine/types';
import {
  TOTAL_CHARTED_WORLDS,
  TOTAL_PLAYABLE_EVENTS,
  TOTAL_PLAYABLE_JOBS,
} from '../engine/catalog';
import {
  CHARACTER_GENDERS,
  clampStartYearForEra,
  deleteSaveSlot,
  formatGalacticYear,
  generateFamilyBackgroundSeed,
  getActiveFactionsForEra,
  getActiveSaveSlotId,
  getFamilyStructureLabel,
  getGenderLabel,
  getOriginCategories,
  getOriginTraits,
  getSpeciesHeritageProfile,
  getUnlockedHeirlooms,
  listSaveSlots,
  loadGameState,
  loadHallOfFame,
  rebuildFamilyPrologue,
  resolveFactionDossier,
  resolveOriginActiveRepDeltas,
  resolveOriginEraFlavor,
  setActiveSaveSlotId,
} from '../engine/engine';
import { type SaveSlotId } from '../engine/saveSlots';
import { DynastyBackupSection } from './DynastyBackupSection';
import { FactionDossierView } from './FactionDossierView';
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
import { LightboxCueBadge, useOptionalLightbox, type LightboxEntry } from './ImageLightbox';
import { APP_VERSION } from '../engine/appUpdater';
import { MusicPlayerControl } from './MusicPlayerControl';
import { PWAInstallButton } from './PWAInstall';

const HallOfFameModal = lazy(() =>
  import('./HallOfFameModal').then((m) => ({ default: m.HallOfFameModal }))
);
const HolocronGuideModal = lazy(() =>
  import('./HolocronGuideModal').then((m) => ({ default: m.HolocronGuideModal }))
);
const ReleaseBriefingModal = lazy(() =>
  import('./ReleaseBriefingModal').then((m) => ({ default: m.ReleaseBriefingModal }))
);
const ChallengesAndFeatsModal = lazy(() =>
  import('./ChallengesAndFeatsModal').then((m) => ({ default: m.ChallengesAndFeatsModal }))
);

const TITLE_BG_SRC = './art/mos-eisley.webp';

type TitleViewMode = 'landing' | 'step1' | 'step2' | 'step3';

interface TitleScreenProps {
  catalog: GameCatalog;
  savedState: CharacterState | null;
  onStartNew: (options: CreateCharacterOptions) => void;
  onContinue: (overrideState?: CharacterState, openPriority?: boolean) => void;
  onSaveSlotChanged?: (nextState: CharacterState | null) => void;
}

const STEP_META: Array<{ id: Exclude<TitleViewMode, 'landing'>; num: string; label: string }> = [
  { id: 'step1', num: '01', label: 'Era & Origin' },
  { id: 'step2', num: '02', label: 'Identity' },
  { id: 'step3', num: '03', label: 'Family & Launch' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  catalog,
  savedState,
  onStartNew,
  onContinue,
  onSaveSlotChanged,
}) => {
  const [viewMode, setViewMode] = useState<TitleViewMode>('landing');
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [releaseNotesOpen, setReleaseNotesOpen] = useState(false);

  const [selectedEraId, setSelectedEraId] = useState<string>(catalog.eras[0]?.id ?? 'clone_wars');
  const [startingYear, setStartingYear] = useState<number>(catalog.eras[0]?.startYear ?? -22);
  const [speciesId, setSpeciesId] = useState<string>(
    catalog.eras[0]?.speciesPool[0]?.id ?? 'human'
  );
  const [homeworld, setHomeworld] = useState<string>(
    catalog.eras[0]?.speciesPool[0]?.homeworlds[0] ?? 'Coruscant'
  );
  const [factionId, setFactionId] = useState<string>(
    catalog.eras[0]?.defaultFactionId ?? 'galactic_republic'
  );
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
  const [originCategoryFilter, setOriginCategoryFilter] = useState<'all' | OriginCategoryId>('all');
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
  const [scenariosOpen, setScenariosOpen] = useState(false);
  const [scenariosInitialTab, setScenariosInitialTab] = useState<'scenarios' | 'weekly' | 'achievements'>('scenarios');
  const [homeworldQuery, setHomeworldQuery] = useState('');
  const [sandboxRules, setSandboxRules] = useState<SandboxRulesConfig>({
    ironman: false,
    noAgeLimit: false,
    startingCreditsOverride: 0,
    forceLock: 'default',
  });
  const [paused,setPaused]=useState(false);
  const [bgFailed, setBgFailed] = useState(false);
  const [activeSlotId, setActiveSlotId] = useState<SaveSlotId>(() => getActiveSaveSlotId());
  const [slotTick, setSlotTick] = useState(0);
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);

  const saveSlots = useMemo(() => {
    void slotTick;
    void savedState;
    return listSaveSlots(catalog);
  }, [catalog, slotTick, savedState]);

  const populatedSlotCount = useMemo(
    () => saveSlots.filter((s) => !s.isEmpty).length,
    [saveSlots]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo(0, 0);
    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = 0;
    }
  }, [viewMode]);

  const originCategories = useMemo(() => getOriginCategories(), []);
  const originTraits = useMemo(() => getOriginTraits(), []);
  const heirloomStatuses = useMemo(
    () => getUnlockedHeirlooms(hallOfFameEntries),
    [hallOfFameEntries]
  );
  const unlockedHeirlooms = useMemo(
    () => heirloomStatuses.filter((h) => h.unlocked),
    [heirloomStatuses]
  );

  const lightbox = useOptionalLightbox();
  const eraGalleryItems = useMemo<LightboxEntry[]>(
    () =>
      catalog.eras.map((era) => ({
        kind: 'image',
        src: era.bannerImage,
        alt: `${era.name} era landscape`,
        title: era.name,
        subtitle: `Galactic Era · ${formatGalacticYear(era.startYear)}`,
      })),
    [catalog.eras]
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

  const selectedFaction = useMemo(
    () =>
      activeFactions.find((f) => f.id === factionId) ??
      catalog.factions.find((f) => f.id === factionId),
    [activeFactions, catalog.factions, factionId]
  );

  const selectedFactionDossier = useMemo(
    () =>
      selectedFaction
        ? resolveFactionDossier(selectedFaction, selectedEra.id, catalog)
        : null,
    [selectedFaction, selectedEra.id, catalog]
  );

  const selectedOrigin = useMemo(
    () => originTraits.find((o) => o.id === originId) ?? originTraits[0],
    [originTraits, originId]
  );

  const filteredOrigins = useMemo(
    () =>
      originCategoryFilter === 'all'
        ? originTraits
        : originTraits.filter((o) => o.category === originCategoryFilter),
    [originTraits, originCategoryFilter]
  );

  const selectedOriginCategoryLabel = useMemo(
    () => originCategories.find((c) => c.id === selectedOrigin.category)?.label ?? 'Origin',
    [originCategories, selectedOrigin.category]
  );

  const selectedOriginEraFlavor = useMemo(
    () => resolveOriginEraFlavor(selectedOrigin, selectedEra.id),
    [selectedOrigin, selectedEra.id]
  );

  const selectedOriginActiveRep = useMemo(
    () => resolveOriginActiveRepDeltas(selectedOrigin, activeFactions),
    [selectedOrigin, activeFactions]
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
    if (!slotsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSlotsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slotsOpen]);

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
        startingAge: sandboxRules.startingAge ?? 0,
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
    sandboxRules.startingAge,
    isFamilyCustomEdited,
  ]);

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
      setSlotsOpen(false);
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

  const handleLaunchScenario = (scenario: ScenarioDef) => {
    setScenariosOpen(false);
    const charName = generateRandomCitizenName(undefined, Math.random, {
      speciesId: scenario.speciesId,
      factionId: scenario.factionId,
      eraId: scenario.eraId,
      style: 'species_era',
    });
    const seed = generateFamilyBackgroundSeed(catalog, {
      characterName: charName,
      eraId: scenario.eraId,
      speciesId: scenario.speciesId,
      homeworld: scenario.homeworld,
      factionId: scenario.factionId,
      originId: scenario.originId,
      startingAge: scenario.startingAge,
      forceSensitive: scenario.forceSensitive,
    });
    onStartNew({
      name: charName,
      gender: 'male',
      eraId: scenario.eraId,
      startingYear: scenario.startingYear,
      speciesId: scenario.speciesId,
      homeworld: scenario.homeworld,
      factionId: scenario.factionId,
      originId: scenario.originId,
      startingAge: scenario.startingAge,
      forceSensitive: scenario.forceSensitive,
      familySeed: seed,
      scenarioId: scenario.id,
    });
  };

  const handleSelectEra = (eraId: string) => {
    playDatapadTone('hyperspace');
    const nextEra = catalog.eras.find((e) => e.id === eraId);
    setSelectedEraId(eraId);
    if (nextEra) {
      setStartingYear(nextEra.startYear);
    }
  };

  const browseEra = (delta: number) => {
    const index = catalog.eras.indexOf(selectedEra);
    handleSelectEra(catalog.eras[(index + catalog.eras.length + delta) % catalog.eras.length].id);
  };

  const handleStepYear = (delta: number) => {
    playDatapadTone('nav');
    setStartingYear(clampStartYearForEra(selectedEra, clampedStartYear + delta));
  };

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
        startingAge: sandboxRules.startingAge ?? 0,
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
            factionName: selectedFaction?.name ?? 'Galactic Citizens',
            originName: selectedOrigin?.name ?? 'Core World Aristocrat',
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

  const handleQuickRandomStart = () => {
    playDatapadTone('confirm');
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
    const nextEraObj = catalog.eras.find((e) => e.id === next.eraId) ?? selectedEra;
    const nextSpeciesObj = nextEraObj.speciesPool.find((s) => s.id === next.speciesId);
    const homePool = nextSpeciesObj?.homeworlds ?? [];
    const chosenHomeworld =
      homePool.length > 0 ? homePool[Math.floor(Math.random() * homePool.length)] : undefined;
    const seed = generateFamilyBackgroundSeed(catalog, {
      characterName: next.name,
      eraId: next.eraId,
      speciesId: next.speciesId,
      homeworld: chosenHomeworld || 'Coruscant',
      factionId: next.factionId,
      originId: next.originId,
      startingAge: 0,
      forceSensitive: next.forceMode === 'yes',
    });
    onStartNew({
      name: next.name,
      gender: next.gender,
      eraId: next.eraId,
      startingYear: next.startingYear,
      speciesId: next.speciesId,
      homeworld: chosenHomeworld,
      factionId: next.factionId,
      originId: next.originId,
      forceSensitive: next.forceMode === 'random' ? undefined : next.forceMode === 'yes',
      familySeed: seed,
    });
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (viewMode === 'step1') {
      playDatapadTone('nav');
      setViewMode('step2');
      return;
    }
    if (viewMode === 'step2') {
      playDatapadTone('nav');
      setViewMode('step3');
      return;
    }
    playDatapadTone('confirm');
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
      startingAge: sandboxRules.startingAge ?? 0,
      sandboxRules,
    });
  };

  const focus = resumeFocus(savedState);
  const savedWorld = catalog.planets.find(p => p.id === savedState?.currentPlanetId);
  const savedEra = savedState
    ? catalog.eras.find((e) => e.id === savedState.eraId)
    : undefined;

  return (
    <div
      className="relative min-h-[100dvh] w-full overflow-x-clip bg-[#07090D] text-[#EFF3F8] flex flex-col"
      data-testid="title-screen" data-stage={viewMode}
    >
      {/* Full-bleed AAA Tactical Cinema key art backdrop with measured WCAG AA vignette scrim */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        {!bgFailed && (
          <img
            src={viewMode === 'landing' ? './art/starlight.webp' : TITLE_BG_SRC}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full object-cover object-center opacity-50 scale-[1.01]"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(7,9,13,0.92) 0%, rgba(7,9,13,0.74) 48%, rgba(7,9,13,0.52) 100%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#07090D]/65 via-transparent to-[#07090D]" />
        {viewMode === 'landing' && <OpeningSky paused={paused} />}
      </div>

      <div className="status-bar-shield" aria-hidden="true" />

      {/* Top Navigation Bar — Clean 3-Zone Contract */}
      <header className="relative z-20 android-top-bar border-b border-white/[0.11] holo-glass-bar">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            {viewMode !== 'landing' ? (
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('nav');
                  setViewMode(
                    viewMode === 'step1'
                      ? 'landing'
                      : viewMode === 'step2'
                        ? 'step1'
                        : 'step2'
                  );
                }}
                className="min-h-[38px] px-2.5 inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            ) : (
              <DatapadEmblem className="w-6 h-6 shrink-0" />
            )}
            <span className="font-display text-base sm:text-xl font-bold tracking-[0.06em] text-[#ECEFF4] truncate">
              {viewMode === 'landing' ? 'STAR WARS' : 'NEW CITIZEN'}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-[#96A3B3]">
            <button
              type="button"
              onClick={() => {
                playDatapadTone('nav');
                setSlotsOpen(true);
              }}
              className="hover:text-[#ECEFF4] transition-colors whitespace-nowrap shrink-0"
            >
              Save Slots ({populatedSlotCount}/{saveSlots.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playDatapadTone('nav');
                setHallOfFameEntries(loadHallOfFame());
                setHallOfFameOpen(true);
              }}
              className="hover:text-[#ECEFF4] transition-colors whitespace-nowrap shrink-0"
            >
              Hall of Fame
            </button>
            <button
              type="button"
              onClick={() => {
                playDatapadTone('nav');
                setGuideOpen(true);
              }}
              className="hover:text-[#ECEFF4] transition-colors whitespace-nowrap shrink-0"
            >
              Field Guide
            </button>
            <button
              type="button"
              data-testid="title-release-notes-btn"
              onClick={() => {
                playDatapadTone('nav');
                setReleaseNotesOpen(true);
              }}
              className="text-[#D98A2B] hover:text-[#F4D18C] transition-colors font-mono-tabular whitespace-nowrap shrink-0"
            >
              What&apos;s New v{APP_VERSION}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
             {viewMode==='landing' && <button type="button" className="sl-pause" onClick={()=>setPaused(!paused)} aria-label={paused?'Resume flyby':'Pause flyby'}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}
            {viewMode === 'landing' && (
              <button type="button" className="md:hidden text-xs text-amber-200 min-h-[44px] px-1"
                aria-label="What’s new in Starlight" onClick={()=>setReleaseNotesOpen(true)}>
                v{APP_VERSION}
              </button>
            )}
            <MusicPlayerControl variant="compact" />
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
          </div>
        </div>
      </header>

      {/* LANDING VIEW */}
      {viewMode === 'landing' && (
        <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 lg:py-12">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            {/* Left Primary Launch Column */}
            <div className="wf-welcome lg:col-span-7 space-y-6">
              <div className="space-y-3.5">
                <div className="font-mono-tabular text-xs font-medium text-[#E2A138] tracking-[0.14em] uppercase">
                   {catalog.eras.length} ERAS · {TOTAL_CHARTED_WORLDS}+ WORLDS
                </div>
                <h1 className="font-display text-5xl sm:text-7xl font-extrabold uppercase tracking-[0.015em] text-[#F4F7FB] leading-[0.96] [text-wrap:balance] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)]">
                  Galactic <span>Chronicle</span>
                </h1>
                <p className="max-w-xl text-sm sm:text-base text-[#BAC7D6] leading-relaxed">
                  {savedState ? 'Continue your story or start a new life.' : 'From the Jedi Order to the Outer Rim. Choose your era and shape a family across generations.'}
                </p>
              </div>

              {/* Active Save Resume Card */}
              {savedState && (
                <section
                  data-testid="title-continue-card"
                  className="ri-resume"
                  style={{ backgroundImage: 'linear-gradient(95deg,#07111cf7 5%,#07111cb0 76%,#07111c88),url("' + landscape(savedWorld) + '")' }}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <CharacterAvatar
                      {...playerPortrait(savedState)}
                      size="md"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono-tabular text-[11px] text-[#E2A138] tracking-[0.08em]">
                        {savedWorld?.name ?? savedState.homeworld} · {activeSlotId.replace('_', ' ').toUpperCase()}
                      </div>
                      <div className="font-display text-2xl font-bold tracking-wide text-[#F4F7FB] truncate">
                        {savedState.name}
                      </div>
                      <div className="font-mono-tabular text-xs text-[#A3B2C5] truncate">
                        Age {savedState.age} · {savedEra?.name ?? savedState.eraId} ·{' '}
                        {formatGalacticYear(savedState.currentYear)} ·{' '}
                        {savedState.credits.toLocaleString()} cr
                      </div>
                    </div>
                  </div>
                  {focus && (
                    <button type="button" data-testid="resume-priority" className="ri-resume-focus"
                      onClick={() => onContinue(undefined, true)}>
                      <span><small>Resume · {focus.detail}</small><strong>{focus.title}</strong></span>
                      <ArrowRight size={20} aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="title-continue-btn"
                    onClick={() => {
                      playDatapadTone('confirm');
                      onContinue();
                    }}
                    className="aaa-cta-primary min-h-[48px] px-5 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Continue Life</span>
                  </button>
                </section>
              )}

              {savedState && <Butterfly life={savedState} />}
              <LastLight />

              {/* Primary Launch Buttons */}
              <div className="wf-launch grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="title-new-life-btn"
                  onClick={() => {
                    playDatapadTone('confirm');
                    setViewMode('step1');
                  }}
                  className={`min-h-[52px] px-4 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    savedState ? 'aaa-cta-secondary' : 'aaa-cta-primary'
                  }`}
                >
                  <span>New life</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  data-testid="title-weekly-seed-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setScenariosInitialTab('weekly');
                    setScenariosOpen(true);
                  }}
                  className="aaa-cta-secondary min-h-[52px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap border-[#6BA8D9]/45"
                >
                  <Calendar className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                  <span>Weekly challenge</span>
                </button>

                <button
                  type="button"
                  data-testid="title-scenarios-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setScenariosInitialTab('scenarios');
                    setScenariosOpen(true);
                  }}
                  className="aaa-cta-secondary min-h-[52px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Compass className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />
                  <span>Scenarios</span>
                </button>

                <button
                  type="button"
                  data-testid="title-quick-start-btn"
                  onClick={handleQuickRandomStart}
                  className="aaa-cta-secondary min-h-[52px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Zap className="w-4 h-4 text-[#E2A138]" aria-hidden="true" />
                  <span>Random life</span>
                </button>
              </div>

              <section aria-label="Featured adventures" className="sh-featured">
              <Starhaven full={populatedSlotCount === saveSlots.length}
                startCareer={() => onStartNew({name:'Sera Tann',stationStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:20,speciesId:'human',homeworld:'Corellia',forceSensitive:false,factionId:'independent_civilian'})}/>
              <GhostSignal full={populatedSlotCount === saveSlots.length}
                startCareer={() => onStartNew({name:'Vega Orin',signalStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:18,speciesId:'human',homeworld:'Taris',forceSensitive:false,factionId:'independent_civilian'})}/>
              <Redline full={populatedSlotCount === saveSlots.length}
                startCareer={() => onStartNew({name:'Kira Vale',redlineStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:18,speciesId:'human',homeworld:'Taris',forceSensitive:false,factionId:'independent_civilian'})}/>
              </section>
              <div className="gp-stories">
              <button type="button" data-testid="beacon-start" disabled={populatedSlotCount===saveSlots.length}
                className="bl-start gp-poster" style={{gridColumn:'1 / -1', backgroundImage:"linear-gradient(0deg,#040a14f5,#07152822),url(./art/orbit.webp)"}}
                onClick={()=>onStartNew({name:'Ari Venn',beaconStart:true,eraId:'clone_wars',startingYear:-22,
                  startingAge:28,speciesId:'human',homeworld:'Ryloth',forceSensitive:false,factionId:'galactic_republic'})}>
                <span>Fleet command · 22 BBY</span>
                <strong>The Ninth Beacon</strong>
                <span>{populatedSlotCount===saveSlots.length?'Save slots full':'Rescue 36 civilians · Start in empty slot →'}</span>
              </button>
              <button type="button" data-testid="refugee-start" disabled={populatedSlotCount===saveSlots.length}
                className="bl-start gp-poster" style={{backgroundImage:"linear-gradient(0deg, #060e1bee, #060e1b00 95%), url(./art/pulse-last-seat.webp)"}}
                onClick={()=>onStartNew({name:'Tavi Oran',refugeeStart:true,eraId:'late_republic',startingYear:-49,
                  startingAge:21,speciesId:'human',homeworld:'Ryloth',forceSensitive:false,factionId:'independent_civilian'})}>
                <span>Ryloth · 49 BBY</span>
                <strong>The Last Seat</strong>
                <span>{populatedSlotCount===saveSlots.length?'Save slots full':'Start in empty slot →'}</span>
              </button>
              <button type="button" data-testid="bacta-start" disabled={populatedSlotCount===saveSlots.length}
                className="bl-start gp-poster" onClick={()=>onStartNew({name:'Ren Talla',bactaStart:true,eraId:'clone_wars',
                  startingYear:-22,startingAge:21,speciesId:'human',homeworld:'Corellia',forceSensitive:false,
                  factionId:'independent_civilian'})}>
                <span>Clone Wars · 22 BBY</span>
                <strong>The Bacta Line</strong>
                <span>{populatedSlotCount===saveSlots.length?'Save slots full':'Start in empty slot →'}</span>
              </button>
              </div>
              <ChallengeStart catalog={catalog} start={onStartNew} hasSave={!!savedState} />

              {/* Clean Mobile Utility Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 md:hidden">
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('nav');
                    setSlotsOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.1] bg-[#11151B] px-2 text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#96A3B3]" aria-hidden="true" />
                  <span>Slots ({populatedSlotCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('nav');
                    setHallOfFameEntries(loadHallOfFame());
                    setHallOfFameOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.1] bg-[#11151B] px-2 text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                  <span>Legacy</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('nav');
                    setGuideOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-white/[0.1] bg-[#11151B] px-2 text-xs font-semibold text-[#CBD5E1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#6BA8D9]" aria-hidden="true" />
                  <span>Guide</span>
                </button>
                <button
                  type="button"
                  data-testid="title-release-notes-mobile-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setReleaseNotesOpen(true);
                  }}
                  className="min-h-[44px] rounded-md border border-[#D98A2B]/45 bg-[#11151B] px-2 text-xs font-semibold text-[#F4D18C] inline-flex items-center justify-center gap-1.5 font-mono-tabular whitespace-nowrap"
                >
                  <span>v{APP_VERSION} Notes</span>
                </button>
              </div>
            </div>

            {/* Right Tactical Era Dossier (Desktop + Compact Mobile Summary) */}
            <div className="gc-era-feature lg:col-span-5">
              <div className="aaa-cinema-card aaa-cinema-frame rounded-xl overflow-hidden">
                <div className="relative h-44 w-full">
                  <EraBackdropImage
                    src={selectedEra.bannerImage}
                    alt={selectedEra.name}
                    title={selectedEra.name}
                    className="h-full w-full"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 aaa-plate-scrim-vertical"
                  />
                  {lightbox && (
                    <button
                      type="button"
                      onClick={() => {
                        const eraIdx = Math.max(
                          0,
                          catalog.eras.findIndex((e) => e.id === selectedEra.id)
                        );
                        lightbox.openLightbox(eraGalleryItems, eraIdx);
                      }}
                      aria-label={`Enlarge era artwork: ${selectedEra.name}`}
                      data-testid="title-era-inspect-btn"
                      className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
                    >
                      <LightboxCueBadge position="top-right" />
                    </button>
                  )}
                  <div className="pointer-events-none relative z-20 -mt-40 h-40 flex items-end px-4 pb-3">
                    <div>
                      <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                        FEATURED ERA · {formatGalacticYear(selectedEra.startYear)}
                      </div>
                      <div className="font-display text-2xl font-bold text-[#ECEFF4]">
                        {selectedEra.name}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  <div className="gc-eras">
                    <button type="button" aria-label="Previous era" onClick={()=>browseEra(-1)}><ArrowLeft size={17}/></button>
                    <button type="button" data-testid="choose-featured-era" onClick={()=>{playDatapadTone('confirm');setViewMode('step1')}}>Start in this era</button>
                    <button type="button" aria-label="Next era" onClick={()=>browseEra(1)}><ArrowRight size={17}/></button>
                  </div>
                  <p className="text-xs text-[#96A3B3] leading-relaxed">{selectedEra.summary}</p>
                  <div className="grid grid-cols-3 gap-2 border-t border-white/[0.08] pt-3 font-mono-tabular">
                    <div>
                      <div className="text-[10px] text-[#64748B]">CAREERS</div>
                      <div className="text-base font-bold text-[#ECEFF4]">
                        {TOTAL_PLAYABLE_JOBS}+
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#64748B]">EVENTS</div>
                      <div className="text-base font-bold text-[#ECEFF4]">
                        {TOTAL_PLAYABLE_EVENTS}+
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#64748B]">WORLDS</div>
                      <div className="text-base font-bold text-[#ECEFF4]">
                        {TOTAL_CHARTED_WORLDS}+
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* 3-STEP GUIDED CHARACTER CREATOR */}
      {viewMode !== 'landing' && (
        <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pt-5 pb-28 sm:px-6">
          {/* Clean 3-Step Indicator + Quick Randomize */}
          <div className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-white/[0.1] pb-4">
            <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
              {STEP_META.map((step, idx) => {
                const isActive = viewMode === step.id;
                const stepOrder = viewMode === 'step1' ? 0 : viewMode === 'step2' ? 1 : 2;
                const isComplete = idx < stepOrder;
                const shortLabel =
                  step.id === 'step1' ? 'Era' : step.id === 'step2' ? 'Identity' : 'Launch';
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      setViewMode(step.id);
                    }}
                    className={`min-h-[40px] px-2 sm:px-3 rounded-md inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap border transition-colors ${
                      isActive
                        ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                        : isComplete
                          ? 'border-[#3FA372]/40 bg-[#0F1B16] text-[#7FE0AE]'
                          : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                    }`}
                  >
                    <span className="font-mono-tabular text-[11px]">
                      {isComplete ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : step.num}
                    </span>
                    <span className="sm:hidden">{shortLabel}</span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleRandomizeCharacter}
              className="min-h-[40px] px-3 rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#ECEFF4] inline-flex items-center justify-center gap-1.5 hover:border-[#D98A2B] whitespace-nowrap self-start sm:self-auto"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
              <span>Randomize All</span>
            </button>
          </div>

          {/* STEP 1: ERA, TIMELINE, FACTION & ORIGIN */}
          {viewMode === 'step1' && (
            <div className="space-y-6" data-testid="creator-step-1">
              <section className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold text-[#ECEFF4]">
                    01. Select Galactic Era
                  </h2>
                  <span className="font-mono-tabular text-xs text-[#D98A2B]">
                    {formatGalacticYear(clampedStartYear)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {catalog.eras.map((era) => {
                    const active = era.id === selectedEra.id;
                    return (
                      <button
                        key={era.id}
                        type="button"
                        data-testid={`era-card-${era.id}`}
                        onClick={() => handleSelectEra(era.id)}
                        className={`text-left rounded-lg border p-3.5 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#171D26]'
                            : 'border-white/[0.1] bg-[#11151B] hover:border-white/[0.24]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display text-lg font-bold text-[#ECEFF4] truncate">
                            {era.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#D98A2B] shrink-0">
                            {formatGalacticYear(era.startYear)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#96A3B3] line-clamp-2 leading-snug">
                          {era.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Starting Year Control */}
                {hasYearRange && (
                  <div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#ECEFF4]">Starting Year</div>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          {activeMilestoneAtYear
                            ? `Flashpoint: ${activeMilestoneAtYear.title}`
                            : `${formatGalacticYear(minEraYear)} to ${formatGalacticYear(maxEraYear)}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStepYear(-5)}
                          className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] font-mono-tabular text-xs text-[#CBD5E1]"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepYear(-1)}
                          aria-label="Decrease starting year"
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md border border-white/[0.12] bg-[#090B0E] text-[#CBD5E1]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[78px] text-center font-mono-tabular text-sm font-bold text-[#D98A2B]">
                          {formatGalacticYear(clampedStartYear)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStepYear(1)}
                          aria-label="Increase starting year"
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md border border-white/[0.12] bg-[#090B0E] text-[#CBD5E1]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepYear(5)}
                          className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] font-mono-tabular text-xs text-[#CBD5E1]"
                        >
                          +5
                        </button>
                      </div>
                    </div>
                    {yearMilestoneShortcuts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.06]">
                        {yearMilestoneShortcuts.map((ms) => (
                          <button
                            key={ms.year}
                            type="button"
                            onClick={() => {
                              playDatapadTone('nav');
                              setStartingYear(ms.year);
                            }}
                            className={`min-h-[34px] px-2.5 rounded-md border text-[11px] font-medium ${
                              clampedStartYear === ms.year
                                ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                                : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3] hover:text-white'
                            }`}
                          >
                            {formatGalacticYear(ms.year)} · {ms.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Starting Faction */}
              <section className="space-y-2.5">
                <h3 className="font-display text-xl font-bold text-[#ECEFF4]">
                  Starting Allegiance
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {activeFactions.map((fac) => {
                    const active = fac.id === factionId;
                    const facDossier = resolveFactionDossier(fac, selectedEra.id, catalog);
                    return (
                      <button
                        key={fac.id}
                        type="button"
                        onClick={() => {
                          playDatapadTone('nav');
                          setFactionId(fac.id);
                        }}
                        className={`min-h-[48px] text-left rounded-lg border px-3 py-2.5 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#171D26] text-[#ECEFF4]'
                            : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#ECEFF4] truncate">{fac.name}</div>
                        <div className="text-[11px] text-[#96A3B3] truncate">
                          Led by {facDossier.activeLeader.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedFaction && selectedFactionDossier && (
                  <FactionDossierView
                    key={`${selectedEra.id}-${selectedFaction.id}`}
                    faction={selectedFaction}
                    dossier={selectedFactionDossier}
                    eraName={selectedEra.name}
                    mode="creator"
                  />
                )}
              </section>

              {/* Origin Background */}
              <section className="space-y-3" data-testid="origin-picker-section">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#ECEFF4]">Origin Background</h3>
                  <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                    {filteredOrigins.length} of {originTraits.length} origins
                  </span>
                </div>

                {/* Single-line Horizontal Category Filter Tabs */}
                <div
                  role="tablist"
                  aria-label="Origin background categories"
                  className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={originCategoryFilter === 'all'}
                    data-testid="origin-cat-all"
                    onClick={() => {
                      playDatapadTone('nav');
                      setOriginCategoryFilter('all');
                    }}
                    className={`min-h-[44px] px-3 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      originCategoryFilter === 'all'
                        ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                        : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                    }`}
                  >
                    All ({originTraits.length})
                  </button>
                  {originCategories.map((cat) => {
                    const active = originCategoryFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`origin-cat-${cat.id}`}
                        onClick={() => {
                          playDatapadTone('nav');
                          setOriginCategoryFilter(cat.id);
                        }}
                        className={`min-h-[44px] px-3 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                        }`}
                      >
                        {cat.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Compact Selection Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredOrigins.map((origin) => {
                    const active = origin.id === originId;
                    const statParts: string[] = [];
                    if (origin.statBonuses.intellect) {
                      statParts.push(
                        `${origin.statBonuses.intellect > 0 ? '+' : ''}${origin.statBonuses.intellect} INT`
                      );
                    }
                    if (origin.statBonuses.combat) {
                      statParts.push(
                        `${origin.statBonuses.combat > 0 ? '+' : ''}${origin.statBonuses.combat} CMB`
                      );
                    }
                    if (origin.statBonuses.charisma) {
                      statParts.push(
                        `${origin.statBonuses.charisma > 0 ? '+' : ''}${origin.statBonuses.charisma} CHR`
                      );
                    }
                    if (origin.statBonuses.health) {
                      statParts.push(
                        `${origin.statBonuses.health > 0 ? '+' : ''}${origin.statBonuses.health} HLT`
                      );
                    }
                    if (origin.statBonuses.morale) {
                      statParts.push(
                        `${origin.statBonuses.morale > 0 ? '+' : ''}${origin.statBonuses.morale} MRL`
                      );
                    }
                    if (origin.forceAffinityBonus > 0) {
                      statParts.push(`+${Math.round(origin.forceAffinityBonus * 100)}% Force`);
                    }

                    return (
                      <button
                        key={origin.id}
                        type="button"
                        data-testid={`origin-card-${origin.id}`}
                        onClick={() => {
                          playDatapadTone('nav');
                          setOriginId(origin.id);
                        }}
                        className={`min-h-[44px] text-left rounded-lg border px-3 py-2.5 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#171D26]'
                            : 'border-white/[0.1] bg-[#11151B] hover:border-white/[0.22]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-bold text-[#ECEFF4] truncate">
                            {origin.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#D98A2B] shrink-0">
                            {origin.startingCreditsBonus >= 0 ? '+' : ''}
                            {origin.startingCreditsBonus.toLocaleString()} cr
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#96A3B3] leading-snug line-clamp-1">
                          {origin.tagline}
                        </p>
                        {statParts.length > 0 && (
                          <div className="mt-1 font-mono-tabular text-[11px] text-[#7D91A8] truncate">
                            {statParts.join(' · ')}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Live Era-Reactive Selected Origin Dossier */}
                <div
                  data-testid="selected-origin-dossier"
                  className="rounded-lg border border-white/[0.12] bg-[#11151B] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-2">
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                        ORIGIN DOSSIER · {selectedOriginCategoryLabel.toUpperCase()}
                      </div>
                      <div className="text-sm font-bold text-[#ECEFF4]">
                        {selectedOrigin.name}
                      </div>
                    </div>
                    <div className="font-mono-tabular text-xs text-[#F4D18C] whitespace-nowrap">
                      {selectedOrigin.startingCreditsBonus >= 0 ? '+' : ''}
                      {selectedOrigin.startingCreditsBonus.toLocaleString()} cr
                      {selectedOrigin.forceAffinityBonus > 0
                        ? ` · +${Math.round(selectedOrigin.forceAffinityBonus * 100)}% Force Odds`
                        : ''}
                    </div>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {selectedOriginEraFlavor}
                  </p>

                  <div className="pt-1 border-t border-white/[0.06] space-y-1 text-[11px]">
                    <div className="font-mono-tabular text-[#8FA0B5]">
                      Era Standing ({selectedEra.name}):
                    </div>
                    {selectedOriginActiveRep.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
                        {selectedOriginActiveRep.map((rep) => (
                          <span
                            key={rep.factionId}
                            className={rep.delta >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}
                          >
                            {rep.factionShortName} {rep.delta >= 0 ? `+${rep.delta}` : rep.delta}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="font-mono-tabular text-[#7B8BA0]">
                        Neutral standing across active factions in this era
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* STEP 2: IDENTITY, SPECIES, HOMEWORLD & FORCE */}
          {viewMode === 'step2' && (
            <div className="space-y-6" data-testid="creator-step-2">
              {/* Live Portrait Dossier Header */}
              <div className="rounded-lg border border-white/[0.12] bg-[#11151B] p-4 flex items-center gap-4">
                <CharacterAvatar
                  name={name || 'Citizen'}
                  gender={gender}
                  speciesId={speciesId}
                  factionId={factionId}
                  age={18}
                  forceSensitive={forceMode === 'yes'}
                  forceAlignment={0}
                  forceLevel={forceMode === 'yes' ? 35 : 0}
                  size="lg"
                />
                <div className="min-w-0 space-y-1">
                  <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                    CITIZEN DOSSIER · {selectedEra.name}
                  </div>
                  <div className="font-display text-2xl font-bold text-[#ECEFF4] truncate">
                    {name.trim() || 'Unnamed Citizen'}
                  </div>
                  <div className="font-mono-tabular text-xs text-[#96A3B3]">
                    {selectedSpecies?.name} · {homeworld} · {getGenderLabel(gender)}
                  </div>
                </div>
              </div>

              {/* Name & Generator */}
              <CollapsibleSection
                sectionKey="creator_character_name"
                defaultOpen={true}
                title="Character Name"
                meta={name.trim() || 'Unnamed'}
                borderClass="border-white/[0.1]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="character-name-input" className="text-xs font-semibold text-[#CBD5E1]">
                      Given &amp; Family Name
                    </label>
                    <button
                      type="button"
                      onClick={handleRandomizeName}
                      className="min-h-[38px] px-3 rounded-md border border-white/[0.12] bg-[#090B0E] text-xs font-semibold text-[#D98A2B] inline-flex items-center gap-1.5"
                    >
                      <Dice5 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reroll Name</span>
                    </button>
                  </div>
                  <input
                    id="character-name-input"
                    data-testid="character-name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={40}
                    placeholder="Enter character name"
                    className="w-full min-h-[46px] rounded-md border border-white/[0.15] bg-[#090B0E] px-3.5 text-sm font-medium text-[#ECEFF4] focus:border-[#D98A2B] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'species_era', label: 'Lore Matched' },
                        { id: 'core_world', label: 'Core World' },
                        { id: 'outer_rim', label: 'Outer Rim' },
                        { id: 'force_mystic', label: 'Force Mystic' },
                      ] as Array<{ id: NameGenerationStyle; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleSelectNameStyle(st.id)}
                        className={`min-h-[34px] px-2.5 rounded-md border text-[11px] font-semibold ${
                          nameStyle === st.id
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.06]">
                    {suggestedNames.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => {
                          playDatapadTone('nav');
                          setName(sug);
                        }}
                        className="min-h-[34px] px-2.5 rounded-md border border-white/[0.08] bg-[#090B0E] text-xs text-[#CBD5E1] hover:border-[#D98A2B]"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>
              </CollapsibleSection>

              {/* Gender & Force Sensitivity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CollapsibleSection
                  sectionKey="creator_gender"
                  defaultOpen={true}
                  title="Gender"
                  meta={getGenderLabel(gender)}
                  borderClass="border-white/[0.1]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="p-4">
                    <div className="grid grid-cols-3 gap-2">
                      {CHARACTER_GENDERS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setGender(g);
                          }}
                          className={`min-h-[44px] rounded-md border text-xs font-semibold ${
                            gender === g
                              ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3]'
                          }`}
                        >
                          {getGenderLabel(g)}
                        </button>
                      ))}
                    </div>
                  </div>
                </CollapsibleSection>

                <CollapsibleSection
                  sectionKey="creator_force_sensitivity"
                  defaultOpen={true}
                  title="Force Sensitivity"
                  meta={
                    forceMode === 'yes'
                      ? 'Force-Attuned'
                      : forceMode === 'no'
                        ? 'Non-Force'
                        : 'Chance'
                  }
                  metaAccentClass="text-[#6BA8D9]"
                  borderClass="border-white/[0.1]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="p-4">
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'random', label: 'Chance' },
                          { id: 'yes', label: 'Force-Attuned' },
                          { id: 'no', label: 'Non-Force' },
                        ] as Array<{ id: ForceSensitivityMode; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setForceMode(opt.id);
                          }}
                          className={`min-h-[44px] px-2 rounded-md border text-xs font-semibold ${
                            forceMode === opt.id
                              ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </CollapsibleSection>
              </div>

              {/* Species & Homeworld */}
              <CollapsibleSection
                sectionKey="creator_species_homeworld"
                defaultOpen={true}
                title="Species & Birth Homeworld"
                meta={`${selectedSpecies?.name ?? ''} · ${homeworld}`}
                borderClass="border-white/[0.1]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {selectedEra.speciesPool.map((sp) => {
                      const active = sp.id === speciesId;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setSpeciesId(sp.id);
                            if (sp.homeworlds[0]) setHomeworld(sp.homeworlds[0]);
                          }}
                          className={`min-h-[46px] text-left rounded-md border px-3 py-2 ${
                            active
                              ? 'border-[#D98A2B] bg-[#171D26] text-[#ECEFF4]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3] hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-bold text-[#ECEFF4] truncate">{sp.name}</div>
                          <div className="font-mono-tabular text-[10px] text-[#96A3B3]">
                            Lifespan {sp.lifespanMin}–{sp.lifespanMax} yrs
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedSpecies && (
                    <div className="rounded-md border border-white/[0.08] bg-[#0B0F14] px-3 py-2 text-[11px] text-[#A3B2C5]">
                      <span className="font-semibold text-[#F4D18C]">
                        {getSpeciesHeritageProfile(selectedSpecies.id).title}:
                      </span>{' '}
                      {getSpeciesHeritageProfile(selectedSpecies.id).passiveNote}
                    </div>
                  )}

                  {selectedSpecies && selectedSpecies.homeworlds.length > 0 && (() => {
                    const q = homeworldQuery.trim().toLowerCase();
                    const filteredHomeworlds = q
                      ? selectedSpecies.homeworlds.filter((hw) => hw.toLowerCase().includes(q))
                      : selectedSpecies.homeworlds;
                    return (
                      <div className="pt-2 border-t border-white/[0.07] space-y-2.5" data-testid="birth-homeworld-picker">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-[#96A3B3]">
                            Birth Homeworld ({selectedSpecies.homeworlds.length} charted worlds)
                          </div>
                          {selectedSpecies.homeworlds.length > 8 && (
                            <div className="relative w-full sm:w-56">
                              <Search
                                className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                type="text"
                                value={homeworldQuery}
                                onChange={(e) => setHomeworldQuery(e.target.value)}
                                placeholder={`Filter ${selectedSpecies.homeworlds.length} worlds...`}
                                aria-label="Filter birth homeworlds"
                                data-testid="homeworld-search-input"
                                className="w-full min-h-[38px] rounded-md border border-white/[0.12] bg-[#090B0E] pl-8 pr-2.5 text-xs text-[#ECEFF4] placeholder:text-[#64748B]"
                              />
                            </div>
                          )}
                        </div>
                        <div className="max-h-48 overflow-y-auto pr-1 flex flex-wrap gap-1.5">
                          {filteredHomeworlds.map((hw) => (
                            <button
                              key={hw}
                              type="button"
                              onClick={() => {
                                playDatapadTone('nav');
                                setHomeworld(hw);
                              }}
                              className={`min-h-[38px] px-3 rounded-md border text-xs font-semibold ${
                                homeworld === hw
                                  ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                                  : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3] hover:text-white'
                              }`}
                            >
                              {hw}
                            </button>
                          ))}
                          {filteredHomeworlds.length === 0 && (
                            <div className="text-xs text-[#64748B] py-1">
                              No matching birth worlds for &ldquo;{homeworldQuery}&rdquo;.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </CollapsibleSection>
            </div>
          )}

          {/* STEP 3: FAMILY, STORYTELLER, HEIRLOOM & FINAL SUMMARY */}
          {viewMode === 'step3' && (
            <div className="space-y-5" data-testid="creator-step-3">
              {/* Family Background */}
              <CollapsibleSection
                sectionKey="creator_family_background"
                defaultOpen={true}
                title="Family Background"
                subtitle={getFamilyStructureLabel(familySeed.structure)}
                icon={<Users className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                borderClass="border-white/[0.12]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRerollFamily()}
                      className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] text-xs font-semibold text-[#D98A2B]"
                    >
                      Reroll
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditFamilyOpen((v) => !v)}
                      className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{editFamilyOpen ? 'Done' : 'Edit'}</span>
                    </button>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {familySeed.familyPrologue}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'two_parent', label: 'Two Parents' },
                        { id: 'single_parent', label: 'Single Parent' },
                        { id: 'orphan', label: 'Orphan / Foundling' },
                      ] as Array<{ id: FamilyStructureType; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleRerollFamily(st.id)}
                        className={`min-h-[36px] px-2.5 rounded-md border text-[11px] font-semibold ${
                          familySeed.structure === st.id
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  {editFamilyOpen && familySeed.parents.length > 0 && (
                    <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
                      {familySeed.parents.map((p) => (
                        <div
                          key={p.id}
                          className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-md border border-white/[0.08] bg-[#090B0E] p-2.5"
                        >
                          <input
                            type="text"
                            value={p.name}
                            onChange={(e) =>
                              handleUpdateParentField(p.id, { name: e.target.value })
                            }
                            aria-label="Parent name"
                            className="min-h-[38px] rounded border border-white/[0.1] bg-[#11151B] px-2.5 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={p.occupation}
                            onChange={(e) =>
                              handleUpdateParentField(p.id, { occupation: e.target.value })
                            }
                            aria-label="Parent occupation"
                            className="min-h-[38px] rounded border border-white/[0.1] bg-[#11151B] px-2.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateParentField(p.id, { alive: !p.alive })}
                            className={`min-h-[38px] rounded border text-xs font-semibold ${
                              p.alive
                                ? 'border-[#3FA372]/50 bg-[#102019] text-[#7FE0AE]'
                                : 'border-[#DC4C4C]/50 bg-[#231215] text-[#F5A3A3]'
                            }`}
                          >
                            {p.alive ? 'Status: Living' : 'Status: Deceased'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CollapsibleSection>

              {/* Dynasty Heirlooms (if unlocked) */}
              {unlockedHeirlooms.length > 0 && (
                <CollapsibleSection
                  sectionKey="creator_dynasty_heirloom"
                  defaultOpen={true}
                  title="Dynasty Heirloom"
                  meta={
                    selectedHeirloomId
                      ? unlockedHeirlooms.find((h) => h.heirloom.id === selectedHeirloomId)?.heirloom.name ?? 'Selected'
                      : 'None'
                  }
                  icon={<Crown className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                  borderClass="border-white/[0.12]"
                  bgClass="bg-[#11151B]"
                  compact
                >
                  <div className="p-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedHeirloomId('')}
                      className={`min-h-[38px] px-3 rounded-md border text-xs font-semibold ${
                        selectedHeirloomId === ''
                          ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                          : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                      }`}
                    >
                      None
                    </button>
                    {unlockedHeirlooms.map((h) => (
                      <button
                        key={h.heirloom.id}
                        type="button"
                        onClick={() => setSelectedHeirloomId(h.heirloom.id)}
                        className={`min-h-[38px] px-3 rounded-md border text-xs font-semibold ${
                          selectedHeirloomId === h.heirloom.id
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3]'
                        }`}
                      >
                        {h.heirloom.name}
                      </button>
                    ))}
                  </div>
                </CollapsibleSection>
              )}

              {/* Custom Sandbox & Challenge Rules */}
              <CollapsibleSection
                sectionKey="creator_sandbox_rules"
                defaultOpen={true}
                testId="sandbox-rules-section"
                title="Sandbox & Challenge Rules"
                subtitle="Storyteller pacing, Ironman rules, lifespan, and starting credits"
                icon={<Sliders className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                borderClass="border-white/[0.12]"
                bgClass="bg-[#11151B]"
                compact
              >
                <div className="p-4 space-y-3">
                  <WorldSetup rules={sandboxRules} set={setSandboxRules}/>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="min-h-[44px] flex items-center gap-2.5 rounded-md border border-white/[0.1] bg-[#0B0F14] px-3 py-2 text-xs text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sandboxRules.ironman)}
                        onChange={(e) =>
                          setSandboxRules((prev) => ({ ...prev, ironman: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#D98A2B]"
                      />
                      <span>Ironman · permanent death</span>
                    </label>
                    <label className="min-h-[44px] flex items-center gap-2.5 rounded-md border border-white/[0.1] bg-[#0B0F14] px-3 py-2 text-xs text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(sandboxRules.noAgeLimit)}
                        onChange={(e) =>
                          setSandboxRules((prev) => ({ ...prev, noAgeLimit: e.target.checked }))
                        }
                        className="w-4 h-4 accent-[#D98A2B]"
                      />
                      <span>No Age Limit (disable natural old-age death)</span>
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs text-[#96A3B3]">Starting Credits Preset</div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'Standard', value: 0 },
                        { label: '5,000 cr', value: 5000 },
                        { label: '25,000 cr', value: 25000 },
                        { label: '100,000 cr', value: 100000 },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            playDatapadTone('nav');
                            setSandboxRules((prev) => ({ ...prev, startingCreditsOverride: opt.value }));
                          }}
                          className={`min-h-[40px] px-3 rounded-md border font-mono-tabular text-xs font-semibold ${
                            (sandboxRules.startingCreditsOverride ?? 0) === opt.value
                              ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                              : 'border-white/[0.1] bg-[#090B0E] text-[#96A3B3]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </CollapsibleSection>

              {/* Final Launch Dossier Summary */}
              <section className="rounded-lg border border-[#D98A2B]/40 bg-[#14181F] p-4">
                <div className="font-mono-tabular text-[11px] text-[#D98A2B] mb-2">
                  DEPLOYMENT BRIEF · READY FOR LAUNCH
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-[#64748B]">Citizen</div>
                    <div className="font-semibold text-[#ECEFF4] truncate">
                      {name.trim() || 'Kaelen Vey'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Era & Year</div>
                    <div className="font-mono-tabular font-semibold text-[#ECEFF4] truncate">
                      {formatGalacticYear(clampedStartYear)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">World & Species</div>
                    <div className="font-semibold text-[#ECEFF4] truncate">
                      {selectedSpecies?.name} · {homeworld}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Allegiance</div>
                    <div className="font-semibold text-[#ECEFF4] truncate">
                      {selectedFaction?.shortName ?? factionId}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Sticky Bottom Step Action Bar (Thumb Zone) */}
          <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/[0.12] bg-[#0B0E12]/96 px-4 py-3 pb-safe">
            <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('nav');
                  setViewMode(
                    viewMode === 'step1'
                      ? 'landing'
                      : viewMode === 'step2'
                        ? 'step1'
                        : 'step2'
                  );
                }}
                className="min-h-[48px] px-4 rounded-md border border-white/[0.14] bg-[#11151B] text-sm font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{viewMode === 'step1' ? 'Title' : 'Previous'}</span>
              </button>

              {viewMode !== 'step3' ? (
                <button
                  key="creator-next-step-btn"
                  type="button"
                  data-testid="creator-next-step-btn"
                  onClick={() => {
                    playDatapadTone('nav');
                    setViewMode(viewMode === 'step1' ? 'step2' : 'step3');
                  }}
                  className="flex-1 sm:flex-initial sm:min-w-[220px] min-h-[48px] px-6 rounded-md bg-[#D98A2B] text-[#090B0E] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#E59B3E]"
                >
                  <span>
                    {viewMode === 'step1' ? 'Next: Identity' : 'Next: Family & Launch'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  key="creator-launch-btn"
                  type="button"
                  data-testid="creator-launch-btn"
                  data-start="true"
                  onClick={() => handleSubmit()}
                  className="flex-1 sm:flex-initial sm:min-w-[240px] min-h-[48px] px-6 rounded-md bg-[#D98A2B] text-[#090B0E] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#E59B3E]"
                >
                  <span>Enter the Galaxy</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save Slots & JSON Backup Drawer */}
      {slotsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save Slots and Backup"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSlotsOpen(false);
          }}
        >
          <div className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-lg border border-white/[0.14] bg-[#11151B] overflow-hidden">
            <div className="shrink-0 flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#ECEFF4]">
                  Chronicle Save Slots
                </h2>
                <p className="font-mono-tabular text-[11px] text-[#96A3B3]">
                  Select active slot or export/import JSON backup
                </p>
              </div>
              <button
                type="button"
                aria-label="Close save slots"
                onClick={() => setSlotsOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-white/[0.12] text-[#96A3B3] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {saveSlots.map((slot) => {
                const slotId = slot.slotId as SaveSlotId;
                const isSelected = slotId === activeSlotId;
                return (
                  <div
                    key={slot.slotId}
                    className={`rounded-lg border p-3.5 space-y-2.5 ${
                      isSelected
                        ? 'border-[#D98A2B] bg-[#171D26]'
                        : 'border-white/[0.1] bg-[#0D1015]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                          {slot.label.toUpperCase()} {isSelected ? '· ACTIVE' : ''}
                        </div>
                        {!slot.isEmpty ? (
                          <>
                            <div className="text-sm font-bold text-[#ECEFF4] truncate">
                              {slot.characterName ?? 'Saved Citizen'}{slot.timelineName && ' · ' + slot.timelineName}
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                              Age {slot.age ?? 0} · {slot.eraName ?? 'Unknown Era'} ·{' '}
                              {formatGalacticYear(slot.currentYear ?? 0)}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-[#64748B]">Empty Save Slot</div>
                        )}
                      </div>
                      {!isSelected && (
                        <button
                          type="button"
                          onClick={() => handleSelectSlot(slotId)}
                          className="min-h-[36px] px-2.5 rounded border border-white/[0.12] text-xs font-semibold text-[#CBD5E1]"
                        >
                          Select
                        </button>
                      )}
                    </div>
                    {!slot.isEmpty && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleLoadAndPlaySlot(slotId)}
                          className="flex-1 min-h-[40px] rounded-md bg-[#D98A2B] text-[#090B0E] text-xs font-bold"
                        >
                          Load & Resume
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(slotId)}
                          aria-label={`Clear ${slot.label}`}
                          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-[#DC4C4C]/40 bg-[#231215] text-[#F5A3A3]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* 1-Click Full Dynasty Backup & Restore */}
              <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
                <DynastyBackupSection
                  activeSlotId={activeSlotId}
                  activeState={loadGameState(activeSlotId) ?? savedState}
                  onRestored={(primaryState, summary) => {
                    setActiveSlotId(getActiveSaveSlotId());
                    setSlotTick((n) => n + 1);
                    setHallOfFameEntries(loadHallOfFame());
                    setBackupFeedback(summary);
                    onSaveSlotChanged?.(primaryState);
                  }}
                />

                {backupFeedback && (
                  <div className="font-mono-tabular text-xs text-[#D98A2B]">{backupFeedback}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {hallOfFameOpen && (
        <Suspense fallback={null}>
          <HallOfFameModal
            open={hallOfFameOpen}
            entries={hallOfFameEntries}
            onEntriesChange={setHallOfFameEntries}
            onClose={() => setHallOfFameOpen(false)}
          />
        </Suspense>
      )}

      {guideOpen && (
        <Suspense fallback={null}>
          <HolocronGuideModal
            open={guideOpen}
            onClose={() => setGuideOpen(false)}
            catalog={catalog}
          />
        </Suspense>
      )}

      {releaseNotesOpen && (
        <Suspense fallback={null}>
          <ReleaseBriefingModal
            open={releaseNotesOpen}
            onClose={() => setReleaseNotesOpen(false)}
          />
        </Suspense>
      )}

      {scenariosOpen && (
        <Suspense fallback={null}>
          <ChallengesAndFeatsModal
            open={scenariosOpen}
            initialTab={scenariosInitialTab}
            state={savedState}
            onClose={() => setScenariosOpen(false)}
            onLaunchScenario={handleLaunchScenario}
          />
        </Suspense>
      )}
    </div>
  );
};
