import { clampInteger as clamp } from './limits';
import type {
  BandCharterPassiveEffects,
  BandThresholdTier,
  CharacterState,
  JobData,
  PromotionDilemma,
  PromotionDilemmaChoice,
  PromotionTrackId,
  SwornBandCharter,
  SwornBandChartersMap,
} from './types';

export const BAND_THRESHOLD_TIERS: readonly BandThresholdTier[] = [6, 14, 15];

export const BAND_THRESHOLD_META: Record<
  BandThresholdTier,
  {
    roman: 'VI' | 'XIV' | 'XV';
    name: string;
    bandLabel: string;
    unlockHighlights: string[];
  }
> = {
  6: {
    roman: 'VI',
    name: 'Faction Preservation',
    bandLabel: 'Band Transition · Faction Preservation (Tier VI)',
    unlockHighlights: [
      'Faction Preservation against era collapse',
      '2 Command Policy slots',
      'Instigate Galactic Conflicts',
    ],
  },
  14: {
    roman: 'XIV',
    name: 'Threshold of Supremacy',
    bandLabel: 'Band Transition · Threshold of Supremacy (Tier XIV)',
    unlockHighlights: [
      '25% Galactic Impact (first galactic-scale tier)',
      'Automatic Heir Investiture unlocked',
      '5 Subordinate Council seats',
    ],
  },
  15: {
    roman: 'XV',
    name: 'True Supremacy',
    bandLabel: 'Band Transition · True Supremacy (Tier XV)',
    unlockHighlights: [
      '45% Galactic Impact & Canon Divergence',
      'Throne Stipend & +1 Bonus AP/yr',
      '4 Doctrine Slots · Live Galaxy Reactions · Heir Prestige',
    ],
  },
};

/**
 * Detects the highest unsworn band threshold crossed when advancing from previousTier
 * to targetTier. Handles skipped-tier promotions, direct high-tier commissions, and offers.
 * Returns null if no unsworn band threshold is crossed.
 */
export function detectCrossedBandThreshold(
  previousTier: number,
  targetTier: number,
  swornBandCharters?: SwornBandChartersMap | null
): BandThresholdTier | null {
  const prev = Math.max(0, Math.floor(previousTier));
  const next = Math.max(0, Math.floor(targetTier));
  if (next < 6 || next <= prev) return null;

  if (next >= 15 && prev < 15 && !swornBandCharters?.[15]) {
    return 15;
  }
  if (next >= 14 && prev < 14 && !swornBandCharters?.[14]) {
    return 14;
  }
  if (next >= 6 && prev < 6 && !swornBandCharters?.[6]) {
    return 6;
  }
  return null;
}

/**
 * Builds the track-authentic band-threshold dilemma for any of the 15 combinations of
 * Band Threshold (Tier 6, 14, 15) × Career Track (military, senate, force, syndicate, civilian).
 */
export function buildBandThresholdDilemmaForTrack(
  thresholdTier: BandThresholdTier,
  trackId: PromotionTrackId,
  targetJob: JobData,
  state: Pick<CharacterState, 'forceAlignment' | 'factionId'>
): PromotionDilemma {
  const darkLeaning = (state.forceAlignment ?? 0) <= -20;
  const meta = BAND_THRESHOLD_META[thresholdTier];

  if (thresholdTier === 6) {
    return buildTier6TrackDilemma(trackId, targetJob, darkLeaning, meta);
  }
  if (thresholdTier === 14) {
    return buildTier14TrackDilemma(trackId, targetJob, darkLeaning, meta);
  }
  return buildTier15TrackDilemma(trackId, targetJob, darkLeaning, meta);
}

