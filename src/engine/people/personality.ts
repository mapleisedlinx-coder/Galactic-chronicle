import type { CharacterState as Life, RelationshipRecord as Person } from '../types';
import type { AffectionStyle, PersonalBond, PersonalGoal, PersonalityValue, PersonIdentity, PersonTrait } from './model';
import { clampRange as clamp } from '../limits';
import { anchorDecision, readDecisionAnchors, readRelationshipCallbackReceipts,readRelationshipCallbackClosures } from './decisionAnchors';

export const valueNames:Record<PersonalityValue,string>={family:'Family',freedom:'Personal freedom',duty:'Duty',knowledge:'Knowledge',security:'Security',community:'Community',recognition:'Recognition',fairness:'Fairness'};
export const styleNames:Record<AffectionStyle,string>={conversation:'Meaningful conversation',practical_help:'Practical help',appreciation:'Sincere appreciation',shared_experiences:'Shared experiences'};
export const goalNames:Record<PersonalGoal,string>={mastery:'Become skilled at their craft',stability:'Build a secure home and livelihood',belonging:'Build lasting connections',service:'Make a useful contribution',discovery:'See more of the galaxy',independence:'Shape their own future',creativity:'Create something worth remembering',reconciliation:'Make peace with an old conflict'};
export const traitNames:Record<PersonTrait,[string,string]>={sociability:['Reserved','Outgoing'],empathy:['Matter-of-fact','Compassionate'],ambition:['Contented','Driven'],caution:['Adventurous','Careful'],principle:['Adaptable','Principled'],loyalty:['Independent-minded','Devoted']};
const traitKeys=Object.keys(traitNames) as PersonTrait[];
const valueKeys=Object.keys(valueNames) as PersonalityValue[];
const styles=Object.keys(styleNames) as AffectionStyle[];
const goals=Object.keys(goalNames) as PersonalGoal[];
const confidences=[
 'They sometimes worry that people only value what they can provide.',
 'They have a private dream of taking time to learn something entirely new.',
 'They fear losing contact with the people who made their early life meaningful.',
 'They find asking for help much harder than giving it.',
 'They have not told many people how much they miss a former home.',
 'They want to leave something useful for younger people, but doubt their abilities.',
 'They are afraid of disappointing the few people whose opinions really matter.',
 'They hope to create a place where they can feel at home without pretending to be someone else.',
 'They keep a collection of letters from people who helped them through difficult years.',
 'They sometimes wish they could make an important decision without anyone else’s expectations.',
 'They want to reconnect with their own traditions, on their own terms.',
 'They feel most at ease working quietly alongside someone they trust.',
] as const;

