import {localDiplomaticPacts} from './governance/diplomaticScope';
import {buildReplayLaunchOptions} from './replay/setup';
import {createDiplomaticSummitSession,autoResolveDiplomaticSummit,commitDiplomaticSummitOutcome} from './diplomaticSummit';
import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {historicalApexGate,historicalThroneCost} from './governance/historicalAuthority';
import {quoteSovereignPublicExpense} from './sovereignScenario/treasury';
import {actualCareerStation} from './careerNetwork';
import {readApexProof} from './governance/apexProof';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {jobsForEra} from './testCatalog';
import {checkEventChoiceAvailable} from './simulation/eventSelection';
import {getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice} from './engine';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  advanceAlternateEraCrisis,
  ageUpYear,
  applyForJob,
  computeBusinessEmpireSnapshot,
  transferBusinessCapital,
  getAnnualVenueAndDroidEconomy,
  applyMedicalTreatment,
  buildHallOfFameEntry,
  clearGameState,
  continueAsChild,
  createCharacter,
  createInjuryForCharacter,
  deleteSaveSlot,
  enactDynasticSuccessionLaw,
  executeFactionDiplomacy,
  executeGalacticDirective,
  executeMythicSovereignAction,
  exportCharacterSaveJson,
  fastForwardYears,
  getAnnualEconomyBreakdown,
  getAvailableDivergenceScenarios,
  getFactionDiplomacyOptions,
  getGalacticDirectivesForCharacter,
  getHousingTierById,
  getMythicSovereignActions,
  getPlanetCommodityQuotes,
  getSpouseCareerInfo,
  getTierAuthorityProfile,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  getTurnAdvisorHint,
  getWarAndDiplomacyEconomyModifiers,
  getYearlyGalacticOpportunity,
  getYouthTrackById,
  hydrateCatalogForEra,
  importGameStateFromJson,
  listSaveSlots,
  loadGameState,
  migrateCharacterState,
  resolveEraTransition,
  resolveGalacticOpportunity,
  saveGameState,
  selectHousingTier,
  selectYouthTrack,
  setActiveSaveSlotId,
  JEDI_TRIALS_CATALOG,
  ensureForcePathState,
  ensureSenateChamberState,
  executeForcePathAction,
  executeSenateLobbyAction,
  isForcePurgeOrHostileContext,
  DROID_WORKSHOP_CATALOG,
  EXOTIC_CREATURES_CATALOG,
  VENUE_EMPIRE_CATALOG,
  acquireVenueBusiness,
  getVenuePurchaseOffer,
  bondWithExoticCreature,
  buildOrPurchaseCustomDroid,
  computeVenueAnnualNetProfit,
  executeCustomDroidTask,
  executeHolocronLegacyAction,
  manageVenueBusiness,
  tameExoticCreature,
  upgradeCustomDroid,
} from './engine';
import {
  PLANET_AMBIENCE_BIOMES,
  clearCustomTrackAudioFile,
  getActivePlayingTrack,
  getCustomTrackAudioName,
  getMusicPlaybackMode,
  getMusicVolume,
  getSelectedMusicTrack,
  resolveAdaptiveStarWarsTrack,
  resolvePlanetAmbienceBiome,
  setCustomTrackAudioFile,
  setMusicContext,
  setMusicPlaybackMode,
  setMusicVolume,
  setSelectedMusicTrack,
  STAR_WARS_TRACKS,
  stepNextMusicTrack,
} from './music';
import type { CharacterState, GameCatalog } from './types';

async function loadFullEraCatalog(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}

function installMockLocalStorage(): { restore: () => void; store: Map<string, string> } {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  const g = globalThis as unknown as { window?: { localStorage?: typeof mockStorage } };
  const prevWindow = g.window;
  g.window = { ...(prevWindow ?? {}), localStorage: mockStorage };
  return {
    store,
    restore: () => {
      if (prevWindow === undefined) {
        delete g.window;
      } else {
        g.window = prevWindow;
      }
    },
  };
}

test('Fix 1: metadata.json, index.html, and vite.config.ts all reflect 15 eras', async () => {
  const [metadataRaw, indexRaw, viteRaw] = await Promise.all([
    fs.readFile(path.resolve(process.cwd(), 'metadata.json'), 'utf-8'),
    fs.readFile(path.resolve(process.cwd(), 'index.html'), 'utf-8'),
    fs.readFile(path.resolve(process.cwd(), 'vite.config.ts'), 'utf-8'),
  ]);
  assert.match(metadataRaw, /15 (?:galactic|Star Wars) eras/i);
  assert.match(indexRaw, /15 (?:galactic|Star Wars) eras/i);
  assert.match(viteRaw, /15 (?:galactic|Star Wars) eras/i);
});

function readyReformation(s:CharacterState,c:GameCatalog):CharacterState {
 for(let i=0;i<8;i++){
  if(s.pendingCareerMilestoneId){s=acknowledgeCareerCeremony(s,c);continue;}
  if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}
  if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
    const choice=e?.choices.find(ch=>ch.id.startsWith('div_fp_canon::'))??e?.choices.find(ch=>checkEventChoiceAvailable(s,ch,c,e).eligible);
    assert.ok(choice,'actual pending reformation choice '+s.pendingEventId);const r=resolveEventChoice(s,choice.id,c,()=>.99);assert.ok(r.success,r.message);s=r.state;continue;}
  assert.ok(!s.pendingTransitionId&&!s.pendingTurningPoint&&!s.guardianRescue&&s.alive);return s;
 }
 throw Error('Unresolved historical decision');
}
function earnFoundedGrade(s:CharacterState,c:GameCatalog):CharacterState {
 let n=s;const original=actualCareerStation(s,c)!;assert.ok(original);
 for(let year=0;year<3;year++){
  n=readyReformation(n,c);
  const ops=getAvailableJobOperations(n,c).filter(o=>o.riskTier!=='high_stakes');
  assert.ok(ops.length>=2);
  for(const op of ops.slice(0,2)){const worked=executeJobOperation(n,op.id,c,()=>.01);assert.ok(worked.success&&worked.passed,worked.message);n=worked.state;}
  if(!historicalApexGate(n,c).lock)break;
  const after=ageUpYear(n,c,()=>.97);assert.equal(after.currentYear,n.currentYear+1);assert.equal(after.currentJobId,s.currentJobId);n=after;
 }
 assert.equal(historicalApexGate(n,c).lock,undefined);assert.equal(actualCareerStation(n,c)?.historyIndex,original.historyIndex);
 return n;
}

test('Fix 2 & Fix 4: migrateCharacterState upgrades legacy Tier 10 alternate-era sovereign saves to Tier 15 & >= 85,000 cr salary floor', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  let state = createCharacter(catalog, {
    name: 'Chancellor Valorum II',
    eraId: 'clone_wars',
    speciesId: 'human',
    factionId: 'galactic_republic',homeworld:'Coruscant',startingYear:-22,
  });
  const highJob=catalog.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t15')!;
  state = withFixtureEarnedHistoricalAuthority({
    ...state,
    age: 38,
    credits: 500000,actionsRemaining:6,
    currentJobId: highJob.id,
    highestRankTier: highJob.rankTier,
    stats: { ...state.stats, charisma: 90, intellect: 90, combat: 85 },
    factionRep: { ...state.factionRep, [state.factionId]: 95 },
  },catalog);
  const div = executeGalacticDirective(state, 'diverge_timeline', catalog, () => 0.1);
  assert.equal(div.success,true,div.message);
  assert.equal(div.state.credits,state.credits-historicalThroneCost(highJob));assert.ok(actualCareerStation(div.state,catalog));
  assert.equal(div.state.yearsInCurrentJob,0);assert.equal(readApexProof(div.state),undefined);
  assert.ok(div.state.galacticState?.activeAlternateEra);

  const legacyAlt = div.state.galacticState!.activeAlternateEra!;
  const legacyState: CharacterState = {
    ...div.state,
    sovereignTreasury:undefined,sovereignCouncil:undefined, // pre-11.6 saves never had public receipt/council records
    highestRankTier: 10,
    careerHistory: [
      {
        jobId: legacyAlt.proceduralJobs[0].id,
        title: legacyAlt.proceduralJobs[0].title,
        factionId: state.factionId,
        rankTier: 10,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: 2,
      },
    ],
    galacticState: {
      ...div.state.galacticState!,
      activeGalacticDecrees: div.state.galacticState!.activeGalacticDecrees.map((d) => ({
        ...d,
        enactedAtTier: 10,
      })),
      activeAlternateEra: {
        ...legacyAlt,
        proceduralJobs: legacyAlt.proceduralJobs.map((j) => ({
          ...j,
          rankTier: 10,
          salary: 48000,
        })),
      },
    },
  };

  const migrated = migrateCharacterState(legacyState);
  assert.ok(migrated, 'Migrated state is valid');
  const migratedJobs = migrated.galacticState!.activeAlternateEra!.proceduralJobs;
  assert.equal(migratedJobs[0].rankTier, 15, 'Sovereign procedural job upgraded to Tier 15');
  assert.ok(migratedJobs[0].salary >= 85000, `Sovereign salary floor enforced (${migratedJobs[0].salary})`);
  assert.equal(migratedJobs[1].rankTier, 14, 'Warmaster procedural job upgraded to Tier 14');
  assert.ok(migratedJobs[1].salary >= 64000, `Warmaster salary floor enforced (${migratedJobs[1].salary})`);
  assert.equal(migratedJobs[2].rankTier, 13, 'Archon procedural job upgraded to Tier 13');
  assert.ok(migratedJobs[2].salary >= 50000, `Archon salary floor enforced (${migratedJobs[2].salary})`);
  assert.equal(migrated.highestRankTier, 15, 'highestRankTier upgraded to 15');
  assert.equal(migrated.careerHistory[0].rankTier, 15, 'careerHistory Sovereign rankTier upgraded to 15');
});

