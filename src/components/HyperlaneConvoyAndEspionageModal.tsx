import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Lock, Navigation, Route, Shield, Swords, X } from 'lucide-react';
import type { CharacterState, GameCatalog, HyperlaneConvoySession } from '../engine/types';
import {
  checkHyperlaneConvoyAccess,
  checkProxyEspionageAccess,
} from '../engine/ageAndRoleGates';
import { GALACTIC_CARTOGRAPHY } from '../engine/galaxyTerritories';
import {
  advanceConvoyHop,
  commitConvoyOutcome,
  createHyperlaneConvoySession,
  ensureGalacticExpansionState,
  executeProxyEspionageOp,
  EXPANSION_CATALOG,
} from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';
import { SheetGrabHandle } from './UnifiedSheetModal';

interface HyperlaneConvoyAndEspionageModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialMode?: 'convoy' | 'espionage';
  initialHyperlaneId?: string | null;
  initialTargetPlanetId?: string | null;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const HyperlaneConvoyAndEspionageModal: React.FC<HyperlaneConvoyAndEspionageModalProps> = ({
  open,
  state,
  catalog,
  initialMode = 'convoy',
  initialHyperlaneId,
  initialTargetPlanetId,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [mode, setMode] = useState<'convoy' | 'espionage'>(initialMode);
  const [selectedLaneId, setSelectedLaneId] = useState<string>(
    initialHyperlaneId || GALACTIC_CARTOGRAPHY.namedHyperlanes[0].id
  );
  const [cargoUnits, setCargoUnits] = useState<number>(8);
  const [escortLevel, setEscortLevel] = useState<'none' | 'gunship' | 'corvette'>('gunship');
  const [convoy, setConvoy] = useState<HyperlaneConvoySession | null>(null);
  const [targetPlanetId, setTargetPlanetId] = useState<string>(
    initialTargetPlanetId || state.currentPlanetId || 'tatooine'
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setConvoy(null);
      setNotice(null);
      return;
    }
    setMode(initialMode);
    if (initialHyperlaneId) setSelectedLaneId(initialHyperlaneId);
    if (initialTargetPlanetId) setTargetPlanetId(initialTargetPlanetId);
    setNotice(null);
  }, [open, state.id, initialMode, initialHyperlaneId, initialTargetPlanetId]);

  const exp = useMemo(() => ensureGalacticExpansionState(state, catalog), [state, catalog]);
  const convoyGate = useMemo(() => checkHyperlaneConvoyAccess(state), [state]);
  const espionageGate = useMemo(() => checkProxyEspionageAccess(state), [state]);

  if (!open) return null;

  const selectedLane =
    GALACTIC_CARTOGRAPHY.namedHyperlanes.find((l) => l.id === selectedLaneId) ??
    GALACTIC_CARTOGRAPHY.namedHyperlanes[0];
  const cargoCost = cargoUnits * 180;
  const escortCost = escortLevel === 'corvette' ? 1200 : escortLevel === 'gunship' ? 500 : 0;
  const totalOutlay = cargoCost + escortCost;

  const handleLaunchConvoy = () => {
    if (!convoyGate.allowed) {
      playDatapadTone('alert');
      setNotice(convoyGate.reason);
      return;
    }
    if (state.credits < totalOutlay) {
      playDatapadTone('alert');
      setNotice(`Need ${totalOutlay.toLocaleString()} cr to load cargo and escort.`);
      return;
    }
    const created = createHyperlaneConvoySession(
      state,
      catalog,
      selectedLane.id,
      cargoUnits,
      escortLevel
    );
    if (!created) return;
    playDatapadTone('confirm');
    setNotice(null);
    setConvoy(created);
  };

  const handleConvoyChoice = (choice: 'standard' | 'bribe' | 'fight' | 'evade') => {
    if (!convoy || convoy.completed) return;
    const next = advanceConvoyHop(convoy, state, choice);
    setConvoy(next);
    if (next.completed) {
      const committed = commitConvoyOutcome(state, next);
      setNotice(committed.message);
      onCommitState(committed.state, committed.message);
      playDatapadTone(committed.success ? 'victory' : 'alert');
    } else {
      playDatapadTone(next.activeEncounter?.kind === 'pirate_ambush' ? 'alert' : 'nav');
    }
  };

  const handleEspionageOp = (opId: string) => {
    const res = executeProxyEspionageOp(state, catalog, opId, targetPlanetId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
      onCommitState(res.state, res.message);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hyperlane Trade Convoys and Proxy Espionage"
      data-testid="convoy-espionage-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && (!convoy || convoy.completed)) onClose();
      }}
    >
      <div className="datapad-sheet-card w-full max-w-3xl max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0F1622]" onDismiss={!convoy || convoy.completed ? onClose : undefined} />
        {breadcrumbBar}
        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Galactic Logistics &amp; Covert Ops · {state.credits.toLocaleString()} cr · Covert Intel:{' '}
              {exp.proxyEspionage.covertIntel}/100
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Hyperlane Convoys &amp; Syndicate Espionage
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConvoy(null);
              onClose();
            }}
            aria-label="Close Logistics and Espionage"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Sub-Tabs */}
        <div className="shrink-0 px-4 py-3 sm:px-5 border-b border-[#182230] flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            data-testid="ops-tab-convoy"
            onClick={() => {
              playDatapadTone('nav');
              setMode('convoy');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              mode === 'convoy'
                ? 'bg-[#38BDF8] text-[#06121C]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Route className="w-3.5 h-3.5" aria-hidden="true" />
            Hyperlane Convoys ({exp.convoyHistory.length})
          </button>
          <button
            type="button"
            data-testid="ops-tab-espionage"
            onClick={() => {
              playDatapadTone('nav');
              setMode('espionage');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              mode === 'espionage'
                ? 'bg-[#E0A43E] text-[#0B0F14]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Senate &amp; Syndicate Espionage
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 max-h-[calc(93dvh-8.5rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-lg border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {mode === 'convoy' && !convoy && (
            <div className="space-y-4">
              {!convoyGate.allowed && (
                <div
                  data-testid="convoy-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{convoyGate.reason}</span>
                </div>
              )}

              {/* 5 Canon Super-Hyperlane Selector */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  1. Choose Canon Super-Hyperlane Route
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {GALACTIC_CARTOGRAPHY.namedHyperlanes.map((lane) => {
                    const active = selectedLane.id === lane.id;
                    const stopNames = lane.planets
                      .map((pid) => catalog.planets.find((p) => p.id === pid)?.name ?? pid)
                      .slice(0, 4)
                      .join(' → ');
                    return (
                      <button
                        key={lane.id}
                        type="button"
                        data-testid={`convoy-lane-${lane.id}`}
                        onClick={() => setSelectedLaneId(lane.id)}
                        className={`min-h-[58px] p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#38BDF8] bg-[#0F1E2E]'
                            : 'border-[#1E2C3E] bg-[#101824] hover:border-[#344A64]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-1.5 rounded-xs shrink-0"
                            style={{ backgroundColor: lane.color }}
                          />
                          <span className="text-xs font-semibold text-white">{lane.name}</span>
                        </div>
                        <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-1 truncate">
                          {stopNames} ({lane.planets.length} stops)
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cargo & Escort Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">Cargo Manifest</span>
                    <span className="font-mono-tabular text-[#E0A43E] font-semibold">
                      {cargoUnits} Crates ({cargoCost.toLocaleString()} cr)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={20}
                    step={2}
                    value={cargoUnits}
                    onChange={(e) => setCargoUnits(Number(e.target.value))}
                    className="w-full accent-[#E0A43E]"
                  />
                  <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                    Higher cargo load increases port profit and customs scrutiny.
                  </div>
                </div>

                <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-white">Convoy Escort Protection</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'none' as const, label: 'Solo', cost: '0 cr' },
                      { id: 'gunship' as const, label: 'Gunship', cost: '500 cr' },
                      { id: 'corvette' as const, label: 'Corvette', cost: '1.2k cr' },
                    ].map((esc) => (
                      <button
                        key={esc.id}
                        type="button"
                        onClick={() => setEscortLevel(esc.id)}
                        className={`min-h-[42px] rounded-lg border px-2 text-center text-[11px] font-semibold ${
                          escortLevel === esc.id
                            ? 'border-[#4EBA87] bg-[#0F241C] text-[#86EFAC]'
                            : 'border-[#233246] bg-[#0D1420] text-[#94A3B8]'
                        }`}
                      >
                        <div>{esc.label}</div>
                        <div className="font-mono-tabular text-[10px] opacity-80">{esc.cost}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="launch-convoy-btn"
                disabled={!convoyGate.allowed || state.credits < totalOutlay}
                onClick={handleLaunchConvoy}
                className="min-h-[48px] w-full rounded-xl bg-[#38BDF8] text-[#06121C] text-sm font-bold hover:bg-[#5CC8FA] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                {convoyGate.allowed ? (
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4" aria-hidden="true" />
                )}
                {convoyGate.allowed
                  ? `Launch ${selectedLane.name} Convoy (${totalOutlay.toLocaleString()} cr Outlay)`
                  : `Locked · Requires Age ${convoyGate.minAge ?? 16}+`}
              </button>
            </div>
          )}

          {mode === 'convoy' && convoy && (
            <div data-testid="convoy-active-run" className="space-y-4">
              {/* Route Waypoint Progress */}
              <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">{convoy.hyperlaneName}</span>
                  <span className="font-mono-tabular text-[11px] text-[#86EFAC]">
                    Hull {convoy.hullIntegrity}% · Revenue {convoy.accumulatedRevenue.toLocaleString()} cr
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px]">
                  {convoy.routePlanetNames.map((name, idx) => (
                    <React.Fragment key={`${name}-${idx}`}>
                      <span
                        className={
                          idx === convoy.currentStopIndex
                            ? 'text-[#E0A43E] font-bold'
                            : idx < convoy.currentStopIndex
                              ? 'text-[#4EBA87]'
                              : 'text-[#64748B]'
                        }
                      >
                        {name}
                      </span>
                      {idx < convoy.routePlanetNames.length - 1 && (
                        <span className="text-[#334155]">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {!convoy.completed && convoy.activeEncounter ? (
                <div className="rounded-xl border border-[#2A3C52] bg-[#0F1826] p-4 space-y-3">
                  <div className="text-sm font-semibold text-[#E0A43E]">
                    {convoy.activeEncounter.title}
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {convoy.activeEncounter.description}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {convoy.activeEncounter.kind === 'pirate_ambush' ? (
                      <>
                        <button
                          type="button"
                          data-testid="convoy-choice-fight"
                          onClick={() => handleConvoyChoice('fight')}
                          className="min-h-[44px] rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                          Engage Pirates
                        </button>
                        <button
                          type="button"
                          data-testid="convoy-choice-evade"
                          onClick={() => handleConvoyChoice('evade')}
                          className="min-h-[44px] rounded-xl border border-[#38BDF8] bg-[#0F2030] text-xs font-semibold text-[#9ED8FF]"
                        >
                          Punch Hyperdrive
                        </button>
                        <button
                          type="button"
                          data-testid="convoy-choice-bribe"
                          onClick={() => handleConvoyChoice('bribe')}
                          className="min-h-[44px] rounded-xl border border-[#243449] bg-[#101824] text-xs font-semibold text-[#CBD5E1]"
                        >
                          Drop Decoy (-400 cr)
                        </button>
                      </>
                    ) : convoy.activeEncounter.kind === 'customs_checkpoint' ? (
                      <>
                        <button
                          type="button"
                          data-testid="convoy-choice-standard"
                          onClick={() => handleConvoyChoice('standard')}
                          className="min-h-[44px] rounded-xl border border-[#243449] bg-[#101824] text-xs font-semibold text-white"
                        >
                          Pay Tariff (-180 cr)
                        </button>
                        <button
                          type="button"
                          data-testid="convoy-choice-bribe"
                          onClick={() => handleConvoyChoice('bribe')}
                          className="min-h-[44px] rounded-xl border border-[#E0A43E]/60 bg-[#20190E] text-xs font-semibold text-[#FDE68A]"
                        >
                          Bribe Officer (-280 cr)
                        </button>
                        <button
                          type="button"
                          data-testid="convoy-choice-evade"
                          onClick={() => handleConvoyChoice('evade')}
                          className="min-h-[44px] rounded-xl bg-[#38BDF8] text-[#06121C] text-xs font-bold"
                        >
                          Smuggler Micro-Jump
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        data-testid="convoy-choice-standard"
                        onClick={() => handleConvoyChoice('standard')}
                        className="sm:col-span-3 min-h-[46px] rounded-xl bg-[#4EBA87] text-[#07150F] text-xs font-bold"
                      >
                        Jump to Next Hyperlane Waypoint
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#2E6F52] bg-[#0D1E19] p-4 space-y-3">
                  <div className="font-mono-tabular text-xs font-bold text-[#86EFAC]">
                    CONVOY TERMINUS REACHED · NET {convoy.netProfit >= 0 ? '+' : ''}
                    {convoy.netProfit.toLocaleString()} cr
                  </div>
                  <button
                    type="button"
                    onClick={() => setConvoy(null)}
                    className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold"
                  >
                    Plan Another Convoy
                  </button>
                </div>
              )}

              {/* Log */}
              <div className="rounded-xl border border-[#1B2635] bg-[#0E1520] p-3 space-y-1 max-h-28 overflow-y-auto overscroll-y-contain touch-pan-y text-xs text-[#CBD5E1]">
                {convoy.log.map((line, i) => (
                  <div key={`convoy-log-${i}`} className="border-b last:border-b-0 border-[#182230] pb-1 last:pb-0">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === 'espionage' && (
            <div className="space-y-4">
              {!espionageGate.allowed && (
                <div
                  data-testid="espionage-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{espionageGate.reason}</span>
                </div>
              )}

              {/* Covert Network Summary */}
              <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-3.5 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
                <div>
                  Covert Intel:{' '}
                  <strong className="text-[#E0A43E]">{exp.proxyEspionage.covertIntel}/100</strong> · Moles:{' '}
                  <strong className="text-[#7DD3FC]">{exp.proxyEspionage.plantedMoles.length}</strong> · Coups:{' '}
                  <strong className="text-[#86EFAC]">{exp.proxyEspionage.coupsExecuted}</strong>
                </div>
                {exp.proxyEspionage.bribedEnclaves.length > 0 && (
                  <div className="text-[11px] text-[#99F6E4]">
                    Enclave Assets: {exp.proxyEspionage.bribedEnclaves.join(', ')}
                  </div>
                )}
              </div>

              {/* Target Planet Selector for Border Proxy Coup */}
              <div className="space-y-1.5">
                <label
                  htmlFor="proxy-coup-planet"
                  className="text-xs font-semibold text-white block"
                >
                  Target Planet for Border Proxy Coup (Reshapes Galaxy Holomap Live)
                </label>
                <select
                  id="proxy-coup-planet"
                  data-testid="proxy-coup-planet-select"
                  value={targetPlanetId}
                  onChange={(e) => setTargetPlanetId(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#243449] bg-[#101824] px-3 text-xs text-white"
                >
                  {catalog.planets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} [{p.gridCoord ?? '—'}] ({p.region})
                    </option>
                  ))}
                </select>
              </div>

              {/* Espionage Ops */}
              <div className="grid grid-cols-1 gap-3">
                {EXPANSION_CATALOG.proxyEspionageOps.map((op) => {
                  const intelReq = (op as { intelCost?: number }).intelCost ?? 0;
                  const canRun =
                    espionageGate.allowed &&
                    state.credits >= op.cost &&
                    exp.proxyEspionage.covertIntel >= intelReq;
                  return (
                    <div
                      key={op.id}
                      className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-white">{op.title}</div>
                        <p className="text-xs text-[#CBD5E1]">{op.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          Cost {op.cost.toLocaleString()} cr
                          {intelReq > 0 ? ` · Needs ${intelReq} Intel` : ` · +${op.intelGain} Intel`} · +{op.heatDelta} Heat
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`espionage-op-${op.id}`}
                        disabled={!canRun}
                        onClick={() => handleEspionageOp(op.id)}
                        className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                          canRun
                            ? op.id === 'trigger_proxy_coup'
                              ? 'bg-[#F87171] text-[#1A080C] hover:bg-[#FCA5A5]'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                        }`}
                      >
                        {espionageGate.allowed ? (
                          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {espionageGate.allowed ? 'Execute' : `Age ${espionageGate.minAge ?? 18}+`}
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
