import type { JobData, MilitaryBranchClassification } from './types';

export type CareerCategory = 'politics_intel' | 'civilian_tech' | 'medical_science' |
  'artisan_merchant' | 'military_combat' | 'pilot_navy' | 'force_order' | 'underworld_bounty';

/** The authored specialist ladders have stable IDs even when their titles become
 * ambiguous at higher tiers. Keep every rank in its intended profession. */
const SPECIALIST_LADDERS: Record<string, CareerCategory> = {
  rep_arm: 'military_combat', rep_odst: 'military_combat', sith_shk: 'military_combat',
  imp_arm: 'military_combat', imp_cmd: 'military_combat', reb_sfp: 'military_combat',
  nr_rng: 'military_combat',
  rep_sf: 'pilot_navy', rep_log: 'pilot_navy', sith_sf: 'pilot_navy',
  cis_sf: 'pilot_navy', mnd_sf: 'pilot_navy', imp: 'pilot_navy', reb_sf: 'pilot_navy',
  nr_sf: 'pilot_navy', fo_sf: 'pilot_navy', res_sf: 'pilot_navy',
  rep_sig: 'politics_intel', imp_isb: 'politics_intel',
  spec_droid: 'civilian_tech', spec_holo: 'civilian_tech', spec_racer: 'civilian_tech',
  spec_arch: 'medical_science', spec_cantina: 'artisan_merchant', force_shadow: 'force_order',
};

export function getSpecialistCareerCategory(job: JobData): CareerCategory | undefined {
  if(job.civilianInstitution) return job.civilianInstitution.category;
  if(job.serviceGroup) return job.faction==='independent_civilian'?'civilian_tech':'military_combat';
  // These six authored NJO bridge roles belong to the independent technical/media ladder, not political office.
  if(job.faction==='independent_civilian'&&job.era.includes('new_jedi_order')&&/^(?:njo_civ_starport_tech(?:_b[23])?|njo_civ_holonet_archivist(?:_b[56])?)$/.test(job.id))return 'civilian_tech';
  if(/^cw_rep_(?:medical_director|med_laureate)/.test(job.id)) return 'medical_science';
  if(/_pol_/.test(job.id)) return 'politics_intel';
  if(/(?:^|_)(?:supreme_chancellor|galactic_senator|sector_governor|planetary_governor|grand_chancellor|chief_of_state|first_chancellor)(?:_|$)/.test(job.id)) return 'politics_intel';
  for (const era of job.era ?? []) {
    const prefix = `v314_${era}_`;
    if (job.id.startsWith(prefix)) {
      const category = SPECIALIST_LADDERS[job.id.slice(prefix.length).split(/_t\d+/)[0]];
      // In persecuted eras this is an independent relic-preservation career,
      // not an ordained Force user; the authored jobs explicitly allow non-sensitives.
      if (category === 'force_order' && !job.requirements.force.requiredSensitive && !job.requirements.force_sensitivity) return 'medical_science';
      // The generated army/navy branch is more specific than the seed ladder.
      if (category === 'military_combat' || category === 'pilot_navy') {
        if (/_army_t\d+(?:_\d+)?$/i.test(job.id)) return 'military_combat';
        if (/_navy_t\d+(?:_\d+)?$/i.test(job.id)) return 'pilot_navy';
      }
      return category;
    }
  }
}

export function getSpecialistService(job: JobData): MilitaryBranchClassification | null | undefined {
  const category = getSpecialistCareerCategory(job);
  if (category === 'military_combat') return 'army';
  if (category === 'pilot_navy') return 'navy';
  // Military intelligence is a branch of government/intelligence rather than
  // an automatic frontline commission; civil professions are not combat careers.
  return category ? null : undefined;
}

