import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  Flame,
  Gauge,
  HeartPulse,
  Lock,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  ActivityCategory,
  ActivityData,
  CharacterState,
  GameCatalog,
} from '../engine/types';
import {
  JEDI_TRIALS_CATALOG,
  checkForcePathActionAccess,
  checkGalacticActivityEligibility,
  ensureForcePathState,
  ensureHolocronLegacyState,
  executeForcePathAction,
  executeHolocronLegacyAction,
  formatPlanetServiceLabel,
  getCurrentPlanet,
  getLoreForPlanet,
  getPlanetsWithService,
  isForcePurgeOrHostileContext,
} from '../engine/engine';
import type { ForcePathActionId, HolocronActionId, JediTrialId } from '../engine/types';
import { CollapsibleSection } from './CollapsibleSection';
import { RivalsAndStoriesSection, type RivalsStoriesCommitFn } from './RivalsAndStoriesSection';
import { ActivitiesRacingBountyExploreSections } from './GalacticSystems2To7Panels';
import { SubTabBar, type SubTabItem } from './SubTabBar';
import { CinematicHubBanner } from './AtmosphereBackdrop';
import { CINEMATIC_SCENES, resolveGalacticAtmosphere } from '../engine/visualAtmosphere';
import { ActionLauncherGrid, type GameActionId } from './ActionLauncherGrid';

export type ActivitiesSubTabId = 'planet' | 'racing_guild' | 'force_stories' | 'unknown_regions';

interface ActivitiesPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  requestedSubTab?: { tab: ActivitiesSubTabId; nonce: number } | null;
  activeSubTab?: ActivitiesSubTabId;
  onSubTabChange?: (tab: ActivitiesSubTabId) => void;
  onPerformGalacticActivity: (activityId: string) => void;
  onOpenTravel: () => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onCommitState?: RivalsStoriesCommitFn;
}

