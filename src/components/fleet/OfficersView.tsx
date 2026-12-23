import { RefreshCw, Users } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import {
  OFFICER_RANK_LABELS,
  dismissFleetOfficer,
  recruitFleetOfficer,
  refreshOfficerRecruitPool,
} from '../../engine/engine';
import { OFFICER_ROLES_ORDER, commitFleetAction } from './useFleetCommandDeck';
import type { useFleetCommandDeck } from './useFleetCommandDeck';

type Props = Pick<ReturnType<typeof useFleetCommandDeck>,
  | 'state'
  | 'onCommitState'
  | 'subView'
  | 'fleet'
  | 'locked'
  | 'ageLocked'
  | 'fleetCatalog'
  | 'agg'
  | 'officerCandidates'
  | 'officers'
>;

const ROLE_TACTICAL_EFFECT: Record<string, string> = {
  tactician: 'Live RTS: +20 Starting CP · +12% Firepower Coordination',
  wing_commander: 'Live RTS: +2 Interceptor Wing Reserves · Dogfight Screening',
  chief_engineer: 'Live RTS: +15% Shield Arc Capacity · Drydock Repair Discount',
  boarding_captain: 'Live RTS: +20% Hardpoint Breach & Prize Capture Lock',
};

export function OfficersView({ panel }: { panel: Props }) {
  const {
    state,
    onCommitState,
    subView,
    fleet,
    locked,
    ageLocked,
    fleetCatalog,
    agg,
    officerCandidates,
    officers,
  } = panel;
  if (!fleet) return null;

  return (
    <>
              {subView === 'officers' && (
                <div className="space-y-3" data-testid="fleet-view-officers">
                  <div className="rounded-lg border border-white/[0.1] bg-[#0D131B] p-3.5 space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-[#ECEFF4]">
                          Bridge Officers & Squadron Aces ({officers.length}/{fleetCatalog.maxOfficers})
                        </h4>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          Staff Power +{agg.officerPowerTotal} · Edge +{agg.tacticalEdgeBonus} ·
                          Salaries -{agg.totalOfficerSalaries.toLocaleString()} cr/yr
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {OFFICER_ROLES_ORDER.map((slot) => {
                        const assigned = officers.find((o) => o.role === slot.role);
                        const rtsRoleEffect = ROLE_TACTICAL_EFFECT[slot.role] ?? '';
                        return (
                          <div
                            key={slot.role}
                            className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2"
                          >
                            <div>
                              <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                                {slot.label}
                              </div>
                              {assigned ? (
                                <>
                                  <div className="text-sm font-bold text-[#ECEFF4] mt-0.5">
                                    {OFFICER_RANK_LABELS[assigned.rank]} {assigned.name}
                                  </div>
                                  <div className="text-xs text-[#96A3B3]">
                                    {assigned.species} · {assigned.traitName}
                                  </div>
                                  <div className="font-mono-tabular text-[11px] text-[#7DD3FC] mt-1">
                                    XP {assigned.xp} · {assigned.battlesFought} Actions · -
                                    {assigned.annualSalary.toLocaleString()} cr/yr
                                  </div>
                                  {rtsRoleEffect && (
                                    <div className="font-mono-tabular text-[10px] text-[#86EFAC] mt-0.5">
                                      {rtsRoleEffect}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <>
                                  <div className="text-xs text-[#64748B] mt-1">
                                    Billet Vacant — Recruit from Academy Dossiers below.
                                  </div>
                                  {rtsRoleEffect && (
                                    <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">
                                      Unlocks: {rtsRoleEffect}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                            {assigned && (
                              <button
                                type="button"
                                disabled={locked || ageLocked}
                                onClick={() =>
                                  commitFleetAction(
                                    onCommitState,
                                    dismissFleetOfficer(state, assigned.id),
                                    'confirm'
                                  )
                                }
                                className="min-h-[40px] w-full rounded-md border border-white/[0.1] bg-[#141C26] text-xs font-semibold text-[#CBD5E1] hover:border-[#F07171] disabled:opacity-45"
                              >
                                Relieve Officer
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Candidate Pool */}
                  <CollapsibleSection
                    sectionKey="path_fleet_officer_pool"
                    defaultOpen
                    compact
                    testId="fleet-officer-pool-section"
                    title="Officer Academy Recruitment Pool"
                    subtitle="Officers gain veteran ranks through sorties and battles, scaling all passive bonuses"
                    meta={`${officerCandidates.length} Dossiers`}
                    metaAccentClass="text-[#7DD3FC]"
                    icon={<Users className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                    borderClass="border-white/[0.1]"
                    bgClass="bg-[#0D131B]"
                  >
                    <div className="p-3.5 space-y-3">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={
                            locked ||
                            ageLocked ||
                            fleet.lastOfficerRefreshYear === state.currentYear ||
                            state.credits < 800
                          }
                          onClick={() =>
                            commitFleetAction(
                              onCommitState,
                              refreshOfficerRecruitPool(state),
                              'confirm'
                            )
                          }
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0A0F16] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#D98A2B] disabled:opacity-45 whitespace-nowrap"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {fleet.lastOfficerRefreshYear === state.currentYear
                              ? 'Refreshed This Year'
                              : 'Refresh Pool (800 cr)'}
                          </span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {officerCandidates.map((cand) => {
                          const roleTaken = officers.some((o) => o.role === cand.role);
                          const canHire =
                            !locked &&
                            !ageLocked &&
                            !roleTaken &&
                            officers.length < fleetCatalog.maxOfficers &&
                            state.credits >= cand.hireCost;
                          return (
                            <div
                              key={cand.id}
                              className="rounded-lg border border-white/[0.08] bg-[#0A0F16] p-3 flex flex-col justify-between gap-2.5"
                            >
                              <div className="space-y-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <div className="text-sm font-semibold text-[#ECEFF4]">
                                    {cand.name}
                                  </div>
                                  <span className="font-mono-tabular text-[10px] text-[#D98A2B] shrink-0">
                                    {cand.roleLabel}
                                  </span>
                                </div>
                                <div className="text-xs text-[#96A3B3]">
                                  {cand.species} · {cand.traitName}
                                </div>
                                <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                                  +{cand.combatPowerBonus} Power · +{cand.tacticalEdgeBonus} Edge
                                  {cand.repairDiscountPct > 0
                                    ? ` · -${cand.repairDiscountPct}% Repairs`
                                    : ''}
                                  {cand.captureChanceBonus > 0
                                    ? ` · +${cand.captureChanceBonus}% Capture`
                                    : ''}
                                  {cand.upkeepDiscountPct > 0
                                    ? ` · -${cand.upkeepDiscountPct}% Upkeep`
                                    : ''}
                                </div>
                                <div className="font-mono-tabular text-[10px] text-[#8FA0B5]">
                                  Salary -{cand.annualSalary.toLocaleString()} cr/yr
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={!canHire}
                                data-testid={`hire-officer-${cand.role}`}
                                onClick={() =>
                                  commitFleetAction(
                                    onCommitState,
                                    recruitFleetOfficer(state, cand.id),
                                    'victory'
                                  )
                                }
                                className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                                  !canHire
                                    ? 'border border-white/[0.08] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                                    : 'bg-[#D98A2B] text-[#090B0E] hover:bg-[#E59C40]'
                                }`}
                              >
                                {roleTaken
                                  ? 'Billet Filled'
                                  : `Hire Officer (${cand.hireCost.toLocaleString()} cr)`}
                              </button>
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
