import { isOutOfActions } from '../../engine/actionPoints';
import { Compass, FastForward, ScrollText } from 'lucide-react';
import { formatGalacticYear } from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import { ENTRY_ACCENT, ENTRY_KIND_LABEL } from './useChroniclePanel';
import type { useChroniclePanel } from './useChroniclePanel';

type Props = Pick<ReturnType<typeof useChroniclePanel>,
  | 'state'
  | 'onResolveOpportunity'
  | 'openNextForecast'
  | 'toggleNextForecast'
  | 'openYearRecap'
  | 'toggleYearRecap'
  | 'setLogOpen'
  | 'yearlyOpportunity'
  | 'yearRecap'
  | 'nextYearForecast'
>;

export function OpportunitiesView({ panel, only }: { panel: Props; only?: 'current' | 'past' }) {
  const {
    state,
    onResolveOpportunity,
    openNextForecast,
    toggleNextForecast,
    openYearRecap,
    toggleYearRecap,
    setLogOpen,
    yearlyOpportunity,
    yearRecap,
    nextYearForecast,
  } = panel;

  return (
    <>
            {only !== 'past' && yearlyOpportunity && onResolveOpportunity && (
              <CollapsibleSection
                sectionKey="story_yearly_opportunity"
                defaultOpen
                compact
                testId="yearly-galactic-opportunity"
                title={yearlyOpportunity.title}
                subtitle={`OPPORTUNITY · ${yearlyOpportunity.locationLabel}`}
                meta="1 Action"
                metaAccentClass="text-[#D98A2B]"
                icon={<Compass className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                borderClass="border-[#D98A2B]/40"
                bgClass="bg-[#11151B]"
              >
                <div className="px-3.5 py-3 space-y-2.5">
                  <p className="text-xs text-[#96A3B3] leading-relaxed">{yearlyOpportunity.prompt}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {yearlyOpportunity.choices.map((choice) => {
                      const cantAfford = (choice.costCredits ?? 0) > state.credits;
                      const disabled = isOutOfActions(state) || cantAfford;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => onResolveOpportunity(yearlyOpportunity.id, choice.id)}
                          data-testid={`opportunity-choice-${choice.id}`}
                          className="text-left min-h-[44px] rounded-md border border-white/[0.1] bg-[#0D1117] hover:border-[#D98A2B] px-3 py-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <div className="text-xs font-semibold text-[#ECEFF4]">{choice.label}</div>
                          <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                            {choice.tag}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CollapsibleSection>
            )}

            {/* Compact Collapsible Next Year Forecast */}
            {only !== 'past' && nextYearForecast && (
              <CollapsibleSection
                id="story-next-year-forecast"
                open={openNextForecast}
                onToggle={toggleNextForecast}
                compact
                testId="next-year-forecast-card"
                title={`Next Year Forecast · Age ${state.age + 1}`}
                subtitle={
                  nextYearForecast.alerts[0] ??
                  `Projected ${nextYearForecast.net >= 0 ? '+' : ''}${nextYearForecast.net.toLocaleString()} cr net`
                }
                meta={`${nextYearForecast.net >= 0 ? '+' : ''}${nextYearForecast.net.toLocaleString()} cr`}
                metaAccentClass={nextYearForecast.net >= 0 ? 'text-[#3FA372]' : 'text-[#F5A3A3]'}
                icon={<FastForward className="w-4 h-4 text-[#6BA8D9]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="divide-y divide-white/[0.07] text-xs">
                  <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                    <span className="text-[#96A3B3]">
                      Income <strong className="text-[#3FA372]">+{nextYearForecast.income.toLocaleString()} cr</strong>
                    </span>
                    <span className="text-[#96A3B3]">
                      Costs <strong className="text-[#F5A3A3]">{nextYearForecast.expenses > 0 ? '-' : ''}{nextYearForecast.expenses.toLocaleString()} cr</strong>
                    </span>
                    <span className="text-[#96A3B3]">
                      Est. End{' '}
                      <strong className={state.credits + nextYearForecast.net >= 0 ? 'text-[#ECEFF4]' : 'text-[#F5A3A3]'}>
                        {(state.credits + nextYearForecast.net).toLocaleString()} cr
                      </strong>
                    </span>
                  </div>
                  {nextYearForecast.alerts.length > 0 && (
                    <ul className="px-3.5 py-2 space-y-1 text-[11px] text-[#F4D18C]">
                      {nextYearForecast.alerts.map((alert, idx) => (
                        <li key={idx}>• {alert}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </CollapsibleSection>
            )}

            {/* Compact Collapsible Year-in-Review Recap */}
            {only !== 'current' && yearRecap && (
              <CollapsibleSection
                id="story-year-recap"
                open={openYearRecap}
                onToggle={toggleYearRecap}
                compact
                testId="year-in-review-recap"
                title={`Year in Review · ${formatGalacticYear(yearRecap.year)}`}
                subtitle={yearRecap.headline}
                meta={
                  yearRecap.creditDelta !== null
                    ? `${yearRecap.creditDelta >= 0 ? '+' : ''}${yearRecap.creditDelta.toLocaleString()} cr`
                    : `${yearRecap.totalCount} log${yearRecap.totalCount === 1 ? '' : 's'}`
                }
                metaAccentClass={
                  yearRecap.creditDelta !== null
                    ? yearRecap.creditDelta >= 0
                      ? 'text-[#3FA372]'
                      : 'text-[#F5A3A3]'
                    : 'text-[#D98A2B]'
                }
                icon={<ScrollText className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
                borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
                bgClass="holo-glass"
              >
                <div className="divide-y divide-white/[0.07] text-xs">
                  {yearRecap.highlights.length > 0 && (
                    <div className="px-3.5 py-2 space-y-1 bg-[#0D1117]/60 text-[11px] text-[#B8C4D4]">
                      {yearRecap.highlights.map((note, idx) => (
                        <div key={idx} className="leading-snug">
                          • {note}
                        </div>
                      ))}
                    </div>
                  )}
                  {yearRecap.entries.length > 0 ? (
                    yearRecap.entries.map((entry) => (
                      <div key={entry.id} className="px-3.5 py-2 flex items-baseline justify-between gap-2">
                        <span className="text-[#ECEFF4] font-medium min-w-0 truncate">
                          {entry.title}
                        </span>
                        <span
                          className={`font-mono-tabular text-[11px] whitespace-nowrap shrink-0 ${ENTRY_ACCENT[entry.type]}`}
                        >
                          {ENTRY_KIND_LABEL[entry.type]}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="px-3.5 py-2 text-[#B8C4D4]">{yearRecap.headline}</div>
                  )}
                  <div className="px-3.5 py-1.5 bg-[var(--theme-surface-alt,#0D1117)] flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] text-[#7D8B9D]">
                      {yearRecap.totalCount} {yearRecap.totalCount === 1 ? 'record' : 'records'} from{' '}
                      {formatGalacticYear(yearRecap.year)}
                    </span>
                    <button
                      type="button"
                      data-testid="year-recap-jump-log"
                      onClick={() => {
                        setLogOpen(true);
                        requestAnimationFrame(() =>
                          document
                            .getElementById('chronicle-log')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        );
                      }}
                      className="min-h-[44px] px-2.5 text-[11px] font-semibold text-[#6BA8D9] hover:text-white whitespace-nowrap shrink-0"
                    >
                      Open Chronicle ↓
                    </button>
                  </div>
                </div>
              </CollapsibleSection>
            )}
    </>
  );
}
