import type { CharacterState, DivergenceThreadId, DivergenceCausalThread, DivergenceForkChoice, GameCatalog, DivergenceInputRecord, ReactiveDivergenceRipple } from '../types';
import { getThreadMeta } from './threads';
import { resolvePlanetFactionController } from '../galacticCrises';

// The world has institutions and interests of its own. These are game-world
// currents, not claims that an individual caused a historical event.
const late = ['clone_wars','reign_of_empire','age_of_rebellion','new_republic','rise_of_first_order','new_jedi_order','legacy_era'];
const remnant = ['age_of_rebellion','new_republic','rise_of_first_order','new_jedi_order','legacy_era'];
export function threadExistsInEra(id:DivergenceThreadId, era:string):boolean {
  if (id==='clone_emancipation') return late.includes(era);
  if (id==='imperial_doctrine') return ['clone_wars', ...late.slice(1)].includes(era);
  if (id==='warlord_splinter_factions') return remnant.includes(era);
  if (id==='unknown_regions') return !['dawn_of_jedi','great_hyperspace_war'].includes(era);
  if (id==='sith_ascendancy'||id==='forbidden_sith_archives') return era!=='dawn_of_jedi';
  return true;
}

export function factionCurrent(faction:string, era:string):DivergenceThreadId {
  if(faction==='jedi_order')return 'order_survival';
  if(faction==='sith_empire')return 'sith_ascendancy';
  if(faction==='eternal_alliance')return 'force_mysticism';
  if(faction==='mandalorians')return 'beskar_ascendancy';
  if(faction==='chiss_ascendancy')return 'unknown_regions';
  if(faction==='corporate_sector_authority'||faction==='cis_separatists')return 'corporate_hegemony';
  if(faction==='galactic_empire'||faction==='first_order')return remnant.includes(era)?'warlord_splinter_factions':'imperial_doctrine';
  if(faction==='bounty_hunters_guild')return 'fringe_corsair_armadas';
  if(['hutt_cartel','crimson_dawn','pyke_syndicate','black_sun'].includes(faction))return 'syndicate_dominance';
  if(['galactic_republic','new_republic'].includes(faction))return 'diplomatic_reform';
  return 'rim_independence';
}

function hash(v:string) {let h=2166136261;for(const ch of v) h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}

// Choose one independent institution or existing crisis. The same world/year is
// deterministic; a player's age, wealth or occupation is not the world's cause.
export function worldCurrent(s:CharacterState,c:GameCatalog) {
  const era=c.eras.find(e=>e.id===s.eraId);
  const crisis=[...(s.galacticState?.activeCrises??[])].filter(x=>x.eraId===s.eraId&&x.worldsAtStake.length)
    .sort((a,b)=>b.escalation-a.escalation||a.id.localeCompare(b.id))[0];
  if(crisis){
    const world=crisis.worldsAtStake[0],faction=crisis.challengerFactionId;
    const threadId=factionCurrent(faction,s.eraId);
    if(threadExistsInEra(threadId,s.eraId))return {threadId,planetId:world.planetId,factionId:faction,
      pressureDelta:Math.min(7,3+Math.floor(crisis.escalation/25)),summary:crisis.title+' increased pressure around '+world.planetName+'.'};
  }
  const candidates=(era?.activeFactions??[]).filter(f=>f!=='independent_civilian'&&threadExistsInEra(factionCurrent(f,s.eraId),s.eraId));
  const seed=hash(s.eraId+'/'+s.currentYear);
  const faction=candidates[seed%Math.max(1,candidates.length)]??era?.defaultFactionId??'independent_civilian';
  const planet=c.planets.find(p=>p.id===s.currentPlanetId&&resolvePlanetFactionController(p,s.eraId,s.galacticState?.planetControlOverrides)===faction)
    ?? c.planets.find(p=>resolvePlanetFactionController(p,s.eraId,s.galacticState?.planetControlOverrides)===faction);
  const threadId=factionCurrent(faction,s.eraId);
  const name=c.factions.find(f=>f.id===faction)?.shortName??'Local institutions';
  return {threadId,planetId:planet?.id,factionId:faction,pressureDelta:2+seed%3,
    summary:name+' institutions '+(planet?'around '+planet.name+' ':'')+'debated '+getThreadMeta(threadId).label.toLowerCase()+'.'};
}

