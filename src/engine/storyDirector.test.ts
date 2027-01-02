import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { getRequiredPlanetsForJob } from './jobLocation';
import { syncCareerNetwork } from './careerNetwork';
import { createCharacter } from './engine';
import { storySeeds,seedById } from './storyDirector/content';
import { directorBook,directorChoiceTicket,directorStories,inheritDirector,readDirector,resolveDirectorChoice,tickStoryDirector } from './storyDirector';
import { advanceReactiveDivergenceOnAgeUp, ensureReactiveDivergenceState, enactReactiveDivergenceFork, recordDivergenceInput, computeActiveDivergenceWorldEffects, getEffectiveDivergenceRankTier } from './divergenceEngine';
import { localTimelineShock } from './divergence/context';
import { planetEconomy } from './regions';
import { consultLoreMasterOnDivergence } from './localLoreMaster';
import { previewOracleDirectiveRipple } from './divergenceRippleTrace';
import { professionFor } from './lifePath';
import { isJobAgeEligible } from './ageAndRoleGates';
import { threadExistsInEra } from './divergence/context';
import { lifeStories } from './lifeStories';
import { yearAgenda } from './yearAgenda';
import type { CharacterState as Life,GameCatalog } from './types';

const c=buildCatalogForEra('clone_wars');
function make(age=28, catalog:GameCatalog=c, era='clone_wars'):Life{
  const e=catalog.eras.find(x=>x.id===era)!;
  const b=createCharacter(catalog,{name:'Mira Test',eraId:era,factionId:e.defaultFactionId,speciesId:e.speciesPool[0].id,startingAge:age,homeworld:'coruscant'},()=>.42);
  return {...b,age,credits:50000,actionsRemaining:4,currentPlanetId:'coruscant',pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,livingGalaxy5:undefined,winds:undefined,activeSieges:[],relationships:[{id:'real-friend',name:'Tavi Ver',age:Math.max(age,20),role:'Friend',species:'Human',alive:true,affinity:70,currentPlanetId:'coruscant'}],
    stats:{...b.stats,intellect:75,charisma:75,morale:65},
    galacticState:{...b.galacticState!,activeCrises:[],crisisHistory:[],planetControlOverrides:{}}};
}
const choose=(s:Life,c:GameCatalog,id:string,choice:import('./storyDirector/model').DirectorChoice)=>resolveDirectorChoice(s,c,directorChoiceTicket(s,c,id,choice));
const advance=(s:Life,y:number)=>({...s,age:s.age+y,currentYear:s.currentYear+y,actionsRemaining:4});
function historical(s:Life):Life{
 return {...s,divergenceEngine:{...ensureReactiveDivergenceState(s),ripples:[{id:'real-settlement-one',threadId:'diplomatic_reform',forkChoice:'fracture_open',title:'Constitutional accord',summary:'Independent councils recognized the settlement.',enactedYear:s.currentYear,enactedByGeneration:1,active:true,automated:true,planetId:'coruscant',eraId:s.eraId,actorFactionId:'galactic_republic',catalystSummary:'Public petition record'}]}};
}
test('128 independent authored premises cover eleven professions, fifteen eras, nineteen factions and eighteen historical currents',()=>{
 assert.equal(storySeeds.length,128);assert.equal(seedById.size,128);
 for(const [kind,count] of [['profession',11],['era',15],['faction',19],['divergence',18]] as const)assert.equal(new Set(storySeeds.filter(x=>x.kind===kind).map(x=>x.match)).size,count);
 for(const s of storySeeds)for(const v of [s.opening,s.support,s.independent,s.returning,s.ending])assert.ok(v.length>12);
 for(const e of BASE_CATALOG.eras)assert.ok(storySeeds.some(s=>s.kind==='era'&&s.match===e.id));
});
test('local historical source drives an actual My Life moment, quote and three persistent chapters',()=>{
 let s=tickStoryDirector(historical(make()),c);
 const arc=directorBook(s).offer!;
 assert.equal(arc.origin?.sourceId,'real-settlement-one');
 assert.equal(arc.seedId,'constitutional');
 const d=directorStories(s,c)[0];
 assert.ok(d.cause?.includes('Public petition record'));
 assert.ok(d.text.includes('Coruscant'));
 assert.ok(d.text.includes('Local market now'));
 assert.ok(lifeStories(s,c,true).some(x=>x.id===d.id));
 assert.ok(yearAgenda(s,c).some(x=>x.story?.id===d.id&&x.label==='Living history'));
 const ticket=directorChoiceTicket(s,c,arc.id,'support')!;
 const n=resolveDirectorChoice(s,c,ticket);
 assert.notEqual(n,s);assert.equal(n.actionsRemaining,s.actionsRemaining-1);
 assert.equal(n.relationships[0].affinity,75);
 assert.equal(resolveDirectorChoice(n,c,ticket),n,'no same-chapter duplicate');
 const saved=readDirector(JSON.parse(JSON.stringify(n.storyDirector)),n.id,n.currentYear);
 assert.deepEqual(saved?.arcs,JSON.parse(JSON.stringify(n.storyDirector?.arcs)),'current records retained');
 const first=directorBook(n).arcs[0];
 s=tickStoryDirector(advance(n,first.dueYear-n.currentYear),c);
 assert.ok(directorStories(s,c).some(d=>d.id.startsWith('director-constitutional-1-')));
 // Move away; the original story is a record, not a new in-person encounter.
 s={...s,currentPlanetId:'naboo',relationships:s.relationships.map(r=>({...r,alive:false}))};
 const echo=directorStories(s,c).find(x=>x.id.startsWith('director-constitutional-1-'))!;
 assert.match(echo.text,/has died/);assert.match(echo.text,/no longer live/);
 const after=choose(s,c,first.id,'support');
 assert.equal(after.relationships[0].affinity,s.relationships[0].affinity);
 assert.equal(after.actionsRemaining,s.actionsRemaining);
 const second=directorBook(after).arcs.find(a=>a.id===first.id)!;
 s=tickStoryDirector(advance(after,second.dueYear-after.currentYear),c);
 s=choose(s,c,second.id,'independent');
 assert.equal(directorBook(s).arcs.find(a=>a.id===first.id)?.chapters.length,3);
 assert.equal(directorBook(s).arcs.find(a=>a.id===first.id)?.closed,true);
 const child=inheritDirector(s,{...make(18),id:'heir-test',generation:2,currentYear:s.currentYear});
 assert.equal(directorBook(child).owner,'heir-test');assert.equal(directorBook(child).arcs.length,0);
 assert.equal(directorBook(child).inheritance?.origin?.sourceId,'real-settlement-one');
 assert.equal(directorBook(child).inheritance?.parent,s.name);
});
test('no adult profession, faction authority, rewards or spending are available to children; blocked states do not commit',()=>{
 const s=tickStoryDirector(historical(make(9)),c);
 const a=directorBook(s).offer!;
 const seed=seedById.get(a.seedId)!;
 assert.notEqual(seed.kind,'profession');assert.notEqual(seed.kind,'faction');
 const ticket=directorChoiceTicket(s,c,a.id,'support')!;
 const next=resolveDirectorChoice(s,c,ticket);
 assert.equal(next.credits,s.credits);assert.equal(next.promotionMerit,s.promotionMerit);
 assert.deepEqual(next.factionRep,s.factionRep);assert.equal(next.actionsRemaining,s.actionsRemaining);
 assert.deepEqual(next.divergenceEngine,s.divergenceEngine);
 assert.equal(directorStories({...s,alive:false},c).length,0);
 assert.equal(directorStories({...s,pendingEventId:'waiting'},c).length,0);
 assert.equal(resolveDirectorChoice({...s,actionsRemaining:4},c,{...ticket,year:s.currentYear-1}).storyDirector,s.storyDirector);
});
test('historical shock is local, ages out, and autonomous institutions do not pay free dividends',()=>{
 const s=historical(make());
 assert.ok(localTimelineShock(s,'coruscant'));assert.equal(localTimelineShock(s,'naboo'),undefined);
 const quote=planetEconomy(s,c,'coruscant');
 assert.equal(quote.incident,'timeline/real-settlement-one');
 assert.equal(planetEconomy(s,c,'naboo').incident,planetEconomy(make(),c,'naboo').incident);
 assert.equal(localTimelineShock(advance(s,12),'coruscant'),undefined);
 assert.equal(computeActiveDivergenceWorldEffects(s).annualRippleDividend,0);
 assert.equal(computeActiveDivergenceWorldEffects({...s,age:8}).repSwayBonus,0);
});
test('ordinary characters cannot turn routine choices into world-scale forks; autonomous and fixed modes distinguish actual sources',()=>{
 let s=make();for(let i=0;i<20;i++)s=recordDivergenceInput(s,{source:'career',threadId:'diplomatic_reform',pressureDelta:15,divergenceDelta:8,summary:'Routine assignment'},c);
 const t=ensureReactiveDivergenceState(s).threads.find(t=>t.id==='diplomatic_reform')!;
 assert.ok(t.progress<=35);assert.equal(ensureReactiveDivergenceState(s).divergenceIndex,0);
 assert.equal(enactReactiveDivergenceFork(s,c,t.id,'fracture_open').success,false);
 const prime=make(9),d=ensureReactiveDivergenceState(prime);
 const aboutToTip={...prime,divergenceEngine:{...d,threads:d.threads.map(t=>t.id==='diplomatic_reform'?{...t,progress:100}:t)}};
 const tipped=advanceReactiveDivergenceOnAgeUp(aboutToTip,c);
 assert.equal(tipped.divergenceEngine?.ripples[0].automated,true);
 assert.equal(tipped.divergenceEngine?.ripples[0].actorId,undefined);
 assert.equal(computeActiveDivergenceWorldEffects(tipped).annualRippleDividend,0);
 const fixed={...aboutToTip,sandboxRules:{...aboutToTip.sandboxRules!,history:'fixed' as const}};
 const safe=advanceReactiveDivergenceOnAgeUp(fixed,c);
 assert.ok(safe.divergenceEngine?.ripples.every(r=>r.forkChoice==='stabilize_canon'));
 assert.notEqual(safe.galacticState?.timelineMode,'divergent');
 const before=c.eras.find(e=>e.id==='old_republic')!;const old=make(30,buildCatalogForEra(before.id),before.id);
 const impossible=recordDivergenceInput(old,{source:'career',threadId:'clone_emancipation',pressureDelta:80,summary:'Clone veteran debate'},c);
 assert.equal(impossible,old);
});
test('Oracle what-if is advisory, actual directives once a year, retired characters cannot claim apex authority',()=>{
 const base=make(50);const job=c.jobs.find(j=>j.id==='v314_clone_wars_rep_arm_t8_army_t16')!;assert.ok(job);const s=withFixtureEarnedHistoricalAuthority({...base,speciesId:'human',highestRankTier:job.rankTier,currentJobId:job.id,credits:500000},c);
 const prompt='What if the Republic opened a sanctuary?';
 const preview=previewOracleDirectiveRipple(s,c,prompt)!;
 assert.equal(preview.projectedPrimaryDelta,0);
 const whatif=consultLoreMasterOnDivergence(s,c,prompt);
 assert.equal(whatif.entry?.pressureApplied,0);
 assert.deepEqual(ensureReactiveDivergenceState(whatif.state),ensureReactiveDivergenceState(s));
 const first=consultLoreMasterOnDivergence(whatif.state,c,'Protect Jedi archives and establish an independent sanctuary');
 assert.ok((first.entry?.pressureApplied??0)>0);
 const second=consultLoreMasterOnDivergence(first.state,c,'Protect Jedi archives and establish an independent sanctuary');
 assert.equal(second.entry?.pressureApplied,0);
 assert.deepEqual(ensureReactiveDivergenceState(second.state),ensureReactiveDivergenceState(first.state));
 const retired={...s,currentJobId:null,retirement:{retiredYear:s.currentYear,retiredAge:s.age,formerJobTitle:'Former leader',formerFactionId:s.factionId,formerRankTier:15,totalYearsServed:25,annualPension:500}};
 assert.ok(getEffectiveDivergenceRankTier(retired,c)<14);
});

