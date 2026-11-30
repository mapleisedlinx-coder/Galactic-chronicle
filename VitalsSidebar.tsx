import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Crown, Globe2, HeartPulse, Shield, Sparkles } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  ADULT_AGE,
  ensureGalacticTimelineState,
  formatGalacticYear,
  getAnnualEconomyBreakdown,
  getCurrentPlanet,
  getFactionById,
  getForceAlignmentLabel,
  getJobById,
  getTierAuthorityProfile,
  MEDBAY_PATCH_COST,
} from '../engine/engine';
import { CharacterAvatar } from './CharacterAvatar';

interface VitalsSidebarProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
  onMedbayTreat?: () => void;
  showDesktopAgeButton?: boolean;
}

interface StatRowProps {
  label: string;
  value: number;
  barGradient: string;
  glowColor: string;
  statusNote?: string;
}

const StatBarRow: React.FC<StatRowProps> = ({
  label,
  value,
  barGradient,
  glowColor,
  statusNote,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="text-[#9BB0C9] font-medium tracking-wide">{label}</span>
      <span className="font-mono-tabular text-[#F1F5F9] font-semibold">
        {value}
        <span className="text-[#64748B] font-normal">/100</span>
        {statusNote ? <span className="text-[#F87171] ml-1.5">· {statusNote}</span> : ''}
      </span>
    </div>
    <div className="h-2 w-full rounded-full bg-[#0A111C] border border-[#1E2D42]/80 overflow-hidden p-[1px]">
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{
          width: `${Math.max(2, Math.min(100, value))}%`,
          background: barGradient,
          boxShadow: `0 0 10px ${glowColor}`,
        }}
      />
    </div>
  </div>
);

