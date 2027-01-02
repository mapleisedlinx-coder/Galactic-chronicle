import { readChildInterest } from './people/formativeModel';
import { autonomyPolicy,interwovenRoute } from './people/interwovenModel';
import type { SpouseIncomeSettlement } from './everydayLife';
import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person, ChronicleEntry } from './types';
import { planetEconomy } from './regions';
import { historyFor, isParent, isPartner, remember } from './sharedLife';
import { prependChronicle } from './chronicle/entries';
import { makeUniqueChronicleId } from './chronicleIds';
import { identityFor, recordPersonInteraction, personalBoundaryFor } from './people/personality';
import { clampRange as clamp } from './limits';
import { lifeDecisionBusy } from './lifeAvailability';
import { activeServiceComrade } from './lifeSaga/service';
import { chooseAutonomousPosting, verifiedAutonomousPosting, type AutonomousPosting } from './people/autonomousPosting';
import { planetIdentity } from './planetIdentity';
import {getJobArchetype} from './careerCategories';
import { getEraAdjustedTravelCost } from './livingHistory';
import { regionalPassengerRestriction } from './simulation/travel';
import { assessWorldRegime } from './worldStoryEngine';
import {sovereignScenarioRecord} from './sovereignScenario/model';
import {readSovereignCouncil,councilMemberAt} from './sovereignCouncilModel';
import {activePredecessorDetention,readPredecessorDetention} from './dynasty/predecessorDetention';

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
export interface ContactInvitation { id:string; owner:string; contactId?:string; route?:string; year:number; kind:ContactMomentKind; title:string; text:string }
export const contactInvitationId=(contactId:string,year:number,route?:string)=>'contact-'+contactId+'-'+year+(route?'-'+encodeURIComponent(route.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,'\uFFFD')):'');
export interface ContactLife {
  contactId:string; track:ContactTrack; careerStep:number; yearsInRole:number;
  income:number; lastIncome:number; savings:number;
  householdSettlement?: SpouseIncomeSettlement & { retained:number; savingsBefore:number; savingsAfter:number };
  factionId:string; loyalty:number; controller:string;
  affiliationEvidence?:{kind:'voluntary';identityKey:string;factionId:string;year:number;planetId:string};
  posting?: AutonomousPosting;
  lastYear:number; partner?:string; partnerContactId?:string; externalPartner?:{id:string;age:number;sinceYear:number;lastYear:number}; lastPartnerChangeYear?:number; children:number;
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
const reachable=(s:Life,r:Person)=>r.alive!==false&&!r.detained&&!historyFor(s,r).estranged&&!personalBoundaryFor(s,r);
const label=(c:GameCatalog,id:string)=>c.planets.find(p=>p.id===id)?.name??id;
const factionLabel=(c:GameCatalog,id:string)=>c.factions.find(f=>f.id===id)?.name??'Independent';
export const contactAmbition=(r:Person)=>r.autonomousLife?tracks[r.autonomousLife.track]?.ambition??'Build a life of their own':'Still discovering their ambitions';
const ageOf=(s:Life,r:Person)=>r.age??(isParent(r)?s.age+25:r.isChild?0:s.age);
const eraFaction=(s:Life,c:GameCatalog,id:string)=>id==='independent_civilian'||c.factions.some(f=>f.id===id&&f.eras.includes(s.eraId));
/** Raw legacy affiliation can reflect an old controller-derived default. Keep
 * the historical report, but only an actual voluntary decision, verified job
 * or authentic service/council source counts as political membership today. */
export function documentedContactAffiliation(s:Life,c:GameCatalog,r:Person):string|undefined{
  const matches=s.relationships.filter(p=>p.id===r.id),actual=matches.length===1?matches[0]:undefined;
  if(!actual||identityFor(actual).key!==identityFor(r).key||s.relationships.filter(p=>identityFor(p).key===identityFor(actual).key).length!==1)return;
  r=actual;
  if(r.alive===false||r.detained||(r.age??0)<18)return;
  const profile=r.autonomousLife?.contactId===r.id?r.autonomousLife:undefined;
  const evidence=profile?.affiliationEvidence;
  if(evidence?.kind==='voluntary'&&evidence.identityKey===identityFor(r).key&&evidence.factionId===profile?.factionId&&Number.isSafeInteger(evidence.year)&&evidence.year<=s.currentYear&&
    evidence.factionId!=='independent_civilian'&&eraFaction(s,c,evidence.factionId)&&c.planets.some(p=>p.id===evidence.planetId))return evidence.factionId;
  const posting=verifiedAutonomousPosting(s,c,r);
  if(posting&&!posting.civilianInstitution&&['military_combat','pilot_navy'].includes(getJobArchetype(posting))&&posting.faction!=='independent_civilian'&&eraFaction(s,c,posting.faction))return posting.faction;
  const service=r.serviceIdentity;
  if(service&&['ready','wounded'].includes(service.status)&&service.tours>0&&service.factionId&&(!profile||profile.factionId===service.factionId)&&eraFaction(s,c,service.factionId)&&service.factionId!=='independent_civilian')return service.factionId;
  const council=sovereignScenarioRecord(s);
  const councilEpisode=readSovereignCouncil(s)?.episodes.find(e=>e.office.source==='scenario'&&e.office.jobId===council?.jobId);
  const actualAuthored=councilEpisode?(['advisor','comptroller'] as const).some(role=>{const m=councilMemberAt(councilEpisode,role);return m?.source==='authored'&&m.id===r.id&&m.identityKey===identityFor(r).key;}):s.sovereignCouncil===undefined&&!!council?.councilIds.some((id,i)=>id===r.id&&r.role===(i===0?'Council advisor':'Treasury comptroller'));
  if(council&&council.endedYear===undefined&&actualAuthored&&r.currentPlanetId===council.siteId&&profile?.factionId===council.factionId&&eraFaction(s,c,council.factionId))return council.factionId;
}
const nonHuman=(r:Person)=>r.speciesId==='droid'||r.species?.toLowerCase()==='droid';
function readOrCreate(s:Life,r:Person,c:GameCatalog,planetId:string,age:number):ContactLife {
  const previous=r.autonomousLife;
  if(previous&&previous.contactId===r.id&&tracks[previous.track]&&Array.isArray(previous.history)) return previous;
  const occupation=(r.occupation??'').toLowerCase();
  const inferred=/clinic|medic|doctor|care/.test(occupation)?'care':/engineer|repair|tech|droid/.test(occupation)?'technical':/council|senate|politic|administrator/.test(occupation)?'civic':/naval|military|trooper|security|officer/.test(occupation)?'service':/artist|studio|holo|film/.test(occupation)?'creative':/cargo|trade|freight|merchant/.test(occupation)?'trade':undefined;
  const identity=identityFor(r);
  const goalTrack:Partial<Record<typeof identity.goal,ContactTrack>>={mastery:'technical',stability:'trade',service:'care',discovery:'service',independence:'trade',creativity:'creative'};
  const schoolTrack:Partial<Record<NonNullable<Person['lifePathFocus']>,ContactTrack>>={discovery:'service',science:'technical',craft:'trade',service:'civic'};
  // A contact's original career reflects local opportunities, not the player's
  // profession. Named school choices and established occupations take precedence.
  const world=c.planets.find(p=>p.id===planetId);
  const local=world?planetIdentity(world):undefined;
  const sector=local?.industry.toLowerCase()??'';
  const localTracks:ContactTrack[]=/medical|medicine|biotech|health|medicinal|healing/.test(sector)?['care','technical']:
    /ship|fabricat|repair|engineer|technolog|mineral|industrial|metal/.test(sector)?['technical','trade']:
    /agricult|farm|crop|cultivat|water extraction/.test(sector)?['trade','technical']:
    /art|creative|heritage|preservation|culture/.test(sector)?['creative','civic']:
    /administrat|civic|diplomat|public service/.test(sector)?['civic','technical']:
    /shipping|commerce|port|freight|trade|market/.test(sector)?['trade','service']:trackKeys;
  const ownFocus=readChildInterest(r.ownYouthInterest,r,s.currentYear)?.focus??r.lifePathFocus;
  const track:ContactTrack=r.serviceIdentity?'service':inferred??(ownFocus&&roll(r.id,0,'school-direction')<.8?schoolTrack[ownFocus]:undefined)??(roll(r.id,0,'career-goal')<.65?goalTrack[identity.goal]:undefined)??pick(localTracks,r.id,0,'ambition')??'trade';
  const step=age<16?0:age<18?0:r.occupation?Math.min(4,1+Math.floor(Math.max(0,age-20)/13)):1;
  const controller=planetEconomy(s,c,planetId).controller;
  const income=age<18?0:spouse(r)&&s.spouseCareer&&(s.spouseCareer.spouseId===r.id||s.spouseCareer.spouseId===undefined&&s.spouseCareer.spouseName===r.name&&s.relationships.filter(p=>p.name===r.name).length===1)?s.spouseCareer.annualIncome:Math.round(tracks[track].salary*(1+Math.max(0,step-1)*.55));
  return {contactId:r.id,track,careerStep:step,yearsInRole:0,income,lastIncome:income,savings:readPredecessorDetention(r,s)?0:Math.max(0,Math.round(income*(age>30?1.5:.2))),
    factionId:r.serviceIdentity?(r.serviceIdentity.factionId&&eraFaction(s,c,r.serviceIdentity.factionId)&&!['deserted','defected'].includes(r.serviceIdentity.status)?r.serviceIdentity.factionId:'independent_civilian'):'independent_civilian',controller,loyalty:50+Math.floor(roll(r.id,0,'loyalty')*36),
    lastYear:s.currentYear-1,children:0,history:[]};
}

/** The actual relationship is the source of identity; the separate scripted blockade
 * cast continues to run its own authored story. No player RNG draws are consumed here. */
export function tickContactLives(before:Life,s:Life,c:GameCatalog,householdPayment?:SpouseIncomeSettlement):Life {
  if(!s.alive||s.id!==before.id||interwovenRoute(s)!==interwovenRoute(before)||s.currentYear!==before.currentYear+1||s.age!==before.age+1||s.sandboxRules?.challenge!=null)return s;
  const quotes=new Map<string,ReturnType<typeof planetEconomy>>();
  const quote=(id:string)=>{let q=quotes.get(id);if(!q){q=planetEconomy(s,c,id);quotes.set(id,q);}return q;};
  const entries:ChronicleEntry[]=[];
  const previousPeople=new Map(before.relationships.map(r=>[r.id,r]));
  const planetIds=new Set(c.planets.map(p=>p.id));
  let morale=0;
  let crisisInvitations=0;
  const policy=autonomyPolicy(s);
  const ids=new Map<string,number>(),keys=new Map<string,number>();
  for(const r of s.relationships){const k=identityFor(r).key;ids.set(r.id,(ids.get(r.id)??0)+1);keys.set(k,(keys.get(k)??0)+1);}
  const relationships=s.relationships.map(r=>{
    const age=ageOf(s,r);
    if(r.alive===false||age<0||activePredecessorDetention(r,s)||ids.get(r.id)!==1||keys.get(identityFor(r).key)!==1)return r;
    const identity=identityFor(r);const droid=nonHuman(r);
    // An absent/invalid current location is not evidence they followed the player.
    const planetId=r.currentPlanetId?planetIds.has(r.currentPlanetId)?r.currentPlanetId:undefined:c.planets.find(p=>p.name===r.currentHomeworld)?.id;
    if(!planetId)return r;
    const pressure=quote(planetId);
    const original=readOrCreate(s,r,c,planetId,age);
    if(original.lastYear>=s.currentYear)return r;
    const year=s.currentYear;
    let profile:ContactLife={...original,lastYear:year,controller:pressure.controller,yearsInRole:original.yearsInRole+(age>=18&&!r.detained?1:0),
      invitation:original.invitation?.owner===s.id&&(original.invitation.route===undefined||original.invitation.route===interwovenRoute(s))&&year-original.invitation.year<=2?original.invitation:undefined};
    let person={...r,personality:identity,age, currentPlanetId:planetId,currentHomeworld:label(c,planetId)};
    const ownYouth=readChildInterest(r.ownYouthInterest,r,s.currentYear);
    if(r.isChild&&age<18&&profile.careerStep<=0&&ownYouth){
      const preference:Record<typeof ownYouth.focus,ContactTrack>={science:'technical',service:'civic',craft:'trade',discovery:'service'};
      profile.track=preference[ownYouth.focus];
    }
    const news:ContactMoment[]=[];
    const add=(kind:ContactMomentKind,text:string)=>news.push({year,kind,text});
    const eligible=age>=18&&!r.detained;
    const independent=!spouse(r)&&!(isParent(r)&&s.age<18);
    const activeService=activeServiceComrade(s,c,r);
    const originalServiceFaction=r.serviceIdentity?.factionId;
    // Roster membership is authoritative; never invent a government affiliation
    // for someone still in uniform. On release the person's actual affiliation
    // persists and can change only through their own future political events.
    if(r.serviceIdentity){
      profile.track='service';
      if(activeService){
        if(originalServiceFaction&&eraFaction(s,c,originalServiceFaction))profile.factionId=originalServiceFaction;
        if(profile.posting){
          const slot=s.militaryCombat?.squadmates?.find(m=>m.id===r.serviceIdentity!.slot&&(m.replacementNumber??0)===r.serviceIdentity!.replacement);
          if(slot)person.occupation=slot.role;
        }
        profile.posting=undefined;
      }else if(['deserted','defected'].includes(r.serviceIdentity.status)&&profile.factionId===originalServiceFaction){
        profile.factionId='independent_civilian';profile.posting=undefined;profile.affiliationEvidence=undefined;
      }
    }
    const lifespan=c.eras.find(e=>e.id===s.eraId)?.speciesPool.find(sp=>sp.id===(r.speciesId??s.speciesId))?.lifespanMax??88;
    if(!droid&&!isParent(r)&&age>=lifespan+8){
      person={...person,alive:false,deceasedYear:year,causeOfDeath:'Passed peacefully of old age'};
      profile={...profile,invitation:undefined,lastIncome:0};
      if(kin(r)||r.affinity>=60){
        const text=r.name+' passed away peacefully at age '+age+'. Their memories remain in your circle.';
        entries.push({id:makeUniqueChronicleId('contact-death-'+r.id,year,[...entries,...s.chronicle],s.age),year,age:s.age,type:'life',title:'Remembering '+r.name,body:text});
        morale-=3;
      }
      return {...person,autonomousLife:profile};
    }
    if(spouse(r)&&profile.partner){profile.partner=undefined;profile.partnerContactId=undefined;profile.externalPartner=undefined;add('family',r.name+' is now building a life with you.');}
    if(age<16)profile={...profile,careerStep:0,income:0,lastIncome:0};
    else if(age<18){
      // Training, never full adult jobs or independent families.
      if(!r.occupation){person.occupation=tracks[profile.track].careers[0];}
      profile={...profile,careerStep:0,income:0,lastIncome:0};
    }else if(eligible){
      if(activeService){
        // Continue actual assignment and rank; no fabricated autonomous promotion, discharge,
        // or mandatory retirement while the actual roster says they are serving.
        if(profile.careerStep<=0)profile.careerStep=1;
      }else if(!droid&&age>=Math.max(60,Math.round(lifespan*.77))&&profile.careerStep!==-1){
        profile={...profile,careerStep:-1,yearsInRole:0,income:Math.round(profile.income*.4),posting:undefined};
        person.occupation='Retired · '+(person.occupation??tracks[profile.track].careers[1]);
        add('retirement',r.name+' retired after years of work. '+contactAmbition({...r,autonomousLife:profile})+' still matters to them.');
      }else if(profile.careerStep>=0){
        const oldPerson=previousPeople.get(r.id);
        if(profile.track==='service'&&(profile.posting||profile.factionId!=='independent_civilian')){
          // A real active-era posting is advanced after territorial changes below; no generic rank is issued while awaiting a lawful assignment.
        }else if(!person.occupation||profile.careerStep===0){
          profile={...profile,careerStep:1,yearsInRole:0,income:tracks[profile.track].salary};
          person.occupation=tracks[profile.track].careers[1];
          add('career',r.name+' began work as '+person.occupation+'.');
        }else if(oldPerson?.occupation!==person.occupation&&oldPerson?.occupation){
          // Existing relationship story/job changes are authoritative.
          profile.yearsInRole=0;
          add('career',r.name+' is now working as '+person.occupation+'.');
        }else if(independent&&!r.serviceIdentity&&profile.track!=='service'&&profile.careerStep>0&&profile.yearsInRole>=4&&person.occupation===tracks[profile.track].careers[profile.careerStep]&&roll(r.id,year,'career-redirection')<.055){
          const goals:Partial<Record<typeof identity.goal,ContactTrack>>={mastery:'technical',stability:'trade',service:'care',discovery:'creative',creativity:'creative',independence:'trade',belonging:'civic'};
          const nextTrack=goals[identity.goal];
          if(nextTrack&&nextTrack!==profile.track){
            const previous=person.occupation;
            profile={...profile,track:nextTrack,careerStep:1,yearsInRole:0,income:tracks[nextTrack].salary};
            person.occupation=tracks[nextTrack].careers[1];
            add('career',r.name+' left '+previous+' to begin again as '+person.occupation+', pursuing their own ambition.');
          }
        }else if(profile.careerStep<4&&profile.yearsInRole>=3&&pressure.pay>=-15&&roll(r.id,year,'promotion')<.15+identity.traits.ambition*.0018){
          if((identity.values.includes('family')||identity.values.includes('security')||identity.traits.ambition<45)&&roll(r.id,year,'career-decline')<.24){
            add('career',r.name+' chose to remain in their current work rather than pursue advancement this year.');
          }else{
          profile={...profile,careerStep:profile.careerStep+1,yearsInRole:0,income:Math.round(tracks[profile.track].salary*(1+profile.careerStep*.55))};
          person.occupation=tracks[profile.track].careers[profile.careerStep];
          add('career',r.name+' earned a new position as '+person.occupation+'.');
          }
        }
      }
      // A partner beyond the player’s circle is still a persistent person in
      // the household, with an age and history; do not invent a new name yearly.
      if(profile.partner&&!profile.partnerContactId&&!droid&&!spouse(r)){
        const ext=profile.externalPartner??{id:'external/'+identity.key+'/'+year,age:Math.max(18,age-2),sinceYear:year,lastYear:year};
        const partnerAge=ext.age+Math.max(0,year-ext.lastYear);
        profile.externalPartner={...ext,age:partnerAge,lastYear:year};
        if(partnerAge>=lifespan+8){
          add('family',r.name+' is grieving the loss of '+profile.partner+'. Their family memories remain.');
          profile.partner=undefined;profile.externalPartner=undefined;profile.lastPartnerChangeYear=year;
        }else if(!r.married&&ext.sinceYear<year-3&&pressure.business<=-18&&identity.traits.loyalty<48&&roll(r.id,year,'separation')<.10){
          add('family',r.name+' and '+profile.partner+' decided to part ways. Their earlier life remains part of their history.');
          profile.partner=undefined;profile.externalPartner=undefined;profile.lastPartnerChangeYear=year;
        }
      }
      // A child's marriage is already represented in the family engine. Other
      // contacts have their own partners, never automatically marrying the player.
      if(!droid&&!spouse(r)&&!isParent(r)&&!profile.partnerContactId&&age>=22&&age<=55){
        if(!profile.partner&&r.isChild&&r.married){
          profile.partner=r.loreBio?.match(/Married ([^·.]+)/)?.[1]??'Their partner';
          add('family',r.name+' is building a family with '+profile.partner+'.');
        }else if(!profile.partner&&!r.isChild&&!r.married&&(profile.lastPartnerChangeYear==null||year-profile.lastPartnerChangeYear>=2)&&roll(r.id,year,'partner')<.06+identity.traits.sociability*.001){
          profile.partner=pick(partnerNames,r.id,year,'name')??'A partner';
          profile.lastPartnerChangeYear=year;profile.externalPartner={id:'external/'+identity.key+'/'+year,age:Math.max(18,age+Math.round(roll(r.id,year,'partner-age')*8)-4),sinceYear:year,lastYear:year};
          add('family',r.name+' introduced news of their partner '+profile.partner+'.');
        }else if(profile.partner&&!r.isChild&&profile.children<3&&age<=45&&roll(r.id,year,'family')<(identity.values.includes('family')?.17:.09)){
          profile.children++;
          add('family',r.name+' welcomed a child into their family ('+profile.children+' '+(profile.children===1?'child':'children')+').');
        }
      }
      if(r.isChild){
        const uniqueName=s.relationships.filter(p=>p.name===r.name).length===1;
        const children=s.relationships.filter(p=>p.role==='Grandchild'&&(p.coParentId===r.id||uniqueName&&p.loreBio?.startsWith('Born to '+r.name+' in Generation '))).length;
        if(children>profile.children){profile.children=children;add('family',r.name+' welcomed another child into your wider family.');}
      }
      // A company or regime may be changed by the galaxy, not by player proximity.
      if(independent&&!activeService&&pressure.business<=-18&&roll(r.id,year,'relocation')<(.18+identity.traits.caution*.002)*(policy==='minimal'?.5:policy==='gentle'?.75:1)){
        const here=c.planets.find(p=>p.id===planetId);
        // Commercial passage is paid from the NPC's actual savings, not the
        // player’s ships, permits, credits or AP. No unverified deep-space flight.
        const candidates=c.planets.filter(p=>p.id!==planetId&&p.region===here?.region&&!p.region.toLowerCase().includes('unknown')&&quote(p.id).business>=-3);
        const target=pick(candidates,r.id,year,'destination');
        if(target){
          // Quote the NPC's own known affiliation, without borrowing player-specific standing.
          const traveller={...s,currentPlanetId:planetId,factionId:profile.factionId,factionRep:{},galactic_heat:0,worldStory:undefined};
          const regime=assessWorldRegime(traveller,target.id,c);
          const restriction=regionalPassengerRestriction(traveller,target.id);
          const fare=Math.max(25,Math.round(getEraAdjustedTravelCost(650,s.eraId)*(1+regime.travelFareModifierPct/100)*(1+(restriction?.surchargePct??0)/100)));
          if(profile.savings>=fare){
            profile.savings-=fare;
            person={...person,currentPlanetId:target.id,currentHomeworld:target.name};
            add('move',r.name+' relocated from '+label(c,planetId)+' to '+target.name+' in search of stability and work, paying '+fare+' cr from their own savings.');
          }else if(!profile.history.some(h=>h.kind==='catchup'&&h.year>=year-2&&h.text.includes('could not afford passage'))){
            add('catchup',r.name+' considered relocating but could not afford passage; they remain on '+label(c,planetId)+'.');
          }
        }
      }
      const nextController=quote(person.currentPlanetId).controller;
      // Authority over a location is not the resident's membership. A valid
      // recorded allegiance remains their own; no affinity follows from borders.
      profile.controller=nextController;
      if(!activeService){
        if(!eraFaction(s,c,profile.factionId)){
          const formerFaction=profile.factionId;
          profile.factionId='independent_civilian';profile.affiliationEvidence=undefined;
          add('allegiance',r.name+' no longer has an active affiliation with '+factionLabel(c,formerFaction)+'. They have not pledged to the new authority.');
        }
        const willing=identity.values.includes('duty')||identity.goal==='service'||profile.track==='service';
        const recorded=willing?documentedContactAffiliation(s,c,r):undefined;
        const freeToChange=profile.factionId==='independent_civilian'||!recorded||nextController!==original.controller&&profile.loyalty<55&&identity.traits.loyalty<65;
        const formerService=r.serviceIdentity;
        // This is an independent annual choice, not a side effect of arrival;
        // an unlocated or newly encountered civilian begins without affiliation.
        if(r.autonomousLife?.contactId===r.id&&person.currentPlanetId===planetId&&willing&&freeToChange&&nextController!==recorded&&nextController!=='independent_civilian'&&eraFaction(s,c,nextController)&&
          !(formerService&&['deserted','defected'].includes(formerService.status)&&formerService.factionId===nextController)&&
          roll(r.id,year,'voluntary-allegiance')<.18+identity.traits.ambition*.002){
          profile.factionId=nextController;profile.loyalty=55;
          profile.affiliationEvidence={kind:'voluntary',identityKey:identity.key,factionId:nextController,year,planetId:person.currentPlanetId};
          add('allegiance',r.name+' voluntarily chose to join '+factionLabel(c,nextController)+' while living on '+person.currentHomeworld+'. Their choice was not made for them.');
        }
      }
      if(profile.track==='service'&&profile.careerStep>=0&&!activeService){
        const posting=chooseAutonomousPosting(s,c,{...person,autonomousLife:profile},profile.factionId,profile.posting);
        if(posting){profile.posting=posting.posting;profile.careerStep=posting.posting.training?0:Math.min(4,posting.job.rankTier);profile.income=posting.posting.training?600:clamp(posting.job.salary,0,100000);person.occupation=posting.posting.training?'Training · '+posting.posting.training:posting.job.title;
          if(posting.declined)add('career',r.name+' declined advancement toward '+posting.declined+' and remains in '+posting.job.title+'.');
          else if(posting.changed)add('career',posting.posting.training?r.name+' began '+posting.posting.training+' in preparation for their own career.':r.name+' earned '+posting.job.title+' in '+factionLabel(c,profile.factionId)+' while based on '+person.currentHomeworld+'. Their service record and allegiance now reflect their own career.');
        }else if(profile.posting||profile.factionId!=='independent_civilian'){
          if(profile.posting)add('career',r.name+' left their former posting when it was no longer available.');
          profile.posting=undefined;profile.careerStep=0;profile.income=0;person.occupation='Seeking available work';
        }
      }
      const incomeMarket=quote(person.currentPlanetId);
      const openingPayment=householdPayment?.owner===s.id&&householdPayment.contactId===r.id&&householdPayment.year===year?householdPayment:undefined;
      profile.lastIncome=openingPayment?.gross??Math.max(0,Math.round(profile.income*(1+incomeMarket.pay/100)));
      const retained=profile.lastIncome-(openingPayment?.transferred??0);
      const savingsBefore=profile.savings;
      // Savings cannot be created from wages already transferred into the household.
      profile.savings=clamp(profile.savings+Math.round(retained*.18-Math.max(0,incomeMarket.cost)*12),0,1_000_000);
      if(openingPayment)profile.householdSettlement={...openingPayment,retained,savingsBefore,savingsAfter:profile.savings};
    }else {profile.lastIncome=0;profile.invitation=undefined;}
    const localPressure=quote(person.currentPlanetId);
    const adverse=localPressure.business<=-10||localPressure.pay<=-8||localPressure.cost>=10;
    const incident=adverse?(localPressure.incident??'downturn/'+person.currentPlanetId):undefined;
    if(incident&&incident!==original.pressure){
      add('crisis',r.name+' is feeling '+(localPressure.label??'the economic downturn')+' on '+label(c,person.currentPlanetId)+'. Work and household costs have changed.');
      if(!original.pressure&&!spouse(r)&&r.affinity>=20&&localPressure.business<0&&!historyFor(s,r).estranged)person.affinity=clamp(person.affinity-2,0,100);
    }else if(!incident&&original.pressure&&r.affinity>=50) add('catchup',r.name+' reports calmer days on '+label(c,person.currentPlanetId)+'.');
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
      if(policy!=='minimal'&&(policy==='standard'||relevant.kind==='crisis'||roll(r.id,year,'gentle-notice')<.35)&&crisisReady&&!s.prison&&s.age>=6&&reachable(s,r)&&r.affinity>=35&&!profile.invitation&&
          (profile.lastInvitationYear==null||year-profile.lastInvitationYear>=2)){
        profile.invitation={id:contactInvitationId(r.id,year,interwovenRoute(s)),owner:s.id,contactId:r.id,route:interwovenRoute(s),year,kind:relevant.kind,title:r.name+' · '+({career:'Career news',family:'Family news',move:'A new home',crisis:'A difficult year',allegiance:'Changing loyalties',catchup:'Checking in',retirement:'A new chapter'}[relevant.kind]),text:relevant.text};
        profile.lastInvitationYear=year;
        if(relevant.kind==='crisis'){profile.lastCrisisInvitationYear=year;crisisInvitations++;}
      }
    }
    return {...person,autonomousLife:profile};
  });
  return {...s,relationships,stats:morale?{...s.stats,morale:clamp(s.stats.morale+morale,0,100)}:s.stats,chronicle:entries.length?prependChronicle(entries,s.chronicle):s.chronicle};
}
export function contactInvitations(s:Life) {
  if(contactReplyLocked(s)||s.age<6||s.sandboxRules?.challenge!=null)return [];
  const idCount=new Map<string,number>(),identityCount=new Map<string,number>(),invitationCount=new Map<string,number>();
  for(const r of s.relationships){
    idCount.set(r.id,(idCount.get(r.id)??0)+1);
    const key=identityFor(r).key;identityCount.set(key,(identityCount.get(key)??0)+1);
    const i=r.autonomousLife?.invitation;
    if(i?.owner===s.id&&typeof i.id==='string')invitationCount.set(i.id,(invitationCount.get(i.id)??0)+1);
  }
  return s.relationships.flatMap(person=>{
    const invitation=person.autonomousLife?.invitation;
    return invitation&&typeof invitation.id==='string'&&!!invitation.id&&Number.isSafeInteger(invitation.year)&&person.autonomousLife?.contactId===person.id&&invitation.owner===s.id&&(invitation.route===undefined||invitation.route===interwovenRoute(s))&&(invitation.contactId===undefined||invitation.contactId===person.id&&invitation.id===contactInvitationId(person.id,invitation.year,invitation.route))&&idCount.get(person.id)===1&&identityCount.get(identityFor(person).key)===1&&invitationCount.get(invitation.id)===1&&invitation.year<=s.currentYear&&s.currentYear-invitation.year<=2&&reachable(s,person)?[{person,invitation}]:[];
  }).sort((a,b)=>Number(b.invitation.kind==='crisis')-Number(a.invitation.kind==='crisis')||a.invitation.year-b.invitation.year||b.person.affinity-a.person.affinity);
}
export type ContactReply='support'|'listen'|'pass';
export function contactReplyLocked(s:Life):boolean {
  return lifeDecisionBusy(s)||!!s.pendingProceduralEvent;
}
/** One checked offer powers mail, agenda and settlement. A transfer can only
 * charge the household if the actual recipient can receive the full amount. */
