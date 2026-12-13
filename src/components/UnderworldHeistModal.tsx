import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Eye,
  Flame,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  HeistApproachId,
  HeistRoleKey,
} from '../engine/types';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import { ensureGalacticExpansionState } from '../engine/galacticExpansion';
import {
  abandonHeistPlan,
  advanceHeistPhase,
  assignHeistRole,
  claimSyndicateTurf,
  ensureSagaExpansionState,
  getAnnualTurfDividends,
  resolveHeistXcomEscape,
  runHeistRecon,
  SAGA_EXPANSION_CATALOG,
  setHeistApproach,
  startHeistPlan,
} from '../engine/sagaExpansionEngine';
import { playDatapadTone } from '../engine/sound';
import { XcomSquadArena } from './minigames/XcomSquadArena';

interface UnderworldHeistModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const ROLE_META: Array<{ key: HeistRoleKey; label: string; statHint: string }> = [
  { key: 'mastermind', label: 'Mastermind / Face', statHint: 'Charisma' },
  { key: 'slicer', label: 'Vault Slicer', statHint: 'Intellect' },
  { key: 'muscle', label: 'Heavy Muscle', statHint: 'Combat' },
  { key: 'pilot', label: 'Getaway Pilot', statHint: 'Piloting' },
];

export const UnderworldHeistModal: React.FC<UnderworldHeistModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [tab, setTab] = useState<'heists' | 'turf'>('heists');
  const [notice, setNotice] = useState<string | null>(null);
  const [runningXcomBreakout, setRunningXcomBreakout] = useState(false);

  const saga = useMemo(() => ensureSagaExpansionState(state), [state]);
  const exp = useMemo(() => ensureGalacticExpansionState(state), [state]);
  const lore = useMemo(() => getEraCombatLore(state.eraId, state.factionId), [state.eraId, state.factionId]);
  const annualTurf = useMemo(() => getAnnualTurfDividends(state), [state]);

  if (!open) return null;

  const empire = saga.underworldEmpire;
  const activeHeist = empire.activeHeist;
  const activeDef = activeHeist
    ? SAGA_EXPANSION_CATALOG.underworldHeists.find((h) => h.id === activeHeist.heistId) ?? null
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Underworld Syndicate Empire and Heist Planner"
      data-testid="underworld-heist-modal"
      data-cinema-theme="underworld_breach"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !runningXcomBreakout) onClose();
      }}
    >
      <div className="cinema-enter-underworld w-full max-w-4xl max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#3B2630] bg-[#0B111A] text-white overflow-hidden">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#140E15]">
          <div className="w-10 h-1.5 rounded-full bg-[#475569]" aria-hidden="true" />
        </div>
        {breadcrumbBar}

        <header className="cinema-header-breach shrink-0 border-b border-[#2A1D28] bg-[#140E15] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3 overflow-hidden">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#FCA5A5]">
              Underworld Syndicate · Turf +{annualTurf.toLocaleString()} cr/yr · Heat {state.galactic_heat}% ·{' '}
              {state.credits.toLocaleString()} cr
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Syndicate Empire, Heist Planner &amp; Turf Wars
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Underworld Empire"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#3B2630] bg-[#1A111B] text-[#CBD5E1] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {!runningXcomBreakout && (
          <div className="shrink-0 px-4 py-2.5 sm:px-5 border-b border-[#1E1A26] flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              data-testid="underworld-tab-heists"
              onClick={() => {
                playDatapadTone('nav');
                setTab('heists');
              }}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'heists'
                  ? 'bg-[#E0A43E] text-[#0B0F14]'
                  : 'border border-[#2D2638] bg-[#101824] text-[#CBD5E1]'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
              Crew Heist Planner ({empire.completedHeistIds.length} Scores)
            </button>
            <button
              type="button"
              data-testid="underworld-tab-turf"
              onClick={() => {
                playDatapadTone('nav');
                setTab('turf');
              }}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                tab === 'turf'
                  ? 'bg-[#EF4444] text-white'
                  : 'border border-[#2D2638] bg-[#101824] text-[#CBD5E1]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              Syndicate Turf ({empire.controlledTurfIds.length}/{SAGA_EXPANSION_CATALOG.syndicateTurfDistricts.length})
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-xl border border-[#47303C] bg-[#1A1219] px-3.5 py-2.5 text-xs text-[#FDE68A]">
              {notice}
            </div>
          )}

          {runningXcomBreakout && activeHeist ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#EF4444]/60 bg-[#211016] px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                <strong>XCOM 2 HEIST BREAKOUT:</strong> Clear the {activeHeist.targetSyndicate} security cordon on{' '}
                {activeHeist.planetName} to escape with {Math.round(activeHeist.potentialPayout * 0.9).toLocaleString()} cr!
              </div>
              <XcomSquadArena
                lore={lore}
                mode="skirmish"
                difficulty="veteran"
                enemyForceName={`${activeHeist.targetSyndicate} Enforcers`}
                playerCombatStat={state.stats.combat}
                planetName={activeHeist.planetName}
                locationName={activeHeist.planetName}
                scenarioTitle={activeHeist.title}
                allowTurn1MapReroll
                onFinish={(res) => {
                  setRunningXcomBreakout(false);
                  const out = resolveHeistXcomEscape(state, res.won);
                  setNotice(out.message);
                  playDatapadTone(res.won ? 'victory' : 'alert');
                  onCommitState(out.state, out.message);
                }}
              />
            </div>
          ) : tab === 'heists' ? (
            activeHeist && activeDef ? (
              <div data-testid="active-heist-board" className="space-y-4">
                <div className="rounded-2xl border border-[#E0A43E]/55 bg-[#161310] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                        {activeHeist.targetSyndicate} · {activeHeist.planetName}
                      </div>
                      <h3 className="text-base font-bold text-white">{activeHeist.title}</h3>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <div className="text-sm font-bold text-[#86EFAC]">
                        {activeHeist.potentialPayout.toLocaleString()} cr Take
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {activeHeist.completed
                          ? activeHeist.succeeded
                            ? 'SCORE CLEARED'
                            : 'BLOWN'
                          : activeHeist.currentPhase === 0
                            ? 'PLANNING BOARD'
                            : `PHASE ${Math.min(3, activeHeist.currentPhase)}/3 LIVE`}
                      </div>
                    </div>
                  </div>

                  {/* Planning Phase: Recon, Approach, Crew Roles */}
                  {activeHeist.currentPhase === 0 && !activeHeist.completed && (
                    <div className="space-y-3 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid="heist-recon-btn"
                          disabled={activeHeist.reconDone}
                          onClick={() => {
                            const res = runHeistRecon(state);
                            setNotice(res.message);
                            if (res.success) {
                              playDatapadTone('confirm');
                              onCommitState(res.state, res.message);
                            } else {
                              playDatapadTone('alert');
                            }
                          }}
                          className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                            activeHeist.reconDone
                              ? 'border-[#10B981]/50 bg-[#0D211A] text-[#86EFAC]'
                              : 'border-[#38BDF8]/70 bg-[#0E2235] text-[#7DD3FC]'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          {activeHeist.reconDone
                            ? 'Recon Complete (+14% Odds, +15% Loot)'
                            : `Run Recon (${activeDef.reconCost.toLocaleString()} cr)`}
                        </button>

                        <div className="flex items-center gap-1.5">
                          {(
                            [
                              { id: 'stealth', label: 'Ghost Stealth' },
                              { id: 'con', label: 'Inside Con' },
                              { id: 'loud', label: 'Loud & Heavy' },
                            ] as Array<{ id: HeistApproachId; label: string }>
                          ).map((ap) => (
                            <button
                              key={ap.id}
                              type="button"
                              onClick={() => {
                                const res = setHeistApproach(state, ap.id);
                                if (res.success) {
                                  playDatapadTone('nav');
                                  onCommitState(res.state);
                                }
                              }}
                              className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold ${
                                activeHeist.approach === ap.id
                                  ? 'border-[#E0A43E] bg-[#281E0E] text-[#FDE68A]'
                                  : 'border-[#243449] bg-[#0F1724] text-[#94A3B8]'
                              }`}
                            >
                              {ap.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ROLE_META.map((r) => (
                          <div
                            key={r.key}
                            className="rounded-xl border border-[#243449] bg-[#0F1724] p-3 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white">{r.label}</div>
                              <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                                Uses {r.statHint}
                              </div>
                            </div>
                            <select
                              aria-label={r.label}
                              value={activeHeist.assignedRoles[r.key] ?? ''}
                              onChange={(e) => {
                                const val = e.target.value || null;
                                const res = assignHeistRole(state, r.key, val);
                                if (res.success) onCommitState(res.state);
                              }}
                              className="min-h-[40px] rounded-lg border border-[#2A3B52] bg-[#0B111A] px-2 text-xs text-white max-w-[165px]"
                            >
                              <option value="">Unassigned (-10)</option>
                              <option value="self">{state.name} (Self)</option>
                              {exp.crew.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({c.loyalty}%)
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3-Phase Execution Progress */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {activeDef.phases.map((ph) => {
                      const done = activeHeist.currentPhase > ph.phase || activeHeist.completed;
                      const current = activeHeist.currentPhase === ph.phase && !activeHeist.completed;
                      return (
                        <div
                          key={ph.phase}
                          className={`rounded-xl border p-2.5 text-xs ${
                            done
                              ? 'border-[#10B981]/50 bg-[#0D211A] text-[#86EFAC]'
                              : current
                                ? 'border-[#E0A43E] bg-[#241B0E] text-[#FDE68A]'
                                : 'border-[#1E2C3E] bg-[#0D1420] text-[#94A3B8]'
                          }`}
                        >
                          <div className="font-mono-tabular text-[10px] font-bold">
                            PHASE {ph.phase} · {ph.roleKey.toUpperCase()}
                          </div>
                          <div className="font-semibold text-white mt-0.5">{ph.name}</div>
                          <div className="text-[11px] opacity-85 mt-0.5">{ph.description}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Live Heist Log */}
                  <div className="rounded-xl border border-[#1E2C3E] bg-[#090E16] p-3 space-y-1 max-h-36 overflow-y-auto">
                    {activeHeist.phaseLog.map((line, i) => (
                      <div key={i} className="text-xs text-[#CBD5E1] font-mono-tabular">
                        › {line}
                      </div>
                    ))}
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {activeHeist.requiresXcomEscape ? (
                      <button
                        type="button"
                        data-testid="heist-xcom-breakout-btn"
                        onClick={() => {
                          playDatapadTone('alert');
                          setRunningXcomBreakout(true);
                        }}
                        className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#EF4444] text-white text-sm font-bold hover:bg-[#F87171] inline-flex items-center justify-center gap-2"
                      >
                        <Flame className="w-4 h-4" aria-hidden="true" />
                        <span>Fight XCOM 2 Extraction Breakout!</span>
                      </button>
                    ) : !activeHeist.completed ? (
                      <button
                        type="button"
                        data-testid="heist-execute-phase-btn"
                        onClick={() => {
                          const res = advanceHeistPhase(state);
                          setNotice(res.message);
                          playDatapadTone(res.triggerXcomEscape ? 'alert' : 'confirm');
                          onCommitState(res.state, res.message);
                        }}
                        className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#E0A43E] text-[#090D12] text-sm font-bold hover:bg-[#EBBA61]"
                      >
                        {activeHeist.currentPhase === 0
                          ? 'Launch Heist — Execute Phase 1'
                          : `Execute Phase ${Math.min(3, activeHeist.currentPhase)}/3`}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => {
                        const res = abandonHeistPlan(state);
                        setNotice(null);
                        onCommitState(res.state);
                      }}
                      className="min-h-[46px] px-4 rounded-xl border border-[#2A3A4F] bg-[#101824] text-xs font-semibold text-[#CBD5E1]"
                    >
                      {activeHeist.completed ? 'Back to Target Board' : 'Scrap Plan'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0A43E]">
                    High-Stakes Syndicate Targets
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Total Heist Loot: {empire.totalHeistPayout.toLocaleString()} cr
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {SAGA_EXPANSION_CATALOG.underworldHeists.map((h) => {
                    const cleared = empire.completedHeistIds.includes(h.id);
                    return (
                      <div
                        key={h.id}
                        className="rounded-xl border border-[#243449] bg-[#0F1724] p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                              {h.targetSyndicate} · {h.planetName}
                            </span>
                            <span className="font-mono-tabular text-xs font-bold text-[#86EFAC]">
                              {h.basePayout.toLocaleString()} cr
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-white">{h.title}</h4>
                          <p className="text-xs text-[#94A3B8] leading-relaxed">{h.summary}</p>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-[11px] text-[#64748B]">
                            Diff {h.difficulty} · +{h.heatGain} Heat {cleared ? '· CLEARED' : ''}
                          </span>
                          <button
                            type="button"
                            data-testid={`start-heist-${h.id}`}
                            onClick={() => {
                              const res = startHeistPlan(state, h.id);
                              setNotice(res.message);
                              if (res.success) {
                                playDatapadTone('confirm');
                                onCommitState(res.state);
                              }
                            }}
                            className="min-h-[44px] px-3.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61]"
                          >
                            Plan Heist
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#FCA5A5]">
                  Outer &amp; Mid Rim Turf Districts (+{annualTurf.toLocaleString()} cr/yr Passive)
                </h3>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  {empire.turfWarsWon} Turf Wars Won
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {SAGA_EXPANSION_CATALOG.syndicateTurfDistricts.map((t) => {
                  const owned = empire.controlledTurfIds.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl border p-3.5 space-y-2.5 ${
                        owned
                          ? 'border-[#10B981]/55 bg-[#0D201A]'
                          : 'border-[#2B2536] bg-[#101622]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-white">{t.name}</div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {owned ? 'CONTROLLED BY YOUR SYNDICATE' : `Held by ${t.rivalSyndicate}`}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs font-bold text-[#86EFAC]">
                          +{t.annualDividend.toLocaleString()} cr/yr
                        </span>
                      </div>
                      <div className="text-xs text-[#CBD5E1]">{t.commodity}</div>
                      {!owned && (
                        <button
                          type="button"
                          data-testid={`claim-turf-${t.id}`}
                          onClick={() => {
                            const res = claimSyndicateTurf(state, t.id);
                            setNotice(res.message);
                            playDatapadTone(res.success ? 'victory' : 'alert');
                            onCommitState(res.state, res.message);
                          }}
                          className="w-full min-h-[44px] rounded-lg border border-[#EF4444]/65 bg-[#261117] text-[#FCA5A5] text-xs font-bold hover:bg-[#361720]"
                        >
                          Launch Turf War ({t.claimCost.toLocaleString()} cr · Def {t.defenseRating})
                        </button>
                      )}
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
