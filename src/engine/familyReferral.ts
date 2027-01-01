import type {CharacterState as Life, GameCatalog, JobData, RelationshipRecord as Person} from './types';
import {getJobArchetype} from './careerCategories';
import {getMeritSpecialty, type MeritSpecialty} from './simulation/jobMeritProfiles';
import {difficultyPolicy} from './difficulty';
import {identityFor} from './people/personality';
import {isLivingSpouseRelationship} from './personal/relationships';
import type {ContactTrack} from './contactLives';
import {lifeDecisionBusy} from './lifeAvailability';
import type {CareerNetwork} from './careerNetwork';

export interface FamilyReferralTicket {
 owner:string; route:string; year:number; eraId:string; planetId:string; factionId:string; jobId:string;
 priorJobId:string|null; priorAppointment:string; contactId:string; identityKey:string;
 careerFactYear:number; occupation:string; track:ContactTrack; merit:number; affinityCost:number;
}
export interface FamilyReferralReceipt {owner:string; year:number; jobId:string; contactId:string; merit:number}
const civilian:Partial<Record<ContactTrack,readonly MeritSpecialty[]>>={
 technical:['engineering','droids','forging','salvage'], trade:['trade','logistics','finance','agriculture','hospitality'],
 care:['medicine','research'], creative:['media'],
};
export const FAMILY_REFERRAL_AP_KEY='career-family-referral';
const validText=(value:unknown,max=512):value is string=>typeof value==='string'&&value.length>0&&value.length<=max;
/** The annual AP ledger resets at age-up. Require the exact action-use marker
 * it records even under unlimited actions; it is a local consistency check, not
 * cryptographic proof against arbitrary save editing. */
export const paidFamilyReferral=(s:Life)=>s.annualApLedger?.actionUsage?.[FAMILY_REFERRAL_AP_KEY]===1;
export function readFamilyReferralReceipt(s:Life,raw:unknown):FamilyReferralReceipt|undefined{
 if(!raw||typeof raw!=='object')return;
 const r=raw as FamilyReferralReceipt;
 if(r.owner!==s.id||!Number.isSafeInteger(r.year)||r.year>s.currentYear||r.year<s.currentYear-s.age||
    !validText(r.jobId)||!validText(r.contactId)||![6,7,8].includes(r.merit)||
    !s.careerHistory.some(h=>h&&h.jobId===r.jobId&&h.startYear===r.year&&h.rankTier>=1&&h.rankTier<=2&&h.source!=='sovereign-scenario'&&h.promoted!==true))return;
 return {owner:r.owner,year:r.year,jobId:r.jobId,contactId:r.contactId,merit:r.merit};
}
export const familyReferralRedeemed=(s:Life)=>s.careerNetwork?.owner===s.id&&
 (s.careerNetwork.familyReferralUsed===true||!!readFamilyReferralReceipt(s,s.careerNetwork.familyReferralReceipt));
