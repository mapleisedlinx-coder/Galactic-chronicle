import type { CharacterState, GameCatalog, TransitionContinuationResolution } from './types';
import { actualCareerStation } from './careerNetwork';
import { getJobById } from './catalogIndex';
import { AGE_GATES } from './ageAndRoleGates';
import { MIN_DEFECTION_AGE } from './enginePrimitives';

export function priorTransitionAppointment(state:CharacterState,catalog:GameCatalog) {
 const row=state.currentJobId?state.careerHistory.find(h=>h.jobId===state.currentJobId&&h.endYear==null):undefined;
 const job=getJobById(catalog,state.currentJobId,state);
 const station=actualCareerStation(state,catalog)?.employer.planetId;
 const title=job?.title??row?.title;
 const rank=job?.rankTier??row?.rankTier;
 return {title,rank,station:station?catalog.planets.find(p=>p.id===station)?.name:undefined};
}

/** Display only the currently offered choices, not a historical rank or a threshold alone. */
export function transitionAuthorityReadiness(age:number,rank:number,choices:readonly {isFactionPreservation?:boolean;isTimelineDivergence?:boolean}[]) {
 const preservation=choices.some(c=>c.isFactionPreservation),divergence=choices.some(c=>c.isTimelineDivergence);
 return {preservation,divergence,preservationText:preservation?'Offered now':rank<6?`Locked (current Tier ${rank}/6)`:'Not offered in this transition',
   divergenceText:divergence?'Offered now':age<AGE_GATES.SOVEREIGN_DIVERGENCE?`Requires Age ${AGE_GATES.SOVEREIGN_DIVERGENCE}+`:rank<15?`Locked (current Tier ${rank}/15)`:'Not offered in this transition'};
}

/** Pure terms projection: the planner owns the role selection; a settled state
 * overrides the preview rather than inventing an outcome or historical source. */
export function transitionCareerTerms(before:CharacterState,catalog:GameCatalog,plan:TransitionContinuationResolution,after?:CharacterState) {
 const prior=priorTransitionAppointment(before,catalog);
 const previous=prior.title?`${prior.title}${prior.rank===undefined?'':` (Tier ${prior.rank})`}${prior.station?` · ${prior.station}`:''}`:undefined;
 const locationId=after?.currentPlanetId??before.currentPlanetId;
 const place=catalog.planets.find(p=>p.id===locationId)?.name;
 const location=place?(locationId===before.currentPlanetId?`Location unchanged: ${place}`:`Current location: ${place}`):'Current location is not verified';
 if(after&&!after.alive)return {kind:'fatal' as const,previous,location,posting:'No continuing appointment after this fatal outcome',terms:'No ongoing employment wages or new office authority.',authority:''};
 const mapped=plan.eligible?plan.job:null;
 const actualRow=after?.currentJobId?after.careerHistory.find(h=>h.endYear==null&&h.jobId===after.currentJobId):undefined;
 const actualJob=after?(after.currentJobId===mapped?.id?mapped:getJobById(catalog,after.currentJobId,after)):mapped;
 const title=after?actualRow?.title??actualJob?.title:actualJob?.title;
 const rank=after?actualRow?.rankTier??actualJob?.rankTier:actualJob?.rankTier;
 const hasPosting=after?!!after.currentJobId&&!!title:!!mapped;
 if(!hasPosting){
   const guardian=before.age<MIN_DEFECTION_AGE||before.age<plan.minAge&&!!plan.job;
   return {kind:guardian?'guardian' as const:'unassigned' as const,previous,location,
     posting:guardian?'Household continuation; no new adult appointment':plan.reason?'Unassigned; no confirmed local appointment':'No new appointment; ordinary life remains available',
     terms:guardian?'Household safety and age requirements remain in force.':previous?'Prior appointment ends. No employment wages until a lawful new appointment.':'No employment wages until a lawful appointment.',
     authority:guardian?'':'This choice grants no new appointment authority. Review eligible work when ready, or continue ordinary life.'};
 }
 const stationCatalog=actualJob&&!catalog.jobs.some(j=>j.id===actualJob.id)?{...catalog,jobs:[...catalog.jobs,actualJob]}:catalog;
 const confirmed=after?actualCareerStation(after,stationCatalog)?.employer.planetId:undefined;
 const site=confirmed?catalog.planets.find(p=>p.id===confirmed)?.name:undefined;
 const posting=`${title}${rank===undefined?'':` (Tier ${rank})`}${site?` · verified employer on ${site}`:!after&&place?` · local posting on ${place}`:''}`;
 const continuity=plan.matchedFromCareer&&(!after||after.currentJobId===mapped?.id);
 const years=after?after.yearsInCurrentJob??0:plan.preservedTenureYears;
 const merit=after?after.promotionMerit??0:plan.preservedPromotionMerit;
 const terms=continuity?`Career continuity: retains ${years} yr${years===1?'':'s'} tenure and ${merit} promotion merit.`:previous?'Fresh appointment: prior tenure and promotion merit do not transfer.':'New appointment: earn tenure and promotion merit in this role.';
 return {kind:continuity?'continuity' as const:'fresh' as const,previous,location,posting,terms,authority:'Historical rank is not current authority. Promotions still need earned work in the new appointment.'};
}

export function transitionCareerReceipt(before:CharacterState,after:CharacterState,catalog:GameCatalog,plan:TransitionContinuationResolution):string {
 const detail=transitionCareerTerms(before,catalog,plan,after);
 return [detail.previous?`Before: ${detail.previous}.`:'',detail.location+'.',`Result: ${detail.posting}.`,detail.terms,detail.authority].filter(Boolean).join(' ');
}
