import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person, ChronicleEntry } from './types';
import { planetEconomy } from './regions';
import { historyFor, isParent, isPartner, remember } from './sharedLife';
import { prependChronicle } from './chronicle/entries';
import { makeUniqueChronicleId } from './chronicleIds';
import { clampRange as clamp } from './limits';

const tracks = {
  trade: { ambition:'Build a secure livelihood', careers:['Freight apprentice','Dock clerk','Cargo broker','Independent freight captain','Trade cooperative director'], salary:1900 },
  technical: { ambition:'Master a craft', careers:['Workshop apprentice','Droid technician','Systems engineer','Shipyard supervisor','Master engineer'], salary:2100 },
  civic: { ambition:'Serve their community', careers:['Community apprentice','Council aide','District administrator','Civic advocate','Assembly representative'], salary:1800 },
  care: { ambition:'Help people in need', careers:['Clinic apprentice','Clinic aide','Medical technician','Clinic coordinator','Regional clinic director'], salary:2000 },
  service: { ambition:'Build a life of service', careers:['Flight academy trainee','Port security recruit','Patrol specialist','Station supervisor','Sector service chief'], salary:2200 },
  creative: { ambition:'Make something memorable', careers:['Holo studio apprentice','Holo editor','Independent artist','Producer','Studio director'], salary:1700 },
} as const;
export type ContactTrack = keyof typeof tracks;
const trackKeys=Object.keys(tracks) as ContactTrack[];
const partnerNames=['Ari','Kellan','Mira','Sora','Ren','Jessa','Orin','Nera','Tovan','Lyra'];
export type ContactMomentKind='career'|'family'|'move'|'crisis'|'allegiance'|'catchup'|'retirement';
export interface ContactMoment { year:number; text:string; kind:ContactMomentKind }
export interface ContactInvitation { id:string; owner:string; year:number; kind:ContactMomentKind; title:string; text:string }
export interface ContactLife {
  contactId:string; track:ContactTrack; careerStep:number; yearsInRole:number;
  income:number; lastIncome:number; savings:number;
  factionId:string; loyalty:number; controller:string;
  lastYear:number; partner?:string; children:number;
  pressure?:string; lastInvitationYear?:number; lastCrisisInvitationYear?:number; invitation?:ContactInvitation;
  history:ContactMoment[];
}
function hash(s:string):number {
  let h=2166136261;for(const ch of s) h=Math.imul(h^ch.charCodeAt(0),16777619);
  return h>>>0;
}
const roll=(id:string,year:number,salt:string)=>hash(id+'/'+year+'/'+salt)/4294967296;
const pick=<T>(list:readonly T[],id:string,year:number,salt:string):T|undefined=>list[Math.floor(roll(id,year,salt)*list.length)];
const spouse=isPartner;
const kin=(r:Person)=>!!r.isChild||isParent(r)||spouse(r)||/sibling|brother|sister|grandchild/i.test(r.role);
const reachable=(s:Life,r:Person)=>r.alive!==false&&!r.detained&&!historyFor(s,r).estranged;
const label=(c:GameCatalog,id:string)=>c.planets.find(p=>p.id===id)?.name??id;
const factionLabel=(c:GameCatalog,id:string)=>c.factions.find(f=>f.id===id)?.name??'Independent';
export const contactAmbition=(r:Person)=>r.autonomousLife?tracks[r.autonomousLife.track]?.ambition??'Build a life of their own':'Still discovering their ambitions';
const ageOf=(s:Life,r:Person)=>r.age??(isParent(r)?s.age+25:r.isChild?0:s.age);
const eraFaction=(s:Life,c:GameCatalog,id:string)=>id==='independent_civilian'||c.factions.some(f=>f.id===id&&f.eras.includes(s.eraId));
const nonHuman=(r:Person)=>r.speciesId==='droid'||r.species?.toLowerCase()==='droid';
function readOrCreate(s:Life,r:Person,c:GameCatalog,planetId:string,age:number):ContactLife {
  const previous=r.autonomousLife;
  if(previous&&previous.contactId===r.id&&tracks[previous.track]&&Array.isArray(previous.history)) return previous;
  const occupation=(r.occupation??'').toLowerCase();
  const inferred=/clinic|medic|doctor|care/.test(occupation)?'care':/engineer|repair|tech|droid/.test(occupation)?'technical':/council|senate|politic|administrator/.test(occupation)?'civic':/naval|military|trooper|security|officer/.test(occupation)?'service':/artist|studio|holo|film/.test(occupation)?'creative':/cargo|trade|freight|merchant/.test(occupation)?'trade':undefined;
  const track:ContactTrack=inferred??pick(trackKeys,r.id,0,'ambition')??'trade';
  const step=age<16?0:age<18?0:r.occupation?Math.min(4,1+Math.floor(Math.max(0,age-20)/13)):1;
  const controller=planetEconomy(s,c,planetId).controller;
  const income=age<18?0:spouse(r)&&s.spouseCareer?.spouseName===r.name?s.spouseCareer.annualIncome:Math.round(tracks[track].salary*(1+Math.max(0,step-1)*.55));
  return {contactId:r.id,track,careerStep:step,yearsInRole:0,income,lastIncome:income,savings:Math.max(0,Math.round(income*(age>30?1.5:.2))),
    factionId:eraFaction(s,c,controller)?controller:'independent_civilian',controller,loyalty:50+Math.floor(roll(r.id,0,'loyalty')*36),
    lastYear:s.currentYear-1,children:0,history:[]};
}

