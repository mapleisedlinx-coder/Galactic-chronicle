import type { JobData, JobOperationDef } from '../types';

type DutyStat = NonNullable<JobOperationDef['trainingStat']>;
type Assignment = readonly [title: string, brief: string, stat: DutyStat];
type Profile = { label: string; tasks: readonly [Assignment, Assignment, Assignment]; field?: boolean; setback: string };
const profile = (label: string, tasks: Profile['tasks'], setback: string, field = false): Profile => ({ label, tasks, setback, field });

// These are distinct types of work, not alternative titles for the same combat roll.
// Job IDs and specialist names (including generated ladder branches) select the work;
// rank defines whether the character assists, performs, manages or commissions it.
const PROFILES = {
  infantry: profile('Ground service', [['Maintain squad readiness','Inspect equipment and personnel readiness.','combat'],['Secure a relief corridor','Protect the unit and civilians through a disputed district.','combat'],['Recover an isolated formation','Coordinate a difficult recovery while protecting lives.','intellect']], 'The formation met unexpected resistance.', true),
  recon: profile('Scouting & reconnaissance', [['Survey a patrol route','Record terrain, contacts and safe routes for your unit.','intellect'],['Locate a missing patrol','Search dangerous territory and bring the team home.','combat'],['Deliver a contested intelligence report','Verify the report before the command window closes.','intellect']], 'The reconnaissance report was incomplete.', true),
  navy: profile('Fleet operations', [['Review ship readiness','Inspect ship systems and navigation watch reports.','intellect'],['Guide a relief convoy','Keep ships and passengers safe through a contested corridor.','combat'],['Recover an imperiled fleet','Balance navigation, repairs and evacuation under pressure.','intellect']], 'The ships missed their operational window.', true),
  pilot: profile('Flight service', [['Complete flight qualification','Practice takeoff, landing and emergency recovery.','combat'],['Escort civilian transports','Keep a formation together when the route becomes dangerous.','combat'],['Rescue stranded crews','Coordinate precision flight and an emergency extraction.','intellect']], 'The flight assignment was cut short.', true),
  racing: profile('Racing circuit', [['Tune for a timed lap','Test handling and record your qualifying run.','intellect'],['Race a circuit qualifier','Manage pace and control under competitive pressure.','combat'],['Win a championship appeal','Combine a fair sporting result with sponsors and officials.','charisma']], 'The circuit result disappointed the team.', true),
  logistics: profile('Freight & logistics', [['Reconcile a cargo manifest','Match freight, destinations and delivery commitments.','intellect'],['Recover a delayed consignment','Negotiate replacements and keep customers informed.','charisma'],['Restore a disrupted supply route','Coordinate freight capacity with urgent local demand.','intellect']], 'The delivery schedule slipped.'),
  engineering: profile('Engineering & maintenance', [['Inspect a system fault','Diagnose and document a malfunction before release.','intellect'],['Restore an essential system','Reconcile spare parts, safety and a demanding service deadline.','intellect'],['Certify a prototype','Present a dependable technical design to the review board.','charisma']], 'The system failed certification.'),
  droids: profile('Droid systems', [['Calibrate an astromech','Test its sensors and repair its memory interfaces.','intellect'],['Restore a malfunctioning service droid','Reconcile faulty diagnostics with the owner’s needs.','intellect'],['Demonstrate a new droid design','Evaluate safety and convince a technical panel.','charisma']], 'The droid did not pass validation.'),
  forging: profile('Craft & fabrication', [['Inspect materials and finish','Check fit, alloy and craftsmanship before delivery.','intellect'],['Complete a bespoke commission','Balance exacting specifications with the client’s deadline.','intellect'],['Present a masterwork','Defend quality and craftsmanship before a guild review.','charisma']], 'The commission required rework.'),
  medicine: profile('Clinical care', [['Review patient triage','Document symptoms, supplies and safe referrals.','intellect'],['Stabilize a difficult case','Coordinate qualified care and communicate with the patient.','intellect'],['Restore access to critical care','Reconcile hospital resources and persuade the oversight board.','charisma']], 'The clinical review required additional supervision.'),
  research: profile('Research & discovery', [['Verify a research sample','Record observations and check the existing evidence.','intellect'],['Resolve contradictory findings','Test the hypothesis against competing observations.','intellect'],['Present a discovery for peer review','Defend evidence and ethics before the institute.','charisma']], 'The study was returned for replication.'),
  agriculture: profile('Agriculture & stewardship', [['Measure crop and water yields','Check irrigation and soil conditions before the next harvest.','intellect'],['Recover a stressed harvest','Balance water, nutrients and the workers’ timetable.','intellect'],['Secure a resilient harvest agreement','Arrange dependable distribution with neighboring communities.','charisma']], 'The yield fell short of the forecast.'),
  salvage: profile('Salvage & exploration', [['Catalogue recoverable material','Assess wreckage, provenance and safe handling.','intellect'],['Recover valuable salvage','Complete a difficult recovery with the crew.','combat'],['Validate a rare discovery','Prove ownership and value before a guild panel.','charisma']], 'The recovery was abandoned for safety.', true),
  media: profile('HoloNet & journalism', [['Verify a local story','Cross-check interviews and documents before publication.','intellect'],['Host a difficult interview','Give rival viewpoints a fair hearing.','charisma'],['Publish a major investigation','Defend sourced reporting before editors and public scrutiny.','intellect']], 'The editor requested corrections.'),
  hospitality: profile('Hospitality & entertainment', [['Prepare a guest service shift','Check supplies, bookings and staff schedules.','charisma'],['Resolve a demanding gathering','Balance patrons’ needs and service reliability.','charisma'],['Stage a signature event','Coordinate vendors, guests and quality at a larger event.','intellect']], 'Guests left dissatisfied and the event was reviewed.'),
  finance: profile('Finance & commerce', [['Reconcile client accounts','Check receipts and explain balances to customers.','intellect'],['Negotiate a disputed contract','Evaluate terms and protect the parties’ interests.','charisma'],['Present an audited capital plan','Demonstrate solvency and a sustainable investment case.','intellect']], 'The proposal failed its financial review.'),
  trade: profile('Trade & client service', [['Fulfil a customer commission','Check availability, prices and promised quality.','charisma'],['Resolve a supplier dispute','Negotiate a reliable substitute for delayed stock.','charisma'],['Present a distribution proposal','Balance inventory, costs and demand for a new agreement.','intellect']], 'The commercial agreement did not close.'),
  governance: profile('Civic administration', [['Process a constituent petition','Document the case and identify the responsible office.','charisma'],['Reconcile a public budget proposal','Compare service requirements and available funds.','intellect'],['Build a public-service coalition','Persuade stakeholders to support a defensible proposal.','charisma']], 'The office faced public criticism.'),
  diplomacy: profile('Diplomacy & representation', [['Prepare a delegation briefing','Reconcile constituency concerns with official records.','intellect'],['Broker a committee compromise','Listen to competing delegations and negotiate shared terms.','charisma'],['Defend a negotiated accord','Build the votes needed for a credible agreement.','charisma']], 'The negotiations stalled.'),
  intelligence: profile('Intelligence & investigation', [['Corroborate an intelligence brief','Verify reports and evaluate contradictory claims.','intellect'],['Resolve an attribution dispute','Compare evidence and protect sources within your remit.','intellect'],['Present a verified security assessment','Defend conclusions under command scrutiny.','charisma']], 'The evidence did not withstand scrutiny.'),
  justice: profile('Justice & adjudication', [['Review a case docket','Check testimony and procedural requirements.','intellect'],['Resolve a contested hearing','Listen to both parties and apply institutional rules.','charisma'],['Defend a precedent review','Present a reasoned judgment under scrutiny.','intellect']], 'The matter was referred for further review.'),
  force: profile('Force discipline', [['Practice controlled attunement','Refine concentration and discuss observations with a mentor.','forceLevel'],['Investigate a Force disturbance','Study the phenomenon within the order’s guidance.','forceLevel'],['Defend the order’s teaching','Demonstrate discipline and interpret the tradition before peers.','intellect']], 'The order requested more practice.'),
  jedi: profile('Jedi service', [['Practice meditation and form','Reflect on a lesson and demonstrate controlled technique.','forceLevel'],['Guide a peaceful intervention','Listen to those in conflict and seek a safe resolution.','charisma'],['Present a trial of wisdom','Reflect on difficult choices before a mentor or council.','forceLevel']], 'The mentor requested further reflection.'),
  sith: profile('Sith discipline', [['Study the order’s doctrine','Demonstrate concentration and knowledge to a superior.','forceLevel'],['Withstand a test of resolve','Maintain discipline in a demanding trial.','combat'],['Defend a claim to authority','Demonstrate power and insight before the order.','forceLevel']], 'The order challenged your claim.', true),
  relic: profile('Archive & relic stewardship', [['Catalogue a historic record','Check provenance and preserve fragile records.','intellect'],['Interpret a recovered relic','Compare archival and Force evidence with fellow custodians.','forceLevel'],['Present a disputed discovery','Defend its significance before a preservation council.','intellect']], 'The provenance could not be established.'),
  bounty: profile('Guild tracking', [['Verify a guild contract','Check the authorized target record and contract terms.','intellect'],['Return a fugitive to custody','Pursue a verified guild assignment while protecting bystanders.','combat'],['Resolve a disputed claim','Prove completion and negotiate the guild’s award.','charisma']], 'The guild assignment went unresolved.', true),
  smuggling: profile('Shadow freight', [['Reconcile a shadow cargo account','Check shipment commitments and the agreed payment.','intellect'],['Recover a missing syndicate shipment','Deal with a contested shipment within the fictional syndicate.','combat'],['Negotiate a dangerous trade dispute','Bring rival shadow-market clients to terms.','charisma']], 'The syndicate shipment was lost.', true),
  syndicate: profile('Syndicate affairs', [['Review a syndicate account','Resolve missing payments within your assigned remit.','intellect'],['Settle a crew dispute','Negotiate between rival members of the fictional organization.','charisma'],['Defend a claim before the syndicate','Earn influence with a high-stakes agreement.','charisma']], 'The syndicate questioned your standing.'),
  mandalorian: profile('Clan service', [['Maintain clan equipment','Practice discipline and care for shared gear.','combat'],['Support a clan protection assignment','Work with your clan to protect its members.','combat'],['Settle a clan obligation','Earn trust by honoring promises before your clan.','charisma']], 'The clan assignment required recovery.', true),
  service: profile('Professional service', [['Complete a service record','Check the requirements of your assigned work and document completion.','intellect'],['Resolve a difficult client request','Balance quality, deadline and customer expectations.','charisma'],['Present an exceptional service outcome','Defend your work before the responsible organization.','intellect']], 'The work needed revision.'),
} satisfies Record<string, Profile>;
export type MeritSpecialty = keyof typeof PROFILES;

