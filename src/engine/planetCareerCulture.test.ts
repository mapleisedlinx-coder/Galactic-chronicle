import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter} from './engine';
import {tickContactLives} from './contactLives';
import {identityFor} from './people/personality';
import { namedWorldIdentity } from './planetIdentityLore';
import {planetIdentity} from './planetIdentity';
import type { CharacterState as Life,RelationshipRecord as Person } from './types';

const c=buildCatalogForEra('clone_wars');
test('every named world has its own authored civilian identity, not only a generic biome name',()=>{
 assert.equal(c.planets.length,178);
 assert.deepEqual(Object.keys(namedWorldIdentity).sort(),c.planets.map(p=>p.id).sort());
 const signatures=new Set(c.planets.map(p=>{const i=planetIdentity(p);return [i.culture,i.industry,i.school].join('|');}));
 assert.equal(signatures.size,178);
});
test('planet industries inform independent contacts’ early careers while existing jobs and identities remain authoritative',()=>{
 const life=createCharacter(c,{name:'QA',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:20},()=>.4);
 const people:Person[]=Array.from({length:40},(_,i)=>({id:'local-'+i,name:'Test '+i,role:'Friend',age:18,speciesId:'human',species:'Human',affinity:55,alive:true,currentPlanetId:'coruscant'}));
 const appointed={...people[0],id:'doctor',occupation:'Clinic coordinator'};
 const on=(planet:string)=>{const s:Life={...life,relationships:[...people,appointed].map(p=>({...p,currentPlanetId:planet})),currentPlanetId:planet};
  return tickContactLives(s,{...s,age:s.age+1,currentYear:s.currentYear+1,relationships:s.relationships.map(p=>({...p,age:p.age!+1}))},c);};
 const city=on('coruscant'),desert=on('tatooine');
 assert.ok(city.relationships.some((p,i)=>p.autonomousLife?.track!==desert.relationships[i].autonomousLife?.track));
 assert.deepEqual(city.relationships.map(identityFor),desert.relationships.map(identityFor));
 assert.equal(city.relationships.at(-1)?.autonomousLife?.track,'care');assert.equal(desert.relationships.at(-1)?.autonomousLife?.track,'care');
 assert.equal(city.credits,desert.credits);
});
