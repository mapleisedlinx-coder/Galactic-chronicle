import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { itemTypes } from '../engine/inventory';
import type { CharacterState, LifeAssetType } from '../engine/types';
import { actionLocations } from '../engine/locations';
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
  return buttons.length ? <div className="view-actions">{buttons}</div> : null;
}
