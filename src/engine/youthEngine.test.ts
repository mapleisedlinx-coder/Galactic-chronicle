import {generateFamilyBackgroundSeed} from './familyLore';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, createCharacter } from './engine';
import {
  completeYouthRiteOfPassage,
  ensureYouthJourneyState,
  evaluateMemoryDrillTier,
  evaluateReflexPulseAttempt,
  evaluateReflexPulseSeriesTier,
  evaluateSlicingDrillTier,
  evaluateTargetVolleyTier,
  generateVolleyWave,
  getAvailableCapersForState,
  getReflexDrillZones,
  getReflexPulseSpeed,
  getSlicingTrackSpeed,
  getSlicingTrackStart,
  getYearlyYouthDrill,
  getYouthDrillYearTier,
  getYouthPacingSummary,
  getYouthStageForAge,
  graduateYouthToAdulthood,
  joinYouthClub,
  REFLEX_PULSE_ROUNDS,
  resolveYouthCaperChoice,
  resolveYouthDrillOutcome,
  resolveYouthReflexDrill,
  resolveYouthReflexPulseSeries,
  selectYouthFirstKeepsake,
  VOLLEY_MINE_GRACE_MS,
  YOUTH_DRILL_GAMES,
} from './youthEngine';

// Positive supervised-drill fixtures contain genuine local adult parents.
function supervisedChild(name:string,eraId:string,speciesId:string,age:number){
 const catalog=buildCatalogForEra(eraId);
 const familySeed=generateFamilyBackgroundSeed(catalog,{characterName:name,eraId,speciesId,homeworld:'Coruscant',factionId:'independent_civilian',startingAge:age,forcedStructure:'two_parents'},makeSeededRng(112));
 return createCharacter(catalog,{name,eraId,speciesId,factionId:'independent_civilian',homeworld:'Coruscant',startingAge:age,familySeed},makeSeededRng(82055));
}

