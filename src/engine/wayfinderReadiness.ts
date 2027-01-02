import type {CharacterState,GameCatalog} from './types';
import type {PrimaryTabId} from './navigation/tabs';
import {getLifeStageProfile,getVisiblePrimaryTabs} from './navigation/tabs';
import {getJobById} from './catalogIndex';
import {classifyMilitaryCareer} from './military/rules';
import {evaluateAllStrategicGates} from './progressiveGates';
import {getUnlockedPathOperations,getVisiblePathSubTabs,isGalaxySenateUnlocked,resolveNavigationTarget,resolvePathSubTab} from './subTabNavigation';
import {isActiveJediYouthApprentice} from './jediYounglingRecruitment';
import {governingAppointment,isGoverningRuler} from './governance/historicalAuthority';
import {sovereignScenarioRecord} from './sovereignScenario/model';
import {actualCareerStation} from './careerNetwork';
import {contacts} from './letters';
import {activeAssetBuybacks} from './assetBuybackQuote';
import {canAdoptOuterRimAlias} from './recoveryArcs';
import {socialLock} from './closeTies';
import {adventureBlocked} from './adventureAvailability';
import {lifeDecisionBusy} from './lifeAvailability';
import {landmark} from './horizonAtlas';
import type {Route,DirectoryReadiness} from './wayfinder';

export type ResolvedDirectoryRoute={key:string;tab:PrimaryTabId|'menu';view:string;anchor?:string;readiness:DirectoryReadiness;hint:string};
const selfGroups:Record<string,ReturnType<typeof getLifeStageProfile>['visibleSelfSubTabs'][number]>={overview:'family_daily',year:'family_daily',adventures:'family_daily',news:'family_daily',codex:'family_daily',living:'family_daily',home:'family_daily',health:'family_daily',wealth:'trade_market',crime:'trade_market',family:'family_daily',daily:'family_daily',shop:'trade_market',ships:'travel_fleet',gear:'gear_force_crime',legacy:'fame_legacy'};
const reviewKeys=new Set(['history','log','story-maker','recorder','album','legacy','timeline','intel','codex','dispatch','pulse','overview','conditions','local-world','year-plans','people-of-the-galaxy','circle','ranks','residence','debt','market','stocks','cargo','ships','venues','homes','gear','loadout','powers','lineage','crises','wars','factions','atlas','odyssey','last-seat','recovery','tribunal','living-testament']);
/** One directory decision relative to the actual life/catalog. A visible review
 * is not a promise that a paid move, promotion or action is currently legal. */
