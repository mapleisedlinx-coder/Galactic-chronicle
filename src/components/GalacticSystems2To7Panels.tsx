import React, { useMemo, useState } from 'react';
import {
  Compass,
  Crosshair,
  EyeOff,
  Gauge,
  Gem,
  Radio,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Target,
  Trophy,
  Wrench,
} from 'lucide-react';
import type {
  CelebritySponsorshipId,
  CelebrityVentureId,
  CharacterState,
  EspionageOpId,
  FleetOperationId,
  GameCatalog,
  RacerUpgradePart,
  SecretHandlerId,
  UnknownSectorId,
} from '../engine/types';
import {
  CELEBRITY_SPONSORSHIPS_CATALOG,
  RACER_CHASSIS_CATALOG,
  RACING_CIRCUITS_CATALOG,
  UNKNOWN_REGIONS_SECTORS_CATALOG,
  acceptBountyContract,
  commissionFleetCommand,
  computeFleetCombatPower,
  computeRacerRating,
  disposeExcavatedRelic,
  ensureArchaeologyState,
  ensureBountyGuildState,
  ensureCelebrityState,
  ensureRacingState,
  enterCircuitRace,
  establishSecretIdentity,
  executeEspionageOp,
  executeFleetOperation,
  getAvailableFleetHullsForEra,
  getEraAccurateSecretHandlers,
  joinBountyGuild,
  launchUnknownRegionsExpedition,
  performCelebrityVenture,
  purchaseRacerChassis,
  recruitSquadronWingman,
  resolveBountyContract,
  retireSecretIdentity,
  signCelebritySponsorship,
  trackBountyQuarry,
  upgradeFleetHull,
  upgradeRacerPart,
} from '../engine/engine';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

export type Systems2To7CommitFn = (
  next: CharacterState,
  message: string,
  tone?: DatapadToneKind
) => void;

function commitSystemAction(
  onCommitState: Systems2To7CommitFn | undefined,
  result: { state: CharacterState; success: boolean; message: string },
  successTone: DatapadToneKind = 'confirm',
  failTone: DatapadToneKind = 'alert'
) {
  if (!onCommitState) return;
  onCommitState(result.state, result.message, result.success ? successTone : failTone);
}

// ============================================================================
// CAREER TAB SECTIONS: #3 STARFIGHTER SQUADRON & FLAGSHIP + #5 ESPIONAGE
// ============================================================================

interface CareerFleetAndEspionageProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: Systems2To7CommitFn;
  defaultOpen?: boolean;
}

