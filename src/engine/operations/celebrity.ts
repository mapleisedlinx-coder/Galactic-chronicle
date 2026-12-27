import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { spendActionPoint } from '../actionPoints';
import type {
  CelebrityFameState,
  CelebritySponsorshipId,
  CelebrityVentureId,
  CharacterState,
} from '../types';
import { AGE_GATES } from '../ageAndRoleGates';
import { applyScaledStatMods } from '../statGrowth';
import { makeChronicle } from './results';
import type { SystemActionResult } from './results';

// ============================================================================
// #6 GALACTIC HOLODRAMA CELEBRITY, SPORTS & HIGH-SOCIETY FAME
// ============================================================================
export interface CelebritySponsorshipDef {
  id: CelebritySponsorshipId;
  brandName: string;
  minFame: number;
  annualPayout: number;
  flavor: string;
}

export const CELEBRITY_SPONSORSHIPS_CATALOG: CelebritySponsorshipDef[] = [
  {
    id: 'corellian_engineering',
    brandName: 'Corellian Engineering Corp',
    minFame: 20,
    annualPayout: 4800,
    flavor: 'Holo-billboard ambassador for Corellian starships and swoop engines.',
  },
  {
    id: 'sorosuub_luxury',
    brandName: 'SoroSuub Luxury Holo-Line',
    minFame: 45,
    annualPayout: 11500,
    flavor: 'Core-World lifestyle endorsements across Naboo, Alderaan, and Coruscant.',
  },
  {
    id: 'coruscant_opera_patron',
    brandName: 'Galaxies Opera House Patronage',
    minFame: 68,
    annualPayout: 21000,
    flavor: 'VIP private-box sponsorship alongside Senators and Corporate Moguls.',
  },
  {
    id: 'holonet_prime_brand',
    brandName: 'Galactic HoloNet Prime Headliner',
    minFame: 85,
    annualPayout: 36000,
    flavor: 'Sector-wide prime-time syndication deal beamed to trillions of households.',
  },
];

export function ensureCelebrityState(state: CharacterState): CelebrityFameState {
  if (state.celebrity) return state.celebrity;
  return {
    fame: 0,
    holoNetFollowers: 0,
    specialty: 'Unannounced Talent',
    activeSponsorshipId: null,
    productionsCompleted: 0,
    sportsVictories: 0,
    galasHosted: 0,
  };
}

