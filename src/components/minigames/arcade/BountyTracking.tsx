import type { MinigameScenario } from '../../../engine/minigameScenarios';
import { RunMeter } from '../RunMeter';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  createBountyTrackingState,
  executeBountyCapture,
  scanBountySectorCell,
  scoreBountyTracking,
} from '../../../engine/minigameLogic';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import { pointToSectorGrid } from '../../../engine/combatInteractive';
import { drawHoloScanlinesAndBrackets } from '../shared';

// ============================================================================
// 23. HOLO-TRACKER BOUNTY TRIANGULATION (60fps Holo-Radar Canvas + Capture)
// ============================================================================
export const BountyTrackingGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const eraLore = lore ?? getEraCombatLore();
  const search = scenario?.kind === 'radar_search';
  const subject = scenario?.subject ?? 'signal beacon';
  const searchNote = (next: ReturnType<typeof createBountyTrackingState>) => {
    if (!search) return next.lastNote;
    if (next.finished) return next.won
      ? `Location of ${subject} confirmed at sector (${next.targetX + 1},${next.targetY + 1}).`
      : `Confirmation window closed. The signal originated at (${next.targetX + 1},${next.targetY + 1}).`;
    if (!next.scans.length && next.attemptsRemaining === 2)
      return `Use the sensor probes to triangulate ${subject}, then select Confirm Mode to verify the sector.`;
    if (next.lastNote.startsWith('Intercept at')) return next.lastNote
      .replace('Intercept at', 'Confirmation at').replace('1 final breach left!', 'One confirmation attempt remains.');
    const reading = next.scans[next.scans.length - 1];
    return reading?.signalLabel === 'LOCKED'
      ? `Probe (${reading.x + 1},${reading.y + 1}) found the exact origin. Select Confirm Mode and verify this sector.`
      : next.lastNote;
  };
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
            ctx.fillText(search ? 'SIGNAL' : 'TARGET', rx + rw / 2, ry + rh / 2 + 3);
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
    <div className="space-y-3" data-testid="bounty-tracking-game" data-scenario={search ? scenario.kind : "default"}>
      <RunMeter label="Probes" value={st.probesRemaining} max={5}
        cue={mode === 'capture' ? (search ? 'Tap to confirm' : 'Tap to capture') : st.probesRemaining ? 'Tap to scan' : (search ? 'Switch to confirm' : 'Switch to capture')} alert={mode === 'capture'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#E0A43E] font-bold uppercase">
          {search ? scenario.label : 'Bounty Puck'} · {eraLore.eraLabel}
        </span>
        <span className="text-[#7DD3FC] uppercase">{search ? `Locate: ${subject}` : `Lead: ${eraLore.syndicateRivals[2]}`}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#38BDF8]">PROBES: {st.probesRemaining}/5</span>
        <span className="text-[#E0A43E]">{search ? 'CONFIRMATIONS' : 'BREACH'}: {st.attemptsRemaining}/2</span>
        <div className="flex items-center gap-2">
          <span className={mode === 'capture' ? 'text-[#4EBA87] font-bold' : 'text-[#94A3B8]'}>
            {mode === 'probe' ? 'SENSOR PROBE' : search ? 'VERIFY SIGNAL' : 'STUN CAPTURE'}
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
        <p className="text-xs text-center text-[#CBD5E1] font-medium px-1">{searchNote(st)}</p>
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
          {search ? 'Confirm Mode' : 'Capture Mode'} ({st.attemptsRemaining} tries) [M]
        </button>
      </div>
    </div>
  );
};