export function getJobArchetype(job: JobData): CareerCategory {
  const specialist = getSpecialistCareerCategory(job);
  if (specialist) return specialist;
  if (/_civ_business_owner(?:_t\d+)?$/i.test(job.id)) {
    return 'artisan_merchant';
  }
  const titleLower = job.title.toLowerCase();
  const labelLower = job.rankLabel.toLowerCase();
  const combined = `${titleLower} ${labelLower}`;

  if (
    job.faction === 'hutt_cartel' ||
    job.faction === 'crimson_dawn' ||
    job.faction === 'pyke_syndicate' ||
    job.faction === 'bounty_hunters_guild' ||
    job.faction === 'black_sun' ||
    /\b(smuggler|bounty|syndicate|cartel|fixer|spice|pirate|enforcer|crime lord|crime sovereign|daimyo|capo|vigo|underlord)\b/.test(
      titleLower
    )
  ) {
    return 'underworld_bounty';
  }
  if (
    job.requirements.force.requiredSensitive ||
    job.faction === 'jedi_order' ||
    /\b(inquisitor|jedi|sith lord|sith apprentice|sith acolyte|sith marauder|sith sorcerer|sith inquisitor|darth|padawan|kyber|je'daii|force adept|force mystic|knight of ren|ren acolyte|hidden path)\b/.test(
      titleLower
    )
  ) {
    return 'force_order';
  }
  if (/\b(walker|at-at|at-st|at-te|infantry|stormtrooper|artillery|marksman|heavy gunner)\b/.test(combined) && !/\b(medic|surgeon|doctor|orderly|healer|engineer|mechanic|technician)\b/.test(combined)
    || /_army_t\d+(?:_\d+)?$/i.test(job.id)) {
    return 'military_combat';
  }
  if (/\b(dry dock|scrap|scrapper|scavenger|salvager|salvage|shipbreaking|decommissioning|podracer|swoop|racing)\b/.test(combined)) {
    return 'civilian_tech';
  }
  if (job.faction === 'independent_civilian' && /\b(pilot|navigator|freighter captain|freight captain|freight skipper|ship captain|flight captain)\b/.test(combined)) {
    return 'civilian_tech';
  }
  if (/_navy_t\d+(?:_\d+)?$/i.test(job.id) || /_chiss_edf_/i.test(job.id)) {
    return 'pilot_navy';
  }
  if (
    /\b(navy|naval|fleet|starfighter|pilot|wing commander|flight captain|tie|x-wing|admiral|commodore|ensign|midshipman|sub-lieutenant|lieutenant junior|star destroyer|cruiser|dreadnought|venator|helmsman|navigator|bomber|vector|swoop|podracer|racing|freighter captain|freight captain)\b/.test(
      combined
    )
  ) {
    return 'pilot_navy';
  }
  if (
    /senat|aide|diplomat|chancellor|moff|intel|isb|spy|agent|courier|attach[eé]|governor|minister|ministry|ambassador|archivist|watcher|keeper|fulcrum|representative|magistrate|justice|mayor|vizier|prefect|commissar|councilor|council advisor|chief of state|head of state|speaker|chair|delegate|lobbyist|policy|parliament|propagand|legislat|envoy|dignitary|civic|compnor|pacification|administrator|administration clerk|political|protector|sovereign|judiciary|bureau|loyalty officer|loyalist|broadcast director|superweapon project director|war-crimes/.test(
      combined
    )
  ) {
    return 'politics_intel';
  }
  if (
    /medic|doctor|surgeon|healer|biolog|scient|research|bacta|kolto|xenobiol|chemist|genetic|cloner|cyberneticist|physician|med-bay|orderly/.test(
      combined
    )
  ) {
    return 'medical_science';
  }
  if (
    /business owner|proprietor|merchant|trader|broker|guild|banker|magnate|baron|artisan|smith|forgemaster|armorer|cantina|chef|auction|mogul|executive|ceo|director|financier|entrepreneur|shipyard|drydock|shipbreaking|scrapper/.test(
      combined
    )
  ) {
    return 'artisan_merchant';
  }
  if (
    job.faction === 'mandalorians' ||
    /\b(army|trooper|corporal|sergeant|lieutenant|captain|major|colonel|brigadier|general|commander|marshal|commando|soldier|ranger|guard|warrior|sniper|scout|specforce|spec-ops|special forces|militia|saboteur|executioner|vanguard|shock trooper|spear-initiate)\b/.test(
      combined
    )
  ) {
    return 'military_combat';
  }
  return 'civilian_tech';
}
