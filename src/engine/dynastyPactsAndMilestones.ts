import expansionCatalog from '../data/expansion_packs.json';
import { makeUniqueChronicleId } from './chronicleIds';
import { clamp } from './enginePrimitives';
import { proposeWithVows, ensureDeepLifeState, syncDeepLifeMilestones } from './deepLifeEngine';
import { ensureNpcMemoryLedger, recordNpcMemory } from './npcMemory';
import type {
  ActiveMarriagePact,
  CharacterState,
  ForceChildDecisionRecord,
  GameCatalog,
  MarriagePactId,
  RelationshipRecord,
} from './types';

export interface MarriagePactOption {
  id: MarriagePactId;
  title: string;
  houseLabel: string;
  costCredits: number;
  obligations: string;
  politicalSupport: string;
  estateRights: string;
  inheritedFeud: string;
  votesBonus: number;
  repBonus: number;
  creditsGift: number;
  canAfford: boolean;
}

export function getMarriagePactOptions(
  state: CharacterState,
  withPrenup = false
): MarriagePactOption[] {
  const prenupFee = withPrenup ? 250 : 0;
  return (expansionCatalog.marriagePacts as Array<Omit<MarriagePactOption, 'canAfford'>>).map(
    (p) => {
      const totalCost = p.costCredits + prenupFee;
      return {
        ...p,
        costCredits: totalCost,
        canAfford: state.credits >= totalCost,
      };
    }
  );
}

/**
 * Proposes marriage with either an Independent Union or a formal House Marriage Pact
 * (Merchant Guild, Core Noble, or Mandalorian Clan), showing and applying obligations,
 * political support, estate rights, and inherited feuds cleanly.
 */
export function proposeMarriageWithPact(
  state: CharacterState,
  partnerId: string,
  pactId: MarriagePactId,
  withPrenup: boolean
): { state: CharacterState; ok: boolean; message: string } {
  const pact = getMarriagePactOptions(state, withPrenup).find((p) => p.id === pactId);
  if (!pact) {
    return { state, ok: false, message: 'Selected marriage pact does not exist.' };
  }
  if (state.credits < pact.costCredits) {
    return {
      state,
      ok: false,
      message: `${pact.title} requires ${pact.costCredits.toLocaleString()} cr.`,
    };
  }

  // First execute core marriage validation & in-law generation via proposeWithVows
  const baseResult = proposeWithVows(state, partnerId, withPrenup);
  if (!baseResult.ok) return baseResult;

  const baseRingCost = withPrenup ? 650 : 400;
  const extraPactCost = Math.max(0, pact.costCredits - baseRingCost);
  let next = baseResult.state;
  const spouse = next.relationships.find((r) => r.id === partnerId);

  const activePact: ActiveMarriagePact = {
    pactId: pact.id,
    houseLabel: pact.houseLabel,
    spouseId: partnerId,
    spouseName: spouse?.name ?? 'Spouse',
    signedYear: next.currentYear,
    obligations: pact.obligations,
    estateRights: pact.estateRights,
    inheritedFeud: pact.inheritedFeud,
    votesBonus: pact.votesBonus,
  };

  let nextCredits = Math.max(0, next.credits - extraPactCost) + pact.creditsGift;
  const nextStats = { ...next.stats };
  const nextFactionRep = { ...(next.factionRep ?? {}) };

  if (pact.repBonus > 0) {
    nextFactionRep[next.factionId] = clamp(
      (nextFactionRep[next.factionId] ?? 0) + pact.repBonus,
      -100,
      100
    );
  }
  if (pact.id === 'core_noble') {
    nextStats.charisma = clamp(nextStats.charisma + 4, 0, 100);
  } else if (pact.id === 'mandalorian_clan') {
    nextStats.combat = clamp(nextStats.combat + 5, 0, 100);
    if (nextFactionRep.mandalorians !== undefined) {
      nextFactionRep.mandalorians = clamp(nextFactionRep.mandalorians + 6, -100, 100);
    }
  }

  const nextWorld =
    next.world && pact.votesBonus > 0
      ? { ...next.world, votes: clamp((next.world.votes ?? 0) + pact.votesBonus, 0, 100) }
      : next.world;

  next = {
    ...next,
    credits: nextCredits,
    peakCredits: Math.max(next.peakCredits, nextCredits),
    stats: nextStats,
    factionRep: nextFactionRep,
    activeMarriagePact: activePact,
    world: nextWorld,
    deepLife: ensureDeepLifeState(next),
    chronicle: [
      {
        id: makeUniqueChronicleId('marriage_pact', next.currentYear, next.chronicle, next.age),
        year: next.currentYear,
        age: next.age,
        type: 'milestone' as const,
        title: `${pact.title} Sealed`,
        body: `Union with ${activePact.spouseName} (${pact.houseLabel}). ${pact.politicalSupport} ${pact.inheritedFeud}`,
      },
      ...next.chronicle,
    ].slice(0, 140),
  };

  if (pact.id !== 'independent') {
    const rivalName =
      pact.id === 'merchant_guild'
        ? 'Broker Haldor Vane'
        : pact.id === 'core_noble'
          ? 'Senator Valen Tarkin-Kess'
          : 'Alor Tor Vizsla-Kin';
    next = recordNpcMemory(next, {
      id: `feud_${pact.id}_${partnerId}`,
      npcName: rivalName,
      role: `${pact.houseLabel} Rival`,
      factionId: next.factionId,
      planetId: next.currentPlanetId,
      kind: 'rivalry',
      intensity: 68,
      originAge: next.age,
      originYear: next.currentYear,
      summary: `Inherited house feud via ${pact.title} with ${activePact.spouseName}: ${pact.inheritedFeud}`,
      minWaitYears: 5,
    });
  }

  next = syncDeepLifeMilestones(next);
  return {
    state: next,
    ok: true,
    message: `${pact.title} sealed with ${activePact.spouseName}!`,
  };
}

