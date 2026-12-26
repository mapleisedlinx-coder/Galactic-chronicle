import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  adoptOuterRimAlias,
  advanceExpansionPackStep,
  aggregateSenateCoalitionEffects,
  canAdoptOuterRimAlias,
  canCourtRelationship,
  createCharacter,
  evaluateDynastyChronicleMilestones,
  evaluateLegacyScenarioStatuses,
  expireOverdueBuybacksOnAgeUp,
  getAvailableExpansionPacks,
  getBorderAuthorityQuote,
  getForceChildEraPrompt,
  getMarriagePactOptions,
  getSenateCoalitionMeasurePreviews,
  hydrateCatalogForEra,
  issueAssetBuybackNotice,
  migrateCharacterState,
  proposeMarriageWithPact,
  proposeSenateCoalitionMeasure,
  redeemAssetBuyback,
  resolveCourtMartialAppeal,
  resolveForceChildEraChoice,
  syncLegacyScenarioBadges,
  tickSenateCoalitionMeasuresOnAgeUp,
  treatWoundsMedbay,
  triggerCourtMartialNotice,
} from './engine';
import type { CharacterState } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
  fetcher: createLocalFileFetcher(),
});

function makeAdultState(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    catalog,
    {
      name: 'Kaelen Voss',
      gender: 'male',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'coruscant',
      factionId: 'galactic_republic',
      forceSensitive: false,
      startingAge: 28,
    },
    () => 0.42
  );
  return {
    ...base,
    credits: 25_000,
    peakCredits: 25_000,
    actionsRemaining: 4,
    maxActionsPerYear: 4,
    ...overrides,
  };
}

