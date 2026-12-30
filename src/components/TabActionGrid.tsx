import React from 'react';
import { viewArt } from '../engine/starlanes';
import type { Station } from '../engine/flightDeck';
import { DirectoryContext } from './wayfinding';
import { ChevronDown, ArrowUpRight } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

export const HubLocation = React.createContext<{
  section: string;
  place: string;
  station?: Station;
  factionId?: string;
}>({ section: '', place: '' });

export interface TabActionTile<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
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
  related?: Array<[key: string, label: string]>;
  defaultOpen?: boolean;
}

export function TabActionGrid<T extends string>({
  ariaLabel,
  testIdPrefix,
  items,
  activeId,
  onChange,
  summary,
  rightSlot,
  columns,
  sectionKey,
  related,
  defaultOpen = true,
}: TabActionGridProps<T>) {
  const { section, place } = React.useContext(HubLocation);
  const resolvedKey = sectionKey ?? `menu_subtabs_${testIdPrefix}`;
  const [isOpen, toggleOpen] = useCollapsiblePreference(resolvedKey, defaultOpen);
  const activeItem = items.find((item) => item.id === activeId) ?? items[0];
  const hasOtherAlert = items.some((item) => item.id !== activeId && item.alert);
  const hasMultipleTabs = items.length > 1;
  const expanded = !hasMultipleTabs || isOpen;
  const scene = viewArt(activeId);
  const heading = (
    <span className="hub-copy">
      {place && <span className="gc-location">{place}</span>}
      <strong>
        {activeItem?.label || section}
        {hasMultipleTabs && <span className="text-[10px] ml-2 font-normal text-[#BCD0E3]">· {items.length} sections</span>}
        {!expanded && hasOtherAlert && <span className="hub-alert" aria-label="Pending alerts" />}
      </strong>
      {summary && <span className="hub-summary">{summary}</span>}
    </span>
  );

  return (
    <section
      aria-label={ariaLabel}
      data-current-view={activeId}
      data-collapsed={!expanded}
      data-testid={testIdPrefix + '-grid'}
      className="wf-views"
    >
      <div className="hub-banner" data-illustrated={!!scene}>
        {scene && <img src={scene} alt="" className="sl-banner" data-testid="section-art"/>}
        {hasMultipleTabs ? (
          <button
            type="button"
            data-testid={testIdPrefix + '-collapse-toggle'}
            aria-expanded={expanded}
            aria-label={(expanded ? 'Collapse ' : 'Expand ') + ariaLabel}
            onClick={() => {
              playDatapadTone('nav');
              toggleOpen();
            }}
          >
            {heading}
            <ChevronDown aria-hidden="true" />
          </button>
        ) : heading}
        {rightSlot && <div>{rightSlot}</div>}
      </div>

      {hasMultipleTabs && expanded && (
        <div
          role="tablist"
          aria-label={ariaLabel}
          data-testid={testIdPrefix + '-segmented-bar'}
          style={{
            '--wf-count': items.length,
            '--wf-compact-count': Math.min(items.length, 2),
            '--wf-mid-count': Math.min(items.length, columns ?? 3, 3),
            '--wf-wide-count': Math.min(items.length, columns ?? 5, 5),
          } as React.CSSProperties}
          className="fold-section-tiles grid"
        >
          {items.map((item) => {
            const active = item === activeItem;
            const Icon = item.icon;
            const hasBadge =
              item.badge !== undefined && item.badge !== null && String(item.badge) !== '';
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onKeyDown={(e) => {
                  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
                  e.preventDefault();
                  const nodes = Array.from(
                    e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('[role=tab]')
                  );
                  const position = nodes.indexOf(e.currentTarget);
                  const cols = getComputedStyle(e.currentTarget.parentElement!).gridTemplateColumns.split(/\s+/).length || 1;
                  const offset = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? cols : -cols;
                  const next =
                    e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? nodes.length - 1
                        : (position + offset + nodes.length) %
                          nodes.length;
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
                data-alert={Boolean(item.alert)}
              >
                <span className="hub-symbol">
                  {Icon && <Icon className="size-4" aria-hidden="true" />}
                  {hasBadge ? <span>{item.badge}</span> :
                    item.alert && <span className="hub-alert" aria-label="Pending alert" />}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
      {expanded && related && <RelatedViews items={related}/>}
    </section>
  );
}

// A destination can be useful in two hubs, but has only one screen and one set of gates.
function RelatedViews({items}: {items: Array<[string, string]>}) {
  const directory = React.useContext(DirectoryContext);
  const links = items.flatMap(([key,label]) => {
    const entry = directory.find(d => d.id === 'jump-' + key && !d.locked);
    return entry ? [<button type="button" key={key} data-testid={'related-' + key}
      onClick={entry.action} title={entry.hint}>
      {label}<ArrowUpRight size={13} aria-hidden="true" />
    </button>] : [];
  });
  return links.length ? <nav aria-label="Related features" className="hub-related">{links}</nav> : null;
}
