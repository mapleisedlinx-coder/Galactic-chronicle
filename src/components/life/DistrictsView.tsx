import { districtArt } from '../../engine/starlight';
import { Compass } from 'lucide-react';
import { explorePlanetDistrict, getPlanetDistrictExpeditions } from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onOpenGalaxyMap'
  | 'onCommitExpansionState'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'actionsLocked'
  | 'currentPlanet'
>;

export function DistrictsView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onOpenGalaxyMap,
    onCommitExpansionState,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    actionsLocked,
    currentPlanet,
  } = panel;

  return (
    <>
      {isSectionVisible('travel') && onCommitExpansionState && currentPlanet && (
        <CollapsibleSection
          id="life-travel"
          testId="life-travel-section"
          title={`${currentPlanet.name} Surface Districts`}
          subtitle="Explore local starports, markets, and Force anomalies without leaving orbit"
          meta={`${state.actionsRemaining}/${state.maxActionsPerYear} actions`}
          metaAccentClass="text-[#4EA8DE]"
          icon={<Compass className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={isSectionOpen('travel')}
          onToggle={() => toggleSection('travel')}
          borderClass="border-[#26384E]"
        >
          <div
            data-testid="planet-districts-section"
            className="bg-[#0B121C] px-4 sm:px-5 py-4 space-y-3"
          >
            {onOpenGalaxyMap && (
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                <span className="text-[11px] text-[#94A3B8]">
                  Looking to travel offworld? Interstellar jumps live in Galaxy &rsaquo; Map.
                </span>
                <button
                  type="button"
                  onClick={onOpenGalaxyMap}
                  className="min-h-[36px] px-3 rounded-lg border border-white/[0.14] bg-[#111824] text-xs font-semibold text-[#93D5FF] hover:border-[#38BDF8] whitespace-nowrap shrink-0"
                >
                  Open Map
                </button>
              </div>
            )}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                    {currentPlanet.name} Surface Districts (1 Action)
                  </h4>
                  <p className="text-[11px] text-[#94A3B8]">
                    Explore local sectors tailored to {currentPlanet.name}&apos;s starports, politics, and Force anomalies.
                  </p>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  {state.actionsRemaining}/{state.maxActionsPerYear} actions left
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {getPlanetDistrictExpeditions(state, catalog).map((dist) => (
                  <div
                    key={dist.id}
                    data-testid={`district-card-${dist.districtType}`}
                    className="rounded-xl border border-[#223348] bg-[#101824] p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                        <img alt="" loading="lazy" className="w-full rounded-lg mb-2 aspect-[2.25] object-cover" src={districtArt(dist.title)}/>
                        {dist.loreTag}
                      </div>
                      <div className="text-xs font-bold text-white leading-snug">
                        {dist.title}
                      </div>
                      <p className="text-[11px] text-[#9FB0C3] leading-snug">
                        {dist.subtitle}
                      </p>
                    </div>
                    <div className="space-y-2 pt-1 border-t border-[#1C2A3B]">
                      <div className="font-mono-tabular text-[10px] text-[#4EBA87]">
                        {dist.rewardSummary}
                      </div>
                      <button
                        type="button"
                        data-testid={`explore-district-${dist.districtType}`}
                        disabled={actionsLocked || state.age < 16}
                        onClick={() =>
                          runExpansion(
                            explorePlanetDistrict(state, dist.id, catalog),
                            dist.districtType === 'nexus_frontier' ? 'train' : 'credits'
                          )
                        }
                        className="w-full min-h-[44px] rounded-lg border border-[#38BDF8]/50 bg-[#0F2233] px-3 text-xs font-semibold text-[#93D5FF] hover:bg-[#17334D] disabled:opacity-40 transition-colors"
                      >
                        {state.age < 16 ? 'Requires Age 16+' : 'Explore District'}
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
