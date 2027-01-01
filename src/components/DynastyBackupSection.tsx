import React,{useEffect,useRef,useState} from 'react';
import {Archive,CheckCircle2,Download,RotateCcw,Upload,X,AlertTriangle} from 'lucide-react';
import type {CharacterState} from '../engine/types';
import {exportCharacterSaveJson} from '../engine/engine';
import {SAVE_SLOT_IDS,exportFullDynastyBundleJson,inspectDynastyBackupBundle,restoreFullDynastyBundleDurable,getSlotRevisionSnapshot,loadRawStateFromSlot,getStorageHealthStatus,type DynastyBackupInspection,type SaveSlotId} from '../engine/saveSlots';
import {downloadTextFile} from '../engine/fileDownload';
import {playDatapadTone} from '../engine/sound';
import {formatGalacticYear} from '../engine/enginePrimitives';

interface DynastyBackupSectionProps {
 activeSlotId:SaveSlotId;
 activeState:CharacterState|null;
 onRestored:(primaryState:CharacterState|null,summaryMessage:string)=>void;
 beforeRestore?:()=>Promise<boolean>;
 compact?:boolean;
}
type Target={id:SaveSlotId;name?:string;age?:number;era?:string;year?:number};
type Preview={request:number;raw:string;inspection:DynastyBackupInspection;revisions:ReturnType<typeof getSlotRevisionSnapshot>;targets:Target[]};

