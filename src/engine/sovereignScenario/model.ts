import type { CharacterState, CareerHistoryEntry, GameCatalog, JobData } from '../types';
import { resolvePlanetFactionController } from '../planetController';

export const SOVEREIGN_SCENARIO_IDS=['sovereign_emperor','sovereign_chancellor'] as const;
export const SOVEREIGN_SITUATIONS=['established','fragile','inherited-crisis'] as const;
export type SovereignTemplateId=typeof SOVEREIGN_SCENARIO_IDS[number];
export type SovereignSituationId=typeof SOVEREIGN_SITUATIONS[number];
export interface SovereignDefinition {
 templateId:SovereignTemplateId; jobId:string; factionId:string; eraId:string; siteId:'coruscant';
 title:string; startingAge:number; startingYear:number; rankTier:number;
}
const definitions:readonly SovereignDefinition[]=[
 {templateId:'sovereign_emperor',jobId:'re_imp_pol_grand_vizier_t20',factionId:'galactic_empire',eraId:'reign_of_empire',siteId:'coruscant',title:'Emperor of the Galactic Empire',startingAge:45,startingYear:-14,rankTier:20},
 {templateId:'sovereign_chancellor',jobId:'nr_pol_supreme_chancellor',factionId:'new_republic',eraId:'new_republic',siteId:'coruscant',title:'Chancellor of the New Republic',startingAge:36,startingYear:5,rankTier:12},
];
export const sovereignScenarioDefinition=(id:unknown)=>definitions.find(d=>d.templateId===id);
export const validSovereignSituation=(id:unknown):id is SovereignSituationId=>SOVEREIGN_SITUATIONS.some(v=>v===id);
export interface SovereignScenarioRecord {
 version:1; owner:string; route:string; templateId:SovereignTemplateId; situation:SovereignSituationId;
 jobId:string; startedYear:number; siteId:'coruscant'; factionId:string; councilIds:[string,string];
 endedYear?:number; exitReason?:'abdicated'|'appointment-ended';
}
export function isScenarioCareerRow(s:Pick<CharacterState,'sovereignScenario'>,row:CareerHistoryEntry):boolean{
 const r=s.sovereignScenario,d=sovereignScenarioDefinition(r?.templateId);
 return !!r&&!!d&&row.source==='sovereign-scenario'&&row.jobId===d.jobId&&row.startYear===r.startedYear&&row.factionId===d.factionId&&row.rankTier===d.rankTier;
}
/** A scenario source is not an earned appointment. Fail closed on malformed or missing provenance. */
export function sovereignScenarioRecord(s:CharacterState):SovereignScenarioRecord|undefined{
 const r=s.sovereignScenario,d=sovereignScenarioDefinition(r?.templateId);
 const replay=s.replay as unknown as {templateId?:string;situation?:string;startedAge?:number;startedYear?:number;owner?:string;route?:string;mode?:string}|undefined;
 if(!r||!d||r.version!==1||r.owner!==s.id||r.route!==(s.timeline?.id??s.id)||r.jobId!==d.jobId||
 r.factionId!==d.factionId||r.siteId!==d.siteId||r.startedYear!==d.startingYear||s.currentYear<r.startedYear||
 !validSovereignSituation(r.situation)||!Array.isArray(r.councilIds)||r.councilIds.length!==2||new Set(r.councilIds).size!==2||r.councilIds.some(id=>typeof id!=='string'||id.length>300||!id)||!replay||replay.templateId!==d.templateId||replay.situation!==r.situation||
 replay.startedAge!==d.startingAge||replay.startedYear!==d.startingYear||replay.owner!==s.id||replay.route!==r.route||replay.mode==='free'&&r.endedYear===undefined)return;
 if(r.endedYear!==undefined&&(!Number.isSafeInteger(r.endedYear)||r.endedYear<r.startedYear||r.endedYear>s.currentYear||!['abdicated','appointment-ended'].includes(r.exitReason??'')))return;
 if(r.endedYear===undefined&&r.exitReason!==undefined)return;
 const records=s.careerHistory.filter(h=>isScenarioCareerRow(s,h));
 if(records.length!==1||!Number.isSafeInteger(records[0].yearsServed)||records[0].yearsServed<0||records[0].yearsServed>s.currentYear-r.startedYear)return;
 if(r.endedYear!==undefined&&records[0].endYear!==r.endedYear)return;
 return r;
}
export const isScenarioCurrentJob=(s:CharacterState)=>s.currentJobId!=null&&
 (s.sovereignScenario?.endedYear===undefined&&s.sovereignScenario?.jobId===s.currentJobId||s.careerHistory.some(h=>h.jobId===s.currentJobId&&h.source==='sovereign-scenario'&&h.endYear===null));
export function scenarioOfficeActive(s:CharacterState):boolean{
 const r=sovereignScenarioRecord(s);
 return !!r&&r.endedYear===undefined&&s.alive&&!s.retirement&&!s.prison&&s.currentJobId===r.jobId&&s.factionId===r.factionId&&
 s.eraId===sovereignScenarioDefinition(r.templateId)?.eraId&&!s.world?.collapsed.includes(r.factionId)&&s.careerHistory.some(h=>isScenarioCareerRow(s,h)&&h.endYear===null);
}
export function sovereignAppointment(s:CharacterState,c:GameCatalog):{record:SovereignScenarioRecord;definition:SovereignDefinition;job:JobData}|undefined{
 const record=sovereignScenarioRecord(s);
 if(!record||!scenarioOfficeActive(s)||s.currentPlanetId!==record.siteId)return;
 const definition=sovereignScenarioDefinition(record.templateId)!;
 const job=c.jobs.find(j=>j.id===record.jobId),site=c.planets.find(p=>p.id===record.siteId);
 const row=s.careerHistory.find(h=>isScenarioCareerRow(s,h));const station=s.careerNetwork?.active;
 if(!job||!site||row?.title!==job.title||!station||station.planetId!==record.siteId||station.factionId!==record.factionId||s.careerNetwork?.assignedYear!==record.startedYear||job.rankTier!==definition.rankTier||job.faction!==definition.factionId||!job.era.includes(s.eraId)||
 s.age<Math.max(definition.startingAge,job.requirements.minAge)||!c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(record.factionId)||
 resolvePlanetFactionController(site,s.eraId,s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.planetControlOverrides)!==record.factionId)return;
 return {record,definition,job};
}
/** An exit never deletes the historical scenario role or upgrades the earned career ladder. */
export function finalizeSovereignExit(s:CharacterState,reason:'abdicated'|'appointment-ended'='appointment-ended'):CharacterState{
 const r=sovereignScenarioRecord(s);
 if(!r||r.endedYear!==undefined)return s;
 const row=s.careerHistory.find(h=>isScenarioCareerRow(s,h));
 const end=row?.endYear??s.currentYear;
 return {...s,sovereignScenario:{...r,endedYear:end,exitReason:reason},
  careerHistory:s.careerHistory.map(h=>isScenarioCareerRow(s,h)&&h.endYear===null?{...h,endYear:end,yearsServed:Math.min(h.yearsServed,Math.max(0,end-h.startYear))}:h),
  highestRankTier:Math.max(1,...s.careerHistory.filter(h=>h.source!=='sovereign-scenario').map(h=>h.rankTier))};
}

export function forkSovereignScenario(before:CharacterState,after:CharacterState):SovereignScenarioRecord|undefined{
 const r=sovereignScenarioRecord(before);if(!r||before.id!==after.id||before.currentYear!==after.currentYear)return;
 return {...r,route:after.timeline?.id??after.id};
}
