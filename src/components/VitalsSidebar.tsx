import {medbayPatchQuote} from '../engine/simulation/medicalCare';
import { getBusinessTierFromJobId } from '../engine/businessEmpire';
import { AnnualReceiptCard } from './AnnualReceiptCard';
import {visibleScars} from '../engine/starlight';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Crown, FastForward, HeartPulse, Maximize2, X } from 'lucide-react';
import type { CharacterState, GameCatalog, TrainableStatKey } from '../engine/types';
import {
  ADULT_AGE,
  computeActiveSenateLawEffects,
  formatGalacticYear,
  formatTempEraEventEffectSummary,
  getAnnualEconomyBreakdown,
  getCurrentPlanet,
  getEffectiveStatProfile,
  getEraById,
  getFactionById,
  getForceAlignmentLabel,
  getGenderLabel,
  getJobById,
  getPlayableChildren,
  getStatGrowthEfficiency,
  buildSandboxRulesSummary,
  evaluateScenarioProgress,
  getEpithetById,
} from '../engine/engine';
import { getDestinyBonuses, titles as DESTINY_TITLES } from '../engine/destinies';
import type { EventImpactSignal } from '../engine/eventSignals';
import { playDatapadTone } from '../engine/sound';
import { resolveGalacticAtmosphere } from '../engine/visualAtmosphere';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { CharacterAvatar } from './CharacterAvatar';
import { FactionCrestSvg, RankInsigniaPlaqueSvg } from './FactionAndRankSvg';
import { AnnualApAllowances } from './AnnualApAllowances';
import { getAnnualApSummary } from '../engine/actionPoints';
import { getMomentumState, getNextYearHooks, getStreakTierInfo } from '../engine/simulation/addictiveLoops';

interface VitalsSidebarProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
  onFastForward?: (years: number) => void;
  onMedbayTreat?: () => void;
  onTakeOvertime?: () => void;
  onOpenSuccessionPreview?: () => void;
  showDesktopAgeButton?: boolean;
  recentEventSignal?: EventImpactSignal | null;
}

interface StatRowProps {
  label: string;
  value: number;
  barColor: string;
  statusNote?: string;
  cap?: number;
  atCap?: boolean;
  growthRate?: number;
  nextPointProgress?: number;
  delta?: number;
  dataTestId?: string;
}

