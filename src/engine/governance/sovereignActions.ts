import {GEAR_STIPEND} from '../gearStipendTerms';
import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { spendActionPoint } from '../actionPoints';
import { applyAttributeModPatch } from '../statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  GalacticDirectiveResult,
  GameCatalog,
  MythicSovereignActionId,
  MythicSovereignActionOption,
  UnlockedMilestoneItem,
} from '../types';
import type { RngFn } from './rules';
import { getTierAuthorityProfile } from './authority';
import { ensureGalacticTimelineState, getEffectivePlanetController } from './timeline';

/**
 * Tier 13-20 Mythic & Transcendent Sovereign Powers:
 * Exclusive apex directives scaling from Tier XIII through Tier XX Eternal Cosmic Sovereign.
 */
export function getMythicSovereignActions(
  state: CharacterState,
  catalog: GameCatalog
): MythicSovereignActionOption[] {
  const profile = getTierAuthorityProfile(state, catalog);
  const rankTier = profile.rankTier;
  const used = new Set(state.mythicActionsUsedThisYear ?? []);
  const hasLivingChild = state.relationships.some((r) => Boolean(r.isChild));

  const options: MythicSovereignActionOption[] = [
    {
      id: 'multi_system_concord',
      title: 'Multi-System Sector Concord',
      subtitle: 'Realign two contested star systems simultaneously under your sovereign charter and stabilize hyperlane tariffs.',
      minTier: 13,
      tierRoman: 'XIII',
      costCredits: 9000,
      unlocked: rankTier >= 13,
      usedThisYear: used.has('multi_system_concord'),
      lockReason: rankTier >= 13 ? null : `Unlocks at Rank Tier XIII (Current: Tier ${rankTier})`,
      rewardSummary: 'Flips 2 systems · +14% Hegemony · +10 Stability · +16,000 cr tariff dividend',
    },
    {
      id: 'dynastic_heir_investiture',
      title: 'Dynastic Heir Investiture',
      subtitle: 'Appoint your child or foundling heir directly to High Office, securing a Tier V career head-start for the next generation.',
      minTier: 14,
      tierRoman: 'XIV',
      costCredits: 12000,
      unlocked: rankTier >= 14 && hasLivingChild,
      usedThisYear: used.has('dynastic_heir_investiture'),
      lockReason:
        rankTier < 14
          ? `Unlocks at Rank Tier XIV (Current: Tier ${rankTier})`
          : !hasLivingChild
            ? 'Requires a living child or adopted foundling heir'
            : null,
      rewardSummary: 'Grants Heir Tier V Head-Start · +20 Heir Bond · +6 Charisma · +5 Intellect',
    },
    {
      id: 'galactic_armada_mobilization',
      title: 'Galactic Armada Mobilization',
      subtitle: 'Issue a galaxy-wide transcendent mobilization order—breaking active sector sieges and cementing mythic sovereignty.',
      minTier: 15,
      tierRoman: 'XV',
      costCredits: 18000,
      unlocked: rankTier >= 15,
      usedThisYear: used.has('galactic_armada_mobilization'),
      lockReason: rankTier >= 15 ? null : `Unlocks at Rank Tier XV (Current: Tier ${rankTier})`,
      rewardSummary: 'Clears Active Sieges · +18% Hegemony · +15 Stability · Mythic Regalia & +30,000 cr war chest',
    },
    {
      id: 'oversector_vassal_tribute',
      title: 'Oversector Vassal Tribute Sweep',
      subtitle: 'Subjugate two frontier systems into binding vassalage and collect sovereign tribute across every loyal hyperlane.',
      minTier: 16,
      tierRoman: 'XVI',
      costCredits: 15000,
      unlocked: rankTier >= 16,
      usedThisYear: used.has('oversector_vassal_tribute'),
      lockReason: rankTier >= 16 ? null : `Unlocks at Rank Tier XVI (Current: Tier ${rankTier})`,
      rewardSummary: 'Flips 2 systems · +12% Hegemony · +28,000 cr tribute · +4 Int & Charisma',
    },
    {
      id: 'superweapon_orbital_deterrence',
      title: 'Orbital Superweapon Deterrence',
      subtitle: 'Deploy sector-scale superweapon battle-stations to liquidate active sieges and sap rival coalition strength.',
      minTier: 17,
      tierRoman: 'XVII',
      costCredits: 24000,
      unlocked: rankTier >= 17,
      usedThisYear: used.has('superweapon_orbital_deterrence'),
      lockReason: rankTier >= 17 ? null : `Unlocks at Rank Tier XVII (Current: Tier ${rankTier})`,
      rewardSummary: 'Clears Active Sieges · +15% Hegemony (-10% Top Rival) · +8 Stability · +4 Combat',
    },
    {
      id: 'galactic_force_conclave',
      title: 'Galactic Force & Command Conclave',
      subtitle: 'Convene every Force Master, Grand Moff, and Syndicate Boss to purge galactic heat, corruption, and instability.',
      minTier: 19,
      tierRoman: 'XIX',
      costCredits: 22000,
      unlocked: rankTier >= 19,
      usedThisYear: used.has('galactic_force_conclave'),
      lockReason: rankTier >= 19 ? null : `Unlocks at Rank Tier XIX (Current: Tier ${rankTier})`,
      rewardSummary: '+12 Stability · +12% Hegemony · -20 Heat · -16 Corrupt · +5 Cha/Int/Morale',
    },
    {
      id: 'transcendent_eternal_pax',
      title: 'Proclaim Eternal Cosmic Pax',
      subtitle: 'Crown the Tier XX pinnacle of all Star Wars eras—conferring Cosmic Regalia and Tier XII automatic heir investiture.',
      minTier: 20,
      tierRoman: 'XX',
      costCredits: 30000,
      unlocked: rankTier >= 20,
      usedThisYear: used.has('transcendent_eternal_pax'),
      lockReason: rankTier >= 20 ? null : `Unlocks at Rank Tier XX (Current: Tier ${rankTier})`,
      rewardSummary: 'Heir Tier XII Auto-Investiture · Cosmic Regalia (+15%) · +20% Hegemony · +18 Stability',
    },
  ];
  return state.age < AGE_GATES.SENATE_FLOOR_POLITICS ? options.map(option=>({...option,unlocked:false,lockReason:`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+`})) : options;
}

