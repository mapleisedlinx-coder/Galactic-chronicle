import test from 'node:test';
import assert from 'node:assert/strict';
test('seven actual signed game settlements preserve overdrafts and exact fines, repair caps and net losses',async()=>{
 const {runSignedSettlementChecks}=await import(new URL('../../scripts/check-signed-credit-clamps-112.mjs',import.meta.url).href);
 const rows=runSignedSettlementChecks();
 assert.equal(rows.filter((r:{phantom?:number})=>r.phantom===0).length,7);
});

test('three actual authority settlements preserve explicit organic duties and reaction costs',async()=>{
 const {runSignedAuthorityChecks}=await import(new URL('../../scripts/check-signed-authority-clamps-112.mjs',import.meta.url).href);
 const rows=runSignedAuthorityChecks();
 assert.equal(rows.length,3);
});