export function getMeritSpecialty(job: JobData, arch: string): MeritSpecialty {
  if (job.civilianInstitution) return job.civilianInstitution.specialty;
  const key = `${job.id} ${job.title}`.toLowerCase().replaceAll('_',' ');
  // Actual specialty wins over faction or a generated rank such as "general".
  if (/_civ_business_owner(?:_t\d+)?$/i.test(job.id)) return 'trade';
  if (arch === 'medical_science' && /v314.*(?:spec arch|force shadow)/.test(key)) return 'research';
  if (/racer|racing|podracer|swoop/.test(key)) return 'racing';
  if (/medic|doctor|surgeon|physician|bacta|kolto|med.bay|med orderly|clinic|hospital|healer/.test(key)) return 'medicine';
  if (/research|scientist|science|xenobiol|genetic|chemist|cloner|archaeolog/.test(key)) return 'research';
  if (/holonet|reporter|journalis|correspondent|media|broadcast|anchor|producer/.test(key)) return 'media';
  if (/farm|harvest|agro|hydropon|ranch|botan|agricultur|water steward/.test(key)) return 'agriculture';
  if (/bartender|cantina|hotel|restaurant|hospitality|chef|performer|entertainer/.test(key)) return 'hospitality';
  if (/smugg|shadow vigo|shadow freight|spice runner|contraband|pyke.*(spice|loader|freight)/.test(key)) return 'smuggling';
  if (/bounty|\bbhg\b|tracker|hunter guild|carbonite justice/.test(key)) return 'bounty';
  if (/armory magnate|armorer|beskar.*forge|forgemaster|smith|artisan|shipyard|drydock|fabricat|wright/.test(key)) return 'forging';
  if (/scaveng|salvag|scrap|shipbreak|explor|cartograph/.test(key)) return 'salvage';
  if (/astromech|droid.*(repair|architect|foundry|tech)|cybernetic/.test(key)) return 'droids';
  if (/mechanic|engineer|foundry|technician|hyperdrive|reactor|maintenance|slic(er|ing)/.test(key)) return 'engineering';
  if (/bank|financ|audit|futures|capital|invest|accountant/.test(key)) return 'finance';
  if (/freight|cargo|logistic|supply officer|quartermaster|transport/.test(key)) return 'logistics';
  if (/relic|holocron|archive|librarian|force shadow|shadow vault|sentinel/.test(key) && arch === 'force_order') return 'relic';
  if (arch === 'force_order') return /sith|darth|inquisitor|ren acolyte|knight of ren/.test(key) ? 'sith' : /jedi|padawan|temple/.test(key) ? 'jedi' : 'force';
  if (/counter.intel|intelligence|\bintel\b|\bisb\b|spymaster|espionage|analyst|spy|fulcrum|tactical analyst/.test(key)) return 'intelligence';
  if (/justice|judg|magistrate|judiciary|tribunal|prosecutor/.test(key)) return 'justice';
  if (/pol grand minister|senat|diplomat|ambassador|envoy|attach[eé]|delegat|representative|chancellor|coalition/.test(key)) return 'diplomacy';
  if (arch === 'politics_intel') return 'governance';
  if (arch === 'underworld_bounty') return 'syndicate';
  if (/pilot|starfighter|flight|fighter wing|x.wing|tie fighter/.test(key)) return 'pilot';
  if (arch === 'pilot_navy') return 'navy';
  if (/recon|scout|ranger|pathfinder|sniper/.test(key)) return 'recon';
  if (job.faction === 'mandalorians') return 'mandalorian';
  if (arch === 'military_combat') return 'infantry';
  if (arch === 'medical_science') return 'medicine';
  if (arch === 'artisan_merchant') return 'trade';
  return 'service';
}

