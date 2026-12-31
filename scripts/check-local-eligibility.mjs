// 10.5 matrix: fixture-only deterministic eligibility, not simulated lifetimes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
import {getLocalChapterInvitation,resolveLocalChapterInvitation} from '../src/engine/daily/localChapters.ts';
import {getActivePlanetFestival} from '../src/engine/daily/almanac.ts';
import {planetIdentity,localIdentityPolicy} from '../src/engine/planetIdentity.ts';
import {planetEconomy} from '../src/engine/regions.ts';
const summary={worldIds:new Set(),eraIds:new Set(),adultSnapshots:0,youthSnapshots:0,detentionChecks:0,siegeChecks:0,remoteChecks:0,restrictedChecks:0,guardianAbsentChecks:0,eligibleAdults:0,eligibleYouth:0,themes:{},pasaanaYears:0,pasaanaScheduled:0,pasaanaObserved:0};
const incr=k=>summary[k]=(summary[k]??0)+1;
for(const [i,era] of BASE_CATALOG.eras.entries()){
 const c=buildCatalogForEra(era.id),rng=makeSeededRng(1050400+i);
 const birth=createCharacter(c,{name:'Local Matrix',eraId:era.id,speciesId:'human',forceSensitive:false,factionId:'independent_civilian'},rng);
 summary.eraIds.add(era.id);
 for(const p of c.planets){
  summary.worldIds.add(p.id);
  // Explicitly controlled snapshot: same legal year and profession across worlds,
  // actual generated contact identity placed locally for guardian/companion case.
  const age=20,year=birth.currentYear+age;
  const contacts=birth.relationships.map(r=>({...r,currentPlanetId:p.id,currentHomeworld:p.name,alive:true,detained:false}));
  const s={...birth,id:'matrix-'+era.id+'-'+p.id,age,currentYear:year,currentPlanetId:p.id,birthPlanetId:p.id,homeworld:p.name,relationships:contacts,credits:1500,actionsRemaining:4,prison:null,activeSieges:[],pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingTurningPoint:undefined,pendingPromotionOffer:null,worldStory:undefined,settlements:undefined,localChapters:undefined,galactic_heat:0};
  const label=era.id+'/'+p.id,identity=planetIdentity(p),i1=getLocalChapterInvitation(s,c);
  assert.deepEqual(getLocalChapterInvitation(s,c),i1,label+' deterministic');
  incr('adultSnapshots');
  if(i1){incr('eligibleAdults');summary.themes[i1.theme]=(summary.themes[i1.theme]??0)+1;assert.equal(i1.owner,s.id);assert.equal(i1.year,s.currentYear);assert.equal(i1.eraId,s.eraId);assert.equal(i1.planetId,p.id);if(i1.contactId)assert.ok(contacts.some(r=>r.id===i1.contactId&&r.currentPlanetId===p.id&&r.alive!==false&&!r.detained),label+' real contact');assert.ok(i1.choices.some(o=>o.id==='decline'&&o.apCost===0&&o.cost===0&&!o.lock));
    if(identity.isolated){incr('remoteChecks');assert.ok(['observation','memorial-record'].includes(i1.theme),label+' remote field theme');}
  }
  assert.equal(getLocalChapterInvitation({...s,prison:{yearsRemaining:1}},c),null,label+' detention');incr('detentionChecks');
  assert.equal(getLocalChapterInvitation({...s,activeSieges:[{planetId:p.id}]},c),null,label+' siege');incr('siegeChecks');
  const policy=localIdentityPolicy(s,p,planetEconomy(s,c,p.id).controller);
  if(policy.permitRequired){assert.equal(getLocalChapterInvitation({...s,galactic_heat:100},c),null,label+' permit denial');incr('restrictedChecks');}
  const child={...s,age:12,currentYear:birth.currentYear+12};
  assert.equal(getLocalChapterInvitation({...child,relationships:[]},c),null,label+' no real supervisor');incr('guardianAbsentChecks');
  const yi=getLocalChapterInvitation(child,c);incr('youthSnapshots');
  if(yi){incr('eligibleYouth');assert.ok(yi.contactId,label+' actual youth supervision');const contact=contacts.find(r=>r.id===yi.contactId);assert.ok(contact&&(contact.age??0)>=18,label+' adult supervision');assert.equal(yi.planetId,p.id);}
 }
 // Check exact Pasaana cadence over 84 calendar years for every era fixture.
 const p=c.planets.find(p=>p.id==='pasaana');assert.ok(p);
 for(let y=-49;y<35;y++){
  const s={...birth,id:'pasaana-'+era.id+'-'+y,age:20,currentYear:y,currentPlanetId:p.id,birthPlanetId:p.id,homeworld:p.name,relationships:[],credits:1000,actionsRemaining:4,prison:null,activeSieges:[],pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingTurningPoint:undefined,pendingPromotionOffer:null,worldStory:undefined,settlements:undefined,localChapters:undefined,galactic_heat:0};
  const scheduled=(y-35)%42===0;incr('pasaanaYears');if(scheduled)incr('pasaanaScheduled');
  const fest=getActivePlanetFestival(p,s,c);assert.equal(fest?.id==='pasaana_festival_ancestors',scheduled,era.id+' Pasaana '+y);
  const inv=getLocalChapterInvitation(s,c);
  if(inv?.theme==='harvest-gathering'){assert.ok(scheduled,era.id+' fabricated Pasaana festival '+y);incr('pasaanaObserved');}
 }
}
const out={...summary,worldIds:[...summary.worldIds],eraIds:[...summary.eraIds]};
assert.equal(out.worldIds.length,178);assert.equal(out.eraIds.length,15);
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({...out,worldIds:out.worldIds.length,eraIds:out.eraIds.length},null,2));
