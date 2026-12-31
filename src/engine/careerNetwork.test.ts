import assert from 'node:assert/strict';
import test from 'node:test';
import { applyForJob,createCharacter,migrateCharacterState,resignFromJob } from './engine';
import { buildCatalogForEra } from './testCatalog';
import { prepareCareerInterview,checkJobEligibility } from './simulation/employment';
import { careerNetwork,careerNetworkStories,activeEmployer,interviewBrief,syncCareerNetwork } from './careerNetwork';
import { getWorkplaceRoster,meetWorkplaceTeam } from './workplaceStories';
import { preserveServicePerson,servicePersonId } from './lifeSaga/service';
import { opening } from './regions';
import { getBusinessTierFromJobId } from './businessEmpire';
import type { CharacterState as Life, MilitarySquadmateRecord } from './types';
const c=buildCatalogForEra('age_of_rebellion');
const adult=():Life=>({...createCharacter(c,{name:'Career QA',eraId:'age_of_rebellion',speciesId:'human',factionId:'rebel_alliance',homeworld:'Coruscant',startingAge:28},()=>.44),
 stats:{health:90,morale:80,intellect:90,combat:90,charisma:90},credits:50000,actionsRemaining:4,relationships:[],pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null});
const hires=(s:Life)=>c.jobs.filter(j=>j.faction==='independent_civilian'&&j.rankTier===1&&checkJobEligibility(s,j,c).eligible);
const later=(s:Life,years:number):Life=>({...s,age:s.age+years,currentYear:s.currentYear+years,yearsInCurrentJob:years,actionsRemaining:4});
test('actual interview briefs differ by profession and prepared offer seeds merit once on hire',()=>{
 const s=adult(); const job=hires(s).find(j=>/farm/i.test(j.title))??hires(s)[0];
 const different=hires(s).find(j=>interviewBrief(s,c,j,'practical').employer.specialty!==interviewBrief(s,c,job,'practical').employer.specialty)!;
 assert.ok(job&&different);
 const brief=interviewBrief(s,c,job,'practical');
 assert.notEqual(brief.detail,interviewBrief(s,c,different,'practical').detail);
 assert.equal(prepareCareerInterview({...s,age:2},job.id,c,'practical').careerNetwork,undefined);
 const prepared=prepareCareerInterview(s,job.id,c,'practical');
 assert.equal(prepared.credits,s.credits);assert.equal(prepared.actionsRemaining,s.actionsRemaining);
 assert.equal(prepareCareerInterview(prepared,different.id,c,'references'),prepared);
 const hired=applyForJob(prepared,job.id,c);assert.ok(hired.success,hired.message);
 assert.equal(hired.state.promotionMerit,brief.merit);
 assert.equal(careerNetwork(hired.state).interview?.used,true);
 assert.equal(activeEmployer(hired.state,c)?.id,brief.employer.id);
 const again=applyForJob(resignFromJob(hired.state,c),job.id,c);assert.ok(again.success);assert.equal(again.state.promotionMerit,0);
 assert.equal(careerNetwork(migrateCharacterState(hired.state)!).active?.id,brief.employer.id);
});
test('employer team retains named contacts across jobs and generates career opportunities',()=>{
 const s=adult(), job=hires(s)[0], other=hires(s).find(j=>interviewBrief(s,c,j,'practical').employer.specialty!==interviewBrief(s,c,job,'practical').employer.specialty)!;
 let hired=applyForJob(s,job.id,c).state;hired=meetWorkplaceTeam(hired,c).state;
 const boss=getWorkplaceRoster(hired).boss!;assert.ok(boss.workplaceEmployer);
 let aged=later(hired,2);const scene=careerNetworkStories(aged,c).find(v=>v.id.startsWith('career-network-'))!;
 assert.ok(scene&&scene.text.includes(activeEmployer(hired,c)!.name));
 const response=scene.choices.find(v=>v.id==='mentor')!; assert.ok(response.label.includes(boss.name));
 const next=response.run();assert.equal(next.actionsRemaining,aged.actionsRemaining-1);assert.ok((next.promotionMerit??0)>(aged.promotionMerit??0));
 assert.ok(!careerNetworkStories(next,c).some(v=>v.id.startsWith('career-network-')));
 let switched=applyForJob(next,other.id,c).state;
 assert.ok(switched.relationships.some(r=>r.id===boss.id));
 assert.equal(getWorkplaceRoster(switched).boss,undefined);
 switched=meetWorkplaceTeam(switched,c).state;
 assert.notEqual(getWorkplaceRoster(switched).boss?.id,boss.id);
});
test('specific local employment downturn permits actual severance and weak-review loss; no forced service release',()=>{
 const s=adult();const job=hires(s).find(j=>/farm/i.test(j.title))??hires(s)[0];let hired=applyForJob(s,job.id,c).state;
 hired=later(hired,2);const employer=activeEmployer(hired,c)!;
 const region=c.planets.find(p=>p.id===employer.planetId)?.region;
 const winds=opening(hired,c); // strong economic pressure from a real condition plus contracted sector jobs
 hired={...hired,winds:{...winds,regions:winds.regions.map(r=>r.name===region?{...r,jobs:0}:r)},
 livingGalaxy5:{...hired.livingGalaxy5!,worldConditions:{[employer.planetId]:{planetId:employer.planetId,planetName:'Coruscant',kind:'shortage',label:'Regional shortage',severity:'high',startedYear:hired.currentYear,expiresYear:hired.currentYear+2,priceMultiplier:1.3,salaryMultiplier:.7,travelRisk:10,rulingFactionId:'independent_civilian',rulingFactionName:'Independent',headline:'Shortage',summary:'Local shortage',causedBy:'test'}}}};
 assert.notEqual(syncCareerNetwork({...hired,careerNetwork:undefined},c).careerNetwork?.active,undefined);
 hired=syncCareerNetwork(hired,c);
 const scene=careerNetworkStories(hired,c).find(v=>v.id.startsWith('career-network-'))!;assert.ok(scene?.title.includes('Position review'));
 const retired=scene.choices.find(v=>v.id==='severance')!.run();assert.equal(retired.currentJobId,null);assert.equal(retired.credits,hired.credits+Math.round(job.salary*.15));assert.equal(retired.careerHistory.at(-1)?.endYear,hired.currentYear);
 assert.ok(!careerNetworkStories({...hired,age:2},c).some(v=>v.id.startsWith('career-network-')));
});
test('real former comrade returns after four years, uses same identity, never resurrects a fallen soldier and cannot repeat immediately',()=>{
 let s=adult();const m:MilitarySquadmateRecord={id:'crew',name:'Veteran Sol',species:'Human',role:'Officer',specialtyTrait:'Service',trust:75,tours:4,readyYear:s.currentYear,lastPost:'Coruscant',status:'ready'};
 s=preserveServicePerson(s,m);const id=servicePersonId(s,m);s=later(s,4);
 const reunion=careerNetworkStories(s,c).find(v=>v.id.startsWith('service-reunion-'))!;assert.ok(reunion?.title.includes('Veteran Sol'));
 const r=reunion.choices.find(v=>v.id==='reconnect')!.run();assert.equal(r.relationships.find(v=>v.id===id)?.affinity,83);assert.equal(r.relationships.length,s.relationships.length);
 assert.equal(r.factionId,s.factionId);assert.ok(!careerNetworkStories(r,c).some(v=>v.id.startsWith('service-reunion-')));
 assert.ok(!careerNetworkStories({...s,relationships:s.relationships.map(x=>({...x,alive:false}))},c).some(v=>v.id.startsWith('service-reunion-')));
});
test('prolonged low-merit downturn warns annually, then closes the actual post after two years',()=>{
 let s=adult();const job=hires(s).find(j=>/farm/i.test(j.title))??hires(s)[0];s=applyForJob(s,job.id,c).state;
 s={...later(s,2),promotionMerit:0};const employer=activeEmployer(s,c)!;const region=c.planets.find(p=>p.id===employer.planetId)?.region;
 const winds=opening(s,c);s={...s,winds:{...winds,regions:winds.regions.map(r=>r.name===region?{...r,jobs:0}:r)},
 livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{[employer.planetId]:{planetId:employer.planetId,planetName:'Coruscant',kind:'shortage',label:'Prolonged shortage',severity:'high',startedYear:s.currentYear,expiresYear:s.currentYear+5,priceMultiplier:1.35,salaryMultiplier:.65,travelRisk:10,rulingFactionId:'independent_civilian',rulingFactionName:'Independent',headline:'Shortage',summary:'Local shortage',causedBy:'test'}}}};
 const warned=syncCareerNetwork(s,c);assert.equal(careerNetwork(warned).notice?.year,s.currentYear);
 const wait=syncCareerNetwork({...later(warned,1),yearsInCurrentJob:3},c);assert.equal(wait.currentJobId,job.id);
 const closed=syncCareerNetwork({...later(wait,1),yearsInCurrentJob:4},c);assert.equal(closed.currentJobId,null);
 assert.equal(careerNetwork(closed).lastDisruption?.causeId,careerNetwork(warned).notice?.causeId);
 assert.equal(closed.credits,s.credits+Math.round(job.salary*.15));assert.equal(syncCareerNetwork(closed,c).credits,closed.credits);
});
test('employment ending clears employer-specific pay immediately but same employer continuity preserves it',()=>{
 const s=adult(),job=hires(s).find(j=>/farm/i.test(j.title))??hires(s)[0];
 const hired=meetWorkplaceTeam(applyForJob(s,job.id,c).state,c).state;
 const boss=getWorkplaceRoster(hired).boss!;
 const paid={...hired,workplace:{...hired.workplace!,salaryBonusPct:17}};
 assert.equal(syncCareerNetwork(paid,c).workplace?.salaryBonusPct,17);
 const resigned=resignFromJob(paid,c);
 assert.equal(activeEmployer(resigned,c),undefined);
 assert.equal(resigned.workplace?.salaryBonusPct,0);
 assert.equal(resigned.relationships.find(r=>r.id===boss.id)?.role,'Former supervisor');
 assert.equal(applyForJob(resigned,job.id,c).state.workplace?.salaryBonusPct,0);
});

