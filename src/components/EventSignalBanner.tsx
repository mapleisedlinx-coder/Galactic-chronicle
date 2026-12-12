import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Globe2,
  Skull,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { EventImpactSignal } from '../engine/eventSignals';
import { formatEventDeltaItems } from '../engine/eventSignals';
import { formatGalacticYear } from '../engine/engine';
import { resolveEventSignalAnimatedScene } from '../engine/animatedEventScenes';
import { AnimatedEventScene } from './AnimatedEventScene';

interface EventSignalBannerProps {
  signal: EventImpactSignal;
  onDismiss: () => void;
  onOpenLore?: (loreId: string) => void;
}

function getCategoryLabel(signal: EventImpactSignal): string {
  if (signal.kind === 'galactic') {
    if (signal.source === 'era_transition') return 'Galactic Era Shift';
    if (signal.source === 'galactic_milestone') return 'Galactic Turning Point';
    return 'Galactic Event';
  }
  if (signal.source === 'career_milestone') return 'Career Milestone';
  switch (signal.category) {
    case 'force':
      return 'Force Event';
    case 'underworld':
      return 'Underworld Event';
    case 'career':
      return 'Career Event';
    case 'faction':
      return 'Faction Event';
    case 'personal':
      return 'Personal Event';
    default:
      return 'Character Event';
  }
}

function getVisualStyle(signal: EventImpactSignal): {
  container: string;
  kicker: string;
  Icon: React.FC<{ className?: string }>;
} {
  if (signal.kind === 'galactic') {
    return {
      container:
        'border-[#C84A4A]/75 bg-gradient-to-r from-[#240F14] via-[#16131C] to-[#1D1610] text-[#F8FAFC]',
      kicker: 'text-[#F8B4B4]',
      Icon: signal.source === 'era_transition' ? AlertTriangle : Globe2,
    };
  }
  switch (signal.category) {
    case 'force':
      return {
        container:
          'border-[#38BDF8]/65 bg-gradient-to-r from-[#0E1D2E] via-[#111926] to-[#131827] text-[#F8FAFC]',
        kicker: 'text-[#7DD3FC]',
        Icon: Sparkles,
      };
    case 'underworld':
      return {
        container:
          'border-[#E07A3E]/65 bg-gradient-to-r from-[#23150E] via-[#171419] to-[#141720] text-[#F8FAFC]',
        kicker: 'text-[#FDBA74]',
        Icon: Skull,
      };
    case 'career':
    case 'career_milestone':
      return {
        container:
          'border-[#4EBA87]/65 bg-gradient-to-r from-[#0F231C] via-[#111A20] to-[#151A22] text-[#F8FAFC]',
        kicker: 'text-[#86EFAC]',
        Icon: Briefcase,
      };
    default:
      return {
        container:
          'border-[#E0A43E]/65 bg-gradient-to-r from-[#211A0E] via-[#151821] to-[#121720] text-[#F8FAFC]',
        kicker: 'text-[#F4D18C]',
        Icon: Zap,
      };
  }
}

export const EventSignalBanner: React.FC<EventSignalBannerProps> = ({
  signal,
  onDismiss,
  onOpenLore,
}) => {
  const { container, kicker, Icon } = getVisualStyle(signal);
  const deltaItems = formatEventDeltaItems(signal);
  const categoryLabel = getCategoryLabel(signal);
  const animatedScene = resolveEventSignalAnimatedScene({
    kind: signal.kind,
    source: signal.source,
    category: signal.category,
    title: signal.title,
    summary: signal.summary,
  });

  const structuralChanges: string[] = [];
  if (signal.eraChangedTo) structuralChanges.push(`Era → ${signal.eraChangedTo}`);
  if (signal.factionChangedTo) structuralChanges.push(`Allegiance → ${signal.factionChangedTo}`);
  if (signal.planetChangedTo) structuralChanges.push(`World → ${signal.planetChangedTo}`);

  return (
    <section
      key={`${signal.year}-${signal.source}-${signal.title}`}
      role="status"
      aria-live="polite"
      data-testid="event-signal-banner"
      data-event-kind={signal.kind}
      data-event-source={signal.source}
      className={`event-banner-enter event-signal-burst rounded-xl border overflow-hidden ${container}`}
    >
      {animatedScene && (
        <AnimatedEventScene
          profile={animatedScene}
          heightClass="h-24 sm:h-28"
          imageOpacityClass="opacity-85"
          accentLineClass={signal.kind === 'galactic' ? 'cinema-sweep-gold-red' : 'cinema-sweep-gold'}
          className="border-b border-white/10"
          lightboxTitle={signal.title}
          lightboxSubtitle={`${signal.kind === 'galactic' ? 'Galactic Event' : 'Character Event'} · ${formatGalacticYear(signal.year)}`}
          inspectCuePosition="bottom-right"
        >
          <div className="h-full flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0 mt-auto space-y-0.5">
              <div className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold ${kicker}`}>
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {signal.kind === 'galactic' ? 'Galactic Event' : 'Character Event'} · {categoryLabel} ·{' '}
                  {formatGalacticYear(signal.year)}
                </span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white leading-snug truncate">
                {signal.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss event notice"
              data-testid="dismiss-event-signal-btn"
              className="min-h-[36px] min-w-[36px] -mr-1 -mt-1 flex items-center justify-center rounded-lg bg-black/35 text-[#CBD5E1] hover:bg-black/55 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </AnimatedEventScene>
      )}

      <div className="px-4 py-3.5 space-y-2">
        {!animatedScene ? (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold ${kicker}`}>
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {signal.kind === 'galactic' ? 'Galactic Event' : 'Character Event'} · {categoryLabel} ·{' '}
                  {formatGalacticYear(signal.year)}
                </span>
              </div>
              <h3 className="font-display text-lg font-bold tracking-wide text-white leading-snug">
                {signal.title}
              </h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{signal.summary}</p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss event notice"
              data-testid="dismiss-event-signal-btn"
              className="min-h-[36px] min-w-[36px] -mr-1 -mt-1 flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/10 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <p className="text-xs text-[#CBD5E1] leading-relaxed">{signal.summary}</p>
        )}

      {(deltaItems.length > 0 || structuralChanges.length > 0 || (signal.matchedLoreId && onOpenLore)) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-white/10 pt-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px]">
            {structuralChanges.map((change) => (
              <span key={change} className="font-semibold text-[#F4D18C]">
                {change}
              </span>
            ))}
            {deltaItems.map((item) => (
              <span
                key={item.key}
                data-testid={`event-delta-${item.key}`}
                className={
                  item.tone === 'positive'
                    ? 'font-semibold text-[#6EE7B7]'
                    : item.tone === 'negative'
                      ? 'font-semibold text-[#FCA5A5]'
                      : 'font-semibold text-[#7DD3FC]'
                }
              >
                {item.delta > 0 ? '▲ ' : '▼ '}
                {item.formatted}
              </span>
            ))}
          </div>

          {signal.matchedLoreId && onOpenLore && (
            <button
              type="button"
              data-testid="event-signal-open-lore"
              onClick={() => onOpenLore(signal.matchedLoreId!)}
              className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold text-[#7DD3FC] hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Read Archive Entry</span>
            </button>
          )}
        </div>
      )}
      </div>
    </section>
  );
};
