import type { CharacterState as Life } from './types';
import { identityFor,personalBoundaryFor } from './people/personality';
import {historyFor} from './sharedLifeHistory';
import {knownPropertyPlanet} from './propertyIntegrity';

/** New recommendations are tied to the actual recorded mentor. Legacy focus
 * records may use their exact old contact ID, never a same-named substitute. */
export function schoolRecommendationMentor(s:Life,mode:'recorded'|'available'='recorded') {
  const p=s.lifePath;
  if(!p?.focus||!Number.isSafeInteger(p.schoolProjectYear)||p.schoolProjectYear!>s.currentYear||p.schoolProjectYear!<s.currentYear-s.age)return;
  const id='school-focus/'+p.focus+'/'+s.id+'/teacher';
  const source=p.schoolSource;
  if(source&&(source.owner!==s.id||source.mode!=='local'||source.mentorId!==id||source.year!==p.schoolProjectYear||!knownPropertyPlanet(source.planetId)))return;
  const matches=s.relationships.filter(r=>r.id===id);
  if(matches.length!==1||matches[0].role!=='School mentor')return;
  const mentor=matches[0];
  if(mentor.isChild||(mentor.age??0)<18||s.relationships.filter(r=>identityFor(r).key===identityFor(mentor).key).length!==1)return;
  if(source&&source.mentorKey!==identityFor(mentor).key)return;
  if(mode==='available'&&(mentor.alive===false||mentor.detained||!mentor.currentPlanetId||mentor.currentPlanetId!==s.currentPlanetId||!knownPropertyPlanet(mentor.currentPlanetId)||historyFor(s,mentor).estranged||personalBoundaryFor(s,mentor)))return;
  return mentor;
}
/** A reserved written credit survives the mentor's later death, but not an
 * invented or foreign source; new recommendations require a living mentor. */
export function hasSchoolRecommendation(s:Life):boolean {
  const p=s.lifePath;
  if(!p?.graduation)return false;
  if(p.schoolSource?.mode==='guided') return false;
  const mentor=schoolRecommendationMentor(s);
  return !!mentor;
}
export function scholarshipDiscount(s:Life,cost:number):number {
  return Number.isFinite(cost)&&s.age>=16&&s.sandboxRules?.challenge==null&&s.lifePath?.graduation==='scholarship'&&!s.lifePath?.benefitUsed&&hasSchoolRecommendation(s)?Math.min(300,Math.max(0,cost)):0;
}
