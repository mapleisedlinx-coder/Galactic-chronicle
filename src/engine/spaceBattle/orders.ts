import type { ResolvedEraCombatLore } from '../eraLoreProfile';
import type { EawHardpointId, EawPowerMode } from '../empireAtWarEngine';
import { matchesSpaceTaskForceGroup } from '../combatEchelons';
import type { SpaceTaskForceGroupId } from '../combatEchelons';
import { getFlagshipUnit, getHardpointWorldPos, makeFleetUnit, nextId } from './units';
import type {
  FleetFormationId,
  SpaceRtsProjectile,
  SpaceRtsSpeedMultiplier,
  SpaceRtsState,
  SpaceRtsUnit,
  SpaceRtsUnitClass,
} from './units';

export function cycleSpaceRtsSpeed(current: SpaceRtsSpeedMultiplier): SpaceRtsSpeedMultiplier {
  if (current === 0.5) return 1;
  if (current === 1) return 2;
  return 0.5;
}

export function setSpaceRtsPaused(
  state: SpaceRtsState,
  paused: boolean,
  pauseReason: string | null = null
): SpaceRtsState {
  return {
    ...state,
    paused,
    pauseReason: paused ? pauseReason ?? 'TACTICAL PAUSE — Issue orders now, then Resume.' : null,
  };
}

export function setSpaceRtsAutoPause(state: SpaceRtsState, enabled: boolean): SpaceRtsState {
  return {
    ...state,
    autoPauseOnAlerts: enabled,
    lastCallout: enabled
      ? 'Auto-Pause on Tactical Alerts enabled — battle pauses when major threats occur.'
      : 'Auto-Pause on Alerts disabled — continuous real-time flow.',
  };
}

export function getSpaceRtsLiveObjective(state: SpaceRtsState): {
  step: string;
  detail: string;
  urgency: 'normal' | 'warning' | 'victory';
} {
  if (state.finished) {
    return {
      step: state.won ? 'Orbital Supremacy Achieved' : 'Task Force Forced to Withdraw',
      detail: state.lastCallout,
      urgency: state.won ? 'victory' : 'warning',
    };
  }
  const urgentAlert = state.incomingAlerts?.[0];
  if (urgentAlert && urgentAlert.countdownSec <= 3.0) {
    return {
      step: `ALERT (${Math.ceil(urgentAlert.countdownSec)}s): ${urgentAlert.label}`,
      detail:
        urgentAlert.kind === 'broadside'
          ? 'Shift Reactor to Shields or fire Shield Overcharge to absorb the incoming salvo!'
          : 'Hostile ships jumping in on the right flank — prepare escorts or Ion Overload!',
      urgency: 'warning',
    };
  }
  const shieldsHp = state.enemyHardpoints.find((h) => h.id === 'shields' && !h.destroyed);
  if (shieldsHp) {
    return {
      step: 'Step 1: Destroy Enemy Shield Generator',
      detail: 'Tap SHIELDS below (or on enemy capital) so Bombers & Fleet strip enemy deflectors.',
      urgency: 'normal',
    };
  }
  const turboOrHangar = state.enemyHardpoints.find(
    (h) => (h.id === 'turbolasers' || h.id === 'hangar') && !h.destroyed
  );
  if (turboOrHangar) {
    return {
      step: `Step 2: Neutralize Enemy ${turboOrHangar.label}`,
      detail: `${turboOrHangar.effectText}. Fire Torpedo Run or Concentrate Fire when ready.`,
      urgency: 'normal',
    };
  }
  const hasHardpoints = state.enemyHardpoints.length > 0;
  const enemyCap = getFlagshipUnit(state.units, 'enemy');
  if (enemyCap && enemyCap.alive) {
    if (!hasHardpoints) {
      return {
        step: `Skirmish Objective: Intercept ${enemyCap.name} & Escorts`,
        detail:
          'Focus fire on hostile squadrons and hold Sensor Relays (+2 CP/s) to deploy reinforcements.',
        urgency: 'normal',
      };
    }
    return {
      step: `Final Objective: Destroy ${enemyCap.name}`,
      detail: 'Enemy shields are down — focus all ships & trigger Overdrive Salvo for victory!',
      urgency: 'normal',
    };
  }
  return {
    step: 'Clear Remaining Hostile Craft',
    detail: 'Select All Fleet and tap the closest red enemy icon to finish the engagement.',
    urgency: 'normal',
  };
}

export function setRtsFormation(
  state: SpaceRtsState,
  formation: FleetFormationId
): SpaceRtsState {
  const labels: Record<FleetFormationId, string> = {
    wedge: 'Attack Wedge Formation: +15% fleet weapons, +10% sublight speed.',
    screen: 'Defensive Screen Formation: +25% flak accuracy, +18% shield regeneration.',
    broadside: 'Line-of-Battle Broadside: +22% capital/frigate firepower, +10% turret range.',
    swarm: 'Interceptor Swarm: +25% starfighter/bomber speed, +18% strike damage.',
  };
  return {
    ...state,
    formation,
    lastCallout: labels[formation],
  };
}

