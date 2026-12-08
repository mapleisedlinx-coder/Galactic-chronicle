import React, { useEffect, useRef } from 'react';
import {
  Crosshair,
  Flame,
  Shield,
  Sparkles,
  Trophy,
  Zap,
  Target,
  Bomb,
  FileText,
  Rocket,
  Award,
  CheckCircle2,
  X,
} from 'lucide-react';
import type {
  CombatArenaHazard,
  CombatLootDrop,
  CombatMomentumState,
  CombatPhaseTwist,
  HazardIconKind,
  TimingStrikeResult,
} from '../engine/combatOverhaul';
import {
  drawArenaPropNode,
  drawDuelistSprite,
  drawSlashArcs,
  drawTatooineDesertBackdrop,
  drawTempleDuelBackdrop,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type CombatSlashArc,
  type DuelAnimStance,
  type FloatingCanvasCallout,
} from './minigames/combatCanvasShared';
import {
  createStarfield,
  drawGlowBolt,
  drawPlayerStarfighterSprite,
  drawSpaceBackdrop,
  drawTieFighterSprite,
  drawTrooperSprite,
  type StarParticle,
} from './minigames/shared';

function getHazardIcon(kind: HazardIconKind) {
  switch (kind) {
    case 'reactor':
      return <Zap className="w-4 h-4 shrink-0" />;
    case 'kyber':
      return <Sparkles className="w-4 h-4 shrink-0" />;
    case 'shield':
      return <Shield className="w-4 h-4 shrink-0" />;
    case 'detonator':
      return <Flame className="w-4 h-4 shrink-0" />;
    case 'snare':
      return <Target className="w-4 h-4 shrink-0" />;
    case 'mine':
      return <Bomb className="w-4 h-4 shrink-0" />;
    case 'dossier':
      return <FileText className="w-4 h-4 shrink-0" />;
    case 'thruster':
      return <Rocket className="w-4 h-4 shrink-0" />;
  }
}

// ============================================================================
// 1. INTERACTIVE STRIKE / PARRY TIMING BAR
// ============================================================================

interface CombatTimingBarProps {
  enabled: boolean;
  onToggle: (next: boolean) => void;
  cursorRef: React.MutableRefObject<number>;
  lastResult: TimingStrikeResult | null;
  paused?: boolean;
  speed?: number; // oscillations per second (default ~1.05)
  label?: string;
}

