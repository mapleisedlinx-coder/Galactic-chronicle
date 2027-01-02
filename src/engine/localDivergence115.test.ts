import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,ageUpYear,migrateCharacterState,getAnnualEconomyBreakdown} from './engine';
import {foundingImpact,foundingSiteIds} from './governance/divergenceImpact';
import {generateProceduralAlternateEra} from './governance/alternateEras';
import {ensureGalacticTimelineState,getEffectivePlanetController} from './governance/timeline';
import {foundingMarketShock} from './divergence/foundingScope';
import {localTimelineShock} from './divergence/context';
import {computeActiveDivergenceWorldEffects,ensureReactiveDivergenceState} from './divergence/threads';
import {regionalCausesAt} from './regionalCauses';
import {planetEconomy} from './regions';
import {evaluateBorderShiftImpact} from './borderShiftImpact';
import {regionalCompactLock,enactRegionalCompact} from './divergence/signals';
import {spawnDivergenceSplinter,splinterInteractionQuote,interactWithDivergenceSplinter} from './divergence/splinters';
import {getRequiredPlanetsForJob} from './jobLocation';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {annualRates} from './simulation/annualEconomy';
import type {CharacterState as Life,GalacticCrisisRecord,ReactiveDivergenceRipple} from './types';
const c=buildCatalogForEra('clone_wars');
const base=(homeworld='Coruscant',factionId='galactic_republic')=>createCharacter(c,{name:'Historical local witness',eraId:'clone_wars',speciesId:'human',factionId,startingAge:30,homeworld,sandboxRules:{instability:0,history:'adaptive'}},()=>.44);
function foundingFixture(){
 const founder=base(),gs=ensureGalacticTimelineState(founder,c),target=c.planets.find(p=>p.id==='tatooine')!;
 assert.notEqual(getEffectivePlanetController(founder,target.id,c),founder.factionId);
 const crisis:GalacticCrisisRecord={id:'actual-faction-dispute',templateId:'controlled',title:'Controlled local jurisdiction dispute',summary:'Independent local test source',category:'annexation',eraId:founder.eraId,startedYear:founder.currentYear,yearsElapsed:0,totalYears:3,challengerFactionId:founder.factionId,defenderFactionId:getEffectivePlanetController(founder,target.id,c),worldsAtStake:[{planetId:target.id,planetName:target.name}],escalation:20,playerStanceTakenThisYear:null,playerInterventionCount:0};
 const state={...founder,galacticState:{...gs,activeCrises:[crisis]}},alt=generateProceduralAlternateEra(state,c,undefined,()=>.44);
 return {state,alt,target};
}
test('bounded actual founding only captures the documented contested world; old, lost, expired and unrelated markets have no alternate multiplier',()=>{
 const {state,alt,target}=foundingFixture(),peace=foundingImpact(state,c,{...alt,wartimeIntensity:'peacetime_golden_age'},15),war=foundingImpact(state,c,{...alt,wartimeIntensity:'total_galactic_war'},20);
 assert.deepEqual(foundingSiteIds(state,c,15),peace.alt.foundingScope!.worldIds);assert.deepEqual(peace.worlds.map(p=>p.id),[target.id]);assert.deepEqual(peace.alt.foundingScope!.worldIds,[state.currentPlanetId,target.id]);assert.equal(peace.annual,0);assert.equal(war.annual,0);assert.ok(war.stability<peace.stability);assert.ok(war.alt.foundingScope!.endsYear>peace.alt.foundingScope!.endsYear);
 const settle=(a:typeof peace.alt)=>({...state,galacticState:{...state.galacticState!,timelineMode:'divergent' as const,activeCrises:[],activeAlternateEra:a,planetControlOverrides:Object.fromEntries(a.foundingScope!.worldIds.map(id=>[id,state.factionId]))}});
 const good=settle(peace.alt),bad=settle(war.alt),other=c.planets.find(p=>!peace.alt.foundingScope!.worldIds.includes(p.id))!,local=foundingMarketShock(good,target.id)!;
 assert.ok(local);assert.ok(regionalCausesAt(good,target.id).some(x=>x.id===local.id));assert.equal(foundingMarketShock(good,other.id),undefined);assert.equal(foundingMarketShock({...good,currentYear:peace.alt.foundingScope!.endsYear},target.id),undefined);assert.ok(foundingMarketShock(bad,target.id)!.cost>=local.cost);
 assert.equal(foundingMarketShock({...good,galacticState:{...good.galacticState!,planetControlOverrides:{...good.galacticState!.planetControlOverrides,[target.id]:'hutt_cartel'}}},target.id),undefined);
 const old={...good,galacticState:{...good.galacticState!,activeAlternateEra:{...peace.alt,foundingScope:undefined}}};assert.equal(foundingMarketShock(old,target.id),undefined);
 const clean={...state,galacticState:{...state.galacticState!,activeCrises:[]}};assert.equal(planetEconomy(good,c,other.id).controller,planetEconomy(clean,c,other.id).controller);assert.equal(planetEconomy(good,c,other.id).pay,planetEconomy(clean,c,other.id).pay);assert.equal(planetEconomy(good,c,other.id).cost,planetEconomy(clean,c,other.id).cost);
 const reload=migrateCharacterState(JSON.parse(JSON.stringify(good)))!;assert.deepEqual(reload.galacticState!.activeAlternateEra!.foundingScope,peace.alt.foundingScope);assert.deepEqual(foundingMarketShock(reload,target.id),local);
 const fixed={...good,sandboxRules:{...good.sandboxRules!,history:'fixed' as const}};
 assert.equal(evaluateBorderShiftImpact(fixed,c,'unknown-world').controllerFactionId,'independent_civilian');assert.equal(evaluateBorderShiftImpact(fixed,c,'unknown-world').planetName,'Unresolved world');
 const visiting={...state,currentPlanetId:other.id,galacticState:{...state.galacticState!,activeCrises:[],planetControlOverrides:{[other.id]:'hutt_cartel'}}};assert.equal(foundingImpact(visiting,c,alt,20).alt.foundingScope!.worldIds.length,0);
});
test('actual local hires receive scoped working-site wages and household costs; signed annual ledger links the source with no unrelated multiplier',()=>{
 const {state,alt,target}=foundingFixture(),f=foundingImpact(state,c,{...alt,wartimeIntensity:'peacetime_golden_age'},15).alt,job=c.jobs.find(j=>j.id==='cw_ind_moisture_farmer')!;
 function worker(home:string){const s=base(home,'independent_civilian'),h=applyForJob({...s,credits:10000,factionRep:{...s.factionRep,independent_civilian:80},stats:{...s.stats,intellect:80,charisma:80}},job.id,c);assert.ok(h.success,h.message);return h.state;}
 const attach=(s:Life):Life=>({...s,galacticState:{...ensureGalacticTimelineState(s,c),timelineMode:'divergent',activeAlternateEra:f,planetControlOverrides:Object.fromEntries(f.foundingScope!.worldIds.map(id=>[id,f.rulingFactionId]))}});
 const affected=worker(target.name),neutral=worker('Naboo');assert.ok(!f.foundingScope!.worldIds.includes(neutral.currentPlanetId));
 const a=attach(affected),n=attach(neutral),rate=(s:Life)=>annualRates(s,c,job.salary,false,s.eraId,1200);
 assert.ok(rate(a).salary>rate(affected).salary);assert.notEqual(rate(a).livingCost,rate(affected).livingCost);assert.equal(rate(n).salary,rate(neutral).salary);assert.equal(rate(n).livingCost,rate(neutral).livingCost);
 const before=getAnnualEconomyBreakdown(a,c,true).receipt,end=ageUpYear(a,c,()=>.97),actual=end.lastBudget!.receipt!;
 assert.equal(actual.closingCredits,end.credits);assert.equal(actual.lines.find(l=>l.sourceId==='salary')?.amount,before.lines.find(l=>l.sourceId==='salary')?.amount);
 assert.ok(actual.lines.find(l=>l.sourceId==='salary')?.causes?.some(v=>v.sourceId==='timeline/founding/'+f.id&&v.planetId===target.id));assert.ok(end.regionalCauses?.effects.some(v=>v.causeId==='timeline/founding/'+f.id&&v.planet===target.id));
});
test('explicit ripple scope cannot expand to display world, other era, future, expired or duplicated scope or create private dividends',()=>{
 const s=base(),r:ReactiveDivergenceRipple={id:'actual-recorded-local',threadId:'diplomatic_reform',forkChoice:'fracture_open',title:'Recorded local accord',summary:'Known source',enactedYear:s.currentYear,enactedByGeneration:1,active:true,automated:true,planetId:'coruscant',affectedPlanetIds:['naboo'],eraId:s.eraId,actorFactionId:'galactic_republic'};
 const withRipple=(v:ReactiveDivergenceRipple):Life=>({...s,divergenceEngine:{...ensureReactiveDivergenceState(s),ripples:[v]}});
 assert.ok(localTimelineShock(withRipple(r),'naboo'));assert.equal(localTimelineShock(withRipple(r),'coruscant'),undefined);
 for(const malformed of [{...r,eraId:'old_republic'},{...r,eraId:undefined},{...r,enactedYear:s.currentYear+1},{...r,affectedPlanetIds:['naboo','naboo']},{...r,affectedPlanetIds:[]}])assert.equal(localTimelineShock(withRipple(malformed),'naboo'),undefined);
 const ownerless=withRipple({...r,automated:false,actorId:undefined});assert.equal(computeActiveDivergenceWorldEffects(ownerless).annualRippleDividend,0);assert.equal(localTimelineShock({...ownerless,currentYear:s.currentYear+12},'naboo'),undefined);
});

