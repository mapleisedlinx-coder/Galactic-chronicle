import React from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { XcomSquadArena } from '../XcomSquadArena';

// ============================================================================
// 9. XCOM 2 TACTICAL SQUAD SKIRMISH (8x6 Cover Grid, 2-AP Turns, Overwatch, Thermal)
// ============================================================================
export const TacticalSkirmishGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  return (
    <div data-testid="tactical-skirmish-game">
      <XcomSquadArena
        lore={eraLore}
        mode="skirmish"
        allowTurn1MapReroll
        onFinish={(result) => onFinish(result.won, result.score)}
      />
    </div>
  );
};
