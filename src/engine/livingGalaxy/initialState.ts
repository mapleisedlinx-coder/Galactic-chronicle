import { formatGalacticYear } from '../enginePrimitives';
import type { CharacterState, GameCatalog } from '../types';
import type { FuneralWitnessAccount, LivingGalaxy5State, RngFn } from './records';
import {
  buildInitialNpcs,
  getFactionName,
  getPlanetName,
  makeWorldCondition,
  pickOpposingFaction,
} from './world';
import { createStageBeat } from './encounters';

export function buildFuneralAccounts(lg: LivingGalaxy5State, characterName: string): FuneralWitnessAccount[] {
  const blockade = lg.decisions.find((d) => d.stage === 'blockade_crisis');
  const yearLabel = blockade ? formatGalacticYear(blockade.year) : 'the blockade year';
  const helped =
    lg.blockadeChoiceId === 'attempt_rescue' || lg.blockadeChoiceId === 'negotiate_friend';
  const profiteered = lg.blockadeChoiceId === 'profit_shortage';

  const accounts: FuneralWitnessAccount[] = [];
  for (const npc of lg.npcs) {
    // Strictly never let a deceased NPC act as a living witness at the funeral
    if (!npc.alive) continue;
    if (npc.role === 'civilian_witness') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: npc.career,
        aliveAtFuneral: true,
        perspective: helped ? 'Gratitude' : profiteered ? 'Bitter Memory' : 'Sober Witness',
        quote: helped
          ? `"In ${yearLabel} on ${lg.contestedPlanetName}, ${characterName} risked everything when the clinics ran dry. Half the families standing here owe their lives to that night."`
          : profiteered
            ? `"I came out of respect for the living, not to rewrite ${yearLabel}. People went hungry on ${lg.contestedPlanetName} while rations were sold at wartime prices."`
            : `"${characterName} obeyed the cordon in ${yearLabel}. They kept order — and we buried the ward patients who couldn't wait for peace."`,
      });
    } else if (npc.role === 'childhood_friend') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: `${npc.career} (${npc.factionName})`,
        aliveAtFuneral: true,
        perspective: npc.trust >= 45 ? 'Old Bond' : 'Diverged Paths',
        quote:
          lg.blockadeChoiceId === 'negotiate_friend'
            ? `"We wore different flags over ${lg.contestedPlanetName} in ${yearLabel}, yet ${characterName} still trusted our childhood channel. Few officers ever had that courage."`
            : npc.trust >= 45
              ? `"Before anyone called ${characterName} a hero or a suspect, we were two kids watching freighters lift off ${lg.contestedPlanetName}. They never stopped trying to steer their own course."`
              : `"History split us at ${lg.contestedPlanetName}. I disagreed with their choice in ${yearLabel}, yet I still crossed three sectors to stand at their memorial."`,
      });
    } else if (npc.role === 'commanding_officer') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: npc.career,
        aliveAtFuneral: true,
        perspective: helped ? 'Reluctant Respect' : 'Institutional Praise',
        quote: helped
          ? `"${characterName} broke protocol over ${lg.contestedPlanetName} in ${yearLabel} and gave me grey hair at the tribunal. Looking back, the dossier looks harsher than the person."`
          : `"${characterName} understood that discipline holds a sector together when panic would tear it apart."`,
      });
    } else if (npc.role === 'local_broker') {
      accounts.push({
        speakerId: npc.id,
        speakerName: npc.name,
        speakerRole: npc.career,
        aliveAtFuneral: true,
        perspective: 'Archivist',
        quote: `"Official histories tidy up ${yearLabel}, so I kept the unredacted manifests from ${lg.contestedPlanetName}. Their heir deserves the full story."`,
      });
    }
  }
  return accounts;
}

export function ensureLivingGalaxy5(
  state: CharacterState,
  catalog: GameCatalog,
  _rng: RngFn = Math.random
): LivingGalaxy5State {
  if (state.livingGalaxy5 && state.livingGalaxy5.version === 5) {
    return state.livingGalaxy5;
  }

  const contestedPlanetId = state.birthPlanetId || state.currentPlanetId || catalog.planets?.[0]?.id || 'corellia';
  const contestedPlanetName = getPlanetName(catalog, contestedPlanetId, state.homeworld);
  const opposing = pickOpposingFaction(state, catalog);
  const homeFactionName = getFactionName(catalog, state.factionId);
  const npcs = buildInitialNpcs(state, catalog, contestedPlanetId, contestedPlanetName, opposing);

  const initialCondition = makeWorldCondition(
    contestedPlanetId,
    contestedPlanetName,
    state.age >= 21&&(state.sandboxRules?.instability!==0||state.sandboxRules?.challenge!=null) ? 'shortage' : 'stable',
    state.currentYear,
    3,
    state.factionId,
    homeFactionName,
    state.age >= 21
      ? `Border friction between ${homeFactionName} and ${opposing.name} strained local convoys.`
      : `Routine sector trade keeps ${contestedPlanetName} ports open.`
  );

  initialCondition.eraId=state.eraId;
  const lg: LivingGalaxy5State = {
    version: 5,
    contestedPlanetId,
    contestedPlanetName,
    opposingFactionId: opposing.id,
    opposingFactionName: opposing.name,
    lastTickYear: state.currentYear,
    worldConditions: {
      [contestedPlanetId]: initialCondition,
    },
    npcs,
    decisions: [],
    firedBeatIds: [],
    resolvedStages: [],
    activeBeat: null,
    blockadeChoiceId: null,
    blockadeOutcome: null,
    blockadeYear: null,
    classifiedOrderSummary: null,
    classifiedStatus: 'none',
    funeralAccounts: [],
    inheritedLegacy: null,
    lastFeedback: null,
    worldHistory: [
      {
        year: state.currentYear,
        planetName: contestedPlanetName,
        kind: initialCondition.kind,
        summary: initialCondition.summary,
        causedBy: initialCondition.causedBy,
      },
    ],
  };

  // If starting at age 16+, seed the opening Living Galaxy stage right away so the dashboard is immediately alive
  if (state.alive && state.age >= 16 && state.age < 22) {
    const beat = createStageBeat('youth_bond', state, lg, catalog);
    if (beat) {
      lg.activeBeat = beat;
      lg.firedBeatIds.push('youth_bond');
    }
  } else if (state.alive && state.age >= 22&&(state.sandboxRules?.instability!==0||state.sandboxRules?.challenge!=null)) {
    // Older start or legacy 4.9 save migrating into 5.0 gets an immediate active blockade crisis on their contested world
    const blockade = makeWorldCondition(
      contestedPlanetId,
      contestedPlanetName,
      'blockade',
      state.currentYear,
      3,
      opposing.id,
      opposing.name,
      `${opposing.name} picket cruisers sealed ${contestedPlanetName} during escalating border friction.`
    );
    blockade.eraId=state.eraId;
    lg.worldConditions[contestedPlanetId] = blockade;
    lg.worldHistory.unshift({
      year: state.currentYear,
      planetName: contestedPlanetName,
      kind: 'blockade',
      summary: blockade.summary,
      causedBy: blockade.causedBy,
    });
    const beat = createStageBeat('blockade_crisis', state, lg, catalog);
    if (beat) {
      lg.activeBeat = beat;
      lg.firedBeatIds.push('blockade_crisis');
    }
  }

  return lg;
}
