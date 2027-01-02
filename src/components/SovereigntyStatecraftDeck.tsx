import React, { useMemo, useState } from 'react';
import { Lock, Scale } from 'lucide-react';
import type {
  GameCatalog,
  SovereigntyStatecraftActionId,
  SovereigntyStatecraftOption,
} from '../engine/types';
import {formatGalacticYear} from '../engine/enginePrimitives';
import { CollapsibleSection } from './CollapsibleSection';

interface SovereigntyStatecraftDeckProps {
  options: SovereigntyStatecraftOption[];
  catalog: GameCatalog;
  defaultOpen?:boolean;
  onExecute: (actionId: SovereigntyStatecraftActionId,signature:string) => void;
}

const STAT_SHORT_LABEL: Record<string, string> = {
  charisma: 'Charisma',
  intellect: 'Intellect',
  combat: 'Combat',
  health: 'Health',
  morale: 'Morale',
};

export const SovereigntyStatecraftDeck: React.FC<SovereigntyStatecraftDeckProps> = ({
  options,
  catalog,
  defaultOpen=true,
  onExecute,
}) => {
  const [filter, setFilter] = useState<'all' | 'ready' | 'locked'>('all');

  const readyCount = useMemo(
    () =>
      options.filter(
        (opt) => opt.unlocked&&!opt.lockReason
      ).length,
    [options]
  );

  const lockedCount = useMemo(
    () => options.filter((opt) => !opt.unlocked||!!opt.lockReason).length,
    [options]
  );

  const filteredOptions = useMemo(() => {
    if (filter === 'ready') {
      return options.filter(
        (opt) => opt.unlocked&&!opt.lockReason
      );
    }
    if (filter === 'locked') {
      return options.filter((opt) => !opt.unlocked||!!opt.lockReason);
    }
    return options;
  }, [options, filter]);

  return (
    <CollapsibleSection
      id="sovereignty-statecraft-deck"
      sectionKey="path_sovereignty_deck"
      defaultOpen={defaultOpen}
      testId="sovereignty-statecraft-section"
      title="Public Statecraft Policies"
      subtitle="Current legal public choices, exact costs and affected sites; no household payout."
      meta={`${readyCount} Ready / ${options.length}`}
      metaAccentClass="text-[#D98A2B]"
      icon={<Scale className="h-4 w-4 text-[#D98A2B] shrink-0" aria-hidden="true" />}
      borderClass="border-[#243449]"
      bgClass="bg-[#0B111A]"
    >
      <div className="p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-[#1A2636] pb-3">
          <div
            role="tablist"
            aria-label="Filter statecraft prerogatives"
            className="flex items-center gap-1 rounded-lg bg-[#111926] p-1 shrink-0"
          >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`min-h-[44px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              filter === 'all'
                ? 'bg-[#E0A43E] text-[#090D12]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            All ({options.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'ready'}
            onClick={() => setFilter('ready')}
            className={`min-h-[44px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              filter === 'ready'
                ? 'bg-[#4EBA87] text-[#090D12]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Ready ({readyCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'locked'}
            onClick={() => setFilter('locked')}
            className={`min-h-[44px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              filter === 'locked'
                ? 'bg-[#38BDF8] text-[#090D12]'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            Locked ({lockedCount})
          </button>
        </div>
      </div>

      {filteredOptions.length === 0 ? (
        <div className="rounded-lg border border-[#1B2534] bg-[#0F1622] px-4 py-5 text-xs text-[#94A3B8]">
          No statecraft prerogatives match this filter right now. Switch back to All to inspect upcoming Echelon unlocks or active cooldowns.
        </div>
      ) : (
        <div
          data-testid="sovereignty-statecraft-grid"
          className="grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          {filteredOptions.map((opt) => {
            const isBlocked=!opt.unlocked||!!opt.lockReason;
            const buttonLabel=isBlocked?'Unavailable':`Enact (${opt.successChance}% odds)`;

            return (
              <article
                key={opt.id}
                data-testid={`sovereignty-statecraft-card-${opt.id}`} data-public-cost={opt.publicCostCredits} data-action-cost={opt.actionCost}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  opt.unlocked
                    ? 'border-[#28394E] bg-[#101824]'
                    : 'border-[#1A2331] bg-[#0C1119] opacity-75'
                }`}
              >
                <div className="space-y-2">
                  {/* Unboxed metadata row */}
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono-tabular text-[11px] text-[#8C9BAE]">
                    <span>
                      <strong className={opt.unlocked ? 'text-[#E0A43E]' : 'text-[#64748B]'}>
                        Echelon {opt.echelonRoman}
                      </strong>
                      <span aria-hidden="true"> · </span>
                      <span>Tier {opt.minTier}+</span>
                      <span aria-hidden="true"> · </span>
                      <span>{opt.pillar}</span>
                    </span>
                    <span className="text-[#7DD3FC]">
                      {STAT_SHORT_LABEL[opt.primaryStat] ?? opt.primaryStat} Check
                    </span>
                  </div>

                  {/* Title & narrative description */}
                  <div>
                    <h5 className="text-sm font-semibold text-white leading-snug">
                      {opt.title}
                    </h5>
                    <p className="mt-1 text-xs text-[#9FB0C3] leading-relaxed">
                      {opt.subtitle}
                    </p>
                  </div>

                  {/* Gains vs Trade-Offs hairline ledger */}
                  <div className="border-t border-[#1C2736] pt-2 space-y-1 text-[11px] font-mono-tabular">
                    <div className="text-[#86EFAC]">
                      <span className="text-[#64748B]">Outcome: </span>
                      {opt.gainsSummary}
                    </div>
                    <div className="text-[#FCA5A5]">
                      <span className="text-[#64748B]">Risk / Cost: </span>
                      Public {opt.publicCostCredits.toLocaleString()} cr · {opt.actionCost} AP · {opt.tradeoffSummary}
                    </div>
                    <p className="text-[#93D5FF]">Affected sites: {opt.affectedSiteIds.map(id=>catalog.planets.find(p=>p.id===id)?.name??id).join(', ')||'No verified scope'}. Expires {formatGalacticYear(opt.expiresYear)}.</p>
                    {opt.lockReason&&<p className="text-[#F4D18C]">{opt.lockReason}</p>}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#1C2736] flex flex-col gap-2.5">
                  <span className="font-mono-tabular text-[11px] text-[#7B8BA0] leading-snug">
                    {opt.loreReference}
                  </span>

                  <button
                    type="button"
                    data-testid={`sovereignty-statecraft-btn-${opt.id}`}
                    aria-label={`${buttonLabel} — ${opt.title}`}
                    disabled={isBlocked}
                    onClick={() => onExecute(opt.id,opt.signature)}
                    className={`w-full min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors ${
                      !isBlocked
                        ? 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61] active:scale-[0.98]'
                        : 'border border-[#243244] bg-[#141D2A] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {!opt.unlocked && <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    <span>{buttonLabel}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>
    </CollapsibleSection>
  );
};
