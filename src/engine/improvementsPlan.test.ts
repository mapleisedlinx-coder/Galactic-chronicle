import {buildReplayLaunchOptions} from './replay/setup';
import {withFixtureAuthorityAppointment} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {actSettlement,settlementView} from './settlements';
import {getWorldArrivalView,resolveWorldArrivalChoice} from './worldStory/arrivals';
import { BASE_CATALOG } from './catalog';
import { getJobMinimumAge } from './ageAndRoleGates';
import {
  applyForJob,
  continueAsChild,
  courtCompanion,
  createCharacter,
  executeRegimeStabilityAction,
  explorePlanetDistrict,
  getEraHorizonForecast,
  getEventChoiceOutcomePreview,
  getPlanetDistrictExpeditions,
  getPromotionGapAnalysis,
  getRegimeStabilitySummary,
  haveChildWithPartner,
  hydrateCatalogForEra,
  mentorDynastyChild,
  relocateChildToParentPlanet,
  travelToPlanet,
} from './engine';
import type { EventChoice } from './types';

async function loadEraCatalogFromDisk(eraId: string) {
  const fetcher = async (url: string) => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  };
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher, forceReload: true });
}

test('getEraHorizonForecast projects approaching transition, faction transformation, and Tier 6+/12+ readiness', async () => {
  const cwCatalog = await loadEraCatalogFromDisk('clone_wars');
  const repTrooper = cwCatalog.jobs.find(
    (j) => j.faction === 'galactic_republic' && j.rankTier <= 2
  )!;
  const repGeneral = cwCatalog.jobs.find(
    (j) => j.faction === 'galactic_republic' && j.rankTier >= 7 && j.rankTier < 14
  )!;
  const repChancellor = cwCatalog.jobs.find(
    (j) => j.faction === 'galactic_republic' && j.rankTier >= 15
  )!;

  let rookie = createCharacter(
    cwCatalog,
    {
      name: 'Kaelen Var',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 22,
    },
    () => 0.4
  );
  rookie = { ...rookie, currentYear: -21, currentJobId: repTrooper.id };
  const rookieForecast = getEraHorizonForecast(rookie, cwCatalog);
  assert.ok(rookieForecast);
  assert.equal(rookieForecast.withinWarningWindow, true);
  assert.equal(rookieForecast.yearsRemaining, 2);
  assert.equal(rookieForecast.canPreserveFaction, false);
  assert.equal(rookieForecast.canClaimSupremeThrone, false);
  assert.match(rookieForecast.factionTransitionSummary, /Galactic Empire/i);

  const generalForecast = getEraHorizonForecast(
    { ...rookie, age:Math.max(rookie.age,getJobMinimumAge(repGeneral)), currentJobId: repGeneral.id },
    cwCatalog
  );
  assert.ok(generalForecast);
  assert.equal(generalForecast.canPreserveFaction, true);
  assert.equal(generalForecast.canClaimSupremeThrone, false);

  const apexForecast = getEraHorizonForecast(
    withFixtureAuthorityAppointment({ ...rookie, age:Math.max(rookie.age,getJobMinimumAge(repChancellor)), currentJobId: repChancellor.id },cwCatalog),
    cwCatalog
  );
  assert.ok(apexForecast);
  assert.equal(apexForecast.canPreserveFaction, true);
  assert.equal(apexForecast.canClaimSupremeThrone, true);
});

test('getPromotionGapAnalysis reports exact missing gates and prep shortcuts', async () => {
  const cwCatalog = await loadEraCatalogFromDisk('clone_wars');
  let char = createCharacter(
    cwCatalog,
    {
      name: 'Dax Rylan',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 22,
    },
    () => 0.4
  );
  const entryJob = cwCatalog.jobs.find(
    (j) =>
      j.id === 'cw_rep_navy_cadet' &&
      j.rankTier === 1 &&
      (!j.requirements.species?.length || j.requirements.species.includes('human')) &&
      (j.promotionPath.branchJobIds?.length || j.promotionPath.nextJobId)
  )!;
  char = applyForJob(
    { ...char, stats: { ...char.stats, intellect: 90, combat: 90, charisma: 90 } },
    entryJob.id,
    cwCatalog
  ).state;

  const gaps = getPromotionGapAnalysis(char, cwCatalog);
  assert.ok(gaps);
  assert.equal(gaps.ready, false);
  assert.ok(gaps.gaps.some((g) => g.kind === 'tenure' && g.shortcut === 'age_up'));
});