function buildTier6TrackDilemma(
  trackId: PromotionTrackId,
  targetJob: JobData,
  darkLeaning: boolean,
  meta: (typeof BAND_THRESHOLD_META)[6]
): PromotionDilemma {
  const base = {
    id: `dilemma_band6_${trackId}_${targetJob.id}`,
    trackId,
    bandThresholdTier: 6 as const,
    bandLabel: meta.bandLabel,
    bandUnlockHighlights: meta.unlockHighlights,
  };

  switch (trackId) {
    case 'military':
      return {
        ...base,
        title: 'Preservation Order — Fleet & Theater Command',
        prompt: `Commission as ${targetJob.title} grants you regional Fleet Preservation clearance. Your garrison protocols will decide whether your sector holds when an era turns.`,
        choices: [
          {
            id: 'b6_military_bastion',
            label: 'Anchor Sector Bastion Grids',
            tagline: 'Fortify orbital relays and loyal reserve squadrons',
            upsideSummary: '+8 Stability · +4% Hegemony · +8 Standing',
            tradeoffSummary: 'Standard signing bonus',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 2, combat: 1, morale: 6 },
            repDelta: 8,
            stabilityDelta: 8,
            hegemonyDelta: 4,
            meritSeedPct: 0.15,
            charterTitle: 'Bastion Defense Doctrine',
            charterPassiveSummary: '+2 Stability/yr · +1 Standing/yr',
            charterEffects: { annualStabilityDelta: 2, annualRepDelta: 1 },
            chronicleNote: `Swore the Bastion Defense Doctrine upon entering Tier VI as ${targetJob.title}, anchoring resilient sector reserve fleets.`,
          },
          {
            id: 'b6_military_requisition',
            label: 'Establish War-Reserve Depots',
            tagline: 'Build a funded logistics chest for long campaigns',
            upsideSummary: '+35% Signing Bonus · +3% Hegemony · +6% Stipend/yr',
            tradeoffSummary: '+5 Scrutiny/Heat from supply levies',
            signingBonusMult: 1.35,
            statDeltas: { intellect: 1, charisma: 2, morale: 3 },
            repDelta: 2,
            heatDelta: 5,
            stabilityDelta: 3,
            hegemonyDelta: 3,
            meritSeedPct: 0.1,
            charterTitle: 'Quartermaster War Reserve',
            charterPassiveSummary: '+6% Annual Pay Bonus · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 6, annualStabilityDelta: 1 },
            chronicleNote: `Chartered the Quartermaster War Reserve as ${targetJob.title}, securing independent fleet financing.`,
          },
          {
            id: 'b6_military_vanguard',
            label: 'Purge Hesitant Staff & Form Vanguard',
            tagline: 'Replace cautious brass with hardline combat loyalists',
            upsideSummary: '+3 Combat · +6% Hegemony · +20% Merit Seed',
            tradeoffSummary: '-2 Standing · -3 Stability · +5 Heat',
            signingBonusMult: 1.15,
            statDeltas: { combat: 3, intellect: 1 },
            repDelta: -2,
            heatDelta: 5,
            stabilityDelta: -3,
            hegemonyDelta: 6,
            meritSeedPct: 0.2,
            charterTitle: 'Iron Vanguard Mandate',
            charterPassiveSummary: '+10% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 10, annualHeatDelta: 1 },
            rivalTensionNote: 'Ousted theater officers quietly organize against your rapid rise.',
            chronicleNote: `Consolidated regional command under the Iron Vanguard Mandate as ${targetJob.title}.`,
          },
        ],
      };

    case 'senate':
      return {
        ...base,
        title: 'Preservation Accord — Chancellery & Senate Floor',
        prompt: `Elevation to ${targetJob.title} opens Faction Preservation powers inside the legislature. How will you bind allied delegations before crisis strikes?`,
        choices: [
          {
            id: 'b6_senate_compact',
            label: 'Codify Constitutional Continuity Act',
            tagline: 'Entrench emergency quorum rules and civic legitimacy',
            upsideSummary: '+10 Stability · +9 Standing · +2 Standing/yr',
            tradeoffSummary: 'Standard office stipend',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 3, intellect: 2, morale: 6 },
            repDelta: 9,
            stabilityDelta: 10,
            hegemonyDelta: 3,
            meritSeedPct: 0.15,
            charterTitle: 'Constitutional Continuity Pact',
            charterPassiveSummary: '+2 Standing/yr · +1 Stability/yr',
            charterEffects: { annualRepDelta: 2, annualStabilityDelta: 1 },
            chronicleNote: `Sponsored the Constitutional Continuity Pact upon ascending to ${targetJob.title}.`,
          },
          {
            id: 'b6_senate_patronage',
            label: 'Endow Sector Patronage Blocs',
            tagline: 'Secure committee votes through targeted discretionary grants',
            upsideSummary: '+35% Signing Bonus · +4% Hegemony · +8% Stipend/yr',
            tradeoffSummary: '+6 Scrutiny/Corruption risk',
            signingBonusMult: 1.35,
            statDeltas: { charisma: 2, morale: 3 },
            repDelta: 3,
            heatDelta: 5,
            corruptionDelta: 6,
            stabilityDelta: 2,
            hegemonyDelta: 4,
            meritSeedPct: 0.1,
            charterTitle: 'Sovereign Patronage Ledger',
            charterPassiveSummary: '+8% Annual Pay Bonus · +1 Standing/yr',
            charterEffects: { annualStipendBonusPct: 8, annualRepDelta: 1 },
            chronicleNote: `Anchored legislative backing through the Sovereign Patronage Ledger as ${targetJob.title}.`,
          },
          {
            id: 'b6_senate_whip',
            label: 'Centralize Committee Whip Powers',
            tagline: 'Silence splinter factions and force rapid bloc discipline',
            upsideSummary: '+3 Intellect · +5% Hegemony · +20% Merit Seed',
            tradeoffSummary: '-2 Standing · -3 Stability · +5 Heat',
            signingBonusMult: 1.15,
            statDeltas: { intellect: 3, charisma: 1 },
            repDelta: -2,
            heatDelta: 5,
            stabilityDelta: -3,
            hegemonyDelta: 5,
            meritSeedPct: 0.2,
            charterTitle: 'Emergency Whip Authority',
            charterPassiveSummary: '+10% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 10, annualHeatDelta: 1 },
            rivalTensionNote: 'Outmaneuvered senators vow to challenge your caucus at the next docket.',
            chronicleNote: `Consolidated floor discipline under Emergency Whip Authority as ${targetJob.title}.`,
          },
        ],
      };

    case 'force':
      return {
        ...base,
        title: darkLeaning
          ? 'Preservation Covenant — Shadow Sanctum Conclave'
          : 'Preservation Covenant — High Sanctum Council',
        prompt: darkLeaning
          ? `Rising to ${targetJob.title} unlocks Order Preservation. Will you guard the dark lineage in hidden vaults, hoard forbidden lore, or purge weak acolytes?`
          : `Rising to ${targetJob.title} unlocks Order Preservation. How will you ensure the Force Order endures if galactic war shatters the temples?`,
        choices: [
          {
            id: 'b6_force_enclave',
            label: darkLeaning ? 'Anchor Shadow Sanctum Vaults' : 'Found Hidden Sanctuary Enclaves',
            tagline: darkLeaning
              ? 'Disperse secret citadels beyond Republic reach'
              : 'Prepare quiet refuge worlds for younglings and keepers',
            upsideSummary: '+9 Stability · +2 Force · -2 Heat/yr',
            tradeoffSummary: 'Standard Order allowance',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 2, forceLevel: 2, morale: 7 },
            repDelta: 8,
            stabilityDelta: 9,
            hegemonyDelta: 3,
            alignmentDelta: darkLeaning ? -2 : 4,
            meritSeedPct: 0.15,
            charterTitle: darkLeaning ? 'Shadow Sanctum Covenant' : 'Sanctuary Preservation Covenant',
            charterPassiveSummary: '+2 Stability/yr · -2 Heat/yr',
            charterEffects: { annualStabilityDelta: 2, annualHeatDelta: -2 },
            chronicleNote: darkLeaning
              ? `Bound the Shadow Sanctum Covenant as ${targetJob.title}, dispersing hidden citadels across the Rim.`
              : `Established the Sanctuary Preservation Covenant as ${targetJob.title}, safeguarding Order continuity.`,
          },
          {
            id: 'b6_force_archives',
            label: 'Endow Holocron & Relic Tithes',
            tagline: 'Fund expedition teams to recover ancient Force artifacts',
            upsideSummary: '+35% Signing Bonus · +2 Intellect · +6% Stipend/yr',
            tradeoffSummary: '+4 Scrutiny from rival orders',
            signingBonusMult: 1.35,
            statDeltas: { intellect: 2, forceLevel: 1, morale: 4 },
            repDelta: 3,
            heatDelta: 4,
            stabilityDelta: 3,
            hegemonyDelta: 4,
            meritSeedPct: 0.1,
            charterTitle: 'Keeper of the Archives',
            charterPassiveSummary: '+6% Annual Stipend · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 6, annualStabilityDelta: 1 },
            chronicleNote: `Chartered an endowment for ancient Force archives upon becoming ${targetJob.title}.`,
          },
          {
            id: 'b6_force_crusade',
            label: darkLeaning ? 'Enforce Crucible Purge Doctrine' : 'Swear Watchman Vigilance Oath',
            tagline: darkLeaning
              ? 'Cull wavering initiates and sharpen the Order into a blade'
              : 'Deploy militant watchmen to confront threats proactively',
            upsideSummary: '+3 Combat · +3 Force · +20% Merit Seed',
            tradeoffSummary: darkLeaning ? '-6 Alignment · +6 Heat' : '-3 Alignment · -2 Standing · +4 Heat',
            signingBonusMult: 1.15,
            statDeltas: { combat: 3, forceLevel: 3 },
            repDelta: -2,
            heatDelta: darkLeaning ? 6 : 4,
            stabilityDelta: -2,
            hegemonyDelta: 6,
            alignmentDelta: darkLeaning ? -6 : -3,
            meritSeedPct: 0.2,
            charterTitle: darkLeaning ? 'Crucible Dominance Oath' : 'Watchman Crusade Oath',
            charterPassiveSummary: '+10% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 10, annualHeatDelta: 1 },
            rivalTensionNote: 'Traditionalist masters question your aggressive interpretation of the Code.',
            chronicleNote: `Swore a militant preservation oath upon assuming the mantle of ${targetJob.title}.`,
          },
        ],
      };

    case 'syndicate':
      return {
        ...base,
        title: 'Preservation Compact — Outer Rim Cartel Table',
        prompt: `Stepping up to ${targetJob.title} puts syndicate survival on your ledger. How do you lock down your Rim routes before rival bosses move in?`,
        choices: [
          {
            id: 'b6_syndicate_neutral_ports',
            label: 'Guarantee Free-Port Smuggler Charters',
            tagline: 'Win independent captains with fair docking and protection',
            upsideSummary: '+8 Stability · +8 Standing · -2 Heat/yr',
            tradeoffSummary: 'Standard syndicate share',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 3, intellect: 1, morale: 6 },
            repDelta: 8,
            heatDelta: -4,
            stabilityDelta: 8,
            hegemonyDelta: 3,
            meritSeedPct: 0.15,
            charterTitle: 'Free-Port Protection Compact',
            charterPassiveSummary: '-2 Heat/yr · +1 Stability/yr',
            charterEffects: { annualHeatDelta: -2, annualStabilityDelta: 1 },
            chronicleNote: `Brokered the Free-Port Protection Compact as ${targetJob.title}, earning deep Rim loyalty.`,
          },
          {
            id: 'b6_syndicate_tribute',
            label: 'Levy Sector Protection Dues',
            tagline: 'Collect upfront protection tribute from every cantina and dock',
            upsideSummary: '+40% Signing Bonus · +4% Hegemony · +10% Stipend/yr',
            tradeoffSummary: '+7 Galactic Heat from sector sweeps',
            signingBonusMult: 1.4,
            statDeltas: { charisma: 2, morale: 3 },
            repDelta: 2,
            heatDelta: 7,
            stabilityDelta: 1,
            hegemonyDelta: 4,
            meritSeedPct: 0.1,
            charterTitle: 'Cartel Tribute Syndicate',
            charterPassiveSummary: '+10% Annual Cut · +1 Heat/yr',
            charterEffects: { annualStipendBonusPct: 10, annualHeatDelta: 1 },
            chronicleNote: `Instituted sector-wide protection dues upon taking the seat of ${targetJob.title}.`,
          },
          {
            id: 'b6_syndicate_enforcers',
            label: 'Eliminate Rival Lieutenants',
            tagline: 'Send a ruthless night-of-blades message across contested docks',
            upsideSummary: '+3 Combat · +6% Hegemony · +20% Merit Seed',
            tradeoffSummary: '-2 Standing · -3 Stability · +8 Heat',
            signingBonusMult: 1.15,
            statDeltas: { combat: 3, intellect: 1 },
            repDelta: -2,
            heatDelta: 8,
            stabilityDelta: -3,
            hegemonyDelta: 6,
            meritSeedPct: 0.2,
            charterTitle: 'Blood-Oath Enforcer Directorate',
            charterPassiveSummary: '+10% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 10, annualHeatDelta: 1 },
            rivalTensionNote: 'Surviving rivals mark your name on every bounty board in the sector.',
            chronicleNote: `Cemented fear across the Rim under the Blood-Oath Enforcer Directorate as ${targetJob.title}.`,
          },
        ],
      };

    case 'civilian':
    default:
      return {
        ...base,
        title: 'Preservation Charter — Consortium Directorate',
        prompt: `Appointment as ${targetJob.title} elevates you into institutional leadership. How will you insulate your consortium against wartime trade shocks?`,
        choices: [
          {
            id: 'b6_civilian_guild_trust',
            label: 'Establish Mutual Guild Reserve Trust',
            tagline: 'Pool insurance credits with allied merchant houses',
            upsideSummary: '+9 Stability · +8 Standing · +2 Standing/yr',
            tradeoffSummary: 'Standard executive grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 2, charisma: 2, morale: 6 },
            repDelta: 8,
            stabilityDelta: 9,
            hegemonyDelta: 3,
            meritSeedPct: 0.15,
            charterTitle: 'Inter-Sector Guild Reserve',
            charterPassiveSummary: '+2 Standing/yr · +1 Stability/yr',
            charterEffects: { annualRepDelta: 2, annualStabilityDelta: 1 },
            chronicleNote: `Founded the Inter-Sector Guild Reserve upon taking office as ${targetJob.title}.`,
          },
          {
            id: 'b6_civilian_monopoly',
            label: 'Lock Exclusive Hyperlane Licenses',
            tagline: 'Buy out choke-point beacons and charge premium tolls',
            upsideSummary: '+40% Signing Bonus · +4% Hegemony · +10% Stipend/yr',
            tradeoffSummary: '+6 Scrutiny from trade regulators',
            signingBonusMult: 1.4,
            statDeltas: { intellect: 2, morale: 3 },
            repDelta: 2,
            heatDelta: 6,
            stabilityDelta: 2,
            hegemonyDelta: 4,
            meritSeedPct: 0.1,
            charterTitle: 'Trade Lane Exclusivity Charter',
            charterPassiveSummary: '+10% Annual Pay Bonus · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 10, annualStabilityDelta: 1 },
            chronicleNote: `Locked exclusive hyperlane transit charters upon assuming ${targetJob.title}.`,
          },
          {
            id: 'b6_civilian_takeover',
            label: 'Absorb Distressed Rival Shipyards',
            tagline: 'Execute hostile buyouts to fast-track executive dominance',
            upsideSummary: '+3 Intellect · +5% Hegemony · +20% Merit Seed',
            tradeoffSummary: '-2 Standing · -3 Stability · +5 Heat',
            signingBonusMult: 1.15,
            statDeltas: { intellect: 3, charisma: 1 },
            repDelta: -2,
            heatDelta: 5,
            stabilityDelta: -3,
            hegemonyDelta: 5,
            meritSeedPct: 0.2,
            charterTitle: 'Aggressive Consortium Mandate',
            charterPassiveSummary: '+10% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 10, annualHeatDelta: 1 },
            rivalTensionNote: 'Displaced directors lobby planetary assemblies to audit your holdings.',
            chronicleNote: `Expanded consortium reach through hostile acquisitions as ${targetJob.title}.`,
          },
        ],
      };
  }
}

