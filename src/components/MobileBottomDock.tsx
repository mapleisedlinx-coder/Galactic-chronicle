import React from 'react';
import { BookOpen, Briefcase, Compass, FastForward, Heart, Wallet } from 'lucide-react';

import { PRIMARY_TAB_ORDER, type PrimaryTabId } from '../engine/navigation';
export type PrimaryNavTab = PrimaryTabId;
const tabIcons = {
  self: Heart,
  path: Briefcase,
  galaxy: Compass,
  assets: Wallet,
  chronicle: BookOpen,
};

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
  return (
    <nav
      aria-label="Mobile navigation and age up"
      data-testid="mobile-bottom-dock"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe border-t border-[var(--theme-border,rgba(255,255,255,0.12))] holo-glass-bar transition-colors"
    >
      <div className="life-dock">
        {PRIMARY_TAB_ORDER.map((id) => {
          const Icon = tabIcons[id];
          const badge = tabBadges?.[id];
          return (
            <button
              key={id}
              type="button"
              data-testid={`mobile-tab-${id}`}
              onClick={() => onSelectTab(id)}
              aria-current={activeTab === id ? 'page' : undefined}
            >
              <span className="relative">
                <Icon size={18} aria-hidden="true" />
                {badge && badge.count > 0 && (
                  <span
                    data-testid={`mobile-tab-badge-${id}`}
                    className={`absolute -top-1 -right-3 text-[9px] ${badge.alert ? 'text-[#F5A3A3]' : 'text-amber-300'}`}
                  >
                    {badge.count > 9 ? '9+' : badge.count}
                  </span>
                )}
              </span>
              {id === 'chronicle' && unreadEventNotice ? 'New' : stageTabLabels[id]}
            </button>
          );
        })}
        <button
          type="button"
          disabled={!alive || turnBlocked}
          onClick={onAgeUp}
          aria-label="Advance 1 Year"
          data-testid="mobile-ageup-btn"
          data-eligible-ageup={alive && !turnBlocked ? 'true' : 'false'}
          className={alive && !turnBlocked ? 'btn-age-breathe' : ''}
        >
          <FastForward size={17} aria-hidden="true" />
          +1 Year
        </button>
      </div>
    </nav>
  );
};
