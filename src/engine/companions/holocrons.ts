import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { spendActionPoint } from '../actionPoints';
import {
  CharacterState,
  CustomDroidRecord,
  GameCatalog,
  HolocronActionId,
  HolocronArtifactRecord,
  HolocronLegacyState,
  HolocronTradition,
  OwnedVenueRecord,
} from '../types';
import { applyScaledStatMods, enforceAttributeHardCaps } from '../statGrowth';

// ============================================================================
// 3. FORCE GHOST & HOLOCRON LEGACY SYSTEM (MULTI-GENERATION DYNASTY)
// ============================================================================

const DEFAULT_ANCIENT_POWERS_LIGHT = ['force_push', 'mind_trick', 'force_heal', 'battle_meditation'];
const DEFAULT_ANCIENT_POWERS_DARK = ['force_push', 'force_choke', 'force_lightning', 'force_drain'];

export function ensureHolocronLegacyState(state: CharacterState): HolocronLegacyState {
  if (state.holocronLegacy) {
    return state.holocronLegacy;
  }
  return {
    personalHolocron: undefined,
    inheritedHolocrons: [],
    attunedForceGhost: false,
    ghostTradition: undefined,
    ancestorGhost: undefined,
    lastCommuneYear: undefined,
  };
}

export function executeHolocronLegacyAction(
  state: CharacterState,
  actionId: HolocronActionId,
  catalog?: GameCatalog
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot perform Holocron legacy rituals while imprisoned.' };
  }
  const minHolocronAge =
    actionId === 'record_personal_holocron' || actionId === 'attune_force_ghost' ? 14 : 6;
  if (state.age < minHolocronAge) {
    return {
      state,
      summary: `Requires Age ${minHolocronAge}+ for this Holocron legacy action.`,
    };
  }
  const apPrecheck = spendActionPoint(state, `holocron:${actionId}`);
  if (!apPrecheck.allowed) {
    return { state, summary: apPrecheck.message };
  }

  const legacy = ensureHolocronLegacyState(state);
  const tradition: HolocronTradition =
    state.forceAlignment <= -25 ? 'sith' : state.forceAlignment >= 20 ? 'jedi' : 'unaligned';
  const gen = state.generation ?? 1;

  if (actionId === 'record_personal_holocron') {
    if (!state.forceSensitive || state.forceLevel < 30) {
      return {
        state,
        summary: 'Recording a Force Holocron requires Force Sensitivity and at least Force Level 30.',
      };
    }

    const existing = legacy.personalHolocron;
    if (existing && existing.chaptersRecorded >= 3) {
      return {
        state,
        summary: `${existing.title} is already inscribed to Chapter III (Complete Master Codex).`,
      };
    }

    const nextChapter = existing ? Math.min(3, existing.chaptersRecorded + 1) : 1;
    const powersToStore = Array.from(
      new Set([
        ...(existing?.recordedPowerIds ?? []),
        ...(state.learnedForcePowerIds ?? []),
        ...(tradition === 'sith'
          ? DEFAULT_ANCIENT_POWERS_DARK.slice(0, nextChapter + 1)
          : DEFAULT_ANCIENT_POWERS_LIGHT.slice(0, nextChapter + 1)),
      ])
    );

    const holocronTitle =
      tradition === 'sith'
        ? `Sith Pyramid Holocron of ${state.name}`
        : tradition === 'jedi'
        ? `Jedi Great Holocron of ${state.name}`
        : `Grey Force Holocron of ${state.name}`;

    const updatedHolocron: HolocronArtifactRecord = {
      id: existing?.id ?? `holocron_gen_${gen}_${state.currentYear}`,
      title: holocronTitle,
      creatorName: state.name,
      creatorGeneration: gen,
      tradition,
      recordedPowerIds: powersToStore,
      wisdomBonus: nextChapter * 5,
      chaptersRecorded: nextChapter,
      createdYear: existing?.createdYear ?? state.currentYear,
    };

    const recScaled = applyScaledStatMods(apPrecheck.state, { forceLevel: 5, intellect: 4 });
    const summary = `Inscribed Chapter ${nextChapter === 1 ? 'I' : nextChapter === 2 ? 'II' : 'III'} into the ${holocronTitle} (${powersToStore.length} Force techniques encoded for your heirs).`;
    const entry = makeChronicle(
      state,
      'holocron_record',
      'milestone',
      `Holocron Inscribed: Chapter ${nextChapter}`,
      summary
    );

    return {
      state: enforceAttributeHardCaps({
        ...apPrecheck.state,
        forceLevel: recScaled.forceLevel,
        stats: recScaled.stats,
        statProgress: recScaled.statProgress,
        annualStatGains: recScaled.annualStatGains,
        holocronLegacy: {
          ...legacy,
          personalHolocron: updatedHolocron,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      }),
      summary,
    };
  }

  if (actionId === 'attune_force_ghost') {
    if (!state.forceSensitive || state.forceLevel < 65) {
      return {
        state,
        summary: 'Attuning to immortal Force Consciousness requires Force Level 65+.',
      };
    }

    if (legacy.attunedForceGhost) {
      return {
        state,
        summary: 'You have already transcended physical mortality and attuned your spirit to the Cosmic Force.',
      };
    }

    const spiritName =
      tradition === 'sith'
        ? 'Sith Holocron Essence Wraith'
        : 'Luminous Force Ghost Consciousness';

    const summary = `Through deep meditation in the Living and Cosmic Force, you mastered ${spiritName}! When your mortal life ends, your luminous spirit will endure to directly mentor and pass Force techniques to your descendants.`;
    const entry = makeChronicle(
      state,
      'force_ghost_attune',
      'milestone',
      `Transcendence: ${spiritName}`,
      summary
    );

    const ghostScaled = applyScaledStatMods(apPrecheck.state, { forceLevel: 8, morale: 10 });
    return {
      state: enforceAttributeHardCaps({
        ...apPrecheck.state,
        forceLevel: ghostScaled.forceLevel,
        stats: ghostScaled.stats,
        statProgress: ghostScaled.statProgress,
        annualStatGains: ghostScaled.annualStatGains,
        holocronLegacy: {
          ...legacy,
          attunedForceGhost: true,
          ghostTradition: tradition,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      }),
      summary,
    };
  }

  if (actionId === 'study_holocron') {
    let holocrons = [...legacy.inheritedHolocrons];
    if (holocrons.length === 0) {
      const discovered: HolocronArtifactRecord = {
        id: `holocron_ancient_${state.currentYear}`,
        title:
          tradition === 'sith'
            ? 'Ancient Korriban Sith Pyramid Holocron'
            : 'Ancient Ossus Jedi Great Holocron',
        creatorName:
          tradition === 'sith' ? 'Darth Revan & Naga Sadow Archive' : 'Master Odan-Urr Archive',
        creatorGeneration: 0,
        tradition,
        recordedPowerIds:
          tradition === 'sith' ? DEFAULT_ANCIENT_POWERS_DARK : DEFAULT_ANCIENT_POWERS_LIGHT,
        wisdomBonus: 8,
        chaptersRecorded: 3,
        createdYear: state.currentYear - 400,
      };
      holocrons = [discovered];
    }

    const activeHolocron = holocrons[0];
    const currentPowers = new Set(state.learnedForcePowerIds ?? []);
    const candidatePowerId = activeHolocron.recordedPowerIds.find((pid) => !currentPowers.has(pid));

    const nextLearnedPowers = [...(state.learnedForcePowerIds ?? [])];
    let unlockedPowerName = '';
    if (candidatePowerId) {
      nextLearnedPowers.push(candidatePowerId);
      const powerDef = catalog?.forcePowers?.find((p) => p.id === candidatePowerId);
      unlockedPowerName = powerDef?.name ?? candidatePowerId.replace(/_/g, ' ').toUpperCase();
    }

    const awakenedState: CharacterState = {
      ...state,
      forceSensitive: true,
      forceLevel: state.forceSensitive ? state.forceLevel : Math.max(18, state.forceLevel),
    };
    const studyScaled = applyScaledStatMods(awakenedState, { forceLevel: 7, intellect: 5 });

    const summary = unlockedPowerName
      ? `Activated ${activeHolocron.title}! Its crystalline gatekeeper projection taught you ${unlockedPowerName} and deepened your Force sensitivity.`
      : `Studied the gatekeeper teachings of ${activeHolocron.title} by ${activeHolocron.creatorName}.`;
    const entry = makeChronicle(
      state,
      'holocron_study',
      'milestone',
      `Studied ${activeHolocron.title}`,
      summary
    );

    return {
      state: enforceAttributeHardCaps({
        ...awakenedState,
        actionsRemaining: apPrecheck.state.actionsRemaining,
        annualApLedger: apPrecheck.state.annualApLedger,
        forceLevel: studyScaled.forceLevel,
        learnedForcePowerIds: nextLearnedPowers,
        stats: studyScaled.stats,
        statProgress: studyScaled.statProgress,
        annualStatGains: studyScaled.annualStatGains,
        holocronLegacy: {
          ...legacy,
          inheritedHolocrons: holocrons,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      }),
      summary,
    };
  }

  // commune_ancestor_ghost
  if (legacy.lastCommuneYear === state.currentYear) {
    return {
      state,
      summary: 'You have already communed with the Force spirit realm this year.',
    };
  }

  const ghost =
    legacy.ancestorGhost ??
    ({
      ancestorName:
        tradition === 'sith' ? 'Ancient Sith Lord Spirit' : 'Luminous Jedi Master Spirit',
      ancestorGeneration: Math.max(1, gen - 1),
      tradition,
      forceLevelAtPassing: 85,
      masteredPowerIds:
        tradition === 'sith' ? DEFAULT_ANCIENT_POWERS_DARK : DEFAULT_ANCIENT_POWERS_LIGHT,
      epitaph:
        tradition === 'sith'
          ? 'Peace is a lie; through passion and lineage, power endures.'
          : 'Luminous beings are we, not this crude matter.',
    });

  const currentPowers = new Set(state.learnedForcePowerIds ?? []);
  const inheritedPowerId = ghost.masteredPowerIds.find((pid) => !currentPowers.has(pid));
  const nextLearnedPowers = [...(state.learnedForcePowerIds ?? [])];
  let learnedLabel = '';
  if (inheritedPowerId) {
    nextLearnedPowers.push(inheritedPowerId);
    const powerDef = catalog?.forcePowers?.find((p) => p.id === inheritedPowerId);
    learnedLabel = powerDef?.name ?? inheritedPowerId.replace(/_/g, ' ').toUpperCase();
  }

  const communeAwakened: CharacterState = {
    ...state,
    forceSensitive: true,
    forceLevel: state.forceSensitive ? state.forceLevel : Math.max(20, state.forceLevel),
  };
  const communeScaled = applyScaledStatMods(communeAwakened, { forceLevel: 9, morale: 9 });

  const summary = learnedLabel
    ? `Communed with the ${ghost.tradition === 'sith' ? 'Sith Wraith' : 'Luminous Force Ghost'} of ${ghost.ancestorName}! Their spirit imparted mastery of ${learnedLabel}.`
    : `Communed with the ${ghost.tradition === 'sith' ? 'Sith Wraith' : 'Luminous Force Ghost'} of ${ghost.ancestorName} ("${ghost.epitaph}").`;
  const entry = makeChronicle(
    state,
    'force_ghost_commune',
    'milestone',
    `Force Ghost Communion: ${ghost.ancestorName}`,
    summary
  );

  return {
    state: enforceAttributeHardCaps({
      ...communeAwakened,
      actionsRemaining: apPrecheck.state.actionsRemaining,
      annualApLedger: apPrecheck.state.annualApLedger,
      forceLevel: communeScaled.forceLevel,
      learnedForcePowerIds: nextLearnedPowers,
      stats: communeScaled.stats,
      statProgress: communeScaled.statProgress,
      annualStatGains: communeScaled.annualStatGains,
      holocronLegacy: {
        ...legacy,
        ancestorGhost: ghost,
        lastCommuneYear: state.currentYear,
      },
      chronicle: prependChronicle(entry, state.chronicle),
    }),
    summary,
  };
}

/**
 * Helper called during `continueAsChild` in `engine.ts` to pass down:
 * 1) Family custom droids with unwiped memory banks intact!
 * 2) Family Cantina & Syndicate Venue Empire properties!
 * 3) Recorded Jedi/Sith Holocrons and the parent's Luminous Force Ghost / Sith Wraith spirit!
 */
export function buildInheritedHolocronAndDroidsForChild(
  parentState: CharacterState,
  allowedVenueIds?: string[]
): {
  inheritedDroids: CustomDroidRecord[];
  inheritedHolocronLegacy: HolocronLegacyState;
  inheritedVenues: OwnedVenueRecord[];
} {
  const inheritedDroids = (parentState.customDroids ?? []).map((d) => ({
    ...d,
    memoryYearsIntact: d.memoryYearsIntact + 5,
    annualDividend: d.annualDividend + 100,
    lastTaskYear: undefined,
  }));

  const venueFilter = allowedVenueIds ? new Set(allowedVenueIds) : null;
  const inheritedVenues = (parentState.ownedVenues ?? [])
    .filter((v) => !venueFilter || venueFilter.has(v.id))
    .map((v) => ({
      ...v,
      lastEventYear: undefined,
      lastEventNetProfit: undefined,
    }));

  const parentLegacy = ensureHolocronLegacyState(parentState);
  const inheritedHolocrons: HolocronArtifactRecord[] = [
    ...(parentLegacy.personalHolocron ? [parentLegacy.personalHolocron] : []),
    ...parentLegacy.inheritedHolocrons,
  ];

  const parentTradition: HolocronTradition =
    parentState.forceAlignment <= -25
      ? 'sith'
      : parentState.forceAlignment >= 20
      ? 'jedi'
      : 'unaligned';

  const parentGen = parentState.generation ?? 1;
  const parentBecomesGhost =
    parentLegacy.attunedForceGhost ||
    (parentState.forceSensitive && parentState.forceLevel >= 65);

  const ancestorGhost = parentBecomesGhost
    ? {
        ancestorName: parentState.name,
        ancestorGeneration: parentGen,
        tradition: parentLegacy.ghostTradition ?? parentTradition,
        forceLevelAtPassing: parentState.forceLevel,
        masteredPowerIds:
          (parentState.learnedForcePowerIds ?? []).length > 0
            ? parentState.learnedForcePowerIds
            : parentTradition === 'sith'
            ? DEFAULT_ANCIENT_POWERS_DARK
            : DEFAULT_ANCIENT_POWERS_LIGHT,
        epitaph:
          parentTradition === 'sith'
            ? `Through the Dark Side, Dynasty Generation ${parentGen} commands from beyond.`
            : `The Force will be with our lineage, always. — ${parentState.name}`,
      }
    : parentLegacy.ancestorGhost;

  return {
    inheritedDroids,
    inheritedVenues,
    inheritedHolocronLegacy: {
      personalHolocron: undefined,
      inheritedHolocrons,
      attunedForceGhost: false,
      ghostTradition: undefined,
      ancestorGhost,
      lastCommuneYear: undefined,
    },
  };
}
