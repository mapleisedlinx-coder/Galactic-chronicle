import React from 'react';
import { ChevronDown } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

export interface SubTabItem<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
  alert?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}

interface SubTabBarProps<T extends string> {
  ariaLabel: string;
  items: SubTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  summary?: React.ReactNode;
  testIdPrefix?: string;
  sectionKey?: string;
  defaultOpen?: boolean;
}

export function SubTabBar<T extends string>({
  ariaLabel,
  items,
  activeId,
  onChange,
  summary,
  testIdPrefix,
  sectionKey,
  defaultOpen = true,
}: SubTabBarProps<T>) {
  const resolvedKey =
    sectionKey ?? `menu_subtabbar_${testIdPrefix ?? ariaLabel.toLowerCase().replace(/\s+/g, '_')}`;
  const [isOpen, toggleOpen] = useCollapsiblePreference(resolvedKey, defaultOpen);

  const rail = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const strip = rail.current;
    const selected = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !selected || strip.scrollWidth <= strip.clientWidth) return;
    const bounds = selected.getBoundingClientRect();
    const viewport = strip.getBoundingClientRect();
    if (bounds.left < viewport.left || bounds.right > viewport.right) {
      strip.scrollLeft += bounds.left - viewport.left - (strip.clientWidth - bounds.width) / 2;
    }
  }, [activeId, isOpen, items.length]);

  if (items.length <= 1) {
    return summary ? (
      <div className="px-1 font-mono-tabular text-[11px] text-[#96A3B3] leading-relaxed">
        {summary}
      </div>
    ) : null;
  }

  const activeItem = items.find((item) => item.id === activeId) ?? items[0];

  return (
    <div
      data-collapsed={isOpen ? 'false' : 'true'}
      className="fd-tabs space-y-1.5"
    >
      <div className="sticky sticky-safe-top lg:top-[calc(var(--safe-top,0px)+56px)] z-20 -mx-1 px-1 py-1 bg-[#090B0E]/95">
        <div className="rounded-lg border border-white/[0.11] bg-[#0F1319] p-1 space-y-1">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${ariaLabel}`}
            data-testid={testIdPrefix ? `${testIdPrefix}-collapse-toggle` : undefined}
            onClick={() => {
              playDatapadTone('nav');
              toggleOpen();
            }}
            className="w-full min-h-[40px] px-2 py-1 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)]"
          >
            <div className="min-w-0 flex items-center gap-2">
              <span className="text-xs font-bold text-[#ECEFF4] truncate">
                {activeItem?.label ?? ariaLabel}
              </span>
              {activeItem?.badge !== undefined && activeItem?.badge !== '' && (
                <span className="font-mono-tabular text-[11px] text-[#96A3B3] shrink-0">
                  · {activeItem.badge}
                </span>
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

          {isOpen && (
            <div
              role="tablist" ref={rail}
              aria-label={ariaLabel}
              className="flex items-center gap-1 overflow-x-auto sm:flex-wrap sm:overflow-visible no-scrollbar pt-1 border-t border-white/[0.07]"
            >
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={testIdPrefix ? `${testIdPrefix}-${item.id}` : undefined}
                    onClick={() => {
                      if (!isActive) {
                        playDatapadTone('nav');
                        onChange(item.id);
                      }
                    }}
                    className={`min-h-[40px] px-2 sm:px-3 rounded-md inline-flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)] ${
                      isActive
                        ? 'bg-[#D98A2B] text-[#090B0E]'
                        : item.alert
                          ? 'text-[#F5A3A3] bg-[#241215] border border-[#DC4C4C]/35 hover:bg-[#2F161A]'
                          : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.05]'
                    }`}
                  >
                    {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>{item.label}</span>
                    {item.badge !== undefined && item.badge !== '' && (
                      <span
                        className={`font-mono-tabular text-[10px] sm:text-[11px] ${
                          isActive
                            ? 'text-[#090B0E]/80'
                            : item.alert
                              ? 'text-[#F5A3A3]'
                              : 'text-[#64748B]'
                        }`}
                      >
                        · {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {summary && (
        <div className="px-1 font-mono-tabular text-[11px] text-[#96A3B3] leading-relaxed">
          {summary}
        </div>
      )}
    </div>
  );
}
