import fs from 'node:fs';
import {buildCatalogForEra} from '../../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,getPromotionOptions,takeLoan,repayLoan,migrateCharacterState} from '../../src/engine/engine.ts';
import {getLoanOffersForCharacter} from '../../src/engine/creditSinks.ts';
import {getBankruptcyQuote,fileGalacticBankruptcy} from '../../src/engine/personal/finances.ts';
import {yearAgenda,featuredYearMoments,yearMomentCategory,yearSessionKey} from '../../src/engine/yearAgenda.ts';
import {buildTodayPriorityDeck,evaluatePinnedGoalProgress} from '../../src/engine/todayDeck.ts';
import {lifePriorities} from '../../src/engine/lifePriorities.ts';
import {getTurnAdvisorHint} from '../../src/engine/simulation/turnAdvice.ts';
import {directorBook,directorStories,resolveDirectorChoice,tickStoryDirector} from '../../src/engine/storyDirector/index.ts';
import {ensureReactiveDivergenceState} from '../../src/engine/divergenceEngine.ts';
import {lifeDecisionBusy} from '../../src/engine/lifeAvailability.ts';
import type {CharacterState as Life} from '../../src/engine/types.ts';
const c=buildCatalogForEra('clone_wars');
const base=createCharacter(c,{name:'Preflight controlled adult',eraId:'clone_wars',startingAge:28,factionId:'independent_civilian',speciesId:'human',homeworld:'Coruscant'},()=>.42);
const s:Life={...base,credits:2000,stats:{...base.stats,health:100,morale:75,charisma:75,intellect:75},factionRep:{...base.factionRep,independent_civilian:100},pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
const offer=getLoanOffersForCharacter(s).find(o=>o.eligible)!;
const first=takeLoan(s,offer.offer.id),loan=first.state.debtState!.activeLoans[0];
const paid=repayLoan(first.state,loan.loanId,'full');
const second=takeLoan(paid.state,offer.offer.id),secondLoan=second.state.debtState!.activeLoans[0];
const stale=repayLoan(second.state,loan.loanId,'full');
const locked=takeLoan({...s,pendingEventId:'existing-pending-event'},offer.offer.id);
console.log('loan',JSON.stringify({first: first.success,paid:paid.success,second:second.success,oldId:loan.loanId,newId:secondLoan.loanId,staleRepayment:stale.success,borrowPending:locked.success,borrowed:offer.offer.principal}));
const zero={...s,credits:0};const borrowed=takeLoan(zero,offer.offer.id);const bk=fileGalacticBankruptcy(borrowed.state);
console.log('strategic-default',JSON.stringify({borrowed:borrowed.success,principal:offer.offer.principal,quote:getBankruptcyQuote(borrowed.state),bankruptcy:bk.ok,netCash:bk.state.credits-zero.credits,activeLoans:bk.state.debtState?.activeLoans.length}));
const hardship={...s,credits:-1500};
console.log('hardship',JSON.stringify({bankruptcy:getBankruptcyQuote(hardship),today:buildTodayPriorityDeck(hardship,c).cards.map(x=>[x.id,x.target.routeKey]),priorities:lifePriorities(hardship,c).map(x=>x.key),advisor:getTurnAdvisorHint(hardship,c)?.title}));
const job=c.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier===1&&j.promotionPath.nextJobId&&!j.requirements.force.requiredSensitive&&!j.requirements.species?.length&&j.requirements.minAge<=28);
if(job){
 const hired=applyForJob({...s,stats:{...s.stats,combat:100,intellect:100,charisma:100}},job.id,c);
 const working={...hired.state,promotionMerit:85};
 console.log('goal',JSON.stringify({actualHire:hired.success,title:job.title,goal:evaluatePinnedGoalProgress(working,'earn_promotion',c),actualCanPromote:getPromotionOptions(working,c).some(o=>o.eligible)}));
}
let hist:Life={...s,relationships:[{id:'actual-friend',name:'Tavi Ver',age:28,role:'Friend',species:'Human',alive:true,affinity:70,currentPlanetId:'coruscant'}],
 factionId:'galactic_republic',factionRep:{...s.factionRep,galactic_republic:90},currentPlanetId:'coruscant',
 divergenceEngine:{...ensureReactiveDivergenceState(s),ripples:[{id:'real-settlement-one',threadId:'diplomatic_reform',forkChoice:'fracture_open',title:'Constitutional accord',summary:'Independent councils recognized the settlement.',enactedYear:s.currentYear,enactedByGeneration:1,active:true,automated:true,planetId:'coruscant',eraId:s.eraId,actorFactionId:'galactic_republic',catalystSummary:'Public petition record'}]}};
hist=tickStoryDirector(hist,c);
const arc=directorBook(hist).offer!;
const duplicated={...hist,relationships:[...hist.relationships,{...hist.relationships[0],name:'Unrelated duplicate',affinity:25}]};
const restored=migrateCharacterState(JSON.parse(JSON.stringify(duplicated)));
if(restored){
 const before=restored.relationships.filter(x=>x.id===arc.personId).map(x=>({name:x.name,bond:x.affinity}));
 const after=resolveDirectorChoice(restored,c,arc.id,restored.currentYear,0,'support');
 console.log('director-identity',JSON.stringify({arc:arc.id,actor:arc.personId,before,after:after.relationships.filter(x=>x.id===arc.personId).map(x=>({name:x.name,bond:x.affinity})),accepted:after!==restored}));
}
console.log('route-ui-key',JSON.stringify({normal:yearSessionKey(s),fork:yearSessionKey({...s,timeline:{id:'different-route'} as any})}));
