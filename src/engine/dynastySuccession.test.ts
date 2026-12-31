import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter, ensureDebtState } from './engine';
import {
  calculateChildInheritance,
  continueAsChild,
  designateDynastyHeir,
  getSuccessionReadinessPreview,
  reconcileWillDirectives,
  setUnifiedEstateWill,
} from './dynastySuccession';
import type { CharacterState, RelationshipRecord } from './types';

function makeParentWithChildren(): CharacterState {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Aldric Antilles',
      speciesId: 'human',
      eraId: 'age_of_rebellion',
      factionId: 'rebel_alliance',
      startingAge: 52,
    },
    () => 0.45
  );

  const children: RelationshipRecord[] = [
    {
      id: 'child_eldest',
      name: 'Cade Antilles',
      role: 'Child',
      species: 'Human',
      gender: 'male',
      age: 26,
      affinity: 84,
      birthPlanetId: 'corellia',
      birthHomeworld: 'Corellia',
      currentPlanetId: 'corellia',
      currentHomeworld: 'Corellia',
      forceSensitive: true,
    },
    {
      id: 'child_younger',
      name: 'Lyra Antilles',
      role: 'Child',
      species: 'Human',
      gender: 'female',
      age: 19,
      affinity: 78,
      birthPlanetId: 'naboo',
      birthHomeworld: 'Naboo',
      currentPlanetId: 'corellia',
      currentHomeworld: 'Corellia',
      forceSensitive: false,
    },
  ];

  return {
    ...base,
    age: 52,
    credits: 50_000,
    ownedStarshipIds: ['cr90_corvette'],
    ownedAssetIds: ['cantina_share'],
    debtState: ensureDebtState({
      debtState: {
        activeLoans: [
          {
            loanId: 'loan_1',
            offerId: 'igbc_citizen_loan',
            lenderName: 'InterGalactic Banking Clan',
            title: 'Commercial Guild Credit Line',
            principalRemaining: 12_000,
            annualInterestRate: 0.08,
            takenYear: base.currentYear - 1,
            yearsElapsed: 1,
            isSyndicate: false,
            totalPaid: 3_000,
          },
        ],
        totalSectorTaxPaid: 0,
        totalDebtInterestPaid: 0,
        totalCreditsLostToSinks: 0,
        lastSinkActionYear: {},
      },
    }),
    relationships: [...base.relationships, ...children],
  };
}