function buildTier14TrackDilemma(
  trackId: PromotionTrackId,
  targetJob: JobData,
  darkLeaning: boolean,
  meta: (typeof BAND_THRESHOLD_META)[14]
): PromotionDilemma {
  const base = {
    id: `dilemma_band14_${trackId}_${targetJob.id}`,
    trackId,
    bandThresholdTier: 14 as const,
    bandLabel: meta.bandLabel,
    bandUnlockHighlights: meta.unlockHighlights,
  };

  switch (trackId) {
    case 'military':
      return {
        ...base,
        title: 'Threshold Directive — High Admiralty Conclave',
        prompt: `${targetJob.title} crosses the Threshold of Supremacy (25% Galactic Impact). One promotion separates you from supreme command of all armadas. How do you align the fleets?`,
        choices: [
          {
            id: 'b14_military_joint_command',
            label: 'Forge Unified Sector Joint Command',
            tagline: 'Unite rival fleet admirals under a shared strategic charter',
            upsideSummary: '+10 Stability · +5% Hegemony · +10 Standing',
            tradeoffSummary: 'Standard Threshold grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 3, intellect: 2, morale: 7 },
            repDelta: 10,
            stabilityDelta: 10,
            hegemonyDelta: 5,
            meritSeedPct: 0.18,
            charterTitle: 'Grand Joint-Staff Accord',
            charterPassiveSummary: '+2 Stability/yr · +2 Standing/yr',
            charterEffects: { annualStabilityDelta: 2, annualRepDelta: 2 },
            chronicleNote: `Forged the Grand Joint-Staff Accord upon crossing Tier XIV as ${targetJob.title}.`,
          },
          {
            id: 'b14_military_dreadnought_levy',
            label: 'Float Sovereign Dreadnought Bonds',
            tagline: 'Build a massive war treasury before claiming the supreme bridge',
            upsideSummary: '+45% Signing Bonus · +4% Hegemony · +10% Stipend/yr',
            tradeoffSummary: '+8 Scrutiny from fiscal hawks',
            signingBonusMult: 1.45,
            statDeltas: { intellect: 2, combat: 1, morale: 4 },
            repDelta: 3,
            heatDelta: 8,
            stabilityDelta: 3,
            hegemonyDelta: 4,
            meritSeedPct: 0.12,
            charterTitle: 'Admiralty Fleet Treasury',
            charterPassiveSummary: '+10% Annual Pay Bonus · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 10, annualStabilityDelta: 1 },
            chronicleNote: `Underwrote Sovereign Dreadnought Bonds as ${targetJob.title}, filling the fleet war chest.`,
          },
          {
            id: 'b14_military_martial_mandate',
            label: 'Invoke Pre-Supremacy Martial Mandate',
            tagline: 'Override civilian oversight to sprint straight to Tier XV',
            upsideSummary: '+3 Combat · +7% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-3 Standing · -4 Stability · +10 Heat',
            signingBonusMult: 1.2,
            statDeltas: { combat: 3, charisma: 2 },
            repDelta: -3,
            heatDelta: 10,
            stabilityDelta: -4,
            hegemonyDelta: 7,
            meritSeedPct: 0.25,
            charterTitle: 'High-Command Martial Mandate',
            charterPassiveSummary: '+12% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 12, annualHeatDelta: 1 },
            rivalTensionNote: 'Civilian delegates warn that High Command is eclipsing the capital.',
            chronicleNote: `Invoked a Pre-Supremacy Martial Mandate as ${targetJob.title} to accelerate toward Tier XV.`,
          },
        ],
      };

    case 'senate':
      return {
        ...base,
        title: 'Threshold Concord — Supreme Chancellery Assembly',
        prompt: `As ${targetJob.title}, you stand at 25% Galactic Impact—one step below the Supreme Seat. How do you assemble the coalition that carries you to True Supremacy?`,
        choices: [
          {
            id: 'b14_senate_sector_coalition',
            label: 'Ratify Multi-Sector Grand Coalition',
            tagline: 'Unite Core and Mid-Rim blocs behind constitutional reform',
            upsideSummary: '+12 Stability · +11 Standing · +2 Stability/yr',
            tradeoffSummary: 'Standard Threshold grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 3, intellect: 3, morale: 7 },
            repDelta: 11,
            stabilityDelta: 12,
            hegemonyDelta: 4,
            meritSeedPct: 0.18,
            charterTitle: 'Grand Sector Coalition',
            charterPassiveSummary: '+2 Stability/yr · +2 Standing/yr',
            charterEffects: { annualStabilityDelta: 2, annualRepDelta: 2 },
            chronicleNote: `Ratified the Grand Sector Coalition upon reaching Tier XIV as ${targetJob.title}.`,
          },
          {
            id: 'b14_senate_banking_accord',
            label: 'Underwrite Core Banking Reserves',
            tagline: 'Secure megabank credit lines ahead of your sovereign bid',
            upsideSummary: '+45% Signing Bonus · +3 Intellect · +10% Stipend/yr',
            tradeoffSummary: '+7 Scrutiny · +5 Corruption',
            signingBonusMult: 1.45,
            statDeltas: { intellect: 3, morale: 4 },
            repDelta: 3,
            heatDelta: 7,
            corruptionDelta: 5,
            stabilityDelta: 3,
            hegemonyDelta: 5,
            meritSeedPct: 0.12,
            charterTitle: 'Core Treasury Reserve Accord',
            charterPassiveSummary: '+10% Annual Pay Bonus · +1 Standing/yr',
            charterEffects: { annualStipendBonusPct: 10, annualRepDelta: 1 },
            chronicleNote: `Closed the Core Treasury Reserve Accord as ${targetJob.title}, securing sovereign capital.`,
          },
          {
            id: 'b14_senate_emergency_powers',
            label: 'Claim Emergency Executive Powers',
            tagline: 'Suspend procedural bottlenecks to seize the final tier rapidly',
            upsideSummary: '+3 Charisma · +7% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-3 Standing · -4 Stability · +10 Heat',
            signingBonusMult: 1.2,
            statDeltas: { charisma: 3, intellect: 2 },
            repDelta: -3,
            heatDelta: 10,
            stabilityDelta: -4,
            hegemonyDelta: 7,
            meritSeedPct: 0.25,
            charterTitle: 'Chancellery Emergency Powers',
            charterPassiveSummary: '+12% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 12, annualHeatDelta: 1 },
            rivalTensionNote: 'Opposition caucuses decry the concentration of emergency authority.',
            chronicleNote: `Claimed Emergency Executive Powers at the Threshold of Supremacy as ${targetJob.title}.`,
          },
        ],
      };

    case 'force':
      return {
        ...base,
        title: darkLeaning
          ? 'Threshold Conclave — Dark Council Ascendancy'
          : 'Threshold Conclave — High Council & Nexus Threshold',
        prompt: darkLeaning
          ? `${targetJob.title} touches the Threshold of Supremacy (25% Galactic Impact). Will you bind rival Sith lords, claim ancient nexuses, or shatter all remaining rivals?`
          : `${targetJob.title} touches the Threshold of Supremacy (25% Galactic Impact). How will your Order step onto the galactic stage before True Supremacy?`,
        choices: [
          {
            id: 'b14_force_conclave',
            label: darkLeaning ? 'Bind the Dark Council Cabal' : 'Convene Pan-Sector Force Conclave',
            tagline: darkLeaning
              ? 'Compel rival lords into a disciplined hierarchy of power'
              : 'Unite scattered enclaves in shared harmony and counsel',
            upsideSummary: '+11 Stability · +3 Force · -3 Heat/yr',
            tradeoffSummary: 'Standard Threshold grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 2, intellect: 2, forceLevel: 3, morale: 8 },
            repDelta: 10,
            stabilityDelta: 11,
            hegemonyDelta: 5,
            alignmentDelta: darkLeaning ? -3 : 5,
            meritSeedPct: 0.18,
            charterTitle: darkLeaning ? 'Dark Council Covenant' : 'Living Force Conclave',
            charterPassiveSummary: '+2 Stability/yr · -3 Heat/yr',
            charterEffects: { annualStabilityDelta: 2, annualHeatDelta: -3 },
            chronicleNote: darkLeaning
              ? `Bound rival lords under the Dark Council Covenant upon reaching Tier XIV as ${targetJob.title}.`
              : `Convened the Living Force Conclave upon reaching Tier XIV as ${targetJob.title}.`,
          },
          {
            id: 'b14_force_tithe',
            label: 'Claim Ancient Nexus Endowments',
            tagline: 'Secure rare kyber deposits and patron star-system endowments',
            upsideSummary: '+45% Signing Bonus · +3 Intellect · +10% Stipend/yr',
            tradeoffSummary: '+6 Heat from rival seekers',
            signingBonusMult: 1.45,
            statDeltas: { intellect: 3, forceLevel: 2, morale: 4 },
            repDelta: 3,
            heatDelta: 6,
            stabilityDelta: 4,
            hegemonyDelta: 4,
            meritSeedPct: 0.12,
            charterTitle: 'Sovereign Nexus Endowment',
            charterPassiveSummary: '+10% Annual Stipend · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 10, annualStabilityDelta: 1 },
            chronicleNote: `Secured ancient kyber and nexus endowments as ${targetJob.title}.`,
          },
          {
            id: 'b14_force_ascendancy',
            label: darkLeaning ? 'Unleash Shadow Supremacy Decree' : 'Assert Unchecked Order Primacy',
            tagline: darkLeaning
              ? 'Crush wavering sects and seize absolute mystical dominion'
              : 'Place Order judgment above planetary governors to force peace',
            upsideSummary: '+3 Combat · +4 Force · +25% Merit Seed',
            tradeoffSummary: '-8 Alignment · -3 Standing · +9 Heat',
            signingBonusMult: 1.2,
            statDeltas: { combat: 3, forceLevel: 4 },
            repDelta: -3,
            heatDelta: 9,
            stabilityDelta: -3,
            hegemonyDelta: 7,
            alignmentDelta: -8,
            meritSeedPct: 0.25,
            charterTitle: darkLeaning ? 'Sith Supremacy Mandate' : 'High Sanctum Primacy',
            charterPassiveSummary: '+12% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 12, annualHeatDelta: 1 },
            rivalTensionNote: 'Planetary capitals brace against unchecked Force intervention.',
            chronicleNote: `Asserted sweeping Force primacy at the Threshold of Supremacy as ${targetJob.title}.`,
          },
        ],
      };

    case 'syndicate':
      return {
        ...base,
        title: 'Threshold Summit — Shadow Council of Five',
        prompt: `At Tier XIV (${targetJob.title}), every syndicate in the Rim answers your summons. One final step claims the Shadow Throne. How do you lock the table?`,
        choices: [
          {
            id: 'b14_syndicate_pax_cartel',
            label: 'Broker the Five-Syndicate Truce',
            tagline: 'Guarantee split territories so every cartel profits peacefully',
            upsideSummary: '+10 Stability · +9 Standing · -3 Heat/yr',
            tradeoffSummary: 'Standard syndicate share',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 3, intellect: 2, morale: 7 },
            repDelta: 9,
            heatDelta: -5,
            stabilityDelta: 10,
            hegemonyDelta: 5,
            meritSeedPct: 0.18,
            charterTitle: 'Five-Syndicate Shadow Accord',
            charterPassiveSummary: '+2 Stability/yr · -3 Heat/yr',
            charterEffects: { annualStabilityDelta: 2, annualHeatDelta: -3 },
            chronicleNote: `Brokered the Five-Syndicate Shadow Accord upon reaching Tier XIV as ${targetJob.title}.`,
          },
          {
            id: 'b14_syndicate_vaults',
            label: 'Seize Off-World Spice Clearinghouses',
            tagline: 'Take direct control of Rim liquidity before ascending',
            upsideSummary: '+50% Signing Bonus · +5% Hegemony · +12% Stipend/yr',
            tradeoffSummary: '+9 Heat from sector authorities',
            signingBonusMult: 1.5,
            statDeltas: { intellect: 2, charisma: 2, morale: 4 },
            repDelta: 3,
            heatDelta: 9,
            stabilityDelta: 2,
            hegemonyDelta: 5,
            meritSeedPct: 0.12,
            charterTitle: 'Rim Clearinghouse Monopoly',
            charterPassiveSummary: '+12% Annual Cut · +1 Heat/yr',
            charterEffects: { annualStipendBonusPct: 12, annualHeatDelta: 1 },
            chronicleNote: `Captured Rim clearinghouse liquidity at the Threshold of Supremacy as ${targetJob.title}.`,
          },
          {
            id: 'b14_syndicate_coup',
            label: 'Stage Shadow Takeover of Rival Clans',
            tagline: 'Decapitate rival houses overnight to clear the path to Tier XV',
            upsideSummary: '+3 Combat · +8% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-3 Standing · -4 Stability · +11 Heat',
            signingBonusMult: 1.2,
            statDeltas: { combat: 3, charisma: 2 },
            repDelta: -3,
            heatDelta: 11,
            stabilityDelta: -4,
            hegemonyDelta: 8,
            meritSeedPct: 0.25,
            charterTitle: 'Shadow Throne Ascendancy',
            charterPassiveSummary: '+12% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 12, annualHeatDelta: 1 },
            rivalTensionNote: 'Shattered clans pool secret bounties to stop your crowning.',
            chronicleNote: `Absorbed rival clans by coup at Tier XIV as ${targetJob.title}.`,
          },
        ],
      };

    case 'civilian':
    default:
      return {
        ...base,
        title: 'Threshold Merger — Pan-Galactic Board of Governors',
        prompt: `Elevation to ${targetJob.title} puts 25% of galactic commerce under your stewardship. How do you position your megacorporate empire for True Supremacy?`,
        choices: [
          {
            id: 'b14_civilian_trade_federation',
            label: 'Charter Inter-Rim Commerce Federation',
            tagline: 'Stabilize currencies and shipping lanes across allied worlds',
            upsideSummary: '+11 Stability · +10 Standing · +2 Stability/yr',
            tradeoffSummary: 'Standard board grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 3, charisma: 2, morale: 7 },
            repDelta: 10,
            stabilityDelta: 11,
            hegemonyDelta: 5,
            meritSeedPct: 0.18,
            charterTitle: 'Galactic Commerce Federation',
            charterPassiveSummary: '+2 Stability/yr · +2 Standing/yr',
            charterEffects: { annualStabilityDelta: 2, annualRepDelta: 2 },
            chronicleNote: `Chartered the Galactic Commerce Federation at Tier XIV as ${targetJob.title}.`,
          },
          {
            id: 'b14_civilian_sovereign_fund',
            label: 'Capitalize Sovereign Megacorp Fund',
            tagline: 'Amass liquid reserves across Core and Rim exchanges',
            upsideSummary: '+50% Signing Bonus · +3 Intellect · +12% Stipend/yr',
            tradeoffSummary: '+7 Scrutiny from antitrust envoys',
            signingBonusMult: 1.5,
            statDeltas: { intellect: 3, morale: 4 },
            repDelta: 3,
            heatDelta: 7,
            stabilityDelta: 3,
            hegemonyDelta: 5,
            meritSeedPct: 0.12,
            charterTitle: 'Sovereign Megacorp Reserve',
            charterPassiveSummary: '+12% Annual Pay Bonus · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 12, annualStabilityDelta: 1 },
            chronicleNote: `Capitalized the Sovereign Megacorp Reserve upon entering Tier XIV as ${targetJob.title}.`,
          },
          {
            id: 'b14_civilian_debt_leverage',
            label: 'Foreclose Indebted Sector Governments',
            tagline: 'Convert sovereign debts into direct corporate governorships',
            upsideSummary: '+3 Charisma · +7% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-3 Standing · -4 Stability · +9 Heat',
            signingBonusMult: 1.2,
            statDeltas: { charisma: 3, intellect: 2 },
            repDelta: -3,
            heatDelta: 9,
            stabilityDelta: -4,
            hegemonyDelta: 7,
            meritSeedPct: 0.25,
            charterTitle: 'Sovereign Creditor Mandate',
            charterPassiveSummary: '+12% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 12, annualHeatDelta: 1 },
            rivalTensionNote: 'Indebted planetary assemblies rally anti-trust coalitions against your board.',
            chronicleNote: `Enforced sovereign debt foreclosures to accelerate toward True Supremacy as ${targetJob.title}.`,
          },
        ],
      };
  }
}

