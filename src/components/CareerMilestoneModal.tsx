import React, { useState } from 'react';
import { Award, Crown, Rocket, Shield, Sparkles } from 'lucide-react';
import type { CareerMilestoneData, CharacterState, GameCatalog } from '../engine/types';
import { formatGalacticYear, getStarshipById } from '../engine/engine';
import { CINEMATIC_SCENES } from '../engine/visualAtmosphere';

interface CareerMilestoneModalProps {
  milestone: CareerMilestoneData;
  state: CharacterState;
  catalog: GameCatalog;
  onChoose: (choiceId: string) => void;
}

const PATH_STYLE: Record<
  CareerMilestoneData['path'],
  { label: string; accent: string; border: string }
> = {
  military: { label: 'Military Commendation', accent: 'text-[#E07A3E]', border: 'border-[#E07A3E]/50' },
  civilian: { label: 'Guild & Trade Charter', accent: 'text-[#4EBA87]', border: 'border-[#4EBA87]/50' },
  political: { label: 'Political & State Honor', accent: 'text-[#A78BFA]', border: 'border-[#A78BFA]/50' },
  force: { label: 'Force Order Relic', accent: 'text-[#56CCF2]', border: 'border-[#56CCF2]/50' },
};

const REWARD_ICON: Record<CareerMilestoneData['reward']['reward_type'], React.FC<{ className?: string }>> = {
  command_ship: Rocket,
  unique_gear: Shield,
  estate_charter: Crown,
  relic: Sparkles,
};

const STAT_LABELS: Record<string, string> = {
  health: 'Health',
  morale: 'Morale',
  intellect: 'Intellect',
  combat: 'Combat',
  charisma: 'Charisma',
  forceLevel: 'Force',
  forceAlignment: 'Alignment',
};

export const CareerMilestoneModal: React.FC<CareerMilestoneModalProps> = ({
  milestone,
  state,
  catalog,
  onChoose,
}) => {
  const [sceneFailed, setSceneFailed] = useState(false);
  const pathMeta = PATH_STYLE[milestone.path];
  const RewardIcon = REWARD_ICON[milestone.reward.reward_type] ?? Award;
  const grantedShip = milestone.reward.grant_starship_id
    ? getStarshipById(catalog, milestone.reward.grant_starship_id)
    : undefined;
  const headerScene =
    milestone.path === 'force'
      ? CINEMATIC_SCENES.eventForce
      : CINEMATIC_SCENES.careersBridge;

  const statSummary = Object.entries(milestone.reward.stat_bonuses)
    .filter(([, v]) => typeof v === 'number' && v !== 0)
    .map(([k, v]) => `${(v as number) > 0 ? '+' : ''}${v} ${STAT_LABELS[k] ?? k}`);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="career-milestone-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md sm:p-6"
    >
      <div className="modal-cinema-enter w-full max-w-xl max-h-[92dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-2xl sm:rounded-2xl border border-[#E0A43E]/60 holo-glass text-[#E6EDF5] shadow-[0_0_52px_rgba(224,164,62,0.22)]">
        {/* Cinematic Ceremonial Header */}
        <div className="relative h-36 sm:h-40 overflow-hidden border-b border-[#E0A43E]/30 bg-gradient-to-b from-[#1D2430] to-[#111720]">
          {!sceneFailed && (
            <img
              src={headerScene}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setSceneFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,11,17,0.28) 0%, rgba(11,16,25,0.78) 55%, rgba(11,17,26,0.98) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(240,196,104,0.75), transparent)',
            }}
          />
          <div className="relative h-full flex flex-col justify-end px-5 pb-4 pt-5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold uppercase tracking-wider ${pathMeta.accent}`}>
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                {pathMeta.label} · Tier {milestone.min_rank_tier}+
              </span>
              <span className="font-mono-tabular text-xs text-[#F4D18C]">
                {formatGalacticYear(state.currentYear)}
              </span>
            </div>
            <h2
              id="career-milestone-title"
              className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-tight"
            >
              {milestone.title}
            </h2>
            <p className="text-xs font-medium text-[#CBD5E1] truncate">{milestone.event_headline}</p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <p className="text-sm text-[#CBD5E1] leading-relaxed">{milestone.narrative}</p>

          {/* Reward Showcase Card */}
          <div className={`rounded-xl border ${pathMeta.border} bg-[#090F18]/90 p-4 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]`}>
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#232F42] to-[#121B28] border border-[#E0A43E]/40 shadow-[0_0_14px_rgba(224,164,62,0.2)]">
                <RewardIcon className="w-5 h-5 text-[#F0C468]" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#E0A43E]">
                  Permanent Career Unlock
                </div>
                <div className="text-base font-bold text-white leading-snug">
                  {milestone.reward.item_name}
                </div>
                <p className="text-xs text-[#9FB0C3] leading-relaxed">
                  {milestone.reward.item_description}
                </p>
              </div>
            </div>

            <div className="border-t border-[#1E2937] pt-2.5 space-y-1 text-xs">
              <div className="text-[#4EBA87] font-medium">
                Passive Effect: {milestone.reward.passive_bonus.summary}
              </div>
              <div className="font-mono-tabular text-[#CBD5E1] flex flex-wrap gap-x-3 gap-y-0.5">
                {milestone.reward.credits_bonus > 0 && (
                  <span className="text-[#E0A43E]">
                    +{milestone.reward.credits_bonus.toLocaleString()} cr grant
                  </span>
                )}
                {milestone.reward.annual_stipend > 0 && (
                  <span className="text-[#4EBA87]">
                    +{milestone.reward.annual_stipend.toLocaleString()} cr/yr stipend
                  </span>
                )}
                {statSummary.length > 0 && <span>{statSummary.join(' · ')}</span>}
              </div>
              {grantedShip && (
                <div className="font-mono-tabular text-[#4EA8DE] pt-0.5">
                  Hangar Transfer: {grantedShip.name} ({grantedShip.class}, Combat {grantedShip.combat_rating})
                </div>
              )}
            </div>
          </div>

          {/* Ceremony Choices */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Choose How to Claim Your Commission
            </div>
            {milestone.choices.map((ch) => {
              const extraParts: string[] = [];
              if (ch.extra_credits !== 0) {
                extraParts.push(
                  `${ch.extra_credits > 0 ? '+' : ''}${ch.extra_credits.toLocaleString()} cr`
                );
              }
              for (const [k, v] of Object.entries(ch.extra_stats)) {
                if (typeof v === 'number' && v !== 0) {
                  extraParts.push(`${v > 0 ? '+' : ''}${v} ${STAT_LABELS[k] ?? k}`);
                }
              }
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onChoose(ch.id)}
                  className="w-full min-h-[52px] rounded-xl border border-[#2C3A4F] bg-[#151F2C] px-4 py-3 text-left transition-colors hover:border-[#E0A43E] hover:bg-[#1B2838] active:scale-[0.99] space-y-1"
                >
                  <div className="text-sm font-semibold text-white">{ch.label}</div>
                  {extraParts.length > 0 && (
                    <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Ceremony Bonus: {extraParts.join(' · ')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
