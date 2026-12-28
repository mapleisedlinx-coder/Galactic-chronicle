import { romanceReady } from '../people/personality';
import { prependChronicle } from '../chronicle/entries';
import { afterInteraction } from '../sharedLife';
import { clampInteger as clamp } from '../limits';
import {
  MIN_MARRIAGE_AGE,
  extractDynastySurname,
  getPlayableChildren,
  makeLogId,
} from '../enginePrimitives';
import { getEraById, getJobById } from '../catalogIndex';
import type { RngFn } from '../enginePrimitives';
import type {
  CharacterState,
  EventChoice,
  EventData,
  GameCatalog,
  RelationshipRecord,
} from '../types';
import { resolvePromotionTrack } from './promotionTracks';

export type DynastyChildRole = 'fleet_officer' | 'business_partner' | 'political_aide';

export const DYNASTY_ROLE_META: Record<
  DynastyChildRole,
  { label: string; shortBonus: string; annualCredits: number; annualRep: number; minAge: number }
> = {
  fleet_officer: {
    label: 'Fleet Officer',
    shortBonus: '+120 cr/mo retainer & command prestige',
    annualCredits: 1800,
    annualRep: 2,
    minAge: 18,
  },
  business_partner: {
    label: 'Business Partner',
    shortBonus: '+4,500 cr/yr venture dividend',
    annualCredits: 4500,
    annualRep: 0,
    minAge: 18,
  },
  political_aide: {
    label: 'Political Aide',
    shortBonus: '+4 faction standing/yr & +1,200 cr/yr',
    annualCredits: 1200,
    annualRep: 4,
    minAge: 18,
  },
};

const PARTNER_FIRST_NAMES = [
  'Sera', 'Kael', 'Lira', 'Torin', 'Mira', 'Dax', 'Veyra', 'Joren',
  'Nadia', 'Ronan', 'Elara', 'Cassian', 'Talia', 'Orin', 'Zara', 'Bren',
  'Aveline', 'Corin', 'Nyra', 'Kellan', 'Sabine', 'Renn', 'Yara', 'Gideon',
];

const PARTNER_LAST_NAMES = [
  'Vance', 'Korr', 'Solis', 'Tane', 'Dorn', 'Valen', 'Haro', 'Sable',
  'Rell', 'Marr', 'Kestrel', 'Briggs', 'Faro', 'Quill', 'Soren', 'Vex',
];

const CHILD_FIRST_NAMES = [
  'Aria', 'Luca', 'Nora', 'Jett', 'Cora', 'Milo', 'Tessa', 'Kiran',
  'Soren', 'Leila', 'Arden', 'Finn', 'Maya', 'Rowan', 'Eira', 'Dex',
];

