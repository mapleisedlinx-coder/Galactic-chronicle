import { interwovenRoute } from './people/interwovenModel';
import { identityFor } from './people/personality';
import { historyFor } from './sharedLife';
import { lifeDecisionBusy } from './lifeAvailability';
import { clampInteger } from './limits';
import { makeUniqueChronicleId } from './chronicleIds';
import { getFactionById, getJobById } from './catalogIndex';
import { GAME_CATALOG } from './catalog';
import type {
  CharacterState,
  GameCatalog,
  NpcMemoryEntry,
  NpcMemoryKind,
  RelationshipRecord,
} from './types';

export type DramaArchetypeId =
  | 'family_hearth'
  | 'romantic_crossroads'
  | 'rival_confrontation'
  | 'mentor_counsel'
  | 'workplace_pact'
  | 'old_friend_confession';

export interface DramaChoiceEffect {
  bondDelta: number;
  moraleDelta: number;
  creditsDelta?: number;
  standingDelta?: number;
  intellectDelta?: number;
  charismaDelta?: number;
  combatDelta?: number;
  memoryKind: NpcMemoryKind;
  memorySummary: string;
}

export interface DramaDialogueChoice {
  id: string;
  label: string;
  toneLabel: string;
  preview: string;
  replyFromContact: string;
  effect: DramaChoiceEffect;
}

export interface DramaBeat {
  step: 1 | 2;
  speakerLine: string;
  stageDirection: string;
  choices: DramaDialogueChoice[];
}

export interface CharacterDramaScene {
  id: string;
  ownerId: string;
  routeKey: string;
  contactId: string;
  contactName: string;
  contactRole: string;
  archetype: DramaArchetypeId;
  title: string;
  setting: string;
  eyebrow: string;
  rememberedHistory: string | null;
  beat1: DramaBeat;
  beat2ByFirstChoice: Record<string, DramaBeat>;
}

export interface CharacterDramaResolution {
  nextState: CharacterState;
  headline: string;
  outcomeSummary: string;
  bondDelta: number;
  moraleDelta: number;
  creditsDelta: number;
  standingDelta: number;
  newBond: number;
  memoryLogged: string;
}

function isLivingContact(rel: RelationshipRecord): boolean {
  return rel.alive !== false && !rel.detained && Boolean(rel.id) && Boolean(rel.name);
}

export function hasHadDramaSceneThisYear(state: CharacterState, contactId: string): boolean {
  return state.dramaSceneYears?.[contactId] === state.currentYear;
}

export function classifyDramaArchetype(rel: RelationshipRecord): DramaArchetypeId {
  const role = (rel.role ?? '').toLowerCase();
  if (rel.affinity < 35 || /rival|nemesis|enemy|adversary/.test(role)) {
    return 'rival_confrontation';
  }
  if (/spouse|partner|fiance|lover|romance/.test(role)) {
    return 'romantic_crossroads';
  }
  if (rel.isChild || /parent|mother|father|sibling|brother|sister|child|son|daughter|heir|family/.test(role)) {
    return 'family_hearth';
  }
  if (/mentor|master|teacher|commander|captain|director|instructor/.test(role)) {
    return 'mentor_counsel';
  }
  if (/colleague|coworker|officer|crew|partner|broker|guild|senator|clerk|supervisor/.test(role)) {
    return 'workplace_pact';
  }
  return 'old_friend_confession';
}

export function getAvailableDramaContacts(state: CharacterState): RelationshipRecord[] {
  if (lifeDecisionBusy(state) || state.age < 8) return [];
  const living = (state.relationships ?? []).filter(rel => isLivingContact(rel) && !historyFor(state,rel).estranged && state.relationships.filter(r=>r.id===rel.id).length===1 && state.relationships.filter(r=>identityFor(r).key===identityFor(rel).key).length===1 && (!rel.currentPlanetId || rel.currentPlanetId === state.currentPlanetId));
  return living
    .filter((rel) => !hasHadDramaSceneThisYear(state, rel.id))
    .sort((a, b) => {
      // Prioritize rivals with live tension, spouses, close bonds, or contacts in the memory ledger.
      const memIds = new Set((state.npcMemoryLedger ?? []).filter(m=>m.contactId&&m.owner===state.id&&m.route===interwovenRoute(state)).map(m=>m.contactId));
      const score = (r: RelationshipRecord) => {
        let s = 0;
        if (memIds.has(r.id)) s += 28;
        if (r.affinity < 35) s += 42;
        if (/spouse|partner/i.test(r.role ?? '')) s += 22;
        if (r.isChild) s += 16;
        s += Math.min(20, Math.round(r.affinity / 5));
        return s;
      };
      return score(b) - score(a);
    });
}

export function getFeaturedDramaContact(state: CharacterState): RelationshipRecord | null {
  return getAvailableDramaContacts(state)[0] ?? null;
}

