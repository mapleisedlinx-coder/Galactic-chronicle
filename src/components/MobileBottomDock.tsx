import React from 'react';
import { BookOpen, Briefcase, Compass, FastForward, Heart, Landmark } from 'lucide-react';
import type { PrimaryTabId } from '../engine/navigation';

export type PrimaryNavTab = PrimaryTabId;

interface TabBadgeInfo {
  count: number;
  alert?: boolean;
}

export interface MobileBottomDockProps {
  activeTab: PrimaryNavTab;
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
  unreadEventNotice,
  stageTabLabels,
  tabBadges,
  alive,
  turnBlocked,
  onSelectTab,
  onAgeUp,
}) => {
  const icons = { self: Heart, path: Briefcase, galaxy: Compass, assets: Landmark, chronicle: BookOpen };
  function section(id: PrimaryNavTab) {
    const Icon = icons[id];
    const badge = tabBadges?.[id];
    const unread = id === 'chronicle' && unreadEventNotice;
    const label = stageTabLabels[id];
    return (
      <button type="button" className="ri-destination"
        data-testid={'mobile-tab-' + id} aria-current={activeTab === id ? 'page' : undefined}
        aria-label={unread ? label + ', new event' : label}
        onClick={() => onSelectTab(id)}>
        <span className="ri-icon">
          <Icon size={19} aria-hidden />
          {badge && badge.count > 0 ? (
            <sup data-testid={'mobile-tab-badge-' + id} data-alert={!!badge.alert}>
              {badge.count > 9 ? '9+' : badge.count}
            </sup>
          ) : unread && <sup data-alert>•</sup>}
        </span>
        <span>{label}</span>
      </button>
    );
  }
  return (
    <nav aria-label="Mobile navigation and age up" data-testid="mobile-bottom-dock"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe holo-glass-bar">
      <div className="ri-dock">
        {section('self')}
        {section('path')}
        <button type="button" className="ri-age" disabled={!alive || turnBlocked}
          onClick={onAgeUp} aria-label="Advance 1 Year" data-testid="mobile-ageup-btn"
          data-eligible-ageup={alive && !turnBlocked ? 'true' : 'false'}>
          <FastForward size={17} aria-hidden />
          +1 Yr
        </button>
        {section('galaxy')}
        {section('assets')}
        {section('chronicle')}
      </div>
    </nav>
  );
};
