// Read-only audit context check. Each original worker's ordered input establishes
// an independent process-global story/chronicle history. Never silently regroup
// a partially attempted batch even when its committed terminal prefix is valid.
import fs from 'node:fs';
import path from 'node:path';
const INDEX_SUFFIX='.indices.json',JOURNAL_SUFFIX='.jsonl';
const stem=(name,suffix)=>name.slice(0,-suffix.length);
export function inspectOriginalBatchContexts(batchesDir,expected){
 const issues=[],claimOwner=new Map(),terminalOwner=new Map();
 let names=[];
 try{names=fs.readdirSync(batchesDir,{withFileTypes:true}).filter(x=>x.name.endsWith(INDEX_SUFFIX)||x.name.endsWith(JOURNAL_SUFFIX));}
 catch(e){return {inputFiles:0,journalFiles:0,completeBatches:0,incompleteBatches:0,claimedKeys:0,terminalRowsChecked:0,requiresRecovery:true,issues:[{base:'batches',reason:'read-failed',detail:String(e.message)}]};}
 const inputs=new Map(),journals=new Map(),bases=new Set();
 const issue=(base,reason,detail)=>issues.push({base,reason,...(detail===undefined?{}:{detail})});
 for(const f of names){const isInput=f.name.endsWith(INDEX_SUFFIX),base=stem(f.name,isInput?INDEX_SUFFIX:JOURNAL_SUFFIX);bases.add(base);(isInput?inputs:journals).set(base,f);
  if(!f.isFile())issue(base,'non-regular-evidence',f.name);
 }
 let completeBatches=0,incompleteBatches=0,terminalRowsChecked=0;
 for(const base of [...bases].sort()){
  const input=inputs.get(base),journal=journals.get(base),beforeIssues=issues.length;
  if(!input)issue(base,'orphan-journal','Missing original ordered .indices.json; context cannot be inferred from terminal rows.');
  if(!journal)issue(base,'missing-journal','Original batch context exists but no complete journal.');
  let ids=null;
  if(input?.isFile())try{
   const raw=fs.readFileSync(path.join(batchesDir,input.name),'utf8'),parsed=JSON.parse(raw);
   if(!Array.isArray(parsed)||parsed.length<1||parsed.length>50||!parsed.every(i=>Number.isSafeInteger(i)&&expected.has(i))||new Set(parsed).size!==parsed.length)
    issue(base,'invalid-original-indices','Require 1–50 unique exact manifest keys.');
   else{
    ids=parsed;const first=expected.get(ids[0]);
    if(!base.startsWith(first.era+'-'+first.difficulty+'-'+ids[0]+'-')||ids.some(i=>{const r=expected.get(i);return r.era!==first.era||r.difficulty!==first.difficulty;}))
     issue(base,'original-batch-scope','Original filename/era/mode does not match the ordered manifest keys.');
    for(const i of ids){if(claimOwner.has(i))issue(base,'duplicate-original-key',{case:i,otherBatch:claimOwner.get(i)});else claimOwner.set(i,base);}
   }
  }catch(e){issue(base,'malformed-original-indices',String(e.message));}
  let rows=[];
  if(journal?.isFile())try{
   const raw=fs.readFileSync(path.join(batchesDir,journal.name),'utf8'),lines=raw.split('\n');
   if(raw&&!raw.endsWith('\n')){lines.pop();issue(base,'partial-journal-tail','Preserve the raw interrupted tail; it is never a terminal row.');}
   // Empty final element is expected only from a terminated record.
   if(lines.at(-1)==='')lines.pop();
   for(const [lineNo,line] of lines.entries()){
    if(!line.trim()){issue(base,'blank-journal-record',lineNo+1);continue;}
    try{
     const r=JSON.parse(line),i=r?.case;terminalRowsChecked++;
     if(!Number.isSafeInteger(i)||!expected.has(i))issue(base,'invalid-journal-key',{line:lineNo+1,case:i});
     else if(terminalOwner.has(i))issue(base,'duplicate-journal-key',{case:i,otherBatch:terminalOwner.get(i)});
     else terminalOwner.set(i,base);
     rows.push(i);
    }catch(e){issue(base,'malformed-journal-record',{line:lineNo+1,error:String(e.message)});}
   }
  }catch(e){issue(base,'read-journal-failed',String(e.message));}
  if(ids&&journal?.isFile()){
   if(rows.length!==ids.length)issue(base,'incomplete-original-batch',{expected:ids.length,actual:rows.length});
   if(rows.some((i,j)=>i!==ids[j]))issue(base,'journal-not-original-order','Terminal rows must be the exact ordered original prefix, and complete before ordinary resume.');
  }
  // A missing original file, malformed/out-of-order content, missing rows,
  // duplicate planned or terminal key, or partial tail all require inspection.
  const valid=!!(ids&&input?.isFile()&&journal?.isFile()&&rows.length===ids.length&&issues.length===beforeIssues);
  if(valid)completeBatches++;else incompleteBatches++;
 }
 return {inputFiles:inputs.size,journalFiles:journals.size,completeBatches,incompleteBatches,claimedKeys:claimOwner.size,terminalRowsChecked,requiresRecovery:issues.length>0,issues};
}