test('getRegimeStabilitySummary and executeRegimeStabilityAction require an actual lawful ruler, signed public reserve and local scope', async () => {
  const cwCatalog = await loadEraCatalogFromDisk('clone_wars');
  const rookieJob = cwCatalog.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===1)!;
  const apexJob = cwCatalog.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier>=15)!;
  const base=createCharacter(cwCatalog,{name:'Vane Tark',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Nar Shaddaa',startingAge:24},()=>.4);
  const rookie={...base,credits:25000,currentJobId:rookieJob.id};
  const underage=withFixtureAuthorityAppointment({...rookie,age:getJobMinimumAge(apexJob)-1,currentJobId:apexJob.id},cwCatalog);
  const unverified=withFixtureAuthorityAppointment({...rookie,age:Math.max(rookie.age,getJobMinimumAge(apexJob)),currentJobId:apexJob.id,currentPlanetId:'nar_shaddaa'},cwCatalog);
  for(const n of [rookie,underage,unverified]){const summary=getRegimeStabilitySummary(n,cwCatalog);assert.equal(summary.canFortifySector,false);assert.strictEqual(executeRegimeStabilityAction(n,cwCatalog,()=>.5,summary.fortifySignature).state,n);}
  // Actual constitutional ruler at the canonical seat, with a real opening public reserve.
  const empire=await loadEraCatalogFromDisk('reign_of_empire'),options=buildReplayLaunchOptions('sovereign_emperor',481217,'standard','Vane Tark',{situation:'fragile'});assert.ok(options);
  const ruler=createCharacter(empire,options,()=>.4),summary=getRegimeStabilitySummary(ruler,empire);
  assert.ok(summary.canFortifySector,summary.fortifyLockReason??'');assert.equal(summary.isSupremeSovereign,true);assert.equal(summary.siteId,'coruscant');assert.equal(summary.fortifyCost,2500);
  const remote={...ruler,currentPlanetId:'nar_shaddaa'};assert.equal(getRegimeStabilitySummary(remote,empire).canFortifySector,false);assert.strictEqual(executeRegimeStabilityAction(remote,empire,()=>.5,summary.fortifySignature).state,remote);
  const res=executeRegimeStabilityAction(ruler,empire,()=>.5,summary.fortifySignature);assert.ok(res.success,res.message);
  assert.equal(res.state.credits,ruler.credits);assert.equal(res.state.sovereignTreasury!.balance.cash,ruler.sovereignTreasury!.balance.cash-2500);assert.equal(res.state.actionsRemaining,ruler.actionsRemaining-1);
  assert.equal(res.state.sovereignAgenda!.stabilityScore,Math.min(100,ruler.sovereignAgenda!.stabilityScore+8));assert.deepEqual(res.state.galacticState?.factionPowerBalance,ruler.galacticState?.factionPowerBalance);assert.deepEqual(res.state.galacticState?.planetControlOverrides,ruler.galacticState?.planetControlOverrides);
  assert.strictEqual(executeRegimeStabilityAction(res.state,empire,()=>.5,summary.fortifySignature).state,res.state);
});

test('getPlanetDistrictExpeditions and explorePlanetDistrict work across all planet archetypes', async () => {
  const cwCatalog = await loadEraCatalogFromDisk('clone_wars');
  let char = createCharacter(
    cwCatalog,
    {
      name: 'Nora Vex',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      homeworld: 'Tython',
      startingAge: 21,
      forceSensitive: true,
    },
    () => 0.4
  );

  const tythonDistricts = getPlanetDistrictExpeditions(char, cwCatalog);
  assert.equal(tythonDistricts.length, 3);
  assert.ok(tythonDistricts.some((d) => d.districtType === 'nexus_frontier' && /Vergence|Force/i.test(d.title)));

  const startCredits = char.credits;
  const startForce = char.forceLevel;
  const expRes = explorePlanetDistrict(char, tythonDistricts[2].id, cwCatalog, () => 0.5);
  assert.equal(expRes.success, true);
  assert.ok(expRes.state.credits > startCredits);
  assert.ok(expRes.state.forceLevel > startForce);
  assert.equal(expRes.state.actionsRemaining, char.actionsRemaining - 1);

  const narShaddaa = { ...expRes.state, currentPlanetId: 'nar_shaddaa', actionsRemaining: 3 };
  const nsDistricts = getPlanetDistrictExpeditions(narShaddaa, cwCatalog);
  assert.equal(nsDistricts.length, 3);
  assert.ok(nsDistricts.some((d) => d.districtType === 'spaceport_market' && /Shadow|Smuggler/i.test(d.title)));
});