const StatBarRow: React.FC<StatRowProps> = ({
  label,
  value,
  barColor,
  statusNote,
  cap = 100,
  atCap: atCapProp,
  growthRate,
  nextPointProgress = 0,
  delta = 0,
  dataTestId,
}) => {
  const effectiveCap = Math.max(0, Math.min(100, cap));
  const atCap = atCapProp ?? value >= effectiveCap;
  const clampedValue = Math.max(0, Math.min(effectiveCap, value));
  const progressPct = !atCap && nextPointProgress >= 0.05 ? Math.min(99, Math.round(nextPointProgress * 100)) : 0;
  const rateText = atCap
    ? 'Hard Cap'
    : growthRate !== undefined
      ? `${growthRate.toFixed(2)}x`
      : undefined;
  const trailingNote = statusNote ?? rateText;

  return (
    <div className="space-y-1.5" data-testid={dataTestId}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-[#A8B9CC] font-medium inline-flex items-baseline gap-1.5">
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
        <span className="font-mono-tabular text-[#EDF3FA] font-medium whitespace-nowrap">
          {clampedValue}/{effectiveCap}
          {trailingNote ? (
            <span className={atCap ? 'text-[#F4D18C] font-medium' : 'text-[#8FA0B5] font-normal'}>
              {' '}· {trailingNote}
            </span>
          ) : null}
        </span>
      </div>
      <div className="relative h-2 w-full rounded-full bg-[#090F18] ring-1 ring-inset ring-white/[0.06] overflow-hidden">
        {effectiveCap < 100 && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 bg-[#05080D]/80 border-l border-[#475569]/80"
            style={{ left: `${effectiveCap}%` }}
          />
        )}
        <div
          className="relative h-full rounded-full transition-[width] duration-300"
          style={{
            width: `${clampedValue}%`,
            background: `linear-gradient(90deg, ${barColor}CC 0%, ${barColor} 100%)`,
            boxShadow: clampedValue > 0 ? `0 0 10px ${barColor}45` : undefined,
          }}
        />
      </div>
      {progressPct > 0 && (
        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#7B8BA0]">
          <span>Training toward {clampedValue + 1}</span>
          <span>{progressPct}%</span>
        </div>
      )}
    </div>
  );
};

export const VitalsSidebar: React.FC<VitalsSidebarProps> = React.memo(({
  state,
  catalog,
  onAgeUp,
  onFastForward,
  onMedbayTreat,
  onTakeOvertime,
  onOpenSuccessionPreview,
  showDesktopAgeButton = true,
  recentEventSignal = null,
}) => {
  const apSummary = getAnnualApSummary(state, catalog);
  const [dossierOpen, toggleDossierOpen] = useCollapsiblePreference('vitals_dossier_body', true);
  const [budgetOpen, toggleBudgetOpen] = useCollapsiblePreference('vitals_budget_ledger', false);
  const [aptitudeOpen, toggleAptitudeOpen] = useCollapsiblePreference('vitals_aptitude', false);
  const defaultAttributesOpen =
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  const [attributesOpen, toggleAttributesOpen] = useCollapsiblePreference(
    'vitals_attributes',
    defaultAttributesOpen
  );
  const [portraitModalOpen, setPortraitModalOpen] = useState(false);
  const deltas = recentEventSignal?.statDeltas;
  const creditsDelta = recentEventSignal?.creditsDelta ?? 0;
  const faction = getFactionById(catalog, state.factionId);
  const era = getEraById(catalog, state.eraId);
  const job = getJobById(catalog, state.currentJobId);
  const currentPlanet = getCurrentPlanet(state, catalog);
  const atmosphere = resolveGalacticAtmosphere(state, catalog);

  useEffect(() => {
    if (!portraitModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPortraitModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [portraitModalOpen]);
  const economy = getAnnualEconomyBreakdown(state, catalog, true);
  const senatePolicy = computeActiveSenateLawEffects(state, catalog);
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
    state.activeInjury ? 'Injured' : state.stats.health <= 28 ? 'Critical' : state.stats.health <= 50 ? 'Low health' : undefined;
  const patch=medbayPatchQuote(state);
  const showEmergencyMedbay =
    Boolean(onMedbayTreat) &&
    state.alive &&
    !state.prison &&
    (Boolean(state.activeInjury) || state.stats.health <= 60);

  return (
    <section
      aria-label="Character vitals and dossier"
      className="aaa-cinema-card aaa-cinema-frame relative overflow-hidden rounded-2xl holo-glass p-3.5 sm:p-4 space-y-3"
    >
      {/* Subtle reactive job/faction/Force top rim illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-55"
        style={{
          background: `radial-gradient(ellipse 90% 100% at 20% 0%, rgba(var(--theme-accent-rgb, ${atmosphere.accentRgb}), 0.28), transparent 72%)`,
        }}
      />

      {/* Identity Block */}
      <div className="relative flex items-start gap-3 border-b border-white/[0.08] pb-3">
        <button
          type="button"
          onClick={() => setPortraitModalOpen(true)}
          aria-label={`Inspect ${state.name} portrait and holographic dossier`}
          data-testid="vitals-portrait-inspect-btn"
          className="group relative shrink-0 rounded-2xl p-[2.5px] mt-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-accent,#E0A43E)]"
          style={{
            background: `linear-gradient(135deg, var(--theme-accent, ${atmosphere.portraitRingColor}), rgba(255,255,255,0.2) 52%, rgba(var(--theme-accent-rgb, ${atmosphere.accentRgb}), 0.35))`,
            boxShadow: `0 0 22px rgba(var(--theme-accent-rgb, ${atmosphere.accentRgb}), 0.32)`,
          }}
        >
          <div className="holo-portrait-frame rounded-[14px] bg-[#0B111A]">
            <CharacterAvatar
              id={state.id}
              name={state.name}
              gender={state.gender}
              speciesId={state.speciesId}
              droidChassis={state.speciesId==='droid'&&state.serviceObligation?.group==='battle_droid'?'battle':undefined}
              factionId={state.factionId}
              age={state.age}
              forceSensitive={state.forceSensitive}
              forceAlignment={state.forceAlignment}
              forceLevel={state.forceLevel}
              currentJobId={state.currentJobId}
              jobTitle={job?.title}
              job={job}
              currentYear={state.currentYear}
              alive={state.alive}
              incarcerated={Boolean(state.prison)}
              criminalRecord={state.criminalRecord}
              galacticHeat={state.galactic_heat}
              crimeNotoriety={state.crimeNotoriety}
              rankTier={job?.rankTier ?? state.highestRankTier ?? 1}
              highestRankTier={Math.max(state.highestRankTier ?? 1, job?.rankTier ?? 1)}
              unlockedMilestoneCount={state.unlockedMilestoneIds.length}
              unlockedRibbonCount={(state.unlockedRibbonIds ?? []).length}
              hasActiveInjury={Boolean(state.activeInjury)}
              eraId={state.eraId} battleScarsCount={visibleScars(state)}
              cyberneticCount={state.loadout?.equippedBySlot?.cyber_implant ? 1 : 0}
              beskarPlateHex={state.beskarArmorForge?.plateHex ?? null}
              beskarAccentHex={state.beskarArmorForge?.accentHex ?? null}
              wardrobeStyleId={state.deepLife?.equippedWardrobeId}
              showScarsOnPortrait={state.deepLife?.showScarsOnPortrait}
              size="lg"
              className="sm:w-[72px] sm:h-[72px] border-0"
              dataTestId="vitals-character-avatar"
            />
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-md bg-[#080D15]/80 text-[#CBD5E1] opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Maximize2 className="w-3 h-3" />
          </span>
        </button>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-bold tracking-wide text-white leading-tight break-words">
              {state.name}
            </h2>
            <span
              className="font-mono-tabular text-xs font-semibold whitespace-nowrap shrink-0 text-[var(--theme-accent,#D98A2B)]"
            >
              {(state.generation ?? 1) > 1 ? `Gen ${state.generation} · ` : ''}Age {state.age}
            </span>
          </div>
          {(() => {
            const ep = state.age >= ADULT_AGE ? getEpithetById(state.deepLife?.equippedEpithetId) : null;
            const destinySummary = getDestinyBonuses(state);
            const primaryDestinyId =
              state.destinies?.pin && destinySummary.activeTitles.includes(state.destinies.pin)
                ? state.destinies.pin
                : destinySummary.activeTitles[0];
            const scen = evaluateScenarioProgress(state);
            const sbNotes = buildSandboxRulesSummary(state.sandboxRules);
            return (
              <>
                {ep && (
                  <p className="text-[11px] font-semibold text-[#F4D18C] truncate" data-testid="vitals-equipped-epithet">
                    &ldquo;{ep.title}&rdquo;
                  </p>
                )}
                {primaryDestinyId && (
                  <p
                    className="text-[11px] font-medium text-[#98EAFF] truncate"
                    data-testid="vitals-destiny-title"
                  >
                    {DESTINY_TITLES[primaryDestinyId]}
                    {destinySummary.activeTitles.length > 1
                      ? ` · +${destinySummary.activeTitles.length - 1} more`
                      : ''}
                  </p>
                )}
                {scen && (
                  <p
                    className="flex items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#6EE7B7]"
                    data-testid="vitals-scenario-status"
                  >
                    <span className="truncate">Scenario: {scen.title}</span>
                    <span className="shrink-0 whitespace-nowrap font-semibold">
                      {scen.completed ? 'Complete' : `${scen.completedGoalIds.length}/3`}
                    </span>
                  </p>
                )}
                {sbNotes.length > 0 && (
                  <p className="font-mono-tabular text-[10px] text-[#8FA0B5] truncate">
                    {sbNotes.join(' · ')}
                  </p>
                )}
              </>
            );
          })()}
          <p className="text-xs leading-snug text-[#9FB0C3]">
            {state.speciesName} · {getGenderLabel(state.gender)} · {currentPlanet?.name ?? state.homeworld} · {faction?.shortName ?? state.factionId}
          </p>
          {state.originName && (
            <p className="text-[11px] text-[#7DD3FC] truncate">{state.originName}</p>
          )}
          {state.parentSummary && (
            <p className="text-[11px] text-[#7B8BA0] truncate">
              Heir of {state.parentSummary.name}
            </p>
          )}
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <FactionCrestSvg
              factionId={state.factionId}
              factionName={faction?.name ?? state.factionId}
              size={24}
            />
            {job && !state.prison ? (
              <RankInsigniaPlaqueSvg
                rankTier={job.rankTier}
                factionId={job.faction ?? state.factionId}
                jobCategory={job.rankLabel}
                department={job.title}
                forceRequired={Boolean(job.requirements?.force_sensitivity)}
                compact
              />
            ) : null}
            <p className="text-xs text-[#D5E0EC] leading-snug min-w-0">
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
          {!state.prison &&
            state.electionState?.heldOffice?.termYearsLeft === 1 &&
            !state.electionState?.activeCampaign && (
              <div
                data-testid="vitals-reelection-reminder"
                className="rounded-md border border-[#E2A138]/45 bg-[#241B0D] px-2 py-1 text-[11px] font-medium text-[#F5C97B]"
              >
                Final year in office — Re-run for office now or become unemployed next year.
              </div>
            )}
        </div>
      </div>

      {/* Collapsible Dossier Summary Toggle */}
      <button
        type="button"
        data-testid="toggle-vitals-dossier"
        aria-expanded={dossierOpen}
        onClick={() => {
          playDatapadTone('nav');
          toggleDossierOpen();
        }}
        className="relative w-full min-h-[44px] rounded-lg border border-white/[0.08] bg-[#0B111A]/80 px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors"
      >
        <div className="min-w-0 font-mono-tabular text-[11px] text-[#CBD5E1] truncate">
          {dossierOpen
            ? 'Citizen Dossier & Vitals'
            : `${state.credits.toLocaleString()} cr · HP ${state.stats.health} · Mor ${state.stats.morale}`}
        </div>
        <span
          className="w-6 h-6 rounded border border-white/[0.12] bg-[#07090D] flex items-center justify-center text-[#A3B2C5] shrink-0"
          aria-hidden="true"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              dossierOpen ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </span>
      </button>

      {dossierOpen && (
        <>
      {/* Economy Summary + Collapsible Budget Ledger */}
      <div className="relative border-b border-white/[0.08] pb-3.5 space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] text-[#8A9BB0] flex items-baseline gap-1.5">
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
              className={`whitespace-nowrap font-mono-tabular text-base font-semibold ${
                state.credits < 0 ? 'text-[#F07171]' : 'text-[#F8FAFC]'
              }`}
            >
              {state.credits.toLocaleString()} cr
            </div>
          </div>
          <div className="text-right shrink-0">
            <button
              type="button"
              onClick={() => {
                playDatapadTone('nav');
                toggleBudgetOpen();
              }}
              aria-expanded={budgetOpen}
              data-testid="toggle-budget-ledger"
              className="min-h-[44px] inline-flex flex-col items-end justify-center text-right group"
            >
              <span className="text-[11px] text-[#8A9BB0] group-hover:text-[#CBD5E1]">Est. annual net</span>
              <span
                className={`inline-flex items-center justify-end gap-1 whitespace-nowrap font-mono-tabular text-base font-semibold group-hover:underline ${
                  annualNet >= 0 ? 'text-[#4EBA87]' : 'text-[#F07171]'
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
              </span>
            </button>
          </div>
        </div>

        {((state.debtState?.activeLoans?.length ?? 0) > 0 || state.credits < 0) && (
          <div
            data-testid="vitals-debt-summary"
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-mono-tabular flex flex-wrap items-center justify-between gap-1.5 ${
              state.credits < 0
                ? 'border-[#D65A5A]/50 bg-[#261116] text-[#FCA5A5]'
                : 'border-[#E0A43E]/40 bg-[#1B150C] text-[#F4D18C]'
            }`}
          >
            <span>
              {state.credits < 0
                ? 'IGBC Overdraft Active (15% Fee)'
                : `${state.debtState?.activeLoans.length} Active Credit Note${
                    (state.debtState?.activeLoans.length ?? 0) === 1 ? '' : 's'
                  }`}
            </span>
            {(state.debtState?.activeLoans?.length ?? 0) > 0 && (
              <span className="font-semibold">
                Debt:{' '}
                {(state.debtState?.activeLoans ?? [])
                  .reduce((sum, l) => sum + l.principalRemaining, 0)
                  .toLocaleString()}{' '}
                cr
              </span>
            )}
          </div>
        )}

        {budgetOpen && (
          <div
            data-testid="annual-budget-ledger"
            className="rounded-xl border border-white/[0.08] bg-[#080D15]/85 p-2.5 text-[11px] font-mono-tabular space-y-1 text-[#9FB0C3]"
          >
            {economy.freightStatus&&<p data-testid="budget-freight-status" className="text-[#CBD5E1]">{economy.freightStatus.message}</p>}
            {economy.receipt ? <AnnualReceiptCard receipt={economy.receipt} ownerId={state.id} kind="forecast"/> : <>
            <div className="flex justify-between gap-2">
              <span>
                {getBusinessTierFromJobId(job?.id)>0 ? 'Founder compensation (company-funded)' : <>{'Salary (w/ Edu'}{state.activeTempEvent?.tempSalaryDeltaPct ? ', '+(state.activeTempEvent.tempSalaryDeltaPct>0?'+':'')+state.activeTempEvent.tempSalaryDeltaPct+'% Era Event' : ''}{')'}</>}
              </span>
              <span className="text-[#4EBA87] shrink-0 whitespace-nowrap">+{economy.salary.toLocaleString()} cr</span>
            </div>
            {economy.freight>0 && <div className="flex justify-between gap-2">
              <span>Freight · {state.winds?.manifest?.mode==='open'?'market estimate':'guaranteed'} · once</span>
              <span className="text-[#6ee7b7]">+{economy.freight.toLocaleString()} cr</span>
            </div>}
            {passiveIncomeTotal > 0 && (
              <div className="flex justify-between gap-2">
                <span>Holdings &amp; Stipends</span>
                <span className="text-[#4EBA87] shrink-0 whitespace-nowrap">+{passiveIncomeTotal.toLocaleString()} cr</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span>Planetary Living Cost</span>
              <span className="text-[#F07171] shrink-0 whitespace-nowrap">-{economy.livingCost.toLocaleString()} cr</span>
            </div>
            {economy.assetUpkeep > 0 && (
              <div className="flex justify-between gap-2">
                <span>Housing, Fleet, Assets &amp; Pets</span>
                <span className="text-[#F07171] shrink-0 whitespace-nowrap">-{economy.assetUpkeep.toLocaleString()} cr</span>
              </div>
            )}
            {economy.district>0 && <p>District rent · −{economy.district.toLocaleString()} cr</p>}
            {economy.insurance>0 && <p>Insurance · −{economy.insurance.toLocaleString()} cr</p>}
            {economy.fleetCost>0 && <p>Includes {economy.fleetCost.toLocaleString()} cr in fleet upkeep.</p>}
            {economy.policyAdjustment!==0 && <p>Policy impact on tax and living costs, already included · {economy.policyAdjustment.toLocaleString()} cr</p>}
            {(economy.sectorTax ?? 0) > 0 && (
              <div className="flex justify-between gap-2" data-testid="budget-sector-tax-row">
                <span>Sector Tax &amp; Tithe</span>
                <span className="text-[#F07171] shrink-0 whitespace-nowrap">-{(economy.sectorTax ?? 0).toLocaleString()} cr</span>
              </div>
            )}
            {(economy.debtInterest ?? 0) > 0 && (
              <div className="flex justify-between gap-2" data-testid="budget-debt-interest-row">
                <span>Debt &amp; Overdraft Interest</span>
                <span className="text-[#F07171] shrink-0 whitespace-nowrap">-{(economy.debtInterest ?? 0).toLocaleString()} cr</span>
              </div>
            )}
            <p className="text-[#acbfd2]">Events, market prices and changes of job can alter the outcome.</p>
            </>}
            {state.lastBudget?.receipt ? <AnnualReceiptCard receipt={state.lastBudget.receipt} ownerId={state.id} kind="settled" compact/> : state.lastBudget && <div className="border-t border-slate-700 pt-2 space-y-1" data-testid="budget-result">
              <b>Last year · {state.lastBudget.actual.toLocaleString()} cr net</b>
              <p>Projected {state.lastBudget.expected.toLocaleString()} · Difference {(state.lastBudget.actual-state.lastBudget.expected).toLocaleString()} cr</p>
              <p className="text-[#9FB0C3]">Older save: summary only; no itemized receipt was recorded.</p>
              <p>Regular {state.lastBudget.recurring.toLocaleString()} · Freight {state.lastBudget.shipment.toLocaleString()} · Events {state.lastBudget.events.toLocaleString()} · Other {(state.lastBudget.actual-state.lastBudget.recurring-state.lastBudget.shipment-state.lastBudget.events).toLocaleString()} cr</p>
            </div>}
          </div>
        )}

        {senatePolicy.applicableCount > 0 && (
          <div
            data-testid="vitals-active-senate-laws"
            className="rounded-lg border border-[#E2A138]/35 bg-[#151412]/90 px-2.5 py-2 text-[11px] space-y-1"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[#E2A138]">
                Active Senate Law{senatePolicy.applicableCount === 1 ? '' : 's'} ({senatePolicy.applicableCount})
              </span>
              <span className="font-mono-tabular text-[10px] text-[#9FB0C3]">
                {senatePolicy.activeLaws[0]?.yearsRemaining ?? 1} yr left
              </span>
            </div>
            <div className="font-mono-tabular text-[10px] text-[#9BEBC5] leading-snug">
              {senatePolicy.highlights.join(' · ')}
            </div>
          </div>
        )}

        {state.activeTempEvent && (
          <div
            data-testid="active-temp-era-event"
            className={`rounded-lg border px-2.5 py-2 text-[11px] space-y-1 ${
              (state.activeTempEvent.riskLevelDelta ?? 0) >= 2
                ? 'border-[#D65A5A]/50 bg-[#211017]/90'
                : state.activeTempEvent.promotionFastTrack
                  ? 'border-[#E0A43E]/50 bg-[#1B170E]/90'
                  : 'border-[#38BDF8]/40 bg-[#0A1724]/90'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-[#7DD3FC] truncate">
                {state.activeTempEvent.factionMatched ? 'Faction Dispatch' : 'Era Event'}:{' '}
                {state.activeTempEvent.title}
              </span>
              <span className="font-mono-tabular text-[10px] text-[#9FB0C3] shrink-0">
                {state.activeTempEvent.yearsRemaining} yr{state.activeTempEvent.yearsRemaining === 1 ? '' : 's'}
              </span>
            </div>
            <div className="font-mono-tabular text-[10px] text-[#F4D18C] leading-snug">
              {formatTempEraEventEffectSummary(
                state.activeTempEvent.appliedStatDeltas,
                state.activeTempEvent.tempSalaryDeltaPct,
                state.activeTempEvent.yearsRemaining,
                {
                  creditsDelta: state.activeTempEvent.creditsDelta,
                  promotionMeritDelta: state.activeTempEvent.promotionMeritDelta,
                  promotionFastTrack: state.activeTempEvent.promotionFastTrack,
                  riskLevelDelta: state.activeTempEvent.riskLevelDelta,
                }
              )}
            </div>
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
              -{state.activeInjury.combatPenalty} Combat checks · -2 HP/yr · Treat in Med-Bay
            </div>
          </div>
        )}
        {showEmergencyMedbay && (
          <button
            type="button"
            disabled={!!patch.lock}
            onClick={onMedbayTreat}
            data-testid="emergency-medbay-btn"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#4EBA87]/50 bg-[#10261F] px-3 text-xs font-semibold text-[#7CE0B0] hover:border-[#4EBA87] disabled:opacity-40"
          >
            <HeartPulse className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{state.activeInjury ? 'Treat injury' : 'Heal at Med-Bay'} · {apSummary.unlimited ? '' : '1 AP · '}{patch.cost} cr{patch.lock?' · '+patch.lock:''}</span>
          </button>
        )}
        <StatBarRow
          label="Morale"
          value={state.stats.morale}
          barColor="#E0A43E"
          delta={deltas?.morale ?? 0}
          dataTestId="stat-row-morale"
        />

        {/* Collapsible Detailed Attributes & Force Menu */}
        <div className="border-t border-white/[0.08] pt-2.5 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              toggleAttributesOpen();
            }}
            aria-expanded={attributesOpen}
            data-testid="toggle-vitals-attributes"
            className="w-full min-h-[44px] flex flex-col justify-center gap-1 text-left text-xs hover:text-white group"
          >
            <div className="w-full flex items-center justify-between gap-2">
              <span className="font-medium text-[#CBD5E1] group-hover:text-white">
                Attributes{state.forceSensitive ? ' & Force' : ''}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#7B8BA0] shrink-0 transition-transform ${attributesOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </div>
            {!attributesOpen && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px] text-[#9FB0C3]">
                <span>INT {state.stats.intellect}</span>
                <span className="text-[#4E6075]">·</span>
                <span>CMB {state.stats.combat}</span>
                <span className="text-[#4E6075]">·</span>
                <span>CHR {state.stats.charisma}</span>
                {state.forceSensitive && (
                  <>
                    <span className="text-[#4E6075]">·</span>
                    <span className="text-[#56CCF2]">FRC {state.forceLevel}</span>
                  </>
                )}
              </div>
            )}
          </button>

          {attributesOpen && (
            <div className="space-y-3 pt-0.5">
              <StatBarRow
                label="Intellect"
                value={state.stats.intellect}
                barColor="#4EA8DE"
                cap={intellectEff.cap}
                atCap={intellectEff.atCap}
                growthRate={intellectEff.multiplier}
                nextPointProgress={intellectEff.nextPointProgress}
                delta={deltas?.intellect ?? 0}
                dataTestId="stat-row-intellect"
              />
              <StatBarRow
                label="Combat"
                value={state.stats.combat}
                barColor="#D97736"
                cap={combatEff.cap}
                atCap={combatEff.atCap}
                growthRate={combatEff.multiplier}
                nextPointProgress={combatEff.nextPointProgress}
                delta={deltas?.combat ?? 0}
                dataTestId="stat-row-combat"
              />
              <StatBarRow
                label="Charisma"
                value={state.stats.charisma}
                barColor="#A78BFA"
                cap={charismaEff.cap}
                atCap={charismaEff.atCap}
                growthRate={charismaEff.multiplier}
                nextPointProgress={charismaEff.nextPointProgress}
                delta={deltas?.charisma ?? 0}
                dataTestId="stat-row-charisma"
              />

              {/* Force Attunement Section (if Force Sensitive) */}
              {state.forceSensitive && (
                <div className="relative space-y-2.5 border-t border-white/[0.08] pt-3" data-testid="stat-row-force">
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
                      <span className="font-mono-tabular text-[#56CCF2] font-medium whitespace-nowrap">
                        {Math.min(state.forceLevel, forceEff.cap)}/{forceEff.cap} ·{' '}
                        <span className={forceEff.atCap ? 'text-[#F4D18C]' : undefined}>
                          {forceEff.atCap ? 'Hard Cap' : `${forceEff.multiplier.toFixed(2)}x`}
                        </span>
                      </span>
                    </div>
                    {!forceEff.atCap && forceEff.nextPointProgress >= 0.05 && (
                      <div className="flex items-baseline justify-between gap-2 text-[10px] font-mono-tabular text-[#7B8BA0]">
                        <span>Training toward {state.forceLevel + 1}</span>
                        <span>{Math.min(99, Math.round(forceEff.nextPointProgress * 100))}%</span>
                      </div>
                    )}
                    <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono-tabular text-[#8A9BB0]">
                      <span>Alignment</span>
                      <span className="text-[#7DD3FC]">{getForceAlignmentLabel(state.forceAlignment)}</span>
                    </div>
                  </div>
                  {(() => {
                    const kyberColor =
                      state.forceAlignment >= 20
                        ? '#56CCF2'
                        : state.forceAlignment <= -20
                          ? '#F06464'
                          : '#E0A43E';
                    return (
                      <div className="relative h-2.5 w-full rounded-full bg-[#090F18] ring-1 ring-inset ring-white/[0.07] overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 left-1/2 z-10 w-px bg-white/35"
                          aria-hidden="true"
                        />
                        <div
                          className="h-full rounded-full transition-[width] duration-300"
                          style={{
                            width: `${Math.round(((state.forceAlignment + 100) / 200) * 100)}%`,
                            background: `linear-gradient(90deg, ${kyberColor}AA 0%, ${kyberColor} 100%)`,
                            boxShadow: `0 0 12px ${kyberColor}66`,
                          }}
                        />
                      </div>
                    );
                  })()}
                  <div className="flex justify-between text-[11px] text-[#8A9BB0]">
                    <span>Dark Side</span>
                    <span>{(state.learnedForcePowerIds ?? []).length} Powers</span>
                    <span>Light Side</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Innate Aptitude & Caps Breakdown */}
      <div className="relative border-t border-white/[0.08] pt-3 space-y-2">
        <button
          type="button"
          onClick={() => {
            playDatapadTone('nav');
            toggleAptitudeOpen();
          }}
          aria-expanded={aptitudeOpen}
          data-testid="toggle-aptitude-profile"
          className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left text-xs hover:text-white group"
        >
          <span className="font-medium text-[#CBD5E1] group-hover:text-white">
            Innate Aptitude
          </span>
          <span
            className="inline-flex items-center gap-1 font-mono-tabular text-[11px] shrink-0 text-[var(--theme-accent,#D98A2B)]"
          >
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
            className="rounded-xl border border-white/[0.08] bg-[#080D15]/85 p-2.5 space-y-2 text-[11px]"
          >
            <div className="space-y-0.5">
              <p className="text-[#CBD5E1] leading-snug">{statProfile.archetypeSummary}</p>
              <p className="text-[#7DD3FC]">Upbringing: {statProfile.upbringingTrait}</p>
            </div>

            <div className="border-t border-white/[0.08] pt-2 space-y-1 font-mono-tabular">
              {trainableRows.map((row) => {
                const rateChanged = Math.abs(row.eff.multiplier - row.eff.baseMultiplier) >= 0.02;
                const fatigued = !row.eff.atCap && row.eff.fatigueFactor < 0.99;
                return (
                  <div key={row.key} className="flex items-center justify-between gap-2 text-[#9FB0C3]">
                    <span>{row.label}</span>
                    <span className="text-[#E6EDF5] whitespace-nowrap">
                      {row.eff.atCap
                        ? `${row.eff.baseMultiplier.toFixed(2)}x · Hard Cap`
                        : rateChanged
                          ? `${row.eff.baseMultiplier.toFixed(2)}x→${row.eff.multiplier.toFixed(2)}x${fatigued ? ' · Fatigued' : ''}`
                          : `${row.eff.baseMultiplier.toFixed(2)}x`}
                      {' · '}Cap {row.eff.cap}
                    </span>
                  </div>
                );
              })}
            </div>

            {statProfile.factors.length > 0 && (
              <div className="border-t border-white/[0.08] pt-2 space-y-0.5 text-[#8FA0B5]">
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
        </>
      )}

      {/* Action Pips & Desktop Primary Age-Up CTA */}
      <div className="relative border-t border-white/[0.08] pt-3 space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-[#8A9BB0]">
            <span>{state.speciesName} Lifespan</span>
            <span>
              Age {state.age} / ~{state.lifespanMax} yrs
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#090F18] ring-1 ring-inset ring-white/[0.05] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#56CCF2] via-[#E0A43E] to-[#F06464] transition-[width] duration-300"
              style={{
                width: `${Math.max(2, Math.min(100, Math.round((state.age / Math.max(1, state.lifespanMax)) * 100)))}%`,
              }}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#9FB0C3]">
              Annual Actions
              {!apSummary.unlimited && apSummary.overtimeUsed > 0 && (
                <span className="ml-1.5 text-[10px] font-mono-tabular text-[#F5A3A3]">
                  · OT {apSummary.overtimeUsed}/{apSummary.overtimeMax}
                </span>
              )}
            </span>
            <div
              className="flex items-center gap-1"
              data-testid="vitals-ap-pips"
              aria-label={
                apSummary.unlimited
                  ? 'Unlimited actions'
                  : `${apSummary.ap} of ${apSummary.capacity} actions left`
              }
            >
              {apSummary.unlimited ? (
                <span className="text-[11px] font-mono-tabular text-[var(--theme-accent,#D98A2B)]">
                  Unlimited
                </span>
              ) : (
                <>
                  <span className="text-[10px] font-mono-tabular text-[#CBD5E1] mr-1">
                    {apSummary.ap}/{apSummary.capacity}
                  </span>
                  {Array.from({ length: apSummary.capacity }, (_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 w-3 rounded-sm transition-all ${
                        idx < apSummary.ap
                          ? 'bg-[var(--theme-accent,#D98A2B)] shadow-[0_0_8px_rgba(var(--theme-accent-rgb,217,138,43),0.45)]'
                          : 'bg-[#121B28] ring-1 ring-inset ring-white/[0.06]'
                      }`}
                    />
                  ))}
                  {apSummary.ap > apSummary.capacity && (
                    <span className="text-[10px] font-mono-tabular text-[#7FE0AE] ml-0.5">
                      +{apSummary.ap - apSummary.capacity}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <AnnualApAllowances
            state={state}
            catalog={catalog}
            onTakeOvertime={onTakeOvertime}
          />
        </div>

        {onOpenSuccessionPreview &&
          state.alive &&
          (state.age >= 50 || getPlayableChildren(state).length > 0) && (
            <button
              type="button"
              data-testid="vitals-succession-preview-btn"
              onClick={() => {
                playDatapadTone('nav');
                onOpenSuccessionPreview();
              }}
              className={`w-full min-h-[44px] inline-flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                state.age >= 50
                  ? 'border-[#E0A43E]/65 bg-[#20190D] text-[#FDE68A] hover:border-[#E0A43E]'
                  : 'border-[#2B3D54] bg-[#101824] text-[#CBD5E1] hover:border-[#38BDF8]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                <span>
                  {state.age >= 50 ? 'Age 50+ Succession & Will' : 'Dynasty Succession & Will'}
                </span>
              </span>
              <span className="font-mono-tabular text-[10px] text-[#86EFAC]">
                {getPlayableChildren(state).length} Heir{getPlayableChildren(state).length === 1 ? '' : 's'}
              </span>
            </button>
          )}

        {showDesktopAgeButton && (() => {
          const canAgeUp =
            state.alive &&
            !state.pendingEventId &&
            !state.pendingTransitionId &&
            !state.pendingCareerMilestoneId &&
            !state.electionState?.pendingResolution;
          const nextHooks = state.alive ? getNextYearHooks(state, catalog).slice(0, 2) : [];
          const mom = getMomentumState(state);
          const streakTier = getStreakTierInfo(mom.streak);
          return (
            <div className="hidden lg:block pt-0.5 space-y-2">
              {nextHooks.length > 0 && (
                <div
                  data-testid="next-year-hooks"
                  className="rounded-xl border border-white/[0.08] bg-[#080E17]/85 px-2.5 py-2 space-y-1.5"
                >
                  {nextHooks.map((hook) => (
                    <div key={hook.id} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
                        <span className="font-semibold truncate" style={{ color: hook.accentHex }}>
                          {hook.label}
                        </span>
                        {hook.progressPct !== undefined && (
                          <span className="text-[#8FA0B5] shrink-0">{hook.progressPct}%</span>
                        )}
                      </div>
                      {hook.progressPct !== undefined && (
                        <div className="h-1 w-full rounded-full bg-[#111A27] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{ width: `${Math.max(4, hook.progressPct)}%`, backgroundColor: hook.accentHex }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  disabled={!canAgeUp}
                  onClick={onAgeUp}
                  data-eligible-ageup={canAgeUp ? 'true' : 'false'}
                  style={
                    canAgeUp && mom.streak >= 4
                      ? { boxShadow: `0 4px 22px ${streakTier.accentHex}55` }
                      : undefined
                  }
                  className={`flex-1 min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--theme-accent,#D98A2B)] px-3 py-3 text-sm font-bold text-[#090B0E] shadow-[0_4px_18px_rgba(var(--theme-accent-rgb,217,138,43),0.28)] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-accent,#D98A2B)] transition-all ${
                    canAgeUp ? 'btn-age-breathe' : ''
                  }`}
                >
                  <span className="relative z-10">Advance 1 Year</span>
                  <ChevronRight className="w-4 h-4 relative z-10" aria-hidden="true" />
                </button>
                {onFastForward && (
                  <>
                    <button
                      type="button"
                      disabled={!canAgeUp}
                      onClick={() => onFastForward(5)}
                      data-testid="fast-forward-5-btn"
                      title="Skip ahead up to 5 years (pauses automatically on events, promotions, or injuries)"
                      className="min-h-[48px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--theme-border,rgba(255,255,255,0.15))] bg-[var(--theme-surface-alt,#121B28)] text-xs font-bold text-[#E6EDF5] hover:border-[var(--theme-accent,#D98A2B)] hover:text-[var(--theme-accent,#D98A2B)] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
                    >
                      <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>+5</span>
                    </button>
                    <button
                      type="button"
                      disabled={!canAgeUp}
                      onClick={() => onFastForward(10)}
                      data-testid="next-event-btn"
                      title="Fast-forward until the next decision, milestone, or up to 10 years"
                      className="min-h-[48px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl border border-[#6BA8D9]/40 bg-[#0F1B29] text-xs font-bold text-[#BAE6FD] hover:border-[#6BA8D9] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
                    >
                      <span>Next</span>
                    </button>
                  </>
                )}
              </div>
              <p className="text-center font-mono-tabular text-[11px] text-[#8A9BB0]">
                {formatGalacticYear(state.currentYear)} · {state.sandboxRules?.unlimitedActions ? 'Unlimited actions' : `${state.actionsRemaining}/${state.maxActionsPerYear} actions`} · [Space] · [1–5] Tabs
              </p>
            </div>
          );
        })()}
      </div>

      {/* Holographic Portrait & Identity Dossier Inspector Modal */}
      {portraitModalOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="portrait-dossier-modal-title"
              data-testid="portrait-inspector-modal"
              onClick={() => setPortraitModalOpen(false)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#04070D]/80 backdrop-blur-md p-4"
            >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-cinema-enter relative w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-white/15 holo-glass shadow-2xl"
          >
            {/* Atmospheric top light wash */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-36 opacity-70"
              style={{
                background: `radial-gradient(ellipse 90% 90% at 50% 0%, rgba(${atmosphere.accentRgb}, 0.34), transparent 72%)`,
              }}
            />

            <div className="relative shrink-0 flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
              <div className="min-w-0">
                <div
                  className="font-mono-tabular text-[11px] uppercase tracking-wider font-semibold"
                  style={{ color: atmosphere.accentHex }}
                >
                  Holographic Citizen Dossier
                </div>
                <h3
                  id="portrait-dossier-modal-title"
                  className="font-display text-2xl font-bold tracking-wide text-white truncate"
                >
                  {state.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPortraitModalOpen(false)}
                aria-label="Close portrait dossier"
                data-testid="portrait-inspector-close"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-[#CBD5E1] hover:border-white/25 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="relative flex-1 min-h-0 max-h-[calc(90dvh-5rem)] overflow-y-auto overscroll-y-contain touch-pan-y p-5 space-y-4">
              <div className="flex flex-col items-center text-center space-y-3">
                <div
                  className="rounded-[20px] p-[3px]"
                  style={{
                    background: `linear-gradient(135deg, ${atmosphere.portraitRingColor}, rgba(255,255,255,0.22) 50%, ${atmosphere.portraitRingColor}55)`,
                    boxShadow: `0 0 32px ${atmosphere.portraitGlowRgba}`,
                  }}
                >
                  <div className="holo-portrait-frame rounded-[17px] bg-[#0B111A]">
                    <CharacterAvatar
                      name={state.name}
                      gender={state.gender}
                      speciesId={state.speciesId}
                      droidChassis={state.speciesId==='droid'&&state.serviceObligation?.group==='battle_droid'?'battle':undefined}
                      factionId={state.factionId}
                      age={state.age}
                      forceSensitive={state.forceSensitive}
                      forceAlignment={state.forceAlignment}
                      forceLevel={state.forceLevel}
                      currentJobId={state.currentJobId}
                      jobTitle={job?.title}
              job={job}
              currentYear={state.currentYear}
                      alive={state.alive}
                      incarcerated={Boolean(state.prison)}
                      criminalRecord={state.criminalRecord}
                      galacticHeat={state.galactic_heat}
                      crimeNotoriety={state.crimeNotoriety}
                      highestRankTier={Math.max(state.highestRankTier ?? 1, job?.rankTier ?? 1)}
                      unlockedMilestoneCount={state.unlockedMilestoneIds.length}
                      unlockedRibbonCount={(state.unlockedRibbonIds ?? []).length}
                      hasActiveInjury={Boolean(state.activeInjury)}
                      eraId={state.eraId} battleScarsCount={visibleScars(state)}
                      cyberneticCount={state.loadout?.equippedBySlot?.cyber_implant ? 1 : 0}
                      beskarPlateHex={state.beskarArmorForge?.plateHex ?? null}
                      beskarAccentHex={state.beskarArmorForge?.accentHex ?? null}
                      wardrobeStyleId={state.deepLife?.equippedWardrobeId}
                      showScarsOnPortrait={state.deepLife?.showScarsOnPortrait}
                      size="2xl"
                      className="border-0"
                      dataTestId="inspector-character-avatar"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-center gap-2.5">
                    <FactionCrestSvg factionId={state.factionId} factionName={faction?.name ?? state.factionId} size={30} />
                    <RankInsigniaPlaqueSvg
                      rankTier={Math.max(state.highestRankTier ?? 1, job?.rankTier ?? 1)}
                      factionId={job?.faction ?? state.factionId}
                      jobCategory={job?.rankLabel}
                      department={job?.title}
                      forceRequired={Boolean(job?.requirements?.force_sensitivity)}
                    />
                  </div>
                  <p className="text-sm font-medium text-[#E6EDF5]">
                    {state.speciesName} · {getGenderLabel(state.gender)} · Age {state.age} · {formatGalacticYear(state.currentYear)}
                  </p>
                  <p className="text-xs text-[#9FB0C3]">
                    {faction?.name ?? state.factionId} · {era?.name ?? state.eraId}
                  </p>
                  <p className="font-mono-tabular text-xs" style={{ color: atmosphere.accentHex }}>
                    {currentPlanet?.name ?? state.homeworld} · {atmosphere.biomeName}
                  </p>
                </div>
              </div>

              {/* Clean structured dossier rows */}
              <div className="rounded-xl border border-white/[0.08] bg-[#080D15]/80 p-3.5 space-y-2 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#8A9BB0]">Current Station</span>
                  <span className="text-right font-medium text-white">
                    {state.prison
                      ? `Incarcerated (${state.prison.facilityName})`
                      : job
                        ? `${job.title} (${job.rankLabel})`
                        : state.retirement
                          ? `Retired ${state.retirement.formerJobTitle}`
                          : state.age < ADULT_AGE
                            ? 'Youth Dependent'
                            : 'Independent Citizen'}
                  </span>
                </div>
                {state.originName && (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[#8A9BB0]">Origin</span>
                    <span className="text-right font-medium text-[#7DD3FC]">{state.originName}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#8A9BB0]">Innate Aptitude</span>
                  <span className="text-right font-medium text-[#E6EDF5]">{statProfile.archetypeName}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#8A9BB0]">Force Sensitivity</span>
                  <span className="text-right font-mono-tabular text-[#56CCF2]">
                    {state.forceSensitive
                      ? `${getForceAlignmentLabel(state.forceAlignment)} (Lvl ${state.forceLevel})`
                      : 'Non-Sensitive'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[#8A9BB0]">Standing &amp; Honors</span>
                  <span className="text-right font-mono-tabular text-[#F4D18C]">
                    Tier {Math.max(state.highestRankTier ?? 1, job?.rankTier ?? 1)} · {state.unlockedMilestoneIds.length} Milestones · {(state.unlockedRibbonIds ?? []).length} Ribbons
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPortraitModalOpen(false)}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white hover:border-[#E0A43E] hover:text-[#F4D18C] transition-colors"
              >
                Return to Datapad
              </button>
            </div>
          </div>
        </div>,
            document.body
          )
        : null}
    </section>
  );
});

