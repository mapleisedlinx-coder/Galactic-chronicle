import type {CharacterState,GameCatalog} from '../types';
import {verifiedOpenCareerRow,verifiedCareerStation} from '../careerStationCore';
import {cachedEraJobs} from '../simulation/catalogLoader';
import {catalogForCharacter,getScopedElectedOfficeJob} from './registry';

/** One exact authored source and active history row, including a documented
 * legacy appointment without an employer network. A raw title is not rank. */
export function verifiedHistoricalCareer(state:CharacterState,catalog:GameCatalog){
 const id=state.currentJobId;
 const elected=id?.startsWith('elected_');
 // Elected posts are intentionally absent from authored job arrays. Only
 // the exact state-owned, live mandate and its actual winning record may
 // certify compatible ordinary career experience across a historical change.
 let electedJob;
 if(elected&&id){
  const office=state.electionState?.heldOffice,route=state.timeline?.id??state.id;
  const wins=state.electionState?.history.filter(h=>h.id===office?.sourceCampaignId)??[];
  const win=wins.length===1?wins[0]:undefined;
  if(office?.owner===state.id&&office.route===route&&office.inductedAsJob&&office.linkedJobId===id&&
     win?.owner===state.id&&!!win.route&&win.won&&win.year===office.electedYear&&win.eraId===office.eraId&&win.planetId===office.planetId&&
     win.factionId===office.factionId&&win.tierId===office.tierId&&win.officeTitle===office.officeTitle){
    electedJob=getScopedElectedOfficeJob(catalogForCharacter(catalog,state),id);
  }
 }
 const job=elected?electedJob:id?(catalog.jobs.find(j=>j.id===id&&j.era.includes(state.eraId))??
   cachedEraJobs(state.eraId,catalog)?.find(j=>j.id===id&&j.era.includes(state.eraId))):undefined;
 const open=verifiedOpenCareerRow(state,job);
 if(!job||!open)return;
 const row=state.careerHistory[open.historyIndex];
 if(row.source==='sovereign-scenario')return;
 return {job,row,station:verifiedCareerStation(state,catalog,job)};
}
