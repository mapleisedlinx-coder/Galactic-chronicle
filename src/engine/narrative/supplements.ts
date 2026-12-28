import { isLivingSpouseRelationship } from '../personal/relationships';
import type {
  CharacterState,
  GameCatalog,
  LivingMemoryRecord,
  RivalRecord,
  StoryEngineState,
} from '../types';
import { composeApexAscensionSummary } from '../narrative/sagaProse.js';
import { formatGalacticYear } from '../enginePrimitives';
import type { HoloBiographyReport } from '../expansion/state';
import {
  capFirst,
  formatNameList,
  lowerFirst,
  sanitizeThirdPerson,
  stripMarkdownAndNoise,
  stripNovelTelemetry,
  toRoman,
  weaveLogBodyIntoClause,
} from './prose';
import type { PronounSet } from './prose';
import { describeForceResonance, describeRankAsLiteraryStation } from './scenes';
import type { PhaseBucket } from './chronology';

interface SupplementTracker {
  usedCareerKeys: Set<string>;
  usedScarIds: Set<string>;
  usedMemoryIds: Set<string>;
  usedRivalIds: Set<string>;
  mentionedCompanionBlock: boolean;
  mentionedForceBlock: boolean;
  mentionedFleetBlock: boolean;
  mentionedCanonBlock: boolean;
  mentionedSupremacyBlock: boolean;
}

export function createSupplementTracker(): SupplementTracker {
  return {
    usedCareerKeys: new Set<string>(),
    usedScarIds: new Set<string>(),
    usedMemoryIds: new Set<string>(),
    usedRivalIds: new Set<string>(),
    mentionedCompanionBlock: false,
    mentionedForceBlock: false,
    mentionedFleetBlock: false,
    mentionedCanonBlock: false,
    mentionedSupremacyBlock: false,
  };
}

