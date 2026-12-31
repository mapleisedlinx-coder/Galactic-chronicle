import { formatGalacticYear } from '../engine/enginePrimitives';

import type {AnnualHouseholdReceipt} from '../engine/types';
import { RegionalExposureList } from './RegionalExposureList';

/** Presentation only: the engine owns all receipt arithmetic and validation. */
const money = (value: number) => value.toLocaleString(undefined, {maximumFractionDigits: 2}) + ' cr';
const signed = (value: number) => (value > 0 ? '+' : '') + money(value);
const tone = (value: number) => value < 0 ? 'text-[#FCA5A5]' : value > 0 ? 'text-[#91E3C4]' : 'text-[#CBD5E1]';
export function AnnualReceiptCard({receipt,ownerId,kind,compact=false}:{receipt:AnnualHouseholdReceipt;ownerId:string;kind:'forecast'|'settled';compact?:boolean}) {
  if(receipt.ownerId !== ownerId) return null;
  // The displayed net uses the engine's two settled totals, not an estimate
  // reconstructed from UI categories; the itemized lines are shown as returned.
  const net=receipt.closingCredits-receipt.openingCredits;
  const title=kind==='forecast'?'Upcoming year · forecast':'Last settled year · receipt';
  return <section aria-label={title} data-testid={kind+'-annual-receipt'} data-opening={receipt.openingCredits}
    data-closing={receipt.closingCredits} data-year={receipt.year} className="rounded-lg border border-[#344359] bg-[#0D141F] p-2.5 space-y-2 min-w-0 text-xs">
    <header className="flex flex-wrap items-baseline justify-between gap-1">
      <h4 className="font-semibold text-[#F8FAFC]">{title}</h4>
      <span className="text-[#A9B9CB]">{formatGalacticYear(receipt.year)}</span>
    </header>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono-tabular">
      <div><span className="block text-[#9FB0C3]">Opening cash</span><b className={tone(receipt.openingCredits)} data-testid={kind+'-opening-cash'}>{money(receipt.openingCredits)}</b></div>
      <div><span className="block text-[#9FB0C3]">{kind==='forecast'?'Projected closing':'Closing cash'}</span><b className={tone(receipt.closingCredits)} data-testid={kind+'-closing-cash'}>{money(receipt.closingCredits)}</b></div>
    </div>
    <p className="flex flex-wrap justify-between gap-1 border-t border-white/10 pt-2"><span>Net change</span><b data-testid={kind+'-net-change'} className={tone(net)}>{signed(net)}</b></p>
    <details open={compact?undefined:true} className="border-t border-white/10 pt-1" data-testid={kind+'-receipt-details'}>
      <summary className="min-h-[44px] flex items-center cursor-pointer text-[#D9E4EE] font-semibold">Itemized household receipt · {receipt.lines.length} entries</summary>
      <ul className="space-y-1.5 font-mono-tabular">
        {receipt.lines.map((line,index)=><li key={line.sourceId+'-'+index} data-testid={kind+'-receipt-line'} data-source={line.sourceId} data-amount={line.amount}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <span className="break-words min-w-0 text-[#D1DBE6]">{line.reason}<small className="block text-[#8FA3B7]">{line.owner==='household'?'Household':line.owner}</small></span>
          <span className={'whitespace-nowrap '+tone(line.amount)}>{signed(line.amount)}</span>
          {line.causes?.length? <div className="col-span-2 min-w-0"><RegionalExposureList sites={line.causes} kind={kind} pid={kind+'-'+line.sourceId}/></div>:null}
        </li>)}
      </ul>
      {!receipt.lines.length&&<p className="text-[#A9B9CB]">No cash entries recorded.</p>}
    </details>
    {receipt.revised&&<p className="text-[#F4D18C]" data-testid={kind+'-receipt-revised'}>Revised from the earlier forecast; actual conditions changed.</p>}
    {kind==='forecast'&&<p className="text-[#A9B9CB]">Estimate only. Work, events, market prices and household circumstances can change before the year settles.</p>}
    <p className="text-[#A9B9CB]">Personal household cash only. Company, public, and institution balances are not spendable household money.</p>
  </section>;
}