function pick<T>(arr: readonly T[], rng: RngFn): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function makePartnerName(rng: RngFn, existing: RelationshipRecord[]): string {
  const taken = new Set(existing.map((r) => r.name.toLowerCase()));
  for (let i = 0; i < 12; i++) {
    const candidate = `${pick(PARTNER_FIRST_NAMES, rng)} ${pick(PARTNER_LAST_NAMES, rng)}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${pick(PARTNER_FIRST_NAMES, rng)}-${existing.length + 1} ${pick(PARTNER_LAST_NAMES, rng)}`;
}

function makeChildName(state: CharacterState, rng: RngFn): string {
  const surname = state.dynastyName || extractDynastySurname(state.name);
  const taken = new Set(state.relationships.map((r) => r.name.toLowerCase()));
  for (let i = 0; i < 12; i++) {
    const candidate = `${pick(CHILD_FIRST_NAMES, rng)} ${surname}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${pick(CHILD_FIRST_NAMES, rng)} ${surname}`;
}

function makeChoice(
  id: string,
  label: string,
  text: string,
  opts: {
    credits_delta?: number;
    stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
    reputation_delta?: Record<string, number>;
    force_alignment_delta?: number;
    risk_hint?: string;
    death_chance?: number;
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
      force_alignment_delta: opts.force_alignment_delta,
      death_chance: opts.death_chance ?? 0,
    },
  };
}

function hasLivingPartnerOrSpouse(state: CharacterState): RelationshipRecord | undefined {
  return (state.relationships ?? []).find(
    (r) =>
      r.alive !== false &&
      (r.role === 'Partner' || r.role === 'Spouse' || r.role === 'partner' || r.role === 'spouse')
  );
}

function hasLivingSpouse(state: CharacterState): RelationshipRecord | undefined {
  return (state.relationships ?? []).find(
    (r) => r.alive !== false && (r.role === 'Spouse' || r.role === 'spouse')
  );
}

function isArcCooldownReady(state: CharacterState, prefix: string, minGapYears: number): boolean {
  const lastYear = state.chronicle.find((c) => c.id.startsWith(prefix))?.year;
  if (typeof lastYear !== 'number') return true;
  return Math.abs(state.currentYear - lastYear) >= minGapYears;
}

/**
 * Evaluates BitLife-surpassing emergent life arcs when no curated event fired this year:
 * 1) Organic romance, marriage, divorce, children, and aging-parent dilemmas
 * 2) Treatable medical/wellbeing escalations
 * 3) Interactive career defining moments for every job track
 * 4) Three-act multi-year story chains
 */
export function evaluateLivingArcEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): EventData | null {
  if (!state.alive || state.prison) return null;
  const age = state.age;
  const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const uniq = new Set(state.triggeredUniqueEvents ?? []);
  const world = state.homeworld || 'Coruscant';

  // 1. Treatable medical/wellbeing alert if an active illness drags on or stress peaks
  const activeIllness = state.deepLife?.activeIllnesses?.find((ill) => ill.yearsActive >= 2);
  if (activeIllness && isArcCooldownReady(state, 'arc_medbay', 4) && rng() < 0.35) {
    const id = `arc_medbay_${activeIllness.id}_${state.currentYear}`;
    return {
      id,
      title: `Medbay Escalation: ${activeIllness.name}`,
      category: 'personal',
      min_age: 10,
      max_age: 200,
      force_sensitive_only: false,
      weight: 10,
      prompt: `Your untreated ${activeIllness.name} has persisted for ${activeIllness.yearsActive} year${activeIllness.yearsActive === 1 ? '' : 's'}, straining your daily endurance on ${world}. A senior med-droid lays out your treatment options.`,
      choices: [
        makeChoice(
          'arc_med_full_bacta',
          'Full Bacta Immersion Protocol (-1,400 cr)',
          `A week in a sterile bacta tank flushes out ${activeIllness.name}. You return stronger and clear-headed.`,
          { credits_delta: -1400, stat_changes: { health: 18, morale: 8 }, risk_hint: 'Cures condition' }
        ),
        makeChoice(
          'arc_med_outpatient',
          'Standard Med-Clinic Course (-450 cr)',
          `Targeted stim-antivirals stabilize ${activeIllness.name} and restore your strength.`,
          { credits_delta: -450, stat_changes: { health: 10, morale: 3 }, risk_hint: 'High recovery chance' }
        ),
        makeChoice(
          'arc_med_ignore',
          'Tough It Out & Keep Working',
          `You wave off the med-droid and push through the fever. Your stamina takes a noticeable toll.`,
          { stat_changes: { health: -8, morale: -5 }, risk_hint: 'Condition persists' }
        ),
      ],
    };
  }

  // 2. Organic teen friendship/crush (ages 14–17)
  if (age >= 14 && age <= 17 && !uniq.has('arc_youth_spark') && rng() < 0.28) {
    const friendName = makePartnerName(rng, state.relationships);
    return {
      id: `arc_youth_spark__${encodeURIComponent(friendName)}`,
      title: `Academy Spark: ${friendName}`,
      category: 'personal',
      min_age: 14,
      max_age: 17,
      force_sensitive_only: false,
      weight: 8,
      unique: true,
      prompt: `During late-shift simulator drills on ${world}, fellow apprentice ${friendName} saves your docking log from a harsh instructor and invites you to watch the orbital traffic from the upper terrace.`,
      choices: [
        makeChoice(
          'arc_youth_befriend',
          'Build a Close Bond & Stay After Hours',
          `You and ${friendName} become inseparable confidants, trading stories about the galaxy ahead.`,
          { stat_changes: { morale: 10, charisma: 3 }, risk_hint: 'Adds close friend' }
        ),
        makeChoice(
          'arc_youth_rival',
          'Keep It Competitive',
          `You nod politely and return to your charts—turning the encounter into sharp, motivating rivalry.`,
          { stat_changes: { intellect: 3, combat: 2 }, risk_hint: '+Intellect & Combat' }
        ),
      ],
    };
  }

  // 3. Organic adult romance: Meet Someone Special (ages 18–50, single)
  const partner = hasLivingPartnerOrSpouse(state);
  if (age >= MIN_MARRIAGE_AGE && age <= 54 && !partner && isArcCooldownReady(state, 'arc_romance', 2) && rng() < 0.34) {
    const name = makePartnerName(rng, state.relationships);
    const sp = pick(era.speciesPool.filter(p=>p.id!=='droid'), rng)?.name ?? 'Human';
    return {
      id: `arc_romance_meet__${encodeURIComponent(name)}__${encodeURIComponent(sp)}`,
      title: `A Chance Meeting: ${name}`,
      category: 'personal',
      min_age: MIN_MARRIAGE_AGE,
      max_age: 54,
      force_sensitive_only: false,
      weight: 9,
      prompt: `At a crowded cantina terrace during a rain-swept evening on ${world}, you share a table with ${name}, a quick-witted ${sp} who laughs easily and remembers your name across the din.`,
      choices: [
        makeChoice(
          'arc_romance_accept',
          `Ask ${name} Out to Dinner (-180 cr)`,
          `One dinner turns into three late-night walks along the promenade. ${name} enters your life as your partner.`,
          { credits_delta: -180, stat_changes: { morale: 12, charisma: 2 }, risk_hint: 'Starts romance' }
        ),
        makeChoice(
          'arc_romance_friend',
          'Keep Things Friendly',
          `You swap holo-frequency tags as good acquaintances and leave the evening uncomplicated.`,
          { stat_changes: { morale: 4, charisma: 1 }, risk_hint: 'Adds friend' }
        ),
        makeChoice(
          'arc_romance_pass',
          'Focus on Your Own Path',
          `You finish your drink, nod courteously, and slip back into the crowd alone.`,
          { stat_changes: { intellect: 2 } }
        ),
      ],
    };
  }

  // 4. Organic Marriage Proposal (dating Partner with affinity >= 68, age >= 20)
  if (
    partner &&
    (partner.role === 'Partner' || partner.role === 'partner') &&
    romanceReady(state,partner) && partner.affinity >= 68 &&
    age >= 20 &&
    isArcCooldownReady(state, 'arc_marriage', 2) &&
    rng() < 0.45
  ) {
    return {
      id: `arc_marriage_propose__${encodeURIComponent(partner.id)}`,
      title: `Next Chapter With ${partner.name}`,
      category: 'personal',
      min_age: 20,
      max_age: 90,
      force_sensitive_only: false,
      weight: 10,
      prompt: `${partner.name} sets two warm mugs down beside your viewport overlooking the starport lanes and asks quietly whether you want to build a permanent life together.`,
      choices: [
        makeChoice(
          'arc_marriage_yes',
          'Marry Under the Starport Lights (-1,200 cr)',
          `Friends and crew raise glowing glasses as you and ${partner.name} formalize your bond as spouses—pooling both courage and household income.`,
          { credits_delta: -1200, stat_changes: { morale: 18, charisma: 2 }, risk_hint: 'Upgrades Partner → Spouse' }
        ),
        makeChoice(
          'arc_marriage_wait',
          'Stay Partners for Now',
          `${partner.name} smiles softly and agrees not to rush destiny. Your bond remains steady.`,
          { stat_changes: { morale: 2 } }
        ),
      ],
    };
  }

  // 5. Organic Start / Grow Your Family (married Spouse, age 22–42, < 3 children)
  const spouse = hasLivingSpouse(state);
  const livingKids = getPlayableChildren(state);
  if (
    spouse &&
    spouse.affinity >= 45 &&
    age >= 22 &&
    age <= 42 &&
    livingKids.length < 3 &&
    isArcCooldownReady(state, 'arc_family_child', 3) &&
    rng() < 0.42
  ) {
    const childName = makeChildName(state, rng);
    return {
      id: `arc_family_child__${encodeURIComponent(childName)}`,
      title: `A New Voice in the Household: ${childName}`,
      category: 'personal',
      min_age: 22,
      max_age: 42,
      force_sensitive_only: false,
      weight: 9,
      prompt: `${spouse.name} brings up starting—or expanding—your family before the galaxy shifts again. A bright future heir could carry your name forward across eras.`,
      choices: [
        makeChoice(
          'arc_child_welcome',
          `Welcome ${childName} Into Your Family (-800 cr)`,
          `${childName} arrives amid quiet joy on ${world}. Your dynasty now has a living heir to mentor and eventually succeed you.`,
          { credits_delta: -800, stat_changes: { morale: 16 }, risk_hint: 'Adds dynasty heir' }
        ),
        makeChoice(
          'arc_child_defer',
          'Wait Until Calmer Years',
          `You and ${spouse.name} agree to focus on your current duties and revisit the question later.`,
          { stat_changes: { morale: -2 } }
        ),
      ],
    };
  }

  // 6. Organic Marital Crossroads / Divorce (strained spouse affinity < 42)
  if (spouse && spouse.affinity < 42 && isArcCooldownReady(state, 'arc_divorce', 5) && rng() < 0.3) {
    return {
      id: `arc_divorce__${encodeURIComponent(spouse.id)}`,
      title: `Strained Vows: ${spouse.name}`,
      category: 'personal',
      min_age: 22,
      max_age: 120,
      force_sensitive_only: false,
      weight: 9,
      prompt: `Long deployments and quiet arguments have worn your marriage with ${spouse.name} thin. Tonight both of you sit across the table knowing something must change.`,
      choices: [
        makeChoice(
          'arc_divorce_reconcile',
          'Book Retreat & Rebuild Trust (-900 cr)',
          `A quiet week away clears old resentments. You and ${spouse.name} step back into the year renewed.`,
          { credits_delta: -900, stat_changes: { morale: 10 }, risk_hint: 'Restores marriage' }
        ),
        makeChoice(
          'arc_divorce_split',
          'File for Amicable Separation (40% Asset Split)',
          `You sign the dissolution papers calmly and divide household reserves equitably. Both of you walk free to start anew.`,
          { stat_changes: { morale: -10 }, risk_hint: 'Ends marriage (-40% credits)' }
        ),
      ],
    };
  }

  // 7. Aging Parent Care Dilemma (player age >= 35, living parent)
  const agingParent = (state.relationships ?? []).find(
    (r) => r.alive !== false && /parent|mother|father/i.test(r.role) && (r.age ?? 0) >= 62
  );
  if (agingParent && age >= 35 && !uniq.has('arc_aging_parent') && rng() < 0.16) {
    return {
      id: 'arc_aging_parent',
      title: `Aging Kin: ${agingParent.name}`,
      category: 'personal',
      min_age: 35,
      max_age: 90,
      force_sensitive_only: false,
      weight: 7,
      unique: true,
      prompt: `${agingParent.name} sends a soft holo-message from home. Their joints ache in the damp seasons, and local clinics want heavy retainers for elder bacta therapy.`,
      choices: [
        makeChoice(
          'arc_parent_care',
          'Fund Full Homeworld Care (-2,000 cr)',
          `You cover every clinic bill and visit often. ${agingParent.name}'s eyes brighten with quiet pride.`,
          { credits_delta: -2000, stat_changes: { morale: 10, charisma: 2 }, force_alignment_delta: 4 }
        ),
        makeChoice(
          'arc_parent_visit',
          'Send a Modest Stipend & Call Monthly (-400 cr)',
          `You chip in what you can spare and stay in steady touch across the holonet.`,
          { credits_delta: -400, stat_changes: { morale: 4 } }
        ),
        makeChoice(
          'arc_parent_distant',
          'Keep Your Focus on Work',
          `You promise to visit "next quarter." Guilt lingers between long shifts.`,
          { stat_changes: { morale: -7 }, force_alignment_delta: -2 }
        ),
      ],
    };
  }

  // 8. Three-Act Multi-Year Story Chain: "The Rival's Gambit"
  if (age >= 24 && !uniq.has('arc_chain_rival_1') && state.currentJobId && rng() < 0.28) {
    return {
      id: 'arc_chain_rival_1',
      title: 'Act I — The Rival’s Gambit',
      category: 'career',
      min_age: 24,
      max_age: 95,
      force_sensitive_only: false,
      weight: 7,
      unique: true,
      prompt: `An ambitious peer quietly claims credit for your latest logistics brief in front of senior leadership—smiling pleasantly when your eyes meet across the table.`,
      choices: [
        makeChoice(
          'arc_rival1_expose',
          'Log the Timestamped Evidence Quietly',
          `You archive the raw datapad proofs for the right moment. Act II will come when the stakes rise.`,
          { stat_changes: { intellect: 4, morale: 2 } }
        ),
        makeChoice(
          'arc_rival1_confront',
          'Call Them Out Openly',
          `The briefing room chills instantly—leadership notes your nerve, though your rival vows payback.`,
          { stat_changes: { charisma: 3, combat: 2, morale: 4 } }
        ),
      ],
    };
  }
  if (uniq.has('arc_chain_rival_1') && !uniq.has('arc_chain_rival_2') && age >= 30 && rng() < 0.36) {
    return {
      id: 'arc_chain_rival_2',
      title: 'Act II — Audit Crossfire',
      category: 'career',
      min_age: 30,
      max_age: 95,
      force_sensitive_only: false,
      weight: 8,
      unique: true,
      prompt: `Years after your first clash, your old rival returns as deputy inspector—opening a surprise compliance review right as you near a major career break.`,
      choices: [
        makeChoice(
          'arc_rival2_counter',
          'Release the Archived Proof Pack',
          `Your old dossier flips the inquiry overnight. Inspectors turn their questions directly toward your rival.`,
          { credits_delta: 2200, stat_changes: { intellect: 4, morale: 10 }, reputation_delta: { [state.factionId]: 6 } }
        ),
        makeChoice(
          'arc_rival2_deal',
          'Offer a Quiet Truce & Split Credit',
          `Exhausted by years of friction, both of you bury the hatchet and emerge with cleaner records.`,
          { stat_changes: { charisma: 5, morale: 6 }, reputation_delta: { [state.factionId]: 4 } }
        ),
      ],
    };
  }
  if (uniq.has('arc_chain_rival_2') && !uniq.has('arc_chain_rival_3') && age >= 36 && rng() < 0.42) {
    return {
      id: 'arc_chain_rival_3',
      title: 'Act III — Final Reckoning',
      category: 'career',
      min_age: 36,
      max_age: 95,
      force_sensitive_only: false,
      weight: 9,
      unique: true,
      prompt: `A decade after the rivalry began, senior leadership seats you across from your former rival to co-sign a sector-wide charter that will define both your legacies.`,
      choices: [
        makeChoice(
          'arc_rival3_mentor',
          'Extend Respect & Lead Together',
          `The sector praises your statesmanship. Your decades-long feud closes as a legendary partnership.`,
          { credits_delta: 6000, stat_changes: { charisma: 6, morale: 14 }, reputation_delta: { [state.factionId]: 12 } }
        ),
        makeChoice(
          'arc_rival3_outshine',
          'Claim Sole Chairmanship',
          `You take the gavel unilaterally—cementing unchallenged authority and a hefty executive stipend.`,
          { credits_delta: 11000, stat_changes: { intellect: 4, morale: 8 }, reputation_delta: { [state.factionId]: 8 } }
        ),
      ],
    };
  }

  // 9. Interactive Career Defining Moment (fires every ~5 years for active adult careers)
  if (state.currentJobId && age >= 19 && isArcCooldownReady(state, 'arc_career_moment', 5) && rng() < 0.45) {
    const job = getJobById(catalog, state.currentJobId);
    if (job) {
      const moment = buildCareerDefiningMoment(state, job.title, resolvePromotionTrack(job), rng);
      if (!uniq.has(moment.id)) return moment;
    }
  }

  return null;
}

