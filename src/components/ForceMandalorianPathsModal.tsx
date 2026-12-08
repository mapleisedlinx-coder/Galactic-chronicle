import React, { useMemo, useState } from 'react';
import {
  Compass,
  Crown,
  Flame,
  Hammer,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type { CharacterState, GameCatalog, MandalorianSectId } from '../engine/types';
import {
  acquireBeskarIngot,
  awakenGreyForcePath,
  challengeForDarksaber,
  completeLivingWatersTrial,
  ensureSagaExpansionState,
  forgeBeskarPiece,
  learnGreyForcePower,
  rallyMandalorianClan,
  SAGA_EXPANSION_CATALOG,
  selectForceSpecialization,
  swearMandalorianCreed,
} from '../engine/sagaExpansionEngine';
import { playDatapadTone } from '../engine/sound';

interface ForceMandalorianPathsModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialTab?: 'force_specs' | 'grey_force' | 'mandalorian';
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const ForceMandalorianPathsModal: React.FC<ForceMandalorianPathsModalProps> = ({
  open,
  state,
  catalog,
  initialTab = 'mandalorian',
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [tab, setTab] = useState<'force_specs' | 'grey_force' | 'mandalorian'>(initialTab);
  const [notice, setNotice] = useState<string | null>(null);

  const saga = useMemo(() => ensureSagaExpansionState(state, catalog), [state, catalog]);

  if (!open) return null;

  const mando = saga.mandalorianCreed;
  const grey = saga.greyForcePath;
  const inGreyZone = Math.abs(state.forceAlignment) <= 25;
  const alignmentPct = Math.round(((state.forceAlignment + 100) / 200) * 100);

  const runAction = (res: { state: CharacterState; success: boolean; message: string }, tone: 'victory' | 'confirm' = 'victory') => {
    setNotice(res.message);
    playDatapadTone(res.success ? tone : 'alert');
    if (res.success || res.state !== state) {
      onCommitState(res.state, res.message);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Force Traditions, Grey Balance, and Mandalorian Creed"
      data-testid="force-mando-paths-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>
        {breadcrumbBar}

        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {state.forceSensitive ? `Force Lv ${state.forceLevel} · Align ${state.forceAlignment}` : 'Non-Force Sensitive'} ·{' '}
              {mando.isMandalore ? "Mand'alor" : mando.sworn ? `Mandalorian (${mando.beskarIngots} Beskar)` : 'Unbound'} ·{' '}
              {state.credits.toLocaleString()} cr
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Force Disciplines, Grey Balance &amp; Mandalorian Creed
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Force and Mandalorian Paths"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="shrink-0 px-4 py-2.5 sm:px-5 border-b border-[#182230] flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            data-testid="paths-tab-mandalorian"
            onClick={() => {
              playDatapadTone('nav');
              setTab('mandalorian');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'mandalorian'
                ? 'bg-[#CBD5E1] text-[#0B0F14]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            Mandalorian Creed &amp; Darksaber
          </button>
          <button
            type="button"
            data-testid="paths-tab-grey"
            onClick={() => {
              playDatapadTone('nav');
              setTab('grey_force');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'grey_force'
                ? 'bg-[#38BDF8] text-[#06121C]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            Grey Force / Bendu
          </button>
          <button
            type="button"
            data-testid="paths-tab-specs"
            onClick={() => {
              playDatapadTone('nav');
              setTab('force_specs');
            }}
            className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'force_specs'
                ? 'bg-[#E0A43E] text-[#0B0F14]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Jedi &amp; Sith Specializations
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-xl border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#E2E8F0]">
              {notice}
            </div>
          )}

          {tab === 'mandalorian' && (
            <div className="space-y-4">
              {!mando.sworn ? (
                <div className="rounded-2xl border border-[#334155] bg-[#111926] p-4 space-y-3">
                  <div className="font-mono-tabular text-[11px] font-semibold text-[#94A3B8]">
                    THE RESOL&apos;NARE · SIX ACTIONS OF MANDALORE
                  </div>
                  <h3 className="text-base font-bold text-white">Swear the Mandalorian Creed</h3>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    Choose your covert tradition to unlock the Beskar Forge, Living Waters Trial, Clan Rallying, and the
                    Trial by Combat for the Darksaber. Grants +4 Combat and 2 Pure Beskar Ingots.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'children_of_watch',
                          label: 'Children of the Watch',
                          note: 'Strict helmet vow & ancient Armorer coverts.',
                        },
                        {
                          id: 'nite_owls',
                          label: 'Nite Owls',
                          note: 'Elite airborne commandos & Mandalore royalists.',
                        },
                        {
                          id: 'traditionalist',
                          label: 'Traditionalist Clans',
                          note: 'Concord Dawn & Krownest honor-bound houses.',
                        },
                      ] as Array<{ id: MandalorianSectId; label: string; note: string }>
                    ).map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        data-testid={`swear-mando-${sec.id}`}
                        onClick={() => runAction(swearMandalorianCreed(state, sec.id))}
                        className="min-h-[68px] p-3 rounded-xl border border-[#475569] bg-[#152031] hover:border-[#E0A43E] text-left space-y-1 transition-colors"
                      >
                        <div className="text-xs font-bold text-white">{sec.label}</div>
                        <div className="text-[11px] text-[#94A3B8]">{sec.note}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {/* Mandalorian Status & Living Waters / Beskar Salvage */}
                  <div className="rounded-2xl border border-[#475569]/70 bg-[#101824] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          THIS IS THE WAY · {mando.ralliedClanIds.length}/5 CLANS RALLIED
                        </div>
                        <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
                          {mando.isMandalore ? (
                            <>
                              <Crown className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
                              <span>Mand&apos;alor — Wielder of the Darksaber</span>
                            </>
                          ) : (
                            <span>Sworn Mandalorian Warrior</span>
                          )}
                        </h3>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-[#E2E8F0]">
                        {mando.beskarIngots} Beskar Ingots
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="mando-buy-beskar-btn"
                        onClick={() => runAction(acquireBeskarIngot(state), 'confirm')}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[#475569] bg-[#162233] text-xs font-semibold text-white hover:border-[#E2E8F0]"
                      >
                        Salvage Beskar Ingot (1,400 cr)
                      </button>
                      <button
                        type="button"
                        data-testid="mando-living-waters-btn"
                        disabled={mando.livingWatersRedeemed}
                        onClick={() => runAction(completeLivingWatersTrial(state))}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold ${
                          mando.livingWatersRedeemed
                            ? 'border-[#10B981]/50 bg-[#0D211A] text-[#86EFAC]'
                            : 'border-[#38BDF8]/70 bg-[#0E2235] text-[#7DD3FC]'
                        }`}
                      >
                        {mando.livingWatersRedeemed
                          ? 'Living Waters Redeemed ✓'
                          : 'Living Waters Trial (1,800 cr · +2 Beskar)'}
                      </button>
                      <button
                        type="button"
                        data-testid="mando-darksaber-btn"
                        disabled={mando.holdsDarksaber}
                        onClick={() => runAction(challengeForDarksaber(state, catalog))}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                          mando.holdsDarksaber
                            ? 'border-[#E0A43E] bg-[#241C0E] text-[#FDE68A]'
                            : 'border-[#EF4444]/70 bg-[#261117] text-[#FCA5A5] hover:bg-[#351720]'
                        }`}
                      >
                        <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                        {mando.holdsDarksaber
                          ? 'Darksaber Claimed ✓'
                          : `Challenge for Darksaber (Need 3 Clans: ${mando.ralliedClanIds.length}/3)`}
                      </button>
                    </div>
                  </div>

                  {/* Beskar Forge */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#E2E8F0] inline-flex items-center gap-1.5">
                      <Hammer className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                      <span>Covert Beskar Forge (Active in XCOM 2 Battles)</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SAGA_EXPANSION_CATALOG.mandalorianForgePieces.map((p) => {
                        const owned = mando.forgedPieceIds.includes(p.id);
                        return (
                          <div
                            key={p.id}
                            className={`rounded-xl border p-3 space-y-2 ${
                              owned ? 'border-[#10B981]/55 bg-[#0D211A]' : 'border-[#243449] bg-[#0F1724]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{p.name}</span>
                              <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                                {owned ? 'FORGED' : `${p.ingotCost} Beskar · ${p.creditCost.toLocaleString()} cr`}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#94A3B8]">{p.summary}</p>
                            {!owned && (
                              <button
                                type="button"
                                data-testid={`forge-beskar-${p.id}`}
                                onClick={() => runAction(forgeBeskarPiece(state, p.id))}
                                className="w-full min-h-[42px] rounded-lg border border-[#E0A43E]/70 bg-[#231B0E] text-[#FDE68A] text-xs font-semibold hover:bg-[#332714]"
                              >
                                Smelt &amp; Forge
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Clan Rallying */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#7DD3FC] inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Rally Mandalorian Clans (+3% RTS Fleet Defense Each)</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SAGA_EXPANSION_CATALOG.mandalorianClans.map((c) => {
                        const rallied = mando.ralliedClanIds.includes(c.id);
                        return (
                          <div
                            key={c.id}
                            className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                              rallied ? 'border-[#38BDF8]/55 bg-[#0E1E2E]' : 'border-[#1E2C3E] bg-[#0F1724]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">{c.name}</div>
                              <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                                Req: Combat {c.minCombat}+ · Charisma {c.minCharisma}+
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={rallied}
                              onClick={() => runAction(rallyMandalorianClan(state, c.id))}
                              className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold shrink-0 ${
                                rallied
                                  ? 'bg-[#10283B] text-[#7DD3FC]'
                                  : 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]'
                              }`}
                            >
                              {rallied ? 'Rallied ✓' : 'Rally'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'grey_force' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#2B435E] bg-[#0F1824] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      ASHLA &amp; BOGAN · THE ONE IN THE MIDDLE
                    </div>
                    <h3 className="text-base font-bold text-white">Grey Force / Bendu Balance Path</h3>
                  </div>
                  <span
                    className={`font-mono-tabular text-xs font-bold ${
                      inGreyZone ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    Alignment: {state.forceAlignment} ({inGreyZone ? 'IN BALANCE' : 'OUTSIDE -25..+25'})
                  </span>
                </div>

                {/* Alignment Balance Bar */}
                <div className="space-y-1">
                  <div className="relative h-3 rounded-full bg-[#1E293B] overflow-hidden">
                    <div
                      className="absolute inset-y-0 bg-[#38BDF8]/30 border-x border-[#38BDF8]"
                      style={{ left: '37.5%', width: '25%' }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-2.5 rounded-full bg-[#E0A43E]"
                      style={{ left: `calc(${alignmentPct}% - 5px)` }}
                    />
                  </div>
                  <div className="flex justify-between font-mono-tabular text-[10px] text-[#94A3B8]">
                    <span>-100 Dark</span>
                    <span className="text-[#7DD3FC]">-25 Grey Balance +25</span>
                    <span>+100 Light</span>
                  </div>
                </div>

                {!grey.awakened ? (
                  <button
                    type="button"
                    data-testid="awaken-grey-force-btn"
                    onClick={() => runAction(awakenGreyForcePath(state))}
                    className="w-full min-h-[46px] rounded-xl bg-[#38BDF8] text-[#06121C] text-sm font-bold hover:bg-[#7DD3FC]"
                  >
                    Awaken Grey Force Balance (+6 Force Level &amp; Dual-Aspect Powers)
                  </button>
                ) : (
                  <div className="font-mono-tabular text-xs text-[#86EFAC]">
                    Awakened Wayseeker · {grey.balanceYears} Years in Balance · +1 Passive Force Level/yr while balanced
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SAGA_EXPANSION_CATALOG.greyForcePowers.map((pow) => {
                  const learned = grey.unlockedPowerIds.includes(pow.id);
                  return (
                    <div
                      key={pow.id}
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        learned ? 'border-[#38BDF8]/60 bg-[#0E1E2E]' : 'border-[#1E2C3E] bg-[#0F1724]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{pow.name}</span>
                        <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                          {learned ? 'MASTERED' : `${pow.costCredits.toLocaleString()} cr`}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1]">{pow.summary}</p>
                      <p className="text-[11px] text-[#94A3B8] italic">{pow.lore}</p>
                      {!learned && (
                        <button
                          type="button"
                          data-testid={`learn-grey-${pow.id}`}
                          onClick={() => runAction(learnGreyForcePower(state, pow.id))}
                          className="w-full min-h-[42px] rounded-lg border border-[#38BDF8]/65 bg-[#0F2438] text-[#7DD3FC] text-xs font-semibold hover:bg-[#163450]"
                        >
                          Master Technique (Force Lv {pow.minForceLevel}+)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'force_specs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0A43E]">
                  Jedi, Sith &amp; Je&apos;daii Prestige Disciplines
                </h3>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Active: {saga.forceSpecializationId ?? 'None Selected'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {SAGA_EXPANSION_CATALOG.forceSpecializations.map((spec) => {
                  const active = saga.forceSpecializationId === spec.id;
                  return (
                    <div
                      key={spec.id}
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        active ? 'border-[#E0A43E] bg-[#1C160C]' : 'border-[#1E2C3E] bg-[#0F1724]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">{spec.name}</span>
                        <span className="font-mono-tabular text-[11px] uppercase" style={{ color: spec.accentHex }}>
                          {spec.alignmentTrack} · Lv {spec.minForceLevel}+
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1]">{spec.summary}</p>
                      <p className="text-[11px] text-[#94A3B8]">{spec.lore}</p>
                      <button
                        type="button"
                        data-testid={`select-spec-${spec.id}`}
                        disabled={active}
                        onClick={() => runAction(selectForceSpecialization(state, spec.id))}
                        className={`w-full min-h-[42px] rounded-lg text-xs font-bold ${
                          active
                            ? 'bg-[#2B200E] text-[#FDE68A]'
                            : 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]'
                        }`}
                      >
                        {active ? 'Active Discipline ✓' : `Claim ${spec.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
