import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { makeUniqueChronicleId } from '../chronicleIds';
import type {
  CareerAuthorityTrack,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  SupremacyGalaxyReaction,
  SupremacyReactionKind,
  SupremacyRoleCard,
  SupremacyStage,
  SupremacyThronePerks,
  SupremacyTrackProfile,
} from '../types';
import {
  TIER_ROMAN_NUMERALS,
  classifyCareerAuthorityTrack,
  getTierAuthorityProfile,
} from './authority';
import { findJobInStateOrCatalog } from './registry';
import { ensureGalacticTimelineState } from './timeline';
import { governingAppointment } from './historicalAuthority';

/** Canonical Tier 14/15 Supremacy constants used across engine & UI. */
export const SUPREMACY_THRESHOLD_TIER = 14;
export const SUPREMACY_TIER = 15;
export const SUPREMACY_APEX_TIER = 20;
export const SUPREMACY_MILESTONES: readonly number[] = [15, 16, 18, 20] as const;



function resolveTrackCategory(state: CharacterState, catalog: GameCatalog): CareerAuthorityTrack {
  const job = findJobInStateOrCatalog(state, catalog, state.currentJobId);
  if (job) {
    return classifyCareerAuthorityTrack(job).trackCategory;
  }
  const fac = state.factionId.toLowerCase();
  if (/(hutt|crimson|pyke|black_sun|bounty|syndicate|cartel)/.test(fac)) return 'underworld';
  if (/(jedi|sith|force)/.test(fac)) return 'force';
  if (/(republic|empire|first_order|resistance|rebel|cis|senate|new_republic)/.test(fac)) {
    return state.forceSensitive && state.forceLevel >= 55 ? 'force' : 'political';
  }
  if (/(mandalor|fleet|chiss)/.test(fac)) return 'military';
  return 'corporate_science';
}

export function getSupremacyMilestoneForTier(rankTier: number): number | null {
  if (rankTier < SUPREMACY_TIER) return null;
  let reached: number = SUPREMACY_MILESTONES[0];
  for (const m of SUPREMACY_MILESTONES) {
    if (rankTier >= m) reached = m;
  }
  return reached;
}

export function getSupremacyBonusApForTier(rankTier: number): number {
  if (rankTier >= 18) return 2;
  if (rankTier >= SUPREMACY_TIER) return 1;
  return 0;
}

