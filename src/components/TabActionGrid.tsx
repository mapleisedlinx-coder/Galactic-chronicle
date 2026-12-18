import React from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

export const HubLocation = React.createContext('');

export interface TabActionTile<T extends string = string> {
  id: T;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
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
}

const GRID_COL_CLASSES: Record<2 | 3 | 4 | 5, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-3 sm:grid-cols-4',
  5: 'grid-cols-3 sm:grid-cols-5',
};

export function TabActionGrid<T extends string>({
  ariaLabel,
  testIdPrefix,
  items,
  activeId,
  onChange,
  summary,
  rightSlot,
  columns = 4,
  sectionKey,
}: TabActionGridProps<T>) {
  const [isOpen, toggleOpen] = useCollapsiblePreference(
    sectionKey ?? `menu_grid_${testIdPrefix}`,
    true
  );

  const effectiveCols: 2 | 3 | 4 | 5 =
    items.length <= 2
      ? 2
      : items.length === 3
        ? 3
        : items.length === 5 && columns === 5
          ? 5
          : columns;

  const place = React.useContext(HubLocation);
  const activeTile = items.find((item) => item.id === activeId) ?? items[0];
  const ActiveIcon = activeTile?.icon;

  return (
    <section
      aria-label={ariaLabel}
      data-current-view={activeId}
      data-testid={`${testIdPrefix}-grid`}
      data-collapsed={isOpen ? 'false' : 'true'}
      className="wf-views rounded-lg border border-[var(--theme-border,rgba(214,224,236,0.12))] bg-[var(--theme-surface-alt,#0D1117)] p-2 space-y-2 transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid={`${testIdPrefix}-collapse-toggle`}
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${ariaLabel}`}
          onClick={() => {
            playDatapadTone('nav');
            toggleOpen();
          }}
          className="min-w-0 flex-1 min-h-[44px] px-1.5 py-1 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)]"
        >
          <div className="min-w-0 flex items-center gap-2">
            {ActiveIcon && (
              <ActiveIcon
                aria-hidden="true"
                className="w-4 h-4 shrink-0 text-[var(--theme-accent,#D98A2B)]"
              />
            )}
            <div className="min-w-0">
              {place && <div className="gc-location">{place}</div>}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold text-[#ECEFF4] truncate">
                  {activeTile?.label ?? ariaLabel}
                </span>
                <span className="font-mono-tabular text-[10px] text-[#8FA0B5] shrink-0">
                  · {items.length} views
                </span>
              </div>
              {summary && (
                <div className="min-w-0 font-mono-tabular text-[11px] text-[#96A3B3] truncate">
                  {summary}
                </div>
              )}
            </div>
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

        {rightSlot && <div className="shrink-0 flex items-center gap-1.5">{rightSlot}</div>}
      </div>

      {isOpen && (
        <div
          role="tablist"
          aria-label={ariaLabel}
          style={{ "--wf-count": items.length > 6 && columns === 3 ? 3 : items.length > 5 ? Math.ceil(items.length/2) : items.length } as React.CSSProperties}
          className={`grid ${GRID_COL_CLASSES[effectiveCols]} gap-1.5 ${testIdPrefix === 'path-subtab' && items.length === 10 ? 'compact-path' : ''}`}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeId;
            const hasBadge =
              item.badge !== undefined && item.badge !== null && String(item.badge) !== '';
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onKeyDown={e=>{
                  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
                  e.preventDefault();
                  const nodes=Array.from(e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('[role=tab]'));
                  const position=nodes.indexOf(e.currentTarget);
                  const next=e.key==='Home'?0:e.key==='End'?nodes.length-1:(position+(e.key==='ArrowRight'?1:-1)+nodes.length)%nodes.length;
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
                className={`relative min-h-[52px] px-2 py-2 rounded-md border flex flex-col items-center justify-center gap-1 text-center transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)] ${
                  active
                    ? 'border-[var(--theme-accent,#D98A2B)] bg-[var(--theme-accent-tint,rgba(217,138,43,0.16))] text-[#ECEFF4]'
                    : item.locked
                      ? 'border-white/[0.06] bg-[var(--theme-canvas,#090B0E)] text-[#64748B] hover:border-white/[0.12] hover:text-[#96A3B3]'
                      : 'border-[var(--theme-border,rgba(214,224,236,0.12))] bg-[var(--theme-surface,#11151B)] text-[#96A3B3] hover:border-[var(--theme-accent-border,rgba(217,138,43,0.5))] hover:text-[#ECEFF4]'
                }`}
              >
                {/* Top-right quiet tabular counter or urgent dot (zero pill clutter) */}
                {hasBadge ? (
                  <span
                    className={`absolute top-1 right-1.5 font-mono-tabular text-[10px] font-bold leading-none ${
                      item.alert
                        ? 'text-[#F5A3A3]'
                        : active
                          ? 'text-[var(--theme-accent,#D98A2B)]'
                          : 'text-[#8FA0B5]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : item.alert ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#DC4C4C]"
                  />
                ) : item.locked ? (
                  <Lock
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-2.5 h-2.5 text-[#64748B]"
                  />
                ) : null}

                <Icon
                  aria-hidden="true"
                  className={`w-4 h-4 shrink-0 ${
                    active
                      ? 'text-[var(--theme-accent,#D98A2B)]'
                      : item.alert
                        ? 'text-[#F5A3A3]'
                        : item.locked
                          ? 'text-[#526074]'
                          : 'text-[#8FA0B5]'
                  }`}
                />
                <span className="w-full text-[11px] font-semibold leading-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
