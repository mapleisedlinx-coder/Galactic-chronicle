import { isOutOfActions } from '../../engine/actionPoints';
import { useMemo, useState } from 'react';
import type { DatapadToneKind } from '../../engine/sound';
import {
  computeFleetAggregateModifiers,
  computeFleetCombatPower,
  computeFleetComplementCount,
  computeFleetRepairCost,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getAvailableOfficerCandidates,
  getEffectiveMaxWingmen,
  getFleetCatalogData,
  getFleetFormations,
  getFleetHullCatalogForEra,
  getFleetLoadouts,
  getFleetPatrolDirectives,
  getFleetQuickSorties,
  getFleetTacticalTheaters,
  normalizeFleetLoadouts,
} from '../../engine/engine';
import type { CharacterState, FleetLoadoutSlot, FleetOfficerRole, GameCatalog } from '../../engine/types';
import { getFleetLogisticsReport } from '../../engine/chronicleSystems';

type FleetDeckSubView = 'ops' | 'armada' | 'officers' | 'drydock';

export type FleetDeckCommitFn = (
  next: CharacterState,
  message: string,
  tone?: DatapadToneKind
) => void;

export interface FleetCommandDeckProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: FleetDeckCommitFn;
  defaultOpen?: boolean;
}

export function commitFleetAction(
  onCommitState: FleetDeckCommitFn | undefined,
  res: { state: CharacterState; success: boolean; message: string },
  successTone: DatapadToneKind = 'confirm'
) {
  if (!onCommitState) return;
  onCommitState(res.state, res.message, res.success ? successTone : 'alert');
}

export const LOADOUT_SLOT_LABELS: Record<FleetLoadoutSlot, string> = {
  weapons: 'Weapons Battery',
  defenses: 'Deflector & Hull',
  flightDeck: 'Flight Deck & Drive',
};

export const OFFICER_ROLES_ORDER: { role: FleetOfficerRole; label: string }[] = [
  { role: 'tactician', label: 'Executive Tactician' },
  { role: 'wing_commander', label: 'Wing Commander' },
  { role: 'chief_engineer', label: 'Chief Engineer' },
  { role: 'boarding_captain', label: 'Boarding & Gunnery' },
];

export function useFleetCommandDeck({ state, catalog, onCommitState, defaultOpen = true }: FleetCommandDeckProps) {
    const [subView, setSubView] = useState<FleetDeckSubView>('ops');
    const [callsignInput, setCallsignInput] = useState('');
    const [escortNameInput, setEscortNameInput] = useState('');
    const [renaming, setRenaming] = useState(false);
    const [renameDraft, setRenameDraft] = useState('');
    const [hullFilter, setHullFilter] = useState<'all' | 'escorts' | 'capitals'>('all');

    const fleet = state.fleetCommand;
    const locked = !state.alive || Boolean(state.prison);
    const ageLocked = state.age < 18;
    const noActions = isOutOfActions(state);

    const fleetCatalog = useMemo(() => getFleetCatalogData(), []);
    const eraHulls = useMemo(() => getFleetHullCatalogForEra(state.eraId), [state.eraId]);
    const fleetPower = useMemo(() => computeFleetCombatPower(state), [state]);
    const agg = useMemo(() => computeFleetAggregateModifiers(state), [state]);
    const repairQuote = useMemo(() => computeFleetRepairCost(state), [state]);
    const logistics = useMemo(() => getFleetLogisticsReport(state), [state]);
    const formations = useMemo(() => getFleetFormations(catalog), [catalog]);
    const activeFormation = useMemo(() => getActiveFleetFormation(state, catalog), [state, catalog]);
    const formationBonuses = useMemo(
      () => getActiveFleetFormationBonuses(state, catalog),
      [state, catalog]
    );
    const complementCount = useMemo(() => computeFleetComplementCount(state), [state]);
    const quickSorties = useMemo(() => getFleetQuickSorties(), []);
    const theaters = useMemo(() => getFleetTacticalTheaters(), []);
    const patrolDirectives = useMemo(() => getFleetPatrolDirectives(), []);
    const allLoadouts = useMemo(() => getFleetLoadouts(), []);
    const officerCandidates = useMemo(() => getAvailableOfficerCandidates(state), [state]);

    const currentPlanetName = useMemo(() => {
      return (
        catalog.planets?.find((p) => p.id === state.currentPlanetId)?.name ??
        state.homeworld ??
        'Local Sector'
      );
    }, [catalog.planets, state.currentPlanetId, state.homeworld]);

    const escorts = fleet?.escortShips ?? [];
    const officers = fleet?.officers ?? [];
    const loadouts = fleet ? normalizeFleetLoadouts(fleet) : null;
    const effectiveMaxWingmen = fleet ? getEffectiveMaxWingmen(fleet) : 0;
    const activeBattle = fleet?.activeBattle ?? null;
    const battleStats = fleet?.battleStats ?? {
      sortiesWon: fleet?.missionsCompleted ?? 0,
      majorBattlesWon: 0,
      shipsCaptured: 0,
    };

    const netAnnualFleetFlow = agg.annualPatrolIncome - agg.netAnnualFleetUpkeep;

    const filteredShipyardHulls = useMemo(() => {
      if (hullFilter === 'escorts') {
        return eraHulls.filter((h) => h.category === 'starfighter_squadron' || h.shipClass === 'corvette' || h.shipClass === 'frigate');
      }
      if (hullFilter === 'capitals') {
        return eraHulls.filter((h) => h.category === 'capital_flagship');
      }
      return eraHulls;
    }, [eraHulls, hullFilter]);

    const flagshipCommissionHulls = useMemo(
      () => eraHulls.filter((h) => h.canBeFlagship),
      [eraHulls]
    );

    const activePatrolId = fleet?.patrol?.directiveId ?? 'standby_reserve';
    const activePatrolDef =
      patrolDirectives.find((p) => p.id === activePatrolId) ?? patrolDirectives[0];

    return {
    state,
    catalog,
    onCommitState,
    defaultOpen,
    subView,
    setSubView,
    callsignInput,
    setCallsignInput,
    escortNameInput,
    setEscortNameInput,
    renaming,
    setRenaming,
    renameDraft,
    setRenameDraft,
    hullFilter,
    setHullFilter,
    fleet,
    locked,
    ageLocked,
    noActions,
    fleetCatalog,
    eraHulls,
    fleetPower,
    agg,
    repairQuote,
    logistics,
    formations,
    activeFormation,
    formationBonuses,
    complementCount,
    quickSorties,
    theaters,
    patrolDirectives,
    allLoadouts,
    officerCandidates,
    currentPlanetName,
    escorts,
    officers,
    loadouts,
    effectiveMaxWingmen,
    activeBattle,
    battleStats,
    netAnnualFleetFlow,
    filteredShipyardHulls,
    flagshipCommissionHulls,
    activePatrolId,
    activePatrolDef,
  };
}
