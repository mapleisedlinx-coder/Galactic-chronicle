import React, { useEffect, useRef, useState } from 'react';
import {
  createAstromechCircuitPuzzle,
  createBountyTrackingState,
  createHolocronAlchemyState,
  createShieldDefenseState,
  createTractorEscapeState,
  evaluateCircuitPower,
  executeBountyCapture,
  getTilePorts,
  resolveShieldWave,
  rotateCircuitTile,
  scanBountySectorCell,
  scoreAstromechCircuit,
  scoreBountyTracking,
  scoreHolocronAlchemy,
  scoreShieldDefense,
  scoreTractorEscape,
  stepHolocronAlchemy,
  stepTractorEscapeState,
  type ShieldHarmonic,
  type ShieldQuadrant,
} from '../../engine/minigameLogic';
import { playDatapadTone } from '../../engine/sound';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawPlayerStarfighterSprite,
  drawSpaceBackdrop,
} from './shared';

// ============================================================================
// 21. TRACTOR BEAM BREAKOUT (Star Destroyer Gravity Well Escape)
// ============================================================================
export const TractorEscapeGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [st, setSt] = useState(() => createTractorEscapeState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<{ kind: 'boost' | 'overload' | 'vent' | null; ttl: number }>({
    kind: null,
    ttl: 0,
  });

  const commit = (next: ReturnType<typeof createTractorEscapeState>) => {
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreTractorEscape(next)), 650);
    }
  };

  const doAction = (action: 'boost' | 'vent' | 'overload_emitter') => {
    if (doneRef.current || stRef.current.finished) return;
    if (action === 'boost') {
      playDatapadTone(stRef.current.overheated ? 'hazard' : 'hyperspace');
      pulseRef.current = { kind: 'boost', ttl: 0.35 };
    } else if (action === 'vent') {
      playDatapadTone('train');
      pulseRef.current = { kind: 'vent', ttl: 0.35 };
    } else {
      playDatapadTone(stRef.current.overboostCharge >= 50 ? 'laser' : 'hazard');
      pulseRef.current = { kind: 'overload', ttl: 0.4 };
    }
    commit(stepTractorEscapeState(stRef.current, action));
  };

  // Passive tractor drag tick every 900ms so player feels continuous gravity pull
  useEffect(() => {
    const id = window.setInterval(() => {
      if (doneRef.current || stRef.current.finished) return;
      commit(stepTractorEscapeState(stRef.current, 'coast'));
    }, 900);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const k = e.key.toLowerCase();
      if (e.key === ' ' || k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        doAction('boost');
      } else if (k === 'v' || k === 'r') {
        doAction('vent');
      } else if (k === 'e' || k === 'f') {
        doAction('overload_emitter');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = createStarfield(canvas.width, canvas.height, 60);
    let t = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      t += dt;
      const cur = stRef.current;
      const W = canvas.width;
      const H = canvas.height;

      for (const s of stars) {
        s.x -= (24 + (cur.distance / 100) * 85) * dt;
        if (s.x < 0) {
          s.x = W;
          s.y = Math.random() * H;
        }
      }

      drawSpaceBackdrop(ctx, W, H, stars, t, [56, 189, 248], [168, 85, 247]);

      // Star Destroyer prow on left edge
      ctx.save();
      const hullGrad = ctx.createLinearGradient(0, 20, 108, H - 20);
      hullGrad.addColorStop(0, '#475569');
      hullGrad.addColorStop(0.5, '#1E293B');
      hullGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(108, H / 2);
      ctx.lineTo(0, H - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dreadnought hull trenches
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(106, H / 2);
      ctx.moveTo(0, H / 2 - 42);
      ctx.lineTo(66, H / 2 - 14);
      ctx.moveTo(0, H / 2 + 42);
      ctx.lineTo(66, H / 2 + 14);
      ctx.stroke();

      // 3 Tractor Emitter Nodes on prow
      const emitterCoords = [
        [62, H / 2 - 34],
        [82, H / 2],
        [62, H / 2 + 34],
      ];
      emitterCoords.forEach(([ex, ey], idx) => {
        const alive = idx < cur.emittersRemaining;
        ctx.fillStyle = alive ? '#A855F7' : '#1E293B';
        ctx.strokeStyle = alive ? '#E9D5FF' : '#475569';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();

      // Player ship position mapped from distance 0..100
      const shipX = 128 + (cur.distance / 100) * (W - 178);
      const shipY = H / 2 + Math.sin(t * 4.5) * 6;

      // Tractor beam gravity cone
      if (cur.emittersRemaining > 0) {
        const beamGrad = ctx.createLinearGradient(82, H / 2, shipX, shipY);
        beamGrad.addColorStop(0, `rgba(168, 85, 247, ${0.14 + cur.emittersRemaining * 0.11})`);
        beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0.06)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(82, H / 2 - 18);
        ctx.lineTo(shipX + 12, shipY - 26);
        ctx.lineTo(shipX + 12, shipY + 26);
        ctx.lineTo(82, H / 2 + 18);
        ctx.closePath();
        ctx.fill();

        // Animated gravity ripple rings moving inward toward destroyer
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const frac = ((i * 0.25 - t * 0.65) % 1 + 1) % 1;
          const rx = 92 + frac * (shipX - 92);
          const ry = 12 + frac * 14;
          ctx.beginPath();
          ctx.ellipse(rx, H / 2, 4, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Escape jump threshold line on right
      ctx.strokeStyle = '#4EBA87';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(W - 44, 14);
      ctx.lineTo(W - 44, H - 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#7BE3B5';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('JUMP', W - 24, H / 2 - 4);
      ctx.fillText('LINE', W - 24, H / 2 + 8);

      // Ion Overload beam pulse
      if (pulseRef.current.ttl > 0) {
        pulseRef.current.ttl = Math.max(0, pulseRef.current.ttl - dt);
        if (pulseRef.current.kind === 'overload') {
          drawGlowBolt(ctx, shipX - 14, shipY, 78, H / 2, '#38BDF8', 5);
        } else if (pulseRef.current.kind === 'vent') {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(shipX, shipY, 26 + (0.35 - pulseRef.current.ttl) * 40, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Draw Player Freighter rotated right (+90 deg)
      drawPlayerStarfighterSprite(
        ctx,
        shipX,
        shipY,
        0.95,
        pulseRef.current.kind === 'boost' && pulseRef.current.ttl > 0,
        Math.PI / 2
      );

      drawHoloScanlinesAndBrackets(
        ctx,
        W,
        H,
        cur.overheated ? 'rgba(240, 113, 113, 0.55)' : 'rgba(56, 189, 248, 0.35)'
      );
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3" data-testid="tractor-escape-game">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          SEPARATION: {Math.round(st.distance)}% · EMITTERS: {st.emittersRemaining}/3
        </span>
        <span className={st.overheated || st.heat >= 80 ? 'text-[#F07171] font-bold' : 'text-[#E0A43E]'}>
          ENGINE HEAT: {st.heat}% {st.overheated ? '· LOCKOUT' : ''}
        </span>
        <span className="text-[#38BDF8]">ION CAPACITOR: {st.overboostCharge}%</span>
      </div>

      <canvas
        ref={canvasRef}
        width={420}
        height={196}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#04080F] block"
      />

      <div className="text-xs text-center text-[#CBD5E1] font-medium">{st.lastEventNote}</div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={st.finished || st.overheated}
          onClick={() => doAction('boost')}
          className="min-h-[46px] rounded-xl bg-[#4EBA87] text-xs font-bold text-[#07140E] hover:bg-[#5FD09B] disabled:opacity-35 active:scale-95"
        >
          [Space] Burn Thrusters
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => doAction('vent')}
          className="min-h-[46px] rounded-xl border border-[#38BDF8]/60 bg-[#0E2233] text-xs font-bold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-35 active:scale-95"
        >
          [V] Vent Coolant
        </button>
        <button
          type="button"
          disabled={st.finished || st.overboostCharge < 50 || st.emittersRemaining <= 0}
          onClick={() => doAction('overload_emitter')}
          className="min-h-[46px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-35 active:scale-95"
        >
          [E] Ion Emitter (50%)
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 22. ASTROMECH CONDUIT CIRCUIT (4x4 Directional Power Relay Routing)
// ============================================================================
export const AstromechCircuitGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [grid, setGrid] = useState(() => createAstromechCircuitPuzzle());
  const [moves, setMoves] = useState(0);
  const doneRef = useRef(false);

  const power = evaluateCircuitPower(grid);
  const poweredSet = new Set(power.connectedKeys);

  const handleRotate = (r: number, c: number) => {
    if (doneRef.current) return;
    playDatapadTone('nav');
    const nextGrid = rotateCircuitTile(grid, r, c);
    const nextMoves = moves + 1;
    setGrid(nextGrid);
    setMoves(nextMoves);

    const nextPower = evaluateCircuitPower(nextGrid);
    if (nextPower.poweredOutput && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone('victory');
      const finalScore = scoreAstromechCircuit(nextMoves, nextPower.boostersPowered, true);
      window.setTimeout(() => onFinish(true, finalScore), 520);
    }
  };

  return (
    <div className="space-y-3" data-testid="astromech-circuit-game">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#38BDF8]">
          IN (TOP-LEFT) → OUT (BOTTOM-RIGHT) · MOVES: {moves}
        </span>
        <span className="text-[#E0A43E]">
          BOOSTERS POWERED: {power.boostersPowered}/2 · {power.poweredOutput ? 'ONLINE!' : 'ROUTING'}
        </span>
      </div>

      <div className="rounded-2xl border border-[#23384C] bg-[#070E18] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase text-[#7DD3FC]">
          <span>▶ POWER INTAKE (ROW 1, COL 1 WEST)</span>
          <span className={power.poweredOutput ? 'text-[#4EBA87] font-bold' : 'text-[#94A3B8]'}>
            HYPERDRIVE RELAY (ROW 4, COL 4 EAST) ▶
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 max-w-[336px] mx-auto">
          {grid.map((row, r) =>
            row.map((tile, c) => {
              const key = `${r},${c}`;
              const powered = poweredSet.has(key);
              const [n, e, s, w] = getTilePorts(tile);
              const strokeCol = powered ? '#38BDF8' : '#475569';
              const coreCol = powered ? '#E0F2FE' : '#64748B';
              const isIntake = r === 0 && c === 0;
              const isRelay = r === 3 && c === 3;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleRotate(r, c)}
                  aria-label={`Rotate conduit row ${r + 1} col ${c + 1}`}
                  className={`relative aspect-square rounded-xl border p-1 transition-all active:scale-95 ${
                    powered
                      ? 'border-[#38BDF8]/80 bg-[#0D2234] shadow-[0_0_14px_rgba(56,189,248,0.28)]'
                      : tile.booster
                        ? 'border-[#E0A43E]/55 bg-[#1B160D] hover:border-[#E0A43E]'
                        : 'border-[#253447] bg-[#0D1622] hover:border-[#4EA8DE]'
                  }`}
                >
                  <svg viewBox="0 0 60 60" className="w-full h-full">
                    {/* Subtle PCB trace pattern */}
                    <rect x="3" y="3" width="54" height="54" rx="6" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
                    {/* Port conduits */}
                    {n && (
                      <>
                        <line x1="30" y1="30" x2="30" y2="2" stroke={strokeCol} strokeWidth="9" strokeLinecap="round" />
                        <line x1="30" y1="30" x2="30" y2="2" stroke={coreCol} strokeWidth="3" strokeLinecap="round" />
                      </>
                    )}
                    {e && (
                      <>
                        <line x1="30" y1="30" x2="58" y2="30" stroke={strokeCol} strokeWidth="9" strokeLinecap="round" />
                        <line x1="30" y1="30" x2="58" y2="30" stroke={coreCol} strokeWidth="3" strokeLinecap="round" />
                      </>
                    )}
                    {s && (
                      <>
                        <line x1="30" y1="30" x2="30" y2="58" stroke={strokeCol} strokeWidth="9" strokeLinecap="round" />
                        <line x1="30" y1="30" x2="30" y2="58" stroke={coreCol} strokeWidth="3" strokeLinecap="round" />
                      </>
                    )}
                    {w && (
                      <>
                        <line x1="30" y1="30" x2="2" y2="30" stroke={strokeCol} strokeWidth="9" strokeLinecap="round" />
                        <line x1="30" y1="30" x2="2" y2="30" stroke={coreCol} strokeWidth="3" strokeLinecap="round" />
                      </>
                    )}
                    {/* Center junction hub */}
                    <circle
                      cx="30"
                      cy="30"
                      r={tile.booster ? 10 : 7}
                      fill={tile.booster ? (powered ? '#E0A43E' : '#422B0D') : powered ? '#0EA5E9' : '#1E293B'}
                      stroke={tile.booster ? '#FDE68A' : powered ? '#BAE6FD' : '#64748B'}
                      strokeWidth="2"
                    />
                    {tile.booster && (
                      <text x="30" y="33" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="bold" fontFamily="monospace">
                        ⚡
                      </text>
                    )}
                    {isIntake && (
                      <polygon points="1,24 9,30 1,36" fill="#4EBA87" />
                    )}
                    {isRelay && (
                      <polygon points="51,24 59,30 51,36" fill={power.poweredOutput ? '#4EBA87' : '#E0A43E'} />
                    )}
                  </svg>
                </button>
              );
            })
          )}
        </div>
        <p className="text-[11px] text-center text-[#94A3B8]">
          Tap any conduit tile to rotate 90° clockwise. Route cyan power from the green Intake arrow to the gold Relay arrow (lit ⚡ Boosters add bonus mastery!).
        </p>
      </div>
    </div>
  );
};

// ============================================================================
// 23. HOLO-TRACKER BOUNTY TRIANGULATION (5x5 Sensor Radar + Capture)
// ============================================================================
export const BountyTrackingGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [st, setSt] = useState(() => createBountyTrackingState());
  const [mode, setMode] = useState<'probe' | 'capture'>('probe');
  const doneRef = useRef(false);

  const handleCellClick = (x: number, y: number) => {
    if (doneRef.current || st.finished) return;
    if (mode === 'probe') {
      if (st.probesRemaining <= 0) {
        setMode('capture');
        playDatapadTone('hazard');
        return;
      }
      const next = scanBountySectorCell(st, x, y);
      setSt(next);
      const reading = next.scans[next.scans.length - 1];
      playDatapadTone(reading?.signalLabel === 'LOCKED' ? 'promote' : 'tap');
      if (reading?.signalLabel === 'LOCKED' || next.probesRemaining === 0) {
        setMode('capture');
      }
    } else {
      const next = executeBountyCapture(st, x, y);
      setSt(next);
      if (next.finished && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone(next.won ? 'victory' : 'alert');
        const score = scoreBountyTracking(next.probesRemaining, next.attemptsRemaining, next.won);
        window.setTimeout(() => onFinish(next.won, score), 780);
      } else {
        playDatapadTone('hazard');
      }
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'm' || e.key === ' ') {
        e.preventDefault();
        setMode((prev) => (prev === 'probe' ? 'capture' : 'probe'));
        playDatapadTone('nav');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const scanMap = new Map(st.scans.map((s) => [`${s.x},${s.y}`, s]));

  return (
    <div className="space-y-3" data-testid="bounty-tracking-game">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#38BDF8]">PROBES LEFT: {st.probesRemaining}/5</span>
        <span className="text-[#E0A43E]">BREACH ATTEMPTS: {st.attemptsRemaining}/2</span>
        <span className={mode === 'capture' ? 'text-[#4EBA87] font-bold' : 'text-[#94A3B8]'}>
          MODE: {mode === 'probe' ? 'SENSOR PROBE' : 'CAPTURE INTERCEPT'}
        </span>
      </div>

      <div className="relative rounded-2xl border border-[#253A4E] bg-[#07111A] p-3.5 space-y-3 overflow-hidden">
        {/* Decorative Holo Radar Sweep Backdrop */}
        <svg viewBox="0 0 320 180" className="pointer-events-none absolute inset-0 w-full h-full opacity-20">
          <circle cx="160" cy="90" r="34" fill="none" stroke="#38BDF8" strokeWidth="1" />
          <circle cx="160" cy="90" r="68" fill="none" stroke="#38BDF8" strokeWidth="1" strokeDasharray="6 4" />
          <circle cx="160" cy="90" r="102" fill="none" stroke="#38BDF8" strokeWidth="1" />
          <line x1="160" y1="0" x2="160" y2="180" stroke="#38BDF8" strokeWidth="1" />
          <line x1="0" y1="90" x2="320" y2="90" stroke="#38BDF8" strokeWidth="1" />
        </svg>

        <div className="relative grid grid-cols-5 gap-1.5 max-w-[340px] mx-auto">
          {Array.from({ length: st.gridHeight }, (_, y) =>
            Array.from({ length: st.gridWidth }, (_, x) => {
              const reading = scanMap.get(`${x},${y}`);
              const isTargetReveal = st.finished && x === st.targetX && y === st.targetY;
              const style = isTargetReveal
                ? 'border-[#4EBA87] bg-[#133528] text-[#7BE3B5]'
                : reading?.signalLabel === 'LOCKED'
                  ? 'border-[#4EBA87] bg-[#123326] text-[#7BE3B5]'
                  : reading?.signalLabel === 'HOT'
                    ? 'border-[#F07171] bg-[#2D161A] text-[#FCA5A5]'
                    : reading?.signalLabel === 'WARM'
                      ? 'border-[#E0A43E] bg-[#291E10] text-[#F4D18C]'
                      : reading?.signalLabel === 'COLD'
                        ? 'border-[#38BDF8]/60 bg-[#0D2131] text-[#7DD3FC]'
                        : mode === 'capture'
                          ? 'border-[#2E483E] bg-[#0B1916] text-[#94A3B8] hover:border-[#4EBA87]'
                          : 'border-[#223446] bg-[#0B1520] text-[#64748B] hover:border-[#38BDF8]';

              return (
                <button
                  key={`${x}_${y}`}
                  type="button"
                  disabled={st.finished}
                  onClick={() => handleCellClick(x, y)}
                  className={`h-13 rounded-lg border font-mono-tabular flex flex-col items-center justify-center leading-tight transition-all active:scale-95 ${style}`}
                >
                  {isTargetReveal ? (
                    <>
                      <span className="text-[10px] font-bold">TARGET</span>
                      <span className="text-[9px]">FOUND</span>
                    </>
                  ) : reading ? (
                    <>
                      <span className="text-[10px] font-bold">{reading.bearingHint}</span>
                      <span className="text-[9px] opacity-90">{reading.distance} pc</span>
                    </>
                  ) : (
                    <span className="text-[10px]">
                      {x + 1},{y + 1}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <p className="relative text-xs text-center text-[#CBD5E1] font-medium">{st.lastNote}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished || st.probesRemaining <= 0}
          onClick={() => {
            setMode('probe');
            playDatapadTone('nav');
          }}
          className={`min-h-[44px] rounded-xl border text-xs font-bold transition-all disabled:opacity-35 ${
            mode === 'probe'
              ? 'border-[#38BDF8] bg-[#102638] text-[#7DD3FC]'
              : 'border-[#253142] bg-[#131D28] text-[#94A3B8]'
          }`}
        >
          Probe Mode ({st.probesRemaining} left) [M]
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => {
            setMode('capture');
            playDatapadTone('confirm');
          }}
          className={`min-h-[44px] rounded-xl text-xs font-bold transition-all disabled:opacity-35 ${
            mode === 'capture'
              ? 'bg-[#4EBA87] text-[#07140E] shadow-[0_0_16px_rgba(78,186,135,0.35)]'
              : 'border border-[#253142] bg-[#131D28] text-white hover:border-[#4EBA87]'
          }`}
        >
          Capture Mode ({st.attemptsRemaining} tries) [M]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 24. DEFLECTOR SHIELD FREQUENCY DEFENSE (4-Arc Cruiser Harmonics)
// ============================================================================
const QUAD_KEYS: Array<{ id: ShieldQuadrant; label: string; key: string }> = [
  { id: 'FORE', label: 'FORE', key: 'W' },
  { id: 'PORT', label: 'PORT', key: 'A' },
  { id: 'STARBOARD', label: 'STARBOARD', key: 'D' },
  { id: 'AFT', label: 'AFT', key: 'S' },
];

const HARM_KEYS: Array<{ id: ShieldHarmonic; label: string; color: string; key: string }> = [
  { id: 'ALPHA', label: 'ALPHA', color: '#38BDF8', key: '1' },
  { id: 'BETA', label: 'BETA', color: '#E0A43E', key: '2' },
  { id: 'GAMMA', label: 'GAMMA', color: '#C084FC', key: '3' },
];

export const ShieldFrequencyDefenseGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
}> = ({ onFinish }) => {
  const [st, setSt] = useState(() => createShieldDefenseState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);

  const setQuad = (quad: ShieldQuadrant) => {
    if (doneRef.current || stRef.current.finished) return;
    setSt((prev) => ({ ...prev, activeQuadrant: quad }));
    playDatapadTone('nav');
  };

  const setHarm = (harm: ShieldHarmonic) => {
    if (doneRef.current || stRef.current.finished) return;
    setSt((prev) => ({ ...prev, activeHarmonic: harm }));
    playDatapadTone('tap');
  };

  const commitDeflect = (useSurge: boolean) => {
    if (doneRef.current || stRef.current.finished) return;
    const next = resolveShieldWave(stRef.current, useSurge);
    const matchedBoth =
      useSurge ||
      (stRef.current.activeQuadrant === stRef.current.incoming.quadrant &&
        stRef.current.activeHarmonic === stRef.current.incoming.harmonic);
    playDatapadTone(useSurge ? 'force' : matchedBoth ? 'confirm' : 'hit');
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreShieldDefense(next)), 650);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') setQuad('FORE');
      else if (k === 'a' || e.key === 'ArrowLeft') setQuad('PORT');
      else if (k === 'd' || e.key === 'ArrowRight') setQuad('STARBOARD');
      else if (k === 's' || e.key === 'ArrowDown') setQuad('AFT');
      else if (k === '1') setHarm('ALPHA');
      else if (k === '2') setHarm('BETA');
      else if (k === '3') setHarm('GAMMA');
      else if (k === 'q') commitDeflect(true);
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        commitDeflect(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeHarmCol =
    HARM_KEYS.find((h) => h.id === st.activeHarmonic)?.color ?? '#38BDF8';
  const incomingHarmCol =
    HARM_KEYS.find((h) => h.id === st.incoming.harmonic)?.color ?? '#F07171';

  const arcPath: Record<ShieldQuadrant, string> = {
    FORE: 'M 142 36 A 64 64 0 0 1 218 36',
    STARBOARD: 'M 226 44 A 64 64 0 0 1 226 116',
    AFT: 'M 218 124 A 64 64 0 0 1 142 124',
    PORT: 'M 134 116 A 64 64 0 0 1 134 44',
  };

  const incomingCoords: Record<ShieldQuadrant, [number, number, number, number]> = {
    FORE: [180, 4, 180, 32],
    STARBOARD: [298, 80, 232, 80],
    AFT: [180, 156, 180, 128],
    PORT: [62, 80, 128, 80],
  };
  const [ix1, iy1, ix2, iy2] = incomingCoords[st.incoming.quadrant];

  return (
    <div className="space-y-3" data-testid="shield-defense-game">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          SALVO {st.wave}/{st.maxWaves} · BLOCKED: {st.blockedCount}
        </span>
        <span className={st.hull <= 40 ? 'text-[#F07171] font-bold' : 'text-[#38BDF8]'}>
          CRUISER HULL: {st.hull}%
        </span>
        <span className="text-[#E0A43E]">SURGE CAPACITORS: {st.capacitors}/2</span>
      </div>

      <div className="rounded-2xl border border-[#253549] bg-[#060D17] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
          <span className="text-[#F4A6A6] font-bold">
            INCOMING: {st.incoming.ordnanceName} ({st.incoming.quadrant} · {st.incoming.harmonic})
          </span>
          <span className="text-[#7DD3FC]">
            SHIELD: {st.activeQuadrant} · {st.activeHarmonic}
          </span>
        </div>

        <svg viewBox="0 0 360 160" className="w-full h-36">
          <defs>
            <radialGradient id="cruiserBg" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="rgba(56,189,248,0.16)" />
              <stop offset="100%" stopColor="rgba(6,13,23,0)" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="360" height="160" fill="url(#cruiserBg)" />

          {/* 4 Deflector Shield Arcs */}
          {(['FORE', 'STARBOARD', 'AFT', 'PORT'] as ShieldQuadrant[]).map((q) => {
            const active = st.activeQuadrant === q;
            return (
              <path
                key={q}
                d={arcPath[q]}
                fill="none"
                stroke={active ? activeHarmCol : '#1E2D3D'}
                strokeWidth={active ? '8' : '4'}
                strokeLinecap="round"
                onClick={() => setQuad(q)}
                className="cursor-pointer transition-all"
              />
            );
          })}

          {/* Incoming Ordnance Vector */}
          <line
            x1={ix1}
            y1={iy1}
            x2={ix2}
            y2={iy2}
            stroke={incomingHarmCol}
            strokeWidth="4"
            strokeDasharray="6 3"
          />
          <circle cx={ix2} cy={iy2} r="6" fill={incomingHarmCol} />

          {/* Top-Down Capital Cruiser Silhouette */}
          <polygon
            points="180,44 206,104 194,116 166,116 154,104"
            fill="#1E293B"
            stroke="#94A3B8"
            strokeWidth="1.8"
          />
          <polygon points="180,54 191,98 169,98" fill="#334155" />
          <rect x="174" y="88" width="12" height="16" rx="2" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
          {/* Twin engine glows */}
          <circle cx="171" cy="116" r="3.2" fill="#38BDF8" />
          <circle cx="189" cy="116" r="3.2" fill="#38BDF8" />
        </svg>

        <p className="text-xs text-center text-[#CBD5E1]">{st.lastOutcome}</p>
      </div>

      {/* Quadrant & Harmonic Controls */}
      <div className="grid grid-cols-4 gap-1.5">
        {QUAD_KEYS.map((q) => (
          <button
            key={q.id}
            type="button"
            disabled={st.finished}
            onClick={() => setQuad(q.id)}
            className={`min-h-[40px] rounded-xl border font-mono-tabular text-[11px] font-bold ${
              st.activeQuadrant === q.id
                ? 'border-[#38BDF8] bg-[#102638] text-white'
                : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
            }`}
          >
            [{q.key}] {q.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {HARM_KEYS.map((h) => (
          <button
            key={h.id}
            type="button"
            disabled={st.finished}
            onClick={() => setHarm(h.id)}
            className={`min-h-[40px] rounded-xl border font-mono-tabular text-[11px] font-bold ${
              st.activeHarmonic === h.id
                ? 'border-[#E0A43E] bg-[#251D10] text-white'
                : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
            }`}
          >
            [{h.key}] {h.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished || st.capacitors <= 0}
          onClick={() => commitDeflect(true)}
          className="min-h-[44px] rounded-xl border border-[#C084FC]/60 bg-[#231433] text-xs font-bold text-[#E9D5FF] hover:border-[#C084FC] disabled:opacity-35"
        >
          [Q] Overcharge Surge ({st.capacitors})
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => commitDeflect(false)}
          className="min-h-[44px] rounded-xl bg-[#4EBA87] text-xs font-bold text-[#07140E] hover:bg-[#5FD09B] disabled:opacity-35"
        >
          [Space] Brace &amp; Deflect Salvo
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 25. HOLOCRON KYBER LATTICE ALCHEMY (3x3 Force Equilibrium Matrix)
// ============================================================================
export const HolocronAlchemyGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [st, setSt] = useState(() => createHolocronAlchemyState());
  const [mode, setMode] = useState<'cross' | 'single'>('cross');
  const doneRef = useRef(false);

  const litCount = st.grid.flat().filter(Boolean).length;

  const pulseNode = (r: number, c: number) => {
    if (doneRef.current || st.finished) return;
    playDatapadTone(mode === 'cross' ? 'force' : 'promote');
    const next = stepHolocronAlchemy(st, r, c, mode);
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreHolocronAlchemy(next)), 580);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      if (e.key === ' ' || e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setMode((prev) => (prev === 'cross' ? 'single' : 'cross'));
        playDatapadTone('nav');
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        pulseNode(Math.floor(idx / 3), idx % 3);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3" data-testid="holocron-alchemy-game">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#38BDF8]">LATTICE HARMONY: {litCount}/9 CRYSTALS</span>
        <span className={st.stability <= 35 ? 'text-[#F07171] font-bold' : 'text-[#4EBA87]'}>
          STABILITY: {st.stability}%
        </span>
        <span className="text-[#E0A43E]">PULSES: {st.moves}</span>
      </div>

      <div className="relative rounded-2xl border border-[#24394E] bg-[#070E18] p-4 space-y-3 overflow-hidden">
        {/* Sacred geometric holocron backdrop */}
        <svg viewBox="0 0 260 200" className="pointer-events-none absolute inset-0 w-full h-full opacity-20">
          <polygon points="130,10 238,100 130,190 22,100" fill="none" stroke="#38BDF8" strokeWidth="1.2" />
          <circle cx="130" cy="100" r="64" fill="none" stroke="#E0A43E" strokeWidth="1" strokeDasharray="5 4" />
        </svg>

        <div className="relative grid grid-cols-3 gap-2.5 max-w-[264px] mx-auto">
          {st.grid.map((row, r) =>
            row.map((lit, c) => {
              const num = r * 3 + c + 1;
              return (
                <button
                  key={`${r}_${c}`}
                  type="button"
                  disabled={st.finished}
                  onClick={() => pulseNode(r, c)}
                  aria-label={`Channel Kyber node ${num}`}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center transition-all active:scale-95 ${
                    lit
                      ? 'border-[#38BDF8] bg-[#0E2B42] shadow-[0_0_18px_rgba(56,189,248,0.4)]'
                      : 'border-[#3B2632] bg-[#160F17] hover:border-[#E0A43E]/70'
                  }`}
                >
                  <svg viewBox="0 0 48 48" className="w-11 h-11">
                    <polygon
                      points="24,4 40,24 24,44 8,24"
                      fill={lit ? '#38BDF8' : '#2E1E2B'}
                      stroke={lit ? '#E0F2FE' : '#8B5CF6'}
                      strokeWidth="2"
                    />
                    <polygon
                      points="24,11 32,24 24,37 16,24"
                      fill={lit ? '#BAE6FD' : '#4C1D95'}
                      opacity="0.85"
                    />
                    <text
                      x="24"
                      y="27"
                      textAnchor="middle"
                      fill={lit ? '#07131D' : '#CBD5E1'}
                      fontSize="9.5"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {num}
                    </text>
                  </svg>
                </button>
              );
            })
          )}
        </div>

        <p className="relative text-xs text-center text-[#CBD5E1] font-medium">{st.lastNote}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished}
          onClick={() => {
            setMode('cross');
            playDatapadTone('nav');
          }}
          className={`min-h-[44px] rounded-xl border text-xs font-bold ${
            mode === 'cross'
              ? 'border-[#38BDF8] bg-[#10273A] text-[#7DD3FC]'
              : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
          }`}
        >
          Cross Pulse (-5% Stability) [Space]
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => {
            setMode('single');
            playDatapadTone('nav');
          }}
          className={`min-h-[44px] rounded-xl border text-xs font-bold ${
            mode === 'single'
              ? 'border-[#E0A43E] bg-[#261D10] text-[#F4D18C]'
              : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
          }`}
        >
          Precision Single Node (-14%) [Space]
        </button>
      </div>
    </div>
  );
};
