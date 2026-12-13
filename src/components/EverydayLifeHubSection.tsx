import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Coffee,
  Flame,
  Gauge,
  GraduationCap,
  Music,
  Scale,
  ScrollText,
  Sparkles,
  Tv,
  Utensils,
  Wrench,
} from 'lucide-react';
import type { CharacterState, GameCatalog, HobbyId } from '../engine/types';
import {
  AGE_GATES,
  celebrateActiveFestival,
  checkHobbyAccess,
  enjoyLocalPlanetaryMeal,
  ensureDailyLifeState,
  getDailyRoutines,
  getHobbyMasteryRank,
  getHobbyTracks,
  getLifeStage,
  getPlanetaryLivingAlmanac,
  isRoutineAllowedForAge,
  practiceHobby,
  selectDailyRoutine,
} from '../engine/engine';
import {
  HIGHER_EDUCATION_ACADEMIES,
  NEIGHBORHOOD_DISTRICTS,
  OPERA_ARTS_ENTRY_COST,
  competePodracingOrArts,
  enrollHigherEducation,
  ensureEverydayExpandedState,
  moveNeighborhoodDistrict,
  resolveLegalOrCourtroomCase,
  setEstateWillPlan,
} from '../engine/everydayExpanded';
import type { DatapadToneKind } from '../engine/sound';
import {
  CorellianSabaccModal,
  SwoopCanyonSprintModal,
} from './FrontierPlayableModals';
import { CollapsibleSection } from './CollapsibleSection';
import { SceneBackdropBanner } from './SceneBackdropBanner';
import { resolveActivitySceneVisual } from '../engine/visualAtmosphere';

interface EverydayLifeHubSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
}

function getHobbyIcon(hobbyId: HobbyId) {
  if (hobbyId === 'swoop_racing') {
    return <Gauge className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />;
  }
  if (hobbyId === 'sabacc_nights') {
    return <Sparkles className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />;
  }
  if (hobbyId === 'holodramas') {
    return <Tv className="w-4 h-4 text-[#4EA8DE] shrink-0" aria-hidden="true" />;
  }
  return <Wrench className="w-4 h-4 text-[#4EBA87] shrink-0" aria-hidden="true" />;
}

