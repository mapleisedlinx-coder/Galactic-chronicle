import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {actualCareerStation} from './careerNetwork';
import {enforceAttributeHardCaps} from './statGrowth';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {historicalApexGate} from './governance/historicalAuthority';
import {previewReactiveApexFork} from './divergence/forks';
import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter,applyForJob,ageUpYear,getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice,checkEventChoiceAvailable } from './engine';
import {
  advanceReactiveDivergenceOnAgeUp,
  enactReactiveDivergenceFork,
  ensureReactiveDivergenceState,
  evaluateDivergenceAftermathEvent,
  inheritDivergenceEngineForHeir,
  recordDivergenceInput,
} from './divergenceEngine';
import {
  buildDivergenceNarrationScript,
  classifyLoreMasterIntent,
  conductLocalLoreMasterHearing,
  consultLoreMasterOnDivergence,
  detectDivergenceThreadsFromSpeech,
  getCounterThreadFor,
  getLoreMasterModeStatuses,
  getLoreMasterStrategicForecast,
} from './localLoreMaster';
import { deriveCharacterVisual } from './characterVisual';
import {
  ensureShadowGalaxyRivals,
  evaluateNemesisRetaliationEvent,
  inheritShadowRivalsForHeir,
  recordShadowRivalShowdownResult,
} from './shadowGalaxyRivals';
import {
  advanceLegacyInstitutionOnAgeUp,
  buildInstitutionWing,
  foundLegacyInstitution,
  inheritLegacyInstitutionForHeir,
  recruitInstitutionApprentice,
} from './legacyInstitutionEngine';
import {
  communeWithAncestralEcho,
  confrontDarkPhantomTrial,
  ensureAncestralEchoState,
  inheritAncestralEchoesForHeir,
} from './ancestralEchoes';
import {
  deriveSyncedShipTrophies,
  performShipRoomAction,
} from './shipInteriorEngine';
import {
  advanceEverydayExpandedOnAgeUp,
  competePodracingOrArts,
  enrollHigherEducation,
  moveNeighborhoodDistrict,
  resolveLegalOrCourtroomCase,
  setEstateWillPlan,
} from './everydayExpanded';
import { exportCharacterSaveJson, parseImportedSaveJson } from './saveSlots';
import type { CharacterState } from './types';

function makeTestCharacter(overrides: Partial<CharacterState> = {}): CharacterState {
  const era = BASE_CATALOG.eras[0];
  const faction = BASE_CATALOG.factions[0];
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kaelen Voss',
      speciesId: 'human',
      gender: 'male',
      eraId: era.id,
      factionId: faction.id,
      forceSensitive: true,
      startingAge: 24,
    },
    () => 0.45
  );
  return {
    ...base,
    credits: 80000,
    peakCredits: 80000,
    stats: {
      ...base.stats,
      combat: 68,
      charisma: 64,
      intellect: 66,
      health: 92,
      morale: 85,
    },
    ...overrides,
  };
}

