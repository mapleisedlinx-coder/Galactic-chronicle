import { actionCostLabel } from '../../engine/actionCostLabel';
import { arcadeArt } from '../../engine/experienceArt';
import { ActivitySceneThumb } from '../SceneBackdropBanner';
import { Gamepad2, Lock } from 'lucide-react';
import { checkFunMinigameEligibility } from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'onLaunchFunMinigame'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'visibleFunMinigames'
>;

export function RecreationView({ panel }: { panel: Props }) {
  const {
    state,
    onLaunchFunMinigame,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    visibleFunMinigames,
  } = panel;

  return (
    <>
      {isSectionVisible('minigames') && (
        <CollapsibleSection
          id="life-minigames"
          testId="life-minigames-section"
          title="Recreation & Holo-Minigames"
          subtitle="Play Sabacc, Pazaak, Turret Defense, Quickdraw Duels, Beskar Forging & Force trials (+2 Mastery at 90+). Costs are charged when the game finishes."
          meta={`${visibleFunMinigames.length} Games · ${state.minigameStats?.masteries ?? 0} Mastered · ${state.actionsRemaining} actions`}
          icon={<Gamepad2 className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={isSectionOpen('minigames')}
          onToggle={() => toggleSection('minigames')}
        >
          <div className="divide-y divide-[#1E2937]">
            {visibleFunMinigames.map((mg) => {
              const check = checkFunMinigameEligibility(state, mg);
              const ageLocked = state.age < mg.minAge;
              const bestScore = state.minigameStats?.bestScoreByType?.[mg.type];
              const isMastered = typeof bestScore === 'number' && bestScore >= 90;
              return (
                <div
                  key={mg.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 gap-3 items-start flex-1">
                    <ActivitySceneThumb src={arcadeArt(mg.type)} alt={mg.name + " illustration"} accentHex="#E0A43E" lightboxTitle={mg.name} lightboxSubtitle={`On completion: ${actionCostLabel(state, 1, mg.cost)}`} className="w-20 h-12 sm:w-24 sm:h-14 shrink-0" />
                    <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-sm font-semibold text-white">{mg.name}</span>
                      <span className="font-mono-tabular text-xs text-[#94A3B8]">
                        {actionCostLabel(state, 1, mg.cost)}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#4EBA87]">
                        {mg.rewardCredits > 0 ? `Win +${mg.rewardCredits} cr` : 'Stat & Force Mastery'}
                      </span>
                      {typeof bestScore === 'number' && (
                        <span
                          className={`font-mono-tabular text-[11px] font-semibold ${
                            isMastered ? 'text-[#E0A43E]' : 'text-[#7DD3FC]'
                          }`}
                        >
                          {isMastered ? `Mastered ${bestScore}` : `Best ${bestScore}/100`}
                        </span>
                      )}
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                        }`}
                      >
                        Age {mg.minAge}+
                      </span>
                    </div>
                    <p className="text-xs text-[#A5B4C6] leading-relaxed">{mg.description}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!check.eligible}
                    onClick={() => onLaunchFunMinigame(mg)}
                    data-testid={`launch-minigame-${mg.id}`}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      ageLocked
                        ? 'bg-[#141C26] border border-[#253142] text-[#8FA0B5] cursor-not-allowed'
                        : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 disabled:cursor-not-allowed'
                    }`}
                  >
                    {ageLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Age {mg.minAge}+</span>
                      </>
                    ) : (
                      'Play Minigame'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
