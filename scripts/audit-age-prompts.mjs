// Read-only fresh-state audit of actual generated narrative offerings; no player saves.
import assert from 'node:assert/strict';
import {getVisibleEventChoices} from '../src/engine/simulation/eventSelection.ts';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,selectWeightedEvent,getYearlyGalacticOpportunity,getAnnualSliceOfLifeScene,getActiveWorldStoryChapter} from '../src/engine/engine.ts';
import {yearAgenda} from '../src/engine/yearAgenda.ts';
import {freeTime} from '../src/engine/lifeFlow.ts';
const seen=new Map();
function record(age,type,id,title,choices=[]){const k=[age,type,id].join('/');if(!seen.has(k))seen.set(k,{age,type,id,title,choices});}
for(const era of BASE_CATALOG.eras){
 const c=buildCatalogForEra(era.id);
 for(let age=0;age<=17;age++)for(let n=0;n<6;n++){
  const seed=95500+age*83+n;
  let s=createCharacter(c,{name:'Audit',eraId:era.id,speciesId:'human',startingAge:age,forceSensitive:n%2===0,homeworld:['Naboo','Coruscant','Tatooine','Corellia','Alderaan','Lothal'][n]},makeSeededRng(seed));
  s={...s,age,credits:10000,pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingPromotionOffer:null,actionsRemaining:3};
  const w=getActiveWorldStoryChapter(s,c);
  assert.equal(w.chapter,null,era.id+'/'+age+' got adult planetary storyline');
  const daily=getAnnualSliceOfLifeScene(s,c);if(age<3)assert.ok(daily?.id.startsWith('scene_infant_'),era.id+'/'+age);if(daily)record(age,'daily',daily.id,daily.title,daily.choices.map(x=>x.label));
  const op=getYearlyGalacticOpportunity(s,c);if(age<6)assert.equal(op,null);if(op)record(age,'opportunity',op.id.split(/_[-]?\d+$/)[0],op.title,op.choices.map(x=>x.label));
  for(const m of yearAgenda(s,c)){assert.ok(!['dispatch','estate','vocation'].includes(m.story?.id??''),era.id+'/'+age+' adult offer');record(age,'year',m.story?.id.replace(/-(?:char|rel|npc).*/, '')??m.id,m.title,m.story?.choices.map(x=>x.label));}
  const auto=freeTime(s,c);if(auto)record(age,'auto',auto.title,auto.title);
  for(const roll of [0,.12,.3,.5,.7,.9,.999]) {
   const event=selectWeightedEvent(s,c,()=>roll);if(event)record(age,'event',event.id,event.title,getVisibleEventChoices(s,event,c).map(x=>x.label));
  }
 }
}
console.error('Age prompt audit: '+seen.size+' distinct age/offer entries across 1,620 seeded era-age-homeworld states; 11,340 event draws.');
console.log(JSON.stringify([...seen.values()],null,2));