export function contactReplyOffer(s:Life,id:string,reply:ContactReply){
  if(!['support','listen','pass'].includes(reply))return;
  const match=contactInvitations(s).find(x=>x.invitation.id===id);if(!match)return;
  const cost=reply==='support'?150:0, savings=match.person.autonomousLife!.savings;
  const lock=reply!=='support'?undefined:s.age<18||match.invitation.kind!=='crisis'?'Only adults can send help in response to a crisis.':
    !Number.isFinite(s.credits)||s.credits<cost?'Need 150 cr':
    !Number.isFinite(savings)||savings<0||savings>1_000_000-cost?'The recipient cannot receive the full transfer. You can still listen or acknowledge their news.':undefined;
  return {...match,cost,lock};
}
export function replyToContact(s:Life,id:string,reply:ContactReply):Life {
  const match=contactReplyOffer(s,id,reply);
  if(!match||match.lock)return s;
  const {person,invitation,cost}=match;
  const text=reply==='support'? 'You sent '+person.name+' 150 credits for essentials.':reply==='listen'?'You listened to '+person.name+' and stayed in touch.':'You acknowledged '+person.name+'’s news without making a commitment.';
  const updated=remember(s,recordPersonInteraction(s,{...person,affinity:clamp(person.affinity+(reply==='support'?8:reply==='listen'?4:0),0,100),
    autonomousLife:{...person.autonomousLife!,invitation:undefined,savings:cost?person.autonomousLife!.savings+cost:person.autonomousLife!.savings}},reply==='support'?'support':reply==='listen'?'listen':'pass',text),text);
  const entry:ChronicleEntry={id:makeUniqueChronicleId('contact-reply',s.currentYear,s.chronicle,s.age),year:s.currentYear,age:s.age,type:'life',title:invitation.title,body:text};
  return {...s,credits:s.credits-cost,relationships:s.relationships.map(r=>r.id===person.id?updated:r),chronicle:prependChronicle(entry,s.chronicle)};
}
/** Current year's pressure report: the same quotes power annual settlement and branch revenue. */
export function circlePressure(s:Life,c:GameCatalog){
  const location=planetEconomy(s,c,s.currentPlanetId);
  const contacts=s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.currentPlanetId===s.currentPlanetId);
  const affected=s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.autonomousLife?.pressure&&r.currentPlanetId===s.currentPlanetId);
  const branches=s.businessEmpire?.branches.filter(b=>b.planetId===s.currentPlanetId).length??0;
  return {location,contacts,affected,branches,planet:label(c,s.currentPlanetId),controller:factionLabel(c,location.controller)};
}