export function buildChapterSupplements(
  bucket: PhaseBucket,
  isFirstAdultChapter: boolean,
  isLastChapter: boolean,
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet,
  storyEngine: StoryEngineState,
  tracker: SupplementTracker
): string[] {
  const extraParagraphs: string[] = [];
  const maxY = bucket.maxYear;
  let addedDramaticBreak = false;
  const ensureSceneBreak = () => {
    if (!addedDramaticBreak && bucket.entries.length > 0) {
      extraParagraphs.push('* * *');
      addedDramaticBreak = true;
    }
  };

  // 1. Career progression in this timeframe — literary station & command weight
  const matchingJobs = [...state.careerHistory]
    .sort((a, b) => a.startYear - b.startYear)
    .filter((job) => {
      const key = `${job.jobId}:${job.startYear}`;
      if (tracker.usedCareerKeys.has(key)) return false;
      return job.startYear <= maxY + 1 || isLastChapter;
    });

  if (matchingJobs.length > 0) {
    for (const j of matchingJobs) tracker.usedCareerKeys.add(`${j.jobId}:${j.startYear}`);
    if (matchingJobs.length === 1) {
      const j = matchingJobs[0]!;
      const fac = catalog.factions.find((f) => f.id === j.factionId)?.name ?? j.factionId;
      const span =
        j.endYear !== null
          ? `from ${formatGalacticYear(j.startYear)} through ${formatGalacticYear(j.endYear)}`
          : `from ${formatGalacticYear(j.startYear)} onward`;
      const station = describeRankAsLiteraryStation(j.rankTier, j.title);
      extraParagraphs.push(
        `Duty anchored those seasons: ${span}, ${state.name} served the ${fac} as ${station}, learning how much silence and steady nerve it took to make subordinates follow without flinching.`
      );
    } else {
      const jobSegments = matchingJobs.map((j) => {
        const fac = catalog.factions.find((f) => f.id === j.factionId)?.shortName ?? j.factionId;
        const span =
          j.endYear !== null
            ? `${formatGalacticYear(j.startYear)} to ${formatGalacticYear(j.endYear)}`
            : `beginning in ${formatGalacticYear(j.startYear)}`;
        return `${j.title} for the ${fac} (${span})`;
      });
      extraParagraphs.push(
        `Merit was written in ink and scar tissue alike. Advancement carried ${state.name} from billet to billet, serving as ${formatNameList(
          jobSegments
        )}—each new rank tightening the circle of trust and the margin for error.`
      );
    }
  }

  // 2. Scars & reputation marks — felt cost rather than catalog dump
  const matchingScars = (storyEngine.scars ?? []).filter((scar) => {
    if (tracker.usedScarIds.has(scar.id)) return false;
    return scar.acquiredYear <= maxY + 1 || isLastChapter;
  });

  if (matchingScars.length > 0) {
    ensureSceneBreak();
    for (const s of matchingScars) tracker.usedScarIds.add(s.id);
    const scarSentences = matchingScars.map((s) => {
      const origin = s.originNote
        ? `—caught the day ${lowerFirst(
            weaveLogBodyIntoClause(stripNovelTelemetry(sanitizeThirdPerson(s.originNote, p, state.name)), p.subject)
          )}`
        : '';
      return `the ${s.name} won on ${s.planetName} in ${formatGalacticYear(s.acquiredYear)}${origin}`;
    });
    extraParagraphs.push(
      `The war wrote its receipts where no uniform could hide them. From that campaign forward, ${state.name} carried ${formatNameList(
        scarSentences
      )}—proof that survival never came without an invoice.`
    );
  }

  // 3. Living memories from this timeframe — intimate sensory vignettes
  const matchingMemories = (storyEngine.memories ?? [])
    .filter((m: LivingMemoryRecord) => {
      if (tracker.usedMemoryIds.has(m.id)) return false;
      if (m.kind === 'origin' && bucket.id !== 'youth' && !isLastChapter) return false;
      return m.year <= maxY + 1 || isLastChapter;
    })
    .sort((a, b) => (b.emotionalWeight ?? 5) - (a.emotionalWeight ?? 5));

  if (matchingMemories.length > 0) {
    ensureSceneBreak();
    const picked = matchingMemories.slice(0, 4);
    for (const m of matchingMemories) tracker.usedMemoryIds.add(m.id);
    const vignetteClauses = picked.map((m, idx) => {
      const npcClause = m.npcName ? ` beside ${m.npcName}` : '';
      const cleanSummary = stripNovelTelemetry(
        sanitizeThirdPerson(m.summary, p, state.name).replace(/\.+$/, '')
      );
      const woven = weaveLogBodyIntoClause(cleanSummary, p.subject);
      const cleanTitle = stripMarkdownAndNoise(m.title);
      if (m.kind === 'origin' || /^born on /i.test(cleanTitle)) {
        return `In those earliest seasons on ${m.planetName}${npcClause}, the shape of the years ahead was already quietly taking hold as ${lowerFirst(
          woven
        )}.`;
      }
      if (idx === 0) {
        return `In quiet hours after engines powered down, one scene returned sharpest of all: ${cleanTitle} on ${m.planetName}${npcClause}, when ${lowerFirst(
          woven
        )}.`;
      }
      return `Equally indelible was ${cleanTitle} on ${m.planetName}${npcClause}, where ${lowerFirst(woven)}.`;
    });
    extraParagraphs.push(vignetteClauses.join(' '));
  }

  // 4. Love, blood, and companions in the black
  if ((isFirstAdultChapter || isLastChapter) && !tracker.mentionedCompanionBlock) {
    const spouse = state.relationships.find(isLivingSpouseRelationship);
    const children = state.relationships.filter((r) => r.isChild);
    const allies = state.relationships.filter(
      (r) =>
        !r.married &&
        !r.isChild &&
        r.role !== 'Parent' &&
        r.role !== 'Guardian' &&
        r.affinity >= 45
    );
    const crewNames = (state.shipCrew ?? []).map((c) => `${c.name}, ${c.role.toLowerCase()}`);
    const squadNames = (state.sagaExpansion?.veteranSquad ?? []).map(
      (t) => `${t.callsign}, ${t.rankLabel.toLowerCase()}`
    );
    const livingCompanionNames = (state.livingCompanions?.roster ?? []).map(
      (c) =>
        `${c.companionId
          .split('_')
          .map((part) => capFirst(part))
          .join(' ')}${c.bloodOathActive ? ', bound by blood oath' : ''}`
    );

    const heartSentences: string[] = [];
    if (spouse) {
      const spouseJob = state.spouseCareer?.occupation
        ? `, who held the line as ${state.spouseCareer.occupation}`
        : '';
      heartSentences.push(
        `Even while entire sectors burned, ${state.name} found home inside the quiet vow shared with ${spouse.name}, a ${spouse.species}${spouseJob}.`
      );
    }
    if (children.length > 0) {
      heartSentences.push(
        `Through ${formatNameList(
          children.map((c) => c.name)
        )}, tomorrow gained actual names and faces—raising the stakes of every jump into contested space.`
      );
    }
    if (
      allies.length > 0 ||
      crewNames.length > 0 ||
      squadNames.length > 0 ||
      livingCompanionNames.length > 0
    ) {
      const roster = [
        ...allies.slice(0, 3).map((a) => `${a.name}`),
        ...livingCompanionNames.slice(0, 2),
        ...crewNames.slice(0, 2),
        ...squadNames.slice(0, 2),
      ];
      heartSentences.push(
        `When docking clamps parted in the dark, ${p.subject} never flew entirely alone; ${formatNameList(
          roster
        )} stood watch along the corridor and wing.`
      );
    }

    if (heartSentences.length > 0) {
      ensureSceneBreak();
      tracker.mentionedCompanionBlock = true;
      extraParagraphs.push(heartSentences.join(' '));
    }
  }

  // 4b. Rivals & antagonists
  const activeRivals = (state.rivals ?? []).filter((riv: RivalRecord) => {
    if (tracker.usedRivalIds.has(riv.id)) return false;
    return riv.spawnYear <= maxY + 2 || isLastChapter;
  });
  if (activeRivals.length > 0) {
    ensureSceneBreak();
    for (const r of activeRivals) tracker.usedRivalIds.add(r.id);
    const leadRival = activeRivals[0]!;
    const rivalDescriptions = activeRivals.slice(0, 3).map((r) => {
      const cause = r.reason ? ` over the ${r.reason.toLowerCase()}` : '';
      if (r.status === 'defeated') {
        return `${r.name}${cause}, whom ${p.subject} outlasted and broke`;
      }
      if (r.status === 'allied') {
        return `${r.name}${cause}, forged at last into a wary ally`;
      }
      return `${r.name}${cause}, still circling just beyond sensor range`;
    });
    const coda =
      leadRival.status === 'defeated'
        ? ` Even surviving enemy briefs conceded that crossing ${state.name} carried a fatal price.`
        : ` On encrypted HoloNet frequencies, ${leadRival.name}'s callsign remained a cold reminder not to blink first.`;
    extraParagraphs.push(
      `Every ascent bred shadows sharp enough to bleed: ${state.name} traded moves with ${formatNameList(
        rivalDescriptions
      )}.${coda}`
    );
  }

  // 5. Force mastery, lightsaber duels & battlefield commendations
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedForceBlock) {
    const learnedPowers = (state.learnedForcePowerIds ?? [])
      .map((pid) => catalog.forcePowers.find((fp) => fp.id === pid)?.name ?? pid)
      .filter(Boolean);
    const ribbonNames = (state.unlockedRibbonIds ?? [])
      .map((rid) => catalog.life?.ribbons?.find((r) => r.id === rid)?.name ?? rid)
      .filter(Boolean);

    const forceParts: string[] = [];
    if (state.forceSensitive && (learnedPowers.length > 0 || report.duelsFought > 0)) {
      const powerClause =
        learnedPowers.length > 0
          ? `, mastering disciplines such as ${formatNameList(learnedPowers)}`
          : '';
      const duelClause =
        report.duelsFought > 0
          ? ` When blades ignited at arm's length, ${p.subject} walked away victorious from ${report.duelsWon} of ${report.duelsFought} lightsaber encounters.`
          : '.';
      forceParts.push(
        `Beneath the noise of thrusters and war rooms, ${state.name} ${describeForceResonance(
          state
        )}${powerClause}${duelClause}`
      );
    }

    if (
      report.militaryBattles > 0 ||
      ribbonNames.length > 0 ||
      (state.militaryCombat?.medals?.length ?? 0) > 0
    ) {
      const medalNames = (state.militaryCombat?.medals ?? []).map((m) => m.name);
      const combatStr =
        report.militaryBattles > 0
          ? `carried ${report.militaryWins} of ${report.militaryBattles} hard-fought engagements`
          : '';
      const honorsList = [...ribbonNames.slice(0, 4), ...medalNames.slice(0, 4)];
      const honorStr =
        honorsList.length > 0
          ? `wore hard-won citations including ${formatNameList(honorsList)}`
          : '';
      const joined = [combatStr, honorStr].filter(Boolean).join(' and ');
      if (joined) {
        forceParts.push(
          `From smoke-blackened landing zones to quiet parade decks, ${state.name} ${joined}.`
        );
      }
    }

    if (forceParts.length > 0) {
      ensureSceneBreak();
      tracker.mentionedForceBlock = true;
      extraParagraphs.push(forceParts.join(' '));
    }
  }

  // 5a. Naval Fleet Command, Armada Escorts & Bridge Staff
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedFleetBlock && state.fleetCommand) {
    ensureSceneBreak();
    tracker.mentionedFleetBlock = true;
    const fc = state.fleetCommand;
    const escorts = fc.escortShips ?? [];
    const officers = fc.officers ?? [];
    const stats = fc.battleStats;
    const capturedEscorts = escorts.filter((s) => s.acquiredVia === 'captured');

    const fleetSentences: string[] = [];
    const refitNote = fc.upgradeLevel > 1 ? `, Refit ${toRoman(fc.upgradeLevel)}` : '';
    const escortTail =
      escorts.length > 0
        ? `, screened through black space by ${escorts.length} escort${
            escorts.length === 1 ? '' : 's'
          }—foremost the ${formatNameList(
            escorts.slice(0, 3).map((e) => `${e.hullName} ${e.name}`)
          )}${
            capturedEscorts.length > 0
              ? `, including ${capturedEscorts.length === 1 ? 'a vessel' : `${capturedEscorts.length} hulls`} wrested from enemy fire as a Captured Prize`
              : ''
          }`
        : '';
    fleetSentences.push(
      `High above contested gravity wells, ${state.name} kept watch from the forward viewport of the ${fc.hullName} "${fc.callsign}"${refitNote}${escortTail}.`
    );

    if (officers.length > 0) {
      fleetSentences.push(
        `Along the tactical pit stood trusted bridge officers—${formatNameList(
          officers.slice(0, 3).map((o) => `${o.name}, ${o.roleLabel.toLowerCase()}`)
        )}—whose calm voices cut cleanly through battle-deck static.`
      );
    }

    const fleetRecordBits: string[] = [];
    if (fc.missionsCompleted > 0) fleetRecordBits.push(`${fc.missionsCompleted} combat sorties`);
    if (stats?.majorBattlesWon) fleetRecordBits.push(`${stats.majorBattlesWon} major fleet engagements`);
    if (stats?.shipsCaptured) fleetRecordBits.push(`${stats.shipsCaptured} enemy warships taken`);
    if (fc.patrol?.sectorName && fc.patrol.directiveId !== 'standby_reserve') {
      fleetRecordBits.push(`relentless pickets across the ${fc.patrol.sectorName}`);
    }
    if (fleetRecordBits.length > 0) {
      fleetSentences.push(
        `The flagship's navigation logs bore quiet witness to ${formatNameList(fleetRecordBits)}.`
      );
    }

    extraParagraphs.push(fleetSentences.join(' '));
  }

  // 5b. Leadership Council, Doctrines & Apex Supremacy
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedSupremacyBlock) {
    const apexProse = composeApexAscensionSummary(state, catalog);
    if (apexProse) {
      ensureSceneBreak();
      tracker.mentionedSupremacyBlock = true;
      extraParagraphs.push(stripNovelTelemetry(sanitizeThirdPerson(apexProse, p, state.name)));
    }
  }

  // 6. Ripples, Defections, Canon Divergence & Final Horizon
  if (isLastChapter && !tracker.mentionedCanonBlock) {
    tracker.mentionedCanonBlock = true;

    const pendingRipples = storyEngine.pendingRipples ?? [];
    if (pendingRipples.length > 0) {
      const rippleList = pendingRipples.slice(0, 3).map((rp) => {
        const origin = stripMarkdownAndNoise(rp.originTitle);
        return `"${stripMarkdownAndNoise(rp.title)}"—a storm set loose at ${origin}, still hurtling toward ${formatGalacticYear(
          rp.triggerYear
        )}`;
      });
      extraParagraphs.push(
        `Even then, the past refused to stay buried; along distant lanes, older choices still gathered momentum as ${formatNameList(
          rippleList
        )}.`
      );
    }

    if (report.factionsBetrayed.length > 0) {
      extraParagraphs.push(
        `Oaths meant nothing once conscience turned. Having broken cleanly with ${formatNameList(
          report.factionsBetrayed
        )}, ${p.subject} answered only to ${p.possessive} own compass across shifting regimes.`
      );
    }

    if (report.flippedWorldSummaries.length > 0) {
      const worldList = report.flippedWorldSummaries.map(
        (w) => `${w.planetName} (brought under ${w.newController} banners)`
      );
      extraParagraphs.push(
        `Entire star-charts tore along the seams in ${p.possessive} wake. Worlds once thought settled by fate—${formatNameList(
          worldList
        )}—stood remade, bending galactic history ${report.canonDivergencePct}% off its charted course.`
      );
    }

    if (!state.alive) {
      const deathText = state.causeOfDeath
        ? stripNovelTelemetry(sanitizeThirdPerson(state.causeOfDeath, p, state.name))
        : 'the quiet accumulation of years';
      extraParagraphs.push(
        `In ${formatGalacticYear(state.currentYear)}, at age ${state.age}, ${
          state.name
        }'s final watch ended through ${deathText}. A fortune of ${state.credits.toLocaleString()} credits lingered behind in the vaults, along with a circle forever altered—and a silence no broadcast could quite fill.`
      );
    } else if (state.age < 16 && !state.currentJobId && state.careerHistory.length === 0) {
      extraParagraphs.push(
        `By ${formatGalacticYear(state.currentYear)}, at age ${state.age}, the ink remained barely dry upon ${
          state.name
        }'s chronicle—a young witness looking out toward whatever storm waited beyond the rim.`
      );
    } else {
      extraParagraphs.push(
        `By ${formatGalacticYear(state.currentYear)}, at age ${state.age}, the ink remained wet upon ${
          state.name
        }'s chronicle. Still moving through the galaxy as ${report.currentCareerTitle}, with ${state.credits.toLocaleString()} credits backing the next jump, ${p.subject} looked out toward whatever waited beyond the rim.`
      );
    }
  }

  return extraParagraphs;
}
