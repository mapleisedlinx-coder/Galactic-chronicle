import { AGE_GATES,checkDiplomaticSummitAccess } from '../engine/ageAndRoleGates';
import { contactAmbition } from '../engine/contactLives';
import type { InventoryTarget } from '../engine/inventory';
import { createContext, useMemo,useRef } from 'react';
import { actionLocations } from '../engine/locations';
import type { CharacterState, GameCatalog } from '../engine/types';
import { canNavigateDirectory,routes,type DirectoryReadiness } from '../engine/wayfinder';
import { getLifeStageProfile, type PrimaryTabId } from '../engine/navigation/tabs';
import {identityFor} from '../engine/people/personality';
import {lifeDecisionBusy} from '../engine/lifeAvailability';
import {resolveDirectoryRoute} from '../engine/wayfinderReadiness';
import {isActiveJediYouthApprentice} from '../engine/jediYounglingRecruitment';
import {ALL_GAME_ACTION_IDS,GAME_ACTION_CATALOG,getActionLockTag,type GameActionId} from './ActionLauncherGrid';
import type { QuickJumpDestination } from './DatapadQuickJumpModal';
import { getCanonicalSubTabLabel,resolveNavigationTarget } from '../engine/subTabNavigation';
import {resolveLifeConsoleTargetForAnchor,resolveOverviewLensForAnchor} from '../engine/lifeWorkspace';

