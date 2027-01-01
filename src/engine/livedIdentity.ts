import type {CharacterState,GameCatalog,PlanetData} from './types';
import {getFamilyStructureLabel} from './familyLore';
import {ordinaryHeirBirthplace,readVaultScenario} from './dynasty/handoffReceipt';
import {ALL_ORIGIN_IDS,getOriginTraitById} from './origins';
import {planetIdentity} from './planetIdentity';
import {getYouthCaregiver} from './youthEngine';
import {identityFor} from './people/personality';
import {historyFor} from './sharedLife';
import {getLocalChapterRecords} from './daily/localChapters';
import {settlementView} from './settlements';
import {readSettlementBook} from './settlements/model';

/** An identity lens, not a new progression system or claim of citizenship.
 * The cultural descriptions describe authored local opportunities, never an
 * individual's beliefs or species. All personal facts come from existing state. */
type Place={id:string;name:string};
export type LivedIdentity={
 birthplace?:Place;
 currentPlace?:Place;
 residence? : Place & {source:'recorded'|'starting-home';since?:number;years?:number};
 awayFromResidence:boolean;
 upbringing:{label:string;origin?:string;guardian?:{id:string;name:string;role:string};detail:string};
 localCulture?:Pick<ReturnType<typeof planetIdentity>,'culture'|'custom'|'industry'|'school'|'festivalName'|'isolated'>;
 localExperience?:{label:string;detail:string;available:boolean;lock?:string};
 /** Bounded evidence on the current world, not a lifetime counter or rank. */
 community:{participations:number;contributions:number;localContacts:number};
};
const place=(p:PlanetData|undefined):Place|undefined=>p?{id:p.id,name:p.name}:undefined;
const exactPlanet=(c:GameCatalog,id:unknown)=>typeof id==='string'?c.planets.find(p=>p.id===id):undefined;
const validYear=(n:unknown,s:CharacterState)=>Number.isSafeInteger(n)&&Number(n)<=s.currentYear&&Number(n)>=s.currentYear-s.age;
export function getLivedIdentity(s:CharacterState,c:GameCatalog):LivedIdentity{
 // An explicit unknown ID must not be replaced with current location or the
 // catalog's first world. Older saves without an ID can use an exact birth name.
 const vault=readVaultScenario(s.vaultScenario,s.id,s.currentYear);
 const ordinary=ordinaryHeirBirthplace(s);
 const birth=vault?(vault.birthplace?.planetId===s.birthPlanetId?exactPlanet(c,s.birthPlanetId):undefined):ordinary.successor?exactPlanet(c,ordinary.planetId):s.birthPlanetId!==undefined?exactPlanet(c,s.birthPlanetId):c.planets.find(p=>p.name.toLowerCase()===s.homeworld?.trim().toLowerCase());
 const current=exactPlanet(c,s.currentPlanetId);
 const saved=readSettlementBook(s.settlements);
 const book=saved?.owner===s.id&&saved.year<=s.currentYear&&validYear(saved.residence.since,s)?saved:undefined;
 const registered=book&&validYear(book.residence.lastMoveYear,s)&&book.residence.lastMoveYear===book.residence.since;
 const residencePlanet=book?exactPlanet(c,book.residence.planet):vault||ordinary.successor?((vault?.targetYear??ordinary.openingYear)===s.currentYear?current:undefined):birth;
 const residencePlace=place(residencePlanet);
 const residence:LivedIdentity['residence']=residencePlace?{...residencePlace,source:registered?'recorded':'starting-home',...(registered?{since:book!.residence.since,years:Math.min(book!.residence.years,s.currentYear-book!.residence.since)}:{})}:undefined;
 const youth=s.age>=0&&s.age<18;
 const family=!vault&&s.familyStructure&&['two_parents','single_parent','adoptive_guardians','orphan'].includes(s.familyStructure)?s.familyStructure:undefined;
 // The pregame seed describes an opening household, not a guarantee that its
 // caregivers remain alive, present or trusted, and not a completed childhood.
 const familyLabel=family?(family==='orphan'?'Orphaned household background':family==='adoptive_guardians'?'Adoptive guardian household':family==='single_parent'?'Single-parent household':getFamilyStructureLabel(family)):'Starting household not recorded';
 const origin=!vault&&s.originId&&ALL_ORIGIN_IDS.includes(s.originId)?getOriginTraitById(s.originId).name:undefined;
 const caregiver=youth&&s.alive&&current?getYouthCaregiver(s):undefined;
 const guardian=caregiver?{id:caregiver.id,name:caregiver.name,role:caregiver.role}:undefined;
 const detail=youth?(guardian?'A recorded local adult is available for eligible caregiver activities.':'No currently available local caregiver is recorded; do not infer an orphaned upbringing from absence.'):(family?'This describes the opening household, not current family relationships.':'This life has no recorded opening household archetype.');
 const upbringing={label:familyLabel,origin,guardian,detail};
 const community={participations:0,contributions:0,localContacts:0};
 const base={birthplace:place(birth),currentPlace:place(current),residence,awayFromResidence:!!current&&!!residence&&current.id!==residence.id,upbringing,community};
 if(!current)return base;
 const p=planetIdentity(current);
 const localCulture={culture:p.culture,custom:p.custom,industry:p.industry,school:p.school,festivalName:p.festivalName,isolated:p.isolated};
 const local=s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.currentPlanetId===current.id&&!historyFor(s,r).estranged&&s.relationships.filter(x=>x.id===r.id).length===1&&s.relationships.filter(x=>identityFor(x).key===identityFor(r).key).length===1);
 community.localContacts=local.length;
 community.participations=getLocalChapterRecords(s).filter(r=>r.planetId===current.id&&validYear(r.year,s)&&(r.status==='accepted'||r.status==='completed')&&(r.choice==='accept'||r.choice==='fund')).length;
 community.contributions=(book?.projectReceipts??[]).filter(r=>r.owner===s.id&&r.planet===current.id&&validYear(r.year,s)&&r.progressAfter>r.progressBefore).length;
 // Derive the actual action's label, availability and explanation directly from
 // the canonical settlement choice. Never advertise school to an infant, or
 // manufacture separate rewards/actions/authority from the identity display.
 const choice=s.alive&&s.age>=6?settlementView(s,c,current.id)?.choices.find(o=>o.ticket.action==='experience'):undefined;
 const localExperience=choice?{label:choice.label,detail:choice.detail,available:!choice.lock,...(choice.lock?{lock:choice.lock}:{})}:undefined;
 return {...base,localCulture,localExperience};
}