export function executeMythicSovereignAction(
  state: CharacterState,
  actionId: MythicSovereignActionId,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased characters cannot issue mythic decrees.' };
  }
  const apMyth = spendActionPoint(state, `mythic:${actionId}`);
  if (!apMyth.allowed) {
    return { state, success: false, outcome: 'blocked', message: apMyth.message };
  }
  const option = getMythicSovereignActions(state, catalog).find((a) => a.id === actionId);
  if (!option) {
    return { state, success: false, outcome: 'blocked', message: 'Unknown Mythic Sovereign action.' };
  }
  if (!option.unlocked) {
    return { state, success: false, outcome: 'blocked', message: option.lockReason ?? 'Locked.' };
  }
  if (option.usedThisYear) {
    return { state, success: false, outcome: 'blocked', message: `${option.title} was already enacted this year.` };
  }
  if (state.credits < option.costCredits) {
    return { state, success: false, outcome: 'blocked', message: `Requires ${option.costCredits.toLocaleString()} cr.` };
  }

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextOverrides = { ...gState.planetControlOverrides };
  const nextPower = { ...gState.factionPowerBalance };
  const nextUsed = Array.from(new Set([...(state.mythicActionsUsedThisYear ?? []), actionId]));
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const facName = currentFaction?.name ?? state.factionId;

  if (actionId === 'multi_system_concord') {
    const flipped: string[] = [];
    for (const p of catalog.planets) {
      if (flipped.length >= 2) break;
      if (getEffectivePlanetController(state, p.id, catalog) !== state.factionId) {
        nextOverrides[p.id] = state.factionId;
        flipped.push(p.name);
      }
    }
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 65) + 14, 10, 100);
    const nextCredits = state.credits - option.costCredits + 16000;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_concord', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XIII Concord: Multi-System Sector Treaty',
      body: `Wielding Tier XIII authority, you brought ${flipped.length > 0 ? flipped.join(' and ') : 'border trade hubs'} into the ${facName} concord (+14% Hegemony, +10 Stability, +7,000 net cr).`,
    };
    const concordStatPatch = applyAttributeModPatch(apMyth.state, { charisma: 4, morale: 8 });
    return {
      success: true,
      outcome: 'success',
      message: `Sector Concord ratified! ${flipped.length > 0 ? `Aligned ${flipped.join(' & ')}.` : 'Border sectors stabilized.'}`,
      state: {
        ...apMyth.state,
        ...concordStatPatch,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        mythicActionsUsedThisYear: nextUsed,
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 10, 0, 100),
          planetControlOverrides: nextOverrides,
          factionPowerBalance: nextPower,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  if (actionId === 'dynastic_heir_investiture') {
    const nextRelationships = state.relationships.map((r) =>
      r.isChild ? { ...r, affinity: clamp(r.affinity + 20, 0, 100) } : r
    );
    const heir = nextRelationships.find((r) => Boolean(r.isChild));
    const nextCredits = state.credits - option.costCredits;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_heir', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XIV Decree: Dynastic Heir Investiture',
      body: `You formally invested ${heir?.name ?? 'your heir'} into ${facName} High Command, guaranteeing Tier V career eligibility when passing the torch.`,
    };
    const heirStatPatch = applyAttributeModPatch(apMyth.state, { charisma: 6, intellect: 5, morale: 15 });
    return {
      success: true,
      outcome: 'success',
      message: `${heir?.name ?? 'Your heir'} invested into High Office (Tier V Dynasty Head-Start unlocked)!`,
      state: {
        ...apMyth.state,
        ...heirStatPatch,
        credits: nextCredits,
        mythicActionsUsedThisYear: nextUsed,
        heirAppointedTier: Math.max(state.heirAppointedTier ?? 0, 5),
        relationships: nextRelationships,
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  if (actionId === 'galactic_armada_mobilization') {
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 70) + 18, 10, 100);
    const resolvedSieges: CharacterState['activeSieges'] = [];
    const mythicRelicId = `mythic_sovereign_signet_${state.factionId}`;
    const hasRelic = (state.ownedUniqueGear ?? []).some((g) => g.itemId === mythicRelicId);
    const nextGear: UnlockedMilestoneItem[] = hasRelic
      ? [...(state.ownedUniqueGear ?? [])]
      : [
          ...(state.ownedUniqueGear ?? []),
          {
            milestoneId: 'mythic_tier_15_mobilization',
            path: 'political',
            rewardType: 'relic',
            itemId: mythicRelicId,
            itemName: `Tier XV Sovereign Armada Signet (${facName})`,
            itemDescription: 'Transcendent command seal conferring supreme fleet authority across every charted hyperlane.',
            annualStipend: GEAR_STIPEND.mythicArmada,
            passiveBonus: {
              type: 'all_checks',
              value: 10,
              summary: '+10% All Command & Sovereignty Checks',
            },
            unlockedYear: state.currentYear,
            unlockedJobTitle: catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Galactic Sovereign',
          },
        ];
    const nextCredits = state.credits - option.costCredits + 30000;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_armada', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XV Mandate: Galactic Armada Mobilization',
      body: `Your transcendent Tier XV mobilization rallied every loyal sector armada of ${facName}, lifting active sieges across the galaxy (+18% Hegemony, +15 Stability, +12,000 net cr).`,
    };
    const armadaStatPatch = applyAttributeModPatch(apMyth.state, { combat: 5, charisma: 5, morale: 15 });
    return {
      success: true,
      outcome: 'success',
      message: `Galactic Armada Mobilization complete! Active sieges cleared and ${facName} hegemony surged +18%.`,
      state: {
        ...apMyth.state,
        ...armadaStatPatch,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        mythicActionsUsedThisYear: nextUsed,
        activeSieges: resolvedSieges,
        ownedUniqueGear: nextGear,
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 15, 0, 100),
          factionPowerBalance: nextPower,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  if (actionId === 'oversector_vassal_tribute') {
    const flipped: string[] = [];
    for (const p of catalog.planets) {
      if (flipped.length >= 2) break;
      if (getEffectivePlanetController(state, p.id, catalog) !== state.factionId) {
        nextOverrides[p.id] = state.factionId;
        flipped.push(p.name);
      }
    }
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 70) + 12, 10, 100);
    const nextCredits = state.credits - option.costCredits + 28000;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_vassal', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XVI Edict: Oversector Vassal Tribute Sweep',
      body: `Binding vassalage charters brought ${flipped.length > 0 ? flipped.join(' and ') : 'frontier sectors'} under ${facName} suzerainty (+12% Hegemony, +13,000 net cr).`,
    };
    const vassalStatPatch = applyAttributeModPatch(apMyth.state, { intellect: 4, charisma: 4, morale: 8 });
    return {
      success: true,
      outcome: 'success',
      message: `Oversector Vassal Tribute collected! ${flipped.length > 0 ? `Subjugated ${flipped.join(' & ')}.` : 'Tribute vaults filled.'}`,
      state: {
        ...apMyth.state,
        ...vassalStatPatch,
        credits: nextCredits,
        peakCredits: Math.max(state.peakCredits, nextCredits),
        mythicActionsUsedThisYear: nextUsed,
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 6, 0, 100),
          planetControlOverrides: nextOverrides,
          factionPowerBalance: nextPower,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  if (actionId === 'superweapon_orbital_deterrence') {
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 75) + 15, 10, 100);
    const topRival = Object.entries(nextPower)
      .filter(([fid]) => fid !== state.factionId && fid !== 'independent_civilian')
      .sort((a, b) => b[1] - a[1])[0];
    if (topRival) {
      nextPower[topRival[0]] = clamp(topRival[1] - 10, 5, 100);
    }
    const nextCredits = state.credits - option.costCredits;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_superweapon', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XVII Deterrence: Orbital Super-Array Active',
      body: `Superweapon orbital deterrence liquidated active sieges against ${facName} and drained rival coalition influence (+15% Hegemony, +8 Stability).`,
    };
    const superStatPatch = applyAttributeModPatch(apMyth.state, { combat: 4, morale: 10 });
    return {
      success: true,
      outcome: 'success',
      message: `Orbital Superweapon Deterrence online! Active sieges cleared and rival hegemony reduced.`,
      state: {
        ...apMyth.state,
        ...superStatPatch,
        credits: nextCredits,
        mythicActionsUsedThisYear: nextUsed,
        activeSieges: [],
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 8, 0, 100),
          factionPowerBalance: nextPower,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  if (actionId === 'galactic_force_conclave') {
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 75) + 12, 10, 100);
    const nextCredits = state.credits - option.costCredits;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_mythic_conclave', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: 'Tier XIX Summit: Galactic Force & Command Conclave',
      body: `Sages, Grand Admirals, and delegates pledged concord across ${facName} (+12 Stability, +12% Hegemony, -20 Heat, -16 Corruption).`,
    };
    const conclaveStatPatch = applyAttributeModPatch(apMyth.state, { charisma: 5, intellect: 5, morale: 12 });
    return {
      success: true,
      outcome: 'success',
      message: `Galactic Force Conclave adjourned in unity (+12 Stability, -20 Heat, -16 Corruption)!`,
      state: {
        ...apMyth.state,
        ...conclaveStatPatch,
        credits: nextCredits,
        mythicActionsUsedThisYear: nextUsed,
        galactic_heat: clamp((state.galactic_heat ?? 0) - 20, 0, 100),
        politicalCorruption: clamp((state.politicalCorruption ?? 0) - 16, 0, 100),
        galacticState: {
          ...gState,
          galacticStability: clamp(gState.galacticStability + 12, 0, 100),
          factionPowerBalance: nextPower,
        },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // transcendent_eternal_pax (Tier 20)
  nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 80) + 20, 10, 100);
  const cosmicRelicId = `cosmic_eternal_regalia_${state.factionId}`;
  const hasCosmicRelic = (state.ownedUniqueGear ?? []).some((g) => g.itemId === cosmicRelicId);
  const nextGear: UnlockedMilestoneItem[] = hasCosmicRelic
    ? [...(state.ownedUniqueGear ?? [])]
    : [
        ...(state.ownedUniqueGear ?? []),
        {
          milestoneId: 'mythic_tier_20_eternal_pax',
          path: 'political',
          rewardType: 'relic',
          itemId: cosmicRelicId,
          itemName: `Tier XX Eternal Cosmic Regalia (${facName})`,
          itemDescription: 'Immortal crown-seal of Tier XX sovereignty conferring universal command authority across all 15 eras.',
          annualStipend: GEAR_STIPEND.mythicCosmic,
          passiveBonus: {
            type: 'all_checks',
            value: 15,
            summary: '+15% All Command & Cosmic Sovereignty Checks',
          },
          unlockedYear: state.currentYear,
          unlockedJobTitle: catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Eternal Cosmic Sovereign',
        },
      ];
  const nextCredits = state.credits - option.costCredits;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_mythic_pax', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: 'Tier XX Proclamation: Eternal Cosmic Pax',
    body: `Ascending to the Tier XX pinnacle, you inaugurated an Eternal Galactic Pax for ${facName}—securing Tier XII heir investiture and Eternal Cosmic Regalia.`,
  };
  const paxStatPatch = applyAttributeModPatch(apMyth.state, { combat: 6, charisma: 6, intellect: 6, morale: 20 });
  return {
    success: true,
    outcome: 'success',
    message: `Eternal Cosmic Pax proclaimed! Active sieges cleared, Tier XII heir investiture locked in, and ${facName} hegemony surged +20%.`,
    state: {
      ...apMyth.state,
      ...paxStatPatch,
      credits: nextCredits,
      mythicActionsUsedThisYear: nextUsed,
      heirAppointedTier: Math.max(state.heirAppointedTier ?? 0, 12),
      activeSieges: [],
      ownedUniqueGear: nextGear,
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + 18, 0, 100),
        factionPowerBalance: nextPower,
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
