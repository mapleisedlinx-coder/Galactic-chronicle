import { resumeFocus } from '../../engine/reimagined';
import React from 'react';
import { lazy, useEffect, useMemo, useState } from 'react';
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
} from '../../engine/types';
import {
  clampStartYearForEra,
  formatGalacticYear,
  generateFamilyBackgroundSeed,
  getActiveFactionsForEra,
  getActiveSaveSlotId,
  getOriginCategories,
  getOriginTraits,
  getUnlockedHeirlooms,
  listSaveSlots,
  loadGameState,
  loadHallOfFame,
  rebuildFamilyPrologue,
  resolveFactionDossier,
  resolveOriginActiveRepDeltas,
  resolveOriginEraFlavor,
  setActiveSaveSlotId,
} from '../../engine/engine';
import type { SaveSlotId } from '../../engine/saveSlots';
import { getDurableSlotRevision, deleteSaveSlotDurable } from '../../engine/saveSlots';
import type { LaunchSlotSnapshot } from './LaunchSlotDialog';
import {
  generateRandomCharacterSetup,
  generateRandomCitizenName,
  generateRandomNameBatch,
} from '../../engine/characterRandomizer';
import type { ForceSensitivityMode, NameGenerationStyle } from '../../engine/characterRandomizer';
import { playDatapadTone } from '../../engine/sound';
import { buildScenarioLaunchOptions } from '../../engine/curatedScenarios';
import { useOptionalLightbox } from '../ImageLightbox';
import type { LightboxEntry } from '../ImageLightbox';

export const HallOfFameModal = lazy(() =>
  import('../HallOfFameModal').then((m) => ({ default: m.HallOfFameModal }))
);

export const HolocronGuideModal = lazy(() =>
  import('../HolocronGuideModal').then((m) => ({ default: m.HolocronGuideModal }))
);

export const ReleaseBriefingModal = lazy(() =>
  import('../ReleaseBriefingModal').then((m) => ({ default: m.ReleaseBriefingModal }))
);

export const TITLE_BG_SRC = './art/mos-eisley.webp';

type TitleViewMode = 'landing' | 'step1' | 'step2' | 'step3';

export interface TitleScreenProps {
  catalog: GameCatalog;
  savedState: CharacterState | null;
  launchChooserOpen?:boolean;
  onStartNew: (options: CreateCharacterOptions,fingerprint?:string) => void;
  onContinue: (overrideState?: CharacterState, openPriority?: boolean, expectedRevision?:string|null) => void;
  onSaveSlotChanged?: (nextState: CharacterState | null) => void;
}

export const STEP_META: Array<{ id: Exclude<TitleViewMode, 'landing'>; num: string; label: string }> = [
  { id: 'step1', num: '01', label: 'Era & Origin' },
  { id: 'step2', num: '02', label: 'Identity' },
  { id: 'step3', num: '03', label: 'Family & Launch' },
];

