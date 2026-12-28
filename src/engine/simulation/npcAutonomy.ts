import { bondFor,identityFor,recordPersonInteraction } from '../people/personality';
import { isKinIneligibleForRomance,isLivingSpouseRelationship } from '../personal/relationships';
import { clampInteger as clamp } from '../limits';
import { extractDynastySurname, makeLogId } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import type {
  CharacterState,
  EventChoice,
  EventData,
  RelationshipRecord,
} from '../types';
import { ensureTycoonEmpireState } from './tycoonEmpire';

const SPOUSE_FIRST = [
  'Nadia', 'Cassian', 'Elara', 'Torin', 'Mira', 'Ronan', 'Veyra', 'Dax',
  'Talia', 'Kellan', 'Sabine', 'Corin', 'Nyra', 'Orin', 'Zara', 'Joren',
];
const GRANDCHILD_FIRST = [
  'Lyra', 'Theo', 'Sora', 'Milo', 'Kira', 'Arden', 'Eira', 'Finn',
  'Cora', 'Jett', 'Nora', 'Rowan', 'Maya', 'Luca', 'Tessa', 'Dex',
];
const NPC_CAREERS = [
  'Sector Trade Broker',
  'Corvette Wing Leader',
  'HoloNet Correspondent',
  'Guild Freight Captain',
  'Senate Policy Counsel',
  'Shipyard Lead Engineer',
  'Cantina Syndicate Fixer',
  'Outer Rim Clinic Director',
];

function pick<T>(arr: readonly T[], rng: RngFn): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

/**
 * Runs bounded autonomous NPC life progression once per galactic year:
 * - Adult children independently marry and welcome grandchildren (capped at 4 grandchildren)
 * - Living friends, siblings, and adult kids advance careers or start ventures
 */
