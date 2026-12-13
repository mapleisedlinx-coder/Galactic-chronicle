import { checkAncestralEchoesAccess } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  AncestralEchoRecord,
  AncestralEchoState,
  CharacterState,
  GameCatalog,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function buildEchoForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): AncestralEchoRecord {
  const eraName =
    catalog.eras.find((e) => e.id === state.eraId)?.name ?? state.eraId;
  const jobTitle =
    catalog.jobs.find((j) => j.id === state.currentJobId)?.title ??
    `Tier ${state.highestRankTier ?? 1} Chronicler`;
  const isDark = state.forceAlignment <= -25;

  return {
    id: `echo_${state.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${state.generation ?? 1}`,
    name: state.name,
    title: jobTitle,
    eraName,
    generation: state.generation ?? 1,
    kind: isDark ? 'sith_phantom' : 'luminous_spirit',
    alignmentAtPassing: state.forceAlignment,
    whisperQuote: isDark
      ? `The shadow of House ${state.dynastyName ?? state.name} bows to no Senate decree. Seize your destiny.`
      : `Luminous beings are we—guard the living light of House ${state.dynastyName ?? state.name}.`,
  };
}

export function ensureAncestralEchoState(
  state: CharacterState,
  catalog: GameCatalog
): AncestralEchoState {
  const existing = state.ancestralEchoes;
  if (existing && Array.isArray(existing.echoes) && existing.echoes.length > 0) {
    return existing;
  }

  const dynasty = state.dynastyName ?? state.name.split(/\s+/).slice(-1)[0] ?? 'Voss';
  const eraName = catalog.eras.find((e) => e.id === state.eraId)?.name ?? state.eraId;
  const echoes: AncestralEchoRecord[] = [];

  if (state.parentSummary) {
    echoes.push({
      id: `echo_parent_${dynasty.toLowerCase()}`,
      name: state.parentSummary.name,
      title: state.parentSummary.highestTitle,
      eraName:
        catalog.eras.find((e) => e.id === state.parentSummary!.eraId)?.name ??
        state.parentSummary.eraId,
      generation: Math.max(1, (state.generation ?? 2) - 1),
      kind: 'luminous_spirit',
      alignmentAtPassing: 40,
      whisperQuote: `I walked ${state.parentSummary.highestTitle} before you—carry House ${dynasty} farther than I reached.`,
    });
  } else {
    echoes.push({
      id: `echo_founder_light_${dynasty.toLowerCase()}`,
      name: `Master Lyra ${dynasty}`,
      title: 'Ancient Archive Wayfinder',
      eraName,
      generation: 0,
      kind: 'luminous_spirit',
      alignmentAtPassing: 62,
      whisperQuote: `When the starlanes grow dark, remember why House ${dynasty} first took flight.`,
    });
  }

  // Also preserve a dormant Dark Phantom echo representing ancestral hubris/shadow trials
  echoes.push({
    id: `echo_shadow_phantom_${dynasty.toLowerCase()}`,
    name: `Darth Kaelis ${dynasty}`,
    title: 'Fallen Kinsman of the Red Blade',
    eraName,
    generation: 0,
    kind: 'sith_phantom',
    alignmentAtPassing: -75,
    whisperQuote: `Mercy broke our forebears. Embrace rage, or try to silence my shadow in single combat.`,
    resolvedTrial: false,
  });

  return {
    echoes,
    lastCommuneYear: existing?.lastCommuneYear ?? null,
    communionCount: existing?.communionCount ?? 0,
    purifiedPhantomCount: existing?.purifiedPhantomCount ?? 0,
    activeWhisper: existing?.activeWhisper ?? null,
  };
}

export function crystallizeAncestralEchoOnDeath(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  const cur = ensureAncestralEchoState(state, catalog);
  const newEcho = buildEchoForCharacter(state, catalog);
  if (cur.echoes.some((e) => e.name === newEcho.name && e.generation === newEcho.generation)) {
    return {
      ...state,
      ancestralEchoes: cur,
    };
  }
  return {
    ...state,
    ancestralEchoes: {
      ...cur,
      echoes: [newEcho, ...cur.echoes].slice(0, 24),
    },
  };
}