export function selectRtsUnits(state: SpaceRtsState, unitIds: string[]): SpaceRtsState {
  const valid = unitIds.filter((id) =>
    state.units.some((u) => u.id === id && u.side === 'allied' && u.alive)
  );
  if (valid.length === 0) return state;
  return {
    ...state,
    selectedUnitIds: valid,
  };
}

export function selectAllAlliedRtsUnits(state: SpaceRtsState): SpaceRtsState {
  const all = state.units.filter((u) => u.side === 'allied' && u.alive).map((u) => u.id);
  return {
    ...state,
    selectedUnitIds: all,
    lastCallout: `All ${all.length} allied ships selected — tap destination or hostile target.`,
  };
}

export function getSpaceTaskForceCounts(
  units: SpaceRtsUnit[]
): Record<SpaceTaskForceGroupId, number> {
  let all = 0;
  let capitals = 0;
  let escorts = 0;
  let strike = 0;
  for (const u of units) {
    if (u.side !== 'allied' || !u.alive) continue;
    all += 1;
    if (u.unitClass === 'capital') capitals += 1;
    else if (u.unitClass === 'frigate' || u.unitClass === 'corvette') escorts += 1;
    else strike += 1;
  }
  return { all, capitals, escorts, strike };
}

export function selectRtsTaskForceGroup(
  state: SpaceRtsState,
  group: SpaceTaskForceGroupId
): SpaceRtsState {
  if (group === 'all') return selectAllAlliedRtsUnits(state);
  const matched = state.units
    .filter((u) => u.side === 'allied' && u.alive && matchesSpaceTaskForceGroup(u.unitClass, group))
    .map((u) => u.id);
  if (matched.length === 0) return state;

  const groupLabel: Record<SpaceTaskForceGroupId, string> = {
    all: 'All Fleet',
    capitals: 'Capital Line',
    escorts: 'Escort Screen',
    strike: 'Strike Wings',
  };

  return {
    ...state,
    selectedUnitIds: matched,
    lastCallout: `${groupLabel[group]} (${matched.length} ship${matched.length === 1 ? '' : 's'}) selected — tap space to maneuver or target hostiles.`,
  };
}

export function issueRtsMoveOrder(state: SpaceRtsState, x: number, y: number): SpaceRtsState {
  if (state.finished || state.selectedUnitIds.length === 0) return state;
  const clampedX = Math.max(46, Math.min(state.width - 46, x));
  const clampedY = Math.max(38, Math.min(state.height - 38, y));
  const selSet = new Set(state.selectedUnitIds);

  let idx = 0;
  const units = state.units.map((u) => {
    if (!selSet.has(u.id) || !u.alive) return u;
    const spreadY = (idx - (selSet.size - 1) / 2) * 26;
    const spreadX = (idx % 2 === 0 ? -1 : 1) * (selSet.size > 1 ? 14 : 0);
    idx += 1;
    return {
      ...u,
      moveTarget: {
        x: Math.max(46, Math.min(state.width - 46, clampedX + spreadX)),
        y: Math.max(38, Math.min(state.height - 38, clampedY + spreadY)),
      },
      targetUnitId: null,
      targetHardpointId: null,
    };
  });

  return {
    ...state,
    units,
    lastCallout: `Course plotted for ${selSet.size} unit${selSet.size === 1 ? '' : 's'} — maneuvering to new vector.`,
  };
}

export function issueRtsAttackOrder(
  state: SpaceRtsState,
  targetUnitId: string,
  hardpointId?: EawHardpointId | null
): SpaceRtsState {
  if (state.finished) return state;
  const target = state.units.find((u) => u.id === targetUnitId && u.side === 'enemy' && u.alive);
  if (!target) return state;

  const activeSel =
    state.selectedUnitIds.length > 0
      ? state.selectedUnitIds
      : state.units.filter((u) => u.side === 'allied' && u.alive).map((u) => u.id);
  const selSet = new Set(activeSel);

  const hpTarget =
    target.unitClass === 'capital'
      ? hardpointId ?? state.focusedHardpointId
      : null;

  const hpDef = hpTarget ? state.enemyHardpoints.find((h) => h.id === hpTarget && !h.destroyed) : null;

  const units = state.units.map((u) => {
    if (!selSet.has(u.id) || !u.alive) return u;
    return {
      ...u,
      targetUnitId: target.id,
      targetHardpointId: hpDef ? hpDef.id : null,
      moveTarget: null,
    };
  });

  return {
    ...state,
    selectedUnitIds: activeSel,
    focusedHardpointId: hpDef ? hpDef.id : state.focusedHardpointId,
    units,
    lastCallout: hpDef
      ? `Weapons locked on enemy ${hpDef.label} — ${selSet.size} unit${selSet.size === 1 ? '' : 's'} engaging!`
      : `Focus fire ordered on hostile ${target.name}!`,
  };
}