export function getSupremacyTrackProfile(
  trackCategory: CareerAuthorityTrack,
  forceAlignment = 0
): SupremacyTrackProfile {
  const isDarkForce = forceAlignment <= -25;
  switch (trackCategory) {
    case 'political':
      return {
        trackCategory: 'political',
        trackLabel: 'Senate & Executive',
        seatName: 'Supreme Chancellery',
        sovereignTitle: isDarkForce ? 'Imperial Sovereign' : 'Supreme Chancellor of the Galaxy',
        apexTitle: isDarkForce ? 'Eternal Galactic Emperor' : 'Eternal Sovereign of the Concord',
        heirTitleBase: 'Heir to the Chancellery',
        heirTitleApex: 'First Scion of the Galactic Throne',
        stipendName: 'Chancellery Treasury Grant',
        baseStipendT15: 14000,
        stipendStepPerTier: 6200,
        accentHex: '#38BDF8',
        roleMeaning:
          'You hold executive command over galactic law, treaties, and sector budgets. Decrees reshape whole factions instead of single districts.',
      };
    case 'military':
      return {
        trackCategory: 'military',
        trackLabel: 'High Command & Fleet',
        seatName: 'Supreme War Seat',
        sovereignTitle: 'Grand Marshal of the Galaxy',
        apexTitle: 'Eternal Warlord-Sovereign',
        heirTitleBase: 'Scion of High Command',
        heirTitleApex: 'Crown Commander of the Armadas',
        stipendName: 'Admiralty War Levy',
        baseStipendT15: 16000,
        stipendStepPerTier: 6400,
        accentHex: '#E0A43E',
        roleMeaning:
          'Every loyal fleet and sector garrison answers to your bridge. Your orders decide border wars, break sieges, and exact war levies from rival systems.',
      };
    case 'force':
      return {
        trackCategory: 'force',
        trackLabel: isDarkForce ? 'Dark Sanctum & Sith' : 'Force Order & Council',
        seatName: isDarkForce ? 'Obsidian Citadel' : 'High Sanctum Seat',
        sovereignTitle: isDarkForce ? 'Dark Lord Sovereign' : 'Transcendent Grand Master',
        apexTitle: isDarkForce ? 'Immortal Sith Emperor' : 'Eternal Voice of the Force',
        heirTitleBase: isDarkForce ? 'Heir of the Obsidian Throne' : 'Lineage of the Sanctum',
        heirTitleApex: isDarkForce ? 'Crown Prince of the Dark Empire' : 'Prime Guardian of the Order',
        stipendName: isDarkForce ? 'Sanctum Dark Tribute' : 'Sanctum Endowment',
        baseStipendT15: 11000,
        stipendStepPerTier: 5400,
        accentHex: isDarkForce ? '#F87171' : '#7DD3FC',
        roleMeaning: isDarkForce
          ? 'Your will bends institutions through fear and mastery of the dark side. Rivals pay tribute or face open rebellion.'
          : 'Your counsel sets the moral compass of the galaxy. Orders, treaties, and Force conclaves look to your seat to steady unstable sectors.',
      };
    case 'underworld':
      return {
        trackCategory: 'underworld',
        trackLabel: 'Syndicate & Cartels',
        seatName: 'Grand Kajidic Throne',
        sovereignTitle: 'Grand Underlord Sovereign',
        apexTitle: 'Eternal Shadow Emperor',
        heirTitleBase: 'Kajidic Blood-Heir',
        heirTitleApex: 'Crown Boss of the Hyperlanes',
        stipendName: 'Kajidic Tribute Cut',
        baseStipendT15: 18000,
        stipendStepPerTier: 7400,
        accentHex: '#4EBA87',
        roleMeaning:
          'Every spice lane, shadow dock, and bounty ledger routes a cut through your seat. Official governments bargain with you because you move what keeps systems running.',
      };
    case 'corporate_science':
    default:
      return {
        trackCategory: 'corporate_science',
        trackLabel: 'Directorate & Foundries',
        seatName: 'Grand Directorate Chair',
        sovereignTitle: 'High Directorate Sovereign',
        apexTitle: 'Eternal Architect of the Galaxy',
        heirTitleBase: 'Directorate Scion',
        heirTitleApex: 'Prime Heir of the Foundries',
        stipendName: 'Directorate Dividend',
        baseStipendT15: 15000,
        stipendStepPerTier: 6200,
        accentHex: '#F4D18C',
        roleMeaning:
          'Your charters control shipyards, credit flows, and breakthrough technology. Entire star systems align to your trade contracts and industrial decrees.',
      };
  }
}

export function getSupremacyEffectiveTier(state:CharacterState,catalog:GameCatalog):number{
 const a=governingAppointment(state,catalog);return a?.source==='earned'?a.tier:0;
}

export function getSupremacyThronePerks(
  state: CharacterState,
  catalog: GameCatalog
): SupremacyThronePerks {
  const a=governingAppointment(state,catalog),tier=a?.source==='earned'?a.tier:0;
  const isThreshold=tier===SUPREMACY_THRESHOLD_TIER,isActive=tier>=SUPREMACY_TIER;
  const bonusAp=isActive?getSupremacyBonusApForTier(tier):0;
  return {isActive,isThreshold,tier,annualStipendCredits:0,stipendName:'No personal throne stipend',bonusAp,heirTitle:null,heirStartingTier:1,
    perkSummary:isActive?`Verified current command · +${bonusAp} annual AP · public and household accounts separate; no inherited office.`:isThreshold?'Current Tier 14 command; an earned Tier 15 appointment can unlock additional duty capacity.':'No verified earned sovereign command.'};
}

