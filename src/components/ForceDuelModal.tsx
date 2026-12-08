import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, FastForward, Flame, Lock, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { CharacterState, ForceDuelSession } from '../engine/types';
import { checkForceDuelAccess } from '../engine/ageAndRoleGates';
import {
  autoResolveForceDuel,
  classifyExpansionDuelSwipe,
} from '../engine/combatInteractive';
import { getEraCombatLore } from '../engine/eraLoreProfile';
import {
  commitForceDuelOutcome,
  createForceDuelSession,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
  getEraDuelOpponents,
  resolveForceDuelRound,
} from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';
import { createStarfield, drawGlowBolt, drawHoloScanlinesAndBrackets, prefersReducedMotion } from './minigames/shared';
import {
  drawDuelistSprite,
  drawTempleDuelBackdrop,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type DuelAnimStance,
  type FloatingCanvasCallout,
} from './minigames/combatCanvasShared';

interface ForceDuelModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

interface DuelFeedbackFx {
  seq: number;
  damageDealt: number;
  damageTaken: number;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
}

function mapEnemyStanceToAnim(stance: ForceDuelSession['enemyStance']): DuelAnimStance {
  switch (stance) {
    case 'overhead':
      return 'high';
    case 'defensive_wall':
      return 'guard';
    case 'flurry':
      return 'whirl';
    case 'heavy_blow':
      return 'lunge';
    case 'force_surge':
      return 'force';
    default:
      return 'idle';
  }
}