test('optional adult relief has a disclosed exact credit and AP cost, affects actual region, and cannot be replayed',()=>{
 let s=make();
 s={...s,divergenceEngine:{...ensureReactiveDivergenceState(s),ripples:[{id:'market-disruption',threadId:'syndicate_dominance',forkChoice:'fracture_open',title:'Contested trade',summary:'Trade restrictions have raised local costs.',enactedYear:s.currentYear,enactedByGeneration:1,active:true,automated:true,planetId:'coruscant',eraId:s.eraId}]}};
 s=tickStoryDirector(s,c);
 const a=directorBook(s).offer!;
 assert.equal(a.seedId,'market-pressure');
 const relief=directorStories(s,c)[0].choices.find(x=>x.id==='relief');
 assert.ok(relief);assert.match(relief.detail,/120 cr/);
 const poor={...s,credits:119};
 const ticket=directorChoiceTicket(s,c,a.id,'relief')!;
 assert.equal(resolveDirectorChoice(poor,c,ticket),poor);
 const after=resolveDirectorChoice(s,c,ticket);
 assert.equal(after.credits,s.credits-120);assert.equal(after.actionsRemaining,s.actionsRemaining-1);
 const region=c.planets.find(p=>p.id==='coruscant')!.region;
 assert.equal(after.winds?.regions.find(r=>r.name===region)?.supply,52);
 assert.equal(resolveDirectorChoice(after,c,ticket),after);
});

