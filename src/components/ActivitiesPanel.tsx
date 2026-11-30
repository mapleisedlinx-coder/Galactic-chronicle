import React, { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  Flame,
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
  checkGalacticActivityEligibility,
  formatPlanetServiceLabel,
  getCurrentPlanet,
  getLoreForPlanet,
  getPlanetsWithService,
} from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';
import { RivalsAndStoriesSection, type RivalsStoriesCommitFn } from './RivalsAndStoriesSection';

interface ActivitiesPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onPerformGalacticActivity: (activityId: string) => void;
  onOpenTravel: () => void;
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
  onPerformGalacticActivity,
  onOpenTravel,
  onCommitState,
}) => {
  const [openOverview, setOpenOverview] = useState(true);
  const [openCategories, setOpenCategories] = useState<Record<ActivityCategory, boolean>>({
    mind_body: true,
    cantina_gambling: true,
    underworld_heat: true,
    social_status: true,
  });

  const currentPlanet = getCurrentPlanet(state, catalog);
  const planetLore = useMemo(
    () => (currentPlanet ? getLoreForPlanet(currentPlanet.id, catalog) : []),
    [currentPlanet, catalog]
  );
  const activities = catalog.activities ?? [];
  const heat = Math.max(0, Math.min(100, state.galactic_heat ?? 0));

  const grouped = useMemo(() => {
    const map: Record<ActivityCategory, ActivityData[]> = {
      mind_body: [],
      cantina_gambling: [],
      underworld_heat: [],
      social_status: [],
    };
    for (const act of activities) {
      if (map[act.category]) {
        map[act.category].push(act);
      }
    }
    return map;
  }, [activities]);

  const completedTotal = useMemo(() => {
    const used = state.activities_this_year ?? {};
    return activities.filter((a) => (used[a.id] ?? 0) >= Math.max(1, a.max_per_year)).length;
  }, [activities, state.activities_this_year]);

  const toggleCategory = (catId: ActivityCategory) => {
    setOpenCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const allExpanded = openOverview && CATEGORY_ORDER.every((c) => openCategories[c.id]);
  const setAll = (next: boolean) => {
    setOpenOverview(next);
    setOpenCategories({
      mind_body: next,
      cantina_gambling: next,
      underworld_heat: next,
      social_status: next,
    });
  };

  return (
    <div className="space-y-4" data-testid="activities-panel">
      {/* Category Expand/Collapse Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono-tabular text-xs text-[#94A3B8]">
          {completedTotal}/{activities.length} Done This Year · Heat {heat}%
        </span>
        <button
          type="button"
          onClick={() => setAll(!allExpanded)}
          className="min-h-[36px] rounded-lg border border-[#253142] bg-[#111720] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
        >
          {allExpanded ? 'Collapse All' : 'Expand All Categories'}
        </button>
      </div>

      {/* Collapsible Header: Planetary Services, Sector Lore & Galactic Heat */}
      <CollapsibleSection
        testId="activities-overview-section"
        title="Galactic Activities & Sector Status"
        subtitle={`Stationed on ${currentPlanet?.name ?? state.homeworld} · Yearly actions reset on Age Up`}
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
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-lg border border-[#2C3A4F] bg-[#151F2C] px-2.5 text-[11px] font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                Quick Travel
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

      {/* Rivals, Bounties & Multi-Year Story Arcs */}
      <RivalsAndStoriesSection
        state={state}
        catalog={catalog}
        onCommitState={onCommitState}
      />

      {/* 4 Categorized Accordions */}
      {activities.length === 0 ? (
        <div className="rounded-2xl border border-[#253142] bg-[#111720] p-6 text-sm text-[#94A3B8]">
          Loading galactic activities registry (<span className="font-mono-tabular">data/activities.json</span>)...
        </div>
      ) : (
        <div className="space-y-3.5">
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
                className={`rounded-2xl border ${cat.borderClass} bg-[#111720] overflow-hidden`}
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
                                <span className="text-[#D68989]">Age {act.min_age}+</span>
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
      )}
    </div>
  );
});