// Controlled prior grade/age fixture: actual current appointment, actual paid service
// and source-stamped current-grade work are required; the old highest-rank cache alone is not authority.
const loreCatalog=buildCatalogForEra('dawn_of_jedi');
function loreOfficer(tier:12|14|15,earned=false):CharacterState {
  const job=loreCatalog.jobs.find(j=>j.id===`doj_rep_first_chancellor${tier===12?'':'_t'+tier}`)!;
  const created=createCharacter(loreCatalog,{name:'Kaelen Voss',speciesId:'human',gender:'male',eraId:'dawn_of_jedi',factionId:job.faction,
    homeworld:'Coruscant',startingAge:30,startingYear:-24980,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(6));
  const prepared=enforceAttributeHardCaps({...created,age:40,credits:2000000,peakCredits:2000000,stats:{...created.stats,intellect:100,charisma:100,combat:100,health:100,morale:100},
    factionRep:{...created.factionRep,[job.faction]:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:created.currentYear,endYear:created.currentYear,yearsServed:0}]});
  const hired=applyForJob(prepared,job.id,loreCatalog);assert.ok(hired.success,hired.message);
  let s=hired.state;assert.ok(actualCareerStation(s,loreCatalog));assert.equal(s.currentPlanetId,'coruscant');assert.equal(s.yearsInCurrentJob,0);
  if(!earned)return s;
  for(let year=0;year<2;year++){
    for(const op of getAvailableJobOperations(s,loreCatalog).filter(o=>o.riskTier!=='high_stakes')){
      const result=executeJobOperation(s,op.id,loreCatalog,()=>.01);assert.ok(result.success&&result.passed,result.message);s=result.state;
    }
    if(year===0){
      const before=s;s=ageUpYear(s,loreCatalog,()=>.97);assert.equal(s.currentYear,before.currentYear+1);
      assert.ok((s.lastBudget?.receipt?.lines.find(l=>l.sourceId==='salary')?.amount??0)>0);
      if(s.pendingPromotionOffer)s=deferPromotionReminder(s);
      if(s.pendingCareerMilestoneId)s=acknowledgeCareerCeremony(s,loreCatalog);
      if(s.pendingEventId){const event=getEventById(loreCatalog,s.pendingEventId,s)??s.pendingProceduralEvent;assert.ok(event);
        const choice=event.choices.find(c=>c.id.startsWith('div_fp_canon::'))??event.choices.find(c=>checkEventChoiceAvailable(s,c,loreCatalog,event).eligible);
        assert.ok(choice);const settled=resolveEventChoice(s,choice.id,loreCatalog,()=>.97);assert.ok(settled.success,settled.message);s=settled.state;}
      assert.ok(!s.pendingEventId&&!s.pendingPromotionOffer&&!s.pendingTransitionId&&!s.pendingCareerMilestoneId);
    }
  }
  assert.equal(historicalApexGate(s,loreCatalog).lock,undefined);return s;
}
test('Local AI Lore Master deeply integrates with Reactive Divergence Engine and respects Age & Rank Tier gates', () => {
  // 1. Minors (< 18) and prisoners are blocked from Divergence Oracle & Historical Forks
  const minor = makeTestCharacter({ age: 10, highestRankTier: 1 });
  const minorRes = consultLoreMasterOnDivergence(
    minor,
    BASE_CATALOG,
    'Evacuate Jedi younglings to an independent Outer Rim sanctuary',
    'auto'
  );
  assert.equal(minorRes.success, false, 'Minor (<18) must be blocked from Divergence Oracle');

  const imprisoned = makeTestCharacter({
    age: 26,
    highestRankTier: 14,
    prison: {
      facilityName: 'Sunless Space',
      rulingFactionId: 'galactic_empire',
      yearsRemaining: 2,
      totalSentence: 4,
      securityLevel: 4,
      crimeReason: 'Sedition',
      escapeAttempts: 0,
    },
  });
  const prisonRes = consultLoreMasterOnDivergence(
    imprisoned,
    BASE_CATALOG,
    'Evacuate Jedi younglings',
    'auto'
  );
  assert.equal(prisonRes.success, false, 'Imprisoned character must be blocked from Divergence Oracle');

  // 2. Tier 1 adult gets Local Advisory Mode capped at <= 35% pressure and 0% canon divergence
  let tier1Adult = makeTestCharacter({ age: 24, highestRankTier: 1 });
  const simRes = consultLoreMasterOnDivergence(
    tier1Adult,
    BASE_CATALOG,
    'Evacuate Jedi younglings to an independent Outer Rim Mandalorian sanctuary',
    'auto'
  );
  assert.equal(simRes.success, true);
  assert.equal(simRes.advisoryOnly, true, 'Tier 1 adult should run in Advisory Simulation mode');
  tier1Adult = simRes.state;
  const simDiv = ensureReactiveDivergenceState(tier1Adult);
  assert.equal(simDiv.divergenceIndex, 0, 'Tier 1 Lore Master must not raise galactic divergence index');
  assert.ok(
    (simDiv.threads.find((t) => t.id === 'order_survival')?.progress ?? 0) <= 35,
    'Tier 1 causal thread resonance must stay capped at <= 35%'
  );

  // Even if artificially near 65%, Tier 12 can stabilize_canon but CANNOT fracture_open; Tier < 12 is completely blocked
  const blockedTier1Fork = enactReactiveDivergenceFork(tier1Adult, BASE_CATALOG, 'order_survival', 'fracture_open');
  assert.equal(blockedTier1Fork.success, false);

  const rawRank14=makeTestCharacter({ age:28,highestRankTier:14 });
  assert.equal(enactReactiveDivergenceFork(rawRank14,BASE_CATALOG,'order_survival','stabilize_canon').success,false);
  let tier14Cmd = loreOfficer(14);
  tier14Cmd = recordDivergenceInput(
    tier14Cmd,
    {
      source: 'world_current',
      threadId: 'order_survival',
      pressureDelta: 70,
      planetId:tier14Cmd.currentPlanetId, factionId:tier14Cmd.factionId,
      summary: 'Controlled existing local sector mobilization pressure',
    },
    loreCatalog
  );
  const blockedTier14Fracture = enactReactiveDivergenceFork(
    tier14Cmd,
    loreCatalog,
    'order_survival',
    'fracture_open'
  );
  assert.equal(blockedTier14Fracture.success, false, 'Tier 14 cannot permanently fracture canon (requires Tier 15+)');
  const allowedTier14Stabilize = enactReactiveDivergenceFork(
    tier14Cmd,
    loreCatalog,
    'order_survival',
    'stabilize_canon'
  );
  assert.equal(allowedTier14Stabilize.success, true, 'Tier 14 Threshold can enact Stabilize Canon');

  // 3. Tier 15+ True Supremacy unlocks full Lore Master causal steering & Canon Divergence Forks
  const apexCatalog=loreCatalog;
  const passive=loreOfficer(15);const passiveConsult=consultLoreMasterOnDivergence(passive,apexCatalog,'Evacuate Jedi younglings to an independent Outer Rim Mandalorian sanctuary','auto');
  assert.equal(passiveConsult.success,true);assert.equal(passiveConsult.advisoryOnly,true);
  let ch=loreOfficer(15,true);
  const initialDiv = ensureReactiveDivergenceState(ch);
  assert.equal(initialDiv.threads.length, 18);

  const detected = detectDivergenceThreadsFromSpeech(
    'Evacuate Jedi younglings to an independent Outer Rim Mandalorian sanctuary'
  );
  assert.ok(detected.includes('order_survival'));
  assert.ok(detected.includes('rim_independence'));

  const res = consultLoreMasterOnDivergence(
    ch,
    apexCatalog,
    'Evacuate Jedi younglings to an independent Outer Rim Mandalorian sanctuary',
    'auto'
  );
  assert.equal(res.success, true);
  assert.equal(res.advisoryOnly, false);
  assert.ok(res.entry, 'should return a Lore Master transcript entry');
  assert.equal(res.primaryThread, 'order_survival');
  assert.equal(res.secondaryThread, 'rim_independence');
  assert.equal(res.entry?.linkedThreadId, 'order_survival');
  assert.equal(res.entry?.secondaryThreadId, 'rim_independence');
  assert.ok(res.entry?.oracleReply.includes('Apex Sovereign Tier 15'));

  ch = res.state;
  const afterDiv = ensureReactiveDivergenceState(ch);
  assert.ok(afterDiv.divergenceIndex > initialDiv.divergenceIndex);
  const orderThread = afterDiv.threads.find((t) => t.id === 'order_survival')!;
  const rimThread = afterDiv.threads.find((t) => t.id === 'rim_independence')!;
  assert.ok(orderThread.progress > 0);
  assert.ok(rimThread.progress > 0);
  assert.equal(ch.localLoreMaster?.transcripts.length, 1);

  const narration = buildDivergenceNarrationScript(ch, apexCatalog);
  assert.ok(narration.includes(ch.name));
  assert.ok(narration.includes('Rank Tier 15'));
  assert.ok(narration.includes(afterDiv.timelineBranchTitle));

  // Push order_survival past 65% and enact a reactive fork
  ch = recordDivergenceInput(
    ch,
    {
      source: 'world_current',
      threadId: 'order_survival',
      pressureDelta: 65,
      planetId:ch.currentPlanetId,factionId:ch.factionId,
      summary: 'Controlled existing local Sanctuary Exodus pressure',
    },
    apexCatalog
  );
  const preview=previewReactiveApexFork(ch,apexCatalog,'order_survival','fracture_open');assert.ok(preview&&!preview.blocked);
  const forkRes = enactReactiveDivergenceFork(ch, apexCatalog, 'order_survival', 'fracture_open');
  assert.equal(forkRes.success, true,forkRes.message);
  assert.equal(ch.credits-forkRes.state.credits,preview.fee);assert.equal(ch.actionsRemaining-forkRes.state.actionsRemaining,preview.actionCost);
  ch = forkRes.state;
  const fractured = ensureReactiveDivergenceState(ch);
  assert.equal(fractured.threads.find((t) => t.id === 'order_survival')?.stage, 'fractured');
  assert.ok(fractured.ripples.length >= 1);
  assert.ok(
    (ch.localLoreMaster?.chroniclePlateSeeds ?? []).some((s) => s.includes('FORK ENACTED:')),
    'Enacted fork should sync back into Local Lore Master Chronicle Plate seeds'
  );

  // Advance and verify aftermath + heir inheritance
  const aged = advanceReactiveDivergenceOnAgeUp(ch, apexCatalog);
  assert.ok(aged.divergenceEngine);
  const aftermath = evaluateDivergenceAftermathEvent(ch, apexCatalog, () => 0.01);
  assert.ok(aftermath === null || typeof aftermath.title === 'string');

  const inheritedDiv = inheritDivergenceEngineForHeir(ch);
  assert.ok(inheritedDiv.ripples.length >= 1);
});

