import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

export interface UnifiedConsoleTabItem {
  id: string;
  label: string;
  alertCount?: number;
  content: React.ReactNode;
}

interface UnifiedConsoleTabsProps {
  sectionId: string;
  title: string;
  subtitle?: string;
  tabs: UnifiedConsoleTabItem[];
  defaultOpen?: boolean;
  testIdPrefix?: string;
  /** When already inside a CollapsibleSection drawer, omit the duplicate accordion header. */
  embedded?: boolean;
}

/**
 * Consolidates overlapping legacy sub-consoles into a single flat-elevation
 * segmented console deck so only one active lens occupies vertical space at a time.
 */
export const UnifiedConsoleTabs: React.FC<UnifiedConsoleTabsProps> = ({
  sectionId,
  title,
  subtitle,
  tabs,
  defaultOpen = true,
  testIdPrefix = 'console-tabs',
  embedded = false,
}) => {
  const [open, toggleOpen] = useCollapsiblePreference(`v71_console_deck_${sectionId}`, defaultOpen);
  const [activeId, setActiveId] = useState<string>(() => tabs[0]?.id ?? '');

  useEffect(() => {
    if (tabs.length === 0) return;
    if (!tabs.some((t) => t.id === activeId)) {
      setActiveId(tabs[0].id);
    }
  }, [tabs, activeId]);

  if (tabs.length === 0) return null;

  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const totalAlerts = tabs.reduce((sum, t) => sum + (t.alertCount ?? 0), 0);
  const bodyVisible = embedded || open;

  const tabBarAndPanel = (
    <div className={embedded ? 'space-y-3' : 'p-2.5 sm:p-3 space-y-2.5'}>
      {tabs.length > 1 && (
        <div
          role="tablist"
          aria-label={`${title} selector`}
          className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-white/[0.08]"
        >
          {tabs.map((tab, idx) => {
            const selected = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`${testIdPrefix}-tab-${tab.id}`}
                onClick={() => setActiveId(tab.id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
                  e.preventDefault();
                  const nextIdx =
                    e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? tabs.length - 1
                        : (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
                  const nextTab = tabs[nextIdx];
                  if (nextTab) {
                    setActiveId(nextTab.id);
                    e.currentTarget.parentElement
                      ?.querySelector<HTMLButtonElement>(`[data-testid="${testIdPrefix}-tab-${nextTab.id}"]`)
                      ?.focus();
                  }
                }}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selected
                    ? 'bg-[#D98A2B] text-[#090B0E]'
                    : 'text-[#A8B8CB] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {tab.label}
                {tab.alertCount && tab.alertCount > 0 ? ` (${tab.alertCount})` : ''}
              </button>
            );
          })}
        </div>
      )}

      <div
        role="tabpanel"
        aria-label={activeTab.label}
        data-testid={`${testIdPrefix}-panel-${activeTab.id}`}
        className="min-w-0"
      >
        {activeTab.content}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <section
        data-testid={`${testIdPrefix}-deck`}
        data-collapsed="false"
        aria-label={title}
        className="min-w-0"
      >
        {tabBarAndPanel}
      </section>
    );
  }

  return (
    <section
      data-testid={`${testIdPrefix}-deck`}
      data-collapsed={open ? 'false' : 'true'}
      aria-label={title}
      className="uh-console-deck rounded-xl border border-white/[0.1] bg-[#0D1219] overflow-hidden"
    >
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#101620] flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid={`${testIdPrefix}-toggle`}
          aria-expanded={open}
          onClick={toggleOpen}
          className="flex-1 min-h-[44px] flex items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3 className="text-xs sm:text-sm font-bold text-[#F4F7FB] truncate">{title}</h3>
              <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                {tabs.length} {tabs.length === 1 ? 'console' : 'consoles'}
                {totalAlerts > 0 ? ` · ${totalAlerts} active` : ''}
              </span>
            </div>
            {subtitle && (
              <p className="text-[11px] text-[#8FA0B5] truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <span
            className="w-8 h-8 rounded-md border border-white/[0.12] bg-[#090D13] inline-flex items-center justify-center text-[#A3B2C5] shrink-0"
            aria-hidden="true"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${open ? 'rotate-180' : 'rotate-0'}`}
            />
          </span>
        </button>
      </div>

      {bodyVisible && tabBarAndPanel}
    </section>
  );
};