export const EverydayLifeHubSection: React.FC<EverydayLifeHubSectionProps> = ({
  state,
  catalog,
  onRunExpansion,
}) => {
  const daily = useMemo(() => ensureDailyLifeState(state), [state]);
  const almanac = useMemo(() => getPlanetaryLivingAlmanac(state, catalog), [state, catalog]);
  const allRoutines = useMemo(() => getDailyRoutines(catalog), [catalog]);
  const routines = useMemo(
    () => allRoutines.filter((r) => isRoutineAllowedForAge(r, state.age)),
    [allRoutines, state.age]
  );
  const hobbies = useMemo(() => getHobbyTracks(catalog), [catalog]);
  const lifeStage = useMemo(() => getLifeStage(state.age), [state.age]);

  const activeRoutine =
    allRoutines.find((r) => r.id === daily.routineId) ?? routines[0] ?? allRoutines[0];
  const locked = !state.alive || Boolean(state.prison);
  const isChildFamilyAge = state.age < AGE_GATES.ADULT_ROUTINES;
  const mealDone = daily.lastMealYear === state.currentYear;
  const festivalDone = daily.lastFestivalYear === state.currentYear;
  const actionsLocked = locked || state.actionsRemaining <= 0;
  const [activePlayModal, setActivePlayModal] = useState<'sabacc' | 'swoop' | null>(null);

  return (
    <CollapsibleSection
      id="everyday-life-hub"
      sectionKey="self_everyday_rhythm"
      defaultOpen
      testId="everyday-life-hub"
      title={`Everyday Rhythm & Pastimes on ${almanac.planetName}`}
      subtitle={`${lifeStage.label} (Age ${state.age}) · ${almanac.weather} · ${almanac.curfewLabel}`}
      meta={activeRoutine ? activeRoutine.name : undefined}
      metaAccentClass="text-[#D98A2B]"
      icon={<Coffee className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
      borderClass="border-[#223042]"
      bgClass="bg-[#111720]"
    >
      <div className="p-4 sm:p-5 space-y-5">
        {(() => {
          const routineVisual = resolveActivitySceneVisual({
            id: activeRoutine?.id ?? almanac.planetName,
            name: `${activeRoutine?.name ?? ''} ${almanac.cantinaName} ${almanac.activeFestival?.name ?? ''} ${almanac.planetName === 'Coruscant' ? 'opera gala' : ''}`,
            description: activeRoutine?.tagline ?? almanac.localCustoms,
          });
          return (
            <SceneBackdropBanner
              src={routineVisual.imageUrl}
              alt={`${almanac.planetName} daily lifestyle atmosphere`}
              title={almanac.activeFestival ? `${almanac.activeFestival.name} · ${almanac.planetName}` : `${almanac.cantinaName}`}
              subtitle={`${lifeStage.label} · ${almanac.weather}`}
              accentHex={routineVisual.accentHex}
              heightClass="h-24 sm:h-28"
            />
          );
        })()}

        {/* 1. Daily Routine Selector */}
        <div data-testid="daily-routine-selector" className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              {isChildFamilyAge
                ? `Daily Childhood Rhythm (${lifeStage.shortLabel})`
                : 'Daily Routine (Applied Each Year)'}
            </span>
            {activeRoutine && (
              <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                {activeRoutine.annualEffectSummary}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {routines.map((routine) => {
              const isSelected = daily.routineId === routine.id;
              return (
                <button
                  key={routine.id}
                  type="button"
                  data-testid={`select-routine-${routine.id}`}
                  disabled={locked || isSelected}
                  onClick={() =>
                    onRunExpansion(selectDailyRoutine(state, routine.id, catalog), 'confirm')
                  }
                  className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-[#E0A43E] bg-[#1D180F] text-white'
                      : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#4EA8DE] disabled:opacity-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">
                      {routine.name}
                    </span>
                    <span
                      className={`font-mono-tabular text-[10px] whitespace-nowrap ${
                        isSelected ? 'text-[#E0A43E] font-semibold' : 'text-[#64748B]'
                      }`}
                    >
                      {isSelected ? 'Active' : 'Select'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    {routine.tagline}
                  </p>
                  <div className="font-mono-tabular text-[10px] text-[#7DD3FC] mt-1">
                    {routine.annualEffectSummary}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Local Table & Seasonal Planetary Festival */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-[#1E2937]">
          <button
            type="button"
            data-testid="hub-local-meal-btn"
            disabled={
              locked ||
              mealDone ||
              state.credits < almanac.localDish.price
            }
            onClick={() => onRunExpansion(enjoyLocalPlanetaryMeal(state, catalog), 'heal')}
            className="min-h-[44px] rounded-xl border border-[#253142] bg-[#0D131B] p-3 text-left hover:border-[#E0A43E] disabled:opacity-45 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white min-w-0">
                <Utensils className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {isChildFamilyAge
                    ? `Family Table: ${almanac.localDish.name}`
                    : almanac.localDish.name}
                </span>
              </span>
              <span className="font-mono-tabular text-[11px] text-[#E0A43E] whitespace-nowrap">
                {mealDone
                  ? `Ate (-${almanac.localDish.price} cr)`
                  : state.credits < almanac.localDish.price
                    ? `Need ${almanac.localDish.price} cr`
                    : `${almanac.localDish.price} cr`}
              </span>
            </div>
            <p className="text-[11px] text-[#94A3B8] mt-1 leading-snug">
              {almanac.cantinaName} · +{almanac.localDish.healthDelta} Health · +{almanac.localDish.moraleDelta} Morale
            </p>
          </button>

          {almanac.activeFestival ? (
            <button
              type="button"
              data-testid="hub-festival-btn"
              disabled={
                locked ||
                festivalDone ||
                state.credits < almanac.activeFestival.cost
              }
              onClick={() => onRunExpansion(celebrateActiveFestival(state, catalog), 'victory')}
              className="min-h-[44px] rounded-xl border border-[#4EBA87]/45 bg-[#10211B] p-3 text-left hover:border-[#4EBA87] disabled:opacity-45 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#86EFAC] min-w-0">
                  <Calendar className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isChildFamilyAge
                      ? `Family Outing: ${almanac.activeFestival.name}`
                      : almanac.activeFestival.name}
                  </span>
                </span>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E] whitespace-nowrap">
                  {festivalDone
                    ? `Celebrated (-${almanac.activeFestival.cost} cr)`
                    : state.credits < almanac.activeFestival.cost
                      ? `Need ${almanac.activeFestival.cost} cr`
                      : `${almanac.activeFestival.cost} cr`}
                </span>
              </div>
              <p className="text-[11px] text-[#A7F3D0] mt-1 leading-snug">
                +{almanac.activeFestival.moraleDelta} Morale · +
                {almanac.activeFestival.affinityDelta}{' '}
                {isChildFamilyAge ? 'Family Bonds' : 'Local Bonds'}
              </p>
            </button>
          ) : (
            <div className="rounded-xl border border-[#1E2937] bg-[#0D131B]/60 p-3 flex flex-col justify-center">
              <div className="text-xs font-semibold text-[#94A3B8]">
                Local Custom on {almanac.planetName}
              </div>
              <p className="text-[11px] text-[#7B8BA0] mt-0.5 leading-snug">
                {almanac.localCustoms}
              </p>
            </div>
          )}
        </div>

        {/* 3. Hobbies & Pastimes Grid */}
        <div
          data-testid="hobbies-pastimes-section"
          className="space-y-2.5 pt-2 border-t border-[#1E2937]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              Hobbies &amp; Local Pastimes
            </span>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Costs 1 Action · Builds Mastery Rank
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {hobbies.map((track) => {
              const xp = daily.hobbyMastery[track.id] ?? 0;
              const rank = getHobbyMasteryRank(xp);
              const hobbyGate = checkHobbyAccess(track, state.age);
              const canAfford = state.credits >= track.cost;
              const disabled = actionsLocked || !canAfford || !hobbyGate.allowed;

              return (
                <div
                  key={track.id}
                  className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {getHobbyIcon(track.id)}
                        <span className="text-xs font-bold text-white truncate">
                          {track.name}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E] whitespace-nowrap">
                        {hobbyGate.allowed ? rank.title : `Age ${hobbyGate.minAge}+`}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#A5B4C6] leading-snug">
                      {track.subtitle}
                    </p>

                    {/* Mastery Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between font-mono-tabular text-[10px] text-[#8FA0B5]">
                        <span>
                          Mastery {xp}/100
                          {rank.nextThreshold ? ` · Next tier at ${rank.nextThreshold}` : ' · Max Tier'}
                        </span>
                        <span>
                          {track.cost} cr · +{track.baseMorale} Morale
                          {track.winCredits > 0 ? ` · Up to ${track.winCredits} cr pot` : ''}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#1B2636] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#4EA8DE] transition-all"
                          style={{ width: `${Math.min(100, xp)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {!hobbyGate.allowed ? (
                    <button
                      type="button"
                      data-testid={`practice-hobby-${track.id}`}
                      disabled
                      className="min-h-[44px] w-full rounded-lg border border-[#253142] bg-[#0B0F15] px-3 text-xs font-mono-tabular text-[#64748B] opacity-70 whitespace-nowrap"
                    >
                      Unlocks at Age {hobbyGate.minAge}+
                    </button>
                  ) : track.id === 'sabacc_nights' || track.id === 'swoop_racing' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid={`play-interactive-${track.id}`}
                        disabled={disabled}
                        onClick={() =>
                          setActivePlayModal(track.id === 'sabacc_nights' ? 'sabacc' : 'swoop')
                        }
                        className="min-h-[44px] rounded-lg bg-[#E0A43E] px-2.5 text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        {track.id === 'sabacc_nights' ? 'Play Sabacc' : 'Race Sprint'}
                      </button>
                      <button
                        type="button"
                        data-testid={`practice-hobby-${track.id}`}
                        disabled={disabled}
                        onClick={() =>
                          onRunExpansion(practiceHobby(state, track.id, catalog), 'train')
                        }
                        className="min-h-[44px] rounded-lg border border-[#2E4159] bg-[#14202E] px-2.5 text-xs font-semibold text-[#E6EDF5] hover:border-[#4EA8DE] disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        Quick Sim ({track.cost} cr)
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid={`practice-hobby-${track.id}`}
                      disabled={disabled}
                      onClick={() =>
                        onRunExpansion(practiceHobby(state, track.id, catalog), 'train')
                      }
                      className="min-h-[44px] w-full rounded-lg border border-[#2E4159] bg-[#14202E] px-3 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      {!canAfford
                        ? `Need ${track.cost} cr`
                        : state.actionsRemaining <= 0
                          ? 'No Actions Left'
                          : `Spend Evening (${track.cost} cr)`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. Deeper Galactic Everyday Life: Neighborhoods, Academies, Sports & Arts, Legal & Estate Will */}
        {(() => {
          const expanded = ensureEverydayExpandedState(state);
          const activeHood = NEIGHBORHOOD_DISTRICTS.find((d) => d.id === expanded.neighborhoodId);
          const activeAcademy = HIGHER_EDUCATION_ACADEMIES.find(
            (a) => a.id === expanded.activeAcademyId
          );
          const sportArtDone = expanded.lastSportOrArtYear === state.currentYear;

          return (
            <div
              data-testid="everyday-expanded-section"
              className="space-y-4 pt-3 border-t border-[#1E2937]"
            >
              {/* Pending Courtroom / Legal Filing */}
              {expanded.legalCasePending && (
                <div className="rounded-xl border border-[#EF4444]/45 bg-[#1D1014] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FCA5A5]">
                      <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Active Legal Summons: {expanded.legalCasePending.chargeTitle}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#FDE68A]">
                      Fine Risk: {expanded.legalCasePending.fineRisk.toLocaleString()} cr
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() =>
                        onRunExpansion(resolveLegalOrCourtroomCase(state, 'hire_advocate'), 'confirm')
                      }
                      className="min-h-[44px] rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold px-2.5"
                    >
                      Hire Legal Advocate
                    </button>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() =>
                        onRunExpansion(resolveLegalOrCourtroomCase(state, 'represent_self'), 'victory')
                      }
                      className="min-h-[44px] rounded-lg border border-[#38BDF8]/45 bg-[#0C1D30] text-[#BAE6FD] text-xs font-bold px-2.5"
                    >
                      Defend Yourself
                    </button>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() =>
                        onRunExpansion(resolveLegalOrCourtroomCase(state, 'settle_quietly'), 'confirm')
                      }
                      className="min-h-[44px] rounded-lg border border-white/[0.14] bg-[#101620] text-[#CBD5E1] text-xs font-bold px-2.5"
                    >
                      Quiet Settlement
                    </button>
                  </div>
                </div>
              )}

              {/* Neighborhood District Selector (Age 18+) */}
              {!isChildFamilyAge && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ECEFF4]">
                      <Building2 className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Neighborhood District</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      Current: {activeHood?.name ?? 'Spacer Quarter'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {NEIGHBORHOOD_DISTRICTS.map((hood) => {
                      const isCurrent = expanded.neighborhoodId === hood.id;
                      return (
                        <button
                          key={hood.id}
                          type="button"
                          data-testid={`select-district-${hood.id}`}
                          disabled={locked || isCurrent || state.credits < hood.annualRent}
                          onClick={() =>
                            onRunExpansion(moveNeighborhoodDistrict(state, hood.id), 'confirm')
                          }
                          className={`min-h-[44px] rounded-xl border p-2.5 text-left transition-colors ${
                            isCurrent
                              ? 'border-[#38BDF8] bg-[#0D1E30] text-white'
                              : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-xs font-bold">
                            <span className="truncate">{hood.name}</span>
                            <span className="font-mono-tabular text-[10px] text-[#FDE68A] shrink-0">
                              {isCurrent ? 'Home' : `${hood.annualRent.toLocaleString()} cr`}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                            {hood.streetwiseNote}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Higher Education Academies (Age 15+) */}
              {state.age >= 15 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ECEFF4]">
                      <GraduationCap className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                      <span>Galactic Higher Education &amp; Academies</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {activeAcademy
                        ? `Enrolled: ${activeAcademy.name} (${expanded.academyYearsCompleted}/${activeAcademy.yearsRequired} yr)`
                        : `${expanded.completedAcademyIds.length} Degree${expanded.completedAcademyIds.length === 1 ? '' : 's'} Earned`}
                    </span>
                  </div>
                  {activeAcademy && (
                    <div className="rounded-xl border border-[#E0A43E]/40 bg-[#1B160F] px-3 py-2 text-xs text-[#FDE68A]">
                      Active Cohort: <strong>{activeAcademy.name}</strong> · Roommate:{' '}
                      {expanded.academyRoommateName ?? 'Fellow Cadet'} · Progress:{' '}
                      {expanded.academyYearsCompleted}/{activeAcademy.yearsRequired} years
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {HIGHER_EDUCATION_ACADEMIES.map((acad) => {
                      const done = expanded.completedAcademyIds.includes(acad.id);
                      const active = expanded.activeAcademyId === acad.id;
                      return (
                        <button
                          key={acad.id}
                          type="button"
                          data-testid={`enroll-academy-${acad.id}`}
                          disabled={
                            locked ||
                            done ||
                            Boolean(expanded.activeAcademyId) ||
                            state.credits < acad.tuition
                          }
                          onClick={() =>
                            onRunExpansion(enrollHigherEducation(state, acad.id), 'confirm')
                          }
                          className={`min-h-[44px] rounded-xl border p-2.5 text-left transition-colors ${
                            done
                              ? 'border-[#3FA372]/40 bg-[#0D1A15] text-[#A7F3D0]'
                              : active
                                ? 'border-[#E0A43E] bg-[#1B160F] text-white'
                                : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#38BDF8] disabled:opacity-45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span className="truncate">{acad.name}</span>
                            <span className="font-mono-tabular text-[10px] text-[#FDE68A] shrink-0">
                              {done ? 'GRADUATED' : active ? 'ENROLLED' : `${acad.tuition.toLocaleString()} cr`}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                            {acad.yearsRequired} yrs · {acad.graduationBonusText}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Podracing Circuit & Coruscant Opera / Cantina Arts Fame */}
              {state.age >= 12 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="compete-podracing-btn"
                    disabled={locked || sportArtDone || state.credits < 850}
                    onClick={() =>
                      onRunExpansion(competePodracingOrArts(state, 'podracing'), 'victory')
                    }
                    className="min-h-[48px] rounded-xl border border-[#E0A43E]/40 bg-[#17130D] p-3 text-left hover:border-[#E0A43E] disabled:opacity-45"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#FDE68A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Enter Podracing Circuit Heat</span>
                      </span>
                      <span className="font-mono-tabular text-[10px]">
                        {sportArtDone ? 'Done' : state.credits < 850 ? 'Need 850 cr' : '850 cr'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#CBD5E1] mt-0.5">
                      Points: {expanded.podracingPoints} · Cups Won: {expanded.podracingTitles}
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="perform-opera-arts-btn"
                    disabled={locked || sportArtDone || state.credits < OPERA_ARTS_ENTRY_COST}
                    onClick={() =>
                      onRunExpansion(competePodracingOrArts(state, 'opera_arts'), 'victory')
                    }
                    className="min-h-[48px] rounded-xl border border-[#A78BFA]/40 bg-[#151120] p-3 text-left hover:border-[#A78BFA] disabled:opacity-45"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#DDD6FE]">
                      <span className="inline-flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Opera &amp; Cantina Arts Stage</span>
                      </span>
                      <span className="font-mono-tabular text-[10px]">
                        {sportArtDone
                          ? 'Done'
                          : state.credits < OPERA_ARTS_ENTRY_COST
                            ? `Need ${OPERA_ARTS_ENTRY_COST} cr`
                            : `${OPERA_ARTS_ENTRY_COST} cr`}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#CBD5E1] mt-0.5">
                      Galactic Arts Fame: {expanded.artsFameScore} · Earn Charisma &amp; Patronage
                    </div>
                  </button>
                </div>
              )}

              {/* Estate Will & Inheritance Directive (Age 21+) */}
              {state.age >= 21 && (
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ECEFF4]">
                    <ScrollText className="w-3.5 h-3.5 text-[#3FA372]" aria-hidden="true" />
                    <span>Holo-Notarized Estate Will Directive</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'balanced_family', label: 'Balanced Family' },
                        { id: 'eldest_heir_vault', label: 'Primary Heir Vault' },
                        { id: 'institution_endowment', label: 'Order Endowment' },
                        { id: 'charitable_relief', label: 'Refugee Relief' },
                      ] as const
                    ).map((plan) => {
                      const active = expanded.estateWillPlan === plan.id;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          disabled={locked || active}
                          onClick={() =>
                            onRunExpansion(setEstateWillPlan(state, plan.id), 'confirm')
                          }
                          className={`min-h-[42px] rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${
                            active
                              ? 'border-[#3FA372] bg-[#0D1E16] text-[#86EFAC]'
                              : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1]'
                          }`}
                        >
                          {plan.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {activePlayModal === 'sabacc' && (
        <CorellianSabaccModal
          state={state}
          catalog={catalog}
          onClose={() => setActivePlayModal(null)}
          onCommit={onRunExpansion}
        />
      )}
      {activePlayModal === 'swoop' && (
        <SwoopCanyonSprintModal
          state={state}
          catalog={catalog}
          onClose={() => setActivePlayModal(null)}
          onCommit={onRunExpansion}
        />
      )}
    </CollapsibleSection>
  );
};
