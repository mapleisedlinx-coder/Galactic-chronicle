import type { MeritSpecialty } from './simulation/jobMeritProfiles';
type MasteryCase={situation:string;review:string;demonstration:string;reviewEvidence:string;demonstrationEvidence:string};
// Five independent rank bands: trainee, practiced specialist, team lead,
// regional steward, institution-level authority. These are fictional
// professional judgment cases, not instructions for real-world operations.
type CaseRow=readonly [situation:string,review:string,demonstration:string];
type CaseTrack=readonly [CaseRow,CaseRow,CaseRow,CaseRow,CaseRow];
const tracks={
 infantry:[
  ['A senior comrade asks whether your readiness record is complete.','Present your supervised readiness record','Demonstrate composure during a simulated relief drill'],
  ['A relief assignment was completed, but several personnel need extra support.','Submit your completed relief record','Lead a difficult civilian-protection debrief'],
  ['Your unit’s performance improved, but exhaustion is taking a toll.','Defend a balanced personnel review','Propose a contested welfare and readiness plan'],
  ['Overlapping district assignments compete for limited personnel.','Review regional service commitments','Lead an equitable resource review before command'],
  ['Your institution must answer for years of service to people under its protection.','Publish a command accountability record','Defend a lasting civilian-protection standard'],
 ],
 recon:[
  ['Two witnesses disagree about what they saw during a training survey.','Submit a sourced survey journal','Demonstrate how you resolved conflicting observations'],
  ['A missing survey record is holding up a search for overdue personnel.','Document the completed search record','Lead a demanding information-verification review'],
  ['Your scouts dispute the reliability of different local sources.','Defend the team’s verified reports','Resolve a contested evidence review'],
  ['Several districts need survey teams while local communities ask for privacy.','Present a regional recordkeeping audit','Defend an equitable survey allocation'],
  ['The institution is pressured to certify uncertain reports.','Publish a standard for evidence reliability','Defend long-term independent review standards'],
 ],
 navy:[
  ['A watch officer requests a clear account of your shipboard readiness duties.','Submit a verified watch log','Demonstrate calm judgment in a simulated rescue'],
  ['A relief convoy’s passenger and supply commitments conflict.','Submit the completed convoy record','Lead an exceptional passenger-welfare review'],
  ['Several ship crews report overdue maintenance and fatigue.','Defend your crew-support record','Reconcile competing crew welfare priorities'],
  ['Regional shipping offices compete for limited repair berths.','Present a fleet-support audit','Lead a contested allocation of repair capacity'],
  ['A fleet authority must answer for long-term readiness and public welfare.','Publish the institution’s service record','Defend an independent shipboard accountability standard'],
 ],
 pilot:[
  ['An instructor reviews your flight qualification and simulated recovery.','Present the completed training log','Demonstrate calm judgment during an emergency simulation'],
  ['A civilian escort operator questions an earlier scheduling decision.','Submit a reliable flight record','Lead an exceptional passenger-support debrief'],
  ['Your flight team needs relief after a demanding rotation.','Defend the team’s readiness and welfare','Resolve a disputed crew rotation review'],
  ['Several local carriers seek relief service during a shortage.','Present a regional service allocation','Lead a contested aviation welfare review'],
  ['Training standards must protect future generations of pilots and passengers.','Publish accountable training criteria','Defend an institution-wide flight safety standard'],
 ],
 racing:[
  ['Your qualifying lap is under review for sporting fairness.','Submit your recorded qualification result','Demonstrate consistent performance in a second trial'],
  ['A sponsor requests a result that is fair to you and your rivals.','Present the sporting record and contract','Defend a distinguished independent result'],
  ['Team mechanics and racers disagree about credit for a season’s success.','Document the team’s contribution','Lead a fair contested sporting review'],
  ['A regional league must balance junior access and sponsor funding.','Review event access and expenses','Defend equitable competition standards'],
  ['Your league’s reputation rests on a fair and sustainable circuit.','Publish clear sporting eligibility standards','Lead a landmark independent sporting inquiry'],
 ],
 logistics:[
  ['A consignment manifest must match the goods actually received.','Reconcile and submit the shipment record','Demonstrate an exceptional delivery audit'],
  ['A delayed order threatens a client’s livelihood.','Document the replacement arrangement','Defend a plan that restores a difficult consignment'],
  ['Two depots both need the same limited cargo capacity.','Review the team’s completed commitments','Resolve a contested allocation of deliveries'],
  ['Communities face shortages and large carriers seek priority.','Present a regional supply accountability audit','Lead a transparent relief allocation review'],
  ['A freight institution must protect reliable access across many worlds.','Publish standards for delivery accountability','Defend a resilient long-term distribution charter'],
 ],
 engineering:[
  ['Your supervisor found an incomplete maintenance record.','Submit the inspected system record','Demonstrate a safely validated repair result'],
  ['A valuable prototype is failing independent reliability review.','Submit a documented validation case','Present an exceptional reliability demonstration'],
  ['Workshop staff disagree about whether a project is ready for release.','Defend the team’s verified quality record','Lead a contested safety and delivery review'],
  ['Several essential facilities need scarce repair resources.','Present a regional maintenance stewardship audit','Defend an equitable renewal programme'],
  ['Your workshop network must establish standards that last beyond this career.','Publish independently reviewed quality criteria','Present a landmark reliability achievement'],
 ],
 droids:[
  ['A service droid’s recorded diagnostics are ready for supervisor sign-off.','Submit a supervised diagnostic record','Demonstrate validated service performance'],
  ['A client worries that repair will erase a droid’s existing memory.','Document the completed service case','Defend a respectful memory-preserving restoration'],
  ['A team’s designs vary in reliability and treatment of existing identities.','Review your team’s actual validation results','Lead a contested design ethics assessment'],
  ['Several institutions rely on a scarce pool of dependable service droids.','Audit regional maintenance coverage','Defend an equitable service renewal programme'],
  ['New designers seek a charter balancing autonomy, memory and accountability.','Publish transparent technical and ethical standards','Present a landmark service-droid stewardship case'],
 ],
 forging:[
  ['A client asks whether the commissioned piece meets the agreed finish.','Present a supervised craftsmanship record','Demonstrate an exceptional finished sample'],
  ['A difficult bespoke order tests material quality and the delivery promise.','Submit the completed commission record','Present a distinguished masterwork to peers'],
  ['Your workshop must credit apprentices for their role in a valuable work.','Review the shared craftsmanship record','Resolve a contested guild attribution case'],
  ['Craft cooperatives face scarce supplies and competing commissions.','Audit regional workshop responsibilities','Defend a fair allotment of specialist commissions'],
  ['Guild members ask what standards future artisans should uphold.','Publish a durable craft quality charter','Present a landmark guild masterwork'],
 ],
 medicine:[
  ['A clinical supervisor reviews patient communication and accurate documentation.','Submit a supervised case record','Defend a difficult case in a simulated clinical review'],
  ['A patient needs dependable continuing care after a complex case.','Submit a documented care outcome','Lead an exceptional continuity-of-care review'],
  ['Clinic staff disagree about the fairest use of limited appointments.','Defend the team’s patient access record','Resolve a contested clinical quality-review case'],
  ['A region has scarce essential care and several communities need help.','Present a regional access audit','Lead a transparent healthcare stewardship review'],
  ['A health institution must preserve accountability for patients across generations.','Publish patient-care oversight standards','Defend a lasting healthcare access achievement'],
 ],
 research:[
  ['A supervised study needs a reproducible observation record.','Submit the recorded observations','Demonstrate independent interpretation of the evidence'],
  ['Competing explanations challenge your specialist finding.','Submit a documented replication case','Defend a significant finding before peer review'],
  ['Research colleagues disagree about attribution and uncertainty.','Review the team’s contribution and evidence','Resolve a contested research ethics review'],
  ['Institutions compete for research funding and access to samples.','Present a regional research stewardship audit','Defend transparent allocation of research opportunities'],
  ['Future scholars will rely on the institution’s trustworthy record.','Publish durable reproducibility standards','Present a landmark evidence-based discovery'],
 ],
 agriculture:[
  ['A grower requests an accurate crop-water and harvest record.','Submit your supervised growing journal','Demonstrate careful independent harvest assessment'],
  ['A difficult harvest tests the reliability of a farm’s promises.','Submit the verified seasonal outcome','Lead an exceptional farm-resilience review'],
  ['Cooperative members disagree about work schedules and harvest distribution.','Review the team’s harvest and sharing record','Resolve a contested cooperative agreement'],
  ['Several settlements compete for common storage and water access.','Present a regional agricultural stewardship audit','Defend a fair allocation of scarce seasonal resources'],
  ['Future farming generations need dependable land and community livelihoods.','Publish a long-term soil and livelihood charter','Present a landmark resilient-harvest agreement'],
 ],
 salvage:[
  ['Recovered material must be matched to its legitimate provenance.','Submit your documented recovery record','Present an exceptionally well-verified find'],
  ['A valuable discovery raises competing ownership and safety claims.','Submit the documented recovery case','Defend a distinguished provenance assessment'],
  ['A crew disputes credit and compensation for a difficult recovery.','Review the team’s documented contributions','Resolve a contested recovery agreement'],
  ['Regional recovery guilds face competing salvage claims and heritage concerns.','Audit local claims and preservation duties','Defend a fair recovery-rights programme'],
  ['Your institution must protect heritage while supporting responsible recovery.','Publish durable provenance standards','Present a landmark conservation and recovery case'],
 ],
 media:[
  ['An editor requests independent sources for a local report.','Submit your verified source record','Demonstrate an exceptional fact-checking case'],
  ['An important story faces a credible challenge from an affected person.','Document corrections and source consent','Defend a distinguished, fair investigation'],
  ['Reporters disagree about how to attribute a shared investigation.','Review the team’s sourcing and attribution','Lead a contested editorial accountability review'],
  ['Several outlets need fair access to coverage and public voices.','Present a regional editorial standards audit','Defend independent public-interest reporting'],
  ['Your network’s reporting will shape how later generations remember this era.','Publish a durable record of editorial accountability','Defend a landmark independently sourced report'],
 ],
 hospitality:[
  ['A booking and supply record must agree with the guests you served.','Submit the supervised service record','Demonstrate exceptional guest feedback'],
  ['A gathering ran into conflicting guest and vendor commitments.','Document the completed service case','Lead an exceptional event-restoration review'],
  ['Service staff and performers dispute credit for a busy season.','Review the team’s contributions and guest care','Resolve a contested fair-work scheduling case'],
  ['A regional hospitality network faces staffing and accessibility challenges.','Audit venue services and access','Defend a transparent guest and worker care plan'],
  ['Your institution must retain a reputation for dependable hospitality.','Publish durable service and fairness standards','Present a landmark inclusive community event'],
 ],
 finance:[
  ['A ledger must reconcile actual receipts before the client signs off.','Submit the supervised balance record','Demonstrate a well-supported account reconciliation'],
  ['A contract offers attractive returns but uncertain obligations.','Submit the documented solvency case','Defend a distinguished independent financial review'],
  ['Your team disagrees about assumptions in an important financial report.','Review the team’s evidence and risk disclosures','Resolve a contested audit of disclosed obligations'],
  ['Regional lenders face competing needs during an economic downturn.','Present a portfolio stewardship and solvency audit','Defend transparent lending accountability'],
  ['Future investors and households will rely on institutional financial integrity.','Publish durable disclosure and audit standards','Present a landmark sustainable capital plan'],
 ],
 trade:[
  ['A customer’s promised order must match the goods actually offered.','Submit the agreed commission record','Demonstrate an exceptional fair-service outcome'],
  ['Delayed stock forces a difficult supplier and customer agreement.','Document the completed commercial case','Defend a distinguished reliable supply agreement'],
  ['Your team disagrees about margins, customer expectations and fair credit.','Review the team’s delivery and customer record','Resolve a contested supplier-contract assessment'],
  ['Branches seek scarce inventory while local partners need reliable access.','Present a regional distribution accountability audit','Defend a fair branch-allocation programme'],
  ['Future trade depends on trustworthy agreements across institutions.','Publish durable trading accountability standards','Present a landmark sustainable distribution agreement'],
 ],
 governance:[
  ['A constituent’s petition needs an accurate record and responsible referral.','Submit a supervised public-case record','Demonstrate exceptional constituent follow-through'],
  ['A contested public service decision needs a defensible record.','Submit the documented public-case outcome','Defend a distinguished public accountability case'],
  ['Office staff disagree about how to allocate scarce service time.','Review the team’s delivery and public feedback','Resolve a contested service allocation review'],
  ['Districts compete for limited public resources and oversight.','Present a regional public-service audit','Defend a transparent distribution of public obligations'],
  ['Future administrations must preserve institutions and public accountability.','Publish durable governance standards','Defend a landmark independently reviewed public reform'],
 ],
 diplomacy:[
  ['A delegation needs a fair summary of the views it represents.','Submit a supervised delegation record','Demonstrate exceptional listening and summary accuracy'],
  ['A contested agreement needs a record acceptable to both parties.','Submit the documented compromise','Defend a distinguished negotiated case'],
  ['Delegates disagree about representation and the credit for a compromise.','Review your team’s commitments and consent','Resolve a contested delegation-accountability review'],
  ['Several regions need representation during a strained agreement.','Present a regional cooperation audit','Defend a transparent multi-region compromise'],
  ['Future diplomats need trustworthy precedents that outlast the current dispute.','Publish durable representation standards','Present a landmark peaceful cooperative accord'],
 ],
 intelligence:[
  ['An assessment contains conflicting reports that must be evaluated responsibly.','Submit a corroborated assessment record','Demonstrate careful treatment of uncertain evidence'],
  ['An important attribution is disputed by two credible witnesses.','Submit the verified assessment case','Defend a distinguished evidence review'],
  ['Your team faces pressure to report certainty greater than the facts justify.','Review the team’s record of uncertainty and accountability','Resolve a contested assessment-oversight review'],
  ['Regional offices need reliable information without compromising privacy.','Present a regional records stewardship audit','Defend a transparent accountability programme'],
  ['Future decision-makers need trusted, carefully checked institutional reports.','Publish durable assessment standards','Present a landmark evidence-based oversight report'],
 ],
 justice:[
  ['A case record must represent both parties accurately.','Submit the supervised docket review','Demonstrate an exceptional reasoned case assessment'],
  ['A contested hearing needs a defensible and fair judgment.','Document the considered decision','Defend a distinguished independent case review'],
  ['Several colleagues disagree on consistent treatment of similar cases.','Review the team’s procedural accountability','Resolve a contested fairness assessment'],
  ['Regional institutions face unequal access to hearings and review.','Present an access-to-justice stewardship audit','Defend fair and transparent review standards'],
  ['Future generations require an institution that can justify its precedents.','Publish durable principles of procedural accountability','Present a landmark reasoned precedent'],
 ],
 force:[
  ['A mentor requests a thoughtful record of your supervised attunement.','Submit your recorded lessons','Demonstrate independent concentration in a supervised exercise'],
  ['A difficult Force experience needs interpretation without false confidence.','Submit the documented interpretation','Defend a distinguished reflective assessment'],
  ['Students disagree about how the tradition should address uncertainty.','Review the group’s practice and welfare','Lead a contested scholarly reflection'],
  ['Separated communities seek guidance from scarce teachers.','Present a stewardship record of teaching commitments','Defend equitable support for students'],
  ['Your tradition must leave a trustworthy record for future learners.','Publish responsible teaching principles','Present a landmark interpretive achievement'],
 ],
 jedi:[
  ['A mentor asks how your lessons shaped restraint and compassion.','Submit supervised reflective practice','Demonstrate an independent lesson in peaceful judgment'],
  ['A difficult mediation asks whether patience served the people involved.','Submit a documented service case','Defend a distinguished trial of wisdom'],
  ['A group of Jedi disagree about how to support vulnerable communities.','Review your team’s service and restraint','Resolve a contested council reflection'],
  ['Several enclaves need guidance and responsible mentorship.','Present a regional service stewardship review','Defend a fair allocation of mentorship and care'],
  ['The Order must pass on principles that survive its own failures.','Publish a durable record of service and reflection','Defend a landmark teaching of compassion and wisdom'],
 ],
 sith:[
  ['A superior questions your understanding of the order’s demands.','Submit a supervised doctrine record','Demonstrate disciplined independent resolve'],
  ['A rival disputes your command of a difficult fictional trial.','Document the completed trial','Defend a distinguished claim through the order’s review'],
  ['Rival followers challenge how responsibility and credit were distributed.','Review your group’s record of discipline','Defend a contested claim to recognition'],
  ['Separated enclaves compete over political allegiance and resources.','Present a regional stewardship record','Defend a disputed claim to institutional oversight'],
  ['Your order must contend with successors who question its foundations.','Publish a record of the tradition’s standards','Present a landmark claim before the fictional order'],
 ],
 relic:[
  ['A historic object lacks an unambiguous record of origin.','Submit a supervised provenance journal','Demonstrate exceptional preservation and documentation'],
  ['A disputed object requires careful interpretation and community consent.','Submit the documented custodial case','Defend a distinguished provenance assessment'],
  ['Custodians disagree about attribution and protection of shared heritage.','Review the group’s documented stewardship','Resolve a contested museum and archive review'],
  ['Several worlds compete for conservation support and custodial access.','Present a regional preservation stewardship audit','Defend fair stewardship of disputed heritage'],
  ['Future scholars will depend on the integrity of your institution’s collection.','Publish lasting preservation and provenance standards','Present a landmark heritage discovery'],
 ],
 bounty:[
  ['The fictional guild asks for a complete record of an accepted contract.','Submit your supervised contract accounting','Demonstrate a carefully verified claim in review'],
  ['A guild client disputes the outcome of a completed fictional assignment.','Submit the documented claim','Defend a distinguished independent claim review'],
  ['Guild associates disagree about payment and credit for past assignments.','Review your group’s accepted contract record','Resolve a contested guild award assessment'],
  ['Regional chapters seek dependable rules for disputed claims.','Present a regional guild-accountability audit','Defend fair and transparent fictional contract oversight'],
  ['The guild must explain its standards to future generations.','Publish lasting fictional guild accountability principles','Present a landmark independently reviewed claim'],
 ],
 smuggling:[
  ['A fictional shadow-freight associate disputes the agreed account.','Submit a documented fictional cargo account','Defend an exceptional reconciliation before associates'],
  ['A failed fictional delivery left conflicting commercial promises.','Record the resolved fictional agreement','Defend a distinguished client-dispute review'],
  ['Crew members disagree about a fictional shipment’s agreed payment.','Review the shared accounting record','Resolve a contested fictional syndicate claim'],
  ['Regional associates face contested responsibilities and unreliable partners.','Present an accountability record of past commitments','Defend a disputed fictional commercial settlement'],
  ['Successors question the long-term obligations of the shadow-market circle.','Publish a fictional record of commitments and disputes','Defend a landmark fictional settlement of old obligations'],
 ],
 syndicate:[
  ['A fictional syndicate member questions who was owed payment.','Submit a documented account for review','Defend an exceptional reconciliation before peers'],
  ['A rivalry threatens a previous fictional promise.','Document the settlement of the dispute','Defend a distinguished fictional agreement'],
  ['Crew members disagree about their contributions to a fictional settlement.','Review actual contributions and commitments','Resolve a contested fictional recognition claim'],
  ['Regional fictional associates compete for influence and accountability.','Present a stewardship record of existing obligations','Defend a disputed fictional alliance settlement'],
  ['Successors inherit the record of promises kept or broken.','Publish a fictional account of lasting obligations','Defend a landmark fictional reconciliation'],
 ],
 mandalorian:[
  ['A clan mentor asks whether shared obligations were carried out.','Submit the supervised clan service record','Demonstrate exceptional stewardship of a shared obligation'],
  ['Clan members ask how your earlier service protected their community.','Submit the documented service case','Defend a distinguished clan service review'],
  ['A clan disputes credit and responsibility for a shared effort.','Review your group’s actual commitments','Resolve a contested review among clan members'],
  ['Separate clans seek help with scarce resources and promises.','Present a regional clan stewardship record','Defend a fair settlement between clan communities'],
  ['Future clan members must understand the obligations you leave behind.','Publish enduring principles of honorable service','Present a landmark clan reconciliation'],
 ],
 service:[
  ['A client asks how your supervised work met the requirements.','Submit the completed service record','Demonstrate exceptional documented service'],
  ['A difficult client commitment requires an honest account of the outcome.','Submit the documented service case','Defend a distinguished independent service result'],
  ['Your team disagrees about work distribution and credit.','Review the group’s actual delivery record','Resolve a contested service quality review'],
  ['Several departments request limited service capacity.','Present a regional service stewardship audit','Defend a fair and transparent resource plan'],
  ['Future employees and clients need trustworthy institutional commitments.','Publish durable service accountability principles','Present a landmark independently reviewed service achievement'],
 ]
} satisfies Record<MeritSpecialty,CaseTrack>;
// Actual specialty records, not a generic merit score. These describe the
// evidence used by the existing duty system, not an additional activity quota.
const evidenceFocus={
 infantry:'a completed service and personnel-readiness assignment',recon:'verified observations and a resolved report',navy:'a fleet drill and documented service result',pilot:'a flight qualification and actual safe assignment',racing:'a practice result and accountable performance record',logistics:'a documented delivery or supply assignment',engineering:'a completed repair or reliability assessment',droids:'a tested equipment service assignment',forging:'a quality-tested fabrication and craft record',medicine:'a documented supervised clinical or continuity-of-care assignment',research:'verified observations and a documented research assignment',agriculture:'a completed resource stewardship or seasonal production assignment',salvage:'a documented recovery and provenance assignment',media:'a verified report or editorial correction',hospitality:'a completed guest-service or event obligation',finance:'a documented accounting and financial review',trade:'a completed customer or commercial obligation',governance:'a documented public service or accountability assignment',diplomacy:'a documented negotiated or constituent service case',intelligence:'a verified information assessment',justice:'a documented fair case assessment',force:'an actual permitted Force practice or stewardship assignment',jedi:'a supervised lesson or service assignment',sith:'a documented supervised or lawful institutional assignment',relic:'a documented archival or custodial assignment',bounty:'a documented authorized service outcome',smuggling:'an actual freight or legal-consequence record',syndicate:'a documented assignment and actual consequence',mandalorian:'a documented clan service or stewardship assignment',service:'a completed client or household service obligation'
} satisfies Record<MeritSpecialty,string>;
export const masterySpecialties=Object.keys(tracks) as MeritSpecialty[];
export function getMasteryCase(specialty:MeritSpecialty,band:number):MasteryCase {
 const i=Math.max(0,Math.min(4,Math.floor(band)));
 const [situation,review,demonstration]=(tracks[specialty]??tracks.service)[i];
 const focus=evidenceFocus[specialty]??evidenceFocus.service;
 return {situation,review,demonstration,reviewEvidence:'Use prior earned evidence of '+focus+'; the portfolio may be reviewed away from the work site.',demonstrationEvidence:'Use actual on-site evidence of '+focus+' in the current appointment; a practical assessment cannot substitute for a new lawful role.'};
}
