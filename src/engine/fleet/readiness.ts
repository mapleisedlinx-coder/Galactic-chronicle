import type { CharacterState } from '../types';
import { getFleetHullById } from './catalog';

export const readinessGroups = ['Ready','Repairing','Unavailable'] as const;
export type HullStatus = typeof readinessGroups[number];
export interface HullRow {
  id:string;
  name:string;
  detail:string;
  status:HullStatus;
}

// This is a maintenance roster. Repairing is the drydock queue, not a new repair timer.
export function hullRoster(s:CharacterState):HullRow[] {
  const fc=s.fleetCommand;
  if(!fc) return [];
  const hold=!s.alive || s.prison ? 'Command suspended' : s.age<18 ? 'Family trust' :
    s.chronicleSystems?.fleetLogistics?.mothballed ? 'Mothballed' :
    fc.activeBattle && fc.activeBattle.phase<=3 ? 'Deployed' : '';
  function row(id:string,name:string,hull:string,value:number,role:string):HullRow {
    const reason=(!getFleetHullById(hull) || !Number.isFinite(value)) ? 'Missing hull data' : hold;
    const status:HullStatus=reason?'Unavailable':value<60?'Repairing':'Ready';
    const detail=role+' · '+(reason || Math.round(value)+'%'+(status==='Repairing'?' · Needs drydock':''));
    return {id,name:name||'Unidentified vessel',detail,status};
  }
  return [
    row('flagship',fc.callsign||fc.hullName,fc.hullId,fc.readiness,'Flagship'),
    ...(fc.escortShips??[]).filter(Boolean).map(v=>row(v.id,v.name||v.hullName,v.hullId,v.integrity,'Escort')),
  ];
}

export function summarizeHullReadiness(roster: HullRow[]) {
  let ready = 0;
  let repairing = 0;
  let unavailable = 0;
  for (const row of roster) {
    if (row.status === 'Ready') ready += 1;
    else if (row.status === 'Repairing') repairing += 1;
    else unavailable += 1;
  }
  return { ready, repairing, unavailable, total: ready + repairing + unavailable };
}