export function getMeritAssignments(job: JobData, age: number, arch: string) {
  const specialty = getMeritSpecialty(job, arch);
  const p: Profile = PROFILES[specialty];
  const tier = Math.max(1, Math.min(20, job.rankTier));
  const scope = tier <= 2 ? 'Qualification' : tier <= 5 ? 'Specialist' : tier <= 9 ? 'Department' : tier <= 13 ? 'Regional' : 'Strategic';
  const remit = tier <= 2 ? 'Complete the work under appropriate supervision; report to your senior.' : tier <= 5 ? 'Own this assignment within your individual remit and document the outcome.' : tier <= 9 ? 'Coordinate your team and review delivery without exceeding your authority.' : tier <= 13 ? 'Allocate departmental resources and report measurable outcomes to senior leadership.' : 'Set policy within your authorized jurisdiction and review the work of appointed leaders.';
  return p.tasks.map(([task, brief, stat], index) => {
    const youth = age < 18;
    // Even age-eligible youth roles perform supervised exercises rather than adult missions.
    const action = tier <= 2 ? ['Practice','Assist with','Complete a supervised assessment of'][index] : tier <= 5 ? ['Complete','Lead','Take responsibility for'][index] : tier <= 9 ? ['Review','Coordinate','Direct a team assessment of'][index] : tier <= 13 ? ['Inspect','Allocate resources for','Chair a regional review of'][index] : ['Commission','Review strategic readiness for','Set institutional standards for'][index];
    const safePractice = youth && ['bounty','smuggling','syndicate'].includes(specialty);
    const schoolTask = safePractice ? ['Check practice records','Resolve a supervised delivery exercise','Present a role-specific review'][index] : task;
    const title = youth ? `Supervised practice: ${schoolTask}` : `${action} — ${task}`;
    const subtitle = youth ? `With an instructor, rehearse the safe elements of this assignment. ${safePractice ? 'Use fictional training records and discuss safe, lawful choices with the instructor.' : brief} No independent deployment.` : `${brief} ${remit}`;
    return { specialty, title, subtitle, stat: (tier >= 10 && index === 0 && stat === 'combat' ? 'intellect' : tier >= 14 && index === 2 && stat !== 'forceLevel' ? 'charisma' : stat) as DutyStat, loreTag: `${p.label} · ${scope}`, setback: youth ? 'Your instructor requested more practice.' : p.setback, field: Boolean(p.field && !youth), youth };
  });
}

