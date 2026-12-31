import {useGameState} from '../context/GameStateContext';
import { DeckTour } from './DeckTour';
import { deckArt } from '../engine/starlight';
import React, { useMemo, useState } from 'react';
import {
  Compass,
  Crosshair,
  Edit3,
  Lock,
  MessageSquare,
  Package,
  Rocket,
  Shield,
  ShieldAlert,
  Sparkles,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import type { CharacterState, GameCatalog, ShipModuleCategory, ShipRoomId } from '../engine/types';
import {
  SHIP_DUTY_STATIONS,
  SHIP_ERRANDS,
  SHIP_ROOM_BLUEPRINTS,
  SHIP_ROOM_UPGRADES,
  assignCrewDutyStation,
  ensureShipInteriorState,
  getAssignableShipRoster,
  getShipConquestReadinessBonuses,
  getShipDeckOperationalBonuses,
  getShipRoomCompanionVignette,
  getShipRoomTier,
  launchShipErrand,
  performShipRoomAction,
  upgradeShipRoom,
} from '../engine/shipInteriorEngine';
import {
  SHIP_REACTOR_FOCUS_MODES,
  abandonSmugglingContract,
  checkStarshipHomeAccess,
  computeFleetCombatPower,
  computeFleetComplementCount,
  computeShieldBayTelemetry,
  computeShipPowerAllocation,
  computeWeaponBayTelemetry,
  ensureFrontierState,
  getActiveCabinAmenity,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getActiveHyperspaceEncounterView,
  getActiveModularShipBonuses,
  getCabinAmenities,
  getCrewBanterDispatch,
  getFleetFormations,
  getHyperlaneRoutes,
  getMaxActiveContracts,
  getShipModularLoadout,
  getShipShieldModules,
  getShipWeaponModules,
  hostCrewLoungeEvening,
  installCabinAmenity,
  installShipModularUpgrade,
  isFleetFormationUnlocked,
  renameFlagship,
  resolveHyperspaceEncounter,
  selectFleetFormation,
  selectHyperlaneRoute,
  setShipReactorFocus,
  unequipShipModularUpgrade,
} from '../engine/engine';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';
import { ShipModuleAndGearSvg, StarshipBlueprintSvg } from './StarshipBlueprintSvg';

// Existing illustrations show the corresponding ship room, not a claim that
// every outfitting option has an exact bespoke physical render.
const amenityDeck: Partial<Record<string,ShipRoomId>> = {
  dejarik_lounge:'holotable',smuggler_hold:'cargo_hold',bacta_bunk:'medbay',
  tinker_bench:'engineering',tactical_war_holotable:'holotable',
  droid_cyber_workbench:'engineering',armored_dynasty_vault:'quarters',
  hydroponic_med_garden:'medbay',
};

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

  const weaponModules = useMemo(() => getShipWeaponModules(catalog), [catalog]);
  const shieldModules = useMemo(() => getShipShieldModules(catalog), [catalog]);
  const ownedShips = useMemo(
    () =>
      (state.ownedStarshipIds ?? [])
        .map((sid) => catalog.starships.find((s) => s.id === sid))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [state.ownedStarshipIds, catalog.starships]
  );

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(frontier.flagshipName);
  const [selectedShipId, setSelectedShipId] = useState<string>(
    () => state.ownedStarshipIds?.[0] ?? ''
  );
  const [moduleTab, setModuleTab] = useState<ShipModuleCategory>('weapon');
  const [targetWeaponSlot, setTargetWeaponSlot] = useState<0 | 1>(0);
  const [targetShieldSlot, setTargetShieldSlot] = useState<0 | 1>(0);
  const shipInterior = useMemo(() => ensureShipInteriorState(state), [state]);
  const [activeShipRoom, setActiveShipRoom] = useState<ShipRoomId>(shipInterior.activeRoomId);

  const activeShipId =
    ownedShips.find((s) => s.id === selectedShipId)?.id ??
    ownedShips[0]?.id ??
    state.ownedStarshipIds?.[0] ??
    null;
  const activeShipObj = useMemo(
    () => ownedShips.find((s) => s.id === activeShipId) ?? null,
    [ownedShips, activeShipId]
  );
  const activeShipLoadout = useMemo(
    () => getShipModularLoadout(state, activeShipId),
    [state, activeShipId]
  );
  const activeShipBonuses = useMemo(
    () => getActiveModularShipBonuses(state, catalog, activeShipId),
    [state, catalog, activeShipId]
  );
  const reactorFocus = frontier.reactorFocus ?? 'balanced';
  const powerAllocation = useMemo(
    () =>
      computeShipPowerAllocation({
        weaponModules: activeShipBonuses.weaponModules,
        shieldModules: activeShipBonuses.shieldModules,
        ship: activeShipObj,
        routeId: frontier.selectedRouteId,
        reactorFocus,
      }),
    [
      activeShipBonuses.weaponModules,
      activeShipBonuses.shieldModules,
      activeShipObj,
      frontier.selectedRouteId,
      reactorFocus,
    ]
  );
  const ownedModuleSet = useMemo(
    () => new Set(frontier.ownedShipModules ?? []),
    [frontier.ownedShipModules]
  );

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
      defaultOpen={false}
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
        <DeckTour key={activeShipRoom} room={activeShipRoom} go={setActiveShipRoom}
          interior={shipInterior}
          save={ownsShip && state.alive ? interior => onRunExpansion({
            state: { ...state, shipInterior: { ...interior, activeRoomId: activeShipRoom } },
            success: true, message: 'Quarters updated.'
          }, 'nav') : undefined}
        />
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

        {/* 1. Modular Starship Weapon & Shield Hardpoint Bays */}
        <div
          data-testid="ship-modular-upgrades"
          className="space-y-3 pb-3 border-b border-[#1E2937]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ECEFF4]">
              <Shield className="w-4 h-4 text-[#4EA8DE] shrink-0" aria-hidden="true" />
              Modular Weapon &amp; Shield Bays
            </span>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              +{activeShipBonuses.firepowerBonus} Firepower · +{activeShipBonuses.shieldCapacityBonus} Shields · +{activeShipBonuses.mitigationPct}% Mitigation
            </span>
          </div>

          {!ownsShip ? (
            <p
              data-testid="ship-modular-empty-state"
              className="text-xs text-[#94A3B8]"
            >
              {starshipGate.allowed
                ? 'Purchase any starship in the Shipyard below to unlock two modular Weapon Bays and two Shield Emitter Bays.'
                : starshipGate.reason}
            </p>
          ) : (
            <>
              {ownedShips.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select Starship">
                  {ownedShips.map((ship) => {
                    const selected = ship.id === activeShipId;
                    return (
                      <button
                        key={ship.id}
                        type="button"
                        data-testid={`select-modular-ship-${ship.id}`}
                        onClick={() => setSelectedShipId(ship.id)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          selected
                            ? 'border-[#4EA8DE] bg-[#0F2133] text-white'
                            : 'border-[#253142] bg-[#0D131B] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {ship.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Interactive Holographic Starship Blueprint */}
              <div data-testid="starship-holographic-blueprint" className="space-y-1.5">
                {(() => {
                  const shipGallery = ownedShips.map((ship) => {
                    const shipBonuses = getActiveModularShipBonuses(state, catalog, ship.id);
                    return {
                      kind: 'svg' as const,
                      svgVariant: 'starship' as const,
                      shipClass: ship.class,
                      shipId: ship.id,
                      shipName: ship.name,
                      weaponCount: shipBonuses.weaponModules.length,
                      shieldRating: Math.min(100, 38 + shipBonuses.shieldCapacityBonus),
                      powerPreset: reactorFocus,
                      title: ship.name,
                      subtitle: `${ship.class} · PWR ${reactorFocus.toUpperCase()}`,
                    };
                  });
                  const activeIdx = Math.max(
                    0,
                    ownedShips.findIndex((s) => s.id === activeShipObj?.id)
                  );
                  return (
                    <StarshipBlueprintSvg
                      shipClass={activeShipObj?.class}
                      shipId={activeShipObj?.id}
                      shipName={activeShipObj?.name ?? frontier.flagshipName}
                      weaponCount={activeShipBonuses.weaponModules.length}
                      shieldRating={Math.min(100, 38 + activeShipBonuses.shieldCapacityBonus)}
                      powerPreset={reactorFocus}
                      lightboxTitle={activeShipObj?.name ?? frontier.flagshipName}
                      lightboxSubtitle={`${activeShipObj?.class ?? 'Flagship'} · PWR ${reactorFocus.toUpperCase()}`}
                      lightboxGallery={shipGallery.length > 0 ? shipGallery : undefined}
                      lightboxIndex={activeIdx}
                    />
                  );
                })()}
              </div>

              {/* Ship Reactor Power Allocation Matrix */}
              <div
                data-testid="ship-power-allocation"
                className="rounded-xl border border-[#223042] bg-[#0B1017] p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ECEFF4]">
                    <Zap className="w-3.5 h-3.5 text-[#D98A2B] shrink-0" aria-hidden="true" />
                    <span>Reactor Power Allocation</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {powerAllocation.totalOutputMw} MW Output
                  </span>
                </div>

                {/* 4-Way Interactive Bus Focus Switcher */}
                <div
                  className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-[#070A0F] border border-[#1B2533]"
                  role="group"
                  aria-label="Reactor Power Allocation Focus"
                >
                  {SHIP_REACTOR_FOCUS_MODES.map((mode) => {
                    const active = reactorFocus === mode.id;
                    const activeStyle =
                      mode.id === 'weapons'
                        ? 'bg-[#D98A2B] text-[#090B0E]'
                        : mode.id === 'shields'
                          ? 'bg-[#4EA8DE] text-[#090B0E]'
                          : mode.id === 'engines'
                            ? 'bg-[#4EBA87] text-[#090B0E]'
                            : 'bg-[#28364A] text-white';
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        data-testid={`reactor-focus-${mode.id}`}
                        disabled={locked || active}
                        onClick={() => onRunExpansion(setShipReactorFocus(state, mode.id), 'nav')}
                        className={`min-h-[44px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? activeStyle
                            : 'text-[#CBD5E1] hover:text-white hover:bg-white/[0.04] disabled:opacity-45'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                {/* 3 Animated Compositor Power Bars (Weapons / Shields / Engines) */}
                <div className="space-y-2.5">
                  {(
                    [
                      {
                        bus: powerAllocation.weapons,
                        barClass: 'bg-gradient-to-r from-[#C26D1F] via-[#E09B3D] to-[#F4D18C]',
                        textClass: powerAllocation.weapons.overcharged
                          ? 'text-[#F4D18C] font-semibold'
                          : 'text-[#D98A2B]',
                      },
                      {
                        bus: powerAllocation.shields,
                        barClass: 'bg-gradient-to-r from-[#2E7EB5] via-[#4EA8DE] to-[#93D5FF]',
                        textClass: powerAllocation.shields.overcharged
                          ? 'text-[#93D5FF] font-semibold'
                          : 'text-[#7DD3FC]',
                      },
                      {
                        bus: powerAllocation.engines,
                        barClass: 'bg-gradient-to-r from-[#2E9165] via-[#4EBA87] to-[#86EFAC]',
                        textClass: powerAllocation.engines.overcharged
                          ? 'text-[#86EFAC] font-semibold'
                          : 'text-[#6EE7B7]',
                      },
                    ] as const
                  ).map(({ bus, barClass, textClass }) => (
                    <div
                      key={bus.key}
                      data-testid={`power-bar-${bus.key}`}
                      data-pct={bus.pct}
                      className="space-y-1"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#E2E8F0] truncate">
                          {bus.label}
                          <span className="text-[#64748B] mx-1.5" aria-hidden="true">·</span>
                          <span className={textClass}>{bus.stateLabel}</span>
                        </span>
                        <span className="font-mono-tabular text-[#CBD5E1] whitespace-nowrap shrink-0">
                          {bus.pct}% · {bus.megawatts} MW
                        </span>
                      </div>
                      <div
                        className="relative h-2.5 w-full rounded-full bg-[#151E2B] border border-[#233143] overflow-hidden"
                        role="progressbar"
                        aria-label={`${bus.label} allocation`}
                        aria-valuenow={bus.pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className={`h-full w-full rounded-full ship-power-fill ship-power-fill-active ${
                            bus.overcharged ? 'ship-power-fill-overcharged' : ''
                          } ${barClass}`}
                          style={{ transform: `scaleX(${Math.max(0.05, bus.pct / 100)})` }}
                        />
                        <div
                          className="pointer-events-none absolute inset-0 grid grid-cols-4"
                          aria-hidden="true"
                        >
                          <span className="border-r border-[#0B1017]/65" />
                          <span className="border-r border-[#0B1017]/65" />
                          <span className="border-r border-[#0B1017]/65" />
                          <span />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-[#94A3B8] leading-snug">
                  {SHIP_REACTOR_FOCUS_MODES.find((m) => m.id === reactorFocus)?.bonusSummary}
                </p>
              </div>

              {/* Active Bay Loadout Slots (2 Weapon Bays + 2 Shield Bays) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {([0, 1] as const).map((slotIdx) => {
                  const mountedId = activeShipLoadout.weaponSlots[slotIdx];
                  const mountedDef = mountedId
                    ? weaponModules.find((w) => w.id === mountedId)
                    : null;
                  const bayStatus = computeWeaponBayTelemetry(slotIdx, mountedDef, reactorFocus);
                  const isTarget = moduleTab === 'weapon' && targetWeaponSlot === slotIdx;
                  return (
                    <div
                      key={`wep-bay-${slotIdx}`}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                        isTarget
                          ? 'border-[#D98A2B] bg-[#19140E]'
                          : 'border-[#253142] bg-[#0D131B]'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`select-weapon-bay-${slotIdx}`}
                        onClick={() => {
                          setModuleTab('weapon');
                          setTargetWeaponSlot(slotIdx);
                        }}
                        className="min-h-[44px] flex-1 min-w-0 text-left space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-[10px] text-[#D98A2B] whitespace-nowrap">
                            Weapon Bay {slotIdx + 1} {isTarget ? '· Target' : ''}
                          </span>
                          <span
                            data-testid={`weapon-bay-status-${slotIdx}`}
                            className={`inline-flex items-center gap-1 font-mono-tabular text-[10px] font-semibold whitespace-nowrap ${
                              bayStatus.statusCode === 'overcharged'
                                ? 'text-[#FDE68A]'
                                : bayStatus.armed
                                  ? 'text-[#86EFAC]'
                                  : 'text-[#7D8A9A]'
                            }`}
                          >
                            <Crosshair
                              className={`w-3 h-3 shrink-0 ${
                                bayStatus.statusCode === 'overcharged'
                                  ? 'weapon-reticle-overcharged text-[#FBBF24]'
                                  : bayStatus.armed
                                    ? 'weapon-reticle-active text-[#4EBA87]'
                                    : 'text-[#64748B]'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{bayStatus.statusLabel}</span>
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-white truncate">
                          {mountedDef ? mountedDef.name : 'Empty Hardpoint'}
                        </div>
                        {mountedDef && (
                          <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                            {mountedDef.effectSummary}
                          </div>
                        )}
                        <div
                          className="h-1.5 w-full rounded-full bg-[#161F2C] overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            data-testid={`weapon-bay-charge-${slotIdx}`}
                            className={`h-full w-full rounded-full ${
                              bayStatus.armed
                                ? `weapon-rail-sweep ${
                                    bayStatus.statusCode === 'overcharged'
                                      ? 'weapon-rail-sweep-overcharged bg-gradient-to-r from-[#D98A2B] via-[#FBBF24] to-[#FEF08A]'
                                      : 'bg-gradient-to-r from-[#2E9165] via-[#4EBA87] to-[#86EFAC]'
                                  }`
                                : 'bg-[#2A374A] transition-transform duration-300'
                            }`}
                            style={{ transform: `scaleX(${bayStatus.chargePct / 100})` }}
                          />
                        </div>
                      </button>
                      {mountedDef && activeShipId && (
                        <button
                          type="button"
                          data-testid={`unequip-weapon-bay-${slotIdx}`}
                          disabled={locked}
                          onClick={() =>
                            onRunExpansion(
                              unequipShipModularUpgrade(state, activeShipId, 'weapon', slotIdx, catalog),
                              'nav'
                            )
                          }
                          className="min-h-[44px] px-2.5 rounded-lg border border-[#3B4657] bg-[#121923] text-[11px] font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white disabled:opacity-45 whitespace-nowrap shrink-0"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  );
                })}

                {([0, 1] as const).map((slotIdx) => {
                  const mountedId = activeShipLoadout.shieldSlots[slotIdx];
                  const mountedDef = mountedId
                    ? shieldModules.find((s) => s.id === mountedId)
                    : null;
                  const bayStatus = computeShieldBayTelemetry(slotIdx, mountedDef, reactorFocus);
                  const isTarget = moduleTab === 'shield' && targetShieldSlot === slotIdx;
                  return (
                    <div
                      key={`shd-bay-${slotIdx}`}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                        isTarget
                          ? 'border-[#4EA8DE] bg-[#0F2133]'
                          : 'border-[#253142] bg-[#0D131B]'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`select-shield-bay-${slotIdx}`}
                        onClick={() => {
                          setModuleTab('shield');
                          setTargetShieldSlot(slotIdx);
                        }}
                        className="min-h-[44px] flex-1 min-w-0 text-left space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-[10px] text-[#7DD3FC] whitespace-nowrap">
                            Shield Bay {slotIdx + 1} {isTarget ? '· Target' : ''}
                          </span>
                          <span
                            data-testid={`shield-bay-status-${slotIdx}`}
                            className={`inline-flex items-center gap-1 font-mono-tabular text-[10px] font-semibold whitespace-nowrap ${
                              bayStatus.statusCode === 'overcharged'
                                ? 'text-[#BAE6FD]'
                                : bayStatus.armed
                                  ? 'text-[#7DD3FC]'
                                  : 'text-[#7D8A9A]'
                            }`}
                          >
                            <Shield
                              className={`w-3 h-3 shrink-0 ${
                                bayStatus.statusCode === 'overcharged'
                                  ? 'weapon-reticle-overcharged text-[#7DD3FC]'
                                  : bayStatus.armed
                                    ? 'weapon-reticle-active text-[#4EA8DE]'
                                    : 'text-[#64748B]'
                              }`}
                              aria-hidden="true"
                            />
                            <span>{bayStatus.statusLabel}</span>
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-white truncate">
                          {mountedDef ? mountedDef.name : 'Empty Emitter'}
                        </div>
                        {mountedDef && (
                          <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                            {mountedDef.effectSummary}
                          </div>
                        )}
                        <div
                          className="h-1.5 w-full rounded-full bg-[#161F2C] overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            data-testid={`shield-bay-charge-${slotIdx}`}
                            className={`h-full w-full rounded-full ${
                              bayStatus.armed
                                ? `shield-rail-sweep ${
                                    bayStatus.statusCode === 'overcharged'
                                      ? 'shield-rail-sweep-overcharged bg-gradient-to-r from-[#2E7EB5] via-[#4EA8DE] to-[#BAE6FD]'
                                      : 'bg-gradient-to-r from-[#26648E] via-[#4EA8DE] to-[#7DD3FC]'
                                  }`
                                : 'bg-[#2A374A] transition-transform duration-300'
                            }`}
                            style={{ transform: `scaleX(${bayStatus.chargePct / 100})` }}
                          />
                        </div>
                      </button>
                      {mountedDef && activeShipId && (
                        <button
                          type="button"
                          data-testid={`unequip-shield-bay-${slotIdx}`}
                          disabled={locked}
                          onClick={() =>
                            onRunExpansion(
                              unequipShipModularUpgrade(state, activeShipId, 'shield', slotIdx, catalog),
                              'nav'
                            )
                          }
                          className="min-h-[44px] px-2.5 rounded-lg border border-[#3B4657] bg-[#121923] text-[11px] font-semibold text-[#CBD5E1] hover:border-[#4EA8DE] hover:text-white disabled:opacity-45 whitespace-nowrap shrink-0"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Weapon / Shield Category Switcher */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0A0E14] border border-[#1E2937]">
                <button
                  type="button"
                  data-testid="ship-module-tab-weapon"
                  onClick={() => setModuleTab('weapon')}
                  className={`flex-1 min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    moduleTab === 'weapon'
                      ? 'bg-[#D98A2B] text-[#090B0E]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Weapon Systems ({weaponModules.length})
                </button>
                <button
                  type="button"
                  data-testid="ship-module-tab-shield"
                  onClick={() => setModuleTab('shield')}
                  className={`flex-1 min-h-[44px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    moduleTab === 'shield'
                      ? 'bg-[#4EA8DE] text-[#090B0E]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Shield Arrays ({shieldModules.length})
                </button>
              </div>

              {/* Module Armory Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {(moduleTab === 'weapon' ? weaponModules : shieldModules).map((mod) => {
                  const targetSlot = moduleTab === 'weapon' ? targetWeaponSlot : targetShieldSlot;
                  const currentSlots =
                    moduleTab === 'weapon'
                      ? activeShipLoadout.weaponSlots
                      : activeShipLoadout.shieldSlots;
                  const mountedSlotIndex = currentSlots.findIndex((id) => id === mod.id);
                  const mountedHere = mountedSlotIndex === targetSlot;
                  const mountedOther = mountedSlotIndex !== -1 && mountedSlotIndex !== targetSlot;
                  const owned = ownedModuleSet.has(mod.id);
                  const disabled =
                    locked || !activeShipId || mountedHere || (!owned && state.credits < mod.price);

                  let statusText = `${mod.price.toLocaleString()} cr`;
                  if (mountedHere) statusText = `Equipped · Bay ${targetSlot + 1}`;
                  else if (mountedOther) statusText = `Move to Bay ${targetSlot + 1}`;
                  else if (owned) statusText = `Owned · Fit Bay ${targetSlot + 1}`;

                  return (
                    <button
                      key={mod.id}
                      type="button"
                      data-testid={`install-ship-module-${mod.id}`}
                      disabled={disabled}
                      onClick={() => {
                        if (!activeShipId) return;
                        onRunExpansion(
                          installShipModularUpgrade(
                            state,
                            activeShipId,
                            moduleTab,
                            mod.id,
                            targetSlot,
                            catalog
                          ),
                          owned ? 'confirm' : 'credits'
                        );
                      }}
                      className={`min-h-[48px] rounded-xl border p-3 text-left transition-colors ${
                        mountedHere
                          ? 'border-[#4EBA87] bg-[#10241C] text-white'
                          : owned
                            ? 'border-[#334A66] bg-[#101A26] text-white hover:border-[#D98A2B] disabled:opacity-50'
                            : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#D98A2B] disabled:opacity-45'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <ShipModuleAndGearSvg
                          id={mod.id}
                          name={mod.name}
                          slot={moduleTab === 'weapon' ? 'weapon_bay' : 'shield_bay'}
                          size={52}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-1">
                            <span className="text-xs font-bold text-white break-words">{mod.name}</span>
                            <span
                              className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${
                                mountedHere
                                  ? 'text-[#86EFAC] font-semibold'
                                  : owned
                                    ? 'text-[#7DD3FC] font-semibold'
                                    : 'text-[#D98A2B]'
                              }`}
                            >
                              {statusText}
                            </span>
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">
                            {mod.manufacturer}
                          </div>
                          <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                            {mod.subtitle}
                          </p>
                          <div className="font-mono-tabular text-[10px] text-[#7DD3FC] mt-1">
                            {mod.effectSummary}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* 2. Fleet Formation Tactical Bonus Selector */}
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

        {/* 2B. Living Ship Interior Hub & Trophy Wall (6 Interactive Decks) */}
        {ownsShip && (() => {
          const roomBlueprint =
            SHIP_ROOM_BLUEPRINTS.find((r) => r.id === activeShipRoom) ?? SHIP_ROOM_BLUEPRINTS[1];
          const roomDone = shipInterior.lastRoomActionYear[roomBlueprint.id] === state.currentYear;
          const roomVignette = getShipRoomCompanionVignette(state, roomBlueprint.id);
          return (
            <div
              data-testid="living-ship-interior-hub"
              className="rounded-xl border border-[#243449] bg-[#0C121B] p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                  <Rocket className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                  <span>Explore Ship Interior &amp; Trophy Wall</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Dejarik Wins: {shipInterior.dejarikWins} · Relics: {shipInterior.trophies.length}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SHIP_ROOM_BLUEPRINTS.map((room) => {
                  const isActive = room.id === roomBlueprint.id;
                  const done = shipInterior.lastRoomActionYear[room.id] === state.currentYear;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      data-testid={`ship-room-btn-${room.id}`}
                      onClick={() => setActiveShipRoom(room.id)}
                      className={`min-h-[42px] rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                        isActive
                          ? 'border-[#E0A43E] bg-[#1A150E] text-white'
                          : 'border-[#213044] bg-[#0F1724] text-[#CBD5E1] hover:border-[#38BDF8]'
                      }`}
                    >
                      <div className="text-[11px] font-bold truncate">{room.title}</div>
                      <div className="font-mono-tabular text-[9.5px] text-[#94A3B8] truncate">
                        {done ? 'Tended this year' : room.deckLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const roomTier = getShipRoomTier(state, roomBlueprint.id);
                const upgradeDef = SHIP_ROOM_UPGRADES.find((u) => u.roomId === roomBlueprint.id);
                const nextCost =
                  upgradeDef && roomTier < 3 ? upgradeDef.upgradeCosts[roomTier as 1 | 2] : 0;
                const assignableRoster = getAssignableShipRoster(state);
                const deckBonuses = getShipDeckOperationalBonuses(state);
                const conquestFeed = getShipConquestReadinessBonuses(state);
                const errandDone = shipInterior.lastErrandYear === state.currentYear;

                return (
                  <>
                    <div className="rounded-xl border border-white/[0.08] bg-[#101824] p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            {roomBlueprint.deckLabel} · Tier {roomTier}/3
                            {upgradeDef ? ` · ${upgradeDef.tierNames[roomTier - 1]}` : ''}
                          </div>
                          <div className="text-xs font-bold text-white">{roomBlueprint.title}</div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {upgradeDef && roomTier < 3 && (
                            <button
                              type="button"
                              data-testid={`upgrade-ship-room-${roomBlueprint.id}`}
                              disabled={locked || state.credits < nextCost}
                              onClick={() =>
                                onRunExpansion(upgradeShipRoom(state, roomBlueprint.id), 'promote')
                              }
                              className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#0F2030] text-xs font-semibold text-[#93D5FF] hover:bg-[#16314A] disabled:opacity-40 whitespace-nowrap"
                            >
                              Refit T{roomTier + 1} ({nextCost.toLocaleString()} cr)
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`ship-room-action-${roomBlueprint.id}`}
                            disabled={locked || roomDone}
                            onClick={() =>
                              onRunExpansion(performShipRoomAction(state, roomBlueprint.id), 'confirm')
                            }
                            className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold disabled:opacity-45 whitespace-nowrap"
                          >
                            {roomDone ? 'Completed This Year' : roomBlueprint.actionLabel}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-relaxed">{roomVignette}</p>
                      {upgradeDef && (
                        <div className="font-mono-tabular text-[10px] text-[#4EBA87]">
                          Deck Perk: {upgradeDef.passiveSummaries[roomTier - 1]}
                        </div>
                      )}
                    </div>

                    {/* Crew Duty Stations */}
                    <div
                      data-testid="ship-duty-stations"
                      className="rounded-xl border border-white/[0.08] bg-[#0A1018] p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-white">Crew Duty Stations</span>
                        <span className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                          {deckBonuses.staffedStationCount}/5 Staffed · Yield x
                          {deckBonuses.errandYieldMult.toFixed(2)}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {SHIP_DUTY_STATIONS.map((station) => {
                          const assignedId = shipInterior.dutyStations?.[station.id] ?? '';
                          return (
                            <label
                              key={station.id}
                              className="rounded-lg border border-[#223042] bg-[#0F1724] p-2 space-y-1 block"
                            >
                              <div className="text-[11px] font-bold text-white">
                                {station.title}
                              </div>
                              <div className="text-[10px] text-[#94A3B8] leading-snug">
                                {station.summary}
                              </div>
                              <select
                                data-testid={`duty-station-select-${station.id}`}
                                disabled={locked || assignableRoster.length === 0}
                                value={assignedId}
                                onChange={(e) =>
                                  onRunExpansion(
                                    assignCrewDutyStation(
                                      state,
                                      station.id,
                                      e.target.value || null
                                    ),
                                    'nav'
                                  )
                                }
                                className="w-full min-h-[40px] rounded-md border border-[#2C3A4F] bg-[#090D14] px-2 text-xs text-[#ECEFF4] outline-none"
                              >
                                <option value="">
                                  {assignableRoster.length === 0
                                    ? 'No Crew / Allies Yet'
                                    : 'Unassigned'}
                                </option>
                                {assignableRoster.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.name} ({opt.roleLabel})
                                  </option>
                                ))}
                              </select>
                            </label>
                          );
                        })}
                      </div>
                      <div
                        data-testid="ship-conquest-readiness-feed"
                        className="border-t border-white/[0.08] pt-2 text-[11px] flex flex-wrap items-baseline justify-between gap-2"
                      >
                        <span className="font-semibold text-[#CBD5E1]">
                          Conquest Readiness Feed ({conquestFeed.upgradedRoomsCount} Refit Bays ·{' '}
                          {conquestFeed.staffedStationsCount}/5 Stations)
                        </span>
                        <span className="font-mono-tabular text-[#86EFAC]">
                          {conquestFeed.upgradedRoomsCount > 0 ||
                          conquestFeed.staffedStationsCount > 0
                            ? [
                                `RTS +${conquestFeed.rtsFleetAttackPct}% ATK / +${conquestFeed.rtsFleetDefensePct}% DEF`,
                                conquestFeed.rtsIonCooldownScale < 1
                                  ? `Ion CD x${conquestFeed.rtsIonCooldownScale.toFixed(2)}`
                                  : null,
                                `Squad +${conquestFeed.xcomAimBonus} Aim / +${conquestFeed.xcomHpBonus} HP${conquestFeed.xcomDamageBonus > 0 ? ` / +${conquestFeed.xcomDamageBonus} Dmg` : ''}`,
                                conquestFeed.xcomExtraMedkits > 0
                                  ? `+${conquestFeed.xcomExtraMedkits} Medkit`
                                  : null,
                                conquestFeed.xcomExtraGrenades > 0
                                  ? `+${conquestFeed.xcomExtraGrenades} Grenade`
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : 'Refit compartments or staff duty stations to feed orbital RTS & ground XCOM conquest buffs.'}
                        </span>
                      </div>
                    </div>

                    {/* Ship Errands & Sector Dispatches */}
                    <div
                      data-testid="ship-errands-panel"
                      className="rounded-xl border border-white/[0.08] bg-[#0A1018] p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          Personal Ship Errands (1 Action / Year)
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#E0A43E]">
                          Completed: {shipInterior.errandsCompleted ?? 0}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {SHIP_ERRANDS.map((errand) => {
                          const disabled =
                            locked ||
                            errandDone ||
                            state.actionsRemaining < errand.apCost ||
                            state.credits < errand.costCredits;
                          return (
                            <button
                              key={errand.id}
                              type="button"
                              data-testid={`launch-ship-errand-${errand.id}`}
                              disabled={disabled}
                              onClick={() =>
                                onRunExpansion(
                                  launchShipErrand(state, errand.id),
                                  'credits',
                                  'hazard'
                                )
                              }
                              className="min-h-[48px] rounded-lg border border-[#253142] bg-[#0F1724] p-2.5 text-left hover:border-[#4EBA87] disabled:opacity-45 space-y-0.5"
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-xs font-bold text-white truncate">
                                  {errand.title}
                                </span>
                                <span className="font-mono-tabular text-[10px] text-[#4EBA87] shrink-0">
                                  {errandDone
                                    ? 'Done'
                                    : `${errand.rewardCreditsMin.toLocaleString()}–${errand.rewardCreditsMax.toLocaleString()} cr`}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#94A3B8] leading-snug">
                                {errand.subtitle}
                              </p>
                              <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                                Risk: {errand.riskLevel} · Fuel {errand.costCredits} cr
                                {errand.safeForAutopilot ? ' · Autopilot-Safe' : ''}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Bulkhead Trophy Wall */}
                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold text-[#FDE68A]">
                        <Trophy className="w-3 h-3" aria-hidden="true" />
                        <span>Bulkhead Trophy Wall ({shipInterior.trophies.length})</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {shipInterior.trophies.slice(0, 6).map((t) => (
                          <div
                            key={t.id}
                            className="rounded-lg border border-white/[0.07] bg-[#090F17] px-2.5 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">
                                {t.title}
                              </div>
                              <div className="text-[10px] text-[#94A3B8] truncate">{t.origin}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          );
        })()}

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
                  <div className="flex items-start gap-2.5">
                    {amenityDeck[am.id] && <img src={deckArt(amenityDeck[am.id]!)} alt=""
                      data-testid={'cabin-art-'+am.id} data-room={amenityDeck[am.id]}
                      loading="lazy" decoding="async" className="w-20 h-14 object-cover rounded-md border border-white/10 shrink-0"/>}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-1">
                        <span className="text-xs font-bold text-white break-words">{am.name}</span>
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
                    </div>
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
    res: { state: CharacterState; success: boolean; passed: boolean; message: string;neutral?:true }
  ) => void;
}

export const HyperspaceEncounterModal: React.FC<HyperspaceEncounterModalProps> = ({
  state,
  catalog,
  onResolve,
}) => {
  const {latestStateRef,showFeedback}=useGameState();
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
                onClick={() => {
                  if(latestStateRef.current!==state){showFeedback('The voyage has changed. Review the current options.');return;}
                  const result=resolveHyperspaceEncounter(state,choice.ticket,catalog);
                  if(result.success)onResolve(result);else showFeedback(result.message);
                }}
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
