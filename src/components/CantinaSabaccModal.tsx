import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Ear,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { CharacterState } from '../engine/types';
import { checkCantinaRumorAccess, checkSabaccAccess } from '../engine/ageAndRoleGates';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import {
  buyCantinaRumor,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
} from '../engine/galacticExpansion';
import {
  applyKesselCheatResult,
  chooseKesselImpostorValue,
  createFathierRaceSession,
  createKesselSabaccSession,
  evaluateKesselHand,
  KESSEL_SHIFT_TOKENS,
  playKesselShiftToken,
  startNextKesselRound,
  stepFathierRaceTick,
  stepKesselPlayerAction,
  type FathierRaceSession,
  type KesselCardFamily,
  type KesselSabaccCard,
  type KesselSabaccSession,
  type ShiftTokenId,
} from '../engine/outlawsGambling';
import { playDatapadTone } from '../engine/sound';
import { drawHoloScanlinesAndBrackets, prefersReducedMotion } from './minigames/shared';
import { drawFathierRunnerSprite } from './minigames/combatCanvasShared';

interface CantinaSabaccModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const KesselCardView: React.FC<{
  card: KesselSabaccCard;
  hidden?: boolean;
  compact?: boolean;
}> = ({ card, hidden, compact }) => {
  const sizeClass = compact
    ? 'w-11 h-15 rounded-lg text-[10px]'
    : 'w-16 h-22 sm:w-20 sm:h-26 rounded-xl text-xs';

  const isSand = card.family === 'sand';
  if (hidden) {
    return (
      <div
        className={`${sizeClass} border flex flex-col items-center justify-center font-mono-tabular ${
          isSand
            ? 'border-[#8C6D2E] bg-[#1E190E] text-[#C8A65B]'
            : 'border-[#7F2929] bg-[#1E0F14] text-[#D88282]'
        }`}
      >
        <span className="font-bold">?</span>
        <span className="text-[8px] opacity-80">{isSand ? 'SAND' : 'BLOOD'}</span>
      </div>
    );
  }

  const displayVal =
    card.kind === 'sylop'
      ? '◈'
      : card.kind === 'impostor'
        ? card.resolvedValue !== undefined
          ? `${card.resolvedValue}*`
          : '🎲'
        : `${card.value ?? '?'}`;

  const subTag =
    card.kind === 'sylop' ? 'SYLOP' : card.kind === 'impostor' ? 'IMPSTR' : isSand ? 'SAND' : 'BLOOD';

  return (
    <div
      className={`${sizeClass} border px-1.5 py-1.5 flex flex-col items-center justify-between font-mono-tabular shadow-sm ${
        card.kind === 'sylop'
          ? 'border-[#FDE047] bg-gradient-to-b from-[#2E240A] to-[#1A1406] text-[#FEF08A]'
          : isSand
            ? 'border-[#E0A43E] bg-gradient-to-b from-[#2A200D] to-[#171209] text-[#FDE68A]'
            : 'border-[#F87171] bg-gradient-to-b from-[#2D1016] to-[#180A0D] text-[#FCA5A5]'
      }`}
    >
      <span className="text-[8px] tracking-wider opacity-85">{isSand ? 'SAND' : 'BLOOD'}</span>
      <span className={compact ? 'text-sm font-bold' : 'text-xl sm:text-2xl font-bold'}>{displayVal}</span>
      <span className="text-[8px] font-semibold opacity-80">{subTag}</span>
    </div>
  );
};

interface ActiveCheatQte {
  kind: 'companion_peek' | 'double_draw' | 'magnetic_dice';
  family?: KesselCardFamily;
  targetSeatId?: string;
  label: string;
}

const FATHIER_W = 680;
const FATHIER_H = 290;
const FATHIER_WAGERS = [250, 500, 1500, 5000] as const;

