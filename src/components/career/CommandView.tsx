import { Award } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import { MedalRibbonSvg } from '../FactionAndRankSvg';
import { ShipModuleAndGearSvg } from '../StarshipBlueprintSvg';
import { formatGalacticYear } from '../../engine/engine';
import type { useCareerPanel } from './useCareerPanel';

type Props = Pick<ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'openMilestones'
  | 'toggleMilestones'
  | 'upcomingMilestones'
>;

export function CommandView({ panel }: { panel: Props }) {
  const { state, openMilestones, toggleMilestones, upcomingMilestones } = panel;

  return (
    <>
      <CollapsibleSection
        testId="career-milestones-section"
        title="Command Vessels, Unique Gear & Milestones"
        subtitle="Senior rank commendations, bespoke gear, capital ships, and faction charters"
        meta={`${(state.ownedUniqueGear ?? []).length} Unlocked`}
        icon={<Award className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openMilestones}
        onToggle={toggleMilestones}
      >
        <div className="p-4 sm:p-5 space-y-4">

        {(state.ownedUniqueGear ?? []).length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5">
            {(state.ownedUniqueGear ?? []).map((gear) => (
              <div
                key={gear.itemId}
                className="rounded-xl border border-[#E0A43E]/40 bg-[#0D131B] p-3.5 flex items-start gap-3"
              >
                <ShipModuleAndGearSvg
                  id={gear.itemId}
                  name={gear.itemName}
                  category={gear.path}
                  size={42}
                  className="shrink-0 mt-0.5"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-white">{gear.itemName}</div>
                    <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                      {gear.path} · {formatGalacticYear(gear.unlockedYear)}
                    </span>
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{gear.itemDescription}</p>
                  <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                    {gear.passiveBonus.summary}
                    {gear.annualStipend > 0 && !gear.passiveBonus.summary.includes('cr/yr')
                      ? ` · +${gear.annualStipend.toLocaleString()} cr/yr stipend`
                      : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Reach senior command ranks (Tier 3–20) in Military, Civilian, Political, or Force careers to unlock personal capital ships, bespoke gear, trade charters, and ancient relics.
          </p>
        )}

        {upcomingMilestones.length > 0 && (
          <div className="border-t border-[#1E2937] pt-3.5 space-y-2">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#94A3B8]">
              Available Era Milestones ({upcomingMilestones.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {upcomingMilestones.slice(0, 4).map((ms) => (
                <div
                  key={ms.id}
                  className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3 flex items-start gap-2.5"
                >
                  <MedalRibbonSvg
                    idOrTitle={ms.id}
                    category={ms.path}
                    size={34}
                    className="shrink-0 mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E6EDF5] truncate">{ms.title}</span>
                      <span className="font-mono-tabular text-[10px] uppercase text-[#E0A43E] shrink-0">
                        {ms.path} · T{ms.min_rank_tier}+
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] leading-snug">
                      Unlocks: <span className="text-[#CBD5E1]">{ms.reward.item_name}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </CollapsibleSection>
    </>
  );
}
