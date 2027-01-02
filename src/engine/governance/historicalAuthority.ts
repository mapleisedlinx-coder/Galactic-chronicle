import type {CharacterState,GameCatalog,JobData} from '../types';
import {isScenarioCurrentJob,sovereignAppointment} from '../sovereignScenario/model';
import {resolvePlanetFactionController} from '../planetController';
import {AGE_GATES,isJobAgeEligible} from '../ageAndRoleGates';
import {verifiedCareerStation,careerAttendanceForJob} from '../careerStationCore';
import {catalogForCharacter,findJobInStateOrCatalog} from './registry';
import {isElectedOfficeJobId} from '../elections/office';
import {heldOfficeJurisdictionLock} from '../elections/jurisdiction';
import {getElectionCatalog} from '../elections/rules';
import {readApexProof,getApexPromotionGate} from './apexProof';
import {difficultyPolicy} from '../difficulty';

/** Career rank is not itself power over history. Only a real, current
 * institutional appointment in the person's polity supplies historical command. */
export function historicalAppointment(s:CharacterState,raw:GameCatalog){
 if(!s.alive||s.prison||s.retirement||s.age<AGE_GATES.SENATE_FLOOR_POLITICS||isScenarioCurrentJob(s))return;
 const c=catalogForCharacter(raw,s),job=findJobInStateOrCatalog(s,c,s.currentJobId);
 if(!job||job.civilianInstitution||job.faction==='independent_civilian'||job.faction!==s.factionId||!isJobAgeEligible(s.age,job))return;
 const station=verifiedCareerStation(s,c,job);
 if(!station||careerAttendanceForJob(s,c,job).unpaidAway)return;
 if(isElectedOfficeJobId(job.id)){
   const office=s.electionState?.heldOffice,def=office&&getElectionCatalog(c).tiers.find(t=>t.id===office.tierId&&t.tierNumber===office.tierNumber);
   if(!office||!def||office.owner!==s.id||office.route!==(s.timeline?.id??s.id)||office.linkedJobId!==job.id||!office.inductedAsJob||
       (office.unlockedPoliticalRankTier??0)>def.unlockedPoliticalRankTier||job.rankTier>(office.unlockedPoliticalRankTier??0)||office.termYearsLeft>office.termYears||
       heldOfficeJurisdictionLock(s,c,office))return;
 }
 return {job,station,tier:Math.max(0,Math.min(20,job.rankTier))};
}

/** Governing authority is separate from a rank label and from the earned right
 * to rewrite history. A direct constitutional start governs its verified seat
 * immediately, but never supplies inherited or historical career evidence. */
export function governingAppointment(s:CharacterState,raw:GameCatalog){
 const c=catalogForCharacter(raw,s);
 const scenario=sovereignAppointment(s,c);
 const organic=scenario?undefined:historicalAppointment(s,c);
 const job=scenario?.job??organic?.job;
 const station=organic?.station??(scenario?verifiedCareerStation(s,c,scenario.job):undefined);
 if(!job||!station||!s.alive||s.prison||s.retirement||s.age<AGE_GATES.SENATE_FLOOR_POLITICS||job.faction!==s.factionId||s.currentPlanetId!==station.employer.planetId||s.world?.collapsed.includes(job.faction))return;
 const site=c.planets.find(p=>p.id===station.employer.planetId);
 const overrides=s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.planetControlOverrides;
 if(!site||!c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(job.faction)||(!Object.hasOwn(site.controlling_faction_by_era??{},s.eraId)&&!Object.hasOwn(overrides??{},site.id))||resolvePlanetFactionController(site,s.eraId,overrides)!==job.faction)return;
 return {job,station,tier:Math.max(0,Math.min(20,job.rankTier)),siteId:site.id,polity:job.faction,source:scenario?'scenario' as const:'earned' as const};
}
/** No title grants every world. An actual local seat plus explicitly recorded
 * retained founding jurisdictions are the only supported governing sites. */