export function setRtsPowerMode(state: SpaceRtsState, mode: EawPowerMode): SpaceRtsState {
  const notes: Record<EawPowerMode, string> = {
    balanced: 'Fleet reactor grid balanced.',
    weapons: 'Power to Weapons (+25% laser & torpedo damage).',
    shields: 'Power to Shields (2× deflector regeneration).',
    engines: 'Full Sublight Engines (+30% squadron speed).',
  };
  return {
    ...state,
    powerMode: mode,
    lastCallout: notes[mode],
  };
}

export function callRtsReinforcement(
  state: SpaceRtsState,
  unitClass: SpaceRtsUnitClass,
  lore: ResolvedEraCombatLore
): { state: SpaceRtsState; deployed: boolean; message: string } {
  if (state.finished) return { state, deployed: false, message: 'Battle already resolved.' };
  const option = state.reinforcementCatalog.find((r) => r.unitClass === unitClass);
  if (!option) return { state, deployed: false, message: 'Reinforcement unavailable.' };
  if (state.commandPoints < option.cpCost) {
    return { state, deployed: false, message: `Need ${option.cpCost} CP (${Math.floor(state.commandPoints)} ready).` };
  }
  if (state.popUsed + option.popCost > state.popCap) {
    return { state, deployed: false, message: `Pop Cap full (${state.popUsed}/${state.popCap}).` };
  }

  const spawnY = 66 + Math.random() * (state.height - 132);
  const spawnX = unitClass === 'capital' ? 110 + Math.random() * 24 : 74 + Math.random() * 48;
  const newUnit = makeFleetUnit('allied', unitClass, spawnX, spawnY, lore, 1.05, 0.75);

  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  if (enemyLead && enemyLead.alive) {
    newUnit.targetUnitId = enemyLead.id;
    newUnit.targetHardpointId = enemyLead.unitClass === 'capital' ? state.focusedHardpointId : null;
  }

  const msg = `Hyperspace exit confirmed: ${option.name} joined the fleet!`;
  return {
    deployed: true,
    message: msg,
    state: {
      ...state,
      commandPoints: state.commandPoints - option.cpCost,
      popUsed: state.popUsed + option.popCost,
      units: [...state.units, newUnit],
      selectedUnitIds: [...state.selectedUnitIds, newUnit.id],
      lastCallout: msg,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'hyperspace', x: spawnX, y: spawnY, color: '#7DD3FC', text: `${option.name.toUpperCase()} ARRIVED` },
      ],
    },
  };
}

export function fireConcentratedFleetBarrage(
  state: SpaceRtsState,
  lore: ResolvedEraCombatLore
): { state: SpaceRtsState; fired: boolean } {
  if (state.finished || state.barrageCooldown > 0) return { state, fired: false };
  const enemyLead = getFlagshipUnit(state.units, 'enemy');
  if (!enemyLead || !enemyLead.alive) return { state, fired: false };

  const activeHp =
    enemyLead.unitClass === 'capital'
      ? state.enemyHardpoints.find((h) => h.id === state.focusedHardpointId && !h.destroyed) ??
        state.enemyHardpoints.find((h) => !h.destroyed) ??
        null
      : null;

  const targetPos = activeHp ? getHardpointWorldPos(enemyLead, activeHp) : { x: enemyLead.x, y: enemyLead.y };
  const allies = state.units.filter((u) => u.side === 'allied' && u.alive);
  const barrageProjectiles: SpaceRtsProjectile[] = [];

  for (const ally of allies) {
    const dx = targetPos.x - ally.x;
    const dy = targetPos.y - ally.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = 340;
    barrageProjectiles.push({
      id: nextId('barrage'),
      side: 'allied',
      kind: 'ion',
      x: ally.x,
      y: ally.y,
      tx: targetPos.x,
      ty: targetPos.y,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      color: '#FDE047',
      damage: ally.unitClass === 'capital' ? 24 : ally.unitClass === 'frigate' ? 16 : 10,
      bypassesShield: true,
      targetUnitId: enemyLead.id,
      targetHardpointId: activeHp?.id ?? null,
      life: dist / speed + 0.08,
      maxLife: dist / speed + 0.08,
    });
  }

  return {
    fired: true,
    state: {
      ...state,
      barrageCooldown: state.barrageMaxCooldown,
      projectiles: [...state.projectiles, ...barrageProjectiles],
      lastCallout: `CONCENTRATE ALL FIRE! Full ${lore.allied.factionName} salvo locked on ${activeHp?.label ?? enemyLead.name}!`,
      pendingEvents: [
        ...state.pendingEvents,
        { kind: 'barrage', x: targetPos.x, y: targetPos.y, color: '#FDE047', text: 'CONCENTRATE FIRE!' },
      ],
    },
  };
}