function buildTier15TrackDilemma(
  trackId: PromotionTrackId,
  targetJob: JobData,
  darkLeaning: boolean,
  meta: (typeof BAND_THRESHOLD_META)[15]
): PromotionDilemma {
  const base = {
    id: `dilemma_band15_${trackId}_${targetJob.id}`,
    trackId,
    bandThresholdTier: 15 as const,
    bandLabel: meta.bandLabel,
    bandUnlockHighlights: meta.unlockHighlights,
  };

  switch (trackId) {
    case 'military':
      return {
        ...base,
        title: 'Inaugural Edict — Supreme Armada Throne',
        prompt: `You ascend to ${targetJob.title} (45% Galactic Impact · +1 AP/yr · Throne Stipend). Every loyal fleet awaits your inaugural edict to open your Sovereign reign.`,
        choices: [
          {
            id: 'b15_military_pax_armada',
            label: 'Proclaim the Pax Armada',
            tagline: 'Guarantee hyperlane safety and disciplined peace across sectors',
            upsideSummary: '+14 Stability · +12 Standing · -8 Heat · +3 Stability/yr',
            tradeoffSummary: 'Standard Sovereign accession grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 4, intellect: 3, morale: 10 },
            repDelta: 12,
            heatDelta: -8,
            stabilityDelta: 14,
            hegemonyDelta: 6,
            meritSeedPct: 0.2,
            charterTitle: 'Pax Armada Decree',
            charterPassiveSummary: '+3 Stability/yr · -2 Heat/yr',
            charterEffects: { annualStabilityDelta: 3, annualHeatDelta: -2 },
            chronicleNote: `Inaugurated True Supremacy as ${targetJob.title} by proclaiming the Pax Armada.`,
          },
          {
            id: 'b15_military_war_levy',
            label: 'Impose Imperial Fleet Tribute',
            tagline: 'Levy direct defense tithes across every protected star system',
            upsideSummary: '+50% Sovereign Bonus · +6% Hegemony · +15% Stipend/yr',
            tradeoffSummary: '+12 Heat from tributary governors',
            signingBonusMult: 1.5,
            statDeltas: { charisma: 3, intellect: 2, morale: 6 },
            repDelta: 4,
            heatDelta: 12,
            stabilityDelta: 4,
            hegemonyDelta: 6,
            meritSeedPct: 0.14,
            charterTitle: 'Grand Admiralty War Levy',
            charterPassiveSummary: '+15% Annual Stipend · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 15, annualStabilityDelta: 1 },
            chronicleNote: `Opened True Supremacy by imposing the Grand Admiralty War Levy across allied sectors.`,
          },
          {
            id: 'b15_military_iron_armada',
            label: 'Declare Martial Iron Dominion',
            tagline: 'Project overwhelming dreadnought deterrence over every rival',
            upsideSummary: '+5 Combat · +10% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-2 Standing · -5 Stability · +14 Heat',
            signingBonusMult: 1.25,
            statDeltas: { combat: 5, intellect: 2 },
            repDelta: -2,
            heatDelta: 14,
            stabilityDelta: -5,
            hegemonyDelta: 10,
            meritSeedPct: 0.25,
            charterTitle: 'Iron Armada Dominion',
            charterPassiveSummary: '+15% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 15, annualHeatDelta: 1 },
            rivalTensionNote: 'Opposing admiralties mobilize emergency fleets in answer to your iron decree.',
            chronicleNote: `Claimed True Supremacy as ${targetJob.title} under the banner of Iron Armada Dominion.`,
          },
        ],
      };

    case 'senate':
      return {
        ...base,
        title: 'Inaugural Edict — Supreme Galactic Chancellery',
        prompt: `You claim ${targetJob.title} (45% Galactic Impact · +1 AP/yr · Throne Stipend). Your first address from the central podium will define this era of galactic law.`,
        choices: [
          {
            id: 'b15_senate_galactic_accord',
            label: 'Proclaim the Grand Galactic Accord',
            tagline: 'Restore civic trust, sector representation, and lasting calm',
            upsideSummary: '+15 Stability · +14 Standing · -8 Heat · +3 Stability/yr',
            tradeoffSummary: 'Standard Sovereign accession grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 4, intellect: 4, morale: 10 },
            repDelta: 14,
            heatDelta: -8,
            stabilityDelta: 15,
            hegemonyDelta: 6,
            meritSeedPct: 0.2,
            charterTitle: 'Grand Galactic Accord',
            charterPassiveSummary: '+3 Stability/yr · +2 Standing/yr',
            charterEffects: { annualStabilityDelta: 3, annualRepDelta: 2 },
            chronicleNote: `Inaugurated True Supremacy as ${targetJob.title} with the Grand Galactic Accord.`,
          },
          {
            id: 'b15_senate_core_tribute',
            label: 'Enact Core World Sovereign Levy',
            tagline: 'Fill the Chancellery treasury through sweeping customs reforms',
            upsideSummary: '+50% Sovereign Bonus · +5% Hegemony · +15% Stipend/yr',
            tradeoffSummary: '+11 Heat · +4 Corruption scrutiny',
            signingBonusMult: 1.5,
            statDeltas: { charisma: 3, intellect: 3, morale: 6 },
            repDelta: 4,
            heatDelta: 11,
            corruptionDelta: 4,
            stabilityDelta: 4,
            hegemonyDelta: 5,
            meritSeedPct: 0.14,
            charterTitle: 'Core Sovereign Treasury',
            charterPassiveSummary: '+15% Annual Stipend · +1 Standing/yr',
            charterEffects: { annualStipendBonusPct: 15, annualRepDelta: 1 },
            chronicleNote: `Opened True Supremacy with the Core Sovereign Treasury customs charter.`,
          },
          {
            id: 'b15_senate_new_order',
            label: 'Declare Unitary Executive Order',
            tagline: 'Bind all sector assemblies directly beneath your Sovereign seal',
            upsideSummary: '+4 Charisma · +4 Intellect · +10% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-2 Standing · -5 Stability · +13 Heat',
            signingBonusMult: 1.25,
            statDeltas: { charisma: 4, intellect: 4 },
            repDelta: -2,
            heatDelta: 13,
            stabilityDelta: -5,
            hegemonyDelta: 10,
            meritSeedPct: 0.25,
            charterTitle: 'Unitary Executive Decree',
            charterPassiveSummary: '+15% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 15, annualHeatDelta: 1 },
            rivalTensionNote: 'Secessionist delegations whisper of rebellion against your unitary rule.',
            chronicleNote: `Reorganized galactic governance under the Unitary Executive Decree as ${targetJob.title}.`,
          },
        ],
      };

    case 'force':
      return {
        ...base,
        title: darkLeaning
          ? 'Inaugural Edict — Sovereign Dark Throne'
          : 'Inaugural Edict — Sovereign Sanctum of the Galaxy',
        prompt: darkLeaning
          ? `You ascend to ${targetJob.title} (45% Galactic Impact · +1 AP/yr · Throne Stipend). The galaxy trembles before your command of the Force. Which dark decree opens your reign?`
          : `You ascend to ${targetJob.title} (45% Galactic Impact · +1 AP/yr · Throne Stipend). Your Order now guides galactic destiny. Which covenant opens your Sovereign reign?`,
        choices: [
          {
            id: 'b15_force_harmony',
            label: darkLeaning
              ? 'Enthrone the Sovereign Dark Order'
              : 'Proclaim the Concord of the Living Force',
            tagline: darkLeaning
              ? 'Establish disciplined order across conquered sectors'
              : 'Bring luminous stability and sanctuary across war-weary worlds',
            upsideSummary: '+14 Stability · +4 Force · +3 Stability/yr',
            tradeoffSummary: 'Standard Sovereign accession grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 3, intellect: 3, forceLevel: 4, morale: 10 },
            repDelta: 12,
            heatDelta: darkLeaning ? -3 : -8,
            stabilityDelta: 14,
            hegemonyDelta: darkLeaning ? 8 : 6,
            alignmentDelta: darkLeaning ? -5 : 8,
            meritSeedPct: 0.2,
            charterTitle: darkLeaning ? 'Sovereign Dark Throne' : 'Living Force Concord',
            charterPassiveSummary: '+3 Stability/yr · -2 Heat/yr',
            charterEffects: { annualStabilityDelta: 3, annualHeatDelta: -2 },
            chronicleNote: darkLeaning
              ? `Inaugurated True Supremacy as ${targetJob.title} by enthroning the Sovereign Dark Order.`
              : `Inaugurated True Supremacy as ${targetJob.title} with the Concord of the Living Force.`,
          },
          {
            id: 'b15_force_sanctum_tithe',
            label: 'Establish Galaxy-Wide Temple Tithes',
            tagline: 'Fund monumental sanctuaries and holocron vaults across all sectors',
            upsideSummary: '+50% Sovereign Bonus · +3 Force · +15% Stipend/yr',
            tradeoffSummary: '+10 Heat from secular rivals',
            signingBonusMult: 1.5,
            statDeltas: { intellect: 3, forceLevel: 3, morale: 6 },
            repDelta: 4,
            heatDelta: 10,
            stabilityDelta: 5,
            hegemonyDelta: 6,
            meritSeedPct: 0.14,
            charterTitle: 'Sovereign Sanctum Tithe',
            charterPassiveSummary: '+15% Annual Stipend · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 15, annualStabilityDelta: 1 },
            chronicleNote: `Instituted galaxy-wide Sanctum tithes upon claiming True Supremacy as ${targetJob.title}.`,
          },
          {
            id: 'b15_force_absolute',
            label: darkLeaning ? 'Proclaim Eternal Sith Dominion' : 'Enforce Absolute Force Stewardship',
            tagline: darkLeaning
              ? 'Bend every star system to raw dark-side supremacy'
              : 'Subordinate secular fleets directly to Order high-command',
            upsideSummary: '+5 Combat · +5 Force · +10% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-10 Alignment · -2 Standing · +14 Heat',
            signingBonusMult: 1.25,
            statDeltas: { combat: 5, forceLevel: 5 },
            repDelta: -2,
            heatDelta: 14,
            stabilityDelta: -4,
            hegemonyDelta: 10,
            alignmentDelta: -10,
            meritSeedPct: 0.25,
            charterTitle: darkLeaning ? 'Eternal Sith Dominion' : 'Supreme Order Stewardship',
            charterPassiveSummary: '+15% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 15, annualHeatDelta: 1 },
            rivalTensionNote: 'Opposing orders and secular powers unite in fear of your unchecked might.',
            chronicleNote: `Proclaimed absolute Force dominion upon ascending to ${targetJob.title}.`,
          },
        ],
      };

    case 'syndicate':
      return {
        ...base,
        title: 'Inaugural Edict — Shadow Throne of the Galaxy',
        prompt: `You claim ${targetJob.title} (45% Galactic Impact · +1 AP/yr · Throne Stipend). Every black market, cartel, and Rim port bows to your crest. How will you rule?`,
        choices: [
          {
            id: 'b15_syndicate_open_lanes',
            label: 'Proclaim the Free-Lane Syndicate Pax',
            tagline: 'Enforce honorable contracts and keep Imperial crackdowns at bay',
            upsideSummary: '+13 Stability · +11 Standing · -10 Heat · +3 Stability/yr',
            tradeoffSummary: 'Standard Sovereign accession grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 4, intellect: 3, morale: 10 },
            repDelta: 11,
            heatDelta: -10,
            stabilityDelta: 13,
            hegemonyDelta: 6,
            meritSeedPct: 0.2,
            charterTitle: 'Free-Lane Shadow Pax',
            charterPassiveSummary: '+3 Stability/yr · -3 Heat/yr',
            charterEffects: { annualStabilityDelta: 3, annualHeatDelta: -3 },
            chronicleNote: `Opened True Supremacy as ${targetJob.title} by proclaiming the Free-Lane Shadow Pax.`,
          },
          {
            id: 'b15_syndicate_imperial_cut',
            label: 'Exact a Cut of Every Hyperlane',
            tagline: 'Collect sovereign shadow tolls across Core and Outer Rim routes',
            upsideSummary: '+55% Sovereign Bonus · +6% Hegemony · +18% Stipend/yr',
            tradeoffSummary: '+12 Heat from galactic fleets',
            signingBonusMult: 1.55,
            statDeltas: { charisma: 3, intellect: 2, morale: 6 },
            repDelta: 4,
            heatDelta: 12,
            stabilityDelta: 3,
            hegemonyDelta: 6,
            meritSeedPct: 0.14,
            charterTitle: 'Hyperlane Sovereign Cut',
            charterPassiveSummary: '+18% Annual Cut · +1 Heat/yr',
            charterEffects: { annualStipendBonusPct: 18, annualHeatDelta: 1 },
            chronicleNote: `Imposed the Hyperlane Sovereign Cut across galactic shadow commerce as ${targetJob.title}.`,
          },
          {
            id: 'b15_syndicate_terror_reign',
            label: 'Rule Through Unchecked Syndicate Fear',
            tagline: 'Make an example of defiant planetary governors on day one',
            upsideSummary: '+5 Combat · +11% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-2 Standing · -5 Stability · +15 Heat',
            signingBonusMult: 1.25,
            statDeltas: { combat: 5, charisma: 2 },
            repDelta: -2,
            heatDelta: 15,
            stabilityDelta: -5,
            hegemonyDelta: 11,
            meritSeedPct: 0.25,
            charterTitle: 'Reign of Shadow Terror',
            charterPassiveSummary: '+15% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 15, annualHeatDelta: 1 },
            rivalTensionNote: 'Coalition task forces and rival cartels prepare a joint strike.',
            chronicleNote: `Seized the Shadow Throne as ${targetJob.title} under a Reign of Shadow Terror.`,
          },
        ],
      };

    case 'civilian':
    default:
      return {
        ...base,
        title: 'Inaugural Edict — Sovereign Trade Directorate',
        prompt: `You ascend to ${targetJob.title} (45% Galactic Impact · +1 AP/yr · Throne Stipend). Galactic finance, industry, and hyperlanes pivot on your first Sovereign charter.`,
        choices: [
          {
            id: 'b15_civilian_prosperity_pact',
            label: 'Proclaim the Galactic Prosperity Charter',
            tagline: 'Underwrite reconstruction, fair credit, and civic stability',
            upsideSummary: '+14 Stability · +13 Standing · -8 Heat · +3 Stability/yr',
            tradeoffSummary: 'Standard Sovereign accession grant',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 4, charisma: 4, morale: 10 },
            repDelta: 13,
            heatDelta: -8,
            stabilityDelta: 14,
            hegemonyDelta: 6,
            meritSeedPct: 0.2,
            charterTitle: 'Galactic Prosperity Charter',
            charterPassiveSummary: '+3 Stability/yr · +2 Standing/yr',
            charterEffects: { annualStabilityDelta: 3, annualRepDelta: 2 },
            chronicleNote: `Inaugurated True Supremacy as ${targetJob.title} with the Galactic Prosperity Charter.`,
          },
          {
            id: 'b15_civilian_tariff_throne',
            label: 'Enact Universal Hyperlane Tariffs',
            tagline: 'Channel galactic shipping revenue directly into your sovereign vault',
            upsideSummary: '+55% Sovereign Bonus · +6% Hegemony · +18% Stipend/yr',
            tradeoffSummary: '+11 Heat from trade leagues',
            signingBonusMult: 1.55,
            statDeltas: { intellect: 3, charisma: 2, morale: 6 },
            repDelta: 4,
            heatDelta: 11,
            stabilityDelta: 4,
            hegemonyDelta: 6,
            meritSeedPct: 0.14,
            charterTitle: 'Sovereign Tariff Crown',
            charterPassiveSummary: '+18% Annual Stipend · +1 Stability/yr',
            charterEffects: { annualStipendBonusPct: 18, annualStabilityDelta: 1 },
            chronicleNote: `Enacted Universal Hyperlane Tariffs upon ascending to ${targetJob.title}.`,
          },
          {
            id: 'b15_civilian_corporate_state',
            label: 'Reorganize Sectors as Corporate Fiefs',
            tagline: 'Replace elected assemblies with direct executive governors',
            upsideSummary: '+4 Intellect · +4 Charisma · +10% Hegemony · +25% Merit Seed',
            tradeoffSummary: '-2 Standing · -5 Stability · +13 Heat',
            signingBonusMult: 1.25,
            statDeltas: { intellect: 4, charisma: 4 },
            repDelta: -2,
            heatDelta: 13,
            stabilityDelta: -5,
            hegemonyDelta: 10,
            meritSeedPct: 0.25,
            charterTitle: 'Pan-Galactic Corporate State',
            charterPassiveSummary: '+15% Promotion Merit · +1 Heat/yr',
            charterEffects: { meritGainBonusPct: 15, annualHeatDelta: 1 },
            rivalTensionNote: 'Free-trade alliances and planetary unions mobilize against corporate hegemony.',
            chronicleNote: `Restructured aligned sectors into a Pan-Galactic Corporate State as ${targetJob.title}.`,
          },
        ],
      };
  }
}

