import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Dices,
  Flame,
  Gavel,
  Rocket,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  HallOfFameEntry,
  ShadowRivalDossier,
  TacticalShowdownMode,
} from '../engine/types';
import {
  applyTacticalShowdownOutcome,
  createTacticalShowdownSession,
  ensureShadowGalaxyRivals,
  exportCharacterAsShadowRivalCode,
  importShadowRivalCode,
  loadHallOfFame,
  recordShadowRivalShowdownResult,
  resolveTacticalShowdownRound,
  TACTICAL_SHOWDOWN_MOVES,
} from '../engine/engine';
import type { TacticalShowdownSession } from '../engine/forgeAndShowdowns';
import { playDatapadTone } from '../engine/sound';

interface TacticalShowdownModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialMode?: TacticalShowdownMode;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const MODE_META: Record<
  TacticalShowdownMode,
  {
    label: string;
    short: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accentText: string;
    accentBorder: string;
  }
> = {
  duel: {
    label: 'Stance Duel',
    short: 'Duel',
    subtitle: '3-round Lightsaber & Vibroblade Form counter clash',
    icon: Swords,
    accentText: 'text-[#38BDF8]',
    accentBorder: 'border-[#38BDF8]/50',
  },
  senate: {
    label: 'Senate Debate',
    short: 'Senate',
    subtitle: 'Filibusters, Shadow Dossiers & Coalition Whips on the Senate floor',
    icon: Gavel,
    accentText: 'text-[#E0A43E]',
    accentBorder: 'border-[#E0A43E]/50',
  },
  blockade: {
    label: 'Blockade Run',
    short: 'Blockade',
    subtitle: 'Punch past orbital cordons using Ship Deck Mods & micro-jumps',
    icon: Rocket,
    accentText: 'text-[#6EE7B7]',
    accentBorder: 'border-[#4EBA87]/50',
  },
  sabacc: {
    label: 'High-Stakes Sabacc',
    short: 'Sabacc',
    subtitle: 'Read the table, drop Shift-Tokens, and push Shadow Bluffs',
    icon: Dices,
    accentText: 'text-[#FDBA74]',
    accentBorder: 'border-[#E07A3E]/50',
  },
};

