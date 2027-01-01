import {simulationIdentityKey} from '../replay/model';
import { inheritLegacyFollowups, legacyFollowupStories, readLegacyFollowups } from './legacyFollowups';
import { actionCostLabel } from '../actionCostLabel';
import { bondFor,recordPersonInteraction,personBondLabel,identityFor } from '../people/personality';
import type { CharacterState as Life, GameCatalog, RelationshipRecord, JobData } from '../types';
import type { Story, Response } from '../lifeStories';
import { storySeeds, seedById, type Seed } from './content';
import type { DirectorArc, DirectorBook, DirectorChoice, DirectorOrigin, DirectorChapter, DirectorSource, DirectorTicket } from './model';
import { actualCareerStation,careerNetwork } from '../careerNetwork';
import {regionalCausesAt} from '../regionalCauses';
import { professionFor } from '../lifePath';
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
const route=(s:Life)=>s.timeline?.id??s.id;
const fresh=(s:Life):DirectorBook=>({version:2,owner:s.id,route:route(s),arcs:[],seen:[],offered:{}});
export const directorBook=(s:Life):DirectorBook=>s.storyDirector?.owner===s.id&&(!s.storyDirector.version||s.storyDirector.route===route(s))?s.storyDirector:fresh(s);
const enabled=(s:Life)=>s.age>=6&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
function appointment(s:Life,c:GameCatalog):DirectorSource['appointment'] {
 const st=actualCareerStation(s,c);
 if(!st||st.employer.planetId!==s.currentPlanetId)return;
 return {jobId:st.job.id,employerId:st.employer.id,planetId:st.employer.planetId,historyIndex:st.historyIndex,startedYear:st.startedYear,assignedYear:careerNetwork(s).assignedYear!};
}
function currentJob(s:Life,c:GameCatalog):JobData|undefined {
 const st=actualCareerStation(s,c);
 return st&&st.employer.planetId===s.currentPlanetId?st.job:undefined;
}
function living(s:Life,r:RelationshipRecord) {
 return r.alive!==false&&!r.detained&&!r.sharedLife?.estranged&&r.affinity>=20&&r.id!==s.id&&s.relationships.filter(p=>p.id===r.id).length===1;
}
function conversationalActor(s:Life,r:RelationshipRecord,seed:Seed,originAge=s.age,startedYear=s.currentYear) {
 const minAge=seed.kind==='profession'||(originAge>=18&&seed.kind!=='home'&&seed.kind!=='youth')?18:6;
 return living(s,r)&&Number.isFinite(r.age)&&(r.age??0)>=minAge&&(r.age??0)-(s.currentYear-startedYear)>=minAge&&!!r.currentPlanetId&&s.relationships.filter(p=>identityFor(p).key===identityFor(r).key).length===1;
}
const actorSource=(r:RelationshipRecord)=>({id:r.id,identity:identityFor(r).key,name:r.name,species:r.species});
function personFor(s:Life,seed:Seed) {
 const role = (r:RelationshipRecord) => seed.kind==='profession'?/cowork|mentor|colleague|comrade|partner/i.test(r.role):
   seed.kind==='youth'?/friend|sibling|classmate|parent|guardian/i.test(r.role):
   seed.kind==='home'?/friend|family|spouse|parent|guardian|sibling|child/i.test(r.role):true;
 return s.relationships.filter(r=>conversationalActor(s,r,seed)&&role(r))
  .sort((a,b)=>Number(b.currentPlanetId===s.currentPlanetId)-Number(a.currentPlanetId===s.currentPlanetId)||b.affinity-a.affinity||a.id.localeCompare(b.id))[0];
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

// Coarse authored intent groups for paired narrative audit, never an eligibility
// gate. A different actual historical incident or appointment is not a repeat.
const themes:Record<string,string[]> = {
 'public-record':['first-paths','border-memory','local-archive','war-post','split-news','uneasy','long-memory','archive-access','closed-record','precursor-record','layers','custodian','public-record','local-library'],
 'civic-promise':['frontier-charter','committee','new-seals','reopening','constitutional','regulation','remnant-claims','frontier-council','paperwork','institution','support','settlement-pressure'],
 'local-access':['beacon','neutral-trade','port-uncertainty','navigation-access','levels','tides','rain','clouds','atmosphere'],
 'local-livelihood':['reconstruction','market-pressure','corporate-contract','moisture','rent','shipyards','heat','ring','harvest','company-town','guild-reputation','water-and-home'],
 'identity-tradition':['sanctuary','doctrine-school','third-path','clan-council','clan-heritage','canopy','cold','custom','garden','pilgrim','clan-pledge','allegiance','alliance-voices','separation','closed-door','independent','language','perception','identity','given-name','heritage','belonging','language-and-place','mixed-community','identity-tradition'],
 'family-link':['wartime-home','divided-loyalties','homeworld','family-duty','diaspora','family-roots','milestones','public-private','far-from-home','memory-box','return'],
 'support-network':['veteran-record','ownership-record','quiet-duty','citizens','network','obligation','fringe-connection','small-project','friendship','school-fair','neighbor']
};
const semanticBySeed=new Map(Object.entries(themes).flatMap(([theme,ids])=>ids.map(id=>[id,theme] as const)));
export function directorSemanticTheme(seedId:string):string{
 const seed=seedById.get(seedId);
 return seed?.kind==='profession'?'profession/'+seedId:semanticBySeed.get(seedId)??seedId;
}
function offer(s:Life,c:GameCatalog,b:DirectorBook):DirectorArc|undefined {
 if(!enabled(s)||b.arcs.filter(a=>!a.closed).length>=3)return;
 if(b.offerYear===s.currentYear&&b.offer&&contextValid(s,c,b.offer,seedById.get(b.offer.seedId)!))return b.offer;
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
  jobTitle:seed.kind==='profession'?job?.title:undefined,personId:person?.id,personName:person?.name,origin,dueYear:s.currentYear,chapters:[],
  source:{contact:person?actorSource(person):undefined,appointment:seed.kind==='profession'?appointment(s,c):undefined,
   incident:origin?.affectedPlanet===s.currentPlanetId&&quote.cause&&(origin.sourceId==='context/'+quote.cause.id||['timeline/','movement/'].some(prefix=>prefix+origin!.sourceId===quote.cause!.id))
     ?{id:quote.cause.id,planetId:loc.id,eraId:s.eraId,startedYear:quote.cause.startedYear}:undefined}};
}
/** Nomination is not a human view; only resolved choices consume the cooldown. */
export function tickStoryDirector(s:Life,c:GameCatalog):Life {
 if(!s.alive||s.sandboxRules?.challenge!=null||s.age<6)return s;
 const b=directorBook(s);
 // Long-unanswered optional beats stop occupying every future slot. Archive the
 // real earlier chapters without inventing a decline or an outcome.
 const arcs=b.arcs.map(a=>!a.closed&&s.currentYear-a.dueYear>5?{...a,closed:true,disposition:{year:s.currentYear,reason:'expired' as const}}:a);
 const eligible={...b,arcs,offer:undefined,offerYear:undefined};
 const next=enabled(s)?offer(s,c,eligible):undefined;
 if(b.version===2&&b.route===route(s)&&b.offerYear===s.currentYear&&(!enabled(s)&&!b.offer||enabled(s)&&JSON.stringify(b.offer)===JSON.stringify(next))&&arcs.every((a,i)=>a===b.arcs[i]))return s;
 return {...s,storyDirector:{...eligible,version:2,route:route(s),offer:next,offerYear:enabled(s)?s.currentYear:undefined,offered:Object.fromEntries(Object.entries(b.offered).filter(([,year])=>s.currentYear-year<8).slice(-40))}};
}
function liveContact(s:Life,a:DirectorArc) {
 const source=a.source?.contact;if(!source)return;
 const matches=s.relationships.filter(r=>r.id===source.id);
 if(matches.length!==1)return;
 const r=matches[0],seed=seedById.get(a.seedId);
 return seed&&conversationalActor(s,r,seed,a.originAge,a.startedYear)&&a.personId===r.id&&identityFor(r).key===source.identity&&r.name===source.name&&r.species===source.species?r:undefined;
}
function sourceValid(s:Life,c:GameCatalog,a:DirectorArc) {
 if(!a.source||a.eraId!==s.eraId)return false;
 if(a.origin?.threadId&&!historyOrigins(s,c).some(o=>o.sourceId===a.origin!.sourceId&&o.threadId===a.origin!.threadId&&o.affectedPlanet===a.origin!.affectedPlanet))return false;
 if(a.source.incident){
   const i=a.source.incident,q=planetEconomy(s,c,i.planetId).cause;
   const selected=q?.id===i.id&&q.startedYear===i.startedYear;
   if(i.eraId!==s.eraId||!selected&&!regionalCausesAt(s,i.planetId).some(r=>r.id===i.id&&r.startedYear===i.startedYear))return false;
 }
 return true;
}
function contextValid(s:Life,c:GameCatalog,a:DirectorArc,seed:Seed) {
 if(!seed||!sourceValid(s,c,a)||s.age<seed.minAge||s.currentPlanetId!==a.planetId||a.personId&&!liveContact(s,a))return false;
 if(seed.kind==='profession')return activeWork(s,c,a,seed);
 if(seed.kind==='planet')return match(s,c,seed,currentJob(s,c),[])===true;
 if(seed.kind==='era')return s.eraId===a.eraId;
 if(seed.kind==='faction')return s.factionId===a.factionId&&!!c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(a.factionId);
 if(seed.kind==='youth')return s.age<=17;
 if(seed.kind==='divergence')return threadExistsInEra(seed.thread!,s.eraId);
 return true;
}
function availableArcs(s:Life,c:GameCatalog):DirectorArc[] {
 if(!enabled(s))return [];
 const b=directorBook(s);
 const due=b.arcs.filter(a=>!a.closed&&a.chapters.length>0&&a.dueYear<=s.currentYear&&s.currentYear-a.dueYear<=5&&s.currentYear-a.chapters.at(-1)!.year>=1);
 const next=offer(s,c,b);
 if(next&&b.lastDecisionYear!==s.currentYear&&!b.arcs.some(a=>a.id===next.id)&&contextValid(s,c,next,seedById.get(next.seedId)!))due.push(next);
 return due.sort((a,b)=>Number(b.chapters.length>0)-Number(a.chapters.length>0)||a.dueYear-b.dueYear||a.id.localeCompare(b.id));
}
function activeWork(s:Life,c:GameCatalog,a:DirectorArc,seed:Seed) {
 const current=appointment(s,c),original=a.source?.appointment;
 return s.age>=18&&seed.kind==='profession'&&!!current&&!!original&&JSON.stringify(current)===JSON.stringify(original)&&a.jobId===current.jobId;
}
export function directorMomentCategory(storyId:string):'relationships'|'career'|'home'|'galaxy'|'education'|'adventure'|undefined{
 if(storyId==='director-inherited')return 'home';
 const match=/^director-(.+)-[0-2]-[a-z0-9]+$/.exec(storyId);
 const seed=match?seedById.get(match[1]):undefined;
 if(!seed)return;
 return seed.kind==='profession'?'career':seed.kind==='youth'?'education':seed.kind==='home'?'home':['era','planet','faction','divergence'].includes(seed.kind)?'galaxy':'adventure';
}
function readiness(s:Life,a:DirectorArc,seed:Seed) {
 const intellect=seed.kind==='profession'&&['technical','flight','logistics','research','medical','force'].includes(seed.match);
 const skill=intellect?s.stats.intellect:s.stats.charisma;
 const contact=liveContact(s,a);
 return skill+(contact?Math.round(contact.affinity/8)+Math.round((bondFor(s,contact).trust-55)/15):0)+(a.chapters.at(-1)?.outcome==='supported'?10:0)-(s.stats.morale<30?8:0);
}
function responseInfo(s:Life,c:GameCatalog,a:DirectorArc,seed:Seed,choice:DirectorChoice) {
 const phase=a.chapters.length,prev=a.chapters.at(-1);
 const rememberedOnly=phase>0&&!contextValid(s,c,a,seed);
 const localActor=!!a.origin?.affectedPlanet&&a.origin.affectedPlanet===s.currentPlanetId;
 const quote=localActor?planetEconomy(s,c,s.currentPlanetId):undefined;
 const incident=a.source?.incident;
 const reliefAllowed=!!incident&&quote?.incident===incident.id&&quote.cause?.startedYear===incident.startedYear&&incident.planetId===s.currentPlanetId&&s.age>=18&&!rememberedOnly&&(quote.cost>2||quote.pay< -2||quote.business< -3);
 const relief=choice==='relief';
 const recovery=prev?.outcome==='strained';
 const supportLabel=rememberedOnly?'Preserve the experience and reflect on the lesson':phase===0?s.age<18?'Listen and talk with someone you trust':seed.support:phase===1?recovery?'Try to repair the earlier setback':prev?.outcome==='declined'?'Reconsider the earlier decision': 'Take part in the follow-up': 'Share a truthful account for the next generation';
 const independentLabel=rememberedOnly?'Record your own historical perspective privately':phase===0?s.age<18?'Make your own age-appropriate choice':seed.independent:phase===1?'Keep your boundaries; record your own perspective':'Keep your account private';
 const contact=liveContact(s,a);
 const work=!rememberedOnly&&activeWork(s,c,a,seed)&&(!contact||contact.currentPlanetId===s.currentPlanetId);
 const threshold=recovery?42:seed.kind==='divergence'||seed.kind==='profession'?56:50;
 const willSucceed=!!rememberedOnly||readiness(s,a,seed)>=threshold;
 const rawMorale=rememberedOnly?0:relief?3:choice==='support'?(willSucceed?3:-2):choice==='independent'?2:0;
 const morale=applyScaledStatMods(s,{morale:rawMorale}).stats.morale-s.stats.morale;
 const rawMerit=work?(choice==='support'?(willSucceed?4:-2):choice==='independent'?1:0):0;
 const merit=clamp((s.promotionMerit??0)+rawMerit,0,100)-(s.promotionMerit??0);
 const rawBond=contact&&!rememberedOnly?(choice==='support'?(willSucceed?5:-2):relief?3:0):0;
 const bond=contact?clamp(contact.affinity+rawBond,0,100)-contact.affinity:0;
 const rawRep=!rememberedOnly&&(!contact||contact.currentPlanetId===s.currentPlanetId)&&s.age>=18&&seed.kind==='faction'&&s.factionId===a.factionId&&s.factionId!=='independent_civilian'&&choice==='support'?(willSucceed?2:-1):0;
 const rep=clamp((s.factionRep[s.factionId]??0)+rawRep,-100,100)-(s.factionRep[s.factionId]??0);
 const ap=relief||choice==='support'&&s.age>=12&&!rememberedOnly?1:0;
 const cost=relief?120:0;
 const detail=[actionCostLabel(s,ap,cost),
   cost?'+2 local supply (up to cap)':'',
   morale?(morale>0?'+':'')+morale+' morale':'',merit?(merit>0?'+':'')+merit+' merit':'',
   bond?(bond>0?'+':'')+bond+' bond with '+contact!.name:'',
   rep?(rep>0?'+':'')+rep+' faction standing':'',
   choice==='support'&&!rememberedOnly?'Readiness '+readiness(s,a,seed)+' / '+threshold+(willSucceed?' · prepared':' · challenging'):'',
   choice==='support'&&localActor&&!rememberedOnly&&(!contact||contact.currentPlanetId===s.currentPlanetId)&&s.age>=18?'Local testimony, not a canon command':''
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
     (named&&person?'You could talk this over with '+named+(person.currentPlanetId!==a.planetId?' by message; no physical meeting is assumed.':'.'):'')+
     (a.origin?.affectedPlanet===s.currentPlanetId?(localTimelineShock(s,s.currentPlanetId)?' The change is reflected in local conditions.':' The issue is part of the local record.'):'')+
     (s.age>=18&&a.origin?.affectedPlanet===s.currentPlanetId?localQuote(s,c):'');
 }
 const old=a.chapters.at(-1)!;
 const opening='In '+formatGalacticYear(a.startedYear)+' on '+a.planetName+', you chose: “'+a.chapters[0].label+'.” ';
 const consequence=old.outcome==='strained'?'That attempt was difficult; the setback is still part of the story. ':old.outcome==='supported'||old.outcome==='recovered'?'Your earlier effort was remembered. ':old.outcome==='independent'?'You kept your own commitments, leaving the wider issue to others. ':old.outcome==='reflected'?'You preserved a historical reflection without undertaking current work. ':'You did not take part; the issue continued without you. ';
 const absent=named&&!person?(s.relationships.some(r=>r.id===a.personId&&r.alive===false)?named+' has died. Their memory remains; they do not return. ':named+' is no longer available for this encounter. '):person?person.name+' remains in your circle ('+personBondLabel(s,person).toLowerCase()+'). '+(person.currentPlanetId!==s.currentPlanetId?'Correspondence only; no physical meeting is assumed. ':''):'';
 const change=(!sourceValid(s,c,a)?'The original source is no longer verified in the current record; this is a historical reflection only. ':'')+(!world?'You no longer live on '+a.planetName+'; this reaches you through the historical record, not a local appointment. ':'')+(a.jobId&&!activeWork(s,c,a,seed)?'Your old role as '+a.jobTitle+' is no longer your current post. ':'')+(a.eraId!==s.eraId?'The original event belonged to '+era+', not the current era. ':'');
 return opening+consequence+(phase===1?seed.returning:seed.ending)+' '+absent+change;
}
export function directorChoiceTicket(s:Life,c:GameCatalog,arcId:string,choice:DirectorChoice):DirectorTicket|undefined{
 if(!options.includes(choice))return;
 const a=availableArcs(s,c).find(a=>a.id===arcId);if(!a)return;
 return directorTicketFor(s,c,a,choice);
}
function directorTicketFor(s:Life,c:GameCatalog,a:DirectorArc,choice:DirectorChoice,info=responseInfo(s,c,a,seedById.get(a.seedId)!,choice)):DirectorTicket|undefined{
 if(choice==='relief'&&!info.reliefAllowed)return;
 const contact=liveContact(s,a);
 return {version:2,owner:s.id,route:route(s),year:s.currentYear,arcId:a.id,chapter:a.chapters.length,choice,
 terms:JSON.stringify([a.source,a.origin?.sourceId,s.currentPlanetId,s.eraId,s.factionId,a.jobId?[s.currentJobId,appointment(s,c)]:null,contact?.currentPlanetId,contact?.affinity,info])};
}
export function resolveDirectorChoice(s:Life,c:GameCatalog,ticket:DirectorTicket|undefined):Life {
 if(!ticket||ticket.version!==2||ticket.owner!==s.id||ticket.route!==route(s)||ticket.year!==s.currentYear)return s;
 const current=directorChoiceTicket(s,c,ticket.arcId,ticket.choice);
 if(!current||current.chapter!==ticket.chapter||current.terms!==ticket.terms)return s;
 const {arcId,chapter,choice}=ticket;
 const a=availableArcs(s,c).find(a=>a.id===arcId&&a.chapters.length===chapter);
 if(!a)return s;
 const seed=seedById.get(a.seedId)!;
 if(s.age<seed.minAge)return s;
 const info=responseInfo(s,c,a,seed,choice);
 if(info.cost>0&&s.credits<info.cost||choice==='relief'&&!info.reliefAllowed)return s;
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
 const outcome:DirectorChapter['outcome']=info.rememberedOnly&&choice!=='decline'?'reflected':choice==='relief'?'supported':choice==='support'?(info.willSucceed?(a.chapters.at(-1)?.outcome==='strained'?'recovered':'supported'):'strained'):choice==='independent'?'independent':'declined';
 const receipt=info.label+'. '+(info.rememberedOnly?'You recorded a historical reflection only; no current role, relationship, resources or authority changed.':outcome==='supported'?(choice==='relief'?'Your contribution went into the local essentials fund.':'Your contribution was received and recorded.'):outcome==='recovered'?'You repaired part of the earlier setback without erasing it.':outcome==='strained'?'Your attempt was difficult; a later opportunity may allow you to repair the setback.':outcome==='independent'?'You preserved your own boundaries and perspective.':'The issue continued without your participation.')+' '+info.detail+'.';
 if(a.origin?.threadId&&(!r||r.currentPlanetId===s.currentPlanetId)&&choice==='support'&&info.willSucceed&&s.age>=18&&!info.rememberedOnly&&a.origin.affectedPlanet===s.currentPlanetId){
    n=recordDivergenceInput(n,{source:'personal_story',threadId:a.origin.threadId,pressureDelta:2,divergenceDelta:0,summary:'Local testimony: '+seed.title+' · '+info.label},c);
 }
 const closed=chapter===2||choice==='decline';
 const arc={...a,chapters:[...a.chapters,{year:s.currentYear,age:s.age,choice,label:info.label,outcome,text:receipt}],dueYear:s.currentYear+(closed?0:chapter===0?2+hash(s.replay?a.id.replace(s.id,simulationIdentityKey(s)):a.id)%3:5+hash((s.replay?a.id.replace(s.id,simulationIdentityKey(s)):a.id)+'end')%4),closed,disposition:choice==='decline'?{year:s.currentYear,reason:'declined' as const}:undefined};
 const b=directorBook(n);
 const key=a.origin?.threadId?a.seedId+'/'+a.origin.sourceId:a.seedId;
 const seen=[...new Set([...b.seen,key])].slice(-256);
 const arcs=[...b.arcs.filter(x=>x.id!==a.id),arc].sort((x,y)=>Number(!!x.closed)-Number(!!y.closed)||y.startedYear-x.startedYear).slice(0,48);
 n={...n,storyDirector:{...b,version:2,route:route(s),arcs,seen,offered:{...b.offered,[key]:s.currentYear},offer:b.offer?.id===a.id?undefined:b.offer,lastDecisionYear:s.currentYear}};
 return {...n,chronicle:prependChronicle(makeChronicle(n,'director','life',seed.title+' · '+(chapter===0?'First chapter':chapter===1?'Years later':'The lasting record'),(a.origin?'Cause: '+a.origin.label+' · '+a.origin.text+' ':'')+receipt),n.chronicle)};
}
export function directorStories(s:Life,c:GameCatalog):Story[] {
 const arcs=availableArcs(s,c);
 const stories:Story[]=arcs.map(a=>{
  const seed=seedById.get(a.seedId)!;const phase=a.chapters.length;
  const choices:Response[]=options.filter(id=>id!=='relief'||responseInfo(s,c,a,seed,id).reliefAllowed).map(id=>{
   const info=responseInfo(s,c,a,seed,id),ticket=directorTicketFor(s,c,a,id,info);
   return {id,label:info.label,detail:info.detail,lock:info.cost>0&&info.cost>s.credits?'Needs '+info.cost+' cr':info.ap&&!hasActionPoints(s,info.ap)?'Needs '+info.ap+' AP':undefined,
     run:(latest=s)=>resolveDirectorChoice(latest,c,ticket)};
  });
  return {id:directorStoryId(a),title:seed.title+(phase===1?' · Years later':phase===2?' · The lasting record':''),text:phaseText(s,c,a,seed),choices,priority:phase>0?1:2,cause:a.origin?a.origin.label+' · '+a.origin.text:undefined,locationId:a.planetId,category:directorMomentCategory(directorStoryId(a)),...(phase>0?{payoff:{sourceId:a.id,dueYear:a.dueYear}}:{})};
 });
 const inherited=directorBook(s).inheritance;
 if(enabled(s)&&inherited&&!inherited.resolved&&s.currentYear>=inherited.year&&s.age>=8){
  stories.push({id:'director-inherited',title:'From '+inherited.parent+' · '+inherited.title,text:inherited.text+' This is their story, not a claim that you were there. What will you do with it?',priority:1,cause:inherited.origin?.label,locationId:s.currentPlanetId,choices:[
   {id:'remember',label:'Preserve their account in your own chronicle',detail:'Free · Remember the family history',run:(latest=s)=>latest.id===s.id&&route(latest)===route(s)&&latest.currentYear===s.currentYear?resolveInheritance(latest,inherited.id,true):latest},
   {id:'private',label:'Keep the inherited account private',detail:'Free · No new obligations',run:(latest=s)=>latest.id===s.id&&route(latest)===route(s)&&latest.currentYear===s.currentYear?resolveInheritance(latest,inherited.id,false):latest}
  ]});
 }
 return [...stories,...legacyFollowupStories(s)];
}
function resolveInheritance(s:Life,id:string,remember:boolean):Life {
 const b=directorBook(s),v=b.inheritance;
 if(!enabled(s)||s.age<8||!v||v.id!==id||v.resolved||s.currentYear<v.year)return s;
 const next={...s,storyDirector:{...b,version:2 as const,route:route(s),inheritance:{...v,resolved:true}}};
 return {...next,chronicle:prependChronicle(makeChronicle(next,'director-legacy','life','Inherited story · '+v.title,remember?'You preserved the account of '+v.parent+'. '+v.text:'You chose to preserve the inherited account privately, without claiming your ancestor’s deeds.'),next.chronicle)};
}
export function inheritDirector(parent:Life,child:Life):Life {
 const b=directorBook(parent);
 const legacyFollowups=inheritLegacyFollowups(parent,child);
 const fresh:DirectorBook={version:2,route:route(child),owner:child.id,arcs:[],seen:[],offered:{},legacyFollowups};
 const best=[...b.arcs].filter(a=>a.chapters.length).sort((a,b)=>Number(!!b.origin)-Number(!!a.origin)||Number(!!b.closed)-Number(!!a.closed)||b.chapters.at(-1)!.year-a.chapters.at(-1)!.year)[0];
 if(!best)return {...child,storyDirector:legacyFollowups.length?fresh:undefined};
 const seed=seedById.get(best.seedId);if(!seed)return {...child,storyDirector:legacyFollowups.length?fresh:undefined};
 return {...child,storyDirector:{...fresh,inheritance:{id:'inherited/'+best.id,parent:parent.name,generation:parent.generation??1,title:seed.title,text:'On '+best.planetName+' in '+formatGalacticYear(best.startedYear)+', '+parent.name+' experienced this chapter. '+best.chapters.at(-1)!.text,origin:best.origin,year:child.currentYear+1}}};
}