export function performCelebrityVenture(
  state: CharacterState,
  ventureId: CelebrityVentureId,
  rng: RngFn = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.CELEBRITY_STARDOM) {
    return { state, success: false, message: 'Public HoloNet stardom & pro leagues require Age 16+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot attend public productions while imprisoned.' };
  }
  const apPrecheck = spendActionPoint(state, `celebrity:${ventureId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const celeb = ensureCelebrityState(state);
  if (celeb.lastVentureYear === state.currentYear) {
    return { state, success: false, message: 'Already headlined a public venture this year.' };
  }

  const ventureCfg: Record<
    CelebrityVentureId,
    {
      label: string;
      specialty: string;
      cost: number;
      stat: 'charisma' | 'combat';
      basePayout: number;
      fameGain: number;
      followerGain: number;
      healthCost: number;
    }
  > = {
    holodrama_role: {
      label: 'Star in Core-World Holodrama',
      specialty: 'Holodrama Star',
      cost: 800,
      stat: 'charisma',
      basePayout: 5400,
      fameGain: 12,
      followerGain: 65000,
      healthCost: 0,
    },
    huttball_match: {
      label: 'Compete in Nar Shaddaa Huttball',
      specialty: 'Huttball Pro',
      cost: 500,
      stat: 'combat',
      basePayout: 7200,
      fameGain: 14,
      followerGain: 80000,
      healthCost: 6,
    },
    shockboxing_bout: {
      label: 'Fight in Galactic Shockboxing Ring',
      specialty: 'Shockboxing Champion',
      cost: 500,
      stat: 'combat',
      basePayout: 9500,
      fameGain: 15,
      followerGain: 72000,
      healthCost: 9,
    },
    coruscant_gala: {
      label: 'Host Coruscant Opera Charity Gala',
      specialty: 'High-Society Icon',
      cost: 4500,
      stat: 'charisma',
      basePayout: 2000,
      fameGain: 18,
      followerGain: 110000,
      healthCost: 0,
    },
  };

  const cfg = ventureCfg[ventureId];
  if (state.credits < cfg.cost) {
    return { state, success: false, message: `Requires ${cfg.cost.toLocaleString()} credits upfront.` };
  }

  const statVal = cfg.stat === 'charisma' ? state.stats.charisma : state.stats.combat;
  const hitSuccess = statVal + celeb.fame * 0.25 + rng() * 35 >= 62;
  const payout = hitSuccess
    ? Math.round(cfg.basePayout * (1 + celeb.fame / 120))
    : Math.round(cfg.basePayout * 0.35);
  const fameDelta = hitSuccess ? cfg.fameGain : Math.max(3, Math.round(cfg.fameGain * 0.35));
  const followersDelta = hitSuccess ? cfg.followerGain + celeb.fame * 2500 : Math.round(cfg.followerGain * 0.3);

  const nextCredits = Math.max(0, state.credits - cfg.cost + payout);
  const nextFame = clamp(celeb.fame + fameDelta, 0, 100);
  const nextFollowers = celeb.holoNetFollowers + followersDelta;

  const title = hitSuccess ? `HoloNet Sensation: ${cfg.label}` : `Mixed Reviews: ${cfg.label}`;
  const body = hitSuccess
    ? `Your performance captivated the Core Worlds! Earned ${payout.toLocaleString()} cr, +${fameDelta} Fame (${nextFame}/100), and +${followersDelta.toLocaleString()} HoloNet followers.`
    : `Critics were divided on ${cfg.label}, though your name still trended across HoloNet feeds (+${fameDelta} Fame, +${payout.toLocaleString()} cr).`;

  const scaled = applyScaledStatMods(apPrecheck.state, {
    health: -cfg.healthCost,
    morale: hitSuccess ? 8 : 1,
    charisma: cfg.stat === 'charisma' ? 2 : 1,
    combat: cfg.stat === 'combat' ? 2 : 0,
  });

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: {
      ...scaled.stats,
      health: Math.max(1, scaled.stats.health),
    },
    statProgress: scaled.statProgress,
    celebrity: {
      ...celeb,
      fame: nextFame,
      holoNetFollowers: nextFollowers,
      specialty: cfg.specialty,
      productionsCompleted: celeb.productionsCompleted + (ventureId === 'holodrama_role' ? 1 : 0),
      sportsVictories:
        celeb.sportsVictories +
        ((ventureId === 'huttball_match' || ventureId === 'shockboxing_bout') && hitSuccess ? 1 : 0),
      galasHosted: celeb.galasHosted + (ventureId === 'coruscant_gala' ? 1 : 0),
      lastVentureYear: state.currentYear,
    },
    chronicle: prependChronicle(makeChronicle(state, 'celeb_op', hitSuccess ? 'milestone' : 'life', title, body), state.chronicle),
  };

  return { state: nextState, success: true, message: title };
}

export function signCelebritySponsorship(
  state: CharacterState,
  sponsorshipId: CelebritySponsorshipId
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot sign endorsement contracts while imprisoned.' };
  if (state.age < AGE_GATES.CELEBRITY_STARDOM) {
    return { state, success: false, message: 'HoloNet endorsement contracts require Age 16+.' };
  }
  const celeb = ensureCelebrityState(state);
  const def = CELEBRITY_SPONSORSHIPS_CATALOG.find((s) => s.id === sponsorshipId);
  if (!def) return { state, success: false, message: 'Unknown sponsorship.' };
  if (celeb.fame < def.minFame) {
    return { state, success: false, message: `Requires ${def.minFame}+ Fame (current: ${celeb.fame}).` };
  }
  const nextState: CharacterState = {
    ...state,
    celebrity: {
      ...celeb,
      activeSponsorshipId: def.id,
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'celeb_spon',
        'milestone',
        `Signed Endorsement: ${def.brandName}`,
        `Signed an annual HoloNet sponsorship with ${def.brandName} paying +${def.annualPayout.toLocaleString()} credits every year.`
      ), state.chronicle),
  };
  return {
    state: nextState,
    success: true,
    message: `Signed with ${def.brandName} (+${def.annualPayout.toLocaleString()} cr/yr).`,
  };
}
