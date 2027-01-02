import { useEffect, useMemo, useState } from 'react';
import { RegionalExposureList } from '../RegionalExposureList';
import { Landmark, ReceiptText, Wallet } from 'lucide-react';
import { computeBusinessEmpireSnapshot, quoteBusinessTransfer, transferBusinessCapital, type BusinessTransferQuote } from '../../engine/businessEmpire';
import { formatGalacticYear } from '../../engine/enginePrimitives';
import type { BusinessCashReceipt, BusinessOperatingReceipt } from '../../engine/businessTreasury';
import type { CharacterState, GameCatalog } from '../../engine/types';
import type { ExpansionCommitFn } from '../ExpansionPanels';

const cr=(n:number)=>n.toLocaleString()+' cr';
const signed=(n:number)=>`${n>0?'+':n<0?'−':''}${Math.abs(n).toLocaleString()} cr`;

function Receipt({ value, title, testId }: {value:BusinessCashReceipt|BusinessOperatingReceipt;title:string;testId:string}) {
  const annual='ownerCompensation' in value ? value : undefined;
  return <details className="rounded-lg border border-white/15 bg-[#0B1722] p-2.5" data-testid={testId}>
    <summary className="min-h-[44px] py-2 cursor-pointer text-sm font-semibold text-[#CBD5E1]">{title} · {formatGalacticYear(value.year)}</summary>
    <div className="text-xs space-y-2 text-[#CBD5E1] leading-relaxed">
      <div className="grid grid-cols-2 gap-2">
        <div><span className="block">Opening company cash</span><b className="text-white">{cr(value.openingCash)}</b></div>
        <div><span className="block">Closing company cash</span><b className="text-white">{cr(value.closingCash)}</b></div>
        <div><span className="block">Opening arrears</span><b className="text-white">{cr(value.openingArrears)}</b></div>
        <div><span className="block">Closing arrears</span><b className={value.closingArrears?'text-[#F5A3A3]':'text-white'}>{cr(value.closingArrears)}</b></div>
      </div>
      {annual&&<div className="grid grid-cols-2 gap-2 rounded border border-white/10 p-2">
        <div>Operating costs paid <b className="block text-white">{cr(annual.operatingPaid)} / {cr(annual.operatingDue)}</b></div>
        <div>Prior arrears repaid <b className="block text-white">{cr(annual.arrearsPaid)}</b></div>
        <div>Owner compensation <b className="block text-white">{cr(annual.ownerCompensation)}</b></div>
        <div>Owner distributions <b className="block text-white">{cr(annual.ownerDividend)}</b></div>
        <div>Reserve change <b className="block text-white">{signed(annual.retained)}</b></div>
      </div>}
      <ol className="divide-y divide-white/10">
        {value.lines.map((line,i)=><li key={line.source+'/'+i} className="pt-2 pb-1.5 break-words" data-testid={`${testId}-line-${line.source}`}>
          <strong className="block text-white">{line.label}</strong>
          <span className="block">Company cash {signed(line.cashDelta)} · Arrears {signed(line.arrearsDelta)}</span>
          <span className="block text-[#93D5FF]">Household transfer {signed(line.householdDelta)}</span>
        </li>)}
      </ol>
      {!value.lines.length&&<p>No recorded movements.</p>}
    </div>
  </details>;
}

