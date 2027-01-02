import eraProloguesData from '../data/era_prologues.json';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { clamp, formatGalacticYear } from './enginePrimitives';
import { lifeDecisionBusy } from './lifeAvailability';
import { applyScaledStatMods } from './statGrowth';
import { creditPrecision } from './annualReceipt';
import {namedWorldIdentity} from './planetIdentityLore';
import type {
  CharacterState,
  EraPrologueCareerLens,
  EraPrologueDecisionRecord,
  GameCatalog,
  NpcMemoryKind,
} from './types';

export interface EraPrologueChoiceDef {
  id: string;
  label: string;
  careerLabels?: Partial<Record<EraPrologueCareerLens, string>>;
  detail: string;
  costCredits?: number;
  immediate: {
    credits?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    factionRep?: number;
    promotionMerit?: number;
    heat?: number;
    forceAlignment?: number;
  };
  carryover: {
    headline: string;
    body: string;
    credits: number;
    morale: number;
    factionRep: number;
    promotionMerit: number;
    heat: number;
    npcMemory?: {
      npcId: string;
      npcName: string;
      role: string;
      kind: NpcMemoryKind;
      summary: string;
    };
  };
}

export interface EraPrologueDef {
  id: string;
  year: number;
  windowYears: number[];
  eraIds: string[];
  nextEraLabel: string;
  title: string;
  kicker: string;
  summary: string;
  careerBriefings: Record<EraPrologueCareerLens, string>;
  choices: EraPrologueChoiceDef[];
}

export type EraPrologueQuote=EraPrologueChoiceDef&{
 displayLabel:string;canAfford:boolean;actionCost:number;openingCredits:number;closingCredits:number;
 deadlineYear:number;carryoverYear?:number;lock?:string;ticket:string;
};
export interface ActiveEraPrologueView {
  prologue: EraPrologueDef;
  careerLens: EraPrologueCareerLens;
  careerLensLabel: string;
  tailoredBriefing: string;
  choices:EraPrologueQuote[];
}
type PersonalPrologueSource={owner:string;route:string;earnedRoute:string;eraId:string;planetId:string;year:number;entryId:string;cost:number;ap:number;openingCredits:number;closingCredits:number;disposition:'acted'|'declined';settledYear?:number;settledMorale?:number};
type PersonalPrologueRecord=EraPrologueDecisionRecord&{personalSource?:PersonalPrologueSource};
const route=(s:CharacterState)=>s.timeline?.id??s.id;
const localOptions:Record<string,readonly [string,string,{morale?:number;intellect?:number;charisma?:number}]>={
 shelter_and_smuggle:['Set aside household supplies','Use your own modest means to set aside supplies for people affected by the historical disruption. No transport, refugee or government command is assumed.',{morale:3}],
 preserve_archives:['Keep a personal record','Read available public reports and preserve your own notes. This is not custody of official archives.',{intellect:2}],
 comply_for_order:['Review safety notices','Pay attention to public safety notices and keep your household plans cautious. No allegiance or official clearance is granted.',{morale:-1}],
 liberate_prison_barges:['Set aside civilian relief supplies','Reserve a personal contribution toward community relief; you do not command a rescue operation.',{morale:3}],
 secure_sector_transition:['Review the announcements','Read public information about the change of government, without negotiating a treaty or receiving an office.',{intellect:2}],
 claim_imperial_remnant_assets:['Record the economic uncertainty','Note the uncertain property and employment conditions in your personal record. No title to assets or cash is created.',{intellect:1}],
 fund_rim_evacuation:['Set aside relief supplies','Prepare a modest personal relief allocation, without claiming command of convoys or actual rescued people.',{morale:3}],
 publish_tactical_dossiers:['Read public reports','Read available public reports and record questions for later study. No military intelligence operation or honor is claimed.',{intellect:2}],
 fortify_home_sector:['Prepare household supplies','Use personal funds to set aside ordinary household supplies. No strategic stockpile, military protection or later profit is created.',{morale:2}],
 rally_resistance_cell:['Set aside community supplies','Prepare a small personal allocation in response to the disruption, without recruiting an armed group or securing loyalty.',{morale:3}],
 preserve_republic_charters:['Keep personal records','Read available public reports and preserve your notes. No control of public registries or official commendation is granted.',{intellect:2}],
 cut_neutral_accord:['Review personal contingency plans','Consider your own household risks without negotiating a treaty, freezing debts or acquiring assets.',{morale:1}],
};
const neutral:EraPrologueChoiceDef={id:'decline',label:'Let history pass without taking action',detail:'No political, economic or personal promise. You can continue your ordinary life.',costCredits:0,immediate:{},carryover:{headline:'No personal commitment',body:'You made no new commitment at this historical turning point.',credits:0,morale:0,factionRep:0,promotionMerit:0,heat:0}};
function personalChoice(choice:EraPrologueChoiceDef):EraPrologueChoiceDef{
 const safe=localOptions[choice.id];if(!safe)return neutral;
 return {id:choice.id,label:safe[0],detail:safe[1],costCredits:choice.costCredits??0,immediate:safe[2],carryover:{headline:'Personal reflection',body:'You remember your own response to the historical turning point. No authority, asset or person is created.',credits:0,morale:2,factionRep:0,promotionMerit:0,heat:0}};
}
function sourceRecord(s:CharacterState,r:PersonalPrologueRecord):PersonalPrologueSource|undefined{
 const def=getAllEraPrologues().find(p=>p.id===r?.prologueId),src=r?.personalSource;
 if(!def||!src||src.owner!==s.id||src.route!==route(s)||typeof src.earnedRoute!=='string'||!src.earnedRoute||src.earnedRoute.length>512||!def.eraIds.includes(src.eraId)||!Object.hasOwn(namedWorldIdentity,src.planetId)||typeof src.entryId!=='string'||!src.entryId.startsWith('era_prologue_')||src.year!==r.resolvedYear||!Number.isSafeInteger(src.year)||src.year>s.currentYear||!(def.year===src.year||def.windowYears.includes(src.year)))return;
 const choice=r.choiceId==='decline'?neutral:def.choices.find(c=>c.id===r.choiceId);if(!choice)return;
 const safe=choice.id==='decline'?neutral:personalChoice(choice),declined=choice.id==='decline';
 if(r.title!==def.title||!Object.hasOwn(CAREER_LENS_LABELS,r.careerLens)||r.choiceLabel!==(declined?safe.label:safe.label+' · '+CAREER_LENS_LABELS[r.careerLens]))return;
 if(!r.carryoverApplied&&!s.chronicle.some(e=>e.id===src.entryId&&e.year===src.year&&e.title===def.title+' · Personal response'))return;
 if(src.disposition!==(declined?'declined':'acted')||src.cost!==(safe.costCredits??0)||![0,1].includes(src.ap)||declined&&src.ap!==0||!Number.isFinite(src.openingCredits)||!Number.isFinite(src.closingCredits)||(src.cost===0?src.openingCredits:creditPrecision(src.openingCredits-src.cost))!==src.closingCredits||r.carryoverYear!==src.year+1||r.carryoverCredits!==0||r.carryoverRep!==0||r.carryoverMerit!==0||r.carryoverHeat!==0||r.carryoverMorale!==safe.carryover.morale||!!r.npcMemory)return;
 if(declined&&!r.carryoverApplied||src.settledYear!==undefined&&(!r.carryoverApplied||src.settledYear!==r.carryoverYear||!Number.isFinite(src.settledMorale)||src.settledMorale!<0||src.settledMorale!>safe.carryover.morale))return;
 return src;
}

