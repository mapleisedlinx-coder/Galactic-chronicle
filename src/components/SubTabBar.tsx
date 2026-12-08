import React from 'react';
import { playDatapadTone } from '../engine/sound';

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
}

export function SubTabBar<T extends string>({
  ariaLabel,
  items,
  activeId,
  onChange,
  summary,
  testIdPrefix,
}: SubTabBarProps<T>) {
  return (
    <div className="space-y-1.5">
      <div className="sticky top-0 lg:top-[64px] z-20 -mx-1 px-1 py-1 bg-[#0B0F14]/92 backdrop-blur-md">
        <div
          role="tablist"
          aria-label={ariaLabel}
          className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible no-scrollbar rounded-xl border border-white/10 holo-glass-bar p-1 shadow-[0_6px_18px_rgba(4,8,15,0.55)]"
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
                className={`min-h-[44px] px-2 sm:px-3 rounded-lg inline-flex items-center justify-center gap-1 sm:gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#E0A43E)] ${
                  isActive
                    ? 'bg-gradient-to-b from-[#EDC064] to-[#D6962F] text-[#080C12] shadow-[0_2px_14px_rgba(224,164,62,0.34)]'
                    : item.alert
                      ? 'text-[#FCA5A5] bg-[#29141A]/90 border border-[#F07171]/25 hover:bg-[#381B22]'
                      : 'text-[#A2B3C6] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge !== '' && (
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      isActive
                        ? 'text-[#080C12]/75'
                        : item.alert
                          ? 'text-[#FCA5A5]'
                          : 'text-[#6E8096]'
                    }`}
                  >
                    ({item.badge})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {summary && (
        <div className="px-1 font-mono-tabular text-[11px] text-[#96A8BC] leading-relaxed">
          {summary}
        </div>
      )}
    </div>
  );
}