/** Validate current-version contact records on import; unread encounters belong to their recipient. */
export function readContactLife(raw:ContactLife|undefined,contactId:string,owner:string,year:number):ContactLife|undefined{
  if(!raw||raw.contactId!==contactId||!Object.hasOwn(tracks,raw.track)||!Number.isInteger(raw.lastYear)||raw.lastYear>year||
     ![-1,0,1,2,3,4].includes(raw.careerStep)||typeof raw.factionId!=='string'||typeof raw.controller!=='string')return;
  const n=(v:number,max:number)=>Number.isFinite(v)?clamp(Math.round(v),0,max):0;
  const i=raw.invitation;
  const h=raw.householdSettlement;
  const householdSettlement=h&&h.owner===owner&&h.contactId===contactId&&Number.isSafeInteger(h.year)&&h.year<=year&&
    [h.gross,h.transferred,h.retained,h.savingsBefore,h.savingsAfter].every(v=>Number.isSafeInteger(v)&&v>=0)&&
    h.gross<=200000&&h.transferred+h.retained===h.gross&&h.savingsBefore<=1000000&&h.savingsAfter<=1000000&&
    h.savingsAfter<=h.savingsBefore+Math.round(h.retained*.18)?h:undefined;
  const a=raw.affiliationEvidence;
  const affiliationEvidence=a&&a.kind==='voluntary'&&typeof a.identityKey==='string'&&a.identityKey.length>0&&a.identityKey.length<=220&&typeof a.factionId==='string'&&a.factionId===raw.factionId&&a.factionId!=='independent_civilian'&&typeof a.planetId==='string'&&a.planetId.length>0&&a.planetId.length<=150&&Number.isSafeInteger(a.year)&&a.year<=year?{kind:a.kind,identityKey:a.identityKey,factionId:a.factionId,year:a.year,planetId:a.planetId}:undefined;
  const kinds=['career','family','move','crisis','allegiance','catchup','retirement'];
  const invitation=i&&i.owner===owner&&(i.route===undefined||typeof i.route==='string'&&i.route.length<=512)&&(i.contactId===undefined||i.contactId===contactId&&i.id===contactInvitationId(contactId,i.year,i.route))&&typeof i.id==='string'&&Number.isInteger(i.year)&&i.year<=year&&year-i.year<=2&&
    kinds.includes(i.kind)&&typeof i.title==='string'&&typeof i.text==='string'?{...i,title:i.title.slice(0,150),text:i.text.slice(0,360)}:undefined;
  return {...raw,householdSettlement,affiliationEvidence,posting:raw.posting&&typeof raw.posting.id==='string'&&typeof raw.posting.faction==='string'&&Number.isFinite(raw.posting.years)?{id:raw.posting.id.slice(0,180),faction:raw.posting.faction.slice(0,100),years:n(raw.posting.years,150),education:Array.isArray(raw.posting.education)?raw.posting.education.filter(x=>typeof x==='string').slice(0,12).map(x=>x.slice(0,150)):[],training:typeof raw.posting.training==='string'?raw.posting.training.slice(0,150):undefined}:undefined,yearsInRole:n(raw.yearsInRole,150),income:n(raw.income,100000),lastIncome:n(raw.lastIncome,100000),
    savings:n(raw.savings,1000000),loyalty:n(raw.loyalty,100),children:n(raw.children,12),
    partner:typeof raw.partner==='string'?raw.partner.slice(0,70):undefined,
    partnerContactId:typeof raw.partnerContactId==='string'?raw.partnerContactId.slice(0,220):undefined,
    externalPartner:raw.externalPartner&&typeof raw.externalPartner.id==='string'&&Number.isInteger(raw.externalPartner.sinceYear)&&raw.externalPartner.sinceYear<=year&&Number.isInteger(raw.externalPartner.lastYear)&&raw.externalPartner.lastYear<=year&&Number.isFinite(raw.externalPartner.age)&&raw.externalPartner.age>=18?{...raw.externalPartner,age:n(raw.externalPartner.age,150)}:undefined,
    lastPartnerChangeYear:Number.isInteger(raw.lastPartnerChangeYear)&&raw.lastPartnerChangeYear!<=year?raw.lastPartnerChangeYear:undefined,
    pressure:typeof raw.pressure==='string'?raw.pressure.slice(0,180):undefined,
    lastInvitationYear:Number.isInteger(raw.lastInvitationYear)&&raw.lastInvitationYear!<=year?raw.lastInvitationYear:undefined,
    lastCrisisInvitationYear:Number.isInteger(raw.lastCrisisInvitationYear)&&raw.lastCrisisInvitationYear!<=year?raw.lastCrisisInvitationYear:undefined,
    invitation,history:Array.isArray(raw.history)?raw.history.filter(m=>m&&Number.isInteger(m.year)&&m.year<=year&&kinds.includes(m.kind)&&typeof m.text==='string').slice(0,8).map(m=>({...m,text:m.text.slice(0,360)})):[]};
}
