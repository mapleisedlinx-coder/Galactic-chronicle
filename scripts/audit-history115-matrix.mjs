import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildCatalogForEra,jobsForEra,makeSeededRng,TRANSITIONS} from '../src/engine/testCatalog.ts';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {createCharacter,ageUpYear,getTransitionOutcomeForCharacter,resolveEraTransition,migrateCharacterState,applyForJob,getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice} from '../src/engine/engine.ts';
import {recoverPendingDecisions} from '../src/engine/saves/pendingDecisions.ts';
import {enforceAttributeHardCaps} from '../src/engine/statGrowth.ts';
import {getGalacticDirectivesForCharacter} from '../src/engine/governance/directives.ts';
import {executeGalacticDirective} from '../src/engine/governance/executeDirective.ts';
import {getTierAuthorityProfile} from '../src/engine/governance/authority.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {deferPromotionReminder} from '../src/engine/simulation/promotionOffer.ts';
import {acknowledgeCareerCeremony} from '../src/testing/careerProofFixture.ts';
import {forkLife,present,storyDecision,recordAnswer} from '../src/engine/butterfly.ts';
const src={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const cents=x=>Math.round(x*100);
const receipt=(before,after)=>{const r=after.lastBudget?.receipt;assert.ok(r);assert.equal(r.ownerId,before.id);assert.equal(r.year,before.currentYear+1);assert.equal(cents(r.openingCredits),cents(before.credits));assert.equal(cents(r.closingCredits),cents(after.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((n,l)=>n+cents(l.amount),0),cents(r.closingCredits));return r;};
const mk=(c,era,faction,age,year,seed)=>{const s=createCharacter(c,{name:'Controlled history witness',eraId:era,factionId:faction,speciesId:'human',homeworld:'Coruscant',startingAge:age,startingYear:year,sandboxRules:{instability:0,childMortality:'off'},livingGalaxy:true},makeSeededRng(seed));return {...s,currentYear:year,credits:50000,peakCredits:50000,stats:{...s.stats,health:95,morale:95,intellect:95,charisma:95,combat:95}};};
function timed(seed,f){const oldRandom=Math.random,oldNow=Date.now;let t=1711150000000+seed*1000;Math.random=makeSeededRng(seed+199);Date.now=()=>t++;try{return f()}finally{Math.random=oldRandom;Date.now=oldNow;}}
function ordinaryChoice(cs){return cs.find(x=>x.new_faction_id==='independent_civilian'&&!x.new_job_id&&!x.isTimelineDivergence&&!x.isFactionPreservation)??cs.filter(x=>!x.isTimelineDivergence&&!x.isFactionPreservation).sort((a,b)=>a.death_chance-b.death_chance)[0];}
const summary=p=>({id:p.id,year:p.currentYear,age:p.age,era:p.eraId,faction:p.factionId,planet:p.currentPlanetId,credits:p.credits,job:p.currentJobId,alive:p.alive,pending:p.pendingTransitionId,triggered:p.triggeredTransitions,galaxyMode:p.galacticState?.timelineMode,override:p.galacticState?.planetControlOverrides??{},proof:p.apexPromotionProof??null});
function edge(t,age,faction,seed){return timed(seed,()=>{
 const c=buildCatalogForEra(t.from_era,jobsForEra(t.to_era)),s=mk(c,t.from_era,faction,age,t.trigger_year-1,seed);const a=ageUpYear(s,c,()=>.99);const annual=receipt(s,a);assert.equal(a.pendingTransitionId,t.id,'actual next-year transition must queue');assert.equal(a.currentYear,t.trigger_year);assert.equal(a.age,s.age+1);const opts=getTransitionOutcomeForCharacter(t,a,c).choices;assert.ok(opts.length);assert.ok(opts.every(x=>!x.isTimelineDivergence&&!x.isFactionPreservation));if(a.age<14){assert.equal(opts.length,1);assert.equal(opts[0].death_chance,0);assert.equal(opts[0].new_job_id,null);}const choice=ordinaryChoice(opts);
 const r=resolveEraTransition(a,choice.id,c,()=>.99);assert.ok(r.success,r.message);assert.equal(r.state.eraId,t.to_era);assert.equal(r.state.id,a.id);assert.equal(r.state.currentYear,a.currentYear);assert.equal(r.state.pendingTransitionId,null);assert.ok(r.state.triggeredTransitions.includes(t.id));assert.equal(r.state.credits,a.credits);const dest=buildCatalogForEra(t.to_era);assert.ok(dest.eras.find(e=>e.id===t.to_era).activeFactions.includes(r.state.factionId));
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(r.state)),false);assert.ok(loaded);assert.equal(loaded.eraId,t.to_era);assert.equal(loaded.credits,r.state.credits);assert.equal(resolveEraTransition(loaded,choice.id,dest,()=>.99).success,false);
 return {edge:t.id,from:t.from_era,to:t.to_era,age:a.age,faction,choice:choice.id,before:summary(a),after:summary(r.state),opts:opts.map(x=>x.id),annual};
});}
function unlisted(era,seed){return timed(seed,()=>{const c=buildCatalogForEra(era.id),s=mk(c,era.id,'independent_civilian',25,era.endYear,seed),a=ageUpYear(s,c,()=>.99),annual=receipt(s,a);assert.equal(a.pendingTransitionId,null);assert.equal(a.eraId,era.id);return {era:era.id,year:s.currentYear,after:summary(a),annual};});}
const rows=[],quiet=[],errors=[];
for(let i=0;i<TRANSITIONS.length;i++){const t=TRANSITIONS[i],era=BASE_CATALOG.eras.find(e=>e.id===t.from_era),story=Object.keys(t.faction_outcomes).find(id=>id!=='default'&&era.activeFactions.includes(id));for(const age of [2,13,29])for(const f of ['independent_civilian',story])try{rows.push(edge(t,age,f,115001+i*10+age));}catch(e){errors.push({type:'edge',transition:t.id,age,faction:f,error:String(e.stack??e)});}}
for(const era of BASE_CATALOG.eras.filter(e=>!TRANSITIONS.some(t=>t.from_era===e.id))){try{quiet.push(unlisted(era,115200+quiet.length));}catch(e){errors.push({type:'quiet',era:era.id,error:String(e.stack??e)});}}
console.log(JSON.stringify({src,policy:{ages:'controlled prior-year age 2,13,29 natural annual increment',factions:'civilian and one era-authored active faction',rng:.99,source:'actual ageUp and resolver; starting-year controlled checkpoint, not natural lifetime simulation',terminal:'only one endYear+1 quiet witness each era without authored outgoing edge'},rows,quiet,errors},null,2));if(errors.length)process.exitCode=1;