export function buildSwornBandCharterRecord(
  bandTier: BandThresholdTier,
  trackId: PromotionTrackId,
  choice: PromotionDilemmaChoice,
  jobTitle: string,
  factionId: string,
  swornYear: number
): SwornBandCharter {
  const meta = BAND_THRESHOLD_META[bandTier];
  return {
    bandTier,
    trackId,
    choiceId: choice.id,
    title: choice.charterTitle ?? choice.label,
    stanceLabel: choice.label,
    bandLabel: meta.name,
    passiveSummary: choice.charterPassiveSummary ?? choice.upsideSummary,
    stabilityDelta: choice.stabilityDelta ?? 0,
    hegemonyDelta: choice.hegemonyDelta ?? 0,
    swornYear,
    jobTitle,
    factionId,
    effects: { ...(choice.charterEffects ?? {}) },
  };
}

/**
 * Marks any lower skipped bands as resolved implicitly only when appropriate,
 * and persists the newly sworn charter for the crossed band threshold.
 */
export function recordSwornBandCharter(
  existing: SwornBandChartersMap | undefined,
  charter: SwornBandCharter
): SwornBandChartersMap {
  return {
    ...(existing ?? {}),
    [charter.bandTier]: charter,
  };
}

export function readSwornBandCharters(raw: unknown): SwornBandChartersMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: SwornBandChartersMap = {};
  let count = 0;

  for (const tier of BAND_THRESHOLD_TIERS) {
    const entry = obj[String(tier)];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    if (typeof rec.choiceId !== 'string' || typeof rec.title !== 'string') continue;
    const validTrack =
      rec.trackId === 'military' ||
      rec.trackId === 'senate' ||
      rec.trackId === 'force' ||
      rec.trackId === 'syndicate' ||
      rec.trackId === 'civilian'
        ? rec.trackId
        : 'civilian';
    const rawEffects =
      rec.effects && typeof rec.effects === 'object' && !Array.isArray(rec.effects)
        ? (rec.effects as Record<string, unknown>)
        : {};
    const effects: BandCharterPassiveEffects = {
      annualStabilityDelta:
        typeof rawEffects.annualStabilityDelta === 'number'
          ? clamp(rawEffects.annualStabilityDelta, -10, 10)
          : undefined,
      annualRepDelta:
        typeof rawEffects.annualRepDelta === 'number'
          ? clamp(rawEffects.annualRepDelta, -10, 10)
          : undefined,
      annualStipendBonusPct:
        typeof rawEffects.annualStipendBonusPct === 'number'
          ? clamp(rawEffects.annualStipendBonusPct, 0, 50)
          : undefined,
      meritGainBonusPct:
        typeof rawEffects.meritGainBonusPct === 'number'
          ? clamp(rawEffects.meritGainBonusPct, 0, 50)
          : undefined,
      annualHeatDelta:
        typeof rawEffects.annualHeatDelta === 'number'
          ? clamp(rawEffects.annualHeatDelta, -10, 10)
          : undefined,
    };

    out[tier] = {
      bandTier: tier,
      trackId: validTrack,
      choiceId: rec.choiceId,
      title: rec.title,
      stanceLabel: typeof rec.stanceLabel === 'string' ? rec.stanceLabel : rec.title,
      bandLabel:
        typeof rec.bandLabel === 'string' ? rec.bandLabel : BAND_THRESHOLD_META[tier].name,
      passiveSummary: typeof rec.passiveSummary === 'string' ? rec.passiveSummary : '',
      stabilityDelta: typeof rec.stabilityDelta === 'number' ? rec.stabilityDelta : 0,
      hegemonyDelta: typeof rec.hegemonyDelta === 'number' ? rec.hegemonyDelta : 0,
      swornYear: typeof rec.swornYear === 'number' ? rec.swornYear : 0,
      jobTitle: typeof rec.jobTitle === 'string' ? rec.jobTitle : '',
      factionId: typeof rec.factionId === 'string' ? rec.factionId : '',
      effects,
    };
    count += 1;
  }

  return count > 0 ? out : undefined;
}