test('Local Lore Master council hearing enforces Senate Floor Role/Tier gate and feeds Divergence Engine threads', () => {
  // Non-civic Tier 1 citizen cannot take the Galactic Senate floor
  const lowCitizen = makeTestCharacter({ age: 24, highestRankTier: 1, currentJobId: null });
  const deniedSenate = conductLocalLoreMasterHearing(
    lowCitizen,
    BASE_CATALOG,
    'senate_floor',
    'We demand a constitutional peace charter and an independent Outer Rim defense compact!'
  );
  assert.equal(deniedSenate.success, false, 'Tier 1 civilian without civic role or 60+ rep should be blocked from Senate floor');

  // Rim Cantina hearing is open to Age 16+ characters
  const teen = makeTestCharacter({ age: 16, highestRankTier: 1 });
  const cantinaRes = conductLocalLoreMasterHearing(
    teen,
    BASE_CATALOG,
    'cantina_rumor',
    'Smugglers report Crimson spice routes shifting across the Outer Rim'
  );
  assert.equal(cantinaRes.success, true);

  // Senior Tier 12+ civic delegate succeeds on the Senate floor and steers threads
  const senator = makeTestCharacter({ age: 30, highestRankTier: 12 });
  const res = conductLocalLoreMasterHearing(
    senator,
    BASE_CATALOG,
    'senate_floor',
    'We demand a constitutional peace charter and an independent Outer Rim defense compact!'
  );
  assert.equal(res.success, true);
  assert.ok(res.entry);
  assert.equal(res.entry?.linkedThreadId, 'diplomatic_reform');
  assert.equal(res.entry?.secondaryThreadId, 'rim_independence');
  assert.ok((res.state.divergenceEngine?.inputLog.length ?? 0) >= 2);
});

