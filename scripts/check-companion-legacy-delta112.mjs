// Reproduce genuine 10.11 rehired roster using exact old runtime APIs, then
// load through current 10.12 migration and ensure historical payout cannot repeat.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as old from '../../gc111-resim-hard/src/engine/livingCompanions.ts';
import {migrateCharacterState} from '../src/engine/engine.ts';
import {ensureLivingCompanionState,resolveLivingCompanionQuest} from '../src/engine/livingCompanions.ts';
const input=process.argv[2];assert.ok(input,'actual old mature save');
let s=JSON.parse(fs.readFileSync(input,'utf8'));const id='comp_r7_astromech',opening=s.credits;
for(const action of [v=>old.recruitLivingCompanion(v,id),v=>old.bondWithLivingCompanion(v,id),v=>old.resolveLivingCompanionQuest(v,id,1,'sell_coords'),v=>old.dismissLivingCompanion(v,id),v=>old.recruitLivingCompanion(v,id),v=>old.bondWithLivingCompanion(v,id)]){
 const r=action(s);assert.ok(r.success,r.message);s=r.state;
}
const legacy=old.ensureLivingCompanionState(s).roster.find(r=>r.companionId===id);
assert.ok(legacy&&!legacy.stageOneCompleted,'actual old roster lost recorded quest on rehire');
const before=s.credits,loaded=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(loaded);
assert.equal(loaded.id,s.id);assert.equal(loaded.credits,before);assert.equal(loaded.currentYear,s.currentYear);
const fixed=ensureLivingCompanionState(loaded).roster.find(r=>r.companionId===id);
assert.ok(fixed?.stageOneCompleted,'actual earned historical source recovers duplicate lock');assert.equal(fixed.stageTwoCompleted,false);assert.equal(fixed.bloodOathActive,false);
const r=resolveLivingCompanionQuest(loaded,id,1,'sell_coords');assert.equal(r.success,false);assert.equal(r.state.credits,before);
console.log(JSON.stringify({originalCash:opening,oldLegitimatePayout:24000,legacyCash:before,loadedCash:loaded.credits,duplicateDenied:!r.success,lifeOwner:loaded.id,actualHistoricalLock:fixed.stageOneCompleted,noInventedBloodOath:!fixed.bloodOathActive}));
