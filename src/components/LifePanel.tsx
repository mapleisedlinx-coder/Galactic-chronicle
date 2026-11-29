import React, { useState } from 'react';
import { ArrowRight, Baby, Gamepad2, Heart, Lock, Rocket, ShieldAlert, Skull, Sparkles, UserPlus } from 'lucide-react';
import type {
  CharacterState,
  CrimeSidegig,
  ForceAlignmentTag,
  FunMinigameDef,
  GameCatalog,
} from '../engine/types';
import {
  ADOPTION_COST,
  ADULT_AGE,
  calculateChildInheritance,
  canCourtRelationship,
  checkActivityEligibility,
  checkAssetEligibility,
  checkCrimeEligibility,
  checkForcePowerEligibility,
  checkFunMinigameEligibility,
  checkStarshipEligibility,
  getAvailableStarshipsForEra,
  getCurrentPlanet,
  getFactionById,
  getPlayableChildren,
  getVisibleActivitiesForCharacter,
  isChildRelationship,
  MAX_CHILDREN,
  MIN_PARENT_AGE,
} from '../engine/engine';
import { QuickTravelPanel } from './QuickTravelPanel';
import { ExpansionPanels, type ExpansionCommitFn } from './ExpansionPanels';

interface LifePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onPerformActivity: (activityId: string) => void;
  onBondRelationship: (relationshipId: string) => void;
  onCourtCompanion: (relationshipId: string) => void;
  onHaveChild: (partnerId: string) => void;
  onAdoptFoundling: () => void;
  onContinueAsChild: (childId: string) => void;
  onPurchaseAsset: (assetId: string) => void;
  onTravelPlanet: (planetId: string) => void;
  onPurchaseStarship: (shipId: string) => void;
  onTrainForcePower: (powerId: string) => void;
  onLaunchFunMinigame: (mg: FunMinigameDef) => void;
  onCommitCrimeQuick: (crimeId: string) => void;
  onLaunchCrimeMinigame: (crime: CrimeSidegig) => void;
  onServePrisonLabor: () => void;
  onAttemptEscape: (method: 'bribe' | 'riot') => void;
  onLaunchEscapeSlice: () => void;
  onCommitExpansionState?: ExpansionCommitFn;
}