/** The actual relationship is the source of identity; the separate scripted blockade
 * cast continues to run its own authored story. No player RNG draws are consumed here. */
export function tickContactLives(before:Life,s:Life,c:GameCatalog):Life {
  if(!s.alive||s.id!==before.id||s.age<=before.age||s.sandboxRules?.challenge!=null)return s;
  const quotes=new Map<string,ReturnType<typeof planetEconomy>>();
  const quote=(id:string)=>{let q=quotes.get(id);if(!q){q=planetEconomy(s,c,id);quotes.set(id,q);}return q;};
  const entries:ChronicleEntry[]=[];
  const previousPeople=new Map(before.relationships.map(r=>[r.id,r]));
  const planetIds=new Set(c.planets.map(p=>p.id));
  let morale=0;
  let crisisInvitations=0;
  const relationships=s.relationships.map(r=>{
    const age=ageOf(s,r);
    if(r.alive===false||nonHuman(r)||age<0)return r;
    const planetId=r.currentPlanetId&&planetIds.has(r.currentPlanetId)?r.currentPlanetId!:s.currentPlanetId;
    const pressure=quote(planetId);
    const original=readOrCreate(s,r,c,planetId,age);
    if(original.lastYear>=s.currentYear)return r;
    const year=s.currentYear;
    let profile:ContactLife={...original,lastYear:year,yearsInRole:original.yearsInRole+1,
      invitation:original.invitation?.owner===s.id&&year-original.invitation.year<=2?original.invitation:undefined};
    let person={...r,age, currentPlanetId:planetId,currentHomeworld:label(c,planetId)};
    const news:ContactMoment[]=[];
    const add=(kind:ContactMomentKind,text:string)=>news.push({year,kind,text});
    const eligible=age>=18&&!r.detained;
    const lifespan=c.eras.find(e=>e.id===s.eraId)?.speciesPool.find(sp=>sp.id===(r.speciesId??s.speciesId))?.lifespanMax??88;
    if(!isParent(r)&&age>=lifespan+8){
      person={...person,alive:false,deceasedYear:year,causeOfDeath:'Passed peacefully of old age'};
      profile={...profile,invitation:undefined,lastIncome:0};
      if(kin(r)||r.affinity>=60){
        const text=r.name+' passed away peacefully at age '+age+'. Their memories remain in your circle.';
        entries.push({id:makeUniqueChronicleId('contact-death-'+r.id,year,[...entries,...s.chronicle],s.age),year,age:s.age,type:'life',title:'Remembering '+r.name,body:text});
        morale-=3;
      }
      return {...person,autonomousLife:profile};
    }
    if(spouse(r)&&profile.partner){profile.partner=undefined;add('family',r.name+' is now building a life with you.');}
    if(age<16)profile={...profile,careerStep:0,income:0,lastIncome:0};
    else if(age<18){
      // Training, never full adult jobs or independent families.
      if(!r.occupation){person.occupation=tracks[profile.track].careers[0];}
      profile={...profile,careerStep:0,income:0,lastIncome:0};
    }else if(eligible){
      if(age>=Math.max(60,Math.round(lifespan*.77))&&profile.careerStep!==-1){
        profile={...profile,careerStep:-1,yearsInRole:0,income:Math.round(profile.income*.4)};
        person.occupation='Retired · '+(person.occupation??tracks[profile.track].careers[1]);
        add('retirement',r.name+' retired after years of work. '+contactAmbition({...r,autonomousLife:profile})+' still matters to them.');
      }else if(profile.careerStep>=0){
        const oldPerson=previousPeople.get(r.id);
        if(!person.occupation||profile.careerStep===0){
          profile={...profile,careerStep:1,yearsInRole:0,income:tracks[profile.track].salary};
          person.occupation=tracks[profile.track].careers[1];
          add('career',r.name+' began work as '+person.occupation+'.');
        }else if(oldPerson?.occupation!==person.occupation&&oldPerson?.occupation){
          // Existing relationship story/job changes are authoritative.
          profile.yearsInRole=0;
          add('career',r.name+' is now working as '+person.occupation+'.');
        }else if(profile.careerStep<4&&profile.yearsInRole>=3&&pressure.pay>=-15&&roll(r.id,year,'promotion')<.23){
          profile={...profile,careerStep:profile.careerStep+1,yearsInRole:0,income:Math.round(tracks[profile.track].salary*(1+profile.careerStep*.55))};
          person.occupation=tracks[profile.track].careers[profile.careerStep];
          add('career',r.name+' earned a new position as '+person.occupation+'.');
        }
      }
      // A child's marriage is already represented in the family engine. Other
      // contacts have their own partners, never automatically marrying the player.
      if(!spouse(r)&&!isParent(r)&&age>=22&&age<=55){
        if(!profile.partner&&r.isChild&&r.married){
          profile.partner=r.loreBio?.match(/Married ([^·.]+)/)?.[1]??'Their partner';
          add('family',r.name+' is building a family with '+profile.partner+'.');
        }else if(!profile.partner&&!r.isChild&&!r.married&&roll(r.id,year,'partner')<.11){
          profile.partner=pick(partnerNames,r.id,year,'name')??'A partner';
          add('family',r.name+' introduced news of their partner '+profile.partner+'.');
        }else if(profile.partner&&!r.isChild&&profile.children<3&&age<=45&&roll(r.id,year,'family')<.1){
          profile.children++;
          add('family',r.name+' welcomed a child into their family ('+profile.children+' '+(profile.children===1?'child':'children')+').');
        }
      }
      if(r.isChild){
        const children=s.relationships.filter(p=>p.role==='Grandchild'&&p.loreBio?.startsWith('Born to '+r.name+' in Generation ')).length;
        if(children>profile.children){profile.children=children;add('family',r.name+' welcomed another child into your wider family.');}
      }
      // A company or regime may be changed by the galaxy, not by player proximity.
      const independent=!spouse(r)&&!(isParent(r)&&s.age<18);
      if(independent&&pressure.business<=-18&&roll(r.id,year,'relocation')<.28){
        const here=c.planets.find(p=>p.id===planetId);
        const candidates=c.planets.filter(p=>p.id!==planetId&&p.region===here?.region&&quote(p.id).business>=-3);
        const target=pick(candidates,r.id,year,'destination');
        if(target){person={...person,currentPlanetId:target.id,currentHomeworld:target.name};
          add('move',r.name+' relocated from '+label(c,planetId)+' to '+target.name+' in search of stability and work.');}
      }
      const nextController=quote(person.currentPlanetId).controller;
      if(nextController!==original.controller||!eraFaction(s,c,profile.factionId)){
        profile.controller=nextController;
        if(eraFaction(s,c,nextController)&&(profile.loyalty<70||profile.track==='civic'||profile.track==='care'||!eraFaction(s,c,profile.factionId))){
          if(profile.factionId!==nextController){
            const formerFaction=profile.factionId;
            profile.factionId=nextController;profile.loyalty=55;
            if(formerFaction===s.factionId&&nextController!==s.factionId&&person.affinity<75)person.affinity=clamp(person.affinity-4,0,100);
            else if(nextController===s.factionId&&formerFaction!==s.factionId)person.affinity=clamp(person.affinity+3,0,100);
            add('allegiance',r.name+' pledged support to '+factionLabel(c,nextController)+' after authority changed on '+person.currentHomeworld+'.');
          }
        }else profile.loyalty=clamp(profile.loyalty+4,0,100);
      }
      const incomeMarket=quote(person.currentPlanetId);
      profile.lastIncome=Math.max(0,Math.round(profile.income*(1+incomeMarket.pay/100)));
      profile.savings=clamp(profile.savings+Math.round(profile.lastIncome*.18-Math.max(0,incomeMarket.cost)*12),0,1_000_000);
    }else profile.lastIncome=0;
    const adverse=pressure.business<=-10||pressure.pay<=-8||pressure.cost>=10;
    const incident=adverse?(pressure.incident??'downturn/'+planetId):undefined;
    if(incident&&incident!==original.pressure){
      add('crisis',r.name+' is feeling '+(pressure.label??'the economic downturn')+' on '+label(c,planetId)+'. Work and household costs have changed.');
      if(!original.pressure&&!spouse(r)&&r.affinity>=20&&pressure.business<0&&!historyFor(s,r).estranged)person.affinity=clamp(person.affinity-2,0,100);
    }else if(!incident&&original.pressure&&r.affinity>=50) add('catchup',r.name+' reports calmer days on '+label(c,planetId)+'.');
    profile.pressure=incident;
    if(!news.length&&r.affinity>=65&&age>=6&&(profile.lastInvitationYear==null||year-profile.lastInvitationYear>=5)&&roll(r.id,year,'catch-up')<.08){
      add('catchup',r.name+' asked how you are doing and shared what matters to them: '+tracks[profile.track].ambition.toLowerCase()+'.');
    }
    if(news.length){
      profile.history=[...news.slice().reverse(),...profile.history].slice(0,8);
      const relevant=news.find(n=>n.kind==='move')??news.find(n=>n.kind==='family')??
        news.find(n=>n.kind==='career')??news.find(n=>n.kind==='allegiance')??
        news.find(n=>n.kind==='retirement')??news.at(-1)!;
      const crisisReady=relevant.kind!=='crisis'||(crisisInvitations<1&&(profile.lastCrisisInvitationYear==null||year-profile.lastCrisisInvitationYear>=5));
      // Optional mail arrives without spending AP or changing the player's goals.
      if(crisisReady&&!s.prison&&s.age>=6&&reachable(s,r)&&r.affinity>=35&&!profile.invitation&&
          (profile.lastInvitationYear==null||year-profile.lastInvitationYear>=2)){
        profile.invitation={id:'contact-'+r.id+'-'+year,owner:s.id,year,kind:relevant.kind,title:r.name+' · '+({career:'Career news',family:'Family news',move:'A new home',crisis:'A difficult year',allegiance:'Changing loyalties',catchup:'Checking in',retirement:'A new chapter'}[relevant.kind]),text:relevant.text};
        profile.lastInvitationYear=year;
        if(relevant.kind==='crisis'){profile.lastCrisisInvitationYear=year;crisisInvitations++;}
      }
    }
    return {...person,autonomousLife:profile};
  });
  return {...s,relationships,stats:morale?{...s.stats,morale:clamp(s.stats.morale+morale,0,100)}:s.stats,chronicle:entries.length?prependChronicle(entries,s.chronicle):s.chronicle};
}
export function contactInvitations(s:Life) {
  if(!s.alive||s.prison||s.age<6||s.sandboxRules?.challenge!=null)return [];
  return s.relationships.flatMap(person=>{
    const invitation=person.autonomousLife?.invitation;
    return invitation&&invitation.owner===s.id&&invitation.year<=s.currentYear&&s.currentYear-invitation.year<=2&&reachable(s,person)?[{person,invitation}]:[];
  }).sort((a,b)=>Number(b.invitation.kind==='crisis')-Number(a.invitation.kind==='crisis')||a.invitation.year-b.invitation.year||b.person.affinity-a.person.affinity);
}
export type ContactReply='support'|'listen'|'pass';
export function contactReplyLocked(s:Life):boolean {
  return !s.alive||!!s.prison||!!(s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.electionState?.pendingResolution||
    s.worldStory?.pendingArrival||s.pendingPromotionOffer||s.frontier?.pendingTransit||(s.fleetCommand?.activeBattle&&s.fleetCommand.activeBattle.phase<=3));
}
export function replyToContact(s:Life,id:string,reply:ContactReply):Life {
  if(!['support','listen','pass'].includes(reply)||contactReplyLocked(s))return s;
  const match=contactInvitations(s).find(x=>x.invitation.id===id);
  if(!match)return s;
  const {person,invitation}=match;
  const cost=reply==='support'?150:0;
  if(reply==='support'&&(s.age<18||s.credits<cost||invitation.kind!=='crisis'))return s;
  const text=reply==='support'? 'You sent '+person.name+' 150 credits for essentials.':reply==='listen'?'You listened to '+person.name+' and stayed in touch.':'You acknowledged '+person.name+'’s news without making a commitment.';
  const updated=remember(s,{...person,affinity:clamp(person.affinity+(reply==='support'?8:reply==='listen'?4:0),0,100),
    autonomousLife:{...person.autonomousLife!,invitation:undefined,savings:clamp(person.autonomousLife!.savings+cost,0,1_000_000)}},text);
  const entry:ChronicleEntry={id:makeUniqueChronicleId('contact-reply',s.currentYear,s.chronicle,s.age),year:s.currentYear,age:s.age,type:'life',title:invitation.title,body:text};
  return {...s,credits:s.credits-cost,relationships:s.relationships.map(r=>r.id===person.id?updated:r),chronicle:prependChronicle(entry,s.chronicle)};
}
/** Current year's pressure report: the same quotes power annual settlement and branch revenue. */
export function circlePressure(s:Life,c:GameCatalog){
  const location=planetEconomy(s,c,s.currentPlanetId);
  const contacts=s.relationships.filter(r=>r.alive!==false&&r.currentPlanetId===s.currentPlanetId);
  const affected=s.relationships.filter(r=>r.alive!==false&&r.autonomousLife?.pressure&&((r.currentPlanetId??s.currentPlanetId)===s.currentPlanetId));
  const branches=s.businessEmpire?.branches.filter(b=>b.planetId===s.currentPlanetId).length??0;
  return {location,contacts,affected,branches,planet:label(c,s.currentPlanetId),controller:factionLabel(c,location.controller)};
}