// ============================================================================
// 2. ERA-SPECIFIC FORCE-SENSITIVE CHILD CHOICES
// ============================================================================

export interface ForceChildChoiceOption {
  id: string;
  label: string;
  detail: string;
  effectSummary: string;
  costCredits: number;
  heatDelta: number;
  affinityDeltaBase: number;
  forceBonus: number;
  intellectBonus: number;
}

export interface ForceChildEraPrompt {
  childId: string;
  childName: string;
  childAge: number;
  eraContextLabel: string;
  childPreferenceId: string;
  childPreferenceLabel: string;
  childQuote: string;
  options: ForceChildChoiceOption[];
  existingDecision?: ForceChildDecisionRecord;
}

function getEraForceBucket(eraId: string): 'republic_temple' | 'imperial_purge' | 'new_republic' {
  if (
    eraId === 'dark_times' ||
    eraId === 'age_of_rebellion' ||
    eraId === 'galactic_civil_war' ||
    eraId === 'rise_of_first_order'
  ) {
    return 'imperial_purge';
  }
  if (eraId === 'new_republic' || eraId === 'legacy_era' || eraId === 'new_jedi_order') {
    return 'new_republic';
  }
  return 'republic_temple';
}

export function getForceChildEraPrompt(
  state: CharacterState,
  child: RelationshipRecord,
  _catalog?: GameCatalog
): ForceChildEraPrompt | null {
  if (child.alive === false || !child.forceSensitive) return null;
  const age = child.age ?? 0;
  if (age < 4 || age > 17) return null;

  const bucket = getEraForceBucket(state.eraId);
  const existingDecision = state.forceChildDecisions?.[child.id];

  let eraContextLabel = 'Republic Temple Era';
  let options: ForceChildChoiceOption[] = [];

  if (bucket === 'republic_temple') {
    eraContextLabel = 'Jedi Order Active · Formal Temple Inquiry';
    options = [
      {
        id: 'approach_temple',
        label: 'Approach the Jedi Temple Seekers',
        detail: 'Request formal initiation evaluation with the Jedi Order.',
        effectSummary: '+10 Child Force Potential · +6 Republic/Jedi Rep · Formal Training',
        costCredits: 0,
        heatDelta: 0,
        affinityDeltaBase: 4,
        forceBonus: 10,
        intellectBonus: 4,
      },
      {
        id: 'keep_family_tutelage',
        label: 'Keep at Home with Quiet Family Guidance',
        detail: 'Raise them within the family household, teaching balance without surrendering custody.',
        effectSummary: '+10 Closeness · +5 Child Force Potential · +4 Charisma',
        costCredits: 250,
        heatDelta: 0,
        affinityDeltaBase: 10,
        forceBonus: 5,
        intellectBonus: 2,
      },
    ];
  } else if (bucket === 'imperial_purge') {
    eraContextLabel = 'Inquisitorius Watch · Dangerous Force Sensitivity';
    options = [
      {
        id: 'hide_from_inquisitors',
        label: 'Mask Signature & Hide from Imperial Investigators',
        detail: 'Relocate quietly, falsify med-scans, and teach strict emotional shielding.',
        effectSummary: '-8 Galactic Heat · +6 Intellect · +5 Stealth Discipline (-350 cr)',
        costCredits: 350,
        heatDelta: -8,
        affinityDeltaBase: 6,
        forceBonus: 4,
        intellectBonus: 6,
      },
      {
        id: 'seek_exile_mentor',
        label: 'Seek a Hidden Exile Jedi Mentor',
        detail: 'Risk Imperial notice to find a surviving Master in the Outer Rim.',
        effectSummary: '+12 Child Force Potential · +10 Galactic Heat · Secret Lineage',
        costCredits: 500,
        heatDelta: 10,
        affinityDeltaBase: 8,
        forceBonus: 12,
        intellectBonus: 3,
      },
    ];
  } else {
    eraContextLabel = 'New Republic Reconstruction · Praxeum Charter';
    options = [
      {
        id: 'new_republic_praxeum',
        label: 'Enroll at the New Republic Jedi Praxeum',
        detail: 'Allow family visitation while training in the rebuilt academy.',
        effectSummary: '+10 Child Force Potential · +6 New Republic Rep · +4 Intellect',
        costCredits: 300,
        heatDelta: 0,
        affinityDeltaBase: 8,
        forceBonus: 10,
        intellectBonus: 4,
      },
      {
        id: 'independent_frontier_path',
        label: 'Walk an Independent Frontier Path',
        detail: 'Keep their gift outside institutional orders and train through practical life.',
        effectSummary: '+9 Closeness · +6 Force Potential · Full Autonomy',
        costCredits: 0,
        heatDelta: 0,
        affinityDeltaBase: 9,
        forceBonus: 6,
        intellectBonus: 3,
      },
    ];
  }

  // Deterministic child preference based on child ID hash so reload never flips it
  const hash = child.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const preferred = options[hash % options.length];
  const childQuote =
    preferred.id === 'approach_temple' || preferred.id === 'new_republic_praxeum' || preferred.id === 'seek_exile_mentor'
      ? `"I can hear the stars humming when I close my eyes. Please let me learn what this gift really means."`
      : `"I don't want strangers deciding who I become. I want to stay close to our house and stay safe."`;

  return {
    childId: child.id,
    childName: child.name,
    childAge: age,
    eraContextLabel,
    childPreferenceId: preferred.id,
    childPreferenceLabel: preferred.label,
    childQuote,
    options,
    existingDecision,
  };
}