// Each ordered duty slate uses actual already-playable arcade mechanics. Each pair
// has a role-specific objective, rather than exposing a neighboring profession's title.
type GameObjective = readonly [import('../types').MinigameType, string, DutyStat];
const g = (type: GameObjective[0], goal: string, stat: DutyStat = 'intellect'): GameObjective => [type, goal, stat];
const d = (goal: string) => g('diplomacy_senate',goal,'charisma');
const h = (goal: string) => g('holo_decrypt',goal);
const a = (goal: string) => g('astromech_circuit',goal);
const s = (goal: string) => g('slicer_override',goal);
const t = (goal: string) => g('trade_arbitrage',goal,'charisma');
const c = (goal: string) => g('cargo_smuggle',goal);
const b = (goal: string) => g('bounty_tracking',goal);
const w = (goal: string) => g('hyperwave_intercept',goal);
const f = (goal: string) => g('hyperdrive_calib',goal);
const sh = (goal: string) => g('shield_frequency_defense',goal);
const fo = (goal: string) => g('beskar_forging',goal);
const combat = (type: GameObjective[0], goal: string) => g(type,goal,'combat');
const force = (type: GameObjective[0], goal: string) => g(type,goal,'forceLevel');
const chamber = (goal:string) => g('carbonite_calibration',goal);
const SLATES: Record<MeritSpecialty, GameObjective[]> = {
 infantry:[combat('tactical_skirmish','Squad tactics simulation'),combat('turret_defense','Garrison turret defense drill'),sh('Garrison deflector shield drill'),b('Missing patrol radar search'),a('Field equipment power circuit'),d('Unit readiness negotiation'),w('Command signal interception drill')],
 recon:[b('Patrol beacon radar search'),h('Decrypt reconnaissance images'),w('Recon signal interception'),combat('tactical_skirmish','Scout squad tactics simulation'),sh('Observation vessel shield defense'),s('Recon diagnostics sequence'),d('Intelligence handover negotiation')],
 navy:[sh('Fleet deflector shield drill'),combat('turret_defense','Fleet gunnery qualification'),f('Flagship hyperdrive calibration'),combat('starfighter_lock','Fleet fighter combat simulator'),combat('tractor_escape','Capital ship tractor escape simulation'),w('Fleet signal interception'),combat('trench_torpedo_run','Fleet torpedo attack simulation')],
 pilot:[combat('starfighter_lock','Starfighter combat qualification'),combat('tractor_escape','Tractor escape flight drill'),f('Starfighter hyperdrive calibration'),combat('turret_defense','Flight gunnery qualification'),sh('Escort deflector defense drill'),combat('trench_torpedo_run','Precision torpedo trench exercise'),w('Flight signal interception drill')],
 racing:[combat('podrace_boost','Podrace qualifying lap'),f('Podracer engine calibration'),a('Pit equipment power circuit'),chamber('Podracer coolant chamber calibration'),s('Race telemetry diagnostic sequence'),t('Engine cell and racing component trading'),d('Race committee negotiation')],
 logistics:[c('Freight crate packing'),f('Freighter hyperdrive calibration'),t('Coaxium and bacta freight trading'),a('Dock equipment power circuit'),h('Decrypt delivery manifests'),w('Transit desk packet reception'),d('Carrier contract negotiation')],
 engineering:[a('System fault isolation power circuit'),f('Propulsion harmonic calibration'),chamber('Engineering test chamber calibration'),fo('Metal component fabrication'),s('System diagnostic sequence'),h('Decrypt technical blueprints'),d('Technical certification negotiation')],
 droids:[a('Droid sensor power circuit'),s('Droid diagnostic sequence'),f('Droid power regulator calibration'),h('Decrypt droid memory archive'),fo('Metal chassis component fabrication'),chamber('Droid coolant chamber calibration'),d('Droid design certification negotiation')],
 forging:[fo('Guild metal forging certification'),a('Foundry control power circuit'),f('Forge heat controller calibration'),c('Workshop crate packing'),h('Decrypt material serial records'),t('Alloy and component stock trading'),d('Masterwork review negotiation')],
 medicine:[g('bacta_surgery','Clinical trauma stabilization'),a('Med-droid support circuit'),f('Bacta regulator calibration'),h('Decrypt protected patient records'),s('Medbay diagnostic sequence'),chamber('Bacta tank temperature and pressure calibration'),d('Clinical care board discussion')],
 research:[h('Decrypt protected research records'),f('Laboratory instrument calibration'),a('Laboratory equipment power circuit'),s('Research data diagnostic sequence'),w('Remote research packet reception'),chamber('Laboratory sample chamber calibration'),d('Research ethics review discussion')],
 agriculture:[a('Irrigation controller power circuit'),f('Harvest equipment calibration'),c('Produce crate packing'),t('Grain and hydroponic produce trading'),h('Decrypt protected water records'),chamber('Hydroponic greenhouse chamber calibration'),d('Community harvest agreement')],
 salvage:[b('Wreck beacon radar search'),a('Recovery equipment power circuit'),c('Recovered salvage crate packing'),h('Decrypt provenance records'),f('Recovery vehicle hyperdrive calibration'),chamber('Salvage containment chamber calibration'),t('Recovered alloy and salvage part trading')],
 media:[h('Decrypt protected source documents'),w('HoloNet interview packet reception'),d('Editorial review discussion'),a('Broadcast console power circuit'),s('Archive diagnostic sequence'),t('Holo equipment and broadcast supply trading'),b('Field reporting beacon radar search')],
 hospitality:[c('Event inventory crate packing'),d('Guest service negotiation'),t('Food and beverage stock trading'),a('Service terminal power circuit'),h('Decrypt protected booking records'),f('Kitchen appliance calibration'),w('Reservation network packet reception')],
 finance:[t('Client commodity portfolio trading'),h('Decrypt protected account records'),d('Client contract negotiation'),c('Collateral crate packing'),s('Financial data diagnostic sequence'),w('Market data packet reception'),a('Ledger terminal power circuit')],
 trade:[t('Coaxium and bacta commodity trading'),c('Customer order crate packing'),d('Supplier agreement negotiation'),h('Decrypt protected invoices'),a('Store terminal power circuit'),f('Delivery equipment calibration'),w('Commercial network packet reception')],
 governance:[d('Constituent petition chamber debate'),h('Decrypt protected municipal records'),g('imperial_code_cylinder','Public records access cipher'),w('Community packet reception'),a('Public service terminal power circuit'),s('Office diagnostic sequence'),c('Public relief crate packing')],
 diplomacy:[d('Delegation negotiation'),h('Decrypt protected treaty records'),w('Delegation packet reception'),g('imperial_code_cylinder','Delegation credential cipher'),s('Delegation diagnostic sequence'),c('Humanitarian supply crate packing'),a('Delegation conference power circuit')],
 intelligence:[h('Decrypt protected intelligence evidence'),w('Intelligence signal interception'),s('Intelligence diagnostic sequence'),b('Missing contact beacon radar search'),g('imperial_code_cylinder','Intelligence code-cylinder cipher'),d('Assessment briefing discussion'),a('Field analysis equipment power circuit')],
 justice:[h('Decrypt protected case evidence'),d('Contested hearing discussion'),w('Witness testimony packet reception'),s('Court record diagnostic sequence'),g('imperial_code_cylinder','Case access cipher'),b('Missing witness beacon radar search'),c('Evidence storage crate packing')],
 force:[force('force_telekinesis','Controlled monolith levitation'),force('kyber_resonance','Kyber crystal resonance practice'),h('Decrypt order archive rings'),force('holocron_alchemy','Holocron crystal lattice study'),d('Order mediation discussion'),combat('lightsaber_duel','Supervised lightsaber duel'),sh('Temple escort shield drill')],
 jedi:[force('force_telekinesis','Temple monolith levitation practice'),force('kyber_resonance','Temple kyber crystal attunement'),h('Decrypt Temple archive rings'),d('Peaceful mediation discussion'),force('holocron_alchemy','Holocron crystal lattice lesson'),combat('lightsaber_duel','Supervised lightsaber duel'),sh('Temple escort shield drill')],
 sith:[force('force_telekinesis','Monolith levitation discipline'),force('kyber_resonance','Kyber crystal resonance trial'),h('Decrypt Sith doctrine archive rings'),force('holocron_alchemy','Ancient holocron crystal lattice trial'),combat('lightsaber_duel','Trial of lightsaber dueling'),d('Order standing negotiation'),sh('Stronghold escort shield trial')],
 relic:[h('Decrypt ancient archive rings'),force('kyber_resonance','Relic crystal resonance practice'),force('force_telekinesis','Monolith levitation and relic practice'),force('holocron_alchemy','Holocron crystal lattice preservation'),a('Archive preservation system power circuit'),d('Provenance hearing discussion'),w('Expedition packet reception')],
 bounty:[b('Guild fugitive tracking assessment'),combat('tractor_escape','Prisoner transport tractor escape simulation'),g('carbonite_calibration','Carbonite custody chamber calibration'),h('Decrypt protected guild contracts'),combat('quickdraw_duel','Guild quickdraw reflex simulator'),d('Contract award negotiation'),w('Guild signal interception')],
 smuggling:[c('Shadow contraband crate packing'),combat('smuggler_run','Shadow blockade run simulator'),combat('tractor_escape','Shadow ship tractor escape drill'),w('Shadow signal interception'),h('Decrypt shadow shipment accounts'),d('Shadow trade negotiation'),t('Coaxium and bacta shadow commodity trading')],
 syndicate:[h('Decrypt protected syndicate ledgers'),d('Crew negotiation'),b('Missing shipment beacon radar search'),c('Syndicate hidden crate packing'),w('Syndicate signal interception'),combat('laser_vault_heist','Laser vault core recovery simulation'),t('Coaxium and bacta shadow market trading')],
 mandalorian:[combat('tactical_skirmish','Clan squad tactics simulation'),fo('Clan metal forging trial'),sh('Clan escort shield defense'),combat('turret_defense','Clan turret guard qualification'),b('Clan contact beacon radar search'),a('Clan equipment power circuit'),d('Clan obligation negotiation')],
 service:[h('Decrypt protected service records'),d('Customer request discussion'),a('Service equipment power circuit'),c('Resource crate packing'),w('Service packet reception'),t('Equipment and service supply trading'),f('Equipment calibration')],
};

