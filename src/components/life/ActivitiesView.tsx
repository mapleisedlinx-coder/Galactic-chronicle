import { actionCostLabel } from '../../engine/actionCostLabel';
import { Heart, Lock } from 'lucide-react';
import { ActivitySceneThumb } from '../SceneBackdropBanner';
import { resolveActivitySceneVisual } from '../../engine/visualAtmosphere';
import { checkActivityEligibility } from '../../engine/engine';
import { getActionRepeatPreview } from '../../engine/actionPoints';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'onPerformActivity'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'visibleActivities'
  | 'isYouth'
>;

export function ActivitiesView({ panel }: { panel: Props }) {
  const {
    state,
    onPerformActivity,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    visibleActivities,
    isYouth,
  } = panel;

  return (
    <>
      {isSectionVisible('daily') && (
        <CollapsibleSection
          id="life-daily"
          testId="life-daily-section"
          title={isYouth ? 'Childhood & Youth Activities' : 'Daily activities'}
          subtitle={
            isYouth
              ? 'Age-appropriate activities unlock as you grow through childhood, adolescence, and adulthood'
              : 'Train skills, meditate or earn extra credits between cycles'
          }
          meta={`${state.actionsRemaining}/${state.maxActionsPerYear} actions`}
          icon={<Heart className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
          open={isSectionOpen('daily')}
          onToggle={() => toggleSection('daily')}
        >
          <div className="divide-y divide-[#1E2937]">
            {visibleActivities.map((act) => {
              const check = checkActivityEligibility(state, act);
              const minAge = act.minAge ?? 0;
              const ageLocked = state.age < minAge;
              const canAfford = act.cost <= 0 || state.credits >= act.cost;
              const disabled = !check.eligible;

              const effectSummary = Object.entries(act.effects)
                .map(([k, v]) => {
                  if (typeof v !== 'number') return null;
                  const label =
                    k === 'forceLevel'
                      ? 'Force'
                      : k === 'forceAlignment'
                        ? v > 0
                          ? 'Light'
                          : 'Dark'
                        : k[0].toUpperCase() + k.slice(1);
                  return `${v > 0 ? '+' : ''}${v} ${label}`;
                })
                .filter(Boolean)
                .join(' · ');

              const actVisual = resolveActivitySceneVisual({
                id: act.id,
                name: act.name,
                category: act.category,
                description: act.description,
              });

              return (
                <div
                  key={act.id}
                  className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    ageLocked ? 'bg-[#0E141C]/70' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <ActivitySceneThumb
                      src={actVisual.imageUrl}
                      alt={actVisual.altText}
                      accentHex={actVisual.accentHex}
                      lightboxTitle={act.name}
                      lightboxSubtitle={actionCostLabel(state, 1, act.cost)}
                      className="w-20 h-12 sm:w-24 sm:h-14 mt-0.5"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span
                          className={`text-sm font-semibold ${
                            ageLocked ? 'text-[#94A3B8]' : 'text-white'
                          }`}
                        >
                          {act.name}
                        </span>
                        <span className="font-mono-tabular text-xs text-[#94A3B8]">
                          {actionCostLabel(state, 1, act.cost)}
                        </span>
                        {minAge > 0 && (
                          <span
                            className={`font-mono-tabular text-[11px] ${
                              ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                            }`}
                          >
                            Age {minAge}+
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#A5B4C6] leading-relaxed">{act.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                        {effectSummary}
                        {(() => {
                          const preview = getActionRepeatPreview(state, `life:${act.id}`);
                          return preview.label ? (
                            <span className="ml-2 text-[#E0A43E]">· {preview.label}</span>
                          ) : null;
                        })()}
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const preview = getActionRepeatPreview(state, `life:${act.id}`);
                    const discounted = !ageLocked && canAfford && preview.pct < 100 && Boolean(preview.label);
                    return (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onPerformActivity(act.id)}
                        aria-label={
                          ageLocked
                            ? `${act.name} unlocks at Age ${minAge}`
                            : discounted
                              ? `Do ${act.name} (${preview.pct}% gain)`
                              : `Do ${act.name}`
                        }
                        className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                          ageLocked
                            ? 'bg-[#141C26] border border-[#253142] text-[#8FA0B5] cursor-not-allowed'
                            : discounted && preview.pct <= 35
                              ? 'bg-[#211215] border border-[#DC4C4C]/45 text-[#F5A3A3] hover:border-[#DC4C4C] disabled:opacity-40 disabled:cursor-not-allowed'
                              : discounted
                                ? 'bg-[#211A10] border border-[#D98A2B]/45 text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40 disabled:cursor-not-allowed'
                                : 'bg-[#192331] border border-[#2C3A4F] text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 disabled:cursor-not-allowed'
                        }`}
                      >
                        {ageLocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Unlocks Age {minAge}</span>
                          </>
                        ) : !canAfford ? (
                          'Need Credits'
                        ) : discounted ? (
                          <>
                            <span>Do Action</span>
                            <span className="font-mono-tabular text-[10px] opacity-90">
                              {preview.pct}%
                            </span>
                          </>
                        ) : (
                          'Do Action'
                        )}
                      </button>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