test('Fix 3: Late Republic has bespoke div_lr_reformed_republic and custom Sovereign Override on trans_22_bby_geonosis', async () => {
  const authored=await loadFullEraCatalog('late_republic');
  const catalog={...authored,jobs:[...authored.jobs,...jobsForEra('clone_wars')]};
  const chancellorJob=catalog.jobs.find(j=>j.id==='lr_rep_supreme_chancellor_t15')!;
  assert.ok(chancellorJob, 'Late Republic has Tier 15+ Galactic Republic job');

  let state = createCharacter(catalog, {
    name: 'Finis Organa',
    eraId: 'late_republic',
    speciesId: 'human',
    factionId: 'galactic_republic',homeworld:'Coruscant',startingYear:-24,
  });
  state = withFixtureEarnedHistoricalAuthority({
    ...state,
    age: 40,
    currentYear: -24,
    credits: 500000,actionsRemaining:6,
    currentJobId: chancellorJob.id,
    highestRankTier: chancellorJob.rankTier,
    stats: { ...state.stats, charisma: 92, intellect: 90, combat: 80 },
    factionRep: { ...state.factionRep, galactic_republic: 95 },
  },catalog);

  assert.equal(state.currentYear,-23);state=ageUpYear(readyReformation(state,catalog),catalog,()=>.99);
  assert.equal(state.currentYear,-22);assert.equal(state.pendingTransitionId,'trans_22_bby_geonosis');
  const scenarios = getAvailableDivergenceScenarios(state, catalog);
  assert.ok(
    scenarios.some((s) => s.id === 'div_lr_reformed_republic'),
    'div_lr_reformed_republic appears for Late Republic Republic leaders'
  );

  const geonosis = getTransitionById(catalog, 'trans_22_bby_geonosis');
  assert.ok(geonosis, 'trans_22_bby_geonosis exists in catalog');
  const outcome = getTransitionOutcomeForCharacter(geonosis, state, catalog);
  const overrideChoice = outcome.choices.find(
    (c) => c.id === 'high_tier_diverge_prevent_clone_wars' || c.isTimelineDivergence
  );
  assert.ok(overrideChoice, 'Earned Tier 15 Late Republic leader gets Sovereign Override on Geonosis crisis');
  assert.match(overrideChoice.label, /avert the clone wars|reformed republic/i);

  const resolved = resolveEraTransition(state, overrideChoice.id, catalog);
  assert.ok(resolved.success,resolved.message);assert.equal(resolved.state.credits,state.credits-historicalThroneCost(chancellorJob));
  assert.equal(resolved.state.promotionMerit,0);assert.equal(readApexProof(resolved.state),undefined);assert.ok(actualCareerStation(resolved.state,catalog));
  assert.equal(resolved.state.galacticState?.timelineMode, 'divergent');
  assert.match(resolved.state.galacticState?.activeAlternateEra?.name ?? '', /Reformed Constitutional Republic/i);
  const tierAfter = getTierAuthorityProfile(resolved.state, catalog).rankTier;
  assert.equal(tierAfter, 15, 'Averted Clone Wars Sovereign holds Tier 15');
});

test('Fix 5: Self-reformation guard consolidates active alternate era instead of overwriting it', async () => {
  const catalog = await loadFullEraCatalog('late_republic');
  const chancellorJob=catalog.jobs.find(j=>j.id==='lr_rep_supreme_chancellor_t15')!;
  let state = createCharacter(catalog, {
    name: 'Sovereign Bail',
    eraId: 'late_republic',
    speciesId: 'human',
    factionId: 'galactic_republic',homeworld:'Coruscant',startingYear:-30,
  });
  state = withFixtureEarnedHistoricalAuthority({
    ...state,
    age: 42,
    credits: 500000,
    actionsRemaining: 6,
    currentJobId: chancellorJob.id,
    highestRankTier: chancellorJob.rankTier,
    stats: { ...state.stats, charisma: 92, intellect: 92, combat: 88 },
    factionRep: { ...state.factionRep, galactic_republic: 95 },
  },catalog);

  const first = executeGalacticDirective(
    state,
    'diverge_timeline',
    catalog,
    () => 0.1,
    { scenarioId: 'div_lr_reformed_republic' }
  );
  assert.equal(first.success, true);
  const firstAltId = first.state.galacticState!.activeAlternateEra!.id;
  const firstAltName = first.state.galacticState!.activeAlternateEra!.name;

  const directives = getGalacticDirectivesForCharacter(first.state, catalog);
  const divDir = directives.find((d) => d.id === 'diverge_timeline')!;
  assert.match(divDir.title, /Consolidate/i);

  const sameYear=executeGalacticDirective(first.state,'diverge_timeline',catalog,()=>{throw Error('same-year repeat drew RNG');});
  assert.equal(sameYear.success,false);assert.equal(sameYear.state,first.state);
  assert.equal(first.state.yearsInCurrentJob,0);assert.equal(first.state.promotionMerit,0);assert.equal(readApexProof(first.state),undefined);
  const earned=earnFoundedGrade(first.state,catalog);
  const quote=getGalacticDirectivesForCharacter(earned,catalog).find(d=>d.id==='diverge_timeline')!;
  assert.ok(quote.unlocked,quote.lockReason??'');assert.equal(quote.rewardCredits,0);
  const overrides=earned.galacticState!.planetControlOverrides;
  const second=executeGalacticDirective(earned,'diverge_timeline',catalog,()=>.1);
  assert.equal(second.success,true,second.message);
  assert.equal(second.state.credits,earned.credits-quote.costCredits);
  assert.deepEqual(second.state.galacticState!.planetControlOverrides,overrides,'consolidation cannot seize unrelated worlds');
  assert.equal(second.state.galacticState!.activeAlternateEra!.id, firstAltId);
  assert.equal(second.state.galacticState!.activeAlternateEra!.name, firstAltName);
  assert.match(second.message, /consolidated/i);
});