test('a founder facing the same severe downturn is never laid off by their own employer',()=>{
 const s=adult(),job=hires(s).find(j=>getBusinessTierFromJobId(j.id)===1);
 assert.ok(job,'eligible company founder job');
 let founder=applyForJob(s,job.id,c).state;
 assert.equal(founder.currentJobId,job.id);
 founder={...later(founder,2),promotionMerit:0};
 const employer=activeEmployer(founder,c)!;
 const region=c.planets.find(p=>p.id===employer.planetId)?.region;
 const winds=opening(founder,c);
 founder={...founder,winds:{...winds,regions:winds.regions.map(r=>r.name===region?{...r,jobs:0}:r)},
 livingGalaxy5:{...founder.livingGalaxy5!,worldConditions:{[employer.planetId]:{planetId:employer.planetId,planetName:'Coruscant',kind:'shortage',label:'Prolonged shortage',severity:'high',startedYear:founder.currentYear,expiresYear:founder.currentYear+5,priceMultiplier:1.35,salaryMultiplier:.65,travelRisk:10,rulingFactionId:'independent_civilian',rulingFactionName:'Independent',headline:'Shortage',summary:'Local shortage',causedBy:'test'}}}};
 const reviewed=syncCareerNetwork(founder,c);
 assert.equal(careerNetwork(reviewed).notice,undefined);
 const stillOwner=syncCareerNetwork(later(reviewed,3),c);
 assert.equal(stillOwner.currentJobId,job.id);
 assert.equal(stillOwner.credits,founder.credits);
 assert.equal(stillOwner.businessEmpire,founder.businessEmpire);
});
