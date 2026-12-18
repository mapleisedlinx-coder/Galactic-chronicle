import React from 'react';
import { BookOpen, Briefcase, Compass, FastForward, Heart, Wallet } from 'lucide-react';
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
  return (
    <nav
      aria-label="Mobile navigation and age up"
      data-testid="mobile-bottom-dock"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe border-t border-[var(--theme-border,rgba(255,255,255,0.12))] holo-glass-bar transition-colors"
    >
      <div className="grid h-full grid-cols-6 items-center px-1 gap-0.5">
        {/* 1. Self / Life */}
        <button
          type="button"
          data-testid="mobile-tab-self"
          onClick={() => onSelectTab('self')}
          aria-current={activeTab === 'self' ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
            activeTab === 'self' ? 'text-[var(--theme-accent,#D98A2B)]' : 'text-[#8E9CAD]'
          }`}
        >
          {tabBadges?.self && tabBadges.self.count > 0 && (
            <span
              data-testid="mobile-tab-badge-self"
              className={`absolute top-1 right-1 font-mono-tabular text-[9px] font-bold leading-none ${
                tabBadges.self.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
              }`}
            >
              {tabBadges.self.count > 9 ? '9+' : tabBadges.self.count}
            </span>
          )}
          <Heart className="w-[17px] h-[17px]" aria-hidden="true" />
          <span className="whitespace-nowrap truncate max-w-full">{stageTabLabels.self}</span>
        </button>

        {/* 2. Path (Youth / Career & Ops) */}
        <button
          type="button"
          data-testid="mobile-tab-path"
          onClick={() => onSelectTab('path')}
          aria-current={activeTab === 'path' ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
            activeTab === 'path' ? 'text-[var(--theme-accent,#D98A2B)]' : 'text-[#8E9CAD]'
          }`}
        >
          {tabBadges?.path && tabBadges.path.count > 0 && (
            <span
              data-testid="mobile-tab-badge-path"
              className={`absolute top-1 right-1 font-mono-tabular text-[9px] font-bold leading-none ${
                tabBadges.path.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
              }`}
            >
              {tabBadges.path.count > 9 ? '9+' : tabBadges.path.count}
            </span>
          )}
          <Briefcase className="w-[17px] h-[17px]" aria-hidden="true" />
          <span className="whitespace-nowrap truncate max-w-full">{stageTabLabels.path}</span>
        </button>

        {/* 3. Center Hero CTA: +1 Year */}
        <div className="flex items-center justify-center px-0.5">
          <button
            type="button"
            disabled={!alive || turnBlocked}
            onClick={onAgeUp}
            aria-label="Advance 1 Year"
            data-testid="mobile-ageup-btn"
            data-eligible-ageup={alive && !turnBlocked ? 'true' : 'false'}
            className={`w-full min-h-[48px] flex flex-col items-center justify-center rounded-md bg-[var(--theme-accent,#D98A2B)] text-[#090B0E] font-bold disabled:opacity-45 ${
              alive && !turnBlocked ? 'btn-age-breathe' : ''
            }`}
          >
            <FastForward className="w-4 h-4 relative z-10" aria-hidden="true" />
            <span className="text-[9px] leading-tight whitespace-nowrap relative z-10">
              +1 Yr
            </span>
          </button>
        </div>

        {/* 4. Galaxy / World */}
        <button
          type="button"
          data-testid="mobile-tab-galaxy"
          onClick={() => onSelectTab('galaxy')}
          aria-current={activeTab === 'galaxy' ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
            activeTab === 'galaxy' ? 'text-[var(--theme-accent,#D98A2B)]' : 'text-[#8E9CAD]'
          }`}
        >
          {tabBadges?.galaxy && tabBadges.galaxy.count > 0 && (
            <span
              data-testid="mobile-tab-badge-galaxy"
              className={`absolute top-1 right-1 font-mono-tabular text-[9px] font-bold leading-none ${
                tabBadges.galaxy.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
              }`}
            >
              {tabBadges.galaxy.count > 9 ? '9+' : tabBadges.galaxy.count}
            </span>
          )}
          <Compass className="w-[17px] h-[17px]" aria-hidden="true" />
          <span className="whitespace-nowrap truncate max-w-full">{stageTabLabels.galaxy}</span>
        </button>

        {/* 5. Assets */}
        <button
          type="button"
          data-testid="mobile-tab-assets"
          onClick={() => onSelectTab('assets')}
          aria-current={activeTab === 'assets' ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
            activeTab === 'assets' ? 'text-[var(--theme-accent,#D98A2B)]' : 'text-[#8E9CAD]'
          }`}
        >
          {tabBadges?.assets && tabBadges.assets.count > 0 && (
            <span
              data-testid="mobile-tab-badge-assets"
              className={`absolute top-1 right-1 font-mono-tabular text-[9px] font-bold leading-none ${
                tabBadges.assets.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
              }`}
            >
              {tabBadges.assets.count > 9 ? '9+' : tabBadges.assets.count}
            </span>
          )}
          <Wallet className="w-[17px] h-[17px]" aria-hidden="true" />
          <span className="whitespace-nowrap truncate max-w-full">{stageTabLabels.assets}</span>
        </button>

        {/* 6. Story / Chronicle */}
        <button
          type="button"
          data-testid="mobile-tab-chronicle"
          onClick={() => onSelectTab('chronicle')}
          aria-label={unreadEventNotice ? 'Story, new event' : undefined}
          aria-current={activeTab === 'chronicle' ? 'page' : undefined}
          className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
            activeTab === 'chronicle'
              ? 'text-[var(--theme-accent,#D98A2B)]'
              : unreadEventNotice === 'galactic'
                ? 'text-[#F5A3A3]'
                : 'text-[#8E9CAD]'
          }`}
        >
          {tabBadges?.chronicle && tabBadges.chronicle.count > 0 && (
            <span
              data-testid="mobile-tab-badge-chronicle"
              className={`absolute top-1 right-1 font-mono-tabular text-[9px] font-bold leading-none ${
                tabBadges.chronicle.alert
                  ? 'text-[#F5A3A3]'
                  : 'text-[var(--theme-accent,#D98A2B)]'
              }`}
            >
              {tabBadges.chronicle.count > 9 ? '9+' : tabBadges.chronicle.count}
            </span>
          )}
          <BookOpen className="w-[17px] h-[17px]" aria-hidden="true" />
          <span className="whitespace-nowrap truncate max-w-full">
            {stageTabLabels.chronicle}
          </span>
        </button>
      </div>
    </nav>
  );
};
