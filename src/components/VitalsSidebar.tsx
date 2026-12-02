import React, { useState } from 'react';
import { ChevronDown, ChevronRight, FastForward, HeartPulse } from 'lucide-react';
import type { CharacterState, GameCatalog, TrainableStatKey } from '../engine/types';
import {
  ADULT_AGE,
  formatGalacticYear,
  getAnnualEconomyBreakdown,
  getCurrentPlanet,
  getEffectiveStatProfile,
  getFactionById,
  getForceAlignmentLabel,
  getJobById,
  getStatGrowthEfficiency,
  MEDBAY_PATCH_COST,
} from '../engine/engine';
import type { EventImpactSignal } from '../engine/eventSignals';
import { CharacterAvatar } from './CharacterAvatar';

interface VitalsSidebarProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
  onFastForward?: (years: number) => void;
  onMedbayTreat?: () => void;
  showDesktopAgeButton?: boolean;
  recentEventSignal?: EventImpactSignal | null;
}

interface StatRowProps {
  label: string;
  value: number;
  barColor: string;
  statusNote?: string;
  cap?: number;
  growthRate?: number;
  delta?: number;
  dataTestId?: string;
}

const StatBarRow: React.FC<StatRowProps> = ({
  label,
  value,
  barColor,
  statusNote,
  cap = 100,
  growthRate,
  delta = 0,
  dataTestId,
}) => {
  const atCap = cap < 100 ? value >= cap : value >= 100;
  const rateText = atCap
    ? 'Cap'
    : growthRate !== undefined
      ? `${growthRate.toFixed(2)}x`
      : undefined;
  const trailingNote = statusNote ?? rateText;

  return (
    <div className="space-y-1" data-testid={dataTestId}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-[#9FB0C3] font-medium inline-flex items-baseline gap-1.5">
          <span>{label}</span>
          {delta !== 0 && (
            <span
              data-testid={dataTestId ? `${dataTestId}-delta` : undefined}
              className={`font-mono-tabular text-[11px] font-semibold ${
                delta > 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
              }`}
            >
              {delta > 0 ? `▲+${delta}` : `▼${delta}`}
            </span>
          )}
        </span>
        <span className="font-mono-tabular text-[#E6EDF5] font-medium whitespace-nowrap">
          {value}/{cap}
          {trailingNote ? (
            <span className="text-[#8FA0B5] font-normal"> · {trailingNote}</span>
          ) : null}
        </span>
      </div>
      <div className="relative h-1.5 w-full rounded-full bg-[#1C2634] overflow-hidden">
        {cap < 100 && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 bg-[#0B0F14]/85 border-l border-[#475569]"
            style={{ left: `${Math.max(0, Math.min(100, cap))}%` }}
          />
        )}
        <div
          className="relative h-full rounded-full transition-[width] duration-200"
          style={{ width: `${Math.max(0, Math.min(100, value))}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
};

export const VitalsSidebar: React.FC<VitalsSidebarProps> = React.memo(({
  state,
  catalog,
  onAgeUp,
  onFastForward,
  onMedbayTreat,
  showDesktopAgeButton = true,
  recentEventSignal = null,
}) => {
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [aptitudeOpen, setAptitudeOpen] = useState(false);
  const deltas = recentEventSignal?.statDeltas;
  const creditsDelta = recentEventSignal?.creditsDelta ?? 0;
  const faction = getFactionById(catalog, state.factionId);
  const job = getJobById(catalog, state.currentJobId);
  const currentPlanet = getCurrentPlanet(state, catalog);
  const economy = getAnnualEconomyBreakdown(state, catalog);
  const annualNet = economy.net;
  const passiveIncomeTotal =
    economy.pension +
    economy.milestoneStipend +
    economy.assetIncome +
    economy.starshipIncome +
    economy.endgameIncome +
    (economy.crewIncome ?? 0) +
    (economy.strongholdIncome ?? 0);

  const statProfile = getEffectiveStatProfile(state);
  const intellectEff = getStatGrowthEfficiency(state, 'intellect');
  const combatEff = getStatGrowthEfficiency(state, 'combat');
  const charismaEff = getStatGrowthEfficiency(state, 'charisma');
  const forceEff = getStatGrowthEfficiency(state, 'forceLevel');

  const trainableRows: Array<{
    key: TrainableStatKey;
    short: string;
    label: string;
    value: number;
    eff: ReturnType<typeof getStatGrowthEfficiency>;
  }> = [
    { key: 'intellect', short: 'INT', label: 'Intellect', value: state.stats.intellect, eff: intellectEff },
    { key: 'combat', short: 'CMB', label: 'Combat', value: state.stats.combat, eff: combatEff },
    { key: 'charisma', short: 'CHR', label: 'Charisma', value: state.stats.charisma, eff: charismaEff },
    ...(state.forceSensitive
      ? [{ key: 'forceLevel' as const, short: 'FRC', label: 'Force', value: state.forceLevel, eff: forceEff }]
      : []),
  ];

  const healthStatus =
    state.stats.health <= 25 ? 'Critical' : state.stats.health <= 50 ? 'Wounded' : undefined;
  const showEmergencyMedbay =
    Boolean(onMedbayTreat) &&
    state.alive &&
    !state.prison &&
    state.stats.health <= 60 &&
    state.actionsRemaining > 0;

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
          forceLevel={state.forceLevel}
          currentJobId={state.currentJobId}
          jobTitle={job?.title}
          alive={state.alive}
          incarcerated={Boolean(state.prison)}
          criminalRecord={state.criminalRecord}
          galacticHeat={state.galactic_heat}
          crimeNotoriety={state.crimeNotoriety}
          highestRankTier={Math.max(state.highestRankTier ?? 1, job?.rankTier ?? 1)}
          unlockedMilestoneCount={state.unlockedMilestoneIds.length}
          unlockedRibbonCount={(state.unlockedRibbonIds ?? []).length}
          hasActiveInjury={Boolean(state.activeInjury)}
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
          {state.originName && (
            <p className="text-[11px] text-[#7DD3FC] truncate">{state.originName}</p>
          )}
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

      {/* Economy Summary + Collapsible Budget Ledger */}
      <div className="border-b border-[#1E2937] pb-3.5 space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] text-[#7B8BA0] flex items-baseline gap-1.5">
              <span>Credits</span>
              {creditsDelta !== 0 && (
                <span
                  data-testid="vitals-credits-delta"
                  className={`font-mono-tabular font-semibold ${
                    creditsDelta > 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                  }`}
                >
                  {creditsDelta > 0
                    ? `▲+${creditsDelta.toLocaleString()}`
                    : `▼${creditsDelta.toLocaleString()}`}
                </span>
              )}
            </div>
            <div
              className={`font-mono-tabular text-lg font-semibold ${
                state.credits < 0 ? 'text-[#D65A5A]' : 'text-[#F8FAFC]'
              }`}
            >
              {state.credits.toLocaleString()} cr
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#7B8BA0]">Annual Net</div>
            <button
              type="button"
              onClick={() => setBudgetOpen((v) => !v)}
              aria-expanded={budgetOpen}
              data-testid="toggle-budget-ledger"
              className={`inline-flex items-center justify-end gap-1 font-mono-tabular text-lg font-semibold hover:underline ${
                annualNet >= 0 ? 'text-[#4EBA87]' : 'text-[#D65A5A]'
              }`}
            >
              <span>
                {annualNet >= 0 ? '+' : ''}
                {annualNet.toLocaleString()} cr
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#7B8BA0] transition-transform ${budgetOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {budgetOpen && (
          <div
            data-testid="annual-budget-ledger"
            className="rounded-xl border border-[#1E2937] bg-[#0B0F14] p-2.5 text-[11px] font-mono-tabular space-y-1 text-[#9FB0C3]"
          >
            <div className="flex justify-between">
              <span>Salary (w/ Edu)</span>
              <span className="text-[#4EBA87]">+{economy.salary.toLocaleString()} cr</span>
            </div>
            {passiveIncomeTotal > 0 && (
              <div className="flex justify-between">
                <span>Holdings &amp; Stipends</span>
                <span className="text-[#4EBA87]">+{passiveIncomeTotal.toLocaleString()} cr</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Planetary Living Cost</span>
              <span className="text-[#F07171]">-{economy.livingCost.toLocaleString()} cr</span>
            </div>
            {economy.assetUpkeep > 0 && (
              <div className="flex justify-between">
                <span>Housing, Fleet, Assets &amp; Pets</span>
                <span className="text-[#F07171]">-{economy.assetUpkeep.toLocaleString()} cr</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Core Vitals */}
      <div className="space-y-3">
        <StatBarRow
          label="Health"
          value={state.stats.health}
          barColor={state.stats.health <= 30 ? '#D65A5A' : '#4EBA87'}
          statusNote={healthStatus}
          delta={deltas?.health ?? 0}
          dataTestId="stat-row-health"
        />
        {state.activeInjury && (
          <div
            data-testid="active-injury-badge"
            className="rounded-lg border border-[#D65A5A]/50 bg-[#251216] px-2.5 py-2 text-[11px] text-[#F5B0B0]"
          >
            <div className="font-semibold text-[#F07171]">
              Injury: {state.activeInjury.name}
            </div>
            <div className="text-[10px] text-[#D89A9A]">
              -{state.activeInjury.combatPenalty} Combat checks · -3 HP/yr · Treat in Life Med-Bay
            </div>
          </div>
        )}
        {showEmergencyMedbay && (
          <button
            type="button"
            disabled={state.credits < MEDBAY_PATCH_COST}
            onClick={onMedbayTreat}
            data-testid="emergency-medbay-btn"
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#4EBA87]/50 bg-[#10261F] px-3 text-xs font-semibold text-[#7CE0B0] hover:border-[#4EBA87] disabled:opacity-40"
          >
            <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Emergency Med-Bay (+24 HP · {MEDBAY_PATCH_COST} cr)</span>
          </button>
        )}
        <StatBarRow
          label="Morale"
          value={state.stats.morale}
          barColor="#E0A43E"
          delta={deltas?.morale ?? 0}
          dataTestId="stat-row-morale"
        />
        <StatBarRow
          label="Intellect"
          value={state.stats.intellect}
          barColor="#4EA8DE"
          cap={intellectEff.cap}
          growthRate={intellectEff.multiplier}
          delta={deltas?.intellect ?? 0}
          dataTestId="stat-row-intellect"
        />
        <StatBarRow
          label="Combat"
          value={state.stats.combat}
          barColor="#D97736"
          cap={combatEff.cap}
          growthRate={combatEff.multiplier}
          delta={deltas?.combat ?? 0}
          dataTestId="stat-row-combat"
        />
        <StatBarRow
          label="Charisma"
          value={state.stats.charisma}
          barColor="#A78BFA"
          cap={charismaEff.cap}
          growthRate={charismaEff.multiplier}
          delta={deltas?.charisma ?? 0}
          dataTestId="stat-row-charisma"
        />
      </div>

      {/* Force Attunement Section (if Force Sensitive) */}
      {state.forceSensitive && (
        <div className="space-y-2.5 border-t border-[#1E2937] pt-3.5" data-testid="stat-row-force">
          <div className="space-y-0.5 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium text-[#CBD5E1] inline-flex items-baseline gap-1.5">
                <span>Force Attunement</span>
                {(deltas?.forceLevel ?? 0) !== 0 && (
                  <span
                    data-testid="stat-row-force-delta"
                    className={`font-mono-tabular text-[11px] font-semibold ${
                      (deltas?.forceLevel ?? 0) > 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {(deltas?.forceLevel ?? 0) > 0
                      ? `▲+${deltas?.forceLevel}`
                      : `▼${deltas?.forceLevel}`}
                  </span>
                )}
              </span>
              <span className="font-mono-tabular text-[#4EA8DE] font-medium whitespace-nowrap">
                {state.forceLevel}/{forceEff.cap} · {forceEff.atCap ? 'Cap' : `${forceEff.multiplier.toFixed(2)}x`}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono-tabular text-[#7B8BA0]">
              <span>Alignment</span>
              <span className="text-[#7DD3FC]">{getForceAlignmentLabel(state.forceAlignment)}</span>
            </div>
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

      {/* Collapsible Innate Aptitude & Caps Breakdown */}
      <div className="border-t border-[#1E2937] pt-3 space-y-2">
        <button
          type="button"
          onClick={() => setAptitudeOpen((v) => !v)}
          aria-expanded={aptitudeOpen}
          data-testid="toggle-aptitude-profile"
          className="w-full flex items-center justify-between gap-2 text-left text-xs hover:text-white group"
        >
          <span className="font-medium text-[#CBD5E1] group-hover:text-white">
            Innate Aptitude
          </span>
          <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
            <span>{statProfile.archetypeName}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#7B8BA0] transition-transform ${aptitudeOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>

        {aptitudeOpen && (
          <div
            data-testid="aptitude-profile-panel"
            className="rounded-xl border border-[#1E2937] bg-[#0B0F14] p-2.5 space-y-2 text-[11px]"
          >
            <div className="space-y-0.5">
              <p className="text-[#CBD5E1] leading-snug">{statProfile.archetypeSummary}</p>
              <p className="text-[#7DD3FC]">Upbringing: {statProfile.upbringingTrait}</p>
            </div>

            <div className="border-t border-[#1E2937] pt-2 space-y-1 font-mono-tabular">
              {trainableRows.map((row) => {
                const rateChanged = Math.abs(row.eff.multiplier - row.eff.baseMultiplier) >= 0.02;
                return (
                  <div key={row.key} className="flex items-center justify-between gap-2 text-[#9FB0C3]">
                    <span>{row.label}</span>
                    <span className="text-[#E6EDF5] whitespace-nowrap">
                      {row.eff.atCap
                        ? `${row.eff.baseMultiplier.toFixed(2)}x · At Cap`
                        : rateChanged
                          ? `${row.eff.baseMultiplier.toFixed(2)}x→${row.eff.multiplier.toFixed(2)}x`
                          : `${row.eff.baseMultiplier.toFixed(2)}x`}
                      {' · '}Cap {row.eff.cap}
                    </span>
                  </div>
                );
              })}
            </div>

            {statProfile.factors.length > 0 && (
              <div className="border-t border-[#1E2937] pt-2 space-y-0.5 text-[#8FA0B5]">
                {statProfile.factors.map((factor, idx) => (
                  <p key={idx} className="leading-snug">
                    {factor}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Action Pips & Desktop Primary Age-Up CTA */}
      <div className="border-t border-[#1E2937] pt-3 space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-[#7B8BA0]">
            <span>{state.speciesName} Lifespan</span>
            <span>
              Age {state.age} / ~{state.lifespanMax} yrs
            </span>
          </div>
          <div className="h-1 w-full rounded-full bg-[#1C2634] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#4EA8DE] via-[#E0A43E] to-[#D65A5A] transition-[width] duration-300"
              style={{
                width: `${Math.max(2, Math.min(100, Math.round((state.age / Math.max(1, state.lifespanMax)) * 100)))}%`,
              }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#94A3B8]">Annual Actions</span>
          <div className="flex items-center gap-1.5" aria-label={`${state.actionsRemaining} of ${state.maxActionsPerYear} actions left`}>
            {Array.from({ length: Math.max(1, state.maxActionsPerYear) }, (_, idx) => (
              <span
                key={idx}
                className={`h-2 w-4 rounded-sm transition-colors ${
                  idx < state.actionsRemaining ? 'bg-[#E0A43E]' : 'bg-[#1C2634]'
                }`}
              />
            ))}
          </div>
        </div>

        {showDesktopAgeButton && (() => {
          const canAgeUp =
            state.alive &&
            !state.pendingEventId &&
            !state.pendingTransitionId &&
            !state.pendingCareerMilestoneId;
          return (
            <div className="hidden lg:block pt-0.5 space-y-2">
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  disabled={!canAgeUp}
                  onClick={onAgeUp}
                  data-eligible-ageup={canAgeUp ? 'true' : 'false'}
                  className={`flex-1 min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E0A43E] px-3 py-3 text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                    canAgeUp ? 'btn-age-breathe' : ''
                  }`}
                >
                  <span className="relative z-10">Age Up (+1 Yr)</span>
                  <ChevronRight className="w-4 h-4 relative z-10" aria-hidden="true" />
                </button>
                {onFastForward && (
                  <button
                    type="button"
                    disabled={!canAgeUp}
                    onClick={() => onFastForward(5)}
                    data-testid="fast-forward-5-btn"
                    title="Fast-forward up to 5 years (auto-pauses on events, transitions, promotions, adulthood, or injuries)"
                    className="min-h-[48px] px-3 inline-flex items-center justify-center gap-1 rounded-xl border border-[#2C3A4F] bg-[#151F2C] text-xs font-bold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#F4D18C] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>+5</span>
                  </button>
                )}
              </div>
              <p className="text-center font-mono-tabular text-[11px] text-[#7B8BA0]">
                {formatGalacticYear(state.currentYear)} · {state.actionsRemaining}/{state.maxActionsPerYear} actions · [Space] · [1–5] Tabs
              </p>
            </div>
          );
        })()}
      </div>
    </section>
  );
});