test('every authored premise is reachable under a genuine eligible catalog context',()=>{
 const catalogs=new Map(BASE_CATALOG.eras.map(e=>[e.id,buildCatalogForEra(e.id)]));
 const allSeen=storySeeds.map(s=>s.id);
 for(const seed of storySeeds){
   let era=BASE_CATALOG.eras.find(e=>e.id==='clone_wars')!,job:GameCatalog['jobs'][number]|undefined;
   if(seed.kind==='profession'){
     for(const e of BASE_CATALOG.eras){
       job=catalogs.get(e.id)!.jobs.find(j=>j.era.includes(e.id)&&e.activeFactions.includes(j.faction)&&isJobAgeEligible(30,j)&&professionFor(j)===seed.match);
       if(job){era=e;break;}
     }
     assert.ok(job,seed.id+' matching profession');
   }
   if(seed.kind==='era')era=BASE_CATALOG.eras.find(e=>e.id===seed.match)!;
   if(seed.kind==='faction')era=BASE_CATALOG.eras.find(e=>e.activeFactions.includes(seed.match))!;
   if(seed.kind==='species')era=BASE_CATALOG.eras.find(e=>e.speciesPool.some(p=>p.id===seed.match))!;
   if(seed.kind==='divergence'&&!threadExistsInEra(seed.thread!,era.id))era=BASE_CATALOG.eras.find(e=>threadExistsInEra(seed.thread!,e.id))!;
   assert.ok(era,seed.id+' eligible era');
   const cat=catalogs.get(era.id)!;
   let s=make(seed.kind==='youth'?12:30,cat,era.id);
   s={...s,storyDirector:{owner:s.id,arcs:[],seen:allSeen.filter(x=>x!==seed.id),offered:{}}};
   if(job){
     // Controlled catalog-context contract, not an organic hire. Preserve the
     // actual employer/history eligibility conditions required by Director.
     const site=getRequiredPlanetsForJob(job,cat)[0]?.id??s.currentPlanetId;
     s=syncCareerNetwork({...s,currentPlanetId:site,homeworld:site,currentJobId:job.id,factionId:job.faction,speciesId:job.requirements.species?.[0]??s.speciesId,originId:(job.requirements.originId??s.originId) as Life['originId'],forceSensitive:!!(job.requirements.force.requiredSensitive||job.requirements.force_sensitivity)||s.forceSensitive,
       careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:s.currentYear,endYear:null,yearsServed:0}]},cat);
   }
   if(seed.kind==='species')s={...s,speciesId:seed.match};
   if(seed.kind==='faction')s={...s,factionId:seed.match};
   if(seed.kind==='planet'){assert.ok(cat.planets.some(p=>p.id===seed.match),seed.id+' known world');s={...s,currentPlanetId:seed.match};}
   if(seed.kind==='divergence')s={...s,divergenceEngine:{...ensureReactiveDivergenceState(s),ripples:[{id:'fixture/'+seed.id,threadId:seed.thread!,forkChoice:'fracture_open',title:'Documented settlement',summary:'Recorded historical change',enactedYear:s.currentYear,enactedByGeneration:1,active:true,automated:true,planetId:s.currentPlanetId,eraId:s.eraId}]}};
   const stepped=tickStoryDirector(s,cat);
   assert.equal(directorBook(stepped).offer?.seedId,seed.id,seed.kind+' '+seed.id);
   assert.ok(directorStories(stepped,cat).some(x=>x.id.startsWith('director-'+seed.id+'-0-')),seed.id+' read in My Life');
 }
});


