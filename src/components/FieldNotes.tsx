import { schoolOptions, study, respond, turningPoint, schoolFor } from '../engine/fieldNotes';
import { getActiveEraPrologue } from '../engine/eraPrologues';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

export function FieldNotes({state:s,catalog:c,commit}:{state:Life;catalog:GameCatalog;commit:ExpansionCommitFn}){
  const studies=schoolOptions(s,c);
  const rawEvent=turningPoint(s);
  const hasRichPrologue=Boolean(getActiveEraPrologue(s,c));
  const event=hasRichPrologue ? undefined : rawEvent;
  const school=schoolFor(s);
  const take=(next:Life)=>{if(next!==s)commit(next,next.chronicle[0].title,'confirm')};
  const paid=s.actionsRemaining>0 || s.sandboxRules?.unlimitedActions;
  const btn="w-full rounded-lg text-left border border-sky-300/25 bg-[#121e2d] p-3 min-h-12 text-sm disabled:opacity-60";
  if(!event && !studies.length && (!school || s.age!==16 || s.apprenticeship?.used)) return null;
  return <details className="rounded-xl border border-[#36516a] bg-[#0c1928] p-3 text-slate-200 text-sm" data-testid="field-notes">
    <summary className="cursor-pointer text-[#ffcf84] font-semibold py-1">{event?.title??(studies.length?'Choose an apprenticeship':'A letter of reference')} · {event||studies.length?(paid?'1 AP':'No AP left'):'Age 16'}</summary>
    <div className="grid gap-2 mt-2">
    {event ? <>
      <p>{event.body}</p>
      <button disabled={!paid||s.credits<250} className={btn} onClick={()=>take(respond(s,'aid'))}>{event.aid}<br/>250 cr · +10 morale next year</button>
      <button disabled={!paid} className={btn} onClick={()=>take(respond(s,'record'))}>{event.record}<br/>+5 heat · +6 merit next year</button>
    </> : studies.length ? <>
      <p>Choose once before 16. Earn 10 merit when hired into a matching Tier 1 or 2 job. Normal requirements apply.</p>
      {studies.map(v=><button key={v.id} disabled={!paid} className={btn} onClick={()=>take(study(s,c,v.id))}><b>{v.title}</b><br/>{v.mentor} · {v.trade} roles</button>)}
    </> : <p>{school?.mentor} sent a reference. Get hired into a Tier 1 or 2 {school?.trade} role to claim 10 merit. {school?.rival} is applying too.</p>}
    </div>
  </details>;
}