export const DirectoryContext = createContext<QuickJumpDestination[]>([]);
const blocked=(readiness:DirectoryReadiness)=>canNavigateDirectory(readiness.status)?undefined:readiness.reason??'Unavailable';
export function useDirectory(
  s: CharacterState | null,c: GameCatalog,all: boolean,
  select: (id: GameActionId) => void,
  visit: (tab: PrimaryTabId | 'menu',view: string,title: string,anchor?: string,inventory?: InventoryTarget) => void,
  notes: () => void,catalogReady=true,isCurrent?:()=>boolean,
) {
  const latest=useRef({s,c,all,catalogReady,isCurrent});latest.current={s,c,all,catalogReady,isCurrent};
  return useMemo<QuickJumpDestination[]>(() => {
    if (!s) return [];
    const profile=getLifeStageProfile(s,all),jedi=catalogReady&&isActiveJediYouthApprentice(s,c);
    // Old list callbacks/pins may survive a render. Re-resolving requires the
    // exact current source snapshot; no stale year/slot/catalog action can fire.
    const safe=(readiness:DirectoryReadiness,action:()=>void)=>()=>{
      const live=latest.current;if(live.s!==s||live.c!==c||live.all!==all||live.catalogReady!==catalogReady||live.isCurrent?.()===false||!canNavigateDirectory(readiness.status))return;action();
    };
    const items:QuickJumpDestination[]=routes.map(route=>{
      const [key,category,label]=route,r=resolveDirectoryRoute(s,c,route,all,catalogReady);
      const sub=r.tab==='menu'?'Menu':profile.tabLabels[r.tab];
      const caption=r.tab==='menu'?'Menu':r.tab==='path'&&r.view==='duty'&&jedi?'Temple':getCanonicalSubTabLabel(r.tab,r.view,s,all);
      return {id:'jump-'+key,category,tab:r.tab,view:r.view,label,hint:(r.tab==='menu'?'Menu':sub+' › '+caption)+' · '+r.hint,
        keywords:[sub,r.tab==='assets'?'assets empire':r.tab==='chronicle'?'story chronicle':'',r.view,key,r.hint,key==='apex'||key==='command'?'sovereign emperor chancellor ruler command room treasury council':key==='jobs'?'army navy officer rank soldier recruit':key==='bacta'?'heal vitals critical injury hospital medbay clinic treatment bacteria tank':''].join(' '),
        readiness:r.readiness,locked:blocked(r.readiness),action:safe(r.readiness,()=>visit(r.tab,r.view,label,r.anchor))};
    });
    const shop=items.find(entry=>entry.id==='jump-market')?.readiness??{status:'absent' as const,reason:'No inventory surface.'};
    if(catalogReady){
      for(const asset of c.life.assets){const owned=s.ownedAssetIds.includes(asset.id),readiness:DirectoryReadiness=canNavigateDirectory(shop.status)?{status:'review',reason:owned?'Owned item · inspect equipment or resale terms.':'Catalogue item · open the exact purchase quote.'}:shop;
        items.push({id:'item-'+asset.id,label:asset.name,category:'Items',tab:'assets',view:'wealth',keywords:asset.type,hint:asset.type+' · '+(owned?'Owned':asset.price.toLocaleString()+' cr catalogue price')+' · Assets › Wealth',readiness,locked:blocked(readiness),action:safe(readiness,()=>visit('assets','wealth',asset.name,'life-shop',{itemId:asset.id}))});}
      if(s.alive&&!s.prison&&s.sandboxRules?.challenge==null){
        const people=s.relationships.filter(p=>p.alive!==false||p.autonomousLife),ids=new Map<string,number>(),keys=new Map<string,number>();
        for(const p of s.relationships){ids.set(p.id,(ids.get(p.id)??0)+1);const key=identityFor(p).key;keys.set(key,(keys.get(key)??0)+1);}
        for(const person of people){if(ids.get(person.id)!==1||keys.get(identityFor(person).key)!==1)continue;const readiness:DirectoryReadiness={status:'review',reason:person.alive===false?'Historical contact · no living interaction.':'Inspect this actual person; contact and consent terms are separate.'};
          items.push({id:'person-'+person.id,category:'People',tab:'self',view:'overview',label:person.name,hint:[profile.tabLabels.self+' › Your circle',person.role,person.occupation,person.currentHomeworld].filter(Boolean).join(' · '),keywords:[person.name,person.role,'relationship friend NPC contact',person.occupation,person.currentHomeworld,contactAmbition(person)].filter(Boolean).join(' '),readiness,action:safe(readiness,()=>visit('self','overview',person.name,'circle-person-'+person.id))});}
      }
    }
    const actionTab=(group:string,view:string):PrimaryTabId=>{
      if(view==='lore_codex'||view==='codex')return (s.age<13||s.prison)&&!all?'self':'galaxy';if(view==='play')return 'self';
      if(group==='Story'||view==='saga_crawl')return 'chronicle';if(group==='Galaxy'||['holomap','timeline','senate','wars'].includes(view))return 'galaxy';
      if(group==='Work'||['fleet_covert','racing_guild','duty'].includes(view))return 'path';if(group==='Money'||['gear','crime','shop','ships'].includes(view))return 'assets';return 'self';
    };
    for(const id of ALL_GAME_ACTION_IDS){
      const meta=GAME_ACTION_CATALOG[id],group=actionLocations[id][0],view=actionLocations[id][1],tab=resolveNavigationTarget(actionTab(group,view),view,s,all).tab;
      let readiness:DirectoryReadiness;
      if(!catalogReady)readiness={status:'loading',reason:'Loading the exact current era catalogue.'};
      else {
        const gate=id==='diplomatic_summit'?checkDiplomaticSummitAccess(s,c):undefined;
        const lock=gate&&!gate.allowed?gate.reason??'No lawful diplomacy access':getActionLockTag(id,s)??
          (['planet_travel','ship_quarters'].includes(id)&&!profile.visibleSelfSubTabs.includes('travel_fleet')?`Age ${AGE_GATES.SOLO_TRAVEL}+`:['black_market_auction','smuggling_runs','galactic_exchange'].includes(id)&&!canNavigateDirectory(shop.status)?shop.reason: id==='personal_stories'&&s.prison?'In prison':undefined);
        readiness=lock?{status:'locked',reason:lock}:id==='diplomatic_summit'&&lifeDecisionBusy(s)?{status:'locked',reason:'Resolve the current life decision first.'}:
          {status:'review',reason:'Open the existing view; actual choices, cost and eligibility are confirmed separately.'};
      }
      items.push({id:'jump-'+id,actionId:id,category:group,tab,view,label:meta.title,hint:meta.hint,keywords:meta.keywords,readiness,locked:blocked(readiness),action:safe(readiness,()=>select(id))});
    }
    items.push({id:'jump-notes',category:'Settings',tab:'menu',view:'updates',label:'What’s new',hint:'Read the latest release notes',keywords:'version changelog updates',readiness:{status:'ready'},action:safe({status:'ready'},notes)});
    const seen=new Set<string>();return items.filter(item=>{if(seen.has(item.id))return false;seen.add(item.id);return true;});
  },[s,c,all,select,visit,notes,catalogReady]);
}

