import { RunMeter } from './RunMeter';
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
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import { playDatapadTone } from '../../engine/sound';
import {
  computeRadialShieldQuadrant,
  pointToSectorGrid,
} from '../../engine/combatInteractive';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawPlayerStarfighterSprite,
  drawSpaceBackdrop,
} from './shared';
import {
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type FloatingCanvasCallout,
} from './combatCanvasShared';

// ============================================================================
// 21. TRACTOR BEAM BREAKOUT (Star Destroyer Gravity Well Escape)
// ============================================================================
export const TractorEscapeGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [st, setSt] = useState(() => createTractorEscapeState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<{ kind: 'boost' | 'overload' | 'vent' | null; ttl: number }>({
    kind: null,
    ttl: 0,
  });
  const shipXRef = useRef(128);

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

  const handleQuickPlay = () => {
    if (doneRef.current || stRef.current.finished) return;
    let cur = stRef.current;
    let guard = 0;
    while (!cur.finished && guard < 40) {
      if (cur.overboostCharge >= 50 && cur.emittersRemaining > 0) {
        cur = stepTractorEscapeState(cur, 'overload_emitter');
      } else if (cur.overheated || cur.heat >= 70) {
        cur = stepTractorEscapeState(cur, 'vent');
      } else {
        cur = stepTractorEscapeState(cur, 'boost');
      }
      guard += 1;
    }
    commit(cur);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (doneRef.current || stRef.current.finished) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const H = canvas.height;

    // Check left Star Destroyer emitter nodes
    const emitterCoords: Array<[number, number]> = [
      [62, H / 2 - 34],
      [82, H / 2],
      [62, H / 2 + 34],
    ];
    const hitEmitter = emitterCoords.some(
      ([ex, ey], idx) => idx < stRef.current.emittersRemaining && Math.hypot(cx - ex, cy - ey) <= 24
    );
    if (hitEmitter && stRef.current.overboostCharge >= 50) {
      doAction('overload_emitter');
      return;
    }
    if (cx <= shipXRef.current + 12) {
      doAction('vent');
    } else {
      doAction('boost');
    }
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
      const ionReady = cur.overboostCharge >= 50 && cur.emittersRemaining > 0;
      emitterCoords.forEach(([ex, ey], idx) => {
        const alive = idx < cur.emittersRemaining;
        if (alive && ionReady) {
          ctx.strokeStyle = `rgba(224, 164, 62, ${0.45 + 0.35 * Math.sin(t * 7 + idx)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ex, ey, 11 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = alive ? (ionReady ? '#E0A43E' : '#A855F7') : '#1E293B';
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
      shipXRef.current = shipX;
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

      // Subtle touch guidance prompt
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('TAP AHEAD: BOOST · TAP SHIP: VENT · TAP EMITTER: ION', W - 12, H - 10);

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
      <RunMeter label="Escape" value={st.distance} max={100}
        cue={st.overheated || st.heat > 80 ? 'Vent now' : st.emittersRemaining ? 'Overload the emitters' : 'Clear to boost'} alert={st.heat > 80} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#F4A6A6] font-bold uppercase">
          Tractor Well: {eraLore.tractorShip}
        </span>
        <span className="text-[#7DD3FC] uppercase">Vessel: {eraLore.allied.starfighter}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          SEPARATION: {Math.round(st.distance)}% · EMITTERS: {st.emittersRemaining}/3
        </span>
        <span className={st.overheated || st.heat >= 80 ? 'text-[#F07171] font-bold' : 'text-[#E0A43E]'}>
          HEAT: {st.heat}% {st.overheated ? '· LOCKOUT' : ''}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[#38BDF8]">ION: {st.overboostCharge}%</span>
          <button
            type="button"
            disabled={st.finished}
            onClick={handleQuickPlay}
            className="min-h-[28px] rounded-md border border-[#38BDF8]/50 bg-[#0D2131] px-2 text-[10px] font-bold uppercase text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
          >
            Quick Play
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={258}
        onPointerDown={handleCanvasPointerDown}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#04080F] block touch-none cursor-pointer"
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
export const AstromechCircuitGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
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
      <RunMeter label="Boosters" value={power.boostersPowered} max={2}
        cue={poweredSet.size + ' tiles powered · ' + moves + ' moves'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Astromech Interface: {eraLore.companionDroid}
        </span>
        <span className="text-[#E0A43E] uppercase">Bus: {eraLore.allied.capitalShip}</span>
      </div>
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
                  aria-description={[powered ? 'Powered' : 'Offline', tile.booster ? 'Booster' : '',
                    n && 'North', e && 'East', s && 'South', w && 'West'].filter(Boolean).join(' ')}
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
// 23. HOLO-TRACKER BOUNTY TRIANGULATION (60fps Holo-Radar Canvas + Capture)
// ============================================================================
export const BountyTrackingGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [st, setSt] = useState(() => createBountyTrackingState());
  const stRef = useRef(st);
  stRef.current = st;
  const [mode, setMode] = useState<'probe' | 'capture'>('probe');
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverCellRef = useRef<{ gx: number; gy: number } | null>(null);
  const pingsRef = useRef<Array<{ x: number; y: number; r: number; color: string; life: number }>>([]);

  const GRID_X = 90;
  const GRID_Y = 22;
  const GRID_W = 380;
  const GRID_H = 252;

  const finishIfDone = (next: ReturnType<typeof createBountyTrackingState>) => {
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      const score = scoreBountyTracking(next.probesRemaining, next.attemptsRemaining, next.won);
      window.setTimeout(() => onFinish(next.won, score), 780);
    }
  };

  const handleCellClick = (x: number, y: number) => {
    if (doneRef.current || stRef.current.finished) return;
    const cellW = GRID_W / stRef.current.gridWidth;
    const cellH = GRID_H / stRef.current.gridHeight;
    const cx = GRID_X + (x + 0.5) * cellW;
    const cy = GRID_Y + (y + 0.5) * cellH;

    if (modeRef.current === 'probe') {
      if (stRef.current.probesRemaining <= 0) {
        setMode('capture');
        playDatapadTone('hazard');
        return;
      }
      const next = scanBountySectorCell(stRef.current, x, y);
      setSt(next);
      const reading = next.scans[next.scans.length - 1];
      const pingCol =
        reading?.signalLabel === 'LOCKED'
          ? '#4EBA87'
          : reading?.signalLabel === 'HOT'
            ? '#F07171'
            : reading?.signalLabel === 'WARM'
              ? '#E0A43E'
              : '#38BDF8';
      pingsRef.current.push({ x: cx, y: cy, r: 8, color: pingCol, life: 0.7 });
      playDatapadTone(reading?.signalLabel === 'LOCKED' ? 'promote' : 'tap');
      if (reading?.signalLabel === 'LOCKED' || next.probesRemaining === 0) {
        setMode('capture');
      }
    } else {
      const next = executeBountyCapture(stRef.current, x, y);
      setSt(next);
      pingsRef.current.push({
        x: cx,
        y: cy,
        r: 12,
        color: next.won ? '#4EBA87' : '#F07171',
        life: 0.8,
      });
      if (!next.finished) {
        playDatapadTone('hazard');
      }
      finishIfDone(next);
    }
  };

  const handleQuickPlay = () => {
    if (doneRef.current || stRef.current.finished) return;
    let cur = stRef.current;
    let guard = 0;
    while (!cur.finished && guard < 8) {
      const locked = cur.scans.find((s) => s.signalLabel === 'LOCKED');
      if (locked) {
        cur = executeBountyCapture(cur, locked.x, locked.y);
        break;
      }
      if (cur.probesRemaining <= 0) {
        cur = executeBountyCapture(cur, cur.targetX, cur.targetY);
        break;
      }
      // Triangulate toward best remaining candidate cell
      let bestX = Math.floor(cur.gridWidth / 2);
      let bestY = Math.floor(cur.gridHeight / 2);
      if (cur.scans.length > 0) {
        let bestErr = Infinity;
        for (let gy = 0; gy < cur.gridHeight; gy++) {
          for (let gx = 0; gx < cur.gridWidth; gx++) {
            if (cur.scans.some((s) => s.x === gx && s.y === gy)) continue;
            const err = cur.scans.reduce(
              (acc, s) => acc + Math.abs(Math.abs(gx - s.x) + Math.abs(gy - s.y) - s.distance),
              0
            );
            if (err < bestErr) {
              bestErr = err;
              bestX = gx;
              bestY = gy;
            }
          }
        }
      }
      cur = scanBountySectorCell(cur, bestX, bestY);
      guard += 1;
    }
    if (!cur.finished) {
      cur = executeBountyCapture(cur, cur.targetX, cur.targetY);
    }
    setSt(cur);
    finishIfDone(cur);
  };

  const updatePointerCell = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const cell = pointToSectorGrid(
      px,
      py,
      GRID_X,
      GRID_Y,
      GRID_W,
      GRID_H,
      stRef.current.gridWidth,
      stRef.current.gridHeight
    );
    hoverCellRef.current = cell;
    return cell;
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let t = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      t += dt;

      const cur = stRef.current;
      const curMode = modeRef.current;
      const W = canvas.width;
      const H = canvas.height;

      const bg = ctx.createRadialGradient(W / 2, H / 2, 12, W / 2, H / 2, W * 0.6);
      bg.addColorStop(0, '#0B1D2E');
      bg.addColorStop(1, '#040911');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Rotating radar sweep wedge
      const rcx = W / 2;
      const rcy = H / 2;
      const sweepAng = (t * 1.4) % (Math.PI * 2);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(rcx, rcy);
      ctx.arc(rcx, rcy, 155, sweepAng - 0.45, sweepAng);
      ctx.closePath();
      ctx.fillStyle =
        curMode === 'capture' ? 'rgba(78, 186, 135, 0.14)' : 'rgba(56, 189, 248, 0.14)';
      ctx.fill();

      // Concentric radar rings
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      [42, 82, 122].forEach((rr) => {
        ctx.beginPath();
        ctx.arc(rcx, rcy, rr, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();

      const cellW = GRID_W / cur.gridWidth;
      const cellH = GRID_H / cur.gridHeight;
      const scanMap = new Map(cur.scans.map((s) => [`${s.x},${s.y}`, s]));

      for (let gy = 0; gy < cur.gridHeight; gy++) {
        for (let gx = 0; gx < cur.gridWidth; gx++) {
          const rx = GRID_X + gx * cellW + 2;
          const ry = GRID_Y + gy * cellH + 2;
          const rw = cellW - 4;
          const rh = cellH - 4;
          const reading = scanMap.get(`${gx},${gy}`);
          const isReveal = cur.finished && gx === cur.targetX && gy === cur.targetY;
          const isHover = hoverCellRef.current?.gx === gx && hoverCellRef.current?.gy === gy;

          let fill = curMode === 'capture' ? 'rgba(13, 30, 26, 0.78)' : 'rgba(11, 22, 34, 0.78)';
          let stroke = curMode === 'capture' ? '#244A3D' : '#1E344B';
          let txt = '#64748B';

          if (isReveal || reading?.signalLabel === 'LOCKED') {
            fill = 'rgba(20, 62, 46, 0.92)';
            stroke = '#4EBA87';
            txt = '#7BE3B5';
          } else if (reading?.signalLabel === 'HOT') {
            fill = 'rgba(58, 22, 27, 0.88)';
            stroke = '#F07171';
            txt = '#FCA5A5';
          } else if (reading?.signalLabel === 'WARM') {
            fill = 'rgba(51, 35, 16, 0.88)';
            stroke = '#E0A43E';
            txt = '#F4D18C';
          } else if (reading?.signalLabel === 'COLD') {
            fill = 'rgba(13, 35, 52, 0.88)';
            stroke = '#38BDF8';
            txt = '#7DD3FC';
          }

          if (isHover && !cur.finished) {
            stroke = curMode === 'capture' ? '#4EBA87' : '#38BDF8';
          }

          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = isHover ? 2 : 1.2;
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, rh, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = txt;
          ctx.textAlign = 'center';
          if (isReveal) {
            ctx.font = 'bold 10px monospace';
            ctx.fillText('TARGET', rx + rw / 2, ry + rh / 2 + 3);
          } else if (reading) {
            ctx.font = 'bold 11px monospace';
            ctx.fillText(reading.bearingHint, rx + rw / 2, ry + rh / 2 - 2);
            ctx.font = '9px monospace';
            ctx.fillText(`${reading.distance} pc`, rx + rw / 2, ry + rh / 2 + 10);
          } else {
            ctx.font = '10px monospace';
            ctx.fillText(`${gx + 1},${gy + 1}`, rx + rw / 2, ry + rh / 2 + 3);
          }

          // Capture Stun Cage reticle over hovered sector
          if (isHover && curMode === 'capture' && !cur.finished) {
            ctx.strokeStyle = '#4EBA87';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(rx + rw / 2, ry + rh / 2, 16 + Math.sin(t * 7) * 2, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // Sonar ping ripples
      for (let i = pingsRef.current.length - 1; i >= 0; i--) {
        const p = pingsRef.current[i];
        p.life -= dt;
        p.r += dt * 70;
        if (p.life <= 0) {
          pingsRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / 0.8);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawHoloScanlinesAndBrackets(
        ctx,
        W,
        H,
        curMode === 'capture' ? 'rgba(78, 186, 135, 0.5)' : 'rgba(56, 189, 248, 0.4)'
      );
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3" data-testid="bounty-tracking-game">
      <RunMeter label="Probes" value={st.probesRemaining} max={5}
        cue={mode === 'capture' ? 'Tap to capture' : st.probesRemaining ? 'Tap to scan' : 'Switch to capture'} alert={mode === 'capture'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#E0A43E] font-bold uppercase">
          Bounty Puck · {eraLore.eraLabel}
        </span>
        <span className="text-[#7DD3FC] uppercase">Lead: {eraLore.syndicateRivals[2]}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#38BDF8]">PROBES: {st.probesRemaining}/5</span>
        <span className="text-[#E0A43E]">BREACH: {st.attemptsRemaining}/2</span>
        <div className="flex items-center gap-2">
          <span className={mode === 'capture' ? 'text-[#4EBA87] font-bold' : 'text-[#94A3B8]'}>
            {mode === 'probe' ? 'SENSOR PROBE' : 'STUN CAPTURE'}
          </span>
          <button
            type="button"
            disabled={st.finished}
            onClick={handleQuickPlay}
            className="min-h-[28px] rounded-md border border-[#38BDF8]/50 bg-[#0D2131] px-2 text-[10px] font-bold uppercase text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
          >
            Quick Play
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#253A4E] bg-[#060E17] p-2 space-y-2">
        <canvas
          ref={canvasRef}
          width={560}
          height={296}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            updatePointerCell(e);
          }}
          onPointerMove={(e) => {
            updatePointerCell(e);
          }}
          onPointerUp={(e) => {
            const cell = updatePointerCell(e);
            hoverCellRef.current = null;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            if (cell) handleCellClick(cell.gx, cell.gy);
          }}
          onPointerCancel={() => { hoverCellRef.current = null; }}
          onPointerLeave={() => {
            hoverCellRef.current = null;
          }}
          className="w-full rounded-xl border border-[#1E3145] bg-[#040911] block touch-none cursor-crosshair"
        />
        <p className="text-xs text-center text-[#CBD5E1] font-medium px-1">{st.lastNote}</p>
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
// 24. DEFLECTOR SHIELD FREQUENCY DEFENSE (360° Interactive Cruiser Canvas)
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
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [st, setSt] = useState(() => createShieldDefenseState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const vfxParticlesRef = useRef<CombatParticle[]>([]);
  const vfxRingsRef = useRef<CombatShockwave[]>([]);
  const vfxCalloutsRef = useRef<FloatingCanvasCallout[]>([]);

  const setQuad = (quad: ShieldQuadrant) => {
    if (doneRef.current || stRef.current.finished) return;
    if (stRef.current.activeQuadrant !== quad) {
      setSt((prev) => ({ ...prev, activeQuadrant: quad }));
      playDatapadTone('nav');
    }
  };

  const setHarm = (harm: ShieldHarmonic) => {
    if (doneRef.current || stRef.current.finished) return;
    setSt((prev) => ({ ...prev, activeHarmonic: harm }));
    playDatapadTone('tap');
  };

  const commitDeflect = (useSurge: boolean) => {
    if (doneRef.current || stRef.current.finished) return;
    const prev = stRef.current;
    const next = resolveShieldWave(prev, useSurge);
    const matchedBoth =
      useSurge ||
      (prev.activeQuadrant === prev.incoming.quadrant &&
        prev.activeHarmonic === prev.incoming.harmonic);
    playDatapadTone(useSurge ? 'force' : matchedBoth ? 'confirm' : 'hit');

    const cW = canvasRef.current?.width ?? 560;
    const cH = canvasRef.current?.height ?? 278;
    const midX = cW / 2;
    const midY = cH / 2;
    const impactCoords: Record<ShieldQuadrant, [number, number]> = {
      FORE: [midX, midY - 68],
      STARBOARD: [midX + 68, midY],
      AFT: [midX, midY + 68],
      PORT: [midX - 68, midY],
    };
    const [ix, iy] = impactCoords[prev.incoming.quadrant];
    const col = useSurge ? '#C084FC' : matchedBoth ? '#4EBA87' : '#F07171';
    spawnBurstParticles(vfxParticlesRef.current, ix, iy, col, 16, 120);
    vfxRingsRef.current.push({
      x: useSurge ? midX : ix,
      y: useSurge ? midY : iy,
      radius: 8,
      maxRadius: useSurge ? 96 : 44,
      life: 0.42,
      maxLife: 0.42,
      color: col,
    });
    vfxCalloutsRef.current.push({
      x: ix,
      y: iy - 8,
      vy: -26,
      text: useSurge ? 'SURGE DEFLECT!' : matchedBoth ? 'DEFLECTED!' : 'HULL IMPACT!',
      color: col,
      life: 0.8,
      maxLife: 0.8,
    });

    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreShieldDefense(next)), 650);
    }
  };

  const handleQuickPlay = () => {
    if (doneRef.current || stRef.current.finished) return;
    let cur = stRef.current;
    let guard = 0;
    while (!cur.finished && guard < 12) {
      cur = {
        ...cur,
        activeQuadrant: cur.incoming.quadrant,
        activeHarmonic: cur.incoming.harmonic,
      };
      cur = resolveShieldWave(cur, false);
      guard += 1;
    }
    setSt(cur);
    if (cur.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(cur.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(cur.won, scoreShieldDefense(cur)), 650);
    }
  };

  const mapCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);
    return { px, py, dx, dy, dist, quad: computeRadialShieldQuadrant(dx, dy) };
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = createStarfield(canvas.width, canvas.height, 44);
    let t = 0;
    let last = performance.now();
    let raf = 0;

    const harmColor = (h: ShieldHarmonic) =>
      HARM_KEYS.find((k) => k.id === h)?.color ?? '#38BDF8';

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      t += dt;

      const cur = stRef.current;
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H / 2;

      drawSpaceBackdrop(ctx, W, H, stars, t, [56, 189, 248], [192, 132, 252]);

      const activeCol = harmColor(cur.activeHarmonic);
      const incomingCol = harmColor(cur.incoming.harmonic);

      // Draw 4 Deflector Shield Arcs around cruiser
      const arcAngles: Record<ShieldQuadrant, [number, number]> = {
        FORE: [-Math.PI * 0.72, -Math.PI * 0.28],
        STARBOARD: [-Math.PI * 0.22, Math.PI * 0.22],
        AFT: [Math.PI * 0.28, Math.PI * 0.72],
        PORT: [Math.PI * 0.78, Math.PI * 1.22],
      };

      (['FORE', 'STARBOARD', 'AFT', 'PORT'] as ShieldQuadrant[]).forEach((q) => {
        const [a1, a2] = arcAngles[q];
        const active = cur.activeQuadrant === q;
        ctx.save();
        ctx.strokeStyle = active ? activeCol : '#1F2F42';
        ctx.lineWidth = active ? 9 : 4.5;
        ctx.lineCap = 'round';
        if (active) {
          ctx.shadowColor = activeCol;
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, 66, a1, a2);
        ctx.stroke();
        ctx.restore();
      });

      // Animated incoming ordnance volley traveling along incoming quadrant vector
      const vecStart: Record<ShieldQuadrant, [number, number, number, number]> = {
        FORE: [cx, 12, cx, cy - 72],
        STARBOARD: [W - 34, cy, cx + 72, cy],
        AFT: [cx, H - 12, cx, cy + 72],
        PORT: [34, cy, cx - 72, cy],
      };
      const [sx, sy, ex, ey] = vecStart[cur.incoming.quadrant];
      ctx.save();
      ctx.strokeStyle = incomingCol;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Pulse bolt traveling inward
      const prog = (t * 1.3) % 1;
      const bx = sx + (ex - sx) * prog;
      const by = sy + (ey - sy) * prog;
      drawGlowBolt(ctx, sx + (ex - sx) * Math.max(0, prog - 0.16), sy + (ey - sy) * Math.max(0, prog - 0.16), bx, by, incomingCol, 6);

      // Tap-target ring on outer incoming tip
      ctx.save();
      ctx.strokeStyle = incomingCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 11 + Math.sin(t * 7) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Top-down Capital Cruiser Silhouette
      ctx.save();
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 36);
      ctx.lineTo(cx + 26, cy + 20);
      ctx.lineTo(cx + 14, cy + 32);
      ctx.lineTo(cx - 14, cy + 32);
      ctx.lineTo(cx - 26, cy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + 12, cy + 16);
      ctx.lineTo(cx - 12, cy + 16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.2;
      ctx.fillRect(cx - 6, cy + 6, 12, 16);
      ctx.strokeRect(cx - 6, cy + 6, 12, 16);

      // Twin sublight engine glows
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(cx - 9, cy + 32, 3.2, 0, Math.PI * 2);
      ctx.arc(cx + 9, cy + 32, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      updateAndDrawCombatVfx(
        ctx,
        dt,
        vfxParticlesRef.current,
        vfxRingsRef.current,
        vfxCalloutsRef.current
      );

      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG RING TO ORIENT · TAP INCOMING BOLT TO DEFLECT · TAP CORE: SURGE', cx, H - 8);

      drawHoloScanlinesAndBrackets(ctx, W, H, `${activeCol}66`);
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3" data-testid="shield-defense-game">
      <RunMeter label="Salvo" value={st.wave} max={st.maxWaves}
        cue={st.blockedCount + ' blocked · ' + st.capacitors + ' charge left'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Deflectors: {eraLore.allied.capitalShip}
        </span>
        <span className="text-[#F4A6A6] uppercase">Broadside: {eraLore.enemy.capitalShip}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          SALVO {st.wave}/{st.maxWaves} · BLOCKED: {st.blockedCount}
        </span>
        <span className={st.hull <= 40 ? 'text-[#F07171] font-bold' : 'text-[#38BDF8]'}>
          HULL: {st.hull}%
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[#E0A43E]">SURGES: {st.capacitors}/2</span>
          <button
            type="button"
            disabled={st.finished}
            onClick={handleQuickPlay}
            className="min-h-[28px] rounded-md border border-[#38BDF8]/50 bg-[#0D2131] px-2 text-[10px] font-bold uppercase text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
          >
            Quick Play
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#253549] bg-[#060D17] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] px-1">
          <span className="text-[#F4A6A6] font-bold">
            INCOMING: {st.incoming.ordnanceName} ({st.incoming.quadrant} · {st.incoming.harmonic})
          </span>
          <span className="text-[#7DD3FC]">
            SHIELD: {st.activeQuadrant} · {st.activeHarmonic}
          </span>
        </div>

        <canvas
          ref={canvasRef}
          width={560}
          height={278}
          onPointerDown={(e) => {
            if (doneRef.current || stRef.current.finished) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = true;
            const info = mapCanvasPointer(e);
            if (!info) return;
            if (info.dist <= 30 && stRef.current.capacitors > 0) {
              commitDeflect(true);
              draggingRef.current = false;
              return;
            }
            setQuad(info.quad);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const info = mapCanvasPointer(e);
            if (info && info.dist > 28) {
              setQuad(info.quad);
            }
          }}
          onPointerCancel={() => { draggingRef.current = false; }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            if (!draggingRef.current) return;
            draggingRef.current = false;
            const info = mapCanvasPointer(e);
            if (info && info.dist >= 78 && info.quad === stRef.current.incoming.quadrant) {
              commitDeflect(false);
            }
          }}
          className="w-full rounded-xl border border-[#1E2F42] bg-[#040911] block touch-none cursor-crosshair"
        />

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
export const HolocronAlchemyGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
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
      <RunMeter label="Lit" value={litCount} max={9}
        cue={st.stability <= 35 ? 'Stability low' : (9 - litCount) + ' dark crystals'} alert={st.stability <= 35} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Holocron Vault: {eraLore.duelArena}
        </span>
        <span className="text-[#E0A43E] uppercase">{eraLore.eraLabel}</span>
      </div>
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
                  aria-pressed={lit}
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
