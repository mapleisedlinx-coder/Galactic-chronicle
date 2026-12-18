import React from 'react';
import { DirectoryContext } from './wayfinding';
import { ChevronDown, ArrowUpRight } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

export const HubLocation = React.createContext('');

export interface TabActionTile<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  alert?: boolean;
  locked?: boolean;
  title?: string;
}

interface TabActionGridProps<T extends string> {
  ariaLabel: string;
  testIdPrefix: string;
  items: Array<TabActionTile<T>>;
  activeId: T;
  onChange: (id: T) => void;
  summary?: React.ReactNode;
  rightSlot?: React.ReactNode;
  columns?: 2 | 3 | 4 | 5;
  sectionKey?: string;
  related?: Array<[key: string, label: string]>;
  defaultOpen?: boolean;
}

const SEGMENT_GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
};

/**
 * Collapsible single-row segmented sub-tab bar with compact contextual header.
 * Keeps portrait mobile touch targets >= 44px and single-line labels with zero multi-row menu bloat.
 */
export function TabActionGrid<T extends string>({
  ariaLabel,
  testIdPrefix,
  items,
  activeId,
  onChange,
  summary,
  rightSlot,
  sectionKey,
  related,
  defaultOpen = true,
}: TabActionGridProps<T>) {
  const place = React.useContext(HubLocation);
  const resolvedKey = sectionKey ?? `menu_subtabs_${testIdPrefix}`;
  const [isOpen, toggleOpen] = useCollapsiblePreference(resolvedKey, defaultOpen);
  const gridColsClass = SEGMENT_GRID_COLS[Math.min(4, Math.max(1, items.length))] ?? 'grid-cols-4';
  const activeItem = items.find((item) => item.id === activeId) ?? items[0];
  const hasOtherAlert = items.some((item) => item.id !== activeId && item.alert);
  const hasMultipleTabs = items.length > 1;

  return (
    <section
      aria-label={ariaLabel}
      data-current-view={activeId}
      data-collapsed={isOpen ? 'false' : 'true'}
      data-testid={`${testIdPrefix}-grid`}
      className="wf-views rounded-xl border border-[var(--theme-border,rgba(214,224,236,0.12))] bg-[var(--theme-surface-alt,#0D1117)] p-2 space-y-2 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        {hasMultipleTabs ? (
          <button
            type="button"
            data-testid={`${testIdPrefix}-collapse-toggle`}
            aria-expanded={isOpen}
            aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${ariaLabel}`}
            onClick={() => {
              playDatapadTone('nav');
              toggleOpen();
            }}
            className="min-w-0 flex-1 min-h-[44px] px-1.5 py-1 rounded-lg flex items-center justify-between gap-2 text-left hover:bg-white/[0.035] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)]"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                {activeItem && (
                  <span className="text-xs font-bold text-[#F4F7FB] shrink-0 whitespace-nowrap">
                    {activeItem.label}
                  </span>
                )}
                {!isOpen && hasOtherAlert && (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#DC4C4C] shrink-0"
                  />
                )}
                {place && (
                  <span className="gc-location text-[10px] font-semibold text-[#8FA0B5] min-w-0 truncate">
                    · {place}
                  </span>
                )}
              </div>
              {summary && (
                <div className="min-w-0 font-mono-tabular text-[11px] text-[#96A3B3] truncate leading-snug">
                  {summary}
                </div>
              )}
            </div>
            <span
              className="w-7 h-7 rounded-md border border-white/[0.12] bg-[#07090D] flex items-center justify-center text-[#A3B2C5] shrink-0"
              aria-hidden="true"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  isOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </span>
          </button>
        ) : (
          <div className="min-w-0 flex-1 px-1">
            {place && (
              <div className="gc-location text-[10px] font-semibold text-[#8FA0B5] truncate">
                {place}
              </div>
            )}
            {summary && (
              <div className="min-w-0 font-mono-tabular text-[11px] text-[#96A3B3] truncate leading-snug">
                {summary}
              </div>
            )}
          </div>
        )}
        {rightSlot && <div className="shrink-0 flex items-center gap-1.5">{rightSlot}</div>}
      </div>

      {hasMultipleTabs && isOpen && (
        <div
          role="tablist"
          aria-label={ariaLabel}
          data-testid={`${testIdPrefix}-segmented-bar`}
          style={{ '--wf-count': Math.min(4, Math.max(1, items.length)) } as React.CSSProperties}
          className={`grid ${gridColsClass} gap-1 rounded-lg bg-[#080B10] border border-white/[0.08] p-1`}
        >
          {items.map((item) => {
            const active = item.id === activeId;
            const hasBadge =
              item.badge !== undefined && item.badge !== null && String(item.badge) !== '';
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onKeyDown={(e) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
                  e.preventDefault();
                  const nodes = Array.from(
                    e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('[role=tab]')
                  );
                  const position = nodes.indexOf(e.currentTarget);
                  const next =
                    e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? nodes.length - 1
                        : (position + (e.key === 'ArrowRight' ? 1 : -1) + nodes.length) %
                          nodes.length;
                  nodes[next].focus();
                }}
                title={item.title ?? item.label}
                data-testid={`${testIdPrefix}-${item.id}`}
                onClick={() => {
                  if (!active) {
                    playDatapadTone('nav');
                    onChange(item.id);
                  }
                }}
                className={`relative min-h-[44px] px-1.5 sm:px-2.5 py-1.5 rounded-md flex items-center justify-center gap-1 text-center transition-colors select-none whitespace-nowrap overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)] ${
                  active
                    ? 'bg-[var(--theme-accent-tint,#3a2b1c)] text-[#fff5e2] font-bold shadow-sm'
                    : item.alert
                      ? 'bg-[#211215] text-[#F5A3A3] font-semibold hover:bg-[#2C161A]'
                      : 'text-[#96A3B3] font-semibold hover:text-[#ECEFF4] hover:bg-white/[0.05]'
                }`}
              >
                <span className="text-[11px] sm:text-xs leading-none truncate">{item.label}</span>
                {hasBadge ? (
                  <span
                    className={`font-mono-tabular text-[10px] leading-none shrink-0 ${
                      active
                        ? 'text-[#F4D18C] font-bold'
                        : item.alert
                          ? 'text-[#FCA5A5] font-bold'
                          : 'text-[#7E90A6]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : item.alert && !active ? (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#DC4C4C] shrink-0"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      )}
      {isOpen && related && <RelatedViews items={related}/>}
    </section>
  );
}

// A destination can be useful in two hubs, but has only one screen and one set of gates.
function RelatedViews({items}: {items: Array<[string, string]>}) {
  const directory = React.useContext(DirectoryContext);
  const links = items.flatMap(([key,label]) => {
    const entry = directory.find(d => d.id === 'jump-' + key && !d.locked);
    return entry ? [<button type="button" key={key} data-testid={'related-' + key}
      onClick={entry.action} className="inline-flex min-h-[44px] items-center gap-1 px-3">
      {label}<ArrowUpRight size={13} aria-hidden="true" />
    </button>] : [];
  });
  return links.length ? <div className="flex flex-wrap justify-center text-xs font-semibold text-[#a8d2e5] border-t border-white/10">{links}</div> : null;
}