export function socialHash(v:string){let h=2166136261;for(const c of v)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
export const socialRoll=(key:string,year:number,salt:string)=>socialHash(key+'/'+year+'/'+salt)/4294967296;
const pick=<T>(v:readonly T[],key:string,salt:string):T=>v[Math.floor(socialRoll(key,0,salt)*v.length)];
const score=(key:string,trait:PersonTrait)=>20+Math.floor(socialRoll(key,0,'trait:'+trait)*61);
export function identityFor(r:Person):PersonIdentity {
  if(r.personality&&r.personality.key&&r.personality.traits&&Array.isArray(r.personality.values)&&traitKeys.every(k=>Number.isFinite(r.personality!.traits[k])))return r.personality;
  // Keep an identity on the actual contact rather than on the mutable role,
  // occupation, player's age, location, or display name.
  const key='person/'+r.id;
  const traits=Object.fromEntries(traitKeys.map(t=>[t,score(key,t)])) as PersonIdentity['traits'];
  const valueA=pick(valueKeys,key,'value1');
  const valueB=pick(valueKeys.filter(x=>x!==valueA),key,'value2');
  const style=pick(styles,key,'love-language');
  const goal=pick(goals,key,'aspiration');
  return {key,traits,values:[valueA,valueB],style,goal,confidenceId:socialHash(key+'/private')%confidences.length};
}
export function bondFor(s:Life,r:Person):PersonalBond {
  if(r.personalBond?.owner===s.id&&(r.personalBond.contactId===undefined||r.personalBond.contactId===r.id&&r.personalBond.identityKey===identityFor(r).key))return r.personalBond;
  const base=clamp(Math.round(r.affinity*.7+20),0,100);
  return {owner:s.id,contactId:r.id,identityKey:identityFor(r).key,trust:base,grievance:0,lastMeaningfulYear:s.currentYear,confidenceKnown:false,goalSupport:0,memory:[]};
}
export const personTraits=(r:Person)=>traitKeys.filter(t=>Math.abs(identityFor(r).traits[t]-50)>=12)
  .sort((a,b)=>Math.abs(identityFor(r).traits[b]-50)-Math.abs(identityFor(r).traits[a]-50))
  .map(t=>traitNames[t][Number(identityFor(r).traits[t]>=50)]);
export const confidenceText=(s:Life,r:Person)=>bondFor(s,r).confidenceKnown?confidences[identityFor(r).confidenceId]:undefined;
export function personBondLabel(s:Life,r:Person){
  const b=bondFor(s,r);
  if(r.alive===false)return 'Remembered';
  if(r.detained)return 'Detained';
  if(r.sharedLife?.owner===s.id&&r.sharedLife.estranged)return 'Estranged';
  if(b.grievance>=45||b.trust<30)return 'Strained';
  if(b.trust>=78&&r.affinity>=70)return 'Deep trust';
  if(b.trust>=60)return 'Growing trust';
  return 'Getting to know each other';
}
export function compatibility(a:Person,b:Person){
 const x=identityFor(a),y=identityFor(b);
 const shared=x.values.filter(v=>y.values.includes(v)).length;
 const similar=traitKeys.reduce((sum,k)=>sum+Math.abs(x.traits[k]-y.traits[k]),0)/traitKeys.length;
 const mutualCare=(x.traits.empathy+y.traits.empathy)/2;
 return clamp(Math.round(47+shared*12-similar*.55+(mutualCare-50)*.3),5,95);
}

/** Personal space is a recorded voluntary choice, not an estranged family status. */
export function personalBoundaryFor(s:Life,r:Person){
 const b=bondFor(s,r),v=b.personalBoundary;
 return v&&v.contactId===r.id&&v.identityKey===identityFor(r).key&&Number.isSafeInteger(v.year)&&v.year<=s.currentYear&&v.untilYear===v.year+2&&v.untilYear>s.currentYear&&['player','contact'].includes(v.source)?v:undefined;
}
export function rememberPersonalBoundary(s:Life,r:Person,source:'player'|'contact',text:string):Person{
 const b=bondFor(s,r),i=identityFor(r);
 return {...r,personality:i,personalBond:{...b,contactId:r.id,identityKey:i.key,lastConversationYear:s.currentYear,lastMeaningfulYear:s.currentYear,
  personalBoundary:{year:s.currentYear,untilYear:s.currentYear+2,source,contactId:r.id,identityKey:i.key},
  memory:[{year:s.currentYear,kind:source==='player'?'boundary':'repair-refused',text},...b.memory].slice(0,12)}};
}
/** Adult strangers and unrelated minors do not receive personal dialogue. Actual family and mentor ties remain. */
export function personalDialogueAgeCompatible(s:Life,r:Person){
 const age=r.age??0;
 if(!Number.isFinite(age)||age<6)return false;
 if(s.age>=18&&age>=18)return true;
 if(s.age<18&&age<18)return Math.abs(s.age-age)<=6||r.isChild||/parent|guardian|mother|father|sibling|brother|sister|grandparent|grandchild/i.test(r.role);
 return !!r.isChild||/parent|guardian|mother|father|sibling|brother|sister|grandparent|grandchild|mentor|teacher|apprentice/i.test(r.role);
}
export const repairNeedsSpace=(s:Life,r:Person)=>{const b=bondFor(s,r);return b.grievance>=60||b.grievance>=35&&b.trust<35;};

export function contactAvailableForRomance(r:Person):boolean {
 return !(r.autonomousLife?.partner||r.autonomousLife?.partnerContactId);
}
export function romanceReady(s:Life,r:Person):boolean {
 if(personalBoundaryFor(s,r)||s.age<18||r.alive===false||r.detained||r.speciesId==='droid'||r.species?.toLowerCase()==='droid'||typeof r.age==='number'&&r.age<18||!contactAvailableForRomance(r)||r.friendsOnlyWith===s.id||(r.sharedLife?.owner===s.id&&r.sharedLife.estranged))return false;
 const bond=r.personalBond?.owner===s.id?r.personalBond:undefined;
 return !bond||(bond.trust>=55&&bond.grievance<=35);
}


// Player trust is independent from the affinity counter. No existing rewards
// or stat/AP rules are changed; a person can like someone yet not trust them.
export function recordPersonInteraction(s:Life,r:Person,action:string,text:string):Person {
 if(!s.alive||r.alive===false||r.detained||s.sandboxRules?.challenge!=null)return r;
 const profile=identityFor(r),b=bondFor(s,r);
 let trust=0,grievance=0;
 const personalMatch=(action==='deep_talk'||action==='listen'||action==='confidence')&&profile.style==='conversation'||
   (action==='gift'||action==='support'||action==='mentor_child'||action==='practical')&&profile.style==='practical_help'||
   (action==='compliment'||action==='encourage')&&profile.style==='appreciation'||
   (action==='checkIn'||action==='visit'||action==='shared')&&profile.style==='shared_experiences';
 if(['argue','betray','back_other','breakup','breach'].includes(action)){
   trust=action==='argue'?-8:action==='breakup'?-12:-14;
   grievance=action==='argue'?12:20;
   if(profile.traits.loyalty>=65)grievance+=3;
 }else if(['apologize','repair','forgive'].includes(action)){
   trust=7;grievance=-13;
 }else if(['pass','acknowledge','boundary'].includes(action)){
   trust=action==='boundary'?2:0;grievance=action==='boundary'?-2:0;
 }else{
   trust=personalMatch?6:3;
   grievance=action==='deep_talk'||action==='listen'?-3:0;
   if(b.grievance>45&&action==='gift'){trust=0;grievance=0;}
 }
 const nextTrust=clamp(b.trust+trust,0,100),nextGrievance=clamp(b.grievance+grievance,0,100);
 // Even a trusting person decides to share a confidence only during a real
 // attentive conversation, never merely by accumulating an affinity score.
 const reveal=(!b.confidenceKnown&&['deep_talk','listen','confidence'].includes(action)&&nextTrust>=72&&nextGrievance<=25&&s.age>=8&&((r.age??s.age)>=8));
 const msg=text+(reveal?' '+r.name+' trusted you with a personal confidence.':'');
 return {...r,personality:profile,personalBond:{...b,contactId:r.id,identityKey:profile.key,trust:nextTrust,grievance:nextGrievance,
   confidenceKnown:b.confidenceKnown||reveal,lastMeaningfulYear:s.currentYear,
   goalSupport:action==='encourage'?clamp(b.goalSupport+10,0,100):b.goalSupport,
   memory:[{year:s.currentYear,kind:action,text:msg},...b.memory].slice(0,12),
   anchors:anchorDecision(s,r,action,text,b.anchors)}};
}

export function readPersonIdentity(raw:PersonIdentity|undefined):PersonIdentity|undefined{
 if(!raw||typeof raw.key!=='string'||raw.key.length>220||!raw.traits||!Array.isArray(raw.values)||raw.values.length!==2||raw.values[0]===raw.values[1]||
 !raw.values.every(x=>valueKeys.includes(x))||!styles.includes(raw.style)||!goals.includes(raw.goal)||
 !Number.isInteger(raw.confidenceId)||raw.confidenceId<0||raw.confidenceId>=confidences.length||
 !traitKeys.every(k=>Number.isFinite(raw.traits[k])))return;
 return {...raw,traits:Object.fromEntries(traitKeys.map(t=>[t,clamp(Math.round(raw.traits[t]),0,100)])) as PersonIdentity['traits']};
}
export function readPersonalBond(raw:PersonalBond|undefined,owner:string,year:number,contactId?:string,identityKey?:string):PersonalBond|undefined {
 if(!raw||raw.owner!==owner||raw.contactId!==undefined&&contactId!==undefined&&(raw.contactId!==contactId||raw.identityKey!==identityKey)||!Number.isInteger(raw.lastMeaningfulYear)||raw.lastMeaningfulYear>year)return;
 const number=(n:number)=>Number.isFinite(n)?clamp(Math.round(n),0,100):0;
 const anchors=readDecisionAnchors(raw.anchors,year).filter(a=>!contactId||a.id===contactId+'/'+a.kind+'/'+a.year);
 const closures=readRelationshipCallbackClosures(raw.callbackClosures,year,anchors);
 return {owner,contactId:raw.contactId,identityKey:raw.identityKey,trust:number(raw.trust),grievance:number(raw.grievance),goalSupport:number(raw.goalSupport),lastMeaningfulYear:raw.lastMeaningfulYear,
  anchors,
  ...(raw.personalBoundary&&raw.contactId&&raw.identityKey&&raw.personalBoundary.contactId===raw.contactId&&raw.personalBoundary.identityKey===raw.identityKey&&Number.isSafeInteger(raw.personalBoundary.year)&&raw.personalBoundary.year<=year&&raw.personalBoundary.untilYear===raw.personalBoundary.year+2&&['player','contact'].includes(raw.personalBoundary.source)?{personalBoundary:{year:raw.personalBoundary.year,untilYear:raw.personalBoundary.untilYear,source:raw.personalBoundary.source,contactId:raw.contactId,identityKey:raw.identityKey}}:{}),
  ...(closures.length?{callbackClosures:closures}:{}),
  callbackReceipts:readRelationshipCallbackReceipts(raw.callbackReceipts,year).filter(a=>!contactId||a.anchorId.startsWith(contactId+'/')),
  confidenceKnown:raw.confidenceKnown===true,lastConversationYear:Number.isInteger(raw.lastConversationYear)&&raw.lastConversationYear!<=year?raw.lastConversationYear:undefined,
  memory:Array.isArray(raw.memory)?raw.memory.filter(m=>m&&Number.isInteger(m.year)&&m.year<=year&&typeof m.text==='string'&&typeof m.kind==='string').slice(0,12).map(m=>({...m,text:m.text.slice(0,500),kind:m.kind.slice(0,60)})):[]};
}
