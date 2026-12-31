import { useEffect, useRef } from 'react';
import type { LaunchSlotSnapshot } from './LaunchSlotDialog';

export function DeleteSlotDialog({snapshot,busy,error,onCancel,onConfirm}:{snapshot:LaunchSlotSnapshot;busy:boolean;error:string|null;onCancel:()=>void;onConfirm:()=>void}){
 const button=useRef<HTMLButtonElement>(null);useEffect(()=>button.current?.focus(),[]);
 return <div className="fixed inset-0 z-[140] bg-black/80 grid place-items-center p-3" onClick={e=>{if(e.target===e.currentTarget&&!busy)onCancel();}}>
  <section role="dialog" aria-modal="true" aria-labelledby="delete-slot-title" data-testid="save-delete-preview" className="rounded-xl border border-[#DC4C4C]/50 bg-[#17151A] text-white max-w-sm w-full p-4 space-y-3">
   <h2 id="delete-slot-title" className="text-lg font-bold">Delete {snapshot.slot.label}?</h2>
   <p className="text-sm break-words">{snapshot.slot.characterName} · Age {snapshot.slot.age} · {snapshot.slot.eraName??snapshot.slot.eraId}{snapshot.slot.timelineName?' · '+snapshot.slot.timelineName:''}. This removes that life from this device. Other slots remain intact.</p>
   {error&&<p role="alert" data-testid="save-delete-error" className="text-sm text-[#F4D18C]">{error}</p>}
   <div className="grid grid-cols-2 gap-2">
    <button style={{minHeight:46}} ref={button} type="button" data-testid="save-delete-cancel" disabled={busy} onClick={onCancel} className="min-h-[46px] rounded-lg border border-white/25">Keep save</button>
    <button style={{minHeight:46}} type="button" data-testid="save-delete-confirm" disabled={busy} onClick={onConfirm} className="min-h-[46px] rounded-lg bg-[#A64343] text-white font-bold">{busy?'Deleting…':'Delete this save'}</button>
   </div>
  </section>
 </div>;
}