// Controlled prior grade and family records for these legacy feature witnesses.
// The current job is hired and current-grade work/paid years are performed by
// the actual engine; inherited rank is not treated as an active appointment.
async function historicalFeatureOfficer(catalog:GameCatalog,era:'age_of_rebellion'|'late_republic',jobId:string,earned:boolean):Promise<CharacterState>{
  const {makeSeededRng}=await import('./testCatalog');
  const {enforceAttributeHardCaps}=await import('./statGrowth');
  const {actualCareerStation}=await import('./careerNetwork');
  const {historicalApexGate}=await import('./governance/historicalAuthority');
  const {deferPromotionReminder}=await import('./simulation/promotionOffer');
  const {acknowledgeCareerCeremony}=await import('../testing/careerProofFixture');
  const {getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice,checkEventChoiceAvailable,getMinigamesForJob,applyMinigameOutcome}=await import('./engine');
  const job=catalog.jobs.find(j=>j.id===jobId)!;assert.ok(job);
  const raw=createCharacter(catalog,{name:'Historical feature witness',eraId:era,speciesId:'human',factionId:job.faction,
    startingAge:30,startingYear:era==='age_of_rebellion'?0:-30,homeworld:'Corellia',sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(job.rankTier===20?1:6));
  const qualified=enforceAttributeHardCaps({...raw,age:40,credits:2000000,peakCredits:2000000,stats:{...raw.stats,health:100,morale:100,charisma:100,intellect:100,combat:100},factionRep:{...raw.factionRep,[job.faction]:100},
    careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear,endYear:raw.currentYear,yearsServed:0}]});
  const hired=applyForJob(qualified,job.id,catalog);assert.ok(hired.success,hired.message);let s=hired.state;
  assert.equal(s.currentPlanetId,'corellia');assert.ok(actualCareerStation(s,catalog));assert.equal(s.yearsInCurrentJob,0);
  if(!earned)return s;
  for(let year=0;year<2;year++){
    for(const op of getAvailableJobOperations(s,catalog).filter(o=>o.riskTier!=='high_stakes')){
      const w=executeJobOperation(s,op.id,catalog,()=>.01);assert.ok(w.success&&w.passed,w.message);s=w.state;
    }
    if(job.rankTier>=18){const duty=getMinigamesForJob(job,catalog)[0];assert.ok(duty);const done=applyMinigameOutcome(s,{mode:'job',id:duty.id,title:duty.title,won:true,score:96},catalog,()=>.01);assert.ok(done.success,done.message);s=done.state;}
    const prior=s;s=ageUpYear(s,catalog,()=>.97);assert.equal(s.currentYear,prior.currentYear+1);assert.ok((s.lastBudget?.receipt?.lines.find(l=>l.sourceId==='salary')?.amount??0)>0);
    if(s.pendingPromotionOffer)s=deferPromotionReminder(s);if(s.pendingCareerMilestoneId)s=acknowledgeCareerCeremony(s,catalog);
    if(s.pendingEventId){const event=getEventById(catalog,s.pendingEventId,s)??s.pendingProceduralEvent;assert.ok(event);const choice=event.choices.find(c=>c.id.startsWith('div_fp_canon::'))??event.choices.find(c=>checkEventChoiceAvailable(s,c,catalog,event).eligible);assert.ok(choice);const r=resolveEventChoice(s,choice.id,catalog,()=>.97);assert.ok(r.success,r.message);s=r.state;}
    assert.ok(!s.pendingEventId&&!s.pendingPromotionOffer&&!s.pendingTransitionId&&!s.pendingCareerMilestoneId);
  }
  assert.equal(historicalApexGate(s,catalog).lock,undefined);return s;
}
function knownHistoricalChild(parent:CharacterState,id:string,name:string,age:number):CharacterState{
  // Explicit controlled existing family record, with known birth and residence site.
  return {...parent,relationships:[...parent.relationships,{id,name,role:'Child',species:'Human',speciesId:'human',alive:true,isChild:true,age,birthYear:parent.currentYear-age,
    affinity:85,birthPlanetId:parent.currentPlanetId,birthHomeworld:parent.homeworld,currentPlanetId:parent.currentPlanetId,currentHomeworld:parent.homeworld}]};
}
function assertHistoricalFounding(before:CharacterState,after:ReturnType<typeof executeGalacticDirective>,catalog:GameCatalog){
  const quote=getGalacticDirectivesForCharacter(before,catalog).find(d=>d.id==='diverge_timeline')!;assert.ok(quote.unlocked,quote.lockReason??'');assert.equal(quote.rewardCredits,0);
  assert.ok(after.success,after.message);assert.equal(before.credits-after.state.credits,quote.costCredits);assert.ok(after.state.galacticState?.activeAlternateEra);assert.equal(after.state.yearsInCurrentJob,0);
}
test('Preservation and actual adult succession retain crisis history without transferring sovereign command', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  const officer=await historicalFeatureOfficer(catalog,'age_of_rebellion','gcw_imp_army_1st_lt',false);
  const preserved = executeGalacticDirective(officer, 'preserve_faction_regime', catalog, () => 0.1);
  assert.equal(preserved.success, true,preserved.message);
  assert.equal(preserved.state.currentJobId,officer.currentJobId);
  const preserveQuote=getGalacticDirectivesForCharacter(officer,catalog).find(d=>d.id==='preserve_faction_regime')!;assert.equal(officer.credits-preserved.state.credits,preserveQuote.costCredits);
  assert.equal(executeGalacticDirective(preserved.state,'preserve_faction_regime',catalog,()=>.1).state,preserved.state);
  assert.equal(preserved.state.galacticState?.activeAlternateEra?.sovereignClaimed, false);
  const officerAttempt = advanceAlternateEraCrisis(preserved.state, 'diplomatic', catalog, () => 0.1);
  assert.equal(officerAttempt.success, false);
  assert.equal(officerAttempt.state, preserved.state);
  const ruler=knownHistoricalChild(await historicalFeatureOfficer(catalog,'age_of_rebellion','age_of_rebellion_imp_mythic_supreme_lord_admiral',true),'qa-child','Adult child',20);
  const divergence=executeGalacticDirective(ruler,'diverge_timeline',catalog,()=>.1);
  assertHistoricalFounding(ruler,divergence,catalog);
  const heir = continueAsChild(divergence.state, 'qa-child', catalog, () => 0.5);
  assert.equal(heir.success, true);
  assert.equal(heir.state.age, 20);
  assert.equal(heir.state.currentJobId, null);
  assert.equal(heir.state.galacticState?.activeAlternateEra?.id, divergence.state.galacticState?.activeAlternateEra?.id);
  const heirAttempt = advanceAlternateEraCrisis(heir.state, 'diplomatic', catalog, () => 0.1);
  assert.equal(heirAttempt.success, false);
  assert.equal(heirAttempt.state, heir.state);
  assert.notEqual(getTurnAdvisorHint(heir.state, catalog)?.title, 'Crisis Campaign Stage 1/3');
});

test('Feature 1 & 2: Tier XIII–XV Mythic Sovereign Powers and 3-Stage Alternate-Era Crisis Campaign', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  let state=knownHistoricalChild(await historicalFeatureOfficer(catalog,'age_of_rebellion','age_of_rebellion_imp_mythic_supreme_lord_admiral',true),'rel_child_ben','Ben',16);
  const div=executeGalacticDirective(state,'diverge_timeline',catalog,()=>.1);assertHistoricalFounding(state,div,catalog);
  // Fresh sovereign has no invented account or current-grade proof. Real
  // annual settlement funds the new account; no private money is transferred.
  const fresh=div.state;assert.equal(getMythicSovereignActions(fresh,catalog).length,7);assert.ok(getMythicSovereignActions(fresh,catalog).every(m=>!m.unlocked));
  function nextYear(n:CharacterState):CharacterState{const ready=readyReformation(n,catalog),next=ageUpYear(ready,catalog,()=>.97);assert.equal(next.currentYear,ready.currentYear+1);assert.equal(next.currentJobId,ready.currentJobId);assert.ok(next.sovereignTreasury?.history.some(r=>r.kind==='annual'&&r.year===next.currentYear));return readyReformation(next,catalog);}
  function fund(n:CharacterState,sourceId:string):CharacterState{for(let i=0;i<8&&!quoteSovereignPublicExpense(n,catalog,sourceId)?.eligible;i++)n=nextYear(n);assert.ok(quoteSovereignPublicExpense(n,catalog,sourceId)?.eligible,sourceId);return n;}
  let s=earnFoundedGrade(fresh,catalog);s=fund(s,'mythic:multi_system_concord');for(let i=0;i<6&&(s.sovereignTreasury?.balance.cash??0)<40000;i++)s=nextYear(s);assert.ok((s.sovereignTreasury?.balance.cash??0)>=40000);
  const local={id:'siege_test_1',eraId:s.eraId,planetId:'corellia',planetName:'Corellia',attackerFactionId:'rebel_alliance',defenderFactionId:s.factionId,warfrontProgress:60,intensity:80,blockadeActive:true,startedYear:s.currentYear,yearsActive:1};
  const distant={...local,id:'siege_unrelated',planetId:'naboo',planetName:'Naboo'};
  s={...s,activeSieges:[local,distant]};assert.equal(getTierAuthorityProfile(s,catalog).rankTier,15);
  const concord=executeMythicSovereignAction(s,'multi_system_concord',catalog,()=>.1);assert.ok(concord.success,concord.message);assert.equal(concord.state.credits,s.credits);assert.equal(s.sovereignTreasury!.balance.cash-concord.state.sovereignTreasury!.balance.cash,9000);assert.strictEqual(executeMythicSovereignAction(concord.state,'multi_system_concord',catalog).state,concord.state);s=concord.state;
  const heirInv=executeMythicSovereignAction(s,'dynastic_heir_investiture',catalog);assert.strictEqual(heirInv.state,s);assert.equal(s.heirAppointedTier??1,1);
  s={...s,activeSieges:[{...local,startedYear:s.currentYear},{...distant,startedYear:s.currentYear}]};
  const armada=executeMythicSovereignAction(s,'galactic_armada_mobilization',catalog);assert.ok(armada.success,armada.message);assert.equal(armada.state.credits,s.credits);assert.equal(s.sovereignTreasury!.balance.cash-armada.state.sovereignTreasury!.balance.cash,18000);assert.deepEqual(armada.state.activeSieges?.map(x=>x.id),['siege_unrelated']);assert.deepEqual(armada.state.ownedUniqueGear,s.ownedUniqueGear);s=armada.state;
  const activeEra=s.galacticState!.activeAlternateEra!;
  for(const unauthorized of [{...s,currentJobId:null,highestRankTier:20},{...s,factionId:'independent_civilian'},{...s,galacticState:{...s.galacticState!,activeAlternateEra:{...activeEra,preservedOnly:true,sovereignClaimed:false}}},{...s,pendingEventId:'unresolved-alert'},{...s,age:12}]){
   const blocked=advanceAlternateEraCrisis(unauthorized,'covert',catalog,()=>{throw Error('blocked RNG')});assert.equal(blocked.outcome,'blocked');assert.strictEqual(blocked.state,unauthorized);
  }
  // Each actual stage consumes public cost once per year; advance through real
  // annuals and preserve no private reward, flagship or inherited office.
  for(const [idx,approach,cost] of [[1,'covert',4500],[2,'diplomatic',7500],[3,'military',12000]] as const){
   if(idx>1)s=nextYear(s);s=fund(s,`crisis:${activeEra.id}:stage:${idx}`);
   const before=s,result=advanceAlternateEraCrisis(s,approach,catalog,()=>.1);assert.ok(result.success,result.message);s=result.state;
   assert.equal(s.credits,before.credits);assert.equal(before.sovereignTreasury!.balance.cash-s.sovereignTreasury!.balance.cash,cost);assert.equal(s.galacticState!.activeAlternateEra!.crisisCampaign?.stage,idx);assert.deepEqual(s.ownedUniqueGear,before.ownedUniqueGear);
   assert.strictEqual(advanceAlternateEraCrisis(s,'covert',catalog,()=>{throw Error('repeat RNG')}).state,s);
  }
  const campaign=s.galacticState?.activeAlternateEra?.crisisCampaign;assert.equal(campaign?.stage,3);assert.equal(campaign?.status,'resolved');assert.ok(campaign?.rewardTitle?.includes('Crisis settlement'));assert.equal(campaign?.rewardAssetName,undefined);
  const hof=buildHallOfFameEntry(s,catalog,5000);assert.equal(hof.highestRankTier,15);
  const heirRes=continueAsChild(s,'rel_child_ben',catalog,()=>.5);assert.ok(heirRes.success);assert.equal(heirRes.state.highestRankTier,1);assert.equal(heirRes.state.currentJobId,null);assert.equal(getTierAuthorityProfile(heirRes.state,catalog).effectiveAuthorityTier,0);assert.equal(heirRes.state.sovereignTreasury,undefined);

  // Tier 20 Sovereign unlocks all 7 Mythic Powers & Tier 18-20 Dynastic Succession Laws
  const p20=knownHistoricalChild(await historicalFeatureOfficer(catalog,'age_of_rebellion','gcw_imp_pol_grand_vizier_t20',true),'rel_child_ben','Ben',16);
  const founded20=executeGalacticDirective(p20,'diverge_timeline',catalog,()=>.1);assertHistoricalFounding(p20,founded20,catalog);
  const t20State=nextYear(founded20.state);
  const mythicAll = getMythicSovereignActions(t20State, catalog);
  assert.equal(mythicAll.length, 7);
  assert.ok(mythicAll.find(m=>m.id==='multi_system_concord')?.unlocked);assert.ok(!mythicAll.find(m=>m.id==='dynastic_heir_investiture')?.unlocked);assert.ok(!mythicAll.find(m=>m.id==='transcendent_eternal_pax')?.unlocked,'new grade needs actual earned current proof');

  const lawRes = enactDynasticSuccessionLaw(t20State, 'syndicate_bloodline_pact', catalog);
  assert.equal(lawRes.success, true);
  assert.equal(lawRes.state.dynasticSuccessionLaw, 'syndicate_bloodline_pact');
  assert.equal(lawRes.state.heirAppointedTier,1);
  assert.equal(lawRes.state.credits,t20State.credits-32000);assert.equal(lawRes.state.actionsRemaining,t20State.actionsRemaining-1);assert.deepEqual(lawRes.state.sovereignTreasury,t20State.sovereignTreasury);assert.deepEqual(lawRes.state.stats,t20State.stats);

  const autoHeir = continueAsChild(lawRes.state, 'rel_child_ben', catalog, () => 0.5);
  assert.equal(autoHeir.success, true);
  assert.equal(autoHeir.state.highestRankTier,1,'A constitutional family record grants no automatic government grade');assert.equal(autoHeir.state.currentJobId,null);assert.equal(getTierAuthorityProfile(autoHeir.state,catalog).effectiveAuthorityTier,0);assert.equal(autoHeir.state.sovereignTreasury,undefined);
});

