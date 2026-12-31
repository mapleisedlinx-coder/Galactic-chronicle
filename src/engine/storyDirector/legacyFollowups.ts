import type { CharacterState as Life } from '../types';
import type { Story } from '../lifeStories';
import { lifeDecisionBusy } from '../lifeAvailability';
import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { formatGalacticYear } from '../enginePrimitives';

type Kind = 'career' | 'project' | 'retirement' | 'public_service' | 'family_tie' | 'ambition';
type Choice = 'honor' | 'reform' | 'decline' | 'closure';
export interface LegacyFollowup {
  id: string;
  owner: string;
  parentId: string;
  parentName: string;
  sourceId: string;
  sourceYear: number;
  inheritedYear: number;
  kind: Kind;
  fact: string;
  resolved?: Choice;
  resolvedYear?: number;
}

const choices: Choice[] = ['honor', 'reform', 'decline', 'closure'];
const copy: Record<Kind, {title:string; labels:Record<Choice,string>; outcomes:Record<Choice,string>}> = {
 career: {title:'A different calling',labels:{
  honor:'Keep their work in mind when pursuing your own qualifications',
  reform:'Explore another career while learning from their experience',
  decline:'Set the expectation of a family career aside',
  closure:'Keep the record without a career commitment',
 },outcomes:{
  honor:'You intend to honor their work through your own earned qualifications.',
  reform:'You recorded a different calling; their experience informs it without determining it.',
  decline:'You declined any expectation that the family career must continue.',
  closure:'You preserved the professional record without creating a new career goal.',
 }},
 project: {title:'The project beyond one life',labels:{
  honor:'Remember the promise; review any lawful house or property options separately',
  reform:'Record what you would change if you ever gain authority',
  decline:'Choose not to take on the project',
  closure:'Retain the historical record only',
 },outcomes:{
  honor:'You recorded an intention to respect the original project. No payment or ownership changed.',
  reform:'You noted that future work must consider the current owners and affected people; no plan was enacted.',
  decline:'You chose not to assume responsibility for the project.',
  closure:'You archived the project without assuming a duty or a property claim.',
 }},
 retirement: {title:'The years after a calling',labels:{
  honor:'Preserve the retirement story as a family letter',
  reform:'Plan your own balance of work and family',
  decline:'Set aside their retirement example',
  closure:'Keep the letter in the family archive',
 },outcomes:{
  honor:'You preserved the example of a life that extended beyond a job.',
  reform:'You intend to make your own decisions about work and rest.',
  decline:'You chose not to model your own life on their retirement.',
  closure:'You retained the retirement record without promises.',
 }},
 public_service: {title:'A record of public responsibility',labels:{
  honor:'Keep the recorded contribution in view',
  reform:'Question what was left unresolved and look for lawful avenues later',
  decline:'Do not adopt their public commitments',
  closure:'Archive the record without taking a position',
 },outcomes:{
  honor:'You preserved the contribution as historical testimony, not a public appointment.',
  reform:'You noted the need for current evidence and authority before taking any action.',
  decline:'You declined to inherit political or institutional commitments.',
  closure:'You closed your reflection; the original public record is unchanged.',
 }},
 family_tie: {title:'An unfinished family connection',labels:{
  honor:'Respect the people involved; review living ties separately',
  reform:'Record a hope for reconciliation without assuming an obligation',
  decline:'Keep your own boundaries',
  closure:'Archive the earlier disagreement without claiming to resolve it',
 },outcomes:{
  honor:'You recorded respect for the relationship. Nobody was contacted or promised anything.',
  reform:'You recorded a hope for reconciliation, subject to the actual people and circumstances.',
  decline:'You chose to keep your own boundaries and did not assume another person’s feelings.',
  closure:'You closed your reflection, not the underlying family dispute.',
 }},
 ambition: {title:'What the previous life wanted',labels:{
  honor:'Reflect on their ambition without copying their progress',
  reform:'Choose a different direction when your own ambition journal is available',
  decline:'Let their aspiration belong to their life alone',
  closure:'Keep the aspiration as a historical record',
 },outcomes:{
  honor:'You preserved the reason their ambition mattered.',
  reform:'You intend to define your own goals through your own choices.',
  decline:'You released any inherited expectation, without revising the earlier record.',
  closure:'You kept the earlier aspiration in the archive, unscored.',
 }},
};

