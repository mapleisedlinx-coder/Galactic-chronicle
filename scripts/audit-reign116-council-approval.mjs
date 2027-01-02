import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
import {buildReplayLaunchOptions} from '../src/engine/replay/setup.ts';
import {getSovereignTreasuryView,executeSovereignTreasuryAction} from '../src/engine/sovereignScenario/treasury.ts';
import {identityFor,bondFor} from '../src/engine/people/personality.ts';
const source={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const c=buildCatalogForEra('reign_of_empire'),seed=116001,opts=buildReplayLaunchOptions('sovereign_emperor',seed,'standard','Council approval baseline',{situation:'established'}),s=createCharacter(c,opts,makeSeededRng(seed));
const advisor=s.relationships.find(x=>x.id===s.sovereignScenario.councilIds[0]),comptroller=s.relationships.find(x=>x.id===s.sovereignScenario.councilIds[1]);assert.ok(advisor&&comptroller);const base=getSovereignTreasuryView(s,c).actions.find(x=>x.id==='approve-compensation');assert.ok(base.eligible,base.reason);
const boundary={...advisor,personalBond:{...bondFor(s,advisor),personalBoundary:{year:s.currentYear,untilYear:s.currentYear+2,source:'contact',contactId:advisor.id,identityKey:identityFor(advisor).key}}};
const duplicated={...comptroller,personality:identityFor(advisor)};
const variants=[['actual-opening',s],['dead-advisor',{...s,relationships:s.relationships.map(x=>x.id===advisor.id?{...x,alive:false}:x)}],['remote-advisor',{...s,relationships:s.relationships.map(x=>x.id===advisor.id?{...x,currentPlanetId:'naboo'}:x)}],['duplicate-id',{...s,relationships:[...s.relationships,advisor]}],['same-personality-key-two-ids',{...s,relationships:s.relationships.map(x=>x.id===comptroller.id?duplicated:x)}],['active-contact-boundary',{...s,relationships:s.relationships.map(x=>x.id===advisor.id?boundary:x)}]];
const outcomes=variants.map(([label,v])=>{const quote=getSovereignTreasuryView(v,c).actions.find(x=>x.id==='approve-compensation');const r=executeSovereignTreasuryAction(v,c,quote);return {label,eligible:quote.eligible,reason:quote.reason,success:r.success,changed:r.state!==v,receipt:r.success?r.state.sovereignTreasury.history.at(-1):null};});
if(process.argv.includes('--expect-fixed'))for(const v of outcomes){assert.equal(v.success,v.label==='actual-opening',v.label);assert.equal(v.changed,v.label==='actual-opening',v.label);}
console.log(JSON.stringify({source,policy:'Controlled contact record variations on real direct opening Emperor; no actual identity/family reconstruction. Canonical actual approval quote and resolver.',outcomes},null,2));
