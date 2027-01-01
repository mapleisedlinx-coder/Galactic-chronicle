// Validate committed result provenance against exact frozen manifest/catalog.
// Reject an invented entry, discontinuous career chain, or fake terminal claim.
import {buildCatalogForEra} from '../../src/engine/testCatalog.ts';
import {getJobById} from '../../src/engine/catalogIndex.ts';
import {getRequiredPlanetsForJob} from '../../src/engine/jobLocation.ts';
import {getBranchTargetIds} from '../../src/engine/simulation/promotions.ts';
import {attemptSeedFor,servicePredecessorPath,olderNeutralPreludePlan} from './job-career-worker.mjs';
import {serviceJobGroup} from '../../src/engine/serviceJobCatalog.ts';
const catalog=new Map(),cat=e=>{if(!catalog.has(e))catalog.set(e,buildCatalogForEra(e));return catalog.get(e);};
const integer=Number.isSafeInteger,finite=Number.isFinite,cents=n=>Math.round(n*100),nonempty=x=>typeof x==='string'&&x.length>0;
const endReasons=new Set(['death','retirement','performance-dismissal','era-closure','event-closure','appointment-closure','same-id-rehire','era-transition','event-reassignment','annual-reassignment','appointment-reassignment']);
export function validateCareerResult(r,m,{pin,mode,hash,legacyQualificationSmoke=false}){
 const errors=[],need=(ok,msg)=>{if(!ok)errors.push(msg);};
 if(!r||!m)return ['missing row or manifest key'];
 need(r.schemaVersion===2,'schema version');
 need(r.index===m.index&&r.seed===m.seed&&r.source===pin&&r.eraId===m.eraId&&r.jobId===m.jobId&&r.tier===m.tier&&r.startClass===m.startClass,'manifest identity');
 need(r.auditMode===mode&&r.manifestHash===hash&&r.difficulty==='standard','execution identity');
 need(['career-ended','entry-ineligible','blocked','censored','error'].includes(r.status)&&nonempty(r.reason)&&typeof r.actualEntry==='boolean','outcome status');
 for(const k of ['actualYears','annualReceipts','preEntryYears','operations','successfulOperations','duties','successfulDuties','attemptCount'])need(integer(r[k])&&r[k]>=0,'count '+k);
 need(r.actualYears===r.annualReceipts&&r.successfulOperations<=r.operations&&r.successfulDuties<=r.duties,'receipt/work counts');
 need(finite(r.actualSalary)&&finite(r.actualPension),'signed payroll amount');
 need(Array.isArray(r.attempts)&&r.attempts.length>=1&&r.attempts.length<=3&&r.attemptCount===r.attempts.length,'bounded controlled attempts');
 if(Array.isArray(r.attempts))need(new Set(r.attempts.filter(a=>a.owner!=null).map(a=>a.owner)).size===r.attempts.filter(a=>a.owner!=null).length,'independent attempt owner uniqueness');
 const classes=['bounded-older-prelude-unattained','bounded-personal-cap-qualification','controlled-higher-rank-rehire','controlled-qualification-actual-hire-or-progression','intrinsic-catalog-incompatible','bounded-controlled-attempts-not-entered','unverified'];
 need(classes.includes(r.entryClassification),'honest entry classification');
 if(r.actualEntry)need(r.entryClassification===(r.controlledFixture?.qualification?.priorHistory?'controlled-higher-rank-rehire':'controlled-qualification-actual-hire-or-progression'),'controlled source classification');
 if(!r.actualEntry)need(r.entryClassification===(r.reason==='no-valid-species-in-era'?'intrinsic-catalog-incompatible':r.reason==='controlled-personal-cap-qualification'?'bounded-personal-cap-qualification':typeof r.reason==='string'&&r.reason.startsWith('controlled-older-prelude-')?'bounded-older-prelude-unattained':r.status==='entry-ineligible'?'bounded-controlled-attempts-not-entered':'unverified'),'nonentry classification');
 if(Array.isArray(r.attempts))r.attempts.forEach((a,i)=>{need(a.attemptIndex===i&&a.attemptSeed===attemptSeedFor(m.seed,i),'attempt seed '+i);if(i<r.attempts.length-1)need(!a.actualEntry&&a.status==='entry-ineligible','only pre-entry qualification retry');else need(a.actualEntry===r.actualEntry&&a.status===r.status&&a.reason===r.reason&&a.owner===r.owner&&a.attemptSeed===r.attemptSeed,'selected attempt matches row');});
 if(Array.isArray(r.attempts))for(const [i,a]of r.attempts.entries()){
  const trace=a.setup?.olderPrelude;if(!trace)continue;
  const c=cat(m.eraId),target=getJobById(c,m.jobId),plan=target&&olderNeutralPreludePlan(m,c,target),creation=a.setup.creation;
  need(i>0&&r.attempts.slice(0,i).some(p=>['controlled-era-transition-before-minimum-age','controlled-age-era-window'].includes(p.reason))&&plan&&JSON.stringify(trace.plan)===JSON.stringify(plan),'actual bounded older retry plan '+i);
  if(!plan)continue;
  need(trace.owner===a.owner&&creation?.owner===a.owner&&creation.initialEra===plan.sourceEra&&creation.initialAge===plan.startAge&&creation.initialYear===plan.startYear&&creation.faction==='independent_civilian'&&!a.setup.qualification?.priorHistory,'actual older creation and no synthetic earlier employment '+i);
  need(Array.isArray(trace.annuals)&&trace.annuals.length===a.preEntryYears&&trace.annuals.length<=plan.targetYear-plan.startYear,'actual older annual count '+i);
  if(Array.isArray(trace.annuals))trace.annuals.forEach((v,j)=>need(v.owner===a.owner&&v.year===plan.startYear+j+1&&v.age===plan.startAge+j+1&&finite(v.opening)&&finite(v.closing)&&finite(v.net)&&cents(v.opening)+cents(v.net)===cents(v.closing)&&integer(v.lineCount)&&v.lineCount>=0,'actual older annual receipt '+i+'/'+j));
  need(Array.isArray(trace.decisions)&&trace.decisions.every(d=>d.owner===a.owner&&integer(d.year)&&d.year>=plan.startYear&&d.year<=plan.targetYear&&d.age-plan.startAge===d.year-plan.startYear&&nonempty(d.action)&&typeof d.alive==='boolean'&&nonempty(d.fromEra)&&nonempty(d.toEra)),'actual older decisions '+i);
  if(trace.arrival){const x=trace.arrival;need(x.owner===a.owner&&x.year===plan.targetYear&&x.age===plan.targetAge&&x.era===plan.targetEra&&x.choiceId===plan.choiceId&&typeof x.alive==='boolean'&&Array.isArray(x.history)&&x.history.every(h=>h.source!=='audit-controlled-prerequisite')&&trace.annuals?.length===plan.targetYear-plan.startYear&&trace.decisions?.some(d=>d.action==='era:'+plan.choiceId&&d.fromEra===plan.sourceEra&&d.toEra===plan.targetEra&&d.year===plan.targetYear&&d.age===plan.targetAge&&d.alive===x.alive),'actual authored older neutral transition '+i);}
  if(a.actualEntry||a.reason==='controlled-older-prelude-entry-check')need(trace.arrival?.alive===true&&trace.arrival.faction==='independent_civilian'&&trace.arrival.jobId===null,'older neutral arrival before actual target qualification '+i);
  if(a.reason==='controlled-older-prelude-entry-check')need(!a.actualEntry&&Array.isArray(a.entryReasons)&&a.entryReasons.length>0,'older prelude attained age but not legal hire '+i);
  if(i===r.attempts.length-1)need(a.preEntryYears===r.preEntryYears&&JSON.stringify(trace)===JSON.stringify(r.controlledFixture?.olderPrelude),'selected older trace matches actual attempt '+i);
 }
 // Old non-counting diagnostics are retained as historical artifacts only.
 // Never allow an official row to inherit an over-cap controlled qualification.
 if(Array.isArray(r.attempts))for(const [i,a]of r.attempts.entries()){
  const q=a.setup?.qualification;if(!q)continue;
  if(legacyQualificationSmoke&&mode==='non-counting-smoke'&&!q.effectiveCaps)continue;
  const caps=q.effectiveCaps,requested=q.qualificationRequested,after=q.qualificationAfter,before=q.qualificationBefore,keys=['intellect','combat','charisma','forceLevel'],value=(v,k)=>k==='forceLevel'?v?.forceLevel:v?.stats?.[k];
  need(q.controlled===true&&typeof q.forceSensitive==='boolean'&&caps&&requested&&after&&before&&Array.isArray(q.capLimited),'recorded actual qualification caps '+i);
  if(caps&&requested&&after&&before){
   need(keys.every(k=>integer(caps[k])&&caps[k]>=50&&caps[k]<=100&&integer(value(requested,k))&&value(requested,k)>=0&&value(requested,k)<=100&&integer(value(after,k))&&value(after,k)===(k==='forceLevel'&&!q.forceSensitive?0:Math.max(0,Math.min(caps[k],value(requested,k))))&&finite(value(before,k))),'canonical personal cap settlement '+i);
   need(JSON.stringify(q.capLimited)===JSON.stringify(keys.filter(k=>value(after,k)<value(requested,k))),'disclosed cap-limited fields '+i);
  }
  if(a.reason==='controlled-personal-cap-qualification')need(a.status==='entry-ineligible'&&!a.actualEntry&&Array.isArray(a.controlledCapGaps)&&a.controlledCapGaps.length>0&&a.controlledCapGaps.length===a.entryReasons?.length,'bounded controlled profile, not intrinsic refusal '+i);
  if(i===r.attempts.length-1)need(JSON.stringify(q)===JSON.stringify(r.controlledFixture?.qualification),'selected qualification matches actual attempt '+i);
 }
 if(r.owner!=null)need(nonempty(r.owner)&&integer(r.finalAge)&&r.finalAge>=0&&integer(r.finalYear)&&nonempty(r.finalEra)&&finite(r.finalCredits)&&typeof r.alive==='boolean','final life metadata');
 if(r.entrySettlement){const q=r.entrySettlement;need(q.owner===r.owner&&integer(q.year)&&nonempty(q.jobId)&&q.controlledInduced===true&&finite(q.beforeCredits)&&finite(q.afterCredits)&&finite(q.actualDelta)&&cents(q.beforeCredits)+cents(q.actualDelta)===cents(q.afterCredits),'explicit controlled signing settlement');}
 const chain=r.careerChain;if(!Array.isArray(chain)){errors.push('career chain missing');return errors;}
 if(!r.actualEntry){need(chain.length===0&&!r.entry&&!r.firstAppointmentEnd&&!r.careerEnd&&r.actualYears===0&&r.terminalReceipt===null&&r.status!=='career-ended','never count wrong/predecessor appointment');return errors;}
 const e=r.entry;
 need(e&&e.jobId===m.jobId&&e.era===m.eraId&&e.rank===m.tier&&e.faction===m.faction&&e.owner===r.owner&&e.age>=m.minimumAge&&e.openingCredits===r.entryCredits&&finite(r.entryCredits),'exact target entry');
 if(e)need(integer(e.age)&&integer(e.year)&&r.finalAge-e.age===r.actualYears&&r.finalYear-e.year===r.actualYears,'actual career age/year duration');
 if(m.serviceGroup&&m.tier>1){
  // Explicit assigned-service rows cannot be accepted via same-title prior
  // history fixtures. Require the actual closed predecessor route, with an
  // exact promoted target row and no synthetic prior appointment.
  const svc=r.controlledFixture?.servicePredecessor,root=svc?.rootAppointment,closed=svc?.closed;
  const c=cat(m.eraId),target=getJobById(c,m.jobId),path=target&&servicePredecessorPath(c,target);
  need(svc&&root&&Array.isArray(closed)&&closed.length>0&&path&&svc.group===m.serviceGroup&&svc.rootJobId===path[0].id&&svc.targetJobId===m.jobId&&JSON.stringify(svc.pathIds)===JSON.stringify(path.map(j=>j.id))&&root.valid===true&&root.owner===r.owner&&root.jobId===svc.rootJobId&&root.rank===1&&root.era===m.eraId&&root.history?.source!=='audit-controlled-prerequisite'&&!r.controlledFixture?.qualification?.priorHistory&&e?.history?.promoted===true,'actual assigned-service predecessor route');
  if(Array.isArray(closed))for(const [i,seg] of closed.entries()){
   const a=seg.appointment,h=a?.history,z=seg.end,link=seg.continuation,next=closed[i+1]?.appointment??e;
   const j=a&&getJobById(c,a.jobId),n=next&&getJobById(c,next.jobId);
   need(a&&h&&z&&link&&next&&j&&n&&a.valid===true&&a.owner===r.owner&&a.era===m.eraId&&serviceJobGroup(j)===svc.group&&serviceJobGroup(n)===svc.group&&j.faction===m.faction&&n.faction===m.faction&&a.key===JSON.stringify([a.owner,a.historyIndex,a.startYear,a.jobId])&&h.jobId===a.jobId&&h.source!=='audit-controlled-prerequisite'&&h.endYear===null&&z.key===a.key&&z.owner===r.owner&&z.closedHistory?.jobId===a.jobId&&z.closedHistory?.startYear===a.startYear&&z.closedHistory?.endYear===z.year&&integer(z.year)&&z.year>=a.startYear&&next.historyIndex>a.historyIndex&&link.kind==='canonical-promotion'&&link.fromJob===j.id&&link.toJob===n.id&&link.toKey===next.key&&getBranchTargetIds(j,c).includes(n.id)&&next.history?.promoted===true,'actual closed service predecessor '+i);
   if(i===0)need(root?.key===a?.key,'service route begins actual assigned root');
   if(z?.action==='promotion')need(r.preEntryPromotions?.some(p=>p.year===z.year&&p.from===a?.jobId&&p.to===next?.jobId&&p.gateMet===true&&p.proof?.owner===r.owner&&p.proof.jobId===a?.jobId&&p.proof?.outcomes?.length>0&&p.proof.outcomes.every(o=>nonempty(o.id)&&integer(o.year)&&o.year>=a.startYear&&o.year<=z.year)),'actual service promotion work '+i);
  }
 }
 const {openingCredits,...entryWithoutCash}=e??{};
 need(chain.length>0&&JSON.stringify(chain[0]?.appointment)===JSON.stringify(entryWithoutCash),'chain begins exact target profile');
 const keys=new Set();
 for(const [i,seg] of chain.entries()){
  const a=seg.appointment,h=a?.history;
  need(a?.valid===true&&a.owner===r.owner&&integer(a.historyIndex)&&a.historyIndex>=0&&integer(a.startYear)&&integer(a.year)&&a.startYear<=a.year&&integer(a.age)&&a.age>=0&&nonempty(a.jobId)&&integer(a.rank)&&nonempty(a.faction)&&nonempty(a.era),'appointment '+i);
  if(!a||!h){errors.push('history '+i);continue;}
  need(a.key===JSON.stringify([a.owner,a.historyIndex,a.startYear,a.jobId])&&!keys.has(a.key),'exact unique appointment key '+i);keys.add(a.key);
  need(h.jobId===a.jobId&&h.factionId===a.faction&&h.rankTier===a.rank&&h.startYear===a.startYear&&h.endYear===null&&h.source!=='audit-controlled-prerequisite'&&integer(h.yearsServed)&&h.yearsServed>=0,'open actual history '+i);
  need(a.age<18?a.stationKind==='lawful-youth'&&a.employerId===null&&a.siteId===null:a.stationKind==='verified-adult'&&nonempty(a.employerId)&&nonempty(a.siteId),'age/station source '+i);
  try{
   const c=cat(a.era),j=getJobById(c,a.jobId);
   need(j&&j.title===h.title&&j.faction===a.faction&&j.rankTier===a.rank&&j.era.includes(a.era),'catalog-backed role '+i);
   if(j&&a.stationKind==='verified-adult'){
    const sites=getRequiredPlanetsForJob(j,c);const ids=a.employerId?.split('/')??[];
    need(c.planets.some(p=>p.id===a.siteId)&&ids[0]===j.faction&&ids[1]===a.siteId&&(!sites.length||sites.some(p=>p.id===a.siteId)),'actual catalog employer/site '+i);
   }
  }catch{errors.push('unknown catalog era '+i);}
  const end=seg.end;
  if(end){
   need(end.key===a.key&&end.owner===a.owner&&end.jobId===a.jobId&&end.historyIndex===a.historyIndex&&end.startYear===a.startYear&&integer(end.year)&&end.year>=a.startYear&&end.year<=r.finalYear&&integer(end.age)&&end.age>=a.age&&end.age-a.age===end.year-a.year&&nonempty(end.reason)&&nonempty(end.action)&&finite(end.openingCredits)&&finite(end.closingCredits)&&finite(end.actualCashDelta)&&cents(end.openingCredits)+cents(end.actualCashDelta)===cents(end.closingCredits),'end evidence '+i);
   const h2=end.closedHistory;need(h2&&h2.jobId===a.jobId&&h2.startYear===a.startYear&&h2.factionId===a.faction&&h2.rankTier===a.rank&&(end.reason==='death'?nonempty(end.deathEvidence):integer(h2.endYear)&&h2.endYear===end.year),'closed exact row '+i);
  }
  const next=chain[i+1]?.appointment,cont=seg.continuation;
  if(next){
   need(end&&cont&&cont.toKey===next.key&&cont.fromJob===a.jobId&&cont.toJob===next.jobId&&next.historyIndex>a.historyIndex&&next.startYear>=end.year&&next.age-end.age===next.year-end.year,'chain boundary '+i);
   if(cont?.kind==='canonical-promotion'){
    try{const c=cat(a.era),j=getJobById(c,a.jobId);const legal=j&&getBranchTargetIds(j,c).includes(next.jobId);const authored=j&&(j.promotionPath.nextJobId===next.jobId||j.promotionPath.branchJobIds?.includes(next.jobId)||j.promotion_paths?.includes(next.jobId));need(legal&&authored&&next.history?.promoted===true&&a.era===next.era&&(!cont.organicEventId||(cont.organicEventId.startsWith('living_career_promo__')&&cont.organicTarget===next.jobId&&decodeURIComponent(cont.organicEventId.split('__')[1]??'')===next.jobId)),'actual authored promotion '+i);}catch{errors.push('promotion catalog '+i);}
   }else if(cont?.kind==='documented-era-mapping')need(cont.eligible===true&&cont.matchedFromCareer===true&&cont.expectedJobId===next.jobId&&cont.fromEra===a.era&&cont.toEra===next.era&&cont.actualNextEra===next.era&&nonempty(cont.transitionId)&&nonempty(cont.choiceId),'documented actual era mapping '+i);
   else errors.push('unsupported continuation '+i);
  }else if(cont){
   need(r.status!=='career-ended'&&r.pendingContinuation?.appointment?.key===cont.toKey&&r.pendingContinuation?.continuation?.toKey===cont.toKey,'unverified pending successor separated from career end');
  }
 }
 if(r.firstAppointmentEnd)need(JSON.stringify(r.firstAppointmentEnd)===JSON.stringify(chain[0]?.end),'first end exact evidence');
 if(r.status==='career-ended'){need(chain.at(-1)?.end&&r.firstAppointmentEnd&&r.careerEnd&&JSON.stringify(r.careerEnd)===JSON.stringify(chain.at(-1).end)&&endReasons.has(r.careerEnd.reason)&&r.reason===r.careerEnd.reason,'actual terminal career closure');if(r.careerEnd?.reason==='death')need(r.alive===false,'actual dead terminal');}
 else need(!r.careerEnd,'no falsely claimed nonterminal end');
 if(r.actualYears>0){
  const t=r.terminalReceipt,rr=t?.receipt;
  need(t&&rr&&rr.ownerId===r.owner&&rr.year===t.year&&integer(t.year)&&t.year>e?.year&&t.year<=r.finalYear&&finite(t.opening)&&finite(t.closing)&&finite(rr.openingCredits)&&finite(rr.closingCredits)&&cents(t.opening)===cents(rr.openingCredits)&&cents(t.closing)===cents(rr.closingCredits),'terminal signed receipt provenance');
  if(rr&&Array.isArray(rr.lines)){need(rr.lines.every(l=>l.owner==='household'&&l.year===rr.year&&nonempty(l.sourceId)&&finite(l.amount)),'actual signed receipt lines');need(cents(rr.openingCredits)+rr.lines.reduce((n,l)=>n+cents(l.amount),0)===cents(rr.closingCredits),'terminal signed reconciliation');}else errors.push('receipt lines missing');
 }else need(r.terminalReceipt===null,'zero actual career years no pre-entry receipt substituted');
 return errors;
}