test('Feature 3 & 4: actual public diplomacy & locally scoped war-driven economy', async () => {
  const catalog=await loadFullEraCatalog('reign_of_empire');
  const opts=buildReplayLaunchOptions('sovereign_emperor',774032,'standard','Mon Organa',{situation:'established'});assert.ok(opts);
  const state=createCharacter(catalog,opts,()=>.44);
  const target=catalog.eras.find(e=>e.id===state.eraId)!.activeFactions.find(id=>id!==state.factionId&&id!=='independent_civilian'&&catalog.factions.some(f=>f.id===id))!;assert.ok(target);
  const option=(s:typeof state,id:'trade_pact'|'declare_war'|'ceasefire')=>getFactionDiplomacyOptions(s,target,catalog).find(o=>o.id===id)!;
  assert.ok(getFactionDiplomacyOptions(state,target,catalog).length>=3);
  assert.equal(option(state,'trade_pact').unlocked,false,'No invented bilateral consent');
  const prepared=createDiplomaticSummitSession(state,catalog,target,'hyperlane_free_trade_accord',[],()=>.75);assert.ok(prepared.session,prepared.error??'');
  const concluded=autoResolveDiplomaticSummit(prepared.session,state,catalog,()=>.99);
  const ratified=commitDiplomaticSummitOutcome(state,catalog,concluded,()=>.99);assert.ok(ratified.success,ratified.message);
  const trade=option(ratified.state,'trade_pact');assert.ok(trade.unlocked,trade.lockReason??'');
  const pact=executeFactionDiplomacy(ratified.state,target,'trade_pact',catalog,undefined,trade.signature);assert.ok(pact.success,pact.message);
  assert.equal(localDiplomaticPacts(pact.state,state.currentPlanetId,catalog)[target],'trade_pact');
  const modsPeace=getWarAndDiplomacyEconomyModifiers(pact.state,state.currentPlanetId,catalog);assert.equal(modsPeace.activeTradePacts,1);assert.ok(modsPeace.commerceStockMultiplier>1);assert.ok(modsPeace.legalCargoMultiplier>1);
  const spicePeace=getPlanetCommodityQuotes(pact.state,state.currentPlanetId,catalog).find(q=>q.commodityId==='spice_ryll')!;
  // Same original year/seed, independent real unilateral war policy at the verified governing seat.
  const warOption=option(state,'declare_war');assert.ok(warOption.unlocked,warOption.lockReason??'');
  const war=executeFactionDiplomacy(state,target,'declare_war',catalog,undefined,warOption.signature);assert.ok(war.success,war.message);assert.equal(localDiplomaticPacts(war.state,state.currentPlanetId,catalog)[target],'war');assert.deepEqual(war.state.galacticState?.diplomaticPacts,state.galacticState?.diplomaticPacts);
  const modsWar=getWarAndDiplomacyEconomyModifiers(war.state,state.currentPlanetId,catalog);assert.equal(modsWar.activeWars,1);assert.ok(modsWar.defenseStockMultiplier>1);assert.ok(modsWar.contrabandPriceMultiplier>1);
  const spiceWar=getPlanetCommodityQuotes(war.state,state.currentPlanetId,catalog).find(q=>q.commodityId==='spice_ryll')!;assert.ok(spiceWar.price>spicePeace.price,`Wartime local contraband (${spiceWar.price}) > peace (${spicePeace.price})`);
  const unrelated=catalog.planets.find(p=>p.id!==state.currentPlanetId)!.id;assert.equal(getWarAndDiplomacyEconomyModifiers(war.state,unrelated,catalog).activeWars,0);assert.equal(getWarAndDiplomacyEconomyModifiers(pact.state,unrelated,catalog).activeTradePacts,0);assert.equal(getWarAndDiplomacyEconomyModifiers(war.state).activeWars,0);
  assert.equal(war.state.credits,state.credits);assert.equal(pact.state.credits,state.credits);assert.deepEqual(war.state.galacticState?.planetControlOverrides,state.galacticState?.planetControlOverrides);
  assert.equal(option(war.state,'ceasefire').unlocked,false,'No changing the local policy repeatedly in one year');
  const next=ageUpYear(war.state,catalog,()=>.99);assert.equal(next.currentYear,state.currentYear+1);
  const ceaseOption=option(next,'ceasefire');assert.ok(ceaseOption.unlocked,ceaseOption.lockReason??'');
  const ceased=executeFactionDiplomacy(next,target,'ceasefire',catalog,undefined,ceaseOption.signature);assert.ok(ceased.success,ceased.message);assert.equal(localDiplomaticPacts(ceased.state,next.currentPlanetId,catalog)[target],'ceasefire');assert.deepEqual(ceased.state.galacticState?.diplomaticPacts,next.galacticState?.diplomaticPacts);assert.equal(getWarAndDiplomacyEconomyModifiers(ceased.state,next.currentPlanetId,catalog).activeWars,0);assert.equal(ceased.state.credits,next.credits);
});

