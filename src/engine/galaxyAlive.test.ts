import { evaluateRomanticFamilyPulseEvent } from './simulation/pulse/relationships';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, ageUpYear, applyForJob, getAnnualEconomyBreakdown, getJobsForEra } from './engine';
import {identityFor} from './people/personality';
import { tickContactLives, contactInvitations, replyToContact, readContactLife } from './contactLives';
import { planetEconomy, opening } from './regions';
import { getCompanyMarketAdjustment, getBusinessEmpireAnnualDividend, getBusinessTierFromJobId } from './businessEmpire';
import { getSpouseHouseholdIncome } from './everydayLife';
import { isLivingSpouseRelationship } from './personal/relationships';
import { isPartner } from './sharedLife';
import { yearAgenda } from './yearAgenda';
import type { CharacterState as Life, RelationshipRecord as Person, GalacticCrisisRecord } from './types';

const era=BASE_CATALOG.eras.find(e=>e.id==='clone_wars')!;
const c=buildCatalogForEra(era.id);
const person=(id:string,age:number,role='Friend'):Person=>({id,name:'Tavi '+id,role,age,species:'Human',speciesId:'human',alive:true,affinity:76,currentPlanetId:'coruscant'});
function life(catalog=c,age=30):Life{
  const e=catalog.eras.find(x=>x.id===era.id)??catalog.eras[0];
  const s=createCharacter(catalog,{name:'Test protagonist',eraId:e.id,speciesId:e.speciesPool[0].id,factionId:e.defaultFactionId,startingAge:age},()=>.42);
  return {...s,credits:100000,actionsRemaining:4,relationships:[],currentPlanetId:'coruscant',
    pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingPromotionOffer:null,
    livingGalaxy5:undefined,winds:undefined,activeSieges:[],
    galacticState:{...s.galacticState!,activeCrises:[],crisisHistory:[],planetControlOverrides:{}}};
}
function crisis(s:Life,planetId='coruscant'):GalacticCrisisRecord{
  return {id:'test-blockade',templateId:'hyperlane_blockade',title:'Core blockade',summary:'Supply closures',category:'blockade',eraId:s.eraId,startedYear:s.currentYear,yearsElapsed:1,totalYears:4,
    challengerFactionId:'cis_separatists',defenderFactionId:'galactic_republic',worldsAtStake:[{planetId,planetName:planetId}],escalation:95,playerStanceTakenThisYear:null,playerInterventionCount:0};
}
function next(s:Life):Life{
  return {...s,age:s.age+1,currentYear:s.currentYear+1,relationships:s.relationships.map(r=>({...r,age:(r.age??s.age)+1}))};
}

