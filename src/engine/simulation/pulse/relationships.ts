import { romanceReady } from '../../people/personality';
import { isLivingSpouseRelationship, isAdultCompanion } from '../../personal/relationships';
import { canInvite, eligibleAdult } from '../../closeTies';
import { MIN_MARRIAGE_AGE, extractDynastySurname } from '../../enginePrimitives';
import type { RngFn } from '../../enginePrimitives';
import type { CharacterState, EventData, GameCatalog } from '../../types';
import { makePulseChoice } from './choices';

/**
 * 4. ORGANIC ROMANCE & GROWING FAMILY BEATS
 * Helps relationships naturally blossom into Partners, Spouses, Children, and Grandchildren!
 */
export function evaluateRomanticFamilyPulseEvent(
  state: CharacterState,
  _catalog: GameCatalog,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < MIN_MARRIAGE_AGE || state.age > 48) return null;
  const rels = state.relationships ?? [];
  const yr = state.currentYear;

  const spouse = rels.find(r=>isLivingSpouseRelationship(r)&&isAdultCompanion(r));
  const partner = rels.find((r) => r.alive !== false && r.role === 'Partner');
  const livingKids = rels.filter((r) => r.alive !== false && r.isChild);

  // A. Married couple welcoming a child (ages 22-44, < 2 kids)
  if (spouse && livingKids.length < 2 && state.age >= 22 && state.age <= 44 && rng() < 0.24) {
    const ordinal = livingKids.length === 0 ? 'First Heir' : 'Second Heir';
    return {
      id: `living_family_child__${yr}`,
      title: `${ordinal} for House ${state.dynastyName || extractDynastySurname(state.name)}`,
      category: 'personal',
      min_age: 22,
      max_age: 44,
      force_sensitive_only: false,
      weight: 9,
      prompt: `Over quiet evening tea overlooking ${state.homeworld || 'the skyline'}, ${spouse.name} squeezes your hand and asks if this is the year to welcome a new child into your bloodline.`,
      choices: [
        makePulseChoice(
          'lp_child_welcome',
          'Welcome a New Heir to the Family',
          `Joy fills your home as you and ${spouse.name} welcome a healthy new child into your lineage!`,
          {
            credits_delta: -600,
            stat_changes: { morale: 16, charisma: 2 },
            risk_hint: 'Adds newborn child heir',
          }
        ),
        makePulseChoice(
          'lp_child_wait',
          'Focus on Our Careers a Little Longer',
          `${spouse.name} nods warmly—plenty of bright years remain ahead.`,
          { stat_changes: { morale: 3 } }
        ),
      ],
    };
  }

  // B. Partner proposes marriage (ages 21-46)
  if (!spouse && partner && eligibleAdult(partner) && romanceReady(state,partner) && partner.affinity >= 70 && rng() < 0.28) {
    return {
      id: `living_romance_marry__${encodeURIComponent(partner.id)}__${yr}`,
      title: `Proposal Under the Starlight: ${partner.name}`,
      category: 'personal',
      min_age: MIN_MARRIAGE_AGE,
      max_age: 55,
      force_sensitive_only: false,
      weight: 9,
      prompt: `On an observatory balcony above ${state.homeworld || 'Coruscant'}, ${partner.name} produces a hand-forged aurodium ring and asks you to bind your lives together.`,
      choices: [
        makePulseChoice(
          'lp_marry_yes',
          `Say Yes & Celebrate Together (-1,200 cr)`,
          `Friends and family toast late into the night as you and ${partner.name} wed!`,
          {
            credits_delta: -1200,
            stat_changes: { morale: 18, charisma: 3 },
            risk_hint: 'Marries partner',
          }
        ),
        makePulseChoice(
          'lp_marry_elopement',
          'Elope Quietly on a Luxury Shuttle',
          `Just the two of you, starlight, and vows spoken in peace—no banquet bill required.`,
          {
            stat_changes: { morale: 14 },
            risk_hint: 'Marries partner · Free',
          }
        ),
        makePulseChoice(
          'lp_marry_notyet',
          'Ask for More Time',
          `${partner.name} smiles bravely, though the evening feels noticeably quieter.`,
          { stat_changes: { morale: -4 } }
        ),
      ],
    };
  }

  // C. Single adult sparks romance with a close Friend, Admirer, or Coworker
  if (!spouse && !partner && state.age >= 20 && state.age <= 45) {
    const sparkTarget = rels.find(r => r.friendsOnlyWith !== state.id && canInvite(state, r));
    if (sparkTarget && rng() < 0.26) {
      return {
        id: `living_romance_spark__${encodeURIComponent(sparkTarget.id)}__${yr}`,
        title: `Unexpected Spark: ${sparkTarget.name}`,
        category: 'personal',
        min_age: MIN_MARRIAGE_AGE,
        max_age: 50,
        force_sensitive_only: false,
        weight: 9,
        prompt: `After sharing late-night Corellian noodles in the rain, ${sparkTarget.name} admits they have been hoping for something much deeper than friendship.`,
        choices: [
          makePulseChoice(
            'lp_spark_yes',
            `Begin a Romance with ${sparkTarget.name}`,
            `Electricity jumps between you—you leave the cafe hand in hand as partners!`,
            {
              stat_changes: { morale: 14, charisma: 2 },
              risk_hint: 'Becomes romantic Partner',
            }
          ),
          makePulseChoice(
            'lp_spark_friends',
            'Keep Things Warm & Friendly',
            `You smile gently and keep the friendship intact without awkwardness.`,
            { stat_changes: { morale: 3 } }
          ),
        ],
      };
    }
  }

  return null;
}