function findRememberedHistory(state: CharacterState, rel: RelationshipRecord): string | null {
  const ledger = state.npcMemoryLedger ?? [];
  const match = [...ledger]
    .sort((a,b)=>b.originYear-a.originYear)
    .find((entry) => entry.contactId===rel.id&&entry.identityKey===identityFor(rel).key&&entry.owner===state.id&&entry.route===interwovenRoute(state));
  if (match) {
    return `Remembered (${match.kind}, age ${match.originAge}): ${match.summary}`;
  }
  const ambiguous=ledger.find(e=>!e.contactId&&e.npcName?.toLowerCase()===rel.name.toLowerCase());
  if(ambiguous&&state.relationships.filter(r=>r.name.toLowerCase()===rel.name.toLowerCase()).length===1)
    return 'Unverified older record (identity unknown): '+ambiguous.summary;
  if (rel.affinity >= 80) {
    return `Longstanding bond (${rel.affinity}/100) forged across years on ${state.homeworld}.`;
  }
  if (rel.affinity <= 30) {
    return `Unresolved friction (${rel.affinity}/100 bond) still hangs over every meeting.`;
  }
  return null;
}

function describeSetting(state: CharacterState, archetype: DramaArchetypeId): string {
  const world = state.homeworld || 'Coruscant';
  switch (archetype) {
    case 'family_hearth':
      return `Family table overlooking ${world}'s dusk skyline`;
    case 'romantic_crossroads':
      return `Quiet balcony terrace above ${world}'s starport lamps`;
    case 'rival_confrontation':
      return `Empty docking promenade on ${world} after shift change`;
    case 'mentor_counsel':
      return `Dimly lit study alcove on ${world}`;
    case 'workplace_pact':
      return `Private back booth near ${world}'s commercial concourse`;
    case 'old_friend_confession':
    default:
      return `Corner table at a late-hour ${world} cantina`;
  }
}