interface CategoryMeta {
  id: ActivityCategory;
  label: string;
  subtitle: string;
  accentClass: string;
  borderClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CATEGORY_ORDER: CategoryMeta[] = [
  {
    id: 'mind_body',
    label: 'Mind & Body',
    subtitle: 'Bacta recovery, HoloNet archives, combat sims & Force meditation',
    accentClass: 'text-[#4EBA87]',
    borderClass: 'border-[#223834]',
    icon: HeartPulse,
  },
  {
    id: 'cantina_gambling',
    label: 'Cantina & Gambling',
    subtitle: 'Sabacc tables, podrace bookies, holochess brackets & spacer rumors',
    accentClass: 'text-[#E0A43E]',
    borderClass: 'border-[#3C3222]',
    icon: Dices,
  },
  {
    id: 'underworld_heat',
    label: 'Underworld & Heat',
    subtitle: 'Scrub transponders, black-market cybernetics & forged chain-codes',
    accentClass: 'text-[#F07171]',
    borderClass: 'border-[#3D252A]',
    icon: Flame,
  },
  {
    id: 'social_status',
    label: 'Social & Status',
    subtitle: 'Coruscant galas, refugee relief missions & faction patronage',
    accentClass: 'text-[#4EA8DE]',
    borderClass: 'border-[#233447]',
    icon: Users,
  },
];

function summarizeEffects(act: ActivityData, isForceSensitive: boolean): string {
  const parts: string[] = [];
  const fx = act.stat_effects ?? {};
  if (act.gambling) {
    parts.push(
      `Win ${act.gambling.min_payout.toLocaleString()}–${act.gambling.max_payout.toLocaleString()} cr`
    );
  }
  if (fx.health) parts.push(`${fx.health > 0 ? '+' : ''}${fx.health} Health`);
  if (fx.morale) parts.push(`+${fx.morale} Morale`);
  if (fx.intellect) parts.push(`+${fx.intellect} Intellect`);
  if (fx.combat) parts.push(`+${fx.combat} Combat`);
  if (fx.charisma) parts.push(`+${fx.charisma} Charisma`);
  if (fx.faction_rep) parts.push(`+${fx.faction_rep} Rep`);
  if (isForceSensitive && fx.forceLevel) parts.push(`+${fx.forceLevel} Force`);
  if (isForceSensitive && fx.forceAlignment) parts.push(`+${fx.forceAlignment} Light Side`);
  if (fx.galactic_heat) {
    parts.push(`${fx.galactic_heat > 0 ? '+' : ''}${fx.galactic_heat} Heat`);
  }
  if (fx.clear_minor_rivalries) parts.push('Clears Minor Rivalries');
  return parts.join(' · ');
}

export const ActivitiesPanel: React.FC<ActivitiesPanelProps> = React.memo(({
  state,
  catalog,
  requestedSubTab,
  activeSubTab: controlledSubTab,
  onSubTabChange,
  onPerformGalacticActivity,
  onOpenTravel,
  onSelectAction,
  onCommitState,
}) => {
  const [localSubTab, setLocalSubTab] = useState<ActivitiesSubTabId>('planet');
  const activeSubTab = controlledSubTab ?? localSubTab;
  const handleSelectSubTab = (tab: ActivitiesSubTabId) => {
    setLocalSubTab(tab);
    onSubTabChange?.(tab);
  };
  const [openOverview, setOpenOverview] = useState(false);
  const [openForcePath, setOpenForcePath] = useState(true);

  useEffect(() => {
    if (requestedSubTab?.tab) {
      setLocalSubTab(requestedSubTab.tab);
    }
  }, [requestedSubTab]);
  const [openCategories, setOpenCategories] = useState<Record<ActivityCategory, boolean>>({
    mind_body: true,
    cantina_gambling: false,
    underworld_heat: false,
    social_status: false,
  });

  const forcePath = ensureForcePathState(state);
  const holocronLegacy = ensureHolocronLegacyState(state);
  const purgeContext = isForcePurgeOrHostileContext(state);
  const handleForcePathAction = (actionId: ForcePathActionId, trialId?: JediTrialId) => {
    if (!onCommitState) return;
    const res = executeForcePathAction(state, actionId, catalog, Math.random, { trialId });
    onCommitState(res.state, res.message, res.success ? 'force' : 'alert');
  };
  const handleHolocronAction = (actionId: HolocronActionId) => {
    if (!onCommitState) return;
    const res = executeHolocronLegacyAction(state, actionId, catalog);
    onCommitState(res.state, res.summary, res.state !== state ? 'force' : 'alert');
  };

  const currentPlanet = getCurrentPlanet(state, catalog);
  const planetLore = useMemo(
    () => (currentPlanet ? getLoreForPlanet(currentPlanet.id, catalog) : []),
    [currentPlanet, catalog]
  );
  const activities = catalog.activities ?? [];
  const stageActivities = useMemo(
    () =>
      activities.filter(
        (act) => act.max_age === undefined || state.age <= act.max_age
      ),
    [activities, state.age]
  );
  const heat = Math.max(0, Math.min(100, state.galactic_heat ?? 0));

  const grouped = useMemo(() => {
    const map: Record<ActivityCategory, ActivityData[]> = {
      mind_body: [],
      cantina_gambling: [],
      underworld_heat: [],
      social_status: [],
    };
    for (const act of stageActivities) {
      if (map[act.category]) {
        map[act.category].push(act);
      }
    }
    return map;
  }, [stageActivities]);

  const completedTotal = useMemo(() => {
    const used = state.activities_this_year ?? {};
    return stageActivities.filter((a) => (used[a.id] ?? 0) >= Math.max(1, a.max_per_year)).length;
  }, [stageActivities, state.activities_this_year]);

  const toggleCategory = (catId: ActivityCategory) => {
    setOpenCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const activeRivalsCount = (state.rivals ?? []).filter((r) => r.status === 'active').length;
  const activeStoriesCount = (state.activeStoryArcs ?? []).length;
  const forceStoryBadge = activeRivalsCount + activeStoriesCount;
  const relicCount = state.archaeology?.ownedRelics?.length ?? 0;

  const activitySubTabs: SubTabItem<ActivitiesSubTabId>[] = [
    {
      id: 'planet',
      label: 'Daily & Planet',
      icon: Activity,
      badge: `${completedTotal}/${stageActivities.length}`,
    },
    {
      id: 'racing_guild',
      label: 'Racing & Bounties',
      icon: Gauge,
      badge: state.bountyGuild?.activeContract ? 'Active' : undefined,
      alert: Boolean(state.bountyGuild?.activeContract),
    },
    {
      id: 'force_stories',
      label: 'Combat & Force',
      icon: Sparkles,
      badge: forceStoryBadge > 0 ? forceStoryBadge : undefined,
      alert: Boolean(state.forceSensitive && forcePath.inquisitorScrutiny >= 60),
    },
    {
      id: 'unknown_regions',
      label: 'Deep Space',
      icon: Compass,
      badge: relicCount > 0 ? relicCount : undefined,
    },
  ];

  const atmosphere = useMemo(
    () => resolveGalacticAtmosphere(state, catalog),
    [state, catalog]
  );

  return (
    <div className="datapad-stack" data-testid="activities-panel">
      <CinematicHubBanner
        imageSrc={CINEMATIC_SCENES.activitiesSpaceport}
        imageAlt="Dusk spaceport promenade and cantina terrace"
        kicker={`${currentPlanet?.region ?? 'Outer Rim'} · ${atmosphere.biomeName}`}
        title={currentPlanet?.name ?? state.homeworld}
        accentHex={atmosphere.accentHex}
        meta={
          <>
            <div className="font-semibold text-white">
              {completedTotal}/{activities.length} Done
            </div>
            <div
              className={`text-[10px] ${
                heat >= 65
                  ? 'text-[#F87171]'
                  : heat >= 30
                    ? 'text-[#E0A43E]'
                    : 'text-[#6EE7B7]'
              }`}
            >
              Heat {heat}%
            </div>
          </>
        }
      />

      <SubTabBar
        ariaLabel="Action sections"
        testIdPrefix="activities-subtab"
        items={activitySubTabs}
        activeId={activeSubTab}
        onChange={handleSelectSubTab}
        summary={
          <>
            Planet:{' '}
            <span className="text-[#E6EDF5] font-semibold">
              {currentPlanet?.name ?? state.homeworld}
            </span>{' '}
            · Done {completedTotal}/{activities.length} ·{' '}
            <span
              className={
                heat >= 65
                  ? 'text-[#F07171] font-semibold'
                  : heat >= 30
                    ? 'text-[#E0A43E]'
                    : 'text-[#4EBA87]'
              }
            >
              Heat {heat}%
            </span>
          </>
        }
      />

      {activeSubTab === 'planet' && (
        <div className="flex items-center justify-end px-1">
          <button
            type="button"
            data-testid="activities-toggle-all-btn"
            onClick={() => {
              const allOpen =
                openOverview &&
                CATEGORY_ORDER.every((cat) => openCategories[cat.id]);
              if (allOpen) {
                setOpenOverview(false);
                setOpenCategories({
                  mind_body: true,
                  cantina_gambling: false,
                  underworld_heat: false,
                  social_status: false,
                });
              } else {
                setOpenOverview(true);
                setOpenCategories({
                  mind_body: true,
                  cantina_gambling: true,
                  underworld_heat: true,
                  social_status: true,
                });
              }
            }}
            className="min-h-[34px] rounded-lg border border-white/10 bg-[#101722]/85 px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[var(--theme-accent,#E0A43E)] hover:text-white whitespace-nowrap transition-colors"
          >
            {openOverview && CATEGORY_ORDER.every((cat) => openCategories[cat.id])
              ? 'Collapse Others'
              : 'Expand All'}
          </button>
        </div>
      )}

      {onSelectAction && (
        <ActionLauncherGrid
          testId="actions-hub-grid"
          heading="Interactive Combat, Crafting & Cantina"
          subtitle="Forge custom gear, duel rivals, hunt bounties, play Sabacc, or continue personal stories"
          actionIds={[
            'lightsaber_forge',
            'force_duel',
            'bounty_hunt',
            'cantina_sabacc',
            'swoop_racing',
            'personal_stories',
          ]}
          state={state}
          catalog={catalog}
          onSelectAction={onSelectAction}
        />
      )}

      {/* Collapsible Header: Planetary Services, Sector Lore & Galactic Heat */}
      {activeSubTab === 'planet' && (
      <CollapsibleSection
        testId="activities-overview-section"
        title="Planet Services & Local Heat"
        subtitle={`On ${currentPlanet?.name ?? state.homeworld} · Daily activities reset each year`}
        meta={`${completedTotal}/${activities.length} Done`}
        icon={<Activity className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openOverview}
        onToggle={() => setOpenOverview((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">
          {/* Current Planet & Services Summary */}
          <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                <MapPin className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                <span>{currentPlanet?.name ?? state.homeworld}</span>
                {currentPlanet?.region && (
                  <span className="text-[#7B8BA0] font-normal">· {currentPlanet.region}</span>
                )}
                {currentPlanet?.force_nexus && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono-tabular text-[#93D5FF]">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Force Nexus
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenTravel}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#151F2C] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                Travel to Another Planet
              </button>
            </div>

            <div className="text-[11px] leading-relaxed text-[#7B8BA0]">
              <span>Local Facilities: </span>
              <span className="font-mono-tabular text-[#B8C7D9]">
                {(currentPlanet?.available_services ?? [])
                  .map((svc) => formatPlanetServiceLabel(svc))
                  .join(' · ') || 'Frontier Outpost'}
              </span>
            </div>

            {planetLore[0] && (
              <div className="border-t border-[#182230] pt-2 text-[11px] text-[#9FB0C3] leading-relaxed flex items-start gap-2">
                <BookOpen className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{planetLore[0].summary}</span>
              </div>
            )}
          </div>

          {/* Galactic Heat Meter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#CBD5E1]">
                <Flame
                  className={`w-3.5 h-3.5 shrink-0 ${
                    heat >= 65
                      ? 'text-[#F07171]'
                      : heat >= 30
                        ? 'text-[#E0A43E]'
                        : 'text-[#4EBA87]'
                  }`}
                  aria-hidden="true"
                />
                Galactic Heat
              </span>
              <span
                data-testid="galactic-heat-value"
                className={`font-mono-tabular font-semibold ${
                  heat >= 65
                    ? 'text-[#F07171]'
                    : heat >= 30
                      ? 'text-[#E0A43E]'
                      : 'text-[#4EBA87]'
                }`}
              >
                {heat}%{' '}
                {heat >= 70
                  ? '· Bounty Warrant Risk!'
                  : heat >= 35
                    ? '· Patrol Scrutiny'
                    : '· Low Profile'}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#18212E] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  heat >= 65
                    ? 'bg-[#D65A5A]'
                    : heat >= 30
                      ? 'bg-[#E0A43E]'
                      : 'bg-[#4EBA87]'
                }`}
                style={{ width: `${heat}%` }}
              />
            </div>
          </div>

          {state.prison && (
            <div className="rounded-xl border border-[#6E292E] bg-[#211115] p-3 text-xs text-[#F4B0B0]">
              Incarcerated at <strong>{state.prison.facilityName}</strong>. Sector activities are
              suspended until your release or escape.
            </div>
          )}
        </div>
      </CollapsibleSection>
      )}

      {/* Jedi Trials, Sith Rule of Two & Inquisitorius Survival (Force-Sensitive) */}
      {activeSubTab === 'force_stories' && state.forceSensitive && (
        <CollapsibleSection
          testId="force-trials-inquisitor-section"
          title="Jedi Trials, Sith Rule of Two & Inquisitorius"
          subtitle={
            forcePath.sithRuleRole
              ? `${forcePath.sithRuleRole}${forcePath.sithMasterName ? ` · Master: ${forcePath.sithMasterName}` : ''}`
              : `${forcePath.jediOrderTitle ?? 'Force Adept'} · ${forcePath.completedJediTrialIds.length}/4 Jedi Trials Passed`
          }
          meta={`Scrutiny ${forcePath.inquisitorScrutiny}/100`}
          icon={<Sparkles className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />}
          open={openForcePath}
          onToggle={() => setOpenForcePath((v) => !v)}
        >
          <div className="p-4 sm:p-5 space-y-4">
            {/* Inquisitorius / Force Hunter Scrutiny & Hidden Path */}
            <div className="rounded-xl border border-[#24354A] bg-[#0D131B] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldAlert
                      className={`w-3.5 h-3.5 shrink-0 ${
                        forcePath.inquisitorScrutiny >= 55
                          ? 'text-[#F07171]'
                          : purgeContext.hostile
                            ? 'text-[#E0A43E]'
                            : 'text-[#4EBA87]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{purgeContext.hunterLabel}</span>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {purgeContext.reason}
                  </div>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#38BDF8]">
                  Scrutiny {forcePath.inquisitorScrutiny}/100 ·{' '}
                  {forcePath.concealedSignature ? 'Signature Masked' : 'Open Signature'}
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#18212E] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    forcePath.inquisitorScrutiny >= 60
                      ? 'bg-[#D65A5A]'
                      : forcePath.inquisitorScrutiny >= 30
                        ? 'bg-[#E0A43E]'
                        : 'bg-[#38BDF8]'
                  }`}
                  style={{ width: `${forcePath.inquisitorScrutiny}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  data-testid="force-conceal-toggle-btn"
                  onClick={() => handleForcePathAction('toggle_conceal_force')}
                  className="min-h-[38px] rounded-lg border border-[#2C3E55] bg-[#141E2B] px-3 py-1.5 text-left text-xs font-semibold text-[#E6EDF5] hover:border-[#38BDF8]"
                >
                  <div className="text-[#7DD3FC]">
                    {forcePath.concealedSignature ? 'Unmask Force Presence' : 'Conceal Force Signature'}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                    Free Toggle · -18 Scrutiny/yr
                  </div>
                </button>

                {(() => {
                  const hiddenPathGate = checkForcePathActionAccess(state, 'walk_hidden_path');
                  const inquisitorGate = checkForcePathActionAccess(state, 'confront_inquisitor');
                  return (
                    <>
                      <button
                        type="button"
                        data-testid="force-hidden-path-btn"
                        disabled={!hiddenPathGate.allowed || state.actionsRemaining <= 0 || Boolean(state.prison)}
                        title={hiddenPathGate.reason ?? undefined}
                        onClick={() => handleForcePathAction('walk_hidden_path')}
                        className="min-h-[38px] rounded-lg border border-[#2C3E55] bg-[#141E2B] px-3 py-1.5 text-left text-xs font-semibold text-[#E6EDF5] hover:border-[#4EBA87] disabled:opacity-45"
                      >
                        <div className="text-[#86EFAC]">
                          {!hiddenPathGate.allowed
                            ? `Walk the Hidden Path (Age ${hiddenPathGate.minAge}+)`
                            : `Walk the Hidden Path (${forcePath.hiddenPathSavedCount} saved)`}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                          -32 Scrutiny · +4,200 cr · +10 Light
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid="force-confront-inquisitor-btn"
                        disabled={!inquisitorGate.allowed || state.actionsRemaining <= 0 || Boolean(state.prison)}
                        title={inquisitorGate.reason ?? undefined}
                        onClick={() => handleForcePathAction('confront_inquisitor')}
                        className="min-h-[38px] rounded-lg border border-[#4D262A] bg-[#211317] px-3 py-1.5 text-left text-xs font-semibold text-[#F8B4B4] hover:border-[#F07171] disabled:opacity-45"
                      >
                        <div>
                          {!inquisitorGate.allowed
                            ? `Duel Inquisitor (Age ${inquisitorGate.minAge}+)`
                            : `Duel Inquisitor (${forcePath.inquisitorsDefeated} defeated)`}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-[#E29595]">
                          +14,000 cr · +8 Force · Resets Scrutiny
                        </div>
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Canonical Jedi Trials & Sith Rule of Two Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Left: The 4 Jedi Trials */}
              <div className="rounded-xl border border-[#22364A] bg-[#0D131B] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#7DD3FC]">
                      Canonical Jedi Trials ({forcePath.completedJediTrialIds.length}/4)
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                      Order Rank: <span className="text-white font-semibold">{forcePath.jediOrderTitle ?? 'Initiate'}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {JEDI_TRIALS_CATALOG.map((trial) => {
                    const done = forcePath.completedJediTrialIds.includes(trial.id);
                    const trialGate = checkForcePathActionAccess(state, 'attempt_jedi_trial');
                    return (
                      <div
                        key={trial.id}
                        className={`rounded-lg border p-2.5 flex items-center justify-between gap-2 ${
                          done
                            ? 'border-[#224438] bg-[#0F1E1A]'
                            : 'border-[#1E2937] bg-[#121A24]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                            {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" />}
                            <span className="truncate">{trial.name}</span>
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#8FA0B5]">
                            Req: Age 16+ · Force {trial.minForceLevel} · {trial.statKey.toUpperCase()} {trial.statThreshold} · {trial.rewardSummary}
                          </div>
                        </div>
                        {!done && (
                          <button
                            type="button"
                            data-testid={`attempt-jedi-trial-${trial.id}`}
                            disabled={!trialGate.allowed || state.actionsRemaining <= 0 || Boolean(state.prison)}
                            title={trialGate.reason ?? undefined}
                            onClick={() => handleForcePathAction('attempt_jedi_trial', trial.id)}
                            className="min-h-[32px] rounded-lg border border-[#2D4A68] bg-[#162738] px-2.5 text-[11px] font-bold text-[#7DD3FC] hover:border-[#38BDF8] hover:text-white shrink-0 disabled:opacity-45"
                          >
                            {!trialGate.allowed ? `Age ${trialGate.minAge}+` : 'Attempt'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Sith Rule of Two & Dark Lord Mantle */}
              <div className="rounded-xl border border-[#3E2429] bg-[#0D131B] p-3.5 space-y-2.5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#F8B4B4]">
                        Sith Rule of Two &amp; Shadow Hierarchy
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        Mantle:{' '}
                        <span className="text-white font-semibold">
                          {forcePath.sithRuleRole ?? 'Uninitiated'}
                        </span>
                        {forcePath.sithMasterName ? ` · Master: ${forcePath.sithMasterName}` : ''}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#9FB0C3] leading-relaxed">
                    &ldquo;Two there should be; no more, no less. One to embody power, the other to crave it.&rdquo; Swear the Banite oath, recruit a secret shadow assassin, or overthrow your Sith Master for the Dark Lord mantle.
                  </p>
                  {forcePath.secretApprenticeName && (
                    <div className="rounded-lg border border-[#4D262A] bg-[#1C1216] px-2.5 py-1.5 font-mono-tabular text-[11px] text-[#F4D18C]">
                      Shadow Apprentice: <strong>{forcePath.secretApprenticeName}</strong> (+5,500 cr/yr tribute)
                    </div>
                  )}
                </div>

                {(() => {
                  const sithPledgeGate = checkForcePathActionAccess(state, 'pledge_rule_of_two');
                  const sithChallengeGate = checkForcePathActionAccess(state, 'challenge_sith_master');
                  const sithApprenticeGate = checkForcePathActionAccess(state, 'recruit_secret_apprentice');
                  return (
                    <div className="space-y-1.5 pt-1">
                      {forcePath.sithRuleRole !== 'Dark Lord of the Sith' && (
                        <button
                          type="button"
                          data-testid="sith-pledge-btn"
                          disabled={!sithPledgeGate.allowed || state.actionsRemaining <= 0 || Boolean(state.prison)}
                          title={sithPledgeGate.reason ?? undefined}
                          onClick={() => handleForcePathAction('pledge_rule_of_two')}
                          className="w-full min-h-[36px] rounded-lg border border-[#4D262A] bg-[#1E1317] px-3 text-xs font-semibold text-[#F8B4B4] hover:border-[#F07171] disabled:opacity-45"
                        >
                          {!sithPledgeGate.allowed
                            ? `Swear the Banite Rule of Two (Requires Age ${sithPledgeGate.minAge}+)`
                            : forcePath.sithMasterName
                              ? `Train Under ${forcePath.sithMasterName} (+7 Force, -18 Dark)`
                              : 'Swear the Banite Rule of Two (+7 Force, +5 Combat)'}
                        </button>
                      )}

                      {(forcePath.sithRuleRole === 'Rule of Two Apprentice' ||
                        forcePath.sithRuleRole === 'Sith Acolyte' ||
                        state.forceAlignment <= -25) &&
                        forcePath.sithRuleRole !== 'Dark Lord of the Sith' && (
                          <button
                            type="button"
                            data-testid="sith-challenge-master-btn"
                            disabled={!sithChallengeGate.allowed || state.actionsRemaining <= 0 || Boolean(state.prison)}
                            title={sithChallengeGate.reason ?? undefined}
                            onClick={() => handleForcePathAction('challenge_sith_master')}
                            className="w-full min-h-[36px] rounded-lg border border-[#E0A43E]/60 bg-[#241914] px-3 text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45"
                          >
                            {!sithChallengeGate.allowed
                              ? `Challenge Sith Master (Requires Age ${sithChallengeGate.minAge}+)`
                              : 'Challenge Sith Master for Dark Lord Mantle (+25,000 cr · +10 Force)'}
                          </button>
                        )}

                      <button
                        type="button"
                        data-testid="sith-secret-apprentice-btn"
                        disabled={!sithApprenticeGate.allowed || state.actionsRemaining <= 0 || Boolean(state.prison)}
                        title={sithApprenticeGate.reason ?? undefined}
                        onClick={() => handleForcePathAction('recruit_secret_apprentice')}
                        className="w-full min-h-[36px] rounded-lg border border-[#2C3A4F] bg-[#151E29] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#38BDF8] disabled:opacity-45"
                      >
                        {!sithApprenticeGate.allowed
                          ? `Recruit Secret Shadow Apprentice (Requires Age ${sithApprenticeGate.minAge}+)`
                          : forcePath.secretApprenticeName
                            ? `Dispatch ${forcePath.secretApprenticeName} on Covert Ops (+4 Force)`
                            : 'Recruit Secret Shadow Apprentice (+5,500 cr/yr tribute)'}
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Force Ghost & Holocron Legacy (Multi-Generation Dynasty) */}
            <div className="rounded-xl border border-[#283B54] bg-[#0D131B] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#7DD3FC]">
                    Force Ghost &amp; Holocron Dynasty Legacy
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                    {holocronLegacy.personalHolocron
                      ? `${holocronLegacy.personalHolocron.title} (Ch. ${holocronLegacy.personalHolocron.chaptersRecorded}/3)`
                      : 'Inscribe a Holocron or attune to Force Ghost consciousness for future heirs'}
                  </div>
                </div>
                {holocronLegacy.ancestorGhost && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#C4B5FD]">
                    Ancestor Spirit: {holocronLegacy.ancestorGhost.ancestorName}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <button
                  type="button"
                  data-testid="act-holocron-record-btn"
                  disabled={
                    state.actionsRemaining <= 0 ||
                    state.forceLevel < 30 ||
                    (holocronLegacy.personalHolocron?.chaptersRecorded ?? 0) >= 3 ||
                    Boolean(state.prison)
                  }
                  onClick={() => handleHolocronAction('record_personal_holocron')}
                  className="min-h-[36px] rounded-lg border border-[#2C4766] bg-[#142233] px-2.5 py-1.5 text-left text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-45"
                >
                  <div>
                    {holocronLegacy.personalHolocron
                      ? holocronLegacy.personalHolocron.chaptersRecorded >= 3
                        ? 'Holocron Complete (Ch. III)'
                        : `Inscribe Chapter ${holocronLegacy.personalHolocron.chaptersRecorded + 1}/3`
                      : 'Inscribe Holocron (Force 30+)'}
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="act-holocron-ghost-btn"
                  disabled={
                    state.actionsRemaining <= 0 ||
                    state.forceLevel < 65 ||
                    holocronLegacy.attunedForceGhost ||
                    Boolean(state.prison)
                  }
                  onClick={() => handleHolocronAction('attune_force_ghost')}
                  className="min-h-[36px] rounded-lg border border-[#3B2E58] bg-[#191429] px-2.5 py-1.5 text-left text-xs font-semibold text-[#C4B5FD] hover:border-[#A78BFA] disabled:opacity-45"
                >
                  <div>
                    {holocronLegacy.attunedForceGhost
                      ? 'Force Ghost Attuned'
                      : 'Attune Force Ghost (Force 65+)'}
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="act-holocron-study-btn"
                  disabled={state.actionsRemaining <= 0 || Boolean(state.prison)}
                  onClick={() => handleHolocronAction('study_holocron')}
                  className="min-h-[36px] rounded-lg border border-[#27463E] bg-[#11221F] px-2.5 py-1.5 text-left text-xs font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-45"
                >
                  <div>Study Family / Vault Holocron</div>
                </button>

                <button
                  type="button"
                  data-testid="act-holocron-commune-btn"
                  disabled={
                    state.actionsRemaining <= 0 ||
                    holocronLegacy.lastCommuneYear === state.currentYear ||
                    Boolean(state.prison)
                  }
                  onClick={() => handleHolocronAction('commune_ancestor_ghost')}
                  className="min-h-[36px] rounded-lg border border-[#3C3222] bg-[#221C12] px-2.5 py-1.5 text-left text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45"
                >
                  <div>Commune with Force Ghost</div>
                </button>
              </div>
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* Rivals, Bounties & Multi-Year Story Arcs */}
      {activeSubTab === 'force_stories' && (
        <RivalsAndStoriesSection
          state={state}
          catalog={catalog}
          onCommitState={onCommitState}
        />
      )}

      {/* #2 Podracing & Swoop Circuit + #4 Bounty Hunters' Guild */}
      {activeSubTab === 'racing_guild' && (
        <ActivitiesRacingBountyExploreSections
          state={state}
          catalog={catalog}
          onCommitState={onCommitState}
          mode="racing_guild"
          defaultOpen
        />
      )}

      {/* #7 Unknown Regions Cartography & Ancient Artifact Archaeology */}
      {activeSubTab === 'unknown_regions' && (
        <ActivitiesRacingBountyExploreSections
          state={state}
          catalog={catalog}
          onCommitState={onCommitState}
          mode="unknown_regions"
          defaultOpen
        />
      )}

      {/* 4 Categorized Accordions */}
      {activeSubTab === 'planet' && (activities.length === 0 ? (
        <div className="rounded-2xl border border-[#253142] bg-[#111720] p-6 text-sm text-[#94A3B8]">
          Loading galactic activities registry (<span className="font-mono-tabular">data/activities.json</span>)...
        </div>
      ) : (
        <div className="datapad-stack">
          {CATEGORY_ORDER.map((cat) => {
            const items = grouped[cat.id] ?? [];
            const isOpen = openCategories[cat.id];
            const Icon = cat.icon;
            const catDone = items.filter(
              (a) => ((state.activities_this_year ?? {})[a.id] ?? 0) >= Math.max(1, a.max_per_year)
            ).length;

            return (
              <section
                key={cat.id}
                data-testid={`activity-category-${cat.id}`}
                data-collapsed={isOpen ? 'false' : 'true'}
                className={`rounded-2xl border ${cat.borderClass} holo-glass overflow-hidden`}
              >
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-[#151E2A] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 shrink-0 ${cat.accentClass}`} aria-hidden="true" />
                      <h3 className="font-display text-lg font-bold tracking-wide text-white">
                        {cat.label}
                      </h3>
                      <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                        ({catDone}/{items.length})
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8FA0B5] mt-0.5 leading-snug">{cat.subtitle}</p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#94A3B8] shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0" aria-hidden="true" />
                  )}
                </button>

                {isOpen && (
                  <div className="divide-y divide-[#1E2937] border-t border-[#1E2937]">
                    {items.map((act) => {
                      const check = checkGalacticActivityEligibility(state, act, catalog);
                      const serviceWorlds =
                        !check.serviceAvailable && check.missingService
                          ? getPlanetsWithService(catalog, check.missingService)
                              .slice(0, 3)
                              .map((p) => p.name)
                          : [];

                      return (
                        <article
                          key={act.id}
                          data-testid={`activity-card-${act.id}`}
                          data-completed={check.completedThisYear ? 'true' : 'false'}
                          className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-opacity ${
                            check.completedThisYear ? 'opacity-50 bg-[#0C1118]' : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <h4
                                className={`text-sm font-semibold ${
                                  check.completedThisYear ? 'text-[#8FA0B5] line-through' : 'text-white'
                                }`}
                              >
                                {act.name}
                              </h4>
                              <span className="font-mono-tabular text-xs font-medium text-[#E0A43E]">
                                {act.cost > 0 ? `${act.cost.toLocaleString()} cr` : 'Free'}
                              </span>
                              <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                                {check.usedThisYear}/{check.maxPerYear} this yr
                              </span>
                            </div>

                            <p className="text-xs text-[#A5B4C6] leading-relaxed">
                              {act.description}
                            </p>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px]">
                              <span className="text-[#4EBA87]">
                                {summarizeEffects(act, state.forceSensitive)}
                              </span>
                              {act.risk_chance > 0 && (
                                <span className="inline-flex items-center gap-1 text-[#E0A43E]">
                                  <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  {act.risk_chance}% Risk
                                  {act.risk_credits_loss
                                    ? ` · Up to -${act.risk_credits_loss.toLocaleString()} cr`
                                    : ''}
                                </span>
                              )}
                            </div>

                            {/* Planet Service Availability / Lock Hints */}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                              {check.serviceAvailable ? (
                                <span className="inline-flex items-center gap-1 text-[#4EBA87]">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  {act.required_service
                                    ? `${formatPlanetServiceLabel(act.required_service)} available on ${check.currentPlanetName}`
                                    : `Available on ${check.currentPlanetName}`}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#D68989]">
                                  <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  Needs {formatPlanetServiceLabel(check.missingService ?? '')}
                                  {serviceWorlds.length > 0
                                    ? ` (e.g. ${serviceWorlds.join(', ')})`
                                    : ''}
                                </span>
                              )}

                              {check.ageLocked && (
                                <span className="text-[#D68989]">
                                  {typeof act.max_age === 'number' && state.age > act.max_age
                                    ? `Ages ${act.min_age ?? 0}–${act.max_age} only`
                                    : `Age ${act.min_age}+`}
                                </span>
                              )}
                              {!check.completedThisYear &&
                                check.serviceAvailable &&
                                !check.ageLocked &&
                                check.insufficientCredits && (
                                  <span className="text-[#D68989]">
                                    Need {act.cost.toLocaleString()} cr
                                  </span>
                                )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!check.eligible}
                            onClick={() => onPerformGalacticActivity(act.id)}
                            className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                              check.completedThisYear
                                ? 'border border-[#253142] bg-[#141C26] text-[#7B8BA0] cursor-not-allowed'
                                : check.eligible
                                  ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                                  : 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            }`}
                          >
                            {check.completedThisYear ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Completed</span>
                              </>
                            ) : !check.serviceAvailable ? (
                              <>
                                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Off-World</span>
                              </>
                            ) : act.gambling ? (
                              'Wager'
                            ) : (
                              'Do Activity'
                            )}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ))}
    </div>
  );
});
