import youthDataJson from '../data/youth_adventures.json';
import type { CharacterState, CharacterStats, ChronicleEntry, RelationshipRecord } from './types';

export type YouthStageId = 'cradle' | 'youngling' | 'padawan_crew' | 'coming_of_age';

export interface YouthStageDef {
  id: YouthStageId;
  minAge: number;
  maxAge: number;
  title: string;
  tagline: string;
  accentHex: string;
  drillTitle: string;
  drillSubtitle: string;
  drillSpeed: number;
  drillStat: keyof CharacterStats;
  drillCredits: number;
}

export interface YouthKeepsakeDef {
  id: string;
  name: string;
  icon: 'rocket' | 'heart' | 'wrench' | 'sparkles' | 'shield';
  tagline: string;
  bonusSummary: string;
  statBonus: Partial<CharacterStats>;
  creditsBonus?: number;
  forceBonus?: number;
}

export interface YouthClubDef {
  id: string;
  name: string;
  subtitle: string;
  minAge: number;
  requiresForceSensitive?: boolean;
  accentHex: string;
  annualStats: Partial<CharacterStats>;
  annualCredits: number;
  annualForce?: number;
}

export interface YouthCaperChoiceDef {
  id: string;
  label: string;
  hint: string;
  checkStat?: keyof CharacterStats;
  difficulty?: number;
  successText: string;
  failText?: string;
  statDelta: Partial<CharacterStats>;
  failStatDelta?: Partial<CharacterStats>;
  creditsDelta?: number;
  forceBonus?: number;
  treasure?: string;
  makeFriend?: boolean;
  makeCrush?: boolean;
}

export interface YouthCaperDef {
  id: string;
  minAge: number;
  maxAge: number;
  title: string;
  category: string;
  prompt: string;
  choices: YouthCaperChoiceDef[];
}

export interface YouthRiteDef {
  id: string;
  title: string;
  badge: string;
  subtitle: string;
  requiresForceSensitive?: boolean;
  accentHex: string;
  statBonus: Partial<CharacterStats>;
  creditsBonus: number;
  forceBonus?: number;
  treasure: string;
}

interface YouthCatalogFile {
  stages: YouthStageDef[];
  keepsakes: YouthKeepsakeDef[];
  clubs: YouthClubDef[];
  capers: YouthCaperDef[];
  ritesOfPassage: YouthRiteDef[];
}

export type YouthJourneyState = NonNullable<CharacterState['youthJourney']>;

export interface YouthActionResult {
  state: CharacterState;
  success: boolean;
  headline: string;
  narrative: string;
  rewardSummary: string;
  tone: 'confirm' | 'force' | 'credits' | 'promote' | 'alert';
}

const YOUTH_CATALOG = youthDataJson as YouthCatalogFile;

export const YOUTH_STAGES: YouthStageDef[] = YOUTH_CATALOG.stages;
export const YOUTH_KEEPSAKES: YouthKeepsakeDef[] = YOUTH_CATALOG.keepsakes;
export const YOUTH_CLUBS: YouthClubDef[] = YOUTH_CATALOG.clubs;
export const YOUTH_CAPERS: YouthCaperDef[] = YOUTH_CATALOG.capers;
export const YOUTH_RITES: YouthRiteDef[] = YOUTH_CATALOG.ritesOfPassage;

const FRIEND_NAMES = [
  'Bex Tano',
  'Milo Vane',
  'Sora Kestrel',
  'Dax Ordo',
  'Lira Senn',
  'Renn Solis',
  'Kira Valen',
  'Tovin Marek',
];
const FRIEND_SPECIES = ['Human', "Twi'lek", 'Togruta', 'Rodian', 'Zabrak', 'Mirialan', 'Chiss'];