export const CareerFleetAndEspionageSections: React.FC<CareerFleetAndEspionageProps> = React.memo(
  ({ state, onCommitState, defaultOpen = true }) => {
    const [openFleet, setOpenFleet] = useState(defaultOpen);
    const [openEspionage, setOpenEspionage] = useState(defaultOpen);
    const [callsignInput, setCallsignInput] = useState('');
    const [selectedHandlerId, setSelectedHandlerId] = useState<SecretHandlerId>('rebel_fulcrum');
    const [codenameInput, setCodenameInput] = useState('');

    const availableHulls = useMemo(
      () => getAvailableFleetHullsForEra(state.eraId),
      [state.eraId]
    );
    const fleet = state.fleetCommand;
    const fleetPower = computeFleetCombatPower(state);
    const esp = state.espionage;
    const locked = !state.alive || Boolean(state.prison);
    const noActions = state.actionsRemaining <= 0;

    const fleetOps: Array<{
      id: FleetOperationId;
      title: string;
      detail: string;
      reward: string;
    }> = [
      {
        id: 'sector_patrol',
        title: 'Hyperlane Sector Patrol',
        detail: 'Low risk · -14% Readiness · +6 Faction Rep',
        reward: '5,800 cr',
      },
      {
        id: 'convoy_escort',
        title: 'Blockade Convoy Escort',
        detail: 'Medium risk · -22% Readiness · +10 Faction Rep',
        reward: '11,500 cr',
      },
      {
        id: 'fleet_strike',
        title: 'Tactical Orbital Strike',
        detail: 'High risk · -32% Readiness · +16 Faction Rep',
        reward: '21,000 cr',
      },
    ];

    const espOps: Array<{
      id: EspionageOpId;
      title: string;
      meta: string;
      accent?: string;
    }> = [
      {
        id: 'leak_classified_intel',
        title: 'Leak Fleet Schedules',
        meta: '+7,200 cr · +2 Intellect · Moderate Cover Risk',
      },
      {
        id: 'sabotage_supply_line',
        title: 'Sabotage Supply Depot',
        meta: '+12,800 cr · +2 Intellect · High Cover Risk',
      },
      {
        id: 'siphon_black_budget',
        title: 'Siphon Black Budget',
        meta: '+18,500 cr · +1 Intellect · Extreme Cover Risk',
      },
      {
        id: 'reinforce_cover',
        title: 'Reinforce Cover & Scrub Logs',
        meta: 'Cost 1,800 cr · Restores +26–38% Cover Integrity',
        accent: 'emerald',
      },
    ];

    return (
      <>
        {/* #3 STARFIGHTER SQUADRON & CAPITAL FLAGSHIP COMMAND */}
        <CollapsibleSection
          testId="career-fleet-command-section"
          title="Squadron & Flagship"
          subtitle="Commission era-authentic wings or capital ships, recruit wingmen, and execute fleet operations"
          meta={
            fleet
              ? `${fleet.callsign} · Power ${fleetPower}`
              : `${availableHulls.length} Era Hulls`
          }
          metaAccentClass={fleet ? 'text-[#7DD3FC]' : 'text-[#94A3B8]'}
          icon={<Rocket className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={openFleet}
          onToggle={() => setOpenFleet((v) => !v)}
        >
          <div className="p-4 sm:p-5 space-y-4">
            {fleet ? (
              <div className="space-y-4">
                {state.age < 18 && (
                  <div
                    data-testid="fleet-family-trust-banner"
                    className="rounded-xl border border-[#38BDF8]/40 bg-[#0F2030] px-3.5 py-2.5 text-xs text-[#93D5FF]"
                  >
                    Held in Orbital Family Trust until Age 18 · <strong>0 cr/yr Upkeep</strong> while in trust. Wingman recruitment, hull refits, and combat sorties unlock at Age 18.
                  </div>
                )}
                <div className="rounded-xl border border-[#233447] bg-[#0D131B] p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="font-display text-lg font-bold text-white tracking-wide">
                        {fleet.callsign}
                      </div>
                      <div className="text-xs text-[#94A3B8]">
                        {fleet.hullName} ·{' '}
                        {fleet.category === 'capital_flagship'
                          ? 'Capital Flagship'
                          : 'Starfighter Squadron'}
                        {fleet.inheritedFromGeneration
                          ? ` · Gen ${fleet.inheritedFromGeneration} Heirloom Hull`
                          : ''}
                      </div>
                    </div>
                    <div className="font-mono-tabular text-xs font-semibold text-[#7DD3FC]">
                      Combat Power {fleetPower}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-tabular">
                    <div className="rounded-lg border border-[#1E2937] bg-[#0A0F16] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#7B8BA0]">Roster</div>
                      <div className="text-white font-semibold mt-0.5">
                        {fleet.wingmenCount}/{fleet.maxWingmen} Pilots
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#1E2937] bg-[#0A0F16] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#7B8BA0]">Hull Refit</div>
                      <div className="text-[#E0A43E] font-semibold mt-0.5">
                        Mk {fleet.upgradeLevel} / III
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#1E2937] bg-[#0A0F16] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#7B8BA0]">Readiness</div>
                      <div
                        className={`font-semibold mt-0.5 ${
                          fleet.readiness >= 60
                            ? 'text-[#4EBA87]'
                            : fleet.readiness >= 35
                              ? 'text-[#E0A43E]'
                              : 'text-[#F07171]'
                        }`}
                      >
                        {fleet.readiness}%
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#1E2937] bg-[#0A0F16] px-3 py-2">
                      <div className="text-[10px] uppercase text-[#7B8BA0]">Upkeep</div>
                      <div
                        className={`font-semibold mt-0.5 ${
                          state.age < 18 ? 'text-[#4EBA87]' : 'text-[#D68989]'
                        }`}
                      >
                        {state.age < 18
                          ? '0 cr/yr (In Trust)'
                          : `-${fleet.annualUpkeep.toLocaleString()} cr/yr`}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={
                        locked ||
                        state.age < 18 ||
                        fleet.wingmenCount >= fleet.maxWingmen ||
                        state.credits < 2400
                      }
                      onClick={() =>
                        commitSystemAction(onCommitState, recruitSquadronWingman(state))
                      }
                      className={`min-h-[44px] flex-1 sm:flex-none rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        locked ||
                        state.age < 18 ||
                        fleet.wingmenCount >= fleet.maxWingmen ||
                        state.credits < 2400
                          ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                          : 'border border-[#4EA8DE]/60 bg-[#0F2233] text-[#7DD3FC] hover:bg-[#16314A]'
                      }`}
                    >
                      {state.age < 18
                        ? 'Recruit Wingman (Age 18+)'
                        : fleet.wingmenCount >= fleet.maxWingmen
                          ? 'Full Wing Roster'
                          : 'Recruit Wingman (2,400 cr)'}
                    </button>

                    <button
                      type="button"
                      disabled={
                        locked ||
                        state.age < 18 ||
                        fleet.upgradeLevel >= 3 ||
                        state.credits < (fleet.upgradeLevel === 1 ? 12000 : 26000)
                      }
                      onClick={() =>
                        commitSystemAction(onCommitState, upgradeFleetHull(state), 'victory')
                      }
                      className={`min-h-[44px] flex-1 sm:flex-none rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        locked ||
                        state.age < 18 ||
                        fleet.upgradeLevel >= 3 ||
                        state.credits < (fleet.upgradeLevel === 1 ? 12000 : 26000)
                          ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                          : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      }`}
                    >
                      {fleet.upgradeLevel >= 3
                        ? 'Hull Maxed (Mk III)'
                        : state.age < 18
                          ? `Refit Mk ${fleet.upgradeLevel + 1} (Age 18+)`
                          : `Refit Mk ${fleet.upgradeLevel + 1} (${(
                              fleet.upgradeLevel === 1 ? 12000 : 26000
                            ).toLocaleString()} cr)`}
                    </button>
                  </div>
                </div>

                {/* Operational Sorties */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className="uppercase tracking-wider text-[#94A3B8]">
                      Sector Fleet Operations (1/yr)
                    </span>
                    <span className="text-[#7B8BA0]">
                      {fleet.missionsCompleted} Sorties Completed
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {fleetOps.map((op) => {
                      const usedThisYear = fleet.lastMissionYear === state.currentYear;
                      const lowReady = fleet.readiness < 35;
                      const ageLocked = state.age < 18;
                      const disabled = locked || ageLocked || noActions || usedThisYear || lowReady;
                      return (
                        <div
                          key={op.id}
                          className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                        >
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-white">{op.title}</div>
                            <div className="text-xs text-[#8FA0B5] leading-snug">{op.detail}</div>
                            <div className="font-mono-tabular text-xs text-[#4EBA87]">
                              Bounty {op.reward}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              commitSystemAction(
                                onCommitState,
                                executeFleetOperation(state, op.id),
                                'victory'
                              )
                            }
                            className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                              disabled
                                ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                : 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#7DD3FC]'
                            }`}
                          >
                            {ageLocked
                              ? 'Requires Age 18+'
                              : usedThisYear
                                ? 'Sortie Logged'
                                : lowReady
                                  ? 'Needs Repairs'
                                  : 'Launch Sortie'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label htmlFor="fleet-callsign-input" className="sr-only">
                    Squadron or Flagship Callsign
                  </label>
                  <input
                    id="fleet-callsign-input"
                    type="text"
                    maxLength={28}
                    value={callsignInput}
                    onChange={(e) => setCallsignInput(e.target.value)}
                    placeholder="Optional Callsign (e.g. Rogue Squadron, Resolute)"
                    className="min-h-[44px] flex-1 rounded-lg border border-[#253142] bg-[#0A0F16] px-3 text-sm text-white placeholder-[#64748B] focus:border-[#4EA8DE] focus:outline-none"
                  />
                </div>
                <p className="text-xs text-[#8FA0B5]">
                  Era-authentic hulls available for Age 18+. Physical commissioned hulls transfer to your heir on succession.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {availableHulls.map((hull) => {
                    const cantAfford = state.credits < hull.cost;
                    const ageLocked = state.age < 18;
                    const disabled = locked || cantAfford || ageLocked;
                    return (
                      <div
                        key={hull.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-sm font-semibold text-white">{hull.name}</div>
                            <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                              Power {hull.basePower}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-tabular text-[#94A3B8]">
                            {hull.category === 'capital_flagship'
                              ? 'Capital Flagship'
                              : 'Starfighter Wing'}{' '}
                            · Max {hull.maxWingmen} Pilots · -{hull.annualUpkeep.toLocaleString()}{' '}
                            cr/yr
                          </div>
                          <p className="text-xs text-[#8FA0B5] leading-snug">{hull.flavor}</p>
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            commitSystemAction(
                              onCommitState,
                              commissionFleetCommand(state, hull.id, callsignInput),
                              'victory'
                            )
                          }
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            disabled
                              ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          }`}
                        >
                          {ageLocked
                            ? 'Requires Age 18+'
                            : `Commission (${hull.cost.toLocaleString()} cr)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </CollapsibleSection>

        {/* #5 SECRET IDENTITY, DOUBLE-AGENT ESPIONAGE & FULCRUM NETWORK */}
        <CollapsibleSection
          testId="career-espionage-section"
          title="Secret Identity & Espionage"
          subtitle="Run a covert double life, leak sector intel, siphon black budgets, and maintain Cover Integrity"
          meta={
            esp?.active
              ? `${esp.codename} · Cover ${esp.coverIntegrity}%`
              : esp?.compromised
                ? 'Previous Cover Blown'
                : 'Inactive'
          }
          metaAccentClass={
            esp?.active
              ? esp.coverIntegrity >= 55
                ? 'text-[#4EBA87]'
                : 'text-[#F07171]'
              : 'text-[#94A3B8]'
          }
          icon={<EyeOff className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={openEspionage}
          onToggle={() => setOpenEspionage((v) => !v)}
        >
          <div className="p-4 sm:p-5 space-y-4">
            {esp?.active ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="font-display text-lg font-bold text-white tracking-wide">
                        Codename: {esp.codename}
                      </div>
                      <div className="text-xs text-[#94A3B8]">
                        Handler: {esp.handlerName} · {esp.opsCompleted} Ops Completed ·{' '}
                        {esp.creditsSiphoned.toLocaleString()} cr Siphoned
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={locked || state.age < 18}
                      onClick={() =>
                        commitSystemAction(onCommitState, retireSecretIdentity(state), 'nav')
                      }
                      className="min-h-[44px] rounded-lg border border-[#3D252A] bg-[#1D1216] px-3 text-xs font-semibold text-[#F07171] hover:bg-[#2A171C] disabled:opacity-45 whitespace-nowrap"
                    >
                      Burn Alias &amp; Retire
                    </button>
                  </div>

                  {/* Cover Integrity Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-[#94A3B8] uppercase">Cover Integrity</span>
                      <span
                        className={
                          esp.coverIntegrity >= 60
                            ? 'text-[#4EBA87] font-semibold'
                            : esp.coverIntegrity >= 30
                              ? 'text-[#E0A43E] font-semibold'
                              : 'text-[#F07171] font-semibold'
                        }
                      >
                        {esp.coverIntegrity}% {esp.coverIntegrity <= 30 ? '· Danger of Exposure' : ''}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#17212E] overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          esp.coverIntegrity >= 60
                            ? 'bg-[#4EBA87]'
                            : esp.coverIntegrity >= 30
                              ? 'bg-[#E0A43E]'
                              : 'bg-[#F07171]'
                        }`}
                        style={{ width: `${esp.coverIntegrity}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {espOps.map((op) => {
                    const isReinforce = op.id === 'reinforce_cover';
                    const opUsed = !isReinforce && esp.lastOpYear === state.currentYear;
                    const cantAfford = isReinforce && state.credits < 1800;
                    const ageLocked = state.age < 18;
                    const disabled = locked || ageLocked || noActions || opUsed || cantAfford;
                    return (
                      <div
                        key={op.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-white">{op.title}</div>
                          <div className="text-xs text-[#8FA0B5]">{op.meta}</div>
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            commitSystemAction(
                              onCommitState,
                              executeEspionageOp(state, op.id),
                              isReinforce ? 'confirm' : 'victory'
                            )
                          }
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            disabled
                              ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                              : op.accent === 'emerald'
                                ? 'border border-[#2E694D] bg-[#122920] text-[#4EBA87] hover:bg-[#19392C]'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          }`}
                        >
                          {ageLocked
                            ? 'Requires Age 18+'
                            : opUsed
                              ? 'Covert Op Logged This Year'
                              : isReinforce
                                ? 'Scrub Logs'
                                : 'Execute Op'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#8FA0B5] leading-relaxed">
                  Adopt a covert alias (2,200 cr, Age 18+) to feed intelligence to a hidden network. Cover Integrity decays by 6% each year—if it reaches 0%, your cover is blown (+35 Heat).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {getEraAccurateSecretHandlers(state.eraId).map((handler) => {
                    const selected = selectedHandlerId === handler.id;
                    return (
                      <button
                        key={handler.id}
                        type="button"
                        onClick={() => setSelectedHandlerId(handler.id)}
                        className={`min-h-[52px] rounded-xl border p-3 text-left transition-colors ${
                          selected
                            ? 'border-[#E0A43E] bg-[#1E1910]'
                            : 'border-[#223042] bg-[#0D131B] hover:border-[#3A4D66]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-white">{handler.name}</div>
                        <div className="text-[11px] text-[#8FA0B5] mt-0.5 leading-snug">
                          {handler.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <label htmlFor="espionage-codename-input" className="sr-only">
                    Covert Codename
                  </label>
                  <input
                    id="espionage-codename-input"
                    type="text"
                    maxLength={24}
                    value={codenameInput}
                    onChange={(e) => setCodenameInput(e.target.value)}
                    placeholder="Optional Codename (e.g. Fulcrum-Nine, Whisper)"
                    className="min-h-[44px] flex-1 rounded-lg border border-[#253142] bg-[#0A0F16] px-3 text-sm text-white placeholder-[#64748B] focus:border-[#E0A43E] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={locked || state.age < 18 || state.credits < 2200}
                    onClick={() =>
                      commitSystemAction(
                        onCommitState,
                        establishSecretIdentity(state, selectedHandlerId, codenameInput),
                        'victory'
                      )
                    }
                    className={`min-h-[44px] rounded-lg px-4 text-xs font-semibold whitespace-nowrap ${
                      locked || state.age < 18 || state.credits < 2200
                        ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                        : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                    }`}
                  >
                    {state.age < 18 ? 'Requires Age 18+' : 'Activate Double Life (2,200 cr)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </CollapsibleSection>
      </>
    );
  }
);

// ============================================================================
// ACTIVITIES TAB SECTIONS: #2 PODRACING + #4 BOUNTY GUILD + #7 ARCHAEOLOGY
// ============================================================================

interface ActivitiesRacingBountyExploreProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: Systems2To7CommitFn;
  mode?: 'all' | 'racing_guild' | 'unknown_regions';
  defaultOpen?: boolean;
}

export const ActivitiesRacingBountyExploreSections: React.FC<
  ActivitiesRacingBountyExploreProps
> = React.memo(({ state, onCommitState, mode = 'all', defaultOpen = true }) => {
  const [openRacing, setOpenRacing] = useState(defaultOpen);
  const [openBounty, setOpenBounty] = useState(defaultOpen);
  const [openArch, setOpenArch] = useState(defaultOpen);
  const showRacingAndGuild = mode === 'all' || mode === 'racing_guild';
  const showUnknownRegions = mode === 'all' || mode === 'unknown_regions';

  const [racerNameInput, setRacerNameInput] = useState('');
  const [sideWager, setSideWager] = useState<number>(0);

  const racing = ensureRacingState(state);
  const racerRating = computeRacerRating(state);
  const bounty = ensureBountyGuildState(state);
  const arch = ensureArchaeologyState(state);

  const locked = !state.alive || Boolean(state.prison);
  const noActions = state.actionsRemaining <= 0;

  const upgradeDefs: Array<{
    part: RacerUpgradePart;
    label: string;
    level: number;
  }> = racing.ownedRacer
    ? [
        { part: 'engine', label: 'Turbine Thrusters', level: racing.ownedRacer.engineLevel },
        { part: 'cooling', label: 'Cryo-Cooling Coils', level: racing.ownedRacer.coolingLevel },
        { part: 'steering', label: 'Repulsor Steering', level: racing.ownedRacer.steeringLevel },
      ]
    : [];

  return (
    <div className="space-y-4">
      {showRacingAndGuild && (
      <>
      {/* #2 PODRACING & SWOOP CIRCUIT CHAMPIONSHIP */}
      <CollapsibleSection
        testId="activities-podracing-section"
        title="Podracing & Swoop Circuit"
        subtitle="Buy and tune custom Podracers or Swoop Bikes, place side wagers, and chase sector cups"
        meta={
          racing.ownedRacer
            ? `${racing.ownedRacer.name} · Rating ${racerRating}`
            : 'No Vehicle Owned'
        }
        metaAccentClass={racing.ownedRacer ? 'text-[#E0A43E]' : 'text-[#94A3B8]'}
        icon={<Gauge className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openRacing}
        onToggle={() => setOpenRacing((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">
          {racing.ownedRacer ? (
            <div className="space-y-4">
              {state.age < 16 && (
                <div
                  data-testid="racer-family-trust-banner"
                  className="rounded-xl border border-[#E0A43E]/40 bg-[#1B160D] px-3.5 py-2.5 text-xs text-[#F4D18C]"
                >
                  Held in Family Garage Trust until Age 16 · Chassis tuning and sanctioned circuit races unlock at Age 16.
                </div>
              )}
              {/* Active Garage Card */}
              <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="font-display text-lg font-bold text-white tracking-wide">
                      {racing.ownedRacer.name}
                    </div>
                    <div className="text-xs text-[#94A3B8]">
                      {racing.ownedRacer.vehicleClass === 'podracer'
                        ? 'Podracer Chassis'
                        : 'Swoop Bike'}{' '}
                      · {racing.wins} Wins · {racing.podiums} Podiums · {racing.racesEntered} Starts
                      {racing.ownedRacer.inheritedFromGeneration
                        ? ` · Gen ${racing.ownedRacer.inheritedFromGeneration} Heirloom`
                        : ''}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                    Speed Rating {racerRating}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {upgradeDefs.map((upg) => {
                    const maxed = upg.level >= 4;
                    const cost = upg.level * 3200;
                    const ageLocked = state.age < 16;
                    const disabled = locked || ageLocked || maxed || state.credits < cost;
                    return (
                      <button
                        key={upg.part}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          commitSystemAction(onCommitState, upgradeRacerPart(state, upg.part))
                        }
                        className={`min-h-[48px] rounded-lg border px-3 py-2 text-left transition-colors ${
                          disabled
                            ? 'border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'border-[#3A4D66] bg-[#111A26] text-white hover:border-[#E0A43E]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Wrench className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                            {upg.label}
                          </span>
                          <span className="font-mono-tabular text-[#7DD3FC]">
                            Mk {upg.level}/4
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                          {maxed
                            ? 'Maximum Spec'
                            : ageLocked
                              ? 'Requires Age 16+'
                              : `Upgrade · ${cost.toLocaleString()} cr`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {racing.championshipTrophies.length > 0 && (
                  <div className="pt-1 text-xs text-[#E0A43E] flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">Trophies:</span>
                    <span className="text-[#CBD5E1]">
                      {racing.championshipTrophies.join(' · ')}
                    </span>
                  </div>
                )}
              </div>

              {/* Side Wager & Circuit Entries */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono-tabular uppercase text-[#94A3B8]">
                    Sanctioned Circuits (1 Race / Year)
                  </span>
                  <div className="flex items-center gap-1.5 text-xs font-mono-tabular">
                    <span className="text-[#7B8BA0]">Side Bet:</span>
                    {[0, 1000, 5000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setSideWager(amt)}
                        className={`min-h-[36px] rounded-md px-2.5 text-xs font-semibold transition-colors ${
                          sideWager === amt
                            ? 'bg-[#E0A43E] text-[#0B0F14]'
                            : 'border border-[#253142] bg-[#0D131B] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {amt === 0 ? 'None' : `${amt.toLocaleString()} cr`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {RACING_CIRCUITS_CATALOG.map((circuit) => {
                    const racedThisYear = racing.lastRaceYear === state.currentYear;
                    const totalUpfront = circuit.entryFee + sideWager;
                    const cantAfford = state.credits < totalUpfront;
                    const ageLocked = state.age < 16;
                    const disabled = locked || noActions || racedThisYear || cantAfford || ageLocked;
                    return (
                      <div
                        key={circuit.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-sm font-semibold text-white">{circuit.name}</div>
                            <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                              {circuit.planet}
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                            1st {circuit.firstPrize.toLocaleString()} cr · Podium{' '}
                            {circuit.podiumPrize.toLocaleString()} cr · Diff {circuit.difficulty}
                          </div>
                          <p className="text-xs text-[#8FA0B5] leading-snug">{circuit.flavor}</p>
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            commitSystemAction(
                              onCommitState,
                              enterCircuitRace(state, circuit.id, sideWager),
                              'victory'
                            )
                          }
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                            disabled
                              ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          }`}
                        >
                          {ageLocked
                            ? 'Requires Age 16+'
                            : racedThisYear
                              ? 'Raced This Year'
                              : `Enter Race (${totalUpfront.toLocaleString()} cr)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <label htmlFor="racer-name-input" className="sr-only">
                  Custom Racer Name
                </label>
                <input
                  id="racer-name-input"
                  type="text"
                  maxLength={28}
                  value={racerNameInput}
                  onChange={(e) => setRacerNameInput(e.target.value)}
                  placeholder="Optional Custom Name (e.g. Krayt Comet)"
                  className="min-h-[44px] flex-1 rounded-lg border border-[#253142] bg-[#0A0F16] px-3 text-sm text-white placeholder-[#64748B] focus:border-[#E0A43E] focus:outline-none"
                />
              </div>
              <p className="text-xs text-[#8FA0B5]">
                Purchase a Swoop Bike or Podracer (Age 16+) to compete on Tatooine, Malastare, Taris, and Corellia. Physical chassis and upgrades pass down to your heir.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {RACER_CHASSIS_CATALOG.map((chassis) => {
                  const disabled = locked || state.age < 16 || state.credits < chassis.cost;
                  return (
                    <div
                      key={chassis.id}
                      className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm font-semibold text-white">{chassis.name}</div>
                          <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                            Spd {chassis.baseSpeed}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-[#94A3B8] uppercase">
                          {chassis.vehicleClass}
                        </div>
                        <p className="text-xs text-[#8FA0B5] leading-snug">{chassis.flavor}</p>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          commitSystemAction(
                            onCommitState,
                            purchaseRacerChassis(state, chassis.id, racerNameInput),
                            'victory'
                          )
                        }
                        className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          disabled
                            ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                        }`}
                      >
                        {state.age < 16
                          ? 'Requires Age 16+'
                          : `Buy Chassis (${chassis.cost.toLocaleString()} cr)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* #4 BOUNTY HUNTERS' GUILD & CARBONITE QUARRY BOARD */}
      <CollapsibleSection
        testId="activities-bounty-guild-section"
        title="Bounty Hunters’ Guild"
        subtitle="Accept tracking fobs, follow multi-stage leads, and deliver targets Warm in Carbonite or Cold"
        meta={
          bounty.isMember
            ? `${bounty.guildRank} · Standing ${bounty.guildStanding}`
            : 'License 1,500 cr'
        }
        metaAccentClass={bounty.isMember ? 'text-[#4EBA87]' : 'text-[#94A3B8]'}
        icon={<Target className="w-5 h-5 text-[#F07171]" aria-hidden="true" />}
        open={openBounty}
        onToggle={() => setOpenBounty((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">
          {!bounty.isMember ? (
            <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  Apply for Bounty Hunters’ Guild Charter
                </div>
                <p className="text-xs text-[#8FA0B5] leading-relaxed">
                  Unlocks yearly rotating bounty pucks, 2-stage quarry tracking, and Carbonite freezing payouts (Age 16+).
                </p>
              </div>
              <button
                type="button"
                disabled={locked || state.age < 16 || state.credits < 1500}
                onClick={() =>
                  commitSystemAction(onCommitState, joinBountyGuild(state), 'victory')
                }
                className={`min-h-[44px] rounded-lg px-4 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  locked || state.age < 16 || state.credits < 1500
                    ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                    : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                }`}
              >
                {state.age < 16 ? 'Requires Age 16+' : 'Join Guild (1,500 cr)'}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Guild Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-[#94A3B8] rounded-xl border border-[#223042] bg-[#0D131B] px-3.5 py-2.5">
                <span>
                  Rank: <strong className="text-white">{bounty.guildRank}</strong> · Standing{' '}
                  <strong className="text-[#4EBA87]">{bounty.guildStanding}</strong>
                </span>
                <span>
                  Warm (Carbonite):{' '}
                  <strong className="text-[#7DD3FC]">{bounty.completedWarm}</strong> · Cold:{' '}
                  <strong className="text-[#F07171]">{bounty.completedCold}</strong>
                </span>
              </div>

              {/* Active Quarry Tracking Card */}
              {bounty.activeContract && (
                <div className="rounded-xl border border-[#E0A43E]/50 bg-[#18150E] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono-tabular uppercase text-[#E0A43E]">
                        Active Tracking Fob · Stage {bounty.activeContract.trackingStage}/2
                      </div>
                      <div className="font-display text-lg font-bold text-white mt-0.5">
                        {bounty.activeContract.targetName}
                      </div>
                      <div className="text-xs text-[#CBD5E1]">
                        {bounty.activeContract.targetSpecies} {bounty.activeContract.targetRole} ·
                        Last Seen: {bounty.activeContract.planetName} · Issuer:{' '}
                        {bounty.activeContract.issuerLabel}
                      </div>
                    </div>
                    <div className="font-mono-tabular text-xs text-right">
                      <div className="text-[#7DD3FC]">
                        Warm: {bounty.activeContract.warmPayout.toLocaleString()} cr
                      </div>
                      <div className="text-[#F07171]">
                        Cold: {bounty.activeContract.coldPayout.toLocaleString()} cr
                      </div>
                    </div>
                  </div>

                  {bounty.activeContract.trackingStage < 2 ? (
                    <button
                      type="button"
                      disabled={locked || noActions || state.age < 16}
                      onClick={() =>
                        commitSystemAction(onCommitState, trackBountyQuarry(state))
                      }
                      className={`min-h-[44px] w-full rounded-lg px-4 text-xs font-semibold inline-flex items-center justify-center gap-2 ${
                        locked || noActions || state.age < 16
                          ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                          : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      }`}
                    >
                      <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {state.age < 16
                          ? 'Requires Age 16+'
                          : `Track Quarry Lead (Advance to Stage ${
                              bounty.activeContract.trackingStage + 1
                            }/2)`}
                      </span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={locked || noActions || state.age < 16}
                        onClick={() =>
                          commitSystemAction(
                            onCommitState,
                            resolveBountyContract(state, 'warm_carbonite'),
                            'victory'
                          )
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold ${
                          locked || noActions || state.age < 16
                            ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#7DD3FC]'
                        }`}
                      >
                        Deliver Warm · Carbonite (+14 Standing)
                      </button>
                      <button
                        type="button"
                        disabled={locked || noActions || state.age < 16}
                        onClick={() =>
                          commitSystemAction(
                            onCommitState,
                            resolveBountyContract(state, 'cold_disintegration'),
                            'victory'
                          )
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold ${
                          locked || noActions || state.age < 16
                            ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'border border-[#F07171]/60 bg-[#2A1519] text-[#FCA5A5] hover:bg-[#3A1C22]'
                        }`}
                      >
                        Deliver Cold · Disintegrate (+Heat, Higher Pay)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Available Guild Quarry Board */}
              <div className="space-y-2">
                <div className="text-xs font-mono-tabular uppercase text-[#94A3B8]">
                  Available Guild Pucks (Refreshes Annually)
                </div>
                {bounty.availableBoard.length === 0 ? (
                  <p className="text-xs text-[#7B8BA0]">
                    Board cleared for this year. Age up to receive new sector pucks.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {bounty.availableBoard.map((c) => {
                      const hasActive = Boolean(bounty.activeContract);
                      const ageLocked = state.age < 16;
                      const disabled = locked || hasActive || ageLocked;
                      return (
                        <div
                          key={c.id}
                          className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                        >
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-white">{c.targetName}</div>
                            <div className="text-xs text-[#8FA0B5]">
                              {c.targetSpecies} · {c.targetRole}
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                              {c.planetName} · Diff {c.difficulty}
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                              Warm {c.warmPayout.toLocaleString()} cr · Cold{' '}
                              {c.coldPayout.toLocaleString()} cr
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              commitSystemAction(onCommitState, acceptBountyContract(state, c.id))
                            }
                            className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                              disabled
                                ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            }`}
                          >
                            {ageLocked
                              ? 'Requires Age 16+'
                              : hasActive
                                ? 'Finish Active Puck'
                                : 'Accept Puck'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </CollapsibleSection>
      </>
      )}

      {showUnknownRegions && (
      <>
      {/* #7 UNKNOWN REGIONS CARTOGRAPHY & ANCIENT ARTIFACT ARCHAEOLOGY */}
      <CollapsibleSection
        testId="activities-archaeology-section"
        title="Unknown Regions & Relics"
        subtitle="Chart deep-space hyperlanes for permanent royalties and excavate physical pre-Republic relics"
        meta={`${arch.chartedHyperlanes} ${arch.chartedHyperlanes === 1 ? 'Hyperlane' : 'Hyperlanes'} · ${arch.ownedRelics.length} ${arch.ownedRelics.length === 1 ? 'Relic' : 'Relics'}`}
        metaAccentClass={arch.chartedHyperlanes > 0 ? 'text-[#7DD3FC]' : 'text-[#94A3B8]'}
        icon={<Compass className="w-5 h-5 text-[#7DD3FC]" aria-hidden="true" />}
        open={openArch}
        onToggle={() => setOpenArch((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular rounded-xl border border-[#223042] bg-[#0D131B] px-3.5 py-2.5 text-[#94A3B8]">
            <span>
              Charted Hyperlanes: <strong className="text-white">{arch.chartedHyperlanes}</strong>{' '}
              <span className="text-[#4EBA87]">
                (+{(arch.chartedHyperlanes * 1800).toLocaleString()} cr/yr royalties)
              </span>
            </span>
            <span>
              Expeditions: <strong className="text-white">{arch.expeditionsCompleted}</strong> ·
              Museum Donations: <strong className="text-[#E0A43E]">{arch.relicsDonated}</strong>
            </span>
          </div>

          {/* Sectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {UNKNOWN_REGIONS_SECTORS_CATALOG.map((sector) => {
              const ranThisYear = arch.lastExpeditionYear === state.currentYear;
              const disabled =
                locked || noActions || ranThisYear || state.age < 16 || state.credits < sector.cost;
              return (
                <div
                  key={sector.id}
                  className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-white">{sector.name}</div>
                      <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                        Diff {sector.difficulty}
                      </span>
                    </div>
                    <p className="text-xs text-[#8FA0B5] leading-snug">{sector.flavor}</p>
                    <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                      Survey Bonus +{sector.royaltyBonus.toLocaleString()} cr · +1,800 cr/yr
                      Hyperlane Royalty
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      commitSystemAction(
                        onCommitState,
                        launchUnknownRegionsExpedition(state, sector.id as UnknownSectorId),
                        'victory'
                      )
                    }
                    className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                      disabled
                        ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                        : 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#7DD3FC]'
                    }`}
                  >
                    {ranThisYear
                      ? 'Expedition Logged This Year'
                      : state.age < 16
                        ? 'Requires Age 16+'
                        : `Launch Expedition (${sector.cost.toLocaleString()} cr)`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Excavated Relics Vault */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular">
              <span className="uppercase text-[#E0A43E] inline-flex items-center gap-1.5">
                <Gem className="w-3.5 h-3.5" aria-hidden="true" />
                Excavated Relic Vault ({arch.ownedRelics.length})
              </span>
              <span className="text-[#7B8BA0]">Physical relics pass to heirs</span>
            </div>
            {arch.ownedRelics.length > 0 && state.age < 16 && (
              <div
                data-testid="relic-family-trust-banner"
                className="rounded-xl border border-[#E0A43E]/40 bg-[#1B160D] px-3.5 py-2 text-xs text-[#F4D18C]"
              >
                Inherited Relics Held in Family Vault Trust until Age 16 · Museum donations and private sales unlock at Age 16.
              </div>
            )}
            {arch.ownedRelics.length === 0 ? (
              <p className="text-xs text-[#7B8BA0]">
                No excavated artifacts yet. Successful Unknown Regions expeditions can uncover ancient Zeffo, Rakatan, Chiss, or Kwa relics.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {arch.ownedRelics.map((relic) => (
                  <div
                    key={relic.id}
                    className="rounded-xl border border-[#3C3222] bg-[#14120D] p-3.5 space-y-2.5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">{relic.name}</div>
                      <div className="text-xs text-[#CBD5E1]">
                        {relic.originCulture} · +{relic.statBonus} {relic.statKey} · Value{' '}
                        {relic.museumValue.toLocaleString()} cr
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={locked || state.age < 16}
                        onClick={() =>
                          commitSystemAction(
                            onCommitState,
                            disposeExcavatedRelic(state, relic.id, 'museum_donate'),
                            'victory'
                          )
                        }
                        className="min-h-[44px] rounded-lg border border-[#2E694D] bg-[#122920] px-2.5 text-xs font-semibold text-[#4EBA87] hover:bg-[#19392C] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {state.age < 16 ? 'Donate (Age 16+)' : 'Donate Museum'}
                      </button>
                      <button
                        type="button"
                        disabled={locked || state.age < 16}
                        onClick={() =>
                          commitSystemAction(
                            onCommitState,
                            disposeExcavatedRelic(state, relic.id, 'private_sale')
                          )
                        }
                        className="min-h-[44px] rounded-lg border border-[#3C3222] bg-[#211B11] px-2.5 text-xs font-semibold text-[#E0A43E] hover:bg-[#2E2516] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {state.age < 16 ? 'Sell (Age 16+)' : 'Sell Privately'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>
      </>
      )}
    </div>
  );
});

// ============================================================================
// LIFE TAB SECTION: #6 GALACTIC CELEBRITY, SPORTS & HEIRLOOM VAULT SUMMARY
// ============================================================================

interface LifeCelebrityAndHeirloomProps {
  state: CharacterState;
  open: boolean;
  onToggle: () => void;
  onCommitState?: Systems2To7CommitFn;
}

export const LifeCelebrityAndHeirloomSection: React.FC<LifeCelebrityAndHeirloomProps> = React.memo(
  ({ state, open, onToggle, onCommitState }) => {
    const celeb = ensureCelebrityState(state);
    const activeSponsor = celeb.activeSponsorshipId
      ? CELEBRITY_SPONSORSHIPS_CATALOG.find((s) => s.id === celeb.activeSponsorshipId)
      : null;

    const locked = !state.alive || Boolean(state.prison);
    const noActions = state.actionsRemaining <= 0;
    const ventureUsed = celeb.lastVentureYear === state.currentYear;

    const ventures: Array<{
      id: CelebrityVentureId;
      title: string;
      detail: string;
      cost: number;
    }> = [
      {
        id: 'holodrama_role',
        title: 'Star in Core-World Holodrama',
        detail: 'Charisma · +12 Fame · +65k Followers · Up to 5,400+ cr',
        cost: 800,
      },
      {
        id: 'huttball_match',
        title: 'Nar Shaddaa Huttball Match',
        detail: 'Combat · +14 Fame · -6 Health · Up to 7,200+ cr',
        cost: 500,
      },
      {
        id: 'shockboxing_bout',
        title: 'Galactic Shockboxing Bout',
        detail: 'Combat · +15 Fame · -9 Health · Up to 9,500+ cr',
        cost: 500,
      },
      {
        id: 'coruscant_gala',
        title: 'Host Coruscant Opera Gala',
        detail: 'Charisma · +18 Fame · +110k Followers · Prestige Boost',
        cost: 4500,
      },
    ];

    const physicalRacer = state.racingState?.ownedRacer ?? null;
    const physicalFleet = state.fleetCommand ?? null;
    const physicalRelics = state.archaeology?.ownedRelics ?? [];
    const physicalHeirloomCount =
      (physicalRacer ? 1 : 0) + (physicalFleet ? 1 : 0) + physicalRelics.length;

    return (
      <CollapsibleSection
        testId="life-celebrity-fame-section"
        title="HoloNet Fame & Heirlooms"
        subtitle="Build galactic stardom, sign corporate endorsements, and track physical heirlooms passed to your heir"
        meta={`Fame ${celeb.fame}/100 · ${celeb.holoNetFollowers.toLocaleString()} Followers`}
        metaAccentClass={celeb.fame >= 40 ? 'text-[#E0A43E]' : 'text-[#94A3B8]'}
        icon={<Star className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={open}
        onToggle={onToggle}
      >
        <div className="p-4 sm:p-5 space-y-5">
          {/* Celebrity Profile Readout */}
          <div className="rounded-xl border border-[#2C3A4F] bg-[#0D131B] p-4 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="font-display text-lg font-bold text-white tracking-wide">
                  {celeb.specialty}
                </div>
                <div className="text-xs text-[#94A3B8]">
                  {celeb.productionsCompleted}{' '}
                  {celeb.productionsCompleted === 1 ? 'Production' : 'Productions'} ·{' '}
                  {celeb.sportsVictories}{' '}
                  {celeb.sportsVictories === 1 ? 'League Win' : 'League Wins'} ·{' '}
                  {celeb.galasHosted} {celeb.galasHosted === 1 ? 'Gala' : 'Galas'}
                </div>
              </div>
              <div className="font-mono-tabular text-xs text-[#4EBA87]">
                {activeSponsor
                  ? `${activeSponsor.brandName} (+${activeSponsor.annualPayout.toLocaleString()} cr/yr)`
                  : 'No Active Endorsement'}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono-tabular">
                <span className="text-[#94A3B8] uppercase">Galactic Fame</span>
                <span className="text-[#E0A43E] font-semibold">{celeb.fame} / 100</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#17212E] overflow-hidden">
                <div
                  className="h-full bg-[#E0A43E] transition-all"
                  style={{ width: `${celeb.fame}%` }}
                />
              </div>
            </div>
          </div>

          {/* Public Ventures */}
          <div className="space-y-2">
            <div className="text-xs font-mono-tabular uppercase text-[#94A3B8] flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
              <span>HoloNet Ventures &amp; Pro Leagues (1/yr)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ventures.map((v) => {
                const disabled =
                  locked || noActions || ventureUsed || state.age < 16 || state.credits < v.cost;
                return (
                  <div
                    key={v.id}
                    className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-white">{v.title}</div>
                      <div className="text-xs text-[#8FA0B5]">{v.detail}</div>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        commitSystemAction(
                          onCommitState,
                          performCelebrityVenture(state, v.id),
                          'victory'
                        )
                      }
                      className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                        disabled
                          ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                          : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      }`}
                    >
                      {ventureUsed
                        ? 'Headlined This Year'
                        : state.age < 16
                          ? 'Requires Age 16+'
                          : `Headline (${v.cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Corporate Endorsements */}
          <div className="space-y-2">
            <div className="text-xs font-mono-tabular uppercase text-[#94A3B8] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
              <span>Annual Corporate Sponsorships</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CELEBRITY_SPONSORSHIPS_CATALOG.map((sp) => {
                const isActive = celeb.activeSponsorshipId === sp.id;
                const fameLocked = celeb.fame < sp.minFame;
                const ageLocked = state.age < 16;
                const disabled = locked || isActive || fameLocked || ageLocked;
                return (
                  <div
                    key={sp.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                      isActive
                        ? 'border-[#4EBA87]/60 bg-[#10201A]'
                        : 'border-[#223042] bg-[#0D131B]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{sp.brandName}</div>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                          +{sp.annualPayout.toLocaleString()} cr/yr
                        </span>
                      </div>
                      <p className="text-xs text-[#8FA0B5] leading-snug">{sp.flavor}</p>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        Requires Age 16+ · Fame {sp.minFame}+
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        commitSystemAction(
                          onCommitState,
                          signCelebritySponsorship(state, sp.id as CelebritySponsorshipId),
                          'victory'
                        )
                      }
                      className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                        isActive
                          ? 'border border-[#275442] bg-[#122B22] text-[#4EBA87] cursor-default'
                          : disabled
                            ? 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#4EA8DE] text-[#0B0F14] hover:bg-[#7DD3FC]'
                      }`}
                    >
                      {isActive
                        ? 'Active Contract'
                        : ageLocked
                          ? 'Requires Age 16+'
                          : fameLocked
                            ? `Need Fame ${sp.minFame}+`
                            : 'Sign Endorsement'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Physical Dynasty Heirloom Vault Summary */}
          <div className="rounded-xl border border-[#2C3A4F] bg-[#0B1018] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono-tabular uppercase text-[#7DD3FC] inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Physical Dynasty Heirloom Vault ({physicalHeirloomCount})</span>
              </div>
              <span className="text-[11px] text-[#7B8BA0]">
                Only physical ships, racers &amp; relics transfer to heirs
              </span>
            </div>

            {physicalHeirloomCount === 0 ? (
              <p className="text-xs text-[#8FA0B5]">
                No physical racers, commissioned fleet hulls, or excavated Unknown Regions relics stored yet. Fame, Guild ranks, and secret aliases stay with the current generation.
              </p>
            ) : (
              <div className="divide-y divide-[#1C2634] text-xs">
                {physicalRacer && (
                  <div className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-white font-semibold">
                      Racer: {physicalRacer.name}
                    </span>
                    <span className="font-mono-tabular text-[#94A3B8]">
                      Eng Mk{physicalRacer.engineLevel} · Cool Mk{physicalRacer.coolingLevel} ·
                      Steer Mk{physicalRacer.steeringLevel}
                      {physicalRacer.inheritedFromGeneration
                        ? ` · Gen ${physicalRacer.inheritedFromGeneration}`
                        : ''}
                    </span>
                  </div>
                )}
                {physicalFleet && (
                  <div className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-white font-semibold">
                      Hull: {physicalFleet.callsign} ({physicalFleet.hullName})
                    </span>
                    <span className="font-mono-tabular text-[#7DD3FC]">
                      Refit Mk{physicalFleet.upgradeLevel}
                      {physicalFleet.inheritedFromGeneration
                        ? ` · Gen ${physicalFleet.inheritedFromGeneration}`
                        : ''}
                    </span>
                  </div>
                )}
                {physicalRelics.map((r) => (
                  <div
                    key={r.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-white font-semibold">Relic: {r.name}</span>
                    <span className="font-mono-tabular text-[#E0A43E]">
                      {r.originCulture} · +{r.statBonus} {r.statKey}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>
    );
  }
);
