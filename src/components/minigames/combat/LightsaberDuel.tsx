import { RunMeter } from '../RunMeter';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { classifyQuickDuelSwipe } from '../../../engine/combatInteractive';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  prefersReducedMotion,
} from '../shared';
import {
  drawDuelistSprite,
  drawTempleDuelBackdrop,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type DuelAnimStance,
  type FloatingCanvasCallout,
} from '../combatCanvasShared';

// ============================================================================
// 8. LIGHTSABER DUEL ARENA (60fps Canvas Swipe Parry + Force Clash Break!)
// ============================================================================
const DUEL_ROUNDS = [
  {
    telegraph: 'Rival raises blade for a heavy Overhead Falling Avalanche! (Swipe UP)',
    correct: 'soresu',
    stance: 'high' as DuelAnimStance,
  },
  {
    telegraph: 'Rival coils into an impenetrable Center Guard Wall! (Swipe RIGHT)',
    correct: 'makashi',
    stance: 'guard' as DuelAnimStance,
  },
  {
    telegraph: 'Rival lunges with an aggressive Ataru Flank Feint! (Swipe DOWN-RIGHT)',
    correct: 'djemso',
    stance: 'lunge' as DuelAnimStance,
  },
] as const;

export const LightsaberDuelGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [playerHp, setPlayerHp] = useState(100);
  const [enemyHp, setEnemyHp] = useState(100);
  const [forceFocus, setForceFocus] = useState(50);
  const [roundIdx, setRoundIdx] = useState(0);
  const [note, setNote] = useState<string>(
    'Swipe along the parry arc on Canvas to build Force Focus, or Swipe Left at 100% for Force Break!'
  );
  const [seq] = useState(() =>
    Array.from({ length: 5 }, () => DUEL_ROUNDS[Math.floor(Math.random() * DUEL_ROUNDS.length)])
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const roundStartRef = useRef(performance.now());
  const doneRef = useRef(false);
  const roundIdxRef = useRef(roundIdx);
  roundIdxRef.current = roundIdx;

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    trail: Array<{ x: number; y: number }>;
  }>({ active: false, startX: 0, startY: 0, trail: [] });

  const animRef = useRef<{
    playerStance: DuelAnimStance;
    clashTimer: number;
    particles: CombatParticle[];
    shockwaves: CombatShockwave[];
    callouts: FloatingCanvasCallout[];
  }>({
    playerStance: 'guard',
    clashTimer: 0,
    particles: [],
    shockwaves: [],
    callouts: [],
  });

  const resolveBout = (nextEnemy: number, nextPlayer: number) => {
    if (nextEnemy <= 0 || nextPlayer <= 0 || roundIdxRef.current + 1 >= seq.length) {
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

  const pickForm = (form: string) => {
    if (doneRef.current) return;
    const anim = animRef.current;

    const cW = canvasRef.current?.width ?? 560;
    const cH = canvasRef.current?.height ?? 246;
    if (form === 'force_break') {
      if (forceFocus < 100) return;
      const nextEnemy = Math.max(0, enemyHp - 52);
      setEnemyHp(nextEnemy);
      setForceFocus(0);
      anim.playerStance = 'force';
      anim.clashTimer = 0.45;
      spawnBurstParticles(anim.particles, cW / 2, cH * 0.54, '#38BDF8', 22, 135);
      anim.shockwaves.push({ x: cW / 2, y: cH * 0.54, radius: 10, maxRadius: 68, life: 0.38, maxLife: 0.38, color: '#38BDF8' });
      anim.callouts.push({ x: cW * 0.66, y: cH * 0.36, vy: -24, text: 'FORCE BREAK -52!', color: '#7DD3FC', life: 0.9, maxLife: 0.9 });
      setNote('FORCE CLASH BREAK! Telekinetic shockwave shatters rival guard (-52 Posture)!');
      playDatapadTone('force');
      resolveBout(nextEnemy, playerHp);
      return;
    }

    const elapsedMs = performance.now() - roundStartRef.current;
    const fastCounter = elapsedMs <= 2200;
    const current = seq[roundIdxRef.current];
    const hit = form === current.correct;
    const dmg = hit ? (fastCounter ? 42 : 34) : 0;
    const taken = hit ? 0 : 32;

    const nextEnemy = Math.max(0, enemyHp - dmg);
    const nextPlayer = Math.max(0, playerHp - taken);
    const nextFocus = Math.min(100, forceFocus + (hit ? (fastCounter ? 50 : 35) : 15));
    setEnemyHp(nextEnemy);
    setPlayerHp(nextPlayer);
    setForceFocus(nextFocus);

    anim.playerStance = form === 'soresu' ? 'high' : form === 'makashi' ? 'lunge' : 'whirl';
    anim.clashTimer = 0.36;
    spawnBurstParticles(anim.particles, cW / 2, cH * 0.54, hit ? '#FDE047' : '#F07171', 16, 120);
    anim.callouts.push({
      x: hit ? cW * 0.68 : cW * 0.3,
      y: cH * 0.38,
      vy: -22,
      text: hit ? `PARRY -${dmg}!` : `HIT -${taken}`,
      color: hit ? '#86EFAC' : '#FCA5A5',
      life: 0.85,
      maxLife: 0.85,
    });

    setNote(
      hit
        ? fastCounter
          ? 'Lightning Form Parry (-42 Rival Posture, +50% Force Focus)!'
          : 'Clean Form Counter (-34 Rival Posture, +35% Force Focus).'
        : 'Mismatched stance — rival blade scorches your guard (-32 Vitality)!'
    );
    playDatapadTone(hit ? 'duel' : 'hazard');
    resolveBout(nextEnemy, nextPlayer);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') pickForm('soresu');
      else if (e.key === '2') pickForm('makashi');
      else if (e.key === '3') pickForm('djemso');
      else if (e.key === '4') pickForm('force_break');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    const stars = createStarfield(canvas.width, canvas.height, 34);
    let time = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      const W = canvas.width;
      const H = canvas.height;
      const anim = animRef.current;
      if (anim.clashTimer > 0) anim.clashTimer = Math.max(0, anim.clashTimer - dt);

      drawTempleDuelBackdrop(ctx, W, H, stars, time, false);

      const shift = anim.clashTimer > 0 ? 38 : 0;
      const curStance = seq[roundIdxRef.current].stance;

      // Crimson telegraph arc guide
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 113, 113, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (curStance === 'high') {
        ctx.moveTo(W - 115, 52);
        ctx.quadraticCurveTo(W / 2, 16, 120, 74);
      } else if (curStance === 'guard') {
        ctx.moveTo(W - 115, 96);
        ctx.lineTo(120, 96);
      } else {
        ctx.moveTo(W - 115, 118);
        ctx.lineTo(125, 84);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      drawDuelistSprite(
        ctx,
        104 + shift,
        H - 64,
        1,
        '#38BDF8',
        anim.clashTimer > 0 ? anim.playerStance : 'guard',
        '#142C44',
        '#38BDF8',
        time
      );
      drawDuelistSprite(
        ctx,
        W - 104 - shift,
        H - 64,
        -1,
        '#EF4444',
        curStance,
        '#2E1117',
        '#F07171',
        time
      );

      // Active blade swipe trail
      const trail = dragRef.current.trail;
      if (dragRef.current.active && trail.length >= 2) {
        for (let i = 1; i < trail.length; i++) {
          drawGlowBolt(ctx, trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y, '#38BDF8', 4.5);
        }
      }

      updateAndDrawCombatVfx(ctx, dt, anim.particles, anim.shockwaves, anim.callouts);
      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(56, 189, 248, 0.35)');
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [seq]);

  const toPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height),
    };
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (doneRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = toPos(e);
    dragRef.current = { active: true, startX: pos.x, startY: pos.y, trail: [pos] };
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pos = toPos(e);
    dragRef.current.trail = [...dragRef.current.trail.slice(-8), pos];
  };

  const handleCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pos = toPos(e);
    const dx = pos.x - dragRef.current.startX;
    const dy = pos.y - dragRef.current.startY;
    dragRef.current.active = false;
    dragRef.current.trail = [];
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const swipe = classifyQuickDuelSwipe(dx, dy);
    if (swipe === 'force_break' && forceFocus >= 100) {
      pickForm('force_break');
    } else if (swipe && swipe !== 'force_break') {
      pickForm(swipe);
    } else {
      pickForm(seq[roundIdxRef.current].correct);
    }
  };

  const quickResolveDuel = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const won = Math.random() < 0.75;
    playDatapadTone(won ? 'victory' : 'alert');
    onFinish(won, won ? 85 : 38);
  };

  return (
    <div className="space-y-3" data-testid="lightsaber-duel-game">
      <RunMeter label="Focus" value={forceFocus} max={100}
        cue={forceFocus >= 100 ? 'Force break ready' : playerHp <= enemyHp ? 'Counter to take the lead' : 'Protect your lead'} alert={playerHp < enemyHp} />
      <div className="grid grid-cols-3 gap-2.5 text-[11px] font-mono-tabular">
        <div>
          <div className="flex justify-between text-[#4EA8DE] mb-1">
            <span>VITALITY</span>
            <span>{playerHp}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#182230] overflow-hidden">
            <div className="h-full bg-[#4EA8DE] transition-all" style={{ width: `${playerHp}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-[#38BDF8] mb-1">
            <span>FORCE FOCUS</span>
            <span>{forceFocus}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#122430] overflow-hidden">
            <div className="h-full bg-[#38BDF8] transition-all" style={{ width: `${forceFocus}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-[#F07171] mb-1">
            <span>RIVAL POSTURE</span>
            <span>{enemyHp}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#24161A] overflow-hidden">
            <div className="h-full bg-[#F07171] transition-all" style={{ width: `${enemyHp}%` }} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">{eraLore.duelArena}</span>
        <span className="text-[#E0A43E] uppercase">{eraLore.duelWeaponTerm}</span>
      </div>
      <div className="rounded-xl border border-[#2C3A4F] bg-[#0B111B] p-2.5 space-y-2 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={560}
          height={246}
          onPointerDown={handleCanvasDown}
          onPointerMove={handleCanvasMove}
          onPointerUp={handleCanvasUp}
          onPointerCancel={() => { dragRef.current.active = false; dragRef.current.trail = []; }}
          className="w-full rounded-lg cursor-crosshair block touch-none"
        />
        <div className="pt-1 border-t border-[#1E2937]">
          <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase text-[#E0A43E]">
            <span>BOUT {roundIdx + 1}/5 TELEGRAPH</span>
            <button
              type="button"
              onClick={quickResolveDuel}
              className="text-[#7DD3FC] underline hover:text-white"
            >
              Quick Play
            </button>
          </div>
          <div className="text-xs font-semibold text-white">{seq[roundIdx].telegraph}</div>
          <div className="text-[11px] text-[#94A3B8] mt-0.5">{note}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => pickForm('soresu')}
          className="min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-3 py-1.5 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-xs font-bold text-white">[1] Form III: Soresu High Parry (Swipe ↑)</div>
          <div className="text-[10px] text-[#94A3B8]">Counters Overhead Avalanche</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('makashi')}
          className="min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-3 py-1.5 text-left hover:border-[#E0A43E]"
        >
          <div className="text-xs font-bold text-white">[2] Form II: Makashi Thrust (Swipe →)</div>
          <div className="text-[10px] text-[#94A3B8]">Pierces Center Guard Wall</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('djemso')}
          className="min-h-[44px] rounded-xl border border-[#253142] bg-[#16202C] px-3 py-1.5 text-left hover:border-[#4EBA87]"
        >
          <div className="text-xs font-bold text-white">[3] Form V: Djem So Riposte (Swipe ↘)</div>
          <div className="text-[10px] text-[#94A3B8]">Punishes Ataru Flank Feint</div>
        </button>
        <button
          type="button"
          disabled={forceFocus < 100}
          onClick={() => pickForm('force_break')}
          className="min-h-[44px] rounded-xl border border-[#38BDF8]/60 bg-[#102637] px-3 py-1.5 text-left hover:border-[#38BDF8] disabled:opacity-35"
        >
          <div className="text-xs font-bold text-[#7DD3FC]">[4] Force Clash Break (100% Focus)</div>
          <div className="text-[10px] text-[#94A3B8]">Swipe ← or tap for -52 Posture crush</div>
        </button>
      </div>
    </div>
  );
};