export const LifePanel: React.FC<LifePanelProps> = ({
  state,
  catalog,
  onPerformActivity,
  onBondRelationship,
  onCourtCompanion,
  onHaveChild,
  onAdoptFoundling,
  onContinueAsChild,
  onPurchaseAsset,
  onTravelPlanet,
  onPurchaseStarship,
  onTrainForcePower,
  onLaunchFunMinigame,
  onCommitCrimeQuick,
  onLaunchCrimeMinigame,
  onServePrisonLabor,
  onAttemptEscape,
  onLaunchEscapeSlice,
  onCommitExpansionState,
}) => {
  const [crimeTierFilter, setCrimeTierFilter] = useState<'all' | 'petty' | 'mid' | 'major' | 'legendary'>('all');
  const [shopCatFilter, setShopCatFilter] = useState<'all' | 'housing' | 'vehicle' | 'starship' | 'droid' | 'cybernetic' | 'collectible'>('all');
  const [forceFilter, setForceFilter] = useState<'all' | ForceAlignmentTag>('all');
  const [confirmSwitchChildId, setConfirmSwitchChildId] = useState<string | null>(null);

  const visibleActivities = getVisibleActivitiesForCharacter(state, catalog);
  const children = getPlayableChildren(state);
  const liveInheritance = calculateChildInheritance(state, false);
  const actionsLocked =
    !state.alive ||
    Boolean(state.prison) ||
    state.actionsRemaining <= 0 ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId);
  const canAdopt =
    !actionsLocked &&
    state.age >= MIN_PARENT_AGE &&
    state.credits >= ADOPTION_COST &&
    children.length < MAX_CHILDREN;
  const isYouth = state.age < ADULT_AGE;
  const visibleFunMinigames = catalog.minigames.funMinigames.filter(
    (m) => !m.requiresForceSensitive || state.forceSensitive
  );
  const prisonActionDisabled =
    !state.alive || state.actionsRemaining <= 0 || Boolean(state.pendingTransitionId);

  const currentPlanet = getCurrentPlanet(state, catalog);
  const eraStarships = getAvailableStarshipsForEra(catalog, state.eraId);
  const filteredForcePowers = (catalog.forcePowers ?? []).filter((p) =>
    forceFilter === 'all' ? true : p.alignment === forceFilter
  );

  const handleScrollToShipyard = () => {
    const el = document.getElementById('era-shipyard');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Galactic Prison / Detention Lockdown Panel */}
      {state.prison && (
        <section
          data-testid="prison-panel"
          className="rounded-2xl border-2 border-[#A8383B] bg-gradient-to-b from-[#241015] to-[#130D12] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#4D2226] pb-3">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#FF7A7A]">
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                Incarcerated · Security Rating {state.prison.securityLevel}/100
              </div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                {state.prison.facilityName}
              </h2>
            </div>
            <span className="font-mono-tabular text-sm font-bold text-[#F4D18C]">
              {state.prison.yearsRemaining} yr{state.prison.yearsRemaining === 1 ? '' : 's'} left
            </span>
          </div>

          <p className="text-xs sm:text-sm text-[#D8C5C7] leading-relaxed">
            Convicted for <strong>{state.prison.crimeReason}</strong>. Serve out your sentence, earn
            good-behavior credit through detention labor, or risk everything to break out.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={prisonActionDisabled}
              onClick={onServePrisonLabor}
              className="min-h-[50px] rounded-xl border border-[#3B4B62] bg-[#16202C] px-4 py-2.5 text-left hover:border-[#4EBA87] disabled:opacity-45"
            >
              <div className="text-xs font-bold text-white">Work Prison Shift (-1 Year)</div>
              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                Safe · +2 Combat/Intellect · Earns parole credit
              </div>
            </button>

            <button
              type="button"
              disabled={prisonActionDisabled}
              onClick={onLaunchEscapeSlice}
              className="min-h-[50px] rounded-xl border border-[#4EA8DE]/60 bg-[#122232] px-4 py-2.5 text-left hover:border-[#4EA8DE] disabled:opacity-45"
            >
              <div className="text-xs font-bold text-[#93D5FF]">
                Escape: Slice Cell Security Grid (Minigame)
              </div>
              <div className="font-mono-tabular text-[11px] text-[#B8D4E8]">
                Win cipher sequence for 92% breakout odds
              </div>
            </button>

            <button
              type="button"
              disabled={prisonActionDisabled || state.credits < 1500}
              onClick={() => onAttemptEscape('bribe')}
              className="min-h-[50px] rounded-xl border border-[#E0A43E]/50 bg-[#231B11] px-4 py-2.5 text-left hover:border-[#E0A43E] disabled:opacity-45"
            >
              <div className="text-xs font-bold text-[#F4D18C]">
                Escape: Bribe Detention Officer (1,500 cr)
              </div>
              <div className="font-mono-tabular text-[11px] text-[#C9B38F]">
                Charisma check · Low fatality risk
              </div>
            </button>

            <button
              type="button"
              disabled={prisonActionDisabled}
              onClick={() => onAttemptEscape('riot')}
              className="min-h-[50px] rounded-xl border border-[#B23B3B] bg-[#2B1215] px-4 py-2.5 text-left hover:border-[#FF6B6B] disabled:opacity-45"
            >
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF9B9B]">
                <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Escape: Spark Cellblock Riot ("One Way Out!")
              </div>
              <div className="font-mono-tabular text-[11px] text-[#D8A5A5]">
                Combat check · High risk of lethal guard fire
              </div>
            </button>
          </div>
        </section>
      )}

      {/* Visual Quick-Travel Astrogation Holomap & Fleet Reachability */}
      <QuickTravelPanel
        state={state}
        catalog={catalog}
        onTravelPlanet={onTravelPlanet}
        onScrollToShipyard={eraStarships.length > 0 ? handleScrollToShipyard : undefined}
      />

      {onCommitExpansionState && (
        <ExpansionPanels
          state={state}
          catalog={catalog}
          onCommit={onCommitExpansionState}
        />
      )}

      {/* Interactive Holo-Minigames (For Fun & Bonus Credits) */}
      <section className="rounded-2xl border border-[#253142] bg-[#111720] overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 sm:px-5 py-4 border-b border-[#1E2937]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white inline-flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              Recreation & Holo-Minigames
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Play interactive cantina games, swoop runs, Dejarik matches, and Force calibration for fun & rewards
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] whitespace-nowrap">
            {state.actionsRemaining}/{state.maxActionsPerYear} actions
          </span>
        </div>

        <div className="divide-y divide-[#1E2937]">
          {visibleFunMinigames.map((mg) => {
            const check = checkFunMinigameEligibility(state, mg);
            const ageLocked = state.age < mg.minAge;
            return (
              <div
                key={mg.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold text-white">{mg.name}</span>
                    <span className="font-mono-tabular text-xs text-[#94A3B8]">
                      {mg.cost > 0 ? `Buy-in ${mg.cost} cr` : 'Free'}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      {mg.rewardCredits > 0 ? `Win +${mg.rewardCredits} cr` : 'Stat & Force Mastery'}
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                      }`}
                    >
                      Age {mg.minAge}+
                    </span>
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{mg.description}</p>
                </div>

                <button
                  type="button"
                  disabled={!check.eligible}
                  onClick={() => onLaunchFunMinigame(mg)}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                    ageLocked
                      ? 'bg-[#141C26] border border-[#253142] text-[#8FA0B5] cursor-not-allowed'
                      : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
                >
                  {ageLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Age {mg.minAge}+</span>
                    </>
                  ) : (
                    'Play Minigame'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Underworld Crime Sidegigs */}
      <section className="rounded-2xl border border-[#3B262B] bg-[#141218] overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 sm:px-5 py-4 border-b border-[#2C1E22]">
          <div>
            <h3 className="font-display text-xl font-bold tracking-wide text-[#F4D18C]">
              Underworld Sidegigs (Crime)
            </h3>
            <p className="text-xs text-[#B59EA2] mt-0.5">
              Earn illegal credits on the side—fail and risk lethal blaster fire or sentencing to your era&apos;s galactic prison
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[#D68989]">
            Record: {state.criminalRecord}
          </span>
        </div>

        <div className="divide-y divide-[#241A1D]">
          <div className="flex flex-wrap gap-1.5 px-4 sm:px-5 py-3 bg-[#100D12]">
            {(['all', 'petty', 'mid', 'major', 'legendary'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setCrimeTierFilter(tier)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular uppercase ${
                  crimeTierFilter === tier
                    ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                    : 'bg-[#0D131B] border border-[#3B262B] text-[#D68989]'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
          {catalog.crimes
            .filter((crime) => crimeTierFilter === 'all' || (crime.tier ?? 'mid') === crimeTierFilter)
            .map((crime) => {
            const check = checkCrimeEligibility(state, crime);
            const ageLocked = state.age < crime.minAge;
            return (
              <div
                key={crime.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold text-white">{crime.name}</span>
                    <span className="font-mono-tabular text-xs text-[#E0A43E]">
                      {crime.payoutMin.toLocaleString()}–{crime.payoutMax.toLocaleString()} cr
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        ageLocked ? 'text-[#D68989]' : 'text-[#8FA0B5]'
                      }`}
                    >
                      Age {crime.minAge}+
                    </span>
                  </div>
                  <p className="text-xs text-[#B2A8AD] leading-relaxed">{crime.description}</p>
                  <div className="font-mono-tabular text-[11px] text-[#9E8B90]">
                    Check: {crime.stat[0].toUpperCase() + crime.stat.slice(1)} {crime.threshold}+ ·
                    Sentence {crime.sentenceYears} yr{crime.sentenceYears === 1 ? '' : 's'} ·
                    Lethality {Math.round(crime.deathChanceOnFail * 100)}%
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ageLocked ? (
                    <span className="min-h-[44px] px-3 rounded-lg bg-[#1A1519] border border-[#302227] text-xs font-medium text-[#9A8489] inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Age {crime.minAge}+
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={!check.eligible}
                        onClick={() => onLaunchCrimeMinigame(crime)}
                        className="min-h-[44px] px-3.5 rounded-lg bg-[#8E2B2F] text-xs font-semibold text-white hover:bg-[#AA3439] disabled:opacity-40 whitespace-nowrap"
                      >
                        Heist Game
                      </button>
                      <button
                        type="button"
                        disabled={!check.eligible}
                        onClick={() => onCommitCrimeQuick(crime.id)}
                        className="min-h-[44px] px-3 rounded-lg border border-[#4A2B30] bg-[#1F1518] text-xs font-medium text-[#E5B8BC] hover:border-[#D65A5A] disabled:opacity-40 whitespace-nowrap"
                      >
                        Quick Run
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Annual Activities with Age-Appropriate Barriers */}
      <section className="rounded-2xl border border-[#253142] bg-[#111720] overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 sm:px-5 py-4 border-b border-[#1E2937]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              {isYouth ? 'Childhood & Youth Activities' : 'Daily & Annual Life'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {isYouth
                ? 'Age-appropriate activities unlock as you grow through childhood, adolescence, and adulthood'
                : 'Train skills, recover in bacta, meditate on the Force, or earn extra credits between cycles'}
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] whitespace-nowrap">
            {state.actionsRemaining} of {state.maxActionsPerYear} actions left
          </span>
        </div>

        <div className="divide-y divide-[#1E2937]">
          {visibleActivities.map((act) => {
            const check = checkActivityEligibility(state, act);
            const minAge = act.minAge ?? 0;
            const ageLocked = state.age < minAge;
            const canAfford = state.credits >= act.cost;
            const disabled = !check.eligible;

            const effectSummary = Object.entries(act.effects)
              .map(([k, v]) => {
                if (typeof v !== 'number') return null;
                const label =
                  k === 'forceLevel'
                    ? 'Force'
                    : k === 'forceAlignment'
                      ? v > 0
                        ? 'Light'
                        : 'Dark'
                      : k[0].toUpperCase() + k.slice(1);
                return `${v > 0 ? '+' : ''}${v} ${label}`;
              })
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={act.id}
                className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  ageLocked ? 'bg-[#0E141C]/70' : ''
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span
                      className={`text-sm font-semibold ${
                        ageLocked ? 'text-[#94A3B8]' : 'text-white'
                      }`}
                    >
                      {act.name}
                    </span>
                    <span className="font-mono-tabular text-xs text-[#94A3B8]">
                      {act.cost > 0 ? `${act.cost.toLocaleString()} cr` : 'Free'}
                    </span>
                    {minAge > 0 && (
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                        }`}
                      >
                        Age {minAge}+
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{act.description}</p>
                  <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                    {effectSummary}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onPerformActivity(act.id)}
                  aria-label={ageLocked ? `${act.name} unlocks at Age ${minAge}` : `Do ${act.name}`}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                    ageLocked
                      ? 'bg-[#141C26] border border-[#253142] text-[#8FA0B5] cursor-not-allowed'
                      : 'bg-[#192331] border border-[#2C3A4F] text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
                >
                  {ageLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Unlocks Age {minAge}</span>
                    </>
                  ) : act.cost > 0 && !canAfford ? (
                    'Need Credits'
                  ) : (
                    'Do Action'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Family, Children & Companions */}
      <section
        data-testid="family-companions-panel"
        className="rounded-2xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E2937] pb-3.5">
          <div>
            <h3 className="font-display text-xl font-bold tracking-wide text-white">
              Family &amp; Companions ({state.relationships.length})
            </h3>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {children.length > 0
                ? `${children.length} heir${children.length === 1 ? '' : 's'} · Pass the torch anytime or continue as your child when this life ends`
                : 'Court a partner to have a child or adopt a galactic foundling to continue your dynasty.'}
            </p>
          </div>
          <button
            type="button"
            data-testid="adopt-foundling-btn"
            disabled={!canAdopt}
            onClick={onAdoptFoundling}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2E3D52] bg-[#16202C] px-3.5 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
            <span>
              {state.age < MIN_PARENT_AGE
                ? `Adopt (Age ${MIN_PARENT_AGE}+)`
                : children.length >= MAX_CHILDREN
                  ? 'Household Full'
                  : `Adopt Foundling (${ADOPTION_COST.toLocaleString()} cr)`}
            </span>
          </button>
        </div>

        {state.relationships.length === 0 ? (
          <p className="text-sm text-[#94A3B8]">
            {state.age < 8
              ? 'Companionships open at Age 8 when you can visit the local market and promenade.'
              : 'You have no close companions yet. Visit the local promenade or spaceport cantina to meet residents, court a partner, or adopt a foundling above.'}
          </p>
        ) : (
          <div className="divide-y divide-[#1E2937]">
            {state.relationships.map((rel) => {
              const isChild = isChildRelationship(rel);
              const canCourt = canCourtRelationship(state, rel);
              const isPartnerOrSpouse = rel.role === 'Partner' || rel.role === 'Spouse';
              const canHaveChild =
                !actionsLocked &&
                isPartnerOrSpouse &&
                state.age >= MIN_PARENT_AGE &&
                rel.affinity >= 60 &&
                children.length < MAX_CHILDREN;
              const confirmingSwitch = confirmSwitchChildId === rel.id;

              return (
                <div key={rel.id} className="py-3.5 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{rel.name}</div>
                      <div className="font-mono-tabular text-xs text-[#94A3B8]">
                        {rel.role} · {rel.species}
                        {typeof rel.age === 'number' ? ` · Age ${rel.age}` : ''}
                        {' · '}Affinity {rel.affinity}/100
                        {rel.forceSensitive ? (
                          <span className="text-[#4EA8DE]"> · Force-Attuned</span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={actionsLocked}
                        onClick={() => onBondRelationship(rel.id)}
                        className="min-h-[44px] px-3.5 rounded-lg border border-[#2C3A4F] bg-[#161F2B] text-xs font-medium text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                      >
                        Spend Time
                      </button>

                      {canCourt && (
                        <button
                          type="button"
                          disabled={actionsLocked}
                          onClick={() => onCourtCompanion(rel.id)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#3B2E42] bg-[#1D1624] text-xs font-semibold text-[#F0C6E8] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                        >
                          <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Date</span>
                        </button>
                      )}

                      {isPartnerOrSpouse && state.age >= MIN_PARENT_AGE && (
                        <button
                          type="button"
                          data-testid={`have-child-btn-${rel.id}`}
                          disabled={!canHaveChild}
                          onClick={() => onHaveChild(rel.id)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[#2D4539] bg-[#13221C] text-xs font-semibold text-[#7CE0B0] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                        >
                          <Baby className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Have Child</span>
                        </button>
                      )}

                      {isChild && !confirmingSwitch && (
                        <button
                          type="button"
                          data-testid={`play-child-life-${rel.id}`}
                          disabled={
                            Boolean(state.pendingEventId) ||
                            Boolean(state.pendingTransitionId) ||
                            Boolean(state.pendingCareerMilestoneId)
                          }
                          onClick={() => setConfirmSwitchChildId(rel.id)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap"
                        >
                          <span>Play as Child</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isChild && confirmingSwitch && (
                    <div
                      data-testid={`confirm-switch-panel-${rel.id}`}
                      className="rounded-xl border border-[#E0A43E]/45 bg-[#171E28] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <p className="text-xs text-[#D5E0EC] leading-relaxed">
                        Pass the datapad to <strong className="text-white">{rel.name}</strong> (Age{' '}
                        {rel.age ?? 0}) now with a{' '}
                        <span className="font-mono-tabular text-[#E0A43E]">
                          {liveInheritance.creditsShare.toLocaleString()} cr
                        </span>{' '}
                        family endowment? You will keep {state.name} as a living Parent.
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmSwitchChildId(null)}
                          className="min-h-[40px] px-3 rounded-lg border border-[#2C3A4F] bg-[#111720] text-xs font-medium text-[#CBD5E1] hover:text-white whitespace-nowrap"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          data-testid={`confirm-play-child-${rel.id}`}
                          onClick={() => {
                            setConfirmSwitchChildId(null);
                            onContinueAsChild(rel.id);
                          }}
                          className="min-h-[40px] px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap"
                        >
                          Confirm Switch
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Force Powers Grimoire (Force-Sensitive Characters Only) */}
      {state.forceSensitive && catalog.forcePowers.length > 0 && (
        <section
          data-testid="force-powers-panel"
          className="rounded-2xl border border-[#26384E] bg-[#0F1724] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-4 border-b border-[#1E2D40] space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-bold tracking-wide text-white inline-flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                  Force Powers Grimoire ({(state.learnedForcePowerIds ?? []).length}/{catalog.forcePowers.length})
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Train Light, Neutral, or Dark powers for permanent passive bonuses
                  {currentPlanet?.force_nexus ? ` · ${currentPlanet.name} Force Nexus halves training risk!` : ''}
                </p>
              </div>
              <span className="font-mono-tabular text-xs text-[#4EA8DE]">
                Force {state.forceLevel}/100
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#0B111A] p-1 border border-[#1E2D40]">
              {(['all', 'light', 'neutral', 'dark'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setForceFilter(tab)}
                  className={`flex-1 min-h-[38px] rounded-md text-xs font-semibold capitalize transition-colors ${
                    forceFilter === tab
                      ? 'bg-[#213247] text-white'
                      : 'text-[#8FA0B5] hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#1B2838]">
            {filteredForcePowers.map((power) => {
              const learned = (state.learnedForcePowerIds ?? []).includes(power.id);
              const check = checkForcePowerEligibility(state, power);
              const effRisk = currentPlanet?.force_nexus
                ? Math.max(2, Math.round(power.training_risk * 0.5))
                : power.training_risk;
              const alignColor =
                power.alignment === 'light'
                  ? 'text-[#4EA8DE]'
                  : power.alignment === 'dark'
                    ? 'text-[#E06C6C]'
                    : 'text-[#E0A43E]';

              return (
                <div
                  key={power.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-white">{power.name}</span>
                      <span className={`font-mono-tabular text-xs font-semibold uppercase ${alignColor}`}>
                        T{power.tier} {power.alignment}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        Force {power.min_force_stat}+ · Risk {effRisk}%
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C6] leading-relaxed">{power.description}</p>
                    <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      Passive: {power.passive_bonus.summary}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={learned || !check.eligible}
                    onClick={() => onTrainForcePower(power.id)}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      learned
                        ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                        : check.eligible
                          ? 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#71BDF0]'
                          : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {learned ? 'Mastered' : check.eligible ? 'Train Power' : check.reasons[0]}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Era Shipyard & Personal Starships */}
      {eraStarships.length > 0 && (
        <section
          id="era-shipyard"
          data-testid="starships-panel"
          className="rounded-2xl border border-[#253142] bg-[#111720] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-4 border-b border-[#1E2937] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-bold tracking-wide text-white inline-flex items-center gap-2">
                <Rocket className="w-5 h-5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                Era Shipyard &amp; Starships ({(state.ownedStarshipIds ?? []).length} Owned)
              </h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Hyperdrive ships cut planetary travel fares to 150 cr; cargo hulls earn passive freight income; combat hulls improve duty survival
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#1E2937]">
            {eraStarships.map((ship) => {
              const owned = (state.ownedStarshipIds ?? []).includes(ship.id);
              const check = checkStarshipEligibility(state, ship, catalog);
              const restrictedFac = ship.faction_restriction
                ? getFactionById(catalog, ship.faction_restriction)
                : undefined;

              return (
                <div
                  key={ship.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-white">{ship.name}</span>
                      <span className="font-mono-tabular text-xs text-[#E0A43E]">
                        {ship.price.toLocaleString()} cr
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {ship.class}
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C6] leading-relaxed">{ship.description}</p>
                    <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                      {ship.hyperdrive_rating !== null
                        ? `Class ${ship.hyperdrive_rating} Hyperdrive`
                        : 'No Hyperdrive'}{' '}
                      · Cargo {ship.cargo_capacity}t · Combat {ship.combat_rating}/100 · Upkeep{' '}
                      {ship.annual_upkeep.toLocaleString()} cr/yr
                      {restrictedFac ? ` · ${restrictedFac.shortName} Only` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={owned || !check.eligible}
                    onClick={() => onPurchaseStarship(ship.id)}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      owned
                        ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                        : check.eligible
                          ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {owned ? 'In Hangar' : check.eligible ? 'Buy Ship' : check.reasons[0]}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Housing, Vehicles & Starships with Age Barriers */}
      <section className="rounded-2xl border border-[#253142] bg-[#111720] overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#1E2937]">
          <h3 className="font-display text-xl font-bold tracking-wide text-white">
            Quarters &amp; Local Properties
          </h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Upgrade your planetary living standard for annual morale bonuses once of age
          </p>
        </div>

        <div className="divide-y divide-[#1E2937]">
          <div className="col-span-full flex flex-wrap gap-1.5 px-4 sm:px-5 py-3 bg-[#0E131B]">
            {(['all', 'housing', 'vehicle', 'starship', 'droid', 'cybernetic', 'collectible'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setShopCatFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular uppercase ${
                  shopCatFilter === cat
                    ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                    : 'bg-[#0D131B] border border-[#253142] text-[#94A3B8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          {catalog.life.assets
            .filter((asset) => shopCatFilter === 'all' || asset.type === shopCatFilter)
            .map((asset) => {
            const owned = state.ownedAssetIds.includes(asset.id);
            const check = checkAssetEligibility(state, asset);
            const minAge = asset.minAge ?? 0;
            const ageLocked = !owned && state.age < minAge;
            const canBuy = !owned && check.eligible;

            return (
              <div
                key={asset.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold text-white">{asset.name}</span>
                    <span className="font-mono-tabular text-xs text-[#E0A43E]">
                      {asset.price === 0 ? 'Starter' : `${asset.price.toLocaleString()} cr`}
                    </span>
                    {minAge > 0 && (
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                        }`}
                      >
                        Age {minAge}+
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{asset.description}</p>
                  <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                    Upkeep {asset.annualUpkeep.toLocaleString()} cr/yr · +{asset.annualMoraleBonus} Morale/yr
                    {asset.annualIncomeBonus ? ` · +${asset.annualIncomeBonus.toLocaleString()} cr freight income/yr` : ''}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onPurchaseAsset(asset.id)}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                    owned
                      ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                      : canBuy
                        ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                        : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  {owned ? (
                    'Owned'
                  ) : ageLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Age {minAge}+ Required</span>
                    </>
                  ) : state.credits < asset.price ? (
                    'Need Credits'
                  ) : (
                    'Purchase'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
