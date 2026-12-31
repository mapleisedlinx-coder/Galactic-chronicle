import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,ageUpYear,migrateCharacterState,applyForJob,adoptFoundling} from './engine';
import {activeFormative,resolveFormative,formativeRecords,formativeSummary,formativeStage,formativeStories,tickFormative} from './people/formative';
import {formativeThemes,readChildInterest} from './people/formativeModel';
import {identityFor,bondFor} from './people/personality';
import {forkLife,present} from './butterfly';
import {getAvailableCapersForState,YOUTH_CAPERS,resolveYouthCaperChoice,joinYouthClub,resolveYouthDrillOutcome,getYearlyYouthDrill,graduateYouthToAdulthood,selectYouthFirstKeepsake} from './youthEngine';
import {fastForwardToYouthMilestone} from './youthFastTrack';
import {getJobMinimumAge} from './ageAndRoleGates';
import type {CharacterState as Life,RelationshipRecord as Person} from './types';
const c=buildCatalogForEra('clone_wars');
function base(age=6,id='formation'):Life{
 const s=createCharacter(c,{name:'Formation QA',eraId:'clone_wars',speciesId:'human',startingAge:age,homeworld:'Coruscant',factionId:'independent_civilian'},()=>.6);
 return {...s,id,age,credits:-500,actionsRemaining:4,annualApLedger:undefined,prison:null,pendingEventId:null,pendingTransitionId:null,pendingTurningPoint:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,activeSieges:[],relationships:[],currentPlanetId:'coruscant'};
}
const person=(s:Life,id='guardian',role='Guardian',age=40,planet=s.currentPlanetId):Person=>{
 const r:Person={id,name:'Same Name',role,age,alive:true,species:'Human',speciesId:'human',affinity:60,currentPlanetId:planet};
 return {...r,personality:identityFor(r),personalBond:{...bondFor(s,r),trust:60}};
};
const next=(s:Life)=>({...s,age:s.age+1,currentYear:s.currentYear+1,actionsRemaining:4,annualApLedger:undefined,relationships:s.relationships.map(r=>({...r,age:(r.age??0)+1}))});
const step=(s:Life)=>tickFormative(s,next(s),c);
function withJob(s:Life):Life{
 const initial={...s,credits:1000,stats:{...s.stats,intellect:70,charisma:70,combat:70}};
 for(const j of c.jobs.filter(j=>j.rankTier===1&&j.faction===s.factionId&&getJobMinimumAge(j)<=s.age)){
  const r=applyForJob(initial,j.id,c);if(r.success)return {...r.state,credits:s.credits,actionsRemaining:4,annualApLedger:undefined,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null};
 }
 throw Error('No lawful first job');
}
function fixture(theme:typeof formativeThemes[number],i:number):Life{
 const age=['safe-routine','caregiver-play','first-curiosity'].includes(theme)?3:['home-learning','school-project','peer-kindness'].includes(theme)?8:['peer-boundary','supervised-craft','interest-discovery'].includes(theme)?13:16;
 let s=base(age,'formed-'+i);
 let role='Guardian',personAge=40,planet='coruscant';
 if(theme==='school-project'){role='School mentor';}
 if(theme==='peer-kindness'||theme==='peer-boundary'){role='Friend';personAge=age;}
 if(theme==='distance-letter'){role='School friend';personAge=17;planet='naboo';}
 if(theme==='first-work-balance'){s=withJob(s);role='Coworker';personAge=18;}
 return {...s,relationships:[person(s,'actor-'+i,role,personAge,planet)]};
}
function find(theme:typeof formativeThemes[number]){
 for(let i=0;i<90;i++){const s=fixture(theme,i);if(activeFormative(s,c)?.record.theme===theme)return s;}
 throw Error('Unreachable stage '+theme);
}
test('every original stage pattern is actually offered and settles the displayed exact AP, with no cash/credential/job award',()=>{
 for(const theme of formativeThemes){
  const s=find(theme),a=activeFormative(s,c)!;
  assert.equal(a.record.theme,theme);assert.equal(a.record.stage,formativeStage(s)!.id);assert.equal(a.record.actorId,a.actor.id);
  assert.equal(formativeStories(s,c).length,1);
  const source=JSON.stringify(s),cost=a.choices[0].ap;
  const after=resolveFormative(s,c,a.id,'engage');
  assert.notEqual(after,s);assert.equal(after.actionsRemaining,s.actionsRemaining-cost);assert.equal(after.credits,s.credits);
  assert.equal(after.currentJobId,s.currentJobId);assert.deepEqual(after.completedEducationIds,s.completedEducationIds);
  assert.equal(after.relationships[0].role,s.relationships[0].role);
  assert.equal(JSON.stringify(s),source);assert.equal(formativeRecords(after)[0].status,'completed');
  assert.equal(resolveFormative(after,c,a.id,'engage'),after);
  const declined=resolveFormative(s,c,a.id,'decline');assert.equal(declined.credits,s.credits);assert.equal(declined.actionsRemaining,s.actionsRemaining);assert.equal(declined.relationships[0],s.relationships[0]);
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(after)))!;assert.ok(restored);assert.equal(formativeRecords(restored)[0].actorId,a.actor.id);
 }
});
test('actual guardian, actor identity, age, busy crisis, wrong route, stale location, AP and equal-name actor isolation',()=>{
 const s=find('safe-routine'),a=activeFormative(s,c)!;assert.equal(a.choices[0].ap,0);
 for(const invalid of [{...s,relationships:[]},{...s,relationships:[{...a.actor,alive:false}]},{...s,relationships:[{...a.actor,detained:true}]},{...s,relationships:[{...a.actor,currentPlanetId:'naboo'}]},{...s,pendingEventId:'blocked'}, {...s,age:6}]){
  assert.equal(resolveFormative(invalid,c,a.id,'engage'),invalid);
 }
 const teen=find('supervised-craft'),t=activeFormative(teen,c)!;
 assert.equal(resolveFormative({...teen,actionsRemaining:0},c,t.id,'engage').formative,undefined);
 const double={...teen,relationships:[t.actor,{...person(teen,'different-id','Guardian',40),personality:identityFor(t.actor)}]};
 assert.equal(resolveFormative(double,c,t.id,'engage'),double);
 const f=forkLife(teen,'slot_1',present(teen),'Alternative childhood',{history:'adaptive'},'new-route')!;
 const offered=activeFormative(f,c)!;assert.notEqual(offered.id,t.id);assert.equal(resolveFormative(f,c,t.id,'engage'),f);
 assert.notEqual(resolveFormative(f,c,offered.id,'engage'),f);
 const noReplay=step(teen);assert.ok(formativeRecords(noReplay).some(r=>r.id===t.record.id&&r.status==='ignored'));
});
test('adult recall cites original source, once only, no false in-person meetings or lost actor; quiet years remain optional',()=>{
 const s=find('home-learning'),a=activeFormative(s,c)!,accepted=resolveFormative(s,c,a.id,'engage');
 const source=formativeRecords(accepted)[0];let adult={...accepted,age:18,currentYear:accepted.currentYear+(18-accepted.age),relationships:[{...accepted.relationships[0],age:50,currentPlanetId:'naboo'}]};
 const i=activeFormative(adult,c)!;assert.equal(i.phase,'recall');assert.match(i.text,/By correspondence/);assert.match(i.text,new RegExp(a.actor.name));
 const n=resolveFormative(adult,c,i.id,'reflect');assert.equal(formativeRecords(n)[0].recall?.status,'responded');assert.equal(n.credits,adult.credits);assert.equal(resolveFormative(n,c,i.id,'reflect'),n);
 const dead={...adult,relationships:[{...adult.relationships[0],alive:false}]};assert.equal(activeFormative(dead,c),undefined);const expired=step(dead);assert.equal(formativeRecords(expired)[0].recall?.status,'archived');
 assert.equal(formativeSummary(accepted).values[0].value,source.value);
 const skipped=step(adult);assert.equal(formativeRecords(skipped)[0].recall?.status,'archived');
 const quiet=base(0);assert.equal(activeFormative(quiet,c),undefined);const years=ageUpYear(quiet,c,()=>.99);assert.equal(years.age,1);
});
test('actual adopted child develops an own identity-bound preference; keeps parental mentoring separate; imported malformed interest rejected',()=>{
 let s=base(35);s={...s,credits:100000,relationships:[]};
 const adoption=adoptFoundling(s,c,undefined,()=>.42);assert.ok(adoption.success);const child=adoption.state.relationships.find(r=>r.isChild)!;assert.ok(child);
 let n=adoption.state;for(let i=0;i<7;i++){n=step(n);}
 const grown=n.relationships.find(r=>r.id===child.id)!;assert.ok(grown.ownYouthInterest);assert.equal(grown.ownYouthInterest.contactId,child.id);assert.equal(grown.lifePathFocus,child.lifePathFocus);
 assert.ok(readChildInterest(grown.ownYouthInterest,grown,n.currentYear));
 assert.equal(readChildInterest({...grown.ownYouthInterest!,contactId:'forged'},grown,n.currentYear),undefined);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;assert.equal(restored.relationships.find(r=>r.id===child.id)!.ownYouthInterest?.focus,grown.ownYouthInterest.focus);
});
test('youth exploit gates reject hidden caper, wrong rotating drill, same-year club swaps and pending decisions; first work never auto-marries a childhood crush',()=>{
 const baseYouth=base(12),available=getAvailableCapersForState(baseYouth);
 assert.ok(available.length>0);const good=available[0];
 const hidden=YOUTH_CAPERS.find(x=>x.minAge<=baseYouth.age&&x.maxAge>=baseYouth.age&&!available.some(v=>v.id===x.id));assert.ok(hidden);assert.equal(resolveYouthCaperChoice(baseYouth,hidden.id,hidden.choices[0].id).state,baseYouth);
 const invalid={...baseYouth,pendingEventId:'blocked'};
 assert.equal(resolveYouthCaperChoice(invalid,good.id,good.choices[0].id).state,invalid);
 assert.equal(resolveYouthDrillOutcome(invalid,getYearlyYouthDrill(12).id,'gold').state,invalid);
 assert.equal(joinYouthClub(invalid,'junkyard_builders').state,invalid);
 assert.equal(selectYouthFirstKeepsake(invalid,'mini_starfighter').state,invalid);
 assert.equal(resolveYouthDrillOutcome(baseYouth,'datapad_slicing','gold').state,baseYouth);
 const club=joinYouthClub(baseYouth,'junkyard_builders');assert.ok(club.success);assert.equal(joinYouthClub(club.state,'junkyard_builders').state,club.state);
 const alternate=joinYouthClub(club.state,'holo_debate_troupe');assert.equal(alternate.state,club.state);
 const teen=base(16),crush=person(teen,'old-crush','First Crush',16),dead=person(teen,'dead','Childhood Best Friend',17);
 const graduate=graduateYouthToAdulthood({...teen,relationships:[crush,{...dead,alive:false}]},16);
 assert.equal(graduate.state.relationships[0].role,'First Crush');assert.equal(graduate.state.relationships[1].role,'Childhood Best Friend');
 assert.equal(graduate.state.npcMemoryLedger!.filter(m=>m.contactId===dead.id).length,0);
 assert.equal(graduate.state.npcMemoryLedger!.find(m=>m.contactId===crush.id)?.originAge,16);
 const busy={...base(5),pendingTurningPoint:{id:'pending'} as never};
 const ff=fastForwardToYouthMilestone(busy,c,12,()=>.99);assert.equal(ff.yearsAdvanced,0);assert.equal(ff.state,busy);
});