export function buildCharacterDramaScene(
  state: CharacterState,
  catalog: GameCatalog,
  contactId: string
): CharacterDramaScene | null {
  const rel = getAvailableDramaContacts(state).find((r) => r.id === contactId);
  if (!rel) return null;

  const archetype = classifyDramaArchetype(rel);
  if(archetype==='romantic_crossroads'&&(state.age<18||rel.isChild||rel.age!==undefined&&rel.age<18))return null;
  const routeKey = JSON.stringify([interwovenRoute(state),identityFor(rel).key,state.currentYear,state.age,state.currentPlanetId,state.homeworld,state.factionId,state.currentJobId,rel.currentPlanetId,rel.affinity,rel.role]);
  const world = state.homeworld || 'Coruscant';
  const factionName = getFactionById(catalog, state.factionId)?.name ?? 'local sector authorities';
  const jobTitle = getJobById(catalog, state.currentJobId)?.title ?? (state.age < 18 ? 'student' : 'citizen');
  const rememberedHistory = findRememberedHistory(state, rel);
  const setting = describeSetting(state, archetype);
  const playerFirst = state.name.split(' ')[0] || state.name;

  if (archetype === 'rival_confrontation') {
    return {
      id: `drama_${state.currentYear}_${rel.id}`,
      ownerId: state.id, routeKey,
      contactId: rel.id,
      contactName: rel.name,
      contactRole: rel.role,
      archetype,
      title: 'Cold Truce or Open Break',
      setting,
      eyebrow: `Confrontation · ${world}`,
      rememberedHistory,
      beat1: {
        step: 1,
        speakerLine: `"You knew I would cross your path sooner or later, ${playerFirst}. Everyone on ${world} talks about a ${jobTitle} climbing fast — they leave out who got pushed aside."`,
        stageDirection: `${rel.name} stops two paces away, resting one hand near their datapad while watching your posture.`,
        choices: [
          {
            id: 'acknowledge',
            label: 'Own the friction plainly without flinching',
            toneLabel: 'Direct',
            preview: '+Bond · +Charisma · Opens a real truce',
            replyFromContact: `"At least you don't hide behind polite speeches. That's rarer than beskar around here."`,
            effect: {
              bondDelta: 10,
              moraleDelta: 4,
              charismaDelta: 2,
              memoryKind: 'alliance',
              memorySummary: `Faced ${rel.name} head-on on ${world} and earned grudging respect.`,
            },
          },
          {
            id: 'counter',
            label: 'Call out their own moves in front of witnesses',
            toneLabel: 'Sharp',
            preview: '−Bond · +Standing · +Combat edge',
            replyFromContact: `"So that's how you want to play it. Fine — let's see whose leverage holds up when ${factionName} audits the quarter."`,
            effect: {
              bondDelta: -8,
              moraleDelta: 5,
              standingDelta: 4,
              combatDelta: 2,
              memoryKind: 'rivalry',
              memorySummary: `Publicly checked ${rel.name}'s challenge on ${world}, hardening the rivalry.`,
            },
          },
          {
            id: 'bargain',
            label: 'Propose splitting the disputed turf cleanly',
            toneLabel: 'Pragmatic',
            preview: '+Bond · +Credits · Calculated settlement',
            replyFromContact: `"Numbers instead of pride. Sit down, ${playerFirst} — maybe we both walk out richer."`,
            effect: {
              bondDelta: 6,
              moraleDelta: 3,
              creditsDelta: 650,
              memoryKind: 'favor',
              memorySummary: `Brokered a pragmatic division of interests with ${rel.name}.`,
            },
          },
        ],
      },
      beat2ByFirstChoice: {
        acknowledge: {
          step: 2,
          speakerLine: `"If we bury this tonight, ${playerFirst}, I'm not doing favors for free — I want a clean signal that you won't undercut my circle next season."`,
          stageDirection: `${rel.name}'s shoulders drop an inch; the tension shifts from ambush to negotiation.`,
          choices: [
            {
              id: 'seal_truce',
              label: 'Offer a firm handshake and share a port lead',
              toneLabel: 'Reconcile',
              preview: '+12 Bond · +6 Morale · Lasting truce',
              replyFromContact: `"Done. You keep your word, and you won't have to watch your flank on ${world}."`,
              effect: {
                bondDelta: 12,
                moraleDelta: 6,
                standingDelta: 3,
                memoryKind: 'alliance',
                memorySummary: `Sealed a durable truce with ${rel.name} on ${world}.`,
              },
            },
            {
              id: 'cool_distance',
              label: 'Keep strict professional distance — no promises',
              toneLabel: 'Guarded',
              preview: '+4 Bond · +3 Intellect · Clean boundaries',
              replyFromContact: `"Fair enough. Stay on your lane and I'll stay on mine."`,
              effect: {
                bondDelta: 4,
                moraleDelta: 3,
                intellectDelta: 2,
                memoryKind: 'spared',
                memorySummary: `Set cool, professional boundaries with ${rel.name}.`,
              },
            },
          ],
        },
        counter: {
          step: 2,
          speakerLine: `"Everyone heard you, ${playerFirst}. Walk away now and we call it even — press further and we settle this for real across the sector."`,
          stageDirection: `Passersby pretend to check arrival boards while listening to every word.`,
          choices: [
            {
              id: 'hold_ground',
              label: 'Hold your ground and let the room judge',
              toneLabel: 'Defiant',
              preview: '+6 Standing · +5 Morale · −6 Bond',
              replyFromContact: `"Remember this night when the tide shifts. I will."`,
              effect: {
                bondDelta: -6,
                moraleDelta: 5,
                standingDelta: 6,
                memoryKind: 'rivalry',
                memorySummary: `Refused to back down from ${rel.name} before witnesses on ${world}.`,
              },
            },
            {
              id: 'step_back',
              label: 'Lower your voice and leave them an exit',
              toneLabel: 'Measured',
              preview: '+8 Bond · +4 Morale · De-escalated',
              replyFromContact: `"Smart. Neither of us needs ${factionName} security writing our names down."`,
              effect: {
                bondDelta: 8,
                moraleDelta: 4,
                memoryKind: 'spared',
                memorySummary: `Gave ${rel.name} a dignified exit instead of escalating.`,
              },
            },
          ],
        },
        bargain: {
          step: 2,
          speakerLine: `"Your numbers check out, ${playerFirst}. Put your signature on the quiet manifest and we turn a feud into steady margin."`,
          stageDirection: `${rel.name} slides an encrypted slate across the table.`,
          choices: [
            {
              id: 'sign_slate',
              label: 'Co-sign the trade accord in full',
              toneLabel: 'Alliance',
              preview: '+10 Bond · +900 cr · Shared profit',
              replyFromContact: `"To profitable peace. Better than dodging blaster fire."`,
              effect: {
                bondDelta: 10,
                moraleDelta: 5,
                creditsDelta: 900,
                memoryKind: 'alliance',
                memorySummary: `Turned a bitter dispute with ${rel.name} into a profitable accord.`,
              },
            },
            {
              id: 'audit_first',
              label: 'Add a strict verification clause before signing',
              toneLabel: 'Cautious',
              preview: '+5 Bond · +400 cr · +2 Intellect',
              replyFromContact: `"Careful as ever. Fine — audit every crate, you'll find it clean."`,
              effect: {
                bondDelta: 5,
                moraleDelta: 4,
                creditsDelta: 400,
                intellectDelta: 2,
                memoryKind: 'favor',
                memorySummary: `Secured an audited settlement with ${rel.name}.`,
              },
            },
          ],
        },
      },
    };
  }

  if (archetype === 'romantic_crossroads') {
    return {
      id: `drama_${state.currentYear}_${rel.id}`,
      ownerId: state.id, routeKey,
      contactId: rel.id,
      contactName: rel.name,
      contactRole: rel.role,
      archetype,
      title: 'Between Duty and Home',
      setting,
      eyebrow: `Private Evening · ${world}`,
      rememberedHistory,
      beat1: {
        step: 1,
        speakerLine: `"Look at the landing lights, ${playerFirst}. Every year the galaxy gets louder — sometimes I wonder if our life together gets whatever hours are left over."`,
        stageDirection: `${rel.name} leans against the railing, speaking softly so the wind carries the rest.`,
        choices: [
          {
            id: 'listen_close',
            label: 'Silence your comlink and stay fully present',
            toneLabel: 'Devoted',
            preview: '+12 Bond · +7 Morale · Deep trust',
            replyFromContact: `"That's all I needed to see. You actually put the galaxy on hold for one night."`,
            effect: {
              bondDelta: 12,
              moraleDelta: 7,
              memoryKind: 'alliance',
              memorySummary: `Set aside galactic duties for an honest evening with ${rel.name}.`,
            },
          },
          {
            id: 'plan_future',
            label: 'Promise a concrete milestone you will build together',
            toneLabel: 'Steadfast',
            preview: '+8 Bond · +5 Morale · +2 Charisma',
            replyFromContact: `"Then let's hold each other to it — not 'someday', this decade."`,
            effect: {
              bondDelta: 8,
              moraleDelta: 5,
              charismaDelta: 2,
              memoryKind: 'favor',
              memorySummary: `Made a shared multi-year promise with ${rel.name} on ${world}.`,
            },
          },
          {
            id: 'admit_pressure',
            label: 'Be candid about how heavy your work has felt',
            toneLabel: 'Honest',
            preview: '+9 Bond · +6 Morale · Shared weight',
            replyFromContact: `"Thank you for telling me the truth instead of carrying it behind a closed door."`,
            effect: {
              bondDelta: 9,
              moraleDelta: 6,
              memoryKind: 'alliance',
              memorySummary: `Opened up honestly to ${rel.name} about the weight of the year.`,
            },
          },
        ],
      },
      beat2ByFirstChoice: {
        listen_close: {
          step: 2,
          speakerLine: `"While the comlink is off — if we could claim one small tradition every year on ${world}, what would you choose?"`,
          stageDirection: `${rel.name} smiles for the first time all evening, waiting for your answer.`,
          choices: [
            {
              id: 'quiet_voyage',
              label: 'A quiet night away from the traffic lanes every cycle',
              toneLabel: 'Warm',
              preview: '+10 Bond · +8 Morale',
              replyFromContact: `"Booked in memory. No briefings, no manifests — just us."`,
              effect: {
                bondDelta: 10,
                moraleDelta: 8,
                memoryKind: 'alliance',
                memorySummary: `Started an annual quiet tradition with ${rel.name}.`,
              },
            },
            {
              id: 'shared_venture',
              label: 'Building something lasting our family can inherit',
              toneLabel: 'Legacy',
              preview: '+7 Bond · +4 Standing · +5 Morale',
              replyFromContact: `"Side by side, then. Let the sector remember our name for the right reasons."`,
              effect: {
                bondDelta: 7,
                moraleDelta: 5,
                standingDelta: 4,
                memoryKind: 'alliance',
                memorySummary: `Aligned family ambitions with ${rel.name} on ${world}.`,
              },
            },
          ],
        },
        plan_future: {
          step: 2,
          speakerLine: `"And when ${factionName} or the market tries to pull us in opposite directions?"`,
          stageDirection: `${rel.name} meets your eyes steadily.`,
          choices: [
            {
              id: 'consult_first',
              label: 'Vow to make every major move as equals',
              toneLabel: 'Partnership',
              preview: '+10 Bond · +6 Morale',
              replyFromContact: `"Equals. That makes every risk worth taking."`,
              effect: {
                bondDelta: 10,
                moraleDelta: 6,
                memoryKind: 'alliance',
                memorySummary: `Pledged equal partnership with ${rel.name} through turbulent years.`,
              },
            },
            {
              id: 'protect_savings',
              label: 'Set aside an untouchable household reserve tonight',
              toneLabel: 'Practical',
              preview: '+6 Bond · +450 cr · +4 Morale',
              replyFromContact: `"Sensible and reassuring. You really do think two moves ahead."`,
              effect: {
                bondDelta: 6,
                moraleDelta: 4,
                creditsDelta: 450,
                memoryKind: 'favor',
                memorySummary: `Secured a dedicated household reserve with ${rel.name}.`,
              },
            },
          ],
        },
        admit_pressure: {
          step: 2,
          speakerLine: `"Let me take part of the load this season, ${playerFirst}. You don't have to play hero in our own home."`,
          stageDirection: `${rel.name} reaches across and squeezes your wrist.`,
          choices: [
            {
              id: 'accept_help',
              label: 'Accept their support and breathe easier',
              toneLabel: 'Open',
              preview: '+11 Bond · +9 Morale',
              replyFromContact: `"Good. Tomorrow we handle it together."`,
              effect: {
                bondDelta: 11,
                moraleDelta: 9,
                memoryKind: 'alliance',
                memorySummary: `Accepted ${rel.name}'s steady backing during a taxing year.`,
              },
            },
            {
              id: 'ask_advice',
              label: 'Walk them through your toughest decision this year',
              toneLabel: 'Collaborative',
              preview: '+8 Bond · +2 Intellect · +5 Morale',
              replyFromContact: `"When you lay it out like that, the clean move is obvious."`,
              effect: {
                bondDelta: 8,
                moraleDelta: 5,
                intellectDelta: 2,
                memoryKind: 'favor',
                memorySummary: `Worked through a pivotal year's dilemma together with ${rel.name}.`,
              },
            },
          ],
        },
      },
    };
  }

  if (archetype === 'family_hearth') {
    return {
      id: `drama_${state.currentYear}_${rel.id}`,
      ownerId: state.id, routeKey,
      contactId: rel.id,
      contactName: rel.name,
      contactRole: rel.role,
      archetype,
      title: 'What the House Remembers',
      setting,
      eyebrow: `Family Table · ${world}`,
      rememberedHistory,
      beat1: {
        step: 1,
        speakerLine: `"Sit down before the caf goes cold, ${playerFirst}. Folks around ${world} keep asking what our family actually stands for these days — I wanted to hear your answer."`,
        stageDirection: `${rel.name} slides a warm mug across the table, studying your face with unmistakable care.`,
        choices: [
          {
            id: 'honor_roots',
            label: 'Say our word and neighbors matter more than rank',
            toneLabel: 'Grounded',
            preview: '+10 Bond · +4 Standing · +6 Morale',
            replyFromContact: `"That sounds like our house at its best. Don't lose that voice when the stakes grow."`,
            effect: {
              bondDelta: 10,
              moraleDelta: 6,
              standingDelta: 4,
              memoryKind: 'alliance',
              memorySummary: `Affirmed the family's core values with ${rel.name}.`,
            },
          },
          {
            id: 'ambition_climb',
            label: 'Say we climb high enough so nobody can push us around',
            toneLabel: 'Ambitious',
            preview: '+6 Bond · +2 Charisma · +500 cr tip',
            replyFromContact: `"Fierce as ever. Just remember who helped hold the ladder steady."`,
            effect: {
              bondDelta: 6,
              moraleDelta: 5,
              charismaDelta: 2,
              creditsDelta: 500,
              memoryKind: 'favor',
              memorySummary: `Shared bold household ambitions with ${rel.name}.`,
            },
          },
          {
            id: 'ask_their_story',
            label: 'Ask what they wish they had done differently at your age',
            toneLabel: 'Reflective',
            preview: '+11 Bond · +2 Intellect · +5 Morale',
            replyFromContact: `"Nobody ever asks me that. Listen closely — it'll save you three years of hard lessons."`,
            effect: {
              bondDelta: 11,
              moraleDelta: 5,
              intellectDelta: 2,
              memoryKind: 'favor',
              memorySummary: `Listened to ${rel.name}'s candid reflection over caf on ${world}.`,
            },
          },
        ],
      },
      beat2ByFirstChoice: {
        honor_roots: {
          step: 2,
          speakerLine: `"Good. Before you head back out — keep this old family note in mind when someone asks for a favor you can't easily refuse."`,
          stageDirection: `${rel.name} taps the table twice, sealing the conversation in quiet pride.`,
          choices: [
            {
              id: 'promise_visit',
              label: 'Promise to check in before major turning points',
              toneLabel: 'Loyal',
              preview: '+9 Bond · +6 Morale',
              replyFromContact: `"Door's always unlocked for you, ${playerFirst}."`,
              effect: {
                bondDelta: 9,
                moraleDelta: 6,
                memoryKind: 'alliance',
                memorySummary: `Strengthened family trust with ${rel.name} on ${world}.`,
              },
            },
            {
              id: 'share_credit',
              label: 'Leave a quiet household stipend on the counter',
              toneLabel: 'Generous',
              preview: '+11 Bond · +5 Standing · +4 Morale',
              replyFromContact: `"You didn't have to — and I won't forget you did."`,
              effect: {
                bondDelta: 11,
                moraleDelta: 4,
                standingDelta: 5,
                memoryKind: 'favor',
                memorySummary: `Supported ${rel.name} quietly without asking for credit.`,
              },
            },
          ],
        },
        ambition_climb: {
          step: 2,
          speakerLine: `"Then take a contact name I kept in reserve. Use it cleanly and it'll open a door on ${world}."`,
          stageDirection: `${rel.name} transmits an encrypted holo-card directly to your datapad.`,
          choices: [
            {
              id: 'take_contact',
              label: 'Accept the introduction with gratitude',
              toneLabel: 'Grateful',
              preview: '+8 Bond · +4 Standing · +400 cr',
              replyFromContact: `"Make it count. Show them what this family can build."`,
              effect: {
                bondDelta: 8,
                moraleDelta: 5,
                standingDelta: 4,
                creditsDelta: 400,
                memoryKind: 'favor',
                memorySummary: `Received a valuable local introduction from ${rel.name}.`,
              },
            },
            {
              id: 'earn_own_way',
              label: 'Decline the shortcut — promise to earn it yourself',
              toneLabel: 'Self-Made',
              preview: '+7 Bond · +3 Morale · +2 Combat',
              replyFromContact: `"Stubborn — and I respect it."`,
              effect: {
                bondDelta: 7,
                moraleDelta: 6,
                combatDelta: 2,
                memoryKind: 'alliance',
                memorySummary: `Chose to earn your own standing while keeping ${rel.name}'s respect.`,
              },
            },
          ],
        },
        ask_their_story: {
          step: 2,
          speakerLine: `"Never trade a real ally for a quick profit, ${playerFirst}. Credits come back around; trust almost never does."`,
          stageDirection: `${rel.name} watches the skyline soften into night.`,
          choices: [
            {
              id: 'take_to_heart',
              label: 'Carry that counsel into your next big choice',
              toneLabel: 'Wise',
              preview: '+10 Bond · +2 Intellect · +6 Morale',
              replyFromContact: `"You're already sharper than I was at your age."`,
              effect: {
                bondDelta: 10,
                moraleDelta: 6,
                intellectDelta: 2,
                memoryKind: 'alliance',
                memorySummary: `Took ${rel.name}'s hard-won counsel to heart.`,
              },
            },
            {
              id: 'toast_memory',
              label: 'Raise your cup to the family stories still unwritten',
              toneLabel: 'Warm',
              preview: '+9 Bond · +8 Morale',
              replyFromContact: `"To the years ahead — may they be worth telling."`,
              effect: {
                bondDelta: 9,
                moraleDelta: 8,
                memoryKind: 'alliance',
                memorySummary: `Shared a warm evening toast with ${rel.name}.`,
              },
            },
          ],
        },
      },
    };
  }

  // Shared rich template for mentor_counsel, workplace_pact, and old_friend_confession
  const roleCopy =
    archetype === 'mentor_counsel'
      ? {
          title: 'A Quiet Test of Judgment',
          eyebrow: `Counsel · ${world}`,
          opening: `"I have watched your work as a ${jobTitle}, ${playerFirst}. You have talent — what decides the next five years is how you handle a messy choice nobody applauds."`,
          stage: `${rel.name} sets two unlabelled data cylinders on the desk between you.`,
        }
      : archetype === 'workplace_pact'
        ? {
            title: 'Off the Official Ledger',
            eyebrow: `Private Pact · ${world}`,
            opening: `"Word around ${factionName} shifts faster than hyperspace traffic, ${playerFirst}. Before the next review hits, I wanted to know if we're backing each other."`,
            stage: `${rel.name} checks that the booth privacy field is humming before leaning in.`,
          }
        : {
            title: 'An Old Friend Calls in Late',
            eyebrow: `Late-Hour Catch-Up · ${world}`,
            opening: `"It's been a loud year on ${world}, ${playerFirst}. You're the one person I can talk to without watching every syllable — can I be blunt with you?"`,
            stage: `${rel.name} turns down the cantina holo-ticker and waits for your nod.`,
          };

  return {
    id: `drama_${state.currentYear}_${rel.id}`,
      ownerId: state.id, routeKey,
    contactId: rel.id,
    contactName: rel.name,
    contactRole: rel.role,
    archetype,
    title: roleCopy.title,
    setting,
    eyebrow: roleCopy.eyebrow,
    rememberedHistory,
    beat1: {
      step: 1,
      speakerLine: roleCopy.opening,
      stageDirection: roleCopy.stage,
      choices: [
        {
          id: 'back_them',
          label: 'Give them your full backing without hedging',
          toneLabel: 'Loyal',
          preview: '+11 Bond · +5 Morale · Strong ally',
          replyFromContact: `"I knew I came to the right person. You don't flinch when it matters."`,
          effect: {
            bondDelta: 11,
            moraleDelta: 5,
            memoryKind: 'alliance',
            memorySummary: `Gave ${rel.name} unhesitating backing during a private meeting on ${world}.`,
          },
        },
        {
          id: 'probe_details',
          label: 'Ask the sharp questions first before committing',
          toneLabel: 'Sharp',
          preview: '+6 Bond · +2 Intellect · +3 Standing',
          replyFromContact: `"Good instinct. Here's the part nobody put in the public briefing..."`,
          effect: {
            bondDelta: 6,
            moraleDelta: 4,
            intellectDelta: 2,
            standingDelta: 3,
            memoryKind: 'favor',
            memorySummary: `Pressed ${rel.name} for the full picture before committing.`,
          },
        },
        {
          id: 'trade_leverage',
          label: 'Turn the conversation into a mutual opportunity',
          toneLabel: 'Savvy',
          preview: '+7 Bond · +650 cr · +2 Charisma',
          replyFromContact: `"Always thinking two jumps ahead, ${playerFirst}. I like those terms."`,
          effect: {
            bondDelta: 7,
            moraleDelta: 4,
            creditsDelta: 650,
            charismaDelta: 2,
            memoryKind: 'favor',
            memorySummary: `Structured a mutually profitable arrangement with ${rel.name}.`,
          },
        },
      ],
    },
    beat2ByFirstChoice: {
      back_them: {
        step: 2,
        speakerLine: `"You just bought yourself a real debt of loyalty, ${playerFirst}. How do you want to seal tonight?"`,
        stageDirection: `${rel.name} extends a hand across the table with quiet gratitude.`,
        choices: [
          {
            id: 'keep_favor',
            label: 'Bank the trust for when trouble hits the sector',
            toneLabel: 'Steadfast',
            preview: '+10 Bond · +4 Standing · +6 Morale',
            replyFromContact: `"Call my channel anytime. No questions asked."`,
            effect: {
              bondDelta: 10,
              moraleDelta: 6,
              standingDelta: 4,
              memoryKind: 'alliance',
              memorySummary: `Forged a standing pact of mutual aid with ${rel.name}.`,
            },
          },
          {
            id: 'share_intel',
            label: 'Swap sector rumors before parting ways',
            toneLabel: 'Informed',
            preview: '+6 Bond · +2 Intellect · +400 cr',
            replyFromContact: `"Keep that lead quiet until next cycle — it'll pay off."`,
            effect: {
              bondDelta: 6,
              moraleDelta: 4,
              intellectDelta: 2,
              creditsDelta: 400,
              memoryKind: 'favor',
              memorySummary: `Exchanged guarded sector leads with ${rel.name}.`,
            },
          },
        ],
      },
      probe_details: {
        step: 2,
        speakerLine: `"Now that you know the whole board, ${playerFirst} — are we moving together or staying independent?"`,
        stageDirection: `${rel.name} waits calmly, clearly respecting your caution.`,
        choices: [
          {
            id: 'commit_smart',
            label: 'Commit on clear, verifiable terms',
            toneLabel: 'Measured',
            preview: '+9 Bond · +2 Intellect · +5 Morale',
            replyFromContact: `"Clean terms, zero illusions. That's how partnerships survive."`,
            effect: {
              bondDelta: 9,
              moraleDelta: 5,
              intellectDelta: 2,
              memoryKind: 'alliance',
              memorySummary: `Entered a clear-eyed alliance with ${rel.name}.`,
            },
          },
          {
            id: 'stay_solo',
            label: 'Keep your hands free and wish them luck',
            toneLabel: 'Independent',
            preview: '+4 Bond · +4 Standing · +4 Morale',
            replyFromContact: `"No hard feelings. At least I know where you stand."`,
            effect: {
              bondDelta: 4,
              moraleDelta: 4,
              standingDelta: 4,
              memoryKind: 'spared',
              memorySummary: `Kept independent footing while parting amicably with ${rel.name}.`,
            },
          },
        ],
      },
      trade_leverage: {
        step: 2,
        speakerLine: `"I can route one clean side-commission your way tonight if we shake on it now."`,
        stageDirection: `${rel.name} holds the confirmation key poised over the slate.`,
        choices: [
          {
            id: 'close_deal',
            label: 'Close the deal and split the upside evenly',
            toneLabel: 'Deal',
            preview: '+8 Bond · +750 cr · +5 Morale',
            replyFromContact: `"Done. Pleasure doing real business on ${world}."`,
            effect: {
              bondDelta: 8,
              moraleDelta: 5,
              creditsDelta: 750,
              memoryKind: 'favor',
              memorySummary: `Closed a clean side-commission with ${rel.name}.`,
            },
          },
          {
            id: 'take_reputation',
            label: 'Let them keep the bonus — ask for public backing instead',
            toneLabel: 'Influence',
            preview: '+10 Bond · +6 Standing · +2 Charisma',
            replyFromContact: `"You play the long game. Everyone in the district will hear your name."`,
            effect: {
              bondDelta: 10,
              moraleDelta: 5,
              standingDelta: 6,
              charismaDelta: 2,
              memoryKind: 'alliance',
              memorySummary: `Traded short-term pay for ${rel.name}'s public backing on ${world}.`,
            },
          },
        ],
      },
    },
  };
}

