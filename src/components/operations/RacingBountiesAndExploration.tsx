import { DirectoryContext } from '../wayfinding';
import { tune } from '../../engine/redline';
import { isOutOfActions } from '../../engine/actionPoints';
import React from 'react';
import { useState } from 'react';
import { Compass, Crosshair, Gauge, Gem, Target, Trophy, Wrench } from 'lucide-react';
import type { CharacterState, GameCatalog, RacerUpgradePart, UnknownSectorId } from '../../engine/types';
import {
  RACER_CHASSIS_CATALOG,
  RACING_CIRCUITS_CATALOG,
  UNKNOWN_REGIONS_SECTORS_CATALOG,
  acceptBountyContract,
  computeRacerRating,
  disposeExcavatedRelic,
  ensureArchaeologyState,
  ensureBountyGuildState,
  ensureRacingState,
  enterCircuitRace,
  joinBountyGuild,
  launchUnknownRegionsExpedition,
  purchaseRacerChassis,
  resolveBountyContract,
  trackBountyQuarry,
  upgradeRacerPart,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import { commitSystemAction } from './commit';
import type { Systems2To7CommitFn } from './commit';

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
  const setup = tune(racing.ownedRacer);
  const redline = React.useContext(DirectoryContext).find(d => d.id === 'jump-redline' && !d.locked);
  const bounty = ensureBountyGuildState(state);
  const arch = ensureArchaeologyState(state);

  const locked = !state.alive || Boolean(state.prison);
  const noActions = isOutOfActions(state);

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

                {redline && state.age >= 16 && (
                  <button type="button" className="w-full rounded-xl border border-orange-400/50 bg-orange-950/40 p-3 text-left text-sm font-semibold text-orange-200"
                    onClick={redline.action} data-testid="garage-redline">
                    {racing.lastRaceYear === state.currentYear ? (racing.liveCircuit ? 'Rejoin Redline' : 'Practice in Redline') : 'Race live in Redline'} ↗
                    <span className="block text-xs font-normal text-slate-200">
                      {Math.round(setup.top * 3.6)} km/h · +{setup.recharge}% boost per gate
                    </span>
                  </button>
                )}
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
                    Quick simulation (1 Race / Year)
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
                              ? racing.liveCircuit ? 'Live entry paid' : 'Raced This Year'
                              : `Simulate (${totalUpfront.toLocaleString()} cr)`}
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