test('Living Portraits derive Dark Side corruption tiers, age lines, cybernetic jaw, and rank insignia', () => {
  const vLight = deriveCharacterVisual({
    id: 'test_light',
    name: 'Kaelen Voss',
    speciesId: 'human',
    gender: 'male',
    age: 22,
    factionId: 'jedi_order',
    forceSensitive: true,
    forceAlignment: 65,
    rankTier: 4,
    cyberneticCount: 0,
    battleScarsCount: 0,
  });
  assert.equal(vLight.darkSideCorruptionLevel, 0);
  assert.equal(vLight.hasAgeLines, false);
  assert.equal(vLight.hasCyberneticJaw, false);
  assert.ok(vLight.rankInsigniaBars >= 1);

  const vDark = deriveCharacterVisual({
    id: 'test_dark',
    name: 'Darth Malakor',
    speciesId: 'human',
    gender: 'male',
    age: 62,
    factionId: 'sith_empire',
    forceSensitive: true,
    forceAlignment: -82,
    rankTier: 14,
    cyberneticCount: 2,
    battleScarsCount: 2,
  });
  assert.equal(vDark.darkSideCorruptionLevel, 3);
  assert.equal(vDark.hasAgeLines, true);
  assert.equal(vDark.hasCyberneticJaw, true);
  assert.ok(vDark.rankInsigniaBars >= 4);
  assert.ok(vDark.portraitEvolutionSummary.some((s) => s.toLowerCase().includes('dark')));
});