export const VitalsSidebar: React.FC<VitalsSidebarProps> = ({
  state,
  catalog,
  onAgeUp,
  onMedbayTreat,
  showDesktopAgeButton = true,
}) => {
  const [budgetOpen, setBudgetOpen] = useState(false);
  const faction = getFactionById(catalog, state.factionId);
  const job = getJobById(catalog, state.currentJobId);
  const currentPlanet = getCurrentPlanet(state, catalog);
  const economy = getAnnualEconomyBreakdown(state, catalog);
  const tierAuthority = getTierAuthorityProfile(state, catalog);
  const galacticState = ensureGalacticTimelineState(state, catalog);
  const hegemonyPct = galacticState.factionPowerBalance[state.factionId] ?? 50;
  const annualNet = economy.net;
  const passiveIncomeTotal =
    economy.pension +
    economy.milestoneStipend +
    economy.assetIncome +
    economy.starshipIncome +
    economy.endgameIncome;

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
      className="holo-card rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Hero Dossier Identity Block */}
      <div className="flex items-start gap-3.5 border-b border-[#1E2E44]/80 pb-4">
        <div className="relative shrink-0">
          <div
            className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-[#38BDF8]/30 via-transparent to-[#E0A43E]/30 blur-sm pointer-events-none"
            aria-hidden="true"
          />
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
            className="relative sm:w-13 sm:h-13 ring-1 ring-[#38BDF8]/35"
            dataTestId="vitals-character-avatar"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold tracking-wider uppercase text-white leading-tight truncate">
              {state.name}
            </h2>
            <span className="holo-pill rounded-full px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#F4D18C] whitespace-nowrap shrink-0">
              {(state.generation ?? 1) > 1 ? `G${state.generation} · ` : ''}Age {state.age}
            </span>
          </div>
          <p className="text-xs leading-snug text-[#8FA5BF]">
            {state.speciesName} · {currentPlanet?.name ?? state.homeworld} ·{' '}
            <span className="text-[#CBD5E1] font-medium">{faction?.shortName ?? state.factionId}</span>
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {job && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E0A43E]/35 bg-[#1D170E] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#F4D18C]">
                <Crown className="w-3 h-3 shrink-0" aria-hidden="true" />
                Tier {tierAuthority.rankTier}
              </span>
            )}
            {state.originName && (
              <span className="inline-flex items-center rounded-md border border-[#38BDF8]/25 bg-[#0C1D2E] px-2 py-0.5 text-[10px] font-medium text-[#7DD3FC] truncate max-w-[160px]">
                {state.originName}
              </span>
            )}
          </div>
          <p className="text-xs text-[#E2E8F0] pt-0.5 leading-snug font-medium">
            {state.prison
              ? `Incarcerated — ${state.prison.facilityName} (${state.prison.yearsRemaining} yr left)`
              : job
                ? `${job.title}`
                : state.retirement
                  ? `Retired ${state.retirement.formerJobTitle}`
                  : state.age < ADULT_AGE
                    ? 'Youth Dependent'
                    : 'Unassigned Citizen'}
          </p>
        </div>
      </div>

      {/* 2x2 HoloNet Telemetry Grid */}
      <div className="border-b border-[#1E2E44]/80 pb-4 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#1E2E44] bg-[#09101B]/90 px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-[#7B8FA8]">Credits</div>
            <div
              className={`font-mono-tabular text-base font-bold ${
                state.credits < 0 ? 'text-[#F87171]' : 'text-white'
              }`}
            >
              {state.credits.toLocaleString()} <span className="text-[11px] font-medium text-[#94A3B8]">cr</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#1E2E44] bg-[#09101B]/90 px-3 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-[#7B8FA8]">Annual Net</div>
            <button
              type="button"
              onClick={() => setBudgetOpen((v) => !v)}
              aria-expanded={budgetOpen}
              data-testid="toggle-budget-ledger"
              className={`inline-flex items-center justify-end gap-1 font-mono-tabular text-base font-bold hover:underline ${
                annualNet >= 0 ? 'text-[#4EBA87]' : 'text-[#F87171]'
              }`}
            >
              <span>
                {annualNet >= 0 ? '+' : ''}
                {annualNet.toLocaleString()}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#7B8BA0] transition-transform ${budgetOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="rounded-xl border border-[#1E2E44] bg-[#09101B]/90 px-3 py-2">
            <div className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[#7B8FA8]">
              <Globe2 className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
              Galactic Impact
            </div>
            <div className="font-mono-tabular text-sm font-bold text-[#7DD3FC]">
              {tierAuthority.impactPct}%
            </div>
          </div>

          <div className="rounded-xl border border-[#1E2E44] bg-[#09101B]/90 px-3 py-2 text-right">
            <div className="inline-flex items-center justify-end gap-1 text-[10px] uppercase tracking-wider text-[#7B8FA8]">
              <Shield className="w-3 h-3 text-[#E0A43E]" aria-hidden="true" />
              Hegemony
            </div>
            <div className="font-mono-tabular text-sm font-bold text-[#F4D18C]">
              {hegemonyPct}%
            </div>
          </div>
        </div>

        {budgetOpen && (
          <div
            data-testid="annual-budget-ledger"
            className="rounded-xl border border-[#38BDF8]/25 bg-[#070C15] p-3 text-[11px] font-mono-tabular space-y-1.5 text-[#9FB0C3]"
          >
            <div className="flex justify-between">
              <span>Salary (w/ Edu &amp; Era)</span>
              <span className="text-[#4EBA87]">+{economy.salary.toLocaleString()} cr</span>
            </div>
            {passiveIncomeTotal > 0 && (
              <div className="flex justify-between">
                <span>Decrees, Relics &amp; Assets</span>
                <span className="text-[#4EBA87]">+{passiveIncomeTotal.toLocaleString()} cr</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Planetary Living Cost</span>
              <span className="text-[#F87171]">-{economy.livingCost.toLocaleString()} cr</span>
            </div>
            {economy.assetUpkeep > 0 && (
              <div className="flex justify-between">
                <span>Fleet, Assets &amp; Pets</span>
                <span className="text-[#F87171]">-{economy.assetUpkeep.toLocaleString()} cr</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Luminous Core Vitals */}
      <div className="space-y-3">
        <StatBarRow
          label="Health"
          value={state.stats.health}
          barGradient={
            state.stats.health <= 30
              ? 'linear-gradient(90deg, #DC2626, #F87171)'
              : 'linear-gradient(90deg, #10B981, #4EBA87)'
          }
          glowColor={state.stats.health <= 30 ? 'rgba(248,113,113,0.45)' : 'rgba(78,186,135,0.35)'}
          statusNote={healthStatus}
        />
        {showEmergencyMedbay && (
          <button
            type="button"
            disabled={state.credits < MEDBAY_PATCH_COST}
            onClick={onMedbayTreat}
            data-testid="emergency-medbay-btn"
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#4EBA87]/55 bg-[#0D281E] px-3 text-xs font-semibold text-[#7CE0B0] hover:border-[#4EBA87] hover:bg-[#123629] disabled:opacity-40"
          >
            <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Emergency Med-Bay (+24 HP · {MEDBAY_PATCH_COST} cr)</span>
          </button>
        )}
        <StatBarRow
          label="Morale"
          value={state.stats.morale}
          barGradient="linear-gradient(90deg, #D97706, #FBBF24)"
          glowColor="rgba(251,191,36,0.32)"
        />
        <StatBarRow
          label="Intellect"
          value={state.stats.intellect}
          barGradient="linear-gradient(90deg, #0284C7, #38BDF8)"
          glowColor="rgba(56,189,248,0.35)"
        />
        <StatBarRow
          label="Combat"
          value={state.stats.combat}
          barGradient="linear-gradient(90deg, #C2410C, #FB923C)"
          glowColor="rgba(251,146,60,0.35)"
        />
        <StatBarRow
          label="Charisma"
          value={state.stats.charisma}
          barGradient="linear-gradient(90deg, #7C3AED, #C084FC)"
          glowColor="rgba(192,132,252,0.35)"
        />
      </div>

      {/* Force Attunement Spectrum (if Force Sensitive) */}
      {state.forceSensitive && (
        <div className="space-y-2 border-t border-[#1E2E44]/80 pt-3.5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#E0F2FE]">
              <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
              Force Attunement
            </span>
            <span className="font-mono-tabular text-[#7DD3FC] font-semibold">
              {state.forceLevel}/100 · {getForceAlignmentLabel(state.forceAlignment)}
            </span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-[#0A111C] border border-[#1E2E44] overflow-hidden">
            <div
              className="absolute top-0 bottom-0 left-1/2 w-[2px] bg-[#94A3B8]/60 z-10"
              aria-hidden="true"
            />
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${Math.round(((state.forceAlignment + 100) / 200) * 100)}%`,
                background:
                  state.forceAlignment >= 20
                    ? 'linear-gradient(90deg, #0284C7, #38BDF8)'
                    : state.forceAlignment <= -20
                      ? 'linear-gradient(90deg, #991B1B, #F87171)'
                      : 'linear-gradient(90deg, #B45309, #FBBF24)',
              }}
            />
          </div>
          <div className="flex justify-between font-mono-tabular text-[10px] text-[#7B8FA8]">
            <span>Dark Side</span>
            <span className="text-[#CBD5E1]">{(state.learnedForcePowerIds ?? []).length} Powers</span>
            <span>Light Side</span>
          </div>
        </div>
      )}

      {/* Action Pips & Primary Age-Up CTA */}
      <div className="border-t border-[#1E2E44]/80 pt-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#8FA5BF]">
            Cycle Actions
          </span>
          <div
            className="flex items-center gap-1.5"
            aria-label={`${state.actionsRemaining} of ${state.maxActionsPerYear} actions left`}
          >
            {Array.from({ length: Math.max(1, state.maxActionsPerYear) }, (_, idx) => (
              <span
                key={idx}
                className={`h-2.5 w-4 rounded-sm transition-all ${
                  idx < state.actionsRemaining
                    ? 'bg-gradient-to-r from-[#E0A43E] to-[#FCD34D] shadow-[0_0_8px_rgba(224,164,62,0.55)]'
                    : 'bg-[#121D2D] border border-[#1E2E44]'
                }`}
              />
            ))}
          </div>
        </div>

        {showDesktopAgeButton &&
          (() => {
            const canAgeUp =
              state.alive &&
              !state.pendingEventId &&
              !state.pendingTransitionId &&
              !state.pendingCareerMilestoneId;
            return (
              <div className="hidden lg:block pt-0.5">
                <button
                  type="button"
                  disabled={!canAgeUp}
                  onClick={onAgeUp}
                  data-eligible-ageup={canAgeUp ? 'true' : 'false'}
                  className={`w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D9962B] via-[#E8B14A] to-[#F4CA6C] px-4 py-3 font-display text-base font-bold tracking-wider uppercase text-[#070B12] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${
                    canAgeUp ? 'btn-age-breathe' : ''
                  }`}
                >
                  <span className="relative z-10">Advance Cycle (+1 Yr)</span>
                  <ChevronRight className="w-4 h-4 relative z-10" aria-hidden="true" />
                </button>
                <p className="mt-2 text-center font-mono-tabular text-[11px] text-[#7B8FA8]">
                  {formatGalacticYear(state.currentYear)} · {state.actionsRemaining}/{state.maxActionsPerYear} actions · [Space]
                </p>
              </div>
            );
          })()}
      </div>
    </section>
  );
};