test('actual local splinter parley is a one-time signed zero-cash ordinary conversation or genuine institutional appointment action',()=>{
 const fresh=base(),movement=spawnDivergenceSplinter(fresh,c,{threadId:'diplomatic_reform',foundingCause:'Actual controlled local compact fixture',posture:'contested'})[0];
 const local={...fresh,currentPlanetId:movement.homeworldId,credits:-40,actionsRemaining:4,divergenceEngine:{...ensureReactiveDivergenceState(fresh),splinters:[movement]}};
 const q=splinterInteractionQuote(local,c,movement.id,'parley');assert.ok(q.eligible&&!q.institutional,q.reason);assert.equal(q.cost,0);
 const talked=interactWithDivergenceSplinter(local,c,movement.id,'parley',q.signature);assert.ok(talked.success,talked.message);assert.equal(talked.state.credits,-40);assert.equal(talked.state.actionsRemaining,3);assert.deepEqual(talked.state.factionRep,local.factionRep);assert.equal(talked.state.divergenceEngine!.splinters![0].posture,movement.posture);assert.equal(talked.state.divergenceEngine!.splinters![0].strength,movement.strength);assert.equal(interactWithDivergenceSplinter(talked.state,c,movement.id,'parley').state,talked.state);
 for(const stale of [{...local,currentPlanetId:'naboo'===movement.homeworldId?'coruscant':'naboo'},{...local,credits:-39},{...local,eraId:'old_republic'},{...local,pendingEventId:'busy'},{...local,id:'foreign'}])assert.equal(interactWithDivergenceSplinter(stale,c,movement.id,'parley',q.signature).state,stale);
 const job=c.jobs.find(j=>j.faction===local.factionId&&j.rankTier===6&&j.era.includes(local.eraId)&&(!getRequiredPlanetsForJob(j,c).length||getRequiredPlanetsForJob(j,c).some(p=>p.id===movement.homeworldId)))!;assert.ok(job);
 const holder=withFixtureCurrentAppointment({...local,currentJobId:job.id,age:40,yearsInCurrentJob:2,highestRankTier:job.rankTier,credits:799,forceSensitive:true,speciesId:job.requirements.species?.[0]??local.speciesId,originId:job.requirements.originId as Life['originId']??local.originId},c);
 // Actual station rather than a raw title is required for institutional action.
 assert.equal(holder.currentPlanetId,movement.homeworldId);const stationed=holder;
 assert.equal(splinterInteractionQuote(stationed,c,movement.id,'back').eligible,false);
 const funded={...stationed,credits:800},back=splinterInteractionQuote(funded,c,movement.id,'back');assert.ok(back.eligible&&back.institutional,back.reason);assert.equal(back.cost,800);const paid=interactWithDivergenceSplinter(funded,c,movement.id,'back',back.signature);assert.ok(paid.success,paid.message);assert.equal(paid.state.credits,0);
 const institution=splinterInteractionQuote(funded,c,movement.id,'parley');assert.ok(institution.eligible&&institution.institutional,institution.reason);const negotiated=interactWithDivergenceSplinter(funded,c,movement.id,'parley',institution.signature);assert.ok(negotiated.success);assert.equal(negotiated.state.credits,800);assert.equal(negotiated.state.divergenceEngine!.splinters![0].posture,'allied');assert.equal(computeActiveDivergenceWorldEffects(negotiated.state).annualRippleDividend,0);
});

