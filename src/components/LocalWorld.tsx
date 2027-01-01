import { useMemo,useState } from 'react';
import { Building2,ChevronDown,Crown,Globe2,HeartPulse,Home,Landmark,School,Store,MapPin } from 'lucide-react';
import { getLivedIdentity } from '../engine/livedIdentity';
import { affiliationContext } from '../engine/allegianceReview';
import { employerWagePlanetId,localIndustryPremium, localSchoolFocus,residenceRegistrationPolicy } from '../engine/planetIdentity';
import { getJobById } from '../engine/catalogIndex';
import { schoolFocuses } from '../engine/lifePath';
import { getPlanetaryLivingAlmanac } from '../engine/daily/almanac';
import { actionCostLabel } from '../engine/actionCostLabel';
import { actSettlement,settlementView,institutionNames,type SettlementTicket } from '../engine/settlements';
import { getPlanetAncestorLegacy,visitAncestralLandmark } from '../engine/dynastyLegacy';
import { formatGalacticYear } from '../engine/enginePrimitives';
import type {VoyageTicket} from '../engine/frontier/hyperspace';
import { quoteCurrentVoyage } from '../engine/simulation/voyageQuote';
import { lifeDecisionBusy } from '../engine/lifeAvailability';
import { landscape } from '../engine/reimagined';
import { LocalChapterCard } from './LocalChapterCard';
import { RegionalCauseArchive, RegionalCauseCard } from './RegionalCauseCard';
import type { CharacterState,GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

type Props={state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn;embedded?:boolean;travel?:(id:string,ticket?:VoyageTicket)=>void};
const icons={clinic:HeartPulse,school:School,market:Store,housing:Home};
const signed=(n:number)=>`${n>=0?'+':''}${n}%`;
export function LocalWorld({state:s,catalog:c,commit,embedded=false,travel}:Props){
 const v=useMemo(()=>settlementView(s,c),[s,c]);
 const ancestorLegacy=useMemo(()=>v?getPlanetAncestorLegacy(s,c,v.planet.id):null,[s,c,v]);
 const [tab,setTab]=useState<'institutions'|'residence'|'history'>('institutions');
 const [selected,setSelected]=useState<SettlementTicket>();
 const [receiptNotice,setReceiptNotice]=useState('');
 const [isOpen,setIsOpen]=useState<boolean>(()=>Boolean(ancestorLegacy?.inheritedMark));
 const homeTrip=useMemo(()=>{if(tab!=='residence'||!v||v.resident||!travel)return;const planet=c.planets.find(p=>p.id===v.residence.planet);if(!planet)return;const quote=quoteCurrentVoyage(s,planet.id,c);return {entry:{planet},fare:quote.fare,ap:quote.apCost,ticket:quote.ticket,lock:lifeDecisionBusy(s)?'Finish the current decision first.':quote.reason??''};},[s,c,tab,v,travel]);
 if(!v||!s.alive||s.prison||s.sandboxRules?.challenge!=null)return null;
 const {record:r,planet:p,residence,impact,quote,identity,projectBudget,projectAppointment}=v;
 const belonging=affiliationContext(s,c),lived=getLivedIdentity(s,c);
 const registration=residenceRegistrationPolicy(s,p,quote.controller);
 const job=getJobById(c,s.currentJobId),wagePremium=localIndustryPremium(s,c,job),workPlanet=employerWagePlanetId(s,c,job),workName=c.planets.find(x=>x.id===workPlanet)?.name??workPlanet,schoolFocus=localSchoolFocus(p),almanac=getPlanetaryLivingAlmanac(s,c),festival=almanac.activeFestival;
 const dynastyName=s.dynastyName||s.name.split(' ').at(-1)||s.name;
 const options=v.choices.filter(x=>tab==='institutions'?['listen','start','volunteer','fund','staff','coordinate','decline','experience'].includes(x.ticket.action):tab==='residence'?['settle','household'].includes(x.ticket.action):false);
 const chosen=options.find(x=>selected?.owner===s.id&&selected?.planet===p.id&&selected?.year===s.currentYear&&selected?.action===x.ticket.action&&selected?.kind===x.ticket.kind&&selected?.project===x.ticket.project&&selected?.move===x.ticket.move);
 const pid=embedded?'horizons-local':'local-world';
 const projectReceipts=(v.book.projectReceipts??[]).filter(entry=>entry.planet===p.id).slice(0,8);
 const completions=(v.book.projectCompletions??[]).filter(entry=>entry.planet===p.id).slice(0,4);
 const summarySub=ancestorLegacy?.inheritedMark
  ?`House ${dynastyName} footprint · ${ancestorLegacy.inheritedMark.reputationLabel}`
  :r.project
   ?institutionNames[r.project.kind].project+' '+r.project.progress+'%'
   :!lived.residence
    ?'Residence not recorded'
    :lived.awayFromResidence
     ?'Visiting · home on '+lived.residence.name
     :lived.residence.source==='recorded'?'Your registered residence':'Your starting home';
 const heading=<><Globe2 size={19}/><span className="min-w-0"><strong className="block text-sm">Your local world · {p.name}</strong><small className="block text-[#A7BCCB] break-words">{summarySub}</small></span></>;
 const content=<div data-testid={pid+'-body'} className="space-y-3 pt-2">
  <div className="relative rounded-xl overflow-hidden min-h-[105px] bg-[#152238]" style={{isolation:'isolate'}}><img src={landscape(p)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover -z-10"/><div className="min-h-[105px] flex flex-col justify-end bg-gradient-to-t from-black/95 via-black/50 to-black/10 p-3"><small>{p.region} · {c.factions.find(f=>f.id===quote.controller)?.name??'Independent'}</small><h3 className="text-lg font-bold">{p.name}</h3><p className="text-xs">{v.site?.place??'Local district'} · {quote.label??'Ordinary local conditions'}</p></div></div>
  <LocalChapterCard state={s} catalog={c} commit={commit} scope={pid}/>
  <section data-testid={pid+'-belonging'} className="rounded-lg border border-[#36556A] bg-[#10202E] p-3 text-xs space-y-1 break-words">
   <h4 className="text-sm font-bold text-[#FDE68A]">Your connection to this world</h4>
   <p><strong>Current station:</strong> {lived.currentPlace?.name??'Not recorded'} · {!lived.residence?'Residence not recorded':lived.awayFromResidence?'Visiting':'Resident'}</p>
   <p><strong>{lived.residence?.source==='recorded'?'Registered residence':'Starting home'}:</strong> {lived.residence?.name??'Not recorded'}</p>
   {s.age>=18&&<p><strong>Personal affiliation:</strong> {belonging.unaligned?'Unaligned':belonging.membershipName??'Not recorded'}{!belonging.unaligned&&!belonging.membershipActive?' · Not an active membership':''}</p>}
   {s.age<18&&<p><strong>Upbringing:</strong> {lived.upbringing.label}. {lived.upbringing.detail}{lived.upbringing.guardian?' · Caregiver: '+lived.upbringing.guardian.name:''}</p>}
   <p><strong>Birthplace:</strong> {lived.birthplace?.name??'Not recorded'}. {s.age>=18?'Affiliation does not automatically grant local office, citizenship or an appointment.':'A child’s location and family context do not establish adult membership.'}</p>
  </section>
  {ancestorLegacy?.inheritedMark && (
   <div data-testid={pid+'-ancestor-footprint'} className="rounded-xl border border-[#E0A43E]/40 bg-[#17130B] p-3 space-y-2 text-xs">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
     <strong className="text-[#FDE68A] inline-flex items-center gap-1.5"><Crown size={14} className="shrink-0" aria-hidden="true"/><span>House {dynastyName} Footprint on {p.name}</span></strong>
     <span className={'font-mono-tabular text-[11px] font-semibold '+(ancestorLegacy.inheritedMark.reputationDelta>=0?'text-[#86EFAC]':'text-[#FCA5A5]')}>{ancestorLegacy.inheritedMark.reputationLabel} ({ancestorLegacy.inheritedMark.reputationDelta>=0?'+':''}{ancestorLegacy.inheritedMark.reputationDelta})</span>
    </div>
    <ul className="space-y-1 text-[#E2E8F0]">
     {ancestorLegacy.inheritedMark.landmarks.slice(0,4).map(lm=><li key={lm.id}><strong>{lm.label}</strong> <span className="text-[#94A3B8]">· {lm.ancestorName} (Gen {lm.generation})</span></li>)}
    </ul>
    {ancestorLegacy.canVisitLandmark ? (
     <button type="button" data-testid={pid+'-visit-ancestor'} onClick={()=>{const res=visitAncestralLandmark(s,c,p.id);if(res.success&&res.state!==s)commit(res.state,res.message,'confirm');}} className="min-h-[40px] px-3 rounded-lg bg-[#D98A2B] text-[#090B0E] font-bold text-xs hover:bg-[#EBBA61] whitespace-nowrap">Visit Ancestral Landmark · Free</button>
    ) : ancestorLegacy.visitLockReason ? (
     <small className="block text-[#94A3B8]">{ancestorLegacy.visitLockReason}</small>
    ) : null}
   </div>
  )}
  {!ancestorLegacy?.inheritedMark && ancestorLegacy?.liveMark && ancestorLegacy.liveMark.landmarks.length > 0 && (
   <div data-testid={pid+'-live-footprint'} className="rounded-lg border border-[#344359] bg-[#0F1824] px-3 py-2 text-xs text-[#CBD5E1]">
    <strong className="text-[#FDE68A]">Shaping House {dynastyName}’s future mark:</strong> {ancestorLegacy.liveMark.landmarks.map(l=>l.label).slice(0,2).join(' · ')} will remain visible to your heirs on {p.name}.
   </div>
  )}
  <p className="text-xs text-[#B8C7D5]">Simulated local institutions, based on catalog geography and actual conditions. Culture is lore-inspired; the local laws and community traditions are game simulations, not official canon institutions.</p>
  <nav aria-label="Local world sections" className="grid grid-cols-3 gap-1">
   {(['institutions','residence','history'] as const).map(t=><button key={t} type="button" aria-pressed={t===tab} data-testid={pid+'-tab-'+t} onClick={()=>{setTab(t);setSelected(undefined);}} className={'min-h-[44px] rounded-lg border px-1 text-xs capitalize whitespace-normal break-words '+(tab===t?'border-[#E0A43E] text-[#FCE1AA] bg-[#2A2115]':'border-[#344359]')}>{t}</button>)}
  </nav>
  {tab==='institutions'&&<>
   <RegionalCauseCard state={s} catalog={c} planetId={p.id} pid={pid+'-regional-cause'}/>

   <section data-testid={pid+'-identity'} className="rounded-lg border border-[#36556A] bg-[#10202E] p-3 space-y-2 text-xs">
    <h4 className="text-sm font-bold text-[#FDE68A]">Local identity</h4>
    <p><strong>Culture:</strong> {identity.profile.culture}. {identity.profile.custom}</p>
    <p><strong>Livelihoods:</strong> {identity.profile.industry}.{wagePremium>0?' Your current job matches industry on '+workName+': +'+wagePremium+'% annual wages (included in the forecast).':''}</p>
    <p><strong>Learning:</strong> {identity.profile.schoolName} · {identity.profile.school}.{schoolFocus?' '+schoolFocuses[schoolFocus].label+' receives +2 extra aptitude effort in the first school project.':''}</p>
    <p><strong>Local rules:</strong> {identity.law}</p>
    <p><strong>Community festival:</strong> {festival?festival.name+' · Active this year':almanac.festivalLockReason?almanac.festivalLockReason:identity.profile.isolated?'No public festival programme here.':identity.profile.festivalName+' · Not active this year'}</p>
   </section>
   <div data-testid={pid+'-institutions'} className="grid grid-cols-2 gap-2">
    {v.institutions.map(i=>{const Icon=icons[i.kind];const delta=v.previous?i.score-v.previous.metrics[i.kind]:0;return <div key={i.kind} className="rounded-lg bg-[#101B2B] border border-[#344359] p-2 min-w-0 space-y-1"><div className="flex items-center gap-1"><Icon size={15} className="shrink-0 text-[#84BDD0]"/><b className="text-xs break-words">{i.label}</b></div><strong className="text-sm">{i.score}/100</strong><progress max={100} value={i.score} className="w-full block h-2 accent-[#68D3BD]"/><small className="block text-[#B8C7D5]">{i.status}{delta!==0?' · '+(delta>0?'+':'')+delta+' this year':''}</small><small className="block text-[#9FB0C3] break-words">{i.districtName}</small><small className="block">{i.completed} completed improvements{i.contact?' · '+i.contact.name+' works locally in this field':''}</small></div>})}
   </div>
   <div className="rounded-lg border border-[#36556A] bg-[#10202E] p-2 space-y-1" data-testid={pid+'-project'}>
    {r.project?<><b><Landmark size={15} className="inline"/> Community project: {institutionNames[r.project.kind].project}</b><p className="text-xs">Started {formatGalacticYear(r.project.started)} · {r.project.labor} recorded family shifts · {r.project.funds.toLocaleString()} cr recorded family contributions</p>{projectBudget?<div data-testid={pid+'-public-budget'} className="rounded border border-[#36556A] bg-[#0B1722] p-2 text-xs space-y-1"><b>Public materials {r.project.budget?'budget':'preview'} · not personal funds</b><p>{!r.project.budget?'First grant is not yet recorded. ':''}{projectBudget.balance.toLocaleString()} cr available · {projectBudget.spent.toLocaleString()} cr used</p><p className="text-[#B8C7D5]">Initial allocation {projectBudget.initial.toLocaleString()} cr + later allocations {projectBudget.allocated.toLocaleString()} cr − spent {projectBudget.spent.toLocaleString()} cr = {projectBudget.balance.toLocaleString()} cr balance.</p></div>:<p data-testid={pid+'-public-budget'} className="text-xs text-[#CBD5E1]">Legacy project; public materials ledger will be recorded on the next applicable action or settlement.</p>}<progress max={100} value={r.project.progress} className="w-full block accent-[#D8B46C] h-2"/><small>{r.project.progress}/100 · Eligible community work continues each year; non-relief projects pause during siege. Opening occurs after an annual settlement, never an instant payout or appointment. Public materials are spent on the project, not paid to you.</small>{projectAppointment&&<p data-testid={pid+'-project-role'} className="text-xs text-[#93D5FF]">Your verified local appointment: {getJobById(c,projectAppointment.jobId)?.title??'Recorded role'} · {projectAppointment.role==='manager'?'authorized project coordination':'staff contribution'}.</p>}</>:<><b>{identity.profile.isolated?"Remote support facilities":"Community projects"}</b><p className="text-xs">{identity.profile.isolated?"Scores represent field and station support, not a resident city. There is no independent civic project authority here.":"Local needs and economic conditions determine proposals. You can initiate an improvement when eligible."}</p></>}
   </div>
   <p className="text-xs" data-testid={pid+'-migration'}>Recorded household/contact moves this year: {v.migration.arrivals} arrivals · {v.migration.departures} departures. Ordinary travel is not a permanent move.</p><p className="text-xs text-[#C6D3E2]" data-testid={pid+'-economy'}>Completed projects contribute persistent adjustments to the same market used by wages, living costs, businesses and NPC livelihoods: wages {signed(impact.pay)}, living costs {signed(impact.cost)}, business {signed(impact.business)}, cargo {signed(impact.cargo)}. Completed market improvements can also lower passenger fares, up to 6% per voyage.</p>
  </>}
  {tab==='residence'&&residence.planet!==p.id&&<RegionalCauseCard state={s} catalog={c} planetId={residence.planet} pid={pid+'-home-regional-cause'}/>}
  {tab==='residence'&&<div className="space-y-2" data-testid={pid+'-residence'}><section data-testid={pid+'-registration-policy'} data-status={registration.status} className="rounded-lg border border-[#41617A] p-3 text-xs space-y-1"><b className="text-white">Local civilian registration · {registration.status==='humanitarian'?'Humanitarian access':registration.status==='restricted'?'Restricted':'Open'}</b><p>{registration.detail}</p>{registration.lock&&<p className="text-[#F5A3A3]">{registration.lock}</p>}</section><div className="rounded-lg border border-[#344359] p-3"><b><Home size={16} className="inline"/> {lived.residence?(lived.residence.source==='recorded'?'Registered residence: ':'Starting home: ')+lived.residence.name:'Residence not recorded'}</b>{lived.residence?.source==='recorded'&&lived.residence.since!==undefined&&<p className="text-xs">Since {formatGalacticYear(lived.residence.since)} · {lived.residence.years??0} recorded years lived there</p>}<p className="text-xs"><MapPin size={14} className="inline"/> Current station: {p.name} · Birthplace: {lived.birthplace?.name??'Not recorded'}</p><p className="text-xs text-[#9FBCCF]">Visiting is not a permanent relocation. Once you register an address, household living expenses follow it (70% residence, 30% travel station when away); wages follow your actual employer’s station. Properties, career and birthplace never transfer automatically.</p></div>{residence.former.length>0&&<p className="text-xs">Past residences: {residence.former.map(id=>c.planets.find(x=>x.id===id)?.name??id).join(' · ')}</p>}{!v.resident&&<section data-testid={pid+'-household-members'} className="rounded-lg border border-white/15 p-3 space-y-1 text-xs"><b className="text-white">Eligible household members at the recorded address</b>{v.members.length?<ul className="space-y-1">{v.members.map(r=><li key={r.id} data-testid={pid+'-move-member'} data-member-id={r.id} className="break-words">{r.name} · {r.relationTitle??r.role} · age {r.age??'Unknown'}{r.custody?' · '+r.custody.plan+' custody':''}</li>)}</ul>:<p>No eligible household member is currently confirmed at your old residence.</p>}<p>Relocation applies only to the exact listed eligible people. Shared-custody, unrelated, detained, deceased and independently living contacts are not moved automatically.</p></section>}{homeTrip&&<button type="button" data-testid={pid+'-return'} disabled={!!homeTrip.lock} onClick={()=>travel?.(homeTrip.entry.planet.id,homeTrip.ticket)} className="w-full min-h-[44px] border border-[#C7A469] rounded-lg p-2 text-left text-sm disabled:opacity-50"><strong>Return to your residence</strong><small className="block">{homeTrip.lock||actionCostLabel(s,homeTrip.ap,homeTrip.fare)}</small><small className="block">Review the exact fare and arrival conditions; returning does not move property, work or your family.</small></button>}</div>}
  {tab==='history'&&<div data-testid={pid+'-history'} className="space-y-2"><b>Known worlds · {Object.keys(v.book.worlds).length}</b><p className="text-xs">Tracked worlds evolve yearly, even while you are away. Family successors inherit public improvements and history, not your personal address.</p>{v.book.reports.length?v.book.reports.slice(0,12).map((r,i)=><article key={r.year+'/'+r.planet+'/'+i} className="border border-[#344359] rounded p-2 text-xs"><small className="text-[#9FBCCF]">{formatGalacticYear(r.year)} · {c.planets.find(x=>x.id===r.planet)?.name??r.planet}</small><p>{r.text}</p></article>):<p className="text-xs">Your community milestones will appear here.</p>}</div>}
  {tab==='history'&&<RegionalCauseArchive state={s} catalog={c} planetId={p.id} pid={pid+'-regional-ledger'}/>}
  {tab==='history'&&<RegionalCauseArchive state={s} catalog={c} excludePlanetId={p.id} pid={pid+'-other-worlds-ledger'}/>}
  {tab==='history'&&(projectReceipts.length>0||completions.length>0)&&<section data-testid={pid+'-project-receipts'} className="space-y-2 rounded-lg border border-[#344359] p-3 text-xs text-[#CBD5E1]"><h4 className="text-sm font-bold text-white">Recorded local service</h4><p>No personal pay or automatic rank is awarded for these public contributions.</p>{projectReceipts.map((entry,i)=><article key={entry.owner+'/'+entry.year+'/'+entry.started+'/'+entry.action+'/'+i} data-testid={pid+'-receipt-'+entry.action} className="border-t border-white/10 pt-2 space-y-1 break-words"><b className="block text-white">{institutionNames[entry.kind].project} · {entry.action==='decline'?'Declined':entry.action==='staff'?'Staff service':entry.action==='coordinate'?'Coordinated work':entry.action==='fund'?'Funding contribution':entry.action==='volunteer'?'Volunteered':'Project started'}</b><p>{formatGalacticYear(entry.year)} · {entry.owner===s.id?'Your record':'Earlier family record'} · {entry.role}</p><p>Personal cost: {entry.personalCredits.toLocaleString()} cr · {entry.ap} AP</p><p>Public materials: {entry.publicBefore.toLocaleString()} − {entry.publicSpent.toLocaleString()} = {entry.publicAfter.toLocaleString()} cr</p><p>Project progress: {entry.progressBefore} → {entry.progressAfter}/100</p></article>)}{completions.map((entry,i)=><article key={entry.era+'/'+entry.started+'/'+entry.kind+'/'+i} data-testid={pid+'-project-completion'} className="border-t border-white/10 pt-2 space-y-1"><b className="block text-white">{institutionNames[entry.kind].project} completed · {formatGalacticYear(entry.year)}</b><p>Recorded family support: {entry.labor} shifts · {entry.funds.toLocaleString()} cr.</p><p>Public materials used: {entry.budget.spent.toLocaleString()} cr · returned unused {entry.returned.toLocaleString()} cr to the public budget.</p></article>)}</section>}
  {receiptNotice&&<p role="status" data-testid={pid+'-action-receipt'} className="text-xs text-[#93D5FF] leading-relaxed">{receiptNotice}</p>}
  {selected&&!chosen&&<div data-testid={pid+'-stale-quote'} role="status" className="rounded-lg border border-[#D79A58]/55 p-3 text-xs">The current terms or eligible members changed. Review the fresh quote. <button type="button" data-testid={pid+'-refresh'} onClick={()=>setSelected(undefined)} className="min-h-[46px] rounded border border-white/20 p-2">Dismiss stale quote</button></div>}
  {options.map(o=><div key={o.ticket.action} className="space-y-1"><button type="button" data-testid={pid+'-'+o.ticket.action} disabled={!!o.lock} aria-expanded={chosen?.ticket.action===o.ticket.action} onClick={()=>setSelected(chosen?.ticket.action===o.ticket.action?undefined:o.ticket)} className="w-full min-h-[48px] p-2 rounded-lg border border-[#344359] bg-[#101C2C] disabled:opacity-50 text-left"><strong className="block text-sm break-words">{o.label}</strong><small className="block text-xs text-[#BCCCD9]">{o.lock||actionCostLabel(s,o.ap,o.credits)}</small></button>{chosen?.ticket.action===o.ticket.action&&<div className="rounded-lg border border-[#C7A469] bg-[#191B20] p-2 text-xs"><p>{o.detail}</p>{o.ticket.action==='settle'||o.ticket.action==='household'?<p className="mt-1 text-[#CBD5E1]">{c.planets.find(x=>x.id===residence.planet)?.name??residence.planet} → {p.name}. {o.ticket.action==='settle'?'Only your own address changes; no other member moves.':`Exact eligible members: ${v.members.map(r=>r.name+' ('+(r.relationTitle??r.role)+', age '+(r.age??'unknown')+')').join(' · ')}.`} An owned or leased remote property remains separate.</p>:null}<button type="button" data-testid={pid+'-confirm'} disabled={!!o.lock} onClick={()=>{if(!selected)return;const n=actSettlement(s,c,selected);setSelected(undefined);if(n!==s){const entry=n.chronicle.find(e=>!s.chronicle.some(old=>old.id===e.id));const text=entry?.body??o.label;setReceiptNotice(text);commit(n,entry?.title??o.label,'confirm');}else setReceiptNotice('That project opportunity changed. Review the current quote.');}} className="mt-2 min-h-[44px] w-full px-2 rounded-lg bg-[#75552A] text-[#FFF0D0] font-bold">Confirm · {actionCostLabel(s,o.ap,o.credits)}</button><button type="button" data-testid={pid+'-cancel'} onClick={()=>setSelected(undefined)} className="mt-2 min-h-[44px] w-full rounded-lg border border-white/20 px-2">Cancel · no action</button></div>}</div>)}
 </div>;
 if(embedded)return <section data-testid={pid} className="rounded-lg border border-[#344359] p-2"><div className="flex items-center gap-2">{heading}</div>{content}</section>;
 return <details id={pid} data-testid={pid} data-wf-section="Your local world" open={isOpen} onToggle={e=>setIsOpen(e.currentTarget.open)} className="lc-panel lc-body"><summary className="min-h-[48px] flex items-center gap-2 cursor-pointer"><Building2 size={19}/><div className="flex items-center gap-2 min-w-0 flex-1">{heading}</div><ChevronDown size={17}/></summary>{content}</details>;
}
