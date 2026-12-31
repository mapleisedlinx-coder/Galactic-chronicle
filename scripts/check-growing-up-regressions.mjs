// Regression repros from verified 10.6. Intentionally malformed fixture records
// only for adversarial validation; do not count as ordinary life simulations.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,enrollEducation,migrateCharacterState} from '../src/engine/engine.ts';
import {YOUTH_CLUBS,joinYouthClub,resolveYouthDrillOutcome,getAvailableCapersForState,resolveYouthCaperChoice,getYearlyYouthDrill,YOUTH_CAPERS} from '../src/engine/youthEngine.ts';
import {schoolOptions,study} from '../src/engine/fieldNotes.ts';
import {tuitionQuote} from '../src/engine/sharedLife.ts';
import {getEducationSalaryMultiplier} from '../src/engine/simulation/education.ts';
const c=buildCatalogForEra('clone_wars');
const life=(age,difficulty='hard')=>createCharacter(c,{name:'Youth QA',speciesId:'human',eraId:'clone_wars',factionId:'independent_civilian',startingAge:age,sandboxRules:{difficulty}},makeSeededRng(107));
let checks=0;
const unchanged=(result,state,label)=>{assert.deepEqual(result.state??result,state,label);checks++;};
for(const difficulty of ['casual','standard','hard','survival']){
 const y={...life(12,difficulty),stats:{...life(12,difficulty).stats,morale:30},actionsRemaining:3};
 const club=YOUTH_CLUBS.find(x=>x.minAge<=y.age&&!x.requiresForceSensitive);
 const a=joinYouthClub(y,club.id);assert.ok(a.success);unchanged(joinYouthClub(a.state,club.id),a.state,'duplicate club');
 const pending={...y,pendingEventId:'qa-pending'};
 unchanged(joinYouthClub(pending,club.id),pending,'pending club');
 unchanged(resolveYouthDrillOutcome(pending,getYearlyYouthDrill(y.age).id,'gold'),pending,'pending drill');
 unchanged(resolveYouthDrillOutcome(y,'qa-invalid','gold'),y,'forged drill ID');
 const wrong=['reflex_pulse','holocron_memory','holo_targets','datapad_slicing'].find(id=>id!==getYearlyYouthDrill(y.age).id);
 unchanged(resolveYouthDrillOutcome(y,wrong,'gold'),y,'unoffered drill ID');
 const visible=getAvailableCapersForState(y),hidden=YOUTH_CAPERS.find(x=>x.minAge<=y.age&&x.maxAge>=y.age&&!visible.some(v=>v.id===x.id));
 if(hidden)unchanged(resolveYouthCaperChoice(y,hidden.id,hidden.choices[0].id,()=>0.97),y,'unoffered caper');
 const p=c.life.educationPrograms.find(x=>!x.requiresForceSensitive);
 const adult={...life(Math.max(18,p.minAge),difficulty),credits:100000,actionsRemaining:3,pendingEventId:'qa-pending'};
 unchanged(enrollEducation(adult,p.id,c),adult,'pending tuition');
 const noAP={...adult,pendingEventId:null,actionsRemaining:0};
 unchanged(enrollEducation(noAP,p.id,c),noAP,'zero AP tuition');
 const clone={...life(18,difficulty),completedEducationIds:[p.id,p.id,p.id]};
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(clone)));
 assert.equal(restored?.completedEducationIds?.filter(id=>id===p.id).length,1,'migration duplicate degree');checks++;
 assert.equal(getEducationSalaryMultiplier(restored,c),1+p.salaryBonusPct/100);checks++;
 const counterfeit={...life(25,difficulty),activeEducation:{programId:p.id,programName:'Counterfeit',yearsRemaining:-5,totalYears:0}};
 const repaired=migrateCharacterState(JSON.parse(JSON.stringify(counterfeit)));
 if(repaired){const n=ageUpYear(repaired,c,()=>.97);assert.ok(!n.completedEducationIds?.includes(p.id),'invalid study cannot become degree');}checks++;
 const deceased={...adult.relationships[0],alive:false,sharedLife:{owner:adult.id,moments:[],mail:{reference:{age:16,due:17,answered:18}},trusted:true,tuition:true}};
 const sponsor=tuitionQuote({...adult,relationships:[deceased]},p.cost);
 assert.equal(sponsor.sponsor,undefined,'dead sponsor no discount');checks++;
 const school=schoolOptions(y,c)[0],turn={...y,pendingTurningPoint:{kind:'qa-pending'}};
 unchanged(study(turn,c,school.id),turn,'pending turning point study');
}
console.log(JSON.stringify({passed:checks,modes:4}));
