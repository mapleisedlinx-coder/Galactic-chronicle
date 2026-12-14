import React, { useMemo } from 'react';
import type { RallyCelebrationPayload } from '../engine/types';

interface RallyCelebrationOverlayProps {
  celebration: RallyCelebrationPayload | null;
}

interface ConfettiPieceSpec {
  id: number;
  startX: number;
  startY: number;
  tx: number;
  ty: number;
  rot: number;
  scale: number;
  delayMs: number;
  durationMs: number;
  width: number;
  height: number;
  shape: 'ribbon' | 'shard' | 'diamond';
  color: string;
}

interface ApplauseBadgeSpec {
  id: string;
  label: string;
  isPrimary: boolean;
  leftPct: number;
  topPct: number;
  delayMs: number;
  durationMs: number;
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Crisp inline applause / clapping hands vector icon with subtle kinetic spark rays */
const ApplauseHandsIcon: React.FC<{ color: string; className?: string }> = ({
  color,
  className = 'w-4 h-4 shrink-0',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`rally-clap-icon ${className}`}
    aria-hidden="true"
  >
    {/* Kinetic clap rays */}
    <path d="M9.5 3.5L8.2 1.8" />
    <path d="M13 2.8V1" />
    <path d="M16.5 4L18 2.4" />
    {/* Clapping palms */}
    <path d="M8.5 11.2L5.8 8.5a1.3 1.3 0 0 1 1.85-1.85l3.2 3.2" />
    <path d="M10.4 9.5L8.7 6.3a1.35 1.35 0 0 1 2.38-1.26l2.6 4.7" />
    <path d="M13.5 9.2l1.4-2.5a1.35 1.35 0 0 1 2.36 1.3l-1.9 3.6" />
    <path d="M15.4 11.4l2.1-1.9a1.3 1.3 0 0 1 1.75 1.92l-3.7 4.2a5.2 5.2 0 0 1-7.55.15L5.2 13a1.35 1.35 0 0 1 1.9-1.92l1.4 1.32" />
  </svg>
);

export const RallyCelebrationOverlay: React.FC<RallyCelebrationOverlayProps> = ({
  celebration,
}) => {
  const confettiPieces = useMemo<ConfettiPieceSpec[]>(() => {
    if (!celebration) return [];
    const factionHex = celebration.factionColor || '#4EA8DE';
    const palette = [
      factionHex,
      factionHex,
      '#E0A43E',
      '#4EBA87',
      '#ECEFF4',
      factionHex,
    ];
    const shapes: Array<'ribbon' | 'shard' | 'diamond'> = ['ribbon', 'shard', 'diamond'];
    const baseSeed = celebration.burstId * 131 + 17;

    return Array.from({ length: 44 }, (_, idx) => {
      const r1 = seededUnit(baseSeed + idx * 7 + 1);
      const r2 = seededUnit(baseSeed + idx * 7 + 2);
      const r3 = seededUnit(baseSeed + idx * 7 + 3);
      const r4 = seededUnit(baseSeed + idx * 7 + 4);
      const r5 = seededUnit(baseSeed + idx * 7 + 5);

      const angleDeg = -170 + r1 * 160;
      const angleRad = (angleDeg * Math.PI) / 180;
      const distance = 76 + r2 * 155;
      const tx = Math.round(Math.cos(angleRad) * distance);
      const ty = Math.round(Math.sin(angleRad) * distance - 24);
      const shape = shapes[idx % shapes.length];

      return {
        id: idx,
        startX: Math.round(22 + r3 * 56),
        startY: Math.round(32 + r4 * 34),
        tx,
        ty,
        rot: Math.round((r5 > 0.5 ? 1 : -1) * (180 + r2 * 380)),
        scale: Number((0.9 + r3 * 0.55).toFixed(2)),
        delayMs: Math.round(r4 * 180),
        durationMs: Math.round(2100 + r5 * 750),
        width: shape === 'ribbon' ? 12 : shape === 'diamond' ? 9 : 7,
        height: shape === 'ribbon' ? 5 : shape === 'diamond' ? 9 : 12,
        shape,
        color: palette[idx % palette.length],
      };
    });
  }, [celebration]);

  const applauseBadges = useMemo<ApplauseBadgeSpec[]>(() => {
    if (!celebration) return [];
    const phrases =
      celebration.applausePhrases.length > 0
        ? celebration.applausePhrases
        : ['Standing Ovation!', 'Cheers Erupt!', 'Supporters Rallied!'];

    // Anchor positions stay cleanly inside 24%–76% horizontal bounds to guarantee zero clipping at 390px mobile
    const slots = [
      { leftPct: 50, topPct: 46, delayMs: 0, durationMs: 2800 },
      { leftPct: 26, topPct: 28, delayMs: 120, durationMs: 2650 },
      { leftPct: 74, topPct: 30, delayMs: 220, durationMs: 2650 },
      { leftPct: 30, topPct: 62, delayMs: 320, durationMs: 2550 },
      { leftPct: 70, topPct: 60, delayMs: 410, durationMs: 2550 },
    ];

    const list: ApplauseBadgeSpec[] = [
      {
        id: 'primary-gain',
        label: `+${celebration.pollGain}% Support!`,
        isPrimary: true,
        ...slots[0],
      },
    ];

    for (let i = 0; i < Math.min(4, phrases.length); i += 1) {
      const slot = slots[i + 1];
      if (!slot) break;
      list.push({
        id: `phrase-${i}`,
        label: phrases[i],
        isPrimary: false,
        ...slot,
      });
    }
    return list;
  }, [celebration]);

  if (!celebration) return null;

  const factionColor = celebration.factionColor || '#4EA8DE';

  return (
    <div
      key={celebration.burstId}
      data-testid="rally-celebration-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl"
    >
      {/* Faction-tinted rim glow flash */}
      <div
        className="rally-warroom-rim absolute inset-0 rounded-xl"
        style={{
          boxShadow: `inset 0 0 0 2px ${factionColor}, inset 0 0 36px ${factionColor}40`,
        }}
      />

      {/* Faction-colored geometric confetti burst */}
      {confettiPieces.map((piece) => (
        <span
          key={piece.id}
          data-testid="rally-confetti-piece"
          className="rally-confetti-piece absolute block"
          style={
            {
              left: `${piece.startX}%`,
              top: `${piece.startY}%`,
              width: `${piece.width}px`,
              height: `${piece.height}px`,
              backgroundColor: piece.color,
              borderRadius: piece.shape === 'ribbon' ? '2px' : '1px',
              clipPath:
                piece.shape === 'diamond'
                  ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                  : undefined,
              boxShadow: `0 0 8px ${piece.color}66`,
              '--rc-tx': `${piece.tx}px`,
              '--rc-ty': `${piece.ty}px`,
              '--rc-rot': `${piece.rot}deg`,
              '--rc-scale': String(piece.scale),
              '--rc-delay': `${piece.delayMs}ms`,
              '--rc-dur': `${piece.durationMs}ms`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Floating applause callout badges */}
      {applauseBadges.map((badge) => (
        <div
          key={badge.id}
          data-testid="rally-applause-badge"
          className={`rally-applause-badge absolute inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 shadow-lg whitespace-nowrap ${
            badge.isPrimary
              ? 'bg-[#0B1519]/95 text-xs sm:text-sm font-bold text-[#9BEBC5]'
              : 'bg-[#0D131D]/92 text-[11px] sm:text-xs font-semibold text-[#ECEFF4]'
          }`}
          style={
            {
              left: `${badge.leftPct}%`,
              top: `${badge.topPct}%`,
              border: badge.isPrimary
                ? '1px solid #4EBA87'
                : `1px solid ${factionColor}99`,
              boxShadow: badge.isPrimary
                ? '0 6px 20px rgba(78, 186, 135, 0.28)'
                : `0 4px 16px ${factionColor}33`,
              '--ra-delay': `${badge.delayMs}ms`,
              '--ra-dur': `${badge.durationMs}ms`,
            } as React.CSSProperties
          }
        >
          <ApplauseHandsIcon
            color={badge.isPrimary ? '#4EBA87' : factionColor}
            className={badge.isPrimary ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'}
          />
          <span className={badge.isPrimary ? 'font-mono-tabular' : undefined}>
            {badge.label}
          </span>
        </div>
      ))}
    </div>
  );
};