/** One bounded, factual prompt per qualifying predecessor record, not a gift or a repeatable reward. */
export function inheritLegacyFollowups(parent: Life, child: Life): LegacyFollowup[] {
 const result: LegacyFollowup[] = [];
 const add=(kind:Kind, sourceId:string, sourceYear:number, fact:string)=>{
   if (!sourceId || !Number.isSafeInteger(sourceYear) || sourceYear > parent.currentYear || !fact.trim()) return;
   result.push({id:'legacy/'+kind+'/'+parent.id+'/'+sourceId,owner:child.id,parentId:parent.id,parentName:parent.name,
      sourceId,sourceYear,inheritedYear:child.currentYear+1,kind,fact:fact.slice(0,900)});
 };
 const arc=parent.careerArcs?.owner===parent.id
   ? parent.careerArcs.arcs.filter(a=>a.closedReason==='completed'&&a.receipts.length).sort((a,b)=>b.receipts.at(-1)!.year-a.receipts.at(-1)!.year)[0]
   : undefined;
 if(arc) {
   const receipt=arc.receipts.at(-1)!;
   add('career',arc.id,receipt.year,parent.name+' served as '+arc.origin.jobTitle+'. '+receipt.summary);
 }
 else {
   const job=parent.careerHistory.filter(j=>j.yearsServed>0).at(-1);
   if(job) add('career',job.jobId+'/'+job.startYear,job.startYear,parent.name+' worked as '+job.title+'.');
 }
 const grant=parent.bloodlines?.grants.find(g=>g.generation===(parent.generation??1));
 if(grant) add('project','house/'+grant.wing+'/'+grant.year+'/'+grant.contact,grant.year,
   parent.name+' recorded a house project with '+grant.patron+' (recorded status: '+grant.phase+'). The record does not establish that you own it.');
 if(parent.retirement) {
   add('retirement','retirement/'+parent.retirement.retiredYear,parent.retirement.retiredYear,
      parent.name+' recorded retirement from '+parent.retirement.formerJobTitle+'.');
 }
 const milestone=parent.milestoneArchive?.owner===parent.id
   ? parent.milestoneArchive.entries.find(m=>m.type==='faction'&&/settlement|review|public|reform|confidence/i.test(m.title))
   : undefined;
 if(milestone) add('public_service',milestone.id,milestone.year,milestone.title+'. '+milestone.body);
 const tie=parent.dynastyLegacy?.inheritedTies.find(t=>t.status==='active'||t.status==='escalated');
 if(tie) add('family_tie',tie.id,tie.originYear,tie.name+' — '+tie.reason+' (recorded status: '+tie.status+').');
 else {
   const person=parent.relationships.find(r=>r.alive!==false&&/parent|sibling|child|spouse|partner/i.test(r.role)&&r.affinity<30);
   if(person) add('family_tie',person.id,parent.currentYear,parent.name+' recorded a strained relationship with '+person.name+' ('+person.role+').');
 }
 const ambition=parent.personalAmbition?.owner===parent.id ? parent.personalAmbition.active??parent.personalAmbition.history.at(-1):undefined;
 if(ambition) add('ambition',ambition.id,ambition.startedYear,parent.name+' recorded a personal ambition: '+ambition.goal+'.');
 return result;
}
export function readLegacyFollowups(raw: unknown, owner: string, year: number):LegacyFollowup[] {
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>();
 return raw.filter((x):x is LegacyFollowup=>{
   if(!x||typeof x!=='object'||x.owner!==owner||typeof x.id!=='string'||x.id.length>800||seen.has(x.id)||
    typeof x.parentId!=='string'||x.parentId===owner||typeof x.sourceId!=='string'||
    typeof x.parentName!=='string'||typeof x.fact!=='string'||x.fact.length>900||
    !Object.hasOwn(copy,x.kind)||x.id!=='legacy/'+x.kind+'/'+x.parentId+'/'+x.sourceId||
    !Number.isSafeInteger(x.sourceYear)||!Number.isSafeInteger(x.inheritedYear)||x.sourceYear>x.inheritedYear||x.inheritedYear>year+1||
    (x.resolved!==undefined&&(!choices.includes(x.resolved)||!Number.isSafeInteger(x.resolvedYear)||x.resolvedYear<x.inheritedYear||x.resolvedYear>year)))return false;
   seen.add(x.id);return true;
 }).slice(0,6);
}
const enabled=(s:Life)=>s.age>=8&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
export function resolveLegacyFollowup(s:Life,id:string,choice:Choice,expectedYear:number,expectedOwner:string,expectedTimeline:string|null):Life {
 const b=s.storyDirector;
 if(!enabled(s)||s.id!==expectedOwner||(s.timeline?.id??null)!==expectedTimeline||s.currentYear!==expectedYear||
    !b||b.owner!==s.id||!choices.includes(choice))return s;
 const item=b.legacyFollowups?.find(v=>v.id===id&&v.owner===s.id&&!v.resolved&&s.currentYear>=v.inheritedYear);
 if(!item)return s;
 const text=copy[item.kind].outcomes[choice];
 const next={...s,storyDirector:{...b,legacyFollowups:b.legacyFollowups!.map(v=>v.id===id?{...v,resolved:choice,resolvedYear:s.currentYear}:v)}};
 return {...next,chronicle:prependChronicle(makeChronicle(next,'director-legacy-followup','life',copy[item.kind].title,text+' Source: '+item.fact),next.chronicle)};
}
export function legacyFollowupStories(s:Life):Story[] {
 if(!enabled(s)||s.storyDirector?.owner!==s.id)return [];
 return (s.storyDirector.legacyFollowups??[]).filter(x=>x.owner===s.id&&!x.resolved&&x.inheritedYear<=s.currentYear).slice(0,1).map(item=>{
   const variant=copy[item.kind];
   return {id:item.id,title:variant.title,text:item.fact+' Recorded in '+formatGalacticYear(item.sourceYear)+'. You may reflect on this history without inheriting authority, money, obligations, or qualifications.',
    priority:1,cause:'From '+item.parentName,locationId:s.currentPlanetId,
    choices:choices.map(choice=>({id:choice,label:variant.labels[choice],detail:'Free · records your own reflection only',run:(latest?:Life)=>resolveLegacyFollowup(latest??s,item.id,choice,s.currentYear,s.id,s.timeline?.id??null)}))};
 });
}
