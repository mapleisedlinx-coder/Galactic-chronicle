import {simulationIdentityKey} from '../replay/model';
import { inheritLegacyFollowups, legacyFollowupStories, readLegacyFollowups } from './legacyFollowups';
import { actionCostLabel } from '../actionCostLabel';
import { bondFor,recordPersonInteraction,personBondLabel } from '../people/personality';
import type { CharacterState as Life, GameCatalog, RelationshipRecord, JobData } from '../types';
import type { Story, Response } from '../lifeStories';
import { storySeeds, seedById, type Seed } from './content';
import type { DirectorArc, DirectorBook, DirectorChoice, DirectorOrigin, DirectorChapter } from './model';
import { getJobById } from '../catalogIndex';
import { professionFor } from '../lifePath';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints, spendActionPoint } from '../actionPoints';
import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { applyScaledStatMods } from '../statGrowth';
import { formatGalacticYear, clamp } from '../enginePrimitives';
import { getThreadMeta } from '../divergence/threads';
import { recordDivergenceInput } from '../divergence/signals';
import { localTimelineShock, threadExistsInEra } from '../divergence/context';
import { planetEconomy,liveMarkets } from '../regions';

const options:DirectorChoice[]=['support','independent','decline','relief'];
const hash=(v:string)=>{let n=2166136261;for(const c of v)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
export const directorStoryId=(a:DirectorArc)=>'director-'+a.seedId+'-'+a.chapters.length+'-'+hash(a.id).toString(36);
export const directorBook=(s:Life):DirectorBook=>s.storyDirector?.owner===s.id?s.storyDirector:{owner:s.id,arcs:[],seen:[],offered:{}};
const enabled=(s:Life)=>s.age>=6&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
function currentJob(s:Life,c:GameCatalog):JobData|undefined {
 const j=getJobById(c,s.currentJobId);
 return j&&isJobAgeEligible(s.age,j)&&j.era.includes(s.eraId)&&j.faction===s.factionId?j:undefined;
}
function living(s:Life,r:RelationshipRecord) {
 return r.alive!==false&&!r.detained&&!r.sharedLife?.estranged&&r.affinity>=20&&r.id!==s.id;
}
function personFor(s:Life,seed:Seed) {
 const role = (r:RelationshipRecord) => seed.kind==='profession'?/cowork|mentor|colleague|comrade|partner/i.test(r.role):
   seed.kind==='youth'?/friend|sibling|classmate|parent|guardian/i.test(r.role):
   seed.kind==='home'?/friend|family|spouse|parent|guardian|sibling|child/i.test(r.role):true;
 return s.relationships.filter(r=>living(s,r)&&role(r)&&(seed.kind!=='profession'||(r.age??0)>=18))
  .sort((a,b)=>Number((b.currentPlanetId??b.birthPlanetId)===s.currentPlanetId)-Number((a.currentPlanetId??a.birthPlanetId)===s.currentPlanetId)||b.affinity-a.affinity||a.id.localeCompare(b.id))[0];
}
function historyOrigins(s:Life,c:GameCatalog):DirectorOrigin[] {
 if(s.sandboxRules?.history==='fixed')return [];
 const div=s.divergenceEngine;
 if(!div)return [];
 const origins:DirectorOrigin[]=[];
 // The player may have enacted it, be living on the world affected, have an
 // actual contact there, or belong to the institution that caused the shift.
 for(const r of div.ripples??[]){
   if(!r.active||r.enactedYear>s.currentYear||!threadExistsInEra(r.threadId,s.eraId))continue;
   const local=r.planetId===s.currentPlanetId||r.affectedPlanetIds?.includes(s.currentPlanetId);
   const contact=s.relationships.some(p=>living(s,p)&&(p.currentPlanetId===r.planetId||!!p.currentPlanetId&&r.affectedPlanetIds?.includes(p.currentPlanetId)));
   const actor=r.actorId===s.id;
   const affiliated=!!r.actorFactionId&&r.actorFactionId===s.factionId&&s.factionId!=='independent_civilian';
   if(!local&&!contact&&!actor&&!affiliated)continue;
   const location=c.planets.find(p=>p.id===r.planetId)?.name;
   const when=formatGalacticYear(r.enactedYear);
   origins.push({sourceId:r.id,label:r.title,threadId:r.threadId,affectedPlanet:local?s.currentPlanetId:r.planetId,actor:r.actorName,actorId:r.actorId,actorFactionId:r.actorFactionId,
    text:(r.automated?'Independent institutions settled this current':actor?'Your decision entered the historical record':r.actorName?r.actorName+' enacted this settlement':'This settlement entered the historical record')+' in '+when+(location?' around '+location:'')+'. '+r.summary+(r.catalystSummary?' Earlier cause: '+r.catalystSummary:'')});
 }
 for(const m of div.splinters??[]){
   if(m.activeEraId!==s.eraId||m.strength<25||!threadExistsInEra(m.linkedThreadId,s.eraId)||origins.some(o=>o.threadId===m.linkedThreadId))continue;
   if(m.homeworldId!==s.currentPlanetId&&!s.relationships.some(p=>living(s,p)&&p.currentPlanetId===m.homeworldId))continue;
   origins.push({sourceId:m.id,label:m.name,threadId:m.linkedThreadId,affectedPlanet:m.homeworldId,
     text:m.name+' is '+m.posture+' around '+m.homeworldName+'. It formed in '+formatGalacticYear(m.foundedYear)+': '+m.foundingCause+'.'});
 }
 // Your own real deeds can lead to personal callbacks even before a global fork.
 for(const l of div.inputLog){
   if(l.actor!=='player'||l.actorId!==s.id||l.generation!==(s.generation??1)||l.source==='personal_story'||l.pressureDelta<=0||s.currentYear-l.year>6||l.year>s.currentYear||!threadExistsInEra(l.threadId,s.eraId)||origins.some(o=>o.threadId===l.threadId))continue;
   if(l.planetId!==s.currentPlanetId&&l.factionId!==s.factionId)continue;
   origins.push({sourceId:l.id,label:getThreadMeta(l.threadId).label,threadId:l.threadId,
     actorId:s.id,actorFactionId:s.factionId,text:'Your recorded choice in '+formatGalacticYear(l.year)+': '+l.summary+' The issue is still developing; this is not a completed historical fork.'});
 }
 return origins;
}
function match(s:Life,c:GameCatalog,seed:Seed,job:JobData|undefined,origins:DirectorOrigin[]):DirectorOrigin|false|true {
 if(s.age<seed.minAge)return false;
 switch(seed.kind){
 case 'profession':return !!job&&professionFor(job)===seed.match;
 case 'era':return s.eraId===seed.match;
 case 'planet':
   if(seed.match==='alderaan'&&s.currentYear>=0&&!s.canonDivergences?.some(r=>r.flashpointId==='save_alderaan_fracture_tarkin'))return false;
   if(seed.match==='kamino'&&s.currentYear>=-19)return false;
   return s.currentPlanetId===seed.match;
 case 'faction':return seed.match===s.factionId&&!!c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(seed.match);
 case 'species':return s.speciesId===seed.match;
 case 'divergence':return origins.find(o=>o.threadId===seed.match)??false;
 case 'youth':return s.age<=17;
 case 'home':return true;
 }
}

function offer(s:Life,c:GameCatalog,b:DirectorBook):DirectorArc|undefined {
 if(s.age<6||!s.alive||s.prison||s.sandboxRules?.challenge!=null||b.arcs.filter(a=>!a.closed).length>=3)return;
 if(b.offerYear===s.currentYear&&b.offer)return b.offer;
 if(b.lastDecisionYear===s.currentYear||b.arcs.some(a=>a.chapters.length&&s.currentYear-a.startedYear<2))return;
 const job=currentJob(s,c),origins=historyOrigins(s,c);
 const loc=c.planets.find(p=>p.id===s.currentPlanetId);
 if(!loc)return;
 const quote=planetEconomy(s,c,loc.id);
 const candidates=storySeeds.flatMap(seed=>{
   const eligible=match(s,c,seed,job,origins);
   if(!eligible)return [];
   const origin=eligible===true?undefined:eligible;
   const key=origin?seed.id+'/'+origin.sourceId:seed.id;
   if(b.seen.includes(key)||b.arcs.some(a=>a.seedId===seed.id&&(!a.closed||!origin||a.origin?.sourceId===origin.sourceId))||
      (b.offered[key]!==undefined&&s.currentYear-b.offered[key]<4))return [];
   // Story AI: actual historical exposure outranks background stories; age,
   // profession, family and place bring specific options into the pool.
   const weights:Record<Seed['kind'],number>={divergence:95,profession:52,youth:60,era:48,planet:50,faction:44,species:39,home:30};
   const person=personFor(s,seed);
   let weight=weights[seed.kind]+(person?6:0);
   if(seed.kind==='planet'&&quote.severity>=15)weight+=16;
   if(seed.kind==='profession'&&job&&s.storySaga?.careers[professionFor(job)]?.scar)weight+=8;
   if(seed.kind==='home'&&s.stats.morale<45)weight+=20;
   if(seed.kind==='divergence'&&origin?.affectedPlanet===loc.id)weight+=20;
   // Avoid repeated kinds while a similar arc is still unfolding.
   if(b.arcs.some(a=>!a.closed&&seedById.get(a.seedId)?.kind===seed.kind))weight-=35;
   const random=hash(simulationIdentityKey(s)+'/'+s.currentYear+'/'+seed.id+'/'+(origin?.sourceId??''))%45;
   return [{seed,origin,key,person,weight:weight+random}];
 }).sort((a,b)=>b.weight-a.weight||a.seed.id.localeCompare(b.seed.id));
 const selected=candidates[0];
 if(!selected)return;
 const {seed,key,person}=selected;
 let origin=selected.origin;
 if(!origin&&['profession','planet','era','home'].includes(seed.kind)&&quote.incident&&quote.severity>=12){
   origin={sourceId:'context/'+quote.incident,label:quote.label??'Local conditions',text:loc.name+' is experiencing '+(quote.label??'a disruption')+'. The current market quote affects wages, household costs and businesses.',affectedPlanet:loc.id};
 }
 return {id:'director/'+s.id+'/'+key+'/'+s.currentYear,seedId:seed.id,startedYear:s.currentYear,originAge:s.age,
  eraId:s.eraId,planetId:loc.id,planetName:loc.name,factionId:s.factionId,jobId:seed.kind==='profession'?job?.id:undefined,
  jobTitle:seed.kind==='profession'?job?.title:undefined,personId:person?.id,personName:person?.name,origin,dueYear:s.currentYear,chapters:[]};
}
export function tickStoryDirector(s:Life,c:GameCatalog):Life {
 if(!s.alive||s.sandboxRules?.challenge!=null)return s;
 const b=directorBook(s);
 if(b.offerYear===s.currentYear)return s;
 if(s.age<6)return s;
 const next=offer(s,c,{...b,offer:undefined,offerYear:undefined});
 const key=next?(next.origin?.threadId?next.seedId+'/'+next.origin.sourceId:next.seedId):undefined;
 const offered=key?{...b.offered,[key]:s.currentYear}:b.offered;
 return {...s,storyDirector:{...b,offer:next,offerYear:s.currentYear,offered:Object.fromEntries(Object.entries(offered).filter(([,year])=>s.currentYear-year<8).slice(-40))}};
}
function liveContact(s:Life,a:DirectorArc) {const r=s.relationships.find(r=>r.id===a.personId);return r&&living(s,r)?r:undefined;}
function contextValid(s:Life,c:GameCatalog,a:DirectorArc,seed:Seed) {
 if(a.chapters.length)return true;
 if(seed.kind==='profession')return currentJob(s,c)?.id===a.jobId;
 if(seed.kind==='planet')return s.currentPlanetId===a.planetId&&match(s,c,seed,currentJob(s,c),[])===true;
 if(seed.kind==='era')return s.eraId===a.eraId;
 if(seed.kind==='faction')return s.factionId===a.factionId&&!!c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(a.factionId);
 if(seed.kind==='youth')return s.age<=17;
 if(seed.kind==='divergence')return threadExistsInEra(seed.thread!,s.eraId)&&(!a.origin?.affectedPlanet||a.origin.affectedPlanet===s.currentPlanetId||s.relationships.some(r=>living(s,r)&&r.currentPlanetId===a.origin?.affectedPlanet)||a.origin.actorId===s.id||a.origin.actorFactionId===s.factionId);
 return true;
}
function availableArcs(s:Life,c:GameCatalog):DirectorArc[] {
 if(!enabled(s))return [];
 const b=directorBook(s);
 const due=b.arcs.filter(a=>!a.closed&&a.dueYear<=s.currentYear&&s.currentYear-a.chapters.at(-1)!.year>=1);
 const next=b.offerYear===s.currentYear?b.offer:offer(s,c,b);
 if(next&&b.lastDecisionYear!==s.currentYear&&!b.arcs.some(a=>a.id===next.id)&&contextValid(s,c,next,seedById.get(next.seedId)!))due.push(next);
 return due.sort((a,b)=>Number(b.chapters.length>0)-Number(a.chapters.length>0)||a.dueYear-b.dueYear).slice(0,2);
}
function activeWork(s:Life,c:GameCatalog,a:DirectorArc,seed:Seed) {
 const job=currentJob(s,c);return s.age>=18&&seed.kind==='profession'&&job?.id===a.jobId;
}
function readiness(s:Life,a:DirectorArc,seed:Seed) {
 const intellect=seed.kind==='profession'&&['technical','flight','logistics','research','medical','force'].includes(seed.match);
 const skill=intellect?s.stats.intellect:s.stats.charisma;
 const contact=liveContact(s,a);
 return skill+(contact?Math.round(contact.affinity/8)+Math.round((bondFor(s,contact).trust-55)/15):0)+(a.chapters.at(-1)?.outcome==='supported'?10:0)-(s.stats.morale<30?8:0);
}
function responseInfo(s:Life,c:GameCatalog,a:DirectorArc,seed:Seed,choice:DirectorChoice) {
 const phase=a.chapters.length,prev=a.chapters.at(-1);
 const rememberedOnly=phase>0&&(s.currentPlanetId!==a.planetId||a.personId&&!liveContact(s,a)||seed.kind==='profession'&&!activeWork(s,c,a,seed)||seed.kind==='faction'&&s.factionId!==a.factionId||seed.kind==='era'&&s.eraId!==a.eraId);
 const localActor=!!a.origin?.affectedPlanet&&a.origin.affectedPlanet===s.currentPlanetId;
 const quote=localActor?planetEconomy(s,c,s.currentPlanetId):undefined;
 const reliefAllowed=!!quote?.incident&&s.age>=18&&!rememberedOnly&&(quote.cost>2||quote.pay< -2||quote.business< -3);
 const relief=choice==='relief';
 const recovery=prev?.outcome==='strained';
 const supportLabel=rememberedOnly?'Preserve the experience and reflect on the lesson':phase===0?s.age<18?'Listen and talk with someone you trust':seed.support:phase===1?recovery?'Try to repair the earlier setback':prev?.outcome==='declined'?'Reconsider the earlier decision': 'Take part in the follow-up': 'Share a truthful account for the next generation';
 const independentLabel=phase===0?s.age<18?'Make your own age-appropriate choice':seed.independent:phase===1?'Keep your boundaries; record your own perspective':'Keep your account private';
 const contact=liveContact(s,a);
 const work=activeWork(s,c,a,seed);
 const threshold=recovery?42:seed.kind==='divergence'||seed.kind==='profession'?56:50;
 const willSucceed=!!rememberedOnly||readiness(s,a,seed)>=threshold;
 const rawMorale=relief?3:choice==='support'?(willSucceed?3:-2):choice==='independent'?2:0;
 const morale=applyScaledStatMods(s,{morale:rawMorale}).stats.morale-s.stats.morale;
 const rawMerit=work?(choice==='support'?(willSucceed?4:-2):choice==='independent'?1:0):0;
 const merit=clamp((s.promotionMerit??0)+rawMerit,0,100)-(s.promotionMerit??0);
 const rawBond=contact&&!rememberedOnly?(choice==='support'?(willSucceed?5:-2):relief?3:0):0;
 const bond=contact?clamp(contact.affinity+rawBond,0,100)-contact.affinity:0;
 const rawRep=s.age>=18&&seed.kind==='faction'&&s.factionId===a.factionId&&s.factionId!=='independent_civilian'&&choice==='support'?(willSucceed?2:-1):0;
 const rep=clamp((s.factionRep[s.factionId]??0)+rawRep,-100,100)-(s.factionRep[s.factionId]??0);
 const ap=relief||choice==='support'&&s.age>=12&&!rememberedOnly?1:0;
 const cost=relief?120:0;
 const detail=[actionCostLabel(s,ap,cost),
   cost?'+2 local supply (up to cap)':'',
   morale?(morale>0?'+':'')+morale+' morale':'',merit?(merit>0?'+':'')+merit+' merit':'',
   bond?(bond>0?'+':'')+bond+' bond with '+contact!.name:'',
   rep?(rep>0?'+':'')+rep+' faction standing':'',
   choice==='support'&&!rememberedOnly?'Readiness '+readiness(s,a,seed)+' / '+threshold+(willSucceed?' · prepared':' · challenging'):'',
   choice==='support'&&localActor&&s.age>=18?'Local testimony, not a canon command':''
 ].filter(Boolean).join(' · ');
 return {label:relief?'Contribute to the local essentials fund':choice==='support'?supportLabel:choice==='independent'?independentLabel:phase===2?'Leave the story where it stands':'Let this opportunity pass',detail,ap,cost,reliefAllowed,morale,rawMorale,merit,bond,rep,willSucceed,rememberedOnly};
}
function localQuote(s:Life,c:GameCatalog){
 const q=planetEconomy(s,c,s.currentPlanetId);
 const signed=(n:number)=>(n>0?'+':'')+Math.round(n)+'%';
 return ' Local market now: wages '+signed(q.pay)+', living costs '+signed(q.cost)+', business '+signed(q.business)+'.';
}
function phaseText(s:Life,c:GameCatalog,a:DirectorArc,seed:Seed) {
 const phase=a.chapters.length,person=liveContact(s,a),named=a.personName;
 const world=s.currentPlanetId===a.planetId;
 const era=c.eras.find(e=>e.id===a.eraId)?.name??a.eraId;
 if(!phase){
   return seed.opening+' '+(a.jobTitle?'Your current post: '+a.jobTitle+'. ':'')+'You are on '+a.planetName+' during '+era+'. '+
     (named&&person?'You could talk this over with '+named+(person.currentPlanetId&&person.currentPlanetId!==a.planetId?' by message.':'.'):'')+
     (a.origin?.affectedPlanet===s.currentPlanetId?(localTimelineShock(s,s.currentPlanetId)?' The change is reflected in local conditions.':' The issue is part of the local record.'):'')+
     (s.age>=18&&a.origin?.affectedPlanet===s.currentPlanetId?localQuote(s,c):'');
 }
 const old=a.chapters.at(-1)!;
 const opening='In '+formatGalacticYear(a.startedYear)+' on '+a.planetName+', you chose: “'+a.chapters[0].label+'.” ';
 const consequence=old.outcome==='strained'?'That attempt was difficult; the setback is still part of the story. ':old.outcome==='supported'||old.outcome==='recovered'?'Your earlier effort was remembered. ':old.outcome==='independent'?'You kept your own commitments, leaving the wider issue to others. ':'You did not take part; the issue continued without you. ';
 const absent=named&&!person?(s.relationships.some(r=>r.id===a.personId&&r.alive===false)?named+' has died. Their memory remains; they do not return. ':named+' is no longer available for this encounter. '):person?person.name+' remains in your circle ('+personBondLabel(s,person).toLowerCase()+'). ':'';
 const change=(!world?'You no longer live on '+a.planetName+'; this reaches you through the historical record, not a local appointment. ':'')+(a.jobId&&!activeWork(s,c,a,seed)?'Your old role as '+a.jobTitle+' is no longer your current post. ':'')+(a.eraId!==s.eraId?'The original event belonged to '+era+', not the current era. ':'');
 return opening+consequence+(phase===1?seed.returning:seed.ending)+' '+absent+change;
}
export function resolveDirectorChoice(s:Life,c:GameCatalog,arcId:string,year:number,chapter:number,choice:DirectorChoice):Life {
 if(!enabled(s)||!options.includes(choice)||year!==s.currentYear)return s;
 const a=availableArcs(s,c).find(a=>a.id===arcId&&a.chapters.length===chapter);
 if(!a)return s;
 const seed=seedById.get(a.seedId)!;
 if(s.age<seed.minAge)return s;
 const info=responseInfo(s,c,a,seed,choice);
 if(choice==='relief'&&(!info.reliefAllowed||s.credits<info.cost))return s;
 if(info.ap&&!hasActionPoints(s,info.ap))return s;
 let n=s;
 if(info.ap){const spent=spendActionPoint(s,'story-director',info.ap);if(!spent.allowed)return s;n=spent.state;}
 if(choice==='relief'){
   const planet=c.planets.find(p=>p.id===n.currentPlanetId);const markets=liveMarkets(n,c);
   n={...n,credits:n.credits-info.cost,winds:{...markets,regions:markets.regions.map(r=>r.name===planet?.region?{...r,supply:Math.min(100,r.supply+2),details:r.details+' Community essentials fund received a small contribution.'}:r)}};
 }
 const r=liveContact(n,a);
 const stat=applyScaledStatMods(n,{morale:info.rawMorale});
 n={...n,stats:stat.stats,statProgress:stat.statProgress,forceLevel:stat.forceLevel,
  promotionMerit:clamp((n.promotionMerit??0)+info.merit,0,100),
  relationships:info.bond&&r?n.relationships.map(x=>x.id===r.id?recordPersonInteraction(n,{...x,affinity:clamp(x.affinity+info.bond,0,100)},info.bond>0?'listen':'argue',seed.title+' · '+info.label):x):n.relationships,
  factionRep:info.rep?{...n.factionRep,[n.factionId]:clamp((n.factionRep[n.factionId]??0)+info.rep,-100,100)}:n.factionRep};
 const outcome:DirectorChapter['outcome']=choice==='relief'?'supported':choice==='support'?(info.willSucceed?(a.chapters.at(-1)?.outcome==='strained'?'recovered':'supported'):'strained'):choice==='independent'?'independent':'declined';
 const receipt=info.label+'. '+(outcome==='supported'?(choice==='relief'?'Your contribution went into the local essentials fund.':'Your contribution was received and recorded.'):outcome==='recovered'?'You repaired part of the earlier setback without erasing it.':outcome==='strained'?'Your attempt was difficult; a later opportunity may allow you to repair the setback.':outcome==='independent'?'You preserved your own boundaries and perspective.':'The issue continued without your participation.')+' '+info.detail+'.';
 if(a.origin?.threadId&&choice==='support'&&info.willSucceed&&s.age>=18&&!info.rememberedOnly&&a.origin.affectedPlanet===s.currentPlanetId){
    n=recordDivergenceInput(n,{source:'personal_story',threadId:a.origin.threadId,pressureDelta:2,divergenceDelta:0,summary:'Local testimony: '+seed.title+' · '+info.label},c);
 }
 const closed=chapter===2;
 const arc={...a,chapters:[...a.chapters,{year:s.currentYear,age:s.age,choice,label:info.label,outcome,text:receipt}],dueYear:s.currentYear+(closed?0:chapter===0?2+hash(s.replay?a.id.replace(s.id,simulationIdentityKey(s)):a.id)%3:5+hash((s.replay?a.id.replace(s.id,simulationIdentityKey(s)):a.id)+'end')%4),closed};
 const b=directorBook(n);
 const key=a.origin?.threadId?a.seedId+'/'+a.origin.sourceId:a.seedId;
 const seen=[...new Set([...b.seen,key])].slice(-256);
 const arcs=[...b.arcs.filter(x=>x.id!==a.id),arc].sort((x,y)=>Number(!!x.closed)-Number(!!y.closed)||y.startedYear-x.startedYear).slice(0,48);
 n={...n,storyDirector:{...b,arcs,seen,offer:b.offer?.id===a.id?undefined:b.offer,lastDecisionYear:s.currentYear}};
 return {...n,chronicle:prependChronicle(makeChronicle(n,'director','life',seed.title+' · '+(chapter===0?'First chapter':chapter===1?'Years later':'The lasting record'),(a.origin?'Cause: '+a.origin.label+' · '+a.origin.text+' ':'')+receipt),n.chronicle)};
}
export function directorStories(s:Life,c:GameCatalog):Story[] {
 const arcs=availableArcs(s,c);
 const stories=arcs.map(a=>{
  const seed=seedById.get(a.seedId)!;const phase=a.chapters.length;
  const choices:Response[]=options.filter(id=>id!=='relief'||responseInfo(s,c,a,seed,id).reliefAllowed).map(id=>{
   const info=responseInfo(s,c,a,seed,id);
   return {id,label:info.label,detail:info.detail,lock:info.cost>s.credits?'Needs '+info.cost+' cr':info.ap&&!hasActionPoints(s,info.ap)?'Needs '+info.ap+' AP':undefined,
     run:()=>resolveDirectorChoice(s,c,a.id,s.currentYear,phase,id)};
  });
  return {id:directorStoryId(a),title:seed.title+(phase===1?' · Years later':phase===2?' · The lasting record':''),text:phaseText(s,c,a,seed),choices,priority:phase>0?1:2,cause:a.origin?a.origin.label+' · '+a.origin.text:undefined,locationId:a.planetId};
 });
 const inherited=directorBook(s).inheritance;
 if(enabled(s)&&inherited&&!inherited.resolved&&s.currentYear>=inherited.year&&s.age>=8){
  stories.push({id:'director-inherited',title:'From '+inherited.parent+' · '+inherited.title,text:inherited.text+' This is their story, not a claim that you were there. What will you do with it?',priority:1,cause:inherited.origin?.label,locationId:s.currentPlanetId,choices:[
   {id:'remember',label:'Preserve their account in your own chronicle',detail:'Free · Remember the family history',run:()=>resolveInheritance(s,inherited.id,true)},
   {id:'private',label:'Keep the inherited account private',detail:'Free · No new obligations',run:()=>resolveInheritance(s,inherited.id,false)}
  ]});
 }
 return [...stories,...legacyFollowupStories(s)];
}
function resolveInheritance(s:Life,id:string,remember:boolean):Life {
 const b=directorBook(s),v=b.inheritance;
 if(!enabled(s)||s.age<8||!v||v.id!==id||v.resolved||s.currentYear<v.year)return s;
 const next={...s,storyDirector:{...b,inheritance:{...v,resolved:true}}};
 return {...next,chronicle:prependChronicle(makeChronicle(next,'director-legacy','life','Inherited story · '+v.title,remember?'You preserved the account of '+v.parent+'. '+v.text:'You chose to preserve the inherited account privately, without claiming your ancestor’s deeds.'),next.chronicle)};
}
export function inheritDirector(parent:Life,child:Life):Life {
 const b=directorBook(parent);
 const legacyFollowups=inheritLegacyFollowups(parent,child);
 const fresh:DirectorBook={owner:child.id,arcs:[],seen:[],offered:{},legacyFollowups};
 const best=[...b.arcs].filter(a=>a.chapters.length).sort((a,b)=>Number(!!b.origin)-Number(!!a.origin)||Number(!!b.closed)-Number(!!a.closed)||b.chapters.at(-1)!.year-a.chapters.at(-1)!.year)[0];
 if(!best)return {...child,storyDirector:legacyFollowups.length?fresh:undefined};
 const seed=seedById.get(best.seedId);if(!seed)return {...child,storyDirector:legacyFollowups.length?fresh:undefined};
 return {...child,storyDirector:{...fresh,inheritance:{id:'inherited/'+best.id,parent:parent.name,generation:parent.generation??1,title:seed.title,text:'On '+best.planetName+' in '+formatGalacticYear(best.startedYear)+', '+parent.name+' experienced this chapter. '+best.chapters.at(-1)!.text,origin:best.origin,year:child.currentYear+1}}};
}

export function readDirector(raw:DirectorBook|undefined,owner:string,year:number):DirectorBook|undefined {
 if(!raw||raw.owner!==owner)return;
 const validArc=(a:DirectorArc)=>a&&typeof a.id==='string'&&seedById.has(a.seedId)&&Number.isSafeInteger(a.startedYear)&&a.startedYear<=year&&Number.isSafeInteger(a.dueYear)&&Number.isSafeInteger(a.originAge)&&typeof a.planetId==='string'&&typeof a.planetName==='string'&&Array.isArray(a.chapters);
 const arcs=Array.isArray(raw.arcs)?raw.arcs.filter(validArc).map(a=>({...a,chapters:a.chapters.filter(ch=>ch&&Number.isSafeInteger(ch.year)&&ch.year<=year&&options.includes(ch.choice)&&typeof ch.text==='string'&&typeof ch.label==='string').slice(0,3)})).filter(a=>a.chapters.length).slice(0,48):[];
 const offer=raw.offer&&validArc(raw.offer)&&raw.offerYear===year&&raw.offer.chapters.length===0?raw.offer:undefined;
 const ancestry=raw.inheritance;
 return {owner,arcs,offer,offerYear:raw.offerYear===year?year:undefined,lastDecisionYear:Number.isSafeInteger(raw.lastDecisionYear)&&raw.lastDecisionYear!<=year?raw.lastDecisionYear:undefined,
  seen:Array.isArray(raw.seen)?raw.seen.filter(v=>typeof v==='string').slice(-256):[],
  offered:Object.fromEntries(Object.entries(raw.offered??{}).filter(([k,v])=>k.length<300&&Number.isSafeInteger(v)&&v<=year).slice(-40)),
  legacyFollowups:readLegacyFollowups(raw.legacyFollowups,owner,year),
  inheritance:ancestry&&typeof ancestry.id==='string'&&typeof ancestry.parent==='string'&&typeof ancestry.title==='string'&&typeof ancestry.text==='string'&&Number.isSafeInteger(ancestry.year)?ancestry:undefined};
}