export function masteryDutyTypes(specialty: MeritSpecialty): string[] {
  const variants = specialty==='smuggling' ? ['astromech_circuit','slicer_override','hyperdrive_calib'] : [];
  return [...new Set([...SLATES[specialty].map(([type])=>type),...variants])];
}

export function getMeritMinigameAssignments(job: JobData, arch: string): GameObjective[] {
  const specialty = getMeritSpecialty(job, arch);
  const tier = Math.max(1, Math.min(20, job.rankTier));
  const count = tier <= 2 ? 3 : tier <= 5 ? 4 : tier <= 9 ? 5 : tier <= 13 ? 6 : 7;
  let slate = SLATES[specialty];
  const minimumAge = job.requirements.minAge ?? job.requirements.min_age ?? 18;
  if (specialty === 'smuggling' && minimumAge < 18) {
    slate = [c('Supervised lawful freight crate packing'),h('Decrypt supervised training manifests'),a('Training freight equipment power circuit'),s('Authorized freight diagnostic sequence'),f('Supervised freighter engine calibration'),d('Freight contract negotiation'),w('Transit training packet reception')];
  }
  // Force practice belongs to actual Force professions, including generated relic ladders.
  // Avoid faction/archetype misclassification leaking Force-only mechanics.
  if (arch !== 'force_order') slate = slate.filter(([type]) => !['force_telekinesis','kyber_resonance','holocron_alchemy','lightsaber_duel'].includes(type));
  return slate.slice(0, count);
}

/** The authored job description defines the scope; duplicate display titles
 * in separate branches are also distinguished by their Registry specialization. */
export function meritRoleContext(job: JobData): string {
  const description = job.description.trim().replace(/\s+/g,' ');
  return description.length > 175 ? description.slice(0, 172).replace(/\s+\S*$/, '') + '…' : description;
}
