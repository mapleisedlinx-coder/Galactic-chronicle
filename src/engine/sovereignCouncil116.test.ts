import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,migrateCharacterState,applyForJob,checkJobEligibility,ageUpYear} from './engine';
import {buildReplayLaunchOptions} from './replay/setup';
import {sovereignCouncilView,resolveSovereignCouncil,sovereignCouncilApproval} from './sovereignCouncil';
import {historicalCouncilApprovalValid,readSovereignCouncil} from './sovereignCouncilModel';
import {sovereignOfficeExitQuote,leaveSovereignOffice,reconcileSovereignAppointment} from './sovereignScenario/exit';
import {governingAppointment,isGoverningRuler} from './governance/historicalAuthority';
import {getDynasticSuccessionLaws,enactDynasticSuccessionLaw} from './governance/succession';
import {identityFor,bondFor,rememberPersonalBoundary} from './people/personality';
import {forkLife,present} from './butterfly';
import {continueAsChild} from './dynastySuccession';
import {getSuccessionReadinessPreview} from './dynasty/estate';
import {getSovereignTreasuryView,executeSovereignTreasuryAction,sovereignRestitutionDue} from './sovereignScenario/treasury';
import {createHeirFromDynastyVault,getDynastyInheritancePreview} from './expansion/dynastyVault';
import {meetLocalNeighbor} from './daily/household';
import {acknowledgeCareerCeremony,withPreviouslyHeldJob} from '../testing/careerProofFixture';
import type {CharacterState as Life,GameCatalog,RelationshipRecord as Person} from './types';
const emp=buildCatalogForEra('reign_of_empire'),nr=buildCatalogForEra('new_republic');
function launch(c=emp,id:'sovereign_emperor'|'sovereign_chancellor'='sovereign_emperor'):Life{const o=buildReplayLaunchOptions(id,481210,'standard','Council witness',{situation:'established'})!;return createCharacter(c,o,makeSeededRng(481210));}
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const act=(s:Life,c:GameCatalog,id:string)=>{const q=sovereignCouncilView(s,c)?.choices.find(x=>x.id===id);assert.ok(q,id);assert.ok(!q.reason,q.reason);const r=resolveSovereignCouncil(s,c,q.ticket,id);assert.ok(r.success,r.message);return r.state;};
const replacePerson=(s:Life,id:string,f:(r:Person)=>Person):Life=>({...s,relationships:s.relationships.map(r=>r.id===id?f(r):r)});
const clean=(s:Life):Life=>({...s,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingProceduralEvent:null});
test('11.6 both lawful direct offices have actual two authored independent seats, optional truthful proposal and personal choices, no public/private transfer',()=>{
 for(const [c,id] of [[emp,'sovereign_emperor'],[nr,'sovereign_chancellor']] as const){
  const s=launch(c,id),v=sovereignCouncilView(s,c)!;assert.ok(v);assert.ok(v.seats.every(x=>x.available&&x.record?.source==='authored'&&x.person&&x.proposal));assert.equal(new Set(v.seats.map(x=>x.record?.identityKey)).size,2);
  const proof=sovereignCouncilApproval(s,c)!;assert.ok(proof);assert.ok(historicalCouncilApprovalValid(s,proof,s.currentYear));
  const heard=act(s,c,'hear');assert.equal(heard.actionsRemaining,s.actionsRemaining-1);assert.equal(heard.credits,s.credits);assert.deepEqual(heard.sovereignTreasury,s.sovereignTreasury);assert.deepEqual(heard.factionRep,s.factionRep);assert.equal(sovereignCouncilView(heard,c)?.lastReview?.action,'hear');
  const old=v.choices.find(q=>q.id==='hear')!;assert.equal(resolveSovereignCouncil(heard,c,old.ticket,old.id).state,heard);assert.equal(sovereignCouncilView(reload(heard),c)?.lastReview?.actorIds.length,2);
  const talked=act(heard,c,'talk:advisor');assert.equal(talked.credits,s.credits);assert.equal(talked.actionsRemaining,s.actionsRemaining-2);assert.equal(sovereignCouncilView(talked,c)?.lastReview?.action,'talk');
  const advisor=v.seats[0].record!,no=replacePerson(s,advisor.id,p=>({...p,alive:false,deceasedYear:s.currentYear}));assert.equal(sovereignCouncilApproval(no,c),undefined);assert.ok(historicalCouncilApprovalValid(no,proof,s.currentYear));assert.equal(sovereignCouncilView(no,c)?.seats[0].available,false);
  for(const invalid of [replacePerson(s,advisor.id,p=>({...p,currentPlanetId:'naboo'})),replacePerson(s,advisor.id,p=>({...p,detained:true})),{...s,relationships:[...s.relationships,{...v.seats[0].person!,id:'duplicate',personality:identityFor(v.seats[0].person!)}]}])assert.equal(sovereignCouncilApproval(invalid,c),undefined);
  const fork=forkLife(s,'slot_1',present(s),'Other council',{history:'adaptive'},'other-council')!;assert.ok(fork);assert.equal(resolveSovereignCouncil(fork,c,old.ticket,old.id).state,fork);assert.ok(sovereignCouncilApproval(fork,c));
 }
});
test('11.6 actual existing local contact may replace unavailable adviser without fabricated actor or altered personal allegiance; old approval remains historical',()=>{
 const raw=launch(),openingProof=sovereignCouncilApproval(raw,emp)!;const met=meetLocalNeighbor(raw,emp,()=>.45);assert.ok(met.success,met.message);
 const person=met.state.relationships.at(-1)!;assert.ok(person.id.startsWith('neighbor_'));
 // Controlled contact career history fixture: this is an actual met identity,
 // not a manufactured council member. The source is independent civic work.
 const experienced=replacePerson(met.state,person.id,p=>({...p,occupation:'District administrator',affinity:70,autonomousLife:{contactId:p.id,track:'civic',careerStep:2,yearsInRole:3,income:2500,lastIncome:2500,savings:3000,factionId:'independent_civilian',loyalty:65,controller:'galactic_empire',lastYear:raw.currentYear,children:0,history:[{year:raw.currentYear-3,kind:'career',text:'Began civic work'}]}}));
 const advisor=sovereignCouncilView(experienced,emp)!.seats[0].record!;const vacant=replacePerson(experienced,advisor.id,p=>({...p,alive:false,deceasedYear:raw.currentYear}));
 const id='appoint:advisor:'+person.id,v=sovereignCouncilView(vacant,emp)!;assert.ok(v.choices.some(x=>x.id===id&&!x.reason));
 const q=v.choices.find(x=>x.id===id)!;const refused=replacePerson(vacant,person.id,p=>({...p,personalBond:{...bondFor(vacant,p),trust:20,grievance:70}}));assert.equal(resolveSovereignCouncil(refused,emp,q.ticket,id).state,refused);
 const replaced=act(vacant,emp,id);assert.equal(replaced.credits,vacant.credits);assert.equal(replaced.actionsRemaining,vacant.actionsRemaining-1);assert.equal(replaced.relationships.length,vacant.relationships.length);assert.equal(replaced.relationships.find(r=>r.id===person.id)?.autonomousLife?.factionId,'independent_civilian');
 const current=sovereignCouncilApproval(replaced,emp)!;assert.equal(current.members[0].id,person.id);assert.ok(historicalCouncilApprovalValid(replaced,openingProof,raw.currentYear));assert.ok(historicalCouncilApprovalValid(reload(replaced),current,raw.currentYear));assert.equal(resolveSovereignCouncil(replaced,emp,q.ticket,id).state,replaced);
 const released=act(replaced,emp,'release:advisor');assert.equal(sovereignCouncilApproval(released,emp),undefined);assert.ok(historicalCouncilApprovalValid(released,current,raw.currentYear));assert.equal(released.relationships.length,replaced.relationships.length);
 const oldRaw={...raw,sovereignCouncil:undefined};assert.ok(sovereignCouncilApproval(oldRaw,emp));const bad=reload({...raw,sovereignCouncil:{...raw.sovereignCouncil!,owner:'foreign'}});assert.ok(bad);assert.equal(sovereignCouncilApproval(bad,emp),undefined);
});
test('11.6 actual earned ruler holds verified seat, may voluntarily leave, personal life/private wealth retain, no active power after actual office closure',()=>{
 const j=emp.jobs.find(j=>j.id==='re_imp_pol_grand_vizier_t20')!;assert.ok(j);
 const base=createCharacter(emp,{name:'Organic witness',eraId:'reign_of_empire',speciesId:'human',startingAge:30,startingYear:-14,homeworld:'Coruscant',factionId:'galactic_empire',sandboxRules:{difficulty:'standard',instability:0}},()=>.5);
 const qualified=withPreviouslyHeldJob({...base,age:50,credits:500000,stats:{health:95,morale:95,intellect:100,combat:100,charisma:100},factionRep:{...base.factionRep,galactic_empire:100},completedEducationIds:j.requirements.education?[j.requirements.education]:[]},j);
 assert.ok(checkJobEligibility(qualified,j,emp).eligible);const hired=applyForJob(qualified,j.id,emp);assert.ok(hired.success,hired.message);const s=clean(acknowledgeCareerCeremony(hired.state,emp));assert.ok(governingAppointment(s,emp));assert.ok(isGoverningRuler(s,emp));
 const v=sovereignCouncilView(s,emp)!;assert.ok(v);assert.ok(v.seats.every(x=>!x.record));assert.equal(sovereignCouncilApproval(s,emp),undefined);
 const met=meetLocalNeighbor(s,emp,()=>.45);assert.ok(met.success,met.message);const p=met.state.relationships.at(-1)!;
 const experienced=replacePerson(met.state,p.id,r=>({...r,occupation:'Trade cooperative director',affinity:70,autonomousLife:{contactId:r.id,track:'trade',careerStep:4,yearsInRole:3,income:4000,lastIncome:4000,savings:3000,factionId:'independent_civilian',loyalty:65,controller:'galactic_empire',lastYear:s.currentYear,children:0,history:[{year:s.currentYear-3,kind:'career',text:'Opened documented trade career'}]}}));
 const staffed=act(experienced,emp,'appoint:comptroller:'+p.id);assert.equal(sovereignCouncilView(staffed,emp)?.seats[1].record?.id,p.id);assert.equal(staffed.credits,experienced.credits);assert.equal(staffed.relationships.find(r=>r.id===p.id)?.autonomousLife?.factionId,'independent_civilian');
 const q=sovereignOfficeExitQuote(staffed,emp)!;assert.ok(q&&q.source==='earned'&&!q.reason);const blocked={...staffed,pendingEventId:'mandatory'};assert.equal(leaveSovereignOffice(blocked,emp,q.ticket).state,blocked);
 const left=leaveSovereignOffice(staffed,emp,q.ticket);assert.ok(left.success,left.message);assert.equal(left.state.currentJobId,null);assert.equal(left.state.credits,staffed.credits);assert.deepEqual(left.state.relationships,staffed.relationships);assert.equal(sovereignCouncilView(left.state,emp),undefined);assert.equal(governingAppointment(left.state,emp),undefined);assert.equal(leaveSovereignOffice(left.state,emp,q.ticket).state,left.state);
 const older={...staffed,age:70};const retirement=sovereignOfficeExitQuote(older,emp)!;assert.ok(retirement.retireEligible,retirement.retireReason);const retired=leaveSovereignOffice(older,emp,retirement.ticket,'retire');assert.ok(retired.success,retired.message);assert.equal(retired.state.currentJobId,null);assert.ok(retired.state.retirement);assert.equal(retired.state.credits,older.credits+retirement.retirementBonus);assert.equal(sovereignCouncilView(retired.state,emp),undefined);
});
test('11.6 scenario actual departure and removal close council yet preserve historical proof, private balance, and lawful family inheritance without public treasury or inherited rank',()=>{
 const s=launch(),proof=sovereignCouncilApproval(s,emp)!;const q=sovereignOfficeExitQuote(s,emp)!;const left=leaveSovereignOffice(s,emp,q.ticket);assert.ok(left.success);assert.equal(left.state.credits,s.credits);assert.deepEqual(left.state.sovereignTreasury,s.sovereignTreasury);assert.equal(sovereignCouncilView(left.state,emp),undefined);assert.ok(historicalCouncilApprovalValid(reload(left.state),proof,s.currentYear));
 const removed=reconcileSovereignAppointment({...s,politicalCorruption:80,sovereignAgenda:{...s.sovereignAgenda!,stabilityScore:30}},emp);assert.equal(removed.currentJobId,null);assert.ok(historicalCouncilApprovalValid(removed,proof,s.currentYear));assert.ok(readSovereignCouncil(removed)?.episodes[0].members.every(m=>m.endedYear!==undefined));
 const child:Person={id:'heir',name:'Actual child',role:'Child',isChild:true,age:15,species:'Human',speciesId:'human',alive:true,affinity:80,birthPlanetId:'coruscant',currentPlanetId:'coruscant',currentHomeworld:'Coruscant'};
 const parent={...s,alive:false,credits:3000,highestRankTier:20,heirAppointedTier:12,relationships:[...s.relationships,child]};
 const childResult=continueAsChild(parent,child.id,emp,()=>.5);assert.ok(childResult.success,childResult.message);
 for(const heir of [childResult.state,createHeirFromDynastyVault(parent,emp,'Vault child')]){assert.equal(heir.highestRankTier,1);assert.equal(heir.currentJobId,null);assert.equal(heir.sovereignScenario,undefined);assert.equal(heir.sovereignTreasury,undefined);assert.equal(heir.sovereignCouncil,undefined);assert.equal(governingAppointment(heir,emp),undefined);assert.ok(heir.credits<=parent.credits);}
 const rich={...s,credits:100000};const law=getDynasticSuccessionLaws(rich,emp).find(q=>q.id==='syndicate_bloodline_pact')!;assert.ok(law.unlocked,law.lockReason??'');assert.equal(law.guaranteedHeirTier,1);
 const ratified=enactDynasticSuccessionLaw(rich,law.id,emp);assert.ok(ratified.success,ratified.message);assert.equal(ratified.state.credits,rich.credits-law.costCredits);assert.equal(ratified.state.actionsRemaining,rich.actionsRemaining-1);assert.equal(ratified.state.heirAppointedTier,1);assert.deepEqual(ratified.state.stats,rich.stats);assert.deepEqual(ratified.state.sovereignTreasury,rich.sovereignTreasury);assert.equal(getDynastyInheritancePreview(ratified.state,emp).inheritedCredits<=ratified.state.credits,true);
});