test('historically grounded director encounters do not displace an existing workshop invitation or its playable chapters',()=>{
 const initial=historical({...make(26),dock:{letter:'To Mira from Sol · We served three tours. Bring your own gloves.'}});
 const s=tickStoryDirector(initial,c);
 assert.ok(directorStories(s,c).some(x=>x.cause),'there is a real historical encounter');
 const check=(state:Life)=>{
   const stories=lifeStories(state,c,true);
   const workshop=stories.findIndex(x=>x.id==='workshop');
   const director=stories.findIndex(x=>x.id.startsWith('director-'));
   assert.ok(workshop>=0&&director>workshop,'the workshop stays ahead, history remains directly reachable');
   assert.ok(yearAgenda(state,c).some(m=>m.story?.id.startsWith('director-')));
   return stories[workshop];
 };
 const invitation=check(s);
 const enrolled=invitation.choices.find(x=>x.id==='join')!.run();
 const stage=check(enrolled);
 const wounded=stage.choices.find(x=>x.id==='wind')!.run();
 const next=advance(wounded,1);
 const later=tickStoryDirector(next,c);
 const workshop=lifeStories(later,c,true).find(x=>x.id==='workshop');
 assert.ok(workshop?.choices.some(x=>x.id==='test'&&!x.lock));
});