test('autonomous profiles stay with exact NPC identities; careers, families, savings evolve over years',()=>{
  let s={...life(c,20),relationships:Array.from({length:12},(_,i)=>person('friend-'+i,20))};
  const ids=s.relationships.map(r=>r.id);
  let current:Life=s;
  for(let i=0;i<26;i++){
    const before=current;current=tickContactLives(before,next(before),c);
    assert.deepEqual(tickContactLives(before,current,c),current);
    assert.deepEqual(current.relationships.map(r=>r.id),ids);
    assert.ok(current.relationships.every(r=>r.autonomousLife?.history.length!<=8));
  }
  assert.ok(current.relationships.some(r=>r.autonomousLife!.careerStep>=3));
  assert.ok(current.relationships.some(r=>r.autonomousLife!.partner));
  assert.ok(current.relationships.some(r=>r.autonomousLife!.children>0));
  assert.ok(current.relationships.every(r=>!r.married&&!r.isChild&&r.autonomousLife!.savings>=0));
  assert.equal(current.credits,s.credits,'NPC income is theirs, never the player’s free money');
  const r=current.relationships[0],v=readContactLife(r.autonomousLife,r.id,current.id,current.currentYear);
  assert.equal(v?.contactId,r.id);
});
test('minors, detained and deceased contacts do not receive adult work or family actions; estranged people cannot initiate mail',()=>{
  const s={...life(),relationships:[person('minor',10),{...person('prisoner',35),detained:true},{...person('dead',35),alive:false},
    {...person('estranged',30),sharedLife:{owner:life().id,moments:[],mail:{},estranged:true}}]};
  // Ensure the stored estrangement belongs to this life.
  s.relationships[3].sharedLife!.owner=s.id;
  const n=tickContactLives(s,next(s),c);
  assert.equal(n.relationships[0].autonomousLife?.income,0);
  assert.equal(n.relationships[0].married,undefined);
  assert.equal(n.relationships[1].autonomousLife?.lastIncome,0);
  assert.equal(n.relationships[2].autonomousLife,undefined);
  assert.equal(contactInvitations(n).some(v=>v.person.id==='estranged'),false);
});
test('a single local crisis changes job, household, business, friends and actionable My Life encounters',()=>{
  let s:Life={...life(),relationships:[{...person('pal',25),occupation:'Dock technician'},{...person('spouse',28,'Spouse'),married:true,occupation:'Clinic coordinator'}]};
  const solo=getJobsForEra(c,s.eraId).find(j=>getBusinessTierFromJobId(j.id)===1)!;
  const job=applyForJob(s,solo.id,c);
  assert.ok(job.success);s=job.state;
  const good=getAnnualEconomyBreakdown(s,c,true),goodSpouse=getSpouseHouseholdIncome(s,c),goodBusiness=getBusinessEmpireAnnualDividend(s,c);
  const bad={...s,galacticState:{...s.galacticState!,activeCrises:[crisis(s)]}};
  const quote=planetEconomy(bad,c,'coruscant');
  assert.ok(quote.pay<0&&quote.cost>0&&quote.business<0);
  const forecast=getAnnualEconomyBreakdown(bad,c,true);
  assert.ok(forecast.salary<good.salary);
  assert.ok(forecast.livingCost>good.livingCost);
  assert.ok(getSpouseHouseholdIncome(bad,c)<goodSpouse);
  assert.ok(getBusinessEmpireAnnualDividend(bad,c)<goodBusiness);
  assert.equal(getCompanyMarketAdjustment(bad,c,['coruscant']),quote.business);
  const n=tickContactLives(bad,next(bad),c);
  const incoming=contactInvitations(n).find(v=>v.invitation.kind==='crisis');
  assert.ok(incoming);
  assert.equal(incoming.invitation.kind,'crisis');
  assert.ok(contactInvitations(n).filter(v=>v.invitation.kind==='crisis').length<=1);
  assert.ok(n.relationships.find(r=>r.id==='pal')!.affinity<s.relationships[0].affinity);
  assert.ok(yearAgenda(n,c).some(m=>m.story?.id===incoming.invitation.id));
  const answered=replyToContact(n,incoming.invitation.id,'support');
  assert.equal(answered.credits,n.credits-150);
  assert.equal(answered.actionsRemaining,n.actionsRemaining);
  assert.equal(replyToContact(answered,incoming.invitation.id,'support'),answered);
  const locked={...n,age:17};
  assert.equal(replyToContact(locked,incoming.invitation.id,'support'),locked);
  const noFunds={...n,credits:10};
  assert.equal(replyToContact(noFunds,incoming.invitation.id,'support'),noFunds);
  const busy={...n,pendingEventId:'mandatory'};
  assert.equal(replyToContact(busy,incoming.invitation.id,'listen'),busy);
  const advanced=ageUpYear(bad,c,()=>.99);
  assert.equal(advanced.lastBudget?.expected,forecast.net);
  assert.ok(advanced.relationships.some(r=>r.autonomousLife?.lastYear===advanced.currentYear));
});
test('a border change can alter allegiance and displacement without moving the player',()=>{
  const s={...life(),relationships:Array.from({length:16},(_,i)=>person('mover-'+i,22))};
  let a=tickContactLives(s,next(s),c);
  const existing=a.relationships[0].autonomousLife!;
  a={...a,relationships:a.relationships.map(r=>({...r,personality:{...identityFor(r),values:['duty','community'],goal:'service',traits:{...identityFor(r).traits,ambition:80,loyalty:35}},autonomousLife:{...r.autonomousLife!,factionId:'independent_civilian',loyalty:40,savings:4000}}))};
  // Every contact is still on their own original planet. Fund their own lawful passage; a new ruler causes independent choices without taking the player’s savings.
  const flip={...next(a),galacticState:{...a.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'},activeCrises:[crisis(a)]}};
  const b=tickContactLives(a,flip,c);
  assert.equal(b.currentPlanetId,s.currentPlanetId);
  assert.ok(b.relationships.some(r=>r.autonomousLife!.factionId==='cis_separatists'&&r.autonomousLife!.history.some(h=>h.kind==='allegiance'&&h.text.includes('voluntarily chose'))));
  assert.ok(b.relationships.some(r=>r.currentPlanetId!=='coruscant'));
  assert.ok(b.relationships.some(r=>r.autonomousLife!.history.some(h=>h.kind==='allegiance'||h.kind==='move')));
  assert.notEqual(planetEconomy(flip,c,'coruscant').controller,existing.controller);
});
test('same local shock is not stacked; relief improves trade and scoring challenges keep previous rules',()=>{
  const s=life(),winds=opening(s,c);
  const baseline={...s,winds};
  const war={...baseline,galacticState:{...s.galacticState!,activeCrises:[crisis(s)]}};
  const p=planetEconomy(war,c,'coruscant');
  const doubled={...war,galacticState:{...war.galacticState!,activeCrises:[crisis(s),{...crisis(s),id:'duplicate-report'}]}};
  assert.equal(planetEconomy(doubled,c,'coruscant').business,p.business);
  const safe={...s,sandboxRules:{challenge:123},relationships:[person('peer',25)]};
  const after=next(safe);
  assert.equal(tickContactLives(safe,after,c),after);
  const marriedChild={...s,relationships:[{...person('adult-child',25,'Child'),isChild:true,married:true}]};
  assert.equal(getSpouseHouseholdIncome(marriedChild,c),0);
  assert.equal(isLivingSpouseRelationship(marriedChild.relationships[0]),false);
  assert.equal(isPartner(marriedChild.relationships[0]),false);
  assert.equal(evaluateRomanticFamilyPulseEvent(marriedChild,c,()=>0),null);
});