describe('Comprehensive Upgrade Pillar 1 — Failure Recovery & Redemptive Arcs', () => {
  it('treatWoundsMedbay clears activeInjury and records a permanent Lasting Scar', () => {
    const injured = makeAdultState({
      stats: { health: 58, morale: 60, intellect: 55, combat: 60, charisma: 52 },
      activeInjury: {
        id: 'plasma_burn',
        name: 'Plasma Shrapnel Burn',
        severity: 'severe',
        sustainedYear: -21,
        healthPenalty: 15,
        combatPenalty: 8,
        description: 'Severe orbital shrapnel trauma requiring bacta immersion.',
      },
    });

    const res = treatWoundsMedbay(injured, catalog);
    assert.equal(res.success, true);
    assert.equal(res.state.activeInjury, null);
    assert.equal(res.state.lastingScars?.length, 1);
    assert.equal(res.state.lastingScars?.[0].sourceInjuryName, 'Plasma Shrapnel Burn');
    assert.equal(res.state.lastingScars?.[0].gritBonus, 1);
  });

  it('triggers court-martial preview and resolves overturned, denied, and accepted verdicts', () => {
    const officerJob = catalog.jobs.find(
      (j) => j.faction === 'galactic_republic' && j.era.includes('clone_wars') && j.rankTier >= 3
    );
    assert.ok(officerJob, 'expected a tier 3+ republic job in clone_wars');

    const officer = makeAdultState({
      currentJobId: officerJob.id,
      promotionMerit: 50,
    });
    const summoned = triggerCourtMartialNotice(officer, catalog, 'Unauthorized sector jump');
    assert.ok(summoned.pendingCourtMartial);
    assert.equal(summoned.pendingCourtMartial?.currentJobId, officerJob.id);

    // Overturned with rng = 0.01
    const won = resolveCourtMartialAppeal(summoned, 'legal_counsel', catalog, () => 0.01);
    assert.equal(won.success, true);
    assert.equal(won.overturned, true);
    assert.equal(won.state.currentJobId, officerJob.id);
    assert.equal(won.state.pendingCourtMartial, null);

    // Denied with rng = 0.99
    const lost = resolveCourtMartialAppeal(summoned, 'personal_defense', catalog, () => 0.99);
    assert.equal(lost.success, true);
    assert.equal(lost.overturned, false);
    assert.equal(lost.state.pendingCourtMartial, null);
    assert.notEqual(lost.state.currentJobId, officerJob.id);
    assert.equal((lost.state.criminalRecord ?? 0) >= 1, true);

    // Accept sentence directly
    const accepted = resolveCourtMartialAppeal(summoned, 'accept_sentence', catalog);
    assert.equal(accepted.success, true);
    assert.equal(accepted.overturned, false);
    assert.equal(accepted.state.pendingCourtMartial, null);
  });

  it('issues 1-year asset buyback window, allows redemption, and forecloses only after deadline', () => {
    const asset = catalog.life.assets.find((a) => a.price > 0);
    assert.ok(asset);
    const debtor = makeAdultState({
      ownedAssetIds: [asset.id],
      credits: 15_000,
    });

    const noticeRes = issueAssetBuybackNotice(debtor, catalog, 'Muunilinst Factors');
    assert.ok(noticeRes.created);
    assert.equal(noticeRes.state.pendingAssetBuybacks?.length, 1);
    assert.equal(noticeRes.state.ownedAssetIds.includes(asset.id), true);

    // Redeem in time keeps asset and clears lien
    const redeemed = redeemAssetBuyback(noticeRes.state, noticeRes.created.id);
    assert.equal(redeemed.success, true);
    assert.equal(redeemed.state.pendingAssetBuybacks?.length, 0);
    assert.equal(redeemed.state.ownedAssetIds.includes(asset.id), true);
    assert.equal(redeemed.state.credits, 15_000 - noticeRes.created.buybackPrice);

    // Still safe on deadlineYear, foreclosed on deadlineYear + 1
    const onDeadline = expireOverdueBuybacksOnAgeUp(noticeRes.state, noticeRes.created.deadlineYear);
    assert.equal(onDeadline.ownedAssetIds.includes(asset.id), true);
    assert.equal(onDeadline.pendingAssetBuybacks?.length, 1);

    const overdue = expireOverdueBuybacksOnAgeUp(noticeRes.state, noticeRes.created.deadlineYear + 1);
    assert.equal(overdue.ownedAssetIds.includes(asset.id), false);
    assert.equal(overdue.pendingAssetBuybacks?.length, 0);
  });

  it('allows disgraced citizen to adopt an Outer Rim Alias to cool heat and relocate', () => {
    const clean = makeAdultState({ galactic_heat: 5, criminalRecord: 0 });
    assert.equal(canAdoptOuterRimAlias(clean).eligible, false);

    const fugitive = makeAdultState({ galactic_heat: 62, criminalRecord: 2, credits: 5000 });
    assert.equal(canAdoptOuterRimAlias(fugitive).eligible, true);

    const aliased = adoptOuterRimAlias(fugitive, 'Dax Ordo', catalog);
    assert.equal(aliased.success, true);
    assert.equal(aliased.state.outerRimAlias?.active, true);
    assert.equal(aliased.state.outerRimAlias?.aliasName, 'Dax Ordo');
    assert.equal((aliased.state.galactic_heat ?? 100) < 62, true);
    assert.equal(aliased.state.criminalRecord, 1);
    assert.equal(canAdoptOuterRimAlias(aliased.state).eligible, false);
  });
});