function buildCareerDefiningMoment(
  state: CharacterState,
  jobTitle: string,
  track: string,
  rng: RngFn
): EventData {
  const repGain = { [state.factionId]: 7 };
  switch (track) {
    case 'force':
      return {
        id: `arc_career_moment_force`,
        unique: true,
        title: `Defining Duty: Council Testimony`,
        category: 'career',
        min_age: 18,
        max_age: 200,
        force_sensitive_only: false,
        weight: 8,
        prompt: `Serving as ${jobTitle}, you are called before senior Masters to weigh a fractured holocron recovery mission that risks exposing a nearby enclave.`,
        choices: [
          makeChoice('arc_cm_save_enclave', 'Protect the Enclave First', 'The Masters commend your restraint and compassion—advancing your standing.', { stat_changes: { intellect: 4, morale: 8 }, reputation_delta: repGain, force_alignment_delta: 5 }),
          makeChoice('arc_cm_seize_holocron', 'Recover the Holocron at Any Cost', 'You bring back forbidden lore intact. Leadership respects the result, though unease lingers.', { credits_delta: 2500, stat_changes: { combat: 4, intellect: 3 }, reputation_delta: { [state.factionId]: 4 }, force_alignment_delta: -5 }),
        ],
      };
    case 'senate':
      return {
        id: `arc_career_moment_senate`,
        unique: true,
        title: `Defining Duty: Tie-Breaker Vote`,
        category: 'career',
        min_age: 18,
        max_age: 200,
        force_sensitive_only: false,
        weight: 8,
        prompt: `As ${jobTitle}, your chamber splits down the middle on a tariff relief bill pitting wealthy Core shipyards against starving Outer Rim colonies.`,
        choices: [
          makeChoice('arc_cm_rim_bill', 'Side With Outer Rim Relief', 'Rim delegations erupt in applause while Core lobbyists glare. Your public credibility surges.', { stat_changes: { charisma: 5, morale: 8 }, reputation_delta: repGain }),
          makeChoice('arc_cm_core_compromise', 'Broker a Core Shipyard Rider', 'Both blocs accept a messy compromise—rewarding you with campaign funds and legislative clout.', { credits_delta: 6500, stat_changes: { intellect: 4, charisma: 3 }, reputation_delta: { [state.factionId]: 5 } }),
        ],
      };
    case 'syndicate':
      return {
        id: `arc_career_moment_synd`,
        unique: true,
        title: `Defining Duty: Turf Arbitration`,
        category: 'underworld',
        min_age: 18,
        max_age: 200,
        force_sensitive_only: false,
        weight: 8,
        prompt: `As ${jobTitle}, two rival swoop captains challenge your cut on a lucrative spice lane. Every lieutenant watches how you answer.`,
        choices: [
          makeChoice('arc_cm_synd_muscle', 'Make an Example & Seize the Lane', 'Nobody questions your cut again this year. Credits pour into your lockbox.', { credits_delta: 8500, stat_changes: { combat: 5, morale: 5 }, reputation_delta: repGain }),
          makeChoice('arc_cm_synd_cut', 'Broker a 60/40 Profit Split', 'Cool heads prevail and clean transit keeps customs off your trail.', { credits_delta: 4200, stat_changes: { charisma: 4, intellect: 3 }, reputation_delta: { [state.factionId]: 6 } }),
        ],
      };
    case 'military':
      return {
        id: `arc_career_moment_mil`,
        unique: true,
        title: `Defining Duty: Forward Recon Gambit`,
        category: 'career',
        min_age: 18,
        max_age: 200,
        force_sensitive_only: false,
        weight: 8,
        prompt: `On assignment as ${jobTitle}, scouts spot an unguarded enemy supply tender inside a volatile nebula. Striking now violates standing orders—yet could turn the sector.`,
        choices: [
          makeChoice('arc_cm_mil_strike', 'Launch the Surgical Strike', 'A textbook flanking run cripples enemy reserves! Command pins a commendation on your dossier.', { credits_delta: 3800, stat_changes: { combat: 5, morale: 8 }, reputation_delta: repGain }),
          makeChoice('arc_cm_mil_report', 'Log Intelligence & Hold Formation', 'Your clean discipline spares your wing unnecessary casualties and earns lasting trust.', { stat_changes: { intellect: 4, morale: 5 }, reputation_delta: { [state.factionId]: 5 } }),
        ],
      };
    default: {
      const bizFlavor = rng() < 0.5;
      return {
        id: bizFlavor ? 'arc_career_moment_civ_bid' : 'arc_career_moment_civ_pitch',
        unique: true,
        title: bizFlavor ? 'Defining Duty: Hostile Bid' : 'Defining Duty: Breakthrough Pitch',
        category: 'career',
        min_age: 18,
        max_age: 200,
        force_sensitive_only: false,
        weight: 8,
        prompt: `As ${jobTitle}, executives tap you to defend a flagship contract against a rival consortium promising cheaper automated droids.`,
        choices: [
          makeChoice('arc_cm_civ_innovate', 'Lead an Emergency Quality Overhaul', 'Your team ships ahead of schedule—locking in bonuses and rapid executive visibility.', { credits_delta: 5200, stat_changes: { intellect: 4, charisma: 3 }, reputation_delta: repGain }),
          makeChoice('arc_cm_civ_negotiate', 'Negotiate a Joint Guild Venture', 'Calm diplomacy keeps margins healthy and secures loyal partners across sectors.', { credits_delta: 3000, stat_changes: { charisma: 5, morale: 5 }, reputation_delta: { [state.factionId]: 6 } }),
        ],
      };
    }
  }
}

