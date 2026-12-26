import { useState } from 'react';
import { Ambulance, ChevronDown, Container, KeyRound, Orbit, Plane, Users } from 'lucide-react';
import { socialLock } from '../engine/closeTies';
import {
  benefit, directProject, MAX_VISITS, planProject, projectShift, projectStage,
  routes, shiftTitle, siteKeys, sites, visitLock, visitProject,
} from '../engine/commonGround';
import type { QuickLifeActionResult } from '../engine/simulation/livingPulse';
import type { CharacterState as Life, GameCatalog, RelationshipRecord } from '../engine/types';
import './commonGround.css';

type Props = { s: Life; dispatch: (r: QuickLifeActionResult) => void };
const icons = { clinic: Ambulance, school: Plane, freight: Container };
function send(s: Life, next: Life, dispatch: Props['dispatch']) {
  if (next === s) return;
  dispatch({state:next,success:true,tone:'confirm',message:next.chronicle[0].body});
}

export function ProjectPlans({s,person,catalog,dispatch}: Props & {
  person: RelationshipRecord; catalog: GameCatalog;
}) {
  const [show,setShow] = useState(false);
  const place = catalog.planets.find(p => p.id === s.currentPlanetId);
  if (!place) return null;
  return <div className="cg-plans">
    <button type="button" aria-expanded={show} data-testid="ground-plans" onClick={()=>setShow(!show)}>
      <KeyRound size={16} aria-hidden/> Build together <ChevronDown size={15} aria-hidden/>
    </button>
    {show && <div className="cg-list">
      <p>Choose one project on {place.name} with {person.name}. Planning is free. Work two shifts in different years to open.</p>
      {siteKeys.map(kind=>{
        const Icon=icons[kind];
        return <button type="button" data-testid={'plan-'+kind} key={kind}
          disabled={!!socialLock(s)} onClick={()=>send(s,planProject(s,catalog,person.id,kind),dispatch)}>
          <Icon size={17} aria-hidden/> {sites[kind].name}
          <small>{sites[kind].pitch}</small>
          <small>{benefit(kind,'local')} here or {benefit(kind,'mobile').toLowerCase()} anywhere.</small>
        </button>;
      })}
      <p>Each shift uses {s.sandboxRules?.unlimitedActions ? 'no AP' : '1 AP'}. You choose the route after the first shift.</p>
    </div>}
  </div>;
}

function Pass({s,dispatch}: Props) {
  const pass=s.lifeLine?.legacyPass;
  if (!pass) return null;
  const lock=visitLock(s,true);
  return <section className="gc-ground cg-pass" aria-label="Family pass" data-testid="ground-pass">
    <strong><KeyRound size={16} aria-hidden/> {sites[pass.kind].name} · Family pass</strong>
    <p>{pass.name} and {pass.partner} built this on {pass.place}. {sites[pass.kind].heir}</p>
    <button type="button" disabled={!!lock} data-testid="ground-redeem" onClick={()=>send(s,visitProject(s,true),dispatch)}>
      Use pass · {benefit(pass.kind,pass.route)}<small>Free anywhere · One use</small>
    </button>
    {lock && <small>{lock}</small>}
  </section>;
}

export function CommonGround({s,dispatch}: Props) {
  if (s.sandboxRules?.challenge != null) return null;
  const p=s.lifeLine?.project;
  const pass=<Pass s={s} dispatch={dispatch}/>;
  if (!p) return pass;
  const site=sites[p.kind];
  const Icon=icons[p.kind];
  const stage=projectStage(s,p);
  const shifts=p.opened !== undefined ? 2 : p.first !== undefined ? 1 : 0;
  const lock=socialLock(s);
  const visitBlock=visitLock(s,false);
  const shift=shiftTitle(s);
  const pay=s.sandboxRules?.unlimitedActions ? 'Free' : '1 AP';
  const act=(next: Life)=>send(s,next,dispatch);

  return <>{pass}<section className="gc-ground" aria-label="Common Ground" data-testid="common-ground" data-stage={stage}>
    <header>
      <div className="cg-seal"><Icon size={22} aria-hidden/></div>
      <div><small>Common Ground · {p.place}</small><h3>{site.name}</h3></div>
      <div className="cg-track">
        <span>{shifts < 2 ? shifts + '/2 shifts' : stage === 'plaque' ? 'Legacy' : 'Open'}</span>
        <div aria-hidden><i className={shifts >= 1 ? 'on' : ''}/><i className={shifts === 2 ? 'on' : ''}/></div>
      </div>
    </header>
    <div className="cg-content">
      <small><Users size={14} aria-hidden/> {p.name} &amp; {p.partner} · Age {p.started}</small>
      {stage === 'start' && <p>{site.pitch} You can change plans until the first shift.</p>}
      {stage === 'waiting' && <p>{site.first} Come back next year to decide how it runs.</p>}
      {stage === 'decision' && <>
        <p>{site.question}</p>
        <small>Choose once · Three free visits, one per year</small>
        <div className="cg-routes">{routes.map(r=>
          <button key={r} type="button" disabled={!!lock} data-testid={'ground-'+r} onClick={()=>act(directProject(s,r))}>
            {site[r]}<small>{benefit(p.kind,r)} · {r === 'local' ? p.place + ' only' : 'Anywhere'}</small>
          </button>
        )}</div>
      </>}
      {stage === 'finish' && p.route && <p>{site[p.route]}. One shift left until opening day.</p>}
      {(stage === 'start' || stage === 'finish') && <>
        <button type="button" disabled={!shift} data-testid="ground-shift" onClick={()=>act(projectShift(s))}>
          {stage === 'start' ? site.build : 'Work the opening shift'} · {pay}
          <small>{s.lifeLine?.manual ? 'Manual · Work the shift now' :
            'Or leave it to Auto with a spare action on +1 Yr'}</small>
        </button>
        {!lock && !shift && <small>Out of actions. Your place is saved.</small>}
        {stage === 'start' && <button type="button" className="cg-back" disabled={!!lock}
          data-testid="ground-cancel" onClick={()=>act(directProject(s,'cancel'))}>Withdraw plan</button>}
      </>}
      {p.opened !== undefined && p.route && <>
        <p>Opened at {p.opened} · {p.route === 'local' ? site.localEnd : site.mobileEnd}</p>
        {stage === 'open' && <button type="button" disabled={!!visitBlock}
          data-testid="ground-visit" onClick={()=>act(visitProject(s))}>
          {site.visit} · {benefit(p.kind,p.route)}
          <small>Free · {MAX_VISITS-p.visits} left · {p.route === 'local' ? p.place + ' only' : 'Anywhere'}</small>
        </button>}
        {stage === 'open' && visitBlock && <small role="status">{visitBlock}</small>}
        <small><Orbit size={14} aria-hidden/> {stage === 'plaque' && 'All visits used. '}Your heir gets a free family pass.</small>
      </>}
      {shifts < 2 && lock && <small role="status">{lock}</small>}
    </div>
  </section></>;
}