describe('Comprehensive Upgrade Pillar 2 — Marriage Pacts, Force Children & Dynasty Milestones', () => {
  it('seals House Marriage Pacts with obligations, political votes, and inherited rival memory', () => {
    const partner = {
      id: 'rel_partner_1',
      name: 'Lyra Wren',
      role: 'Partner',
      species: 'Human',
      affinity: 84,
      alive: true,
      age: 27,
    };
    const base = makeAdultState({
      relationships: [partner],
      credits: 20_000,
    });
    const options = getMarriagePactOptions(base, false);
    assert.equal(options.length, 4);

    const mandalorian = proposeMarriageWithPact(base, partner.id, 'mandalorian_clan', false);
    assert.equal(mandalorian.ok, true);
    assert.equal(mandalorian.state.activeMarriagePact?.pactId, 'mandalorian_clan');
    assert.equal(mandalorian.state.stats.combat, Math.min(100, base.stats.combat + 5));
    assert.ok(
      mandalorian.state.npcMemoryLedger?.some((r) => r.id.includes('feud_mandalorian_clan')),
      'expected inherited clan feud rival in npcMemoryLedger'
    );

    const independent = proposeMarriageWithPact(base, partner.id, 'independent', true);
    assert.equal(independent.ok, true);
    assert.equal(independent.state.activeMarriagePact?.pactId, 'independent');
    assert.equal(
      independent.state.npcMemoryLedger?.some((r) => r.id.includes('feud_')) ?? false,
      false
    );
  });

  it('offers era-appropriate Force-sensitive child decisions and tracks honored preference', () => {
    const forceChild = {
      id: 'child_force_7',
      name: 'Sora Voss',
      role: 'Child',
      species: 'Human',
      affinity: 70,
      alive: true,
      age: 9,
      forceSensitive: true,
    };

    const republicParent = makeAdultState({
      eraId: 'clone_wars',
      relationships: [forceChild],
    });
    const repPrompt = getForceChildEraPrompt(republicParent, forceChild, catalog);
    assert.ok(repPrompt);
    assert.ok(repPrompt.options.some((o) => o.id === 'approach_temple'));

    const imperialParent = makeAdultState({
      eraId: 'dark_times',
      relationships: [forceChild],
    });
    const impPrompt = getForceChildEraPrompt(imperialParent, forceChild, catalog);
    assert.ok(impPrompt);
    assert.ok(impPrompt.options.some((o) => o.id === 'hide_from_inquisitors'));

    const nrParent = makeAdultState({
      eraId: 'new_republic',
      relationships: [forceChild],
    });
    const nrPrompt = getForceChildEraPrompt(nrParent, forceChild, catalog);
    assert.ok(nrPrompt);
    assert.ok(nrPrompt.options.some((o) => o.id === 'new_republic_praxeum'));

    // Choose child's preferred option in Republic era
    const honored = resolveForceChildEraChoice(
      republicParent,
      forceChild.id,
      repPrompt.childPreferenceId,
      catalog
    );
    assert.equal(honored.success, true);
    assert.equal(honored.honoredPreference, true);
    assert.equal(honored.state.forceChildDecisions?.[forceChild.id]?.honoredPreference, true);
    const updatedChild = honored.state.relationships.find((r) => r.id === forceChild.id);
    assert.ok((updatedChild?.affinity ?? 0) > forceChild.affinity);

    // Overrule child's preference in Imperial era
    const nonPreferred = impPrompt.options.find((o) => o.id !== impPrompt.childPreferenceId)!;
    const overruled = resolveForceChildEraChoice(
      imperialParent,
      forceChild.id,
      nonPreferred.id,
      catalog
    );
    assert.equal(overruled.success, true);
    assert.equal(overruled.honoredPreference, false);
    assert.equal(overruled.state.forceChildDecisions?.[forceChild.id]?.honoredPreference, false);

    // Temple enrollment grants +6 Republic/Jedi standing
    const templeChoice = resolveForceChildEraChoice(
      republicParent,
      forceChild.id,
      'approach_temple',
      catalog
    );
    assert.equal(templeChoice.success, true);
    assert.equal(
      templeChoice.state.factionRep.galactic_republic,
      (republicParent.factionRep.galactic_republic ?? 0) + 6
    );

    // Detained parents cannot commit Force-child decisions
    const detainedParent = {
      ...republicParent,
      prison: {
        facilityName: 'Detention Block',
        rulingFactionId: 'galactic_republic',
        yearsRemaining: 2,
        totalSentence: 2,
        securityLevel: 2,
        crimeReason: 'Contraband',
        escapeAttempts: 0,
      },
    };
    const blocked = resolveForceChildEraChoice(detainedParent, forceChild.id, 'approach_temple', catalog);
    assert.equal(blocked.success, false);
  });

  it('evaluates generational Dynasty Family Chronicle Milestones accurately', () => {
    const dynastyState = makeAdultState({
      generation: 3,
      highestRankTier: 8,
      heirloomId: 'beskar_blade',
      activeMarriagePact: {
        pactId: 'mandalorian_clan',
        houseLabel: 'Mandalorian Clan Vow',
        spouseId: 'sp1',
        spouseName: 'Lyra',
        signedYear: -21,
        obligations: 'Aid clan',
        estateRights: 'Shared armor',
        inheritedFeud: 'Rival clan',
        votesBonus: 4,
      },
      ancestralEchoes: {
        echoes: [
          {
            id: 'e1',
            name: 'Orin Voss',
            generation: 1,
            eraName: 'Old Republic',
            title: 'Republic Admiral',
            kind: 'luminous_spirit',
            alignmentAtPassing: 60,
            whisperQuote: 'Hold the line.',
          },
          {
            id: 'e2',
            name: 'Talia Voss',
            generation: 2,
            eraName: 'High Republic',
            title: 'Fleet General',
            kind: 'luminous_spirit',
            alignmentAtPassing: 70,
            whisperQuote: 'Expand the frontier.',
          },
        ],
        lastCommuneYear: null,
        communionCount: 0,
        purifiedPhantomCount: 0,
        activeWhisper: null,
      },
      npcMemoryLedger: [
        {
          id: 'old_rival',
          npcName: 'House Kess',
          role: 'Noble Rival',
          factionId: 'galactic_republic',
          planetId: 'coruscant',
          kind: 'rivalry',
          intensity: 65,
          originAge: 18,
          originYear: -30,
          summary: 'Reconciled old feud.',
          resolved: true,
          lastEchoAge: 28,
        },
      ],
    });

    const milestones = evaluateDynastyChronicleMilestones(dynastyState, catalog);
    assert.equal(milestones.length, 4);
    assert.equal(milestones.every((m) => m.unlocked), true);
  });
});

