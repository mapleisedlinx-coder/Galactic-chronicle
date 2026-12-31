// Targeted fresh adult life windows, not full lifetimes. No injected contacts, bonds, stories or receipts.
import assert from 'node:assert/strict';
import { BASE_CATALOG } from '../src/engine/catalog.ts';
import { buildCatalogForEra,makeSeededRng,jobsForEra,TRANSITIONS,MILESTONES } from '../src/engine/testCatalog.ts';
import { createCharacter,ageUpYear,resolveEventChoice,getEventById,resolveCareerMilestone,resolveEraTransition,getTransitionOutcomeForCharacter,migrateCharacterState,travelToPlanet } from '../src/engine/engine.ts';
import { interactWithRelationship } from '../src/engine/simulation/relationships.ts';
import { activeInterwoven,interwovenRecords,resolveInterwoven,setAutonomyPolicy } from '../src/engine/people/interwoven.ts';
import { resolveTurningPointChoice } from '../src/engine/dramaticPacing.ts';
import { dismissPendingElectionResolution } from '../src/engine/elections.ts';
import { socialBook } from '../src/engine/people/network.ts';
import { identityFor } from '../src/engine/people/personality.ts';
import {resolveCurrentWorldArrivalChoice} from '../src/engine/worldStory/arrivals.ts';
const count=Number(process.argv[2]??60),start=Number(process.argv[3]??0);
const catalogs=new Map();
function cat(era){if(!catalogs.has(era))catalogs.set(era,buildCatalogForEra(era));return catalogs.get(era);}
function resolve(s,rng){
 for(let attempt=0;attempt<12;attempt++){
  const c=cat(s.eraId);
  let n=s;
  if(s.pendingTransitionId){
   const t=TRANSITIONS.find(t=>t.id===s.pendingTransitionId);
   if(t){const cc=buildCatalogForEra(t.from_era,jobsForEra(t.to_era));const routes=getTransitionOutcomeForCharacter(t,s,cc).choices;for(const route of routes){const result=resolveEraTransition(s,route.id,cc,rng);if(result.success){n=result.state;break;}}}
  }else if(s.electionState?.pendingResolution)n=dismissPendingElectionResolution(s);
  else if(s.pendingTurningPoint){for(const o of s.pendingTurningPoint.choices){const r=resolveTurningPointChoice(s,o.id,c);if(r.state!==s){n=r.state;break;}}}
  else if(s.pendingCareerMilestoneId){const ms=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId);if(ms)for(const choice of ms.choices){const r=resolveCareerMilestone(s,choice.id,c);if(r.success){n=r.state;break;}}}
  else if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;if(e)for(const o of e.choices){const r=resolveEventChoice(s,o.id,c,rng);if(r.success||!r.state.pendingEventId){n=r.state;break;}}}
  else break;
  if(n===s)break;s=n;
 }
 return s;
}
for(let i=start;i<start+count;i++){
 const rng=makeSeededRng(106000+i),era=BASE_CATALOG.eras[Math.floor(i/3)%15],profile=['social','independent','non-romantic'][i%3],policy=['standard','minimal','gentle'][i%3];
 let time=1800000000000+i*1000000;Date.now=()=>time++;
 // Older adult profiles expose retirement and family-life routes through actual age advancement.
 const startAge=[24,42,57,24][Math.floor(i/45)%4],c=cat(era.id);
 let s=createCharacter(c,{name:'Relationship profile '+i,eraId:era.id,speciesId:'human',startingAge:startAge},rng);s=setAutonomyPolicy(s,policy);
 const r={seed:i,era:era.id,profile,policy,startAge,years:0,offers:0,decisions:{accept:0,listen:0,decline:0,ignored:0},themes:{},callbacks:0,expired:0,callbackLatency:{},maxRecords:0,maxEdges:0,moveSuccess:0,ordinaryInteractions:0,remote:0,inPerson:0,ended:'window'};
 const seen=new Set(),observed=new Set();
 for(let y=0;y<20&&s.alive;y++){
  s=resolve(s,rng);if(!s.alive){r.ended='death';break;}
  const cc=cat(s.eraId),a=activeInterwoven(s,cc);
  if(a&&!seen.has(a.record.id)){
   seen.add(a.record.id);r.offers++;r.themes[a.record.theme]=(r.themes[a.record.theme]??0)+1;
   if(a.record.mode==='correspondence')r.remote++;else r.inPerson++;
   assert.equal(a.record.contactId,a.person.id);assert.equal(a.record.identityKey,identityFor(a.person).key);
   assert.equal(s.relationships.filter(p=>p.id===a.record.contactId).length,1);
   const choice=['accept','listen','decline','ignore'][(i+y)%4];
   if(choice!=='ignore'){
    const o=a.choices.find(x=>x.id===choice),before=s;
    const n=resolveInterwoven(s,cc,a.record.id,o.lock?'listen':choice);
    if(n!==before){
     const id=o.lock?'listen':choice;
     assert.equal(n.credits,before.credits);assert.equal(n.actionsRemaining,before.actionsRemaining-(a.choices.find(x=>x.id===id).ap));
     assert.equal(n.relationships.find(p=>p.id===a.person.id).role,a.person.role);
     assert.equal(resolveInterwoven(n,cc,a.record.id,id),n);
     s=n;r.decisions[id]++;
    }
   }else r.decisions.ignored++;
  }
  if(profile!=='independent'){
   const p=s.relationships.filter(p=>p.alive!==false&&!p.detained&&p.affinity>=20).sort((a,b)=>b.affinity-a.affinity)[0];
   if(p){const choice=y%7===5?'argue':y%3===0?'deep_talk':'compliment';const v=interactWithRelationship(s,p.id,choice,rng);if(v.success){s=v.state;r.ordinaryInteractions++;}}
  }
  if(profile==='social'&&y%7===3){
   const world=cc.planets.find(p=>p.id!==s.currentPlanetId&&['coruscant','naboo','corellia','alderaan'].includes(p.id));if(world){const v=travelToPlanet(s,world.id,cc,rng);if(v.success){s=v.state;r.moveSuccess++;if(s.worldStory?.pendingArrival){const arrival=resolveCurrentWorldArrivalChoice(s,'arrival_continue',cc,rng);assert.ok(arrival.success,'actual neutral arrival');s=arrival.state;}}}
  }
  const previous=s,ar=ageUpYear(s,cc,rng);s=ar;
  if(s.currentYear===previous.currentYear){r.ended='interruption';break;}
  assert.equal(s.currentYear,previous.currentYear+1);
  r.years++;r.maxRecords=Math.max(r.maxRecords,interwovenRecords(s).length);r.maxEdges=Math.max(r.maxEdges,socialBook(s).edges.length);
  assert.ok(r.maxRecords<=48&&r.maxEdges<=48);
  for(const rec of interwovenRecords(s)){
   if(!['completed','expired'].includes(rec.status)||observed.has(rec.id))continue;observed.add(rec.id);
   if(rec.status==='completed'){r.callbacks++;const latency=rec.closureYear-rec.year;r.callbackLatency[latency]=(r.callbackLatency[latency]??0)+1;assert.ok(latency>=2&&latency<=4);}
   else r.expired++;
  }
  if(y%6===0){const restored=migrateCharacterState(JSON.parse(JSON.stringify(s)));assert.ok(restored);assert.equal(interwovenRecords(restored).length,interwovenRecords(s).length);s=restored;}
 }
 if(!s.alive)r.ended='death';
 console.log(JSON.stringify(r));
}
