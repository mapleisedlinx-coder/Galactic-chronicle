import type { CharacterState,GameCatalog } from '../engine/types';
import type { PreYearLedgerReport } from '../engine/preYearLedger';
import { getCreditRecovery } from '../engine/creditSinks';
import { careerAttendance } from '../engine/careerNetwork';
import { employmentRecoveryStatus } from '../engine/reappointment';
import { housingRecoveryQuote } from '../engine/realEstateHousehold';
import { quoteHousingTierChange } from '../engine/simulation/housingQuote';
import { formatGalacticYear } from '../engine/enginePrimitives';

const cr=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:2})+' cr';
const signed=(n:number)=>(n>0?'+':'')+cr(n);
const debtLineIds=new Set(['debt-interest','debt-collections','debt-principal']);
const familyLineIds=new Set(['family-care','custody-support']);
const homeLineIds=new Set(['housing-rent','property-net']);

/** Facts, not a new action system. Each link opens the existing owner's actual
 * quote/action screen; no review implies a job offer, cash or guaranteed cure. */
export function RecoveryOverview({state,catalog,ledger,links,scope}:{state:CharacterState;catalog:GameCatalog;ledger:PreYearLedgerReport;links:Map<string,()=>void>;scope:'life'|'credit'}){
 if(!state.alive||state.age<18||state.sandboxRules?.challenge!=null||state.prison)return null;
 const debt=getCreditRecovery(state),work=employmentRecoveryStatus(state,catalog),attendance=careerAttendance(state,catalog),home=housingRecoveryQuote(state);
 const finances=ledger.openingCredits<0||ledger.projectedClosing<0||debt.delinquent>0||debt.quarantined>0;
 const injury=state.activeInjury;
 if(!finances&&!work&&!attendance.unpaidAway&&!home&&!injury)return null;
 const downsize=finances?quoteHousingTierChange(state,'spacer_berth',catalog):undefined;
 const lines=ledger.expenseLines.filter(l=>debtLineIds.has(l.id)||familyLineIds.has(l.id)||homeLineIds.has(l.id));
 const destination=(key:string,label:string)=>{const action=links.get('jump-'+key);return action?<button key={key} type="button" data-testid={'recovery-'+scope+'-'+key} onClick={action} className="min-h-[44px] rounded border border-[#49617B] px-3 py-2 text-left text-xs font-semibold text-[#D7E0EB]">{label}</button>:null;};
 const homeSaving=downsize&&downsize.currentAnnualHousing-downsize.projectedAnnualHousing;
 return <section data-testid={'recovery-overview-'+scope} aria-label="Recovery and rebuilding" className="rounded-xl border border-[#A38744]/65 bg-[#141B24] p-3 space-y-2 min-w-0 text-xs text-[#CBD5E1]">
  <h3 className="font-semibold text-[#F4D18C]">Recovery &amp; rebuilding</h3>
  {finances&&<div data-testid={'recovery-balance-'+scope} data-opening={ledger.openingCredits} data-closing={ledger.projectedClosing} data-net={ledger.projectedNet} className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
    <p>Household cash now <b className="block text-white">{signed(ledger.openingCredits)}</b></p><p>Projected next close <b className={ledger.projectedClosing<0?'block text-[#FCA5A5]':'block text-[#91E3C4]'}>{signed(ledger.projectedClosing)}</b></p>
    <p className="sm:col-span-2">Estimated annual change {signed(ledger.projectedNet)} · Actual note principal {cr(debt.principal)}. {ledger.openingCredits<0&&ledger.projectedNet>0?'The balance may improve without being cleared this year.':'Annual conditions may change; this is not a settlement.'}</p>
    {!!debt.delinquent&&<p className="sm:col-span-2">{debt.delinquent} documented note(s) due for collection. Review the terms, not a new loan by default.</p>}
    {!!debt.quarantined&&<p className="sm:col-span-2">{debt.quarantined} disputed record(s) require save review; totals exclude unverified notes.</p>}
  </div>}
  {work&&<div data-testid={'recovery-employment-'+scope} className="rounded border border-white/10 p-2 space-y-1"><b className="text-white">Prior job ended · {work.title}</b><p>{work.employerName} · {work.planetName} · {formatGalacticYear(work.lostYear)}</p><p>Severance already received: {cr(work.severanceReceived)}. {work.message}</p>{work.lock&&work.lock!==work.message&&<p className="text-[#F4D18C]">{work.lock}</p>}</div>}
  {attendance.unpaidAway&&attendance.station&&<p data-testid={'recovery-away-'+scope} className="rounded border border-white/10 p-2">Your documented {attendance.station.job.title} appointment remains on {catalog.planets.find(p=>p.id===attendance.station?.employer.planetId)?.name??attendance.station.employer.planetId}. Ordinary wages and service years pause while away. Return passage is subject to actual route availability and fare.</p>}
  {home&&<div data-testid={'recovery-home-'+scope} className="rounded border border-white/10 p-2 space-y-1"><b>{home.propertyName} · {home.condition}% condition</b><p>{home.message}</p>{!home.habitable&&<p>Existing accommodation tier remains part of the annual household forecast; no new lease or deposit has been signed. Choose independent accommodation explicitly or repair the recorded deed.</p>}{home.repair&&<p>Repair quote: {cr(home.repair.cost)} · {home.repair.ap} AP · {home.repair.reason||'Review the exact local terms in Homes.'}</p>}</div>}
  {injury&&<p data-testid={'recovery-injury-'+scope}>Recorded injury: {injury.name} ({injury.severity}). Review care and actual treatment costs; no instant cure implied.</p>}
  {finances&&<details className="border-t border-white/10 pt-1"><summary className="min-h-[44px] flex items-center cursor-pointer font-semibold">Annual obligations &amp; alternatives</summary><div className="space-y-1.5"><p>Income estimated {cr(ledger.totalIncome)} · Expenses estimated {cr(ledger.totalExpenses)}.</p>{lines.map((l,i)=><p key={l.id+'-'+i} data-source={l.id} data-amount={-l.amount}>{l.label}: <b>{signed(-l.amount)}</b></p>)}{downsize&&homeSaving!==undefined&&homeSaving>0&&<p>Berth quote: {cr(downsize.deposit)} deposit · Estimated annual tier-rent saving {cr(homeSaving)}. {downsize.eligible?'Existing deeds remain; no property is sold automatically.':downsize.reason}</p>}<p>Separate company, public and institutional balances are not household cash. Reviewing an option does not borrow, transfer or sell anything.</p></div></details>}
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
   {(finances&&scope==='life')&&destination('debt','Review existing debt & credit terms')}
   {(work||finances&&!state.currentJobId)&&destination('jobs','Compare actual job requirements')}
   {work&&destination('school','Review lawful education and retraining')}
   {attendance.unpaidAway&&destination('atlas','Review return passage')}
   {(finances||home)&&destination('residence','Review residence & household costs')}
   {(finances&&lines.some(l=>familyLineIds.has(l.id)))&&destination('family','Review family and care obligations')}
   {injury&&destination('bacta','Review treatment and recovery')}
   {(finances||work||injury)&&destination('free-activities','Review zero-credit activities')}
  </div>
 </section>;
}
