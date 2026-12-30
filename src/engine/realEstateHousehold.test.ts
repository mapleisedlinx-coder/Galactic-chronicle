import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  buyOrLeaseProperty,
  ensureRealEstateState,
  getPropertyAnnualYieldAndBonuses,
  hostHouseholdActivity,
  installHomeFurnishing,
  sellOrTerminateProperty,
  setPrimaryResidence,
  tickAnnualRealEstate,
  togglePropertyRentalMode,
  toggleRealEstateSteward,
} from './realEstateHousehold';

function makeAdult(credits = 50000) {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kaelen Home',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'galactic_republic',
      startingAge: 24,
      forceSensitive: true,
    },
    () => 0.5
  );
  return { ...base, credits, actionsRemaining: 3 };
}

describe('realEstateHousehold engine', () => {
  it('migrates legacy housingTierId into a leased property without losing state', () => {
    const legacy = { ...makeAdult(), housingTierId: 'core_spire' as const };
    const re = ensureRealEstateState(legacy);
    assert.equal(re.properties.length, 1);
    assert.equal(re.properties[0].ownership, 'leased');
    assert.equal(re.primaryPropertyId, re.properties[0].id);
  });

  it('buys properties, switches primary residence, toggles tenant rental, installs furnishings, and collects annual rent', () => {
    let state = makeAdult(100000);
    const buy1 = buyOrLeaseProperty(state, 'moisture_homestead', 'owned');
    assert.equal(buy1.success, true);
    state = buy1.state;
    const prop1Id = state.realEstate!.properties[0].id;
    assert.equal(state.realEstate!.primaryPropertyId, prop1Id);

    const buy2 = buyOrLeaseProperty(state, 'sector_sky_apartment', 'owned');
    assert.equal(buy2.success, true);
    state = buy2.state;
    const prop2Id = state.realEstate!.properties[1].id;
    assert.equal(state.realEstate!.properties[1].mode, 'rental');

    const furnRes = installHomeFurnishing(state, prop2Id, 'cantina_bar');
    assert.equal(furnRes.success, true);
    state = furnRes.state;

    const yieldInfo = getPropertyAnnualYieldAndBonuses(state);
    assert.ok(yieldInfo.netAnnualRent > 0);

    const beforeCredits = state.credits;
    state = toggleRealEstateSteward(state);
    state = tickAnnualRealEstate(state, () => 0.5);
    assert.ok(state.credits > beforeCredits);
    assert.ok((state.realEstate?.totalRentCollected ?? 0) > 0);

    const setPrim = setPrimaryResidence(state, prop2Id);
    assert.equal(setPrim.success, true);
    assert.equal(setPrim.state.realEstate?.primaryPropertyId, prop2Id);

    const toggleRent = togglePropertyRentalMode(setPrim.state, prop2Id);
    assert.equal(toggleRent.success, true);

    const sellRes = sellOrTerminateProperty(toggleRent.state, prop1Id);
    assert.equal(sellRes.success, true);
    assert.equal(sellRes.state.realEstate?.properties.length, 1);
  });

  it('hosts household dinners and repairs home condition', () => {
    let state = makeAdult(30000);
    const bought = buyOrLeaseProperty(state, 'outer_rim_hab_unit', 'owned');
    state = bought.state;
    state.realEstate!.properties[0].condition = 60;

    const res = hostHouseholdActivity(state, 'chore_day');
    assert.equal(res.success, true);
    assert.ok(res.state.realEstate!.properties[0].condition > 60);
    assert.equal(res.state.actionsRemaining, 2);

    const second = hostHouseholdActivity(res.state, 'shared_dinner');
    assert.equal(second.success, false);
  });
});

