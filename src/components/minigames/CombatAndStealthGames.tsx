import { RunMeter } from './RunMeter';
import React, { useEffect, useRef, useState } from 'react';
import {
  classifyQuickDuelSwipe,
} from '../../engine/combatInteractive';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import {
  isPointInVisionCone,
  isPointNearSegment,
} from '../../engine/minigameLogic';
import { playDatapadTone } from '../../engine/sound';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawQuadTurretSprite,
  drawSpaceBackdrop,
  drawTieFighterSprite,
  prefersReducedMotion,
} from './shared';
import { paintBackdrop, paintCornerBevels, paintVignette } from './canvasArt';
import { XcomSquadArena } from './XcomSquadArena';
import {
  drawDuelistSprite,
  drawTatooineDesertBackdrop,
  drawTempleDuelBackdrop,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type DuelAnimStance,
  type FloatingCanvasCallout,
} from './combatCanvasShared';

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

// ============================================================================
// 6. STARFIGHTER TARGETING COMPUTER (Reticle Lock Charge 0-100% + Proton Torpedo + Flak!)
// ============================================================================
export const StarfighterLockGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const boltColorRef = useRef(eraLore.allied.boltColor);
  boltColorRef.current = eraLore.allied.boltColor;
  const TARGET_GOAL = 7;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [locked, setLocked] = useState(0);
  const [lockCharge, setLockCharge] = useState(0);
  const [timeLeft, setTimeLeft] = useState(18);
  const lockedRef = useRef(0);
  const timeRef = useRef(18);
  const lockChargeRef = useRef(0);
  const doneRef = useRef(false);
  const targetRef = useRef({ x: 280, y: 145, vx: 130, vy: 95, hp: 2, maxHp: 2, gunship: false });
  const reticleRef = useRef({ x: 280, y: 145 });
  const keysRef = useRef(new Set<string>());
  const laserRef = useRef<{ x: number; y: number; ttl: number; hit: boolean; torpedo: boolean } | null>(
    null
  );

  const spawnNextTarget = () => {
    const t = targetRef.current;
    const W = canvasRef.current?.width ?? 560;
    const H = canvasRef.current?.height ?? 300;
    t.x = 60 + Math.random() * (W - 120);
    t.y = 50 + Math.random() * (H - 100);
    t.gunship = lockedRef.current >= 2 && lockedRef.current % 2 === 1;
    t.maxHp = t.gunship ? 2 : 1;
    t.hp = t.maxHp;
    const spd = (t.gunship ? 105 : 142) + lockedRef.current * 18;
    t.vx = (Math.random() > 0.5 ? 1 : -1) * spd;
    t.vy = (Math.random() > 0.5 ? 1 : -1) * (spd * 0.78);
    lockChargeRef.current = 0;
    setLockCharge(0);
  };

  const fireAt = (x: number, y: number, forceTorpedo = false) => {
    if (doneRef.current) return;
    const t = targetRef.current;
    const dist = Math.hypot(x - t.x, y - t.y);
    const isTorpedo = forceTorpedo || lockChargeRef.current >= 95;
    const hit = dist <= (isTorpedo ? 52 : 40);
    laserRef.current = { x, y, ttl: 0.22, hit, torpedo: isTorpedo };
    playDatapadTone(isTorpedo ? 'hyperspace' : 'laser');

    if (hit) {
      playDatapadTone('hit');
      t.hp -= isTorpedo ? 2 : 1;
      if (t.hp <= 0) {
        lockedRef.current += 1;
        setLocked(lockedRef.current);
        if (lockedRef.current >= TARGET_GOAL) {
          doneRef.current = true;
          playDatapadTone('victory');
          onFinish(true, Math.min(100, 72 + timeRef.current * 2));
          return;
        }
        spawnNextTarget();
      }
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
          onFinish(false, lockedRef.current * 13);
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
      } else if (e.key.toLowerCase() === 't') {
        fireAt(targetRef.current.x, targetRef.current.y, true);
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

    const stars = createStarfield(canvas.width, canvas.height, 56);
    let angle = 0;
    let time = 0;
    let lastChargeUi = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      time += dt;
      const W = canvas.width;
      const H = canvas.height;
      angle += 2.4 * dt;

      const rSpd = 230 * dt;
      if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) reticleRef.current.x -= rSpd;
      if (keysRef.current.has('arrowright') || keysRef.current.has('d')) reticleRef.current.x += rSpd;
      if (keysRef.current.has('arrowup') || keysRef.current.has('w')) reticleRef.current.y -= rSpd;
      if (keysRef.current.has('arrowdown') || keysRef.current.has('s')) reticleRef.current.y += rSpd;
      reticleRef.current.x = Math.max(22, Math.min(W - 22, reticleRef.current.x));
      reticleRef.current.y = Math.max(22, Math.min(H - 22, reticleRef.current.y));

      drawSpaceBackdrop(ctx, W, H, stars, time, [224, 164, 62], [56, 189, 248]);

      // Cockpit HUD perspective range rings + pitch ladder
      ctx.strokeStyle = 'rgba(224, 164, 62, 0.16)';
      ctx.lineWidth = 1;
      for (let r = 34; r < 220; r += 42) {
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
      if (t.x < 36 || t.x > W - 36) {
        t.vx *= -1;
        t.x = Math.max(36, Math.min(W - 36, t.x));
      }
      if (t.y < 36 || t.y > H - 36) {
        t.vy *= -1;
        t.y = Math.max(36, Math.min(H - 36, t.y));
      }

      // Update lock-on charge if reticle is close to hostile
      const distToReticle = Math.hypot(reticleRef.current.x - t.x, reticleRef.current.y - t.y);
      if (distToReticle <= 48) {
        lockChargeRef.current = Math.min(100, lockChargeRef.current + 68 * dt);
      } else {
        lockChargeRef.current = Math.max(0, lockChargeRef.current - 22 * dt);
      }
      const nextChargeUi = Math.round(lockChargeRef.current);
      if (nextChargeUi !== lastChargeUi) {
        lastChargeUi = nextChargeUi;
        setLockCharge(nextChargeUi);
      }

      drawTieFighterSprite(
        ctx,
        t.x,
        t.y,
        t.gunship ? 1.2 : 1.05,
        t.gunship ? 'gunship' : 'interceptor',
        t.maxHp > 1 ? t.hp / t.maxHp : undefined
      );

      // Rotating targeting lock arc around hostile
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.strokeStyle = '#9afbd8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 35, -Math.PI / 2, Math.PI * (lockChargeRef.current / 50 - 0.5));
      ctx.stroke();
      ctx.rotate(angle);
      ctx.strokeStyle = lockChargeRef.current >= 95 ? '#4EBA87' : '#E0A43E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 28, Math.PI, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();

      // Player HUD Reticle
      const r = reticleRef.current;
      ctx.save();
      ctx.strokeStyle = lockChargeRef.current >= 95 ? '#4EBA87' : 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 16, 0, Math.PI * 2);
      ctx.moveTo(r.x - 22, r.y);
      ctx.lineTo(r.x - 10, r.y);
      ctx.moveTo(r.x + 10, r.y);
      ctx.lineTo(r.x + 22, r.y);
      ctx.moveTo(r.x, r.y - 22);
      ctx.lineTo(r.x, r.y - 10);
      ctx.moveTo(r.x, r.y + 10);
      ctx.lineTo(r.x, r.y + 22);
      ctx.stroke();
      if (lockChargeRef.current > 4) {
        ctx.strokeStyle = lockChargeRef.current >= 95 ? '#4EBA87' : '#E0A43E';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 20, -Math.PI / 2, -Math.PI / 2 + (lockChargeRef.current / 100) * Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      if (laserRef.current && laserRef.current.ttl > 0) {
        const l = laserRef.current;
        const col = l.torpedo ? '#38BDF8' : l.hit ? boltColorRef.current : '#F07171';
        drawGlowBolt(ctx, 26, H, l.x, l.y, col, l.torpedo ? 5 : 3.5);
        drawGlowBolt(ctx, W - 26, H, l.x, l.y, col, l.torpedo ? 5 : 3.5);
        ctx.fillStyle = l.torpedo ? 'rgba(56,189,248,0.65)' : l.hit ? 'rgba(224, 164, 62, 0.7)' : 'rgba(240,113,113,0.38)';
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.torpedo ? 18 : 13, 0, Math.PI * 2);
        ctx.fill();
        l.ttl -= dt;
      }

      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(224, 164, 62, 0.4)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const reticleDragRef = useRef(false);

  const toReticlePos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height),
    };
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    reticleDragRef.current = true;
    const pos = toReticlePos(e);
    reticleRef.current = pos;
    fireAt(pos.x, pos.y);
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!reticleDragRef.current) return;
    const pos = toReticlePos(e);
    reticleRef.current = pos;
    if (lockChargeRef.current >= 95) {
      fireAt(targetRef.current.x, targetRef.current.y, true);
    }
  };

  const handleCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!reticleDragRef.current) return;
    reticleDragRef.current = false;
    const pos = toReticlePos(e);
    reticleRef.current = pos;
    if (lockChargeRef.current >= 95) {
      fireAt(targetRef.current.x, targetRef.current.y, true);
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const quickResolveStarfighter = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const won = Math.random() < 0.72 + lockedRef.current * 0.04;
    playDatapadTone(won ? 'victory' : 'alert');
    onFinish(won, won ? Math.min(92, 74 + lockedRef.current * 3) : 28 + lockedRef.current * 7);
  };

  return (
    <div className="space-y-3" data-testid="starfighter-lock-game">
      <RunMeter label="Down" value={locked} max={TARGET_GOAL}
        cue={lockCharge >= 95 ? 'Torpedo ready' : 'Track the target · ' + timeLeft + 's'} alert={timeLeft <= 5} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1.5 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Cockpit: {eraLore.allied.starfighter}
        </span>
        <span className="text-[#F4A6A6] uppercase">
          Bandits: {eraLore.enemy.starfighter} ({eraLore.enemy.factionName})
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          HOSTILES SPLASHED: {locked}/{TARGET_GOAL}
        </span>
        <span className={lockCharge >= 95 ? 'text-[#4EBA87] font-bold' : 'text-[#38BDF8]'}>
          TORPEDO LOCK: {lockCharge}% {lockCharge >= 95 ? '· ARMED' : ''}
        </span>
        <span className="text-[#E0A43E]">{timeLeft}S REMAINING</span>
      </div>
      <canvas
        ref={canvasRef}
        width={560}
        height={300}
        onPointerDown={handleCanvasDown}
        onPointerMove={handleCanvasMove}
        onPointerUp={handleCanvasUp}
        onPointerCancel={() => { reticleDragRef.current = false; }}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#070C10] cursor-crosshair block touch-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[#94A3B8]">
          Drag reticle over {eraLore.enemy.starfighter} to lock Torpedo, or tap to fire!
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={quickResolveStarfighter}
            className="min-h-[40px] px-3 rounded-xl border border-[#2C3A4F] bg-[#131C27] text-xs font-semibold text-[#CBD5E1]"
          >
            Quick Play
          </button>
          <button
            type="button"
            disabled={lockCharge < 95}
            onClick={() => fireAt(targetRef.current.x, targetRef.current.y, true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07131D] disabled:opacity-35"
          >
            Torpedo [T]
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7. OUTER RIM QUICKDRAW STANDOFF (Best-of-3 + Decoy Twitch Fake-Outs + Canvas Arena)
// ============================================================================
export const QuickdrawDuelGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const rivalName = eraLore.syndicateRivals[0];
  const [bout, setBout] = useState(1);
  const [playerWins, setPlayerWins] = useState(0);
  const [rivalWins, setRivalWins] = useState(0);
  const [phase, setPhase] = useState<'wait' | 'twitch' | 'draw' | 'between' | 'done'>('wait');
  const [msg, setMsg] = useState(`Bout 1/3 at ${eraLore.cantinaVenue}: Drag from Holster to ${rivalName} on !! DRAW !!`);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const boutRef = useRef(bout);
  boutRef.current = bout;
  const drawAtRef = useRef<number>(0);
  const reactionSumRef = useRef<number>(0);
  const doneRef = useRef(false);

  const aimDragRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    startX: number;
    startY: number;
  }>({ active: false, x: 95, y: 120, startX: 95, startY: 120 });

  const vfxRef = useRef<{
    bolts: Array<{ x1: number; y1: number; x2: number; y2: number; color: string; ttl: number }>;
    particles: CombatParticle[];
    shockwaves: CombatShockwave[];
    callouts: FloatingCanvasCallout[];
  }>({ bolts: [], particles: [], shockwaves: [], callouts: [] });

  // A feint is still part of the same wait. Keep its DRAW timer alive.
  const waitingForSignal = phase === 'wait' || phase === 'twitch';
  useEffect(() => {
    if (!waitingForSignal) return;
    const willTwitch = bout >= 2 || Math.random() < 0.65;
    const twitchDelay = 750 + Math.floor(Math.random() * 650);
    const drawDelay = (willTwitch ? twitchDelay + 750 : 1000) + Math.floor(Math.random() * 1100);
    const timers: number[] = [];

    if (willTwitch) {
      timers.push(
        window.setTimeout(() => {
          if (doneRef.current) return;
          setPhase('twitch');
          setMsg(`Bout ${bout}/3: RIVAL SHOULDER TWITCH (DECOY — HOLD FIRE!)`);
          playDatapadTone('tap');
        }, twitchDelay)
      );
    }

    timers.push(
      window.setTimeout(() => {
        if (doneRef.current) return;
        drawAtRef.current = performance.now();
        setPhase('draw');
        setMsg(`Bout ${bout}/3: !! DRAW !! DRAG OR TAP RIVAL TO FIRE!`);
        playDatapadTone('confirm');
      }, drawDelay)
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [waitingForSignal, bout]);

  const fire = (deadeyePrecision = false) => {
    if (doneRef.current || phase === 'between' || phase === 'done') return;

    let roundWon = false;
    let feedback = '';
    const cW = canvasRef.current?.width ?? 560;
    const cH = canvasRef.current?.height ?? 240;
    const leftX = cW * 0.2;
    const rightX = cW * 0.8;
    const midY = cH * 0.56;

    if (phase === 'wait' || phase === 'twitch') {
      feedback =
        phase === 'twitch'
          ? `Bout ${bout}: Baited by ${rivalName}'s decoy twitch! Point lost.`
          : `Bout ${bout}: Jumped the signal before DRAW! Point lost.`;
      vfxRef.current.bolts.push({ x1: rightX, y1: midY, x2: leftX, y2: midY, color: '#F07171', ttl: 0.25 });
      spawnBurstParticles(vfxRef.current.particles, leftX, midY, '#F07171', 12, 95);
      playDatapadTone('hazard');
    } else {
      const ms = Math.round(performance.now() - drawAtRef.current);
      const bonusMs = deadeyePrecision ? 85 : 0;
      const limitMs = Math.max(460, 740 - (bout - 1) * 65) + bonusMs;
      roundWon = ms <= limitMs;
      if (roundWon) reactionSumRef.current += Math.max(120, ms - bonusMs);
      feedback = roundWon
        ? `Bout ${bout}: ${deadeyePrecision ? 'DEADEYE AIM' : 'Quickdraw'} (${ms}ms vs ${limitMs}ms)!`
        : `Bout ${bout}: ${ms}ms — ${rivalName} beat your draw (limit ${limitMs}ms).`;

      if (roundWon) {
        vfxRef.current.bolts.push({ x1: leftX + 6, y1: midY, x2: rightX, y2: midY, color: eraLore.allied.boltColor, ttl: 0.26 });
        spawnBurstParticles(vfxRef.current.particles, rightX, midY, '#FDE047', 16, 115);
        vfxRef.current.callouts.push({
          x: rightX,
          y: midY - 36,
          vy: -24,
          text: deadeyePrecision ? 'DEADEYE!' : `${ms}MS!`,
          color: '#7BE3B5',
          life: 0.85,
          maxLife: 0.85,
        });
      } else {
        vfxRef.current.bolts.push({ x1: rightX, y1: midY, x2: leftX, y2: midY, color: '#F07171', ttl: 0.26 });
        spawnBurstParticles(vfxRef.current.particles, leftX, midY, '#F07171', 12, 95);
      }
      playDatapadTone(roundWon ? 'duel' : 'hit');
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
      const score = won
        ? Math.min(100, Math.max(76, 106 - Math.floor(avgMs / 16)))
        : 30 + nextPW * 20;
      playDatapadTone(won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(won, score), 800);
    } else {
      setPhase('between');
      window.setTimeout(() => {
        setBout((b) => b + 1);
        setPhase('wait');
        setMsg(`Bout ${bout + 1}/3: Hold steady in holster — drag to rival on !! DRAW !!`);
      }, 850);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) fire(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // 60fps Tatooine Quickdraw Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    let time = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      const W = canvas.width;
      const H = canvas.height;
      const p = phaseRef.current;
      const vfx = vfxRef.current;

      drawTatooineDesertBackdrop(ctx, W, H, time);

      // Standoff Signal Banner
      const bannerCol = p === 'draw' ? '#4EBA87' : p === 'twitch' ? '#FB923C' : '#E0A43E';
      ctx.fillStyle = 'rgba(15, 10, 18, 0.88)';
      ctx.strokeStyle = bannerCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 96, 10, 192, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = p === 'draw' ? '#7BE3B5' : p === 'twitch' ? '#FDBA74' : '#F4D18C';
      ctx.fillText(
        p === 'draw' ? '!! DRAW NOW !!' : p === 'twitch' ? '?? DECOY TWITCH ??' : `STANDOFF BOUT ${boutRef.current}`,
        W / 2,
        27
      );

      // Helper to paint shaded outlaw gunslinger silhouette with cape & holster
      const paintGunslinger = (
        gx: number,
        facing: 1 | -1,
        primaryHex: string,
        rimHex: string,
        cloakDark: string,
        twitching: boolean
      ) => {
        const footY = H - 30;
        const bob = Math.sin(time * 3.1 + (facing === 1 ? 0 : 1.8)) * 1.4;
        const capeSway = Math.sin(time * 4.2 + (facing === 1 ? 0.5 : 2.2)) * 5;
        ctx.save();
        ctx.translate(gx, footY);
        ctx.scale(facing, 1);

        // Soft cast shadow on desert sand
        ctx.fillStyle = 'rgba(12, 6, 4, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-4, 2, 30, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing windblown poncho / duster tail
        const cloakG = ctx.createLinearGradient(-28, -74, 18, 0);
        cloakG.addColorStop(0, rimHex);
        cloakG.addColorStop(0.28, primaryHex);
        cloakG.addColorStop(1, cloakDark);
        ctx.fillStyle = cloakG;
        ctx.beginPath();
        ctx.moveTo(-8, -64 + bob);
        ctx.lineTo(-28 - capeSway, -6);
        ctx.lineTo(-10, -2);
        ctx.lineTo(14, -4);
        ctx.lineTo(16, -46 + bob);
        ctx.lineTo(10, -64 + bob);
        ctx.closePath();
        ctx.fill();

        // Armored boots & stance legs
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-10, -22, 7, 22);
        ctx.fillRect(4, -22, 7, 22);
        ctx.strokeStyle = rimHex;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(11, -22);
        ctx.lineTo(11, 0);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Leather gunbelt & glowing buckle + holstered blaster
        ctx.fillStyle = '#291a12';
        ctx.fillRect(-12, -32 + bob, 26, 6);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(3, -31 + bob, 5, 4);
        // Blaster pistol at ready / twitching hip hand
        const handLift = twitching ? -9 : 0;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(8, -28 + bob + handLift, twitching ? 18 : 11, 4);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(8, -25 + bob + handLift, 5, 6);

        // Broad-shouldered poncho drape
        ctx.fillStyle = primaryHex;
        ctx.beginPath();
        ctx.moveTo(-16, -50 + bob);
        ctx.quadraticCurveTo(0, -68 + bob, 16, -50 + bob);
        ctx.lineTo(18, -32 + bob);
        ctx.lineTo(-18, -32 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimHex;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Head, shadowy scarf & wide outlaw hat / bounty helm
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, -70 + bob, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rimHex;
        ctx.fillRect(1, -72 + bob, 6, 2.4);

        // Outlaw wide-brimmed hat silhouette with rim highlight
        ctx.fillStyle = cloakDark;
        ctx.beginPath();
        ctx.ellipse(0, -77 + bob, 19, 4.5, -0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-9, -77 + bob);
        ctx.lineTo(-6, -90 + bob);
        ctx.lineTo(6, -89 + bob);
        ctx.lineTo(9, -77 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimHex;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-18, -77 + bob);
        ctx.lineTo(18, -79 + bob);
        ctx.stroke();

        ctx.restore();
      };

      // Left Gunslinger (Player)
      const lx = W * 0.2;
      paintGunslinger(lx, 1, '#1e3a5f', '#7dd3fc', '#0b1626', p === 'draw');

      // Right Gunslinger (Rival) + Target Bullseye Zone
      const twitchOffset = p === 'twitch' ? -6 : 0;
      const rx = W * 0.8 + twitchOffset;
      const ry = H * 0.56;
      paintGunslinger(rx, -1, '#4c1d24', '#fca5a5', '#1d0a0d', p === 'twitch' || p === 'draw');

      // Deadeye Aiming Ring on Rival when DRAW is active
      if (p === 'draw') {
        ctx.strokeStyle = '#4EBA87';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rx, ry, 28 + Math.sin(time * 12) * 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active Drag-Draw Vector
      if (aimDragRef.current.active) {
        drawGlowBolt(
          ctx,
          aimDragRef.current.startX,
          aimDragRef.current.startY,
          aimDragRef.current.x,
          aimDragRef.current.y,
          '#38BDF8',
          2.6
        );
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(aimDragRef.current.x, aimDragRef.current.y, 14, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = vfx.bolts.length - 1; i >= 0; i--) {
        const b = vfx.bolts[i];
        b.ttl -= dt;
        if (b.ttl <= 0) {
          vfx.bolts.splice(i, 1);
          continue;
        }
        drawGlowBolt(ctx, b.x1, b.y1, b.x2, b.y2, b.color, 5);
      }

      updateAndDrawCombatVfx(ctx, dt, vfx.particles, vfx.shockwaves, vfx.callouts);
      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(224, 164, 62, 0.38)');
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const toPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height),
    };
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = toPos(e);
    aimDragRef.current = { active: true, x: pos.x, y: pos.y, startX: pos.x, startY: pos.y };
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimDragRef.current.active) return;
    const pos = toPos(e);
    aimDragRef.current.x = pos.x;
    aimDragRef.current.y = pos.y;
  };

  const handleCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimDragRef.current.active) return;
    const pos = toPos(e);
    aimDragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const targetX = e.currentTarget.width * 0.8;
    const targetY = e.currentTarget.height * 0.56;
    const deadeye = Math.hypot(pos.x - targetX, pos.y - targetY) <= 52;
    fire(deadeye);
  };

  const quickResolveQuickdraw = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const won = Math.random() < 0.72;
    playDatapadTone(won ? 'victory' : 'alert');
    onFinish(won, won ? 84 : 38);
  };

  return (
    <div className="space-y-3" data-testid="quickdraw-duel-game">
      <RunMeter label="Bouts" value={playerWins} max={2}
        cue={phase === 'draw' ? 'DRAW · Fire now' : phase === 'twitch' ? 'Feint · wait' : rivalWins === 1 ? 'Match point for rival' : 'Watch for DRAW'} alert={phase === 'twitch'} />
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-[#94A3B8]">
        <span>
          {eraLore.cantinaVenue} · BOUT {bout}/3
        </span>
        <span className="text-[#E0A43E]">
          YOU {playerWins} — {rivalName.toUpperCase()} {rivalWins}
        </span>
      </div>
      <div className="rounded-xl border border-[#4A2E2B] bg-[#100A10] p-2.5 space-y-2 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={560}
          height={240}
          onPointerDown={handleCanvasDown}
          onPointerMove={handleCanvasMove}
          onPointerUp={handleCanvasUp}
          onPointerCancel={() => { aimDragRef.current.active = false; }}
          className="w-full rounded-lg cursor-crosshair block touch-none"
        />
        <p className="text-xs text-center font-semibold text-white">{msg}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={quickResolveQuickdraw}
          className="min-h-[48px] px-3.5 rounded-xl border border-[#2C3A4F] bg-[#131C27] text-xs font-semibold text-[#CBD5E1] shrink-0"
        >
          Quick Play
        </button>
        <button
          type="button"
          onClick={() => fire(false)}
          className={`flex-1 min-h-[48px] rounded-xl text-sm font-bold uppercase tracking-wider transition-all active:scale-95 ${
            phase === 'draw'
              ? 'bg-[#4EBA87] text-[#07140E] shadow-[0_0_24px_rgba(78,186,135,0.5)]'
              : phase === 'twitch'
                ? 'bg-[#2C1A12] border border-[#FB923C] text-[#FDBA74]'
                : 'bg-[#261A1E] border border-[#5A2B32] text-[#F4A6A6]'
          }`}
        >
          {phase === 'draw'
            ? 'FIRE BLASTER NOW! [Space]'
            : phase === 'twitch'
              ? 'HOLD FIRE — DECOY TWITCH!'
              : 'HOLD STEADY... WAIT FOR DRAW'}
        </button>
      </div>
    </div>
  );
};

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

