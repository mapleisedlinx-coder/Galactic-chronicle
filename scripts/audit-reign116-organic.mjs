import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,applyForJob,getAvailableJobOperations,executeJobOperation,continueAsChild,getEventById,resolveEventChoice,checkEventChoiceAvailable} from '../src/engine/engine.ts';
import {enforceAttributeHardCaps} from '../src/engine/statGrowth.ts';
import {getGalacticDirectivesForCharacter} from '../src/engine/governance/directives.ts';
import {executeGalacticDirective} from '../src/engine/governance/executeDirective.ts';
import {historicalApexGate} from '../src/engine/governance/historicalAuthority.ts';
import {getTierAuthorityProfile} from '../src/engine/governance/authority.ts';
import {getYearlySovereignAgenda,resolveYearlySovereignAgenda} from '../src/engine/sovereignAgenda.ts';
import {getSovereignTreasuryView} from '../src/engine/sovereignScenario/treasury.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {acknowledgeCareerCeremony} from '../src/testing/careerProofFixture.ts';
const source={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const c=buildCatalogForEra('rise_of_first_order'),job=c.jobs.find(j=>j.id==='fo_fleet_admiral_t15'),seed=6,now=Date.now,rand=Math.random;let clock=1711169000000;Date.now=()=>clock++;Math.random=makeSeededRng(seed+199);
try{
 const raw=createCharacter(c,{name:'Organic authority current grade witness',eraId:'rise_of_first_order',factionId:job.faction,speciesId:'human',homeworld:'Corellia',startingAge:30,startingYear:34,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(seed));
 const qualified=enforceAttributeHardCaps({...raw,credits:2000000,peakCredits:2000000,stats:{...raw.stats,intellect:100,charisma:100,combat:100,health:100,morale:100},factionRep:{...raw.factionRep,[job.faction]:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear,endYear:raw.currentYear,yearsServed:0}]});
 const hired=applyForJob(qualified,job.id,c);assert.ok(hired.success,hired.message);let p=hired.state;assert.ok(actualCareerStation(p,c));const initial={year:p.currentYear,job:p.currentJobId,station:actualCareerStation(p,c).employer,tenure:p.yearsInCurrentJob,credits:p.credits};const work=[],annual=[];
 for(let y=0;y<2;y++){for(const op of getAvailableJobOperations(p,c)){const v=executeJobOperation(p,op.id,c,()=>.01);assert.ok(v.success&&v.passed,v.message);p=v.state;work.push({id:op.id,year:p.currentYear});}
 if(!y){const old=p;p=ageUpYear(p,c,()=>.97);assert.equal(p.currentYear,old.currentYear+1);assert.ok(p.lastBudget?.receipt);annual.push(p.lastBudget.receipt);
 if(p.pendingPromotionOffer)p=deferPromotionReminder(p);if(p.pendingCareerMilestoneId)p=acknowledgeCareerCeremony(p,c);if(p.pendingEventId){const e=getEventById(c,p.pendingEventId,p)??p.pendingProceduralEvent;const opt=e.choices.find(x=>x.id.startsWith('div_fp_canon::'))??e.choices.find(x=>checkEventChoiceAvailable(p,x,c,e).eligible);assert.ok(opt);const r=resolveEventChoice(p,opt.id,c,()=>.97);assert.ok(r.success,r.message);p=r.state;}}}
 assert.equal(historicalApexGate(p,c).lock,undefined);
 // Controlled recorded adult child (prior family facts), not a synthetic current appointment.
 p={...p,relationships:[...p.relationships,{id:'reign-adult-heir',name:'Adult heir',role:'Child',isChild:true,alive:true,species:'Human',speciesId:'human',age:20,birthYear:p.currentYear-20,birthPlanetId:'corellia',birthHomeworld:'Corellia',currentPlanetId:'corellia',currentHomeworld:'Corellia',affinity:85}]};
 const q=getGalacticDirectivesForCharacter(p,c).find(x=>x.id==='diverge_timeline');assert.ok(q.unlocked,q.lockReason);const founded=executeGalacticDirective(p,'diverge_timeline',c,()=>.1);assert.ok(founded.success,founded.message);assert.equal(p.credits-founded.state.credits,q.costCredits);const s=founded.state;
 const founderAgenda=getYearlySovereignAgenda(s,c),candidateChoice=founderAgenda.agenda?.choices.find(x=>x.affordable&&x.creditDelta>0)??founderAgenda.agenda?.choices.find(x=>x.affordable&&x.creditDelta===0);const founderAction=candidateChoice?resolveYearlySovereignAgenda(s,c,candidateChoice.id,candidateChoice.signature):null;
 const h=continueAsChild(s,'reign-adult-heir',c,()=>.5);assert.ok(h.success,h.message);assert.equal(h.state.currentJobId,null);assert.equal(h.state.age,20);assert.equal(getTierAuthorityProfile(h.state,c).rankTier,0);
 const v=getYearlySovereignAgenda(h.state,c),choice=v.agenda?.choices.find(x=>x.affordable&&x.creditDelta>0)??v.agenda?.choices.find(x=>x.affordable&&x.creditDelta===0);const effect=choice?resolveYearlySovereignAgenda(h.state,c,choice.id,choice.signature):null;
 console.log(JSON.stringify({source,initial,work,annual,founder:{job:s.currentJobId,rank:getTierAuthorityProfile(s,c).rankTier,scope:s.galacticState.activeAlternateEra?.id,public:getSovereignTreasuryView(s,c)??null,creditBefore:p.credits,creditAfter:s.credits,agenda:{unlocked:founderAgenda.unlocked,choice:candidateChoice,success:founderAction?.success,privateDelta:founderAction?founderAction.state.credits-s.credits:null}},heir:{owner:h.state.id,job:h.state.currentJobId,rank:getTierAuthorityProfile(h.state,c).rankTier,scope:h.state.galacticState.activeAlternateEra?.id,agendaUnlocked:v.unlocked,choice,success:effect?.success,privateDelta:effect?effect.state.credits-h.state.credits:null,stabilityBefore:h.state.sovereignAgenda?.stabilityScore??null,stabilityAfter:effect?.state.sovereignAgenda?.stabilityScore??null,powerBefore:h.state.galacticState.factionPowerBalance,powerAfter:effect?.state.galacticState.factionPowerBalance??null}},null,2));
}finally{Date.now=now;Math.random=rand;}