test('Persistent Nemesis Grudge Memory records showdowns, retaliation events, and generational Blood Feuds', () => {
  let ch = makeTestCharacter();
  const rivalState = ensureShadowGalaxyRivals(ch, []);
  const rival = rivalState.rivals[0];
  assert.ok(rival);

  ch = recordShadowRivalShowdownResult(ch, rival.id, true, []);
  const updated = ch.shadowRivals!.rivals.find((r) => r.id === rival.id)!;
  assert.ok((updated.grudgeIntensity ?? 0) >= 35);
  assert.ok((updated.grudgeHistory?.length ?? 0) >= 1);
  assert.ok((updated.cyberneticUpgrades?.length ?? 0) >= 1);

  ch = recordShadowRivalShowdownResult(ch, rival.id, true, []);
  const boostedState: CharacterState = {
    ...ch,
    shadowRivals: {
      ...ch.shadowRivals!,
      rivals: ch.shadowRivals!.rivals.map((r) =>
        r.id === rival.id ? { ...r, grudgeIntensity: 90, lastRetaliationYear: undefined } : r
      ),
    },
  };
  const retResult = evaluateNemesisRetaliationEvent(boostedState, BASE_CATALOG, () => 0.01);
  assert.ok(retResult, 'high-grudge nemesis should generate a retaliation ambush event');
  assert.ok(retResult!.event.choices.length >= 2);

  const inherited = inheritShadowRivalsForHeir(boostedState);
  assert.ok(inherited);
  assert.ok(inherited!.rivals.some((r) => r.bloodFeudGeneration));
});

test('Founded Order / Clan / Syndicate and Ancestral Force Echoes work end-to-end and inherit to heirs', () => {
  let ch = makeTestCharacter({ credits: 90000, age: 28 });
  const foundRes = foundLegacyInstitution(ch, BASE_CATALOG, {
    name: 'Order of the Outer Horizon',
    kind: 'jedi_enclave',
    tenets: ['grey_synthesis', 'open_archives'],
  });
  assert.equal(foundRes.success, true);
  ch = foundRes.state;
  assert.equal(ch.legacyInstitution?.name, 'Order of the Outer Horizon');

  const wingRes = buildInstitutionWing(ch, 'holocron_archives');
  assert.equal(wingRes.success, true);
  ch = wingRes.state;
  assert.ok(ch.legacyInstitution?.wings.includes('holocron_archives'));

  const recruitRes = recruitInstitutionApprentice(ch);
  assert.equal(recruitRes.success, true);
  ch = recruitRes.state;
  assert.ok((ch.legacyInstitution?.apprentices.length ?? 0) >= 1);

  ch = advanceLegacyInstitutionOnAgeUp(ch);
  const inheritedInst = inheritLegacyInstitutionForHeir(ch);
  assert.equal(inheritedInst?.name, 'Order of the Outer Horizon');

  // Ancestral Echoes
  const echoState = ensureAncestralEchoState(ch, BASE_CATALOG);
  assert.ok(echoState.echoes.length >= 1);
  const communeRes = communeWithAncestralEcho(ch, BASE_CATALOG, echoState.echoes[0].id);
  assert.equal(communeRes.success, true);
  ch = communeRes.state;

  const darkPhantom = ensureAncestralEchoState(ch, BASE_CATALOG).echoes.find(
    (e) => e.kind === 'sith_phantom'
  );
  if (darkPhantom) {
    const darkRes = confrontDarkPhantomTrial(ch, BASE_CATALOG, darkPhantom.id);
    assert.equal(darkRes.success, true);
    ch = darkRes.state;
  }

  const heirEchoes = inheritAncestralEchoesForHeir(ch, BASE_CATALOG);
  assert.ok(heirEchoes.echoes.some((e) => e.name === ch.name));
});

