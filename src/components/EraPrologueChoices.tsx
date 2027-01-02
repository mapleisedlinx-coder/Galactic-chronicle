import type {ActiveEraPrologueView,EraPrologueQuote} from '../engine/eraPrologues';
import {formatGalacticYear} from '../engine/enginePrimitives';
const cr=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:2})+' cr';
export function EraPrologueChoices({active,modal=false,onChoose}:{active:ActiveEraPrologueView;modal?:boolean;onChoose:(quote:EraPrologueQuote)=>void}){
 return <div className="space-y-2" data-testid="era-prologue-quoted-choices">
  <p className="text-xs text-[#CBD5E1]">Optional personal response · ends {formatGalacticYear(active.choices[0].deadlineYear)}. This does not change galactic history or grant an appointment.</p>
  {active.choices.map(q=>{
    const details=Object.entries(q.immediate).filter(([,v])=>v).map(([name,value])=>(Number(value)>0?'+':'')+Number(value).toLocaleString(undefined,{maximumFractionDigits:2})+' '+name);
    return <button type="button" key={q.id} data-testid={modal?'era-prologue-modal-choice-'+q.id:'era-prologue-choice-'+active.prologue.id+'-'+q.id}
      data-cost={q.costCredits??0} data-ap={q.actionCost} data-opening={q.openingCredits} data-closing={q.closingCredits} disabled={!!q.lock} onClick={()=>onChoose(q)}
      className="w-full min-h-[56px] rounded-xl border border-[#34465F] bg-[#101722] hover:border-[#E0A43E] p-3 text-left text-xs space-y-2 disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-[#E0A43E] break-words">
      <strong className="block text-sm text-white">{q.displayLabel}</strong><p className="text-[#CBD5E1]">{q.detail}</p>
      <p className="font-mono-tabular text-[#F4D18C]">{cr(q.costCredits??0)} · {q.actionCost} AP · Cash {cr(q.openingCredits)} → {cr(q.closingCredits)}</p>
      <p>Immediate personal effects: {details.length?details.join(' · '):q.id==='decline'?'None':'No immediate displayed stat change'}.</p>
      {q.carryoverYear!==undefined?<p className="text-[#7DD3FC]">Personal reflection in {formatGalacticYear(q.carryoverYear)} · up to +{q.carryover.morale} morale, no cash or career merit.</p>:<p>No carryover or obligation.</p>}
      {q.lock&&<p role="status" className="text-[#FCA5A5]">{q.lock}</p>}
    </button>;
  })}
 </div>;
}
