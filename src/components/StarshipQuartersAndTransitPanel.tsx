import React, { useMemo, useState } from 'react';
import {
  Compass,
  Crosshair,
  Edit3,
  Lock,
  MessageSquare,
  Package,
  Rocket,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  abandonSmugglingContract,
  checkStarshipHomeAccess,
  computeFleetCombatPower,
  computeFleetComplementCount,
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getActiveHyperspaceEncounterView,
  getCabinAmenities,
  getCrewBanterDispatch,
  getFleetFormations,
  getHyperlaneRoutes,
  getMaxActiveContracts,
  hostCrewLoungeEvening,
  installCabinAmenity,
  isFleetFormationUnlocked,
  renameFlagship,
  resolveHyperspaceEncounter,
  selectFleetFormation,
  selectHyperlaneRoute,
} from '../engine/engine';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

interface StarshipQuartersSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
}

export const StarshipQuartersSection: React.FC<StarshipQuartersSectionProps> = ({
  state,
  catalog,
  onRunExpansion,
}) => {
  const frontier = useMemo(() => ensureFrontierState(state), [state]);
  const amenities = useMemo(() => getCabinAmenities(catalog), [catalog]);
  const routes = useMemo(() => getHyperlaneRoutes(catalog), [catalog]);
  const formations = useMemo(() => getFleetFormations(catalog), [catalog]);
  const activeAmenity = useMemo(() => getActiveCabinAmenity(state, catalog), [state, catalog]);
  const activeFormation = useMemo(() => getActiveFleetFormation(state, catalog), [state, catalog]);
  const formationBonuses = useMemo(
    () => getActiveFleetFormationBonuses(state, catalog),
    [state, catalog]
  );
  const fleetComplement = useMemo(() => computeFleetComplementCount(state), [state]);
  const fleetCombatPower = useMemo(() => computeFleetCombatPower(state), [state]);
  const banterLine = useMemo(() => getCrewBanterDispatch(state, catalog), [state, catalog]);
  const maxContracts = useMemo(() => getMaxActiveContracts(state, catalog), [state, catalog]);
  const starshipGate = useMemo(() => checkStarshipHomeAccess(state), [state]);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(frontier.flagshipName);

  const ownsShip = (state.ownedStarshipIds ?? []).length > 0;
  const hasFleetUnits = fleetComplement > 0;
  const locked = !state.alive || Boolean(state.prison) || !starshipGate.allowed;
  const loungeDone = frontier.lastCrewBanterYear === state.currentYear;

  const activeRouteName =
    routes.find((r) => r.id === frontier.selectedRouteId)?.name ?? 'Safe Core';

  const handleSaveName = () => {
    const res = renameFlagship(state, nameDraft);
    onRunExpansion(res, 'confirm');
    if (res.success) setEditingName(false);
  };

  const sectionSubtitle = ownsShip
    ? `${(state.shipCrew ?? []).length} Crew · ${fleetComplement} Fleet Unit${fleetComplement === 1 ? '' : 's'} · ${activeAmenity ? activeAmenity.name : 'Standard Cabin'} · ${frontier.activeContracts.length}/${maxContracts} Manifests`
    : 'Acquire a personal starship or commission a squadron to configure quarters and fleet formations';

  return (
    <CollapsibleSection
      id="frontier-starship-quarters"
      sectionKey="self_ship_quarters"
      defaultOpen
      testId="starship-quarters-section"
      title={ownsShip ? `Ship Quarters: ${frontier.flagshipName}` : 'Ship Quarters & Fleet Formation'}
      subtitle={sectionSubtitle}
      meta={activeFormation ? activeFormation.name : activeRouteName}
      metaAccentClass="text-[#D98A2B]"
      icon={<Rocket className="w-4 h-4 text-[#4EA8DE]" aria-hidden="true" />}
      borderClass="border-[#223042]"
      bgClass="bg-[#111720]"
    >
      <div className="p-4 sm:p-5 space-y-5">
        {/* Flagship Transponder & Complement Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1E2937]">
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  maxLength={36}
                  onChange={(e) => setNameDraft(e.target.value)}
                  aria-label="Flagship Name"
                  className="min-h-[40px] rounded-lg border border-[#38BDF8] bg-[#0B0F14] px-2.5 text-sm font-semibold text-white outline-none w-44 sm:w-56"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="min-h-[40px] px-3 rounded-lg bg-[#D98A2B] text-xs font-bold text-[#090B0E] whitespace-nowrap"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(frontier.flagshipName);
                    setEditingName(false);
                  }}
                  className="min-h-[40px] px-2.5 rounded-lg border border-[#2C3A4F] text-xs text-[#94A3B8] whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#CBD5E1]">
                <span className="font-semibold text-white">
                  {ownsShip ? frontier.flagshipName : 'No Flagship Registered'}
                </span>
                <span className="text-[#64748B]" aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#94A3B8]">
                  {(state.ownedStarshipIds ?? []).length} Ship{(state.ownedStarshipIds ?? []).length === 1 ? '' : 's'}
                  {state.fleetCommand
                    ? ` · ${state.fleetCommand.wingmenCount} Wingmen · Power ${fleetCombatPower}`
                    : ''}
                </span>
                <span className="text-[#64748B]" aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#7DD3FC]">
                  Route: {activeRouteName}
                </span>
              </div>
            )}
          </div>
          {ownsShip && !editingName && (
            <button
              type="button"
              data-testid="rename-flagship-btn"
              onClick={() => {
                setNameDraft(frontier.flagshipName);
                setEditingName(true);
              }}
              className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#253142] bg-[#0D131B] text-xs font-medium text-[#CBD5E1] hover:text-[#D98A2B] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
              title="Rename Flagship"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rename</span>
            </button>
          )}
        </div>

        {/* 1. Fleet Formation Tactical Bonus Selector */}
        <div data-testid="fleet-formation-selector" className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ECEFF4]">
              <Crosshair className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
              Fleet Formation Tactical Bonus
            </span>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {activeFormation
                ? `Active: ${activeFormation.name} · ${fleetComplement} Fleet Unit${fleetComplement === 1 ? '' : 's'}`
                : 'Acquire a ship to deploy formations'}
            </span>
          </div>

          {activeFormation ? (
            <div
              data-testid="active-formation-summary"
              className="rounded-lg border border-[#D98A2B]/35 bg-[#15120D] px-3.5 py-2.5 flex flex-col gap-1"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  {activeFormation.name}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#D98A2B]">
                  {activeFormation.doctrineTag}
                </span>
              </div>
              <div className="font-mono-tabular text-[11px] text-[#E6DFD3] leading-relaxed">
                +{formationBonuses.fleetCombatPowerBonus} Fleet Power
                <span className="text-[#64748B] mx-1.5" aria-hidden="true">·</span>
                {Math.round((1 - formationBonuses.readinessDrainMultiplier) * 100)}% Readiness Saved
                <span className="text-[#64748B] mx-1.5" aria-hidden="true">·</span>
                {formationBonuses.fuelFareMultiplier < 1
                  ? `-${Math.round((1 - formationBonuses.fuelFareMultiplier) * 100)}% Jump Fuel`
                  : 'Standard Fuel'}
                {formationBonuses.smugglingPayoutBonusPct > 0 && (
                  <>
                    <span className="text-[#64748B] mx-1.5" aria-hidden="true">·</span>
                    +{formationBonuses.smugglingPayoutBonusPct}% Cargo Payout
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              Purchase a personal starship in the Shipyard or commission a squadron in Fleet Command to unlock tactical formations.
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {formations.map((formation) => {
              const unlock = isFleetFormationUnlocked(state, formation);
              const active = Boolean(activeFormation && activeFormation.id === formation.id);
              const disabled = locked || !hasFleetUnits || !unlock.unlocked || active;

              return (
                <button
                  key={formation.id}
                  type="button"
                  data-testid={`select-formation-${formation.id}`}
                  disabled={disabled}
                  onClick={() =>
                    onRunExpansion(selectFleetFormation(state, formation.id, catalog), 'confirm')
                  }
                  className={`min-h-[48px] rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-[#D98A2B] bg-[#1A150E] text-white'
                      : unlock.unlocked && hasFleetUnits
                        ? 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#D98A2B]/80 disabled:opacity-50'
                        : 'border-[#1C2532] bg-[#0A0E14] text-[#7D8A9A] opacity-70 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white inline-flex items-center gap-1.5 min-w-0">
                      {!unlock.unlocked && (
                        <Lock className="w-3 h-3 text-[#7D8A9A] shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{formation.name}</span>
                    </span>
                    <span
                      className={`font-mono-tabular text-[10px] whitespace-nowrap shrink-0 ${
                        active
                          ? 'text-[#D98A2B] font-semibold'
                          : unlock.unlocked
                            ? 'text-[#7DD3FC]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {active
                        ? 'Active'
                        : unlock.unlocked
                          ? formation.doctrineTag
                          : `${formation.minFleetUnits}+ Units`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    {formation.subtitle}
                  </p>
                  <div className="font-mono-tabular text-[10px] text-[#D98A2B] mt-1">
                    {formation.effectSummary}
                  </div>
                  {!unlock.unlocked && unlock.reason && (
                    <div className="font-mono-tabular text-[10px] text-[#7D8A9A] mt-0.5">
                      {unlock.reason}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Crew Banter & Ship Lounge Dispatch */}
        <div className="rounded-xl border border-[#243449] bg-[#0D131B] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7DD3FC]">
              <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Onboard Cabin Dispatch</span>
            </div>
            <p className="text-xs text-[#D5E0EC] leading-relaxed">{banterLine}</p>
          </div>
          {ownsShip && (
            <button
              type="button"
              data-testid="host-crew-lounge-btn"
              disabled={locked || loungeDone}
              onClick={() => onRunExpansion(hostCrewLoungeEvening(state, catalog), 'heal')}
              className="min-h-[44px] px-3.5 rounded-lg border border-[#284863] bg-[#0F1E2E] text-xs font-semibold text-[#9ED8FF] hover:border-[#4EA8DE] disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              {loungeDone ? 'Lounge Night Done' : 'Crew Lounge Night'}
            </button>
          )}
        </div>

        {/* 3. Hyperlane Route Profile Selector (Affects Travel Cost, Encounter Odds & Smuggling Bonus) */}
        <div data-testid="hyperlane-route-selector" className="space-y-2 pt-2 border-t border-[#1E2937]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ECEFF4]">
              <Compass className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
              Active Hyperlane Route Profile
            </span>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Applies to your next Holomap jump
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {routes.map((route) => {
              const active = frontier.selectedRouteId === route.id;
              return (
                <button
                  key={route.id}
                  type="button"
                  data-testid={`select-route-${route.id}`}
                  disabled={locked || active}
                  onClick={() =>
                    onRunExpansion(selectHyperlaneRoute(state, route.id, catalog), 'nav')
                  }
                  className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-[#4EA8DE] bg-[#0F2133] text-white'
                      : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#D98A2B] disabled:opacity-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{route.name}</span>
                    <span
                      className={`font-mono-tabular text-[10px] whitespace-nowrap ${
                        active ? 'text-[#7DD3FC] font-semibold' : 'text-[#64748B]'
                      }`}
                    >
                      {active ? 'Selected' : `${Math.round(route.fareMultiplier * 100)}% Fare`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                    {route.subtitle}
                  </p>
                  <div className="font-mono-tabular text-[10px] text-[#D98A2B] mt-1">
                    {Math.round(route.encounterChance * 100)}% Encounter ·{' '}
                    {route.smugglingBonusPct > 0
                      ? `+${route.smugglingBonusPct}% Contraband`
                      : 'Low Heat'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Active Cargo Manifests in Hold */}
        {frontier.activeContracts.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-[#1E2937]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ECEFF4]">
                <Package className="w-3.5 h-3.5 text-[#4EBA87]" aria-hidden="true" />
                Loaded Cargo Manifests ({frontier.activeContracts.length}/{maxContracts})
              </span>
              <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                Jump to destination on Holomap to settle
              </span>
            </div>
            <div className="divide-y divide-[#1E2937] rounded-xl border border-[#223042] bg-[#0D131B]">
              {frontier.activeContracts.map((c) => (
                <div
                  key={c.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {c.cargoName}{' '}
                      <span className="font-mono-tabular text-[#D98A2B]">
                        → {c.destinationPlanetName}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {c.isContraband ? 'Contraband' : 'Licensed Freight'} · Est.{' '}
                      {c.payoutCredits.toLocaleString()} cr · Market ×{c.marketMultiplier}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRunExpansion(abandonSmugglingContract(state, c.id), 'alert')}
                    className="min-h-[40px] px-3 rounded-lg border border-[#5A2D35] bg-[#1D1114] text-[11px] font-semibold text-[#F4A6A6] hover:border-[#E05A6D] whitespace-nowrap shrink-0"
                  >
                    Jettison
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. Onboard Ship Cabin Amenities */}
        <div className="space-y-2 pt-2 border-t border-[#1E2937]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ECEFF4]">
              <Wrench className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
              Onboard Living Quarters Outfit
            </span>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {activeAmenity ? `Installed: ${activeAmenity.name}` : 'None Installed'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {amenities.map((am) => {
              const installed = frontier.cabinAmenityId === am.id;
              const disabled = locked || !ownsShip || installed || state.credits < am.cost;
              return (
                <button
                  key={am.id}
                  type="button"
                  data-testid={`install-cabin-${am.id}`}
                  disabled={disabled}
                  onClick={() =>
                    onRunExpansion(installCabinAmenity(state, am.id, catalog), 'credits')
                  }
                  className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors ${
                    installed
                      ? 'border-[#4EBA87] bg-[#10241C] text-white'
                      : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#D98A2B] disabled:opacity-45'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{am.name}</span>
                    <span
                      className={`font-mono-tabular text-[11px] whitespace-nowrap ${
                        installed ? 'text-[#86EFAC] font-semibold' : 'text-[#D98A2B]'
                      }`}
                    >
                      {installed ? 'Installed' : `${am.cost.toLocaleString()} cr`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">{am.subtitle}</p>
                  <div className="font-mono-tabular text-[10px] text-[#7DD3FC] mt-1">
                    {am.effectSummary}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </CollapsibleSection>
  );
};

// ============================================================================
// INTERACTIVE IN-TRANSIT HYPERSPACE ENCOUNTER MODAL
// ============================================================================

interface HyperspaceEncounterModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  onResolve: (
    res: { state: CharacterState; success: boolean; passed: boolean; message: string }
  ) => void;
}

export const HyperspaceEncounterModal: React.FC<HyperspaceEncounterModalProps> = ({
  state,
  catalog,
  onResolve,
}) => {
  const view = useMemo(
    () => getActiveHyperspaceEncounterView(state, catalog),
    [state, catalog]
  );
  if (!view) return null;

  return (
    <div
      data-testid="hyperspace-encounter-modal"
      data-cinema-theme="hyperspace_jump"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={view.title}
    >
      <div className="cinema-enter-hyperspace w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2D4561] bg-[#0F1622] overflow-hidden shadow-2xl">
        <div className="cinema-header-hyperspace shrink-0 px-5 py-4 border-b border-[#1E2C3E] bg-[#131D2D] overflow-hidden">
          <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular text-[#7DD3FC]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>Hyperspace Transit Alert</span>
            </span>
            <span>
              {view.routeName} → {view.destinationPlanetName}
            </span>
          </div>
          <h2 className="text-lg font-bold text-white mt-1.5">{view.title}</h2>
          {view.hasContraband && (
            <div className="font-mono-tabular text-[11px] text-[#F59E0B] mt-1">
              Contraband Aboard · Smuggler&apos;s Hold &amp; Crew bonuses active
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 max-h-[calc(92dvh-6.5rem)] overflow-y-auto overscroll-y-contain touch-pan-y p-5 space-y-4">
          <p className="text-sm text-[#D5E0EC] leading-relaxed">{view.prompt}</p>

          <div className="space-y-2.5">
            {view.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                data-testid={`hyperspace-choice-${choice.id}`}
                disabled={!choice.canAfford}
                onClick={() =>
                  onResolve(resolveHyperspaceEncounter(state, choice.id, catalog))
                }
                className="min-h-[48px] w-full rounded-xl border border-[#2C4059] bg-[#141E2B] px-4 py-3 text-left hover:border-[#E0A43E] disabled:opacity-45 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs sm:text-sm font-semibold text-white">
                    {choice.label}
                  </span>
                  {choice.checkChancePct !== null ? (
                    <span className="font-mono-tabular text-xs font-semibold text-[#7DD3FC] whitespace-nowrap">
                      {choice.checkChancePct}% Odds
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-xs text-[#4EBA87] whitespace-nowrap">
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      Guaranteed
                    </span>
                  )}
                </div>
                {choice.statCheck && (
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                    Checks {choice.statCheck.stat.toUpperCase()} (Target {choice.statCheck.threshold})
                    {choice.usesSmugglerHold ? ' · Boosted by Smuggler Hold' : ''}
                    {choice.usesDiplomacy ? ' · Boosted by Crew Lounge' : ''}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