test('Living Ship Interior rooms, Trophy Wall, Deeper Everyday Life, and Save Slot persistence round-trip cleanly', () => {
  let ch = makeTestCharacter({ age: 25, credits: 60000 });
  const trophies = deriveSyncedShipTrophies(ch);
  assert.ok(Array.isArray(trophies));

  const roomRes = performShipRoomAction(ch, 'cockpit');
  assert.equal(roomRes.success, true);
  ch = roomRes.state;
  assert.equal(ch.shipInterior?.activeRoomId, 'cockpit');

  const distRes = moveNeighborhoodDistrict(ch, 'republica_500_heights');
  assert.equal(distRes.success, true);
  ch = distRes.state;

  const eduRes = enrollHigherEducation(ch, 'coruscant_university');
  assert.equal(eduRes.success, true);
  ch = eduRes.state;

  const sportRes = competePodracingOrArts(ch, 'podracing');
  assert.equal(sportRes.success, true);
  ch = sportRes.state;

  const willRes = setEstateWillPlan(ch, 'eldest_heir_vault');
  assert.equal(willRes.success, true);
  ch = willRes.state;

  // Inject a pending legal case to exercise courtroom resolution
  ch = {
    ...ch,
    everydayExpanded: {
      ...ch.everydayExpanded!,
      legalCasePending: {
        id: 'case_test',
        chargeTitle: 'Customs Tariff Dispute',
        fineRisk: 3000,
        kind: 'courtroom_trial',
      },
    },
  };
  const legalRes = resolveLegalOrCourtroomCase(ch, 'hire_advocate');
  assert.equal(legalRes.success, true);
  ch = legalRes.state;

  ch = advanceEverydayExpandedOnAgeUp(ch);

  // Add a Lore Master consultation so every new field is populated
  const lmRes = consultLoreMasterOnDivergence(
    ch,
    BASE_CATALOG,
    'Reform Senate trade charters for frontier colonies'
  );
  ch = lmRes.state;

  // Verify JSON export + parseImportedSaveJson preserves all 7 new expansion state trees
  const exported = exportCharacterSaveJson(ch);
  const parsed = parseImportedSaveJson(exported);
  assert.equal(parsed.success, true, 'parseImportedSaveJson should accept character with all expansion fields');
  assert.ok(parsed.state?.divergenceEngine);
  assert.ok(parsed.state?.localLoreMaster);
  assert.equal(parsed.state?.localLoreMaster?.transcripts.length, 1);
  assert.ok(parsed.state?.shipInterior);
  assert.ok(parsed.state?.everydayExpanded);
  assert.equal(parsed.state?.everydayExpanded?.estateWillPlan, 'eldest_heir_vault');
});