test('malformed youthJourney import cannot manufacture a credential, club or future drill reward; valid legacy stage history survives',()=>{
 const s=base(12);
 const legitimate=joinYouthClub(s,'junkyard_builders').state;
 const original=resolveYouthDrillOutcome(legitimate,getYearlyYouthDrill(12).id,'gold').state;
 const real=migrateCharacterState(JSON.parse(JSON.stringify(original)))!;
 assert.equal(real.youthJourney?.clubId,'junkyard_builders');assert.equal(real.youthJourney?.drillWins,1);assert.equal(real.youthJourney?.drillYearTier,'gold');
 assert.equal(resolveYouthDrillOutcome(real,getYearlyYouthDrill(12).id,'gold').state,real);
 const forged={...original,youthJourney:{...original.youthJourney!,firstKeepsakeId:'phantom',clubId:'fake',clubJoinedYear:s.currentYear+1,
  completedCaperIds:['fake-caper','fake-caper'],caperPlayedAge:999,drillPlayedAge:999,drillWins:999999,drillBestTier:'gold',lastDrillGameId:'forged',
  riteCompletedId:'kyber_gathering',riteBadgeTitle:'Fake qualification'}};
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(forged)))!;
 assert.equal(restored.credits,s.credits+(original.credits-s.credits));
 assert.equal(restored.youthJourney?.clubId,null);assert.equal(restored.youthJourney?.firstKeepsakeId,null);
 assert.equal(restored.youthJourney?.drillWins,0);assert.equal(restored.youthJourney?.drillBestTier,'none');
 assert.equal(restored.youthJourney?.riteCompletedId,null);assert.deepEqual(restored.youthJourney?.completedCaperIds,[]);
 const adult={...restored,age:35};assert.equal(graduateYouthToAdulthood(adult,16).state,adult);
});