test('mentorDynastyChild boosts heir stats/caps while relocateChildToParentPlanet preserves locked birthPlanetId', async () => {
  const cwCatalog = await loadEraCatalogFromDisk('clone_wars');
  let parent = createCharacter(
    cwCatalog,
    {
      name: 'Aralani Vos',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      homeworld: 'Coruscant',
      startingAge: 24,
      forceSensitive: true,
    },
    () => 0.4
  );
  parent = {
    ...parent,
    credits: 60000,
    actionsRemaining: 6,
    relationships: [
      {
        id: 'rel_spouse',
        name: 'Talin Vos',
        role: 'Companion',
        species: 'Human',
        speciesId: 'human',
        affinity: 85,age:24,currentPlanetId:'coruscant',currentHomeworld:'Coruscant',
      },
    ],
  };
  parent = courtCompanion(parent, 'rel_spouse').state;
  const birth = haveChildWithPartner(parent, 'rel_spouse', cwCatalog, 'Kres', () => 0.4);
  assert.equal(birth.success, true);
  const childId = birth.child!.id;
  assert.equal(birth.child?.birthPlanetId, 'coruscant');

  // Mentor child twice across consecutive years
  assert.equal(mentorDynastyChild(birth.state,childId,'combat',cwCatalog).state,birth.state,'infants cannot perform combat drills');
  const schoolAge={...birth.state,age:birth.state.age+6,currentYear:birth.state.currentYear+6,relationships:birth.state.relationships.map(r=>r.id===childId?{...r,age:6}:r)};
  const m1 = mentorDynastyChild(schoolAge, childId, 'combat', cwCatalog);
  assert.equal(m1.success, true);
  const mentoredChild = m1.state.relationships.find((r) => r.id === childId)!;
  assert.equal(mentoredChild.mentorshipPoints, 1);
  assert.equal(mentoredChild.mentorStatBonuses?.combat, 4);

  // Same-year duplicate mentorship is blocked cleanly
  const mDup = mentorDynastyChild(m1.state, childId, 'diplomacy', cwCatalog);
  assert.equal(mDup.success, false);

  // Parent travels to Naboo; child stays locked on Csilla until explicitly relocated
  const moved = travelToPlanet({ ...m1.state, credits: 60000 }, 'naboo', cwCatalog,()=>.99);
  assert.equal(moved.success, true);

  const baselineHeir = continueAsChild(
    {
      ...moved.state,
      relationships: moved.state.relationships.map((r) =>
        r.id === childId ? { ...r, age: 18 } : r
      ),
    },
    childId,
    cwCatalog,
    () => 0.5
  );
  assert.equal(baselineHeir.state.birthPlanetId, 'coruscant');
  assert.equal(baselineHeir.state.currentPlanetId, 'coruscant');

  // A visit may not relocate a child. Resolve arrival and register actual home first.
  let visitor=moved.state;
  if(visitor.worldStory?.pendingArrival){const choice=getWorldArrivalView(visitor,cwCatalog)!.choices[0];visitor=resolveWorldArrivalChoice(visitor,choice.ticket,cwCatalog,()=>.99).state;}
  assert.equal(relocateChildToParentPlanet(visitor,childId,cwCatalog).state,visitor);
  const q=settlementView(visitor,cwCatalog)!.choices.find(x=>x.ticket.action==='settle')!;
  assert.equal(q.lock,'');const home=actSettlement(visitor,cwCatalog,q.ticket);
  const relocated = relocateChildToParentPlanet(home, childId, cwCatalog);
  assert.ok(relocated.state.credits<home.credits);
  assert.equal(relocated.success, true);
  const movedChild = relocated.state.relationships.find((r) => r.id === childId)!;
  assert.equal(movedChild.birthPlanetId, 'coruscant');
  assert.equal(movedChild.currentPlanetId, 'naboo');

  const relocatedHeir = continueAsChild(
    {
      ...relocated.state,
      relationships: relocated.state.relationships.map((r) =>
        r.id === childId ? { ...r, age: 18 } : r
      ),
    },
    childId,
    cwCatalog,
    () => 0.5
  );
  assert.equal(relocatedHeir.state.birthPlanetId, 'coruscant');
  assert.equal(relocatedHeir.state.currentPlanetId, 'naboo');
});

test('getEventChoiceOutcomePreview extracts check odds, credits, stats, rep, and fatality risk', async () => {
  const cwCatalog = await loadEraCatalogFromDisk('clone_wars');
  const char = createCharacter(
    cwCatalog,
    {
      name: 'Lyra Sol',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 22,
    },
    () => 0.4
  );

  const choice: EventChoice = {
    id: 'ch_test',
    label: 'Storm the Bridge',
    stat_check: { stat: 'combat', threshold: 20 },
    success_outcome: {
      text: 'Victory!',
      stat_changes: { combat: 3, morale: 5 },
      credits_delta: 1500,
      reputation_delta: { galactic_republic: 8 },
      death_chance: 10,
      force_alignment_delta: 4,
    },
  };

  const preview = getEventChoiceOutcomePreview(char, choice, cwCatalog);
  assert.ok(preview.statCheck);
  assert.equal(preview.statCheck.passed, true);
  assert.equal(preview.statCheck.oddsPct, 100);
  assert.equal(preview.creditsDelta, 1500);
  assert.ok(preview.statDeltas.includes('+3 CMB'));
  assert.equal(preview.factionRepDeltas[0]?.delta, 8);
  assert.equal(preview.fatalityRiskPct, 10);
  assert.equal(preview.forceAlignmentLabel, '+4 Light');
});