export const ForceDuelModal: React.FC<ForceDuelModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [session, setSession] = useState<ForceDuelSession | null>(null);
  const [committedResultMsg, setCommittedResultMsg] = useState<string | null>(null);
  const [fx, setFx] = useState<DuelFeedbackFx | null>(null);
  const [shakeMode, setShakeMode] = useState<'crit' | 'heavy' | null>(null);
  const [saberLockActive, setSaberLockActive] = useState(false);
  const [saberLockProgress, setSaberLockProgress] = useState(50);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<ForceDuelSession | null>(null);
  sessionRef.current = session;
  const saberLockRef = useRef({ active: false, progress: 50, triggeredAtRound: -1 });
  saberLockRef.current.active = saberLockActive;
  saberLockRef.current.progress = saberLockProgress;

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    trail: Array<{ x: number; y: number }>;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    currX: 0,
    currY: 0,
    trail: [],
  });

  const animRef = useRef<{
    playerStance: DuelAnimStance;
    clashTimer: number;
    clashX: number;
    clashY: number;
    particles: CombatParticle[];
    shockwaves: CombatShockwave[];
    callouts: FloatingCanvasCallout[];
  }>({
    playerStance: 'guard',
    clashTimer: 0,
    clashX: 260,
    clashY: 118,
    particles: [],
    shockwaves: [],
    callouts: [],
  });

  const fxSeqRef = useRef(0);
  const fxTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setSession(null);
      setCommittedResultMsg(null);
      setFx(null);
      setShakeMode(null);
      setSaberLockActive(false);
      setSaberLockProgress(50);
    }
  }, [open, state.id]);

  const duelPhaseMeta = useMemo(() => {
    if (!session) return { phase: 1, label: 'Stance Read', hint: '' };
    if (saberLockActive) {
      return {
        phase: 2,
        label: 'SABER LOCK CLASH!',
        hint: 'Drag right or swipe rapidly to overpower the rival blade!',
      };
    }
    const enemyPct = (session.enemyHp / Math.max(1, session.enemyMaxHp)) * 100;
    if (enemyPct <= 40 || session.forcePool >= 40) {
      return {
        phase: 3,
        label: 'Force Surge Finisher',
        hint: 'Swipe Left-to-Right to strike, Up to Parry, Down-Right to Riposte, or Left for Force Surge!',
      };
    }
    return {
      phase: 1,
      label: 'Blade Parry & Guard Break',
      hint: 'Swipe across the arena along the countering blade arc (or tap a Form below).',
    };
  }, [session, saberLockActive]);

  const duelGate = checkForceDuelAccess(state);
  const exp = ensureGalacticExpansionState(state);
  const eraOpponents = getEraDuelOpponents(state.eraId);
  const lore = useMemo(
    () => getEraCombatLore(state.eraId, state.factionId),
    [state.eraId, state.factionId]
  );

  const commitFinalSession = (completed: ForceDuelSession) => {
    const committed = commitForceDuelOutcome(state, completed);
    setCommittedResultMsg(committed.message);
    onCommitState(committed.state, committed.message);
    playDatapadTone(completed.outcome === 'victory' ? 'victory' : 'alert');
  };

  const startDuel = (opponentId: string) => {
    if (!duelGate.allowed) {
      playDatapadTone('alert');
      return;
    }
    playDatapadTone('confirm');
    setCommittedResultMsg(null);
    setSaberLockActive(false);
    setSaberLockProgress(50);
    saberLockRef.current = { active: false, progress: 50, triggeredAtRound: -1 };
    animRef.current.particles = [];
    animRef.current.shockwaves = [];
    animRef.current.callouts = [];
    setSession(createForceDuelSession(state, opponentId));
  };

  const handleAction = (kind: 'form' | 'power', id: string) => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;
    const next = resolveForceDuelRound(cur, kind, id);
    if (next === cur) return;
    setSession(next);

    // Update animated stance + VFX sparks
    const anim = animRef.current;
    anim.playerStance =
      kind === 'power'
        ? 'force'
        : id === 'soresu'
          ? 'high'
          : id === 'makashi' || id === 'ataru'
            ? 'lunge'
            : id === 'vaapad' || id === 'shien'
              ? 'whirl'
              : 'guard';
    anim.clashTimer = 0.42;
    anim.clashX = 340;
    anim.clashY = 160;

    const latest = next.log[0];
    if (latest) {
      const sparkCol = kind === 'power' ? '#C084FC' : latest.playerCritical ? '#FDE047' : cur.bladeHex;
      spawnBurstParticles(anim.particles, 340, 160, sparkCol, latest.playerCritical ? 28 : 18, 165);
      anim.shockwaves.push({
        x: 340,
        y: 160,
        radius: 10,
        maxRadius: latest.playerCritical || kind === 'power' ? 54 : 34,
        life: 0.36,
        maxLife: 0.36,
        color: sparkCol,
      });
      anim.callouts.push({
        x: 345,
        y: 86,
        vy: -26,
        text: latest.playerCritical
          ? `CRITICAL -${latest.damageDealt}!`
          : latest.countered
            ? `PARRY -${latest.damageDealt}`
            : `-${latest.damageDealt}`,
        color: latest.playerCritical ? '#FDE68A' : latest.countered ? '#86EFAC' : '#BAE6FD',
        life: 0.9,
        maxLife: 0.9,
      });

      fxSeqRef.current += 1;
      const seq = fxSeqRef.current;
      setFx({
        seq,
        damageDealt: latest.damageDealt,
        damageTaken: latest.damageTaken,
        countered: latest.countered,
        playerCritical: latest.playerCritical,
        enemyCritical: latest.enemyCritical,
      });
      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = window.setTimeout(() => {
        setFx((prev) => (prev?.seq === seq ? null : prev));
      }, 760);

      if (latest.playerCritical || latest.enemyCritical) {
        const mode = latest.enemyCritical ? 'heavy' : 'crit';
        setShakeMode(null);
        window.requestAnimationFrame(() => setShakeMode(mode));
        if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = window.setTimeout(() => setShakeMode(null), 440);
      }

      playDatapadTone(
        latest.playerCritical || latest.countered
          ? 'victory'
          : latest.enemyCritical
            ? 'alert'
            : kind === 'power'
              ? 'force'
              : 'duel'
      );
    }

    // Trigger Phase 2 Saber Lock mid-duel when rival drops below 60% HP once
    if (
      next.outcome === 'ongoing' &&
      next.enemyHp <= next.enemyMaxHp * 0.6 &&
      saberLockRef.current.triggeredAtRound < 0
    ) {
      saberLockRef.current.triggeredAtRound = next.round;
      setSaberLockProgress(48);
      setSaberLockActive(true);
      anim.callouts.push({
        x: 260,
        y: 66,
        vy: -14,
        text: 'SABER LOCK!',
        color: '#E0A43E',
        life: 1.0,
        maxLife: 1.0,
      });
    }

    if (next.outcome !== 'ongoing') {
      setSaberLockActive(false);
      commitFinalSession(next);
    }
  };

  const handleQuickDuel = () => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;
    setSaberLockActive(false);
    const resolved = autoResolveForceDuel(cur);
    setSession(resolved);
    commitFinalSession(resolved);
  };

  // 60fps Animated Duel Arena Canvas
  useEffect(() => {
    if (!open || !session) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    const stars = createStarfield(canvas.width, canvas.height, 40);
    let time = 0;
    let lastNow = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      time += dt;

      const cur = sessionRef.current;
      if (!cur) return;
      const W = canvas.width;
      const H = canvas.height;
      const anim = animRef.current;

      if (anim.clashTimer > 0) {
        anim.clashTimer = Math.max(0, anim.clashTimer - dt);
      }

      // Passive enemy pushback during Saber Lock
      if (saberLockRef.current.active && cur.outcome === 'ongoing') {
        const nextLock = Math.max(0, saberLockRef.current.progress - 11 * dt);
        saberLockRef.current.progress = nextLock;
        setSaberLockProgress(Math.round(nextLock));
        if (nextLock <= 6) {
          setSaberLockActive(false);
          const fallbackForm = EXPANSION_CATALOG.lightsaberForms[0];
          handleAction('form', fallbackForm.id);
        }
      }

      drawTempleDuelBackdrop(ctx, W, H, stars, time, cur.opponentAlignment === 'dark');

      const clashShift = saberLockRef.current.active ? 54 : anim.clashTimer > 0 ? 48 : 0;
      const playerX = 128 + clashShift;
      const enemyX = W - 128 - clashShift;
      const duelistY = H - 72;

      const enemyAnim = mapEnemyStanceToAnim(cur.enemyStance);
      const rivalBladeHex = cur.opponentAlignment === 'dark' ? '#EF4444' : '#38BDF8';

      // Rival Attack Telegraph Vector Arc
      if (cur.outcome === 'ongoing' && !saberLockRef.current.active) {
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 113, 113, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        if (cur.enemyStance === 'overhead') {
          ctx.moveTo(enemyX - 24, duelistY - 56);
          ctx.quadraticCurveTo(W / 2, 24, playerX + 24, duelistY - 10);
        } else if (cur.enemyStance === 'flurry' || cur.enemyStance === 'heavy_blow') {
          ctx.moveTo(enemyX - 24, duelistY + 12);
          ctx.lineTo(playerX + 26, duelistY + 12);
        } else {
          ctx.moveTo(enemyX - 30, duelistY - 26);
          ctx.lineTo(playerX + 26, duelistY - 26);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      drawDuelistSprite(
        ctx,
        playerX,
        duelistY,
        1,
        cur.bladeHex || '#38BDF8',
        anim.clashTimer > 0 || saberLockRef.current.active ? anim.playerStance : 'guard',
        '#142C44',
        '#38BDF8',
        time
      );

      drawDuelistSprite(
        ctx,
        enemyX,
        duelistY,
        -1,
        rivalBladeHex,
        enemyAnim,
        cur.opponentAlignment === 'dark' ? '#2D1118' : '#1E293B',
        rivalBladeHex,
        time
      );

      // Center Saber Lock Energy Orb
      if (saberLockRef.current.active) {
        const lockX = playerX + 54 + ((saberLockRef.current.progress - 50) / 50) * 34;
        const lockY = duelistY - 18;
        const orbGrad = ctx.createRadialGradient(lockX, lockY, 2, lockX, lockY, 28);
        orbGrad.addColorStop(0, '#FFFFFF');
        orbGrad.addColorStop(0.45, '#FDE047');
        orbGrad.addColorStop(1, 'rgba(224, 164, 62, 0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(lockX, lockY, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText(`PUSH RIGHT! ${Math.round(saberLockRef.current.progress)}%`, W / 2, 34);
      }

      // Live Finger Swipe Blade Trail
      const trail = dragRef.current.trail;
      if (dragRef.current.active && trail.length >= 2) {
        for (let i = 1; i < trail.length; i++) {
          drawGlowBolt(
            ctx,
            trail[i - 1].x,
            trail[i - 1].y,
            trail[i].x,
            trail[i].y,
            cur.bladeHex || '#38BDF8',
            4.5
          );
        }
      }

      updateAndDrawCombatVfx(ctx, dt, anim.particles, anim.shockwaves, anim.callouts);
      drawHoloScanlinesAndBrackets(
        ctx,
        W,
        H,
        saberLockRef.current.active ? 'rgba(224, 164, 62, 0.55)' : 'rgba(56, 189, 248, 0.35)'
      );
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, session?.id]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasPoint(e);
    dragRef.current = {
      active: true,
      startX: pt.x,
      startY: pt.y,
      currX: pt.x,
      currY: pt.y,
      trail: [pt],
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pt = toCanvasPoint(e);
    const prevX = dragRef.current.currX;
    dragRef.current.currX = pt.x;
    dragRef.current.currY = pt.y;
    dragRef.current.trail = [...dragRef.current.trail.slice(-10), pt];

    // During Saber Lock, swiping right rapidly pushes the beam orb!
    if (saberLockRef.current.active && pt.x - prevX > 4) {
      const nextLock = Math.min(100, saberLockRef.current.progress + (pt.x - prevX) * 0.48);
      saberLockRef.current.progress = nextLock;
      setSaberLockProgress(Math.round(nextLock));
      spawnBurstParticles(animRef.current.particles, 260, 128, '#FDE047', 4, 90);
      if (nextLock >= 100) {
        setSaberLockActive(false);
        playDatapadTone('victory');
        const cur = sessionRef.current;
        if (cur) {
          const counterForm =
            EXPANSION_CATALOG.lightsaberForms.find((f) => f.countersStance === cur.enemyStance) ??
            EXPANSION_CATALOG.lightsaberForms[6];
          handleAction('form', counterForm.id);
        }
      }
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pt = toCanvasPoint(e);
    const dx = pt.x - dragRef.current.startX;
    const dy = pt.y - dragRef.current.startY;
    dragRef.current.active = false;
    dragRef.current.trail = [];
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const cur = sessionRef.current;
    if (!cur || cur.outcome !== 'ongoing') return;

    if (saberLockRef.current.active) {
      const boost = dx > 12 ? 22 : 12;
      const nextLock = Math.min(100, saberLockRef.current.progress + boost);
      saberLockRef.current.progress = nextLock;
      setSaberLockProgress(Math.round(nextLock));
      playDatapadTone('duel');
      if (nextLock >= 100) {
        setSaberLockActive(false);
        const counterForm =
          EXPANSION_CATALOG.lightsaberForms.find((f) => f.countersStance === cur.enemyStance) ??
          EXPANSION_CATALOG.lightsaberForms[6];
        handleAction('form', counterForm.id);
      }
      return;
    }

    const picked = classifyExpansionDuelSwipe(dx, dy, cur.enemyStance, cur.forcePool);
    handleAction(picked.kind, picked.id);
  };

  if (!open) return null;

  const containerShakeClass =
    shakeMode === 'heavy'
      ? 'combat-shake-heavy'
      : shakeMode === 'crit'
        ? 'combat-shake-crit'
        : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lightsaber and Force Duel Arena"
      data-testid="force-duel-modal"
      data-cinema-theme="force_vision"
      className="fixed inset-0 z-50 flex flex-col bg-[#05080F] text-white h-[100dvh] w-full overflow-hidden"
    >
      <div
        className={`cinema-enter-force w-full max-w-6xl mx-auto h-full flex flex-col bg-[#080D16] sm:border-x sm:border-[#1E2B3D] overflow-hidden transition-transform duration-150 ${containerShakeClass}`}
      >
        {breadcrumbBar}
        {/* Header */}
        <header className="cinema-header-kyber shrink-0 border-b border-[#1C2736] bg-[#0C1320] px-3.5 py-2.5 sm:px-5 flex items-center justify-between gap-2.5 overflow-hidden">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {lore.eraLabel} · {lore.duelArena} · Won {exp.duelStats.duelsWon}/{exp.duelStats.duelsFought} · Mastered{' '}
              {exp.duelStats.masteredFormIds.length}/7
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              {lore.duelWeaponTerm} &amp; Force Duel Arena
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {session && session.outcome === 'ongoing' && (
              <button
                type="button"
                data-testid="duel-quick-play-btn"
                onClick={handleQuickDuel}
                className="min-h-[36px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#102233] text-[#7DD3FC] text-[11px] font-semibold hover:bg-[#173047] inline-flex items-center gap-1.5"
              >
                <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quick Duel</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSession(null);
                onClose();
              }}
              aria-label="Close Force Duel Arena"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-3.5 py-3.5 sm:px-5 space-y-3.5">
          {!session && (
            <div className="space-y-4">
              {!duelGate.allowed && (
                <div
                  data-testid="force-duel-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{duelGate.reason}</span>
                </div>
              )}

              <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-1.5">
                <div className="text-sm font-semibold text-white">Choose Your Era Duelist</div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Swipe your lightsaber directly across the arena Canvas to parry incoming strikes, win mid-fight Saber Locks, and unleash Force Powers—or tap any Form directly.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {eraOpponents.map((opp) => (
                  <div
                    key={opp.id}
                    className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white">{opp.name}</h3>
                        <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                          +{opp.rewardCredits.toLocaleString()} cr
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {opp.title} · {opp.maxHp} Vitality · {opp.alignmentFlavor === 'dark' ? 'Dark Side' : 'Light Side'}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`start-duel-${opp.id}`}
                      disabled={!duelGate.allowed}
                      onClick={() => startDuel(opp.id)}
                      className="min-h-[44px] w-full rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
                    >
                      {duelGate.allowed ? (
                        <Swords className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Lock className="w-4 h-4" aria-hidden="true" />
                      )}
                      {duelGate.allowed ? 'Ignite Blade & Challenge' : `Requires Age ${duelGate.minAge ?? 16}+`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {session && (
            <div data-testid="force-duel-arena" className="space-y-3">
              {/* Dual Combatant Telemetry Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3 space-y-1.5 transition-colors duration-200 ${
                    fx && fx.damageTaken > 0 ? 'combat-flash-incoming' : ''
                  }`}
                >
                  {fx && fx.damageTaken > 0 && (
                    <span
                      key={`duel-p-fx-${fx.seq}`}
                      className="combat-popup-float pointer-events-none absolute -top-2.5 right-3 font-mono-tabular text-xs font-bold px-2 py-0.5 rounded bg-[#2A1015]/95 border border-[#F87171] text-[#FCA5A5]"
                    >
                      {fx.enemyCritical ? `CRIT -${fx.damageTaken}` : `-${fx.damageTaken}`}
                    </span>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: session.bladeHex }}
                      />
                      {session.weaponName}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      HP {session.playerHp}/{session.playerMaxHp}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#1B2534] overflow-hidden">
                    <div
                      className="h-full bg-[#38BDF8] transition-all duration-200"
                      style={{ width: `${Math.round((session.playerHp / session.playerMaxHp) * 100)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#94A3B8]">
                    <span>
                      Force Pool:{' '}
                      <strong className="text-[#C4B5FD]">
                        {session.forcePool}/{session.maxForcePool}
                      </strong>
                    </span>
                    <span>
                      Round {session.round}/{session.maxRounds}
                    </span>
                  </div>
                </div>

                <div
                  className={`relative rounded-xl border border-[#243449] bg-[#101824] p-3 space-y-1.5 transition-colors duration-200 ${
                    fx
                      ? fx.playerCritical
                        ? 'combat-flash-crit'
                        : fx.damageDealt > 0
                          ? 'combat-flash-outgoing'
                          : ''
                      : ''
                  }`}
                >
                  {fx && fx.damageDealt > 0 && (
                    <span
                      key={`duel-e-fx-${fx.seq}`}
                      className={`combat-popup-float pointer-events-none absolute -top-2.5 right-3 font-mono-tabular text-xs font-bold px-2 py-0.5 rounded border ${
                        fx.playerCritical
                          ? 'bg-[#2A1F0A]/95 border-[#E0A43E] text-[#FDE68A]'
                          : fx.countered
                            ? 'bg-[#0C261C]/95 border-[#4EBA87] text-[#86EFAC]'
                            : 'bg-[#101E2E]/95 border-[#38BDF8]/60 text-[#BAE6FD]'
                      }`}
                    >
                      {fx.playerCritical
                        ? `CRIT -${fx.damageDealt}`
                        : fx.countered
                          ? `COUNTER -${fx.damageDealt}`
                          : `-${fx.damageDealt}`}
                    </span>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#FCA5A5]">{session.opponentName}</span>
                    <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                      HP {session.enemyHp}/{session.enemyMaxHp}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#1B2534] overflow-hidden">
                    <div
                      className="h-full bg-[#EF4444] transition-all duration-200"
                      style={{ width: `${Math.round((session.enemyHp / session.enemyMaxHp) * 100)}%` }}
                    />
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {session.opponentTitle}
                  </div>
                </div>
              </div>

              {/* Animated 60fps Star Wars Duel Canvas */}
              <div className="rounded-xl border border-[#28394E] bg-[#090F18] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tabular text-[11px] text-[#E0A43E] font-semibold">
                    PHASE {duelPhaseMeta.phase}/3 · {duelPhaseMeta.label}
                  </span>
                  {session.outcome === 'ongoing' && (
                    <span className="inline-flex items-center gap-1.5 text-[#FBBF24] text-[11px] font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{session.enemyStanceLabel}</span>
                    </span>
                  )}
                </div>

                <canvas
                  ref={canvasRef}
                  width={680}
                  height={300}
                  data-testid="force-duel-canvas"
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerCancel={() => {
                    dragRef.current.active = false;
                    dragRef.current.trail = [];
                  }}
                  className="w-full rounded-xl border border-[#253549] bg-[#060B12] cursor-crosshair block touch-none"
                />

                {saberLockActive && (
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-[#1B2534] overflow-hidden border border-[#E0A43E]/40">
                      <div
                        className="h-full bg-gradient-to-r from-[#38BDF8] to-[#FDE047] transition-all duration-75"
                        style={{ width: `${saberLockProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-[#CBD5E1]">
                  {session.outcome === 'ongoing'
                    ? `${duelPhaseMeta.hint} (${session.enemyStanceWarning})`
                    : 'Duel concluded.'}
                </p>
              </div>

              {session.outcome === 'ongoing' ? (
                <>
                  {/* Compact Forms I-VII Grid (Accessible Fallback) */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>Lightsaber Forms (I–VII)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {EXPANSION_CATALOG.lightsaberForms.map((form) => {
                        const affordable =
                          form.forceDelta >= 0 || session.forcePool >= Math.abs(form.forceDelta);
                        const isCounter = form.countersStance === session.enemyStance;
                        return (
                          <button
                            key={form.id}
                            type="button"
                            data-testid={`duel-form-${form.id}`}
                            disabled={!affordable}
                            onClick={() => handleAction('form', form.id)}
                            className={`min-h-[48px] p-2.5 rounded-xl border text-left transition-all active:scale-[0.99] ${
                              !affordable
                                ? 'border-[#1B2534] bg-[#0D131D] opacity-50 cursor-not-allowed'
                                : isCounter
                                  ? 'border-[#E0A43E] bg-[#1B1A12] hover:bg-[#242116]'
                                  : 'border-[#233246] bg-[#101824] hover:border-[#3A5270]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">
                                {form.numeral} · {form.name}
                              </span>
                              <span className="font-mono-tabular text-[11px] text-[#C4B5FD]">
                                {form.forceDelta >= 0
                                  ? `+${form.forceDelta} Force`
                                  : `${form.forceDelta} Force`}
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[10px] text-[#94A3B8] mt-0.5">
                              Dmg ~{form.baseDamage + session.playerBonusAttack} · Mit {form.defenseMitigation}%
                              {isCounter ? ' · COUNTER ADVANTAGE' : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Force Powers */}
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C4B5FD]" aria-hidden="true" />
                      <span>Active Force Powers</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {EXPANSION_CATALOG.duelForcePowers.map((power) => {
                        const affordable = session.forcePool >= power.cost;
                        return (
                          <button
                            key={power.id}
                            type="button"
                            data-testid={`duel-power-${power.id}`}
                            disabled={!affordable}
                            onClick={() => handleAction('power', power.id)}
                            className={`min-h-[50px] p-2 rounded-xl border text-left transition-colors ${
                              affordable
                                ? 'border-[#4C3A72] bg-[#161228] hover:border-[#A855F7]'
                                : 'border-[#1B2534] bg-[#0D131D] opacity-45 cursor-not-allowed'
                            }`}
                          >
                            <div className="text-xs font-semibold text-white">{power.name}</div>
                            <div className="font-mono-tabular text-[10px] text-[#C4B5FD] mt-0.5">
                              -{power.cost} Force · {power.damage} Dmg
                              {power.heal > 0 ? ` · +${power.heal} HP` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div
                  data-testid="force-duel-aar"
                  className={`rounded-xl border p-4 space-y-3 ${
                    session.outcome === 'victory'
                      ? 'border-[#2E6F52] bg-[#0D1E19]'
                      : 'border-[#7F2929] bg-[#211116]'
                  }`}
                >
                  <div className="font-mono-tabular text-xs font-semibold text-[#E0A43E] inline-flex items-center gap-1.5">
                    <Flame className="w-4 h-4" aria-hidden="true" />
                    {session.outcome === 'victory' ? 'DUEL VICTORIOUS' : 'DUEL DEFEATED'}
                  </div>
                  <p className="text-sm font-semibold text-white">
                    {committedResultMsg ?? 'Duel resolved.'}
                  </p>
                  <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap gap-x-4 gap-y-1">
                    <span>Dealt: {session.totalDamageDealt}</span>
                    <span>Taken: {session.totalDamageTaken}</span>
                    <span>Counters: {session.countersLanded}</span>
                    <span>Crits: {session.criticalHitsLanded}</span>
                    <span>
                      Alignment Shift:{' '}
                      {session.alignmentShiftTotal >= 0
                        ? `+${session.alignmentShiftTotal} Light`
                        : `${session.alignmentShiftTotal} Dark`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSession(null)}
                      className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold"
                    >
                      Challenge Another Duelist
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSession(null);
                        onClose();
                      }}
                      className="min-h-[44px] px-4 rounded-lg border border-[#243449] bg-[#101824] text-xs font-semibold text-[#CBD5E1]"
                    >
                      Return to Datapad
                    </button>
                  </div>
                </div>
              )}

              {/* Duel Log */}
              {session.log.length > 0 && (
                <div className="rounded-xl border border-[#1B2635] bg-[#0E1520] p-2.5 space-y-1 max-h-24 overflow-y-auto overscroll-y-contain touch-pan-y">
                  {session.log.slice(0, 4).map((entry) => (
                    <div
                      key={`duel-log-${entry.round}-${entry.actionName}`}
                      className="text-xs text-[#CBD5E1] border-b last:border-b-0 border-[#182230] pb-1 last:pb-0"
                    >
                      <span className="font-mono-tabular text-[11px] text-[#64748B] mr-1.5">
                        R{entry.round}
                      </span>
                      {entry.summary}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