export function governingSiteIds(s:CharacterState,c:GameCatalog):string[]{
 const a=governingAppointment(s,c);if(!a)return [];
 const sites=[a.siteId],alt=s.galacticState?.activeAlternateEra,scope=alt?.foundingScope;
 if(a.source==='earned'&&alt&&scope&&scope.sourceId===alt.id&&scope.eraId===s.eraId&&scope.factionId===a.polity&&scope.year===alt.divergedYear&&scope.year<=s.currentYear&&Array.isArray(scope.worldIds)&&alt.rulingFactionId===a.polity&&alt.sovereignClaimed!==false&&!alt.preservedOnly){
  for(const id of scope.worldIds){const world=c.planets.find(p=>p.id===id);if(world&&s.galacticState?.planetControlOverrides?.[id]===a.polity&&resolvePlanetFactionController(world,s.eraId,s.galacticState?.planetControlOverrides)===a.polity)sites.push(id);}
 }
 return [...new Set(sites)];
}
/** Recognized ruler/major sovereign command, not a low-grade local office.
 * The present scenario matrix has two exact authored constitutional seats. */
export function isGoverningRuler(s:CharacterState,c:GameCatalog):boolean{
 const a=governingAppointment(s,c);return !!a&&(a.source==='scenario'||a.tier>=15||a.job.id==='nr_pol_supreme_chancellor'||s.electionState?.heldOffice?.tierId==='supreme'&&isElectedOfficeJobId(a.job.id));
}
/** New transfers require actual earned Apex intervention and a current, dated,
 * faction-connected contested site, not merely a known rival planet. */
export function governingContestedSiteIds(s:CharacterState,c:GameCatalog):string[]{
 const a=governingAppointment(s,c);if(!a||a.source!=='earned'||historicalApexGate(s,c).lock||s.sandboxRules?.history==='fixed')return [];
 const contested=new Set((s.galacticState?.activeCrises??[]).filter(x=>x.eraId===s.eraId&&Number.isSafeInteger(x.startedYear)&&x.startedYear<=s.currentYear&&Number.isSafeInteger(x.totalYears)&&x.totalYears>0&&s.currentYear<x.startedYear+x.totalYears&&x.yearsElapsed<x.totalYears&&(x.challengerFactionId===a.polity||x.defenderFactionId===a.polity)).flatMap(x=>x.worldsAtStake.map(w=>w.planetId)));
 return c.planets.filter(p=>contested.has(p.id)&&(Object.hasOwn(p.controlling_faction_by_era??{},s.eraId)||Object.hasOwn(s.galacticState?.planetControlOverrides??{},p.id))&&resolvePlanetFactionController(p,s.eraId,s.galacticState?.planetControlOverrides)!==a.polity).map(p=>p.id).sort();
}
export interface HistoricalApexGate {
 tier:number;count:number;required:number;years:number;requiredYears:number;substantial:boolean;lock?:string;
}
/** Historical interventions require newly proven work at this grade, including
 * a substantial distinct outcome and sustained actual service; old passive ranks
 * and pre-receipt legacy outcomes are retained as history rather than authority. */
export function historicalApexGate(s:CharacterState,c:GameCatalog):HistoricalApexGate{
 const a=historicalAppointment(s,c),tier=a?.tier??0,policy=difficultyPolicy(s);
 const base=getApexPromotionGate(s,Math.max(15,tier),c,a?.job);
 const outcomes=a&&tier>=15?(readApexProof(s,c,a.job)?.outcomes??[]).filter(o=>!!o.evidence):[];
 const count=new Set(outcomes.map(o=>o.id)).size,years=new Set(outcomes.map(o=>o.year)).size,substantial=outcomes.some(o=>o.substantial);
 const required=base.required,requiredYears=Math.max(base.requiredYears,policy.mode==='casual'?1:2);
 const lock=!a?'A verified current institutional appointment in your polity is required.':tier<15?'Apex Tier 15+ is required to steer galactic canon.':
  count<required||!substantial||years<requiredYears||s.yearsInCurrentJob<1||s.currentYear<=a.station.startedYear?
   'Earn current-grade historical mandate work: '+count+'/'+required+' distinct successful outcomes, '+years+'/'+requiredYears+' separate service years, '+(substantial?'substantial work recorded':'substantial work required')+'; complete at least one service year.':undefined;
 return {tier,count,required,years,requiredYears,substantial,lock};
}
export function historicalThroneCost(job:JobData|undefined):number{
 return Math.max(5000,Math.round(((job?.salary??1500)*.6)/100)*100);
}