const closeKin=(r:Person)=>r.isChild||['Child','Son','Daughter','Parent','Guardian','Mother','Father','Sibling','Brother','Sister','Grandparent','Grandmother','Grandfather','Grandchild'].includes(r.role)||isLivingSpouseRelationship(r);
const priorAppointment=(s:Life)=>JSON.stringify([s.currentJobId,s.yearsInCurrentJob,s.careerNetwork?.active?.id,s.careerHistory.map(h=>[h.jobId,h.startYear,h.endYear])]);
const terms=(s:Life)=>({casual:{merit:8,affinityCost:3},standard:{merit:7,affinityCost:4},hard:{merit:7,affinityCost:5},survival:{merit:6,affinityCost:6}}[difficultyPolicy(s).mode]);
/** Existing autonomous career records, not a prestigious family name or inferred employer. */
export function familyReferralCandidates(s:Life,c:GameCatalog,job:JobData):{person:Person;ticket:FamilyReferralTicket}[]{
 if(s.age<18||lifeDecisionBusy(s)||s.pendingProceduralEvent||s.sandboxRules?.challenge!=null||
   familyReferralRedeemed(s)||
   s.currentJobId===job.id||job.rankTier>2||job.rankTier<1||
   !job.era.includes(s.eraId)||!c.planets.some(p=>p.id===s.currentPlanetId)||
   !(job.faction==='independent_civilian'||job.civilianInstitution)||
   !['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(job)))return [];
 const specialty=getMeritSpecialty(job,getJobArchetype(job));
 const out:{person:Person;ticket:FamilyReferralTicket}[]=[];
 for(const person of s.relationships){
  const p=person.autonomousLife,b=person.personalBond,identityKey=identityFor(person).key;
  if(!closeKin(person)||person.alive!==true||person.detained||person.sharedLife?.estranged||
    !Number.isInteger(person.age)||(person.age??0)<18||person.currentPlanetId!==s.currentPlanetId||
    !Number.isFinite(person.affinity)||person.affinity<80||!p||p.contactId!==person.id||p.lastYear!==s.currentYear||
    !Number.isSafeInteger(p.careerStep)||p.careerStep<2||p.careerStep>4||!Number.isSafeInteger(p.yearsInRole)||p.yearsInRole<2||
    !(civilian[p.track]?.includes(specialty))||!person.occupation||p.posting||!(p.income>0)||
    !b||b.owner!==s.id||b.contactId!==person.id||b.identityKey!==identityKey||b.trust<78||b.grievance>20||
    !Number.isFinite(b.trust)||!Number.isFinite(b.grievance)||!Number.isSafeInteger(b.lastMeaningfulYear)||b.lastMeaningfulYear>s.currentYear||
    !Array.isArray(b.memory)||!b.memory.some(m=>Number.isSafeInteger(m.year)&&m.year<=s.currentYear&&m.year>=s.currentYear-8&&!!m.kind&&!!m.text)||
    s.relationships.filter(r=>r.id===person.id).length!==1||s.relationships.filter(r=>identityFor(r).key===identityKey).length!==1)continue;
  const fact=Array.isArray(p.history)&&p.history.find(h=>h.kind==='career'&&Number.isSafeInteger(h.year)&&
    h.year>=s.currentYear-p.yearsInRole-1&&h.year<=s.currentYear-2&&typeof h.text==='string'&&
    (h.text.endsWith(' earned a new position as '+person.occupation+'.')||h.text.endsWith(' is now working as '+person.occupation+'.')));
  if(!fact)continue;
  out.push({person,ticket:{owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,eraId:s.eraId,planetId:s.currentPlanetId,
   factionId:s.factionId,jobId:job.id,priorJobId:s.currentJobId,priorAppointment:priorAppointment(s),
   contactId:person.id,identityKey,careerFactYear:fact.year,occupation:person.occupation,track:p.track,...terms(s)}});
 }
 return out.sort((a,b)=>b.person.affinity-a.person.affinity||a.person.id.localeCompare(b.person.id));
}
export function validFamilyReferral(s:Life,c:GameCatalog,job:JobData,ticket:FamilyReferralTicket|undefined){
 if(!ticket||!paidFamilyReferral(s)||!readFamilyReferralTicket(s,ticket))return undefined;
 return familyReferralCandidates(s,c,job).find(x=>Object.keys(x.ticket).every(k=>x.ticket[k as keyof FamilyReferralTicket]===ticket[k as keyof FamilyReferralTicket]));
}

function readFamilyReferralTicket(s:Life,raw:unknown):FamilyReferralTicket|undefined{
 if(!raw||typeof raw!=='object')return;
 const t=raw as FamilyReferralTicket,price=terms(s);
 if(t.owner!==s.id||t.route!==(s.timeline?.id??s.id)||t.year!==s.currentYear||t.eraId!==s.eraId||t.planetId!==s.currentPlanetId||t.factionId!==s.factionId||
    t.priorJobId!==s.currentJobId||t.priorAppointment!==priorAppointment(s)||
    !validText(t.jobId)||!validText(t.contactId)||!validText(t.identityKey)||!validText(t.occupation)||
    !Object.hasOwn(civilian,t.track)||!Number.isSafeInteger(t.careerFactYear)||t.careerFactYear>s.currentYear-2||t.careerFactYear<s.currentYear-s.age||
    t.merit!==price.merit||t.affinityCost!==price.affinityCost)return;
 return {owner:t.owner,route:t.route,year:t.year,eraId:t.eraId,planetId:t.planetId,factionId:t.factionId,jobId:t.jobId,
  priorJobId:t.priorJobId,priorAppointment:t.priorAppointment,contactId:t.contactId,identityKey:t.identityKey,occupation:t.occupation,
  track:t.track,careerFactYear:t.careerFactYear,merit:t.merit,affinityCost:t.affinityCost};
}
/** Normalize only the new family fields without changing legacy ordinary
 * interviews, employment notices or career records. A malformed family ticket
 * consumes its existing annual preparation slot but cannot grant merit. */
export function restoreFamilyReferral(s:Life,rawApMarker:unknown):CareerNetwork|undefined{
 const n=s.careerNetwork;
 if(!n||typeof n!=='object'||n.owner!==s.id)return n;
 const receipt=readFamilyReferralReceipt(s,n.familyReferralReceipt);
 const used=n.familyReferralUsed===true||!!receipt;
 const i=n.interview;
 if(i?.approach!=='family'&&!Object.hasOwn(n,'familyReferralUsed')&&!Object.hasOwn(n,'familyReferralReceipt'))return n;
 if(i?.approach!=='family')return {...n,familyReferralUsed:used||undefined,familyReferralReceipt:receipt};
 if(!Number.isSafeInteger(i.year)||i.year>s.currentYear||!validText(i.jobId))return {...n,interview:undefined,familyReferralUsed:used||undefined,familyReferralReceipt:receipt};
 const t=!used&&(i.used===undefined||i.used===false)&&rawApMarker===1&&paidFamilyReferral(s)?readFamilyReferralTicket(s,i.familyReferral):undefined;
 const ticket=t&&i.jobId===t.jobId&&i.year===s.currentYear&&i.merit===t.merit&&i.employer&&typeof i.employer==='object'&&
    i.employer.planetId===s.currentPlanetId&&validText(i.employer.id)?t:undefined;
 return {...n,familyReferralUsed:used||undefined,familyReferralReceipt:receipt,
  interview:{...i,used:i.used===true||!ticket,familyReferral:ticket}};
}