describe('Comprehensive Upgrade Pillar 3 — Senate Coalition Measures & Border Authority', () => {
  it('enacts Tariff Freeze & Ceasefire Indemnity, modifies border tariffs, and expires cleanly', () => {
    const planet = catalog.planets.find((p) => p.id === 'naboo') ?? catalog.planets[0];
    const seed = makeAdultState({ credits: 20_000 });
    const base = {
      ...seed,
      galacticState: {
        ...seed.galacticState!,
        timelineMode: 'canonical' as const,
        planetControlOverrides: { [planet.id]: 'cis' },
        activeCrises: [
          {
            id: 'crisis_test_1',
            templateId: 'mid_rim_blockade',
            title: 'Mid Rim Trade Blockade',
            summary: 'Contested lanes',
            category: 'blockade' as const,
            eraId: 'clone_wars',
            startedYear: -22,
            yearsElapsed: 1,
            totalYears: 4,
            escalation: 60,
            worldsAtStake: [{ planetId: planet.id, planetName: planet.name, status: 'contested' as const }],
            challengerFactionId: 'cis',
            defenderFactionId: 'galactic_republic',
            playerStanceTakenThisYear: null,
            playerInterventionCount: 0,
          },
        ],
      },
    };

    const beforeQuote = getBorderAuthorityQuote(base, planet, catalog);
    assert.equal(beforeQuote.controllerFactionId, 'cis');

    const previews = getSenateCoalitionMeasurePreviews(base, catalog);
    assert.equal(previews.length, 4);

    // Enact Tariff Freeze (rng 0.05 passes vote, second call 0.99 avoids confidence vote)
    let callCount = 0;
    const tariffRes = proposeSenateCoalitionMeasure(base, 'tariff_freeze', catalog, () => {
      callCount += 1;
      return callCount === 1 ? 0.05 : 0.99;
    });
    assert.equal(tariffRes.success, true);
    assert.equal(tariffRes.passed, true);
    assert.equal(tariffRes.confidenceVoteTriggered, false);

    const afterQuote = getBorderAuthorityQuote(tariffRes.state, planet, catalog);
    assert.ok(
      afterQuote.tariffPct < beforeQuote.tariffPct,
      `expected tariffPct (${afterQuote.tariffPct}) < before (${beforeQuote.tariffPct})`
    );
    assert.equal(aggregateSenateCoalitionEffects(tariffRes.state).tariffModifierPct, -25);

    // Enact Ceasefire Indemnity and verify active crisis escalation drops
    const ceaseRes = proposeSenateCoalitionMeasure(
      tariffRes.state,
      'ceasefire_indemnity',
      catalog,
      () => 0.05
    );
    assert.equal(ceaseRes.passed, true);
    assert.equal(ceaseRes.confidenceVoteTriggered, true);
    assert.equal(
      (ceaseRes.state.galacticState?.activeCrises?.[0].escalation ?? 60) < 60,
      true
    );

    // Expiry tick removes expired measures
    const expired = tickSenateCoalitionMeasuresOnAgeUp(
      tariffRes.state,
      tariffRes.state.currentYear + 10
    );
    assert.equal(expired.senateCoalitionMeasures?.length, 0);
  });
});

