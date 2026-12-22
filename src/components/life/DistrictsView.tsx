import { districtArt } from '../../engine/starlight';
import { Compass, ShieldAlert, Skull } from 'lucide-react';
import { explorePlanetDistrict, getPlanetDistrictExpeditions } from '../../engine/engine';
import {
  getPlanetDistrictProfile,
  runDistrictOperation,
} from '../../engine/districtAndSenateOps';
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

  const districtProfile = currentPlanet ? getPlanetDistrictProfile(state, catalog) : null;

  return (
    <>
      {isSectionVisible('travel') && onCommitExpansionState && currentPlanet && (
        <CollapsibleSection
          id="life-travel"
          testId="life-travel-section"
          title={`${currentPlanet.name} Surface Districts`}
          subtitle="Local law, smuggling rings, civic watch, and planetary surface districts"
          meta={`${state.actionsRemaining}/${state.maxActionsPerYear} actions`}
          metaAccentClass="text-[#4EA8DE]"
          icon={<Compass className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={isSectionOpen('travel')}
          onToggle={() => toggleSection('travel')}
          borderClass="border-[#26384E]"
        >
          <div
            data-testid="planet-districts-section"
            className="bg-[#0B121C] px-4 sm:px-5 py-4 space-y-3.5"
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

            {/* Planetary Civic, Law & Living-Cost Telemetry */}
            {districtProfile && (
              <div
                data-testid="planet-district-telemetry"
                className="rounded-xl border border-[#22344A] bg-[#0F1724] p-3 space-y-2.5"
              >
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-lg border border-white/[0.06] bg-[#0B111A] px-2.5 py-2">
                    <div className="text-[10px] text-[#64748B] uppercase font-mono-tabular">Law Level</div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        districtProfile.lawLevel === 'Martial Law'
                          ? 'text-[#FCA5A5]'
                          : districtProfile.lawLevel === 'Tight'
                            ? 'text-[#F6C86E]'
                            : 'text-[#86EFAC]'
                      }`}
                    >
                      {districtProfile.lawLevel}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#0B111A] px-2.5 py-2">
                    <div className="text-[10px] text-[#64748B] uppercase font-mono-tabular">Economy</div>
                    <div className="font-semibold text-white mt-0.5">
                      {districtProfile.livingCostStatus}
                      {districtProfile.costDeltaPct !== 0
                        ? ` (${districtProfile.costDeltaPct > 0 ? '+' : ''}${districtProfile.costDeltaPct}%)`
                        : ''}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#0B111A] px-2.5 py-2">
                    <div className="text-[10px] text-[#64748B] uppercase font-mono-tabular">Authority</div>
                    <div className="font-semibold text-[#7DD3FC] mt-0.5 truncate">
                      {districtProfile.authorityName}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.06] bg-[#0B111A] px-2.5 py-2">
                    <div className="text-[10px] text-[#64748B] uppercase font-mono-tabular">Sector</div>
                    <div className="font-semibold text-[#E0A43E] mt-0.5 truncate">
                      {districtProfile.borderFlag}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-[#CBD5E1] px-1">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E] mr-1.5">
                    {districtProfile.localHeadlineKind === 'hazard'
                      ? 'Local Alert ·'
                      : districtProfile.localHeadlineKind === 'festival'
                        ? 'Local Festival ·'
                        : 'Market Pulse ·'}
                  </span>
                  {districtProfile.localHeadline}
                </div>

                {/* Smuggling Ring & Civic Watch Operations */}
                <div
                  data-testid="district-smuggling-desk"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-white/[0.08]"
                >
                  <button
                    type="button"
                    data-testid="district-smuggling-run-btn"
                    disabled={actionsLocked || !districtProfile.smugglingQuote.unlocked}
                    onClick={() =>
                      runExpansion(runDistrictOperation(state, catalog, 'contraband'), 'credits')
                    }
                    className="min-h-[64px] rounded-lg border border-[#6E343C] bg-[#1C1115] hover:border-[#F07171] p-2.5 text-left space-y-1 transition-colors disabled:opacity-45"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#FCA5A5] inline-flex items-center gap-1.5">
                        <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Smuggling Ring Run</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#86EFAC]">
                        +{districtProfile.smugglingQuote.payoutCredits.toLocaleString()} cr
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                      {districtProfile.smugglingQuote.unlocked
                        ? `${districtProfile.smugglingQuote.customsRiskPct}% customs sweep risk · -${districtProfile.smugglingQuote.stakeCredits.toLocaleString()} cr if caught · +${districtProfile.smugglingQuote.heatGain} Heat`
                        : districtProfile.smugglingQuote.lockReason}
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="district-civic-watch-btn"
                    disabled={actionsLocked || !districtProfile.civicWatchQuote.unlocked}
                    onClick={() =>
                      runExpansion(runDistrictOperation(state, catalog, 'civic_watch'), 'confirm')
                    }
                    className="min-h-[64px] rounded-lg border border-[#2B4E42] bg-[#0E1D19] hover:border-[#4EBA87] p-2.5 text-left space-y-1 transition-colors disabled:opacity-45"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#86EFAC] inline-flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Civic Watch Patrol</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                        +{districtProfile.civicWatchQuote.payoutCredits.toLocaleString()} cr
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                      {districtProfile.civicWatchQuote.unlocked
                        ? `Lawful 1 AP shift · -${districtProfile.civicWatchQuote.heatRelief} Heat · +${districtProfile.civicWatchQuote.repGain} ${districtProfile.authorityName} Rep`
                        : districtProfile.civicWatchQuote.lockReason}
                    </div>
                  </button>
                </div>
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
                      <img alt="" loading="lazy" className="w-full rounded-lg mb-2 aspect-[2.25] object-cover" src={districtArt(dist.title)} />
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