const CAREER_LENS_LABELS: Record<EraPrologueCareerLens, string> = {
  jedi_force: 'Force & Jedi Lens',
  senator_diplomat: 'Senate & Diplomatic Lens',
  military_officer: 'Command & Fleet Lens',
  courier_spacer: 'Courier & Pilot Lens',
  underworld_intel: 'Underworld & Intel Lens',
  civilian: 'Citizen & Household Lens',
};

export function resolveEraPrologueCareerLens(
  state: CharacterState,
  catalog?: GameCatalog
): EraPrologueCareerLens {
  const job = state.currentJobId
    ? catalog?.jobs?.find((j) => j.id === state.currentJobId)
    : undefined;
  const title = (job?.title ?? '').toLowerCase();
  const faction = (state.factionId ?? '').toLowerCase();

  if (
    faction === 'jedi_order' ||
    faction === 'sith_empire' ||
    faction === 'new_jedi_order' ||
    /jedi|padawan|knight|master|sith|inquisitor|acolyte/.test(title) ||
    (state.forceSensitive && state.forceLevel >= 35)
  ) {
    return 'jedi_force';
  }
  if (
    /senat|chancellor|governor|moff|ambassador|diplomat|minister|consul|delegate|aide|archivist|clerk/.test(
      title
    )
  ) {
    return 'senator_diplomat';
  }
  if (
    /admiral|general|commander|captain|colonel|major|lieutenant|trooper|soldier|marine|guard|marshal|officer|commando|cadet|fleet/.test(
      title
    )
  ) {
    return 'military_officer';
  }
  if (
    /courier|pilot|freighter|navigator|spacer|captain|trader|smuggler|hauler|mechanic|dock|ship/.test(
      title
    ) ||
    (state.ownedStarshipIds?.length ?? 0) > 0
  ) {
    return 'courier_spacer';
  }
  if (
    faction === 'hutt_cartel' ||
    faction === 'crimson_dawn' ||
    faction === 'black_sun' ||
    faction === 'pyke_syndicate' ||
    faction === 'bounty_hunters_guild' ||
    /bounty|slicer|spy|agent|assassin|enforcer|syndicate|broker|scoundrel/.test(title)
  ) {
    return 'underworld_intel';
  }
  return 'civilian';
}

