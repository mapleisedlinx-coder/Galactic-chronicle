import type {
  AlternateEraState,
  CareerAuthorityTrack,
  CharacterState,
  EventData,
  GalacticMilestone,
  GameCatalog,
  JobData,
} from '../types';
import { formatYear } from './rules';
import { AGE_GATES } from '../ageAndRoleGates';
import type { RngFn } from './rules';
import { TIER_ROMAN_NUMERALS, getTierAuthorityProfile } from './authority';
import { findJobInStateOrCatalog, registerProceduralJobsAndEvents } from './registry';
import { getAvailableDivergenceScenarios } from './directives';
import { CANON_LEGENDS_DIVERGENCE_MATRICES } from './scenarios';

export const PROCEDURAL_CRISIS_VECTORS = [
  'Yuuzhan Vong Praetorite Worldship Vanguard at Vector Prime',
  'Abeloth & The Maw Singularity Gravity Distortion',
  'Rakatan Star Forge Reawakening in the Lehon System',
  'Grysk Hegemony Stealth Armada in the Unknown Regions',
  'Centerpoint Station Repulsor Awakening in the Corellian Sector',
  'Ssi-ruuk Entechment Fleet Incursion near Bakura',
  'Bacta Cartel & Krytos Plague Crisis on Thyferra',
  'Pius Dea Cathedral Ship Crusade Awakening in the Deep Core',
  'Krath-Mandalorian Iron Crusade in the Empress Teta System',
  'World Between Worlds Vergence Conjunction on Lothal',
];

const PROCEDURAL_ERA_ADJECTIVES = [
  'Sovereign',
  'Ascendant',
  'Eternal',
  'Reconstituted',
  'Illuminated',
  'Unbroken',
  'Supreme',
  'Triumvirate',
  'Concordat',
  'Golden',
];

const PROCEDURAL_POLITICAL_FORMS: Record<CareerAuthorityTrack, string[]> = {
  political: ['Galactic Commonwealth', 'Sovereign Republic', 'Senate Federation', 'Core-Rim Concordat'],
  military: ['Strategic Ascendancy', 'High Command Imperium', 'Vanguard Hegemony', 'Armada Directorate'],
  force: ['Force Concordat', 'Kyber Sanctum Regency', 'Ashla-Bogan Dominion', 'Grand Conclave Imperium'],
  underworld: ['Shadow Corporatocracy', 'Kajidic Syndicate Pact', 'Smugglers’ Confederation', 'Hyperlane Cartel'],
  corporate_science: ['Technocratic League', 'Foundry Commonwealth', 'StarForge Consortium', 'Free Trade Directorate'],
};

/**
 * Procedurally generates a complete Canon & Legends Alternate Era (`AlternateEraState`),
 * including era-adapted high-tier jobs, branching Canon/Legends events, galactic milestones,
 * and a Codex Lore entry.
 */