test('Feature 5: Everyday Life (Housing Tiers, Youth Tracks, Spouse Career Income, Med-Bay Bacta vs Cybernetic)', async () => {
  const catalog = await loadFullEraCatalog('late_republic');
  let child = createCharacter(catalog, {
    name: 'Ahsoka-Style Youth',
    eraId: 'late_republic',
    speciesId: 'togruta',
    factionId: 'independent',
  });
  child = { ...child, age: 10, credits: 25000 };

  const yRes = selectYouthTrack(child, 'core_university');
  assert.equal(yRes.success, true);
  assert.equal(getYouthTrackById(yRes.state.youthTrackId)?.id, 'core_university');

  const intellectBefore = yRes.state.stats.intellect;
  const aged = ageUpYear(yRes.state, catalog, () => 0.5);
  assert.ok(
    aged.stats.intellect >= intellectBefore + 3,
    'Youth Preparatory Academy grants annual Intellect growth on ageUpYear'
  );

  // The preceding real youth year can open an age-appropriate decision.
  // Do not artificially turn that interrupted child into a 26-year-old or
  // bypass its pending decision just to exercise independent adult housing.
  const adultBase = createCharacter(catalog, {
    name: 'Talia Household QA', eraId: 'late_republic', speciesId: 'togruta',
    factionId: 'independent', startingAge: 26,
  }, () => 0.5);
  let adult: CharacterState = {
    ...adultBase,
    credits: 80000,
    actionsRemaining: 4,
    stats: { ...adultBase.stats, health: 60 },
    relationships: [
      ...adultBase.relationships,
      {
        id: 'rel_spouse_1',
        name: 'Talia Vos',
        role: 'Spouse',
        species: 'Human',
        affinity: 88,
        married: true,
        age: 26,
        alive: true,
        currentPlanetId: adultBase.currentPlanetId,
        currentHomeworld: adultBase.homeworld,
      },
    ],
  };

  const spouseInfo = getSpouseCareerInfo(adult);
  assert.ok(spouseInfo && spouseInfo.annualIncome > 0, 'Spouse generates realistic household income');
  const econSingle = getAnnualEconomyBreakdown({ ...adult, relationships: [] }, catalog);
  const econMarried = getAnnualEconomyBreakdown(adult, catalog);
  assert.ok(
    econMarried.net > econSingle.net,
    `Married annual net (${econMarried.net}) exceeds single (${econSingle.net}) via spouse shared income`
  );

  const spouseLine = getAnnualEconomyBreakdown(adult, catalog, true).receipt.lines.find(l=>l.sourceId==='spouse-income');
  const settledHousehold = ageUpYear(adult, catalog, () => 0.5);
  assert.ok(spouseLine && spouseLine.amount > 0);
  assert.equal(settledHousehold.lastBudget?.receipt?.lines.find(l=>l.sourceId==='spouse-income')?.amount,spouseLine.amount);

  const busy = {...adult,pendingEventId:'qa-pending-decision'};
  const denied = selectHousingTier(busy,'core_spire');
  assert.equal(denied.success,false);
  assert.equal(denied.state,busy);
  const hRes = selectHousingTier(adult, 'core_spire');
  assert.equal(hRes.success, true,hRes.message);
  const tier=getHousingTierById(hRes.state.housingTierId);
  assert.equal(tier.id, 'core_spire');
  assert.equal(adult.credits-hRes.state.credits,Math.round(tier.annualCost*.25));
  assert.equal(hRes.state.realEstate?.properties.length??0,0,'An independent tier does not manufacture a property deed');
  adult = hRes.state;
  const econAfterHouse = getAnnualEconomyBreakdown(adult, catalog);
  assert.ok(
    econAfterHouse.assetUpkeep > econMarried.assetUpkeep,
    `Core Spire housing raises annual housing/asset upkeep (${econAfterHouse.assetUpkeep} > ${econMarried.assetUpkeep})`
  );

  const injury = createInjuryForCharacter(adult, () => 0.2);
  adult = { ...adult, activeInjury: injury };
  const cyberRes = applyMedicalTreatment(adult, 'cybernetic_prosthetic');
  assert.equal(cyberRes.success, true);
  assert.equal(cyberRes.state.activeInjury, null, 'Injury cleared after Cybernetic treatment');
  assert.ok(cyberRes.state.stats.combat > adult.stats.combat, 'Cybernetic prosthetic boosts Combat');
  assert.ok(cyberRes.state.stats.intellect > adult.stats.intellect, 'Cybernetic prosthetic boosts Intellect');

  const bactaState: CharacterState = {
    ...adult,
    activeInjury: injury,
    credits: 50000,
    stats: { ...adult.stats, health: 55 },
  };
  const bactaRes = applyMedicalTreatment(bactaState, 'bacta_therapy');
  assert.equal(bactaRes.success, true);
  assert.equal(bactaRes.state.activeInjury, null);
  assert.ok(bactaRes.state.stats.health > bactaState.stats.health, 'Bacta tank restores health');
});

test('Feature 6: 5-Slot Save Profiles & JSON Backup/Restore with legacy compatibility', async () => {
  const mock = installMockLocalStorage();
  try {
    const catalog = await loadFullEraCatalog('clone_wars');
    const c1 = createCharacter(catalog, {
      name: 'Slot One Hero',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
    });
    const c2 = createCharacter(catalog, {
      name: 'Slot Two Smuggler',
      eraId: 'clone_wars',
      speciesId: 'twilek',
      factionId: 'independent',
    });

    setActiveSaveSlotId('slot_1');
    saveGameState(c1, 'slot_1');
    setActiveSaveSlotId('slot_2');
    saveGameState(c2, 'slot_2');

    const slots = listSaveSlots(catalog);
    assert.equal(slots.length, 5);
    assert.equal(slots[0].characterName, 'Slot One Hero');
    assert.equal(slots[1].characterName, 'Slot Two Smuggler');
    assert.equal(slots[2].isEmpty, true);

    const loaded1 = loadGameState('slot_1');
    assert.equal(loaded1?.name, 'Slot One Hero');

    const jsonText = exportCharacterSaveJson(c1);
    const imported = importGameStateFromJson(jsonText, 'slot_3');
    assert.equal(imported.success, true);
    assert.equal(imported.state?.name, 'Slot One Hero');
    assert.equal(loadGameState('slot_3')?.name, 'Slot One Hero');

    deleteSaveSlot('slot_2');
    assert.equal(loadGameState('slot_2'), null);
    assert.equal(loadGameState('slot_1')?.name, 'Slot One Hero');

    // clearGameState wipes ONLY the active slot (slot_1) and preserves slot_3
    setActiveSaveSlotId('slot_1');
    clearGameState();
    assert.equal(loadGameState('slot_1'), null, 'clearGameState clears active slot_1');
    assert.equal(loadGameState('slot_3')?.name, 'Slot One Hero', 'clearGameState preserves other slots');
  } finally {
    mock.restore();
  }
});

test('More Fixes: Dynasty inherits alternate timeline, Holo-Net News IDs are 100% valid, youth track clears at 18, and self-faction war is ignored', async () => {
  // 1. Validate every eraId and preferredPlanetId inside holoNetNews.ts
  const [erasRaw, planetsRaw, hnSource] = await Promise.all([
    fs.readFile(path.resolve(process.cwd(), 'src/data/eras.json'), 'utf-8'),
    fs.readFile(path.resolve(process.cwd(), 'public/data/planets.json'), 'utf-8'),
    fs.readFile(path.resolve(process.cwd(), 'src/engine/holoNetNews.ts'), 'utf-8'),
  ]);
  const validEras = new Set((JSON.parse(erasRaw) as Array<{ id: string }>).map((e) => e.id));
  const validPlanets = new Set((JSON.parse(planetsRaw) as Array<{ id: string }>).map((p) => p.id));

  for (const m of hnSource.matchAll(/eraIds:\s*\[([^\]]+)\]/g)) {
    for (const id of [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])) {
      assert.ok(validEras.has(id), `Invalid Holo-Net eraId: ${id}`);
    }
  }
  for (const m of hnSource.matchAll(/preferredPlanetIds:\s*\[([^\]]+)\]/g)) {
    for (const id of [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1])) {
      assert.ok(validPlanets.has(id), `Invalid Holo-Net planetId: ${id}`);
    }
  }

  // 2. Dynasty continuation preserves parent's galacticState (alternate era & pacts)
  const catalog = await loadFullEraCatalog('late_republic');
  const parent=knownHistoricalChild(await historicalFeatureOfficer(catalog,'late_republic','lr_rep_supreme_chancellor_t15',true),'rel_dyn_child','Kira',17);
  const div=executeGalacticDirective(parent,'diverge_timeline',catalog,()=>.1,{scenarioId:'div_lr_reformed_republic'});assertHistoricalFounding(parent,div,catalog);
  const heir = continueAsChild(div.state, 'rel_dyn_child', catalog, () => 0.5);
  assert.equal(heir.success, true);
  assert.equal(
    heir.state.galacticState?.timelineMode,
    'divergent',
    'Heir inherits divergent timeline mode'
  );
  assert.equal(
    heir.state.galacticState?.activeAlternateEra?.id,
    div.state.galacticState?.activeAlternateEra?.id,
    'Heir inherits active alternate era'
  );

  // 3. Youth track stipend shows in economy breakdown under 18 and clears cleanly at age 18
  assert.equal(heir.state.age,17);assert.equal(heir.state.currentJobId,null);assert.equal(getTierAuthorityProfile(heir.state,catalog).effectiveAuthorityTier,0);
  const hustler = selectYouthTrack(heir.state, 'outer_rim_hustle');
  assert.equal(hustler.success, true);
  const youthEcon = getAnnualEconomyBreakdown(hustler.state, catalog);
  assert.equal(youthEcon.receipt.lines.find(l=>l.sourceId==='youth-track')?.amount,650,'Actual youth track stipend, separate from household net costs');
  const turnedAdult = ageUpYear(hustler.state, catalog, () => 0.5);
  assert.equal(turnedAdult.age, 18);
  assert.equal(turnedAdult.youthTrackId, null, 'youthTrackId clears automatically at age 18');

  // 4. Self-faction diplomatic war entry is ignored if player switches into that faction
  const selfWarState: CharacterState = {
    ...div.state,
    factionId: 'hutt_cartel',
    galacticState: {
      ...div.state.galacticState!,
      diplomaticPacts: { hutt_cartel: 'war' },
    },
  };
  const selfMods = getWarAndDiplomacyEconomyModifiers(selfWarState);
  assert.equal(selfMods.activeWars, 0, 'Self-faction war pact is ignored in war economy modifiers');
});

