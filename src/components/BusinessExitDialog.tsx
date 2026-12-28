import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { BusinessExitQuote } from '../engine/businessExit';

export function BusinessExitDialog({quote,destination,onConfirm,onCancel}:{
  quote:BusinessExitQuote;destination:string;onConfirm:()=>void;onCancel:()=>void;
}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=ref.current;
    if(el&&!el.open) el.showModal();
    return ()=>{if(el?.open)el.close();};
  },[]);
  const fmt=(value:number)=>value.toLocaleString()+' cr';
  const rows:[string,string][]=[
    ['Company sale value',fmt(quote.marketValue)],
    ['Your equity',quote.founderEquityPct+'%'],
    ['Your gross proceeds',fmt(quote.grossProceeds)],
    ['Closing fees',fmt(quote.transactionCosts)],
  ];
  return createPortal(<dialog ref={ref} onCancel={e=>{e.preventDefault();onCancel();}}
    aria-labelledby="biz-exit-title" data-testid="company-exit-review"
    className="m-auto max-h-[90dvh] w-[min(92vw,32rem)] overflow-y-auto rounded-2xl border border-[#B68C51] bg-[#101720] p-4 text-[#E5E7EB] shadow-2xl backdrop:bg-black/75">
    <header className="mb-4">
      <p className="text-xs uppercase tracking-widest text-[#D9AD65]">Sale agreement · {destination}</p>
      <h2 id="biz-exit-title" className="mt-1 text-xl font-bold">Sell {quote.companyName}?</h2>
      <p className="mt-2 text-sm text-[#B8C3D3]">A buyer takes over {quote.staff.toLocaleString()} staff, {quote.branches} branches and {quote.venues} corporate venues. Your personal property and loans stay with you.</p>
    </header>
    <dl className="space-y-2 rounded-xl border border-[#344358] bg-[#0B1119] p-3">
      {rows.map(([key,value])=><div key={key} className="flex justify-between gap-2 text-sm"><dt className="text-[#A9B8CC]">{key}</dt><dd className="font-mono-tabular text-right">{value}</dd></div>)}
      <div className="flex justify-between gap-2 border-t border-[#344358] pt-2 font-semibold text-[#7BE3B0]">
        <dt>Net to you</dt><dd data-testid="business-exit-net">{fmt(quote.netProceeds)}</dd>
      </div>
    </dl>
    <p className="mt-3 text-xs leading-relaxed text-[#A9B8CC]">Offer reflects recurring profits, trading record, local market and reusable assets. Corporate control, dividends and perks end when the sale closes. {quote.yearsOperating===0?'No operating history means no goodwill payment yet.':''}</p>
    <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
      <button autoFocus type="button" data-testid="cancel-company-exit" onClick={onCancel} className="min-h-[44px] rounded-lg border border-[#52657B] px-3 py-2 text-sm">Keep my company</button>
      <button type="button" data-testid="confirm-company-exit" onClick={onConfirm} className="min-h-[44px] rounded-lg bg-[#D9AD65] px-3 py-2 text-sm font-bold text-[#090D12]">Sell & continue</button>
    </div>
  </dialog>,document.body);
}
