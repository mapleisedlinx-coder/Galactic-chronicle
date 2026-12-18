import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter, ensureDebtState } from './engine';
import {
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
});