test('Gameplay Polish: Safe +5 Yr Fast-Forward auto-pauses at Coming of Age / transitions, Yearly Galactic Opportunities resolve cleanly, and Turn Advisor surfaces injuries & youth tracks', async () => {
  const catalog = await loadFullEraCatalog('late_republic');
  let youth = createCharacter(catalog, {
    name: 'Ezra-Style Youth',
    eraId: 'late_republic',
    speciesId: 'human',
    factionId: 'galactic_republic',
  });
  youth = {
    ...youth,
    age: 15,
    currentYear: -35,
    credits: 5000,
    actionsRemaining: 3,
    stats: { ...youth.stats, health: 90 },
  };

  // 1. Turn Advisor recommends selecting a Youth Focus Track when age 6-17 and unset
  const youthHint = getTurnAdvisorHint(youth, catalog);
  assert.ok(youthHint && /Youth Focus/i.test(youthHint.title), 'Advisor prompts unselected Youth Focus Track');

  // 2. Yearly Galactic Opportunity generates a youth-tailored micro-encounter & resolves cleanly
  const opp = getYearlyGalacticOpportunity(youth, catalog);
  assert.ok(opp, 'Yearly Galactic Opportunity generated for active year');
  const oppRes = resolveGalacticOpportunity(youth, opp.id, opp.choices[0].id, catalog, () => 0.1);
  assert.equal(oppRes.success, true);
  assert.equal(oppRes.state.lastOpportunityYear, youth.currentYear);
  assert.equal(
    getYearlyGalacticOpportunity(oppRes.state, catalog),
    null,
    'Resolved opportunity does not repeat in the same year'
  );

  // 3. Safe +5 Yr Fast-Forward from Age 15 auto-pauses early at Age 16 (Coming of Age) or an event
  const ff = fastForwardYears(oppRes.state, 5, catalog, () => 0.99);
  assert.ok(ff.yearsAdvanced >= 1 && ff.yearsAdvanced <= 4, `Auto-paused cleanly after ${ff.yearsAdvanced} yr (${ff.stopReason})`);
  assert.equal(ff.stoppedEarly, true, `Expected early pause, got: ${ff.stopReason}`);
  assert.ok(
    ff.state.age === 16 ||
      Boolean(ff.state.pendingEventId) ||
      Boolean(ff.state.pendingTransitionId) ||
      Boolean(ff.state.activeInjury) ||
      ff.state.stats.health <= 38,
    `Stopped early with valid reason: ${ff.stopReason} (age=${ff.state.age})`
  );

  // 4. Turn Advisor prioritizes Active Injury alert over generic tips
  const injured: CharacterState = {
    ...ff.state,
    age: 24,
    activeInjury: createInjuryForCharacter(ff.state, () => 0.2),
  };
  const injHint = getTurnAdvisorHint(injured, catalog);
  assert.ok(injHint && injHint.tone === 'red' && /Active Injury/i.test(injHint.title));
});

test('Star Wars Music Engine & Planet Ambience: 24 authentic Star Wars themes, adaptive era/faction/Force score, and 5 planet soundscape biomes', () => {
  const mock = installMockLocalStorage();
  try {
    assert.equal(STAR_WARS_TRACKS.length, 24);
    const ids = STAR_WARS_TRACKS.map((t) => t.id);
    assert.deepEqual(ids, [
      'main_title',
      'force_theme',
      'imperial_march',
      'duel_of_the_fates',
      'cantina_band',
      'across_the_stars',
      'mandalorian_theme',
      'battle_of_the_heroes',
      'throne_room',
      'yodas_theme',
      'rogue_one_hope',
      'march_of_the_resistance',
      'princess_leias_theme',
      'the_asteroid_field',
      'han_solo_and_the_princess',
      'luke_and_leia',
      'parade_of_the_ewoks',
      'the_forest_battle',
      'victory_celebration',
      'anakins_theme',
      'love_pledge_and_the_arena',
      'anakins_betrayal',
      'reys_theme',
      'the_jedi_steps',
    ]);

    for (const track of STAR_WARS_TRACKS) {
      assert.ok(track.leadNotes.length >= 16, `${track.id} has full lead melody`);
      assert.ok(track.harmonyNotes.length >= 8, `${track.id} has full harmony accompaniment`);
      assert.ok(
        Array.isArray(track.audioUrls) && track.audioUrls.length >= 2,
        `${track.id} has primary and backup movie OST audio stream URLs`
      );
      for (const url of track.audioUrls) {
        assert.match(url, /^https:\/\/archive\.org\/download\/.+\.mp3$/, `${track.id} URL is a valid MP3 stream`);
      }
      assert.ok(track.composer.length > 0, `${track.id} has composer credit`);
      assert.ok(track.filmSource.length > 0, `${track.id} has film soundtrack source credit`);
    }

    // Default playback mode is actual movie OST ('movie_ost')
    assert.equal(getMusicPlaybackMode(), 'movie_ost');
    setMusicPlaybackMode('holo_synth');
    assert.equal(getMusicPlaybackMode(), 'holo_synth');
    setMusicPlaybackMode('movie_ost');
    assert.equal(getMusicPlaybackMode(), 'movie_ost');

    // Custom audio file override per track
    assert.equal(getCustomTrackAudioName('main_title'), null);
    setCustomTrackAudioFile('main_title', 'https://example.com/custom_main_title.mp3', 'custom_main_title.mp3');
    assert.equal(getCustomTrackAudioName('main_title'), 'custom_main_title.mp3');
    clearCustomTrackAudioFile('main_title');
    assert.equal(getCustomTrackAudioName('main_title'), null);

    assert.equal(PLANET_AMBIENCE_BIOMES.length, 5);
    assert.equal(resolvePlanetAmbienceBiome('tatooine'), 'desert_wind');
    assert.equal(resolvePlanetAmbienceBiome('mustafar'), 'volcanic_forge');
    assert.equal(resolvePlanetAmbienceBiome('kamino'), 'ocean_rain');
    assert.equal(resolvePlanetAmbienceBiome('dagobah'), 'force_forest');
    assert.equal(resolvePlanetAmbienceBiome('coruscant'), 'ecumenopolis');

    // Adaptive scoring rules across all 12 themes
    assert.equal(resolveAdaptiveStarWarsTrack({ phase: 'title' }), 'main_title');
    assert.equal(resolveAdaptiveStarWarsTrack({ phase: 'gameover' }), 'throne_room');
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'reign_of_the_empire',
        factionId: 'galactic_empire',
      }),
      'imperial_march'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'high_republic',
        factionId: 'jedi_order',
        forceSensitive: true,
        forceAlignment: 65,
      }),
      'force_theme'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'galactic_civil_war',
        factionId: 'hutt_cartel',
      }),
      'cantina_band'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'late_republic',
        factionId: 'galactic_republic',
      }),
      'across_the_stars'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'clone_wars',
        factionId: 'galactic_republic',
        inCombatOrCrisis: true,
      }),
      'battle_of_the_heroes'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'old_republic',
        factionId: 'galactic_republic',
        inCombatOrCrisis: true,
      }),
      'duel_of_the_fates'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'new_republic',
        factionId: 'mandalorian_clans',
      }),
      'mandalorian_theme'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'reign_of_the_empire',
        factionId: 'independent',
        inquisitorScrutiny: 65,
      }),
      'rogue_one_hope'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'rise_of_the_first_order',
        factionId: 'resistance',
      }),
      'march_of_the_resistance'
    );
    assert.equal(
      resolveAdaptiveStarWarsTrack({
        phase: 'playing',
        eraId: 'new_jedi_order',
        factionId: 'jedi_order',
        forceOrderTitle: 'Jedi Grand Master',
      }),
      'yodas_theme'
    );

    // Holo-Jukebox persistence and cycling
    setSelectedMusicTrack('auto');
    setMusicContext({
      phase: 'playing',
      eraId: 'reign_of_the_empire',
      factionId: 'galactic_empire',
      inquisitorScrutiny: 0,
    });
    assert.equal(getActivePlayingTrack().id, 'imperial_march');

    setSelectedMusicTrack('cantina_band');
    assert.equal(getSelectedMusicTrack(), 'cantina_band');
    assert.equal(getActivePlayingTrack().id, 'cantina_band');

    const next = stepNextMusicTrack();
    assert.equal(next, 'across_the_stars');

    setMusicVolume(0.8);
    assert.equal(getMusicVolume(), 0.8);
  } finally {
    mock.restore();
  }
});