export const CombatTimingBar: React.FC<CombatTimingBarProps> = ({
  enabled,
  onToggle,
  cursorRef,
  lastResult,
  paused = false,
  speed = 1.05,
  label = 'Strike Timing',
}) => {
  const markerRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<number>(Math.random() * Math.PI * 2);

  useEffect(() => {
    if (!enabled || paused) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      phaseRef.current += dt * speed * Math.PI * 2;
      // Smooth ping-pong 4..96
      const pos = 50 + Math.sin(phaseRef.current) * 46;
      cursorRef.current = pos;
      if (markerRef.current) {
        markerRef.current.style.left = `${pos}%`;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [enabled, paused, speed, cursorRef]);

  return (
    <div className="bg-[#0B121D] border border-[#243449] rounded-xl px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#E2E8F0] whitespace-nowrap">
            {label}
          </span>
          {lastResult && enabled && (
            <span
              className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#101A29] border border-[#2C3F59] whitespace-nowrap truncate"
              style={{ color: lastResult.accentHex }}
            >
              {lastResult.label}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onToggle(!enabled)}
          className={`min-h-[32px] px-2.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
            enabled
              ? 'bg-amber-950/60 border-amber-500/50 text-amber-200 hover:bg-amber-900/70'
              : 'bg-[#101824] border-[#243449] text-[#94A3B8] hover:text-white'
          }`}
        >
          {enabled ? 'Timing: ON' : 'Timing: OFF'}
        </button>
      </div>

      {enabled ? (
        <div className="relative h-5 rounded-md bg-[#060A12] border border-[#243449] overflow-hidden select-none">
          {/* Focused Green Band (30..70%) */}
          <div
            className="absolute inset-y-0 bg-emerald-500/20 border-x border-emerald-500/35"
            style={{ left: '30%', width: '40%' }}
          />
          {/* Perfect Gold Crit Sweet Spot (43..57%) */}
          <div
            className="absolute inset-y-0 bg-amber-400/35 border-x border-amber-300/80"
            style={{ left: '43%', width: '14%' }}
          />
          {/* Center hairline */}
          <div className="absolute inset-y-0 left-1/2 w-[1px] bg-amber-200/80" />

          {/* Moving cursor */}
          <div
            ref={markerRef}
            className="absolute top-0 bottom-0 w-2 -ml-1 rounded-sm bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]"
            style={{ left: `${cursorRef.current}%` }}
          />

          <div className="absolute inset-0 flex items-center justify-between px-2 pointer-events-none text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>HIT</span>
            <span className="text-amber-200 drop-shadow">CRIT</span>
            <span>HIT</span>
          </div>
        </div>
      ) : (
        <p className="text-[10px] text-[#94A3B8]">
          Auto-strike mode active — tap Timing: ON anytime for bonus crits &amp; momentum.
        </p>
      )}
    </div>
  );
};

// ============================================================================
// 2. COMBO MOMENTUM METER & OVERDRIVE FINISHER BUTTON
// ============================================================================

interface CombatMomentumBarProps {
  momentum: CombatMomentumState;
  onTriggerOverdrive: () => void;
  overdriveLabel?: string;
  disabled?: boolean;
}

export const CombatMomentumBar: React.FC<CombatMomentumBarProps> = ({
  momentum,
  onTriggerOverdrive,
  overdriveLabel = 'Overdrive Finisher',
  disabled = false,
}) => {
  return (
    <div className="bg-[#0B121D] border border-[#243449] rounded-xl px-3 py-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Zap
            className={`w-3.5 h-3.5 shrink-0 ${
              momentum.overdriveReady ? 'text-amber-300' : 'text-sky-400'
            }`}
          />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#E2E8F0] whitespace-nowrap">
            Momentum
          </span>
          {momentum.streak >= 2 && (
            <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 tabular-nums whitespace-nowrap">
              {momentum.streak}x Chain
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono font-bold tabular-nums text-[#E2E8F0] whitespace-nowrap">
          {momentum.meter}%
        </span>
      </div>

      <div className="h-2 w-full rounded-full bg-[#060A12] border border-[#1E2C3E] overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${
            momentum.overdriveReady
              ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400'
              : 'bg-gradient-to-r from-sky-500 to-cyan-300'
          }`}
          style={{ width: `${Math.max(0, Math.min(100, momentum.meter))}%` }}
        />
      </div>

      {momentum.overdriveReady && (
        <button
          type="button"
          disabled={disabled}
          onClick={onTriggerOverdrive}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-[#090D12] font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(245,158,11,0.4)] hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{overdriveLabel}</span>
          <Zap className="w-4 h-4 shrink-0" />
        </button>
      )}
    </div>
  );
};

// ============================================================================
// 3. INTERACTIVE ARENA HAZARDS / BATTLEFIELD PROPS
// ============================================================================

interface CombatArenaHazardStripProps {
  hazards: CombatArenaHazard[];
  onTrigger: (hazard: CombatArenaHazard) => void;
  disabled?: boolean;
}

export const CombatArenaHazardStrip: React.FC<CombatArenaHazardStripProps> = ({
  hazards,
  onTrigger,
  disabled = false,
}) => {
  if (!hazards.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {hazards.map((hz) => (
        <button
          key={hz.id}
          type="button"
          disabled={disabled || hz.used}
          onClick={() => onTrigger(hz)}
          className={`min-h-[46px] px-2.5 py-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
            hz.used
              ? 'bg-[#090E16] border-[#1A2535] text-[#64748B] opacity-60 cursor-not-allowed'
              : 'bg-[#101824] border-[#243449] hover:border-amber-400/70 hover:bg-[#152234] text-[#F1F5F9] active:scale-[0.98]'
          }`}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
            style={{
              borderColor: hz.used ? '#334155' : `${hz.accentHex}66`,
              backgroundColor: hz.used ? '#0F172A' : `${hz.accentHex}1F`,
              color: hz.used ? '#64748B' : hz.accentHex,
            }}
          >
            {hz.used ? <CheckCircle2 className="w-4 h-4" /> : getHazardIcon(hz.iconKind)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold leading-tight truncate">
              {hz.name}
            </div>
            <div
              className="text-[10px] font-semibold leading-tight truncate"
              style={{ color: hz.used ? '#64748B' : hz.accentHex }}
            >
              {hz.used ? 'Triggered' : hz.effectLabel}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
};

// ============================================================================
// 4. DRAMATIC CLASH CUT-IN & MID-BATTLE TWIST OVERLAY
// ============================================================================

export interface ClashCutInBanner {
  id: string;
  headline: string;
  speaker: string;
  narrative: string;
  effectTag: string;
  counterHint?: string;
  accentHex: string;
}

export function phaseTwistToCutIn(twist: CombatPhaseTwist): ClashCutInBanner {
  return {
    id: `${twist.id}_${Date.now()}`,
    headline: twist.headline,
    speaker: twist.speaker,
    narrative: twist.narrative,
    effectTag: twist.effectTag,
    counterHint: twist.counterHint,
    accentHex: twist.accentHex,
  };
}

interface CombatClashCutInProps {
  banner: ClashCutInBanner | null;
  onDismiss: () => void;
  autoDismissMs?: number;
}

export const CombatClashCutIn: React.FC<CombatClashCutInProps> = ({
  banner,
  onDismiss,
  autoDismissMs = 2600,
}) => {
  useEffect(() => {
    if (!banner || autoDismissMs <= 0) return;
    const t = window.setTimeout(onDismiss, autoDismissMs);
    return () => window.clearTimeout(t);
  }, [banner, autoDismissMs, onDismiss]);

  if (!banner) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      onClick={onDismiss}
      className="fixed inset-x-0 top-14 z-[95] px-3 flex justify-center pointer-events-auto cursor-pointer"
    >
      <div
        className="combat-cutin-enter w-full max-w-md rounded-xl border-2 bg-[#070B13] shadow-[0_18px_50px_rgba(0,0,0,0.95)] overflow-hidden"
        style={{ borderColor: banner.accentHex }}
      >
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, transparent, ${banner.accentHex}, #FFFFFF, ${banner.accentHex}, transparent)`,
          }}
        />
        <div className="p-3.5 space-y-1.5 bg-[#080D16]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div
                className="text-[10px] font-black uppercase tracking-[0.16em]"
                style={{ color: banner.accentHex }}
              >
                {banner.speaker} · {banner.effectTag}
              </div>
              <div className="text-base sm:text-lg font-black uppercase tracking-tight text-white leading-tight">
                {banner.headline}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              aria-label="Dismiss battle alert"
              className="p-1.5 rounded-lg bg-[#101824] border border-[#243449] text-[#CBD5E1] hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-[#E2E8F0] leading-snug">{banner.narrative}</p>
          {banner.counterHint && (
            <div className="text-[11px] font-semibold text-amber-200 bg-[#101824] border border-[#2B3E57] rounded-lg px-2.5 py-1.5">
              Tactic: {banner.counterHint}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. VICTORY COMBAT LOOT DROPS CARD
// ============================================================================

interface CombatLootCardProps {
  drops: CombatLootDrop[];
}

export const CombatLootCard: React.FC<CombatLootCardProps> = ({ drops }) => {
  if (!drops.length) return null;

  return (
    <div className="bg-[#0B121D] border border-amber-500/45 rounded-xl p-3 space-y-2 text-left">
      <div className="flex items-center gap-2">
        <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="text-xs font-black uppercase tracking-wider text-amber-200">
          Combat Spoils Recovered
        </span>
      </div>
      <div className="space-y-2">
        {drops.map((drop) => {
          const isLeg = drop.rarity === 'legendary';
          const isRare = drop.rarity === 'rare';
          const badgeCls = isLeg
            ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
            : isRare
              ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
              : 'bg-[#182232] border-[#33465E] text-[#CBD5E1]';
          return (
            <div
              key={drop.id}
              className="rounded-lg bg-[#101824] border border-[#243449] p-2.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white truncate">
                  {drop.title}
                </span>
                <span
                  className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border whitespace-nowrap flex items-center gap-1 ${badgeCls}`}
                >
                  {isLeg && <Award className="w-3 h-3" />}
                  {drop.rarity}
                </span>
              </div>
              <p className="text-[11px] text-[#CBD5E1] leading-snug">
                {drop.description}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-mono tabular-nums">
                <span className="text-amber-300 font-bold">
                  +{drop.credits.toLocaleString()} cr
                </span>
                {drop.statKey && drop.statDelta ? (
                  <span className="text-emerald-300 font-bold">
                    +{drop.statDelta} {drop.statKey === 'forceLevel' ? 'Force' : drop.statKey.toUpperCase()}
                  </span>
                ) : null}
                {drop.factionRepDelta ? (
                  <span className="text-sky-300 font-bold">
                    +{drop.factionRepDelta} Rep
                  </span>
                ) : null}
              </div>
              {drop.trophyGear && (
                <div className="mt-1 px-2 py-1 rounded bg-amber-950/50 border border-amber-500/40 text-[10px] text-amber-200">
                  ★ Trophy Added to Gear: <strong>{drop.trophyGear.itemName}</strong> (+{drop.trophyGear.annualStipend} cr/yr)
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 6. MULTI-MODE 60FPS ANIMATED BATTLE STAGE CANVAS (SHOWDOWN & BOUNTY)
// ============================================================================

export type ShowdownCanvasTheme = 'duel' | 'blockade' | 'senate' | 'sabacc' | 'bounty';

export interface ShowdownCanvasPulse {
  seq: number;
  actor: 'player' | 'enemy' | 'hazard' | 'overdrive';
  damage?: number;
  label?: string;
  color?: string;
  stageX?: number;
  stageY?: number;
}

interface ShowdownBattleCanvasProps {
  mode: ShowdownCanvasTheme;
  playerName: string;
  enemyName: string;
  playerHpPct: number;
  enemyHpPct: number;
  hazards: CombatArenaHazard[];
  pulse: ShowdownCanvasPulse | null;
  darkTheme?: boolean;
  onHazardCanvasTap?: (hazard: CombatArenaHazard) => void;
}

interface ActiveBolt {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  speed: number;
  color: string;
  width: number;
}

export const ShowdownBattleCanvas: React.FC<ShowdownBattleCanvasProps> = ({
  mode,
  playerName,
  enemyName,
  playerHpPct,
  enemyHpPct,
  hazards,
  pulse,
  darkTheme = false,
  onHazardCanvasTap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const starsRef = useRef<StarParticle[]>(createStarfield(46, 480, 180));
  const particlesRef = useRef<CombatParticle[]>([]);
  const shockwavesRef = useRef<CombatShockwave[]>([]);
  const calloutsRef = useRef<FloatingCanvasCallout[]>([]);
  const slashArcsRef = useRef<CombatSlashArc[]>([]);
  const boltsRef = useRef<ActiveBolt[]>([]);
  const hitstopRef = useRef<number>(0);
  const shakeRef = useRef<number>(0);
  const playerLungeRef = useRef<number>(0);
  const enemyLungeRef = useRef<number>(0);
  const playerStanceRef = useRef<DuelAnimStance>('guard');
  const enemyStanceRef = useRef<DuelAnimStance>('high');
  const hazardsRef = useRef<CombatArenaHazard[]>(hazards);
  hazardsRef.current = hazards;

  const hpRef = useRef({ playerHpPct, enemyHpPct });
  hpRef.current = { playerHpPct, enemyHpPct };

  const lastSeqRef = useRef<number>(0);

  useEffect(() => {
    if (!pulse || pulse.seq === lastSeqRef.current) return;
    lastSeqRef.current = pulse.seq;

    const w = 480;
    const h = 180;
    const px = w * 0.24;
    const ex = w * 0.76;
    const cy = h * 0.54;
    const accent =
      pulse.color ??
      (pulse.actor === 'overdrive'
        ? '#FDE047'
        : pulse.actor === 'player'
          ? '#38BDF8'
          : pulse.actor === 'hazard'
            ? '#F97316'
            : '#EF4444');

    if (pulse.actor === 'overdrive') {
      hitstopRef.current = 0.12;
      shakeRef.current = 11;
      playerLungeRef.current = 42;
      playerStanceRef.current = 'whirl';
      enemyStanceRef.current = 'guard';

      // Dramatic triple slash or heavy barrage
      if (mode === 'duel') {
        for (let k = 0; k < 3; k++) {
          slashArcsRef.current.push({
            x: ex - 10,
            y: cy + (k - 1) * 14,
            radius: 34 + k * 7,
            startAngle: -Math.PI * 0.8 + k * 0.25,
            endAngle: Math.PI * 0.35 + k * 0.2,
            color: k === 1 ? '#FDE047' : '#38BDF8',
            life: 0.42,
            maxLife: 0.42,
            lineWidth: 6.5,
          });
        }
      } else {
        for (let k = 0; k < 4; k++) {
          boltsRef.current.push({
            x0: px + 18,
            y0: cy - 18 + k * 12,
            x1: ex - 8,
            y1: cy - 10 + (k % 2) * 20,
            t: 0,
            speed: 4.5,
            color: k % 2 === 0 ? '#FDE047' : '#38BDF8',
            width: 5.5,
          });
        }
      }
      spawnBurstParticles(particlesRef.current, ex, cy, '#FDE047', 26, 170);
      spawnBurstParticles(particlesRef.current, ex, cy, '#FB923C', 14, 130);
      shockwavesRef.current.push({
        x: ex,
        y: cy,
        radius: 10,
        maxRadius: 78,
        life: 0.45,
        maxLife: 0.45,
        color: '#FDE047',
      });
      calloutsRef.current.push({
        x: ex,
        y: cy - 30,
        vy: -36,
        text: pulse.label ?? (pulse.damage ? `OVERDRIVE -${pulse.damage}!` : 'OVERDRIVE!'),
        color: '#FDE047',
        life: 1.2,
        maxLife: 1.2,
        scale: 1.35,
      });
      return;
    }

    if (pulse.actor === 'hazard') {
      const hx = (pulse.stageX ?? 0.58) * w;
      const hy = (pulse.stageY ?? 0.5) * h;
      hitstopRef.current = 0.08;
      shakeRef.current = 8;
      spawnBurstParticles(particlesRef.current, hx, hy, accent, 22, 150);
      shockwavesRef.current.push({
        x: hx,
        y: hy,
        radius: 8,
        maxRadius: 68,
        life: 0.42,
        maxLife: 0.42,
        color: accent,
      });
      calloutsRef.current.push({
        x: hx,
        y: hy - 18,
        vy: -30,
        text: pulse.label ?? 'HAZARD BLAST!',
        color: accent,
        life: 1.1,
        maxLife: 1.1,
        scale: 1.2,
      });
      return;
    }

    if (pulse.actor === 'player') {
      playerLungeRef.current = 30;
      playerStanceRef.current = mode === 'duel' ? 'lunge' : 'high';
      shakeRef.current = pulse.damage && pulse.damage >= 22 ? 6.5 : 3.5;
      if (pulse.damage && pulse.damage >= 25) {
        hitstopRef.current = 0.06;
      }

      if (mode === 'duel') {
        slashArcsRef.current.push({
          x: ex - 12,
          y: cy - 4,
          radius: 34,
          startAngle: -Math.PI * 0.75,
          endAngle: Math.PI * 0.35,
          color: accent,
          life: 0.32,
          maxLife: 0.32,
          lineWidth: 5.5,
        });
      } else {
        boltsRef.current.push({
          x0: px + 18,
          y0: cy - 4,
          x1: ex - 10,
          y1: cy,
          t: 0,
          speed: 5.2,
          color: accent,
          width: 4.5,
        });
      }
      spawnBurstParticles(particlesRef.current, ex, cy, accent, 16, 130);
      shockwavesRef.current.push({
        x: ex,
        y: cy,
        radius: 6,
        maxRadius: 42,
        life: 0.3,
        maxLife: 0.3,
        color: accent,
      });
      if (pulse.label || pulse.damage) {
        calloutsRef.current.push({
          x: ex,
          y: cy - 26,
          vy: -32,
          text: pulse.label ?? `-${pulse.damage}`,
          color: accent,
          life: 1.0,
          maxLife: 1.0,
          scale: pulse.damage && pulse.damage >= 22 ? 1.25 : 1.05,
        });
      }
      return;
    }

    // Enemy counter-strike
    enemyLungeRef.current = 28;
    enemyStanceRef.current = 'lunge';
    shakeRef.current = 4.5;
    if (mode === 'duel') {
      slashArcsRef.current.push({
        x: px + 12,
        y: cy - 4,
        radius: 32,
        startAngle: Math.PI * 0.65,
        endAngle: Math.PI * 1.75,
        color: '#EF4444',
        life: 0.3,
        maxLife: 0.3,
        lineWidth: 5,
      });
    } else {
      boltsRef.current.push({
        x0: ex - 18,
        y0: cy - 4,
        x1: px + 10,
        y1: cy,
        t: 0,
        speed: 4.8,
        color: '#EF4444',
        width: 4.2,
      });
    }
    spawnBurstParticles(particlesRef.current, px, cy, '#EF4444', 14, 120);
    if (pulse.label || pulse.damage) {
      calloutsRef.current.push({
        x: px,
        y: cy - 26,
        vy: -30,
        text: pulse.label ?? `-${pulse.damage}`,
        color: '#FCA5A5',
        life: 0.95,
        maxLife: 0.95,
        scale: 1.05,
      });
    }
  }, [pulse, mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const render = (ts: number) => {
      const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      // Hitstop time-dilation for crunchy impacts
      let dt = rawDt;
      if (hitstopRef.current > 0) {
        hitstopRef.current = Math.max(0, hitstopRef.current - rawDt);
        dt = rawDt * 0.18;
      }
      elapsed += dt;

      const w = canvas.width;
      const h = canvas.height;
      ctx.save();

      // Screen shake decay
      if (shakeRef.current > 0.1) {
        const sx = (Math.random() - 0.5) * shakeRef.current * 2;
        const sy = (Math.random() - 0.5) * shakeRef.current * 2;
        ctx.translate(sx, sy);
        shakeRef.current *= Math.pow(0.04, rawDt);
      } else {
        shakeRef.current = 0;
      }

      // Lunge spring-back
      playerLungeRef.current *= Math.pow(0.015, dt);
      enemyLungeRef.current *= Math.pow(0.015, dt);
      if (playerLungeRef.current < 1.5) playerStanceRef.current = 'guard';
      if (enemyLungeRef.current < 1.5) enemyStanceRef.current = 'high';

      // Backdrop + Actors by Mode
      const px = w * 0.24;
      const ex = w * 0.76;
      const cy = h * 0.56;

      if (mode === 'duel') {
        drawTempleDuelBackdrop(ctx, w, h, starsRef.current, elapsed, darkTheme);
        drawDuelistSprite(
          ctx,
          px,
          cy + 4,
          1,
          darkTheme ? '#A855F7' : '#38BDF8',
          playerStanceRef.current,
          '#112034',
          '#38BDF8',
          elapsed,
          playerLungeRef.current
        );
        drawDuelistSprite(
          ctx,
          ex,
          cy + 4,
          -1,
          '#EF4444',
          enemyStanceRef.current,
          '#2A1219',
          '#F87171',
          elapsed,
          enemyLungeRef.current
        );
      } else if (mode === 'bounty') {
        drawTatooineDesertBackdrop(ctx, w, h, elapsed);
        // Bounty Hunter (left) vs Quarry (right)
        ctx.save();
        ctx.translate(px + playerLungeRef.current, cy + 4);
        drawTrooperSprite(ctx, 0, 0, 'captain', hpRef.current.playerHpPct, 0.9);
        // Visor crest accent
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(-5, -14, 10, 3);
        ctx.restore();

        ctx.save();
        ctx.translate(ex - enemyLungeRef.current, cy + 4);
        ctx.scale(-1, 1);
        drawTrooperSprite(ctx, 0, 0, 'heavy', hpRef.current.enemyHpPct, 0.85);
        ctx.restore();
      } else if (mode === 'blockade') {
        drawSpaceBackdrop(ctx, w, h, starsRef.current, elapsed, [56, 189, 248], [245, 158, 11]);
        const py = cy + Math.sin(elapsed * 3.1) * 14;
        const ey = cy + Math.cos(elapsed * 2.4) * 12;
        drawPlayerStarfighterSprite(ctx, px + playerLungeRef.current, py, 0.95, true, Math.PI / 2);
        drawTieFighterSprite(ctx, ex - enemyLungeRef.current, ey, 1.0, 'interceptor');
      } else if (mode === 'senate') {
        drawSpaceBackdrop(ctx, w, h, starsRef.current, elapsed, [224, 164, 62], [56, 189, 248]);
        // Grand Senate Rotunda concentric rings
        ctx.strokeStyle = 'rgba(224, 164, 62, 0.25)';
        ctx.lineWidth = 1.5;
        for (const r of [38, 66, 98]) {
          ctx.beginPath();
          ctx.ellipse(w / 2, cy + 28, r * 1.8, r * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Allied Repulsorpod
        const pBob = Math.sin(elapsed * 2.6) * 4;
        const eBob = Math.cos(elapsed * 2.6) * 4;
        for (const [bx, by, col, label] of [
          [px + playerLungeRef.current * 0.5, cy + pBob, '#38BDF8', 'YOUR POD'],
          [ex - enemyLungeRef.current * 0.5, cy + eBob, '#E0A43E', 'RIVAL POD'],
        ] as const) {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(bx, by + 12, 34, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Holo aura column
          const grad = ctx.createLinearGradient(bx, by + 6, bx, by - 34);
          grad.addColorStop(0, `${col}55`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(bx - 22, by - 34, 44, 40);
          ctx.fillStyle = '#F8FAFC';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(label, bx, by + 33);
        }
      } else {
        // High-Stakes Sabacc Felt Table
        drawSpaceBackdrop(ctx, w, h, starsRef.current, elapsed, [251, 146, 60], [234, 179, 8]);
        ctx.fillStyle = '#12221D';
        ctx.strokeStyle = '#E0A43E';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(w / 2, cy + 8, 175, 58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Floating hexagonal Sabacc cards
        for (let i = 0; i < 3; i++) {
          const cxCard = px - 14 + i * 24 + playerLungeRef.current * 0.35;
          const cyCard = cy + 6 + Math.sin(elapsed * 3.5 + i) * 3;
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.6;
          ctx.fillRect(cxCard - 10, cyCard - 15, 20, 30);
          ctx.strokeRect(cxCard - 10, cyCard - 15, 20, 30);
        }
        for (let i = 0; i < 3; i++) {
          const cxCard = ex - 24 + i * 24 - enemyLungeRef.current * 0.35;
          const cyCard = cy + 6 + Math.cos(elapsed * 3.5 + i) * 3;
          ctx.fillStyle = '#1C1014';
          ctx.strokeStyle = '#F97316';
          ctx.lineWidth = 1.6;
          ctx.fillRect(cxCard - 10, cyCard - 15, 20, 30);
          ctx.strokeRect(cxCard - 10, cyCard - 15, 20, 30);
        }
        // Center gold pot core
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.strokeStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(w / 2, cy + 8, 16 + Math.sin(elapsed * 4) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('POT', w / 2, cy + 11);
      }

      // Interactive Arena Prop Markers
      for (const hz of hazardsRef.current) {
        drawArenaPropNode(
          ctx,
          hz.stageX * w,
          hz.stageY * h,
          hz.name.split(' ')[0].toUpperCase(),
          hz.accentHex,
          hz.used,
          elapsed
        );
      }

      // Traveling Blaster / Holo / Turbolaser Bolts
      for (let i = boltsRef.current.length - 1; i >= 0; i--) {
        const b = boltsRef.current[i];
        b.t += dt * b.speed;
        if (b.t >= 1) {
          boltsRef.current.splice(i, 1);
          continue;
        }
        const bx = b.x0 + (b.x1 - b.x0) * b.t;
        const by = b.y0 + (b.y1 - b.y0) * b.t;
        const tx = b.x0 + (b.x1 - b.x0) * Math.max(0, b.t - 0.22);
        const ty = b.y0 + (b.y1 - b.y0) * Math.max(0, b.t - 0.22);
        drawGlowBolt(ctx, tx, ty, bx, by, b.color, b.width);
      }

      // Slash Arcs & Shared VFX
      drawSlashArcs(ctx, dt, slashArcsRef.current);
      updateAndDrawCombatVfx(
        ctx,
        dt,
        particlesRef.current,
        shockwavesRef.current,
        calloutsRef.current
      );

      // Subtle Nameplate Strip at top of Canvas
      ctx.fillStyle = 'rgba(5, 8, 14, 0.72)';
      ctx.fillRect(0, 0, w, 22);
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText(playerName.slice(0, 18).toUpperCase(), 10, 14);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText(enemyName.slice(0, 18).toUpperCase(), w - 10, 14);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [mode, darkTheme, playerName, enemyName]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onHazardCanvasTap || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    for (const hz of hazards) {
      if (hz.used) continue;
      const dist = Math.hypot(nx - hz.stageX, ny - hz.stageY);
      if (dist <= 0.13) {
        onHazardCanvasTap(hz);
        return;
      }
    }
  };

  return (
    <div className="relative rounded-xl overflow-hidden border border-[#243449] bg-[#060B12]">
      <canvas
        ref={canvasRef}
        width={480}
        height={180}
        onClick={handleCanvasClick}
        className="w-full h-[150px] sm:h-[180px] block cursor-pointer select-none"
      />
    </div>
  );
};
