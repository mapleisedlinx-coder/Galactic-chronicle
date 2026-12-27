import { RunMeter } from '../RunMeter';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawQuadTurretSprite,
  drawSpaceBackdrop,
  drawTieFighterSprite,
  prefersReducedMotion,
} from '../shared';

// ============================================================================
// 5. QUAD-LASER FREIGHTER GUNNER (3 Waves: Interceptors + 2-HP Bombers + Torpedoes + Heat Vent)
// ============================================================================
export const TurretDefenseGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const boltColorRef = useRef(eraLore.allied.boltColor);
  boltColorRef.current = eraLore.allied.boltColor;
  const GOAL_KILLS = 12;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [kills, setKills] = useState(0);
  const [shields, setShields] = useState(3);
  const [combo, setCombo] = useState(0);
  const [heat, setHeat] = useState(0);
  const [wave, setWave] = useState(1);

  const stateRef = useRef({
    aimAngle: -Math.PI / 2,
    kills: 0,
    shields: 3,
    combo: 0,
    heat: 0,
    overheated: false,
    wave: 1,
    flashRed: 0,
    cooldown: 0,
    done: false,
    enemies: [] as Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      hp: number;
      maxHp: number;
      kind: 'interceptor' | 'bomber' | 'torpedo';
      torpTimer: number;
    }>,
    bolts: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number }>,
    sparks: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number; col: string }>,
    keys: new Set<string>(),
  });

  const ventHeat = () => {
    const st = stateRef.current;
    if (st.done) return;
    st.heat = Math.max(0, st.heat - 45);
    st.overheated = false;
    setHeat(Math.round(st.heat));
    playDatapadTone('train');
  };

  const fireToward = (angle: number) => {
    const st = stateRef.current;
    if (st.done || st.cooldown > 0 || st.overheated) return;
    st.aimAngle = angle;
    st.cooldown = 0.13;
    st.heat = Math.min(100, st.heat + 11);
    if (st.heat >= 100) {
      st.overheated = true;
      playDatapadTone('hazard');
    } else {
      playDatapadTone('laser');
    }
    setHeat(Math.round(st.heat));

    const speed = 480;
    const perpX = -Math.sin(angle) * 7;
    const perpY = Math.cos(angle) * 7;
    const cx = (canvasRef.current?.width ?? 560) / 2;
    const cy = (canvasRef.current?.height ?? 310) / 2;
    st.bolts.push(
      { x: cx + perpX, y: cy + perpY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.0 },
      { x: cx - perpX, y: cy - perpY, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.0 }
    );
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      stateRef.current.keys.add(k);
      if (e.key === ' ') {
        e.preventDefault();
        fireToward(stateRef.current.aimAngle);
      } else if (k === 'r') {
        ventHeat();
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
    const stars = createStarfield(canvas.width, canvas.height, 64);
    let radarAngle = 0;
    let time = 0;

    const spawnEnemy = () => {
      const st = stateRef.current;
      const edge = Math.floor(Math.random() * 4);
      const W = canvas.width;
      const H = canvas.height;
      let x = W / 2;
      let y = 0;
      if (edge === 0) {
        x = Math.random() * W;
        y = -16;
      } else if (edge === 1) {
        x = W + 16;
        y = Math.random() * H;
      } else if (edge === 2) {
        x = Math.random() * W;
        y = H + 16;
      } else {
        x = -16;
        y = Math.random() * H;
      }
      const dx = W / 2 - x;
      const dy = H / 2 - y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const isBomber = st.kills >= 3 && Math.random() < 0.35;
      const spd = (isBomber ? 38 : 62) + st.kills * 2.8;
      st.enemies.push({
        x,
        y,
        vx: (dx / len) * spd,
        vy: (dy / len) * spd,
        hp: isBomber ? 2 : 1,
        maxHp: isBomber ? 2 : 1,
        kind: isBomber ? 'bomber' : 'interceptor',
        torpTimer: isBomber ? 2.4 : 99,
      });
    };

    spawnEnemy();
    let spawnTimer = 0.75;
    let lastTime = performance.now();
    let lastHeatUi = 0;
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
      if (st.heat > 0) {
        st.heat = Math.max(0, st.heat - (st.overheated ? 26 : 18) * dt);
        if (st.overheated && st.heat <= 35) st.overheated = false;
        const hRound = Math.round(st.heat);
        if (hRound !== lastHeatUi) {
          lastHeatUi = hRound;
          setHeat(hRound);
        }
      }

      let kx = 0;
      let ky = 0;
      if (st.keys.has('arrowleft') || st.keys.has('a')) kx -= 1;
      if (st.keys.has('arrowright') || st.keys.has('d')) kx += 1;
      if (st.keys.has('arrowup') || st.keys.has('w')) ky -= 1;
      if (st.keys.has('arrowdown') || st.keys.has('s')) ky += 1;
      if (kx !== 0 || ky !== 0) st.aimAngle = Math.atan2(ky, kx);

      if ((turretDragRef.current || st.keys.has(' ')) && now - autoFireTimerRef.current >= 145) {
        autoFireTimerRef.current = now;
        fireToward(st.aimAngle);
      }
      spawnTimer -= dt;
      if (spawnTimer <= 0 && st.enemies.length < 6) {
        spawnEnemy();
        spawnTimer = Math.max(0.5, 1.25 - st.kills * 0.05);
      }

      time += dt;
      radarAngle += dt * 1.35;
      drawSpaceBackdrop(ctx, W, H, stars, time, [56, 189, 248], [224, 164, 62]);

      // Radar rings + rotating sweep wedge
      ctx.strokeStyle = 'rgba(78, 168, 222, 0.18)';
      ctx.lineWidth = 1;
      [44, 82, 118].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });
      const sweepGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120);
      sweepGrad.addColorStop(0, 'rgba(78, 186, 135, 0.04)');
      sweepGrad.addColorStop(1, 'rgba(78, 186, 135, 0.14)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 118, radarAngle - 0.36, radarAngle);
      ctx.closePath();
      ctx.fill();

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
        drawGlowBolt(ctx, b.x, b.y, b.x - b.vx * 0.036, b.y - b.vy * 0.036, boltColorRef.current, 3.8);

        let hit = false;
        for (let ei = st.enemies.length - 1; ei >= 0; ei--) {
          const en = st.enemies[ei];
          const hitRadius = en.kind === 'bomber' ? 20 : en.kind === 'torpedo' ? 13 : 16;
          if (Math.hypot(b.x - en.x, b.y - en.y) <= hitRadius) {
            hit = true;
            en.hp -= 1;
            playDatapadTone('hit');
            if (en.hp <= 0) {
              st.enemies.splice(ei, 1);
              if (en.kind !== 'torpedo') {
                st.kills += 1;
                const nextWave = st.kills >= 8 ? 3 : st.kills >= 4 ? 2 : 1;
                if (nextWave !== st.wave) {
                  st.wave = nextWave;
                  setWave(nextWave);
                }
                setKills(st.kills);
              }
              st.combo += 1;
              setCombo(st.combo);
              if (!reduced) {
                for (let k = 0; k < 10; k++) {
                  const a = (Math.PI * 2 * k) / 10;
                  st.sparks.push({
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(a) * 95,
                    vy: Math.sin(a) * 95,
                    life: 0.35,
                    col: en.kind === 'bomber' ? '#FB923C' : en.kind === 'torpedo' ? '#38BDF8' : '#FDE047',
                  });
                }
              }
              if (st.kills >= GOAL_KILLS && !st.done) {
                st.done = true;
                const finalScore = Math.min(100, 68 + st.shields * 9 + Math.min(9, st.combo));
                playDatapadTone('victory');
                onFinish(true, finalScore);
                return;
              }
            }
            break;
          }
        }
        if (hit) st.bolts.splice(bi, 1);
      }

      // Move enemies & launch bomber torpedoes
      for (let ei = st.enemies.length - 1; ei >= 0; ei--) {
        const en = st.enemies[ei];
        en.x += en.vx * dt;
        en.y += en.vy * dt;

        if (en.kind === 'bomber') {
          en.torpTimer -= dt;
          if (en.torpTimer <= 0 && Math.hypot(en.x - cx, en.y - cy) > 65) {
            en.torpTimer = 3.2;
            const dx = cx - en.x;
            const dy = cy - en.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            st.enemies.push({
              x: en.x,
              y: en.y,
              vx: (dx / len) * 95,
              vy: (dy / len) * 95,
              hp: 1,
              maxHp: 1,
              kind: 'torpedo',
              torpTimer: 99,
            });
          }
        }

        if (Math.hypot(en.x - cx, en.y - cy) <= 22 && !st.done) {
          st.enemies.splice(ei, 1);
          st.shields -= 1;
          st.combo = 0;
          st.flashRed = 0.28;
          setShields(st.shields);
          setCombo(0);
          playDatapadTone('alert');
          if (st.shields <= 0) {
            st.done = true;
            onFinish(false, Math.max(15, st.kills * 6));
            return;
          }
          continue;
        }

        if (en.kind === 'torpedo') {
          ctx.save();
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(en.x, en.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(en.x, en.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          drawTieFighterSprite(
            ctx,
            en.x,
            en.y,
            en.kind === 'bomber' ? 1.0 : 0.85,
            en.kind === 'bomber' ? 'bomber' : 'interceptor',
            en.maxHp > 1 ? en.hp / en.maxHp : undefined
          );
        }
      }

      for (let si = st.sparks.length - 1; si >= 0; si--) {
        const sp = st.sparks[si];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) {
          st.sparks.splice(si, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life / 0.35);
        ctx.fillStyle = sp.col;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(st.aimAngle);
      ctx.strokeStyle = st.overheated ? '#ff9385' : '#99e5ff9e';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(25, 0);
      ctx.lineTo(W, 0);
      ctx.stroke();
      ctx.restore();

      // Central Dorsal Quad-Laser Turret
      drawQuadTurretSprite(ctx, cx, cy, st.aimAngle, st.overheated, st.heat / 100);

      if (st.flashRed > 0) {
        ctx.fillStyle = `rgba(240, 113, 113, ${st.flashRed})`;
        ctx.fillRect(0, 0, W, H);
        st.flashRed = Math.max(0, st.flashRed - dt);
      }
      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(78, 186, 135, 0.35)');

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  const turretDragRef = useRef(false);
  const autoFireTimerRef = useRef(0);

  useEffect(() => {
    const release = () => {
      turretDragRef.current = false;
      stateRef.current.keys.clear();
    };
    window.addEventListener('blur', release);
    return () => window.removeEventListener('blur', release);
  }, []);

  const aimAndFireAtEvent = (e: React.PointerEvent<HTMLCanvasElement>, fireNow: boolean) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width);
    const y = ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height);
    const angle = Math.atan2(y - e.currentTarget.height / 2, x - e.currentTarget.width / 2);
    stateRef.current.aimAngle = angle;
    if (fireNow) {
      fireToward(angle);
    }
  };

  const handleTurretDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    turretDragRef.current = true;
    autoFireTimerRef.current = performance.now();
    aimAndFireAtEvent(e, true);
  };

  const handleTurretMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!turretDragRef.current) return;
    aimAndFireAtEvent(e, false);
  };

  const handleTurretUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    turretDragRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const quickResolveTurret = () => {
    const st = stateRef.current;
    if (st.done) return;
    st.done = true;
    const won = Math.random() < 0.72 + st.kills * 0.02;
    playDatapadTone(won ? 'victory' : 'alert');
    onFinish(won, won ? Math.min(92, 74 + st.kills * 2) : Math.max(25, st.kills * 6));
  };

  return (
    <div className="space-y-3" data-testid="turret-defense-game">
      <RunMeter
        label="Down"
        value={kills}
        max={GOAL_KILLS}
        symbol={heat >= 80 ? '!' : heat >= 55 ? '◇' : '◆'}
        phaseLabel={heat >= 80 ? 'OVERHEAT' : heat >= 55 ? 'WARM' : 'NOMINAL'}
        cue={heat >= 75 ? 'Vent now' : 'Hold to fire · drag to aim'}
        alert={heat >= 75}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1.5 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          {eraLore.allied.capitalShip} · Quad-Laser Gunner
        </span>
        <span className="text-[#F4A6A6] uppercase">
          Inbound: {eraLore.enemy.starfighter} &amp; {eraLore.enemy.bomber}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          WAVE {wave}/3 · KILLS: {kills}/{GOAL_KILLS}
        </span>
        <span className={heat >= 80 ? 'text-[#F07171] font-bold' : heat >= 55 ? 'text-[#E0A43E] font-bold' : 'text-[#7DD3FC]'}>
          {heat >= 80 ? '! ' : heat >= 55 ? '◇ ' : '◆ '}HEAT: {heat}% · COMBO x{Math.max(1, combo)}
        </span>
        <span className="text-[#E0A43E]">
          HULL: {shields}/3 ({'●'.repeat(Math.max(0, shields))}{'○'.repeat(Math.max(0, 3 - shields))})
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={560}
        height={310}
        onPointerDown={handleTurretDown}
        onPointerMove={handleTurretMove}
        onPointerUp={handleTurretUp}
        onPointerCancel={handleTurretUp}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#060A11] cursor-crosshair block touch-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={ventHeat}
          className="min-h-[42px] px-3.5 rounded-xl border border-[#38BDF8]/60 bg-[#0F2233] text-xs font-bold text-[#7DD3FC] hover:border-[#38BDF8]"
        >
          Vent Coolant [R]
        </button>
        <button
          type="button"
          onClick={quickResolveTurret}
          className="min-h-[42px] px-3 rounded-xl border border-[#2C3A4F] bg-[#131C27] text-xs font-semibold text-[#CBD5E1] hover:border-[#38BDF8]"
        >
          Quick Play
        </button>
        <button
          type="button"
          onClick={() => fireToward(stateRef.current.aimAngle)}
          className="min-h-[42px] px-4 rounded-xl bg-[#4EBA87] text-xs font-bold text-[#07140E] shrink-0"
        >
          FIRE QUAD-LASER [Space]
        </button>
      </div>
    </div>
  );
};
