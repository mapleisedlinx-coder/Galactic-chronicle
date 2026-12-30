import React from 'react';
import { BookOpen } from 'lucide-react';
import type {
  CharacterState,
  EraData,
  FactionData,
  GameCatalog,
  LoreEntry,
} from '../engine/types';
import { formatGalacticYear, getHousingTierById } from '../engine/engine';
import { getNearMissGoals } from '../engine/simulation/addictiveLoops';
import { playDatapadTone } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';
import { EraBackdropImage } from './DatapadEmblem';
import { HousingIllustration } from './HousingIllustration';
import { LightboxCueBadge, type LightboxEntry } from './ImageLightbox';

export interface AppRightRailProps {
  state: CharacterState;
  catalog: GameCatalog;
  currentEra: EraData | undefined;
  currentFaction: FactionData | undefined;
  activeAtmosphere: { biomeName: string; accentHex: string };
  lightbox: { openLightbox: (entries: LightboxEntry[], index?: number) => void } | null;
  nextMilestone: { year: number } | null | undefined;
  legacyScore: number;
  diplomacyMod: { activeTradePacts: number; activeWars: number };
  openRightEra: boolean;
  toggleRightEra: () => void;
  openRightLegacy: boolean;
  toggleRightLegacy: () => void;
  openRightLore: boolean;
  toggleRightLore: () => void;
  topLoreDispatch: LoreEntry | null | undefined;
  relevantLoreDispatches: LoreEntry[];
  activeDispatchIndex: number;
  onOpenLoreInCodex: (loreId: string) => void;
  onNextDispatch: () => void;
}

