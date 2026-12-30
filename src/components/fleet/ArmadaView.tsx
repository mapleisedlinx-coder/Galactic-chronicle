import { Anchor, Crown } from 'lucide-react';
import { StarshipBlueprintSvg } from '../StarshipBlueprintSvg';
import { CollapsibleSection } from '../CollapsibleSection';
import {
  acquireTaskForceShip,
  checkFactionRequisitionEligibility,
  promoteEscortToFlagship,
  repairSingleEscortHull,
  scrapTaskForceEscort,
} from '../../engine/engine';
import { commitFleetAction } from './useFleetCommandDeck';
import type { useFleetCommandDeck } from './useFleetCommandDeck';

type Props = Pick<ReturnType<typeof useFleetCommandDeck>,
  | 'state'
  | 'onCommitState'
  | 'subView'
  | 'escortNameInput'
  | 'setEscortNameInput'
  | 'hullFilter'
  | 'setHullFilter'
  | 'locked'
  | 'ageLocked'
  | 'fleetCatalog'
  | 'eraHulls'
  | 'agg'
  | 'escorts'
  | 'filteredShipyardHulls'
>;

export function ArmadaView({ panel }: { panel: Props }) {
  const {
    state,
    onCommitState,
    subView,
    escortNameInput,
    setEscortNameInput,
    hullFilter,
    setHullFilter,
    locked,
    ageLocked,
    fleetCatalog,
    eraHulls,
    agg,
    escorts,
    filteredShipyardHulls,
  } = panel;

  return (
    <>
              {subView === 'armada' && (
                <div className="space-y-3" data-testid="fleet-view-armada">
                  {/* Active Task Force Escorts */}
                  <div className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#ECEFF4]">
                          Task Force Escort Roster ({escorts.length}/{fleetCatalog.maxEscorts})
                        </h4>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          Escort Power +{agg.escortPowerTotal} · Escort Upkeep -
                          {agg.totalEscortUpkeep.toLocaleString()} cr/yr
                        </div>
                      </div>
                    </div>

                    {escorts.length === 0 ? (
                      <p className="text-xs text-[#8FA0B5] py-2">
                        No escort vessels assigned yet. Purchase or requisition era hulls below, or capture enemy ships during Tactical Naval Battles.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/[0.08]">
                        {escorts.map((ship) => {
                          const hullDef = eraHulls.find((h) => h.id === ship.hullId);
                          const canPromote = Boolean(hullDef?.canBeFlagship);
                          return (
                            <div
                              key={ship.id}
                              data-testid={`escort-row-${ship.id}`}
                              className="py-2.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <StarshipBlueprintSvg shipName={ship.hullName} shipId={ship.hullId} shipClass={hullDef?.shipClass} compact className="w-full sm:w-36 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-[#ECEFF4] truncate">
                                  {ship.name}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                                  {ship.hullName} · Power +{ship.power} · Integrity{' '}
                                  <span
                                    className={
                                      ship.integrity >= 70
                                        ? 'text-[#4EBA87]'
                                        : ship.integrity >= 40
                                          ? 'text-[#E0A43E]'
                                          : 'text-[#F07171]'
                                    }
                                  >
                                    {ship.integrity}%
                                  </span>{' '}
                                  · -{ship.annualUpkeep.toLocaleString()} cr/yr ·{' '}
                                  {ship.acquiredVia === 'captured'
                                    ? 'Captured Prize'
                                    : ship.acquiredVia === 'requisitioned'
                                      ? 'Requisitioned'
                                      : 'Purchased'}
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-1.5 shrink-0">
                                {ship.integrity < 100 && (
                                  <button
                                    type="button"
                                    disabled={locked || ageLocked}
                                    onClick={() =>
                                      commitFleetAction(
                                        onCommitState,
                                        repairSingleEscortHull(state, ship.id),
                                        'confirm'
                                      )
                                    }
                                    className="min-h-[40px] rounded-md border border-[#4EBA87]/50 bg-[#0C1915] px-2.5 text-xs font-semibold text-[#9BEBC5] whitespace-nowrap disabled:opacity-45"
                                  >
                                    Repair
                                  </button>
                                )}
                                {canPromote && (
                                  <button
                                    type="button"
                                    disabled={locked || ageLocked}
                                    onClick={() =>
                                      commitFleetAction(
                                        onCommitState,
                                        promoteEscortToFlagship(state, ship.id),
                                        'victory'
                                      )
                                    }
                                    className="min-h-[40px] rounded-md border border-[#6BA8D9]/50 bg-[#0F2233] px-2.5 text-xs font-semibold text-[#7DD3FC] whitespace-nowrap inline-flex items-center gap-1 disabled:opacity-45"
                                  >
                                    <Crown className="w-3 h-3" aria-hidden="true" />
                                    <span>Set Flagship</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={locked || ageLocked}
                                  onClick={() =>
                                    commitFleetAction(
                                      onCommitState,
                                      scrapTaskForceEscort(state, ship.id),
                                      'confirm'
                                    )
                                  }
                                  className="min-h-[40px] rounded-md border border-[#F07171]/40 bg-[#1F1215] px-2.5 text-xs font-semibold text-[#F5A3A3] whitespace-nowrap"
                                >
                                  Scrap
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Era Shipyard & Faction Requisition Bay */}
                  <CollapsibleSection
                    sectionKey="path_fleet_shipyard_bay"
                    defaultOpen
                    compact
                    testId="fleet-shipyard-bay"
                    title="Era Shipyard & Requisition Bay"
                    subtitle="Expand your Task Force by purchasing hulls or submitting faction requisitions"
                    meta={`${eraHulls.length} Era Hulls`}
                    metaAccentClass="text-[#D98A2B]"
                    icon={<Anchor className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 space-y-3">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={24}
                          value={escortNameInput}
                          onChange={(e) => setEscortNameInput(e.target.value)}
                          placeholder="Optional Escort Vessel Name (e.g. Tantive V)"
                          className="min-h-[44px] flex-1 rounded-lg border border-white/[0.1] bg-[#0A0F16] px-3 text-xs text-[#ECEFF4] placeholder-[#64748B] focus:border-[#D98A2B] focus:outline-none"
                        />
                        <div className="flex gap-1 p-1 rounded-lg border border-white/[0.08] bg-[#0A0F16]">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'escorts', label: 'Escorts' },
                              { id: 'capitals', label: 'Capitals' },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setHullFilter(f.id)}
                              className={`min-h-[36px] rounded px-3 text-xs font-semibold whitespace-nowrap ${
                                hullFilter === f.id
                                  ? 'bg-[#D98A2B] text-[#090B0E]'
                                  : 'text-[#96A3B3] hover:text-[#ECEFF4]'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredShipyardHulls.map((hull) => {
                          const full = escorts.length >= fleetCatalog.maxEscorts;
                          const reqCheck = checkFactionRequisitionEligibility(state, hull);
                          const canBuy = !locked && !ageLocked && !full && state.credits >= hull.cost;
                          const canReq =
                            !locked &&
                            !ageLocked &&
                            !full &&
                            reqCheck.eligible &&
                            state.credits >= reqCheck.cost;
                          return (
                            <div
                              key={hull.id}
                              className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2.5"
                            >
                              <div className="space-y-1">
                                <StarshipBlueprintSvg shipName={hull.name} shipId={hull.id} shipClass={hull.shipClass} compact className="w-full" />
                                <div className="flex items-start justify-between gap-2">
                                  <div className="text-sm font-semibold text-[#ECEFF4]">
                                    {hull.name}
                                  </div>
                                  <span className="font-mono-tabular text-xs text-[#7DD3FC] shrink-0">
                                    +{hull.escortPower} Pwr
                                  </span>
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                                  {hull.roleTag} · -
                                  {Math.round(hull.annualUpkeep * 0.75).toLocaleString()} cr/yr
                                </div>
                                <p className="text-xs text-[#8FA0B5] leading-snug">{hull.flavor}</p>
                                {!reqCheck.eligible && (
                                  <div className="text-[10px] text-[#7B8BA0]">
                                    Requisition: {reqCheck.reason}
                                  </div>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={!canBuy}
                                  data-testid={`buy-escort-${hull.id}`}
                                  onClick={() => {
                                    const res = acquireTaskForceShip(
                                      state,
                                      hull.id,
                                      'purchased',
                                      escortNameInput
                                    );
                                    commitFleetAction(onCommitState, res, 'victory');
                                    if (res.success) setEscortNameInput('');
                                  }}
                                  className={`min-h-[44px] flex-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                                    !canBuy
                                      ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                      : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                                  }`}
                                >
                                  {full ? 'Armada Full' : `Buy (${hull.cost.toLocaleString()})`}
                                </button>
                                <button
                                  type="button"
                                  disabled={!canReq}
                                  data-testid={`req-escort-${hull.id}`}
                                  onClick={() => {
                                    const res = acquireTaskForceShip(
                                      state,
                                      hull.id,
                                      'requisitioned',
                                      escortNameInput
                                    );
                                    commitFleetAction(onCommitState, res, 'victory');
                                    if (res.success) setEscortNameInput('');
                                  }}
                                  className={`min-h-[44px] flex-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                                    !canReq
                                      ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                      : 'border border-[#6BA8D9]/60 bg-[#0F2233] text-[#7DD3FC] hover:bg-[#16314A]'
                                  }`}
                                >
                                  Req ({reqCheck.cost.toLocaleString()})
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </CollapsibleSection>
                </div>
              )}
    </>
  );
}