export const DynastyBackupSection:React.FC<DynastyBackupSectionProps>=({activeSlotId,activeState,onRestored,beforeRestore,compact=false})=>{
 const [showPasteBox,setShowPasteBox]=useState(false);
 const [rawJsonInput,setRawJsonInput]=useState('');
 const [pending,setPending]=useState<Preview|null>(null);
 const [target,setTarget]=useState<SaveSlotId|null>(null);
 const [replace,setReplace]=useState(false);
 const [feedback,setFeedback]=useState<string|null>(null);
 const [previewing,setPreviewing]=useState(false);
 const [restoring,setRestoring]=useState(false);
 const busy=previewing||restoring;
 // A new selection supersedes an older file read or pre-preview save flush.
 // Refs also close same-tick gaps before React updates the disabled controls.
 const previewRequest=useRef(0);
 const restoreInFlight=useRef(false);
 const currentRequest=(request:number)=>request===previewRequest.current;
 useEffect(()=>()=>{previewRequest.current++;},[]);
 const [health,setHealth]=useState(()=>getStorageHealthStatus());
 const copyFallback=(json:string,message:string)=>{setShowPasteBox(true);setRawJsonInput(json);setFeedback(message);};
 const handleExportActiveSlot=async()=>{
  const request=previewRequest.current;
  // In a paused session the current life may be the only recoverable copy.
  // At title, use the actual selected slot, never a previous life's fallback.
  const s=compact?activeState:loadRawStateFromSlot(activeSlotId);
  if(!s){setFeedback('Select a populated save slot first. Nothing was exported.');return;}
  const json=exportCharacterSaveJson(s),slug=s.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'save';
  try{
   const result=await downloadTextFile(`galactic-chronicle-${slug}.json`,json,'application/json;charset=utf-8');
   if(!currentRequest(request))return;
   if(result.success){playDatapadTone('confirm');setFeedback('Exported this life as a portable JSON backup.');}
   else copyFallback(json,'Download unavailable. Your life JSON is below for copying or saving elsewhere.');
  }catch{if(currentRequest(request))copyFallback(json,'Download unavailable. Your life JSON is below; copy it before closing the app.');}
 };
 const handleExportFullDynasty=async()=>{
  const request=previewRequest.current;
  const json=exportFullDynastyBundleJson(),filename=`galactic-chronicle-dynasty-backup-${new Date().toISOString().slice(0,10)}.json`;
  try{
   const result=await downloadTextFile(filename,json,'application/json;charset=utf-8');
   if(!currentRequest(request))return;
   if(result.success){playDatapadTone('confirm');setFeedback('Exported durable dynasty archive (all saved slots, Hall, feats, weekly records and settings).');}
   else copyFallback(json,'Download unavailable. The full saved dynasty JSON is below for copying.');
  }catch{if(currentRequest(request))copyFallback(json,'Download unavailable. Copy the full saved dynasty JSON below.');}
 };
 const clearPreview=()=>{setPending(null);setTarget(null);setReplace(false);};
 const cancel=()=>{
  if(restoreInFlight.current)return;
  previewRequest.current++;clearPreview();setPreviewing(false);
  setFeedback('Restore preview canceled. No backup was imported.');
 };
 const beginPreview=()=>{
  if(restoreInFlight.current)return null;
  const request=++previewRequest.current;
  clearPreview();setPreviewing(true);setFeedback('Reading backup. Nothing has been written.');
  return request;
 };
 const finishPreview=(request:number)=>{
  if(currentRequest(request)){setPreviewing(false);setHealth(getStorageHealthStatus());}
 };
 const stageBackupTextForPreview=async(raw:string,sourceLabel:string,request:number)=>{
  if(!currentRequest(request))return;
  const check=inspectDynastyBackupBundle(raw);
  if(!check.valid){playDatapadTone('alert');setFeedback(check.error??`Could not validate ${sourceLabel}.`);return;}
  // Never overwrite a session whose previous durable write is still pending.
  // A later selection can supersede us during this wait too.
  const saved=!beforeRestore||await beforeRestore();
  if(!currentRequest(request))return;
  if(!saved){setFeedback('The active life could not be saved. Export that life first; no restore was attempted.');return;}
  const revisions=getSlotRevisionSnapshot();
  const targets=SAVE_SLOT_IDS.map(id=>{const s=loadRawStateFromSlot(id);return {id,name:s?.name,age:s?.age,era:s?.eraId,year:s?.currentYear};});
  const after=getSlotRevisionSnapshot();
  if(SAVE_SLOT_IDS.some(id=>after[id]!==revisions[id])){setFeedback('Save slots changed during preview. Inspect the backup again.');return;}
  const next={request,raw,inspection:check,revisions,targets};setPending(next);
  if(check.format==='single_slot')setTarget(targets.find(x=>!x.name)?.id??activeSlotId);
  setFeedback(`Validated ${check.formatLabel}. Review exact destinations and confirm; nothing has been written.`);
  playDatapadTone('nav');
 };
 const handleImportFile=async(e:React.ChangeEvent<HTMLInputElement>)=>{
  const file=e.currentTarget.files?.[0];if(!file)return;
  // Read the captured File; never clear a newer selection in an old finally.
  e.currentTarget.value='';
  const request=beginPreview();if(request===null)return;
  try{const raw=await file.text();if(currentRequest(request))await stageBackupTextForPreview(raw,file.name,request);}
  catch{if(currentRequest(request)){clearPreview();setFeedback('Could not read this backup file. No backup was imported.');}}
  finally{finishPreview(request);}
 };
 const handlePastedPreview=async()=>{
  if(!rawJsonInput.trim())return;
  const request=beginPreview();if(request===null)return;
  try{await stageBackupTextForPreview(rawJsonInput,'pasted JSON',request);}
  catch{if(currentRequest(request)){clearPreview();setFeedback('Could not validate pasted backup. No backup was imported.');}}
  finally{finishPreview(request);}
 };
 const destinations=pending?(pending.inspection.format==='single_slot'?pending.targets.filter(x=>x.id===target):pending.targets.filter(x=>pending.inspection.slotPreviews.some(sp=>sp.slotId===x.id))):[];
 const collisions=destinations.filter(x=>!!x.name);
 const confirm=async()=>{
  if(!pending||busy||restoreInFlight.current||!currentRequest(pending.request)||!destinations.length||collisions.length&&!replace)return;
  restoreInFlight.current=true;setRestoring(true);setFeedback(null);
  try{
   if(beforeRestore&&!await beforeRestore()){setFeedback('Previous life could not be saved. Export it before restoring. No backup was imported.');return;}
   const result=await restoreFullDynastyBundleDurable(pending.raw,target??activeSlotId,pending.revisions);
   if(!result.success){playDatapadTone('alert');setFeedback(result.error??'Restore could not be saved safely.');return;}
   const parts=[`${result.importedCount} slots`,result.hallOfFameCount>0?`${result.hallOfFameCount} Hall of Fame`:null,result.achievementsCount>0?`${result.achievementsCount} feats`:null,result.weeklyRecordsCount>0?`${result.weeklyRecordsCount} weekly`:null,result.restoredPreferences?'preferences':null].filter(Boolean);
   const summary=`Restored ${parts.join(' · ')}.${result.warning?' '+result.warning:''}`;
   playDatapadTone('confirm');setPending(null);setTarget(null);setRawJsonInput('');setShowPasteBox(false);setFeedback(summary);onRestored(result.primaryState,summary);
  }catch{setFeedback('Restore failed. Keep your original archive and review the current saves before retrying.');}
  finally{restoreInFlight.current=false;setRestoring(false);setHealth(getStorageHealthStatus());}
 };
 const p=pending?.inspection;
 return <div data-testid="dynasty-backup-section" className="space-y-2.5">
  <p className="text-xs text-[#CBD5E1]">Backups work offline. A full archive includes saved slots and settings; a single-life file includes only that life. {compact?'Export this life to recover current unsaved changes if storage fails.':''}</p>
  {(health.mode==='warning'||health.mode==='idb_only'||health.mode==='compacted')&&<p role="status" className="text-xs text-[#F4D18C]">{health.message??'Storage is limited. Keep a separate backup of your life.'}</p>}
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
   <button style={{minHeight:46}} type="button" data-testid="export-full-dynasty-btn" disabled={busy} onClick={()=>void handleExportFullDynasty()} className="sm:col-span-2 min-h-[48px] px-3 rounded-md border border-[#6EE7B7]/45 bg-[#0D1A15] text-xs font-bold text-[#6EE7B7] inline-flex items-center justify-center gap-2"><Archive size={16}/> Full Dynasty Backup (.json)</button>
   <button style={{minHeight:46}} type="button" data-testid="export-active-slot-btn" disabled={busy} onClick={()=>void handleExportActiveSlot()} className="min-h-[46px] px-3 rounded-md border border-white/15 bg-[#0D1015] text-xs font-semibold text-white inline-flex items-center justify-center gap-2"><Download size={15}/>{compact?'Export Current Life':'Export Active Slot'}</button>
   <label className="min-h-[46px] px-3 rounded-md border border-white/15 bg-[#0D1015] text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"><Upload size={15}/>Restore Archive File (.json)<input type="file" data-testid="dynasty-backup-file-input" accept=".json,application/json" disabled={restoring} onChange={handleImportFile} className="sr-only"/></label>
   <button style={{minHeight:46}} type="button" disabled={restoring} onClick={()=>setShowPasteBox(v=>!v)} className="sm:col-span-2 min-h-[46px] rounded-md border border-white/15 text-xs font-semibold text-[#CBD5E1]">{showPasteBox?'Hide JSON Paste Box':'Paste Backup JSON'}</button>
  </div>
  {showPasteBox&&<div className="space-y-2 rounded-lg border border-white/15 bg-[#090B0E] p-2.5">
   <textarea aria-label="Backup JSON" disabled={restoring} value={rawJsonInput} onChange={e=>setRawJsonInput(e.target.value)} rows={5} className="w-full min-h-[90px] rounded-md border border-white/15 bg-[#11151B] p-2 font-mono text-xs text-white" placeholder="Paste or copy backup JSON…"/>
   <button style={{minHeight:46}} type="button" data-testid="inspect-pasted-backup-btn" disabled={restoring||!rawJsonInput.trim()} onClick={()=>void handlePastedPreview()} className="w-full min-h-[46px] rounded bg-[#253B50] text-white text-xs font-bold">Inspect pasted backup</button>
  </div>}
  {p&&pending&&<section data-testid="dynasty-restore-preview-card" className="rounded-lg border border-[#6EE7B7]/35 bg-[#0E1917] p-3 space-y-3 text-xs text-[#CBD5E1]">
   <div className="flex justify-between gap-2"><div><h4 className="font-bold text-[#6EE7B7] flex items-center gap-1"><CheckCircle2 size={16}/> Validated {p.formatLabel}</h4><p>{p.slotPreviews.length} saved lives · Schema {p.schemaVersion??'legacy'} · {p.exportedAt?'Exported '+p.exportedAt.slice(0,10):'Historical backup'}</p><p>{p.hallOfFameCount} Hall entries · {p.achievementsCount} feats · {p.weeklyRecordsCount} weekly · {p.includesPreferences?'includes settings':'no settings'}</p></div><button style={{minHeight:46,minWidth:46}} type="button" data-testid="cancel-dynasty-restore-btn" aria-label="Cancel restore preview" disabled={busy} onClick={cancel} className="min-h-[46px] min-w-[46px] rounded border border-white/15"><X className="mx-auto" size={16}/></button></div>
   <div className="space-y-2 border-t border-white/10 pt-2">
    {p.slotPreviews.map(sp=><div key={sp.slotId} className="rounded border border-white/15 p-2 break-words"><strong className="block text-white">{sp.characterName} · Age {sp.age} · {sp.eraId}</strong><p>{formatGalacticYear(sp.year)} · {sp.credits.toLocaleString()} cr · {sp.difficulty??'Standard'}{sp.timelineName?' · '+sp.timelineName:''}{sp.templateId?' · Template '+sp.templateId:''}{sp.seed!==undefined?' · Seed '+sp.seed:''}</p><span>{p.format==='single_slot'?'Portable single life':`Recorded slot: ${sp.slotId}`}</span></div>)}
   </div>
   {p.format==='single_slot'&&<div role="group" aria-label="Single life restore destination" className="space-y-1"><strong className="text-white">Select destination</strong>{pending.targets.map(x=><button key={x.id} style={{minHeight:46}} type="button" disabled={busy} data-testid={'restore-target-'+x.id} aria-pressed={target===x.id} onClick={()=>{setTarget(x.id);setReplace(false);}} className={`min-h-[46px] w-full rounded-md border p-2 text-left break-words ${target===x.id?'border-[#6EE7B7] bg-[#183B31]':'border-white/15'}`}>{x.id.replace('_',' ').toUpperCase()} · {x.name?`${x.name} · Age ${x.age}`:'Empty'}</button>)}</div>}
   <div aria-label="Affected destination slots" className="space-y-1"><strong className="text-white">Destinations affected</strong>{destinations.map(x=><p key={x.id} className={x.name?'text-[#F4D18C]':'text-[#95E3CF]'}>{x.id.replace('_',' ').toUpperCase()} · {x.name?`Replace ${x.name} (age ${x.age}, ${x.era}, ${x.year===undefined?'unknown year':formatGalacticYear(x.year)})`:'Fill empty slot'}</p>)}<p>Other save slots are not replaced.</p></div>
   {collisions.length>0&&<label className="flex min-h-[46px] items-center gap-2 text-[#F4D18C]"><AlertTriangle size={16}/><input type="checkbox" data-testid="restore-overwrite-ack" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)} className="w-5 h-5"/>I understand the listed existing lives will be overwritten.</label>}
   <button style={{minHeight:46}} type="button" data-testid="confirm-dynasty-restore-btn" disabled={busy||!destinations.length||Boolean(collisions.length&&!replace)} onClick={()=>void confirm()} className="w-full min-h-[48px] rounded-md bg-[#D98A2B] text-[#090B0E] text-sm font-bold disabled:bg-[#26303D] disabled:text-[#A5B3C4] inline-flex items-center justify-center gap-2"><RotateCcw size={16}/>{busy?'Saving restore…':collisions.length?'Confirm overwrite & restore':'Restore to selected destination'}</button>
  </section>}
  {feedback&&<p data-testid="dynasty-backup-feedback" role="status" className="text-xs text-[#D98A2B] break-words">{feedback}</p>}
 </div>;
};