// Closed/lazy sections are revealed only through declared navigation controls.
const careerConsoles=new Map([['service','service'],['frontlines','frontlines'],['shadows','affairs'],['ascendancy','affairs']]);
type RevealStatus='loading'|'arrived'|'unavailable'|'cancelled';
type RevealOptions={isCurrent?:()=>boolean;onStatus?:(status:RevealStatus)=>void};
let activeReveal:(()=>void)|undefined;
let activeFocus:(()=>void)|undefined;
export function cancelActiveReveal(){activeReveal?.();activeReveal=undefined;activeFocus?.();activeFocus=undefined;}
const byTest=(key:string)=>document.querySelector<HTMLElement>(`[data-testid="${CSS.escape(key)}"]`);
const elementFor=(key:string)=>document.getElementById(key)??byTest(key);
const visible=(el:HTMLElement|null):el is HTMLElement=>!!el&&el.isConnected&&el.getClientRects().length>0&&!el.closest('[hidden]');
function clickNavOnce(selector:string,attempted:Set<string>){
 const button=document.querySelector<HTMLButtonElement>(selector);
 if(button&&!button.disabled&&!attempted.has(selector)){attempted.add(selector);button.click();}
}
function openContainers(key:string,attempted:Set<string>){
 const lens=resolveOverviewLensForAnchor(key);
 if(lens){
  const intent='lens-event:'+lens;
  if(!attempted.has(intent)){attempted.add(intent);document.dispatchEvent(new CustomEvent('overview-select-lens',{detail:{lens,category:lens==='archives'?'all':undefined}}));}
  clickNavOnce(`[data-testid="overview-lens-${lens}"][aria-selected="false"]`,attempted);
  if(lens==='archives')clickNavOnce('[data-testid="drawer-filter-all"][aria-pressed="false"]',attempted);
 }
 if(key.startsWith('circle-person-')){
  const drawer=document.getElementById('galaxy-alive-people');if(drawer instanceof HTMLDetailsElement&&!drawer.open)drawer.open=true;
  if(document.getElementById(key)?.hidden&&!attempted.has('circle-find')){attempted.add('circle-find');document.dispatchEvent(new CustomEvent('circle-find'));}
 }
 const adventure=key==='living-galaxy'?'living_galaxy':key==='expansion-packs-desk'?'expansion_packs':null;
 if(adventure){clickNavOnce('[data-testid="chronicle-story-consoles-toggle"][aria-expanded="false"]',attempted);clickNavOnce(`[data-testid="chronicle-story-consoles-tab-${adventure}"][aria-selected="false"]`,attempted);}
 const life=resolveLifeConsoleTargetForAnchor(key);
 if(life){clickNavOnce(`#${CSS.escape(life.drawerId)} > button[aria-expanded="false"]`,attempted);clickNavOnce(`[data-testid="${life.consolePrefix}-toggle"][aria-expanded="false"]`,attempted);clickNavOnce(`[data-testid="${life.consolePrefix}-tab-${life.tabId}"][aria-selected="false"]`,attempted);}
 const career=careerConsoles.get(key);if(career){clickNavOnce('[data-testid="career-duty-consoles-toggle"][aria-expanded="false"]',attempted);clickNavOnce(`[data-testid="career-duty-consoles-tab-${career}"][aria-selected="false"]`,attempted);}
 if(key==='droid-workshop-section')clickNavOnce('#life-pets[data-collapsed="true"] > button[aria-expanded="false"]',attempted);
 if(key.startsWith('youth-'))clickNavOnce('[data-testid="youth-hub-card"][data-collapsed="true"] > button[aria-expanded="false"]',attempted);
 if(['legends','letters','annual-routine-strip'].includes(key))clickNavOnce('#story-focus-consoles[data-collapsed="true"] > button[aria-expanded="false"]',attempted);
}
/** A single cancelable route request waits for real DOM mount/visibility events.
 * No fixed frame polling; timeout is a truthful incomplete destination, not a
 * claim that its content is absent. Cancellation suppresses all late focus. */