export const AppRightRail: React.FC<AppRightRailProps> = ({
  state,
  catalog,
  currentEra,
  currentFaction,
  activeAtmosphere,
  lightbox,
  nextMilestone,
  legacyScore,
  diplomacyMod,
  openRightEra,
  toggleRightEra,
  openRightLegacy,
  toggleRightLegacy,
  openRightLore,
  toggleRightLore,
  topLoreDispatch,
  relevantLoreDispatches,
  activeDispatchIndex,
  onOpenLoreInCodex,
  onNextDispatch,
}) => {
  const primaryHome = state.realEstate?.properties.find(p => p.id === state.realEstate?.primaryPropertyId);
  return (
    <aside className="hidden xl:block xl:col-span-3 xl:sticky xl:top-20 datapad-stack">
      {currentEra && (
        <CollapsibleSection
          testId="right-rail-era-card"
          title={currentEra.name}
          subtitle={`${formatGalacticYear(state.currentYear)} · ${activeAtmosphere.biomeName}`}
          meta={currentFaction?.shortName ?? state.factionId}
          open={openRightEra}
          onToggle={toggleRightEra}
          compact
        >
          <div className="relative h-32 w-full">
            <EraBackdropImage
              src={currentEra.bannerImage}
              alt={currentEra.name}
              title={currentEra.name}
              className="h-full w-full"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D141F] via-[#0D141F]/45 to-transparent"
            />
            {lightbox && (
              <button
                type="button"
                onClick={() => {
                  const eraEntries: LightboxEntry[] = catalog.eras.map((era) => ({
                    kind: 'image',
                    src: era.bannerImage,
                    alt: `${era.name} era landscape`,
                    title: era.name,
                    subtitle: `Galactic Era · ${formatGalacticYear(era.startYear)}`,
                    accentHex: era.id === currentEra.id ? activeAtmosphere.accentHex : undefined,
                  }));
                  const idx = Math.max(
                    0,
                    catalog.eras.findIndex((e) => e.id === currentEra.id)
                  );
                  lightbox.openLightbox(eraEntries, idx);
                }}
                aria-label={`Enlarge era artwork: ${currentEra.name}`}
                data-testid="sidebar-era-inspect-btn"
                className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
              >
                <LightboxCueBadge position="top-right" />
              </button>
            )}
            <div className="pointer-events-none absolute bottom-2.5 left-4 right-4 z-20">
              <div
                className="font-mono-tabular text-[11px] font-semibold drop-shadow"
                style={{ color: activeAtmosphere.accentHex }}
              >
                {formatGalacticYear(state.currentYear)} · {activeAtmosphere.biomeName}
              </div>
            </div>
          </div>
          <div className="p-4 space-y-2.5 text-xs">
            <div className="text-[#94A3B8]">
              Allegiance: <span className="text-[#E6EDF5] font-medium">{currentFaction?.name}</span>
            </div>
            {state.galacticState?.timelineMode === 'divergent' &&
            state.galacticState.activeAlternateEra?.crisisCampaign ? (
              <div className="border-t border-white/[0.07] pt-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[#94A3B8]">
                  <span>Era Crisis Campaign</span>
                  <span className="font-mono-tabular text-[#E0A43E] font-semibold">
                    {state.galacticState.activeAlternateEra.crisisCampaign.stage}/
                    {state.galacticState.activeAlternateEra.crisisCampaign.maxStages}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#1C2634] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#E0A43E] transition-[width] duration-300"
                    style={{
                      width: `${Math.round(
                        (state.galacticState.activeAlternateEra.crisisCampaign.stage /
                          Math.max(
                            1,
                            state.galacticState.activeAlternateEra.crisisCampaign.maxStages
                          )) *
                          100
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[11px] text-[#7B8BA0]">
                  {state.galacticState.activeAlternateEra.crisisCampaign.status === 'resolved'
                    ? `Resolved: ${state.galacticState.activeAlternateEra.crisisCampaign.rewardTitle ?? 'Victorious'}`
                    : state.galacticState.activeAlternateEra.crisisVector}
                </div>
              </div>
            ) : nextMilestone ? (
              <div className="border-t border-white/[0.07] pt-2.5">
                <div className="flex items-center justify-between text-[#7B8BA0]">
                  <span>Approaching Turning Point</span>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    in {Math.max(1, nextMilestone.year - state.currentYear)} yr
                  </span>
                </div>
                <div className="font-mono-tabular text-[#E0A43E] font-medium mt-0.5">
                  {formatGalacticYear(nextMilestone.year)}
                </div>
              </div>
            ) : (
              <div className="border-t border-white/[0.07] pt-2.5 text-[#7B8BA0]">
                Final chapter of this era&apos;s recorded timeline.
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection
        testId="right-rail-legacy-card"
        title="Legacy & Circle"
        subtitle={`${(state.ownedStarshipIds ?? []).length} ships · ${state.relationships.length} companions`}
        meta={`${legacyScore.toLocaleString()} pts`}
        open={openRightLegacy}
        onToggle={toggleRightLegacy}
        compact
      >
        <div className="p-4 space-y-1.5 text-xs text-[#9FB0C3]">
          <div>
            <HousingIllustration listingId={primaryHome?.listingId} tierId={state.housingTierId} label={primaryHome?.name ?? getHousingTierById(state.housingTierId).name} compact />
            Quarters:{' '}
            <span className="text-white font-medium">
              {primaryHome?.name ?? getHousingTierById(state.housingTierId).name}
            </span>
          </div>
          <div>
            Diplomacy:{' '}
            <span className="font-mono-tabular text-white font-medium">
              {`${diplomacyMod.activeTradePacts} pacts · ${diplomacyMod.activeWars} wars`}
            </span>
          </div>
          <div>
            Starships Owned:{' '}
            <span className="font-mono-tabular text-white font-medium">
              {(state.ownedStarshipIds ?? []).length}
            </span>
          </div>
          <div>
            Career Honors &amp; Gear:{' '}
            <span className="font-mono-tabular text-[#E0A43E] font-medium">
              {(state.ownedUniqueGear ?? []).length}
            </span>
          </div>
          <div>
            Force Powers:{' '}
            <span className="font-mono-tabular text-white font-medium">
              {(state.learnedForcePowerIds ?? []).length}
            </span>
          </div>
          <div>
            Assets Owned:{' '}
            <span className="font-mono-tabular text-white font-medium">
              {state.ownedAssetIds.length}
            </span>
          </div>
          <div>
            Companions:{' '}
            <span className="font-mono-tabular text-white font-medium">
              {state.relationships.length}
            </span>
          </div>
          <div>
            Criminal Record:{' '}
            <span className="font-mono-tabular text-white font-medium">
              {state.criminalRecord}
            </span>
          </div>
          <div>
            Minigame Masteries:{' '}
            <span className="font-mono-tabular text-[#E0A43E] font-medium">
              {state.minigameStats?.masteries ?? 0} ({state.minigameStats?.won ?? 0} wins)
            </span>
          </div>
          <div>
            Galactic Heat:{' '}
            <span
              className={`font-mono-tabular font-medium ${
                (state.galactic_heat ?? 0) >= 65
                  ? 'text-[#FF8A8A]'
                  : (state.galactic_heat ?? 0) >= 30
                    ? 'text-[#E0A43E]'
                    : 'text-[#67D69F]'
              }`}
            >
              {state.galactic_heat ?? 0}/100
            </span>
          </div>
          <div className="border-t border-white/[0.08] pt-2.5 mt-2.5 space-y-2" data-testid="almost-unlocked-goals">
            <div className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[#E0A43E]">
              Almost Unlocked
            </div>
            {getNearMissGoals(state, catalog).map((goal) => (
              <div key={goal.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#CBD5E1] font-medium truncate">{goal.label}</span>
                  <span className="font-mono-tabular text-[10px] text-[#8FA0B5] shrink-0">
                    {goal.currentText} / {goal.targetText}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#090F18] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#E0A43E] to-[#FCD34D] transition-[width] duration-300"
                    style={{ width: `${Math.max(4, goal.progressPct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </CollapsibleSection>

      {topLoreDispatch && (
        <CollapsibleSection
          testId="lore-dispatch-card"
          title="Galactic Lore Dispatch"
          subtitle={topLoreDispatch.title}
          meta={
            relevantLoreDispatches.length > 1
              ? `${activeDispatchIndex + 1}/${relevantLoreDispatches.length}`
              : `${catalog.lore?.length ?? 0} Lore`
          }
          metaAccentClass="text-[#4EA8DE]"
          icon={<BookOpen className="w-4 h-4 text-[#4EA8DE] shrink-0" aria-hidden="true" />}
          open={openRightLore}
          onToggle={toggleRightLore}
          compact
        >
          <div className="p-4 space-y-2.5">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-white" data-testid="lore-dispatch-title">
                {topLoreDispatch.title}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                {topLoreDispatch.subtitle}
              </div>
            </div>
            <p className="text-xs text-[#9FB0C3] leading-relaxed">{topLoreDispatch.summary}</p>
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                data-testid="lore-dispatch-open"
                onClick={() => onOpenLoreInCodex(topLoreDispatch.id)}
                className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#4EA8DE] hover:text-white transition-colors whitespace-nowrap"
              >
                Read in Codex ({catalog.lore?.length ?? 0})
              </button>
              {relevantLoreDispatches.length > 1 && (
                <button
                  type="button"
                  data-testid="lore-dispatch-next"
                  onClick={() => {
                    playDatapadTone('nav');
                    onNextDispatch();
                  }}
                  className="min-h-[38px] rounded-lg border border-white/10 bg-[#0A1019]/75 px-3 text-xs font-semibold text-[#94A3B8] hover:border-[#E0A43E] hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Next
                </button>
              )}
            </div>
          </div>
        </CollapsibleSection>
      )}
    </aside>
  );
};
