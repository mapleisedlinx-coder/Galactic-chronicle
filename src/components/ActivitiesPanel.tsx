import { Farshore } from './LazyConsoles';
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
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { RivalsAndStoriesSection, type RivalsStoriesCommitFn } from './RivalsAndStoriesSection';
import { MentorshipAndRivalsSection } from './MentorshipAndRivalsSection';
import { ActivitiesRacingBountyExploreSections } from './GalacticSystems2To7Panels';
import { SubTabBar, type SubTabItem } from './SubTabBar';
import type { GameActionId } from './ActionLauncherGrid';
import { YouthHubCard } from './YouthHubCard';
import { ActivitySceneThumb, SceneBackdropBanner } from './SceneBackdropBanner';
import { CINEMATIC_SCENES, resolveActivitySceneVisual } from '../engine/visualAtmosphere';

export type ActivitiesSubTabId = 'planet' | 'racing_guild' | 'force_stories' | 'unknown_regions';

interface ActivitiesPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  hideHeaderNav?: boolean;
  requestedSubTab?: { tab: ActivitiesSubTabId; nonce: number } | null;
  activeSubTab?: ActivitiesSubTabId;
  onSubTabChange?: (tab: ActivitiesSubTabId) => void;
  onPerformGalacticActivity: (activityId: string) => void;
  onOpenTravel: () => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onCommitState?: RivalsStoriesCommitFn;
  onFastForwardYears?: (years: number) => void;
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
  if (isForceSensitive && fx.forceAlignment) {
    parts.push(
      fx.forceAlignment > 0
        ? `+${fx.forceAlignment} Light Side`
        : `+${Math.abs(fx.forceAlignment)} Dark Side`
    );
  }
  if (fx.galactic_heat) {
    parts.push(`${fx.galactic_heat > 0 ? '+' : ''}${fx.galactic_heat} Heat`);
  }
  if (fx.clear_minor_rivalries) parts.push('Clears Minor Rivalries');
  return parts.join(' · ');
}