/**
 * Applies relational, marital, dynasty child, divorce, medbay cure, and career merit side effects
 * immediately after an event choice from `evaluateLivingArcEvent` resolves.
 */
export function applyLivingArcPostChoice(
  state: CharacterState,
  eventId: string,
  choiceId: string
): CharacterState {
  // 1. Medbay cure
  if (eventId.startsWith('arc_medbay_') && (choiceId === 'arc_med_full_bacta' || choiceId === 'arc_med_outpatient')) {
    const dl = state.deepLife;
    if (dl && dl.activeIllnesses.length > 0) {
      return {
        ...state,
        deepLife: {
          ...dl,
          activeIllnesses: dl.activeIllnesses.slice(1),
          curedIllnessCount: (dl.curedIllnessCount ?? 0) + 1,
          stress: Math.max(0, (dl.stress ?? 0) - 12),
        },
      };
    }
    return state;
  }

  // 2. Teen friend / spark
  if (eventId.startsWith('arc_youth_spark__') && choiceId === 'arc_youth_befriend') {
    const name = decodeURIComponent(eventId.split('__')[1] ?? 'Apprentice');
    if (state.relationships.some((r) => r.name === name)) return state;
    return {
      ...state,
      relationships: [
        ...state.relationships,
        {
          id: `rel_youth_${state.currentYear}_${state.relationships.length}`,
          name,
          role: 'Friend',
          species: 'Human',
          affinity: 74,
          age: state.age,
          alive: true,
        },
      ],
    };
  }

  // 3. Romance meet
  if (eventId.startsWith('arc_romance_meet__') && state.age >= MIN_MARRIAGE_AGE && (choiceId === 'arc_romance_accept' || choiceId === 'arc_romance_friend')) {
    const [, rawName, rawSpecies] = eventId.split('__');
    const name = decodeURIComponent(rawName ?? 'Companion');
    const species = decodeURIComponent(rawSpecies ?? 'Human');
    if (species.toLowerCase()==='droid'||state.prison||state.relationships.some((r) => r.name === name)||choiceId==='arc_romance_accept'&&hasLivingPartnerOrSpouse(state)) return state;
    return {
      ...state,
      relationships: [
        ...state.relationships,
        {
          id: `rel_rom_${state.currentYear}_${state.relationships.length}`,
          name,
          role: choiceId === 'arc_romance_accept' ? 'Partner' : 'Friend',
          species,
          affinity: choiceId === 'arc_romance_accept' ? 76 : 62,
          age: Math.max(MIN_MARRIAGE_AGE, state.age + (state.age > 30 ? -2 : 0)),
          alive: true,
        },
      ],
    };
  }

  // 4. Marriage proposal
  if (eventId.startsWith('arc_marriage_propose__') && choiceId === 'arc_marriage_yes' && state.age >= MIN_MARRIAGE_AGE) {
    const target=state.relationships.find(r=>eventId==='arc_marriage_propose__'+encodeURIComponent(r.id));
    if(!target||target.role.toLowerCase()!=='partner'||!romanceReady(state,target)||state.prison||state.relationships.some(r=>r.role==='Spouse'&&r.alive!==false))return state;
    return {
      ...state,
      relationships: state.relationships.map((r) =>
        r.id === target.id && r.alive !== false && !r.detained && (r.age ?? 0) >= MIN_MARRIAGE_AGE && !r.isChild && !r.isInLaw
          ? { ...r, role: 'Spouse', married: true, affinity: clamp((r.affinity ?? 75) + 12, 0, 100) }
          : r
      ),
    };
  }

  // 5. Organic child birth / adoption
  if (eventId.startsWith('arc_family_child__') && choiceId === 'arc_child_welcome' && state.age >= MIN_MARRIAGE_AGE) {
    const childName = decodeURIComponent(eventId.split('__')[1] ?? 'Heir');
    if (state.relationships.some((r) => r.name === childName)) return state;
    return {
      ...state,
      relationships: [
        ...state.relationships,
        {
          id: `rel_child_${state.currentYear}_${state.relationships.length}`,
          name: childName,
          role: 'Child',
          species: state.speciesId === 'human' ? 'Human' : state.speciesId,
          affinity: 88,
          age: 0,
          alive: true,
          birthYear: state.currentYear,
          isChild: true,
        },
      ],
    };
  }

  // 6. Divorce / Reconciliation
  if (eventId.startsWith('arc_divorce__')) {
    const targetId = decodeURIComponent(eventId.split('__')[1] ?? '');
    if (choiceId === 'arc_divorce_reconcile') {
      return {
        ...state,
        relationships: state.relationships.map((r) =>
          r.id === targetId ? { ...r, affinity: clamp((r.affinity ?? 35) + 28, 0, 100) } : r
        ),
      };
    }
    if (choiceId === 'arc_divorce_split') {
      const splitLoss = state.credits > 0 ? Math.round(state.credits * 0.4) : 0;
      return {
        ...state,
        credits: state.credits - splitLoss,
        relationships: state.relationships.map((r) =>
          r.id === targetId ? afterInteraction(state, { ...r, role: 'Ex-Spouse', married: false, affinity: 22 }, 'breakup', 'Your marriage ended.') : r
        ),
      };
    }
  }

  // 7. Career defining moment merit boost (feeds into Apex Rank 14–20 pipeline!)
  if (eventId.startsWith('arc_career_moment_')) {
    return {
      ...state,
      promotionMerit: clamp((state.promotionMerit ?? 0) + 14, 0, 100),
    };
  }

  return state;
}

