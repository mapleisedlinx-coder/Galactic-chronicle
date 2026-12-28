import { Suspense } from 'react';
import { ChevronDown, ChevronUp, Film } from 'lucide-react';
import { formatGalacticYear } from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import { LoreCodexSection, SagaHolocronView } from './useChroniclePanel';
import type { useChroniclePanel } from './useChroniclePanel';

type Props = Pick<ReturnType<typeof useChroniclePanel>,
  | 'state'
  | 'catalog'
  | 'onTravelPlanet'
  | 'onStudyLore'
  | 'activeSubTab'
  | 'openCodex'
  | 'toggleCodex'
  | 'openSagaCrawl'
  | 'toggleSagaCrawl'
  | 'openEraBriefing'
  | 'toggleEraBriefing'
  | 'handleJumpToCodex'
  | 'activeFocusedLoreId'
  | 'activeFocusSignal'
  | 'era'
  | 'planet'
  | 'eraMainLore'
  | 'eraBattleLore'
  | 'planetLore'
  | 'speciesLore'
  | 'safeChronicle'
>;

export function ArchiveView({ panel, only }: { panel: Props; only?: 'story' | 'lore' }) {
  const {
    state,
    catalog,
    onTravelPlanet,
    onStudyLore,
    activeSubTab,
    openCodex,
    toggleCodex,
    openSagaCrawl,
    toggleSagaCrawl,
    openEraBriefing,
    toggleEraBriefing,
    handleJumpToCodex,
    activeFocusedLoreId,
    activeFocusSignal,
    era,
    planet,
    eraMainLore,
    eraBattleLore,
    planetLore,
    speciesLore,
    safeChronicle,
  } = panel;

  return (
    <>
        {(activeSubTab === 'archive' || only) && (
          <div className="space-y-3">
            {only !== 'lore' && (
            <CollapsibleSection
              id="story-saga-holocron"
              sectionKey="story_saga_crawl"
              open={openSagaCrawl}
              onToggle={toggleSagaCrawl}
              title="Saga Holocron Crawl"
              subtitle="Cinematic opening crawl and milestone chronicle of your life"
              meta={`${safeChronicle.length} entries`}
              metaAccentClass="text-[#D98A2B]"
              icon={<Film className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
              borderClass="border-white/[0.11]"
              bgClass="bg-[#11151B]"
            >
              <div className="p-3">
                <Suspense
                  fallback={
                    <div className="rounded-lg border border-white/[0.11] bg-[#11151B] p-6 text-center text-xs text-[#96A3B3]">
                      Loading Saga Holocron…
                    </div>
                  }
                >
                  <SagaHolocronView inline state={state} catalog={catalog} />
                </Suspense>
              </div>
            </CollapsibleSection>
            )}
            {only !== 'story' && <>
            {/* Compact Toggleable Era & Sector Briefing */}
            <section
              id="era-world-briefing"
              data-testid="era-briefing-section"
              className="rounded-lg border border-white/[0.11] bg-[#11151B] overflow-hidden"
            >
              <button
                type="button"
                onClick={toggleEraBriefing}
                aria-expanded={openEraBriefing}
                className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03]"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#ECEFF4]">
                    Era &amp; World Briefing
                  </span>
                  <span className="ml-2 font-mono-tabular text-[11px] text-[#96A3B3]">
                    {era?.shortName ?? era?.name ?? state.eraId} ·{' '}
                    {planet?.name ?? state.homeworld}
                  </span>
                </div>
                {openEraBriefing ? (
                  <ChevronUp className="w-4 h-4 text-[#96A3B3] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#96A3B3] shrink-0" aria-hidden="true" />
                )}
              </button>

              {openEraBriefing && (
                <div className="border-t border-white/[0.08] p-3.5 space-y-3.5 text-xs">
                  {era && (
                    <div className="space-y-1">
                      <div className="font-semibold text-[#D98A2B]">
                        {era.name} ({formatGalacticYear(era.startYear)} –{' '}
                        {formatGalacticYear(era.endYear)})
                      </div>
                      <p className="text-[#CBD5E1] leading-relaxed">{era.summary}</p>
                      {eraMainLore && (
                        <p className="text-[#96A3B3] leading-relaxed">{eraMainLore.body}</p>
                      )}
                    </div>
                  )}

                  {eraBattleLore.length > 0 && (
                    <div className="border-t border-white/[0.08] pt-3 space-y-2">
                      <div className="font-semibold text-[#F4D18C]">Defining Battles &amp; Crises</div>
                      {eraBattleLore.map((battle) => (
                        <div key={battle.id} className="space-y-0.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold text-[#ECEFF4]">{battle.title}</span>
                            <button
                              type="button"
                              onClick={() => handleJumpToCodex(battle.id)}
                              className="font-mono-tabular text-[11px] text-[#6BA8D9] hover:text-white underline underline-offset-2 whitespace-nowrap"
                            >
                              Dossier
                            </button>
                          </div>
                          <p className="text-[#96A3B3] leading-relaxed">{battle.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {planet && (
                    <div className="border-t border-white/[0.08] pt-3 space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#6BA8D9]">
                          {planet.name} ({planet.region})
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          Living {planet.cost_of_living.toLocaleString()} cr/yr · Crime{' '}
                          {planet.crime_rate}%
                        </span>
                      </div>
                      <p className="text-[#CBD5E1] leading-relaxed">{planet.description}</p>
                      {planetLore[0] && (
                        <p className="text-[#96A3B3] leading-relaxed">{planetLore[0].body}</p>
                      )}
                    </div>
                  )}

                  {speciesLore[0] && (
                    <div
                      data-testid="era-briefing-species-lore"
                      className="border-t border-white/[0.08] pt-3 space-y-1"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-[#3FA372]">
                          Species: {speciesLore[0].title}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleJumpToCodex(speciesLore[0].id)}
                          className="font-mono-tabular text-[11px] text-[#6BA8D9] hover:text-white underline underline-offset-2 whitespace-nowrap"
                        >
                          Open
                        </button>
                      </div>
                      <p className="text-[#96A3B3] leading-relaxed">{speciesLore[0].body}</p>
                    </div>
                  )}
                </div>
              )}
            </section>

            <Suspense
              fallback={
                <div className="rounded-lg border border-white/[0.11] bg-[#11151B] p-5 text-center text-xs text-[#96A3B3]">
                  Loading Galactic Codex…
                </div>
              }
            >
              <LoreCodexSection
                state={state}
                catalog={catalog}
                open={openCodex}
                onToggle={toggleCodex}
                focusedLoreId={activeFocusedLoreId}
                focusSignal={activeFocusSignal}
                onTravelPlanet={onTravelPlanet}
                onStudyLore={onStudyLore}
              />
            </Suspense>
            </>}
          </div>
        )}
    </>
  );
}
