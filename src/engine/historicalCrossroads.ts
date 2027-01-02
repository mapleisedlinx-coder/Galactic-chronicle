import type {CharacterState as Life,GameCatalog,EraTransition,TransitionChoice,RelationshipRecord as Person} from './types';
import type {Story} from './lifeStories';
import {historicalCrossroadsReceipts,HISTORICAL_CROSSROADS_AP_KEY,type HistoricalCrossroadsReceipt,type CrossroadsChoice,type CrossroadsResponse} from './historicalCrossroadsModel';
export {historicalCrossroadsReceipts} from './historicalCrossroadsModel';
import {lifeDecisionBusy} from './lifeAvailability';
import {hasActionPoints,spendActionPoint} from './actionPoints';
import {identityFor,bondFor,personalBoundaryFor,recordPersonInteraction} from './people/personality';
import {historyFor,remember} from './sharedLife';
import {captureMilestoneArchive} from './chronicle/milestoneArchive';
import {makeChronicle,prependChronicle} from './chronicle/entries';
import {getPlanetById,getEraById,getFactionById,getJobById} from './catalogIndex';
import {verifiedOpenCareerRow} from './careerStationCore';
const route=(s:Life)=>s.timeline?.id??s.id;
const apKey=HISTORICAL_CROSSROADS_AP_KEY;
/** Only the authoritative ordinary transition resolver creates a fresh source receipt. */
export function recordHistoricalCrossroads(before:Life,after:Life,tr:EraTransition,choice:TransitionChoice,entryId:string,c:GameCatalog):Life{
 if(before.id!==after.id||route(before)!==route(after)||before.pendingTransitionId!==tr.id||before.triggeredTransitions.includes(tr.id)||after.pendingTransitionId||!after.triggeredTransitions.includes(tr.id)||after.eraId!==tr.to_era||before.currentYear!==after.currentYear||before.age!==after.age||choice.isFactionPreservation||choice.isTimelineDivergence)return after;
 const e=after.chronicle.find(x=>x.id===entryId&&x.year===after.currentYear&&x.age===after.age&&['milestone','death'].includes(x.type));if(!e)return after;
 const prior=historicalCrossroadsReceipts(after);if(prior.some(x=>x.transitionId===tr.id))return after;
 const actualJob=(s:Life)=>{const j=getJobById(c,s.currentJobId);return verifiedOpenCareerRow(s,j??undefined)?j!.id:null;};
 const r:HistoricalCrossroadsReceipt={owner:after.id,route:route(after),earnedRoute:route(after),transitionId:tr.id,choiceId:choice.id,title:tr.title,choiceLabel:choice.label,sourceChronicleId:e.id,sourceTitle:e.title,year:after.currentYear,age:after.age,fromEraId:before.eraId,toEraId:after.eraId,fromFactionId:before.factionId,toFactionId:after.factionId,planetId:after.currentPlanetId&&getPlanetById(c,after.currentPlanetId)?after.currentPlanetId:undefined,fromJobId:actualJob(before),toJobId:actualJob(after),expiresYear:after.currentYear+1};
 return captureMilestoneArchive({...after,historicalCrossroads:{owner:after.id,route:route(after),version:1,records:[r,...prior].slice(0,16)}});
}
function willingFamily(s:Life,c:GameCatalog){
 if(!s.currentPlanetId||!getPlanetById(c,s.currentPlanetId))return;
 const kin=(r:Person)=>s.age<18?/^(Parent|Guardian|Mother|Father)$/i.test(r.role):/^(Parent|Guardian|Mother|Father|Sibling|Brother|Sister|Spouse|Partner|Child|Son|Daughter)$/i.test(r.role);
 return s.relationships.filter(r=>r.id!==s.id&&kin(r)&&r.alive!==false&&!r.detained&&(r.age??0)>=18&&r.currentPlanetId===s.currentPlanetId&&r.affinity>=45&&bondFor(s,r).trust>=45&&bondFor(s,r).grievance<35&&!personalBoundaryFor(s,r)&&!historyFor(s,r).estranged&&s.relationships.filter(x=>x.id===r.id||identityFor(x).key===identityFor(r).key).length===1).sort((a,b)=>bondFor(s,b).trust-bondFor(s,a).trust||a.id.localeCompare(b.id))[0];
}
export function historicalCrossroadsView(s:Life,c:GameCatalog){
 if(s.age<6||s.sandboxRules?.challenge!=null||lifeDecisionBusy(s)||s.pendingProceduralEvent||s.annualApLedger?.actionUsage?.[apKey])return;
 const record=historicalCrossroadsReceipts(s,c).find(r=>!r.response&&r.toEraId===s.eraId&&r.planetId&&r.planetId===s.currentPlanetId&&s.currentYear<=r.expiresYear);if(!record||!getPlanetById(c,record.planetId!))return;
 const actor=willingFamily(s,c),ap=s.age>=18?1:0;
 const title='After '+record.title;
 const text='You lived through '+record.title+' on '+getPlanetById(c,record.planetId!)!.name+'. '+(getEraById(c,record.fromEraId)?.name??record.fromEraId)+' → '+(getEraById(c,record.toEraId)?.name??record.toEraId)+'. Your recorded choice: '+record.choiceLabel+'. '+(record.fromFactionId!==record.toFactionId?'Your personal affiliation changed to '+(getFactionById(c,record.toFactionId)?.name??record.toFactionId)+'. ':'Your recorded personal affiliation did not change. ')+'What do you want to remember about your own life? No new office or allegiance is granted.';
 const ticket=JSON.stringify([s.id,route(s),s.currentYear,s.age,s.currentPlanetId,record.transitionId,record.choiceId,record.sourceChronicleId,actor?.id,actor&&identityFor(actor).key,actor&&bondFor(s,actor),actor?.affinity,s.actionsRemaining]);
 const choices:{id:CrossroadsChoice;label:string;detail:string;lock?:string}[]=[{id:'remember',label:'Keep a private account',detail:'Free · no credits, AP, rank or standing change'},...(actor?[{id:'talk' as const,label:'Talk with '+actor.name,detail:(ap&&!s.sandboxRules?.unlimitedActions?'1 AP':'Free')+' · no credits; up to +3 affinity with this willing local relative',lock:ap&&!hasActionPoints(s)?'Needs 1 AP':undefined}]:[]),{id:'decline',label:'Continue with everyday life',detail:'Free · no effect; close this optional chapter'}];
 return {record,title,text,choices,ticket};
}
export function resolveHistoricalCrossroads(s:Life,c:GameCatalog,ticket:string,id:CrossroadsChoice):Life{
 const v=historicalCrossroadsView(s,c);if(!v||v.ticket!==ticket||!v.choices.some(q=>q.id===id&&!q.lock))return s;
 const actor=id==='talk'?willingFamily(s,c):undefined,ap=spendActionPoint(s,apKey,id==='talk'&&s.age>=18?1:0);if(!ap.allowed||id==='talk'&&!actor)return s;
 const affinity=actor?Math.min(3,100-actor.affinity):0;
 const text=id==='remember'?'You kept a private account of your own recorded choice, without claiming that you governed the historical outcome.':id==='talk'?'You and '+actor!.name+' talked about how this recorded transition affected your own life. They agreed to listen. No official power or promise of relocation followed.':'You chose to continue your ordinary life without a new commitment.';
 const entry=makeChronicle(s,'historical_crossroads','milestone','Historical crossroads · '+v.record.title,text);
 const response:CrossroadsResponse={choice:id,year:s.currentYear,age:s.age,ap:ap.spentCost,entryId:entry.id,...(actor?{actorId:actor.id,actorKey:identityFor(actor).key,actorName:actor.name,affinityDelta:affinity}:{})};
 const records=historicalCrossroadsReceipts(s).map(r=>r.transitionId===v.record.transitionId?{...r,response}:r);
 return captureMilestoneArchive({...ap.state,relationships:actor?s.relationships.map(p=>p===actor?remember(s,recordPersonInteraction(s,{...p,affinity:p.affinity+affinity},'listen',text),text):p):s.relationships,historicalCrossroads:{owner:s.id,route:route(s),version:1,records},chronicle:prependChronicle(entry,s.chronicle)});
}
export function historicalCrossroadsStories(s:Life,c:GameCatalog):Story[]{
 const v=historicalCrossroadsView(s,c);if(!v)return [];
 return [{id:'historical-crossroads-'+v.record.transitionId,title:v.title,text:v.text,cause:v.record.sourceTitle,priority:2,category:'relationships',locationId:v.record.planetId,ticket:v.ticket,choices:v.choices.map(q=>({...q,decision:{kind:'Story',key:'historical-crossroads-'+v.record.transitionId,title:v.title,choice:q.label},run:(latest=s)=>resolveHistoricalCrossroads(latest,c,v.ticket,q.id)}))}];
}
