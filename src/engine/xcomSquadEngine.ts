export { GRID_W, GRID_H } from './squad/model';
export type {
  CoverLevel,
  TacticalTile,
  SquadUnit,
  VeteranDeploymentSpec,
  ShotTelemetry,
  TacticalActionEvent,
  GroundForceSummary,
  XcomSquadState,
} from './squad/model';
export { createXcomSquadState } from './squad/deployment';
export {
  getGroundForceSummary,
  selectNextReadyAlliedUnit,
  getBestAdjacentCover,
  getDirectionalCover,
  computeShotTelemetry,
  getReachableTiles,
} from './squad/terrain';
export {
  moveSquadUnit,
  fireSquadWeapon,
  setSquadOverwatch,
  suppressTargetUnit,
  throwThermalDetonator,
  callGroundAssaultAirStrike,
  useBactaMedkit,
} from './squad/actions';
export { endAlliedTurnAndRunEnemyPhase, autoResolveXcomSquad, scoreXcomSquadOutcome } from './squad/enemyTurn';
