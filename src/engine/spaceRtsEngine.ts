// Public exports for spaceBattle.
export {
  RTS_WORLD_H,
  RTS_WORLD_W,
  getFlagshipUnit,
  getHardpointWorldPos,
  resolveTierFleetOrderOfBattle,
} from './spaceBattle/units';
export type {
  FleetFormationId,
  SpaceRtsEvent,
  SpaceRtsIncomingAlert,
  SpaceRtsProjectile,
  SpaceRtsReinforcementOption,
  SpaceRtsSpeedMultiplier,
  SpaceRtsState,
  SpaceRtsUnit,
  SpaceRtsUnitClass,
  TierFleetOrderOfBattle,
} from './spaceBattle/units';
export { createSpaceRtsState } from './spaceBattle/initialization';
export type { SpaceRtsAcePerkModifiers, SpaceRtsShipModuleModifiers } from './spaceBattle/initialization';
export {
  callRtsReinforcement,
  cycleSpaceRtsSpeed,
  fireConcentratedFleetBarrage,
  getSpaceRtsLiveObjective,
  getSpaceTaskForceCounts,
  issueRtsAttackOrder,
  issueRtsMoveOrder,
  selectAllAlliedRtsUnits,
  selectRtsTaskForceGroup,
  selectRtsUnits,
  setRtsFormation,
  setRtsPowerMode,
  setSpaceRtsAutoPause,
  setSpaceRtsPaused,
} from './spaceBattle/orders';
export { autoResolveSpaceRts, stepSpaceRtsTick } from './spaceBattle/simulation';
export {
  activateShieldOvercharge,
  fireIonCannonOverload,
  launchProtonTorpedoRun,
} from './spaceBattle/abilities';
