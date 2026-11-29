import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  ADULT_AGE,
  formatGalacticYear,
  getAnnualPensionTotal,
  getCurrentPlanet,
  getEraById,
  getFactionById,
  getForceAlignmentLabel,
  getJobById,
  getMilestoneAnnualStipendTotal,
  getStarshipById,
} from '../engine/engine';
import { CharacterAvatar } from './CharacterAvatar';

interface VitalsSidebarProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
  showDesktopAgeButton?: boolean;
}

interface StatRowProps {
  label: string;
  value: number;
  barColor: string;
  statusNote?: string;
}

const StatBarRow: React.FC<StatRowProps> = ({ label, value, barColor, statusNote }) => (
  <div className="space-y-1">
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="text-[#9FB0C3] font-medium">{label}</span>
      <span className="font-mono-tabular text-[#E6EDF5] font-medium">
        {value}/100{statusNote ? ` · ${statusNote}` : ''}
      </span>
    </div>
    <div className="h-1.5 w-full rounded-full bg-[#1C2634] overflow-hidden">
      <div
        className="h-full rounded-full transition-[width] duration-200"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: barColor }}
      />
    </div>
  </div>
);

export const VitalsSidebar: React.FC<VitalsSidebarProps> = ({
  state,
  catalog,
  onAgeUp,
  showDesktopAgeButton = true,
}) => {
  const era = getEraById(catalog, state.eraId);
  const faction = getFactionById(catalog, state.factionId);
  const job = getJobById(catalog, state.currentJobId);
  const currentPlanet = getCurrentPlanet(state, catalog);

  let assetUpkeep = state.ownedAssetIds.reduce((sum, id) => {
    const found = catalog.life.assets.find((a) => a.id === id);
    return sum + (found?.annualUpkeep ?? 0);
  }, 0);
  let assetIncome = state.ownedAssetIds.reduce((sum, id) => {
    const found = catalog.life.assets.find((a) => a.id === id);
    return sum + (found?.annualIncomeBonus ?? 0);
  }, 0);
  for (const sid of state.ownedStarshipIds ?? []) {
    const ship = getStarshipById(catalog, sid);
    if (ship) {
      assetUpkeep += ship.annual_upkeep;
      if (ship.cargo_capacity >= 5) {
        assetIncome += ship.cargo_capacity * 32;
      }
    }
  }
  const baseLivingCost =
    state.age >= ADULT_AGE ? (currentPlanet?.cost_of_living ?? era?.costOfLivingBase ?? 1200) : 0;
  const pensionIncome = getAnnualPensionTotal(state);
  const milestoneStipend = state.prison ? 0 : getMilestoneAnnualStipendTotal(state);
  const annualNet =
    (job?.salary ?? 0) + pensionIncome + milestoneStipend + assetIncome - baseLivingCost - assetUpkeep;

  const healthStatus =
    state.stats.health <= 25 ? 'Critical' : state.stats.health <= 50 ? 'Wounded' : undefined;

  return (
    <section
      aria-label="Character vitals and dossier"
      className="rounded-2xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-4"
    >
      {/* Identity Block */}
      <div className="flex items-start gap-3 border-b border-[#1E2937] pb-3.5">
        <CharacterAvatar
          name={state.name}
          speciesId={state.speciesId}
          factionId={state.factionId}
          age={state.age}
          forceSensitive={state.forceSensitive}
          forceAlignment={state.forceAlignment}
          currentJobId={state.currentJobId}
          jobTitle={job?.title}
          alive={state.alive}
          incarcerated={Boolean(state.prison)}
          size="md"
          className="mt-0.5 sm:w-12 sm:h-12"
          dataTestId="vitals-character-avatar"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold tracking-wide text-white leading-tight break-words">
              {state.name}
            </h2>
            <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] whitespace-nowrap shrink-0">
              {(state.generation ?? 1) > 1 ? `Gen ${state.generation} · ` : ''}Age {state.age}
            </span>
          </div>
          <p className="text-xs leading-snug text-[#94A3B8]">
            {state.speciesName} · {currentPlanet?.name ?? state.homeworld} · {faction?.shortName ?? state.factionId}
          </p>
          {state.parentSummary && (
            <p className="text-[11px] text-[#7B8BA0] truncate">
              Heir of {state.parentSummary.name}
            </p>
          )}
          <p className="text-xs text-[#CBD5E1] pt-0.5 leading-snug">
            {state.prison
              ? `Incarcerated — ${state.prison.facilityName} (${state.prison.yearsRemaining} yr left)`
              : job
                ? `${job.title} (${job.rankLabel})`
                : state.retirement
                  ? `Retired ${state.retirement.formerJobTitle} (${state.retirement.annualPension.toLocaleString()} cr/yr)`
                  : state.age < ADULT_AGE
                    ? 'Youth Dependent'
                    : 'Unassigned Citizen'}
          </p>
        </div>
      </div>

      {/* Economy Summary */}
      <div className="grid grid-cols-2 gap-3 border-b border-[#1E2937] pb-3.5">
        <div>
          <div className="text-[11px] text-[#7B8BA0]">Credits</div>
          <div
            className={`font-mono-tabular text-lg font-semibold ${
              state.credits < 0 ? 'text-[#D65A5A]' : 'text-[#F8FAFC]'
            }`}
          >
            {state.credits.toLocaleString()} cr
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#7B8BA0]">Annual Net</div>
          <div
            className={`font-mono-tabular text-lg font-semibold ${
              annualNet >= 0 ? 'text-[#4EBA87]' : 'text-[#D65A5A]'
            }`}
          >
            {annualNet >= 0 ? '+' : ''}
            {annualNet.toLocaleString()} cr
          </div>
        </div>
      </div>

      {/* Core Vitals */}
      <div className="space-y-3">
        <StatBarRow
          label="Health"
          value={state.stats.health}
          barColor={state.stats.health <= 30 ? '#D65A5A' : '#4EBA87'}
          statusNote={healthStatus}
        />
        <StatBarRow label="Morale" value={state.stats.morale} barColor="#E0A43E" />
        <StatBarRow label="Intellect" value={state.stats.intellect} barColor="#4EA8DE" />
        <StatBarRow label="Combat" value={state.stats.combat} barColor="#D97736" />
        <StatBarRow label="Charisma" value={state.stats.charisma} barColor="#A78BFA" />
      </div>

      {/* Force Attunement Section (if Force Sensitive) */}
      {state.forceSensitive && (
        <div className="space-y-2.5 border-t border-[#1E2937] pt-3.5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-medium text-[#CBD5E1]">Force Attunement</span>
            <span className="font-mono-tabular text-[#4EA8DE] font-medium">
              {state.forceLevel}/100 · {getForceAlignmentLabel(state.forceAlignment)}
            </span>
          </div>
          <div className="relative h-2 w-full rounded-full bg-[#1C2634] overflow-hidden">
            <div
              className="absolute top-0 bottom-0 left-1/2 w-px bg-[#475569]"
              aria-hidden="true"
            />
            <div
              className="h-full rounded-full transition-[width] duration-200"
              style={{
                width: `${Math.round(((state.forceAlignment + 100) / 200) * 100)}%`,
                backgroundColor:
                  state.forceAlignment >= 20
                    ? '#4EA8DE'
                    : state.forceAlignment <= -20
                      ? '#D65A5A'
                      : '#E0A43E',
              }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[#7B8BA0]">
            <span>Dark Side</span>
            <span>{(state.learnedForcePowerIds ?? []).length} Powers</span>
            <span>Light Side</span>
          </div>
        </div>
      )}

      {/* Desktop Primary Age-Up CTA */}
      {showDesktopAgeButton && (() => {
        const canAgeUp =
          state.alive &&
          !state.pendingEventId &&
          !state.pendingTransitionId &&
          !state.pendingCareerMilestoneId;
        return (
          <div className="hidden lg:block pt-2">
            <button
              type="button"
              disabled={!canAgeUp}
              onClick={onAgeUp}
              data-eligible-ageup={canAgeUp ? 'true' : 'false'}
              className={`w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0A43E] px-4 py-3 text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                canAgeUp ? 'btn-age-breathe' : ''
              }`}
            >
              <span className="relative z-10">Age Up (+1 Year)</span>
              <ChevronRight className="w-4 h-4 relative z-10" aria-hidden="true" />
            </button>
            <p className="mt-2 text-center font-mono-tabular text-[11px] text-[#7B8BA0]">
              {formatGalacticYear(state.currentYear)} · {state.actionsRemaining}/{state.maxActionsPerYear} annual actions left
            </p>
          </div>
        );
      })()}
    </section>
  );
};
