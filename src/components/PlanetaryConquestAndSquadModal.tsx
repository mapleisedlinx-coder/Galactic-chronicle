import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Globe2,
  HeartPulse,
  Rocket,
  Shield,
  Swords,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { CharacterState, GameCatalog, VeteranClassId } from '../engine/types';
import {
  abandonPlanetaryConquest,
  assignVeteranClass,
  ensureSagaExpansionState,
  getSagaCombatBonuses,
  healVeteranInMedbay,
  recruitVeteranTrooper,
  SAGA_EXPANSION_CATALOG,
  startPlanetaryConquest,
  toggleVeteranDeployment,
} from '../engine/sagaExpansionEngine';
import { getFactionById } from '../engine/engine';
import { playDatapadTone } from '../engine/sound';

interface PlanetaryConquestAndSquadModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialTab?: 'conquest' | 'squad';
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onLaunchConquestBattle: (stage: 'orbital_blockade' | 'ground_assault', planetId: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const PlanetaryConquestAndSquadModal: React.FC<PlanetaryConquestAndSquadModalProps> = ({
  open,
  state,
  catalog,
  initialTab = 'conquest',
  onCommitState,
  onLaunchConquestBattle,
  onClose,
  breadcrumbBar,
}) => {
  const [tab, setTab] = useState<'conquest' | 'squad'>(initialTab);
  const [notice, setNotice] = useState<string | null>(null);

  const saga = useMemo(() => ensureSagaExpansionState(state, catalog), [state, catalog]);
  const bonuses = useMemo(() => getSagaCombatBonuses(state), [state]);

  const hostileTargets = useMemo(() => {
    const overrides = state.galacticState?.planetControlOverrides ?? {};
    return catalog.planets
      .map((p) => {
        const ctrlId = overrides[p.id] ?? p.controlling_faction_by_era[state.eraId] ?? 'independent';
        return {
          planet: p,
          ctrlId,
          ctrlName: getFactionById(catalog, ctrlId)?.shortName ?? ctrlId,
        };
      })
      .filter((entry) => entry.ctrlId !== state.factionId)
      .slice(0, 14);
  }, [catalog, state.eraId, state.factionId, state.galacticState?.planetControlOverrides]);

  if (!open) return null;

  const conq = saga.activeConquest;
  const activeCount = saga.veteranSquad.filter((t) => t.activeInSquad && t.woundedYearsRemaining === 0).length;

  const handleStartConquest = (planetId: string) => {
    const res = startPlanetaryConquest(state, catalog, planetId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('hyperspace');
      onCommitState(res.state, res.message);
      if (res.triggerSpaceConquest) {
        onLaunchConquestBattle('orbital_blockade', planetId);
        onClose();
      }
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Planetary Conquest & Veteran XCOM Squad"
      data-testid="planetary-conquest-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>
        {breadcrumbBar}

        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              War Room · {saga.conqueredPlanetIds.length} Worlds Conquered · {activeCount}/3 Veterans Ready ·{' '}
              {state.credits.toLocaleString()} cr
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Planetary Conquest &amp; Veteran Strike Squad
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close War Room"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="shrink-0 px-4 py-2.5 sm:px-5 border-b border-[#182230] flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            data-testid="warroom-tab-conquest"
            onClick={() => {
              playDatapadTone('nav');
              setTab('conquest');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'conquest'
                ? 'bg-[#E0A43E] text-[#0B0F14]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
            Planetary Conquest ({saga.conqueredPlanetIds.length})
          </button>
          <button
            type="button"
            data-testid="warroom-tab-squad"
            onClick={() => {
              playDatapadTone('nav');
              setTab('squad');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'squad'
                ? 'bg-[#38BDF8] text-[#06121C]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            Veteran XCOM Squad ({saga.veteranSquad.length}/6)
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-xl border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {/* Active Synergy Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-tabular text-xs">
            <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1724] p-2.5">
              <div className="text-[10px] text-[#64748B]">RTS Fleet Edge</div>
              <div className="text-sm font-bold text-[#7DD3FC]">
                +{bonuses.rtsFleetAttackPct}% ATK · +{bonuses.rtsFleetDefensePct}% DEF
              </div>
            </div>
            <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1724] p-2.5">
              <div className="text-[10px] text-[#64748B]">XCOM Squad Buffs</div>
              <div className="text-sm font-bold text-[#86EFAC]">
                +{bonuses.xcomAimBonus} Aim · +{bonuses.xcomHpBonus} HP
              </div>
            </div>
            <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1724] p-2.5">
              <div className="text-[10px] text-[#64748B]">Sworn Ally Hero</div>
              <div className="text-xs font-semibold text-[#FDE68A] truncate mt-0.5">
                {bonuses.swornAllyHeroName ?? 'None (Complete Loyalty Arc)'}
              </div>
            </div>
            <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1724] p-2.5">
              <div className="text-[10px] text-[#64748B]">Annexed Worlds</div>
              <div className="text-sm font-bold text-[#E0A43E]">{saga.conqueredPlanetIds.length} Sectors</div>
            </div>
          </div>

          <div
            data-testid="warroom-ship-deck-feed"
            className="rounded-xl border border-[#1E2C3E] bg-[#0D1420] px-3.5 py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-[11px]"
          >
            <span className="font-semibold text-[#CBD5E1]">
              Flagship Deck &amp; Crew Stations
            </span>
            <span className="font-mono-tabular text-[#7DD3FC]">
              {bonuses.shipDeckSummary &&
              (bonuses.shipDeckSummary.upgradedRoomsCount > 0 ||
                bonuses.shipDeckSummary.staffedStationsCount > 0)
                ? [
                    `${bonuses.shipDeckSummary.upgradedRoomsCount} Refit Bay${bonuses.shipDeckSummary.upgradedRoomsCount === 1 ? '' : 's'} · ${bonuses.shipDeckSummary.staffedStationsCount}/5 Staffed`,
                    bonuses.rtsIonCooldownScale < 1
                      ? `Ion CD x${bonuses.rtsIonCooldownScale.toFixed(2)}`
                      : null,
                    bonuses.xcomDamageBonus > 0 ? `+${bonuses.xcomDamageBonus} Ground Dmg` : null,
                    bonuses.xcomExtraMedkits > 0 ? `+${bonuses.xcomExtraMedkits} Medkit` : null,
                    bonuses.xcomExtraGrenades > 0 ? `+${bonuses.xcomExtraGrenades} Grenade` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'No refit bays or crew duty stations assigned yet (Configure in Empire → Ship Quarters)'}
            </span>
          </div>

          {tab === 'conquest' && (
            <div className="space-y-4">
              {conq ? (
                <div
                  data-testid="active-conquest-card"
                  className="rounded-2xl border border-[#E0A43E]/60 bg-[#18140C] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E]">
                        ACTIVE TWO-STAGE PLANETARY INVASION
                      </div>
                      <h3 className="text-base font-bold text-white">
                        Conquest of {conq.planetName} (vs. {conq.defenderFactionName})
                      </h3>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#86EFAC]">
                      {conq.stage === 'orbital_blockade'
                        ? 'STAGE 1/2 · SPACE RTS'
                        : 'STAGE 2/2 · XCOM 2 GROUND'}
                    </span>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{conq.lastUpdateNote}</p>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                    <div
                      className={`rounded-lg border p-2.5 ${
                        conq.orbitalSupremacy
                          ? 'border-[#10B981]/60 bg-[#0D211A] text-[#86EFAC]'
                          : 'border-[#38BDF8]/60 bg-[#0E1E2E] text-[#7DD3FC]'
                      }`}
                    >
                      <div className="font-bold">Stage 1 · Space RTS Blockade</div>
                      <div className="text-[11px] mt-0.5">
                        {conq.orbitalSupremacy ? 'CLEARED (+2 Orbital Strikes)' : 'IN PROGRESS'}
                      </div>
                    </div>
                    <div
                      className={`rounded-lg border p-2.5 ${
                        conq.stage === 'ground_assault'
                          ? 'border-[#E0A43E] bg-[#241B0D] text-[#FDE68A]'
                          : 'border-[#1E2C3E] bg-[#0D1420] text-[#64748B]'
                      }`}
                    >
                      <div className="font-bold">Stage 2 · XCOM 2 Ground Drop</div>
                      <div className="text-[11px] mt-0.5">
                        {conq.stage === 'ground_assault' ? 'READY TO DEPLOY' : 'Awaiting Orbital Supremacy'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="launch-active-conquest-stage-btn"
                      onClick={() => {
                        playDatapadTone('hyperspace');
                        onLaunchConquestBattle(
                          conq.stage === 'ground_assault' ? 'ground_assault' : 'orbital_blockade',
                          conq.planetId
                        );
                        onClose();
                      }}
                      className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#E0A43E] text-[#090D12] text-xs sm:text-sm font-bold hover:bg-[#EBBA61] inline-flex items-center justify-center gap-2"
                    >
                      {conq.stage === 'ground_assault' ? (
                        <>
                          <Crosshair className="w-4 h-4" aria-hidden="true" />
                          <span>Deploy Stage 2: XCOM 2 Ground Assault</span>
                        </>
                      ) : (
                        <>
                          <Rocket className="w-4 h-4" aria-hidden="true" />
                          <span>Launch Stage 1: Space RTS Blockade Break</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = abandonPlanetaryConquest(state, catalog);
                        setNotice(res.message);
                        onCommitState(res.state, res.message);
                      }}
                      className="min-h-[46px] px-3.5 rounded-xl border border-[#3B2630] bg-[#1B1016] text-xs font-semibold text-[#FCA5A5] hover:bg-[#2A1620]"
                    >
                      Abort
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0A43E]">
                      Select Hostile Target World (2,200 cr Staging Cost)
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      Space RTS → XCOM 2 → Flips Holomap
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {hostileTargets.map(({ planet, ctrlName }) => (
                      <div
                        key={planet.id}
                        className="rounded-xl border border-[#1E2C3E] bg-[#0F1724] p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{planet.name}</div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                            {planet.region} · Held by {ctrlName}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`conquest-target-${planet.id}`}
                          onClick={() => handleStartConquest(planet.id)}
                          className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/70 bg-[#231B0E] text-[#FDE68A] text-xs font-semibold hover:bg-[#332714] shrink-0"
                        >
                          Invade
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'squad' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#7DD3FC]">
                    Persistent XCOM 2 Veteran Barracks ({saga.veteranSquad.length}/6)
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Select up to 3 active troopers (+ Sworn Ally Hero)
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {saga.veteranSquad.map((t) => {
                    const cls = SAGA_EXPANSION_CATALOG.veteranClasses.find((c) => c.id === t.classId);
                    const wounded = t.woundedYearsRemaining > 0;
                    return (
                      <div
                        key={t.id}
                        className={`rounded-xl border p-3.5 space-y-2.5 ${
                          wounded
                            ? 'border-[#7F2929] bg-[#1C1015]'
                            : t.activeInSquad
                              ? 'border-[#38BDF8]/65 bg-[#0E1C2B]'
                              : 'border-[#1E2C3E] bg-[#0F1724]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">{t.callsign}</div>
                            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                              {t.rankLabel} (Tier {t.rankTier}) · {cls?.name ?? t.classId} · {t.xp} XP
                            </div>
                          </div>
                          <span
                            className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                              wounded
                                ? 'text-[#FCA5A5]'
                                : t.activeInSquad
                                  ? 'text-[#86EFAC]'
                                  : 'text-[#64748B]'
                            }`}
                          >
                            {wounded
                              ? `WOUNDED (${t.woundedYearsRemaining}y)`
                              : t.activeInSquad
                                ? 'DEPLOYED'
                                : 'RESERVE'}
                          </span>
                        </div>

                        <div className="font-mono-tabular text-[11px] text-[#CBD5E1] flex items-center justify-between">
                          <span>Perk: {cls?.perkName}</span>
                          <span>
                            {t.kills} Kills · {t.missionsCompleted} Ops
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {wounded ? (
                            <button
                              type="button"
                              onClick={() => {
                                const res = healVeteranInMedbay(state, t.id);
                                setNotice(res.message);
                                if (res.success) {
                                  playDatapadTone('victory');
                                  onCommitState(res.state, res.message);
                                } else {
                                  playDatapadTone('alert');
                                }
                              }}
                              className="min-h-[40px] px-3 rounded-lg border border-[#10B981]/70 bg-[#0D261F] text-[#86EFAC] text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <HeartPulse className="w-3.5 h-3.5" aria-hidden="true" />
                              Bacta Heal (600 cr)
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const res = toggleVeteranDeployment(state, t.id);
                                setNotice(res.message);
                                if (res.success) {
                                  playDatapadTone('confirm');
                                  onCommitState(res.state, res.message);
                                } else {
                                  playDatapadTone('alert');
                                }
                              }}
                              className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold ${
                                t.activeInSquad
                                  ? 'border-[#38BDF8] bg-[#10263B] text-[#7DD3FC]'
                                  : 'border-[#2B3D52] bg-[#131E2D] text-white'
                              }`}
                            >
                              {t.activeInSquad ? 'Move to Reserve' : 'Assign Active'}
                            </button>
                          )}

                          <select
                            aria-label={`Class for ${t.callsign}`}
                            value={t.classId}
                            onChange={(e) => {
                              const res = assignVeteranClass(
                                state,
                                t.id,
                                e.target.value as VeteranClassId
                              );
                              setNotice(res.message);
                              if (res.success) {
                                playDatapadTone('confirm');
                                onCommitState(res.state, res.message);
                              } else {
                                playDatapadTone('alert');
                              }
                            }}
                            className="min-h-[40px] rounded-lg border border-[#243449] bg-[#0B111A] px-2.5 text-xs text-[#CBD5E1]"
                          >
                            {SAGA_EXPANSION_CATALOG.veteranClasses.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} (450 cr)
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {saga.veteranSquad.length < 6 && (
                <div className="space-y-2 pt-2 border-t border-[#1A2534]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0A43E] inline-flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Recruit Elite Specialists</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SAGA_EXPANSION_CATALOG.recruitableTrooperPool
                      .filter((p) => !saga.veteranSquad.some((v) => v.callsign === p.callsign))
                      .map((p) => {
                        const cls = SAGA_EXPANSION_CATALOG.veteranClasses.find((c) => c.id === p.classId);
                        return (
                          <div
                            key={p.callsign}
                            className="rounded-xl border border-[#1E2C3E] bg-[#0F1724] p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">{p.callsign}</div>
                              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                {cls?.name} · Starts Squaddie
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const res = recruitVeteranTrooper(state, p.callsign);
                                setNotice(res.message);
                                if (res.success) {
                                  playDatapadTone('victory');
                                  onCommitState(res.state, res.message);
                                } else {
                                  playDatapadTone('alert');
                                }
                              }}
                              className="min-h-[42px] px-3 rounded-lg border border-[#E0A43E]/65 bg-[#241B0D] text-[#FDE68A] text-xs font-semibold shrink-0"
                            >
                              Hire ({p.hireCost.toLocaleString()} cr)
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