describe('Comprehensive Upgrade Pillar 4 — Data-Driven Expansion Packs & Legacy Badges', () => {
  it('progresses the 3-beat Syndicate Bounty Chain, writes memory/route tags, and enforces repeat limit', () => {
    let st = makeAdultState({
      credits: 12_000,
      actionsRemaining: 6,
      maxActionsPerYear: 6,
    });

    const initialPacks = getAvailableExpansionPacks(st, catalog);
    const bountyCard = initialPacks.find((c) => c.pack.id === 'syndicate_bounty_chain');
    assert.ok(bountyCard, 'expected syndicate_bounty_chain available');
    assert.equal(bountyCard.totalSteps, 3);
    assert.equal(bountyCard.stepIndex, 0);

    // Beat 1: Informant
    const beat1 = advanceExpansionPackStep(st, 'syndicate_bounty_chain', 'pay_informant', catalog);
    assert.equal(beat1.success, true);
    assert.equal(beat1.completed, false);
    st = beat1.state;
    assert.equal(st.expansionPackState?.activeChains.syndicate_bounty_chain, 1);

    // Beat 2: Trace
    const beat2 = advanceExpansionPackStep(st, 'syndicate_bounty_chain', 'triangulate_relay', catalog);
    assert.equal(beat2.success, true);
    assert.equal(beat2.completed, false);
    st = beat2.state;
    assert.equal(st.expansionPackState?.activeChains.syndicate_bounty_chain, 2);

    // Beat 3: Capture
    const beat3 = advanceExpansionPackStep(st, 'syndicate_bounty_chain', 'capture_alive', catalog);
    assert.equal(beat3.success, true);
    assert.equal(beat3.completed, true);
    st = beat3.state;
    assert.equal(st.expansionPackState?.completedCounts.syndicate_bounty_chain, 1);
    assert.ok(st.npcMemoryLedger?.some((r) => r.id === 'pack_bounty_witness'));
    assert.ok(st.expansionPackState?.contestedRouteTags.includes('secured_rim_corridor'));

    // Repeat limit is 3, so it remains available again
    const afterOne = getAvailableExpansionPacks(st, catalog).find(
      (c) => c.pack.id === 'syndicate_bounty_chain'
    );
    assert.ok(afterOne);
    assert.equal(afterOne.completedCount, 1);
  });

  it('unlocks Legacy Challenge Scenario Hall of Fame Badges when thresholds are achieved', () => {
    const shipId = catalog.starships[0]?.id ?? 'yt_1300';
    const seedSurvivor = makeAdultState({
      forceSensitive: true,
      age: 36,
      currentYear: 12,
      peakCredits: 65_000,
      ownedStarshipIds: [shipId],
    });
    const richSurvivor: CharacterState = {
      ...seedSurvivor,
      galacticState: {
        ...seedSurvivor.galacticState!,
        timelineMode: 'canonical',
        planetControlOverrides: {
          p1: 'galactic_republic',
          p2: 'galactic_republic',
          p3: 'galactic_republic',
          p4: 'galactic_republic',
          p5: 'galactic_republic',
          p6: 'galactic_republic',
          p7: 'galactic_republic',
          p8: 'galactic_republic',
          p9: 'galactic_republic',
          p10: 'galactic_republic',
        },
      },
    };

    const synced = syncLegacyScenarioBadges(richSurvivor, catalog);
    assert.equal(synced.expansionPackState?.unlockedLegacyBadges.length, 3);
    const statuses = evaluateLegacyScenarioStatuses(synced, catalog);
    const coreIds = new Set([
      'legacy_fugitive_padawan',
      'legacy_rim_trade_dynasty',
      'legacy_border_architect',
    ]);
    assert.equal(
      statuses.filter((s) => coreIds.has(s.id)).every((s) => s.unlocked),
      true
    );
  });

  it('sanitizes legacy/partial relationships during migrateCharacterState and guards canCourtRelationship', () => {
    const base = makeAdultState();
    const malformedRel = {
      id: 'legacy_rel_1',
      name: 'Lyra Kryze',
      role: 'Close Friend',
      affinity: 82,
    } as unknown as CharacterState['relationships'][number];

    // Guarded directly even before migration
    assert.equal(canCourtRelationship(base, malformedRel), true);

    // Migration normalizes missing species/fields cleanly
    const migrated = migrateCharacterState({
      ...base,
      relationships: [malformedRel],
    });
    assert.ok(migrated);
    assert.equal(migrated.relationships[0]?.species, 'Human');
    assert.equal(canCourtRelationship(migrated, migrated.relationships[0]!), true);
  });
});