test('Regional Compact actual local appointment and source share the same lock and real one-AP settlement',()=>{
 const raw=base(),job=c.jobs.find(j=>j.faction===raw.factionId&&j.rankTier===6&&!j.civilianInstitution)!;assert.ok(job);
 const s=withFixtureCurrentAppointment({...raw,age:40,forceSensitive:true,speciesId:job.requirements.species?.[0]??raw.speciesId,originId:job.requirements.originId as Life['originId']??raw.originId,currentJobId:job.id,highestRankTier:6,yearsInCurrentJob:2,actionsRemaining:4,credits:-40},c);
 const id='diplomatic_reform' as const,div=ensureReactiveDivergenceState(s),ready={...s,divergenceEngine:{...div,threads:div.threads.map(t=>t.id===id?{...t,progress:60}:t)}};
 assert.equal(regionalCompactLock(ready,c,id),null);const actual=enactRegionalCompact(ready,c,id);assert.ok(actual.success,actual.message);assert.equal(actual.state.credits,-40);assert.equal(actual.state.actionsRemaining,3);assert.equal(actual.state.divergenceEngine!.regionalCompacts![0].planetId,ready.currentPlanetId);assert.equal(actual.state.divergenceEngine!.splinters![0].homeworldId,ready.currentPlanetId);assert.equal(computeActiveDivergenceWorldEffects(actual.state).annualRippleDividend,0);
 for(const blocked of [{...ready,careerNetwork:undefined},{...ready,currentPlanetId:'naboo'===ready.currentPlanetId?'coruscant':'naboo'},{...ready,pendingEventId:'busy'},{...ready,actionsRemaining:0},{...ready,sandboxRules:{...ready.sandboxRules!,history:'fixed' as const}},actual.state]){assert.ok(regionalCompactLock(blocked,c,id));assert.equal(enactRegionalCompact(blocked,c,id).state,blocked);}
});