describe('Dynasty Succession & Age 50+ Preview', () => {
  it('synchronizes deepLife and everydayExpanded estate wills and never double-stacks charity perks', () => {
    const parent = makeParentWithChildren();
    const baseline = setUnifiedEstateWill(parent, 'equal_children').state;
    const willed = setUnifiedEstateWill(parent, 'galactic_charity');
    assert.equal(willed.success, true);
    assert.equal(willed.state.deepLife?.willDirective, 'galactic_charity');
    assert.equal(willed.state.everydayExpanded?.estateWillPlan, 'charitable_relief');

    const reconciled = reconcileWillDirectives(willed.state);
    assert.equal(reconciled.unifiedId, 'galactic_charity');
    assert.equal(reconciled.grantsCharityBonus, true);

    const baselineHandoff = continueAsChild(
      { ...baseline, alive: false },
      'child_eldest',
      BASE_CATALOG,
      () => 0.34
    );
    const charityHandoff = continueAsChild(
      { ...willed.state, alive: false },
      'child_eldest',
      BASE_CATALOG,
      () => 0.34
    );
    assert.equal(charityHandoff.success, true);
    assert.equal(charityHandoff.inheritedCredits, 0);
    // Single +5 INT/CHA boost only (never +10)
    assert.equal(
      charityHandoff.state.stats.intellect - baselineHandoff.state.stats.intellect,
      5
    );
    assert.equal(
      charityHandoff.state.stats.charisma - baselineHandoff.state.stats.charisma,
      5
    );
    const preview = getSuccessionReadinessPreview(willed.state, BASE_CATALOG);
    assert.equal(charityHandoff.state.stats.intellect, preview.heirs[0].startingStatsEstimate.intellect);
  });

  it('calculates net estate after active debt subtraction and detects collateral backup fallback', () => {
    const parent = makeParentWithChildren();
    const designated = designateDynastyHeir(parent, 'child_younger');
    assert.equal(designated.success, true);

    const activePreview = getSuccessionReadinessPreview(designated.state, BASE_CATALOG);
    assert.equal(activePreview.isAge50Plus, true);
    assert.equal(activePreview.grossCredits, 50_000);
    assert.equal(activePreview.totalDebt, 12_000);
    assert.equal(activePreview.netEstate, 38_000);
    assert.equal(activePreview.usingBackupFallback, false);
    assert.equal(activePreview.primaryHeirId, 'child_younger');
    assert.equal(activePreview.backupHeirId, 'child_eldest');

    // Simulate designated younger heir passing away or leaving household
    const deceasedHeirState: CharacterState = {
      ...designated.state,
      relationships: designated.state.relationships.filter((r) => r.id !== 'child_younger'),
    };
    const fallbackPreview = getSuccessionReadinessPreview(deceasedHeirState, BASE_CATALOG);
    assert.equal(fallbackPreview.usingBackupFallback, true);
    assert.equal(fallbackPreview.primaryHeirId, 'child_eldest');
  });

  it('splits ships, non-starter assets, owned real estate, venues, and portfolio shares evenly under Equal Family Split and 50% Spouse / 50% Heirs', () => {
    const base = makeParentWithChildren();
    const richParent: CharacterState = {
      ...setUnifiedEstateWill(base, 'equal_children').state,
      alive: false,
      credits: 32_000, // 32,000 - 12,000 debt = 20,000 net estate
      ownedStarshipIds: ['cr90_corvette', 'yt1300_freighter'],
      ownedAssetIds: ['spaceport_bunk', 'lower_level_apt', 'cantina_share'],
      shipUpgradesByShipId: {
        cr90_corvette: ['hyperdrive_coils'],
        yt1300_freighter: ['deflector_plating'],
      },
      portfolio: {
        kuati_drive_yards: { shares: 11, avgCost: 800 },
      },
      realEstate: {
        properties: [
          {
            id: 're_manor',
            listingId: 'republica_manor',
            name: 'Republica Manor',
            planetId: 'coruscant',
            planetName: 'Coruscant',
            tier: 4,
            ownership: 'owned',
            mode: 'residence',
            condition: 95,
            purchaseValue: 165_000,
            annualUpkeep: 7800,
            baseAnnualRent: 31000,
            installedFurnishings: [],
            acquiredYear: base.currentYear - 4,
            tenantHappiness: 90,
          },
          {
            id: 're_spire',
            listingId: 'cloud_spire_suite',
            name: 'Cloud Spire Suite',
            planetId: 'bespin',
            planetName: 'Bespin',
            tier: 3,
            ownership: 'owned',
            mode: 'rental',
            condition: 92,
            purchaseValue: 58_000,
            annualUpkeep: 2900,
            baseAnnualRent: 11200,
            installedFurnishings: [],
            acquiredYear: base.currentYear - 2,
            tenantHappiness: 88,
          },
          {
            id: 're_leased',
            listingId: 'sector_sky_apartment',
            name: 'Leased Sky Pad',
            planetId: 'corellia',
            planetName: 'Corellia',
            tier: 2,
            ownership: 'leased',
            mode: 'residence',
            condition: 85,
            purchaseValue: 18_500,
            annualUpkeep: 2100,
            baseAnnualRent: 3800,
            installedFurnishings: [],
            acquiredYear: base.currentYear - 1,
            tenantHappiness: 80,
          },
        ],
        primaryPropertyId: 're_manor',
        stewardAutoCollect: true,
        lastHouseholdActivityYear: base.currentYear,
        sharedDinnersHosted: 2,
        totalRentCollected: 5000,
      },
      ownedVenues: [
        {
          id: 'venue_1',
          name: 'Corellia Lounge',
          typeId: 'spaceport_cantina',
          planet: 'Corellia',
          securityTier: 2,
          operatingPolicy: 'legitimate',
          baseAnnualProfit: 900,
        },
        {
          id: 'venue_2',
          name: 'Naboo Salon',
          typeId: 'nar_shaddaa_casino',
          planet: 'Naboo',
          securityTier: 1,
          operatingPolicy: 'legitimate',
          baseAnnualProfit: 750,
        },
      ],
    };

    const preview = getSuccessionReadinessPreview(richParent, BASE_CATALOG);
    assert.equal(preview.starshipsCount, 2);
    // 2 non-starter assets + 2 owned real estate + 2 venues (excludes spaceport_bunk and leased real estate)
    assert.equal(preview.assetsCount, 6);

    const share0 = calculateChildInheritance(richParent, true, 'child_eldest');
    const share1 = calculateChildInheritance(richParent, true, 'child_younger');
    assert.equal(share0.creditsShare, 10_000);
    assert.equal(share1.creditsShare, 10_000);
    assert.deepEqual(share0.starshipIds, ['cr90_corvette']);
    assert.deepEqual(share1.starshipIds, ['yt1300_freighter']);
    assert.deepEqual(share0.assetIds, ['lower_level_apt']);
    assert.deepEqual(share1.assetIds, ['cantina_share']);
    assert.deepEqual(share0.realEstatePropertyIds, ['re_manor']);
    assert.deepEqual(share1.realEstatePropertyIds, ['re_spire']);
    assert.deepEqual(share0.venueIds, ['venue_1']);
    assert.deepEqual(share1.venueIds, ['venue_2']);

    const heir0 = continueAsChild(richParent, 'child_eldest', BASE_CATALOG, () => 0.4).state;
    const heir1 = continueAsChild(richParent, 'child_younger', BASE_CATALOG, () => 0.4).state;
    assert.deepEqual(heir0.ownedStarshipIds, ['cr90_corvette']);
    assert.deepEqual(heir1.ownedStarshipIds, ['yt1300_freighter']);
    assert.ok(heir0.ownedAssetIds.includes('lower_level_apt'));
    assert.ok(!heir0.ownedAssetIds.includes('cantina_share'));
    assert.ok(heir1.ownedAssetIds.includes('cantina_share'));
    assert.ok(!heir1.ownedAssetIds.includes('lower_level_apt'));
    assert.deepEqual(
      heir0.realEstate?.properties.map((p) => p.id),
      ['re_manor']
    );
    assert.equal(heir0.housingTierId, 'planetary_estate');
    assert.deepEqual(
      heir1.realEstate?.properties.map((p) => p.id),
      ['re_spire']
    );
    assert.equal(heir1.housingTierId, 'core_spire');
    assert.deepEqual(
      heir0.ownedVenues?.map((v) => v.id),
      ['venue_1']
    );
    assert.deepEqual(
      heir1.ownedVenues?.map((v) => v.id),
      ['venue_2']
    );
    assert.deepEqual(Object.keys(heir0.shipUpgradesByShipId ?? {}), ['cr90_corvette']);
    assert.deepEqual(Object.keys(heir1.shipUpgradesByShipId ?? {}), ['yt1300_freighter']);
    assert.equal(heir0.portfolio?.kuati_drive_yards?.shares, 6);
    assert.equal(heir1.portfolio?.kuati_drive_yards?.shares, 5);

    // Spouse & Heirs with a living spouse splits remaining credits AND ships/properties evenly
    const withSpouseAndWill: CharacterState = {
      ...setUnifiedEstateWill({ ...richParent, alive: true }, 'spouse_and_heirs').state,
      alive: false,
      relationships: [
        ...richParent.relationships,
        {
          id: 'spouse_1',
          name: 'Mira Antilles',
          role: 'Spouse',
          married: true,
          alive: true,
          species: 'Human',
          affinity: 90,
        },
      ],
    };
    const spShare0 = calculateChildInheritance(withSpouseAndWill, true, 'child_eldest');
    const spShare1 = calculateChildInheritance(withSpouseAndWill, true, 'child_younger');
    assert.equal(spShare0.creditsShare, 5_000);
    assert.equal(spShare1.creditsShare, 5_000);
    assert.deepEqual(spShare0.starshipIds, ['cr90_corvette']);
    assert.deepEqual(spShare1.starshipIds, ['yt1300_freighter']);
    assert.deepEqual(spShare0.assetIds, ['lower_level_apt']);
    assert.deepEqual(spShare1.assetIds, ['cantina_share']);
    assert.deepEqual(spShare0.realEstatePropertyIds, ['re_manor']);
    assert.deepEqual(spShare1.realEstatePropertyIds, ['re_spire']);

    // Primary Heir Vault with younger child designated directs 100% including 15% vault to younger child
    const primaryYoungerParent: CharacterState = {
      ...setUnifiedEstateWill(
        designateDynastyHeir({ ...richParent, alive: true }, 'child_younger').state,
        'primary_heir'
      ).state,
      alive: false,
    };
    assert.equal(calculateChildInheritance(primaryYoungerParent, true, 'child_eldest').creditsShare, 0);
    assert.deepEqual(calculateChildInheritance(primaryYoungerParent, true, 'child_eldest').starshipIds, []);
    const primaryShare = calculateChildInheritance(primaryYoungerParent, true, 'child_younger');
    assert.equal(primaryShare.creditsShare, 20_000);
    assert.deepEqual(primaryShare.starshipIds, ['cr90_corvette', 'yt1300_freighter']);
    assert.deepEqual(primaryShare.realEstatePropertyIds, ['re_manor', 're_spire']);
    assert.deepEqual(primaryShare.venueIds, ['venue_1', 'venue_2']);

    // Galactic Relief Endowment donates ships, properties, real estate, venues, and stock portfolio
    const charityParent: CharacterState = {
      ...setUnifiedEstateWill({ ...richParent, alive: true }, 'galactic_charity').state,
      alive: false,
    };
    const charityHeir = continueAsChild(charityParent, 'child_eldest', BASE_CATALOG, () => 0.4).state;
    assert.equal(charityHeir.credits, 0);
    assert.deepEqual(charityHeir.ownedStarshipIds, []);
    assert.equal(charityHeir.realEstate, undefined);
    assert.deepEqual(charityHeir.ownedVenues ?? [], []);
    assert.deepEqual(charityHeir.portfolio ?? {}, {});
  });
});

