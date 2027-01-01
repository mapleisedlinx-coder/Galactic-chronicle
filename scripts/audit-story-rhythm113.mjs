// Observe actual eligibility/projection without mutating gameplay or consuming
// its RNG. Metric compares same immutable semantic-family heuristic in both
// versions, not human viewing or enjoyment.
import {makeSeededRng} from '../src/engine/testCatalog.ts';
import {yearAgenda,featuredYearMoments,yearMomentReady,yearMomentDue,yearMomentCategory,canAdvanceQuietYear} from '../src/engine/yearAgenda.ts';
import * as Director from '../src/engine/storyDirector/index.ts';
const {directorBook,directorStoryId}=Director;
import {seedById} from '../src/engine/storyDirector/content.ts';
import {pendingRelationshipCallback,conversationOptions} from '../src/engine/people/stories.ts';
import {bondFor} from '../src/engine/people/personality.ts';
import {lifeDecisionBusy} from '../src/engine/lifeAvailability.ts';
const uniq=(a)=>[...new Set(a)];
// Professional scenes are distinct actual case premises. Non-professional
// generic motif families are fixed lexical categories (not author psychology).
// Context includes exact real originating cause when present, contact, role/site.
function family(seed){
 if(!seed)return 'unknown';
 if(seed.kind==='profession')return 'profession/'+seed.id;
 const text=(seed.title+' '+seed.opening).toLowerCase();
 for(const [name,pattern] of [
 ['resource-stewardship',/shortage|water|suppl|food|price|resource|allocation/],
 ['identity-tradition',/tradition|doctrine|belief|identity|custom|heritage/],
 ['community-record',/archive|record|letters|account|memory|chronicle|memorial/],
 ['public-discussion',/debate|petition|committee|discussion|consult|notice|hearing/],
 ['community-support',/neighbor|household|family|community|rebuild|recovery/],
 ['work-dispute',/promise|agreement|contract|dispute|debt|obligation|commitment/],
 ])if(pattern.test(text))return name;
 return 'other/'+seed.id;
}
function parse(id){const m=id?.match(/^director-(.+)-([012])-[a-z0-9]+$/);return m?{seed:m[1],phase:Number(m[2])}:null;}
export function rhythmStats(){return {observedYears:0,mandatoryActiveYears:0,readyMoments:0,dueMoments:0,featuredMoments:0,featuredCategories:{},quietEligibleYears:0,directorEligible:0,directorFeatured:0,directorNewEligible:0,directorNewNearRepeat:0,directorExactContextCount:0,directorRepeatedContext:{},directorActualChoices:0,directorActualDeclines:0,directorActualChapter3:0,directorActualExplicitClosed:0,directorExpiries:0,callbackEligible:{},callbackFeatured:{},callbackReceipts:{},callbackExpired:{},callbackClosures:{},lastObservedYear:null,lastArcs:{}};}
export function observeRhythm(s,c,audit,index){
 if(audit.lastObservedYear===s.currentYear)return;
 audit.lastObservedYear=s.currentYear;
 const native=Math.random,nativeNow=Date.now;
 try{
  // Independent clone and observer-only RNG. No generated IDs or gameplay RNG
  // are consumed by observation; no action callbacks invoked.
  Math.random=makeSeededRng((31013000+index*1000+s.age)>>>0);let observerClock=1650000000000+index*1000000+s.age*1000;Date.now=()=>observerClock++;
  const p=structuredClone(s),agenda=yearAgenda(p,c),features=featuredYearMoments(agenda),book=directorBook(p);
  const ready=agenda.filter(yearMomentReady);
  audit.observedYears++;audit.mandatoryActiveYears+=Number(lifeDecisionBusy(s));audit.readyMoments+=ready.length;audit.dueMoments+=ready.filter(yearMomentDue).length;audit.featuredMoments+=features.length;audit.quietEligibleYears+=Number(canAdvanceQuietYear(p,c,agenda));
  for(const f of features){const k=yearMomentCategory(f);audit.featuredCategories[k]=(audit.featuredCategories[k]??0)+1;}
  const featuredIds=new Set(features.map(x=>x.story?.id));
  // Candidate QA checkout exposes this existing read-only helper (export-only).
  // Old baseline's persisted book fallback is not assumed to cover all pure nominees.
  const arcs=typeof Director.availableArcs==='function'?Director.availableArcs(p,c):[...book.arcs,...(book.offer?[book.offer]:[])];
  for(const moment of ready){
   const m=parse(moment.story?.id);if(!m)continue;
   audit.directorEligible++;audit.directorFeatured+=Number(featuredIds.has(moment.story.id));
   if(m.phase!==0)continue;
   audit.directorNewEligible++;
   const arc=arcs.find(a=>directorStoryId(a)===moment.story.id);
   if(arc)audit.directorExactContextCount++;
   const seed=seedById.get(m.seed);
   const scope=[arc?.origin?.sourceId??'',arc?.personId??'',arc?.jobId??'',arc?.planetId??moment.story.locationId??p.currentPlanetId,seed?.kind==='profession'?seed.match:''].join('|');
   const key=family(seed)+'|'+scope,last=audit.directorRepeatedContext[key];
   if(Number.isSafeInteger(last)&&s.currentYear-last>0&&s.currentYear-last<=4)audit.directorNewNearRepeat++;
   audit.directorRepeatedContext[key]=s.currentYear;
  }
  for(const r of p.relationships){
   const b=bondFor(p,r);
   for(const rec of b.callbackReceipts??[])audit.callbackReceipts[rec.anchorId]={year:rec.year,choice:rec.choice};
   for(const rec of b.callbackClosures??[])audit.callbackClosures[rec.anchorId]=rec.reason;
   const anchor=pendingRelationshipCallback(p,r,c);if(anchor&&conversationOptions(p,r,c).some(x=>!x.lock&&x.anchorId===anchor.id)){
    audit.callbackEligible[anchor.id]??={first:p.currentYear,sourceYear:anchor.year};
    if(featuredIds.has('people-talk-'+r.id))audit.callbackFeatured[anchor.id]=true;
   }
   for(const anchor of b.anchors??[])if(p.currentYear>anchor.year+4&&audit.callbackEligible[anchor.id]&&!audit.callbackReceipts[anchor.id])audit.callbackExpired[anchor.id]=true;
  }
  for(const arc of book.arcs){
   const old=audit.lastArcs[arc.id];
   if(old&&arc.closed&&!old.closed&&arc.chapters.length===old.chapters&&(arc.disposition?.reason??arc.disposition)==='expired')audit.directorExpiries++;
   audit.lastArcs[arc.id]={closed:!!arc.closed,chapters:arc.chapters.length};
  }
 }finally{Math.random=native;Date.now=nativeNow;}
}
export function noteDirectorOutcome(audit,arc,chapter,choice){
 if(!chapter)return;
 audit.directorActualChoices++;
 audit.directorActualDeclines+=Number(choice==='decline'||chapter.outcome==='declined');
 audit.directorActualChapter3+=Number(arc.chapters.length===3);
 audit.directorActualExplicitClosed+=Number(!!arc.closed);
}
export function finishRhythm(audit,s){
 for(const r of s.relationships)for(const rec of bondFor(s,r).callbackReceipts??[])audit.callbackReceipts[rec.anchorId]={year:rec.year,choice:rec.choice};
 const offered=Object.keys(audit.callbackEligible),answered=offered.filter(id=>audit.callbackReceipts[id]&&audit.callbackReceipts[id].year-audit.callbackEligible[id].sourceYear<=4);
 const expired=offered.filter(id=>!audit.callbackReceipts[id]&&(audit.callbackExpired[id]||s.currentYear>audit.callbackEligible[id].sourceYear+4));
 const {directorRepeatedContext,callbackEligible,callbackFeatured,callbackReceipts,callbackExpired,callbackClosures={},lastArcs,...counts}=audit;
 return {...counts,uniqueEligibleCallbacks:offered.length,uniqueFeaturedCallbacks:Object.keys(callbackFeatured).length,answeredInWindow:answered.length,explicitDeclinedOrBoundary:answered.filter(id=>callbackReceipts[id].choice==='boundary').length,expiredEligible:expired.length,callbackClosureReasons:Object.values(callbackClosures).reduce((n,k)=>({...n,[k]:(n[k]??0)+1}),{}),censoredEligible:offered.length-answered.length-expired.length};
}