export function generateProceduralAlternateEra(
  state: CharacterState,
  catalog: GameCatalog,
  scenarioOverrideId?: string,
  rng: RngFn = Math.random
): AlternateEraState {
  const profile = getTierAuthorityProfile(state, catalog);
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facShort = currentFaction?.shortName ?? state.factionId;
  const nextDivCount = (state.galacticState?.divergenceCount ?? 0) + 1;

  // Match curated Canon/Legends divergence template first, or custom procedural scenario ID
  let matched = scenarioOverrideId
    ? CANON_LEGENDS_DIVERGENCE_MATRICES.find((m) => m.id === scenarioOverrideId)
    : undefined;

  const customScenarios = getAvailableDivergenceScenarios(state, catalog);
  const customMatched = scenarioOverrideId
    ? customScenarios.find((s) => s.id === scenarioOverrideId)
    : undefined;

  if (!matched && !customMatched && nextDivCount === 1) {
    matched =
      CANON_LEGENDS_DIVERGENCE_MATRICES.find(
        (m) =>
          m.eraIds.includes(state.eraId) &&
          m.factions.includes(state.factionId) &&
          (!m.tracks || m.tracks.includes(profile.trackCategory))
      ) ??
      CANON_LEGENDS_DIVERGENCE_MATRICES.find(
        (m) => m.eraIds.includes(state.eraId) && m.factions.includes(state.factionId)
      ) ??
      CANON_LEGENDS_DIVERGENCE_MATRICES.find((m) => m.factions.includes(state.factionId));
  }

  const adj =
    PROCEDURAL_ERA_ADJECTIVES[
      (Math.abs(state.currentYear) + nextDivCount * 3) % PROCEDURAL_ERA_ADJECTIVES.length
    ];
  const forms = PROCEDURAL_POLITICAL_FORMS[profile.trackCategory];
  const form = forms[(state.age + nextDivCount) % forms.length];
  const crisis =
    customMatched?.crisisVector ??
    matched?.crisisVector ??
    PROCEDURAL_CRISIS_VECTORS[
      (Math.abs(state.currentYear) + nextDivCount * 5) % PROCEDURAL_CRISIS_VECTORS.length
    ];

  const eraName = customMatched
    ? customMatched.name
    : matched && nextDivCount === 1
      ? matched.name
      : `The ${adj} ${facShort} ${form}`;
  const shortName = customMatched
    ? customMatched.shortName
    : matched && nextDivCount === 1
      ? matched.shortName
      : `${facShort} ${form.split(' ')[1] ?? 'Order'}`;

  const founderTitle = currentJob?.title ?? 'Supreme Galactic Leader';
  const summary = customMatched
    ? customMatched.summary
    : matched && nextDivCount === 1
      ? matched.summaryTemplate
          .replace('{name}', state.name)
          .replace('{title}', founderTitle)
      : `In ${formatYear(state.currentYear)}, ${state.name} (${founderTitle}) broke the predetermined course of galactic history, establishing ${eraName} under ${currentFaction?.name ?? state.factionId} hegemony while confronting the ${crisis}.`;

  const forkOwner = encodeURIComponent(state.id).replace(/_/g, "%5F");
  const sovereignJobId = `alt_sovereign_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}`;
  const targetSovereignTier = Math.max(15, profile.rankTier);
  const sovereignRoman = TIER_ROMAN_NUMERALS[targetSovereignTier] ?? 'XV';
  const baseSalary = Math.max(currentJob?.salary ?? 28000, 36000);
  const sovereignTitle =
    matched?.sovereignJobTitle ?? `Supreme Sovereign of ${eraName}`;
  const sovereignRankLabel =
    targetSovereignTier === 15
      ? matched?.sovereignRankLabel ?? `Tier XV · Supreme Founder of ${shortName}`
      : `Tier ${sovereignRoman} · Supreme Founder of ${shortName}`;

  const highLadderSpecs: Array<{
    tier: number;
    prefix: string;
    title: string;
    label: string;
    salaryFloor: number;
  }> = [
    {
      tier: 16,
      prefix: 'alt_hegemon',
      title: `Over-Sector Hegemon of ${shortName}`,
      label: `Tier XVI · Vassal Suzerain of ${shortName}`,
      salaryFloor: 102000,
    },
    {
      tier: 17,
      prefix: 'alt_warden',
      title: `Grand Deterrence Architect of ${shortName}`,
      label: `Tier XVII · Superweapon Warden of ${shortName}`,
      salaryFloor: 118000,
    },
    {
      tier: 18,
      prefix: 'alt_regent',
      title: `Dynastic Sovereign-Regent of ${shortName}`,
      label: `Tier XVIII · Dynastic Regent of ${shortName}`,
      salaryFloor: 135000,
    },
    {
      tier: 19,
      prefix: 'alt_conclave',
      title: `Transcendent Conclave Primarch of ${shortName}`,
      label: `Tier XIX · Conclave Primarch of ${shortName}`,
      salaryFloor: 155000,
    },
    {
      tier: 20,
      prefix: 'alt_cosmic',
      title: `Eternal Cosmic Sovereign of ${eraName}`,
      label: `Tier XX · Eternal Cosmic Apex of ${shortName}`,
      salaryFloor: 180000,
    },
  ];

  const ascensionSteps = highLadderSpecs
    .filter((s) => s.tier > targetSovereignTier)
    .map((spec, idx, arr) => {
      const nextStep = arr[idx + 1];
      const nextId = nextStep
        ? `${nextStep.prefix}_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}`
        : null;
      return {
        id: `${spec.prefix}_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}`,
        title: spec.title,
        era: [state.eraId],
        faction: state.factionId,
        rankTier: spec.tier,
        rankLabel: spec.label,
        salary: Math.max(Math.round(baseSalary * (1.45 + (spec.tier - 15) * 0.16)), spec.salaryFloor),
        requirements: {
          minAge: 24,
          minFactionRep: Math.min(90, 45 + (spec.tier - 15) * 6),
          minStats: {},
          force: {
            requiredSensitive: Boolean(currentJob?.requirements.force.requiredSensitive),
          },
        },
        promotionPath: {
          nextJobId: nextId,
          yearsRequired: nextId ? 2 : 99,
          minFactionRep: nextId ? Math.min(95, 55 + (spec.tier - 15) * 6) : undefined,
        },
        riskLevel: {
          level: 'moderate' as const,
          annualInjuryChance: 0.03,
          annualFatalityChance: 0.008,
          notes: 'Guarded by apex sovereign praetorians and automated orbital deterrence grids.',
        },
        annualStatGrowth: {
          intellect: 3,
          charisma: 3,
          combat: 2,
          forceLevel: state.forceSensitive ? 3 : 0,
          factionRep: 6,
        },
        description: `Tier ${spec.tier} apex sovereignty office of ${eraName}, projecting cosmic dominance across all charted hyperlanes.`,
      } satisfies JobData;
    });

  const firstAscensionId = ascensionSteps[0]?.id ?? null;

  const proceduralJobs: JobData[] = [
    {
      id: sovereignJobId,
      title: sovereignTitle,
      era: [state.eraId],
      faction: state.factionId,
      rankTier: targetSovereignTier,
      rankLabel: sovereignRankLabel,
      salary: Math.max(
        Math.round(baseSalary * (1.45 + Math.max(0, targetSovereignTier - 15) * 0.16)),
        85000 + Math.max(0, targetSovereignTier - 15) * 18000
      ),
      requirements: {
        minAge: AGE_GATES.SOVEREIGN_DIVERGENCE,
        minFactionRep: 35,
        minStats: {},
        force: {
          requiredSensitive: Boolean(currentJob?.requirements.force.requiredSensitive),
        },
      },
      promotionPath: {
        nextJobId: firstAscensionId,
        yearsRequired: firstAscensionId ? 2 : 99,
        minFactionRep: firstAscensionId ? 50 : undefined,
      },
      riskLevel: {
        level: 'moderate',
        annualInjuryChance: 0.04,
        annualFatalityChance: 0.01,
        notes: 'Protected by elite sovereign guards amid high-level galactic statecraft.',
      },
      annualStatGrowth: {
        intellect: 3,
        charisma: 3,
        combat: 2,
        forceLevel: state.forceSensitive ? 3 : 0,
        factionRep: 6,
      },
      description: `Supreme executive office of ${eraName}, forged when ${state.name} diverged the galactic timeline in ${formatYear(state.currentYear)}. Commands galaxy-wide fleet, legislative, and doctrinal authority.`,
    },
    {
      id: `alt_warmaster_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}`,
      title: `Grand Warmaster of the ${shortName}`,
      era: [state.eraId],
      faction: state.factionId,
      rankTier: 14,
      rankLabel: 'Tier XIV · Supreme Theater Commander',
      salary: Math.max(Math.round(baseSalary * 1.2), 64000),
      requirements: {
        minAge: 22,
        minFactionRep: 25,
        minStats: { combat: 55 },
        force: { requiredSensitive: false },
      },
      promotionPath: {
        nextJobId: sovereignJobId,
        yearsRequired: 2,
        minFactionRep: 50,
      },
      riskLevel: {
        level: 'high',
        annualInjuryChance: 0.07,
        annualFatalityChance: 0.015,
        notes: 'Directs frontline dreadnought task forces across contested hyperlanes.',
      },
      annualStatGrowth: {
        combat: 4,
        intellect: 2,
        charisma: 2,
        factionRep: 5,
      },
      description: `Commands the combined dreadnought fleets and vanguard legions of ${eraName} against the ${crisis}.`,
    },
    {
      id: `alt_archon_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}`,
      title: `High Archon of the ${shortName} Council`,
      era: [state.eraId],
      faction: state.factionId,
      rankTier: 13,
      rankLabel: 'Tier XIII · High Council Archon',
      salary: Math.max(Math.round(baseSalary * 1.0), 50000),
      requirements: {
        minAge: 20,
        minFactionRep: 20,
        minStats: { intellect: 50, charisma: 50 },
        force: { requiredSensitive: false },
      },
      promotionPath: {
        nextJobId: sovereignJobId,
        yearsRequired: 2,
        minFactionRep: 45,
      },
      riskLevel: {
        level: 'low',
        annualInjuryChance: 0.03,
        annualFatalityChance: 0.005,
        notes: 'High diplomatic and intelligence clearance in the capital citadel.',
      },
      annualStatGrowth: {
        intellect: 3,
        charisma: 4,
        factionRep: 5,
      },
      description: `Presides over inter-sector treaties, hyperlane taxation, and intelligence networks across ${eraName}.`,
    },
    ...ascensionSteps,
  ];

  const proceduralEvents: EventData[] = [
    {
      id: `alt_ev_crisis_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}_1`,
      title: `Galactic Crisis: ${crisis}`,
      category: 'galactic',
      eras: [state.eraId],
      weight: 9,
      prompt: `Long-range hypercomm relays across ${eraName} flash crimson! Scouting elements tied to the ${crisis} have emerged near the outer hyperlanes, testing the resolve of ${state.name}’s new galactic order.`,
      choices: [
        {
          id: 'alt_crisis_armada',
          label: 'Deploy the Sovereign Dreadnought Armada & Lead from the Flagship',
          stat_check: { stat: 'combat', threshold: 62 },
          success_outcome: {
            text: `Your flagship task force shatters the vanguard incursion in a textbook Pellaeon-Thrawn pincer maneuver, cementing ${eraName}’s military supremacy!`,
            stat_changes: { combat: 5, morale: 10, charisma: 4 },
            credits_delta: 6500,
            reputation_delta: { [state.factionId]: 16 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `The enemy vanguard inflicts heavy shield damage before retreating into uncharted space, forcing costly drydock repairs.`,
            stat_changes: { health: -8, morale: -4, combat: 2 },
            credits_delta: -2500,
            reputation_delta: { [state.factionId]: -4 },
            death_chance: 2,
          },
        },
        {
          id: 'alt_crisis_diplomacy',
          label: 'Convene an Emergency Core-to-Rim Coalition Summit',
          stat_check: { stat: 'charisma', threshold: 60 },
          success_outcome: {
            text: `Rival sector governors and Chiss/Mandalorian envoys sign a mutual defense pact under your leadership, doubling planetary fortifications!`,
            stat_changes: { charisma: 6, intellect: 4, morale: 8 },
            credits_delta: 4500,
            reputation_delta: { [state.factionId]: 14 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Hardline delegates stall the summit over tariff disputes, leaving frontier sectors anxious.`,
            stat_changes: { morale: -4, charisma: 2 },
            credits_delta: 0,
            reputation_delta: { [state.factionId]: -3 },
            death_chance: 0,
          },
        },
        {
          id: 'alt_crisis_science',
          label: 'Task Deep-Core Research Guilds with Reverse-Engineering the Anomaly',
          stat_check: { stat: 'intellect', threshold: 60 },
          success_outcome: {
            text: `Your scientists decode the anomaly’s hyperdrive harmonic signatures, yielding a breakthrough in planetary shield emitters and treasury royalties!`,
            stat_changes: { intellect: 6, morale: 7 },
            credits_delta: 7200,
            reputation_delta: { [state.factionId]: 12 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `The prototype telemetry array overloads during testing, consuming research funds without a conclusive countermeasure.`,
            stat_changes: { intellect: 2, morale: -3 },
            credits_delta: -1800,
            reputation_delta: {},
            death_chance: 0,
          },
        },
      ],
    },
    {
      id: `alt_ev_summit_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}_2`,
      title: `The ${shortName} Constitutional Conclave`,
      category: 'faction',
      eras: [state.eraId],
      weight: 8,
      prompt: `Delegates from Coruscant, Kuat, Mandalore, and Nar Shaddaa gather in the Grand Rotunda of ${eraName} to petition your administration over hyperlane autonomy and Force-user jurisdiction.`,
      choices: [
        {
          id: 'alt_sum_centralize',
          label: 'Enforce Supreme Central Authority & Standardize Sector Fleets',
          stat_check: { stat: 'intellect', threshold: 58 },
          success_outcome: {
            text: `Your streamlined command charter eliminates bureaucratic gridlock and funnels Core shipyard revenues directly into the sovereign treasury.`,
            stat_changes: { intellect: 4, charisma: 3, morale: 6 },
            credits_delta: 5500,
            reputation_delta: { [state.factionId]: 12 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Mid Rim delegates protest the centralization decree, staging a brief commercial boycott.`,
            stat_changes: { morale: -4, intellect: 2 },
            credits_delta: -1200,
            reputation_delta: { [state.factionId]: -4 },
            death_chance: 0,
          },
        },
        {
          id: 'alt_sum_federal',
          label: 'Grant Regional Autonomy & Shared Hyperlane Dividends',
          stat_check: { stat: 'charisma', threshold: 55 },
          success_outcome: {
            text: `The Federal Charter sparks an economic boom across a hundred worlds, earning you universal acclaim as a statesman of the galaxy!`,
            stat_changes: { charisma: 5, morale: 10 },
            credits_delta: 4000,
            reputation_delta: { [state.factionId]: 15, independent_civilian: 15 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Opportunistic governors pocket the tax concessions without meeting their fleet quotas.`,
            stat_changes: { morale: -3, charisma: 2 },
            credits_delta: -800,
            reputation_delta: {},
            death_chance: 0,
          },
        },
      ],
    },
    {
      id: `alt_ev_relic_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}_3`,
      title: 'Discovery of an Ancient Rakatan / Gree Hypergate Vault',
      category: 'force',
      eras: [state.eraId],
      weight: 7,
      prompt: `Pathfinder survey ships operating under ${eraName} charters uncover a pre-Republic Rakatan and Gree hypergate floating in the Deep Core, pulsing with dormant Force-tech energy.`,
      choices: [
        {
          id: 'alt_rel_harness',
          label: 'Harness the Hypergate to Link Your Capital Worlds',
          stat_check: { stat: 'intellect', threshold: 62 },
          success_outcome: {
            text: `Your engineers stabilize the ancient quantum aperture, cutting fleet transit times in half and generating massive trade surpluses!`,
            stat_changes: { intellect: 6, morale: 8, forceLevel: 4 },
            credits_delta: 8000,
            reputation_delta: { [state.factionId]: 14 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `A sub-space feedback surge forces your team to seal the blast doors before the aperture collapses.`,
            stat_changes: { health: -6, intellect: 2 },
            credits_delta: -1000,
            reputation_delta: {},
            death_chance: 0,
          },
        },
        {
          id: 'alt_rel_sanctum',
          label: 'Consecrate the Vault as a Protected Kyber & Holocron Archive',
          stat_check: { stat: 'charisma', threshold: 52 },
          success_outcome: {
            text: `Scholars and Force adepts from across the galaxy flock to the archive, elevating your era’s cultural and spiritual legacy.`,
            stat_changes: { morale: 10, charisma: 4, forceLevel: 5 },
            credits_delta: 3200,
            reputation_delta: { [state.factionId]: 12, jedi_order: 12 },
            death_chance: 0,
          },
          fail_outcome: {
            text: `Containment wards require unexpected upkeep, though the archive remains secure.`,
            stat_changes: { morale: 3 },
            credits_delta: -600,
            reputation_delta: { [state.factionId]: 4 },
            death_chance: 0,
          },
        },
      ],
    },
  ];

  const proceduralMilestones: GalacticMilestone[] = [
    {
      year: state.currentYear + 1,
      title: `First Anniversary of ${eraName}`,
      description: `Across the Core and Rim, starports celebrate the new timeline forged by ${state.name} as ${shortName} trade convoys expand along the Hydian Way.`,
      moraleDelta: 6,
      factionRepShift: { [state.factionId]: 8 },
    },
    {
      year: state.currentYear + 3,
      title: `${shortName} Hyperlane Reconstruction Act`,
      description: `New deep-space relay beacons and shipyard foundries commissioned under ${state.name}’s charter enter full operation, fortifying against the ${crisis}.`,
      moraleDelta: 5,
      factionRepShift: { [state.factionId]: 6 },
    },
    {
      year: state.currentYear + 6,
      title: `Grand Conclave of ${eraName}`,
      description: `Historians record ${eraName} as a defining divergence in galactic history—proving that predetermined eras bow to sovereign will.`,
      moraleDelta: 8,
      factionRepShift: { [state.factionId]: 10 },
    },
  ];

  void rng;
  registerProceduralJobsAndEvents(proceduralJobs, proceduralEvents);

  return {
    id: `alt_era_${state.eraId}_${state.factionId}_${nextDivCount}_${forkOwner}`,
    baseEraId: state.eraId,
    name: eraName,
    shortName,
    divergedYear: state.currentYear,
    founderName: state.name,
    founderTitle,
    rulingFactionId: state.factionId,
    summary,
    loreTradition:
      customMatched?.loreTradition ??
      matched?.loreTradition ??
      `Canon & Legends Procedural Synthesis — ${facShort} Divergence #${nextDivCount}`,
    crisisVector: crisis,
    salaryMultiplier: customMatched?.salaryMultiplier ?? matched?.salaryMultiplier ?? 1.35,
    livingCostModifier: customMatched?.livingCostModifier ?? matched?.livingCostModifier ?? 0.94,
    wartimeIntensity: customMatched?.wartimeIntensity ?? matched?.wartimeIntensity ?? 'cold_war_standoff',
    proceduralJobs,
    proceduralEvents,
    proceduralMilestones,
    crisisCampaign: {
      stage: 0,
      maxStages: 3,
      status: 'active',
      stageLog: [],
    },
    preservedOnly: false,
    sovereignClaimed: true,
  };
}

/**
 * Creates a preserved-regime AlternateEraState when a Tier 6-11 officer prevents their
 * faction from dissolving during an era collapse without falsely ascending as Emperor / Sovereign.
 * Keeps `proceduralJobs: []` so the officer remains on their faction's normal career ladder
 * and can promote up to Tier 12+ before claiming the Sovereign Throne.
 */
export function generatePreservedRegimeAlternateEra(
  state: CharacterState,
  catalog: GameCatalog,
  scenarioOverrideId?: string
): AlternateEraState {
  const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facName = currentFaction?.name ?? state.factionId;
  const facShort = currentFaction?.shortName ?? state.factionId;
  const baseEra = catalog.eras.find((e) => e.id === state.eraId);
  const nextDivCount = (state.galacticState?.divergenceCount ?? 0) + 1;

  const matched = scenarioOverrideId
    ? CANON_LEGENDS_DIVERGENCE_MATRICES.find((m) => m.id === scenarioOverrideId)
    : CANON_LEGENDS_DIVERGENCE_MATRICES.find(
        (m) => m.eraIds.includes(state.eraId) && m.factions.includes(state.factionId)
      );

  const eraName = `The Preserved ${facName} (${baseEra?.shortName ?? 'Holdout'})`;
  const shortName = `Preserved ${facShort}`;
  const crisis =
    matched?.crisisVector ??
    PROCEDURAL_CRISIS_VECTORS[
      (Math.abs(state.currentYear) + nextDivCount * 5) % PROCEDURAL_CRISIS_VECTORS.length
    ];
  const officerTitle = currentJob?.title ?? `Tier ${currentJob?.rankTier ?? 6} Commander`;

  return {
    id: `alt_preserved_${state.eraId}_${state.factionId}_${nextDivCount}`,
    baseEraId: state.eraId,
    name: eraName,
    shortName,
    divergedYear: state.currentYear,
    founderName: state.name,
    founderTitle: officerTitle,
    rulingFactionId: state.factionId,
    summary: `Rallying loyal commands as ${officerTitle}, ${state.name} prevented ${facName} from collapsing in ${formatYear(state.currentYear)}. The regime endures on its unbroken career ladder while confronting the ${crisis}.`,
    loreTradition:
      matched?.loreTradition ??
      `Canon & Legends Continuity — ${facShort} Holdout & Regime Preservation`,
    crisisVector: crisis,
    salaryMultiplier: 1.0,
    livingCostModifier: 1.0,
    wartimeIntensity: 'total_galactic_war',
    proceduralJobs: [],
    proceduralEvents: [],
    proceduralMilestones: [
      {
        year: state.currentYear + 1,
        title: `${shortName} Continuity Secured`,
        description: `Under emergency command reforms backed by ${state.name} (${officerTitle}), ${facName} held its core sectors instead of dissolving.`,
        moraleDelta: 5,
        factionRepShift: { [state.factionId]: 6 },
      },
    ],
    crisisCampaign: {
      stage: 0,
      maxStages: 3,
      status: 'active',
      stageLog: [],
    },
    preservedOnly: true,
    sovereignClaimed: false,
  };
}
