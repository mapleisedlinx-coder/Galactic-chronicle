import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {createCharacter} from './engine';
import {getPronouns,convertSecondPersonToThirdPerson} from './narrative/prose';
import {segmentEntriesIntoChapters,normalizeChronologicalEntries} from './narrative/chronology';
import {describeWorldSensoryBackdrop,resolveChapterSceneKey} from './narrative/scenes';
import {composeLifeStory} from './narrative/lifeStory';
import {identityFor} from './people/personality';
import {personalConversationText} from './people/stories';
import {selectWeightedEvent} from './simulation/eventSelection';
import type {CharacterState,ChronicleEntry,EventData,RelationshipRecord} from './types';
const start=()=>createCharacter(BASE_CATALOG,{name:'Lira Vale',eraId:'clone_wars',speciesId:'human',gender:'female',homeworld:'Naboo'},()=>.4);
test('recent title aliases stay out of random picks; sparse eligible pools still work',()=>{
 const s={...start(),age:25,currentYear:-20};
 const event=(id:string,title:string)=>({id,title,category:'personal',prompt:title,weight:10,choices:[{id:'observe',label:'Observe'}],minAge:6} satisfies EventData);
 const recent=event('a','A Routine   Report'),alias=event('b','a routine report'),fresh=event('c','A new conversation');
 const state={...s,chronicle:[{id:'old',year:-21,age:24,type:'event',title:recent.title,body:'Report'} as ChronicleEntry]};
 const c={...BASE_CATALOG,events:[recent,alias,fresh]};
 assert.equal(selectWeightedEvent(state,c,()=>0)?.id,'c');
 assert.ok(selectWeightedEvent(state,{...c,events:[alias]},()=>0));
});
test('dialogue uses actual identity, temperament, remembered hurt and remote contact',()=>{
 const s={...start(),age:25,currentYear:-20,currentPlanetId:'naboo'};
 const p:RelationshipRecord={id:'known',name:'Ari Sol',species:'Human',role:'Friend',age:25,alive:true,affinity:80,currentPlanetId:'coruscant'};
 p.personality={...identityFor(p),goal:'mastery',values:['fairness','duty']};
 const a=personalConversationText(s,p);
 assert.match(a,/message arrives from Ari Sol/);assert.match(a,/become skilled at my craft/);assert.match(a,/fairness/i);
 assert.equal(a,personalConversationText(s,p));
 const hurt={...p,personalBond:{owner:s.id,trust:20,grievance:45,lastMeaningfulYear:-21,confidenceKnown:false,goalSupport:0,memory:[{year:-21,kind:'argue',text:'Argument'}]}};
 assert.match(personalConversationText(s,hurt),/happened|remember/);
 const kid=personalConversationText({...s,age:8},{...p,age:8});assert.doesNotMatch(kid,/craft|career|office/);
});
test('novel retains infant history and revised dispatches; modest lives get grounded scenes',()=>{
 const base=start(),make=(id:string,year:number,age:number,title:string,body:string):ChronicleEntry=>({id,year,age,title,body,type:'event'});
 // This replaces the entire history and birth year with a synthetic novel
 // fixture; it is not an edit or continuation of the generated opening life.
 const s={...base,age:33,currentYear:-20,milestoneArchive:undefined,chronicle:[
  make('work',-20,33,'Farm harvest','You’ve gathered the crop and finished the season.'),
  make('new',-23,30,'Era Shift: Market Watch','The local market recovered.'),
  make('duplicate',-24,29,'Era Shift: Market Watch','The local market closed.'),
  make('old',-25,28,'Era Shift: Market Watch','The local market closed.'),
  make('infant',-53,0,'Family relocation','Caregivers moved the household.'),
 ]} as CharacterState;
 const chapters=segmentEntriesIntoChapters(s,BASE_CATALOG,normalizeChronologicalEntries(s));
 assert.equal(chapters.flatMap(x=>x.entries).length,4);
 assert.ok(chapters.flatMap(x=>x.entries).some(x=>x.id==='infant'));
 assert.equal(resolveChapterSceneKey(chapters.at(-1)!,s),'frontier_homestead');
 const story=composeLifeStory(s,BASE_CATALOG);
 assert.match(story.chapters.map(c=>c.paragraphs.join(' ')).join(' '),/market recovered/);
 assert.match(story.epilogue,/remains open/);
 assert.match(describeWorldSensoryBackdrop('Hoth'),/ice/);assert.doesNotMatch(describeWorldSensoryBackdrop('Hoth'),/swells/);
 assert.equal(convertSecondPersonToThirdPerson('You’ve learned to fly. Your mentor told you the news. You fly home.',getPronouns('female'),'Lira'),'Lira has learned to fly. Her mentor told her the news. She flies home.');
});

import {ageRelationships} from './simulation/annualRelationships';
import {continueAsChild} from './dynasty/succession';
import {getPlayableChildren} from './enginePrimitives';
test('short-lived children age out naturally and cannot take a succession beyond their lifespan',()=>{
 const parent={...start(),age:80,currentYear:-20};
 const era=BASE_CATALOG.eras.find(e=>e.id==='clone_wars')!;
 const shortLived=BASE_CATALOG.eras.flatMap(e=>e.speciesPool).filter(sp=>sp.lifespanMax>=20).sort((a,b)=>a.lifespanMax-b.lifespanMax)[0]!;
 const child:RelationshipRecord={id:'heir',name:'Rian Vale',species:shortLived.name,speciesId:shortLived.id,role:'Adopted Child',isChild:true,age:shortLived.lifespanMax-1,affinity:90,alive:true};
 const logs:ChronicleEntry[]=[];
 const original={...parent,relationships:[child]};
 const result=ageRelationships(original,era,true,logs,()=>.99,BASE_CATALOG);
 assert.equal(result.agedRelationships[0].alive,false);
 assert.equal(result.agedRelationships[0].deceasedYear,parent.currentYear+1);
 assert.equal(result.inheritance,0);
 assert.equal(getPlayableChildren({...parent,relationships:result.agedRelationships}).length,0);
 assert.equal(logs[0].title,'Rian Vale Passed Away');
 assert.equal(continueAsChild({...original,alive:false,relationships:[{...child,age:shortLived.lifespanMax}]},child.id,BASE_CATALOG,()=>.5).success,false);
});