export function forkDirector(before:Life,next:Life):DirectorBook|undefined{
 if(!before.storyDirector)return;
 const b=directorBook(before);
 // Histories remain the same actual facts; the new route issues different tickets.
 return {...b,version:2,route:route(next),offer:undefined,offerYear:undefined};
}
const text=(v:unknown,max=12000):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const integer=(v:unknown):v is number=>Number.isSafeInteger(v);
const knownOutcomes:DirectorChapter['outcome'][]=['supported','strained','independent','declined','recovered','reflected'];
function validSource(source:DirectorSource|undefined,a:DirectorArc):boolean{
 if(!source||typeof source!=='object'||Array.isArray(source))return false;
 const p=source.contact,j=source.appointment,i=source.incident;
 return (!p||text(p.id,300)&&p.id===a.personId&&text(p.identity,300)&&text(p.name,300)&&text(p.species,300))&&
 (!a.personId||!!p)&&(!j||text(j.jobId,300)&&j.jobId===a.jobId&&text(j.employerId,300)&&j.planetId===a.planetId&&integer(j.historyIndex)&&j.historyIndex>=0&&integer(j.startedYear)&&j.startedYear<=a.startedYear&&integer(j.assignedYear)&&j.assignedYear<=a.startedYear)&&
 (!a.jobId||!!j)&&(!i||text(i.id,300)&&i.planetId===a.planetId&&i.eraId===a.eraId&&(i.startedYear===undefined||integer(i.startedYear)&&i.startedYear<=a.startedYear));
}
export function readDirector(raw:DirectorBook|undefined,owner:string,year:number,currentRoute=owner):DirectorBook|undefined {
 if(!raw||raw.owner!==owner||raw.version!==undefined&&raw.version!==2)return;
 const scoped=raw.version===2&&raw.route===currentRoute;
 const validArc=(a:DirectorArc)=>a&&text(a.id,600)&&seedById.has(a.seedId)&&integer(a.startedYear)&&a.startedYear<=year&&integer(a.dueYear)&&a.dueYear>=a.startedYear&&integer(a.originAge)&&a.originAge>=0&&text(a.eraId,100)&&text(a.planetId,100)&&text(a.planetName,300)&&text(a.factionId,100)&&Array.isArray(a.chapters);
 const readArc=(a:DirectorArc):DirectorArc=>{
   const chapters:DirectorChapter[]=[];
   for(const ch of a.chapters.slice(0,3)){
    if(!ch||!integer(ch.year)||ch.year>year||ch.year<a.startedYear||chapters.length&&ch.year<=chapters.at(-1)!.year||!integer(ch.age)||ch.age!==a.originAge+ch.year-a.startedYear||!options.includes(ch.choice)||!knownOutcomes.includes(ch.outcome)||!text(ch.text)||!text(ch.label,1000))break;
    if(ch.choice==='decline'&&ch.outcome!=='declined'||ch.choice==='independent'&&!['independent','reflected'].includes(ch.outcome)||ch.choice==='relief'&&ch.outcome!=='supported'||ch.choice==='support'&&!['supported','recovered','strained','reflected'].includes(ch.outcome))break;
    chapters.push(ch);
   }
   const clean={...a,chapters};
   // Legacy records stay historical. An old/foreign-route payload is not
   // independently sufficient permission to mutate a live job or person.
   if(!scoped||!validSource(a.source,a))delete clean.source;
   if(a.origin&&(!text(a.origin.sourceId,300)||!text(a.origin.label,500)||!text(a.origin.text)))delete clean.origin;
   if(clean.disposition&&(!integer(clean.disposition.year)||clean.disposition.year>year||clean.disposition.year<a.startedYear||!['expired','declined'].includes(clean.disposition.reason)))delete clean.disposition;
   return clean;
 };
 const unique=new Set<string>();
 const arcs=Array.isArray(raw.arcs)?raw.arcs.filter(validArc).map(readArc).filter(a=>a.chapters.length&&!unique.has(a.id)&&!!unique.add(a.id)).slice(0,48):[];
 const candidate=scoped&&raw.offer&&validArc(raw.offer)&&raw.offerYear===year&&raw.offer.chapters.length===0?readArc(raw.offer):undefined;
 const offer=candidate?.source?candidate:undefined;
 const ancestry=raw.inheritance;
 return {version:2,owner,route:currentRoute,arcs,offer,offerYear:offer?year:undefined,lastDecisionYear:integer(raw.lastDecisionYear)&&raw.lastDecisionYear<=year?raw.lastDecisionYear:undefined,
  seen:Array.isArray(raw.seen)?raw.seen.filter(v=>text(v,300)).slice(-256):[],
  // Legacy offered entries can represent invisible mandatory-year nominations.
  offered:Object.fromEntries(Object.entries(scoped&&raw.offered&&typeof raw.offered==='object'?raw.offered:{}).filter(([k,v])=>k.length<300&&integer(v)&&v<=year).slice(-40)),
  legacyFollowups:readLegacyFollowups(raw.legacyFollowups,owner,year),
  inheritance:ancestry&&text(ancestry.id,600)&&text(ancestry.parent,300)&&text(ancestry.title,500)&&text(ancestry.text)&&integer(ancestry.year)?ancestry:undefined};
}