export function resolveForceChildEraChoice(
  state: CharacterState,
  childId: string,
  choiceId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; honoredPreference: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, honoredPreference: false, message: 'Cannot make Force-heir decisions right now.' };
  }
  const child = (state.relationships ?? []).find((r) => r.id === childId && r.alive !== false);
  if (!child) {
    return { state, success: false, honoredPreference: false, message: 'Living child not found.' };
  }
  const prompt = getForceChildEraPrompt(state, child, catalog);
  if (!prompt) {
    return { state, success: false, honoredPreference: false, message: 'No Force-child decision available for this child.' };
  }
  if (prompt.existingDecision) {
    return {
      state,
      success: false,
      honoredPreference: prompt.existingDecision.honoredPreference,
      message: `Decision already recorded for ${child.name}.`,
    };
  }
  const choice = prompt.options.find((o) => o.id === choiceId);
  if (!choice) {
    return { state, success: false, honoredPreference: false, message: 'Invalid choice.' };
  }
  if (state.credits < choice.costCredits) {
    return {
      state,
      success: false,
      honoredPreference: false,
      message: `Requires ${choice.costCredits.toLocaleString()} cr.`,
    };
  }

  const honoredPreference = choice.id === prompt.childPreferenceId;
  const affinityShift = choice.affinityDeltaBase + (honoredPreference ? 10 : -8);

  const decisionRecord: ForceChildDecisionRecord = {
    childId: child.id,
    childName: child.name,
    eraId: state.eraId,
    decidedYear: state.currentYear,
    choiceId: choice.id,
    choiceLabel: choice.label,
    childPreferenceId: prompt.childPreferenceId,
    childPreferenceLabel: prompt.childPreferenceLabel,
    honoredPreference,
  };

  const nextRels = (state.relationships ?? []).map((r) => {
    if (r.id !== child.id) return r;
    const prevBonus = r.mentorStatBonuses ?? {};
    return {
      ...r,
      affinity: clamp(r.affinity + affinityShift, 0, 100),
      mentorshipPoints: (r.mentorshipPoints ?? 0) + 1,
      mentorStatBonuses: {
        ...prevBonus,
        forceLevel: (prevBonus.forceLevel ?? 0) + choice.forceBonus,
        intellect: (prevBonus.intellect ?? 0) + choice.intellectBonus,
        ...(choice.id === 'keep_family_tutelage'
          ? { charisma: (prevBonus.charisma ?? 0) + 4 }
          : {}),
      },
    };
  });

  const nextFactionRep = { ...(state.factionRep ?? {}) };
  if (choice.id === 'approach_temple') {
    const targets = ['galactic_republic', 'jedi_order'].filter((fid) => nextFactionRep[fid] !== undefined);
    const applyIds = targets.length > 0 ? targets : [state.factionId];
    for (const fid of applyIds) {
      nextFactionRep[fid] = clamp((nextFactionRep[fid] ?? 0) + 6, -100, 100);
    }
  } else if (choice.id === 'new_republic_praxeum') {
    const targetId = nextFactionRep.new_republic !== undefined ? 'new_republic' : state.factionId;
    nextFactionRep[targetId] = clamp((nextFactionRep[targetId] ?? 0) + 6, -100, 100);
  }

  const nextStats =
    choice.id === 'keep_family_tutelage'
      ? { ...state.stats, charisma: clamp(state.stats.charisma + 4, 0, 100) }
      : state.stats;

  const memNote = honoredPreference
    ? `${child.name} deeply remembers that you honored their wish (${choice.label}).`
    : `${child.name} remembers that you overruled their preference (${prompt.childPreferenceLabel}) in favor of ${choice.label}.`;

  const msg = `${choice.label} chosen for ${child.name}. ${honoredPreference ? 'They are grateful you honored their wish (+10 bonus affinity).' : 'They accepted quietly, though they remember hoping for another path.'}`;

  let nextState: CharacterState = {
    ...state,
    credits: state.credits - choice.costCredits,
    galactic_heat: clamp((state.galactic_heat ?? 0) + choice.heatDelta, 0, 100),
    stats: nextStats,
    factionRep: nextFactionRep,
    relationships: nextRels,
    forceChildDecisions: {
      ...(state.forceChildDecisions ?? {}),
      [child.id]: decisionRecord,
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('force_child', state.currentYear, state.chronicle ?? [], state.age),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Force Guidance for ${child.name}`,
        body: `${msg} ${memNote}`,
      },
      ...(state.chronicle ?? []),
    ].slice(0, 140),
  };

  nextState = recordNpcMemory(nextState, {
    id: `force_child_${child.id}`,
    npcName: child.name,
    role: 'Force-Sensitive Child',
    factionId: state.factionId,
    planetId: state.currentPlanetId,
    kind: honoredPreference ? 'alliance' : 'rivalry',
    intensity: honoredPreference ? 78 : 55,
    originAge: state.age,
    originYear: state.currentYear,
    summary: memNote,
    minWaitYears: 8,
  });

  return {
    success: true,
    honoredPreference,
    message: msg,
    state: nextState,
  };
}

// ============================================================================
// 3. DYNASTY FAMILY CHRONICLE MILESTONES
// ============================================================================

export interface DynastyChronicleMilestone {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressLabel: string;
}

export function evaluateDynastyChronicleMilestones(
  state: CharacterState,
  _catalog?: GameCatalog
): DynastyChronicleMilestone[] {
  const gen = state.generation ?? 1;
  const echoes = state.ancestralEchoes?.echoes ?? [];
  const highCommandAncestors = echoes.filter((e) =>
    /admiral|general|commander|marshal|captain|grand moff/i.test(e.title ?? '')
  ).length;
  const currentIsFlagOfficer = (state.highestRankTier ?? 0) >= 7;
  const flagGens = highCommandAncestors + (currentIsFlagOfficer ? 1 : 0);

  const onMandalore =
    state.stronghold?.planetId === 'mandalore' ||
    state.currentPlanetId === 'mandalore' ||
    state.activeMarriagePact?.pactId === 'mandalorian_clan';
  const hasStronghold = Boolean(state.stronghold);

  const hasHeirloom = Boolean(state.heirloomId || (state.sagaExpansion?.livingHeirlooms?.length ?? 0) > 0);
  const heirloomEvolved = hasHeirloom && gen >= 2;

  const ledger = ensureNpcMemoryLedger(state);
  const reconciledRivalry =
    gen >= 2 &&
    ledger.some((r) => (r.kind === 'rivalry' || r.kind === 'betrayal') && r.resolved);

  return [
    {
      id: 'three_gens_admirals',
      title: 'Three Generations of Flag Officers',
      description: 'Maintain high military command across three generations of your dynasty.',
      unlocked: flagGens >= 3,
      progressLabel: `${Math.min(3, flagGens)}/3 generations in high command`,
    },
    {
      id: 'house_of_mandalore',
      title: 'House Founded on Mandalore',
      description: 'Establish a dynasty stronghold or Mandalorian Clan Vow tied to Mandalore.',
      unlocked: onMandalore && (hasStronghold || state.activeMarriagePact?.pactId === 'mandalorian_clan'),
      progressLabel: onMandalore ? 'Mandalorian ties active' : 'Build a stronghold on Mandalore or swear a Clan Vow',
    },
    {
      id: 'evolving_heirloom',
      title: 'Evolving Dynasty Heirloom',
      description: 'Carry a forged or vaulted heirloom across at least two generations.',
      unlocked: heirloomEvolved,
      progressLabel: heirloomEvolved
        ? `Generation ${gen} Relic Bearing Inscription`
        : hasHeirloom
          ? 'Heirloom held (carry to Gen 2+)'
          : 'Forge or vault a dynasty heirloom',
    },
    {
      id: 'rivalry_reconciled',
      title: 'Ancestral Rivalry Reconciled',
      description: 'A Generation 2+ descendant heals an old feud into lasting trust.',
      unlocked: reconciledRivalry,
      progressLabel: reconciledRivalry ? 'Old house feud reconciled' : `Generation ${gen} · Reconcile a rival contact`,
    },
  ];
}
