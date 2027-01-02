import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Coins,
  Crown,
  HeartPulse,
  Shield,
  Users,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  MilitarySpecializationId,
  RegimeDecreeId,
} from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import {
  ensureJobColleagues,
  ensureLivingOverhaulState,
  enrollNightUniversity,
  executeRegimeDecree,
  getRegimeDecreeOverview,
  interactWithColleague,
  OVERHAUL_CATALOG,
  performMilitaryLifeAction,
  renegotiateCareerContract,
  selectMilitarySpecialization,
  type ColleagueActionDef,
} from '../engine/livingGalaxyOverhaul';
import {useGameState} from '../context/GameStateContext';
import { playDatapadTone } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

interface CareerOverhaulProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitExpansionState?: ExpansionCommitFn;
}

export const CareerLifeDeskCard: React.FC<CareerOverhaulProps> = ({
  state,
  catalog,
  onCommitExpansionState,
}) => {
  const preparedState = useMemo(
    () => (state.currentJobId ? ensureJobColleagues(state, catalog) : state),
    [state, catalog]
  );
  const ovh = useMemo(() => ensureLivingOverhaulState(preparedState), [preparedState]);

  if (!onCommitExpansionState || state.age < 16) return null;

  const activeJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ?? null
    : null;
  const askedRaiseThisYear = ovh.lastRaiseRequestYear === state.currentYear;

  const handleRenegotiate = () => {
    const res = renegotiateCareerContract(preparedState, catalog);
    playDatapadTone(res.granted ? 'victory' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  const handleColleagueAction = (colId: string, actionId: ColleagueActionDef['id']) => {
    const res = interactWithColleague(preparedState, colId, actionId, catalog);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  const handleEnrollNight = (programId: string) => {
    const res = enrollNightUniversity(preparedState, programId);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  return (
    <div className="space-y-3" data-testid="career-life-overhaul-desk">
      {/* 1. Salary Renegotiation + Active Job Stipend Multiplier */}
      {activeJob && (
        <CollapsibleSection
          sectionKey="overhaul_career_contract"
          defaultOpen
          compact
          title="Contract & Stipend Renegotiation"
          meta={`+${ovh.careerRaisePct}% Raise · +${ovh.nightDegreeSalaryBonusPct}% Edu`}
          metaAccentClass="text-[#86EFAC]"
          icon={<Coins className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />}
          borderClass="border-[#243449]"
          bgClass="bg-[#0F1724]"
        >
          <div className="p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Negotiated Raise: <strong className="text-[#86EFAC]">+{ovh.careerRaisePct}%</strong> · Night Degrees:{' '}
              <strong className="text-[#7DD3FC]">+{ovh.nightDegreeSalaryBonusPct}%</strong>
            </div>
            <button
              type="button"
              data-testid="renegotiate-salary-btn"
              disabled={!state.alive || askedRaiseThisYear || ovh.careerRaisePct >= 45}
              onClick={handleRenegotiate}
              className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap"
            >
              {ovh.careerRaisePct >= 45
                ? 'Max Raise (+45%)'
                : askedRaiseThisYear
                  ? 'Negotiated This Year'
                  : 'Request Raise'}
            </button>
          </div>
        </CollapsibleSection>
      )}

      {/* 2. Colleagues & Squadmates Roster */}
      {activeJob && ovh.colleagues.length > 0 && (
        <CollapsibleSection
          sectionKey="overhaul_career_colleagues"
          defaultOpen
          compact
          testId="work-colleagues-roster"
          title={`Colleagues & Squadmates (${activeJob.title})`}
          meta="1 action / peer / yr"
          metaAccentClass="text-[#94A3B8]"
          icon={<Users className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />}
          borderClass="border-[#1E2E42]"
          bgClass="bg-[#0D1522]"
        >
          <div className="p-3.5 space-y-2">
            {ovh.colleagues.map((col) => {
              const interacted = col.lastInteractedYear === state.currentYear;
              return (
                <div
                  key={col.id}
                  className="rounded-lg border border-[#1C2838] bg-[#101824] p-2.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-white">{col.name}</span>
                      <span className="text-[#94A3B8] ml-1.5">
                        · {col.roleTitle} · {col.personality}
                      </span>
                      {col.isRival && (
                        <span className="text-[#FCA5A5] font-semibold ml-1.5">· Rival</span>
                      )}
                    </div>
                    <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      Bond {col.affinity}%
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {OVERHAUL_CATALOG.colleagueActions.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        disabled={interacted || !state.alive || state.credits < act.costCredits}
                        onClick={() => handleColleagueAction(col.id, act.id)}
                        className="min-h-[40px] px-2.5 rounded-lg border border-[#26384E] bg-[#0C131F] text-[11px] font-semibold text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white disabled:opacity-40"
                      >
                        {act.label}
                        {act.costCredits > 0 ? ` (${act.costCredits} cr)` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}

      {/* 3. Simultaneous Night Holo-University (Study Without Quitting Job!) */}
      <CollapsibleSection
        sectionKey="overhaul_career_night_uni"
        defaultOpen
        compact
        testId="night-university-panel"
        title="Night Holo-University"
        subtitle="Keep your full-time job while earning lifetime salary boosts"
        meta={
          ovh.completedNightDegrees.length > 0
            ? `${ovh.completedNightDegrees.length} Degree${ovh.completedNightDegrees.length === 1 ? '' : 's'} (+${ovh.nightDegreeSalaryBonusPct}%)`
            : ovh.activeNightUniversity
              ? `Yr ${ovh.activeNightUniversity.yearsCompleted}/${ovh.activeNightUniversity.yearsRequired}`
              : undefined
        }
        metaAccentClass="text-[#86EFAC]"
        icon={<BookOpen className="w-4 h-4 text-[#7DD3FC] shrink-0" aria-hidden="true" />}
        borderClass="border-[#1E2E42]"
        bgClass="bg-[#0D1522]"
      >
        <div className="p-3.5">
          {ovh.activeNightUniversity ? (
            <div className="rounded-lg border border-[#2B4360] bg-[#102032] p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span>{ovh.activeNightUniversity.programName}</span>
                <span className="font-mono-tabular text-[#7DD3FC]">
                  Year {ovh.activeNightUniversity.yearsCompleted}/{ovh.activeNightUniversity.yearsRequired}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#09121D] overflow-hidden">
                <div
                  className="h-full bg-[#38BDF8]"
                  style={{
                    width: `${Math.round(
                      (ovh.activeNightUniversity.yearsCompleted /
                        Math.max(1, ovh.activeNightUniversity.yearsRequired)) *
                        100
                    )}%`,
                  }}
                />
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Advancing automatically each year alongside your active career (+{ovh.activeNightUniversity.salaryBonusPct}% lifetime pay upon graduation).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {OVERHAUL_CATALOG.nightUniversityPrograms.map((prog) => {
                const done = ovh.completedNightDegrees.includes(prog.id);
                const canEnroll = !done && state.credits >= prog.tuitionCost && state.alive && !state.prison;
                return (
                  <button
                    key={prog.id}
                    type="button"
                    data-testid={`night-uni-btn-${prog.id}`}
                    disabled={!canEnroll}
                    onClick={() => handleEnrollNight(prog.id)}
                    className="min-h-[58px] p-2.5 rounded-lg border border-[#233246] bg-[#101824] text-left hover:border-[#38BDF8] disabled:opacity-45"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                      <span className="truncate">{prog.name}</span>
                      <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                        {done ? 'Earned' : `${prog.tuitionCost.toLocaleString()} cr`}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">
                      {prog.yearsRequired} yrs · +{prog.salaryBonusPct}% Salary ·{' '}
                      {Object.entries(prog.statRewards)
                        .map(([k, v]) => `+${v} ${k.slice(0, 3).toUpperCase()}`)
                        .join(' · ')}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </CollapsibleSection>
    </div>
  );
};

export const MilitaryAndRegimeOverhaulCard: React.FC<CareerOverhaulProps> = ({
  state,
  catalog,
  onCommitExpansionState,
}) => {
  const ovh = useMemo(() => ensureLivingOverhaulState(state), [state]);
  const {latestStateRef}=useGameState();
  const [decreeFeedback,setDecreeFeedback]=useState('');
  const route=state.timeline?.id??state.id;
  useEffect(()=>setDecreeFeedback(''),[state.id,route,state.currentYear,state.currentJobId]);
  const regime=useMemo(()=>getRegimeDecreeOverview(state,catalog),[state,catalog]);
  if (!onCommitExpansionState || state.age < 16) return null;

  const activeJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ?? null
    : null;
  const currentTier = regime.office.rankTier;
  const showRegime=regime.office.eligible||(activeJob?.rankTier??0)>=12||(state.highestRankTier??0)>=12;
  const therapyDone = ovh.lastCombatTherapyYear === state.currentYear;

  const handleSelectSpec = (specId: MilitarySpecializationId) => {
    const res = selectMilitarySpecialization(state, specId);
    playDatapadTone('confirm');
    onCommitExpansionState(res.state, res.message);
  };

  const handleMilAction = (actionId: 'combat_therapy' | 'go_awol') => {
    const res = performMilitaryLifeAction(state, actionId);
    playDatapadTone(actionId === 'combat_therapy' ? 'confirm' : 'alert');
    onCommitExpansionState(res.state, res.message);
  };

  const handleRegimeDecree = (decreeId: RegimeDecreeId) => {
    const latest=latestStateRef.current;
    if(!latest||latest!==state){setDecreeFeedback('The office or decision changed; review the current terms.');return;}
    const terms=regime.choices.find(q=>q.decree.id===decreeId);
    const res = executeRegimeDecree(latest, decreeId, catalog, Math.random, terms?.signature);
    setDecreeFeedback(res.message);
    playDatapadTone(res.ok ? 'confirm' : 'alert');
    if(res.ok)onCommitExpansionState(res.state, res.message);
  };

  return (
    <div className="space-y-3" data-testid="military-and-regime-overhaul">
      {/* Military 2.0: Specializations, Combat Therapy & AWOL */}
      <CollapsibleSection
        sectionKey="overhaul_military_specialization"
        defaultOpen
        compact
        title="Military 2.0 — Combat Specialization & Recovery"
        meta={
          ovh.militarySpecializationId
            ? OVERHAUL_CATALOG.militarySpecializations.find((s) => s.id === ovh.militarySpecializationId)?.name
            : undefined
        }
        metaAccentClass="text-[#86EFAC]"
        icon={<Shield className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />}
        borderClass="border-[#243449]"
        bgClass="bg-[#0F1724]"
      >
        <div className="p-3.5 space-y-2.5">
          {ovh.militarySpecializationId && (
            <div className="font-mono-tabular text-[11px] text-[#86EFAC] inline-flex items-center gap-1">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              Active: {OVERHAUL_CATALOG.militarySpecializations.find((s) => s.id === ovh.militarySpecializationId)?.name}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {OVERHAUL_CATALOG.militarySpecializations.map((spec) => {
              const selected = ovh.militarySpecializationId === spec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  data-testid={`mil-spec-btn-${spec.id}`}
                  onClick={() => handleSelectSpec(spec.id)}
                  className={`min-h-[54px] p-2.5 rounded-lg border text-left transition-colors ${
                    selected
                      ? 'border-[#38BDF8] bg-[#10253A] text-white'
                      : 'border-[#223145] bg-[#101824] text-[#CBD5E1] hover:border-[#38BDF8]'
                  }`}
                >
                  <div className="text-xs font-semibold">{spec.name}</div>
                  <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">{spec.summary}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              data-testid="combat-therapy-btn"
              disabled={therapyDone || !state.alive}
              onClick={() => handleMilAction('combat_therapy')}
              className="min-h-[44px] px-3.5 rounded-lg border border-[#2B5A48] bg-[#0D221B] text-xs font-semibold text-[#86EFAC] inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {therapyDone
                  ? 'Therapy Completed'
                  : `Combat Trauma Therapy (${ovh.militarySpecializationId === 'combat_medic' ? 200 : 650} cr)`}
              </span>
            </button>

            {activeJob && (
              <button
                type="button"
                data-testid="go-awol-btn"
                disabled={!state.alive}
                onClick={() => handleMilAction('go_awol')}
                className="min-h-[44px] px-3.5 rounded-lg border border-[#5F292E] bg-[#1F1014] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Go AWOL (Desert Post)</span>
              </button>
            )}
          </div>
        </div>
      </CollapsibleSection>

      {/* Politics 2.0: Authoritarian Statecraft & Regime Decrees (Tier 12+) */}
      {showRegime && (
        <CollapsibleSection
          sectionKey="overhaul_politics_regime"
          defaultOpen
          compact
          testId="politics-regime-panel"
          title={regime.office.eligible?`Executive regime statecraft · Current Tier ${currentTier}`:'Executive regime statecraft · Unavailable'}
          meta={`${ovh.regimeTitle} · Coup ${ovh.regimeCoupRisk}%`}
          metaAccentClass={ovh.regimeCoupRisk >= 50 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'}
          icon={<Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />}
          borderClass="border-[#5A421C]"
          bgClass="bg-[#17120A]"
        >
          <div className="p-3.5 space-y-2.5">
            <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
              Decrees use 1 AP and actual public appropriations. Household savings are not used or credited. Regime: <strong className="text-[#E0A43E]">{ovh.regimeTitle}</strong> · Authority{' '}
              <strong>{ovh.regimeAuthority}</strong> · Coup Risk{' '}
              <strong className={ovh.regimeCoupRisk >= 50 ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'}>
                {ovh.regimeCoupRisk}%
              </strong>
            </div>

            {regime.office.reason&&<p role="status" data-testid="regime-office-lock" className="text-xs text-[#F4D18C]">{regime.office.reason}</p>}
            {decreeFeedback&&<p role="status" data-testid="regime-decree-feedback" className="text-xs text-[#CBD5E1]">{decreeFeedback}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {regime.choices.map(({decree:dec,eligible:canEnact,reason}) => {
                return (
                  <button
                    key={dec.id}
                    type="button"
                    data-testid={`regime-decree-${dec.id}`}
                    disabled={!canEnact}
                    onClick={() => handleRegimeDecree(dec.id)}
                    className="min-h-[58px] p-2.5 rounded-lg border border-[#3F3017] bg-[#100D08] text-left hover:border-[#E0A43E] disabled:opacity-40"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                      <span className="min-w-0 break-words text-left">{dec.title}</span>
                      <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">
                        {canEnact?`${dec.costCredits.toLocaleString()} cr public · 1 AP`:'Unavailable'}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#CBD5E1] mt-0.5">{dec.summary}</div>{reason&&regime.office.eligible&&<p className="mt-1 text-[11px] text-[#F4D18C] whitespace-normal break-words">{reason}</p>}
                  </button>
                );
              })}
            </div>
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
};