test('Feature 4 & 6: Jedi Trials, Sith Rule of Two, Inquisitorius Scrutiny & Hidden Path, and Interactive Galactic Senate Floor Votes', async () => {
  const catalog = await loadFullEraCatalog('reign_of_empire');
  let jediSurvivor = createCharacter(catalog, {
    name: 'Kanan-Style Survivor',
    eraId: 'reign_of_empire',
    speciesId: 'human',
    factionId: 'independent_civilian',
    forceSensitive: true,
  });
  jediSurvivor = {
    ...jediSurvivor,
    age: 26,
    credits: 30000,
    actionsRemaining: 10,
    forceLevel: 72,
    forceAlignment: 45,
    stats: {
      health: 90,
      morale: 88,
      intellect: 82,
      combat: 84,
      charisma: 80,
    },
  };

  // 1. Hostile purge era detection & Inquisitorius Scrutiny
  const purge = isForcePurgeOrHostileContext(jediSurvivor);
  assert.equal(purge.hostile, true, 'Reign of the Empire is hostile to unaligned Light Force users');
  const initFp = ensureForcePathState(jediSurvivor);
  assert.ok(initFp.inquisitorScrutiny >= 20, 'Starts with baseline Inquisitorius Scrutiny in Reign of the Empire');

  // 2. Walk the Hidden Path reduces Scrutiny and increments saved refugees
  const pathRes = executeForcePathAction(jediSurvivor, 'walk_hidden_path', catalog, () => 0.2);
  assert.equal(pathRes.success, true);
  assert.equal(pathRes.state.forcePathState?.hiddenPathSavedCount, 1);
  assert.equal(pathRes.state.forcePathState?.concealedSignature, true);

  // 3. Pass all 4 Canonical Jedi Trials to achieve Jedi Master / Jedi Grand Master
  assert.equal(JEDI_TRIALS_CATALOG.length, 4);
  let stateAfterTrials = pathRes.state;
  for (const trial of JEDI_TRIALS_CATALOG) {
    const tr = executeForcePathAction(stateAfterTrials, 'attempt_jedi_trial', catalog, () => 0.5, {
      trialId: trial.id,
    });
    assert.equal(tr.success, true, `Expected to pass ${trial.id}`);
    stateAfterTrials = tr.state;
  }
  assert.equal(stateAfterTrials.forcePathState?.completedJediTrialIds.length, 4);
  assert.ok(
    stateAfterTrials.forcePathState?.jediOrderTitle === 'Jedi Master' ||
      stateAfterTrials.forcePathState?.jediOrderTitle === 'Jedi Grand Master'
  );

  // 4. Sith Rule of Two pledge, secret apprentice, and challenging Sith Master for Dark Lord mantle
  const pledge = executeForcePathAction(
    { ...stateAfterTrials, actionsRemaining: 5 },
    'pledge_rule_of_two',
    catalog,
    () => 0.1
  );
  assert.equal(pledge.success, true);
  assert.equal(pledge.state.forcePathState?.sithRuleRole, 'Rule of Two Apprentice');
  assert.ok(pledge.state.forcePathState?.sithMasterName);

  const secretApp = executeForcePathAction(pledge.state, 'recruit_secret_apprentice', catalog, () => 0.2);
  assert.equal(secretApp.success, true);
  assert.ok(secretApp.state.forcePathState?.secretApprenticeName);

  const darkLord = executeForcePathAction(secretApp.state, 'challenge_sith_master', catalog, () => 0.9);
  assert.equal(darkLord.success, true);
  assert.equal(darkLord.state.forcePathState?.sithRuleRole, 'Dark Lord of the Sith');

  // 5. Interactive Galactic Senate & Moff Council floor lobbying and Roll Call Vote
  const chamber0 = ensureSenateChamberState(darkLord.state, catalog);
  assert.ok(chamber0.activeBill, 'Active floor bill is generated');
  const startSupport = chamber0.activeBill!.supportPct;

  const persuaded = executeSenateLobbyAction(
    { ...darkLord.state, actionsRemaining: 5 },
    'persuade_delegation',
    catalog,
    () => 0.5
  );
  assert.equal(persuaded.success, true);
  assert.ok(
    persuaded.state.senateChamberState!.activeBill!.supportPct > startSupport,
    'Persuading delegation increases Aye support when stance is Aye'
  );

  const bribed = executeSenateLobbyAction(persuaded.state, 'bribe_bloc', catalog, () => 0.5);
  assert.equal(bribed.success, true);

  const rollVote = executeSenateLobbyAction(bribed.state, 'call_roll_vote', catalog, () => 0.8);
  assert.equal(rollVote.success, true, 'Coalition wins roll call vote after lobbying');
  assert.equal(rollVote.state.senateChamberState?.history.length, 1);
  assert.ok(
    (rollVote.state.senateChamberState?.annualSenateStipendBonus ?? 0) >= 600,
    'Winning floor vote grants permanent +600 cr/yr Senate stipend'
  );
});

test('Personal Droid Workshop, Exotic Creatures, Cantina & Syndicate Venue Empire, and Force Ghost & Holocron Multi-Generation Dynasty Legacy', async () => {
  const catalog = await loadFullEraCatalog('new_republic');
  assert.equal(DROID_WORKSHOP_CATALOG.length, 5);
  assert.equal(EXOTIC_CREATURES_CATALOG.length, 6);
  assert.equal(VENUE_EMPIRE_CATALOG.length, 4);

  let founder = createCharacter(catalog, {
    name: 'Master Cassian Skywalker',
    eraId: 'new_republic',
    speciesId: 'human',
    factionId: 'new_republic',
    forceSensitive: true,
  });
  founder = {
    ...founder,
    age: 38,
    credits: 65000,
    actionsRemaining: 10,
    forceSensitive: true,
    forceLevel: 74,
    forceAlignment: 55,
    learnedForcePowerIds: ['force_push', 'mind_trick'],
    relationships: [
      ...founder.relationships,
      {
        id: 'rel_heir_holocron',
        name: 'Jaina Skywalker',
        role: 'Child',
        species: 'Human',
        affinity: 95,
        isChild: true,
        age: 18,
        birthYear: founder.currentYear - 18,
        speciesId: 'human',
      },
    ],
  };

  // 1. Assemble an R-Series Astromech, upgrade to Mk II, and run terminal slicing task
  const builtDroid = buildOrPurchaseCustomDroid(founder, 'astromech_r_series', 'R2-K9');
  assert.equal(builtDroid.state.customDroids?.length, 1);
  assert.equal(builtDroid.state.customDroids?.[0].designation, 'R2-K9');
  assert.equal(builtDroid.state.customDroids?.[0].markLevel, 1);

  const droidId = builtDroid.state.customDroids![0].id;
  const upgradedDroid = upgradeCustomDroid(builtDroid.state, droidId);
  assert.equal(upgradedDroid.state.customDroids?.[0].markLevel, 2);

  const afterTask = executeCustomDroidTask(upgradedDroid.state, droidId, 'slice_terminal');
  assert.ok(afterTask.state.credits > upgradedDroid.state.credits);
  assert.equal(afterTask.state.customDroids?.[0].memoryYearsIntact, 2);

  // 2. Tame and bond with an Exotic Loth-Cat
  const tamed = tameExoticCreature(afterTask.state, 'loth_cat');
  assert.equal(tamed.state.tamedCreatures?.length, 1);
  assert.equal(tamed.state.tamedCreatures?.[0].speciesId, 'loth_cat');
  const creatureId = tamed.state.tamedCreatures![0].id;
  const bonded = bondWithExoticCreature(tamed.state, creatureId);
  assert.equal(bonded.state.tamedCreatures?.[0].bondLevel, 60);

  // 3. Purchase a Spaceport Cantina, upgrade security, cycle operating policy, and host a gala
  const bizJob=catalog.jobs.find(j=>j.id.endsWith('_civ_business_owner')&&j.era.includes(bonded.state.eraId))!;
  assert.ok(bizJob);
  const hired=applyForJob(bonded.state,bizJob.id,catalog);
  assert.ok(hired.success,hired.message);
  const gate=getVenuePurchaseOffer(hired.state,'spaceport_cantina',catalog);
  assert.equal(acquireVenueBusiness(hired.state,'spaceport_cantina',catalog).state,hired.state);
  const capital=gate.cost+1600+1000;
  const funded=transferBusinessCapital(hired.state,catalog,'contribute',capital);
  assert.ok(funded.success,funded.message);
  assert.equal(funded.state.credits,hired.state.credits-capital);
  const venueBought = acquireVenueBusiness(funded.state, 'spaceport_cantina',catalog);
  assert.equal(venueBought.state.credits,funded.state.credits);
  assert.equal(venueBought.state.businessEmpire!.treasury!.cash,funded.state.businessEmpire!.treasury!.cash-gate.cost);
  assert.equal(venueBought.state.ownedVenues?.length, 1);
  const venueId = venueBought.state.ownedVenues![0].id;
  const baseProfit = computeVenueAnnualNetProfit(venueBought.state.ownedVenues![0]);

  const secUp = manageVenueBusiness(venueBought.state, venueId, 'upgrade_security',catalog);
  assert.equal(secUp.state.ownedVenues?.[0].securityTier, 2);
  assert.equal(secUp.state.credits,venueBought.state.credits);
  assert.equal(secUp.state.businessEmpire!.treasury!.cash,venueBought.state.businessEmpire!.treasury!.cash-1600);
  const policyUp = manageVenueBusiness(secUp.state, venueId, 'cycle_policy',catalog);
  assert.equal(policyUp.state.ownedVenues?.[0].operatingPolicy, 'high_roller');
  const upgradedProfit = computeVenueAnnualNetProfit(policyUp.state.ownedVenues![0]);
  assert.ok(upgradedProfit > baseProfit, 'Security & High-Roller policy boost net annual venue profit');

  const gala = manageVenueBusiness(policyUp.state, venueId, 'host_special_event',catalog);
  assert.equal(gala.state.credits,policyUp.state.credits,'Corporate gala is not paid twice as wallet income');
  assert.equal(gala.state.businessEmpire!.treasury!.cash,policyUp.state.businessEmpire!.treasury!.cash,'Gala receipts settle annually, not immediately');
  assert.equal(gala.state.actionsRemaining,policyUp.state.actionsRemaining-1);
  assert.equal(manageVenueBusiness(gala.state,venueId,'host_special_event',catalog).state,gala.state,'No same-year gala replay');
  const company=computeBusinessEmpireSnapshot(gala.state,catalog);
  assert.ok(company.annualVenueEventReceipts>0,'Gala creates company receipts at annual settlement');
  assert.ok(company.annualVenueNetProfit>0,'Venue contributes net operating profit');
  assert.equal(getAnnualVenueAndDroidEconomy(gala.state,catalog).venueIncome,0);
  const econ = getAnnualEconomyBreakdown(gala.state, catalog);
  assert.ok(econ.assetIncome>=company.annualDividend+600,'Annual asset income includes founder dividend and droid income');
  const operating=company.operatingReceipt;
  assert.equal(operating.openingCash+operating.lines.reduce((n,l)=>n+l.cashDelta,0),operating.closingCash);
  assert.equal(operating.openingArrears+operating.lines.reduce((n,l)=>n+l.arrearsDelta,0),operating.closingArrears);
  assert.equal(operating.lines.reduce((n,l)=>n+l.householdDelta,0),operating.ownerCompensation+operating.ownerDividend);

  // 4. Record Personal Jedi Holocron & Attune to Luminous Force Ghost Consciousness
  const recorded = executeHolocronLegacyAction(gala.state, 'record_personal_holocron', catalog);
  assert.ok(recorded.state.holocronLegacy?.personalHolocron, 'Personal Jedi Holocron created');
  assert.equal(recorded.state.holocronLegacy?.personalHolocron?.chaptersRecorded, 1);

  const ghostAttuned = executeHolocronLegacyAction(recorded.state, 'attune_force_ghost', catalog);
  assert.equal(ghostAttuned.state.holocronLegacy?.attunedForceGhost, true);

  // 5. Continue as Child: Heir inherits unwiped family droid, cantina venue, parent's Holocron, and parent's Force Ghost spirit!
  const heirRes = continueAsChild({ ...ghostAttuned.state, designatedHeirId: 'rel_heir_holocron' }, 'rel_heir_holocron', catalog, () => 0.5);
  assert.equal(heirRes.success, true);
  const heir = heirRes.state;
  assert.equal(heir.customDroids?.length, 1, 'Heir inherits family droid intact');
  assert.equal(heir.customDroids?.[0].designation, 'R2-K9');
  assert.ok((heir.customDroids?.[0].memoryYearsIntact ?? 0) >= 7, 'Droid memory years remain unwiped across generation');
  assert.equal(heir.ownedVenues?.length, 1, 'Heir inherits family cantina venue');
  assert.equal(heir.holocronLegacy?.inheritedHolocrons.length, 1, 'Heir inherits parent Holocron');
  assert.equal(heir.holocronLegacy?.ancestorGhost?.ancestorName, 'Master Cassian Skywalker');

  // 6. Heir studies the inherited Holocron and communes with parent's Force Ghost to inherit Force techniques!
  const studied = executeHolocronLegacyAction(heir, 'study_holocron', catalog);
  assert.equal(studied.state.forceSensitive, true);
  assert.ok((studied.state.learnedForcePowerIds?.length ?? 0) >= 1, 'Studying family holocron teaches recorded Force power');

  const communed = executeHolocronLegacyAction(studied.state, 'commune_ancestor_ghost', catalog);
  assert.ok(communed.state.forceLevel > studied.state.forceLevel, 'Communing with ancestor Force Ghost elevates Force Level');
});