test('actual debt replay nomination is not consumed behind mandatory event; zero-cost decline works and closes',async()=>{
 const {buildReplayLaunchOptions}=await import('./replay');
 const {runSmartYears}=await import('./annualRoutine');
 const {getEventById,resolveEventChoice}=await import('./engine');
 const cat=buildCatalogForEra('reign_of_empire');
 let s=runSmartYears(createCharacter(cat,buildReplayLaunchOptions('survivor',987,'standard')!),1,cat).state;
 assert.ok(s.credits<0&&s.pendingEventId,'actual seeded negative-balance mandatory year');
 assert.equal(directorStories(s,cat).length,0);
 assert.equal(directorBook(s).offer,undefined);
 assert.deepEqual(directorBook(s).offered,{});
 const ev=getEventById(cat,s.pendingEventId!,s)??s.pendingProceduralEvent;
 for(const q of ev?.choices??[]){
   const r=resolveEventChoice(s,q.id,cat);if(r.success||!r.state.pendingEventId){s=r.state;break;}
 }
 assert.equal(s.pendingEventId,null);
 const scene=directorStories(s,cat).find(x=>x.id.startsWith('director-')&&x.id!=='director-inherited')!;
 assert.ok(scene);const decline=scene.choices.find(q=>q.id==='decline')!;
 assert.equal(decline.lock,undefined);const next=decline.run(s);
 assert.notEqual(next,s);assert.equal(next.credits,s.credits);assert.equal(next.actionsRemaining,s.actionsRemaining);
 const a=directorBook(next).arcs.find(a=>a.chapters.at(-1)?.choice==='decline')!;
 assert.equal(a.disposition?.reason,'declined');assert.equal(a.closed,true);
 assert.equal(decline.run(next),next);
});
test('captured Director permission rejects actual fork, duplicate contact, changed location and old source; restored history is neutral',async()=>{
 const {forkLife,present}=await import('./butterfly');
 const {migrateCharacterState}=await import('./engine');
 const s=tickStoryDirector(historical(make()),c),a=directorBook(s).offer!;
 const original=directorChoiceTicket(s,c,a.id,'support')!;
 const fork=forkLife(s,'slot_1',present(s),'Other life',{history:'adaptive'},'director-proof-fork')!;
 assert.equal(resolveDirectorChoice(fork,c,original),fork);
 const current=directorChoiceTicket(fork,c,a.id,'support')!;
 assert.notEqual(current.route,original.route);
 assert.notEqual(resolveDirectorChoice(fork,c,current),fork);
 const duplicate=migrateCharacterState(JSON.parse(JSON.stringify({...s,relationships:[...s.relationships,{...s.relationships[0],name:'Unrelated duplicate',affinity:25}]})))!;
 assert.equal(resolveDirectorChoice(duplicate,c,original),duplicate);
 assert.deepEqual(duplicate.relationships.map(r=>r.affinity),[70,25]);
 const first=resolveDirectorChoice(s,c,original);
 const due=advance(first,directorBook(first).arcs[0].dueYear-first.currentYear);
 const old=directorChoiceTicket(due,c,a.id,'support')!;
 const changed={...due,relationships:due.relationships.map(r=>({...r,currentPlanetId:'naboo'}))};
 assert.equal(resolveDirectorChoice(changed,c,old),changed);
 const remote=directorChoiceTicket(changed,c,a.id,'support')!;
 const remoteResult=resolveDirectorChoice(changed,c,remote);
 assert.notEqual(remoteResult,changed);
 assert.equal(remoteResult.promotionMerit,changed.promotionMerit);
 const invalid={...due,divergenceEngine:{...due.divergenceEngine!,ripples:[]}};
 assert.equal(resolveDirectorChoice(invalid,c,old),invalid);
 const reflect=directorChoiceTicket(invalid,c,a.id,'support')!;
 const neutral=resolveDirectorChoice(invalid,c,reflect);
 assert.notEqual(neutral,invalid);assert.equal(neutral.credits,invalid.credits);assert.deepEqual(neutral.stats,invalid.stats);assert.deepEqual(neutral.relationships,invalid.relationships);assert.equal(neutral.actionsRemaining,invalid.actionsRemaining);
 const raw=JSON.parse(JSON.stringify(due.storyDirector));delete raw.version;delete raw.route;for(const entry of raw.arcs)delete entry.source;
 const legacy=migrateCharacterState({...due,storyDirector:raw})!;
 assert.equal(directorBook(legacy).arcs[0].source,undefined);
 const legacyChoice=directorChoiceTicket(legacy,c,a.id,'support')!;
 const preserved=resolveDirectorChoice(legacy,c,legacyChoice);
 assert.notEqual(preserved,legacy);assert.deepEqual(preserved.relationships,legacy.relationships);assert.equal(preserved.promotionMerit,legacy.promotionMerit);
 const expire=tickStoryDirector(advance(due,6),c);
 assert.equal(directorBook(expire).arcs.find(x=>x.id===a.id)?.disposition?.reason,'expired');
 assert.equal(directorBook(expire).arcs.find(x=>x.id===a.id)?.chapters.length,1,'expiration does not manufacture a response');
});
test('actual lawful independent-civilian appointment supplies distinct profession story; same-ID rehire cannot receive old merit',async()=>{
 const {applyForJob,resignFromJob}=await import('./engine');
 const {checkJobEligibility}=await import('./simulation/employment');
 const cat=buildCatalogForEra('age_of_rebellion');
 let s={...make(28,cat,'age_of_rebellion'),speciesId:'human',factionId:'rebel_alliance',stats:{health:95,morale:80,intellect:90,combat:90,charisma:90}};
 const j=cat.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier===1&&checkJobEligibility(s,j,cat).eligible)!;
 assert.ok(j);const hired=applyForJob(s,j.id,cat);assert.ok(hired.success,hired.message);
 const seed=storySeeds.find(q=>q.kind==='profession'&&q.match===professionFor(j))!;
 s=tickStoryDirector({...hired.state,storyDirector:{owner:s.id,arcs:[],seen:storySeeds.filter(x=>x.id!==seed.id).map(x=>x.id),offered:{}}},cat);
 const a=directorBook(s).offer!;assert.equal(a.seedId,seed.id);assert.equal(a.source?.appointment?.jobId,j.id);assert.notEqual(j.faction,s.factionId);
 const prior=choose(s,cat,a.id,'support');assert.notEqual(prior,s);
 const due=advance(prior,directorBook(prior).arcs[0].dueYear-prior.currentYear);
 const old=directorChoiceTicket(due,cat,a.id,'support')!;
 // A quote already limited to historical reflection is still bound to the
 // current appointment: identical neutral effects cannot survive a rehire.
 const historicalOnly={...due,storyDirector:{...directorBook(due),arcs:directorBook(due).arcs.map(x=>({...x,source:undefined}))}};
 const historicalTicket=directorChoiceTicket(historicalOnly,cat,a.id,'support')!;
 const historicalRehire=applyForJob(resignFromJob(historicalOnly,cat),j.id,cat);
 assert.ok(historicalRehire.success);
 assert.equal(resolveDirectorChoice(historicalRehire.state,cat,historicalTicket),historicalRehire.state);
 const resigned=resignFromJob(due,cat);assert.equal(resigned.currentJobId,null);
 const rehire=applyForJob(resigned,j.id,cat);assert.ok(rehire.success,rehire.message);
 assert.equal(resolveDirectorChoice(rehire.state,cat,old),rehire.state);
 const now=directorChoiceTicket(rehire.state,cat,a.id,'support')!;
 const neutral=resolveDirectorChoice(rehire.state,cat,now);assert.notEqual(neutral,rehire.state);
 assert.equal(neutral.promotionMerit,rehire.state.promotionMerit);assert.equal(neutral.actionsRemaining,rehire.state.actionsRemaining);
});