export function communeWithAncestralEcho(
  state: CharacterState,
  catalog: GameCatalog,
  echoId: string
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkAncestralEchoesAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Ancestral Echo communion locked.' };
  }
  const cur = ensureAncestralEchoState(state, catalog);
  const target = cur.echoes.find((e) => e.id === echoId);
  if (!target) {
    return { state, success: false, message: 'Selected ancestral echo could not be reached.' };
  }
  if (cur.lastCommuneYear === state.currentYear) {
    return {
      state,
      success: false,
      message: 'You already attuned to an Ancestral Force Echo this year. Meditate again next year.',
    };
  }

  const echoScaled = applyScaledStatMods(
    state,
    {
      forceLevel: state.forceSensitive ? 3 : 0,
      intellect: 2,
      morale: 5,
    },
    target.kind === 'luminous_spirit' ? 4 : -4
  );
  const nextState: CharacterState = enforceAttributeHardCaps({
    ...state,
    forceLevel: echoScaled.forceLevel,
    forceAlignment: echoScaled.forceAlignment,
    stats: echoScaled.stats,
    statProgress: echoScaled.statProgress,
    annualStatGains: echoScaled.annualStatGains,
    ancestralEchoes: {
      ...cur,
      lastCommuneYear: state.currentYear,
      communionCount: cur.communionCount + 1,
      activeWhisper: target.whisperQuote,
    },
    chronicle: [
      {
        id: makeMonotonicChronicleId('echo_com', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Communed with ${target.name}`,
        body: `"${target.whisperQuote}" (Intellect & Morale sharpened${state.forceSensitive ? ', Force attunement deepened' : ''}).`,
      },
      ...state.chronicle,
    ].slice(0, 150),
  });

  return {
    state: nextState,
    success: true,
    message: `Attuned to ${target.name}: "${target.whisperQuote}"`,
  };
}

export function confrontDarkPhantomTrial(
  state: CharacterState,
  catalog: GameCatalog,
  echoId: string
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkAncestralEchoesAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Shadow Phantom trial locked.' };
  }
  const cur = ensureAncestralEchoState(state, catalog);
  const target = cur.echoes.find((e) => e.id === echoId && e.kind === 'sith_phantom');
  if (!target) {
    return { state, success: false, message: 'No active Dark Phantom echo matches that selection.' };
  }

  const victoryScore =
    state.stats.combat * 0.55 +
    state.stats.intellect * 0.45 +
    (state.forceSensitive ? state.forceLevel * 0.4 : 0);
  const purified = victoryScore >= 45;

  const updatedEchoes = cur.echoes.map((e) => {
    if (e.id !== echoId) return e;
    return purified
      ? {
          ...e,
          kind: 'luminous_spirit' as const,
          resolvedTrial: true,
          whisperQuote: 'Your clarity broke the ancient fear. Peace settles over our bloodline.',
        }
      : {
          ...e,
          resolvedTrial: true,
        };
  });

  const summary = purified
    ? `You stood firm inside the Force vision and purified ${target.name} (+8 Light Alignment, +4 Combat, +6 Morale)!`
    : `You survived the Dark Phantom assault of ${target.name} through sheer grit (+2 Combat, -4 Morale).`;

  const phantomScaled = applyScaledStatMods(
    state,
    {
      forceLevel: state.forceSensitive ? 4 : 0,
      combat: purified ? 4 : 2,
      morale: purified ? 6 : -4,
    },
    purified ? 8 : -2
  );
  return {
    state: enforceAttributeHardCaps({
      ...state,
      forceAlignment: phantomScaled.forceAlignment,
      forceLevel: phantomScaled.forceLevel,
      stats: phantomScaled.stats,
      statProgress: phantomScaled.statProgress,
      annualStatGains: phantomScaled.annualStatGains,
      ancestralEchoes: {
        ...cur,
        echoes: updatedEchoes,
        purifiedPhantomCount: cur.purifiedPhantomCount + (purified ? 1 : 0),
        activeWhisper: purified
          ? `${target.name} has found peace within the Force.`
          : `The shadow of ${target.name} still watches from the archives.`,
      },
      chronicle: [
        {
          id: makeMonotonicChronicleId('echo_trl', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'milestone' as const,
          title: purified
            ? `Purified Ancestral Phantom: ${target.name}`
            : `Clashed with Dark Phantom: ${target.name}`,
          body: summary,
        },
        ...state.chronicle,
      ].slice(0, 150),
    }),
    success: true,
    message: summary,
  };
}

export function inheritAncestralEchoesForHeir(
  parentState: CharacterState,
  catalog: GameCatalog
): AncestralEchoState {
  const crystallized = crystallizeAncestralEchoOnDeath(parentState, catalog);
  const cur = ensureAncestralEchoState(crystallized, catalog);
  return {
    ...cur,
    lastCommuneYear: null,
    activeWhisper: `The echo of ${parentState.name} now watches over the next generation.`,
  };
}
