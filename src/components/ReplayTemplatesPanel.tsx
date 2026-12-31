import { useEffect, useState } from 'react';
import { REPLAY_TEMPLATES, buildReplayLaunchOptions, replayStartPreview } from '../engine/replay';
import type { LifeDifficulty } from '../engine/difficulty';
import type { CreateCharacterOptions, GameCatalog } from '../engine/types';
import { hydrateCatalogForEra } from '../engine/simulation/catalogLoader';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { DifficultyControl, difficultyLabel } from './DifficultyControl';

export function ReplayTemplatesPanel({catalog,onLaunch}:{catalog:GameCatalog;onLaunch:(options:CreateCharacterOptions)=>void}){
 const [selected,setSelected]=useState<string|null>(null);
 const [seedText,setSeedText]=useState('24680');
 const [difficulty,setDifficulty]=useState<LifeDifficulty>('standard');
 const [preview,setPreview]=useState<ReturnType<typeof replayStartPreview>|null>(null);
 const [loading,setLoading]=useState(false);
 const t=REPLAY_TEMPLATES.find(x=>x.id===selected);
 const seed=seedText.trim()!==''?Number(seedText):NaN;
 const valid=Number.isSafeInteger(seed)&&seed>=0&&seed<=0xffffffff;
 useEffect(()=>{
   let current=true;setPreview(null);
   if(!t||!valid){setLoading(false);return;}
   setLoading(true);
   const timer=window.setTimeout(()=>{
    void hydrateCatalogForEra(catalog,t.eraId).then(c=>{if(current)setPreview(replayStartPreview(t.id,seed,difficulty,c));})
     .catch(e=>{if(current)setPreview({ok:false,error:e instanceof Error?e.message:'The era could not be loaded.'});})
     .finally(()=>{if(current)setLoading(false);});
   },180);
   return()=>{current=false;window.clearTimeout(timer);};
 },[catalog,t,seed,difficulty,valid]);
 const p=preview?.ok?preview.preview:null;
 const ready=p&&p.templateId===selected&&p.seed===seed&&p.difficulty===difficulty&&!loading;
 return <section data-testid="replay-templates-section" className="rounded-xl border border-[#41617A] bg-[#101B29] p-3 sm:p-4 space-y-3 mb-4">
  <div><h3 className="text-base font-bold text-[#93D5FF]">Optional seeded life templates</h3><p className="text-xs text-[#CBD5E1]">Explore six different beginnings without risking your main story. Goals are optional, not rewards or ordinary lifetime achievements. Start a normal birth from the title screen whenever you prefer.</p></div>
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
   {REPLAY_TEMPLATES.map(x=><button key={x.id} type="button" data-testid={'replay-template-card-'+x.id} aria-pressed={x.id===selected} onClick={()=>{setSelected(x.id);setPreview(null);}} className={`min-h-[60px] w-full rounded-lg border p-3 text-left break-words ${selected===x.id?'border-[#93D5FF] bg-[#1B3550]':'border-white/15 bg-[#0B1420]'}`}>
     <strong className="block text-sm text-white">{x.title}</strong><span className="block text-xs text-[#CBD5E1]">{x.description}</span>
   </button>)}
  </div>
  {t&&<div className="rounded-lg border border-white/15 p-3 space-y-3">
    <div className="text-xs text-[#CBD5E1]"><b className="text-white">{t.title}</b> · {catalog.eras.find(x=>x.id===t.eraId)?.name??t.eraId} · {t.homeworld} · Age {t.startingAge}</div>
    <label className="block text-xs text-[#CBD5E1]">Replay seed (0–4,294,967,295)
      <input type="text" inputMode="numeric" data-testid="replay-seed-input" value={seedText} onChange={e=>setSeedText(e.target.value)} className="block w-full min-h-[44px] mt-1 rounded-md border border-white/20 bg-[#0B1420] px-3 text-sm text-white" />
    </label>
    <p className="text-xs text-[#CBD5E1]">The same template, seed and difficulty recreate the same modeled starting conditions on this version. Each new slot has its own life identity.</p>
    {!valid&&<p role="alert" className="text-xs text-[#F4D18C]">Enter a whole seed between 0 and 4,294,967,295.</p>}
    <DifficultyControl value={difficulty} onChange={setDifficulty} testId="replay-difficulty-select"/>
    {loading&&<p role="status" className="text-xs text-[#CBD5E1]">Preparing actual starting conditions…</p>}
    {preview&&!preview.ok&&<p role="alert" className="text-xs text-[#F4D18C]">{preview.error}</p>}
    {p&&ready&&<section data-testid="replay-start-preview" className="border border-[#41617A] bg-[#0B1420] rounded-lg p-3 text-xs text-[#CBD5E1] space-y-2">
      <h4 className="text-sm font-semibold text-white">Actual starting life · {p.name}</h4>
      <dl className="grid grid-cols-2 gap-2">
       <div>Era <dd className="text-white">{catalog.eras.find(x=>x.id===p.eraId)?.name??p.eraId}</dd></div>
       <div>Year / age <dd className="text-white">{formatGalacticYear(p.year)} · {p.age}</dd></div>
       <div>Homeworld <dd className="text-white">{p.homeworld}</dd></div>
       <div>Current world <dd className="text-white">{catalog.planets.find(x=>x.id===p.planetId)?.name??p.planetId}</dd></div>
       <div>Origin <dd className="text-white">{t.originId.replaceAll('_',' ')}</dd></div>
       <div>Household cash <dd className="text-white" data-testid="replay-preview-credits">{p.credits.toLocaleString()} cr</dd></div>
       <div>Appointment <dd className="text-white">{p.jobTitle}</dd></div>
       <div>Available time <dd className="text-white">{p.actionsRemaining} AP</dd></div>
       <div>Difficulty <dd className="text-white">{difficultyLabel(p.difficulty)}</dd></div>
       <div>Seed <dd className="text-white">{p.seed}</dd></div>
       {p.child&&<div>Dependent <dd className="text-white">{p.child}</dd></div>}
       {p.education&&<div>Current study <dd className="text-white">{p.education}</dd></div>}
      </dl>
      <p>{p.setup}</p>
      <h5 className="font-semibold text-white">Optional goals</h5><ul className="list-disc pl-4">{p.goals.map(g=><li key={g.id}>{g.label}</li>)}</ul>
    </section>}
    <button type="button" data-testid="replay-launch-btn" disabled={!ready} onClick={()=>{if(ready){const options=buildReplayLaunchOptions(t.id,seed,difficulty);if(options)onLaunch(options);}}} className="w-full min-h-[48px] rounded-lg bg-[#D98A2B] text-[#090B0E] font-bold disabled:bg-[#26303D] disabled:text-[#A3B2C5]">Choose save slot for this replay</button>
  </div>}
 </section>;
}
