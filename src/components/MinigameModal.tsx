import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Cpu,
  Crosshair,
  Flame,
  Gauge,
  Hammer,
  KeyRound,
  Orbit,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  Target,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { MinigameType } from '../engine/types';
import {
  createHoloDecryptRings,
  createPazaakMatch,
  drawSabaccCard,
  evaluateBeskarStrike,
  evaluateSabaccHand,
  isHoloDecryptSolved,
  pazaakEndTurnOrStand,
  playDealerSabaccHand,
  playPazaakSideCard,
  rollSabaccShiftDice,
  rotateHoloDecryptRing,
  scoreHoloDecrypt,
  sumCards,
  swapWorstSabaccCard,
} from '../engine/minigameLogic';
import { isSoundMuted, playDatapadTone, setSoundMuted } from '../engine/sound';

export interface ActiveMinigameConfig {
  mode: 'fun' | 'job' | 'crime' | 'escape';
  id: string;
  type: MinigameType;
  title: string;
  subtitle: string;
}

interface MinigameModalProps {
  config: ActiveMinigameConfig;
  bestScore?: number;
  onComplete: (result: { won: boolean; score: number }) => void;
  onCancel: () => void;
}

const CONTROL_HINTS: Record<MinigameType, string> = {
  sabacc: 'Keys [1] Draw · [2] Swap · [3] Roll Shift · [Space] Stand',
  cantina_pazaak: 'Keys [1–4] Side Card · [E] End Turn · [S] Stand',
  quickdraw_duel: 'Wait for !! DRAW !! flash — press [Space] or tap FIRE',
  turret_defense: 'Tap/Click target OR [WASD/Arrows] aim + [Space] fire quad-lasers',
  beskar_forging: 'Hold [W/Up] or Stoke to hit 56–78% heat, then [Space] Hammer',
  smuggler_run: 'Steer with [A/D] or [Left/Right] or lane buttons · Grab gold bonus cells',
  starfighter_lock: 'Tap enemy fighter OR [WASD/Arrows] aim + [Space] fire cannons',
  slicer_override: 'Memorize 2-stage signal · Press [1–4] or tap matching nodes',
  lightsaber_duel: 'Match counter form with [1] Soresu · [2] Makashi · [3] Djem So',
  hyperdrive_calib: 'Press [Space] or Lock when dial enters the green harmonic band',
  diplomacy_senate: 'Outmaneuver rival with [1] Flank · [2] Coalition · [3] Pressure',
  podrace_boost: 'Steer [A/D/Arrows] · Hold [Space] or BOOST · Hit cyan coolant gates',
  bacta_surgery: 'Tap pulsing trauma nodes or press [1–4] — prioritize CRITICAL red bleeds!',
  cargo_smuggle: 'Press [R] or Rotate orientation · Tap bay slot to pack freight',
  holo_decrypt: 'Use -45° / +45° buttons to align all 3 rings (Inner nudges Middle)',
  force_telekinesis: 'Hold crystal in ring using [A/D], [Left/Right], or Force buttons',
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// ============================================================================
// 1. CORELLIAN SPIKE SABACC (Chance-Cube Shift + Dealer AI)
// ============================================================================
const SabaccGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [hand, setHand] = useState<number[]>(() => [drawSabaccCard(), drawSabaccCard()]);
  const [dealerInitialHand] = useState<number[]>(() => [drawSabaccCard(), drawSabaccCard()]);
  const [revealedDealerHand, setRevealedDealerHand] = useState<number[] | null>(null);
  const [round, setRound] = useState(1);
  const [shiftUsed, setShiftUsed] = useState(false);
  const [shiftInfo, setShiftInfo] = useState<string>('Chance Cubes ready — roll once for a Spike Shift!');
  const [finished, setFinished] = useState(false);

  const playerTotal = hand.reduce((s, n) => s + n, 0);

  const conclude = (finalHand: number[], bonusShift = false) => {
    if (finished) return;
    setFinished(true);
    const dealerFinal = playDealerSabaccHand(dealerInitialHand);
    setRevealedDealerHand(dealerFinal);
    const evalRes = evaluateSabaccHand(finalHand, dealerFinal, bonusShift);
    playDatapadTone(evalRes.won ? 'victory' : 'alert');
    window.setTimeout(() => onFinish(evalRes.won, evalRes.score), 1150);
  };

  const handleDraw = () => {
    if (finished) return;
    playDatapadTone('sabacc');
    const next = [...hand, drawSabaccCard()];
    setHand(next);
    if (round >= 3) conclude(next);
    else setRound((r) => r + 1);
  };

  const handleSwap = () => {
    if (finished) return;
    playDatapadTone('sabacc');
    const next = swapWorstSabaccCard(hand);
    setHand(next);
    if (round >= 3) conclude(next);
    else setRound((r) => r + 1);
  };

  const handleChanceShift = () => {
    if (finished || shiftUsed) return;
    setShiftUsed(true);
    const roll = rollSabaccShiftDice();
    if (roll.shifted) {
      const next = swapWorstSabaccCard(hand);
      setHand(next);
      setShiftInfo(`Doubles (${roll.dieA}-${roll.dieB})! Spike Shift swapped your worst card!`);
      playDatapadTone('promote');
    } else {
      setShiftInfo(`Rolled ${roll.dieA} & ${roll.dieB} — no Spike Shift triggered.`);
      playDatapadTone('tap');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished) return;
      if (e.key === '1') handleDraw();
      else if (e.key === '2') handleSwap();
      else if (e.key === '3') handleChanceShift();
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        conclude(hand);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const renderHexCard = (val: number, idx: number, hidden = false) => {
    const isPos = val > 0;
    const stroke = hidden ? '#334155' : isPos ? '#38BDF8' : '#E0A43E';
    const fill = hidden ? '#0D131C' : isPos ? '#0D2234' : '#261B0E';
    const textCol = hidden ? '#64748B' : isPos ? '#7DD3FC' : '#F6D48F';
    return (
      <div key={`${idx}_${val}_${hidden}`} className="relative w-14 h-20 sm:w-16 sm:h-22 flex items-center justify-center">
        <svg viewBox="0 0 64 88" className="w-full h-full drop-shadow-[0_0_10px_rgba(224,164,62,0.18)]">
          <polygon
            points="14,2 50,2 62,16 62,72 50,86 14,86 2,72 2,16"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <polygon
            points="17,8 47,8 56,18 56,70 47,80 17,80 8,70 8,18"
            fill="none"
            stroke={stroke}
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          {!hidden && <circle cx="32" cy="18" r="3" fill={stroke} fillOpacity="0.7" />}
          <text
            x="32"
            y="50"
            textAnchor="middle"
            fill={textCol}
            fontSize="22"
            fontWeight="700"
            fontFamily="monospace"
          >
            {hidden ? '?' : val > 0 ? `+${val}` : `${val}`}
          </text>
          <text
            x="32"
            y="72"
            textAnchor="middle"
            fill={stroke}
            fontSize="8"
            fontFamily="monospace"
            opacity="0.8"
          >
            {hidden ? 'HIDDEN' : isPos ? 'CIRCLE' : 'STAVE'}
          </text>
        </svg>
      </div>
    );
  };

  const finalDealerTotal = revealedDealerHand
    ? revealedDealerHand.reduce((s, n) => s + n, 0)
    : 0;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between text-xs text-[#94A3B8] font-mono-tabular">
        <span>Round {round} of 3</span>
        <span>Closest to 0 wins · Pure Sabacc = 100 pts</span>
      </div>

      <div className="relative rounded-2xl border border-[#2C3A4F] bg-gradient-to-b from-[#09151C] via-[#0B181F] to-[#081017] p-4 space-y-3 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-20">
          <svg viewBox="0 0 360 180" className="w-full h-full">
            <ellipse cx="180" cy="90" rx="160" ry="74" fill="none" stroke="#4EBA87" strokeWidth="1.5" strokeDasharray="6 4" />
            <ellipse cx="180" cy="90" rx="115" ry="48" fill="none" stroke="#E0A43E" strokeWidth="1" />
          </svg>
        </div>

        <div className="relative flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono-tabular uppercase text-[#94A3B8]">
            Cantina Dealer
          </span>
          <div className="flex items-center gap-1.5">
            {(revealedDealerHand ?? dealerInitialHand).map((v, i) =>
              renderHexCard(v, i, !finished)
            )}
          </div>
        </div>

        <div className="border-t border-[#1E2E3B] my-1" />

        <div className="relative space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono-tabular uppercase text-[#E0A43E]">
              Your Sabacc Staves
            </span>
            <span className="font-mono-tabular text-sm text-white">
              Sum:{' '}
              <strong className={playerTotal === 0 ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}>
                {playerTotal > 0 ? `+${playerTotal}` : playerTotal}
              </strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hand.map((val, idx) => renderHexCard(val, idx, false))}
          </div>
        </div>

        <div className="relative text-center font-mono-tabular text-[11px] text-[#7DD3FC]">
          {shiftInfo}
        </div>
      </div>

      {finished ? (
        <div className="rounded-xl border border-[#E0A43E]/40 bg-[#171E28] p-3 text-sm text-center text-white">
          Dealer revealed <strong className="font-mono-tabular">{finalDealerTotal}</strong> vs your{' '}
          <strong className="font-mono-tabular">{playerTotal}</strong> —{' '}
          {Math.abs(playerTotal) <= Math.abs(finalDealerTotal) ? (
            <span className="text-[#4EBA87] font-bold">
              {playerTotal === 0 ? 'Pure Sabacc! ' : ''}You Win the Pot!
            </span>
          ) : (
            <span className="text-[#F2A0A5] font-bold">Dealer Takes the Hand</span>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={handleDraw}
            className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            [1] Draw Card
          </button>
          <button
            type="button"
            onClick={handleSwap}
            className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            [2] Swap Worst
          </button>
          <button
            type="button"
            disabled={shiftUsed}
            onClick={handleChanceShift}
            className="min-h-[46px] rounded-xl border border-[#2B4257] bg-[#11202F] text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
          >
            [3] Shift Dice
          </button>
          <button
            type="button"
            onClick={() => conclude(hand)}
            className="min-h-[46px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
          >
            Stand &amp; Reveal
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. TRUE CANTINA PAZAAK (Best-of-3 Sets to 20 with +/- Side Deck!)
// ============================================================================
const CantinaPazaakGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [pazaak, setPazaak] = useState(() => createPazaakMatch());
  const doneRef = useRef(false);

  const pSum = sumCards(pazaak.playerTable);
  const dSum = sumCards(pazaak.dealerTable);

  const triggerNext = (nextState: ReturnType<typeof createPazaakMatch>) => {
    setPazaak(nextState);
    if (nextState.matchFinished && !doneRef.current) {
      doneRef.current = true;
      const score = nextState.matchWon
        ? Math.min(100, 82 + nextState.playerSideHand.length * 4 + (nextState.dealerSets === 0 ? 6 : 0))
        : Math.max(25, 35 + nextState.playerSets * 20);
      playDatapadTone(nextState.matchWon ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(nextState.matchWon, score), 950);
    }
  };

  const handlePlaySide = (idx: number) => {
    if (doneRef.current || pazaak.matchFinished) return;
    playDatapadTone('sabacc');
    triggerNext(playPazaakSideCard(pazaak, idx));
  };

  const handleEndTurn = () => {
    if (doneRef.current || pazaak.matchFinished) return;
    playDatapadTone('tap');
    triggerNext(pazaakEndTurnOrStand(pazaak, false));
  };

  const handleStand = () => {
    if (doneRef.current || pazaak.matchFinished) return;
    playDatapadTone('sabacc');
    triggerNext(pazaakEndTurnOrStand(pazaak, true));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current || pazaak.matchFinished) return;
      if (e.key >= '1' && e.key <= '4') {
        const idx = Number(e.key) - 1;
        if (idx < pazaak.playerSideHand.length) handlePlaySide(idx);
      } else if (e.key.toLowerCase() === 'e' || e.key === ' ') {
        e.preventDefault();
        handleEndTurn();
      } else if (e.key.toLowerCase() === 's') {
        handleStand();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const renderChip = (val: number, idx: number, side = false) => {
    const neg = val < 0;
    return (
      <span
        key={`${idx}_${val}_${side}`}
        className={`inline-flex items-center justify-center min-w-[36px] h-10 px-2 rounded-lg border font-mono-tabular text-sm font-bold ${
          side
            ? neg
              ? 'border-[#F07171] bg-[#2D151B] text-[#FCA5A5]'
              : 'border-[#38BDF8] bg-[#0F2436] text-[#7DD3FC]'
            : 'border-[#E0A43E]/60 bg-[#1A212C] text-white'
        }`}
      >
        {side && val > 0 ? `+${val}` : val}
      </span>
    );
  };

  return (
    <div className="space-y-3.5" data-testid="pazaak-board">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Set {pazaak.roundNumber} · Best of 3 Sets</span>
        <span className="text-[#E0A43E]">
          You {pazaak.playerSets} — {pazaak.dealerSets} Rival
        </span>
      </div>

      <div className="rounded-2xl border border-[#2C3A4F] bg-[#09121B] p-4 space-y-3">
        {/* Opponent Table */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-[#F4A6A6]">Rival Shark</span>
            <span className={dSum > 20 ? 'text-[#F07171] font-bold' : 'text-white font-bold'}>
              {dSum}/20 {pazaak.dealerStood ? '· STOOD' : ''}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 min-h-[42px] items-center">
            {pazaak.dealerTable.map((c, i) => renderChip(c, i, c < 0 || (i > 0 && c <= 4 && pazaak.dealerSideHand.length < 4)))}
          </div>
        </div>

        <div className="border-t border-[#1D2B3A]" />

        {/* Player Table */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-[#4EBA87]">Your Table</span>
            <span className={pSum > 20 ? 'text-[#F07171] font-bold' : pSum === 20 ? 'text-[#4EBA87] font-bold' : 'text-white font-bold'}>
              {pSum}/20
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 min-h-[42px] items-center">
            {pazaak.playerTable.map((c, i) => renderChip(c, i, false))}
          </div>
        </div>

        {/* Player +/- Side Deck */}
        <div className="border-t border-[#1D2B3A] pt-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
            <span>Side Deck (1 per turn)</span>
            <span>{pazaak.sidePlayedThisTurn ? 'Side card played' : 'Ready'}</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {pazaak.playerSideHand.map((card, idx) => (
              <button
                key={`${idx}_${card}`}
                type="button"
                disabled={pazaak.matchFinished || pazaak.sidePlayedThisTurn}
                onClick={() => handlePlaySide(idx)}
                className={`min-h-[44px] rounded-xl border font-mono-tabular text-sm font-bold transition-all disabled:opacity-35 ${
                  card < 0
                    ? 'border-[#F07171]/70 bg-[#271419] text-[#FCA5A5] hover:border-[#F07171]'
                    : 'border-[#38BDF8]/70 bg-[#0F2334] text-[#7DD3FC] hover:border-[#38BDF8]'
                }`}
              >
                {card > 0 ? `+${card}` : card}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-center text-[#CBD5E1] font-medium pt-0.5">
          {pazaak.statusMessage}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={pazaak.matchFinished}
          onClick={handleEndTurn}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-bold text-white hover:border-[#4EA8DE] disabled:opacity-40"
        >
          End Turn &amp; Draw [E]
        </button>
        <button
          type="button"
          disabled={pazaak.matchFinished}
          onClick={handleStand}
          className="min-h-[48px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40"
        >
          Stand ({pSum}) [S]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 3. QUAD-LASER FREIGHTER GUNNER (NEW: 360° Space Combat Canvas 2D!)
// ============================================================================
const TurretDefenseGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const GOAL_KILLS = 10;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [kills, setKills] = useState(0);
  const [shields, setShields] = useState(3);
  const [combo, setCombo] = useState(0);

  const stateRef = useRef({
    aimAngle: -Math.PI / 2,
    kills: 0,
    shields: 3,
    combo: 0,
    score: 0,
    flashRed: 0,
    cooldown: 0,
    done: false,
    enemies: [] as Array<{ x: number; y: number; vx: number; vy: number; speed: number; fast: boolean }>,
    bolts: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number }>,
    sparks: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number; col: string }>,
    keys: new Set<string>(),
  });

  const fireToward = (angle: number) => {
    const st = stateRef.current;
    if (st.done || st.cooldown > 0) return;
    st.aimAngle = angle;
    st.cooldown = 0.14;
    const speed = 420;
    const perpX = -Math.sin(angle) * 6;
    const perpY = Math.cos(angle) * 6;
    const cx = 180;
    const cy = 112;
    st.bolts.push(
      { x: cx + perpX, y: cy + perpY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.0 },
      { x: cx - perpX, y: cy - perpY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.0 }
    );
    playDatapadTone('laser');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      stateRef.current.keys.add(k);
      if (e.key === ' ') {
        e.preventDefault();
        fireToward(stateRef.current.aimAngle);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    const stars = Array.from({ length: 40 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 0.8 + Math.random() * 1.4,
    }));

    const spawnEnemy = () => {
      const st = stateRef.current;
      const edge = Math.floor(Math.random() * 4);
      const W = canvas.width;
      const H = canvas.height;
      let x = W / 2;
      let y = 0;
      if (edge === 0) { x = Math.random() * W; y = -14; }
      else if (edge === 1) { x = W + 14; y = Math.random() * H; }
      else if (edge === 2) { x = Math.random() * W; y = H + 14; }
      else { x = -14; y = Math.random() * H; }
      const dx = W / 2 - x;
      const dy = H / 2 - y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const fast = st.kills >= 4 && Math.random() < 0.35;
      const spd = (fast ? 72 : 46) + st.kills * 3.5;
      st.enemies.push({ x, y, vx: (dx / len) * spd, vy: (dy / len) * spd, speed: spd, fast });
    };

    spawnEnemy();
    let spawnTimer = 0.8;
    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const st = stateRef.current;
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H / 2;

      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);

      // Keyboard aim rotation/directional vector
      let kx = 0;
      let ky = 0;
      if (st.keys.has('arrowleft') || st.keys.has('a')) kx -= 1;
      if (st.keys.has('arrowright') || st.keys.has('d')) kx += 1;
      if (st.keys.has('arrowup') || st.keys.has('w')) ky -= 1;
      if (st.keys.has('arrowdown') || st.keys.has('s')) ky += 1;
      if (kx !== 0 || ky !== 0) {
        st.aimAngle = Math.atan2(ky, kx);
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0 && st.enemies.length < 5) {
        spawnEnemy();
        spawnTimer = Math.max(0.55, 1.35 - st.kills * 0.06);
      }

      // Draw deep space & turret radar rings
      ctx.fillStyle = '#060A11';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.5)';
      for (const s of stars) ctx.fillRect(s.x, s.y, s.r, s.r);

      ctx.strokeStyle = 'rgba(78, 168, 222, 0.14)';
      ctx.lineWidth = 1;
      [40, 75, 110].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Move bolts & check collisions
      for (let bi = st.bolts.length - 1; bi >= 0; bi--) {
        const b = st.bolts[bi];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
          st.bolts.splice(bi, 1);
          continue;
        }
        ctx.strokeStyle = '#4EBA87';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
        ctx.stroke();

        // Hit check vs enemies
        let hit = false;
        for (let ei = st.enemies.length - 1; ei >= 0; ei--) {
          const en = st.enemies[ei];
          if (Math.hypot(b.x - en.x, b.y - en.y) <= 17) {
            st.enemies.splice(ei, 1);
            hit = true;
            st.kills += 1;
            st.combo += 1;
            st.score += 7 + Math.min(5, st.combo);
            setKills(st.kills);
            setCombo(st.combo);
            playDatapadTone('hit');
            if (!reduced) {
              for (let k = 0; k < 8; k++) {
                const a = (Math.PI * 2 * k) / 8;
                st.sparks.push({
                  x: en.x,
                  y: en.y,
                  vx: Math.cos(a) * 90,
                  vy: Math.sin(a) * 90,
                  life: 0.35,
                  col: en.fast ? '#FB923C' : '#FDE047',
                });
              }
            }
            if (st.kills >= GOAL_KILLS && !st.done) {
              st.done = true;
              const finalScore = Math.min(100, 68 + st.shields * 10 + Math.min(8, st.combo));
              playDatapadTone('victory');
              onFinish(true, finalScore);
              return;
            }
            break;
          }
        }
        if (hit) st.bolts.splice(bi, 1);
      }

      // Move enemies & draw
      for (let ei = st.enemies.length - 1; ei >= 0; ei--) {
        const en = st.enemies[ei];
        en.x += en.vx * dt;
        en.y += en.vy * dt;

        // Impact on central freighter
        if (Math.hypot(en.x - cx, en.y - cy) <= 22 && !st.done) {
          st.enemies.splice(ei, 1);
          st.shields -= 1;
          st.combo = 0;
          st.flashRed = 0.25;
          setShields(st.shields);
          setCombo(0);
          playDatapadTone('alert');
          if (st.shields <= 0) {
            st.done = true;
            onFinish(false, Math.max(15, st.kills * 7));
            return;
          }
          continue;
        }

        ctx.save();
        ctx.translate(en.x, en.y);
        ctx.strokeStyle = en.fast ? '#FB923C' : '#F07171';
        ctx.fillStyle = '#1E1418';
        ctx.lineWidth = 1.8;
        ctx.fillRect(-12, -9, 4, 18);
        ctx.strokeRect(-12, -9, 4, 18);
        ctx.fillRect(8, -9, 4, 18);
        ctx.strokeRect(8, -9, 4, 18);
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Sparks
      for (let si = st.sparks.length - 1; si >= 0; si--) {
        const sp = st.sparks[si];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) {
          st.sparks.splice(si, 1);
          continue;
        }
        ctx.fillStyle = sp.col;
        ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
      }

      // Central Quad-Laser Turret
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#162130';
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(st.aimAngle);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(6, -5);
      ctx.lineTo(24, -5);
      ctx.moveTo(6, 5);
      ctx.lineTo(24, 5);
      ctx.stroke();
      ctx.restore();

      if (st.flashRed > 0) {
        ctx.fillStyle = `rgba(240, 113, 113, ${st.flashRed})`;
        ctx.fillRect(0, 0, W, H);
        st.flashRed = Math.max(0, st.flashRed - dt);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  const handlePointerFire = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * e.currentTarget.width) / rect.width;
    const y = ((e.clientY - rect.top) * e.currentTarget.height) / rect.height;
    const angle = Math.atan2(y - e.currentTarget.height / 2, x - e.currentTarget.width / 2);
    fireToward(angle);
  };

  return (
    <div className="space-y-3" data-testid="turret-defense-game">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">Fighters Down: {kills}/{GOAL_KILLS}</span>
        <span className="text-[#7DD3FC]">Combo x{Math.max(1, combo)}</span>
        <span className="text-[#E0A43E]">
          Hull: {'●'.repeat(Math.max(0, shields))}{'○'.repeat(Math.max(0, 3 - shields))}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={360}
        height={224}
        onPointerDown={handlePointerFire}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#060A11] cursor-crosshair block touch-none"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#94A3B8]">
          Click/Tap any incoming TIE fighter to swivel &amp; fire quad-lasers!
        </span>
        <button
          type="button"
          onClick={() => fireToward(stateRef.current.aimAngle)}
          className="min-h-[40px] px-4 rounded-xl bg-[#4EBA87] text-xs font-bold text-[#07140E] shrink-0"
        >
          FIRE [Space]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 4. MANDALORIAN BESKAR FORGE (NEW: Thermal Crucible + Hammer Timing!)
// ============================================================================
const BeskarForgingGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [heat, setHeat] = useState(32);
  const [progress, setProgress] = useState(0);
  const [strikesLeft, setStrikesLeft] = useState(5);
  const [status, setStatus] = useState('Stoke the crucible into the 56–78% tempering band, then Hammer!');
  const [sparkPulse, setSparkPulse] = useState(false);

  const stokeHeldRef = useRef(false);
  const heatRef = useRef(32);
  const scoreRef = useRef(20);
  const progRef = useRef(0);
  const strikesRef = useRef(5);
  const doneRef = useRef(false);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!doneRef.current) {
        const delta = stokeHeldRef.current ? 46 * dt : -19 * dt;
        heatRef.current = Math.max(12, Math.min(98, heatRef.current + delta));
        setHeat(Math.round(heatRef.current));
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const hammerIngot = () => {
    if (doneRef.current) return;
    const res = evaluateBeskarStrike(heatRef.current);
    progRef.current = Math.min(100, progRef.current + res.progressGain);
    scoreRef.current = Math.min(100, scoreRef.current + res.scoreDelta);
    strikesRef.current -= 1;
    setProgress(progRef.current);
    setStrikesLeft(strikesRef.current);
    setSparkPulse(true);
    window.setTimeout(() => setSparkPulse(false), 260);

    if (res.quality === 'perfect') {
      setStatus('PURE BESKAR RING! Masterwork strike (+34% forged)!');
      playDatapadTone('promote');
    } else if (res.quality === 'good') {
      setStatus('Solid hammer blow inside the tempering band (+25%).');
      playDatapadTone('tap');
    } else if (res.quality === 'overheated') {
      setStatus('Crucible too hot — metal blistered! Cool slightly before striking.');
      playDatapadTone('alert');
    } else {
      setStatus('Ingot too cool — stoke the bellows into 56–78%!');
      playDatapadTone('alert');
    }

    // Cool ingot slightly on strike
    heatRef.current = Math.max(18, heatRef.current - 12);

    if (progRef.current >= 100) {
      doneRef.current = true;
      playDatapadTone('victory');
      window.setTimeout(() => onFinish(true, Math.max(82, scoreRef.current)), 550);
    } else if (strikesRef.current <= 0) {
      doneRef.current = true;
      const won = progRef.current >= 75;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, progRef.current), 550);
    }
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'w' || e.key === 'ArrowUp') {
        stokeHeldRef.current = true;
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        hammerIngot();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'w' || e.key === 'ArrowUp') {
        stokeHeldRef.current = false;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  });

  const inZone = heat >= 56 && heat <= 78;

  return (
    <div className="space-y-3.5" data-testid="beskar-forging-game">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">Ingot Forged: {progress}%</span>
        <span className="text-[#E0A43E]">Strikes Left: {strikesLeft}</span>
      </div>

      <div className="rounded-2xl border border-[#3C2C22] bg-gradient-to-b from-[#170F0C] to-[#0B0F16] p-4 space-y-3">
        <svg viewBox="0 0 320 96" className="w-full h-24">
          <rect x="60" y="64" width="200" height="20" rx="4" fill="#272F3B" stroke="#475569" strokeWidth="1.5" />
          <rect
            x="105"
            y="44"
            width="110"
            height="20"
            rx="4"
            fill={heat > 78 ? '#EF4444' : inZone ? '#F59E0B' : '#9A3412'}
            stroke="#FDE68A"
            strokeWidth="1.5"
          />
          {sparkPulse && (
            <g transform="translate(160,40)">
              <circle r="18" fill="#FDE047" opacity="0.5" />
              <line x1="-24" y1="-10" x2="24" y2="10" stroke="#FEF08A" strokeWidth="2.5" />
              <line x1="24" y1="-10" x2="-24" y2="10" stroke="#FB923C" strokeWidth="2.5" />
            </g>
          )}
        </svg>

        <div className="space-y-1">
          <div className="flex justify-between font-mono-tabular text-[11px]">
            <span className="text-[#94A3B8]">Crucible Heat</span>
            <span className={inZone ? 'text-[#4EBA87] font-bold' : heat > 78 ? 'text-[#F07171]' : 'text-[#E0A43E]'}>
              {heat}% {inZone ? '· TEMPER ZONE' : ''}
            </span>
          </div>
          <div className="relative h-6 w-full rounded-lg border border-[#2C3A4F] bg-[#0B1017] overflow-hidden">
            <div className="absolute top-0 bottom-0 bg-[#4EBA87]/25 border-x border-[#4EBA87]" style={{ left: '56%', width: '22%' }} />
            <div
              className="h-full transition-[width] duration-75"
              style={{
                width: `${heat}%`,
                backgroundColor: inZone ? '#4EBA87' : heat > 78 ? '#EF4444' : '#E0A43E',
              }}
            />
          </div>
        </div>

        <p className="text-xs text-center text-[#CBD5E1]">{status}</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onPointerDown={() => (stokeHeldRef.current = true)}
          onPointerUp={() => (stokeHeldRef.current = false)}
          onPointerLeave={() => (stokeHeldRef.current = false)}
          className="min-h-[48px] rounded-xl border border-[#D97736] bg-[#29170E] text-xs font-bold text-[#FDBA74] active:scale-95"
        >
          Hold: Stoke Bellows [W]
        </button>
        <button
          type="button"
          onClick={hammerIngot}
          className="min-h-[48px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] active:scale-95"
        >
          Strike Anvil [Space]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 5. SMUGGLER / SWOOP 3-LANE EVASION RUN (Keyboard + Bonus Pickups + dt!)
// ============================================================================
const SmugglerRunGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const TOTAL_GATES = 7;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shipLane, setShipLane] = useState(1);
  const shipLaneRef = useRef(1);
  const [gate, setGate] = useState(1);
  const [shields, setShields] = useState(2);
  const [bonusCells, setBonusCells] = useState(0);
  const shieldsRef = useRef(2);
  const gateRef = useRef(1);
  const bonusRef = useRef(0);
  const doneRef = useRef(false);

  const setLane = (l: number) => {
    if (doneRef.current) return;
    const clamped = Math.max(0, Math.min(2, l));
    shipLaneRef.current = clamped;
    setShipLane(clamped);
    playDatapadTone('tap');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') setLane(shipLaneRef.current - 1);
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') setLane(shipLaneRef.current + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = Array.from({ length: 42 }, () => ({
      x: Math.random() * 360,
      y: Math.random() * 220,
      spd: 90 + Math.random() * 170,
      sz: 1 + Math.random() * 1.5,
    }));

    let safeLane = Math.floor(Math.random() * 3);
    let bonusLane = Math.random() < 0.55 ? safeLane : (safeLane + 1) % 3;
    let obstacleY = -28;
    let shipX = 180;
    let flashRed = 0;
    let flashGreen = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const W = canvas.width;
      const H = canvas.height;
      ctx.fillStyle = '#070B12';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(78, 168, 222, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo((W / 3) * i, 0);
        ctx.lineTo((W / 3) * i, H);
        ctx.stroke();
      }

      ctx.fillStyle = '#CBD5E1';
      for (const s of stars) {
        s.y += s.spd * dt;
        if (s.y > H) {
          s.y = 0;
          s.x = Math.random() * W;
        }
        ctx.fillRect(s.x, s.y, s.sz, s.sz * 2.2);
      }

      const speed = 155 + gateRef.current * 22;
      obstacleY += speed * dt;

      for (let lane = 0; lane < 3; lane++) {
        const cx = (W / 3) * lane + W / 6;
        if (lane === safeLane) {
          ctx.strokeStyle = 'rgba(78, 186, 135, 0.75)';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - 32, obstacleY - 12, 64, 24);
          ctx.fillStyle = 'rgba(78, 186, 135, 0.14)';
          ctx.fillRect(cx - 32, obstacleY - 12, 64, 24);
          ctx.fillStyle = '#7BE3B5';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(lane === bonusLane ? 'CLEAR +CR' : 'CLEAR', cx, obstacleY + 4);
        } else {
          ctx.fillStyle = '#522228';
          ctx.strokeStyle = '#F07171';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, obstacleY, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FF9C9C';
          ctx.beginPath();
          ctx.arc(cx - 5, obstacleY - 4, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const targetX = (W / 3) * shipLaneRef.current + W / 6;
      shipX += (targetX - shipX) * Math.min(1, dt * 15);
      const shipY = H - 36;

      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.beginPath();
      ctx.moveTo(shipX - 7, shipY + 14);
      ctx.lineTo(shipX + 7, shipY + 14);
      ctx.lineTo(shipX, shipY + 26 + Math.random() * 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(shipX, shipY - 20);
      ctx.lineTo(shipX + 18, shipY + 12);
      ctx.lineTo(shipX + 6, shipY + 15);
      ctx.lineTo(shipX - 6, shipY + 15);
      ctx.lineTo(shipX - 18, shipY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.ellipse(shipX, shipY - 2, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      if (obstacleY >= shipY - 12 && obstacleY <= shipY + 18 && !doneRef.current) {
        if (shipLaneRef.current === safeLane) {
          flashGreen = 0.22;
          if (shipLaneRef.current === bonusLane) {
            bonusRef.current += 1;
            setBonusCells(bonusRef.current);
          }
          if (gateRef.current >= TOTAL_GATES) {
            doneRef.current = true;
            playDatapadTone('victory');
            onFinish(true, Math.min(100, 66 + shieldsRef.current * 14 + bonusRef.current * 4));
            return;
          }
          gateRef.current += 1;
          setGate(gateRef.current);
        } else {
          flashRed = 0.35;
          playDatapadTone('hit');
          shieldsRef.current -= 1;
          setShields(shieldsRef.current);
          if (shieldsRef.current <= 0) {
            doneRef.current = true;
            onFinish(false, (gateRef.current - 1) * 12);
            return;
          }
        }
        obstacleY = -28;
        safeLane = Math.floor(Math.random() * 3);
        bonusLane = Math.random() < 0.55 ? safeLane : -1;
      } else if (obstacleY > H + 30) {
        obstacleY = -28;
        safeLane = Math.floor(Math.random() * 3);
        bonusLane = Math.random() < 0.55 ? safeLane : -1;
      }

      if (flashRed > 0) {
        ctx.fillStyle = `rgba(240, 113, 113, ${flashRed})`;
        ctx.fillRect(0, 0, W, H);
        flashRed = Math.max(0, flashRed - dt * 1.4);
      }
      if (flashGreen > 0) {
        ctx.fillStyle = `rgba(78, 186, 135, ${flashGreen})`;
        ctx.fillRect(0, 0, W, H);
        flashGreen = Math.max(0, flashGreen - dt * 1.4);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Gate {gate}/{TOTAL_GATES} · Cells +{bonusCells}</span>
        <span className="text-[#4EBA87]">
          Shields: {'●'.repeat(Math.max(0, shields))}{'○'.repeat(Math.max(0, 2 - shields))}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={360}
        height={210}
        className="w-full rounded-xl border border-[#253142] bg-[#070B12] block"
      />

      <div className="grid grid-cols-3 gap-2">
        {['Port', 'Center', 'Starboard'].map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setLane(idx)}
            className={`min-h-[48px] rounded-xl border text-xs font-bold uppercase tracking-wider transition-all active:scale-95 ${
              shipLane === idx
                ? 'border-[#E0A43E] bg-[#261E10] text-[#F4D18C]'
                : 'border-[#253142] bg-[#141D28] text-[#94A3B8] hover:border-[#4EA8DE]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 6. STARFIGHTER TARGETING COMPUTER (Pointer + Keyboard Reticle + Combos!)
// ============================================================================
const StarfighterLockGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const TARGET_GOAL = 6;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [locked, setLocked] = useState(0);
  const lockedRef = useRef(0);
  const [timeLeft, setTimeLeft] = useState(16);
  const timeRef = useRef(16);
  const doneRef = useRef(false);
  const targetRef = useRef({ x: 180, y: 105, vx: 105, vy: 80, fast: false });
  const reticleRef = useRef({ x: 180, y: 107 });
  const keysRef = useRef(new Set<string>());
  const laserRef = useRef<{ x: number; y: number; ttl: number; hit: boolean } | null>(null);

  const fireAt = (x: number, y: number) => {
    if (doneRef.current) return;
    const t = targetRef.current;
    const dist = Math.hypot(x - t.x, y - t.y);
    const hit = dist <= 38;
    laserRef.current = { x, y, ttl: 0.2, hit };
    playDatapadTone('laser');

    if (hit) {
      playDatapadTone('hit');
      lockedRef.current += 1;
      setLocked(lockedRef.current);
      if (lockedRef.current >= TARGET_GOAL) {
        doneRef.current = true;
        playDatapadTone('victory');
        onFinish(true, Math.min(100, 70 + timeRef.current * 2));
        return;
      }
      t.x = 50 + Math.random() * 260;
      t.y = 45 + Math.random() * 120;
      t.fast = lockedRef.current >= 3;
      const spd = 115 + lockedRef.current * 22;
      t.vx = (Math.random() > 0.5 ? 1 : -1) * spd;
      t.vy = (Math.random() > 0.5 ? 1 : -1) * (spd * 0.78);
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        window.clearInterval(id);
        if (!doneRef.current) {
          doneRef.current = true;
          onFinish(false, lockedRef.current * 14);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === ' ') {
        e.preventDefault();
        fireAt(reticleRef.current.x, reticleRef.current.y);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let angle = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const W = canvas.width;
      const H = canvas.height;
      angle += 2.2 * dt;

      // Keyboard reticle glide
      const rSpd = 210 * dt;
      if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) reticleRef.current.x -= rSpd;
      if (keysRef.current.has('arrowright') || keysRef.current.has('d')) reticleRef.current.x += rSpd;
      if (keysRef.current.has('arrowup') || keysRef.current.has('w')) reticleRef.current.y -= rSpd;
      if (keysRef.current.has('arrowdown') || keysRef.current.has('s')) reticleRef.current.y += rSpd;
      reticleRef.current.x = Math.max(20, Math.min(W - 20, reticleRef.current.x));
      reticleRef.current.y = Math.max(20, Math.min(H - 20, reticleRef.current.y));

      ctx.fillStyle = '#070C10';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(224, 164, 62, 0.16)';
      ctx.lineWidth = 1;
      for (let r = 30; r < 200; r += 40) {
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, H);
      ctx.stroke();

      const t = targetRef.current;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if (t.x < 34 || t.x > W - 34) {
        t.vx *= -1;
        t.x = Math.max(34, Math.min(W - 34, t.x));
      }
      if (t.y < 34 || t.y > H - 34) {
        t.vy *= -1;
        t.y = Math.max(34, Math.min(H - 34, t.y));
      }

      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.strokeStyle = t.fast ? '#FB923C' : '#F07171';
      ctx.fillStyle = '#1E1418';
      ctx.lineWidth = 2;
      ctx.fillRect(-20, -14, 5, 28);
      ctx.strokeRect(-20, -14, 5, 28);
      ctx.fillRect(15, -14, 5, 28);
      ctx.strokeRect(15, -14, 5, 28);
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(angle);
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 26, Math.PI, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();

      // Player keyboard/aim reticle
      const r = reticleRef.current;
      ctx.strokeStyle = 'rgba(78, 168, 222, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 13, 0, Math.PI * 2);
      ctx.moveTo(r.x - 18, r.y);
      ctx.lineTo(r.x + 18, r.y);
      ctx.moveTo(r.x, r.y - 18);
      ctx.lineTo(r.x, r.y + 18);
      ctx.stroke();

      if (laserRef.current && laserRef.current.ttl > 0) {
        const l = laserRef.current;
        ctx.strokeStyle = l.hit ? '#4EBA87' : '#F07171';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(20, H);
        ctx.lineTo(l.x, l.y);
        ctx.moveTo(W - 20, H);
        ctx.lineTo(l.x, l.y);
        ctx.stroke();
        ctx.fillStyle = l.hit ? 'rgba(224, 164, 62, 0.75)' : 'rgba(240,113,113,0.4)';
        ctx.beginPath();
        ctx.arc(l.x, l.y, 12, 0, Math.PI * 2);
        ctx.fill();
        l.ttl -= dt;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * e.currentTarget.width) / rect.width;
    const y = ((e.clientY - rect.top) * e.currentTarget.height) / rect.height;
    reticleRef.current = { x, y };
    fireAt(x, y);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Hostiles Destroyed: {locked}/{TARGET_GOAL}</span>
        <span className="text-[#E0A43E]">{timeLeft}s remaining</span>
      </div>
      <canvas
        ref={canvasRef}
        width={360}
        height={215}
        onPointerDown={handleCanvasTap}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#070C10] cursor-crosshair block touch-none"
      />
      <p className="text-[11px] text-center text-[#94A3B8]">
        Tap enemy fighter directly OR steer reticle [WASD/Arrows] &amp; press [Space]!
      </p>
    </div>
  );
};

// ============================================================================
// 7. SLICER SECURITY OVERRIDE (2-Stage Escalating Cipher + Keyboard 1-4!)
// ============================================================================
const SlicerOverrideGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const NODES = ['A7', 'C4', 'F9', 'X2'];
  const [stage, setStage] = useState<1 | 2>(1);
  const [sequence, setSequence] = useState<number[]>(() =>
    Array.from({ length: 3 }, () => Math.floor(Math.random() * 4))
  );
  const [phase, setPhase] = useState<'showing' | 'input' | 'done'>('showing');
  const [litNode, setLitNode] = useState<number | null>(null);
  const [inputIdx, setInputIdx] = useState(0);

  useEffect(() => {
    if (phase !== 'showing') return;
    let step = 0;
    const timeouts: number[] = [];

    const runStep = () => {
      if (step >= sequence.length) {
        setLitNode(null);
        setPhase('input');
        return;
      }
      setLitNode(sequence[step]);
      playDatapadTone('tap');
      const off = window.setTimeout(() => {
        setLitNode(null);
        step += 1;
        const nextT = window.setTimeout(runStep, 190);
        timeouts.push(nextT);
      }, 390);
      timeouts.push(off);
    };

    const startT = window.setTimeout(runStep, 280);
    timeouts.push(startT);
    return () => timeouts.forEach((t) => window.clearTimeout(t));
  }, [phase, sequence]);

  const tapNode = (nodeIdx: number) => {
    if (phase !== 'input') return;
    setLitNode(nodeIdx);
    window.setTimeout(() => setLitNode(null), 160);

    if (nodeIdx === sequence[inputIdx]) {
      playDatapadTone('tap');
      const next = inputIdx + 1;
      setInputIdx(next);
      if (next >= sequence.length) {
        if (stage === 1) {
          playDatapadTone('promote');
          setStage(2);
          setInputIdx(0);
          setSequence(Array.from({ length: 5 }, () => Math.floor(Math.random() * 4)));
          setPhase('showing');
        } else {
          setPhase('done');
          playDatapadTone('victory');
          window.setTimeout(() => onFinish(true, 96), 360);
        }
      }
    } else {
      setPhase('done');
      playDatapadTone('alert');
      const partialScore = (stage === 2 ? 48 : 0) + inputIdx * 10;
      window.setTimeout(() => onFinish(false, partialScore), 360);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'input') return;
      if (e.key >= '1' && e.key <= '4') tapNode(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">
          Stage {stage}/2 ·{' '}
          {phase === 'showing'
            ? 'Scanning Cipher Traces...'
            : phase === 'input'
              ? `Repeat Sequence (${inputIdx}/${sequence.length})`
              : 'Signal Processed'}
        </span>
        <span className="text-[#94A3B8]">
          {sequence.map((s, i) => (i < inputIdx ? NODES[s] : '••')).join(' - ')}
        </span>
      </div>

      <div className="relative rounded-2xl border border-[#233447] bg-[#080E16] p-4">
        <svg viewBox="0 0 320 96" className="w-full h-24 mb-3">
          <line x1="50" y1="22" x2="160" y2="48" stroke={litNode === 0 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <line x1="270" y1="22" x2="160" y2="48" stroke={litNode === 1 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <line x1="50" y1="74" x2="160" y2="48" stroke={litNode === 2 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <line x1="270" y1="74" x2="160" y2="48" stroke={litNode === 3 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <circle cx="160" cy="48" r="24" fill="#0B1926" stroke="#4EA8DE" strokeWidth="2" strokeDasharray="6 4" />
          <circle cx="160" cy="48" r="10" fill={litNode !== null ? '#38BDF8' : '#1E3A54'} />
          <text x="160" y="90" textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="monospace">
            ENCRYPTION BUS :: STAGE {stage} · {Math.round((inputIdx / sequence.length) * 100)}%
          </text>
        </svg>

        <div className="grid grid-cols-2 gap-3">
          {NODES.map((code, idx) => {
            const active = litNode === idx;
            return (
              <button
                key={code}
                type="button"
                disabled={phase !== 'input'}
                onClick={() => tapNode(idx)}
                className={`min-h-[60px] rounded-xl border font-mono-tabular text-base font-bold transition-all ${
                  active
                    ? 'border-[#4EA8DE] bg-[#163650] text-white scale-[0.98] shadow-[0_0_20px_rgba(78,168,222,0.55)]'
                    : 'border-[#253142] bg-[#0F1620] text-[#94A3B8] hover:border-[#4EA8DE]/60'
                }`}
              >
                [{idx + 1}] NODE {code}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 8. LIGHTSABER DUEL ARENA (Stamina/Posture Bars + Counter Clash Timing!)
// ============================================================================
const DUEL_ROUNDS = [
  { telegraph: 'Opponent raises for a heavy Overhead Cleave!', correct: 'soresu', stance: 'high' },
  { telegraph: 'Opponent locks into a tight Defensive Guard!', correct: 'makashi', stance: 'guard' },
  { telegraph: 'Opponent lunges with a reckless Flank Feint!', correct: 'djemso', stance: 'lunge' },
] as const;

const LightsaberDuelGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [playerHp, setPlayerHp] = useState(100);
  const [enemyHp, setEnemyHp] = useState(100);
  const [roundIdx, setRoundIdx] = useState(0);
  const [clash, setClash] = useState<'none' | 'win' | 'hit'>('none');
  const [note, setNote] = useState<string>('Read the blade angle & strike fast for a Force Parry bonus!');
  const [seq] = useState(() =>
    Array.from({ length: 5 }, () => DUEL_ROUNDS[Math.floor(Math.random() * DUEL_ROUNDS.length)])
  );
  const roundStartRef = useRef(performance.now());
  const doneRef = useRef(false);

  const pickForm = (form: string) => {
    if (doneRef.current) return;
    const elapsedMs = performance.now() - roundStartRef.current;
    const fastCounter = elapsedMs <= 2200;
    const current = seq[roundIdx];
    const hit = form === current.correct;
    const dmg = hit ? (fastCounter ? 42 : 34) : 0;
    const taken = hit ? 0 : 34;

    const nextEnemy = Math.max(0, enemyHp - dmg);
    const nextPlayer = Math.max(0, playerHp - taken);
    setEnemyHp(nextEnemy);
    setPlayerHp(nextPlayer);
    setClash(hit ? 'win' : 'hit');
    setNote(
      hit
        ? fastCounter
          ? 'Lightning Force Parry (-42 Rival Posture)!'
          : 'Clean form counter (-34 Rival Posture).'
        : 'Wrong stance — rival blade grazes your shoulder (-34 Vitality)!'
    );
    playDatapadTone(hit ? 'hit' : 'alert');
    window.setTimeout(() => setClash('none'), 300);

    if (nextEnemy <= 0 || nextPlayer <= 0 || roundIdx + 1 >= seq.length) {
      doneRef.current = true;
      const won = nextEnemy <= 0 || (nextPlayer > 0 && nextEnemy < nextPlayer);
      const score = won
        ? Math.min(100, 74 + Math.round(nextPlayer * 0.26))
        : Math.max(20, 100 - nextEnemy);
      window.setTimeout(() => {
        playDatapadTone(won ? 'victory' : 'alert');
        onFinish(won, score);
      }, 520);
    } else {
      roundStartRef.current = performance.now();
      setRoundIdx((r) => r + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') pickForm('soresu');
      else if (e.key === '2') pickForm('makashi');
      else if (e.key === '3') pickForm('djemso');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const stance = seq[roundIdx].stance;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 text-[11px] font-mono-tabular">
        <div>
          <div className="flex justify-between text-[#4EA8DE] mb-1">
            <span>Your Vitality</span>
            <span>{playerHp}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#182230] overflow-hidden">
            <div className="h-full bg-[#4EA8DE] transition-all" style={{ width: `${playerHp}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-[#F07171] mb-1">
            <span>Rival Posture</span>
            <span>{enemyHp}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#24161A] overflow-hidden">
            <div className="h-full bg-[#F07171] transition-all" style={{ width: `${enemyHp}%` }} />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#2C3A4F] bg-gradient-to-b from-[#090E16] to-[#131926] p-3 overflow-hidden">
        <svg viewBox="0 0 340 116" className="w-full h-26">
          <defs>
            <filter id="glowBlue" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glowRed" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <line x1="20" y1="100" x2="320" y2="100" stroke="#253142" strokeWidth="2" />
          <circle cx="85" cy="46" r="10" fill="#4EA8DE" opacity="0.85" />
          <path d="M72 100 L85 58 L98 100 Z" fill="#1E3A54" stroke="#4EA8DE" strokeWidth="1.5" />
          <line
            x1="96"
            y1="70"
            x2={clash === 'win' ? '188' : '156'}
            y2={clash === 'win' ? '44' : '28'}
            stroke="#38BDF8"
            strokeWidth="5"
            strokeLinecap="round"
            filter="url(#glowBlue)"
          />
          <line
            x1="96"
            y1="70"
            x2={clash === 'win' ? '188' : '156'}
            y2={clash === 'win' ? '44' : '28'}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="255" cy="46" r="10" fill="#F07171" opacity="0.85" />
          <path d="M242 100 L255 58 L268 100 Z" fill="#3B1A20" stroke="#F07171" strokeWidth="1.5" />
          <line
            x1="244"
            y1="70"
            x2={stance === 'high' ? '200' : stance === 'lunge' ? '160' : '212'}
            y2={stance === 'high' ? '16' : stance === 'lunge' ? '64' : '36'}
            stroke="#EF4444"
            strokeWidth="5"
            strokeLinecap="round"
            filter="url(#glowRed)"
          />
          <line
            x1="244"
            y1="70"
            x2={stance === 'high' ? '200' : stance === 'lunge' ? '160' : '212'}
            y2={stance === 'high' ? '16' : stance === 'lunge' ? '64' : '36'}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {clash !== 'none' && (
            <g transform="translate(170, 50)">
              <circle r="14" fill={clash === 'win' ? '#FDE047' : '#F87171'} opacity="0.65" />
              <circle r="6" fill="#FFFFFF" />
            </g>
          )}
        </svg>

        <div className="pt-2 border-t border-[#1E2937]">
          <div className="text-[10px] font-mono-tabular uppercase text-[#E0A43E]">
            Bout {roundIdx + 1} Telegraph
          </div>
          <div className="text-sm font-semibold text-white">{seq[roundIdx].telegraph}</div>
          <div className="text-xs text-[#94A3B8] mt-0.5">{note}</div>
        </div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => pickForm('soresu')}
          className="w-full min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-sm font-semibold text-white">[1] Form III: Soresu Parry</div>
          <div className="text-[11px] text-[#94A3B8]">Counters Overhead Cleave</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('makashi')}
          className="w-full min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#E0A43E]"
        >
          <div className="text-sm font-semibold text-white">[2] Form II: Makashi Feint</div>
          <div className="text-[11px] text-[#94A3B8]">Breaks Defensive Guard</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('djemso')}
          className="w-full min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EBA87]"
        >
          <div className="text-sm font-semibold text-white">[3] Form V: Djem So Riposte</div>
          <div className="text-[11px] text-[#94A3B8]">Punishes Flank Feint</div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 9. HYPERDRIVE / KYBER CALIBRATION (60fps dt-Clamped rAF + Narrowing Band!)
// ============================================================================
const BANDS: Array<{ min: number; max: number; speed: number }> = [
  { min: 34, max: 66, speed: 92 },
  { min: 38, max: 62, speed: 118 },
  { min: 41, max: 59, speed: 142 },
];

const HyperdriveCalibGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [stage, setStage] = useState(0);
  const [pos, setPos] = useState(15);
  const [hits, setHits] = useState(0);
  const posRef = useRef(15);
  const dirRef = useRef(1);
  const stageRef = useRef(0);
  const hitsRef = useRef(0);
  const precisionBonusRef = useRef(0);
  const doneRef = useRef(false);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!doneRef.current) {
        const band = BANDS[stageRef.current] ?? BANDS[2];
        let next = posRef.current + dirRef.current * band.speed * dt;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        posRef.current = next;
        setPos(next);
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const lockDial = () => {
    if (doneRef.current) return;
    const band = BANDS[stageRef.current] ?? BANDS[2];
    const inZone = posRef.current >= band.min && posRef.current <= band.max;
    const centerDist = Math.abs(posRef.current - 50);
    if (inZone && centerDist <= 4) precisionBonusRef.current += 4;
    const nextHits = hitsRef.current + (inZone ? 1 : 0);
    hitsRef.current = nextHits;
    setHits(nextHits);
    playDatapadTone(inZone ? 'sabacc' : 'alert');

    if (stageRef.current + 1 >= 3) {
      doneRef.current = true;
      const won = nextHits >= 2;
      const finalScore = won ? Math.min(100, 62 + nextHits * 11 + precisionBonusRef.current) : nextHits * 28;
      playDatapadTone(won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(won, finalScore), 350);
    } else {
      stageRef.current += 1;
      setStage(stageRef.current);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        lockDial();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const activeBand = BANDS[stage] ?? BANDS[2];
  const inSweet = pos >= activeBand.min && pos <= activeBand.max;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Coupling {stage + 1} of 3</span>
        <span className="text-[#4EBA87]">Aligned: {hits}/3</span>
      </div>

      <div className="rounded-xl border border-[#253142] bg-[#080E16] p-3 flex flex-col items-center">
        <svg viewBox="0 0 220 96" className="w-56 h-24">
          <circle cx="110" cy="48" r="40" fill="none" stroke="#1E2E3E" strokeWidth="4" />
          <circle
            cx="110"
            cy="48"
            r="30"
            fill="none"
            stroke={inSweet ? '#4EBA87' : '#E0A43E'}
            strokeWidth="3"
            strokeDasharray="14 8"
            transform={`rotate(${pos * 3.6} 110 48)`}
          />
          <circle
            cx="110"
            cy="48"
            r="16"
            fill={inSweet ? 'rgba(78,186,135,0.35)' : 'rgba(224,164,62,0.22)'}
            stroke={inSweet ? '#4EBA87' : '#E0A43E'}
            strokeWidth="2"
          />
          <text x="110" y="52" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontFamily="monospace" fontWeight="bold">
            {Math.round(pos)}%
          </text>
        </svg>

        <div className="relative h-10 w-full rounded-xl border border-[#2C3A4F] bg-[#0B1017] overflow-hidden mt-2">
          <div
            className="absolute top-0 bottom-0 bg-[#4EBA87]/25 border-x border-[#4EBA87]"
            style={{ left: `${activeBand.min}%`, width: `${activeBand.max - activeBand.min}%` }}
          />
          <div
            className="absolute top-1 bottom-1 w-2.5 rounded-sm bg-[#E0A43E] shadow-[0_0_12px_#E0A43E]"
            style={{ left: `calc(${pos}% - 5px)` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={lockDial}
        className="w-full min-h-[50px] rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] active:scale-[0.98]"
      >
        LOCK FREQUENCY ({stage + 1}/3) [Space]
      </button>
    </div>
  );
};

// ============================================================================
// 10. DEJARIK HOLO-CHESS & SENATE DIPLOMACY (Leverage & Composure Duel!)
// ============================================================================
const TACTIC_PROMPTS = [
  { prompt: 'Rival opens with an Aggressive Brute Push (Savrip / Tariff Threat).', correct: 'flank', piece: 'SAVRIP' },
  { prompt: 'Rival stalls behind a Bureaucratic Shield Wall (Ngok / Filibuster).', correct: 'leverage', piece: 'NGOK' },
  { prompt: 'Rival attempts a Cunning Side-Flank Gambit (Strider / Backroom Deal).', correct: 'pressure', piece: 'STRIDER' },
  { prompt: 'Rival rallies Core Bloc swing voters with a HoloNet smear.', correct: 'leverage', piece: 'HOUNJ' },
] as const;

const DiplomacyDejarikGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [leverage, setLeverage] = useState(50);
  const [wins, setWins] = useState(0);
  const [seq] = useState(() =>
    Array.from({ length: 4 }, (_, i) => TACTIC_PROMPTS[(i + Math.floor(Math.random() * 4)) % 4])
  );
  const doneRef = useRef(false);

  const pick = (move: string) => {
    if (doneRef.current) return;
    const ok = move === seq[roundIdx].correct;
    const nextWins = wins + (ok ? 1 : 0);
    const nextLev = Math.max(0, Math.min(100, leverage + (ok ? 18 : -16)));
    setWins(nextWins);
    setLeverage(nextLev);
    playDatapadTone(ok ? 'sabacc' : 'alert');

    if (roundIdx + 1 >= seq.length) {
      doneRef.current = true;
      const won = nextLev >= 50 || nextWins >= 3;
      const score = Math.min(100, Math.max(20, nextLev + nextWins * 6));
      window.setTimeout(() => {
        playDatapadTone(won ? 'victory' : 'alert');
        onFinish(won, score);
      }, 360);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') pick('flank');
      else if (e.key === '2') pick('leverage');
      else if (e.key === '3') pick('pressure');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Turn {roundIdx + 1} of {seq.length}</span>
        <span className={leverage >= 50 ? 'text-[#4EBA87]' : 'text-[#F07171]'}>
          Board Leverage: {leverage}%
        </span>
      </div>

      <div className="rounded-xl border border-[#2C3A4F] bg-[#09111A] p-3 space-y-2">
        <svg viewBox="0 0 320 105" className="w-full h-24">
          <ellipse cx="160" cy="64" rx="130" ry="32" fill="#0D2234" stroke="#38BDF8" strokeWidth="1.5" />
          <ellipse cx="160" cy="64" rx="84" ry="20" fill="none" stroke="#38BDF8" strokeOpacity="0.45" strokeDasharray="5 4" />
          <ellipse cx="160" cy="64" rx="34" ry="9" fill="rgba(56,189,248,0.18)" stroke="#38BDF8" />
          <polygon points="160,12 142,54 178,54" fill="rgba(224,164,62,0.35)" stroke="#E0A43E" strokeWidth="1.5" />
          <text x="160" y="45" textAnchor="middle" fill="#F4D18C" fontSize="9" fontFamily="monospace" fontWeight="bold">
            {seq[roundIdx].piece}
          </text>
        </svg>
        <div className="text-sm font-semibold text-white text-center">{seq[roundIdx].prompt}</div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => pick('flank')}
          className="w-full min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-sm font-semibold text-white">[1] Agile Flank Counter</div>
          <div className="text-[11px] text-[#94A3B8]">Outmaneuvers Aggressive Brute Push</div>
        </button>
        <button
          type="button"
          onClick={() => pick('leverage')}
          className="w-full min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#E0A43E]"
        >
          <div className="text-sm font-semibold text-white">[2] Coalition Leverage Play</div>
          <div className="text-[11px] text-[#94A3B8]">Shatters Bureaucratic Shield Wall &amp; Smear</div>
        </button>
        <button
          type="button"
          onClick={() => pick('pressure')}
          className="w-full min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EBA87]"
        >
          <div className="text-sm font-semibold text-white">[3] Direct Center Pressure</div>
          <div className="text-[11px] text-[#94A3B8]">Shuts down Cunning Side-Flank Gambit</div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 11. PODRACER / CANYON TRENCH BOOST (2 Shields + Coolant Gates + Keyboard!)
// ============================================================================
const PodraceBoostGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [heat, setHeat] = useState(20);
  const [shields, setShields] = useState(2);
  const boostingRef = useRef(false);
  const podLaneRef = useRef(1);
  const shieldsRef = useRef(2);
  const [lane, setLane] = useState(1);
  const doneRef = useRef(false);

  const changeLane = (next: number) => {
    if (doneRef.current) return;
    const clamped = Math.max(0, Math.min(2, next));
    podLaneRef.current = clamped;
    setLane(clamped);
    playDatapadTone('tap');
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') changeLane(podLaneRef.current - 1);
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') changeLane(podLaneRef.current + 1);
      else if (e.key === ' ') {
        e.preventDefault();
        boostingRef.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === ' ') boostingRef.current = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dist = 0;
    let curHeat = 20;
    let lastProg = 0;
    let lastHeat = 20;
    let rockLane = Math.floor(Math.random() * 3);
    let gateLane = (rockLane + 1) % 3;
    let rockY = -20;
    let podX = 180;
    let flashRed = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const W = canvas.width;
      const H = canvas.height;

      ctx.fillStyle = '#1C130E';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#3B2217';
      ctx.fillRect(0, 0, 26, H);
      ctx.fillRect(W - 26, 0, 26, H);

      const spd = boostingRef.current && curHeat < 95 ? 250 : 145;
      dist += (boostingRef.current && curHeat < 95 ? 19.5 : 11) * dt;
      curHeat = boostingRef.current
        ? Math.min(100, curHeat + 30 * dt)
        : Math.max(10, curHeat - 24 * dt);
      const nextProg = Math.min(100, Math.round(dist));
      const nextHeat = Math.round(curHeat);
      if (nextProg !== lastProg) { lastProg = nextProg; setProgress(nextProg); }
      if (nextHeat !== lastHeat) { lastHeat = nextHeat; setHeat(nextHeat); }

      if (dist >= 100 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('victory');
        onFinish(true, Math.min(100, 74 + shieldsRef.current * 12));
        return;
      }

      rockY += spd * dt;
      const rockX = 52 + rockLane * ((W - 104) / 2);
      const gateX = 52 + gateLane * ((W - 104) / 2);

      // Coolant / speed gate
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.strokeRect(gateX - 24, rockY - 9, 48, 18);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(gateX - 24, rockY - 9, 48, 18);
      ctx.fillStyle = '#7DD3FC';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COOL+', gateX, rockY + 3);

      // Canyon boulder obstacle
      ctx.fillStyle = '#6B3D28';
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rockX, rockY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const targetX = 52 + podLaneRef.current * ((W - 104) / 2);
      podX += (targetX - podX) * Math.min(1, dt * 14);
      const podY = H - 36;

      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(podX - 18, podY - 26, 8, 22);
      ctx.fillRect(podX + 10, podY - 26, 8, 22);
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(podX - 10, podY - 15);
      ctx.lineTo(podX + 10, podY - 15);
      ctx.stroke();
      ctx.fillStyle = '#E0A43E';
      ctx.fillRect(podX - 6, podY + 4, 12, 14);
      ctx.fillStyle = boostingRef.current ? '#38BDF8' : '#FB923C';
      ctx.fillRect(podX - 16, podY - 4, 4, boostingRef.current ? 16 : 8);
      ctx.fillRect(podX + 12, podY - 4, 4, boostingRef.current ? 16 : 8);

      if (Math.abs(rockY - (podY - 8)) < 18 && !doneRef.current) {
        if (podLaneRef.current === rockLane) {
          shieldsRef.current -= 1;
          setShields(shieldsRef.current);
          flashRed = 0.35;
          playDatapadTone('hit');
          if (shieldsRef.current <= 0) {
            doneRef.current = true;
            onFinish(false, Math.round(dist * 0.75));
            return;
          }
        } else if (podLaneRef.current === gateLane) {
          curHeat = Math.max(10, curHeat - 25);
          dist += 5;
          playDatapadTone('sabacc');
        }
        rockY = -24;
        rockLane = Math.floor(Math.random() * 3);
        gateLane = (rockLane + 1 + Math.floor(Math.random() * 2)) % 3;
      }

      if (rockY > H + 25) {
        rockY = -22;
        rockLane = Math.floor(Math.random() * 3);
        gateLane = (rockLane + 1 + Math.floor(Math.random() * 2)) % 3;
      }

      if (flashRed > 0) {
        ctx.fillStyle = `rgba(240, 113, 113, ${flashRed})`;
        ctx.fillRect(0, 0, W, H);
        flashRed = Math.max(0, flashRed - dt * 1.3);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">Track: {progress}%</span>
        <span className={heat > 80 ? 'text-[#F07171]' : 'text-[#E0A43E]'}>Heat: {heat}%</span>
        <span className="text-[#7DD3FC]">
          Shields: {'●'.repeat(Math.max(0, shields))}{'○'.repeat(Math.max(0, 2 - shields))}
        </span>
      </div>
      <canvas ref={canvasRef} width={360} height={200} className="w-full rounded-xl border border-[#3C2B22] block" />
      <div className="grid grid-cols-4 gap-2">
        {['Left', 'Mid', 'Right'].map((lbl, idx) => (
          <button
            key={lbl}
            type="button"
            onClick={() => changeLane(idx)}
            className={`min-h-[46px] rounded-xl border text-xs font-bold ${
              lane === idx
                ? 'border-[#E0A43E] bg-[#281E12] text-[#F4D18C]'
                : 'border-[#253142] bg-[#141D28] text-[#94A3B8]'
            }`}
          >
            {lbl}
          </button>
        ))}
        <button
          type="button"
          onPointerDown={() => (boostingRef.current = true)}
          onPointerUp={() => (boostingRef.current = false)}
          onPointerLeave={() => (boostingRef.current = false)}
          className="min-h-[46px] rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07111A] active:scale-95"
        >
          BOOST
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 12. MED-BAY BACTA SURGERY (Live Stability Bar + Priority Critical Triage!)
// ============================================================================
const BactaSurgeryGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const ecgRef = useRef<HTMLCanvasElement | null>(null);
  const [nodes, setNodes] = useState([
    { id: 0, label: 'Cardiac Valve', x: 95, y: 44, stable: false, critical: true },
    { id: 1, label: 'Neural Conduit', x: 195, y: 34, stable: false, critical: false },
    { id: 2, label: 'Bacta Lung Seal', x: 145, y: 82, stable: false, critical: false },
    { id: 3, label: 'Cybernetic Spine', x: 255, y: 74, stable: false, critical: false },
  ]);
  const [stability, setStability] = useState(80);
  const stabilityRef = useRef(80);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (doneRef.current) return;
      stabilityRef.current = Math.max(0, stabilityRef.current - 4.5);
      const val = Math.round(stabilityRef.current);
      setStability(val);
      if (val <= 0) {
        doneRef.current = true;
        window.clearInterval(id);
        playDatapadTone('alert');
        onFinish(false, 28);
      }
    }, 550);
    return () => window.clearInterval(id);
  }, [onFinish]);

  useEffect(() => {
    const c = ecgRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let t = 0;
    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt * 7;
      ctx.fillStyle = '#071315';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = stabilityRef.current < 35 ? '#F07171' : '#4EBA87';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < c.width; x += 3) {
        const phase = (x * 0.06 + t) % (Math.PI * 2);
        const spike = phase > 2.8 && phase < 3.4 ? Math.sin((phase - 2.8) * 10) * 18 : Math.sin(phase) * 2;
        const y = c.height / 2 - spike;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const stabilize = (id: number) => {
    if (doneRef.current) return;
    setNodes((prev) => {
      const target = prev.find((n) => n.id === id);
      if (!target || target.stable) return prev;
      playDatapadTone(target.critical ? 'promote' : 'tap');
      stabilityRef.current = Math.min(100, stabilityRef.current + (target.critical ? 14 : 6));
      setStability(Math.round(stabilityRef.current));

      let promotedNext = false;
      const next = prev.map((n) => {
        if (n.id === id) return { ...n, stable: true, critical: false };
        if (!n.stable && !promotedNext) {
          promotedNext = true;
          return { ...n, critical: true };
        }
        return n;
      });

      if (next.every((n) => n.stable) && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('victory');
        const finalScore = Math.min(100, Math.max(82, Math.round(72 + stabilityRef.current * 0.28)));
        window.setTimeout(() => onFinish(true, finalScore), 350);
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '4') stabilize(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          Stabilized: {nodes.filter((n) => n.stable).length}/{nodes.length}
        </span>
        <span className={stability < 40 ? 'text-[#F07171]' : 'text-[#E0A43E]'}>
          Patient Stability: {stability}%
        </span>
      </div>
      <canvas ref={ecgRef} width={340} height={48} className="w-full rounded-lg border border-[#1E3B35] block" />
      <div className="rounded-xl border border-[#233834] bg-[#081316] p-3">
        <svg viewBox="0 0 340 116" className="w-full h-28">
          <rect x="20" y="14" width="300" height="88" rx="12" fill="none" stroke="#1E3B35" strokeDasharray="4 4" />
          <line x1="60" y1="58" x2="280" y2="58" stroke="#183430" strokeWidth="2" />
          {nodes.map((n) => (
            <g key={n.id} onClick={() => stabilize(n.id)} className="cursor-pointer">
              <circle
                cx={n.x}
                cy={n.y}
                r={n.critical ? 20 : 17}
                fill={
                  n.stable
                    ? 'rgba(78,186,135,0.28)'
                    : n.critical
                      ? 'rgba(240,113,113,0.45)'
                      : 'rgba(224,164,62,0.28)'
                }
                stroke={n.stable ? '#4EBA87' : n.critical ? '#F07171' : '#E0A43E'}
                strokeWidth="2.5"
              />
              <text x={n.x} y={n.y + 3} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontFamily="monospace">
                {n.stable ? 'OK' : n.critical ? `${n.id + 1}:CRIT` : `${n.id + 1}:FIX`}
              </text>
            </g>
          ))}
        </svg>
        <p className="text-[11px] text-center text-[#94A3B8]">
          Seal CRIT nodes first for +14% patient stability! Tap nodes or press [1–4].
        </p>
      </div>
    </div>
  );
};

// ============================================================================
// 13. SMUGGLER'S HOLD CARGO PACKER (Rotatable 1x1 / 1x2 / 2x1 Crates!)
// ============================================================================
const CargoSmuggleGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [grid, setGrid] = useState<boolean[]>(() => Array(16).fill(false));
  const [pieceType, setPieceType] = useState<'single' | 'horiz' | 'vert'>('horiz');
  const [movesLeft, setMovesLeft] = useState(9);
  const doneRef = useRef(false);

  const filledCount = grid.filter(Boolean).length;

  const rotatePiece = () => {
    if (pieceType === 'horiz') setPieceType('vert');
    else if (pieceType === 'vert') setPieceType('horiz');
    playDatapadTone('tap');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') rotatePiece();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const placeAt = (idx: number) => {
    if (doneRef.current || grid[idx]) return;
    const next = [...grid];
    next[idx] = true;
    if (pieceType === 'horiz' && idx % 4 < 3 && !next[idx + 1]) {
      next[idx + 1] = true;
    } else if (pieceType === 'vert' && idx + 4 < 16 && !next[idx + 4]) {
      next[idx + 4] = true;
    }
    playDatapadTone('tap');
    setGrid(next);
    const nextMoves = movesLeft - 1;
    setMovesLeft(nextMoves);
    setPieceType(Math.random() < 0.35 ? 'single' : Math.random() < 0.5 ? 'horiz' : 'vert');

    const count = next.filter(Boolean).length;
    if (count >= 13) {
      doneRef.current = true;
      playDatapadTone('victory');
      const score = Math.min(100, 84 + nextMoves * 3);
      window.setTimeout(() => onFinish(true, score), 320);
    } else if (nextMoves <= 0) {
      doneRef.current = true;
      const won = count >= 12;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, count * 6), 320);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">Bay Packed: {filledCount}/13 crates</span>
        <span className="text-[#E0A43E]">Moves Left: {movesLeft}</span>
      </div>
      <div className="rounded-xl border border-[#233447] bg-[#08101A] p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#4EA8DE]">
          <span>
            Crate:{' '}
            {pieceType === 'single'
              ? '1×1 Compact'
              : pieceType === 'horiz'
                ? '2×1 Horizontal'
                : '1×2 Vertical'}
          </span>
          {pieceType !== 'single' && (
            <button
              type="button"
              onClick={rotatePiece}
              className="inline-flex items-center gap-1 rounded-md border border-[#2C3A4F] bg-[#132030] px-2.5 py-1 text-[11px] font-semibold text-white hover:border-[#E0A43E]"
            >
              <RotateCw className="w-3 h-3" /> Rotate [R]
            </button>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2 max-w-[240px] mx-auto">
          {grid.map((filled, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => placeAt(idx)}
              className={`h-12 rounded-lg border font-mono-tabular text-xs font-bold transition-all ${
                filled
                  ? 'border-[#E0A43E] bg-[#2D210E] text-[#F4D18C] shadow-[inset_0_0_10px_rgba(224,164,62,0.3)]'
                  : 'border-[#253142] bg-[#0E1824] text-[#475569] hover:border-[#4EA8DE]'
              }`}
            >
              {filled ? 'BOX' : `${idx + 1}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 14. HOLO-CIPHER CONCENTRIC RING LOCK (Coupled Bi-Directional Puzzle!)
// ============================================================================
const HoloDecryptGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [rings, setRings] = useState<[number, number, number]>(() => createHoloDecryptRings());
  const [moves, setMoves] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const movesRef = useRef(0);
  const timeRef = useRef(20);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        window.clearInterval(id);
        if (!doneRef.current) {
          doneRef.current = true;
          onFinish(false, 25);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  const rotateRing = (idx: 0 | 1 | 2, dir: 1 | -1) => {
    if (doneRef.current) return;
    playDatapadTone('tap');
    movesRef.current += 1;
    setMoves(movesRef.current);
    setRings((prev) => {
      const next = rotateHoloDecryptRing(prev, idx, dir);
      if (isHoloDecryptSolved(next) && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('victory');
        window.setTimeout(() => onFinish(true, scoreHoloDecrypt(movesRef.current, timeRef.current)), 350);
      }
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">Align 3 notches to 12 o&apos;clock (Moves: {moves})</span>
        <span className="text-[#E0A43E]">{timeLeft}s</span>
      </div>
      <div className="rounded-xl border border-[#253142] bg-[#080E16] p-3 flex flex-col items-center gap-1.5">
        <svg viewBox="0 0 200 200" className="w-40 h-40">
          <polygon points="100,4 94,16 106,16" fill="#4EBA87" />
          {[78, 54, 30].map((r, i) => {
            const aligned = rings[i] === 0;
            return (
              <g key={r} transform={`rotate(${rings[i]} 100 100)`}>
                <circle
                  cx="100"
                  cy="100"
                  r={r}
                  fill="none"
                  stroke={aligned ? '#4EBA87' : '#4EA8DE'}
                  strokeWidth="8"
                  strokeDasharray="18 6"
                  opacity="0.7"
                />
                <circle cx="100" cy={100 - r} r="6" fill={aligned ? '#4EBA87' : '#E0A43E'} />
              </g>
            );
          })}
        </svg>
        <span className="text-[11px] font-mono-tabular text-[#7B8BA0]">
          Hint: Inner ring is coupled to Middle ring — solve Inner first!
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(['Outer', 'Middle', 'Inner'] as const).map((lbl, idx) => (
          <div key={lbl} className="space-y-1">
            <div
              className={`text-center font-mono-tabular text-[11px] ${
                rings[idx] === 0 ? 'text-[#4EBA87] font-bold' : 'text-[#94A3B8]'
              }`}
            >
              {lbl} {rings[idx]}°
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => rotateRing(idx as 0 | 1 | 2, -1)}
                className="min-h-[40px] rounded-lg border border-[#253142] bg-[#15202D] text-xs font-bold text-white hover:border-[#E0A43E]"
              >
                -45°
              </button>
              <button
                type="button"
                onClick={() => rotateRing(idx as 0 | 1 | 2, 1)}
                className="min-h-[40px] rounded-lg border border-[#253142] bg-[#15202D] text-xs font-bold text-white hover:border-[#E0A43E]"
              >
                +45°
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 15. FORCE TELEKINESIS BALANCE (Keyboard + Clamped dt Canvas Physics!)
// ============================================================================
const ForceTelekinesisGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [focusPct, setFocusPct] = useState(0);
  const orbRef = useRef({ x: 180, vx: 45 });
  const keysRef = useRef(new Set<string>());
  const doneRef = useRef(false);

  const nudge = (dir: number) => {
    orbRef.current.vx += dir * 95;
    playDatapadTone('tap');
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') nudge(-0.7);
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') nudge(0.7);
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    let focus = 0;
    let lastFocus = 0;
    let elapsed = 0;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;
      const W = c.width;
      const H = c.height;
      ctx.fillStyle = '#070E16';
      ctx.fillRect(0, 0, W, H);

      const inRing = Math.abs(orbRef.current.x - W / 2) <= 52;
      ctx.strokeStyle = inRing ? '#4EBA87' : '#E0A43E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 52, 0, Math.PI * 2);
      ctx.stroke();

      if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) orbRef.current.vx -= 220 * dt;
      if (keysRef.current.has('arrowright') || keysRef.current.has('d')) orbRef.current.vx += 220 * dt;

      orbRef.current.vx += Math.sin(elapsed * 2.7) * 145 * dt + (Math.random() - 0.5) * 180 * dt;
      orbRef.current.vx *= Math.pow(0.28, dt);
      orbRef.current.x = Math.max(24, Math.min(W - 24, orbRef.current.x + orbRef.current.vx * dt));

      ctx.fillStyle = '#38BDF8';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(orbRef.current.x, H / 2 - 22);
      ctx.lineTo(orbRef.current.x + 16, H / 2);
      ctx.lineTo(orbRef.current.x, H / 2 + 22);
      ctx.lineTo(orbRef.current.x - 16, H / 2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      if (inRing) focus += 28 * dt;
      else focus = Math.max(0, focus - 12 * dt);
      const nextFocus = Math.min(100, Math.round(focus));
      if (nextFocus !== lastFocus) { lastFocus = nextFocus; setFocusPct(nextFocus); }

      if (focus >= 100 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('victory');
        onFinish(true, Math.min(100, Math.max(88, Math.round(100 - elapsed * 0.8))));
        return;
      }
      if (elapsed > 14 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('alert');
        onFinish(false, Math.round(focus));
        return;
      }

      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [onFinish]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">Hold the Kyber Monolith Centered</span>
        <span className="text-[#4EBA87]">Attunement: {focusPct}%</span>
      </div>
      <canvas ref={canvasRef} width={360} height={165} className="w-full rounded-xl border border-[#233447] block" />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => nudge(-1)}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          ← Force Pull Left
        </button>
        <button
          type="button"
          onClick={() => nudge(1)}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          Force Push Right →
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 16. OUTER RIM QUICKDRAW STANDOFF (Best-of-3 Reflex Standoff + Spacebar!)
// ============================================================================
const QuickdrawDuelGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [bout, setBout] = useState(1);
  const [playerWins, setPlayerWins] = useState(0);
  const [rivalWins, setRivalWins] = useState(0);
  const [phase, setPhase] = useState<'wait' | 'draw' | 'between' | 'done'>('wait');
  const [msg, setMsg] = useState('Bout 1/3: Hold steady... wait for !! DRAW !!');
  const drawAtRef = useRef<number>(0);
  const reactionSumRef = useRef<number>(0);
  const doneRef = useRef(false);

  useEffect(() => {
    if (phase !== 'wait') return;
    const delay = 1100 + Math.floor(Math.random() * 1900);
    const t = window.setTimeout(() => {
      if (doneRef.current) return;
      drawAtRef.current = performance.now();
      setPhase('draw');
      setMsg(`Bout ${bout}/3: DRAW! FIRE NOW!`);
      playDatapadTone('alert');
    }, delay);
    return () => window.clearTimeout(t);
  }, [phase, bout]);

  const fire = () => {
    if (doneRef.current || phase === 'between' || phase === 'done') return;

    let roundWon = false;
    let feedback = '';
    if (phase === 'wait') {
      feedback = `Bout ${bout}: Jumped the signal! Rival scores the point.`;
      playDatapadTone('alert');
    } else {
      const ms = Math.round(performance.now() - drawAtRef.current);
      const limitMs = Math.max(460, 700 - (bout - 1) * 65);
      roundWon = ms <= limitMs;
      if (roundWon) reactionSumRef.current += ms;
      feedback = roundWon
        ? `Bout ${bout}: Lightning draw (${ms}ms vs ${limitMs}ms)!`
        : `Bout ${bout}: ${ms}ms — rival grazed you (limit ${limitMs}ms).`;
      playDatapadTone(roundWon ? 'laser' : 'hit');
    }

    const nextPW = playerWins + (roundWon ? 1 : 0);
    const nextRW = rivalWins + (roundWon ? 0 : 1);
    setPlayerWins(nextPW);
    setRivalWins(nextRW);
    setMsg(feedback);

    if (nextPW >= 2 || nextRW >= 2) {
      doneRef.current = true;
      setPhase('done');
      const won = nextPW >= 2;
      const avgMs = Math.round(reactionSumRef.current / Math.max(1, nextPW));
      const score = won ? Math.min(100, Math.max(76, 106 - Math.floor(avgMs / 16))) : 30 + nextPW * 20;
      playDatapadTone(won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(won, score), 800);
    } else {
      setPhase('between');
      window.setTimeout(() => {
        setBout((b) => b + 1);
        setPhase('wait');
        setMsg(`Bout ${bout + 1}/3: Steady your blaster hand...`);
      }, 800);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        fire();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Bout {bout} of 3 (First to 2)</span>
        <span className="text-[#E0A43E]">You {playerWins} — {rivalWins} Rival</span>
      </div>
      <div className="rounded-xl border border-[#3B262B] bg-gradient-to-b from-[#130D14] to-[#0B0F17] p-3">
        <svg viewBox="0 0 340 115" className="w-full h-28">
          <rect x="115" y="10" width="110" height="22" rx="4" fill="#1F1224" stroke={phase === 'draw' ? '#4EBA87' : '#E0A43E'} strokeWidth="1.5" />
          <text x="170" y="25" textAnchor="middle" fill={phase === 'draw' ? '#7BE3B5' : '#F4D18C'} fontSize="11" fontFamily="monospace" fontWeight="bold">
            {phase === 'draw' ? '!! DRAW !!' : `BOUT ${bout}`}
          </text>
          <circle cx="75" cy="56" r="9" fill="#4EA8DE" />
          <rect x="66" y="68" width="18" height="34" rx="4" fill="#1B354D" />
          <circle cx="265" cy="56" r="9" fill="#F07171" />
          <rect x="256" y="68" width="18" height="34" rx="4" fill="#421C22" />
          {phase === 'draw' && (
            <line x1="88" y1="78" x2="252" y2="78" stroke="#E0A43E" strokeWidth="2" strokeDasharray="6 4" />
          )}
        </svg>
        <p className="text-xs text-center font-semibold text-white pt-1">{msg}</p>
      </div>
      <button
        type="button"
        onClick={fire}
        className={`w-full min-h-[54px] rounded-xl text-sm font-bold uppercase tracking-wider transition-all active:scale-95 ${
          phase === 'draw'
            ? 'bg-[#4EBA87] text-[#07140E] shadow-[0_0_24px_rgba(78,186,135,0.5)]'
            : 'bg-[#261A1E] border border-[#5A2B32] text-[#F4A6A6]'
        }`}
      >
        {phase === 'draw' ? 'FIRE BLASTER! [Space]' : 'HOLD... WAIT FOR FLASH'}
      </button>
    </div>
  );
};

// ============================================================================
// MAIN MINIGAME MODAL CONTAINER
// ============================================================================
export const MinigameModal: React.FC<MinigameModalProps> = ({
  config,
  bestScore,
  onComplete,
  onCancel,
}) => {
  const [muted, setMuted] = useState(() => isSoundMuted());

  const iconMap: Record<MinigameType, React.ReactNode> = {
    sabacc: <Sparkles className="w-5 h-5 text-[#E0A43E]" />,
    cantina_pazaak: <Sparkles className="w-5 h-5 text-[#38BDF8]" />,
    quickdraw_duel: <Target className="w-5 h-5 text-[#F07171]" />,
    turret_defense: <Crosshair className="w-5 h-5 text-[#4EBA87]" />,
    beskar_forging: <Hammer className="w-5 h-5 text-[#FB923C]" />,
    smuggler_run: <Zap className="w-5 h-5 text-[#4EBA87]" />,
    starfighter_lock: <Crosshair className="w-5 h-5 text-[#E0A43E]" />,
    slicer_override: <Cpu className="w-5 h-5 text-[#4EA8DE]" />,
    lightsaber_duel: <Swords className="w-5 h-5 text-[#F4A6A6]" />,
    hyperdrive_calib: <Shield className="w-5 h-5 text-[#4EBA87]" />,
    diplomacy_senate: <Sparkles className="w-5 h-5 text-[#4EA8DE]" />,
    podrace_boost: <Gauge className="w-5 h-5 text-[#FB923C]" />,
    bacta_surgery: <Activity className="w-5 h-5 text-[#4EBA87]" />,
    cargo_smuggle: <Box className="w-5 h-5 text-[#E0A43E]" />,
    holo_decrypt: <KeyRound className="w-5 h-5 text-[#4EA8DE]" />,
    force_telekinesis: <Orbit className="w-5 h-5 text-[#38BDF8]" />,
  };

  const toggleMute = () => {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigame-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 sm:p-6"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#2C3A4F] bg-[#111720] p-5 text-[#E6EDF5] shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2 border-b border-[#1E2937] pb-3.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 shrink-0">{iconMap[config.type] ?? <Flame className="w-5 h-5 text-[#E0A43E]" />}</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                <span>
                  {config.mode === 'job'
                    ? 'Duty Minigame'
                    : config.mode === 'crime'
                      ? 'Underworld Heist'
                      : config.mode === 'escape'
                        ? 'Prison Breakout Override'
                        : 'Holo-Minigame'}
                </span>
                {typeof bestScore === 'number' && bestScore > 0 && (
                  <span className="text-[#4EBA87]">· Best {bestScore}</span>
                )}
              </div>
              <h2
                id="minigame-modal-title"
                className="font-display text-xl font-bold tracking-wide text-white leading-snug"
              >
                {config.title}
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">{config.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label={muted ? 'Unmute minigame audio' : 'Mute minigame audio'}
              onClick={toggleMute}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Abort minigame"
              onClick={onCancel}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {config.type === 'sabacc' && <SabaccGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'cantina_pazaak' && <CantinaPazaakGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'quickdraw_duel' && <QuickdrawDuelGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'turret_defense' && <TurretDefenseGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'beskar_forging' && <BeskarForgingGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'smuggler_run' && <SmugglerRunGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'starfighter_lock' && <StarfighterLockGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'slicer_override' && <SlicerOverrideGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'lightsaber_duel' && <LightsaberDuelGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'hyperdrive_calib' && <HyperdriveCalibGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'diplomacy_senate' && <DiplomacyDejarikGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'podrace_boost' && <PodraceBoostGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'bacta_surgery' && <BactaSurgeryGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'cargo_smuggle' && <CargoSmuggleGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'holo_decrypt' && <HoloDecryptGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'force_telekinesis' && <ForceTelekinesisGame onFinish={(won, score) => onComplete({ won, score })} />}

        <div className="border-t border-[#1E2937] pt-2.5 text-[11px] font-mono-tabular text-[#7B8BA0] text-center">
          {CONTROL_HINTS[config.type]} · Score 90+ unlocks Mastery Bonus
        </div>
      </div>
    </div>
  );
};