export const TacticalShowdownModal: React.FC<TacticalShowdownModalProps> = ({
  open,
  state,
  catalog,
  initialMode = 'duel',
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [view, setView] = useState<'arena' | 'rivals'>('arena');
  const [mode, setMode] = useState<TacticalShowdownMode>(initialMode);
  const [session, setSession] = useState<TacticalShowdownSession | null>(null);
  const [importInput, setImportInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const hofEntries: HallOfFameEntry[] = useMemo(() => (open ? loadHallOfFame() : []), [open]);
  const rivalState = useMemo(
    () => ensureShadowGalaxyRivals(state, hofEntries),
    [state, hofEntries]
  );
  const myExportCode = useMemo(
    () => exportCharacterAsShadowRivalCode(state, catalog),
    [state, catalog]
  );

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setSession(null);
      setNotice(null);
      setCopiedCode(false);
    }
  }, [open, initialMode, state.id]);

  if (!open) return null;

  const startShowdown = (targetMode: TacticalShowdownMode, rival?: ShadowRivalDossier) => {
    if (!state.alive || state.prison) {
      setNotice(state.prison ? 'Cannot enter showdowns while imprisoned.' : 'Character is deceased.');
      return;
    }
    setMode(targetMode);
    setView('arena');
    setNotice(null);
    playDatapadTone(targetMode === 'duel' ? 'duel' : targetMode === 'sabacc' ? 'sabacc' : 'confirm');
    setSession(createTacticalShowdownSession(state, targetMode, rival ?? null));
  };

  const handleChooseMove = (moveId: string) => {
    if (!session || session.finished) return;
    const next = resolveTacticalShowdownRound(session, moveId);
    setSession(next);
    const latest = next.roundLog[next.roundLog.length - 1];
    if (latest) {
      playDatapadTone(
        latest.advantage === 'counter' ? 'hit' : latest.advantage === 'countered' ? 'hazard' : 'tap'
      );
    }
    if (next.finished) {
      const applied = applyTacticalShowdownOutcome(state, next);
      let finalState = applied.state;
      if (next.rivalId) {
        finalState = recordShadowRivalShowdownResult(
          finalState,
          next.rivalId,
          Boolean(next.won),
          hofEntries
        );
      }
      playDatapadTone(next.won ? 'victory' : 'alert');
      setNotice(applied.summary);
      onCommitState(finalState, applied.summary);
    }
  };

  const handleCopyRivalCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(myExportCode);
      }
      setCopiedCode(true);
      playDatapadTone('confirm');
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setNotice('Copy the SW-RIVAL code directly from the dossier box below.');
    }
  };

  const handleImportRival = () => {
    const res = importShadowRivalCode(state, importInput, hofEntries);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      setImportInput('');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const activeMoves = TACTICAL_SHOWDOWN_MOVES[session?.mode ?? mode];
  const stats = state.tacticalShowdownStats;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="30-Second Tactical Showdowns and Shadow Galaxy Rivals"
      data-testid="tactical-showdown-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        {breadcrumbBar}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              30-Second Tactical Showdowns · {stats?.totalWins ?? 0}W–{stats?.totalLosses ?? 0}L ·{' '}
              {rivalState.totalRivalsDefeated} Rivals Defeated
            </div>
            <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
              Tactical Arena &amp; Shadow Galaxy Rivals
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Tactical Showdown"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Top Switcher */}
        <div className="shrink-0 px-4 py-2.5 border-b border-[#182230] grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="showdown-tab-arena"
            onClick={() => setView('arena')}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              view === 'arena'
                ? 'bg-[#E0A43E] text-[#090D12]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            Tactical Showdowns (4 Modes)
          </button>
          <button
            type="button"
            data-testid="showdown-tab-rivals"
            onClick={() => setView('rivals')}
            className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors ${
              view === 'rivals'
                ? 'bg-[#E07A3E] text-[#090D12]'
                : 'border border-[#233246] bg-[#101824] text-[#CBD5E1]'
            }`}
          >
            Shadow Galaxy Rivals ({rivalState.rivals.length})
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {notice && (
            <div
              data-testid="showdown-notice"
              className="rounded-xl border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#E2E8F0] leading-relaxed"
            >
              {notice}
            </div>
          )}

          {view === 'arena' && !session && (
            <div className="space-y-3">
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Pick a 3-round tactical clash. Each move counters another in a tight Star Wars duel loop—boosted by your forged Beskar armor, Starship Deck Mods, and Canon Divergence clout.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['duel', 'senate', 'blockade', 'sabacc'] as TacticalShowdownMode[]).map((m) => {
                  const meta = MODE_META[m];
                  const Icon = meta.icon;
                  return (
                    <button
                      key={m}
                      type="button"
                      data-testid={`start-showdown-${m}`}
                      onClick={() => startShowdown(m)}
                      className={`min-h-[88px] rounded-xl border ${meta.accentBorder} bg-[#0F1724] p-3.5 text-left hover:bg-[#142033] transition-colors space-y-1.5`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${meta.accentText}`}>
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                          {stats?.winsByMode?.[m] ?? 0} wins
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] leading-snug">{meta.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'arena' && session && (
            <div className="space-y-4" data-testid="active-showdown-board">
              <div className="rounded-xl border border-[#243449] bg-[#0F1724] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      {MODE_META[session.mode].label} · Round {session.round}/{session.maxRounds}
                    </div>
                    <h3 className="font-display text-lg font-bold text-white">
                      vs. {session.opponentName}
                    </h3>
                    <div className="text-xs text-[#94A3B8]">
                      {session.opponentTitle} · Power {session.opponentPower} · Stake{' '}
                      {session.stakeCredits.toLocaleString()} cr
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-xs text-[#8C9BAE]">Momentum</div>
                    <div
                      data-testid="showdown-momentum"
                      className={`text-xl font-bold ${
                        session.playerMomentum >= 50 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {session.playerMomentum}%
                    </div>
                  </div>
                </div>

                {/* Momentum Bar */}
                <div className="h-2.5 w-full rounded-full bg-[#1C2838] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      session.playerMomentum >= 50
                        ? 'bg-gradient-to-r from-[#38BDF8] to-[#4EBA87]'
                        : 'bg-[#D65A5A]'
                    }`}
                    style={{ width: `${session.playerMomentum}%` }}
                  />
                </div>

                {session.activeGearPerks.length > 0 && (
                  <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    Active Edge ({session.playerEdgeBonus >= 0 ? `+${session.playerEdgeBonus}` : session.playerEdgeBonus}):{' '}
                    {session.activeGearPerks.join(' · ')}
                  </div>
                )}
              </div>

              {!session.finished ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeMoves.map((mv) => (
                    <button
                      key={mv.id}
                      type="button"
                      data-testid={`showdown-move-${mv.id}`}
                      onClick={() => handleChooseMove(mv.id)}
                      className="min-h-[76px] rounded-xl border border-[#28394F] bg-[#101926] p-3 text-left hover:border-[#E0A43E] hover:bg-[#162235] transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{mv.label}</span>
                        <span className="font-mono-tabular text-[10px] text-[#E0A43E] uppercase">
                          {mv.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8] leading-snug">{mv.summary}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-[#2B435E] bg-[#0F1B2B] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-white">
                    <Trophy
                      className={`w-5 h-5 ${session.won ? 'text-[#E0A43E]' : 'text-[#FCA5A5]'}`}
                      aria-hidden="true"
                    />
                    <span>{session.won ? 'Showdown Victory!' : 'Showdown Defeat'}</span>
                  </div>
                  <button
                    type="button"
                    data-testid="showdown-play-again"
                    onClick={() => setSession(null)}
                    className="min-h-[44px] rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#090D12]"
                  >
                    Choose Another Showdown
                  </button>
                </div>
              )}

              {session.roundLog.length > 0 && (
                <div className="space-y-2">
                  {session.roundLog.map((entry) => (
                    <div
                      key={entry.round}
                      className="rounded-lg border border-[#1E2C3E] bg-[#0B1018] px-3 py-2 text-xs text-[#CBD5E1]"
                    >
                      <span className="font-mono-tabular text-[#E0A43E] mr-2">R{entry.round}</span>
                      {entry.narration}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {view === 'rivals' && (
            <div className="space-y-4" data-testid="shadow-galaxy-rivals-panel">
              {/* Share / Import Async Shadow Rival Codes */}
              <div className="rounded-xl border border-[#25364B] bg-[#0F1724] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">
                      Async Shadow Galaxy Dossier Exchange
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Export your character as a shareable rival code or import a friend’s retired legend to challenge offline.
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="copy-shadow-rival-code"
                    onClick={handleCopyRivalCode}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[#E0A43E]/50 bg-[#E0A43E]/15 px-3 text-xs font-bold text-[#FDE68A]"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copied Code' : 'Copy My Rival Code'}</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={importInput}
                    onChange={(e) => setImportInput(e.target.value)}
                    placeholder="Paste SW-RIVAL:{...} dossier code..."
                    aria-label="Import Shadow Rival Dossier Code"
                    className="flex-1 min-h-[44px] rounded-lg border border-[#243449] bg-[#090F17] px-3 text-xs text-white placeholder:text-[#64748B]"
                  />
                  <button
                    type="button"
                    data-testid="import-shadow-rival-btn"
                    onClick={handleImportRival}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E07A3E] px-4 text-xs font-bold text-[#090D12] shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Import Rival</span>
                  </button>
                </div>
              </div>

              {/* Active Roster of Curated, Hall of Legends & Imported Rivals */}
              <div className="space-y-2.5">
                {rivalState.rivals.map((rival) => {
                  const meta = MODE_META[rival.specialty];
                  return (
                    <div
                      key={rival.id}
                      data-testid={`shadow-rival-${rival.id}`}
                      className="rounded-xl border border-[#223146] bg-[#0E1520] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular text-[10px] uppercase">
                            <span className={meta.accentText}>{meta.label}</span>
                            <span className="text-[#475569]">·</span>
                            <span className="text-[#E0A43E]">Tier {rival.rankTier}</span>
                            <span className="text-[#475569]">·</span>
                            <span className="text-[#94A3B8]">
                              {rival.source === 'hall_of_legends'
                                ? 'Your Retired Legend'
                                : rival.source === 'imported'
                                  ? 'Imported Shadow Rival'
                                  : 'Galactic Nemesis'}
                            </span>
                            {rival.bloodFeudGeneration && (
                              <>
                                <span className="text-[#475569]">·</span>
                                <span className="text-[#FCA5A5] font-bold">
                                  Gen {rival.bloodFeudGeneration} Blood Feud
                                </span>
                              </>
                            )}
                          </div>
                          <div className="font-display text-base font-bold text-white">
                            {rival.name}
                          </div>
                          <div className="text-xs text-[#94A3B8]">{rival.title}</div>
                        </div>
                        <div className="text-right font-mono-tabular shrink-0">
                          <div className="text-xs font-bold text-[#6EE7B7]">
                            +{rival.bountyReward.toLocaleString()} cr
                          </div>
                          <div className="text-[10px] text-[#8C9BAE]">
                            Power {rival.powerRating} · Defeated {rival.defeatedCount}x
                          </div>
                        </div>
                      </div>

                      <p className="text-xs italic text-[#CBD5E1]">“{rival.taunt}”</p>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          data-testid={`challenge-rival-${rival.id}`}
                          onClick={() => startShowdown(rival.specialty, rival)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#090D12] hover:bg-[#EEB854]"
                        >
                          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Challenge ({meta.short})</span>
                        </button>
                      </div>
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
