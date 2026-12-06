import React, { useEffect, useState } from 'react';
import { Crosshair, Lock, MapPin, Radar, ShieldAlert, Skull, Snowflake, X } from 'lucide-react';
import type { BountyHuntSession, CharacterState, GameCatalog } from '../engine/types';
import { checkBountyHuntAccess } from '../engine/ageAndRoleGates';
import {
  commitBountyHuntOutcome,
  createBountyHuntSession,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
  resolveBountyConfrontation,
  submitBountyLocationGuess,
  unlockBountyClue,
} from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';

interface BountyHuntModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
}

export const BountyHuntModal: React.FC<BountyHuntModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onClose,
}) => {
  const [session, setSession] = useState<BountyHuntSession | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSession(null);
      setNotice(null);
    }
  }, [open, state.id]);

  if (!open) return null;

  const exp = ensureGalacticExpansionState(state, catalog);
  const bountyGate = checkBountyHuntAccess(state);

  const handleAccept = (contractId: string) => {
    if (!bountyGate.allowed) {
      playDatapadTone('alert');
      setNotice(bountyGate.reason);
      return;
    }
    playDatapadTone('confirm');
    setNotice(null);
    setSession(createBountyHuntSession(state, catalog, contractId));
  };

  const handleScanClue = () => {
    if (!session) return;
    playDatapadTone('nav');
    setSession(unlockBountyClue(session));
  };

  const handleGuessWorld = (planetId: string) => {
    if (!session) return;
    const next = submitBountyLocationGuess(session, planetId);
    setSession(next);
    playDatapadTone(next.stage === 'confront' ? 'victory' : 'alert');
  };

  const handleConfront = (approach: 'carbonite' | 'eliminate' | 'counter_rival') => {
    if (!session) return;
    const next = resolveBountyConfrontation(session, state, approach);
    setSession(next);

    if (next.stage === 'resolved') {
      const committed = commitBountyHuntOutcome(state, next);
      setNotice(committed.message);
      onCommitState(committed.state, committed.message);
      playDatapadTone(committed.success ? 'victory' : 'alert');
    } else {
      playDatapadTone(next.rivalDefeated ? 'victory' : 'alert');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Bounty Hunting Contracts"
      data-testid="bounty-hunt-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Bounty Hunters&rsquo; Guild · Completed: {exp.bountyStats.huntsCompleted} · Carbonite Alive:{' '}
              {exp.bountyStats.capturedAliveCount}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Sector Tracking &amp; Bounty Contracts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSession(null);
              onClose();
            }}
            aria-label="Close Bounty Contracts"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 max-h-[calc(93dvh-5rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-lg border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {!session && (
            <div className="space-y-3">
              {!bountyGate.allowed && (
                <div
                  data-testid="bounty-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{bountyGate.reason}</span>
                </div>
              )}

              <p className="text-xs text-[#9FB0C3]">
                Accept a holopuck, triangulate the quarry across canonical Star Wars grid sectors and hyperlanes, fend off rival hunters, and choose <strong>Carbonite Freeze (Alive · +40% Payout)</strong> or <strong>Eliminate</strong>.
              </p>

              {EXPANSION_CATALOG.bountyContracts.map((contract) => (
                <div
                  key={contract.id}
                  className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold text-white">{contract.targetName}</span>
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {contract.species} · Threat Tier {contract.difficulty}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1]">{contract.charge}</p>
                    <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Base {contract.basePayout.toLocaleString()} cr · Alive Carbonite{' '}
                      {Math.round(contract.basePayout * 1.4).toLocaleString()} cr
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`accept-bounty-${contract.id}`}
                    disabled={!bountyGate.allowed}
                    onClick={() => handleAccept(contract.id)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {bountyGate.allowed ? (
                      <Crosshair className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    )}
                    {bountyGate.allowed ? 'Take Puck' : `Age ${bountyGate.minAge ?? 16}+`}
                  </button>
                </div>
              ))}
            </div>
          )}

          {session && (
            <div data-testid="bounty-active-hunt" className="space-y-4">
              {/* Target Dossier */}
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-white">
                    Target: {session.targetName} ({session.species})
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                    Alive: {Math.round(session.basePayout * 1.4).toLocaleString()} cr · Dead:{' '}
                    {session.basePayout.toLocaleString()} cr
                  </span>
                </div>
                <p className="text-xs text-[#9FB0C3]">{session.charge}</p>
                <div className="rounded-lg border border-[#1C2A3B] bg-[#0B121D] p-3 text-xs text-[#CBD5E1]">
                  {session.summaryText}
                </div>
              </div>

              {session.stage === 'track' && (
                <div className="space-y-3.5">
                  {/* Sector Clues */}
                  <div className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                        <Radar className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                        Triangulation Clues ({session.cluesUnlocked}/3)
                      </span>
                      {session.cluesUnlocked < 3 && (
                        <button
                          type="button"
                          data-testid="bounty-scan-clue-btn"
                          onClick={handleScanClue}
                          className="min-h-[36px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#0E2030] text-[11px] font-semibold text-[#9ED8FF]"
                        >
                          Run Sector Ping
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs text-[#CBD5E1]">
                      <div>
                        <span className="font-mono-tabular text-[11px] text-[#E0A43E] mr-1.5">
                          Clue 1:
                        </span>
                        {session.hyperlaneHint}
                      </div>
                      {session.cluesUnlocked >= 2 && (
                        <div>
                          <span className="font-mono-tabular text-[11px] text-[#38BDF8] mr-1.5">
                            Clue 2:
                          </span>
                          {session.sectorHint}
                        </div>
                      )}
                      {session.cluesUnlocked >= 3 && (
                        <div>
                          <span className="font-mono-tabular text-[11px] text-[#86EFAC] mr-1.5">
                            Clue 3:
                          </span>
                          {session.localIntel} — Confirmed world: <strong>{session.targetPlanetName} [{session.targetGridCoord}]</strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Candidate Sector Planets */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-white">
                      Select Quarry&rsquo;s Planetary Coordinates to Intercept
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {session.candidatePlanetIds.map((pid) => {
                        const planet = catalog.planets.find((p) => p.id === pid);
                        return (
                          <button
                            key={pid}
                            type="button"
                            data-testid={`bounty-guess-${pid}`}
                            onClick={() => handleGuessWorld(pid)}
                            className="min-h-[52px] p-3 rounded-xl border border-[#233246] bg-[#101824] hover:border-[#E0A43E] text-left flex items-center justify-between gap-2 transition-colors"
                          >
                            <div>
                              <div className="text-xs font-semibold text-white">
                                {planet?.name ?? pid}
                              </div>
                              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                {planet?.region ?? 'Outer Rim'}
                              </div>
                            </div>
                            <span className="font-mono-tabular text-xs font-bold text-[#E0A43E] inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                              {planet?.gridCoord ?? '—'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {session.stage === 'confront' && (
                <div className="space-y-3">
                  {session.rivalAmbushActive && (
                    <div className="rounded-xl border border-[#7F2929] bg-[#211116] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                          Rival Bounty Hunter Interference: {session.rivalHunterName}
                        </div>
                        <p className="text-xs text-[#CBD5E1]">
                          Outdraw your rival first to remove their interference penalty and claim an extra +800 cr Guild bonus!
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="bounty-counter-rival-btn"
                        onClick={() => handleConfront('counter_rival')}
                        className="min-h-[44px] px-4 rounded-lg bg-[#F87171] text-[#1A080C] text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        Outdraw Rival
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      data-testid="bounty-carbonite-btn"
                      onClick={() => handleConfront('carbonite')}
                      className="min-h-[60px] p-3.5 rounded-xl border border-[#38BDF8] bg-[#0E2030] hover:bg-[#132B40] text-left space-y-1"
                    >
                      <div className="text-xs font-bold text-[#7DD3FC] inline-flex items-center gap-1.5">
                        <Snowflake className="w-4 h-4" aria-hidden="true" />
                        Carbonite Freeze (Alive · +40%)
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                        Higher difficulty · {Math.round(session.basePayout * 1.4).toLocaleString()} cr payout
                      </div>
                    </button>

                    <button
                      type="button"
                      data-testid="bounty-eliminate-btn"
                      onClick={() => handleConfront('eliminate')}
                      className="min-h-[60px] p-3.5 rounded-xl border border-[#E0A43E] bg-[#1F180D] hover:bg-[#2A2010] text-left space-y-1"
                    >
                      <div className="text-xs font-bold text-[#FDE68A] inline-flex items-center gap-1.5">
                        <Skull className="w-4 h-4" aria-hidden="true" />
                        Eliminate Target (Dead)
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                        Safer odds · {session.basePayout.toLocaleString()} cr payout
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {session.stage === 'resolved' && (
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSession(null)}
                    className="min-h-[46px] flex-1 rounded-xl bg-[#E0A43E] text-[#0B0F14] text-xs sm:text-sm font-bold"
                  >
                    Return to Bounty Board
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSession(null);
                      onClose();
                    }}
                    className="min-h-[46px] px-4 rounded-xl border border-[#243449] bg-[#101824] text-xs font-semibold text-[#CBD5E1]"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
