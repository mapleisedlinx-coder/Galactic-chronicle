import { Award, BookOpen, ChevronDown, ChevronUp, Download, Globe2, ScrollText, ShieldAlert, Zap } from 'lucide-react';
import {
  NEMESIS_GRUDGE_TIERS,
  NEMESIS_REFIT_CATALOG,
  deriveNemesisRefits,
  formatCampaignHonorTheaterLabel,
  formatGalacticYear,
  getAllCampaignVictoryRibbons,
  inferNemesisGrudgeTier,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import { CHRONICLE_FILTERS, ENTRY_ACCENT, ENTRY_KIND_LABEL } from './useChroniclePanel';
import type { useChroniclePanel } from './useChroniclePanel';

type Props = Pick<ReturnType<typeof useChroniclePanel>,
  | 'state'
  | 'logFilter'
  | 'setLogFilter'
  | 'entryLimit'
  | 'setEntryLimit'
  | 'query'
  | 'setQuery'
  | 'logOpen'
  | 'toggleLog'
  | 'expandedArchiveNotes'
  | 'setExpandedArchiveNotes'
  | 'handleDownloadFeedStory'
  | 'handleJumpToCodex'
  | 'filteredEntries'
  | 'visibleEntries'
  | 'entryLoreMatches'
>;

export function HistoryView({ panel }: { panel: Props }) {
  const {
    state,
    logFilter,
    setLogFilter,
    entryLimit,
    setEntryLimit,
    query,
    setQuery,
    logOpen,
    toggleLog,
    expandedArchiveNotes,
    setExpandedArchiveNotes,
    handleDownloadFeedStory,
    handleJumpToCodex,
    filteredEntries,
    visibleEntries,
    entryLoreMatches,
  } = panel;

  return (
    <>
            <CollapsibleSection
              id="chronicle-log"
              open={logOpen}
              onToggle={toggleLog}
              testId="chronicle-log-section"
              title="Life Chronicle"
              subtitle="Full year-by-year galactic log, decisions, and archive cross-links"
              meta={`${filteredEntries.length} ${filteredEntries.length === 1 ? 'entry' : 'entries'}`}
              metaAccentClass="text-[var(--theme-accent,#D98A2B)]"
              icon={<ScrollText className="w-4 h-4 text-[var(--theme-accent,#D98A2B)]" aria-hidden="true" />}
              borderClass="border-[var(--theme-border,rgba(214,224,236,0.12))]"
              bgClass="holo-glass"
            >
              {/* Export Row */}
              <div className="px-3.5 py-2 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 bg-[var(--theme-surface-alt,#0D1117)]">
                <span className="font-mono-tabular text-[11px] text-[#7D8B9D] truncate">
                  Galactic Novelization · Read &amp; Export
                </span>
                <button
                  type="button"
                  data-testid="chronicle-download-txt-btn"
                  onClick={handleDownloadFeedStory}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded border border-[#D98A2B]/45 bg-[#19150E] px-3 text-[11px] font-semibold text-[#F4D18C] hover:border-[#D98A2B] hover:text-white whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                  <span>Read &amp; Export (.txt)</span>
                </button>
              </div>

              {/* Family Roots 1-line prologue */}
              {state.familyPrologue && (
                <div
                  data-testid="chronicle-family-prologue"
                  className="px-3.5 py-2 border-b border-white/[0.07] bg-[#0D1117]/60 text-xs text-[#96A3B3] leading-relaxed"
                >
                  <span className="font-semibold text-[#D98A2B] mr-1.5">Roots:</span>
                  {state.familyPrologue}
                </div>
              )}

              {/* Sector Campaign Honors & Nemesis Admirals Dossier */}
              {(() => {
                const campaignRibbons = getAllCampaignVictoryRibbons(state);
                const nemesisLedger = state.chronicleSystems?.nemesisLedger ?? [];
                if (campaignRibbons.length === 0 && nemesisLedger.length === 0) return null;
                return (
                  <div
                    data-testid="chronicle-honors-nemesis-dossier"
                    className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#0A0F16] space-y-2.5 text-xs"
                  >
                    {campaignRibbons.length > 0 && (
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 font-semibold text-[#D98A2B]">
                          <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Sector Campaign Victory Ribbons ({campaignRibbons.length})</span>
                        </div>
                        <div className="divide-y divide-white/[0.05]">
                          {campaignRibbons.slice(0, 6).map((ribbon) => (
                            <div
                              key={ribbon.id}
                              className="py-1 flex flex-wrap items-baseline justify-between gap-2"
                            >
                              <span className="font-semibold text-[#ECEFF4]">{ribbon.title}</span>
                              <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                                {formatCampaignHonorTheaterLabel(ribbon.theater)} · {formatGalacticYear(ribbon.yearEarned)}
                                {ribbon.nemesisDefeated ? ' · Nemesis Defeated' : ribbon.decisive ? ' · Decisive' : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {nemesisLedger.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-white/[0.06]">
                        <div className="inline-flex items-center gap-1.5 font-semibold text-[#FCA5A5]">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Nemesis Admirals ({nemesisLedger.length})</span>
                        </div>
                        <div className="divide-y divide-white/[0.05]">
                          {nemesisLedger.slice(0, 4).map((nem) => {
                            const tier = inferNemesisGrudgeTier(nem);
                            const tierMeta = NEMESIS_GRUDGE_TIERS[tier];
                            const refits = deriveNemesisRefits(nem.name, tier, nem.refits);
                            return (
                              <div key={nem.id} className="py-1 space-y-0.5">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span className="font-semibold text-[#FCA5A5]">
                                    {nem.name}
                                    {nem.callsign ? ` · ${nem.callsign}` : ''}
                                  </span>
                                  <span className="font-mono-tabular text-[11px] text-[#FDE68A]">
                                    Tier {tier}/4 ({tierMeta.title}) · {nem.encounters} Clash{nem.encounters === 1 ? '' : 'es'}
                                  </span>
                                </div>
                                {refits.length > 0 && (
                                  <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                                    Refits: {refits.map((id) => NEMESIS_REFIT_CATALOG[id].shortTag).join(' · ')}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="px-3 pt-3">
                <input type="search" aria-label="Search life chronicle" placeholder="Search memories, years or people" value={query}
                  data-testid="log-query" className="w-full min-h-[44px] px-3 rounded-lg border border-[#32475e] bg-[#091320] text-base text-white"
                  onChange={e => {setQuery(e.target.value);setEntryLimit(20)}}/>
              </div>
              {/* Slim Text Filter Bar (No Pill Sandwiches) */}
              <div className="px-3.5 py-2 border-b border-white/[0.08] bg-[var(--theme-surface-alt,#0D1117)] flex items-center gap-1 overflow-x-auto">
                {CHRONICLE_FILTERS.map((f) => {
                  const active = logFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {setLogFilter(f.id);setEntryLimit(20)}}
                      data-testid={`chronicle-filter-${f.id}`}
                      className={`min-h-[30px] rounded px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[var(--theme-accent,#D98A2B)] text-[#090B0E]'
                          : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {/* Clean Hairline Chronicle Rows */}
              <div className="divide-y divide-white/[0.07]">
                {visibleEntries.length === 0 ? (
                  <p className="px-3.5 py-6 text-xs text-[#7B8BA0]">
                    No entries recorded under this filter yet.
                  </p>
                ) : (
                  visibleEntries.map((entry, idx) => {
                    const archiveMatch = entryLoreMatches.get(entry.id) ?? null;
                    const noteExpanded = Boolean(expandedArchiveNotes[entry.id]);
                    const isGalacticMilestone = entry.type === 'milestone';
                    const isCharacterEvent = entry.type === 'event';
                    const isLatest = idx === 0;
                    return (
                      <article
                        key={entry.id}
                        data-chronicle-type={entry.type}
                        className={`px-3.5 py-3 transition-colors ${
                          isGalacticMilestone
                            ? 'bg-[#1A1215]/70'
                            : isLatest
                              ? 'bg-white/[0.02]'
                              : ''
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h4 className="text-sm font-semibold text-[#ECEFF4] inline-flex items-center gap-1.5">
                              {isGalacticMilestone && (
                                <Globe2
                                  className="w-3.5 h-3.5 text-[#DC4C4C] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {isCharacterEvent && (
                                <Zap
                                  className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{entry.title}</span>
                            </h4>
                            <span className="font-mono-tabular text-[11px] text-[#7D8B9D] whitespace-nowrap">
                              {formatGalacticYear(entry.year)} · Age {entry.age} ·{' '}
                              <span className={ENTRY_ACCENT[entry.type]}>
                                {ENTRY_KIND_LABEL[entry.type]}
                              </span>
                            </span>
                          </div>
                          <p className="text-xs sm:text-[13px] text-[#B8C4D4] leading-relaxed">
                            {entry.body}
                          </p>
                          {archiveMatch && (
                            <div className="pt-0.5">
                              <button
                                type="button"
                                data-testid={`chronicle-archive-note-${entry.id}`}
                                aria-expanded={noteExpanded}
                                onClick={() =>
                                  setExpandedArchiveNotes((prev) => ({
                                    ...prev,
                                    [entry.id]: !prev[entry.id],
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6BA8D9] hover:text-[#ECEFF4] transition-colors"
                              >
                                <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Archive: {archiveMatch.title}</span>
                                {noteExpanded ? (
                                  <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-3 h-3 shrink-0" aria-hidden="true" />
                                )}
                              </button>
                              {noteExpanded && (
                                <div className="mt-2 border-l-2 border-[#6BA8D9]/50 pl-3 py-1 space-y-1 text-xs">
                                  <div className="font-mono-tabular text-[11px] text-[#6BA8D9]">
                                    {archiveMatch.subtitle}
                                  </div>
                                  <p className="text-[#CBD5E1] leading-relaxed">
                                    {archiveMatch.body}
                                  </p>
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                    {archiveMatch.keyFigures.length > 0 ? (
                                      <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                                        Figures:{' '}
                                        <span className="text-[#D98A2B]">
                                          {archiveMatch.keyFigures.join(' · ')}
                                        </span>
                                      </span>
                                    ) : (
                                      <span />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleJumpToCodex(archiveMatch.id)}
                                      className="font-mono-tabular text-[11px] font-semibold text-[#6BA8D9] hover:text-white underline underline-offset-2 whitespace-nowrap"
                                    >
                                      Open in Codex
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
                {filteredEntries.length > 20 && (
                  <div className="px-3.5 py-2.5 bg-[#0D1117] flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] text-[#8A9BB0]">
                      Showing {visibleEntries.length} of {filteredEntries.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEntryLimit(v => v >= filteredEntries.length ? 20 : v + 20)}
                      className="min-h-[32px] rounded border border-white/[0.12] bg-[#11151B] px-3 text-xs font-semibold text-[#D98A2B] hover:border-[#D98A2B]"
                    >
                      {entryLimit >= filteredEntries.length ? 'Show recent 20' : 'Load older entries'}
                    </button>
                  </div>
                )}
              </div>
            </CollapsibleSection>
    </>
  );
}