test('11.6 duplicate stable identity and contact boundary deny actual public approval; archived restitution is reserved exactly once for both heirs',()=>{
 const s=launch(),proof=sovereignCouncilApproval(s,emp)!;const [a,b]=s.sovereignScenario!.councilIds.map(id=>s.relationships.find(p=>p.id===id)!);
 for(const p of [{...b,personality:identityFor(a)},rememberPersonalBoundary(s,b,'contact','Please respect my personal space')]){
  const altered=replacePerson(s,b.id,()=>p);assert.equal(sovereignCouncilApproval(altered,emp),undefined);assert.equal(getSovereignTreasuryView(altered,emp)!.actions.find(q=>q.id==='approve-compensation')!.eligible,false);
 }
 const q=getSovereignTreasuryView(s,emp)!.actions.find(q=>q.id==='divert')!;const diverted=executeSovereignTreasuryAction(s,emp,q);assert.ok(diverted.success,diverted.message);assert.equal(q.privateDelta,2000);
 const departure=leaveSovereignOffice(diverted.state,emp,sovereignOfficeExitQuote(diverted.state,emp)!.ticket);assert.ok(departure.success);
 const restored=reload(departure.state),fork=forkLife(restored,'slot_1',present(restored),'Archived liability',{history:'adaptive'},'archived-liability')!;
 for(const life of [departure.state,restored,fork]){assert.equal(sovereignRestitutionDue(life),q.privateDelta);assert.ok(historicalCouncilApprovalValid(life,proof,s.currentYear));assert.equal(getSovereignTreasuryView(life,emp)!.active,false);}
 const child:Person={id:'estate-heir',name:'Actual child',role:'Child',isChild:true,age:15,species:'Human',speciesId:'human',alive:true,affinity:80,birthPlanetId:'coruscant',currentPlanetId:'coruscant',currentHomeworld:'Coruscant'};
 function check(life:Life,due:number){
  const parent={...life,alive:false,relationships:[...life.relationships,child]};const net=Math.max(0,parent.credits-due);
  const preview=getSuccessionReadinessPreview(parent,emp);assert.equal(preview.grossCredits,Math.max(0,parent.credits));assert.equal(preview.publicRestitution,due);assert.equal(preview.totalDebt,due);assert.equal(preview.netEstate,net);
  const actual=continueAsChild(parent,child.id,emp,()=>.5);assert.ok(actual.success,actual.message);assert.equal(actual.inheritedCredits,net);assert.equal(actual.state.handoffReceipt?.inheritance.debt,due);assert.equal(reload(actual.state).handoffReceipt?.inheritance.debt,due);
  const v=getDynastyInheritancePreview(parent,emp),heir=createHeirFromDynastyVault(parent,emp,'Vault child');assert.equal(v.publicRestitution,due);assert.equal(v.inheritedCredits,Math.round(net*v.inheritedCreditPct/100));assert.equal(heir.credits,v.inheritedCredits);
  for(const h of [actual.state,heir]){assert.equal(h.sovereignTreasury,undefined);assert.equal(h.sovereignCouncil,undefined);assert.equal(h.currentJobId,null);assert.equal(h.highestRankTier,1);assert.equal(sovereignRestitutionDue(h),0);}
 }
 check(restored,2000);check(fork,2000);check({...restored,credits:500},2000);
 const pay=getSovereignTreasuryView(restored,emp)!.actions.find(q=>q.id==='restitute')!;const paid=executeSovereignTreasuryAction(restored,emp,pay);assert.ok(paid.success,paid.message);assert.equal(paid.state.credits,restored.credits-2000);assert.equal(sovereignRestitutionDue(paid.state),0);check(reload(paid.state),0);
});

