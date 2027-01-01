import { Award } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import { MedalRibbonSvg } from '../FactionAndRankSvg';
import { ShipModuleAndGearSvg } from '../StarshipBlueprintSvg';
import { formatGalacticYear } from '../../engine/engine';
import {canonicalGearStipends,canonicalGearStipendAmount} from '../../engine/gearStipendTerms';
import type { useCareerPanel } from './useCareerPanel';

type Props = Pick<ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'catalog'
  | 'openMilestones'
  | 'toggleMilestones'
  | 'upcomingMilestones'
>;

export function CommandView({ panel }: { panel: Props }) {
  const { state, catalog, openMilestones, toggleMilestones, upcomingMilestones } = panel;
  const verifiedStipends=canonicalGearStipends(state,catalog),paidGear=new Set<string>();
  const displayGear=(state.ownedUniqueGear??[]).filter(gear=>gear&&typeof gear.itemId==='string'&&typeof gear.itemName==='string');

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
            {displayGear.map((gear,index) => {
              const canonical=canonicalGearStipendAmount(state,catalog,gear),maximum=verifiedStipends.get(gear.itemId)??0;
              const stipend=canonical>0&&canonical===maximum&&!paidGear.has(gear.itemId)?canonical:0;
              if(stipend>0)paidGear.add(gear.itemId);
              const duplicate=canonical>0&&stipend===0;
              const summary=(typeof gear.passiveBonus?.summary==='string'?gear.passiveBonus.summary:'').split(' · ').filter(part=>!/(?:cr\/yr|stipend)/i.test(part)).join(' · ');
              return (
              <div
                key={gear.itemId+'-'+index}
                className="rounded-xl border border-[#E0A43E]/40 bg-[#0D131B] p-3.5 flex items-start gap-3"
              >
                <ShipModuleAndGearSvg
                  id={gear.itemId}
                  name={gear.itemName}
                  category={gear.path}
                  size={56}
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
                    {summary}
                    {stipend>0 ? `${summary?' · ':''}+${stipend.toLocaleString()} cr/yr stipend` : duplicate ? `${summary?' · ':''}Duplicate record · no extra stipend` : gear.annualStipend>0 ? `${summary?' · ':''}No verified stipend` : ''}
                  </div>
                </div>
              </div>
            );})}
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