export function resolveDirectoryRoute(s:CharacterState,c:GameCatalog,route:Route,all=false,catalogReady=true):ResolvedDirectoryRoute{
 const [key,, ,rawTab,rawView,hint0,rawAnchor]=route;
 let tab=rawTab,view=rawView,anchor=rawAnchor,hint=hint0;
 const result=(status:DirectoryReadiness['status'],reason?:string):ResolvedDirectoryRoute=>({key,tab,view,anchor,hint,readiness:reason?{status,reason}:{status}});
 if(tab==='menu')return result('ready');
 const target=resolveNavigationTarget(tab,view,s,all);tab=target.tab;view=target.view??view;
 if(!catalogReady)return result('loading','Loading the exact current era catalogue.');
 const profile=getLifeStageProfile(s,all),jedi=isActiveJediYouthApprentice(s,c),gates=evaluateAllStrategicGates(s,c,false);
 const job=getJobById(c,s.currentJobId,s),military=!!s.serviceRecord||classifyMilitaryCareer(job);
 const ordinary=s.sandboxRules?.challenge==null;
 if(['free-activities','year','circle','conditions','people-of-the-galaxy','local-world','story-saga','life-path','galaxy-of-stories'].includes(key)&&!ordinary)return result('absent','This ordinary-life feature is not present in this challenge.');
 if(key==='cell'&&!s.prison)return result('absent','No current detention.');
 if(key==='youth'&&s.age>=18)return result('absent','The childhood study track has ended.');
 if(key==='last-seat'&&!s.world)return result('absent','Living Galaxy has not been enabled for this life.');
 if(key==='world'&&!s.world){return result(s.alive&&!s.prison&&!adventureBlocked(s)?'review':'locked',s.alive&&!s.prison&&!adventureBlocked(s)?'Optional expansion is not enabled. Open its introduction; activation is a separate explicit choice.':'Resolve the current life decision first.');}
 if(key==='recovery'&&!s.pendingCourtMartial&&!activeAssetBuybacks(s).length&&!s.lastingScars?.length&&!s.outerRimAlias?.active&&!canAdoptOuterRimAlias(s).eligible)return result('absent','No active recovery options');
 if(key==='tribunal'&&!s.pendingCourtMartial)return result('absent','No pending summons');
 if(key==='history'&&!s.careerHistory.length)return result('absent','No previous roles yet');
 if(['legends','letters'].includes(key)&&(s.age<6||(!contacts(s).length&&(key==='legends'?(!s.legends?.active&&!s.legends?.history.length&&!s.legends?.inherited.length):(!s.mail?.history.length&&!s.mail?.album.length)))))return result(s.age<6?'locked':'absent',s.age<6?'Age 6+':'No contacts yet');
 if(key==='horizons'&&!landmark(s.currentPlanetId))return result('absent','No recorded local exploration site on this planet.');
 if(key==='bacta'&&(s.activeInjury||s.stats.health<75))hint='Treat injuries with bacta therapy or a prosthetic';
 if(!s.alive&&!['log','story-maker','album','recorder','legacy','history','timeline','intel','codex','dispatch'].includes(key))return result('locked','This life has ended.');
 if(s.prison&&(!['cell','dispatch','codex','year-plans','log','story-maker'].includes(key)))return result('locked','In prison');
 if(key==='free-activities'){const lock=socialLock(s);if(lock)return result('locked',lock);}
 if(key==='local-world'&&s.prison)return result('locked','Available outside detention');
 if((key==='shadows'||key==='ascendancy')&&s.age<18)return result('locked','Age 18+');
 if(['odyssey','bloodlines','garage','desk','farshore'].includes(key)&&s.age<16)return result('locked','Age 16+');
 if(key==='workshop'&&s.age<14)return result('locked','Age 14+');
 if(key==='board'&&s.age<16)return result('locked','Company management opens at age 16');
 if(['residence','debt','night'].includes(key)&&s.age<18)return result('locked','Age 18+');
 if(['story-saga','life-path','galaxy-of-stories'].includes(key)&&s.age<6)return result('locked','Available from age 6');
 if(key==='powers'&&!s.forceSensitive)return result('locked','Requires Force sensitivity');
 if(key==='frontlines'&&!(s.frontlines||military&&s.age>=16))return result('locked','Join active service at age 16+');
 if(key==='service'&&!military)return result('locked','Join the military first');
 if(['board','farshore','world'].includes(key)&&adventureBlocked(s))return result('locked','Resolve the current decision first');
 // A historical claim or raw tier is never current ruling authority. A genuine
 // active or archived office may be reviewed at its real currently mounted desk.
 if(key==='apex'||key==='command'){
  const a=governingAppointment(s,c),r=sovereignScenarioRecord(s),ops=getUnlockedPathOperations(s,c,all);
  if(a&&isGoverningRuler(s,c)){tab='path';view=key==='command'?'sovereignty':'supremacy';anchor='sovereign-command-room';return lifeDecisionBusy(s)?result('review','Actual governing appointment; resolve the pending decision before public action.'):result('ready');}
  if(r?.endedYear!==undefined){tab='self';view='overview';anchor='sovereign-archive-panel';return result('review','Former ruler · historical office and actual remaining obligations only.');}
  if(a&&a.tier>=4&&ops.some(x=>x==='supremacy'||x==='sovereignty')){tab='path';view=key==='command'?'sovereignty':ops.includes('supremacy')?'supremacy':'sovereignty';anchor='sovereign-command-room';return result('review','Current appointment may review local command terms; no sovereign ruler powers granted.');}
  if(ops.includes('supremacy')||ops.includes('sovereignty')){tab='path';view=ops.includes('supremacy')?'supremacy':'sovereignty';anchor='sovereign-command-room';return result('review','Review scope and prerequisites. No verified current local ruling authority.');}
  return result('locked','Requires a verified governing appointment or an available command desk.');
 }
 if(!getVisiblePrimaryTabs(s,all).includes(tab))return result('locked','Later in life');
 if((tab==='self'||tab==='assets')&&!['cell','dispatch','codex','year-plans'].includes(key)&&!profile.visibleSelfSubTabs.includes(selfGroups[view]))return result('locked','Later in life');
 if(tab==='path'){
  const ops=getUnlockedPathOperations(s,c,all);
  if(['syndicate','fleet_covert'].includes(view)&&!ops.includes(view as 'syndicate'|'fleet_covert'))return result('locked',gates[view as 'syndicate'|'fleet_covert'].requirementLabel);
  const sub=resolvePathSubTab(view,ops.length>0);if(!getVisiblePathSubTabs(s,c,all,jedi).includes(sub))return result('locked','This career surface is not available at your current age.');
  if(['syndicate','fleet_covert'].includes(view)&&!gates[view as 'syndicate'|'fleet_covert'].unlocked)return result('review','Preview only. The required real action prerequisites are not met.');
 }
 if(tab==='galaxy'&&view==='senate'&&!isGalaxySenateUnlocked(s,c,all))return result('locked','Requires actual Senate access');
 if(tab==='galaxy'&&view==='timeline'&&s.age<=12&&!all)return result('locked','Age 13+');
 if(key==='role'&&(!job||!actualCareerStation(s,c)))return result('review','Review your current assignment and eligibility; no verified active appointment grants work.');
 if(reviewKeys.has(key))return result('review','Open the current record or quote. Any action is confirmed separately.');
 return result('ready');
}
