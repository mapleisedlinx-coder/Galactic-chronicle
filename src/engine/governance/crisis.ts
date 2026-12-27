import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { spendActionPoint } from '../actionPoints';
import { applyAttributeModPatch } from '../statGrowth';
import type {
  AlternateEraCrisisCampaign,
  CharacterState,
  ChronicleEntry,
  CrisisApproach,
  GalacticDirectiveResult,
  GameCatalog,
  UnlockedMilestoneItem,
} from '../types';
import { formatYear } from './rules';
import type { RngFn } from './rules';
import { ensureGalacticTimelineState } from './timeline';

/**
 * 3-Stage Playable Alternate-Era Crisis Campaign:
 * Lets rulers of a divergent timeline actively confront and defeat their Crisis Vector.
 */
export function advanceAlternateEraCrisis(
  state: CharacterState,
  approach: CrisisApproach,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): GalacticDirectiveResult {
  if (!state.alive) {
    return { state, success: false, outcome: 'blocked', message: 'Deceased characters cannot direct crisis campaigns.' };
  }
  const gState = ensureGalacticTimelineState(state, catalog);
  const altEra = gState.activeAlternateEra;
  if (gState.timelineMode !== 'divergent' || !altEra) {
    return { state, success: false, outcome: 'blocked', message: 'Requires an active Divergent Alternate Era.' };
  }
  const campaign: AlternateEraCrisisCampaign = altEra.crisisCampaign ?? {
    stage: 0,
    maxStages: 3,
    status: 'active',
    stageLog: [],
  };
  if (campaign.status === 'resolved' || campaign.stage >= 3) {
    return { state, success: false, outcome: 'blocked', message: `${altEra.crisisVector} has already been decisively resolved!` };
  }
  const apCris = spendActionPoint(state, `crisis:${approach}`);
  if (!apCris.allowed) {
    return { state, success: false, outcome: 'blocked', message: apCris.message };
  }

  const nextStage = (campaign.stage + 1) as 1 | 2 | 3;
  const stageCost = nextStage === 1 ? 4500 : nextStage === 2 ? 7500 : 12000;
  if (state.credits < stageCost) {
    return { state, success: false, outcome: 'blocked', message: `Stage ${nextStage} operation requires ${stageCost.toLocaleString()} cr.` };
  }

  const statScore =
    approach === 'military'
      ? state.stats.combat
      : approach === 'diplomatic'
        ? state.stats.charisma
        : state.stats.intellect;
  const odds = clamp(56 + Math.round(statScore * 0.42), 55, 96);
  const roll = Math.round(rng() * 100);
  const won = roll <= odds;

  if (!won) {
    const failCredits = state.credits - stageCost;
    const failEntry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_crisis_fail', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'warning',
      title: `Crisis Setback (Stage ${nextStage}/3): ${altEra.crisisVector}`,
      body: `Your ${approach} strike against the ${altEra.crisisVector} met fierce resistance. Regroup and strike again next turn.`,
    };
    return {
      success: false,
      outcome: 'fail',
      message: `Stage ${nextStage} setback against ${altEra.crisisVector}. Regroup and try again!`,
      state: {
        ...apCris.state,
        credits: failCredits,
        stats: {
          ...apCris.state.stats,
          morale: clamp(apCris.state.stats.morale - 5, 0, 100),
          health: clamp(apCris.state.stats.health - (approach === 'military' ? 6 : 2), 1, 100),
        },
        chronicle: prependChronicle(failEntry, state.chronicle),
      },
    };
  }

  const stageNames: Record<1 | 2 | 3, string> = {
    1: 'Stage I · Vanguard Interception & Intelligence Sweep',
    2: 'Stage II · Sector Theater Counter-Offensive',
    3: 'Stage III · Final Galactic Reckoning',
  };
  const stageSummary = `${stageNames[nextStage]} (${approach.toUpperCase()}): Overcame ${altEra.crisisVector} forces in ${formatYear(state.currentYear)}.`;
  const isFinal = nextStage === 3;
  const rewardAssetName = isFinal ? `Sovereign Flagship of ${altEra.shortName}` : undefined;
  const rewardTitle = isFinal ? `Conqueror of ${altEra.shortName}` : undefined;

  const updatedCampaign: AlternateEraCrisisCampaign = {
    stage: nextStage,
    maxStages: 3,
    status: isFinal ? 'resolved' : 'active',
    stageLog: [...campaign.stageLog, stageSummary],
    rewardTitle,
    rewardAssetName,
  };

  const payout = isFinal ? 35000 : nextStage === 2 ? 12000 : 7500;
  const nextCredits = state.credits - stageCost + payout;
  const nextGear: UnlockedMilestoneItem[] = isFinal
    ? [
        ...(state.ownedUniqueGear ?? []),
        {
          milestoneId: `crisis_resolved_${altEra.id}`,
          path: 'military',
          rewardType: 'command_ship',
          itemId: `crisis_flagship_${altEra.id}`,
          itemName: rewardAssetName!,
          itemDescription: `Legendary dreadnought flagship awarded for decisively ending the ${altEra.crisisVector}.`,
          annualStipend: 12000,
          passiveBonus: {
            type: 'combat_check',
            value: 12,
            summary: '+12% Fleet & Combat Checks',
          },
          unlockedYear: state.currentYear,
          unlockedJobTitle: catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Galactic Sovereign',
        },
      ]
    : [...(state.ownedUniqueGear ?? [])];

  const nextPower = { ...gState.factionPowerBalance };
  nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 65) + (isFinal ? 16 : 6), 10, 100);

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_crisis_${nextStage}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: isFinal
      ? `CRISIS RESOLVED: ${altEra.crisisVector}`
      : `${stageNames[nextStage]} Complete`,
    body: isFinal
      ? `Through a decisive ${approach} triumph, you ended the ${altEra.crisisVector} forever! Awarded ${rewardAssetName} and +${payout.toLocaleString()} cr.`
      : `${stageSummary} Treasury requisitioned +${payout.toLocaleString()} cr.`,
  };

  const crisisStatPatch = applyAttributeModPatch(apCris.state, {
    combat: approach === 'military' ? 4 : 1,
    charisma: approach === 'diplomatic' ? 4 : 1,
    intellect: approach === 'covert' ? 4 : 1,
    morale: isFinal ? 18 : 7,
  });
  return {
    success: true,
    outcome: 'success',
    message: isFinal
      ? `Galactic Crisis Resolved! Earned ${rewardAssetName} and +${(payout - stageCost).toLocaleString()} net cr.`
      : `${stageNames[nextStage]} victorious! (${nextStage}/3 stages complete)`,
    state: {
      ...apCris.state,
      ...crisisStatPatch,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      ownedUniqueGear: nextGear,
      galacticState: {
        ...gState,
        galacticStability: clamp(gState.galacticStability + (isFinal ? 20 : 6), 0, 100),
        factionPowerBalance: nextPower,
        activeAlternateEra: {
          ...altEra,
          wartimeIntensity: isFinal ? 'peacetime_golden_age' : altEra.wartimeIntensity,
          crisisCampaign: updatedCampaign,
        },
      },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