/**
 * Lets players appoint an adult child (age >= 18) to a real dynasty support role:
 * Fleet Officer, Business Partner, or Political Aide.
 */
export function appointAdultChildToDynastyRole(
  state: CharacterState,
  childId: string,
  role: DynastyChildRole
): { state: CharacterState; success: boolean; message: string } {
  const meta = DYNASTY_ROLE_META[role];
  const child = state.relationships.find((r) => r.id === childId);
  if (!child || child.alive === false) {
    return { state, success: false, message: 'Living family member not found.' };
  }
  if ((child.age ?? 0) < meta.minAge) {
    return { state, success: false, message: `${child.name} must be at least Age ${meta.minAge}.` };
  }
  const tag = `[DYNASTY_ROLE:${role}]`;
  const updated = state.relationships.map((r) =>
    r.id === childId ? { ...r, occupation: meta.label, loreBio: `${tag} Serving as ${meta.label}` } : r
  );
  const entry = {
    id: makeLogId('dynasty_role', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life' as const,
    title: `Dynasty Appointment: ${child.name}`,
    body: `Appointed your adult heir ${child.name} as ${meta.label} (${meta.shortBonus}).`,
  };
  return {
    success: true,
    message: `${child.name} appointed as ${meta.label}.`,
    state: {
      ...state,
      relationships: updated,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function tickDynastyRolesOnAgeUp(state: CharacterState): CharacterState {
  if (!state.alive) return state;
  let bonusCredits = 0;
  let bonusRep = 0;
  for (const rel of state.relationships ?? []) {
    if (rel.alive === false || !rel.loreBio) continue;
    const match = rel.loreBio.match(/\[DYNASTY_ROLE:(fleet_officer|business_partner|political_aide)\]/);
    if (!match) continue;
    const meta = DYNASTY_ROLE_META[match[1] as DynastyChildRole];
    bonusCredits += meta.annualCredits;
    bonusRep += meta.annualRep;
  }
  if (bonusCredits === 0 && bonusRep === 0) return state;
  const nextRep = { ...state.factionRep };
  if (bonusRep > 0) {
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + bonusRep, -100, 100);
  }
  return {
    ...state,
    credits: state.credits + bonusCredits,
    peakCredits: Math.max(state.peakCredits ?? 0, state.credits + bonusCredits),
    factionRep: nextRep,
  };
}