export function useTitleScreen({
  catalog,
  savedState,
  launchChooserOpen=false,
  onStartNew,
  onContinue,
  onSaveSlotChanged,
}: TitleScreenProps) {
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
  const [deleteDraft,setDeleteDraft]=useState<LaunchSlotSnapshot|null>(null);
  const [deleting,setDeleting]=useState(false);
  const [deleteError,setDeleteError]=useState<string|null>(null);

  const saveSlots = useMemo(() => {
    void slotTick;
    void savedState;
    return listSaveSlots(catalog);
  }, [catalog, slotTick, savedState]);

  // The title's displayed life is bound to this slot/revision, not just the
  // character ID (portable copies can share an identity across slots).
  const displayedRevision=useMemo(()=>getDurableSlotRevision(activeSlotId),[activeSlotId,savedState,slotTick]);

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

  const readReviewedSlot=(slotId:SaveSlotId)=>{
    const revision=getDurableSlotRevision(slotId),loaded=loadGameState(slotId);
    if(getDurableSlotRevision(slotId)!==revision){setBackupFeedback('This slot changed in another window. Select it again.');setSlotTick(n=>n+1);return null;}
    return {revision,loaded};
  };
  const handleContinueCurrent=(_override?:CharacterState,openPriority=false)=>{
    const slotId=getActiveSaveSlotId(),selected=readReviewedSlot(slotId);
    if(slotId!==activeSlotId||!selected?.loaded||selected.loaded.id!==savedState?.id||selected.revision!==displayedRevision){
      setBackupFeedback('The displayed save or active slot changed. Choose the current life from Saves.');setActiveSlotId(slotId);setSlotTick(n=>n+1);setSlotsOpen(true);
      onSaveSlotChanged?.(selected?.loaded??null);return;
    }
    onContinue(selected.loaded,openPriority,selected.revision);
  };
  const handleSelectSlot=(slotId:SaveSlotId)=>{
    const selected=readReviewedSlot(slotId);if(!selected)return;
    playDatapadTone('nav');setActiveSaveSlotId(slotId);setActiveSlotId(slotId);
    onSaveSlotChanged?.(selected.loaded);setSlotTick(n=>n+1);
  };
  const handleLoadAndPlaySlot=(slotId:SaveSlotId)=>{
    const selected=readReviewedSlot(slotId);if(!selected?.loaded)return;
    playDatapadTone('confirm');setActiveSaveSlotId(slotId);setActiveSlotId(slotId);
    onSaveSlotChanged?.(selected.loaded);setSlotsOpen(false);onContinue(selected.loaded,false,selected.revision);
  };
  const handleDeleteSlot=(slotId:SaveSlotId)=>{
    const revision=getDurableSlotRevision(slotId),slot=listSaveSlots(catalog).find(x=>x.slotId===slotId);
    if(!slot||slot.isEmpty||getDurableSlotRevision(slotId)!==revision){setBackupFeedback('This slot changed. Review it again.');setSlotTick(n=>n+1);return;}
    setDeleteDraft({slot,revision});setDeleteError(null);
  };
  const cancelDeleteSlot=()=>{if(!deleting){setDeleteDraft(null);setDeleteError(null);}};
  const confirmDeleteSlot=async()=>{
    if(!deleteDraft||deleting)return;
    setDeleting(true);setDeleteError(null);
    try{
      const slotId=deleteDraft.slot.slotId as SaveSlotId;
      const result=await deleteSaveSlotDurable(slotId,deleteDraft.revision);
      if(!result.success){setDeleteError(result.error??'Could not delete this save safely.');return;}
      playDatapadTone('confirm');setSlotTick(n=>n+1);
      if(slotId===activeSlotId)onSaveSlotChanged?.(null);
      setBackupFeedback(`Cleared ${deleteDraft.slot.label}.`);setDeleteDraft(null);
    }catch{setDeleteError('Could not delete this save safely.');}
    finally{setDeleting(false);}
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
            startingAge: sandboxRules.startingAge ?? 0,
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

  const handleQuickAdultStart = () => {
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
      startingAge: 18,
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
      startingAge: 18,
      forceSensitive: next.forceMode === 'random' ? undefined : next.forceMode === 'yes',
      familySeed: seed,
    });
  };

  const handleLaunchScenario = (scenarioId: string) => {
    const options = buildScenarioLaunchOptions(scenarioId, catalog);
    if (!options) return;
    playDatapadTone('confirm');
    onStartNew(options);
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

  return {
    catalog,
    savedState,
    launchChooserOpen,
    onStartNew,
    onContinue:handleContinueCurrent,
    onSaveSlotChanged,
    viewMode,
    setViewMode,
    slotsOpen,
    setSlotsOpen,
    releaseNotesOpen,
    setReleaseNotesOpen,
    setStartingYear,
    speciesId,
    setSpeciesId,
    homeworld,
    setHomeworld,
    factionId,
    setFactionId,
    nameStyle,
    name,
    setName,
    suggestedNames,
    forceMode,
    setForceMode,
    gender,
    setGender,
    originId,
    setOriginId,
    originCategoryFilter,
    setOriginCategoryFilter,
    selectedHeirloomId,
    setSelectedHeirloomId,
    editFamilyOpen,
    setEditFamilyOpen,
    familySeed,
    hallOfFameEntries,
    setHallOfFameEntries,
    hallOfFameOpen,
    setHallOfFameOpen,
    guideOpen,
    setGuideOpen,
    homeworldQuery,
    setHomeworldQuery,
    sandboxRules,
    setSandboxRules,
    paused,
    setPaused,
    bgFailed,
    setBgFailed,
    activeSlotId,
    setActiveSlotId,
    setSlotTick,
    backupFeedback,
    setBackupFeedback,
    saveSlots,
    populatedSlotCount,
    originCategories,
    originTraits,
    unlockedHeirlooms,
    lightbox,
    eraGalleryItems,
    selectedEra,
    activeFactions,
    minEraYear,
    maxEraYear,
    clampedStartYear,
    hasYearRange,
    yearMilestoneShortcuts,
    activeMilestoneAtYear,
    selectedSpecies,
    selectedFaction,
    selectedFactionDossier,
    selectedOrigin,
    filteredOrigins,
    selectedOriginCategoryLabel,
    selectedOriginEraFlavor,
    selectedOriginActiveRep,
    handleSelectSlot,
    handleLoadAndPlaySlot,
    handleDeleteSlot,deleteDraft,deleting,deleteError,cancelDeleteSlot,confirmDeleteSlot,
    handleSelectEra,
    browseEra,
    handleStepYear,
    handleRerollFamily,
    handleUpdateParentField,
    handleRandomizeName,
    handleSelectNameStyle,
    handleRandomizeCharacter,
    handleQuickRandomStart,
    handleQuickAdultStart,
    handleLaunchScenario,
    handleSubmit,
    focus,
    savedWorld,
    savedEra,
  };
}