test('11.6 actual later earned office preserves and repays the exact prior scenario account without using its successor reserve',()=>{
 const original=launch(),div=getSovereignTreasuryView(original,emp)!.actions.find(q=>q.id==='divert')!;
 const taken=executeSovereignTreasuryAction(original,emp,div);assert.ok(taken.success,taken.message);
 const former=leaveSovereignOffice(taken.state,emp,sovereignOfficeExitQuote(taken.state,emp)!.ticket);assert.ok(former.success);
 const preHireQuote=getSovereignTreasuryView(former.state,emp)!.actions.find(q=>q.id==='restitute')!;assert.ok(preHireQuote.eligible);
 // Controlled earlier earned qualification, separate from the actual scenario
 // commission; the later catalog appointment itself uses the real hire path.
 const j=emp.jobs.find(j=>j.id==='re_imp_pol_grand_vizier_t20')!;
 const qualified=withPreviouslyHeldJob({...former.state,credits:500000,stats:{health:95,morale:95,intellect:100,combat:100,charisma:100},factionRep:{...former.state.factionRep,galactic_empire:100},completedEducationIds:j.requirements.education?[j.requirements.education]:[]},j);
 const hired=applyForJob(qualified,j.id,emp);assert.ok(hired.success,hired.message);const ruler=acknowledgeCareerCeremony(hired.state,emp);assert.equal(governingAppointment(ruler,emp)?.source,'earned');
 const initial=getSovereignTreasuryView(ruler,emp)!;assert.equal(initial.archivedRestitutionDue,div.privateDelta);assert.equal(initial.restitutionDue,div.privateDelta);assert.ok(initial.actions.find(q=>q.id==='restitute')?.eligible);
 assert.equal(executeSovereignTreasuryAction(ruler,emp,preHireQuote).state,ruler);
 const settled=ageUpYear(ruler,emp,()=>.97);assert.equal(settled.sovereignTreasury?.source,'earned');assert.equal(settled.sovereignTreasury?.prior?.length,1);
 const loaded=reload(settled);assert.ok(loaded,'A later real office and prior scenario history must reload');
 const fork=forkLife(loaded,'slot_1',present(loaded),'Later public office',{history:'adaptive'},'later-public-office')!;assert.ok(fork);
 const quote=getSovereignTreasuryView(loaded,emp)!.actions.find(q=>q.id==='restitute')!;assert.ok(quote.eligible,quote.reason);assert.equal(quote.privateDelta,-div.privateDelta);
 for(const bad of [{...loaded,alive:false},{...loaded,credits:0},{...loaded,pendingEventId:'mandatory'},fork])assert.equal(executeSovereignTreasuryAction(bad,emp,quote).state,bad);
 const head=loaded.sovereignTreasury!,old=head.prior![0];
 const paid=executeSovereignTreasuryAction(loaded,emp,quote);assert.ok(paid.success,paid.message);assert.equal(paid.state.credits,loaded.credits-div.privateDelta);assert.deepEqual(paid.state.sovereignTreasury!.balance,head.balance);assert.deepEqual(paid.state.sovereignTreasury!.history,head.history);assert.equal(paid.state.sovereignTreasury!.prior![0].balance.cash,old.balance.cash+div.privateDelta);assert.equal(sovereignRestitutionDue(paid.state),0);assert.equal(executeSovereignTreasuryAction(paid.state,emp,quote).state,paid.state);assert.equal(getSovereignTreasuryView(reload(paid.state),emp)?.lastArchivedRestitution?.receipt.privateDelta,-div.privateDelta);
 const secondExit=leaveSovereignOffice(loaded,emp,sovereignOfficeExitQuote(loaded,emp)!.ticket);assert.ok(secondExit.success,secondExit.message);assert.equal(secondExit.state.currentJobId,null);const afterExit=getSovereignTreasuryView(secondExit.state,emp)!;assert.equal(afterExit.active,false);assert.equal(afterExit.archivedRestitutionDue,div.privateDelta);const due=afterExit.actions.find(q=>q.id==='restitute')!;assert.ok(due.eligible);const final=executeSovereignTreasuryAction(secondExit.state,emp,due);assert.ok(final.success,final.message);assert.equal(sovereignRestitutionDue(final.state),0);
});

test('11.6.1 diversion requires a current roster and spares a released adviser',()=>{
 const s=launch(),id=s.sovereignScenario!.councilIds[0];
 const quote=(x:Life)=>getSovereignTreasuryView(x,emp)!.actions.find(a=>a.id==='divert')!;
 const vacant=act(s,emp,'release:advisor');
 assert.equal(executeSovereignTreasuryAction(vacant,emp,quote(s)).state,vacant);
 const result=executeSovereignTreasuryAction(vacant,emp,quote(vacant));
 assert.ok(result.success,result.message);
 const loyalty=(x:Life,key:string)=>x.relationships.find(p=>p.id===key)!.autonomousLife!.loyalty;
 assert.equal(loyalty(result.state,id),loyalty(s,id));
 const remaining=s.sovereignScenario!.councilIds[1];
 assert.ok(loyalty(result.state,remaining)<loyalty(s,remaining));
});
