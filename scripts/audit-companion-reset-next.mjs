// Actual observed mature states from check-lifetimes --audit-save-dir.
// No manipulated balance, age, stats, AP, roster, or quest records.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {recruitLivingCompanion,bondWithLivingCompanion,resolveLivingCompanionQuest,dismissLivingCompanion} from '../src/engine/livingCompanions.ts';
const input=process.argv[2];assert.ok(input,'Pass actual mature save snapshot');
let s=JSON.parse(fs.readFileSync(input,'utf8'));
const opening={id:s.id,age:s.age,era:s.eraId,year:s.currentYear,cash:s.credits,ap:s.actionsRemaining,roster:s.livingCompanions?.roster?.length??0,prison:s.prison};
const id='comp_r7_astromech';
const rows=[];
for(let i=0;i<10;i++){
 const before=s;
 for(const [command,fn] of [
  ['hire',v=>recruitLivingCompanion(v,id)],
  ['bond',v=>bondWithLivingCompanion(v,id)],
  ['stage1 sale',v=>resolveLivingCompanionQuest(v,id,1,'sell_coords')],
  ['dismiss',v=>dismissLivingCompanion(v,id)],
 ]){
   const r=fn(s);assert.ok(r.success,command+': '+r.message);
   rows.push({cycle:i,command,before:s.credits,after:r.state.credits,apBefore:s.actionsRemaining,apAfter:r.state.actionsRemaining});s=r.state;
 }
 assert.equal(s.currentYear,before.currentYear);
 assert.equal(s.actionsRemaining,before.actionsRemaining);
 assert.equal(s.credits-before.credits,19500);
}
console.log(JSON.stringify({opening,closing:{cash:s.credits,year:s.currentYear,ap:s.actionsRemaining,roster:s.livingCompanions?.roster?.length},rows},null,2));