function clampStat(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

function applyStatDelta(stats: CharacterStats, delta: Partial<CharacterStats>): CharacterStats {
  return {
    health: clampStat(stats.health + (delta.health ?? 0)),
    morale: clampStat(stats.morale + (delta.morale ?? 0)),
    intellect: clampStat(stats.intellect + (delta.intellect ?? 0)),
    combat: clampStat(stats.combat + (delta.combat ?? 0)),
    charisma: clampStat(stats.charisma + (delta.charisma ?? 0)),
  };
}

function formatStatRewards(
  delta: Partial<CharacterStats>,
  creditsDelta = 0,
  forceBonus = 0,
  extraTags: string[] = []
): string {
  const parts: string[] = [];
  if (delta.health) parts.push(`${delta.health > 0 ? '+' : ''}${delta.health} Health`);
  if (delta.morale) parts.push(`${delta.morale > 0 ? '+' : ''}${delta.morale} Morale`);
  if (delta.intellect) parts.push(`${delta.intellect > 0 ? '+' : ''}${delta.intellect} Intellect`);
  if (delta.combat) parts.push(`${delta.combat > 0 ? '+' : ''}${delta.combat} Combat`);
  if (delta.charisma) parts.push(`${delta.charisma > 0 ? '+' : ''}${delta.charisma} Charisma`);
  if (forceBonus > 0) parts.push(`+${forceBonus} Force`);
  if (creditsDelta > 0) parts.push(`+${creditsDelta.toLocaleString()} cr`);
  for (const tag of extraTags) {
    if (tag) parts.push(tag);
  }
  return parts.join(' · ') || 'Memory forged';
}

function prependLog(
  state: CharacterState,
  title: string,
  body: string,
  type: ChronicleEntry['type'] = 'life'
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: `youth_${state.age}_${state.currentYear}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return [entry, ...(state.chronicle ?? [])].slice(0, 120);
}

export function ensureYouthJourneyState(state: CharacterState): YouthJourneyState {
  const existing = state.youthJourney;
  return {
    firstKeepsakeId: existing?.firstKeepsakeId ?? null,
    clubId: existing?.clubId ?? null,
    treasures: Array.isArray(existing?.treasures) ? [...existing.treasures] : [],
    completedCaperIds: Array.isArray(existing?.completedCaperIds)
      ? [...existing.completedCaperIds]
      : [],
    caperPlayedAge: existing?.caperPlayedAge ?? null,
    drillPlayedAge: existing?.drillPlayedAge ?? null,
    drillBestTier: existing?.drillBestTier ?? 'none',
    drillWins: existing?.drillWins ?? 0,
    riteCompletedId: existing?.riteCompletedId ?? null,
    riteBadgeTitle: existing?.riteBadgeTitle ?? null,
  };
}

export function getYouthStageForAge(age: number): YouthStageDef {
  const clamped = Math.max(0, Math.min(16, Math.floor(age)));
  return (
    YOUTH_STAGES.find((s) => clamped >= s.minAge && clamped <= s.maxAge) ??
    YOUTH_STAGES[YOUTH_STAGES.length - 1]
  );
}

export function getYouthClubById(clubId: string | null | undefined): YouthClubDef | undefined {
  if (!clubId) return undefined;
  return YOUTH_CLUBS.find((c) => c.id === clubId);
}

export function getAvailableCapersForState(state: CharacterState): YouthCaperDef[] {
  const journey = ensureYouthJourneyState(state);
  const completed = new Set(journey.completedCaperIds);
  const stagePool = YOUTH_CAPERS.filter((c) => state.age >= c.minAge && state.age <= c.maxAge);
  const fresh = stagePool.filter((c) => !completed.has(c.id));
  const pool = fresh.length > 0 ? fresh : stagePool;
  // Deterministic 2-caper daily spread per age so choices feel fresh each year
  if (pool.length <= 2) return pool;
  const seed = Math.abs((state.age * 7 + (state.currentYear || 0) + state.name.length * 3) % pool.length);
  const first = pool[seed % pool.length];
  const second = pool[(seed + 1) % pool.length];
  return first.id === second.id ? [first] : [first, second];
}

export function selectYouthFirstKeepsake(
  state: CharacterState,
  keepsakeId: string
): YouthActionResult {
  const journey = ensureYouthJourneyState(state);
  const item = YOUTH_KEEPSAKES.find((k) => k.id === keepsakeId);
  if (!item) {
    return {
      state,
      success: false,
      headline: 'Keepsake Not Found',
      narrative: 'That childhood keepsake is unavailable.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (journey.firstKeepsakeId) {
    return {
      state,
      success: false,
      headline: 'First Keepsake Already Chosen',
      narrative: 'You already chose your cherished childhood keepsake.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  const nextStats = applyStatDelta(state.stats, item.statBonus);
  const creditsDelta = item.creditsBonus ?? 0;
  const forceBonus = state.forceSensitive ? (item.forceBonus ?? 0) : 0;
  const treasures = journey.treasures.includes(item.name)
    ? journey.treasures
    : [...journey.treasures, item.name];

  const nextState: CharacterState = {
    ...state,
    stats: nextStats,
    credits: state.credits + creditsDelta,
    forceLevel: clampStat(state.forceLevel + forceBonus),
    youthJourney: {
      ...journey,
      firstKeepsakeId: item.id,
      treasures,
    },
    chronicle: prependLog(
      state,
      `Childhood Keepsake: ${item.name}`,
      `${item.tagline} You tuck it into your satchel—a talisman that stays with you into adulthood.`,
      'milestone'
    ),
  };

  return {
    state: nextState,
    success: true,
    headline: `Kept: ${item.name}`,
    narrative: item.tagline,
    rewardSummary: formatStatRewards(item.statBonus, creditsDelta, forceBonus, ['Saved in Satchel']),
    tone: forceBonus > 0 ? 'force' : 'confirm',
  };
}

export function joinYouthClub(state: CharacterState, clubId: string): YouthActionResult {
  const journey = ensureYouthJourneyState(state);
  const club = YOUTH_CLUBS.find((c) => c.id === clubId);
  if (!club) {
    return {
      state,
      success: false,
      headline: 'Club Not Found',
      narrative: 'That youth crew is unavailable.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (state.age < club.minAge) {
    return {
      state,
      success: false,
      headline: `Unlocks at Age ${club.minAge}`,
      narrative: `Wait until age ${club.minAge} to join ${club.name}.`,
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (club.requiresForceSensitive && !state.forceSensitive) {
    return {
      state,
      success: false,
      headline: 'Force Sensitivity Required',
      narrative: 'Only Force-sensitive younglings are invited to this circle.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  const nextState: CharacterState = {
    ...state,
    stats: applyStatDelta(state.stats, { morale: 3 }),
    youthJourney: {
      ...journey,
      clubId: club.id,
    },
    chronicle: prependLog(
      state,
      `Joined Youth Crew: ${club.name}`,
      `${club.subtitle}. You now earn annual crew growth and pocket credits while growing up!`,
      'life'
    ),
  };

  return {
    state: nextState,
    success: true,
    headline: `Joined ${club.name}`,
    narrative: club.subtitle,
    rewardSummary: formatStatRewards(club.annualStats, club.annualCredits, club.annualForce ?? 0, [
      'Annual Crew Bonus',
    ]),
    tone: 'promote',
  };
}

function buildYouthPeerRelationship(
  state: CharacterState,
  isCrush: boolean,
  rng: () => number
): RelationshipRecord {
  const existingNames = new Set((state.relationships ?? []).map((r) => r.name));
  const pool = FRIEND_NAMES.filter((n) => !existingNames.has(n));
  const pickList = pool.length > 0 ? pool : FRIEND_NAMES;
  const name = pickList[Math.floor(rng() * pickList.length)] ?? 'Bex Tano';
  const species = FRIEND_SPECIES[Math.floor(rng() * FRIEND_SPECIES.length)] ?? 'Human';
  const id = `youth_peer_${state.age}_${Math.floor(rng() * 100000)}`;
  return {
    id,
    name,
    role: isCrush ? 'First Crush' : 'Childhood Best Friend',
    species,
    affinity: isCrush ? 82 : 78,
    age: state.age,
    relationTitle: isCrush ? 'Teen Romance' : 'Childhood Friend',
    loreBio: isCrush
      ? `Met under twilight holofilms at age ${state.age} on ${state.homeworld}.`
      : `Became inseparable partners-in-mischief at age ${state.age} on ${state.homeworld}.`,
  };
}

export function resolveYouthCaperChoice(
  state: CharacterState,
  caperId: string,
  choiceId: string,
  rng: () => number = Math.random
): YouthActionResult {
  const journey = ensureYouthJourneyState(state);
  if (journey.caperPlayedAge === state.age) {
    return {
      state,
      success: false,
      headline: 'Already Explored This Year',
      narrative: 'Age up one year to unlock your next childhood adventure!',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  const caper = YOUTH_CAPERS.find((c) => c.id === caperId);
  const choice = caper?.choices.find((ch) => ch.id === choiceId);
  if (!caper || !choice) {
    return {
      state,
      success: false,
      headline: 'Adventure Unavailable',
      narrative: 'Could not resolve that childhood choice.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  let succeeded = true;
  if (choice.checkStat && typeof choice.difficulty === 'number') {
    const statVal = state.stats[choice.checkStat] ?? 20;
    const roll = statVal + Math.floor(rng() * 34);
    succeeded = roll >= choice.difficulty;
  }

  const appliedDelta = succeeded ? choice.statDelta : (choice.failStatDelta ?? { morale: 1 });
  const creditsDelta = succeeded ? (choice.creditsDelta ?? 0) : 0;
  const forceBonus = succeeded && state.forceSensitive ? (choice.forceBonus ?? 0) : 0;
  const nextStats = applyStatDelta(state.stats, appliedDelta);

  const treasures = [...journey.treasures];
  const extraTags: string[] = [];
  if (succeeded && choice.treasure && !treasures.includes(choice.treasure)) {
    treasures.push(choice.treasure);
    extraTags.push(`Keepsake: ${choice.treasure}`);
  }

  let nextRelationships = state.relationships ?? [];
  let peerNote = '';
  if (succeeded && (choice.makeFriend || choice.makeCrush)) {
    const alreadyHasRole = nextRelationships.some(
      (r) => r.role === (choice.makeCrush ? 'First Crush' : 'Childhood Best Friend')
    );
    if (!alreadyHasRole) {
      const peer = buildYouthPeerRelationship(state, Boolean(choice.makeCrush), rng);
      nextRelationships = [peer, ...nextRelationships];
      extraTags.push(`${peer.role}: ${peer.name}`);
      peerNote = ` ${peer.name} (${peer.species}) is now in your Life Bonds!`;
    } else {
      nextRelationships = nextRelationships.map((r) =>
        r.role === (choice.makeCrush ? 'First Crush' : 'Childhood Best Friend')
          ? { ...r, affinity: Math.min(100, r.affinity + 12) }
          : r
      );
      extraTags.push('+12 Peer Bond');
    }
  }

  const narrative = `${succeeded ? choice.successText : (choice.failText ?? choice.successText)}${peerNote}`;
  const completedCaperIds = journey.completedCaperIds.includes(caper.id)
    ? journey.completedCaperIds
    : [...journey.completedCaperIds, caper.id];

  const nextState: CharacterState = {
    ...state,
    stats: nextStats,
    credits: state.credits + creditsDelta,
    forceLevel: clampStat(state.forceLevel + forceBonus),
    relationships: nextRelationships,
    youthJourney: {
      ...journey,
      treasures,
      completedCaperIds,
      caperPlayedAge: state.age,
    },
    chronicle: prependLog(
      state,
      `${caper.title}${succeeded ? '' : ' (Scrappy Attempt)'}`,
      narrative,
      succeeded ? 'event' : 'life'
    ),
  };

  return {
    state: nextState,
    success: succeeded,
    headline: succeeded ? caper.title : `${caper.title} — Close Call!`,
    narrative,
    rewardSummary: formatStatRewards(appliedDelta, creditsDelta, forceBonus, extraTags),
    tone: forceBonus > 0 ? 'force' : creditsDelta > 0 ? 'credits' : succeeded ? 'confirm' : 'alert',
  };
}

export function resolveYouthReflexDrill(
  state: CharacterState,
  cursorPos: number
): YouthActionResult {
  const journey = ensureYouthJourneyState(state);
  if (journey.drillPlayedAge === state.age && journey.drillBestTier === 'gold') {
    return {
      state,
      success: false,
      headline: 'Gold Drill Completed This Year',
      narrative: 'You already aced your yearly reflex drill with Gold! Age up for the next round.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  const stage = getYouthStageForAge(state.age);
  const distFromCenter = Math.abs(cursorPos - 0.5);
  const tier: 'gold' | 'silver' | 'standard' =
    distFromCenter <= 0.11 ? 'gold' : distFromCenter <= 0.22 ? 'silver' : 'standard';

  const statGain = tier === 'gold' ? 4 : tier === 'silver' ? 2 : 1;
  const moraleGain = tier === 'gold' ? 5 : tier === 'silver' ? 3 : 1;
  const creditsGain =
    tier === 'gold'
      ? stage.drillCredits
      : tier === 'silver'
        ? Math.round(stage.drillCredits * 0.75)
        : Math.round(stage.drillCredits * 0.4);

  const delta: Partial<CharacterStats> = {
    [stage.drillStat]: statGain,
    morale: moraleGain,
  };
  const forceBonus = tier === 'gold' && state.forceSensitive ? 2 : 0;

  const tierRank = { none: 0, standard: 1, silver: 2, gold: 3 };
  const nextBestTier =
    tierRank[tier] > tierRank[journey.drillBestTier] ? tier : journey.drillBestTier;

  const headline =
    tier === 'gold'
      ? `GOLD PERFECT! ${stage.drillTitle}`
      : tier === 'silver'
        ? `Great Timing! ${stage.drillTitle}`
        : `Good Practice — ${stage.drillTitle}`;
  const narrative =
    tier === 'gold'
      ? `Bullseye right in the gold ring! Everyone watching at age ${state.age} goes wild.`
      : tier === 'silver'
        ? `Sharp reflexes! You nail a clean run and sharpen your coordination.`
        : `A little early or late, but every practice round builds real grit.`;

  const nextState: CharacterState = {
    ...state,
    stats: applyStatDelta(state.stats, delta),
    credits: state.credits + creditsGain,
    forceLevel: clampStat(state.forceLevel + forceBonus),
    youthJourney: {
      ...journey,
      drillPlayedAge: state.age,
      drillBestTier: nextBestTier,
      drillWins: journey.drillWins + (tier === 'gold' && journey.drillBestTier !== 'gold' ? 1 : 0),
    },
    chronicle: prependLog(state, headline, narrative, 'life'),
  };

  return {
    state: nextState,
    success: true,
    headline,
    narrative,
    rewardSummary: formatStatRewards(delta, creditsGain, forceBonus),
    tone: tier === 'gold' ? 'promote' : 'confirm',
  };
}

export function completeYouthRiteOfPassage(
  state: CharacterState,
  riteId: string
): YouthActionResult {
  const journey = ensureYouthJourneyState(state);
  const rite = YOUTH_RITES.find((r) => r.id === riteId);
  if (!rite) {
    return {
      state,
      success: false,
      headline: 'Rite Not Found',
      narrative: 'That Coming-of-Age Rite is unavailable.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (state.age < 15 || state.age > 16) {
    return {
      state,
      success: false,
      headline: 'Available at Ages 15–16',
      narrative: 'Your Coming-of-Age Rite of Passage unlocks at age 15.',
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (journey.riteCompletedId) {
    return {
      state,
      success: false,
      headline: 'Rite Already Completed',
      narrative: `You already earned your ${journey.riteBadgeTitle ?? 'Coming-of-Age'} honor!`,
      rewardSummary: '',
      tone: 'alert',
    };
  }
  if (rite.requiresForceSensitive && !state.forceSensitive) {
    return {
      state,
      success: false,
      headline: 'Force Sensitivity Required',
      narrative: 'The Kyber Gathering requires innate Force sensitivity.',
      rewardSummary: '',
      tone: 'alert',
    };
  }

  const forceBonus = state.forceSensitive ? (rite.forceBonus ?? 0) : 0;
  const treasures = journey.treasures.includes(rite.treasure)
    ? journey.treasures
    : [...journey.treasures, rite.treasure];

  const nextState: CharacterState = {
    ...state,
    stats: applyStatDelta(state.stats, rite.statBonus),
    credits: state.credits + rite.creditsBonus,
    forceLevel: clampStat(state.forceLevel + forceBonus),
    youthJourney: {
      ...journey,
      riteCompletedId: rite.id,
      riteBadgeTitle: rite.badge,
      treasures,
    },
    chronicle: prependLog(
      state,
      `Coming-of-Age Rite: ${rite.title}`,
      `${rite.subtitle} You emerge into young adulthood bearing the permanent title "${rite.badge}" and ${rite.creditsBonus.toLocaleString()} starting credits!`,
      'milestone'
    ),
  };

  return {
    state: nextState,
    success: true,
    headline: `Rite Complete: ${rite.badge}!`,
    narrative: rite.subtitle,
    rewardSummary: formatStatRewards(rite.statBonus, rite.creditsBonus, forceBonus, [
      `Keepsake: ${rite.treasure}`,
    ]),
    tone: forceBonus > 0 ? 'force' : 'promote',
  };
}

/**
 * Called by ageUpYear() during childhood (ages 1-16) to grant Youth Club annual bonuses
 * and milestone chapter unlock chronicle entries.
 */
export function getAnnualYouthClubProgression(
  state: CharacterState,
  nextAge: number
): {
  statDelta: Partial<CharacterStats>;
  creditsDelta: number;
  forceDelta: number;
  milestoneEntry: { title: string; text: string } | null;
} {
  const journey = ensureYouthJourneyState(state);
  const club = nextAge <= 17 ? getYouthClubById(journey.clubId) : undefined;
  const statDelta: Partial<CharacterStats> = club ? { ...club.annualStats } : {};
  const creditsDelta = club ? club.annualCredits : 0;
  const forceDelta = club && state.forceSensitive ? (club.annualForce ?? 0) : 0;

  let milestoneEntry: { title: string; text: string } | null = null;
  if (nextAge === 4) {
    milestoneEntry = {
      title: 'New Childhood Chapter: Youngling Years (Ages 4–7)',
      text: 'You outgrow the nursery! Scrapyard adventures, training-stick spars, courtyard holo-games, and childhood friendships are now open.',
    };
  } else if (nextAge === 8) {
    milestoneEntry = {
      title: 'New Childhood Chapter: Academy & Street Crew (Ages 8–12)',
      text: 'You are ready for junk-droid derbies, Beggar’s Canyon flight sims, secret ruins, and joining a local Youth Crew!',
    };
  } else if (nextAge === 13) {
    milestoneEntry = {
      title: 'New Childhood Chapter: Teen Rebel & Prodigy (Ages 13–16)',
      text: 'Underground swoop sprints, twilight holofilm crushes, dockside apprentice gigs, and your Coming-of-Age Rite await!',
    };
  } else if (nextAge === 15 && !journey.riteCompletedId) {
    milestoneEntry = {
      title: 'Coming-of-Age Rite of Passage Unlocked!',
      text: 'At age 15, open your Growing Up Hub on the Story tab to complete your signature Coming-of-Age Rite for permanent stats, a title, and starting credits.',
    };
  }

  return { statDelta, creditsDelta, forceDelta, milestoneEntry };
}