function observeRoute(attempt:(stillCurrent:()=>boolean,attempted:Set<string>)=>boolean,onMissing:()=>void,options:RevealOptions={}){
 cancelActiveReveal();
 if(typeof document==='undefined'||!document.body)return ()=>{};
 let cancelled=false,waiting=true,frame=0,timer=0;
 const attempted=new Set<string>();
 const stillCurrent=()=>!cancelled&&(options.isCurrent?.()??true);
 const stopWaiting=()=>{if(!waiting)return;waiting=false;observer.disconnect();if(frame)cancelAnimationFrame(frame);if(timer)window.clearTimeout(timer);};
 const cancel=()=>{if(cancelled)return;cancelled=true;stopWaiting();options.onStatus?.('cancelled');};
 const run=()=>{frame=0;if(!stillCurrent()){cancel();return;}if(attempt(stillCurrent,attempted)){stopWaiting();options.onStatus?.('arrived');}};
 const schedule=()=>{if(!waiting)return;if(!stillCurrent()){cancel();return;}if(!frame)frame=requestAnimationFrame(run);};
 const observer=new MutationObserver(schedule);
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','style','class','aria-selected','aria-expanded','aria-pressed','data-collapsed','data-current-view']});
 timer=window.setTimeout(()=>{if(!stillCurrent()){cancel();return;}stopWaiting();options.onStatus?.('unavailable');onMissing();},12000);
 activeReveal=cancel;options.onStatus?.('loading');schedule();return cancel;
}
function revealLifeTools(el:HTMLElement){const tools=el.closest<HTMLDetailsElement>('details[data-life-tools]');if(tools)tools.open=true;}
function chapterAttempt(tab:'now'|'people'|'why',stillCurrent:()=>boolean,attempted:Set<string>){
 const panel=document.getElementById('living-galaxy-5-panel');if(!panel){openContainers('living-galaxy-5-panel',attempted);return false;}
 revealLifeTools(panel);
 const toggle=panel.querySelector<HTMLButtonElement>(':scope > div:first-child > button[aria-expanded="false"]');if(toggle&&!attempted.has('lg5-open')){attempted.add('lg5-open');toggle.click();return false;}
 const button=panel.querySelector<HTMLButtonElement>(`[data-testid="lg5-tab-${tab}"]`);if(!visible(button))return false;
 if(button.getAttribute('aria-selected')!=='true'){if(!attempted.has('lg5-tab:'+tab)){attempted.add('lg5-tab:'+tab);button.click();}return false;}
 const decision=tab==='now'?panel.querySelector<HTMLElement>('[data-testid="lg5-active-beat"]'):null;focusPanel(visible(decision)?decision:panel,stillCurrent);return true;
}
export function revealSection(key:string,canLaunch:boolean,onMissing:()=>void,options:RevealOptions={}){
 return observeRoute((stillCurrent,attempted)=>{
  if(key==='living-galaxy-5-panel')return chapterAttempt('now',stillCurrent,attempted);
  const el=elementFor(key);
  if(el){revealLifeTools(el);if(key==='youth-crew-section')clickNavOnce('#youth-crew-section button[aria-controls="youth-crew-options"][aria-expanded="false"]',attempted);
    if(key.startsWith('circle-person-'))openContainers(key,attempted);
    if(['chronicle-log','story-saga-holocron'].includes(key)){const header=el.querySelector<HTMLButtonElement>(':scope > button[aria-expanded="false"]');if(header&&!attempted.has('archive:'+key)){attempted.add('archive:'+key);header.click();}}
  }
  if(!visible(el)){openContainers(key,attempted);return false;}
  // A launch must be an explicit UI-only opener on this exact node. The
  // optional Living Galaxy activation button is never annotated until active.
  const launcher=el instanceof HTMLButtonElement&&el.dataset.wfLaunch===key&&!el.disabled&&(canLaunch||key!=='living-galaxy');
  focusPanel(el,stillCurrent);
  if(launcher&&stillCurrent()){activeFocus?.();activeFocus=undefined;el.click();}
  return true;
 },onMissing,options);
}
export function revealGalaxyChapter(tab:'now'|'people'|'why',options:RevealOptions={}){
 return observeRoute((current,attempted)=>chapterAttempt(tab,current,attempted),()=>{},options);
}
export function focusPanel(el:HTMLElement,scope?:()=>boolean){
 if(!scope)cancelActiveReveal();const stillCurrent=scope??(()=>true);
 activeFocus?.();let cancelled=false,frame=0;const cancel=()=>{cancelled=true;if(frame)cancelAnimationFrame(frame);};activeFocus=cancel;
 if(!stillCurrent()||!el.isConnected)return cancel;
 revealLifeTools(el);let expanded=false;
 if(el instanceof HTMLDetailsElement&&!el.open){el.open=true;expanded=true;}
 let ancestor:HTMLElement|null=el.parentElement?.closest<HTMLElement>('[data-collapsed="true"]')??null;
 while(ancestor){const header=ancestor.querySelector<HTMLButtonElement>(':scope > button[aria-expanded="false"]');if(header&&!header.disabled){header.click();expanded=true;}ancestor=ancestor.parentElement?.closest<HTMLElement>('[data-collapsed="true"]')??null;}
 const header=el.matches('[data-collapsed]')?el.querySelector<HTMLButtonElement>(':scope > button[aria-expanded]'):el instanceof HTMLDetailsElement?el.querySelector<HTMLElement>(':scope > summary'):null;
 if(header?.getAttribute('aria-expanded')==='false'){header.click();expanded=true;}
 const position=()=>{if(!cancelled&&stillCurrent()&&visible(el))positionPanel(el,header);};
 if(expanded)frame=requestAnimationFrame(position);else position();return cancel;
}
function positionPanel(el:HTMLElement,header:HTMLElement|null){
 const focus=header??el;if(!focus.matches('button,input,select,a,summary,[tabindex]'))focus.tabIndex=-1;
 focus.focus({preventScroll:true});el.scrollIntoView({block:'start',behavior:'instant'});el.classList.add('wf-arrived');window.setTimeout(()=>el.classList.remove('wf-arrived'),1500);
}

