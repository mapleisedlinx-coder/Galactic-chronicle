import React, { useEffect, useState } from 'react';
import { BookOpen, Briefcase, Compass, FastForward, Heart, Landmark, X } from 'lucide-react';
import type { PrimaryTabId } from '../engine/navigation';

export type PrimaryNavTab = PrimaryTabId;

interface TabBadgeInfo {
  count: number;
  alert?: boolean;
  label?: string | null;
  reasons?: string[];
  summary?: string | null;
}

export interface MobileBottomDockProps {
  activeTab: PrimaryNavTab;
  visibleTabs?: PrimaryNavTab[];
  unreadEventNotice: string | null;
  stageTabLabels: Record<PrimaryNavTab, string>;
  tabBadges?: Partial<Record<PrimaryNavTab, TabBadgeInfo>> | null;
  alive: boolean;
  turnBlocked: boolean;
  onSelectTab: (tab: PrimaryNavTab) => void;
  onAgeUp: () => void;
}

export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  activeTab,
  visibleTabs,
  unreadEventNotice,
  stageTabLabels,
  tabBadges,
  alive,
  turnBlocked,
  onSelectTab,
  onAgeUp,
}) => {
  const icons = { self: Heart, path: Briefcase, galaxy: Compass, assets: Landmark, chronicle: BookOpen };
  const [hoveredTab, setHoveredTab] = useState<PrimaryNavTab | null>(null);
  const [pinnedPreviewTab, setPinnedPreviewTab] = useState<PrimaryNavTab | null>(null);

  useEffect(() => {
    setPinnedPreviewTab(null);
  }, [activeTab]);

  const previewTabId = hoveredTab ?? pinnedPreviewTab;
  const previewBadge = previewTabId ? tabBadges?.[previewTabId] : null;
  const previewReason =
    previewBadge?.summary ||
    (previewTabId === 'chronicle' && unreadEventNotice
      ? unreadEventNotice === 'galactic'
        ? 'Unread galactic event'
        : 'Unread personal event'
      : null);
  const previewAlert = Boolean(
    previewBadge?.alert || (previewTabId === 'chronicle' && unreadEventNotice === 'galactic')
  );

  function section(id: PrimaryNavTab) {
    const Icon = icons[id];
    const badge = tabBadges?.[id];
    const unread = id === 'chronicle' && unreadEventNotice;
    const label = stageTabLabels[id];
    const isAlert = Boolean(badge?.alert || (unread && unreadEventNotice === 'galactic'));
    const reasonText =
      badge?.summary ||
      (unread ? (unreadEventNotice === 'galactic' ? 'Unread galactic event' : 'Unread personal event') : null);
    const hasIndicator = Boolean((badge && badge.count > 0) || unread);
    const chipText = badge && badge.count > 0 ? (badge.count > 9 ? '9+' : String(badge.count)) : '•';
    const fullTitle = reasonText
      ? `${label} (${isAlert ? 'Alert' : 'Ready'}): ${reasonText}`
      : label;

    return (
      <button
        type="button"
        className="ri-destination"
        data-testid={'mobile-tab-' + id}
        aria-current={activeTab === id ? 'page' : undefined}
        aria-label={fullTitle}
        title={fullTitle}
        onMouseEnter={() => {
          if (reasonText) setHoveredTab(id);
        }}
        onMouseLeave={() => {
          setHoveredTab((prev) => (prev === id ? null : prev));
        }}
        onFocus={() => {
          if (reasonText) setHoveredTab(id);
        }}
        onBlur={() => {
          setHoveredTab((prev) => (prev === id ? null : prev));
        }}
        onClick={() => {
          if (activeTab === id && reasonText) {
            setPinnedPreviewTab((prev) => (prev === id ? null : id));
          } else {
            setPinnedPreviewTab(null);
          }
          onSelectTab(id);
        }}
      >
        <span className="ri-icon">
          <Icon size={19} aria-hidden />
          {hasIndicator && (
            <sup
              data-testid={'mobile-tab-badge-' + id}
              data-alert={isAlert ? 'true' : 'false'}
              aria-hidden="true"
            >
              {chipText}
            </sup>
          )}
        </span>
        <span>{label}</span>
      </button>
    );
  }

  return (
    <nav
      aria-label="Mobile navigation and age up"
      data-testid="mobile-bottom-dock"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe holo-glass-bar"
    >
      {previewTabId && previewReason && (
        <div
          data-testid="mobile-badge-preview"
          data-alert={previewAlert ? 'true' : 'false'}
          role="status"
          className="ri-dock-preview"
        >
          <div className="min-w-0 flex items-center gap-2">
            <span
              className={`font-mono-tabular text-[10px] font-extrabold px-1.5 py-0.5 rounded border leading-none shrink-0 ${
                previewAlert
                  ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#F87171]'
                  : 'bg-[#3F290E] text-[#FEF3C7] border-[#F5B942]'
              }`}
            >
              {previewAlert ? 'Alert' : 'Ready'}
            </span>
            <span className="truncate">
              <strong className="text-white">{stageTabLabels[previewTabId]}:</strong> {previewReason}
            </span>
          </div>
          {pinnedPreviewTab === previewTabId && (
            <button
              type="button"
              aria-label="Dismiss notification summary"
              onClick={() => setPinnedPreviewTab(null)}
              className="shrink-0 p-1 rounded text-current opacity-80 hover:opacity-100"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {(() => {
        const defaultTabs: PrimaryNavTab[] = ['self', 'path', 'galaxy', 'assets', 'chronicle'];
        const tabs =
          visibleTabs && visibleTabs.length > 0
            ? visibleTabs.includes(activeTab)
              ? visibleTabs
              : [...visibleTabs, activeTab]
            : defaultTabs;
        const leftCount = Math.min(2, Math.floor(tabs.length / 2));
        const leftTabs = tabs.slice(0, leftCount);
        const rightTabs = tabs.slice(leftCount);
        const gridCols =
          tabs.length === 5
            ? '1fr 1fr .92fr 1fr 1fr 1.15fr'
            : `${leftTabs.map(() => '1fr').join(' ')} 1fr ${rightTabs.map(() => '1fr').join(' ')}`;

        return (
          <div className="ri-dock" style={{ gridTemplateColumns: gridCols }}>
            {leftTabs.map((id) => (
              <React.Fragment key={id}>{section(id)}</React.Fragment>
            ))}
            <button
              type="button"
              className="ri-age"
              disabled={!alive || turnBlocked}
              onClick={onAgeUp}
              aria-label="Advance 1 Year"
              data-testid="mobile-ageup-btn"
              data-eligible-ageup={alive && !turnBlocked ? 'true' : 'false'}
            >
              <FastForward size={17} aria-hidden />
              +1 Yr
            </button>
            {rightTabs.map((id) => (
              <React.Fragment key={id}>{section(id)}</React.Fragment>
            ))}
          </div>
        );
      })()}
    </nav>
  );
};
