import { OrbitalSky } from './OrbitalSky';
import { useState } from 'react';
import { Radar } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import { hullRoster, readinessGroups, summarizeHullReadiness, type HullStatus } from '../engine/fleetExpansion';
import './commandAndKin.css';

export function FleetReadiness({state}:{state:CharacterState}) {
  const [filter,setFilter]=useState<HullStatus>();
  const roster=hullRoster(state);
  const summary=summarizeHullReadiness(roster);
  const visible=roster.filter(r=>!filter||filter===r.status);
  const pct=(n:number)=>summary.total>0?Math.round((n/summary.total)*100):0;
  return <section className="ck-card" data-testid="fleet-readiness">
    <div className="ck-orbit"><OrbitalSky banner system={state.currentPlanetId}/>
      <div><small><Radar size={16}/> Fleet readiness</small>
        <h3>{state.fleetCommand?.callsign || 'No commission'}</h3>
        <span className="ck-tabular">
          {summary.total} {summary.total===1?'hull':'hulls'} · {state.currentPlanetId.replaceAll('_',' ')}
        </span>
      </div>
    </div>
    {summary.total>0 && (
      <div className="ck-readiness-summary" data-testid="fleet-readiness-summary" aria-label={`Fleet breakdown: ${summary.ready} ready, ${summary.repairing} repairing, ${summary.unavailable} unavailable of ${summary.total} total`}>
        <div className="ck-readiness-bar" aria-hidden="true">
          <span className="ck-seg-ready" style={{width:`${pct(summary.ready)}%`}}/>
          <span className="ck-seg-repair" style={{width:`${pct(summary.repairing)}%`}}/>
          <span className="ck-seg-hold" style={{width:`${pct(summary.unavailable)}%`}}/>
        </div>
        <p className="ck-tabular">
          Ready {summary.ready} + Repairing {summary.repairing} + Unavailable {summary.unavailable} = {summary.total} hulls
        </p>
      </div>
    )}
    <div className="ck-actions" role="group" aria-label="Filter fleet">
      {readinessGroups.map(status=><button key={status} type="button" aria-pressed={filter===status}
        data-testid={'fleet-'+status} onClick={()=>setFilter(filter===status?undefined:status)}>
        <b className="ck-tabular">{roster.filter(r=>r.status===status).length}</b><br/>{status}
      </button>)}
    </div>
    <div aria-live="polite" data-testid="fleet-roster">
      {visible.map(v=><div key={v.id} className="ck-ship" data-status={v.status}>
        <div>{v.name}<span>{v.detail}</span></div><b>{v.status}</b>
      </div>)}
      {!visible.length && <p>{roster.length?'No ships in this group.':'Commission a flagship to start your roster.'}</p>}
    </div>
    {filter && <button type="button" onClick={()=>setFilter(undefined)}>Show all hulls</button>}
    <p>Under 60% goes in the repair queue. Drydock repairs take effect immediately.</p>
  </section>;
}
