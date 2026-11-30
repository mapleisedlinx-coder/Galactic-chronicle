import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  Crown,
  HeartPulse,
  ScrollText,
  Sparkles,
  Swords,
} from 'lucide-react';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../engine/types';
import {
  checkPromotionEligibility,
  ensureGalacticTimelineState,
  formatGalacticYear,
  getCurrentPlanet,
  getEffectiveEraData,
  getGalacticDirectivesForCharacter,
  getLoreForEra,
  getLoreForPlanet,
  getRelevantLoreEntries,
  getTurnAdvisorHint,
  MEDBAY_PATCH_COST,
} from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';
import { LoreCodexSection } from './LoreCodexSection';
import { VitalsSidebar } from './VitalsSidebar';

interface ChroniclePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
  onMedbayTreat?: () => void;
  onSelectTab?: (tab: 'chronicle' | 'career' | 'activities' | 'factions' | 'life') => void;
  focusCodexSignal?: number;
}

type ChronicleFilter = 'all' | 'events' | 'career' | 'faction' | 'life' | 'warning';

const CHRONICLE_FILTERS: Array<{ id: ChronicleFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'events', label: 'Events' },
  { id: 'career', label: 'Career' },
  { id: 'faction', label: 'Factions' },
  { id: 'life', label: 'Life' },
  { id: 'warning', label: 'Hazards' },
];

const ENTRY_ACCENT: Record<ChronicleEntry['type'], { text: string; dot: string; badge: string }> = {
  milestone: {
    text: 'text-[#F4D18C]',
    dot: 'bg-[#E0A43E] shadow-[0_0_8px_rgba(224,164,62,0.7)]',
    badge: 'border-[#E0A43E]/40 bg-[#221A0E] text-[#F4D18C]',
  },
  career: {
    text: 'text-[#7DD3FC]',
    dot: 'bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.65)]',
    badge: 'border-[#38BDF8]/35 bg-[#0C1E2E] text-[#7DD3FC]',
  },
  event: {
    text: 'text-[#DDD6FE]',
    dot: 'bg-[#A78BFA] shadow-[0_0_8px_rgba(167,139,250,0.65)]',
    badge: 'border-[#A78BFA]/35 bg-[#1B142C] text-[#DDD6FE]',
  },
  faction: {
    text: 'text-[#FDBA74]',
    dot: 'bg-[#F97316] shadow-[0_0_8px_rgba(249,115,22,0.65)]',
    badge: 'border-[#F97316]/35 bg-[#24160E] text-[#FDBA74]',
  },
  life: {
    text: 'text-[#94A3B8]',
    dot: 'bg-[#64748B]',
    badge: 'border-[#334155] bg-[#0F1724] text-[#94A3B8]',
  },
  warning: {
    text: 'text-[#FCA5A5]',
    dot: 'bg-[#EF4444] shadow-[0_0_8px_rgba(239,68,68,0.7)]',
    badge: 'border-[#EF4444]/40 bg-[#261115] text-[#FCA5A5]',
  },
  death: {
    text: 'text-[#FCA5A5]',
    dot: 'bg-[#DC2626] shadow-[0_0_10px_rgba(220,38,38,0.8)]',
    badge: 'border-[#DC2626]/50 bg-[#2B1014] text-[#FCA5A5]',
  },
};

const ENTRY_KIND_LABEL: Record<ChronicleEntry['type'], string> = {
  milestone: 'Galactic Event',
  career: 'Career',
  event: 'Encounter',
  faction: 'Allegiance',
  life: 'Chronicle',
  warning: 'Hazard',
  death: 'Final Record',
};

const ADVISOR_TONE_STYLES = {
  red: 'border-[#EF4444]/45 bg-gradient-to-r from-[#281016]/95 to-[#160D14]/90 text-[#FECACA]',
  green: 'border-[#10B981]/45 bg-gradient-to-r from-[#0C261E]/95 to-[#0B171A]/90 text-[#A7F3D0]',
  amber: 'border-[#E0A43E]/45 bg-gradient-to-r from-[#241B0E]/95 to-[#131520]/90 text-[#FDE68A]',
  blue: 'border-[#38BDF8]/40 bg-gradient-to-r from-[#0C1F32]/95 to-[#0C1322]/90 text-[#BAE6FD]',
} as const;