export function buildSupremacyRoleCard(
  state: CharacterState,
  catalog: GameCatalog
): SupremacyRoleCard {
  const a=governingAppointment(state,catalog),profile=getTierAuthorityProfile(state,catalog),tier=a?.tier??profile.rankTier;
  const track=getSupremacyTrackProfile(resolveTrackCategory(state,catalog),state.forceAlignment),p=getSupremacyThronePerks(state,catalog);
  const stage:SupremacyStage=tier===0?'citizen':tier<14?'climbing':tier===14?'threshold':tier<20?'supreme':'apex';
  const active=!!a,seat=a&&catalog.planets.find(w=>w.id===a.siteId)?.name;
  const stageLabel=tier===0?'Civilian Life':tier===14?'Tier 14 · Threshold of Supremacy':tier===20?'Tier 20 · Eternal Apex':`Tier ${tier} · Current appointment`;
  const next=tier===0?1:tier<6?6:tier<14?14:tier<15?15:tier<16?16:tier<18?18:tier<20?20:null;
  return {tier,tierRoman:TIER_ROMAN_NUMERALS[tier]??String(tier),stage,stageLabel,scopeLabel:active?`Documented current jurisdiction · ${seat??a?.siteId}`:'No verified public command',seatTitle:a?.job.title??findJobInStateOrCatalog(state,catalog,state.currentJobId)?.title??'Unassigned Citizen',trackLabel:track.trackLabel,accentHex:track.accentHex,
   impactPct:active&&a?.source==='earned'?profile.impactPct:0,plainSummary:active?'Current lawful authority is limited to the verified appointment and documented governing sites.':'A rank label or prior career does not confer governing authority.',
   powers:active?['Actual appointment-specific lawful duties','Scoped current public decisions where a verified public budget is available']:['Personal life, relationships and actual career duties'],
   perks:[p.bonusAp?`+${p.bonusAp} annual duty AP while the earned command is current`:'No additional career-grind requirement for an eligible direct ruler','Public and household accounts are separate; no title or rank passes automatically to an heir'],
   limits:['No passive territorial acquisition, private throne stipend or unverified public authority','Major historical intervention still requires actual earned current-grade evidence'],
   nextMilestoneTier:a?.source==='scenario'?null:next,nextMilestoneLabel:a?.source==='scenario'?'Current constitutional office':next===null?'Maximum Rank Reached':`Tier ${next} · Earned career progression`,nextUnlockSummary:'Actual qualifications and appointment-specific work, not automatic title or wealth.'};
}

export function evaluateSupremacyGalaxyReaction(
  state: CharacterState,
  catalog: GameCatalog,
  _trigger: 'ascension' | 'annual',
  yearOverride?: number,
  rng: RngFn = Math.random
): SupremacyGalaxyReaction | null {
  const a=governingAppointment(state,catalog);if(!a||a.source!=='earned'||a.tier<SUPREMACY_TIER)return null;
  const year=yearOverride??state.currentYear,g=ensureGalacticTimelineState(state,catalog);
  const rivals=catalog.factions.find(f=>f.id===a.polity)?.rivals??[];
  const rival=catalog.factions.find(f=>rivals.includes(f.id)&&catalog.eras.find(e=>e.id===state.eraId)?.activeFactions.includes(f.id));
  if(!rival)return null;
  const name=rival.shortName??rival.name,site=catalog.planets.find(p=>p.id===a.siteId)?.name??a.siteId;
  const kind:SupremacyReactionKind=g.galacticStability<45||rng()<.35?'pushback':'concord';
  const stabilityDelta=kind==='pushback'?-2:1;
  return {year,headline:kind==='pushback'?`Political pressure at ${site}`:`Cautious accord at ${site}`,summary:`${name} ${kind==='pushback'?'expressed opposition to':'recognized'} the documented current appointment at ${site}. No public or household transfer is implied.`,rivalFactionId:rival.id,rivalFactionName:name,tributeDelta:0,stabilityDelta,kind};
}

export function getPendingSupremacyAscensionTier(
  state: CharacterState,
  catalog: GameCatalog
): number | null {
  if (!state.alive) return null;
  const a=governingAppointment(state,catalog);if(!a||a.source!=='earned')return null;
  const milestone = getSupremacyMilestoneForTier(a.tier);
  if (milestone === null) return null;
  const acked = state.acknowledgedSupremacyTier ?? 0;
  return acked < milestone ? milestone : null;
}

export function applySupremacyAscensionAck(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; milestoneTier: number | null; reaction: SupremacyGalaxyReaction | null } {
  const milestone = getPendingSupremacyAscensionTier(state, catalog);
  if (milestone === null) {
    return { state, milestoneTier: null, reaction: state.lastGalaxyReaction ?? null };
  }

  const a=governingAppointment(state,catalog);if(!a||a.source!=='earned')return {state,milestoneTier:null,reaction:null};
  const reaction=evaluateSupremacyGalaxyReaction(state,catalog,'ascension',state.currentYear,rng);
  const entry:ChronicleEntry={id:makeUniqueChronicleId(`supremacy_t${milestone}`,state.currentYear,state.chronicle),year:state.currentYear,age:state.age,type:'milestone',title:`Earned career milestone — Tier ${milestone}`,
   body:`Your verified current appointment as ${a.job.title} reached Tier ${milestone}. No private throne payment, automatic hereditary appointment or territorial settlement. ${reaction?.summary??''}`};
  return {milestoneTier:milestone,reaction,state:{...state,acknowledgedSupremacyTier:milestone,lastGalaxyReaction:reaction??state.lastGalaxyReaction??null,chronicle:prependChronicle(entry,state.chronicle)}};
}