export const ActivitiesPanel: React.FC<ActivitiesPanelProps> = React.memo(({
  state,
  catalog,
  hideHeaderNav = false,
  requestedSubTab,
  activeSubTab: controlledSubTab,
  onSubTabChange,
  onPerformGalacticActivity,
  onOpenTravel,
  onSelectAction,
  onCommitState,
  onFastForwardYears,
}) => {
  const [localSubTab, setLocalSubTab] = useState<ActivitiesSubTabId>('planet');
  const activeSubTab = controlledSubTab ?? localSubTab;
  const handleSelectSubTab = (tab: ActivitiesSubTabId) => {
    setLocalSubTab(tab);
    onSubTabChange?.(tab);
  };
  const [openForcePath, toggleForcePath] = useCollapsiblePreference('path_force_trials', true);
  const [openYouthHub, toggleYouthHub] = useCollapsiblePreference('path_youth_hub', true);
  const [activeCategory, setActiveCategory] = useState<ActivityCategory>('mind_body');

  useEffect(() => {
    if (requestedSubTab?.tab) {
      setLocalSubTab(requestedSubTab.tab);
    }
  }, [requestedSubTab]);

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

  return (
    <div className="datapad-stack" data-testid="activities-panel">
      {!hideHeaderNav && (
        <SubTabBar
          ariaLabel="Action sections"
          testIdPrefix="activities-subtab"
          items={activitySubTabs}
          activeId={activeSubTab}
          onChange={handleSelectSubTab}
          summary={
            <>
              {currentPlanet?.name ?? state.homeworld} · {completedTotal}/{stageActivities.length}{' '}
              done · Heat {heat}%
            </>
          }
        />
      )}

      {activeSubTab === 'planet' && state.alive && state.age <= 16 && (
        <YouthHubCard
          state={state}
          onCommitExpansionState={onCommitState}
          onFastForwardYears={onFastForwardYears}
          open={openYouthHub}
          onToggle={toggleYouthHub}
        />
      )}

      {/* Collapsible World & Heat Overview Strip */}
      {activeSubTab === 'planet' && (
        <CollapsibleSection
          sectionKey="activities_world_overview"
          defaultOpen
          compact
          testId="activities-overview-section"
          title={currentPlanet?.name ?? state.homeworld}
          meta={`${completedTotal}/${stageActivities.length} done · Heat ${heat}%`}
          metaAccentClass={
            heat >= 65
              ? 'text-[#F5A3A3]'
              : heat >= 30
                ? 'text-[#D98A2B]'
                : 'text-[#3FA372]'
          }
          icon={<MapPin className="w-4 h-4 text-[#3FA372] shrink-0" aria-hidden="true" />}
          borderClass="border-white/[0.11]"
          bgClass="bg-[#11151B]"
        >
          <div className="px-3.5 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                  {completedTotal}/{stageActivities.length} local ops completed
                </span>
                <span
                  data-testid="galactic-heat-value"
                  className={`font-mono-tabular text-[11px] font-semibold ${
                    heat >= 65
                      ? 'text-[#F5A3A3]'
                      : heat >= 30
                        ? 'text-[#D98A2B]'
                        : 'text-[#3FA372]'
                  }`}
                >
                  · Heat {heat}%
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenTravel}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded border border-white/[0.12] bg-[#0D1117] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#D98A2B] hover:text-white whitespace-nowrap shrink-0"
              >
                <Compass className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                <span>Travel</span>
              </button>
            </div>
            {state.prison && (
              <div className="border-t border-white/[0.08] pt-2 text-xs text-[#F5A3A3]">
                Incarcerated at <strong>{state.prison.facilityName}</strong>. Sector activities are
                suspended until release or escape.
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
          onToggle={toggleForcePath}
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

      {/* Mentors, Apprentices & 4-Chapter Rival Nemesis Arcs */}
      {activeSubTab === 'force_stories' && (
        <>
          <MentorshipAndRivalsSection
            state={state}
            catalog={catalog}
            onCommitState={onCommitState}
          />
          <RivalsAndStoriesSection
            state={state}
            catalog={catalog}
            onCommitState={onCommitState}
          />
        </>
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
      {activeSubTab === 'unknown_regions' && onCommitState && <Farshore state={state} commit={onCommitState} />}
      {activeSubTab === 'unknown_regions' && (
        <ActivitiesRacingBountyExploreSections
          state={state}
          catalog={catalog}
          onCommitState={onCommitState}
          mode="unknown_regions"
          defaultOpen
        />
      )}

      {/* Single-Surface Category-Filtered Activity List (Replaces 4 Stacked Accordions) */}
      {activeSubTab === 'planet' &&
        (activities.length === 0 ? (
          <div className="rounded-lg border border-white/[0.11] bg-[#11151B] p-5 text-xs text-[#96A3B3]">
            Loading galactic activities registry...
          </div>
        ) : (
          <CollapsibleSection
            id="planet-activities-workspace"
            sectionKey="path_planet_activities"
            defaultOpen
            testId={`activity-category-${activeCategory}`}
            title={`Local Activities on ${currentPlanet?.name ?? state.homeworld}`}
            subtitle="Mind & Body, Cantina, Underworld and Social operations"
            meta={`${completedTotal}/${stageActivities.length} Done`}
            metaAccentClass="text-[#D98A2B]"
            icon={<Compass className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-white/[0.11]"
            bgClass="bg-[#11151B]"
          >
            {/* Flat Category Filter Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-white/[0.08] bg-[#0D1117]">
              {CATEGORY_ORDER.map((cat) => {
                const items = grouped[cat.id] ?? [];
                const active = activeCategory === cat.id;
                const Icon = cat.icon;
                const shortLabel =
                  cat.id === 'mind_body'
                    ? 'Mind & Body'
                    : cat.id === 'cantina_gambling'
                      ? 'Cantina'
                      : cat.id === 'underworld_heat'
                        ? 'Underworld'
                        : 'Social';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    data-testid={`activity-filter-${cat.id}`}
                    className={`min-h-[42px] px-2.5 py-2 flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#D98A2B] text-[#ECEFF4] bg-[#11151B]'
                        : 'border-transparent text-[#96A3B3] hover:text-[#ECEFF4]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${cat.accentClass}`} aria-hidden="true" />
                    <span className="truncate">{shortLabel}</span>
                    <span className="font-mono-tabular text-[10px] text-[#7D8B9D]">
                      {items.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Category Visual Spotlight Banner */}
            {(() => {
              const catMeta = CATEGORY_ORDER.find((c) => c.id === activeCategory) ?? CATEGORY_ORDER[0];
              const spotlight =
                activeCategory === 'social_status'
                  ? {
                      src: CINEMATIC_SCENES.activityOpera,
                      alt: 'Galaxies Opera House evening gala on Coruscant',
                      accentHex: '#E0A43E',
                    }
                  : activeCategory === 'cantina_gambling'
                    ? {
                        src: CINEMATIC_SCENES.cantinaBazaar,
                        alt: 'Bustling spaceport cantina and Sabacc tables',
                        accentHex: '#E0A43E',
                      }
                    : activeCategory === 'underworld_heat'
                      ? {
                          src: CINEMATIC_SCENES.eventUnderworld,
                          alt: 'Undercity black market and shadow broker operations',
                          accentHex: '#F07171',
                        }
                      : {
                          src: CINEMATIC_SCENES.activityArchives,
                          alt: 'Great Galactic HoloNet Archives and training sanctum',
                          accentHex: '#38BDF8',
                        };
              return (
                <div className="p-3 sm:px-3.5 border-b border-white/[0.07] bg-[#0C1118]">
                  <SceneBackdropBanner
                    src={spotlight.src}
                    alt={spotlight.alt}
                    title={catMeta.label}
                    subtitle={catMeta.subtitle}
                    accentHex={spotlight.accentHex}
                    heightClass="h-28 sm:h-32"
                  />
                </div>
              );
            })()}

            {/* Clean Hairline Activity Rows */}
            <div className="divide-y divide-white/[0.07]">
              {(() => {
                const activeCatMeta = CATEGORY_ORDER.find((c) => c.id === activeCategory) ?? CATEGORY_ORDER[0];
                const categoryActs = grouped[activeCategory] ?? [];
                const categoryGallery = categoryActs.map((item) => {
                  const vis = resolveActivitySceneVisual({
                    id: item.id,
                    name: item.name,
                    category: item.category,
                    description: item.description,
                  });
                  return {
                    kind: 'image' as const,
                    src: vis.imageUrl,
                    alt: vis.altText,
                    title: item.name,
                    subtitle: `${activeCatMeta.label} · ${item.cost > 0 ? `${item.cost.toLocaleString()} cr` : 'Free'}`,
                    accentHex: vis.accentHex,
                  };
                });
                return categoryActs.map((act, actIdx) => {
                  const check = checkGalacticActivityEligibility(state, act, catalog);
                  const actVisual = resolveActivitySceneVisual({
                    id: act.id,
                    name: act.name,
                    category: act.category,
                    description: act.description,
                  });
                  const serviceWorlds =
                    !check.serviceAvailable && check.missingService
                      ? getPlanetsWithService(catalog, check.missingService)
                          .slice(0, 2)
                          .map((p) => p.name)
                      : [];

                  return (
                    <article
                      key={act.id}
                      data-testid={`activity-card-${act.id}`}
                      data-completed={check.completedThisYear ? 'true' : 'false'}
                      className={`px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-opacity ${
                        check.completedThisYear ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <ActivitySceneThumb
                          src={actVisual.imageUrl}
                          alt={actVisual.altText}
                          accentHex={actVisual.accentHex}
                          lightboxTitle={act.name}
                          lightboxSubtitle={activeCatMeta.label}
                          lightboxGallery={categoryGallery}
                          lightboxIndex={actIdx}
                          className="w-20 h-12 sm:w-24 sm:h-14 mt-0.5"
                        />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <h4
                            className={`text-sm font-semibold ${
                              check.completedThisYear ? 'text-[#8FA0B5] line-through' : 'text-[#ECEFF4]'
                            }`}
                          >
                            {act.name}
                          </h4>
                        <span className="font-mono-tabular text-xs font-medium text-[#D98A2B]">
                          {act.cost > 0 ? `${act.cost.toLocaleString()} cr` : 'Free'}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#7D8B9D]">
                          · {check.usedThisYear}/{check.maxPerYear}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-tabular text-[11px]">
                        <span className="text-[#3FA372]">
                          {act.id === 'act_medbay_bacta' && state.activeInjury ? 'Clears injury · ' : ''}
                          {summarizeEffects(act, state.forceSensitive)}
                        </span>
                        {act.risk_chance > 0 && (
                          <span className="text-[#D98A2B]">· {act.risk_chance}% Risk</span>
                        )}
                        {!check.serviceAvailable && (
                          <span className="text-[#F5A3A3]">
                            · Needs {formatPlanetServiceLabel(check.missingService ?? '')}
                            {serviceWorlds.length > 0 ? ` (${serviceWorlds.join(', ')})` : ''}
                          </span>
                        )}
                        {check.ageLocked && (
                          <span className="text-[#F5A3A3]">
                            · {typeof act.max_age === 'number' && state.age > act.max_age
                              ? `Ages ${act.min_age ?? 0}–${act.max_age}`
                              : `Age ${act.min_age}+`}
                          </span>
                        )}
                      </div>
                    </div>
                    </div>

                    <button
                      type="button"
                      disabled={!check.eligible}
                      onClick={() => onPerformGalacticActivity(act.id)}
                      className={`min-h-[40px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                        check.completedThisYear
                          ? 'border border-white/[0.08] bg-[#0D1117] text-[#7D8B9D] cursor-not-allowed'
                          : check.eligible
                            ? 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E89D40]'
                            : 'border border-white/[0.08] bg-[#0D1117] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      {check.completedThisYear ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Done</span>
                        </>
                      ) : !check.serviceAvailable ? (
                        <>
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Off-World</span>
                        </>
                      ) : act.gambling ? (
                        'Wager'
                      ) : (
                        'Run'
                      )}
                    </button>
                  </article>
                  );
                });
              })()}
            </div>
          </CollapsibleSection>
        ))}
    </div>
  );
});
