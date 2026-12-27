import { useState } from 'react';
import { BookOpen, Briefcase, ChevronDown, Compass, Heart, Landmark, Pin } from 'lucide-react';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { playDatapadTone } from '../engine/sound';
import type { QuickJumpDestination } from '../components/DatapadQuickJumpModal';
import { PRIMARY_TAB_ORDER } from '../engine/navigation';
import type { PrimaryTabId } from '../engine/navigation';

import type { TabBadgeInfo } from '../engine/navigation';
import type { Shortcuts } from '../engine/wayfinder';

interface Props {
  activeTab: PrimaryTabId;
  visibleTabs?: PrimaryTabId[];
  stageTabLabels: Record<PrimaryTabId, string>;
  tabBadges?: Record<PrimaryTabId, TabBadgeInfo> | null;
  primary: (id: PrimaryTabId) => void;
  shortcuts: Shortcuts;
  quickJumpDestinations: QuickJumpDestination[];
  setQuickJumpOpen: (open: boolean) => void;
  visit: (d: QuickJumpDestination) => void;
}

export function DesktopNavigation({
  activeTab, visibleTabs, stageTabLabels, tabBadges, primary, shortcuts, quickJumpDestinations, setQuickJumpOpen, visit,
}: Props) {
  const renderedTabs = visibleTabs && visibleTabs.length > 0
    ? (visibleTabs.includes(activeTab) ? visibleTabs : [...visibleTabs, activeTab])
    : PRIMARY_TAB_ORDER;
  const [openDesktopNav, toggleDesktopNav] = useCollapsiblePreference('menu_desktop_primary_nav', true);
  const [openPinnedShortcuts, togglePinnedShortcuts] = useCollapsiblePreference('menu_pinned_shortcuts', true);
  const [hoveredDesktopTab, setHoveredDesktopTab] = useState<PrimaryTabId | null>(null);
  const hoveredDesktopBadge = hoveredDesktopTab ? tabBadges?.[hoveredDesktopTab] ?? null : null;
  const tabIcons = {self: Heart, path: Briefcase, galaxy: Compass, assets: Landmark, chronicle: BookOpen};

  return <>
    <div className="hidden lg:block relative">
      <nav
        aria-label="Primary tactical sections"
        data-testid="desktop-primary-nav"
        data-collapsed={openDesktopNav ? 'false' : 'true'}
        className="flex items-center gap-1 rounded-lg border border-[var(--theme-border,rgba(214,224,236,0.12))] bg-[var(--theme-surface-alt,#0F1319)] p-1 transition-colors"
      >
        {openDesktopNav ? (
          <div className="flex items-center gap-1 flex-1 min-w-0">
            {renderedTabs.map(id => {
              const tab = {id, icon: tabIcons[id], label: stageTabLabels[id]};
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badge = tabBadges?.[tab.id];
              const hasBadge = Boolean(badge && badge.count > 0);
              const chipText = badge ? (badge.count > 9 ? '9+' : String(badge.count)) : '';
              const tabTooltip =
                badge && badge.summary
                  ? `${tab.label} (${badge.alert ? 'Alert' : 'Ready'}): ${badge.summary}`
                  : tab.label;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`desktop-tab-${tab.id}`}
                  onClick={() => primary(tab.id)}
                  onMouseEnter={() => {
                    if (badge?.summary) setHoveredDesktopTab(tab.id);
                  }}
                  onMouseLeave={() => {
                    setHoveredDesktopTab((prev) => (prev === tab.id ? null : prev));
                  }}
                  onFocus={() => {
                    if (badge?.summary) setHoveredDesktopTab(tab.id);
                  }}
                  onBlur={() => {
                    setHoveredDesktopTab((prev) => (prev === tab.id ? null : prev));
                  }}
                  aria-current={active ? 'page' : undefined}
                  aria-label={tabTooltip}
                  title={tabTooltip}
                  className={`min-h-[44px] flex-auto inline-flex items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--theme-accent,#D98A2B)] text-[#090B0E]'
                      : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {hasBadge && badge && (
                    <span
                      data-testid={`desktop-tab-badge-${tab.id}`}
                      data-alert={badge.alert ? 'true' : 'false'}
                      aria-hidden="true"
                      className={`font-mono-tabular text-[11px] font-extrabold leading-none min-w-[20px] h-[20px] px-1 rounded-md border inline-flex items-center justify-center shrink-0 tracking-tight ${
                        badge.alert
                          ? active
                            ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#FCA5A5]'
                            : 'bg-[#6E1A1A] text-[#FEE2E2] border-[#F87171]'
                          : active
                            ? 'bg-[#261A0B] text-[#FEF3C7] border-[#FCD34D]'
                            : 'bg-[#3F290E] text-[#FEF3C7] border-[#F5B942]'
                      }`}
                    >
                      {chipText}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              toggleDesktopNav();
            }}
            aria-expanded={false}
            data-testid="desktop-primary-nav-collapsed-summary"
            className="flex-1 min-h-[44px] px-3 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors"
          >
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F7FB]">
              <span>{stageTabLabels[activeTab]}</span>
              <span className="font-mono-tabular text-[11px] font-normal text-[#8FA0B5]">
                · Primary Navigation
              </span>
            </span>
          </button>
        )}
        <button
          type="button"
          data-testid="desktop-primary-nav-toggle"
          aria-expanded={openDesktopNav}
          aria-label={`${openDesktopNav ? 'Collapse' : 'Expand'} primary navigation tabs`}
          onClick={() => {
            playDatapadTone('nav');
            toggleDesktopNav();
          }}
          className="min-w-[44px] min-h-[44px] rounded-md border border-white/[0.1] bg-[#07090D] hover:border-[var(--theme-accent,#D98A2B)] flex items-center justify-center text-[#A3B2C5] shrink-0 transition-colors"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${
              openDesktopNav ? 'rotate-180' : 'rotate-0'
            }`}
            aria-hidden="true"
          />
        </button>
      </nav>

      {openDesktopNav && hoveredDesktopTab && hoveredDesktopBadge?.summary && (
        <div
          role="tooltip"
          data-testid={`desktop-tab-tooltip-${hoveredDesktopTab}`}
          data-alert={hoveredDesktopBadge.alert ? 'true' : 'false'}
          className={`pointer-events-none absolute left-0 right-0 top-full mt-1.5 z-40 rounded-lg border px-3.5 py-2 flex items-center gap-2 text-xs shadow-2xl ${
            hoveredDesktopBadge.alert
              ? 'border-[#F87171]/80 bg-[#241013] text-[#FEE2E2]'
              : 'border-[#F5B942]/75 bg-[#1B140A] text-[#FEF3C7]'
          }`}
        >
          <span
            className={`font-mono-tabular text-[10px] font-extrabold px-1.5 py-0.5 rounded border leading-none shrink-0 ${
              hoveredDesktopBadge.alert
                ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#F87171]'
                : 'bg-[#3F290E] text-[#FEF3C7] border-[#F5B942]'
            }`}
          >
            {hoveredDesktopBadge.alert ? 'Alert' : 'Ready'} · {hoveredDesktopBadge.count > 9 ? '9+' : hoveredDesktopBadge.count}
          </span>
          <span className="font-semibold text-white shrink-0">
            {stageTabLabels[hoveredDesktopTab]}:
          </span>
          <span className="truncate">{hoveredDesktopBadge.summary}</span>
        </div>
      )}
    </div>

    {shortcuts.pinned.length > 0 && (
      <section
        data-no-swipe
        data-collapsed={openPinnedShortcuts ? 'false' : 'true'}
        aria-label="Pinned features"
        className="rounded-lg border border-white/[0.1] bg-[#0F1319] p-1.5 space-y-1.5"
      >
        <button
          type="button"
          aria-expanded={openPinnedShortcuts}
          onClick={() => {
            playDatapadTone('nav');
            togglePinnedShortcuts();
          }}
          className="w-full min-h-[38px] px-2 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.04]"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
            <Pin className="w-3.5 h-3.5 text-[var(--theme-accent,#D98A2B)]" aria-hidden="true" />
            <span>Pinned Shortcuts</span>
            <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
              · {shortcuts.pinned.length}
            </span>
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#96A3B3] transition-transform duration-150 ${
              openPinnedShortcuts ? 'rotate-180' : 'rotate-0'
            }`}
            aria-hidden="true"
          />
        </button>
        {openPinnedShortcuts && (
          <nav className="wf-pins" aria-label="Pinned feature buttons">
            {shortcuts.pinned.map(id => {
              const d = quickJumpDestinations.find(v=>v.id===id);
              return d && <button key={id} data-testid={'shortcut-'+id} onClick={() => d.locked ? setQuickJumpOpen(true) : visit(d)}>
                <Pin size={13}/>{d.label}{d.locked && ' · '+d.locked}
              </button>;
            })}
          </nav>
        )}
      </section>
    )}
  </>;
}