export const CantinaSabaccModal: React.FC<CantinaSabaccModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const lore = useMemo(
    () => getEraCombatLore(state.eraId, state.factionId),
    [state.eraId, state.factionId]
  );

  const [tab, setTab] = useState<'sabacc' | 'fathier' | 'rumors'>('sabacc');
  const [selectedStakeId, setSelectedStakeId] = useState<string>(
    EXPANSION_CATALOG.sabaccStakes[0].id
  );
  const [session, setSession] = useState<KesselSabaccSession | null>(null);
  const [activeCheat, setActiveCheat] = useState<ActiveCheatQte | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Fathier Racing State
  const [tipPurchased, setTipPurchased] = useState(false);
  const [fathierSession, setFathierSession] = useState<FathierRaceSession>(() =>
    createFathierRaceSession(lore, false)
  );

  const qteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const qteCursorRef = useRef({ pos: 0.1, dir: 1 });
  const fathierCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fathierSessionRef = useRef(fathierSession);
  fathierSessionRef.current = fathierSession;
  const fathierSettledRef = useRef(false);

  const exp = useMemo(() => ensureGalacticExpansionState(state), [state]);
  const sabaccGate = useMemo(() => checkSabaccAccess(state), [state]);
  const rumorGate = useMemo(() => checkCantinaRumorAccess(state), [state]);
  const hasActiveRumor = exp.activeRumors.some((r) => !r.consumed);

  useEffect(() => {
    if (!open) {
      setSession(null);
      setActiveCheat(null);
      setNotice(null);
      setTipPurchased(false);
      fathierSettledRef.current = false;
    } else {
      setFathierSession(createFathierRaceSession(lore, hasActiveRumor));
      fathierSettledRef.current = false;
    }
  }, [open, state.id, lore]);

  const commitGamblingResult = (
    payoutDelta: number,
    won: boolean,
    caught: boolean,
    title: string,
    summaryText: string
  ) => {
    const nextExp = ensureGalacticExpansionState(state);
    const nextCredits = Math.max(0, state.credits + payoutDelta);
    const nextMorale = Math.max(
      0,
      Math.min(100, state.stats.morale + (won ? 5 : caught ? -10 : -2))
    );
    const nextHeat = Math.max(0, Math.min(100, state.galactic_heat + (caught ? 12 : 0)));

    const nextState: CharacterState = {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat: nextHeat,
      stats: {
        ...state.stats,
        morale: nextMorale,
      },
      expansionState: {
        ...nextExp,
        sabaccHandsPlayed: nextExp.sabaccHandsPlayed + 1,
        sabaccHandsWon: nextExp.sabaccHandsWon + (won ? 1 : 0),
        sabaccNetCredits: nextExp.sabaccNetCredits + payoutDelta,
      },
      chronicle: [
        {
          id: `cantina_${Date.now()}`,
          year: state.currentYear,
          age: state.age,
          type: caught ? 'warning' : 'life',
          title,
          body: summaryText,
        },
        ...state.chronicle,
      ],
    };

    onCommitState(nextState, summaryText);
  };

  // Interactive 60fps Star Wars Outlaws Cheat QTE Canvas
  useEffect(() => {
    if (!activeCheat) return;
    const canvas = qteCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    qteCursorRef.current = { pos: 0.12, dir: 1 };
    let lastNow = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const c = qteCursorRef.current;
      const speed = activeCheat.kind === 'magnetic_dice' ? 1.55 : activeCheat.kind === 'double_draw' ? 1.38 : 1.2;
      c.pos += c.dir * speed * dt;
      if (c.pos >= 0.94) {
        c.pos = 0.94;
        c.dir = -1;
      } else if (c.pos <= 0.06) {
        c.pos = 0.06;
        c.dir = 1;
      }

      const W = canvas.width;
      const H = canvas.height;
      ctx.fillStyle = '#070C14';
      ctx.fillRect(0, 0, W, H);

      // Track bar
      const barX = 28;
      const barY = H / 2 - 14;
      const barW = W - 56;
      const barH = 28;
      ctx.fillStyle = '#111A28';
      ctx.strokeStyle = '#2B3E57';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 8);
      ctx.fill();
      ctx.stroke();

      // Sweet Spot Target Zone (0.38 .. 0.62)
      const zoneX = barX + barW * 0.38;
      const zoneW = barW * 0.24;
      ctx.fillStyle = 'rgba(78, 186, 135, 0.28)';
      ctx.strokeStyle = '#4EBA87';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(zoneX, barY + 2, zoneW, barH - 4, 6);
      ctx.fill();
      ctx.stroke();

      // Moving Indicator
      const cx = barX + barW * c.pos;
      const inZone = c.pos >= 0.38 && c.pos <= 0.62;
      ctx.fillStyle = inZone ? '#86EFAC' : '#FDE047';
      ctx.shadowColor = inZone ? '#4EBA87' : '#E0A43E';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(cx - 6, barY - 4, 12, barH + 8, 4);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText('TAP BAR INSIDE GREEN ZONE TO PULL OFF CHEAT', W / 2, 18);

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeCheat]);

  // 60fps 6-Lane Fathier Track Canvas Loop
  useEffect(() => {
    if (!open || tab !== 'fathier') return;
    const canvas = fathierCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    let time = 0;
    let lastNow = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      time += dt;

      let cur = fathierSessionRef.current;
      if (cur.phase === 'racing') {
        const stepped = stepFathierRaceTick(cur, dt);
        fathierSessionRef.current = stepped;
        setFathierSession(stepped);
        cur = stepped;
        if (stepped.phase === 'finished' && !fathierSettledRef.current) {
          fathierSettledRef.current = true;
          const won = stepped.payoutDelta > 0;
          playDatapadTone(won ? 'victory' : 'alert');
          commitGamblingResult(
            stepped.payoutDelta,
            won,
            false,
            `Fathier Racing — ${stepped.trackName}`,
            stepped.commentary
          );
        }
      }

      // Draw Track Arena
      const bg = ctx.createLinearGradient(0, 0, 0, FATHIER_H);
      bg.addColorStop(0, '#0D131D');
      bg.addColorStop(1, '#1A1612');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, FATHIER_W, FATHIER_H);

      const startX = 64;
      const finishX = FATHIER_W - 56;
      const trackSpan = finishX - startX;
      const laneH = (FATHIER_H - 34) / 6;

      // Starting Gate & Checkered Finish Line
      ctx.strokeStyle = 'rgba(224, 164, 62, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, 20);
      ctx.lineTo(startX, FATHIER_H - 12);
      ctx.stroke();

      for (let cy = 20; cy < FATHIER_H - 14; cy += 10) {
        ctx.fillStyle = Math.floor(cy / 10) % 2 === 0 ? '#FFFFFF' : '#1E293B';
        ctx.fillRect(finishX, cy, 8, 10);
      }

      // 6 Fathier Lanes
      cur.racers.forEach((r, idx) => {
        const ly = 22 + idx * laneH;
        const cy = ly + laneH / 2;
        const isPicked = r.id === cur.selectedRacerId;

        ctx.fillStyle = isPicked
          ? 'rgba(224, 164, 62, 0.14)'
          : idx % 2 === 0
            ? 'rgba(30, 41, 59, 0.34)'
            : 'rgba(15, 23, 42, 0.25)';
        ctx.fillRect(14, ly + 1, FATHIER_W - 28, laneH - 2);

        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = isPicked ? '#FDE68A' : '#94A3B8';
        ctx.fillText(`#${idx + 1}`, 22, cy + 4);

        const rx = startX + (r.progress / 100) * trackSpan;
        drawFathierRunnerSprite(
          ctx,
          rx,
          cy,
          r.silkColor,
          cur.phase === 'racing' ? time * 1.4 + idx : idx * 0.4,
          isPicked
        );

        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(`${r.name} (${r.odds}×)`, Math.min(finishX - 110, rx + 24), cy - 8);
      });

      drawHoloScanlinesAndBrackets(ctx, FATHIER_W, FATHIER_H, 'rgba(224, 164, 62, 0.38)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, tab]);

  if (!open) return null;

  const selectedStake =
    EXPANSION_CATALOG.sabaccStakes.find((s) => s.id === selectedStakeId) ??
    EXPANSION_CATALOG.sabaccStakes[0];

  const settleKesselIfDone = (next: KesselSabaccSession) => {
    setSession(next);
    if (next.phase === 'match_over') {
      playDatapadTone(next.outcome === 'win' ? 'victory' : 'alert');
      commitGamblingResult(
        next.payoutDelta,
        next.outcome === 'win',
        next.outcome === 'caught',
        `Kessel Sabacc — ${lore.cantinaVenue}`,
        next.statusMessage
      );
    }
  };

  const handleDealKessel = () => {
    if (!sabaccGate.allowed) {
      playDatapadTone('alert');
      setNotice(sabaccGate.reason);
      return;
    }
    if (state.credits < selectedStake.wager) {
      playDatapadTone('alert');
      setNotice(`Need at least ${selectedStake.wager.toLocaleString()} cr to sit at this table.`);
      return;
    }
    playDatapadTone('confirm');
    setNotice(null);
    setActiveCheat(null);
    setSession(createKesselSabaccSession(selectedStake.id, selectedStake.wager, lore, 4));
  };

  const handleKesselAction = (
    action:
      | { kind: 'draw_deck'; family: KesselCardFamily }
      | { kind: 'take_discard'; family: KesselCardFamily }
      | { kind: 'stand' }
      | { kind: 'pick_double_draw'; cardId: string }
  ) => {
    if (!session || session.phase !== 'playing') return;
    const next = stepKesselPlayerAction(session, action);
    playDatapadTone(next.phase === 'round_reveal' ? 'confirm' : 'nav');
    settleKesselIfDone(next);
  };

  const handlePlayToken = (tokenId: ShiftTokenId) => {
    if (!session || session.phase !== 'playing') return;
    const next = playKesselShiftToken(session, tokenId);
    playDatapadTone('force');
    setSession(next);
  };

  const handleResolveCheatQte = () => {
    if (!activeCheat || !session) return;
    const pos = qteCursorRef.current.pos;
    const succeeded = pos >= 0.36 && pos <= 0.64;
    const next = applyKesselCheatResult(session, activeCheat.kind, succeeded, {
      targetSeatId: activeCheat.targetSeatId,
      family: activeCheat.family,
    });
    setActiveCheat(null);
    playDatapadTone(succeeded ? 'victory' : 'alert');
    settleKesselIfDone(next);
  };

  const handleBuySyndicateTip = () => {
    if (state.credits < 350) {
      playDatapadTone('alert');
      setNotice('Need 350 cr to bribe the paddock slicer for fixed-race intel.');
      return;
    }
    playDatapadTone('victory');
    setTipPurchased(true);
    const nextRace = createFathierRaceSession(lore, true);
    setFathierSession(nextRace);
    fathierSessionRef.current = nextRace;
    fathierSettledRef.current = false;
    onCommitState(
      { ...state, credits: Math.max(0, state.credits - 350) },
      'Purchased Syndicate Fixed-Race Datapad Tip (-350 cr).'
    );
  };

  const handleStartFathierRace = () => {
    if (!sabaccGate.allowed) {
      playDatapadTone('alert');
      setNotice(sabaccGate.reason);
      return;
    }
    if (state.credits < fathierSession.wager) {
      playDatapadTone('alert');
      setNotice(`Need ${fathierSession.wager.toLocaleString()} cr to place this Fathier ticket.`);
      return;
    }
    playDatapadTone('confirm');
    fathierSettledRef.current = false;
    const started: FathierRaceSession = { ...fathierSession, phase: 'racing' };
    setFathierSession(started);
    fathierSessionRef.current = started;
  };

  const handleBuyRumor = (rumorId: string) => {
    const res = buyCantinaRumor(state, rumorId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const playerSeat = session?.seats[0] ?? null;
  const playerEval =
    session && playerSeat
      ? evaluateKesselHand(playerSeat.sandCard, playerSeat.bloodCard, session.cookTheBooksActive)
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cantina Sabacc Table, Fathier Track and Rumor Broker"
      data-testid="cantina-sabacc-modal"
      className="fixed inset-0 z-50 pt-safe-top flex flex-col bg-[#05080F] text-white h-[100dvh] w-full overflow-hidden"
    >
      <div className="w-full max-w-6xl mx-auto h-full flex flex-col bg-[#080D16] sm:border-x sm:border-[#1E2B3D] overflow-hidden">
        {breadcrumbBar}
        {/* Compact Full-Screen Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {lore.cantinaVenue} · {state.credits.toLocaleString()} cr · Wins: {exp.sabaccHandsWon}
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              Kessel Sabacc · Fathier Racing · Rumor Broker
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cantina Lounge"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Tabs */}
        <div className="shrink-0 px-3.5 py-2 sm:px-5 border-b border-[#182230] flex flex-wrap items-center gap-2 bg-[#0A101B]">
          <button
            type="button"
            data-testid="cantina-tab-sabacc"
            onClick={() => {
              playDatapadTone('nav');
              setTab('sabacc');
            }}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'sabacc'
                ? 'bg-[#E0A43E] text-[#0B0F14]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Dices className="w-3.5 h-3.5" aria-hidden="true" />
            Kessel Sabacc
          </button>
          <button
            type="button"
            data-testid="cantina-tab-fathier"
            onClick={() => {
              playDatapadTone('nav');
              setTab('fathier');
            }}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'fathier'
                ? 'bg-[#4EBA87] text-[#06140E]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
            Fathier Track
          </button>
          <button
            type="button"
            data-testid="cantina-tab-rumors"
            onClick={() => {
              playDatapadTone('nav');
              setTab('rumors');
            }}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'rumors'
                ? 'bg-[#38BDF8] text-[#06121C]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Ear className="w-3.5 h-3.5" aria-hidden="true" />
            Rumor Broker ({exp.activeRumors.filter((r) => !r.consumed).length})
          </button>
        </div>

        {/* Scrollable Full-Viewport Cantina Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3.5 sm:px-5 space-y-3.5">
          {notice && (
            <div className="rounded-lg border border-[#2B435E] bg-[#101C2B] px-3.5 py-2 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {/* ===================== TAB 1: KESSEL SABACC ===================== */}
          {tab === 'sabacc' && !session && (
            <div className="max-w-3xl mx-auto space-y-4">
              {!sabaccGate.allowed && (
                <div
                  data-testid="sabacc-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{sabaccGate.reason}</span>
                </div>
              )}

              <div className="rounded-xl border border-[#2A3C52] bg-[#101824] p-4 space-y-2">
                <div className="text-sm font-semibold text-[#E0A43E]">
                  Star Wars Outlaws Rules — Kessel Sabacc ({lore.cantinaVenue})
                </div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Match your <strong className="text-[#FDE68A]">Sand (Gold 1–6)</strong> and{' '}
                  <strong className="text-[#FCA5A5]">Blood (Crimson 1–6)</strong> cards to form a Sabacc pair (lowest pair wins: <strong>1-1 Prime Sabacc</strong>, or twin <strong>◈ Sylops = Pure Sabacc</strong>). Spend chips to draw, unleash <strong>Shift Tokens</strong> (Free Draw, Refund, General Tariff, Cook the Books), or risk live <strong>Companion Peek</strong>, <strong>Double Draw</strong>, and <strong>Magnetic Dice</strong> cheats!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EXPANSION_CATALOG.sabaccStakes.map((stake) => {
                  const active = selectedStakeId === stake.id;
                  const affordable = state.credits >= stake.wager;
                  return (
                    <button
                      key={stake.id}
                      type="button"
                      data-testid={`sabacc-stake-${stake.id}`}
                      onClick={() => setSelectedStakeId(stake.id)}
                      className={`min-h-[56px] p-3 rounded-xl border text-left transition-colors ${
                        active
                          ? 'border-[#E0A43E] bg-[#1C180E]'
                          : 'border-[#233246] bg-[#101824] hover:border-[#3B526E]'
                      } ${!affordable ? 'opacity-55' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{stake.label}</span>
                        <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                          {stake.wager.toLocaleString()} cr
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                        4-Player Pot: {(stake.wager * 4).toLocaleString()} cr
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="sabacc-deal-btn"
                disabled={!sabaccGate.allowed || state.credits < selectedStake.wager}
                onClick={handleDealKessel}
                className="min-h-[48px] w-full rounded-xl bg-[#E0A43E] text-[#0B0F14] text-sm font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed"
              >
                {!sabaccGate.allowed
                  ? `Locked · Requires Age ${sabaccGate.minAge ?? 18}+`
                  : `Buy In (${selectedStake.wager.toLocaleString()} cr) & Deal Kessel Sabacc`}
              </button>
            </div>
          )}

          {tab === 'sabacc' && session && playerSeat && playerEval && (
            <div data-testid="sabacc-active-table" className="max-w-5xl mx-auto space-y-3">
              {/* 3 Syndicate Rivals Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {session.seats.slice(1).map((seat) => {
                  const revealed =
                    session.phase === 'round_reveal' ||
                    session.phase === 'match_over' ||
                    seat.peekedByPlayer;
                  const ev = revealed
                    ? evaluateKesselHand(seat.sandCard, seat.bloodCard, session.cookTheBooksActive)
                    : null;
                  return (
                    <div
                      key={seat.id}
                      className={`rounded-xl border p-2.5 space-y-2 ${
                        seat.eliminated
                          ? 'border-[#1E293B] bg-[#0B1018] opacity-45'
                          : session.winnerSeatId === seat.id && session.phase !== 'playing'
                            ? 'border-[#E0A43E] bg-[#1D180C]'
                            : 'border-[#1E2C3E] bg-[#0D1520]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-mono-tabular text-[11px]">
                        <span className="font-semibold text-white truncate">{seat.name}</span>
                        <span className="text-[#E0A43E] shrink-0">
                          {seat.eliminated ? 'OUT' : `${seat.chips} Chips`}
                        </span>
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <KesselCardView card={seat.sandCard} hidden={!revealed} compact />
                        <KesselCardView card={seat.bloodCard} hidden={!revealed} compact />
                      </div>
                      <div className="font-mono-tabular text-[10px] text-center text-[#94A3B8]">
                        {seat.eliminated
                          ? 'Eliminated'
                          : revealed && ev
                            ? ev.label
                            : seat.embargoed
                              ? 'EMBARGOED'
                              : seat.stoodThisTurn
                                ? 'Stood'
                                : `Taxed: ${seat.taxedChips}`}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Center Cantina Felt Table: Pot, Suspicion & Discards */}
              <div className="rounded-2xl border border-[#2C4740] bg-gradient-to-b from-[#0E1F1C] to-[#0A1418] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="font-mono-tabular text-[11px] font-bold text-[#E0A43E]">
                      ROUND {session.round} · TURN {session.turn}/{session.maxTurns} · POT{' '}
                      {session.potCredits.toLocaleString()} CR
                      {session.cookTheBooksActive ? ' · COOK THE BOOKS (6-6 HIGH!)' : ''}
                    </div>
                    <p className="text-xs text-[#CBD5E1]">{session.statusMessage}</p>
                  </div>
                  <div className="min-w-[140px] space-y-1">
                    <div className="flex items-center justify-between font-mono-tabular text-[10px]">
                      <span className="text-[#94A3B8] inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3 text-[#F87171]" aria-hidden="true" />
                        Suspicion
                      </span>
                      <span className={session.suspicion >= 70 ? 'text-[#F87171] font-bold' : 'text-[#E0A43E]'}>
                        {session.suspicion}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#182230] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          session.suspicion >= 70 ? 'bg-[#EF4444]' : 'bg-[#E0A43E]'
                        }`}
                        style={{ width: `${session.suspicion}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Face-Up Sand & Blood Discards */}
                {session.phase === 'playing' && (
                  <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => handleKesselAction({ kind: 'take_discard', family: 'sand' })}
                      className="flex flex-col items-center gap-1 group"
                    >
                      <span className="font-mono-tabular text-[10px] text-[#FDE68A] group-hover:underline">
                        Take Sand Discard
                      </span>
                      <KesselCardView card={session.sandDiscard} compact />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKesselAction({ kind: 'take_discard', family: 'blood' })}
                      className="flex flex-col items-center gap-1 group"
                    >
                      <span className="font-mono-tabular text-[10px] text-[#FCA5A5] group-hover:underline">
                        Take Blood Discard
                      </span>
                      <KesselCardView card={session.bloodDiscard} compact />
                    </button>
                  </div>
                )}

                {/* Double Draw Choice Tray */}
                {session.doubleDrawCards && session.phase === 'playing' && (
                  <div className="rounded-xl border border-[#4EBA87] bg-[#0D211B] p-3 space-y-2 text-center">
                    <div className="text-xs font-bold text-[#86EFAC]">
                      DOUBLE DRAW ACTIVE — Tap the card you want to keep!
                    </div>
                    <div className="flex items-center justify-center gap-4">
                      {session.doubleDrawCards.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleKesselAction({ kind: 'pick_double_draw', cardId: c.id })}
                          className="hover:scale-105 transition-transform"
                        >
                          <KesselCardView card={c} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Impostor Dice Reveal Overlay */}
                {session.phase === 'impostor_dice' && session.impostorDiceRoll && (
                  <div className="rounded-xl border border-[#E0A43E] bg-[#211A0C] p-3 space-y-2.5 text-center">
                    <div className="text-xs font-bold text-[#FDE68A]">
                      IMPOSTOR CARD REVEAL — Pick one Sabacc Die or rig it with Magnetic Dice!
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {session.impostorDiceRoll.map((die, idx) => (
                        <button
                          key={`die_${idx}`}
                          type="button"
                          onClick={() => {
                            const next = chooseKesselImpostorValue(session, die);
                            playDatapadTone('confirm');
                            settleKesselIfDone(next);
                          }}
                          className="min-h-[44px] px-5 rounded-xl bg-[#E0A43E] text-[#0B0F14] font-mono-tabular text-sm font-bold"
                        >
                          Use Die [{die}]
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setActiveCheat({
                            kind: 'magnetic_dice',
                            label: 'Magnetic Dice Rig',
                          })
                        }
                        className="min-h-[44px] px-4 rounded-xl border border-[#F87171] bg-[#2B1218] text-[#FCA5A5] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Magnet className="w-4 h-4" aria-hidden="true" />
                        Magnetic Dice Cheat
                      </button>
                    </div>
                  </div>
                )}

                {/* Interactive Live Cheat QTE Canvas */}
                {activeCheat && (
                  <div className="rounded-xl border border-[#F87171] bg-[#160D12] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#FCA5A5]">
                        OUTLAWS CHEAT QTE · {activeCheat.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveCheat(null)}
                        className="text-[11px] text-[#94A3B8] hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                    <canvas
                      ref={qteCanvasRef}
                      width={480}
                      height={74}
                      onPointerDown={handleResolveCheatQte}
                      className="w-full rounded-lg border border-[#3B212A] bg-[#070C14] cursor-pointer block touch-none"
                    />
                  </div>
                )}
              </div>

              {/* Player Hand & Shift Tokens */}
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
                  <span className="font-semibold text-white">
                    Your Hand · Stack: <strong className="text-[#E0A43E]">{playerSeat.chips} Chips</strong> (Taxed:{' '}
                    {playerSeat.taxedChips})
                  </span>
                  <span
                    className={`font-bold ${
                      playerEval.isPureSabacc || playerEval.isSabacc ? 'text-[#E0A43E]' : 'text-[#7DD3FC]'
                    }`}
                  >
                    {playerEval.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4">
                  <KesselCardView card={playerSeat.sandCard} />
                  <KesselCardView card={playerSeat.bloodCard} />
                </div>

                {/* Shift Tokens Tray */}
                {session.phase === 'playing' && playerSeat.shiftTokens.length > 0 && (
                  <div className="space-y-1.5 border-t border-[#1D2B3D] pt-2.5">
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                      SHIFT TOKENS (Free Action Before Drawing):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {playerSeat.shiftTokens.map((tid) => {
                        const def = KESSEL_SHIFT_TOKENS.find((t) => t.id === tid);
                        return (
                          <button
                            key={tid}
                            type="button"
                            onClick={() => handlePlayToken(tid)}
                            title={def?.description}
                            className="min-h-[38px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#211A0D] hover:bg-[#2F2411] text-[11px] font-semibold text-[#FDE68A]"
                          >
                            {def?.name ?? tid}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Thumb-Zone Kessel Sabacc Controls */}
              {session.phase === 'playing' && !session.doubleDrawCards && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <button
                    type="button"
                    data-testid="sabacc-draw-btn"
                    onClick={() => handleKesselAction({ kind: 'draw_deck', family: 'sand' })}
                    className="min-h-[46px] rounded-xl border border-[#E0A43E]/70 bg-[#1F180B] hover:bg-[#2B210E] text-xs font-semibold text-[#FDE68A]"
                  >
                    Draw Sand {session.freeDrawActive ? '(FREE)' : '(-1 Chip)'}
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-swap-btn"
                    onClick={() => handleKesselAction({ kind: 'draw_deck', family: 'blood' })}
                    className="min-h-[46px] rounded-xl border border-[#F87171]/70 bg-[#241015] hover:bg-[#31161C] text-xs font-semibold text-[#FCA5A5]"
                  >
                    Draw Blood {session.freeDrawActive ? '(FREE)' : '(-1 Chip)'}
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-stand-btn"
                    onClick={() => handleKesselAction({ kind: 'stand' })}
                    className="min-h-[46px] rounded-xl bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] text-xs font-bold"
                  >
                    Stand (0 Tax)
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-cheat-btn"
                    onClick={() =>
                      setActiveCheat({
                        kind: 'companion_peek',
                        label: `${lore.companionDroid} Companion Peek`,
                      })
                    }
                    className="min-h-[46px] rounded-xl border border-[#38BDF8]/60 bg-[#0E2133] hover:bg-[#143049] text-xs font-semibold text-[#7DD3FC] inline-flex items-center justify-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Peek Rival</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCheat({
                        kind: 'double_draw',
                        family: 'sand',
                        label: 'Double Draw Sleeve',
                      })
                    }
                    className="min-h-[46px] col-span-2 sm:col-span-1 rounded-xl border border-[#7F2929] bg-[#241116] hover:bg-[#31171D] text-xs font-semibold text-[#FCA5A5] inline-flex items-center justify-center gap-1"
                  >
                    <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Double Draw</span>
                  </button>
                </div>
              )}

              {session.phase === 'round_reveal' && (
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('confirm');
                    setSession(startNextKesselRound(session));
                  }}
                  className="min-h-[48px] w-full rounded-xl bg-[#E0A43E] text-[#0B0F14] text-sm font-bold hover:bg-[#EBBA61]"
                >
                  Deal Round {session.round + 1}
                </button>
              )}

              {session.phase === 'match_over' && (
                <button
                  type="button"
                  data-testid="sabacc-play-again-btn"
                  onClick={() => setSession(null)}
                  className="min-h-[48px] w-full rounded-xl bg-[#E0A43E] text-[#0B0F14] text-sm font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Play Another Table
                </button>
              )}
            </div>
          )}

          {/* ===================== TAB 2: FATHIER RACING ===================== */}
          {tab === 'fathier' && (
            <div className="max-w-5xl mx-auto space-y-3.5">
              <div className="rounded-xl border border-[#28394E] bg-[#0D1522] p-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="space-y-0.5">
                  <div className="font-mono-tabular text-[11px] font-bold text-[#4EBA87]">
                    {fathierSession.trackName.toUpperCase()} · 6-FATHIER SPRINT
                  </div>
                  <p className="text-xs text-[#CBD5E1]">
                    {fathierSession.fixedClueText ?? fathierSession.commentary}
                  </p>
                </div>
                {fathierSession.phase === 'betting' && !fathierSession.fixedClueText && !tipPurchased && (
                  <button
                    type="button"
                    onClick={handleBuySyndicateTip}
                    className="min-h-[40px] px-3.5 rounded-lg border border-[#E0A43E] bg-[#241B0C] text-[#FDE68A] text-xs font-bold hover:bg-[#312410]"
                  >
                    Buy Fixed-Race Tip (350 cr)
                  </button>
                )}
              </div>

              {/* 60fps 6-Lane Fathier Track Canvas */}
              <div className="rounded-xl border border-[#28394E] bg-[#080D15] p-2">
                <canvas
                  ref={fathierCanvasRef}
                  width={FATHIER_W}
                  height={FATHIER_H}
                  data-testid="fathier-track-canvas"
                  className="w-full rounded-lg border border-[#233246] bg-[#070B12] block touch-none"
                />
              </div>

              {/* 6-Fathier Paddock Dossier Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {fathierSession.racers.map((r, idx) => {
                  const picked = fathierSession.selectedRacerId === r.id;
                  const won = fathierSession.winnerId === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={fathierSession.phase !== 'betting'}
                      onClick={() => {
                        setFathierSession((prev) => ({ ...prev, selectedRacerId: r.id }));
                        playDatapadTone('nav');
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        won
                          ? 'border-[#4EBA87] bg-[#0D241C]'
                          : picked
                            ? 'border-[#E0A43E] bg-[#1E180D]'
                            : 'border-[#233246] bg-[#101824] hover:border-[#3A5270]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: r.silkColor }}
                          />
                          #{idx + 1} {r.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                          {r.odds}×
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-1">
                        Form: <strong className="text-[#CBD5E1]">{r.form}</strong> · Age {r.age}y
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        {r.heightCm} cm · {r.weightKg} kg · Hist: {r.history}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Wager & Race Controls */}
              {fathierSession.phase === 'betting' && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#1E2C3E] bg-[#101824] p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {FATHIER_WAGERS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setFathierSession((prev) => ({ ...prev, wager: w }))}
                        className={`min-h-[38px] px-3 rounded-lg font-mono-tabular text-xs font-bold border ${
                          fathierSession.wager === w
                            ? 'border-[#E0A43E] bg-[#261D0D] text-[#FDE68A]'
                            : 'border-[#253549] bg-[#0D1520] text-[#94A3B8]'
                        }`}
                      >
                        {w.toLocaleString()} cr
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    data-testid="fathier-start-btn"
                    disabled={!sabaccGate.allowed || state.credits < fathierSession.wager}
                    onClick={handleStartFathierRace}
                    className="min-h-[44px] px-5 rounded-xl bg-[#4EBA87] text-[#06140E] text-xs sm:text-sm font-bold hover:bg-[#65CE9B] disabled:opacity-40 inline-flex items-center gap-1.5"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Bet {fathierSession.wager.toLocaleString()} cr &amp; Run Race
                  </button>
                </div>
              )}

              {fathierSession.phase === 'finished' && (
                <button
                  type="button"
                  onClick={() => {
                    setTipPurchased(false);
                    const fresh = createFathierRaceSession(lore, hasActiveRumor);
                    setFathierSession(fresh);
                    fathierSessionRef.current = fresh;
                    fathierSettledRef.current = false;
                  }}
                  className="min-h-[46px] w-full rounded-xl bg-[#E0A43E] text-[#0B0F14] text-sm font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Next Fathier Card
                </button>
              )}
            </div>
          )}

          {/* ===================== TAB 3: RUMOR BROKER ===================== */}
          {tab === 'rumors' && (
            <div className="max-w-3xl mx-auto space-y-3">
              {!rumorGate.allowed && (
                <div
                  data-testid="rumor-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{rumorGate.reason}</span>
                </div>
              )}
              <p className="text-xs text-[#9FB0C3]">
                Purchase verified cantina leads from local information brokers. Active leads automatically unlock Syndicate Fixed-Race tips at the Fathier Track plus discounts on Forge, Hyperlane Convoy, Bounty Hunt, and Proxy Espionage ops.
              </p>
              {EXPANSION_CATALOG.rumorLeads.map((rumor) => {
                const owned = exp.activeRumors.some((r) => r.id === rumor.id && !r.consumed);
                const canAfford = rumorGate.allowed && state.credits >= rumor.cost;
                return (
                  <div
                    key={rumor.id}
                    className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-sm font-semibold text-white">{rumor.title}</div>
                      <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                        {rumor.cost.toLocaleString()} cr · Sector {rumor.targetSector}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{rumor.summary}</p>
                    <button
                      type="button"
                      data-testid={`buy-rumor-${rumor.id}`}
                      disabled={owned || !canAfford}
                      onClick={() => handleBuyRumor(rumor.id)}
                      className={`min-h-[42px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                        owned
                          ? 'bg-[#12261E] border border-[#2E6F52] text-[#86EFAC]'
                          : canAfford
                            ? 'bg-[#38BDF8] text-[#06121C] hover:bg-[#58CAFA]'
                            : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      {owned
                        ? 'Lead Active in Datapad'
                        : !rumorGate.allowed
                          ? `Requires Age ${rumorGate.minAge ?? 16}+`
                          : `Buy Intel (${rumor.cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