export function tickNpcAutonomyYear(
  state: CharacterState,
  rng: RngFn
): CharacterState {
  if (!state.alive || state.prison || state.age < 18) return state;
  const rels = state.relationships ?? [];
  if (rels.length === 0) return state;

  const emp = ensureTycoonEmpireState(state);
  if (emp.lastNpcAutonomyYear === state.currentYear) return state;

  const surname = state.dynastyName || extractDynastySurname(state.name);
  const nextRels: RelationshipRecord[] = rels.map((r) => ({ ...r }));
  const newLogs: CharacterState['chronicle'] = [];
  let moraleDelta = 0;
  let beats = 0;

  // 1. Grandchild birth from a married adult child (cap 4 grandchildren)
  const existingGrandkids = nextRels.filter((r) => r.role === 'Grandchild').length;
  if (existingGrandkids < 4 && beats < 2) {
    const marriedChild = nextRels.find(
      (r) =>
        r.alive !== false && !r.detained && (r.speciesId!=='droid'&&r.species?.toLowerCase()!=='droid') &&
        r.isChild === true &&
        r.married === true &&
        (r.age ?? 0) >= 24 &&
        (r.age ?? 0) <= 45
    );
    if (marriedChild && rng() < 0.16) {
      const gName = `${pick(GRANDCHILD_FIRST, rng)} ${surname}`;
      if (!nextRels.some((r) => r.name.toLowerCase() === gName.toLowerCase())) {
        nextRels.push({
          id: `rel_grandchild_${state.currentYear}_${nextRels.length}`,
          name: gName,
          role: 'Grandchild',
          species: marriedChild.species || state.speciesName,
          affinity: 82,
          age: 0,
          alive: true,
          forceSensitive: Boolean(marriedChild.forceSensitive && rng() < 0.45),
          loreBio: `Born to ${marriedChild.name} in Generation ${(state.generation ?? 1) + 2}.`,
        });
        moraleDelta += 8;
        beats += 1;
        newLogs.push({
          id: makeLogId('npc_grandchild', state.currentYear, state.age, state.chronicle.length + newLogs.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'milestone',
          title: `Grandchild Born: ${gName}`,
          body: `${marriedChild.name} welcomed ${gName} into the ${surname} bloodline—expanding your multi-generation house!`,
        });
      }
    }
  }

  // 2. Unmarried adult child autonomously weds
  if (beats < 2) {
    const singleChild = nextRels.find(
      (r) =>
        r.alive !== false && !r.detained && (r.speciesId!=='droid'&&r.species?.toLowerCase()!=='droid') &&
        r.isChild === true &&
        !r.married &&
        (r.age ?? 0) >= 22 &&
        (r.age ?? 0) <= 42
    );
    if (singleChild && rng() < 0.18) {
      const partnerName = pick(SPOUSE_FIRST, rng);
      singleChild.married = true;
      singleChild.affinity = clamp(singleChild.affinity + 6, 0, 100);
      singleChild.loreBio = `${singleChild.loreBio ? `${singleChild.loreBio} · ` : ''}Married ${partnerName} in ${state.currentYear}.`;
      moraleDelta += 5;
      beats += 1;
      newLogs.push({
        id: makeLogId('npc_wedding', state.currentYear, state.age, state.chronicle.length + newLogs.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'life',
        title: `Family Wedding: ${singleChild.name}`,
        body: `${singleChild.name} married ${partnerName} in a joyous ceremony, forging a new branch of House ${surname}.`,
      });
    }
  }

  // 3. Autonomous NPC career promotion / venture launch
  if (beats < 2) {
    const adultContact = nextRels.find(
      (r) =>
        r.alive !== false && !r.detained && !r.autonomousLife &&
        (r.age ?? 0) >= 20 &&
        (r.role === 'Friend' || r.role === 'Sibling' || r.role === 'Partner' || r.role === 'Spouse' || r.isChild === true) &&
        !r.occupation
    );
    if (adultContact && rng() < 0.2) {
      const roleTitle = pick(NPC_CAREERS, rng);
      adultContact.occupation = roleTitle;
      // An NPC's job does not create a player referral fee out of thin air.
      beats += 1;
      newLogs.push({
        id: makeLogId('npc_career', state.currentYear, state.age, state.chronicle.length + newLogs.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'life',
        title: `${adultContact.name} Rises to ${roleTitle}`,
        body: `${adultContact.name} independently climbed into a new post as ${roleTitle}.`,
      });
    }
  }

  if (beats === 0) return state;

  return {
    ...state,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + moraleDelta, 0, 100),
    },
    relationships: nextRels,
    tycoonEmpire: {
      ...emp,
      lastNpcAutonomyYear: state.currentYear,
    },
    chronicle: [...newLogs, ...state.chronicle].slice(0, 140),
  };
}

function makeBetrayalChoice(
  id: string,
  label: string,
  text: string,
  opts: {
    credits_delta?: number;
    stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
    reputation_delta?: Record<string, number>;
    risk_hint?: string;
  } = {}
): EventChoice {
  return {
    id,
    label,
    risk_hint: opts.risk_hint,
    success_outcome: {
      text,
      credits_delta: opts.credits_delta ?? 0,
      stat_changes: opts.stat_changes ?? {},
      reputation_delta: opts.reputation_delta ?? {},
      death_chance: 0,
    },
  };
}

/**
 * Generates an interactive NPC Betrayal / Dynasty Intrigue event when a living contact is strained
 * or tempted by the player's growing fortune.
 */
export function evaluateNpcBetrayalEvent(
  state: CharacterState,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < 22) return null;
  const emp = ensureTycoonEmpireState(state);
  if (emp.lastBetrayalYear != null && state.currentYear - emp.lastBetrayalYear < 6) return null;

  const seen = new Set(state.triggeredUniqueEvents ?? []);
  const candidates = (state.relationships ?? []).filter(
    (r) =>
      r.alive !== false && !r.detained && !isKinIneligibleForRomance(r) && !isLivingSpouseRelationship(r) && r.role!=='Partner' &&
      r.role !== 'Rival' && !(r.sharedLife?.owner===state.id&&r.sharedLife.estranged) &&
      !seen.has(`betrayed:${r.id}`) &&
      (r.age ?? 0) >= 18 &&
      (r.affinity < 52 || bondFor(state,r).grievance>=35 || (state.credits >= 25000 && r.affinity < 72 && bondFor(state,r).trust<65)) &&
      !(bondFor(state,r).trust>=78&&identityFor(r).traits.loyalty>=60)
  );
  if (candidates.length === 0) return null;
  if (rng() > 0.14) return null;

  const suspect = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  const financial=!!state.businessEmpire?.companyName;
  const confidence=!!suspect.sharedLife?.trusted||bondFor(state,suspect).confidenceKnown;
  const encodedId = encodeURIComponent(suspect.id);

  return {
    id: `npc_betrayal__${encodedId}__${state.currentYear}`,
    title: `Betrayal in Your Circle: ${suspect.name}`,
    category: 'personal',
    min_age: 22,
    max_age: 150,
    force_sensitive_only: false,
    weight: 9,
    prompt: financial? `A colleague reports that ${suspect.name} shared private information about ${state.businessEmpire!.companyName} without your permission. The relationship was already strained.` : `${confidence?`You learn that ${suspect.name} repeated something you shared in confidence.`:`A mutual acquaintance tells you ${suspect.name} has been speaking harshly about you. You did not hear it firsthand.`} You have a difficult decision about how to go forward.`,
    choices: [
      makeBetrayalChoice(
        'betrayal_expose',
        'Confront them and end the association',
        `You make clear that their actions were unacceptable and end your association with ${suspect.name}.`,
        {
          credits_delta: 0,
          stat_changes: { intellect: 3, morale: 4 },
          reputation_delta: { [state.factionId]: 5 },
          risk_hint: 'Turns contact into Rival',
        }
      ),
      makeBetrayalChoice(
        'betrayal_confront_forgive',
        'Confront privately and attempt to rebuild trust',
        `You speak privately with ${suspect.name}. You leave the possibility of reconciliation open without forgetting what happened.`,
        {
          credits_delta: 0,
          stat_changes: { charisma: 4, morale: 6 },
          risk_hint: 'Bond +25; trust recovers gradually',
        }
      ),
      makeBetrayalChoice(
        'betrayal_turn_double',
        'Document the breach and set firm boundaries',
        `You preserve a record of what happened and limit the information you share with ${suspect.name} going forward.`,
        {
          credits_delta: 0,
          stat_changes: { intellect: 4, charisma: 2, morale: 8 },
          risk_hint: 'Distance and lasting memory',
        }
      ),
    ],
  };
}