export function getSwornBandChartersList(
  state: Pick<CharacterState, 'swornBandCharters'>
): SwornBandCharter[] {
  const map = state.swornBandCharters;
  if (!map) return [];
  const ordered: SwornBandCharter[] = [];
  for (const tier of [15, 14, 6] as const) {
    const charter = map[tier];
    if (charter) ordered.push(charter);
  }
  return ordered;
}

export interface AggregatedBandCharterEffects {
  annualStabilityDelta: number;
  annualRepDelta: number;
  annualStipendBonusPct: number;
  meritGainBonusPct: number;
  annualHeatDelta: number;
  activeCount: number;
}

export function computeBandCharterAnnualEffects(
  state: Pick<CharacterState, 'swornBandCharters'>
): AggregatedBandCharterEffects {
  const list = getSwornBandChartersList(state);
  let annualStabilityDelta = 0;
  let annualRepDelta = 0;
  let annualStipendBonusPct = 0;
  let meritGainBonusPct = 0;
  let annualHeatDelta = 0;

  for (const charter of list) {
    annualStabilityDelta += charter.effects.annualStabilityDelta ?? 0;
    annualRepDelta += charter.effects.annualRepDelta ?? 0;
    annualStipendBonusPct += charter.effects.annualStipendBonusPct ?? 0;
    meritGainBonusPct += charter.effects.meritGainBonusPct ?? 0;
    annualHeatDelta += charter.effects.annualHeatDelta ?? 0;
  }

  return {
    annualStabilityDelta: clamp(annualStabilityDelta, -8, 12),
    annualRepDelta: clamp(annualRepDelta, -8, 10),
    annualStipendBonusPct: clamp(annualStipendBonusPct, 0, 45),
    meritGainBonusPct: clamp(meritGainBonusPct, 0, 40),
    annualHeatDelta: clamp(annualHeatDelta, -10, 8),
    activeCount: list.length,
  };
}
