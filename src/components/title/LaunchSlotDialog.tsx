import {SaveLifeMode} from './SaveLifeMode';
import { useEffect, useRef, useState } from 'react';
import { Archive, AlertTriangle, X } from 'lucide-react';
import { formatGalacticYear } from '../../engine/enginePrimitives';
import type { SaveSlotSummary } from '../../engine/types';
import type { SaveSlotId } from '../../engine/saveSlots';

export interface LaunchSlotSnapshot { slot: SaveSlotSummary; revision: string|null }
export function LaunchSlotDialog({slots,defaultSlot,name,age,busy,error,retry,onCancel,onConfirm,onRefresh,onBackup}:{
  slots:LaunchSlotSnapshot[];defaultSlot:SaveSlotId;name:string;age:number;busy:boolean;error:string|null;retry?:boolean;
  onCancel:()=>void;onConfirm:(snapshot:LaunchSlotSnapshot)=>void;onRefresh:()=>void;onBackup:()=>void;
}){
  const [selected,setSelected]=useState<SaveSlotId>(defaultSlot);const [replace,setReplace]=useState(false);
  const close=useRef<HTMLButtonElement>(null);
  const dialog=useRef<HTMLElement>(null);
  useEffect(()=>{close.current?.focus();},[]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy){e.preventDefault();e.stopImmediatePropagation();onCancel();return;}if(e.key==='Tab'&&dialog.current){const focusable=Array.from(dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(e=>e.getClientRects().length);if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1)!;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);},[busy,onCancel]);
  useEffect(()=>{setSelected(defaultSlot);setReplace(false);},[slots,defaultSlot]);
  const chosen=slots.find(x=>x.slot.slotId===selected);
  const occupied=chosen&&!chosen.slot.isEmpty;
  return <div className="fixed inset-0 z-[130] bg-black/80 flex items-end sm:items-center justify-center sm:p-4" onClick={e=>{if(e.target===e.currentTarget&&!busy)onCancel();}}>
    <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="launch-title" data-testid="launch-slot-dialog" className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-xl border border-white/20 bg-[#11151B] text-[#ECEFF4] overflow-y-auto">
      <header className="sticky top-0 z-10 bg-[#11151B] border-b border-white/10 p-4 flex items-center justify-between gap-3">
        <div className="min-w-0"><h2 id="launch-title" className="text-lg font-bold">Choose where this life begins</h2><p className="text-xs text-[#CBD5E1] break-words">{name} · Age {age}. Your other lives stay unchanged.</p></div>
        <button style={{minHeight:46,minWidth:46}} ref={close} type="button" aria-label="Cancel new life" data-testid="launch-cancel-btn" disabled={busy} onClick={onCancel} className="min-w-[46px] min-h-[46px] rounded-lg border border-white/20 grid place-items-center"><X size={19}/></button>
      </header>
      <div className="p-4 space-y-3">
        <div role="group" aria-label="Destination save slot" className="space-y-2">
          {slots.map(({slot})=><button key={slot.slotId} style={{minHeight:52}} type="button" disabled={busy} data-testid={'launch-slot-'+slot.slotId} aria-pressed={selected===slot.slotId} onClick={()=>{setSelected(slot.slotId as SaveSlotId);setReplace(false);}} className={`w-full min-h-[52px] rounded-lg border p-3 text-left text-xs break-words ${selected===slot.slotId?'border-[#E0A43E] bg-[#27231C]':'border-white/15 bg-[#0D1015]'}`}>
            <strong className="block text-sm">{slot.label} · {slot.isEmpty?'Empty':'Occupied'}</strong>{!slot.isEmpty&&<span className="block text-[#CBD5E1]">{slot.characterName} · Age {slot.age} · {slot.eraName??slot.eraId} · {slot.currentYear!==undefined?formatGalacticYear(slot.currentYear):'Unknown year'}{slot.timelineName?' · '+slot.timelineName:''}</span>}{!slot.isEmpty&&<SaveLifeMode slot={slot}/>}
          </button>)}
        </div>
        {occupied&&<div data-testid="launch-overwrite-warning" className="rounded-lg border border-[#F4D18C]/50 bg-[#291E14] p-3 space-y-2 text-sm">
          <p className="flex items-start gap-2 text-[#F4D18C]"><AlertTriangle size={18} className="shrink-0"/> <span>Replacing {chosen.slot.characterName} (age {chosen.slot.age}, {chosen.slot.eraName??chosen.slot.eraId}) will overwrite that life only. Export a backup first if you want to keep it.</span></p>
          <label className="flex min-h-[46px] items-center gap-2"><input type="checkbox" data-testid="launch-overwrite-ack" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)} className="w-5 h-5"/> I understand this life will be replaced.</label>
        </div>}
        <button style={{minHeight:46}} type="button" disabled={busy} onClick={onBackup} className="min-h-[46px] w-full border border-[#6EE7B7]/45 text-[#6EE7B7] rounded-lg px-3 text-sm font-semibold flex items-center justify-center gap-2"><Archive size={16}/> Export current dynasty backup</button>
        {error&&<div role="alert" data-testid="launch-save-error" className="rounded-lg border border-amber-400/50 bg-[#251E16] p-3 text-sm text-[#F4D18C]"><p>{error}</p>{retry&&chosen&&<button style={{minHeight:46}} type="button" data-testid="launch-retry-btn" disabled={busy} onClick={()=>onConfirm(chosen)} className="min-h-[46px] mt-2 mr-2 border border-amber-300/50 rounded px-3">Retry same start</button>}<button style={{minHeight:46}} type="button" disabled={busy} onClick={onRefresh} className="min-h-[46px] mt-2 border border-amber-300/50 rounded px-3">Review current slots again</button></div>}
        <button style={{minHeight:46}} type="button" data-testid="launch-confirm-btn" disabled={busy||!chosen||Boolean(occupied&&!replace)} onClick={()=>{if(chosen)onConfirm(chosen);}} className="min-h-[48px] w-full rounded-lg font-bold bg-[#D98A2B] text-[#090B0E] disabled:bg-[#2B3038] disabled:text-[#AAB6C5]">
          {busy?'Saving safely…':occupied?`Replace ${chosen.slot.label} and begin`:'Begin in selected empty slot'}
        </button>
        <p className="text-xs text-[#CBD5E1]">A life begins only after the chosen slot is saved. If another window changes that slot, review the new contents before trying again.</p>
      </div>
    </section>
  </div>;
}