export function getDramaBeat2(scene: CharacterDramaScene, beat1ChoiceId: string): DramaBeat {
  const beat = Object.hasOwn(scene.beat2ByFirstChoice, beat1ChoiceId) ? scene.beat2ByFirstChoice[beat1ChoiceId] : undefined;
  if (!beat) throw new Error('Invalid first dialogue choice.');
  return beat;
}

export function resolveCharacterDramaScene(
  state: CharacterState,
  scene: CharacterDramaScene,
  beat1ChoiceId: string,
  beat2ChoiceId: string,
  catalog: GameCatalog = GAME_CATALOG
): CharacterDramaResolution | null {
  // Only resolve current, lawful, unclaimed scenes. Never trust submitted effect objects.
  const canonical = buildCharacterDramaScene(state, catalog, scene.contactId);
  if (!canonical || canonical.ownerId !== scene.ownerId || canonical.id !== scene.id
    || canonical.routeKey !== scene.routeKey || JSON.stringify(canonical) !== JSON.stringify(scene)) return null;
  scene = canonical;
  const c1 = scene.beat1.choices.find(c => c.id === beat1ChoiceId);
  if (!c1) return null;
  const c2 = getDramaBeat2(scene, c1.id).choices.find(c => c.id === beat2ChoiceId);
  if (!c2) return null;

  const bondDelta = c1.effect.bondDelta + c2.effect.bondDelta;
  const moraleDelta = c1.effect.moraleDelta + c2.effect.moraleDelta;
  const creditsDelta = (c1.effect.creditsDelta ?? 0) + (c2.effect.creditsDelta ?? 0);
  const standingDelta = (c1.effect.standingDelta ?? 0) + (c2.effect.standingDelta ?? 0);
  const intellectDelta = (c1.effect.intellectDelta ?? 0) + (c2.effect.intellectDelta ?? 0);
  const charismaDelta = (c1.effect.charismaDelta ?? 0) + (c2.effect.charismaDelta ?? 0);
  const combatDelta = (c1.effect.combatDelta ?? 0) + (c2.effect.combatDelta ?? 0);

  let newBond = 50;
  const nextRelationships = (state.relationships ?? []).map((rel) => {
    if (rel.id !== scene.contactId) return rel;
    newBond = clampInteger(rel.affinity + bondDelta, 0, 100);
    return { ...rel, affinity: newBond };
  });

  const nextCredits = state.credits + creditsDelta;
  const nextPeakCredits = Math.max(state.peakCredits ?? nextCredits, nextCredits);

  const memorySummary = c2.effect.memorySummary || c1.effect.memorySummary;
  const memoryEntry: NpcMemoryEntry = {
    id: `drama_${state.currentYear}_${scene.contactId}`,
    contactId:scene.contactId,identityKey:identityFor(state.relationships.find(r=>r.id===scene.contactId)!).key,owner:state.id,route:interwovenRoute(state),
    npcName: scene.contactName,
    role: scene.contactRole,
    factionId: state.factionId,
    planetId: state.currentPlanetId,
    kind: c2.effect.memoryKind,
    intensity: clampInteger(Math.abs(bondDelta) * 4, 25, 95),
    originAge: state.age,
    originYear: state.currentYear,
    summary: memorySummary,
    resolved: false,
  };

  // Update world standing gently if standingDelta is non-zero and worldStory exists.
  let nextWorldStory = state.worldStory;
  if (standingDelta !== 0 && nextWorldStory?.worldRecords) {
    const key =
      Object.keys(nextWorldStory.worldRecords).find(
        (k) => k.toLowerCase() === (state.homeworld || '').toLowerCase()
      ) ?? Object.keys(nextWorldStory.worldRecords)[0];
    if (key && nextWorldStory.worldRecords[key]) {
      const rec = nextWorldStory.worldRecords[key];
      nextWorldStory = {
        ...nextWorldStory,
        worldRecords: {
          ...nextWorldStory.worldRecords,
          [key]: {
            ...rec,
            standing: clampInteger(rec.standing + standingDelta, 0, 100),
          },
        },
      };
    }
  }

  const parts: string[] = [];
  if (bondDelta !== 0) parts.push(`${bondDelta > 0 ? '+' : ''}${bondDelta} bond (${newBond}/100)`);
  if (moraleDelta !== 0) parts.push(`${moraleDelta > 0 ? '+' : ''}${moraleDelta} morale`);
  if (creditsDelta !== 0) parts.push(`${creditsDelta > 0 ? '+' : ''}${creditsDelta.toLocaleString()} cr`);
  if (standingDelta !== 0) parts.push(`${standingDelta > 0 ? '+' : ''}${standingDelta} local standing`);
  if (intellectDelta !== 0) parts.push(`+${intellectDelta} intellect`);
  if (charismaDelta !== 0) parts.push(`+${charismaDelta} charisma`);
  if (combatDelta !== 0) parts.push(`+${combatDelta} combat`);
  const outcomeSummary = parts.join(' · ');

  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: nextPeakCredits,
    relationships: nextRelationships,
    stats: {
      ...state.stats,
      morale: clampInteger(state.stats.morale + moraleDelta, 0, 100),
      intellect: clampInteger(state.stats.intellect + intellectDelta, 0, 100),
      charisma: clampInteger(state.stats.charisma + charismaDelta, 0, 100),
      combat: clampInteger(state.stats.combat + combatDelta, 0, 100),
    },
    worldStory: nextWorldStory,
    npcMemoryLedger: [...(state.npcMemoryLedger ?? []).slice(-29), memoryEntry],
    dramaSceneYears: {
      ...(state.dramaSceneYears ?? {}),
      [scene.contactId]: state.currentYear,
    },
    chronicle: [
      ...state.chronicle,
      {
        id: makeUniqueChronicleId('drama', state.currentYear, state.chronicle, state.age),
        year: state.currentYear,
        age: state.age,
        type: 'life',
        title: `${scene.title} · ${scene.contactName}`,
        body: `${memorySummary} (${outcomeSummary})`,
      },
    ],
  };

  return {
    nextState,
    headline: `${scene.title} with ${scene.contactName}`,
    outcomeSummary,
    bondDelta,
    moraleDelta,
    creditsDelta,
    standingDelta,
    newBond,
    memoryLogged: memorySummary,
  };
}
