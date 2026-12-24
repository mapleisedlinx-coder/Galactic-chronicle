import React from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  Coins,
  Crown,
  Flame,
  Rocket,
  Skull,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type { OutcomeBurstConfig, OutcomeBurstKind } from '../engine/eventAnimations';

interface OutcomeBurstOverlayProps {
  burst: OutcomeBurstConfig | null;
}

const BURST_THEME: Record<
  OutcomeBurstKind,
  {
    edgeClass: string;
    pillClass: string;
    iconClass: string;
    streakClass: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  hyperspace: {
    edgeClass: 'burst-edge-hyperspace',
    pillClass: 'border-[#38BDF8]/80 bg-[#0A192D]/95 text-[#E0F2FE] shadow-[0_0_28px_rgba(56,189,248,0.38)]',
    iconClass: 'text-[#38BDF8]',
    streakClass: 'burst-hyperspace-streaks',
    Icon: Rocket,
  },
  victory: {
    edgeClass: 'burst-edge-victory',
    pillClass: 'border-[#E0A43E]/85 bg-[#1B150A]/95 text-[#FEF3C7] shadow-[0_0_28px_rgba(224,164,62,0.4)]',
    iconClass: 'text-[#F0C468]',
    streakClass: 'burst-gold-rays',
    Icon: Trophy,
  },
  ribbon: {
    edgeClass: 'burst-edge-victory',
    pillClass: 'border-[#F0C468]/90 bg-[#1D1609]/95 text-[#FFFBEB] shadow-[0_0_32px_rgba(240,196,104,0.48)]',
    iconClass: 'text-[#FCD34D]',
    streakClass: 'burst-gold-rays',
    Icon: Award,
  },
  force: {
    edgeClass: 'burst-edge-force',
    pillClass: 'border-[#7DD3FC]/85 bg-[#0D162C]/95 text-[#E0F2FE] shadow-[0_0_30px_rgba(125,211,252,0.42)]',
    iconClass: 'text-[#7DD3FC]',
    streakClass: 'burst-kyber-ring',
    Icon: Sparkles,
  },
  credits: {
    edgeClass: 'burst-edge-credits',
    pillClass: 'border-[#4EBA87]/85 bg-[#0A1E17]/95 text-[#DCFCE7] shadow-[0_0_26px_rgba(78,186,135,0.38)]',
    iconClass: 'text-[#6EE7B7]',
    streakClass: 'burst-gold-rays',
    Icon: Coins,
  },
  underworld: {
    edgeClass: 'burst-edge-underworld',
    pillClass: 'border-[#FB923C]/85 bg-[#23120B]/95 text-[#FFEDD5] shadow-[0_0_28px_rgba(251,146,60,0.4)]',
    iconClass: 'text-[#FDBA74]',
    streakClass: 'burst-crimson-scan',
    Icon: Skull,
  },
  hazard: {
    edgeClass: 'burst-edge-hazard',
    pillClass: 'border-[#EF4444]/90 bg-[#260B10]/95 text-[#FEE2E2] shadow-[0_0_30px_rgba(239,68,68,0.45)]',
    iconClass: 'text-[#F87171]',
    streakClass: 'burst-crimson-scan',
    Icon: AlertTriangle,
  },
  jackpot: {
    edgeClass: 'burst-edge-jackpot',
    pillClass: 'border-[#FCD34D] bg-[#241A06]/95 text-[#FFFBEB] shadow-[0_0_38px_rgba(252,211,77,0.6)]',
    iconClass: 'text-[#FCD34D]',
    streakClass: 'burst-gold-rays',
    Icon: Zap,
  },
  streak: {
    edgeClass: 'burst-edge-victory',
    pillClass: 'border-[#FB923C]/90 bg-[#241307]/95 text-[#FFEDD5] shadow-[0_0_32px_rgba(251,146,60,0.48)]',
    iconClass: 'text-[#FDBA74]',
    streakClass: 'burst-gold-rays',
    Icon: Flame,
  },
  tycoon: {
    edgeClass: 'burst-edge-tycoon',
    pillClass: 'border-[#F59E0B] bg-[#1E1607]/95 text-[#FEF3C7] shadow-[0_0_36px_rgba(245,158,11,0.52)]',
    iconClass: 'text-[#FBBF24]',
    streakClass: 'burst-gold-rays',
    Icon: Building2,
  },
  dynasty: {
    edgeClass: 'burst-edge-dynasty',
    pillClass: 'border-[#C084FC]/90 bg-[#1B1028]/95 text-[#F3E8FF] shadow-[0_0_34px_rgba(192,132,252,0.48)]',
    iconClass: 'text-[#D8B4FE]',
    streakClass: 'burst-kyber-ring',
    Icon: Crown,
  },
};

export const OutcomeBurstOverlay: React.FC<OutcomeBurstOverlayProps> = ({ burst }) => {
  if (!burst) return null;

  const theme = BURST_THEME[burst.kind] ?? BURST_THEME.victory;
  const Icon = theme.Icon;

  return (
    <div
      key={burst.id}
      aria-hidden="true"
      data-testid="outcome-burst-overlay"
      data-burst-kind={burst.kind}
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
    >
      {/* Non-blocking full-viewport edge illumination flash */}
      <div className={`absolute inset-0 ${theme.edgeClass}`} />

      {/* Thematic optical effect (star streaks / kyber ring / golden flare / crimson scan) */}
      <div className={`absolute inset-0 ${theme.streakClass}`} />

      {/* Centered-top holographic impact callout */}
      <div className="relative flex justify-center px-4 pt-16 sm:pt-20">
        <div
          className={`burst-callout-pop inline-flex max-w-[92vw] items-center gap-2.5 rounded-xl border px-4 py-2.5 backdrop-blur-sm ${theme.pillClass}`}
        >
          <Icon className={`h-4 w-4 shrink-0 ${theme.iconClass}`} />
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] font-bold tracking-wider uppercase leading-tight truncate">
              {burst.title}
            </div>
            {burst.detail && (
              <div className="font-mono-tabular text-[11px] opacity-90 leading-tight truncate mt-0.5">
                {burst.detail}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
