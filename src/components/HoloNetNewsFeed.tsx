import React, { useMemo } from 'react';
import { Radio, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { formatGalacticYear, getEraById, getTierAuthorityProfile } from '../engine/engine';

interface HoloNetNewsFeedProps {
  state: CharacterState;
  catalog: GameCatalog;
}

interface HoloNetAlertItem {
  id: string;
  yearStr: string;
  category: 'directive' | 'promotion' | 'milestone' | 'conflict' | 'decree';
  headline: string;
  body: string;
  factionId: string;
  tone: 'amber' | 'cyan' | 'red' | 'green';
}

export const HoloNetNewsFeed: React.FC<HoloNetNewsFeedProps> = ({ state, catalog }) => {
  const era = getEraById(catalog, state.eraId);
  const profile = useMemo(() => getTierAuthorityProfile(state, catalog), [state, catalog]);

  const alerts = useMemo(() => {
    const list: HoloNetAlertItem[] = [];
    const entries = state.chronicle ?? [];

    for (const entry of entries) {
      if (entry.type === 'milestone' || entry.type === 'career' || entry.type === 'faction' || entry.type === 'warning') {
        let cat: HoloNetAlertItem['category'] = 'milestone';
        let tone: HoloNetAlertItem['tone'] = 'amber';

        const titleLower = entry.title.toLowerCase();
        if (titleLower.includes('promote') || titleLower.includes('investiture')) {
          cat = 'promotion';
          tone = 'green';
        } else if (titleLower.includes('directive') || titleLower.includes('decree') || titleLower.includes('annex') || titleLower.includes('superproject')) {
          cat = 'directive';
          tone = 'cyan';
        } else if (titleLower.includes('war') || titleLower.includes('sabotage') || titleLower.includes('riot') || titleLower.includes('hazard')) {
          cat = 'conflict';
          tone = 'red';
        }

        list.push({
          id: entry.id,
          yearStr: formatGalacticYear(entry.year),
          category: cat,
          headline: entry.title,
          body: entry.body,
          factionId: state.factionId,
          tone,
        });
      }
    }

    const procLore = state.galacticState?.proceduralLoreLog ?? [];
    for (const lore of procLore) {
      list.push({
        id: lore.id,
        yearStr: formatGalacticYear(state.currentYear),
        category: 'directive',
        headline: lore.title,
        body: lore.summary,
        factionId: state.factionId,
        tone: 'cyan',
      });
    }

    if (list.length === 0) {
      list.push({
        id: 'holo_default_1',
        yearStr: formatGalacticYear(state.currentYear),
        category: 'milestone',
        headline: `HoloNet News Flash: Stability on ${era?.name ?? 'the Outer Rim'}`,
        body: `Coruscant Central Core Broadcast reports steady hyperlane commerce and sector patrol compliance across all major planetary nodes under ${profile.trackTitle}.`,
        factionId: state.factionId,
        tone: 'amber',
      });
    }

    return list.slice(0, 6);
  }, [state, era, profile]);

  const TONE_STYLES = {
    amber: 'border-[#E0A43E]/40 bg-[#171410] text-[#F4D18C]',
    cyan: 'border-[#38BDF8]/40 bg-[#0E1A24] text-[#A8D8FF]',
    red: 'border-[#EF4444]/40 bg-[#241012] text-[#FFB4B4]',
    green: 'border-[#10B981]/40 bg-[#10241C] text-[#9BEBC5]',
  } as const;

  return (
    <div
      data-testid="holonet-news-feed"
      className="rounded-xl border border-[#2B394C] bg-[#0D131B] p-4 text-[#E6EDF5] shadow-xl relative overflow-hidden"
    >
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-[#E0A43E]/10 via-transparent to-transparent pointer-events-none" />

      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#1E2937]">
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-[#16202D] border border-[#2C3A4F] text-[#E0A43E]">
            <Radio className="w-4 h-4 animate-pulse" aria-hidden="true" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#EF4444] animate-ping" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold tracking-wider text-white uppercase flex items-center gap-2">
              <span>HoloNet Live Broadcast Feed</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#E0A43E]/15 text-[#E0A43E] border border-[#E0A43E]/35">
                TIER {profile.rankTier} · {profile.impactPct}% IMPACT
              </span>
            </h3>
            <p className="text-[11px] text-[#94A3B8]">
              Dynamic galactic synthesis of player command decisions, career investitures & sector milestones.
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#131A23] border border-[#253142] text-[10px] font-mono text-[#38BDF8]">
          <Zap className="w-3 h-3 text-[#38BDF8]" />
          <span>BROADCAST ACTIVE</span>
        </div>
      </div>

      <div className="mt-3.5 space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
        {alerts.map((item, idx) => (
          <div
            key={item.id + idx}
            className={`rounded-lg border px-3.5 py-2.5 transition-colors ${TONE_STYLES[item.tone]}`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-mono text-[10px] uppercase font-bold tracking-wider opacity-85">
                [HOLONET FLASH · {item.yearStr}]
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/30 opacity-90">
                {item.category.toUpperCase()}
              </span>
            </div>
            <h4 className="font-display text-sm font-bold tracking-wide text-white">
              {item.headline}
            </h4>
            <p className="mt-1 text-xs opacity-90 leading-relaxed font-sans">
              {item.body}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