test('selected baseline regional strain is an actual source; replacement episode rejects stale relief',async()=>{
 const {opening}=await import('./regions');
 let s=make(30);
 const region=c.planets.find(p=>p.id===s.currentPlanetId)!.region;
 const winds=opening(s,c);
 s={...s,winds:{...winds,year:s.currentYear,regions:winds.regions.map(r=>r.name===region?{...r,supply:0,jobs:0}:r)}};
 const q=planetEconomy(s,c,s.currentPlanetId);assert.equal(q.cause?.source,'region');
 s={...s,storyDirector:{owner:s.id,arcs:[],seen:storySeeds.filter(x=>x.id!=='levels').map(x=>x.id),offered:{}}};
 s=tickStoryDirector(s,c);const a=directorBook(s).offer!;
 assert.ok(a);assert.equal(a.source?.incident?.id,q.incident);
 const scene=directorStories(s,c).find(x=>x.id.startsWith('director-levels-'))!;
 assert.ok(scene,'the real regional quote is not invisibly consumed');
 const ticket=directorChoiceTicket(s,c,a.id,'relief')!;
 assert.ok(ticket);
 const another={...s,winds:{...s.winds!,year:s.currentYear-1}};
 assert.equal(resolveDirectorChoice(another,c,ticket),another);
 const paid=resolveDirectorChoice(s,c,ticket);
 assert.equal(paid.credits,s.credits-120);
});

test('invalid imported timeline does not hide actual Director history after the timeline is discarded',async()=>{
 const {migrateCharacterState}=await import('./engine');
 const s=tickStoryDirector(historical(make()),c),a=directorBook(s).offer!;
 const answered=choose(s,c,a.id,'support');
 assert.notEqual(answered,s);
 // Model a malformed imported legacy route while preserving the actual chapter.
 const raw=JSON.parse(JSON.stringify(answered));
 delete raw.storyDirector.version;delete raw.storyDirector.route;
 raw.timeline={id:'invalid-import-route'};
 const migrated=migrateCharacterState(raw,false)!;
 assert.ok(migrated);
 assert.equal(migrated.timeline,undefined);
 assert.equal(directorBook(migrated).route,migrated.id);
 assert.deepEqual(directorBook(migrated).arcs.map(a=>[a.id,a.chapters]),directorBook(answered).arcs.map(a=>[a.id,a.chapters]));
});