export function getAllEraPrologues(): EraPrologueDef[] {
  return (eraProloguesData.prologues ?? []) as EraPrologueDef[];
}

/**
 * Returns the active, unresolved Era Prologue for the character's current turning-point year
 * (Order 66 in 19 BBY, Endor in 4 ABY, Yuuzhan Vong in 25 ABY, Starkiller in 34 ABY).
 */
export function getActiveEraPrologue(state: CharacterState,catalog?: GameCatalog): ActiveEraPrologueView|null {
 if(!state.alive||state.prison||state.age<14||state.sandboxRules?.challenge!=null||lifeDecisionBusy(state)||state.pendingProceduralEvent||state.galacticState?.timelineMode==='divergent'&&state.galacticState.activeAlternateEra&&state.sandboxRules?.history!=='fixed')return null;
 const resolved=state.eraPrologueDecisions??{};
 const match=getAllEraPrologues().find(p=>!Object.hasOwn(resolved,p.id)&&p.eraIds.includes(state.eraId)&&(p.year===state.currentYear||p.windowYears.includes(state.currentYear)));
 if(!match||!Object.hasOwn(namedWorldIdentity,state.currentPlanetId)||catalog&&!catalog.planets.some(p=>p.id===state.currentPlanetId))return null;
 const careerLens=resolveEraPrologueCareerLens(state,catalog),careerLensLabel=CAREER_LENS_LABELS[careerLens],deadlineYear=Math.max(match.year,...match.windowYears);
 const choices=[...match.choices.map(personalChoice),neutral].map((ch):EraPrologueQuote=>{
  const cost=ch.costCredits??0,declined=ch.id==='decline',spend=declined?undefined:spendActionPoint(state,'era_prologue:'+match.id,1),stat=declined?undefined:applyScaledStatMods(state,ch.immediate);
  const immediate=stat?{morale:stat.stats.morale-state.stats.morale,intellect:stat.stats.intellect-state.stats.intellect,charisma:stat.stats.charisma-state.stats.charisma}:{},actionCost=declined||state.sandboxRules?.unlimitedActions?0:1;
  const canAfford=cost===0||state.credits>=cost;
  const lock=!Number.isFinite(state.credits)?'Household balance is not verifiable.':!canAfford?'Requires '+cost.toLocaleString()+' cr.':spend&&!spend.allowed?spend.message??'Requires an annual action.':undefined;
  const openingCredits=state.credits,closingCredits=cost===0?openingCredits:creditPrecision(openingCredits-cost);
  return {...ch,immediate,displayLabel:declined?ch.label:ch.label+' · '+careerLensLabel,canAfford,actionCost,openingCredits,closingCredits,deadlineYear,carryoverYear:declined?undefined:state.currentYear+1,lock,ticket:JSON.stringify([state.id,route(state),state.eraId,state.currentPlanetId,state.currentYear,state.age,state.factionId,state.currentJobId,match.id,ch.id,state.credits,state.actionsRemaining,state.stats,state.statProgress,state.annualStatGains,state.statProfile,cost,actionCost,immediate])};
 });
 return {prologue:match,careerLens,careerLensLabel,tailoredBriefing:match.summary+' '+careerLensLabel+' is a personal perspective, not authority to alter the historical event. Your choices affect only your own life.',choices};
}

/** Actual pending personal reflections only. Old unverified queued rewards are
 * not current personal promises. Completed legacy records remain historical. */