test('Local AI Lore Master Strategic Forecast, What-If intent, yearly stat cap, Age 16 gating, and Aftermath Lore Echo', () => {
  // 1. Intent & Counter-Thread pairing
  const whatIf = classifyLoreMasterIntent('What if we rescue Force adepts before Imperial sweeps?');
  assert.equal(whatIf.intent, 'what_if_inquiry');
  const counter = getCounterThreadFor('order_survival');
  assert.equal(counter.id, 'imperial_doctrine');

  // 2. Age 16 mode status: cantina_rumor unlocked, divergence_oracle (18+) locked
  const teen16 = makeTestCharacter({ age: 16, highestRankTier: 1 });
  const teenModes = getLoreMasterModeStatuses(teen16, BASE_CATALOG);
  assert.equal(teenModes.cantina_rumor.allowed, true);
  assert.equal(teenModes.divergence_oracle.allowed, false);

  // 3. Same-year stat anti-exploit protection on conductLocalLoreMasterHearing
  const hearingOffice=loreOfficer(12);
  // Controlled headroom to actually observe the single yearly stat benefit.
  const hearingStart={...hearingOffice,stats:{...hearingOffice.stats,charisma:75,morale:80}};
  const firstHearing = conductLocalLoreMasterHearing(
    hearingStart,
    loreCatalog,
    'senate_floor',
    'We demand a constitutional peace charter across Frontier worlds'
  );
  assert.equal(firstHearing.success, true);
  assert.equal(firstHearing.yearlyInsightGranted, true);
  assert.equal(firstHearing.state.stats.charisma,hearingStart.stats.charisma+1);
  assert.equal(firstHearing.state.stats.morale,hearingStart.stats.morale+2);
  const chaAfterFirst = firstHearing.state.stats.charisma;
  const morAfterFirst = firstHearing.state.stats.morale;

  const secondHearingSameYear = conductLocalLoreMasterHearing(
    firstHearing.state,
    loreCatalog,
    'senate_floor',
    'Expand Outer Rim constitutional oversight committees'
  );
  assert.equal(secondHearingSameYear.success, true);
  assert.equal(secondHearingSameYear.yearlyInsightGranted, false);
  assert.equal(secondHearingSameYear.state.stats.charisma, chaAfterFirst);
  assert.equal(secondHearingSameYear.state.stats.morale, morAfterFirst);

  // 4. Strategic Forecast integrates Order, Nemesis, and Flashpoints
  let apex = loreOfficer(14);
  const rivalState = ensureShadowGalaxyRivals(apex, []);
  apex = { ...apex, shadowRivals: rivalState };
  const orderRes = foundLegacyInstitution(apex, loreCatalog, {
    name: 'Vanguard of Ilum',
    kind: 'jedi_enclave',
    tenets: ['open_archives'],
  });
  assert.ok(orderRes.success,orderRes.message);assert.ok(orderRes.state.credits<apex.credits);
  apex = orderRes.state;

  const oracleRes = consultLoreMasterOnDivergence(
    apex,
    loreCatalog,
    'Evacuate Jedi younglings to a Mandalorian sanctuary',
    'auto'
  );
  assert.equal(oracleRes.success, true);
  apex = oracleRes.state;
  assert.equal(oracleRes.advisoryOnly,false);
  const forecast = getLoreMasterStrategicForecast(apex, loreCatalog);
  assert.equal(forecast.orderName, 'Vanguard of Ilum');
  assert.ok(forecast.topNemesisName && forecast.topNemesisName.length > 0);
  assert.equal(forecast.yearlyInsightAvailable, false);
  assert.ok(forecast.nearestFlashpoint !== null);

  // 5. Aftermath Event explicitly quotes latest Lore Master transcript testimony
  const localPressure = recordDivergenceInput(
    apex,
    {
      source: 'world_current',
      threadId: 'order_survival',
      pressureDelta: 65,
      planetId:apex.currentPlanetId,factionId:apex.factionId,
      summary: 'Controlled existing Sanctuary Exodus pressure',
    },
    loreCatalog
  );
  const settlement=enactReactiveDivergenceFork(localPressure,loreCatalog,'order_survival','stabilize_canon');assert.ok(settlement.success,settlement.message);
  const aftermath = evaluateDivergenceAftermathEvent(settlement.state, loreCatalog, () => 0.01);
  assert.ok(aftermath, 'high-divergence character with transcript should spawn Lore Aftermath');
  assert.ok(aftermath!.title.includes('Lore Aftermath:'));
  assert.ok(aftermath!.prompt.includes('Evacuate Jedi younglings'));
});
