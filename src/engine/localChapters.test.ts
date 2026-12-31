import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { ageUpYear,createCharacter,migrateCharacterState,travelToPlanet } from './engine';
import { getLocalChapterInvitation,resolveLocalChapterInvitation,getLocalChapterRecords,tickLocalChapters,LOCAL_CHAPTER_LIMIT } from './daily/localChapters';
import { settlementView,settlementBook,tickSettlements } from './settlements';
import { yearAgenda,yearMomentCategory,yearMomentDue } from './yearAgenda';
import type { CharacterState as Life, RelationshipRecord } from './types';

const c=buildCatalogForEra('clone_wars');
function life(planet='coruscant',age=35):Life{
 const s=createCharacter(c,{name:'Local life QA',eraId:'clone_wars',speciesId:'human',startingAge:age,homeworld:'Coruscant'},()=>.64);
 return {...s,livingGalaxy5:undefined,id:'local-qa',currentPlanetId:planet,age,credits:100000,actionsRemaining:5,relationships:[],
  pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingTurningPoint:null,activeSieges:[]};
}
function person(s:Life,id:string,role='Friend',age=35,planet=s.currentPlanetId,track:NonNullable<RelationshipRecord['autonomousLife']>['track']='technical'):RelationshipRecord{
 return {id,name:'Same Name',role,age,species:'Human',speciesId:'human',alive:true,currentPlanetId:planet,affinity:65,
  autonomousLife:{contactId:id,track,careerStep:1,yearsInRole:1,income:3000,lastIncome:3000,savings:300,factionId:s.factionId,loyalty:80,controller:s.factionId,lastYear:s.currentYear,children:0,history:[]}};
}
function projectFixture():Life{
 const initial=life(),s={...initial,relationships:[person(initial,'local'),person(initial,'remote','Friend',35,'naboo')]};
 const v=settlementView(s,c)!;
 return {...s,settlements:{...v.book,worlds:{[s.currentPlanetId]:{...v.record,project:{kind:'school',started:s.currentYear-1,progress:86,labor:1,funds:0}}}}};
}
test('ordinary local chapter is optional in actual Year Agenda, canonical accept/decline/reload are once-only and exact',()=>{
 const s=life('hoth'),i=getLocalChapterInvitation(s,c)!;
 assert.equal(i.theme,'observation');assert.equal(i.planetId,'hoth');assert.equal(i.apCost,1);assert.equal(i.cost,0);assert.equal(i.contactId,undefined);
 const before=JSON.stringify(s);
 const agenda=yearAgenda(s,c);const moment=agenda.find(m=>m.story?.id===i.id);assert.ok(moment);
 assert.equal(yearMomentDue(moment),false);assert.equal(yearMomentCategory(moment),'galaxy');
 assert.equal(JSON.stringify(s),before);
 const denied=resolveLocalChapterInvitation({...s,actionsRemaining:0},c,i.id,'accept');assert.ok(!denied.success);
 const declined=resolveLocalChapterInvitation({...s,credits:-500},c,i.id,'decline');assert.ok(declined.success);assert.equal(declined.state.credits,-500);assert.equal(declined.state.actionsRemaining,s.actionsRemaining);
 assert.equal(getLocalChapterRecords(declined.state)[0].status,'declined');assert.equal(getLocalChapterInvitation(declined.state,c),null);
 const result=resolveLocalChapterInvitation({...s,credits:-500},c,i.id,'accept');
 assert.ok(result.success);assert.equal(result.state.credits,-500);assert.equal(result.state.actionsRemaining,s.actionsRemaining-1);
 assert.equal(resolveLocalChapterInvitation(result.state,c,i.id,'accept').state,result.state);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(result.state)))!;
 assert.ok(restored);assert.equal(getLocalChapterRecords(restored)[0].status,'accepted');
 assert.equal(getLocalChapterInvitation(restored,c),null);
 assert.equal(getLocalChapterRecords({...restored,id:'other-life'}).length,0);
 const forged={...restored,localChapters:{owner:restored.id,records:[{...getLocalChapterRecords(restored)[0],planetId:'naboo'}]}};
 assert.equal(getLocalChapterRecords(migrateCharacterState(JSON.parse(JSON.stringify(forged)))!).length,0);
 const death=tickLocalChapters(restored,{...restored,alive:false,currentYear:restored.currentYear+1},c);
 assert.equal(getLocalChapterRecords(death)[0].status,'expired');
 assert.match(getLocalChapterRecords(death)[0].outcome??'',/ended with the life/);
 const end=ageUpYear(restored,c,()=>.96);assert.equal(end.currentYear,s.currentYear+1);
 const closed=getLocalChapterRecords(end).find(r=>r.id===i.id)!;assert.equal(closed.status,'completed');assert.equal(closed.closureYear,end.currentYear);
 assert.equal(end.chronicle.filter(entry=>entry.title.startsWith('Local chapter closed')).length,1);
});
test('actual settlement project trades volunteer time or money once, follows true project completion, not a fabricated opening',()=>{
 const s=projectFixture(),i=getLocalChapterInvitation(s,c)!;
 assert.equal(i.theme,'reading-room-repair');assert.equal(i.contactId,'local');assert.equal(i.projectKind,'school');
 assert.equal(i.choices.filter(o=>o.id!=='decline').length,2);
 const volunteer=resolveLocalChapterInvitation({...s,credits:-500},c,i.id,'accept');
 assert.ok(volunteer.success,volunteer.message);assert.equal(volunteer.state.credits,-500);assert.equal(volunteer.state.actionsRemaining,s.actionsRemaining-1);
 assert.equal(volunteer.state.settlements?.worlds.coruscant.project?.progress,99);
 assert.equal(volunteer.state.settlements?.worlds.coruscant.project?.labor,2);
 assert.equal(volunteer.state.relationships.find(r=>r.id==='remote')?.affinity,65);
 const fund=i.choices.find(o=>o.id==='fund')!;
 const paid=resolveLocalChapterInvitation(s,c,i.id,'fund');assert.ok(paid.success);assert.equal(paid.state.credits,s.credits-fund.cost);assert.equal(paid.state.actionsRemaining,s.actionsRemaining);
 assert.equal(resolveLocalChapterInvitation(paid.state,c,i.id,'accept').success,false);
 const later=tickSettlements(volunteer.state,{...volunteer.state,currentYear:s.currentYear+1,age:s.age+1,currentPlanetId:'naboo'},c);
 const closed=tickLocalChapters(volunteer.state,later,c),r=getLocalChapterRecords(closed)[0];
 assert.equal(r.status,'completed');assert.match(r.outcome??'',/actually opened/);assert.match(r.outcome??'',/remotely; no visit/);
 assert.equal(closed.settlements?.worlds.coruscant.improvements.school,1);
 assert.equal(tickLocalChapters(volunteer.state,closed,c),closed);
 const unfinished={...volunteer.state,currentYear:s.currentYear+1,age:s.age+1};
 assert.equal(getLocalChapterRecords(tickLocalChapters(volunteer.state,unfinished,c))[0].status,'accepted');
});
test('actual current planet, exact contact and year constrain choices; no forced invitation during siege/detention, unsupervised children or stale travel',()=>{
 const s=life(),i=getLocalChapterInvitation(s,c)!;
 const move=travelToPlanet(s,'naboo',c,()=>.9);assert.ok(move.success,move.message);
 assert.equal(resolveLocalChapterInvitation(move.state,c,i.id,'accept').success,false);
 assert.equal(resolveLocalChapterInvitation({...s,currentYear:s.currentYear+1},c,i.id,'accept').success,false);
 assert.equal(getLocalChapterInvitation({...s,currentPlanetId:'fake-world'},c),null);
 assert.equal(getLocalChapterInvitation({...s,alive:false},c),null);
 assert.equal(getLocalChapterInvitation({...s,pendingEventId:'blocking-event'},c),null);
 assert.equal(getLocalChapterInvitation({...s,activeSieges:[{id:'qa-siege',planetId:s.currentPlanetId,planetName:s.currentPlanetId,startedYear:s.currentYear,eraId:s.eraId,intensity:3,yearsActive:1,warfrontProgress:40,blockadeActive:true,attackerFactionId:'cis_separatists',defenderFactionId:'galactic_republic'}]},c),null);
 const child=life('coruscant',10);assert.equal(getLocalChapterInvitation(child,c),null);
 const supervised={...child,relationships:[person(child,'guardian','Guardian',35)]};assert.equal(getLocalChapterInvitation(supervised,c)?.contactId,'guardian');
 const remote={...child,relationships:[person(child,'guardian','Guardian',35,'naboo')]};assert.equal(getLocalChapterInvitation(remote,c),null);
 const late=ageUpYear(s,c,()=>.96);assert.equal(getLocalChapterRecords(late).find(r=>r.id===i.id)?.status,'expired');
 assert.ok(getLocalChapterRecords(late).length<=LOCAL_CHAPTER_LIMIT);
 assert.equal(settlementBook(late,c).owner,s.id);
});
test('Pasaana ancestral festival uses actual 42-year cadence; nonfestival years never imply scheduled ancestors gathering',()=>{
 for(const year of [-49,-7,35,77]){
  const s={...life('pasaana'),currentYear:year};
  const i=getLocalChapterInvitation(s,c)!;assert.equal(i.theme,'harvest-gathering');assert.match(i.text,/Ancestors/);
  const next=getLocalChapterInvitation({...s,currentYear:year+1},c)!;assert.doesNotMatch(next.text,/scheduled .*Ancestors/);
 }
});