/** Validate current-version contact records on import; unread encounters belong to their recipient. */
export function readContactLife(raw:ContactLife|undefined,contactId:string,owner:string,year:number):ContactLife|undefined{
  if(!raw||raw.contactId!==contactId||!Object.hasOwn(tracks,raw.track)||!Number.isInteger(raw.lastYear)||raw.lastYear>year||
     ![-1,0,1,2,3,4].includes(raw.careerStep)||typeof raw.factionId!=='string'||typeof raw.controller!=='string')return;
  const n=(v:number,max:number)=>Number.isFinite(v)?clamp(Math.round(v),0,max):0;
  const i=raw.invitation;
  const kinds=['career','family','move','crisis','allegiance','catchup','retirement'];
  const invitation=i&&i.owner===owner&&typeof i.id==='string'&&Number.isInteger(i.year)&&i.year<=year&&year-i.year<=2&&
    kinds.includes(i.kind)&&typeof i.title==='string'&&typeof i.text==='string'?{...i,title:i.title.slice(0,150),text:i.text.slice(0,360)}:undefined;
  return {...raw,yearsInRole:n(raw.yearsInRole,150),income:n(raw.income,100000),lastIncome:n(raw.lastIncome,100000),
    savings:n(raw.savings,1000000),loyalty:n(raw.loyalty,100),children:n(raw.children,12),
    partner:typeof raw.partner==='string'?raw.partner.slice(0,70):undefined,
    pressure:typeof raw.pressure==='string'?raw.pressure.slice(0,180):undefined,
    lastInvitationYear:Number.isInteger(raw.lastInvitationYear)&&raw.lastInvitationYear!<=year?raw.lastInvitationYear:undefined,
    lastCrisisInvitationYear:Number.isInteger(raw.lastCrisisInvitationYear)&&raw.lastCrisisInvitationYear!<=year?raw.lastCrisisInvitationYear:undefined,
    invitation,history:Array.isArray(raw.history)?raw.history.filter(m=>m&&Number.isInteger(m.year)&&m.year<=year&&kinds.includes(m.kind)&&typeof m.text==='string').slice(0,8).map(m=>({...m,text:m.text.slice(0,360)})):[]};
}
