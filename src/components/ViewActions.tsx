import React from 'react';
import { ChevronDown, ShoppingBag } from 'lucide-react';
import { itemTypes } from '../engine/inventory';
import type { CharacterState, LifeAssetType } from '../engine/types';
import { actionLocations } from '../engine/locations';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { playDatapadTone } from '../engine/sound';
import {
  ALL_GAME_ACTION_IDS,
  GAME_ACTION_CATALOG,
  getActionLockTag,
  type GameActionId,
} from './ActionLauncherGrid';

export function ViewActions({
  view,
  state,
  onSelect,
  onBrowseItems,
}: {
  view: string;
  state: CharacterState;
  onSelect?: (action: GameActionId) => void;
  onBrowseItems?: (category: LifeAssetType, name: string) => void;
}) {
  const [isOpen, toggleOpen] = useCollapsiblePreference(`menu_view_actions_${view}`, true);
  if (!onSelect || state.prison || !state.alive) return null;
  const buttons = ALL_GAME_ACTION_IDS.flatMap((id) => {
    const [, home, label] = actionLocations[id];
    if (!label || home !== view || getActionLockTag(id, state)) return [];
    const { icon: Icon, title } = GAME_ACTION_CATALOG[id];
    return [
      <button
        type="button"
        data-testid={'view-action-' + id}
        key={id}
        title={title}
        onClick={() => onSelect(id)}
      >
        <Icon className="h-4 w-4 shrink-0" />
        {label}
      </button>,
    ];
  });
  if (onBrowseItems) {
    for (const [category, name, home] of itemTypes) {
      if (home !== view) continue;
      buttons.push(
        <button
          type="button"
          key={category}
          data-testid={'browse-' + category}
          aria-label={'Browse ' + name.toLowerCase()}
          onClick={() => onBrowseItems(category, name)}
        >
          <ShoppingBag size={16} />
          {name}
        </button>,
      );
    }
  }
  if (!buttons.length) return null;
  return (
    <div
      className="view-actions-shell"
      data-testid={`view-actions-shell-${view}`}
      data-collapsed={isOpen ? 'false' : 'true'}
    >
      <button
        type="button"
        className="dp-subcollapse"
        data-testid={`view-actions-collapse-${view}`}
        aria-expanded={isOpen}
        onClick={() => {
          playDatapadTone('nav');
          toggleOpen();
        }}
      >
        <span>Quick Actions · {buttons.length} available</span>
        <ChevronDown size={16} className={isOpen ? 'dp-rot' : ''} aria-hidden="true" />
      </button>
      {isOpen && <div className="view-actions">{buttons}</div>}
    </div>
  );
}