export function getPendingEraPrologueCarryovers(state:CharacterState):EraPrologueDecisionRecord[]{
 return Object.values(state.eraPrologueDecisions??{}).filter(r=>r&&!r.carryoverApplied&&sourceRecord(state,r)&&r.carryoverYear>=state.currentYear);
}
export function readEraPrologueHistory(state:CharacterState){
 return Object.values(state.eraPrologueDecisions??{}).flatMap(record=>{const src=record&&sourceRecord(state,record);return src?[{record,source:src}]:[];});
}
export function forkEraPrologueRecords(before:CharacterState,after:CharacterState):CharacterState['eraPrologueDecisions']{
 if(before.id!==after.id)return undefined;
 return Object.fromEntries(Object.entries(before.eraPrologueDecisions??{}).map(([id,r])=>{const src=r&&sourceRecord(before,r);return [id,src?{...r,personalSource:{...src,route:route(after)}}:r];}));
}
export function resolveEraPrologueChoice(state:CharacterState,prologueId:string,choiceId:string,catalog?:GameCatalog,expectedTicket?:string):{state:CharacterState;success:boolean;message:string}{
 const active=getActiveEraPrologue(state,catalog),q=active?.prologue.id===prologueId?active.choices.find(ch=>ch.id===choiceId):undefined;
 if(!active||!q||q.lock||expectedTicket!==undefined&&expectedTicket!==q.ticket)return {state,success:false,message:q?.lock??'This historical personal choice is no longer available. Review the current terms.'};
 const decline=q.id==='decline',baseChoice=decline?neutral:personalChoice(active.prologue.choices.find(ch=>ch.id===choiceId)!),spent=decline?undefined:spendActionPoint(state,'era_prologue:'+prologueId,1);
 if(spent&&!spent.allowed)return {state,success:false,message:spent.message??'Requires an annual action.'};
 const next=spent?.state??state,vitals=decline?undefined:applyScaledStatMods(next,baseChoice.immediate),chronicle=state.chronicle??[],entryId=makeUniqueChronicleId('era_prologue',state.currentYear,chronicle,state.age);
 const record:PersonalPrologueRecord={prologueId,title:active.prologue.title,resolvedYear:state.currentYear,carryoverYear:state.currentYear+1,carryoverApplied:decline,careerLens:active.careerLens,choiceId,choiceLabel:q.displayLabel,carryoverHeadline:baseChoice.carryover.headline,carryoverBody:baseChoice.carryover.body,carryoverCredits:0,carryoverRep:0,carryoverMorale:baseChoice.carryover.morale,carryoverMerit:0,carryoverHeat:0,personalSource:{owner:state.id,route:route(state),earnedRoute:route(state),eraId:state.eraId,planetId:state.currentPlanetId,year:state.currentYear,entryId,cost:q.costCredits??0,ap:q.actionCost,openingCredits:q.openingCredits,closingCredits:q.closingCredits,disposition:decline?'declined':'acted'}};
 const msg=active.prologue.title+': '+q.displayLabel+'. '+(decline?'No commitment, cost or carryover.':'Personal cost '+(q.costCredits??0).toLocaleString()+' cr; reflection may follow in '+formatGalacticYear(record.carryoverYear)+'.');
 return {success:true,message:msg,state:{...next,credits:q.closingCredits,...(vitals?{stats:vitals.stats,statProgress:vitals.statProgress,annualStatGains:vitals.annualStatGains}:{}),eraPrologueDecisions:{...(state.eraPrologueDecisions??{}),[prologueId]:record},chronicle:[{id:entryId,year:state.currentYear,age:state.age,type:'milestone' as const,title:active.prologue.title+' · Personal response',body:msg},...chronicle].slice(0,140)}};
}
export function applyEraPrologueCarryoversOnAgeUp(state:CharacterState,nextYear:number):CharacterState{
 if(!state.alive||!state.eraPrologueDecisions||!Number.isSafeInteger(nextYear)||nextYear!==state.currentYear&&nextYear!==state.currentYear+1)return state;
 let next=state;
 for(const [key,rec] of Object.entries(state.eraPrologueDecisions)){
  if(!rec||key!==rec.prologueId||!getAllEraPrologues().some(p=>p.id===key)||rec.carryoverApplied||!Number.isSafeInteger(rec.carryoverYear)||nextYear<rec.carryoverYear)continue;
  const src=sourceRecord(state,rec),actual=src&&rec.carryoverYear===nextYear;
  const morale=actual?Math.min(2,Math.max(0,100-next.stats.morale)):0;
  const settled:PersonalPrologueRecord={...rec,carryoverApplied:true,...(actual?{personalSource:{...src,settledYear:nextYear,settledMorale:morale}}:{})};
  next={...next,eraPrologueDecisions:{...next.eraPrologueDecisions,[rec.prologueId]:settled}};
  if(!actual)continue;
  const chronicle=next.chronicle??[];
  next={...next,stats:{...next.stats,morale:clamp(next.stats.morale+morale,0,100)},chronicle:[{id:makeUniqueChronicleId('prologue_carry',nextYear,chronicle,next.age),year:nextYear,age:next.age,type:'milestone' as const,title:'Personal reflection · '+rec.title,body:'A year later you remember your own response. Actual morale '+(morale>0?'+':'')+morale+'. No cash, institutional merit or new authority.'},...chronicle].slice(0,140)};
 }
 return next;
}
