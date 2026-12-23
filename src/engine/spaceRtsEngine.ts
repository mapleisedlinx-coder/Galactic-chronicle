// Public exports for spaceBattle.
export {
  RTS_WORLD_H,
  RTS_WORLD_W,
  createShieldArcState,
  equalizeShieldArcState,
  getFlagshipUnit,
  getHardpointHostUnit,
  getHardpointWorldPos,
  getPopCost,
  makeFleetUnit,
  resolveImpactQuadrant,
  resolveImpactQuadrantFromIncomingVector,
  resolveTierFleetOrderOfBattle,
  syncUnitTotalShieldFromArcs,
} from './spaceBattle/units';
export type {
  BlockadeMode,
  FleetFormationId,
  HyperdriveBlockadeState,
  ShieldArcQuadrant,
  ShieldArcState,
  SpaceRtsEvent,
  SpaceRtsIncomingAlert,
  SpaceRtsProjectile,
  SpaceRtsReinforcementOption,
  SpaceRtsSpeedMultiplier,
  SpaceRtsState,
  SpaceRtsUnit,
  SpaceRtsUnitClass,
  TierFleetOrderOfBattle,
  WingCommandState,
  WingStance,
} from './spaceBattle/units';
export { createSpaceRtsState } from './spaceBattle/initialization';
export type { SpaceRtsAcePerkModifiers, SpaceRtsShipModuleModifiers } from './spaceBattle/initialization';
export {
  callRtsReinforcement,
  cycleSpaceRtsSpeed,
  equalizeCapitalShields,
  fireConcentratedFleetBarrage,
  getSpaceRtsLiveObjective,
  getSpaceTaskForceCounts,
  initiateHyperspaceRetreat,
  issueRtsAttackOrder,
  issueRtsMoveOrder,
  scrambleInterceptorWing,
  selectAllAlliedRtsUnits,
  selectRtsTaskForceGroup,
  selectRtsUnits,
  setCapitalShieldFocus,
  setRtsFormation,
  setRtsPowerMode,
  setSpaceRtsAutoPause,
  setSpaceRtsPaused,
  setWingStance,
} from './spaceBattle/orders';
export { autoResolveSpaceRts, stepSpaceRtsTick } from './spaceBattle/simulation';
export {
  activateGravityWellOverload,
  activateShieldOvercharge,
  fireIonCannonOverload,
  launchProtonTorpedoRun,
} from './spaceBattle/abilities';
