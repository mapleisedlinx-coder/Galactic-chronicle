// Experimental source is isolated in sibling checkout gc111-market-opt.
// Actual age60 data comes from deterministic full-life audit, no user saves.
// Alternating paired measurements, exact outputs (not just approximate prices).
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import {performance} from 'node:perf_hooks';
import {buildCatalogForEra} from '../src/engine/testCatalog.ts';
import {getGalacticMarketQuotes as oldMarket} from '../src/engine/galacticMarket.ts';
import {computeTopArbitrageRoutes as oldRoutes} from '../src/engine/tacticalFeedback.ts';
import {getGalacticMarketQuotes as candidateMarket} from '../../gc111-market-opt/src/engine/galacticMarket.ts';
import {computeTopArbitrageRoutes as candidateRoutes} from '../../gc111-market-opt/src/engine/tacticalFeedback.ts';
const dir=process.argv[2]??'/tmp/gc-next-actual-saves',out=process.argv[3];
const cats=new Map(),rows=[],loadStart=os.loadavg();let exactQuotes=0,exactRouteArrays=0;
const p50=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.ceil(s.length*.5)-1];};
const q=a=>{const s=[...a].sort((x,y)=>x-y);return {n:s.length,p50:p50(s),p25:s[Math.ceil(s.length*.25)-1],p75:s[Math.ceil(s.length*.75)-1],p95:s[Math.ceil(s.length*.95)-1]};};
function timed(fn){const t=performance.now(),v=fn();return {v,ms:performance.now()-t};}
function pair(s,c,label){
 const functions={markets:[()=>c.planets.map(p=>oldMarket({...s,currentPlanetId:p.id},c)),()=>c.planets.map(p=>candidateMarket({...s,currentPlanetId:p.id},c))],routes:[()=>oldRoutes(s,c,16),()=>candidateRoutes(s,c,16)]};
 for(const [name,[a,b]] of Object.entries(functions)){
   const x=a(),y=b();assert.deepEqual(x,y,label+' '+name+' warm equivalence');
   if(name==='markets')exactQuotes+=x.reduce((n,v)=>n+v.length,0);else exactRouteArrays++;
   const samples=[];
   // Interleave order to reduce JIT/GC and shared-cpu drift bias.
   for(let i=0;i<5;i++){const first=i%2?timed(b):timed(a),second=i%2?timed(a):timed(b),old=i%2?second:first,trial=i%2?first:second;assert.deepEqual(old.v,trial.v,label+' '+name+' paired '+i);samples.push({baselineMs:old.ms,candidateMs:trial.ms,ratio:trial.ms/old.ms});}
   rows.push({label,name,planets:c.planets.length,age:s.age,samples});
 }
}
for(const filename of fs.readdirSync(dir).filter(x=>x.endsWith('-60.json')).sort()){
 const s=JSON.parse(fs.readFileSync(dir+'/'+filename,'utf8'));if(!s.alive)continue;
 if(!cats.has(s.eraId))cats.set(s.eraId,buildCatalogForEra(s.eraId));const c=cats.get(s.eraId);pair(s,c,filename);
}
const files=fs.readdirSync(dir).filter(x=>x.endsWith('-60.json')).sort().slice(0,6);
for(const filename of files){const s=JSON.parse(fs.readFileSync(dir+'/'+filename,'utf8'));const c=cats.get(s.eraId);if(!c)continue;
 const world=c.planets.find(x=>x.id==='naboo')??c.planets[0],canonical=world.controlling_faction_by_era?.[s.eraId],other=c.factions.find(f=>f.id!==canonical&&f.eras.includes(s.eraId))?.id;
 if(other){const shifted={...s,sandboxRules:{...s.sandboxRules,history:'adaptive'},galacticState:{...s.galacticState,planetControlOverrides:{...s.galacticState?.planetControlOverrides,[world.id]:other}}};pair(shifted,c,filename+'/explicit-control-boundary');}
}
const groups={};
for(const name of ['markets','routes']){const a=rows.filter(r=>r.name===name).flatMap(r=>r.samples);groups[name]={pairs:a.length,baselineMs:q(a.map(x=>x.baselineMs)),candidateMs:q(a.map(x=>x.candidateMs)),pairedRatio:q(a.map(x=>x.ratio))};}
const report={actualMatureInputs:rows.filter(r=>r.name==='markets'&&!r.label.includes('/explicit-control')).length,explicitControlFixtures:rows.filter(r=>r.name==='markets'&&r.label.includes('/explicit-control')).length,exactQuotes,exactRouteArrays,hostLoadStart:loadStart,hostLoadEnd:os.loadavg(),groups,rows};
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