export function CompanyTreasuryCard({state,catalog,snapshot,commit}:{state:CharacterState;catalog:GameCatalog;snapshot:ReturnType<typeof computeBusinessEmpireSnapshot>;commit?:ExpansionCommitFn}) {
  const [kind,setKind]=useState<BusinessTransferQuote['kind']>('contribute');
  const [input,setInput]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{setInput('');setNotice('');setKind('contribute');},[state.id,snapshot.treasury.charterId]);
  const amount=input.trim()?Number(input):0;
  const transfer=useMemo(()=>quoteBusinessTransfer(state,catalog,kind,amount),[state,catalog,kind,amount]);
  const b=snapshot.treasury,projection=snapshot.operatingReceipt;
  return <section className="rounded-xl border border-[#345267] bg-[#10202E] p-3.5 sm:p-4 space-y-3 min-w-0" data-testid="business-company-treasury" aria-label="Company operating treasury">
    <div>
      <span className="inline-flex items-center gap-1.5 text-[#93D5FF] text-[11px] font-bold tracking-wider uppercase"><Landmark size={16} aria-hidden="true"/> Enterprise finances</span>
      <h3 className="text-base font-bold text-white">Company funds, separate from your household</h3>
      <p className="text-xs text-[#CBD5E1] leading-relaxed">Operating money pays actual obligations. The reserve is not your personal spending balance; wages and declared shareholder distributions are separate transfers.</p>
    </div>
    {b.quarantined&&<p className="rounded-lg border border-[#F4D18C]/50 p-3 text-xs text-[#F4D18C]" role="alert">The company treasury could not be verified. Financial actions and operating payouts are blocked until you restore a valid backup.</p>}
    <div className="grid grid-cols-2 gap-2">
      <div className="rounded-lg border border-[#41617A] bg-[#0B1722] p-2.5 min-w-0"><span className="block text-xs text-[#CBD5E1]">Company cash</span><b className="block text-base font-mono-tabular text-[#95E3CF] break-words" data-testid="business-treasury-cash">{cr(b.cash)}</b></div>
      <div className="rounded-lg border border-[#41617A] bg-[#0B1722] p-2.5 min-w-0"><span className="block text-xs text-[#CBD5E1]">Unpaid company arrears</span><b className={`block text-base font-mono-tabular break-words ${b.arrears?'text-[#F5A3A3]':'text-white'}`} data-testid="business-treasury-arrears">{cr(b.arrears)}</b></div>
      <div className="rounded-lg border border-white/15 p-2.5 min-w-0"><span className="block text-xs text-[#CBD5E1]">Household cash</span><b className="block font-mono-tabular text-white break-words" data-testid="business-household-cash">{cr(state.credits)}</b></div>
      <div className="rounded-lg border border-white/15 p-2.5 min-w-0"><span className="block text-xs text-[#CBD5E1]">Unreturned documented capital</span><b className="block font-mono-tabular text-white break-words">{cr(b.contributed-b.returnedCapital)}</b></div>
    </div>
    {b.arrears>0&&<p role="status" className="rounded-lg border border-[#AD7452] bg-[#2A1911] px-3 py-2 text-xs text-[#F5D5AD]">Your company has unpaid operating obligations. Dividends and actions may be restricted; this is not an invented personal debt.</p>}
    <section data-testid="business-operating-forecast" className="rounded-lg border border-white/15 p-3 space-y-2">
      <h4 className="text-sm font-semibold text-white inline-flex items-center gap-1.5"><ReceiptText size={16} aria-hidden="true" /> Next-year operating forecast</h4>
      <p className="text-xs text-[#CBD5E1]">A projection at current conditions, not money already received.</p>
      <div className="grid grid-cols-2 gap-2 text-xs text-[#CBD5E1]">
        <div>Owner compensation <b className="block text-white" data-testid="business-forecast-compensation">{cr(projection.ownerCompensation)}</b></div>
        <div>Owner dividend <b className="block text-white" data-testid="business-forecast-dividend">{cr(projection.ownerDividend)}</b></div>
        <div>Company cash after settlement <b className="block text-white">{cr(projection.closingCash)}</b></div>
        <div>Remaining arrears <b className={`block ${projection.closingArrears?'text-[#F5A3A3]':'text-white'}`}>{cr(projection.closingArrears)}</b></div>
      </div>
      <RegionalExposureList sites={projection.marketSites} kind="forecast" pid="company-forecast"/>
      <Receipt value={projection} title="Forecast breakdown" testId="business-forecast-receipt" />
    </section>
    {b.lastAnnual ? <><Receipt value={b.lastAnnual} title="Last actual annual settlement" testId="business-last-annual-receipt"/><RegionalExposureList sites={b.lastAnnual.marketSites} kind="settled" pid="company-settled"/></> : <p className="text-xs text-[#CBD5E1]">No actual treasury settlement recorded yet. Historical charts do not imply a current cash balance.</p>}
    {b.lastAction&&<Receipt value={b.lastAction} title="Most recent recorded transfer or operation" testId="business-last-action-receipt"/>}
    {b.lastTenderOutcome&&(()=>{const outcome=b.lastTenderOutcome;return <details data-testid="business-last-tender-outcome" data-outcome={outcome.kind} className="rounded-lg border border-white/15 bg-[#0B1722] p-2.5 text-xs space-y-2">
      <summary className="min-h-[44px] flex items-center cursor-pointer text-sm font-semibold text-[#CBD5E1]">Last actual tender · {outcome.kind} · {formatGalacticYear(outcome.year)}</summary>
      <p>{outcome.tender.deliverable} · {catalog.planets.find(p=>p.id===outcome.tender.planetId)?.name??'Recorded location'}</p>
      <p data-testid="business-tender-actual-margin">Actual company procurement {cr(outcome.tender.cost)} · actual paid company payout {cr(outcome.payout)} · signed contract margin {signed(outcome.netMargin)} (before general annual overhead).</p>
      {outcome.operatingReceipt&&<p>Recorded operating evidence · {formatGalacticYear(outcome.operatingReceipt.year)} · paid obligations {cr(outcome.operatingReceipt.operatingPaid)} / {cr(outcome.operatingReceipt.operatingDue)}.</p>}
      {outcome.kind!=='delivered'&&<p>Procurement remains a company expense. No payout or refund is implied.</p>}
      <p>Company funds only, separate from your household balance.</p>
    </details>})()}

    <section data-testid="business-capital-transfer" className="rounded-lg border border-white/15 p-3 space-y-2 text-xs">
      <h4 className="text-sm font-bold text-white inline-flex items-center gap-1.5"><Wallet size={16} aria-hidden="true"/> Owner capital transfer</h4>
      <p className="text-[#CBD5E1]">Contribute personal cash, return documented private capital when permitted, or pay operating arrears from company cash. A returned contribution is not a dividend.</p>
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Capital movement">
        {(['contribute','return-capital','pay-arrears'] as const).map(k=><button key={k} type="button" data-testid={`business-transfer-kind-${k}`} aria-pressed={kind===k} onClick={()=>{setKind(k);setInput('');setNotice('');}} className={`min-h-[44px] rounded-md p-2 font-semibold border ${kind===k?'border-[#93D5FF] bg-[#1B3550] text-white':'border-white/15 bg-[#0B1722] text-[#CBD5E1]'}`}>{k==='contribute'?'Contribute':k==='return-capital'?'Return capital':'Pay arrears'}</button>)}
      </div>
      <label className="block font-semibold text-[#CBD5E1]">Amount in credits
        <input data-testid="business-transfer-amount" value={input} onChange={e=>setInput(e.target.value)} type="number" inputMode="numeric" min={1} step={1} max={Math.max(1,transfer.maxAmount)} className="block w-full min-w-0 mt-1 min-h-[44px] bg-[#0B1722] rounded-md border border-white/20 px-2.5 text-sm text-white" placeholder="Enter whole credits" />
      </label>
      <p data-testid="business-transfer-quote" className="text-[#CBD5E1]">Maximum now: {cr(transfer.maxAmount)} · {state.sandboxRules?.unlimitedActions?0:transfer.apCost} AP{transfer.eligible?` · ${kind==='contribute'?'Household → company':kind==='return-capital'?'Company → household':'Company → supplier arrears'} ${cr(transfer.amount)}`:''}</p>
      {transfer.reason&&<p data-testid="business-transfer-block" className="text-[#F4D18C]">{transfer.reason}</p>}
      <button type="button" data-testid="business-transfer-confirm" disabled={!transfer.eligible||!commit} onClick={()=>{const res=transferBusinessCapital(state,catalog,kind,amount,transfer);setNotice(res.message);if(res.success){setInput('');commit?.(res.state,res.message,'confirm');}}}
        className="w-full min-h-[44px] px-2.5 rounded-md border border-[#93D5FF]/40 bg-[#1A3750] text-sm font-semibold text-white disabled:opacity-60">
        {kind==='contribute'?'Confirm personal contribution':kind==='return-capital'?'Confirm capital return':'Pay company arrears'}{transfer.eligible?` · ${cr(amount)}`:''}
      </button>
      {notice&&<p role="status" data-testid="business-transfer-result" className="text-[#95E3CF]">{notice}</p>}
    </section>
  </section>;
}
