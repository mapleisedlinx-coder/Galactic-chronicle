import { documentedContactAffiliation } from './contactLives';
import { BASE_CATALOG } from './catalog';
import { isLivingSpouseRelationship } from './personal/relationships';
import type { RngFn } from './enginePrimitives';
import type {
  CharacterState,
  EventData,
  FactionData,
  GameCatalog,
  RelationshipRecord,
} from './types';
import { ensureGalacticExpansionState } from './travelLog';
import { evaluateMultiDecadeCallbackEvent,recordNpcMemory } from './npcMemory';
import { identityFor,recordPersonInteraction,personalBoundaryFor } from './people/personality';
import { interwovenRoute } from './people/interwovenModel';

function clampVal(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

const uniqueActor=(state:CharacterState,r:RelationshipRecord)=>state.relationships.filter(x=>x.id===r.id).length===1&&state.relationships.filter(x=>identityFor(x).key===identityFor(r).key).length===1;
const availableAdult=(state:CharacterState,r:RelationshipRecord)=>r.alive!==false&&!r.detained&&!r.isChild&&(r.age??0)>=18&&uniqueActor(state,r);
const localAdult=(state:CharacterState,catalog:GameCatalog,r:RelationshipRecord)=>availableAdult(state,r)&&!personalBoundaryFor(state,r)&&!(r.sharedLife?.owner===state.id&&r.sharedLife.estranged)&&r.currentPlanetId===state.currentPlanetId&&catalog.planets.some(p=>p.id===r.currentPlanetId);
function findPrimaryHouseholdConfidant(state: CharacterState,catalog:GameCatalog): RelationshipRecord | null {
 const living=state.relationships.filter(r=>localAdult(state,catalog,r));
 return living.find(isLivingSpouseRelationship)??living.find(r=>['Parent','Sibling','Mentor','Guardian'].includes(r.role))??null;
}
function committedTo(s:CharacterState,catalog:GameCatalog,r:RelationshipRecord,faction:string){
 if(documentedContactAffiliation(s,catalog,r)!==faction)return false;
 const p=r.autonomousLife;
 return (p?.contactId===r.id&&p.factionId===faction&&Number.isFinite(p.loyalty)?p.loyalty:70)>=50;
}
const defectionMemoryText=(name:string)=>'A change of political affiliation caused disagreement with '+name+'.';
function actualDefectionConfidant(state:CharacterState,catalog:GameCatalog,oldFaction:string){
 return state.relationships.find(r=>localAdult(state,catalog,r)&&committedTo(state,catalog,r,oldFaction)&&
  state.npcMemoryLedger?.some(m=>m.kind==='rivalry'&&!m.resolved&&m.owner===state.id&&m.route===interwovenRoute(state)&&m.contactId===r.id&&m.identityKey===identityFor(r).key&&m.factionId===oldFaction&&m.summary===defectionMemoryText(m.npcName)&&m.originYear<=state.currentYear&&m.originAge<=state.age));
}

/**
 * Applies immediate social & dynasty ripples when a character defects to a new faction:
 * records the betrayed & newly served factions and adjusts spouse/companion loyalty.
 */
export function applyDefectionRelationshipRipples(
  state: CharacterState,
  oldFaction: FactionData,
  newFaction: FactionData,
  catalog:GameCatalog=BASE_CATALOG
): {
  relationships: RelationshipRecord[];
  expansionState: NonNullable<CharacterState['expansionState']>;
  rippleNote: string;
  memorySubjects:RelationshipRecord[];oldFactionId:string;newFactionId:string;
} {
  const neutral=(id:string)=>['independent_civilian','independent','neutral','unaligned'].includes(id);
  const oldPolitical=!neutral(oldFaction.id),newPolitical=!neutral(newFaction.id);
  const memorySubjects:RelationshipRecord[]=[];
  let strainedName: string | null = null;
  const nextRelationships = (state.relationships ?? []).map((rel) => {
    if(!availableAdult(state,rel))return rel;
    if(!oldPolitical||!committedTo(state,catalog,rel,oldFaction.id))return rel;
    const conflict=newPolitical&&(oldFaction.rivals.includes(newFaction.id)||newFaction.rivals.includes(oldFaction.id));
    const delta=conflict?-8:-4;
    memorySubjects.push(rel);
    if(!strainedName)strainedName=rel.name;
    return recordPersonInteraction(state,{...rel,affinity:clampVal(rel.affinity+delta,0,100)},'argue','Your change of allegiance conflicted with their documented affiliation.');
  });
  const prevExp=ensureGalacticExpansionState(state);
  const nextExpansion:NonNullable<CharacterState['expansionState']>={
    ...prevExp,
    factionsServed:Array.from(new Set([...(prevExp.factionsServed??[]).filter(id=>!neutral(id)),...(newPolitical?[newFaction.id]:[])])),
    factionsBetrayed:Array.from(new Set([...(prevExp.factionsBetrayed??[]).filter(id=>!neutral(id)),...(oldPolitical?[oldFaction.id]:[])])),
  };
  return {relationships:nextRelationships,expansionState:nextExpansion,memorySubjects,oldFactionId:oldFaction.id,newFactionId:newFaction.id,
    rippleNote:strainedName?' '+strainedName+' disagrees with your change of affiliation.':''};

}

/** Only actual known contacts with stable owner/worldline identity can remember this change. */
export function applyDefectionSocialMemory(next:CharacterState,ripples:ReturnType<typeof applyDefectionRelationshipRipples>,catalog:GameCatalog=BASE_CATALOG):CharacterState {
 // Store bounded actual subjects individually, not an arbitrary generic confidant.
 let result=next;
 for(const prior of ripples.memorySubjects.slice(0,12)){
  const actual=result.relationships.find(x=>x.id===prior.id&&identityFor(x).key===identityFor(prior).key);
  if(!actual||!availableAdult(result,actual)||!committedTo(result,catalog,actual,ripples.oldFactionId)||!actual.currentPlanetId)continue;
  result=recordNpcMemory(result,{npcName:actual.name,role:actual.occupation??actual.role,factionId:ripples.oldFactionId,planetId:actual.currentPlanetId,
   contactId:actual.id,identityKey:identityFor(actual).key,owner:result.id,route:interwovenRoute(result),kind:'rivalry',intensity:50,originAge:result.age,originYear:result.currentYear,
   summary:defectionMemoryText(actual.name)});
 }
 return result;
}

/**
 * Evaluates whether a reactive relationship, defection fallout, Dark Side descent,
 * high-heat stakeout, or child coming-of-age milestone event should fire this year.
 * Returns an EventData ready to be registered in the procedural event registry, or null.
 */
export function evaluateReactiveConsequenceEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): EventData | null {
  if (!state.alive || state.age < 12) return null;
  const seen = new Set(state.triggeredUniqueEvents ?? []);
  const confidant = findPrimaryHouseholdConfidant(state,catalog);

  // 1. Faction Defection Confrontation (highest narrative urgency after betrayal)
  const betrayedIds = state.expansionState?.factionsBetrayed ?? [];
  const latestBetrayedId = betrayedIds.filter(id=>!['independent_civilian','independent','neutral','unaligned'].includes(id)&&id!==state.factionId).at(-1);
  const defectionActor=latestBetrayedId?actualDefectionConfidant(state,catalog,latestBetrayedId):undefined;
  if (latestBetrayedId && defectionActor) {
    const confidant=defectionActor;
    const evId = `reactive_defection_${latestBetrayedId}`;
    if (!seen.has(evId)) {
      const oldFaction = catalog.factions.find((f) => f.id === latestBetrayedId);
      const curFaction = catalog.factions.find((f) => f.id === state.factionId);
      const oldName = oldFaction?.name ?? latestBetrayedId;
      const newName = curFaction?.name ?? state.factionId;
      const relationDesc = confidant.married
        ? `your spouse ${confidant.name}`
        : `${confidant.name} (${confidant.relationTitle ?? confidant.role})`;

      return {
        id: evId,
        title: `Hard Words After Leaving ${oldFaction?.shortName ?? oldName}`,
        category: 'personal',
        min_age: 14,
        force_sensitive_only: false,
        unique: true,
        weight: 22,
        prompt: `Late at night, ${relationDesc} asks about your decision to leave ${oldName} to ${newName}. "What does this change mean for us?" ${confidant.name} says quietly. "We can talk without sharing the same allegiance."`,
        choices: [
          {
            id: `${evId}_c1`,
            label: `Listen to ${confidant.name} and explain your decision`,
            risk_hint: 'Charisma check · Honest conversation',
            stat_check: { stat: 'charisma', threshold: 42 },
            success_outcome: {
              text: `You lay bare the truth behind leaving ${oldName}. By dawn, ${confidant.name} recognizes your decision. Their own affiliation remains their choice.`,
              stat_changes: { charisma: 5, morale: 10 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
            fail_outcome: {
              text: `${confidant.name} listens in tense silence and steps out onto the balcony alone. Trust will take years to rebuild.`,
              stat_changes: { morale: -6 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: 'Discuss a neutral household and leave politics outside',
            risk_hint: 'Intellect check · Protects household stability',
            stat_check: { stat: 'intellect', threshold: 38 },
            success_outcome: {
              text: `You discuss keeping household decisions separate from politics. No move, new lease or change of allegiance is made.`,
              stat_changes: { intellect: 4, morale: 6 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
            fail_outcome: {
              text: `You disagree on how much politics should enter household decisions. No move or payment occurs.`,
              stat_changes: { morale: -4 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
          },
        ],
      };
    }
  }

  // 2. Dark Side Descent Confrontation
  if (state.forceSensitive && (state.forceAlignment ?? 0) <= -45 && confidant) {
    const evId = 'reactive_dark_side_home';
    if (!seen.has(evId)) {
      return {
        id: evId,
        title: `Shadow at the Hearth: ${confidant.name}'s Plea`,
        category: 'force',
        min_age: 14,
        force_sensitive_only: true,
        unique: true,
        weight: 22,
        prompt: `Frost gathers on the viewport whenever your temper flares. ${confidant.name} steps between you and your crimson training holocron, voice trembling: "The Dark Side is eating away at who you were. Please—turn back before nothing remains."`,
        choices: [
          {
            id: `${evId}_c1`,
            label: 'Set Down the Holocron & Anchor Yourself in Compassion',
            risk_hint: 'Pulls Force alignment toward the Light · Restores peace',
            stat_check: { stat: 'charisma', threshold: 35 },
            success_outcome: {
              text: `You extinguish the dark artifact and draw a steady breath. Warmth returns to the room as ${confidant.name} embraces you in relief.`,
              stat_changes: { morale: 12, health: 4 },
              credits_delta: 0,
              reputation_delta: { jedi_order: 14, independent_civilian: 10 },
              force_alignment_delta: 22,
              death_chance: 0,
            },
            fail_outcome: {
              text: `Old anger lingers beneath the surface, though ${confidant.name} appreciates the effort to restrain the storm.`,
              stat_changes: { morale: 4 },
              credits_delta: 0,
              reputation_delta: {},
              force_alignment_delta: 10,
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: 'Claim Power Without Apology — Strength Protects Your Own',
            risk_hint: 'Combat & Dark Side surge · Strains domestic warmth',
            stat_check: { stat: 'combat', threshold: 40 },
            success_outcome: {
              text: `The Force surges cold and absolute at your command. ${confidant.name} steps back in awe and quiet sorrow as your mastery deepens.`,
              stat_changes: { combat: 7, intellect: 4, morale: -4 },
              credits_delta: 0,
              reputation_delta: { sith_empire: 18, jedi_order: -14 },
              force_alignment_delta: -16,
              death_chance: 0,
            },
            fail_outcome: {
              text: `A lash of uncontrolled Force energy shatters a lamp, leaving silence hanging heavy over the quarters.`,
              stat_changes: { morale: -8, health: -4 },
              credits_delta: 0,
              reputation_delta: {},
              force_alignment_delta: -10,
              death_chance: 0,
            },
          },
        ],
      };
    }
  }

  // 3. High Criminal Heat Home Stakeout
  if ((state.galactic_heat ?? 0) >= 65 && confidant) {
    const evId = 'reactive_notoriety_home_stakeout';
    if (!seen.has(evId)) {
      return {
        id: evId,
        title: 'Unmarked Speeders Outside Your Quarters',
        category: 'underworld',
        min_age: 16,
        force_sensitive_only: false,
        unique: true,
        weight: 20,
        prompt: `${confidant.name} catches sight of two unmarked sector-marshal swoops idling below your residential block—your soaring galactic heat has brought lawmen straight to the front door.`,
        choices: [
          {
            id: `${evId}_c1`,
            label: 'Scramble Transponders & Slip Family Out the Maintenance Lift',
            risk_hint: 'Intellect check · Cuts galactic heat & keeps home safe',
            stat_check: { stat: 'intellect', threshold: 44 },
            success_outcome: {
              text: `Clean decoy pings draw the stakeout across town while you settle ${confidant.name} into a discreet new flat.`,
              stat_changes: { intellect: 5, morale: 7 },
              credits_delta: -800,
              reputation_delta: { independent_civilian: 8 },
              heat_delta: -18,
              death_chance: 0,
            },
            fail_outcome: {
              text: `You get everyone out safely, though leaving belongings behind stings your budget and nerves.`,
              stat_changes: { morale: -5 },
              credits_delta: -1200,
              reputation_delta: {},
              heat_delta: -8,
              death_chance: 0,
            },
          },
          {
            id: `${evId}_c2`,
            label: 'Walk Out Alone and Confront the Spotters Two Blocks Away',
            risk_hint: 'Combat check · Earns underworld street respect',
            stat_check: { stat: 'combat', threshold: 46 },
            success_outcome: {
              text: `You disable their comm-relays before they can call backup and send them limping off-sector. Word spreads fast: your family is off-limits.`,
              stat_changes: { combat: 6, morale: 8 },
              credits_delta: 950,
              reputation_delta: { hutt_cartel: 16 },
              heat_delta: 6,
              death_chance: 0,
            },
            fail_outcome: {
              text: `A glancing stun bolt grazes your shoulder during the getaway, though you lure the pursuit clear of home.`,
              stat_changes: { health: -9, morale: -4 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
          },
        ],
      };
    }
  }

  // 4. Growing Child Milestone Mini-Arcs (Age 10–14 Calling & Age 18–22 Launch)
  const livingChildren = (state.relationships ?? []).filter(r=>r.alive!==false&&!r.detained&&r.isChild&&uniqueActor(state,r)&&!personalBoundaryFor(state,r)&&r.currentPlanetId===state.currentPlanetId&&catalog.planets.some(p=>p.id===r.currentPlanetId));
  for (const child of livingChildren) {
    const childAge = child.age ?? 0;

    if (childAge >= 10 && childAge <= 14) {
      const evId = `reactive_child_calling_${child.id}`;
      if (!seen.has(evId)) {
        const forceEcho = state.forceSensitive || rng() < 0.3;
        return {
          id: evId,
          title: `${child.name}'s Early Calling`,
          category: forceEcho ? 'force' : 'personal',
          min_age: 20,
          force_sensitive_only: false,
          unique: true,
          weight: 20,
          prompt: forceEcho
            ? `At age ${childAge}, your child ${child.name} catches a falling tool mid-air without touching it—eyes wide at the quiet hum of the Force answering their instinct.`
            : `At age ${childAge}, your child ${child.name} spends every free evening rebuilding a miniature starfighter nav-computer and asks you to teach them how to chart the stars.`,
          choices: [
            {
              id: `${evId}_c1`,
              label: forceEcho
                ? `Mentor ${child.name}'s Discipline Personally at Home`
                : `Sponsor ${child.name}'s Youth Flight & Astrogation Tuition`,
              risk_hint: 'Builds deep family bond & dynasty pride',
              stat_check: { stat: 'intellect', threshold: 34 },
              success_outcome: {
                text: `Hours spent teaching ${child.name} become the brightest memories of your year—watching a new generation find its spark.`,
                stat_changes: { intellect: 4, morale: 14, charisma: 3 },
                credits_delta: -450,
                reputation_delta: { independent_civilian: 10 },
                death_chance: 0,
              },
              fail_outcome: {
                text: `${child.name} stumbles over the tougher drills at first, yet beams with gratitude that you made time together.`,
                stat_changes: { morale: 8 },
                credits_delta: -450,
                reputation_delta: {},
                death_chance: 0,
              },
            },
            {
              id: `${evId}_c2`,
              label: `Introduce ${child.name} to Veteran Mentors in Your Faction`,
              risk_hint: 'Charisma check · Opens future career doors',
              stat_check: { stat: 'charisma', threshold: 38 },
              success_outcome: {
                text: `Senior officers and artisans take an immediate liking to ${child.name}, promising a recommendation when they come of age.`,
                stat_changes: { charisma: 5, morale: 11 },
                credits_delta: 0,
                reputation_delta: {},
                death_chance: 0,
              },
              fail_outcome: {
                text: `The formal hall intimidates ${child.name}, so you head out early for spiced hot chocolate instead.`,
                stat_changes: { morale: 6 },
                credits_delta: -100,
                reputation_delta: {},
                death_chance: 0,
              },
            },
          ],
        };
      }
    }

    if (childAge >= 18 && childAge <= 22) {
      const evId = `reactive_child_launch_${child.id}`;
      if (!seen.has(evId)) {
        const curFaction = catalog.factions.find((f) => f.id === state.factionId);
        const factionName = curFaction?.shortName ?? 'the frontier guilds';
        return {
          id: evId,
          title: `${child.name} Steps Into the Galaxy`,
          category: 'personal',
          min_age: 26,
          force_sensitive_only: false,
          unique: true,
          weight: 22,
          prompt: `Now ${childAge}, your child ${child.name} packs a battered flight duffel at the spaceport gate—ready to take an officer cadetship, independent freighter berth, or artisan charter under ${factionName}'s skies.`,
          choices: [
            {
              id: `${evId}_c1`,
              label: `Gift ${child.name} Seed Credits & an Heirloom Star-Compass`,
              risk_hint: 'High dynasty morale & lasting legacy bond',
              stat_check: { stat: 'charisma', threshold: 32 },
              success_outcome: {
                text: `${child.name} hugs you tight before boarding the shuttle, carrying the ${state.dynastyName || state.name} name proudly into the starlanes.`,
                stat_changes: { morale: 16, charisma: 4 },
                credits_delta: -1500,
                reputation_delta: { [state.factionId]: 14, independent_civilian: 12 },
                death_chance: 0,
              },
              fail_outcome: {
                text: `Even with modest travel funds, ${child.name} leaves with your blessing and a bright grin at the airlock.`,
                stat_changes: { morale: 10 },
                credits_delta: -1000,
                reputation_delta: {},
                death_chance: 0,
              },
            },
            {
              id: `${evId}_c2`,
              label: 'Share Hard-Won Lessons and Let Them Forge Their Own Credits',
              risk_hint: 'Intellect check · Builds fierce independence',
              stat_check: { stat: 'intellect', threshold: 36 },
              success_outcome: {
                text: `You walk the tarmac trading candid advice on allies, debts, and survival. Within months ${child.name} sends back their first proud holo-letter from orbit.`,
                stat_changes: { intellect: 4, morale: 12 },
                credits_delta: 0,
                reputation_delta: { independent_civilian: 12 },
                death_chance: 0,
              },
              fail_outcome: {
                text: `Parting is bittersweet, yet ${child.name} promises to keep their comm-channel open every solstice.`,
                stat_changes: { morale: 7 },
                credits_delta: 0,
                reputation_delta: {},
                death_chance: 0,
              },
            },
          ],
        };
      }
    }
  }

  // 5. Multi-Decade NPC Memory Callbacks (spared foes, betrayals, debts, favors 8–35+ years later)
  const memoryCallback = evaluateMultiDecadeCallbackEvent(state, catalog, rng);
  if (memoryCallback) {
    return memoryCallback;
  }

  return null;
}
