import { Wrench } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import {
  installFleetLoadout,
  recruitSquadronWingman,
  repairFleetDrydock,
  upgradeFleetHull,
} from '../../engine/engine';
import type { FleetLoadoutSlot } from '../../engine/types';
import { LOADOUT_SLOT_LABELS, commitFleetAction } from './useFleetCommandDeck';
import type { useFleetCommandDeck } from './useFleetCommandDeck';

type Props = Pick<ReturnType<typeof useFleetCommandDeck>,
  | 'state'
  | 'onCommitState'
  | 'subView'
  | 'fleet'
  | 'locked'
  | 'ageLocked'
  | 'agg'
  | 'repairQuote'
  | 'allLoadouts'
  | 'loadouts'
  | 'effectiveMaxWingmen'
>;

export function DrydockView({ panel }: { panel: Props }) {
  const {
    state,
    onCommitState,
    subView,
    fleet,
    locked,
    ageLocked,
    agg,
    repairQuote,
    allLoadouts,
    loadouts,
    effectiveMaxWingmen,
  } = panel;
  if (!fleet) return null;

  return (
    <>
              {subView === 'drydock' && (
                <div className="space-y-3" data-testid="fleet-view-drydock">
                  {/* Repairs, Wingmen & Hull Refit */}
                  <div className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 space-y-3">
                    <div>
                      <h4 className="text-sm font-bold text-[#ECEFF4]">
                        Orbital Drydock & Squadron Replenishment
                      </h4>
                      <div className="font-mono-tabular text-[11px] text-[#96A3B3] mt-0.5">
                        Readiness {fleet.readiness}% · Damaged Escorts {repairQuote.damagedEscorts}{' '}
                        {repairQuote.discountPct > 0
                          ? `· Engineer/Hangar Discount -${repairQuote.discountPct}%`
                          : ''}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        data-testid="drydock-repair-all-btn"
                        disabled={
                          locked ||
                          ageLocked ||
                          repairQuote.totalCost <= 0 ||
                          state.credits < repairQuote.totalCost
                        }
                        onClick={() =>
                          commitFleetAction(onCommitState, repairFleetDrydock(state), 'confirm')
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          locked ||
                          ageLocked ||
                          repairQuote.totalCost <= 0 ||
                          state.credits < repairQuote.totalCost
                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#4EBA87] text-[#090B0E] hover:bg-[#66CC9B]'
                        }`}
                      >
                        {repairQuote.totalCost <= 0
                          ? 'Fleet at 100%'
                          : `Repair Fleet (${repairQuote.totalCost.toLocaleString()} cr)`}
                      </button>

                      <button
                        type="button"
                        data-testid="drydock-recruit-wingman-btn"
                        disabled={
                          locked ||
                          ageLocked ||
                          fleet.wingmenCount >= effectiveMaxWingmen ||
                          state.credits < 2400
                        }
                        onClick={() =>
                          commitFleetAction(onCommitState, recruitSquadronWingman(state), 'confirm')
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          locked ||
                          ageLocked ||
                          fleet.wingmenCount >= effectiveMaxWingmen ||
                          state.credits < 2400
                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'border border-[#6BA8D9]/60 bg-[#0F2233] text-[#7DD3FC] hover:bg-[#16314A]'
                        }`}
                      >
                        {fleet.wingmenCount >= effectiveMaxWingmen
                          ? `Full Pilots (${fleet.wingmenCount}/${effectiveMaxWingmen})`
                          : 'Recruit Wingman (2,400 cr)'}
                      </button>

                      <button
                        type="button"
                        data-testid="drydock-upgrade-hull-btn"
                        disabled={
                          locked ||
                          ageLocked ||
                          fleet.upgradeLevel >= 3 ||
                          state.credits < (fleet.upgradeLevel === 1 ? 12000 : 26000)
                        }
                        onClick={() =>
                          commitFleetAction(onCommitState, upgradeFleetHull(state), 'victory')
                        }
                        className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          locked ||
                          ageLocked ||
                          fleet.upgradeLevel >= 3 ||
                          state.credits < (fleet.upgradeLevel === 1 ? 12000 : 26000)
                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                        }`}
                      >
                        {fleet.upgradeLevel >= 3
                          ? 'Hull Maxed (Mk III)'
                          : `Refit Mk ${fleet.upgradeLevel + 1} (${(
                              fleet.upgradeLevel === 1 ? 12000 : 26000
                            ).toLocaleString()} cr)`}
                      </button>
                    </div>
                  </div>

                  {/* 3 Modular Loadout Slots */}
                  <CollapsibleSection
                    sectionKey="path_fleet_modular_loadouts"
                    defaultOpen
                    compact
                    testId="fleet-loadouts-section"
                    title="Modular Capital & Squadron Subsystems"
                    subtitle="Buy once and swap freely across Weapons, Deflector & Flight Deck bays"
                    meta={`+${agg.loadoutPowerTotal} Power`}
                    metaAccentClass="text-[#7DD3FC]"
                    icon={<Wrench className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 space-y-4">
                      {(['weapons', 'defenses', 'flightDeck'] as FleetLoadoutSlot[]).map((slot) => {
                        const slotItems = allLoadouts.filter((l) => l.slot === slot);
                        const equippedId = loadouts?.[slot] ?? null;
                        return (
                          <div key={slot} className="space-y-2">
                            <div className="font-mono-tabular text-xs font-semibold text-[#D98A2B]">
                              {LOADOUT_SLOT_LABELS[slot]}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {slotItems.map((item) => {
                                const isEquipped = equippedId === item.id;
                                const isOwned = loadouts?.ownedIds.includes(item.id) ?? false;
                                const cost = isOwned ? 0 : item.cost;
                                const canInstall =
                                  !locked && !ageLocked && !isEquipped && state.credits >= cost;
                                return (
                                  <div
                                    key={item.id}
                                    className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${
                                      isEquipped
                                        ? 'border-[#D98A2B] bg-[#1A150E]'
                                        : 'border-white/[0.08] bg-[#0A0F16]'
                                    }`}
                                  >
                                    <div className="space-y-1">
                                      <div className="text-xs font-bold text-[#ECEFF4]">
                                        {item.name}
                                      </div>
                                      <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                                        {item.summary}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={!canInstall}
                                      data-testid={`install-loadout-${item.id}`}
                                      onClick={() =>
                                        commitFleetAction(
                                          onCommitState,
                                          installFleetLoadout(state, item.id),
                                          'confirm'
                                        )
                                      }
                                      className={`min-h-[40px] w-full rounded-md px-2.5 text-xs font-semibold whitespace-nowrap ${
                                        isEquipped
                                          ? 'border border-[#D98A2B]/60 bg-[#261E13] text-[#F4D18C] cursor-default'
                                          : !canInstall
                                            ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                            : isOwned
                                              ? 'border border-[#6BA8D9]/60 bg-[#0F2233] text-[#7DD3FC]'
                                              : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                                      }`}
                                    >
                                      {isEquipped
                                        ? 'Equipped'
                                        : isOwned
                                          ? 'Equip'
                                          : `Install (${cost.toLocaleString()} cr)`}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CollapsibleSection>
                </div>
              )}
    </>
  );
}
