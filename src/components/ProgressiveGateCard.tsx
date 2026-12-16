import React from 'react';
import { Briefcase, Lock, Unlock } from 'lucide-react';
import type { StrategicGateStatus } from '../engine/progressiveGates';
import { playDatapadTone } from '../engine/sound';

interface ProgressiveGateCardProps {
  gate: StrategicGateStatus;
  onEnableSandbox?: () => void;
  onJumpToJobs?: () => void;
}

export const ProgressiveGateCard: React.FC<ProgressiveGateCardProps> = ({
  gate,
  onEnableSandbox,
  onJumpToJobs,
}) => {
  return (
    <section
      data-testid={`progressive-gate-card-${gate.id}`}
      className="rounded-xl border border-white/[0.12] bg-[#11151B] p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg border border-[#D98A2B]/40 bg-[#1B150E] flex items-center justify-center shrink-0">
          <Lock className="w-5 h-5 text-[#D98A2B]" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-mono-tabular text-[10px] text-[#D98A2B] tracking-[0.06em]">
            RANK-GATED CONSOLE · PROGRESSIVE PROGRESSION
          </div>
          <h3 className="font-display text-xl font-bold text-[#ECEFF4] leading-tight">
            {gate.title}
          </h3>
          <p className="text-xs text-[#96A3B3] leading-relaxed">{gate.loreHint}</p>
        </div>
      </div>

      <div className="rounded-lg border border-white/[0.08] bg-[#0B0E12] px-3 py-2.5 space-y-1">
        <div className="text-[11px] font-semibold text-[#ECEFF4]">
          Requirement: <span className="text-[#F4D18C]">{gate.requirementLabel}</span>
        </div>
        <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
          Current Progress: {gate.progressLabel}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {onJumpToJobs && (
          <button
            type="button"
            data-testid={`gate-jump-jobs-${gate.id}`}
            onClick={() => {
              playDatapadTone('nav');
              onJumpToJobs();
            }}
            className="min-h-[44px] px-3 rounded-lg border border-white/[0.14] bg-[#171D26] hover:border-[#D98A2B] text-xs font-semibold text-[#ECEFF4] inline-flex items-center justify-center gap-1.5"
          >
            <Briefcase className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />
            <span>View Careers &amp; Promotions</span>
          </button>
        )}

        {onEnableSandbox && (
          <button
            type="button"
            data-testid={`gate-enable-sandbox-${gate.id}`}
            onClick={() => {
              playDatapadTone('confirm');
              onEnableSandbox();
            }}
            className="min-h-[44px] px-3 rounded-lg border border-[#6BA8D9]/55 bg-[#0F1E2E] hover:border-[#6BA8D9] text-xs font-bold text-[#BAE6FD] inline-flex items-center justify-center gap-1.5"
          >
            <Unlock className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />
            <span>Enable Sandbox Unlock All</span>
          </button>
        )}
      </div>
    </section>
  );
};