describe('landlord accountability', () => {
  it('loses rent and deed value with neglect, keeps upkeep, and recovers only by paying for repairs', async () => {
    const { annualPropertyQuote, propertyAnnualGrossRent, propertySaleProceeds, rentalCondition, rentalRepairQuote, restoreRentalProperty } = await import('./realEstateHousehold');
    let s = buyOrLeaseProperty(makeAdult(100000),'moisture_homestead','owned').state;
    s = buyOrLeaseProperty(s,'sector_sky_apartment','owned').state;
    const id = s.realEstate!.properties[1].id;
    const initial = s.realEstate!.properties[1];
    const initialRent = propertyAnnualGrossRent(initial), initialProceeds = propertySaleProceeds(initial);
    s.realEstate!.properties[1] = {...initial,condition:46,tenantHappiness:40};
    assert.equal(rentalCondition(s.realEstate!.properties[1]),'at-risk');
    s = tickAnnualRealEstate(s,()=>0.5);
    const vacant = s.realEstate!.properties[1];
    assert.equal(rentalCondition(vacant),'vacant');
    assert.equal(propertyAnnualGrossRent(vacant),0);
    assert.ok(propertySaleProceeds(vacant)<initialProceeds);
    assert.ok(s.chronicle.some(e=>e.title.startsWith('Tenants left')));
    const q=annualPropertyQuote(s)!;
    assert.equal(q.net,-getPropertyAnnualYieldAndBonuses(s).annualUpkeepTotal);
    assert.equal(tickAnnualRealEstate(s,()=>0.5,q).credits,s.credits);
    const repair=rentalRepairQuote(s,id)!;
    assert.equal(restoreRentalProperty({...s,age:2},repair).success,false);
    assert.equal(restoreRentalProperty({...s,credits:0},repair).success,false);
    assert.equal(restoreRentalProperty({...s,currentYear:s.currentYear+1},repair).success,false);
    assert.equal(restoreRentalProperty(s,{...repair,cost:0}).success,false);
    const restored=restoreRentalProperty(s,repair);
    assert.ok(restored.success,restored.message);
    assert.equal(restored.state.credits,s.credits-repair.cost);
    assert.equal(restored.state.actionsRemaining,s.actionsRemaining-1);
    assert.equal(rentalCondition(restored.state.realEstate!.properties[1]),'occupied');
    assert.ok(propertyAnnualGrossRent(restored.state.realEstate!.properties[1])>initialRent/2);
    assert.equal(restoreRentalProperty(restored.state,repair).success,false);
    const sold=sellOrTerminateProperty(s,id);
    assert.equal(sold.state.credits,s.credits+propertySaleProceeds(vacant));
  });
  it('never designates an occupied rental as the primary home on selling a residence',()=>{
    let s=buyOrLeaseProperty(makeAdult(100000),'moisture_homestead','owned').state;
    s=buyOrLeaseProperty(s,'sector_sky_apartment','owned').state;
    s=sellOrTerminateProperty(s,s.realEstate!.primaryPropertyId!).state;
    assert.equal(s.realEstate!.primaryPropertyId,null);
    assert.equal(getPropertyAnnualYieldAndBonuses(s).primaryHome,null);
    assert.equal(s.realEstate!.properties[0].mode,'rental');
  });
});

it('quotes steward fees per managed property and has no unquoted rental payment for a child', async()=>{
  const {annualPropertyQuote, estateStewardAnnualFee}=await import('./realEstateHousehold');
  let s=buyOrLeaseProperty(makeAdult(100000),'moisture_homestead','owned').state;
  s=buyOrLeaseProperty(s,'sector_sky_apartment','owned').state;
  const before=annualPropertyQuote(s)!;
  s=toggleRealEstateSteward(s);
  const fee=estateStewardAnnualFee(s.realEstate!);
  assert.equal(fee,440);
  assert.equal(annualPropertyQuote(s)!.net,before.net-fee);
  assert.equal(tickAnnualRealEstate(s,()=>0.5).credits,s.credits+before.net-fee);
  const child={...s,age:2};
  assert.equal(annualPropertyQuote(child),undefined);
  assert.equal(tickAnnualRealEstate(child,()=>0.5),child);
  assert.equal(tickAnnualRealEstate(s,()=>0.5,null),s);
});