const availableBetrayalTarget=(r:RelationshipRecord)=>r.alive!==false&&!r.detained&&!isKinIneligibleForRomance(r)&&!isLivingSpouseRelationship(r)&&r.role!=='Partner'&&(r.age??0)>=18;
export function applyNpcBetrayalPostChoice(
  state: CharacterState,
  eventId: string,
  choiceId: string
): CharacterState {
  if (!eventId.startsWith('npc_betrayal__') && !eventId.startsWith('tycoon_proxy_raid_')) {
    return state;
  }
  const emp = ensureTycoonEmpireState(state);
  let nextState: CharacterState = {
    ...state,
    tycoonEmpire: {
      ...emp,
      lastBetrayalYear: state.currentYear,
      houseClout: emp.houseClout + (choiceId === 'tycoon_raid_senate' || choiceId === 'betrayal_turn_double' ? 4 : 1),
    },
  };

  if (eventId.startsWith('npc_betrayal__')) {
    const target=state.relationships.find(r=>eventId==='npc_betrayal__'+encodeURIComponent(r.id)+'__'+state.currentYear);
    if(!target||!availableBetrayalTarget(target))return state;
    const targetId=target.id;
    nextState = {
      ...nextState,
      triggeredUniqueEvents: Array.from(
        new Set([...(nextState.triggeredUniqueEvents ?? []), `betrayed:${targetId}`])
      ),
    };
    if (choiceId === 'betrayal_expose') {
      nextState = {
        ...nextState,
        relationships: nextState.relationships.map((r) =>
          r.id === targetId ? recordPersonInteraction(state,{ ...r, role: 'Rival', affinity: 10 },'betray','A breach of trust ended the association.') : r
        ),
      };
    } else if (choiceId === 'betrayal_confront_forgive') {
      nextState = {
        ...nextState,
        relationships: nextState.relationships.map((r) =>
          r.id === targetId ? recordPersonInteraction(state,recordPersonInteraction(state,{ ...r, affinity: clamp(r.affinity + 25, 0, 100) },'betray','A serious breach of trust.'),'forgive','You attempted to reconcile without erasing the harm.') : r
        ),
      };
    } else if (choiceId === 'betrayal_turn_double') {
      nextState = {
        ...nextState,
        relationships: nextState.relationships.map((r) =>
          r.id === targetId ? recordPersonInteraction(state,{ ...r, affinity: clamp(r.affinity - 15, 0, 100) },'breach','You set a boundary after a breach of trust.') : r
        ),
      };
    }
  }

  return nextState;
}
