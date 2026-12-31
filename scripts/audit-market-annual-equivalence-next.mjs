// Controlled same-seed annual equivalence on actual saved mature lives.
// Candidate checkout is sibling gc111-market-opt. Only presentation chronicle
// IDs may be normalized if independent ID allocation differs; all other fields exact.
import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {ageUpYear as beforeYear} from '../src/engine/engine.ts';
import {ageUpYear as afterYear} from '../../gc111-market-opt/src/engine/engine.ts';
const cats=new Map(),rows=[],dir=process.argv[2]??'/tmp/gc-next-actual-saves';
const normalize=s=>({...s,chronicle:s.chronicle?.map(({id,...r})=>r),milestoneArchive:s.milestoneArchive&&{...s.milestoneArchive,entries:s.milestoneArchive.entries.map(({id,...r})=>r)}});
for(const [i,filename] of fs.readdirSync(dir).filter(x=>x.endsWith('-60.json')).sort().entries()){
 const s=JSON.parse(fs.readFileSync(dir+'/'+filename,'utf8'));if(!s.alive)continue;
 if(!cats.has(s.eraId))cats.set(s.eraId,buildCatalogForEra(s.eraId));const c=cats.get(s.eraId);
 const invoke=fn=>{let now=1711125000000+i*10000;Date.now=()=>now++;Math.random=makeSeededRng(112500+i);return fn(structuredClone(s),c,makeSeededRng(112600+i));};
 const a=invoke(beforeYear),b=invoke(afterYear),exact=JSON.stringify(a)===JSON.stringify(b);
 assert.deepEqual(normalize(a),normalize(b),filename+' annual semantic equality');
 rows.push({filename,year:a.currentYear,exact,actualAdvance:a.currentYear===s.currentYear+1,receiptExact:JSON.stringify(a.lastBudget?.receipt)===JSON.stringify(b.lastBudget?.receipt)});
}
console.log(JSON.stringify({cases:rows.length,exact:rows.filter(x=>x.exact).length,actualAdvances:rows.filter(x=>x.actualAdvance).length,sameExceptPresentationIDs:rows.length,receiptExact:rows.filter(x=>x.receiptExact).length,rows}));
