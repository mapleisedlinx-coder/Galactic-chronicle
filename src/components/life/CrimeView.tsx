import { arcade } from '../../engine/arcade';
import { Lock, Skull } from 'lucide-react';
import { checkCrimeEligibility, launderCredits } from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import { RacketsAndCantinaSection } from '../RacketsAndCantinaSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onCommitCrimeQuick'
  | 'onLaunchCrimeMinigame'
  | 'onSelectAction'
  | 'onCommitExpansionState'
  | 'crimeTierFilter'
  | 'setCrimeTierFilter'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'notoriety'
  | 'crimeRank'
>;

export function CrimeView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onCommitCrimeQuick,
    onLaunchCrimeMinigame,
    onSelectAction,
    onCommitExpansionState,
    crimeTierFilter,
    setCrimeTierFilter,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    notoriety,
    crimeRank,
  } = panel;

  return (
    <>
      {isSectionVisible('crime') && !state.prison && (
        <CollapsibleSection
          id="life-crime"
          testId="life-crime-section"
          title="Underworld Operations & Crime"
          subtitle="Pull illegal heists, track syndicate notoriety, or launder credits to clear galactic heat"
          meta={`${crimeRank} · Record ${state.criminalRecord}`}
          metaAccentClass="text-[#F07171]"
          icon={<Skull className="w-5 h-5 text-[#F07171]" aria-hidden="true" />}
          open={isSectionOpen('crime')}
          onToggle={() => toggleSection('crime')}
          borderClass="border-[#3B262B]"
          bgClass="bg-[#141218]"
        >
          <div className="divide-y divide-[#241A1D]">
            {/* Underworld Notoriety & Laundering Header */}
            <div className="p-4 sm:px-5 space-y-3 bg-[#161116]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono-tabular uppercase text-[#F07171]">Underworld Standing</div>
                  <div className="text-base font-display font-bold text-white">{crimeRank}</div>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                  Notoriety {notoriety}/100
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#24181E] overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#E0A43E] to-[#F07171]" style={{ width: `${notoriety}%` }} />
              </div>
              {onCommitExpansionState && (
                <div>
                  <button
                    type="button"
                    disabled={state.age < 18 || state.credits < 2500 || Boolean(state.prison) || !state.alive}
                    onClick={() => runExpansion(launderCredits(state), 'crime')}
                    className="min-h-[38px] rounded-lg border border-[#3C3222] bg-[#241D12] px-3 text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                  >
                    {state.age < 18
                      ? 'Launder Credits & Scrub Heat (Requires Age 18+)'
                      : 'Launder Credits & Scrub Heat (-35 Heat · 2,500 cr)'}
                  </button>
                </div>
              )}
            </div>

            {/* Crime Tier Filters */}
            <div className="flex flex-wrap gap-1.5 px-4 sm:px-5 py-3 bg-[#100D12]">
              {(['all', 'petty', 'mid', 'major', 'legendary'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setCrimeTierFilter(tier)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular uppercase ${
                    crimeTierFilter === tier
                      ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                      : 'bg-[#0D131B] border border-[#3B262B] text-[#D68989]'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>

            {catalog.crimes
              .filter((crime) => crimeTierFilter === 'all' || (crime.tier ?? 'mid') === crimeTierFilter)
              .map((crime) => {
                const check = checkCrimeEligibility(state, crime);
                const ageLocked = state.age < crime.minAge;
                return (
                  <div
                    key={crime.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-sm font-semibold text-white">{crime.name}</span>
                        <span className="font-mono-tabular text-xs text-[#E0A43E]">
                          {crime.payoutMin.toLocaleString()}–{crime.payoutMax.toLocaleString()} cr
                        </span>
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            ageLocked ? 'text-[#D68989]' : 'text-[#8FA0B5]'
                          }`}
                        >
                          Age {crime.minAge}+
                        </span>
                      </div>
                      <p className="text-xs text-[#B2A8AD] leading-relaxed">{crime.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#9E8B90] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {(() => {
                          const curStat = Math.round(state.stats[crime.stat as keyof typeof state.stats] ?? 0);
                          const statGap = Math.max(0, crime.threshold - curStat);
                          return (
                            <span className={statGap === 0 ? 'text-[#86EFAC]' : 'text-[#F4D18C]'}>
                              {crime.stat[0].toUpperCase() + crime.stat.slice(1)} {curStat}/{crime.threshold}
                              {statGap > 0 ? ` (-${statGap})` : ' (Met)'}
                            </span>
                          );
                        })()}
                        <span>· Sentence {crime.sentenceYears} yr{crime.sentenceYears === 1 ? '' : 's'}</span>
                        <span>· Lethality {Math.round(crime.deathChanceOnFail * 100)}%</span>
                        {!check.eligible && !ageLocked && check.reasons.length > 0 && (
                          <span className="text-[#FCA5A5]">· {check.reasons[0]}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {ageLocked ? (
                        <span className="min-h-[44px] px-3 rounded-lg bg-[#1A1519] border border-[#302227] text-xs font-medium text-[#9A8489] inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Age {crime.minAge}+
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={!check.eligible}
                            onClick={() => onLaunchCrimeMinigame(crime)}
                            aria-label={"Play " + arcade[crime.minigameType].title + " for " + crime.name}
                            className="min-h-[44px] px-3 rounded-lg bg-[#8E2B2F] text-xs font-semibold text-white hover:bg-[#AA3439] disabled:opacity-40 max-w-[100px] break-words"
                          >
                            {arcade[crime.minigameType].title}
                          </button>
                          <button
                            type="button"
                            disabled={!check.eligible}
                            onClick={() => onCommitCrimeQuick(crime.id)}
                            className="min-h-[44px] px-3 rounded-lg border border-[#4A2B30] bg-[#1F1518] text-xs font-medium text-[#E5B8BC] hover:border-[#D65A5A] disabled:opacity-40 whitespace-nowrap"
                          >
                            Quick Run
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </CollapsibleSection>
      )}

      {/* Cantina and underworld rackets */}
      {isSectionVisible('crime') && !state.prison && onCommitExpansionState && (
        <RacketsAndCantinaSection
          state={state}
          onRunExpansion={runExpansion}
          onSelectAction={onSelectAction}
        />
      )}

      {/* 3.9 Smuggling Contracts & Shadow Relic Auctions */}
    </>
  );
}
