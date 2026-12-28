import React from 'react';
import type { MinigameScenario } from '../../../engine/minigameScenarios';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import { BackdropCanvas } from '../BackdropCanvas';
import { paintBackdrop, paintCornerBevels, paintVignette } from '../canvasArt';
import { RunMeter } from '../RunMeter';

// ============================================================================
// 14. RELAY OVERRIDE — Canvas Security Hub & Durasteel Relay Grid (zero SVG)
// ============================================================================
export const SlicerOverrideGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const authorized = scenario?.kind === 'authorized_sequence';
  const eraLore = lore ?? getEraCombatLore();
  const NODES = authorized ? ['CHK-1', 'CHK-2', 'CHK-3', 'CHK-4', 'CHK-5', 'CHK-6'] : ['A7', 'C4', 'F9', 'X2', 'B5', 'E8'];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<1 | 2>(1);
  const [sequence, setSequence] = useState<number[]>(() =>
    Array.from({ length: 3 }, () => Math.floor(Math.random() * 6))
  );
  const [phase, setPhase] = useState<'showing' | 'input' | 'done'>('showing');
  const [litNode, setLitNode] = useState<number | null>(null);
  const [inputIdx, setInputIdx] = useState(0);
  const [peekAvailable, setPeekAvailable] = useState(true);

  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const W = c.width;
    const H = c.height;
    paintBackdrop(ctx, W, H, 'durasteel', { dim: 0.45 });
    const pts = [
      [W * 0.16, H * 0.25],
      [W * 0.5, H * 0.18],
      [W * 0.84, H * 0.25],
      [W * 0.16, H * 0.75],
      [W * 0.5, H * 0.82],
      [W * 0.84, H * 0.75],
    ];
    for (let i = 0; i < pts.length; i++) {
      const [px, py] = pts[i];
      const active = litNode === i;
      ctx.save();
      ctx.strokeStyle = active ? '#7dd3fc' : 'rgba(100,116,139,0.55)';
      ctx.lineWidth = active ? 4.5 : 2;
      if (active) {
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(W / 2, H / 2);
      ctx.stroke();

      ctx.fillStyle = active ? '#38bdf8' : '#1e293b';
      ctx.beginPath();
      ctx.arc(px, py, active ? 10 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = active ? '#082f49' : '#cbd5e1';
      ctx.font = '700 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), px, py + 0.5);
      ctx.restore();
    }
    const cg = ctx.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 28);
    cg.addColorStop(0, litNode !== null ? '#e0f2fe' : '#38bdf8');
    cg.addColorStop(0.5, litNode !== null ? '#0284c7' : '#0c4a6e');
    cg.addColorStop(1, '#09111d');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = litNode !== null ? '#bae6fd' : '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();
    paintVignette(ctx, W, H, 0.35);
    paintCornerBevels(ctx, W, H, 'rgba(56, 189, 248, 0.45)');
  }, [litNode]);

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
        timeouts.push(window.setTimeout(runStep, 180));
      }, 370);
      timeouts.push(off);
    };
    timeouts.push(window.setTimeout(runStep, 260));
    return () => timeouts.forEach((t) => window.clearTimeout(t));
  }, [phase, sequence]);

  const handleIcebreakerPeek = () => {
    if (phase !== 'input' || !peekAvailable) return;
    setPeekAvailable(false);
    setInputIdx(0);
    setPhase('showing');
    playDatapadTone('hyperspace');
  };

  const tapNode = (nodeIdx: number) => {
    if (phase !== 'input') return;
    setLitNode(nodeIdx);
    window.setTimeout(() => setLitNode(null), 160);
    if (nodeIdx === sequence[inputIdx]) {
      playDatapadTone('confirm');
      const next = inputIdx + 1;
      setInputIdx(next);
      if (next >= sequence.length) {
        if (stage === 1) {
          playDatapadTone('promote');
          setStage(2);
          setInputIdx(0);
          setSequence(Array.from({ length: 4 }, () => Math.floor(Math.random() * 6)));
          setPhase('showing');
        } else {
          setPhase('done');
          playDatapadTone('victory');
          window.setTimeout(() => onFinish(true, peekAvailable ? 98 : 90), 340);
        }
      }
    } else {
      setPhase('done');
      playDatapadTone('hazard');
      window.setTimeout(() => onFinish(false, (stage === 2 ? 48 : 0) + inputIdx * 12), 340);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'input') return;
      if (e.key >= '1' && e.key <= '6') tapNode(Number(e.key) - 1);
      else if (e.key.toLowerCase() === 'p') handleIcebreakerPeek();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3" data-testid="slicer-override-game">
      <RunMeter
        label={authorized ? "Validation" : "Trace"}
        value={inputIdx}
        max={sequence.length}
        cue={
          phase === 'showing'
            ? authorized ? 'Watch the test sequence' : 'Watch the order'
            : phase === 'input'
              ? 'Tap node ' + (inputIdx + 1) + ' in the sequence'
              : authorized ? 'Validation ended' : 'Trace ended'
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-sky-300 font-semibold">
          {authorized ? scenario.label : eraLore.codeAgency} · Stage {stage}/2
        </span>
        <span>{sequence.map((s, i) => (i < inputIdx ? NODES[s] : '••')).join(' - ')}</span>
      </div>
      {authorized && <p className="text-xs text-slate-300">Run the approved diagnostic sequence for {scenario.subject}. Observe the signal lamps, then repeat the checks in order.</p>}
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 p-3.5 space-y-3">
        <BackdropCanvas backdrop="durasteel" dim={0.62} moteCount={8} moteColor="rgba(56,189,248,0.4)" />
        <canvas
          ref={canvasRef}
          width={520}
          height={120}
          aria-hidden="true"
          className="relative w-full rounded-xl border border-slate-700/70 block"
        />
        <div className="relative grid grid-cols-3 gap-2.5">
          {NODES.map((code, idx) => {
            const active = litNode === idx;
            return (
              <button
                key={code}
                type="button"
                disabled={phase !== 'input'}
                onClick={() => tapNode(idx)}
                aria-label={authorized ? `Validate ${scenario.subject} check ${idx + 1}` : undefined}
                className={`min-h-[54px] rounded-xl border font-mono-tabular text-sm font-bold transition-transform active:scale-95 ${
                  active
                    ? 'border-sky-300 bg-sky-500/35 text-white shadow-[0_0_20px_rgba(56,189,248,0.5)]'
                    : 'border-slate-700 bg-slate-900/85 text-slate-200 hover:border-sky-400'
                }`}
              >
                [{idx + 1}] {code}
              </button>
            );
          })}
        </div>
        <div className="relative flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs text-slate-300">{authorized ? 'Use one approved test replay to verify the sequence.' : 'Replay the trace once with the Icebreaker spike.'}</span>
          <button
            type="button"
            disabled={phase !== 'input' || !peekAvailable}
            onClick={handleIcebreakerPeek}
            className="min-h-[44px] px-3.5 rounded-lg border border-amber-400/60 bg-amber-950/75 text-xs font-bold text-amber-200 disabled:opacity-40 shrink-0"
          >
            [P] {authorized ? 'Diagnostic Replay' : 'Icebreaker Replay'}
          </button>
        </div>
      </div>
    </div>
  );
};
