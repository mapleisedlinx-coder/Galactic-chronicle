import type {CharacterState,GameCatalog} from '../types';
import {verifiedOpenCareerRow,verifiedCareerStation} from '../careerStationCore';
import {cachedEraJobs} from '../simulation/catalogLoader';

/** One exact authored source and active history row, including a documented
 * legacy appointment without an employer network. A raw title is not rank. */
export function verifiedHistoricalCareer(state:CharacterState,catalog:GameCatalog){
 const job=state.currentJobId?(catalog.jobs.find(j=>j.id===state.currentJobId&&j.era.includes(state.eraId))??
   cachedEraJobs(state.eraId)?.find(j=>j.id===state.currentJobId&&j.era.includes(state.eraId))):undefined;
 const open=verifiedOpenCareerRow(state,job);
 if(!job||!open)return;
 const row=state.careerHistory[open.historyIndex];
 if(row.source==='sovereign-scenario')return;
 return {job,row,station:verifiedCareerStation(state,catalog,job)};
}