export type WayfinderFocusTarget={id?:string;testId?:string};
let rememberedOrigin:WayfinderFocusTarget|undefined;
export function captureWayfinderOrigin(el:Element|null):WayfinderFocusTarget|undefined{
 if(!(el instanceof HTMLElement)||el===document.body||el.closest('dialog,[role="dialog"]'))return undefined;
 const id=el.id||undefined,testId=el.dataset.testid||undefined;return id||testId?{id,testId}:undefined;
}
/** Called by the existing Find sheet with its real opener, not the transient result row. */
export function rememberWayfinderOrigin(el:Element|null){const target=captureWayfinderOrigin(el);rememberedOrigin=target;queueMicrotask(()=>{if(rememberedOrigin===target)rememberedOrigin=undefined;});}
export function takeWayfinderOrigin(){const target=rememberedOrigin??captureWayfinderOrigin(document.activeElement);rememberedOrigin=undefined;return target;}
export function restoreWayfinderFocus(target:WayfinderFocusTarget,options:RevealOptions={}){
 return observeRoute((current)=>{
   const el=(target.id?document.getElementById(target.id):null)??(target.testId?byTest(target.testId):null);
   if(!visible(el)||!current())return false;el.focus({preventScroll:true});return true;
 },()=>{if(options.isCurrent?.()===false)return;const heading=document.querySelector<HTMLElement>('[data-testid="current-section"] h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}},options);
}