test('CharacterAvatar conditional status badges: Force Star (Light/Dark/Balance), Wanted Poster, Decorated Career Medal, and Active Injury', async () => {
  const { deriveCharacterVisual } = await import('./characterVisual');

  // 1. Fresh character with no conditions has zero status badges
  const fresh = deriveCharacterVisual({
    name: 'Rookie Spacer',
    speciesId: 'human',
    factionId: 'neutral',
    age: 18,
  });
  assert.equal(fresh.statusBadges.length, 0);

  // 2. High-alignment Force user, high criminal record, decorated career, and active injury renders all 4 distinct badges
  const veteran = deriveCharacterVisual({
    name: 'Master Rogue',
    speciesId: 'twilek',
    factionId: 'jedi_order',
    age: 34,
    forceSensitive: true,
    forceAlignment: 65,
    forceLevel: 80,
    criminalRecord: 3,
    highestRankTier: 4,
    unlockedMilestoneCount: 2,
    hasActiveInjury: true,
  });
  const kinds = veteran.statusBadges.map((b) => b.kind);
  assert.deepEqual(kinds, ['force_star', 'career_medal', 'wanted_poster', 'active_injury']);
  assert.equal(veteran.statusBadges[0].variant, 'light');

  // 3. Dark-side alignment renders Dark variant Force Star
  const sith = deriveCharacterVisual({
    name: 'Darth Nox',
    speciesId: 'sith_pureblood',
    factionId: 'sith_empire',
    age: 40,
    forceSensitive: true,
    forceAlignment: -70,
  });
  assert.equal(sith.statusBadges[0]?.kind, 'force_star');
  assert.equal(sith.statusBadges[0]?.variant, 'dark');
});

test('All species homeworlds resolve to real charted worlds and characters/children stay locked on their birth planet until moved', async () => {
  const { resolveHomeworldPlanet, travelToPlanet, getTravelCost, purchaseStarship, resolveCurrentWorldArrivalChoice, courtCompanion, haveChildWithPartner, adoptFoundling } =
    await import('./engine');

  // 1. Every homeworld listed across all 11 eras resolves accurately without unintended Coruscant fallback
  const cwCatalog = await loadFullEraCatalog('clone_wars');
  for (const era of cwCatalog.eras) {
    for (const sp of era.speciesPool) {
      for (const hw of sp.homeworlds) {
        const resolved = resolveHomeworldPlanet(cwCatalog, hw);
        assert.ok(resolved, `Homeworld "${hw}" for species ${sp.id} in ${era.id} failed to resolve`);
        if (!/coruscant|imperial center/i.test(hw)) {
          assert.notEqual(
            resolved.id,
            'coruscant',
            `Homeworld "${hw}" (${sp.id}) should NOT fall back to Coruscant`
          );
        }
      }
    }
  }

  // 2. Character created on Csilla stays on Csilla across ageUpYear until travelToPlanet is explicitly called
  let parent = createCharacter(
    cwCatalog,
    {
      name: 'Mitth-Nuruodo',
      eraId: 'clone_wars',
      speciesId: 'chiss',
      factionId: 'galactic_republic',
      homeworld: 'Csilla',
      startingAge: 20,
    },
    () => 0.4
  );
  assert.equal(parent.birthPlanetId, 'csilla');
  assert.equal(parent.currentPlanetId, 'csilla');

  parent = ageUpYear({ ...parent, currentYear: -21 }, cwCatalog, () => 0.95);
  assert.equal(parent.currentPlanetId, 'csilla', 'Character must stay on birth planet across ageUpYear');
  assert.equal(parent.birthPlanetId, 'csilla');

  // 3. Biological child & adopted foundling born on Csilla record Csilla as birthPlanetId, even if parent later moves to Naboo
  parent = {
    ...parent,
    credits: 80000,
    actionsRemaining: 6,
    relationships: [
      {
        id: 'rel_partner_chiss',
        name: 'Aralani Vey',
        role: 'Companion',
        species: 'Chiss',
        speciesId: 'chiss',
        affinity: 85,
      },
    ],
  };
  parent = courtCompanion(parent, 'rel_partner_chiss').state;
  const bio = haveChildWithPartner(parent, 'rel_partner_chiss', cwCatalog, 'Kres', () => 0.5);
  assert.equal(bio.success, true);
  assert.equal(bio.child?.birthPlanetId, 'csilla');
  assert.equal(bio.child?.birthHomeworld, 'Csilla');

  const adopted = adoptFoundling(bio.state, cwCatalog, 'Talin', () => 0.5);
  assert.equal(adopted.success, true);
  assert.equal(adopted.child?.birthPlanetId, 'csilla');

  // Outbound passage from the Unknown Regions is not an ordinary commercial
  // route. The earlier controlled household budget now funds an actual ship
  // purchase plus the actual passage; no injected hangar or free relocation.
  const blocked=travelToPlanet(adopted.state,'naboo',cwCatalog,()=>.99);
  assert.equal(blocked.success,false);assert.equal(blocked.state,adopted.state);
  const ship=cwCatalog.starships.find(s=>s.id==='ship_yt1300_freighter')!;
  assert.ok(ship);const bought=purchaseStarship(adopted.state,ship.id,cwCatalog);
  assert.ok(bought.success,bought.message);assert.equal(adopted.state.credits-bought.state.credits,ship.price);
  const fare=getTravelCost(bought.state,'naboo',cwCatalog);
  const moved=travelToPlanet(bought.state,'naboo',cwCatalog,()=>.99);
  assert.ok(moved.success,moved.message);assert.equal(bought.state.credits-moved.state.credits,fare);
  const receipt=moved.state.frontier?.lastVoyageReceipt;
  assert.equal(receipt?.origin,'csilla');assert.equal(receipt?.destination,'naboo');assert.equal(receipt?.fare,fare);assert.equal(receipt?.status,'landed');
  assert.equal(moved.state.currentPlanetId,'naboo');
  assert.equal(moved.state.birthPlanetId,'csilla');
  // A visit is not a registered household move: children remain at their
  // actual Csilla home. Complete the genuine arrival choice if presented.
  let arrived=moved.state;
  if(arrived.worldStory?.pendingArrival){
    const done=resolveCurrentWorldArrivalChoice(arrived,'arrival_continue',cwCatalog,()=>.99);
    assert.ok(done.success,done.message);arrived=done.state;
  }
  assert.equal(arrived.settlements?.residence.planet,'csilla');
  assert.equal(arrived.relationships.find(r=>r.id===bio.child!.id)?.currentPlanetId,'csilla');
  assert.equal(arrived.relationships.find(r=>r.id===adopted.child!.id)?.currentPlanetId,'csilla');

  // Continuing as the child restores their actual current home, Csilla, NOT the parent's visit destination Naboo.
  const agedChildState = {
    ...arrived,
    relationships: arrived.relationships.map((r) =>
      r.id === bio.child!.id ? { ...r, age: 18 } : r
    ),
  };
  const heirRes = continueAsChild(agedChildState, bio.child!.id, cwCatalog, () => 0.5);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.currentPlanetId, 'csilla', 'Heir must start on their own birth planet (Csilla), not parent travel destination (Naboo)');
  assert.equal(heirRes.state.birthPlanetId, 'csilla');
});