export const ChroniclePanel: React.FC<ChroniclePanelProps> = ({
  state,
  catalog,
  onAgeUp,
  onMedbayTreat,
  onSelectTab,
  focusCodexSignal = 0,
}) => {
  const [openLog, setOpenLog] = useState(true);
  const [openEraBriefing, setOpenEraBriefing] = useState(false);
  const [openCodex, setOpenCodex] = useState(false);
  const [logFilter, setLogFilter] = useState<ChronicleFilter>('all');

  React.useEffect(() => {
    if (focusCodexSignal > 0) {
      setOpenCodex(true);
    }
  }, [focusCodexSignal]);

  const era = getEffectiveEraData(state, catalog);
  const planet = getCurrentPlanet(state, catalog);
  const eraLore = useMemo(() => getLoreForEra(state.eraId, catalog), [state.eraId, catalog]);
  const planetLore = useMemo(
    () => (planet ? getLoreForPlanet(planet.id, catalog) : []),
    [planet, catalog]
  );
  const advisor = useMemo(() => getTurnAdvisorHint(state, catalog), [state, catalog]);
  const promoCheck = useMemo(() => checkPromotionEligibility(state, catalog), [state, catalog]);
  const directives = useMemo(
    () => getGalacticDirectivesForCharacter(state, catalog),
    [state, catalog]
  );
  const galacticState = useMemo(
    () => ensureGalacticTimelineState(state, catalog),
    [state, catalog]
  );
  const relevantLoreCount = useMemo(
    () => getRelevantLoreEntries(state, catalog).length,
    [state, catalog]
  );
  const unlockedDirectivesCount = directives.filter((d) => d.unlocked).length;
  const relicCount = (galacticState.discoveredRelics ?? []).length;

  const filteredEntries = useMemo(() => {
    if (logFilter === 'all') return state.chronicle;
    return state.chronicle.filter((entry) => {
      if (logFilter === 'events') return entry.type === 'event' || entry.type === 'milestone';
      if (logFilter === 'warning') return entry.type === 'warning' || entry.type === 'death';
      return entry.type === logFilter;
    });
  }, [state.chronicle, logFilter]);

  const allExpanded = openLog && openEraBriefing && openCodex;
  const setAll = (next: boolean) => {
    setOpenLog(next);
    setOpenEraBriefing(next);
    setOpenCodex(next);
  };

  return (
    <div className="space-y-4">
      {/* Mobile-only Vitals Summary directly at top of Chronicle tab */}
      <div className="lg:hidden">
        <VitalsSidebar
          state={state}
          catalog={catalog}
          onAgeUp={onAgeUp}
          onMedbayTreat={onMedbayTreat}
          showDesktopAgeButton={false}
        />
      </div>

      {/* Turn Advisor Tactical Recommendation */}
      {advisor && (
        <div
          data-testid="turn-advisor-banner"
          className={`rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 backdrop-blur-md shadow-lg ${ADVISOR_TONE_STYLES[advisor.tone]}`}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 font-display text-sm font-bold tracking-wider uppercase">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tactical Advisor · {advisor.title}</span>
            </div>
            <p className="text-xs opacity-90 leading-relaxed">{advisor.detail}</p>
          </div>
          {onSelectTab && advisor.targetTab && (
            <button
              type="button"
              onClick={() => onSelectTab(advisor.targetTab!)}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-current/35 bg-black/30 px-3.5 text-xs font-semibold hover:bg-black/45 whitespace-nowrap shrink-0"
            >
              <span>Open {advisor.targetTab[0].toUpperCase() + advisor.targetTab.slice(1)}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Tactical Quick-Command Dock */}
      {state.alive && !state.prison && onSelectTab && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('career')}
            className={`rounded-xl border p-2.5 text-left transition-all flex flex-col justify-between gap-1 ${
              promoCheck.eligible
                ? 'holo-card-amber border-[#E0A43E]/70 text-white'
                : 'holo-card text-[#CBD5E1] hover:border-[#38BDF8]/40'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <Crown className={`w-4 h-4 ${promoCheck.eligible ? 'text-[#F4D18C]' : 'text-[#94A3B8]'}`} />
              {promoCheck.eligible && (
                <span className="h-2 w-2 rounded-full bg-[#E0A43E] animate-pulse" />
              )}
            </div>
            <div>
              <div className="text-xs font-bold leading-tight">
                {promoCheck.eligible ? 'Promotion Ready' : 'Career Ladder'}
              </div>
              <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                {promoCheck.eligible ? promoCheck.nextJob?.title : 'Ranks & Duties'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('career')}
            className="holo-card rounded-xl p-2.5 text-left hover:border-[#38BDF8]/45 flex flex-col justify-between gap-1"
          >
            <div className="flex items-center justify-between gap-1">
              <Swords className="w-4 h-4 text-[#38BDF8]" />
              <span className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                {unlockedDirectivesCount}/{directives.length}
              </span>
            </div>
            <div>
              <div className="text-xs font-bold text-white leading-tight">Command &amp; Relics</div>
              <div className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                {relicCount > 0
                  ? `${relicCount} Relic${relicCount === 1 ? '' : 's'} · Directives`
                  : galacticState.activeRival
                    ? 'Nemesis Active!'
                    : 'Digs & Decrees'}
              </div>
            </div>
          </button>

          {onMedbayTreat && state.stats.health <= 75 && state.actionsRemaining > 0 ? (
            <button
              type="button"
              disabled={state.credits < MEDBAY_PATCH_COST}
              onClick={onMedbayTreat}
              className="holo-card rounded-xl border-[#4EBA87]/45 p-2.5 text-left hover:border-[#4EBA87] disabled:opacity-40 flex flex-col justify-between gap-1"
            >
              <div className="flex items-center justify-between gap-1">
                <HeartPulse className="w-4 h-4 text-[#4EBA87]" />
                <span className="font-mono-tabular text-[10px] text-[#4EBA87]">{MEDBAY_PATCH_COST} cr</span>
              </div>
              <div>
                <div className="text-xs font-bold text-white leading-tight">Quick Med-Bay</div>
                <div className="font-mono-tabular text-[10px] text-[#9BEBC5]">+24 HP Instant</div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSelectTab('activities')}
              className="holo-card rounded-xl p-2.5 text-left hover:border-[#38BDF8]/45 flex flex-col justify-between gap-1"
            >
              <div className="flex items-center justify-between gap-1">
                <Compass className="w-4 h-4 text-[#4EBA87]" />
                <span className="font-mono-tabular text-[10px] text-[#4EBA87]">
                  {state.actionsRemaining} left
                </span>
              </div>
              <div>
                <div className="text-xs font-bold text-white leading-tight">Train &amp; Explore</div>
                <div className="font-mono-tabular text-[10px] text-[#94A3B8]">Stats &amp; Activities</div>
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => setOpenCodex(true)}
            className="holo-card rounded-xl p-2.5 text-left hover:border-[#38BDF8]/45 flex flex-col justify-between gap-1"
          >
            <div className="flex items-center justify-between gap-1">
              <BookOpen className="w-4 h-4 text-[#A78BFA]" />
              <span className="font-mono-tabular text-[10px] text-[#C4B5FD]">
                {relevantLoreCount} Lore
              </span>
            </div>
            <div>
              <div className="text-xs font-bold text-white leading-tight">Galactic Codex</div>
              <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                {(galacticState.proceduralLoreLog ?? []).length > 0
                  ? `${galacticState.proceduralLoreLog.length} Dynamic Entries`
                  : 'Canon & Legends'}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Category Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono-tabular text-xs text-[#8FA5BF]">
          {era?.name ?? state.eraId} · {formatGalacticYear(state.currentYear)} · {state.actionsRemaining}/{state.maxActionsPerYear} actions left
        </span>
        <button
          type="button"
          onClick={() => setAll(!allExpanded)}
          className="holo-pill min-h-[34px] rounded-lg px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#38BDF8]/50 hover:text-white whitespace-nowrap"
        >
          {allExpanded ? 'Collapse All' : 'Expand All Sections'}
        </button>
      </div>

      {/* 1. HoloNet Timeline Chronicle Log Feed */}
      <CollapsibleSection
        id="chronicle-log"
        testId="chronicle-log-section"
        title="Life Chronicle"
        subtitle={`${era?.name ?? state.eraId} · ${formatGalacticYear(state.currentYear)}`}
        meta={`${filteredEntries.length}/${state.chronicle.length} Entries`}
        icon={<ScrollText className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openLog}
        onToggle={() => setOpenLog((v) => !v)}
      >
        <div className="px-4 sm:px-5 py-2.5 border-b border-[#1E2E44]/80 bg-[#080E18]/90 flex flex-wrap gap-1.5">
          {CHRONICLE_FILTERS.map((f) => {
            const active = logFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setLogFilter(f.id)}
                data-testid={`chronicle-filter-${f.id}`}
                className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E0A43E] text-[#070B12] shadow-[0_0_12px_rgba(224,164,62,0.3)]'
                    : 'border border-[#223247] bg-[#0F1724] text-[#8FA5BF] hover:text-white hover:border-[#38BDF8]/40'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-5">
          {filteredEntries.length === 0 ? (
            <p className="py-4 text-xs text-[#7B8FA8]">
              No entries recorded under this filter yet.
            </p>
          ) : (
            <div className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-[2px] before:bg-gradient-to-b before:from-[#38BDF8]/50 before:via-[#1E2E44] before:to-transparent">
              {filteredEntries.map((entry) => {
                const style = ENTRY_ACCENT[entry.type];
                return (
                  <article
                    key={entry.id}
                    className="relative rounded-xl border border-[#1E2E44]/80 bg-[#0A111D]/85 p-3.5 space-y-1.5 hover:border-[#38BDF8]/30 transition-colors"
                  >
                    <span
                      className={`absolute -left-[21px] top-4 h-3 w-3 rounded-full ring-4 ring-[#0B121E] ${style.dot}`}
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-[#F8FAFC] leading-snug">
                        {entry.title}
                      </h4>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase ${style.badge}`}
                        >
                          {ENTRY_KIND_LABEL[entry.type]}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[#7B8FA8] whitespace-nowrap">
                          {formatGalacticYear(entry.year)} · Age {entry.age}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-[#B8C7D9] leading-relaxed">{entry.body}</p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* 2. Era & Planetary Context Briefing */}
      <CollapsibleSection
        id="era-world-briefing"
        testId="era-briefing-section"
        title="Era & Sector Lore Briefing"
        subtitle={`${era?.name ?? state.eraId} · Stationed on ${planet?.name ?? state.homeworld}`}
        meta={era?.currencyName ?? 'Holocron'}
        metaAccentClass="text-[#4EBA87]"
        icon={<Compass className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
        open={openEraBriefing}
        onToggle={() => setOpenEraBriefing((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">
          {era && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#E0A43E]">
                {era.name} ({formatGalacticYear(era.startYear)} – {formatGalacticYear(era.endYear)})
              </div>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{era.summary}</p>
              {eraLore[0] && (
                <p className="text-xs text-[#9FB0C3] leading-relaxed pt-1">{eraLore[0].body}</p>
              )}
            </div>
          )}

          {planet && (
            <div className="border-t border-[#1E2E44] pt-3.5 space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#38BDF8]">
                  Current World: {planet.name} ({planet.region})
                </span>
                <span className="font-mono-tabular text-[11px] text-[#7B8FA8]">
                  Living {planet.cost_of_living.toLocaleString()} cr/yr · Crime {planet.crime_rate}%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{planet.description}</p>
              {planetLore[0] && (
                <p className="text-xs text-[#9FB0C3] leading-relaxed pt-1">{planetLore[0].body}</p>
              )}
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* 3. Full Galactic Codex Lore Archive */}
      <LoreCodexSection
        state={state}
        catalog={catalog}
        open={openCodex}
        onToggle={() => setOpenCodex((v) => !v)}
      />
    </div>
  );
};