describe('youthEngine (Ages 0-16 childhood overhaul)', () => {
  it('resolves all four growth stages cleanly across ages 0-16', () => {
    assert.equal(getYouthStageForAge(0).id, 'cradle');
    assert.equal(getYouthStageForAge(3).id, 'cradle');
    assert.equal(getYouthStageForAge(4).id, 'youngling');
    assert.equal(getYouthStageForAge(10).id, 'padawan_crew');
    assert.equal(getYouthStageForAge(15).id, 'coming_of_age');
  });

  it('rotates deterministically across all 4 yearly youth drills as age advances', () => {
    assert.equal(YOUTH_DRILL_GAMES.length, 4);
    assert.equal(getYearlyYouthDrill(0).id, 'reflex_pulse');
    assert.equal(getYearlyYouthDrill(1).id, 'holocron_memory');
    assert.equal(getYearlyYouthDrill(2).id, 'holo_targets');
    assert.equal(getYearlyYouthDrill(3).id, 'datapad_slicing');
    assert.equal(getYearlyYouthDrill(4).id, 'reflex_pulse');
    assert.equal(getYearlyYouthDrill(15).id, 'datapad_slicing');
  });

  it('enforces tighter Reflex Pulse Gold thresholds and evaluates Memory, Targets, and Slicing tiers accurately', () => {
    const cradleZones = getReflexDrillZones('cradle');
    const comingZones = getReflexDrillZones('coming_of_age');
    assert.ok(cradleZones.goldHalfWidth <= 0.07, 'Cradle Gold half-width is tightened');
    assert.ok(comingZones.goldHalfWidth < cradleZones.goldHalfWidth, 'Later stages tighten Gold further');

    // Coming-of-Age at position 0.58 (dist 0.08) used to be Gold; now it is Silver!
    const teen = {
      ...createCharacter(BASE_CATALOG, {
        name: 'Talia Voss',
        eraId: 'clone_wars',
        speciesId: 'human',
        factionId: 'independent',
        startingAge: 16,
      }),
      age: 16,
    };
    const silverHit = resolveYouthReflexDrill(teen, 0.58);
    assert.equal(getYouthDrillYearTier(silverHit.state), 'silver');
    const goldHit = resolveYouthReflexDrill(silverHit.state, 0.52);
    assert.equal(getYouthDrillYearTier(goldHit.state), 'gold');

    // Memory evaluator: 0 slips = Gold, 1 slip = Silver, 2+ or incomplete = Standard
    assert.equal(evaluateMemoryDrillTier(0, true), 'gold');
    assert.equal(evaluateMemoryDrillTier(1, true), 'silver');
    assert.equal(evaluateMemoryDrillTier(2, true), 'standard');
    assert.equal(evaluateMemoryDrillTier(0, false), 'standard');

    // Holo-Target Volley evaluator: decoy hits forfeit Gold
    assert.equal(evaluateTargetVolleyTier(10, 0, 'padawan_crew'), 'gold');
    assert.equal(evaluateTargetVolleyTier(12, 1, 'padawan_crew'), 'silver');
    assert.equal(evaluateTargetVolleyTier(3, 1, 'padawan_crew'), 'standard');

    // Datapad Slicing evaluator
    assert.equal(evaluateSlicingDrillTier(4, 4, false), 'gold');
    assert.equal(evaluateSlicingDrillTier(3, 4, false), 'silver');
    assert.equal(evaluateSlicingDrillTier(3, 4, true), 'silver');
    assert.equal(evaluateSlicingDrillTier(1, 4, true), 'standard');

    // Unified outcome commits lastDrillGameId and incremental tier upgrades cleanly
    const age2Kid=supervisedChild('Talia Voss','clone_wars','human',2);
    const silverOutcome = resolveYouthDrillOutcome(age2Kid, 'holo_targets', 'silver', '6 hits · 1 mine');
    assert.equal(silverOutcome.success, true);
    assert.equal(ensureYouthJourneyState(silverOutcome.state).lastDrillGameId, 'holo_targets');
    assert.equal(getYouthDrillYearTier(silverOutcome.state), 'silver');

    const goldUpgrade = resolveYouthDrillOutcome(silverOutcome.state, 'holo_targets', 'gold', '8 hits · 0 mines');
    assert.equal(goldUpgrade.success, true);
    assert.equal(getYouthDrillYearTier(goldUpgrade.state), 'gold');
    assert.equal(ensureYouthJourneyState(goldUpgrade.state).drillWins, 1);

    // Multi-pulse Reflex Pulse series evaluator requires full 3-pulse sequence for Gold
    assert.equal(REFLEX_PULSE_ROUNDS, 3);
    assert.equal(evaluateReflexPulseAttempt(0.5, 'cradle').tier, 'gold');
    assert.equal(evaluateReflexPulseAttempt(0.59, 'cradle').tier, 'silver');
    assert.equal(evaluateReflexPulseAttempt(0.1, 'cradle').tier, 'standard');

    // A single touch (1 pulse) can never achieve Gold
    assert.equal(evaluateReflexPulseSeriesTier([0.5], 'cradle').tier, 'silver');
    // 2 Gold + 1 Silver across 3 pulses earns Gold
    assert.equal(evaluateReflexPulseSeriesTier([0.5, 0.52, 0.59], 'cradle').tier, 'gold');
    // 2 Gold + 1 complete miss drops to Silver
    assert.equal(evaluateReflexPulseSeriesTier([0.5, 0.51, 0.1], 'cradle').tier, 'silver');
    // 3 misses earns Standard
    assert.equal(evaluateReflexPulseSeriesTier([0.1, 0.9, 0.12], 'cradle').tier, 'standard');

    // End-to-end 3-pulse series resolution
    const age0Kid = supervisedChild('Pulse Kid','reign_of_empire','human',0);
    const seriesSilver = resolveYouthReflexPulseSeries(age0Kid, [0.5, 0.59, 0.1]);
    assert.equal(seriesSilver.success, true);
    assert.equal(getYouthDrillYearTier(seriesSilver.state), 'silver');
    const seriesGold = resolveYouthReflexPulseSeries(seriesSilver.state, [0.5, 0.51, 0.58]);
    assert.equal(seriesGold.success, true);
    assert.equal(getYouthDrillYearTier(seriesGold.state), 'gold');
    assert.equal(ensureYouthJourneyState(seriesGold.state).drillWins, 1);
  });

  it('prevents Holo-Target Volley bait-and-switch mines and keeps Reflex & Slicing pacing fair', () => {
    // 1. Volley wave never puts a mine or duplicate target on the previous target or just-tapped cell
    assert.ok(VOLLEY_MINE_GRACE_MS >= 150);
    for (let prevTarget = 0; prevTarget < 9; prevTarget += 1) {
      for (let sample = 0; sample < 25; sample += 1) {
        let seed = (prevTarget + 1) * 97 + sample * 31;
        const rng = () => {
          seed = (seed * 1664525 + 1013904223) % 4294967296;
          return seed / 4294967296;
        };
        const waveYoung = generateVolleyWave(2, prevTarget, prevTarget, rng);
        assert.equal(waveYoung.length, 9);
        assert.equal(waveYoung.filter((c) => c === 'target').length, 1);
        assert.equal(waveYoung.filter((c) => c === 'decoy').length, 1);
        assert.equal(waveYoung[prevTarget], 'empty', 'Previous target slot stays safe on wave swap');

        const waveOlder = generateVolleyWave(12, prevTarget, (prevTarget + 1) % 9, rng);
        assert.equal(waveOlder.filter((c) => c === 'target').length, 1);
        assert.equal(waveOlder.filter((c) => c === 'decoy').length, 2);
        assert.notEqual(waveOlder[prevTarget], 'decoy', 'Never bait-and-switch mine onto previous target');
        assert.notEqual(waveOlder[(prevTarget + 1) % 9], 'decoy', 'Never spawn mine onto just-tapped cell');
      }
    }

    // 2. Reflex pulse speed escalates smoothly by stage & round, slows under reduceMotion, and remains humanly lockable
    const cradleR0 = getReflexPulseSpeed(1.05, 0, false);
    const cradleR2 = getReflexPulseSpeed(1.05, 2, false);
    const teenR2 = getReflexPulseSpeed(1.78, 2, false);
    const teenR2Reduced = getReflexPulseSpeed(1.78, 2, true);
    assert.ok(cradleR2 > cradleR0);
    assert.ok(teenR2 > cradleR2);
    assert.ok(teenR2 <= 1.3, 'Teen pulse 3 speed stays humanly reactable');
    assert.ok(teenR2Reduced < teenR2);

    // 3. Datapad slicing tracks always start at alternating outer edges well outside the center lock gate
    for (let idx = 0; idx < 4; idx += 1) {
      const start = getSlicingTrackStart(idx);
      assert.ok(Math.abs(start.pos - 0.5) >= 0.3, `Track ${idx} starts outside center target zone`);
      assert.equal(start.dir, idx % 2 === 0 ? 1 : -1);
      const speed = getSlicingTrackSpeed(idx, false);
      const reducedSpeed = getSlicingTrackSpeed(idx, true);
      assert.ok(speed >= 0.7 && speed <= 1.2);
      assert.ok(reducedSpeed < speed);
    }
  });

  it('lets kids pick a first keepsake, join a youth club, and earn annual club growth on ageUpYear', () => {
    let child = createCharacter(BASE_CATALOG, {
      name: 'Ezra-Style Kid',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'independent',
      startingAge: 0,
    });

    const keepRes = selectYouthFirstKeepsake(child, 'droid_motivator');
    assert.equal(keepRes.success, true);
    assert.equal(ensureYouthJourneyState(keepRes.state).firstKeepsakeId, 'droid_motivator');
    assert.ok(keepRes.state.credits >= child.credits + 120);

    // Prevent picking a second first keepsake
    const dupRes = selectYouthFirstKeepsake(keepRes.state, 'mini_starfighter');
    assert.equal(dupRes.success, false);

    // Join a Youth Crew at age 8 and verify annual credits + stats apply on ageUpYear
    const age8 = { ...keepRes.state, age: 8 };
    const clubRes = joinYouthClub(age8, 'junkyard_builders');
    assert.equal(clubRes.success, true);
    const creditsBefore = clubRes.state.credits;
    const aged = ageUpYear(clubRes.state, BASE_CATALOG, () => 0.5);
    assert.equal(aged.age, 9);
    assert.ok(aged.credits >= creditsBefore + 220, 'Youth club grants annual pocket credits');
  });

  it('resolves multi-choice capers, adds childhood friends to relationships, and awards reflex drills', () => {
    let kid = supervisedChild('Kira Solis','clone_wars','togruta',5);
    kid = { ...kid, age: 5 };

    const capers = getAvailableCapersForState(kid);
    assert.ok(capers.length >= 1);

    // Resolve scrapyard fort choice to make a Childhood Best Friend
    const caperRes = resolveYouthCaperChoice(kid, 'youngling_scrapyard', 'play_fort', () => 0.4);
    assert.equal(caperRes.success, true);
    assert.ok(
      caperRes.state.relationships.some((r) => r.role === 'Childhood Best Friend'),
      'Childhood Best Friend added to real relationships'
    );

    // Second caper in same age blocked until aging up
    const blocked = resolveYouthCaperChoice(caperRes.state, 'youngling_dejarik_match', 'team_up');
    assert.equal(blocked.success, false);

    // Age five has the actual rotating memory drill, not Reflex Pulse.
    assert.equal(resolveYouthReflexDrill(caperRes.state,0.5).state,caperRes.state);
    const drillRes = resolveYouthDrillOutcome(caperRes.state,getYearlyYouthDrill(caperRes.state.age).id,'gold');
    assert.equal(drillRes.success, true);
    assert.equal(ensureYouthJourneyState(drillRes.state).drillBestTier, 'gold');
    assert.equal(getYouthDrillYearTier(drillRes.state), 'gold');
    assert.equal(ensureYouthJourneyState(drillRes.state).drillWins, 1);
  });

  it('supports retrying reflex drills without infinite reward farming and resets cleanly on the next age', () => {
    const kid = supervisedChild('Wren Kestis','reign_of_empire','human',0);
    const baseCredits = kid.credits;
    const baseHealth = kid.stats.health;

    // 1. Standard hit at edge (0.10)
    const std1 = resolveYouthReflexDrill(kid, 0.1);
    assert.equal(std1.success, true);
    assert.equal(getYouthDrillYearTier(std1.state), 'standard');
    assert.equal(std1.state.credits, baseCredits + 10);
    assert.equal(std1.state.stats.health, Math.min(100, baseHealth + 1));

    // 2. Repeated Standard hit grants ZERO extra credits or stats (anti-exploit)
    const std2 = resolveYouthReflexDrill(std1.state, 0.9);
    assert.equal(std2.success, true);
    assert.equal(std2.state.credits, std1.state.credits);
    assert.equal(std2.state.stats.health, std1.state.stats.health);

    // 3. Upgrade to Gold grants only the remaining delta so total equals Gold cap (+25 cr, +4 health)
    const gold = resolveYouthReflexDrill(std2.state, 0.5);
    assert.equal(gold.success, true);
    assert.equal(getYouthDrillYearTier(gold.state), 'gold');
    assert.equal(gold.state.credits, baseCredits + 25);
    assert.equal(gold.state.stats.health, Math.min(100, baseHealth + 4));
    assert.equal(ensureYouthJourneyState(gold.state).drillWins, 1);

    // 4. Subsequent attempt at same age after Gold is blocked
    const locked = resolveYouthReflexDrill(gold.state, 0.5);
    assert.equal(locked.success, false);

    // 5. Next age resets yearly tier cleanly even though lifetime drillBestTier is already 'gold'
    const age1 = { ...gold.state, age: 1 };
    assert.equal(getYouthDrillYearTier(age1), 'none');
    assert.equal(resolveYouthReflexDrill(age1,0.1).state,age1);
    const age1Std = resolveYouthDrillOutcome(age1,getYearlyYouthDrill(1).id,'standard');
    assert.equal(age1Std.success, true);
    assert.equal(getYouthDrillYearTier(age1Std.state), 'standard');

    // Still allows retrying for Gold at Age 1 and increments drillWins to 2
    const age1Gold = resolveYouthDrillOutcome(age1Std.state,getYearlyYouthDrill(1).id,'gold');
    assert.equal(age1Gold.success, true);
    assert.equal(getYouthDrillYearTier(age1Gold.state), 'gold');
    assert.equal(ensureYouthJourneyState(age1Gold.state).drillWins, 2);
  });

  it('unlocks Coming-of-Age Rite of Passage at age 15-16 with permanent title, treasure, and bonus credits', () => {
    let teen = createCharacter(BASE_CATALOG, {
      name: 'Jace Ordo',
      eraId: 'old_republic',
      speciesId: 'human',
      factionId: 'independent',
      startingAge: 15,
    });
    teen = { ...teen, age: 15 };

    const riteRes = completeYouthRiteOfPassage(teen, 'solo_freighter_run');
    assert.equal(riteRes.success, true);
    const journey = ensureYouthJourneyState(riteRes.state);
    assert.equal(journey.riteCompletedId, 'solo_freighter_run');
    assert.equal(journey.riteBadgeTitle, 'Born Star-Pilot');
    assert.ok(journey.treasures.includes('Solo Wings Flight Patch'));
    assert.ok(riteRes.state.credits >= teen.credits + 1400);
  });

  it('tracks pacing milestones to Age 16 and graduates youth perks, stats, merit, and childhood allies into adulthood', () => {
    let kid = supervisedChild('Lyra Bren','age_of_rebellion','human',0);

    const earlyPacing = getYouthPacingSummary(kid);
    assert.equal(earlyPacing.nextMilestoneAge, 4);
    assert.equal(earlyPacing.yearsToMilestone, 4);
    assert.equal(earlyPacing.yearsToAdulthood, 16);

    // Advance to age 4 chapter threshold and verify milestone pocket stipend + morale spark
    kid = { ...kid, age: 3 };
    const creditsAt3 = kid.credits;
    const agedTo4 = ageUpYear(kid, BASE_CATALOG, () => 0.5);
    assert.equal(agedTo4.age, 4);
    assert.ok(agedTo4.credits >= creditsAt3 + 150);
    assert.ok(agedTo4.chronicle.some((c) => c.title.includes('Youngling Years')));

    // Build keepsake, club, friend, gold drill, and rite before stepping into age 16
    let teen = selectYouthFirstKeepsake(agedTo4, 'mini_starfighter').state;
    // Choose an actually offered peer-producing caper at an age-valid snapshot.
    const childYear={...teen,age:5,currentYear:agedTo4.currentYear+1};
    let peerCaper=getAvailableCapersForState(childYear).find(c=>c.choices.some(o=>o.makeFriend));
    const peerState=peerCaper?childYear:{...childYear,age:6,currentYear:childYear.currentYear+1};
    peerCaper=peerCaper??getAvailableCapersForState(peerState).find(c=>c.choices.some(o=>o.makeFriend));
    assert.ok(peerCaper);
    const peerChoice=peerCaper.choices.find(o=>o.makeFriend)!;
    const peer=resolveYouthCaperChoice(peerState,peerCaper.id,peerChoice.id,()=>.99);assert.ok(peer.success);
    // Continue snapshots chronologically: club enrollment occurs after the peer meeting.
    const club=joinYouthClub({...peer.state,age:8,currentYear:agedTo4.currentYear+4},'junkyard_builders');assert.ok(club.success);
    teen=club.state;
    const drillAge=14;
    teen = resolveYouthDrillOutcome({ ...teen, age:drillAge,currentYear:agedTo4.currentYear+drillAge-4 }, getYearlyYouthDrill(drillAge).id, 'gold', 'Actual rotating drill').state;
    teen = completeYouthRiteOfPassage({ ...teen, age: 15,currentYear:teen.currentYear+1 }, 'solo_freighter_run').state;

    const preGradPacing = getYouthPacingSummary(teen);
    assert.equal(preGradPacing.nextMilestoneAge, 16);
    assert.equal(preGradPacing.yearsToAdulthood, 1);
    assert.ok(preGradPacing.readinessPct >= 70);
    assert.ok(preGradPacing.projectedCreditsBonus >= 1500);

    const creditsAt15 = teen.credits;
    const meritAt15 = teen.promotionMerit ?? 0;
    const graduated = ageUpYear(teen, BASE_CATALOG, () => 0.5);
    assert.equal(graduated.age, 16);
    assert.ok(graduated.credits > creditsAt15 + 1000, 'Adulthood graduation awards accumulated youth stipend');
    assert.ok((graduated.promotionMerit ?? 0) > meritAt15, 'Adulthood graduation grants starting Career Merit');
    assert.ok(graduated.youthJourney?.youthGraduation, 'Youth graduation summary persisted');
    assert.ok(
      graduated.relationships.some((r) => r.role === 'Lifelong Friend'),
      'Childhood Best Friend deepens into Lifelong Friend'
    );
    assert.ok(
      (graduated.npcMemoryLedger ?? []).some(
        (n) => n.kind === 'alliance' && n.summary.includes('Grew up together')
      ),
      'Childhood peer recorded in recurring NPC memory ledger'
    );

    // Calling graduateYouthToAdulthood again is idempotent
    const secondCall = graduateYouthToAdulthood(graduated, 16);
    assert.equal(secondCall.milestoneEntry, null);
  });
});