// ============================================================================
// 9. XCOM 2 TACTICAL SQUAD SKIRMISH (8x6 Cover Grid, 2-AP Turns, Overwatch, Thermal)
// ============================================================================
export const TacticalSkirmishGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  return (
    <div data-testid="tactical-skirmish-game">
      <XcomSquadArena
        lore={eraLore}
        mode="skirmish"
        allowTurn1MapReroll
        onFinish={(result) => onFinish(result.won, result.score)}
      />
    </div>
  );
};

// ============================================================================
// 10. SYNDICATE LASER VAULT HEIST (Stealth Cones + Sweeping Lasers + EMP Cloak!)
// ============================================================================
export const LaserVaultHeistGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [coresGrabbed, setCoresGrabbed] = useState(0);
  const [alarmPct, setAlarmPct] = useState(0);
  const [cloakReady, setCloakReady] = useState(true);
  const [cloaked, setCloaked] = useState(false);

  const stateRef = useRef({
    px: 52,
    py: 245,
    targetX: 52,
    targetY: 245,
    alarm: 0,
    cloakCharges: 2,
    cloakTimer: 0,
    cores: [
      { id: 0, x: 185, y: 66, taken: false },
      { id: 1, x: 375, y: 224, taken: false },
      { id: 2, x: 465, y: 72, taken: false },
    ],
    keys: new Set<string>(),
    done: false,
  });

  const activateCloak = () => {
    const st = stateRef.current;
    if (st.done || st.cloakCharges <= 0 || st.cloakTimer > 0) return;
    st.cloakCharges -= 1;
    st.cloakTimer = 2.8;
    setCloaked(true);
    setCloakReady(st.cloakCharges > 0);
    playDatapadTone('hyperspace');
  };

  const nudgeStep = (dx: number, dy: number) => {
    const st = stateRef.current;
    if (st.done) return;
    st.targetX = Math.max(24, Math.min(536, st.px + dx));
    st.targetY = Math.max(24, Math.min(266, st.py + dy));
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      stateRef.current.keys.add(e.key.toLowerCase());
      if (e.key === ' ') {
        e.preventDefault();
        activateCloak();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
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

    let elapsed = 0;
    let lastAlarmUi = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      const st = stateRef.current;
      const W = canvas.width;
      const H = canvas.height;

      if (st.cloakTimer > 0) {
        st.cloakTimer = Math.max(0, st.cloakTimer - dt);
        if (st.cloakTimer === 0) setCloaked(false);
      }

      // Keyboard movement or smooth pointer target seek
      let kx = 0;
      let ky = 0;
      if (st.keys.has('arrowleft') || st.keys.has('a')) kx -= 1;
      if (st.keys.has('arrowright') || st.keys.has('d')) kx += 1;
      if (st.keys.has('arrowup') || st.keys.has('w')) ky -= 1;
      if (st.keys.has('arrowdown') || st.keys.has('s')) ky += 1;

      const moveSpd = 148;
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        st.px = Math.max(20, Math.min(W - 20, st.px + (kx / len) * moveSpd * dt));
        st.py = Math.max(20, Math.min(H - 20, st.py + (ky / len) * moveSpd * dt));
        st.targetX = st.px;
        st.targetY = st.py;
      } else {
        const dx = st.targetX - st.px;
        const dy = st.targetY - st.py;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const step = Math.min(dist, moveSpd * dt);
          st.px += (dx / dist) * step;
          st.py += (dy / dist) * step;
        }
      }

      // Vault Painted Durasteel Floor + Tactical Schematic Grid
      paintBackdrop(ctx, W, H, 'durasteel', {
        dim: 0.56,
        tint: 'rgba(10, 26, 42, 0.34)',
        zoom: 1.03,
      });
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 30; gx < W; gx += 30) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 30; gy < H; gy += 30) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // 2 Rotating Security Holo-Cameras with volumetric cones
      const cams = [
        { x: W * 0.34, y: H * 0.5, angle: elapsed * 1.15, range: 112, fov: 0.48 },
        { x: W * 0.68, y: H * 0.5, angle: -elapsed * 1.25 + Math.PI, range: 112, fov: 0.48 },
      ];

      let detected = false;
      for (const cam of cams) {
        const inCone =
          st.cloakTimer <= 0 &&
          isPointInVisionCone(st.px, st.py, cam.x, cam.y, cam.angle, cam.fov, cam.range);
        if (inCone) detected = true;

        const coneGrad = ctx.createRadialGradient(cam.x, cam.y, 4, cam.x, cam.y, cam.range);
        coneGrad.addColorStop(0, inCone ? 'rgba(240, 113, 113, 0.55)' : 'rgba(224, 164, 62, 0.34)');
        coneGrad.addColorStop(1, inCone ? 'rgba(240, 113, 113, 0.05)' : 'rgba(224, 164, 62, 0.02)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(cam.x, cam.y);
        ctx.arc(cam.x, cam.y, cam.range, cam.angle - cam.fov, cam.angle + cam.fov);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = inCone ? 'rgba(240, 113, 113, 0.7)' : 'rgba(224, 164, 62, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#E0A43E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cam.x, cam.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = inCone ? '#F07171' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(cam.x + Math.cos(cam.angle) * 3, cam.y + Math.sin(cam.angle) * 3, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping Crimson Plasma Laser Tripwire
      const laserX = W * 0.51 + Math.sin(elapsed * 1.7) * (W * 0.2);
      const hitLaser =
        st.cloakTimer <= 0 && isPointNearSegment(st.px, st.py, laserX, 16, laserX, H - 16, 10);
      if (hitLaser) detected = true;

      drawGlowBolt(ctx, laserX, 14, laserX, H - 14, hitLaser ? '#FFFFFF' : '#F07171', 3.6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(laserX - 5, 8, 10, 6);
      ctx.fillRect(laserX - 5, H - 14, 10, 6);

      if (detected && !st.done) {
        st.alarm = Math.min(100, st.alarm + 58 * dt);
        if (Math.random() < 0.15) playDatapadTone('hazard');
      } else {
        st.alarm = Math.max(0, st.alarm - 12 * dt);
      }

      const alarmRound = Math.round(st.alarm);
      if (alarmRound !== lastAlarmUi) {
        lastAlarmUi = alarmRound;
        setAlarmPct(alarmRound);
      }

      if (st.alarm >= 100 && !st.done) {
        st.done = true;
        playDatapadTone('alert');
        const grabbed = st.cores.filter((c) => c.taken).length;
        onFinish(false, 20 + grabbed * 18);
        return;
      }

      // Draw & collect 3 Glowing Vault Data Cores
      let grabbedCount = 0;
      for (const c of st.cores) {
        if (!c.taken && Math.hypot(st.px - c.x, st.py - c.y) <= 18) {
          c.taken = true;
          playDatapadTone('credits');
        }
        if (c.taken) {
          grabbedCount += 1;
          continue;
        }
        const aura = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 18);
        aura.addColorStop(0, 'rgba(224, 164, 62, 0.48)');
        aura.addColorStop(1, 'rgba(224, 164, 62, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E0A43E';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - 10);
        ctx.lineTo(c.x + 10, c.y);
        ctx.lineTo(c.x, c.y + 10);
        ctx.lineTo(c.x - 10, c.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0B0F14';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CR', c.x, c.y + 3);
      }
      setCoresGrabbed(grabbedCount);

      // Extraction Airlock
      const exX = W - 44;
      const exY = H - 44;
      const exitOpen = grabbedCount >= 3;
      ctx.strokeStyle = exitOpen ? '#4EBA87' : '#475569';
      ctx.fillStyle = exitOpen ? 'rgba(78, 186, 135, 0.28)' : 'rgba(30, 41, 59, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(exX - 21, exY - 18, 42, 36, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = exitOpen ? '#7BE3B5' : '#94A3B8';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(exitOpen ? 'EXIT' : 'LOCK', exX, exY + 3);

      if (exitOpen && Math.hypot(st.px - exX, st.py - exY) <= 22 && !st.done) {
        st.done = true;
        playDatapadTone('victory');
        const score = Math.min(100, Math.max(78, Math.round(98 - st.alarm * 0.25)));
        onFinish(true, score);
        return;
      }

      // Draw Player Operative with EMP Cloak Shimmer Halo
      ctx.save();
      ctx.translate(st.px, st.py);
      if (st.cloakTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 14, elapsed * 3, elapsed * 3 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = st.cloakTimer > 0 ? 'rgba(56, 189, 248, 0.35)' : '#38BDF8';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      paintVignette(ctx, W, H, 0.44);
      paintCornerBevels(ctx, W, H, detected ? 'rgba(240, 113, 113, 0.72)' : 'rgba(56, 189, 248, 0.48)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    stateRef.current.targetX = ((e.clientX - rect.left) * e.currentTarget.width) / rect.width;
    stateRef.current.targetY = ((e.clientY - rect.top) * e.currentTarget.height) / rect.height;
    playDatapadTone('nav');
  };

  return (
    <div className="space-y-3" data-testid="laser-vault-heist-game">
      <RunMeter label="Cores" value={coresGrabbed} max={3}
        cue={coresGrabbed === 3 ? 'Head to the exit' : cloaked ? 'Cloak active' : cloakReady ? 'Cloak available' : 'Watch the sweeps'} alert={alarmPct >= 75} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#E0A43E] font-bold uppercase">
          Target Vault: {eraLore.syndicateRivals[1]} · {eraLore.cantinaVenue}
        </span>
        <span className="text-[#7DD3FC] uppercase">Droid Support: {eraLore.companionDroid}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          VAULT CORES: {coresGrabbed}/3 {coresGrabbed >= 3 ? '· EXTRACT AT EXIT!' : ''}
        </span>
        <span className={cloaked ? 'text-[#38BDF8] font-bold' : 'text-[#94A3B8]'}>
          EMP CLOAK: {cloaked ? 'ACTIVE' : cloakReady ? 'READY' : 'DEPLETED'}
        </span>
        <span className={alarmPct >= 60 ? 'text-[#F07171] font-bold' : 'text-[#E0A43E]'}>
          ALARM LEVEL: {alarmPct}%
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={290}
        onPointerDown={handleCanvasPointer}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#070E17] cursor-pointer block touch-none"
      />

      <div className="grid grid-cols-5 gap-1.5">
        <button
          type="button"
          onClick={() => nudgeStep(-42, 0)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          ← Left
        </button>
        <button
          type="button"
          onClick={() => nudgeStep(0, -42)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          ↑ Up
        </button>
        <button
          type="button"
          onClick={() => nudgeStep(0, 42)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          ↓ Down
        </button>
        <button
          type="button"
          onClick={() => nudgeStep(42, 0)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          Right →
        </button>
        <button
          type="button"
          disabled={!cloakReady || cloaked}
          onClick={activateCloak}
          className="min-h-[42px] rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07121C] disabled:opacity-35"
        >
          Cloak [Space]
        </button>
      </div>
    </div>
  );
};