export function latestCatalyst(log:readonly DivergenceInputRecord[], id:DivergenceThreadId) {
  return log.find(x=>x.threadId===id&&x.pressureDelta>0&&x.source!=='age_pulse');
}
export function chooseWorldFork(s:CharacterState,t:DivergenceCausalThread, evidence:readonly DivergenceInputRecord[]):DivergenceForkChoice {
  if(s.sandboxRules?.history==='fixed')return 'stabilize_canon';
  const stability=s.galacticState?.galacticStability??55;
  const recent=evidence.filter(x=>x.threadId===t.id&&x.year>=s.currentYear-8&&x.pressureDelta>0);
  const momentum=recent.reduce((n,x)=>n+x.pressureDelta,0);
  const counter=Math.max(t.counterPressure??0, s.divergenceEngine?.threads.find(x=>x.id===getThreadMeta(t.id).counterThreadId)?.counterPressure??0);
  // Opposing institutions and stability determine the result, not the player's
  // faction, name or mere presence. A contested coalition has a compromise path.
  if(stability>=72&&counter>=25)return 'stabilize_canon';
  if(counter>=45||stability>=67)return 'shadow_compromise';
  if(stability<55||momentum>=30)return 'fracture_open';
  return 'shadow_compromise';
}

export function rippleLocalImpact(r:ReactiveDivergenceRipple) {
  const category=getThreadMeta(r.threadId).category;
  if(r.forkChoice==='stabilize_canon')return {pay:4,cost:-4,business:5,cargo:-3};
  if(r.forkChoice==='shadow_compromise')return category==='commerce'?{pay:2,cost:3,business:7,cargo:5}:{pay:2,cost:2,business:3,cargo:2};
  if(['syndicate_dominance','imperial_doctrine','warlord_splinter_factions','fringe_corsair_armadas','corporate_hegemony','sith_ascendancy','forbidden_sith_archives'].includes(r.threadId))return {pay:-6,cost:9,business:-8,cargo:7};
  return {pay:5,cost:-3,business:6,cargo:-2};
}

// The quote gets one bounded shock, keyed to the actual affected world. Global
// news does not automatically change every household's rent or wages.
export function localTimelineShock(s:CharacterState,planetId:string) {
  if(s.sandboxRules?.history==='fixed'||s.sandboxRules?.challenge!=null)return;
  const div=s.divergenceEngine;
  const candidates=(div?.ripples??[]).filter(r=>r.active&&(r.planetId===planetId||r.affectedPlanetIds?.includes(planetId))&&r.enactedYear<=s.currentYear&&s.currentYear-r.enactedYear<12)
    .sort((a,b)=>b.enactedYear-a.enactedYear||a.id.localeCompare(b.id));
  const r=candidates[0];
  if(r){const fx=rippleLocalImpact(r);return {id:'timeline/'+r.id,label:r.title,...fx,severity:Math.abs(fx.business)+Math.max(0,fx.cost)};}
  const movement=(div?.splinters??[]).find(m=>m.homeworldId===planetId&&m.activeEraId===s.eraId&&m.strength>=40);
  if(movement){
    const hostile=movement.posture==='hostile',allied=movement.posture==='allied';
    return {id:'movement/'+movement.id,label:movement.name,pay:hostile?-4:allied?3:0,cost:hostile?6:allied?-2:2,business:hostile?-6:allied?4:1,cargo:hostile?4:allied?-1:2,severity:hostile?12:5};
  }
}
