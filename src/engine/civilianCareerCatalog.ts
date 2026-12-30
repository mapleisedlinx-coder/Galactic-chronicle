import eras from '../data/eras.json';
import type { JobData } from './types';

/** Civilian support and public service are distinct from faction enlistment.
 * These are original simulated institutions and appointments, not representations
 * of official canon personnel. An era can only use its active faction roster. */
type Specialty = NonNullable<JobData['civilianInstitution']>['specialty'];
type Category = NonNullable<JobData['civilianInstitution']>['category'];
type Line = { faction:string; specialty:Specialty; institution:string; titles:string[]; brief:string; key:string };
const entries = `
galactic_republic|service|Republic Civic Services|District Services Clerk / Civic Service Specialist / Senior District Coordinator / Municipal Services Manager / Republic Civil Services Director|Maintain local service records, coordinate citizen requests and improve access to public facilities.
galactic_republic|medicine|Republic Public Clinics|Public Clinic Assistant / Republic Medical Technician / Community Care Specialist / Clinic Operations Manager / Regional Public Health Director|Support patients, coordinate safe care and supervise the civilian clinic network.
galactic_republic|logistics|Republic Civil Transit|Transit Desk Assistant / Passenger Services Coordinator / Senior Civil Transit Planner / Regional Transit Manager / Republic Transit Services Director|Keep public passenger routes and cargo-independent civilian timetables reliable.
galactic_republic|engineering|Republic Utilities|Utility Maintenance Assistant / Public Infrastructure Technician / Senior Utilities Engineer / District Infrastructure Manager / Civil Infrastructure Director|Maintain domestic power, water and public facilities without military duties.
jedi_order|research|Jedi Temple Archives|Temple Archive Assistant / Archive Conservator / Jedi Archive Research Specialist / Temple Collections Manager / Chief Temple Archivist|Catalogue manuscripts, preserve physical records and make historical knowledge accessible; no holocron attunement or Force training is required.
jedi_order|medicine|Jedi Temple Clinic|Temple Clinic Aide / Temple Medical Technician / Temple Patient Care Specialist / Temple Clinic Manager / Chief Temple Medical Administrator|Assist qualified care providers and maintain ordinary medical supplies for visitors and residents.
jedi_order|engineering|Jedi Temple Facilities|Temple Facilities Assistant / Temple Maintenance Technician / Temple Facilities Engineer / Temple Buildings Manager / Chief Temple Facilities Administrator|Care for gardens, climate controls, water and residential buildings, not lightsabers or Jedi combat equipment.
jedi_order|logistics|Jedi Relief Service|Temple Supply Assistant / Relief Supply Coordinator / Temple Relief Logistics Specialist / Relief Distribution Manager / Jedi Civil Relief Administrator|Organize ordinary food and relief supplies for civilians and displaced households.
jedi_order|hospitality|Jedi Temple Guest Services|Temple Guest Services Assistant / Temple Residence Steward / Senior Guest Services Specialist / Temple Household Manager / Chief Temple Hospitality Steward|Welcome guests, supervise residential rooms and coordinate kitchens without spiritual initiation.
sith_empire|research|Imperial Civil Archives|Civil Archive Assistant / Imperial Records Conservator / Senior Archive Researcher / Public Collections Manager / Civil Archives Director|Preserve secular records and ordinary historical documents without Sith rituals or Force instruction.
sith_empire|medicine|Sith Imperial Civil Clinics|Municipal Clinic Aide / Civilian Medical Technician / Senior Clinic Specialist / Municipal Clinic Manager / Imperial Civil Health Director|Provide routine civilian health care independent of the Sith hierarchy.
sith_empire|engineering|Imperial Civil Utilities|Habitat Services Assistant / Imperial Utilities Technician / Senior Civil Engineer / Urban Utilities Manager / Imperial Infrastructure Director|Maintain housing utilities and safe public infrastructure.
sith_empire|finance|Imperial Civil Ledger Office|Municipal Accounts Assistant / Imperial Accounts Officer / Senior Civil Auditor / Revenue Records Manager / Imperial Civil Accounts Director|Maintain ordinary civilian budgets and service accounts, without a political appointment.
cis_separatists|droids|Separatist Civil Droid Services|Civil Droid Workshop Assistant / Service Droid Technician / Senior Civil Droid Specialist / Droid Workshop Manager / Confederacy Civil Droid Services Director|Maintain domestic service and industrial support droids, not combat chassis.
cis_separatists|logistics|Separatist Merchant Logistics|Civil Freight Clerk / Merchant Logistics Coordinator / Senior Cargo Planner / Regional Distribution Manager / Confederacy Freight Services Director|Coordinate legal commercial deliveries and port schedules.
cis_separatists|finance|Confederate Commercial Accounts|Trade Accounts Clerk / Commercial Accounts Specialist / Senior Contract Auditor / Regional Accounts Manager / Confederate Commercial Accounts Director|Review trade invoices and civilian commercial accounts.
cis_separatists|medicine|Separatist Community Medicine|Community Clinic Assistant / Civil Medical Technician / Senior Care Coordinator / Clinic Network Manager / Confederacy Civil Health Director|Maintain civilian clinics and coordinate patient care.
galactic_empire|service|Imperial Municipal Administration|District Service Clerk / Municipal Records Specialist / Senior Public Services Coordinator / District Services Manager / Imperial Municipal Services Director|Maintain civil-service records, residences and public requests without military rank or an elected mandate.
galactic_empire|medicine|Imperial Civil Hospitals|Civil Hospital Aide / Imperial Medical Technician / Senior Patient Care Specialist / Hospital Operations Manager / Imperial Civil Hospital Director|Provide ordinary civilian hospital staffing and patient care.
galactic_empire|engineering|Imperial Municipal Utilities|Municipal Utility Assistant / Residential Systems Technician / Senior Civil Systems Engineer / Municipal Utilities Manager / Imperial Civil Infrastructure Director|Keep civilian homes and public facilities supplied with power and water.
galactic_empire|logistics|Imperial Civil Freight|Civil Cargo Clerk / Passenger and Freight Coordinator / Senior Commercial Freight Planner / Civil Transit Manager / Imperial Civil Transit Director|Coordinate noncombat cargo and passenger movements within commercial networks.
rebel_alliance|medicine|Alliance Civil Relief Clinics|Relief Clinic Assistant / Refugee Medical Technician / Senior Civil Relief Clinician / Relief Clinic Manager / Alliance Civil Health Coordinator|Provide basic medicine and follow-up care for displaced civilians.
rebel_alliance|logistics|Alliance Civil Relief Stores|Relief Stores Assistant / Aid Distribution Coordinator / Senior Relief Logistics Specialist / Civil Supply Depot Manager / Alliance Civil Supply Director|Organize food and blankets for refugee communities; no military commission.
rebel_alliance|engineering|Alliance Civil Repair Workshops|Habitation Repair Assistant / Shelter Systems Technician / Senior Civil Repair Engineer / Shelter Workshop Manager / Alliance Civil Works Coordinator|Maintain shelters, civilian utilities and improvised homes.
rebel_alliance|media|Alliance Civil Communications|Community Bulletin Assistant / Relief Communications Technician / Senior Civil Broadcast Specialist / Community Media Manager / Alliance Civil Communications Coordinator|Share safety bulletins and family contact information, not covert intelligence.
new_republic|service|New Republic Citizen Services|Citizen Services Assistant / Public Services Specialist / Senior Civil Services Coordinator / Municipal Services Manager / New Republic Civil Services Director|Help residents navigate public services and maintain the administrative record.
new_republic|medicine|New Republic Rehabilitation Clinics|Rehabilitation Clinic Aide / Community Medical Technician / Senior Rehabilitation Specialist / Regional Clinic Manager / New Republic Public Care Director|Support recovery and accessible health care after the war.
new_republic|logistics|New Republic Rebuilding Transit|Transit Reconstruction Assistant / Civil Freight Coordinator / Senior Reconstruction Logistics Planner / Regional Transit Manager / New Republic Reconstruction Transit Director|Coordinate supplies and passenger routes for rebuilding communities.
new_republic|research|New Republic University Archives|University Archive Assistant / Public Records Curator / Senior Historical Researcher / University Collections Manager / New Republic Civil Archive Director|Preserve civilian history, teach research skills and protect recovered documents.
first_order|engineering|First Order Civil Facilities|Habitat Maintenance Assistant / Civil Facilities Technician / Senior Housing Systems Engineer / Civil Facilities Manager / Civil Infrastructure Administrator|Maintain civilian accommodation and public utility systems, not military installations.
first_order|medicine|First Order Civil Health Services|Housing Clinic Aide / Civil Medical Technician / Senior Patient Coordinator / Civil Clinic Manager / Civil Health Services Administrator|Organize ordinary health care for residents outside commissioned service.
first_order|logistics|First Order Civil Supply Offices|Civil Supply Clerk / Household Distribution Specialist / Senior Civil Logistics Planner / Civil Depot Manager / Civil Supply Services Administrator|Manage civilian staples, household needs and warehouse stock.
first_order|finance|First Order Civil Accounts Offices|Civil Ledger Assistant / Civil Accounts Specialist / Senior Household Accounts Auditor / Civil Accounts Manager / Civil Accounting Administrator|Record household supply invoices and ordinary municipal expenses.
resistance|medicine|Resistance Civil Refugee Aid|Refugee Clinic Aide / Civil Aid Medical Technician / Senior Relief Care Specialist / Refugee Clinic Manager / Civil Refugee Health Coordinator|Support displaced families and practical humanitarian care.
resistance|engineering|Resistance Civil Shelter Network|Shelter Maintenance Assistant / Refugee Habitat Technician / Senior Shelter Engineer / Civil Shelter Manager / Civil Shelter Services Coordinator|Repair living quarters and maintain ordinary civilian utilities.
resistance|logistics|Resistance Civil Food Distribution|Aid Store Assistant / Household Relief Coordinator / Senior Civil Relief Planner / Civil Distribution Manager / Civil Relief Supply Coordinator|Coordinate legal relief distribution and safe civilian transport.
resistance|media|Resistance Family Communications|Family Communications Assistant / Civil Network Technician / Senior Community Broadcast Specialist / Civil Communications Manager / Civil Family Network Coordinator|Help relatives reconnect and coordinate public relief information.
mandalorians|forging|Mandalorian Civil Craft Guild|Clan Craft Assistant / Civil Metalworker / Senior Guild Artisan / Clan Craft Workshop Manager / Civil Craft Guild Master|Preserve clan craftsmanship and ordinary household tools, distinct from warrior armor service.
mandalorians|agriculture|Mandalorian Settlement Growers|Settlement Grower Assistant / Clan Agricultural Technician / Senior Settlement Grower / Cooperative Farm Manager / Mandalorian Harvest Steward|Support agricultural livelihoods and food resilience in clan communities.
mandalorians|medicine|Mandalorian Civil Clinics|Clan Clinic Aide / Settlement Medical Technician / Senior Civil Care Specialist / Clan Clinic Manager / Mandalorian Civil Health Steward|Provide everyday health care for clan families and residents.
mandalorians|research|Mandalorian Cultural Archives|Clan Archive Assistant / Clan Records Conservator / Senior Cultural Researcher / Clan Collections Coordinator / Clan Heritage Archive Steward|Preserve family histories, cultural objects and oral traditions without warrior oaths.
hutt_cartel|hospitality|Hutt Territory Civil Hospitality|Hutt Quarter Guest Assistant / Civil Guest Services Steward / Senior Hospitality Specialist / Guesthouse Manager / Hutt Territory Hospitality Director|Manage legitimate accommodation and customer service in Hutt-held neighborhoods.
hutt_cartel|finance|Hutt Territory Civil Markets|Market Accounts Assistant / Local Commercial Accountant / Senior Market Auditor / Civil Market Accounts Manager / Hutt Territory Trade Accounts Director|Maintain lawful civilian market receipts and contracts; no spice or syndicate operations.
hutt_cartel|logistics|Hutt Territory Licensed Freight|Licensed Dock Clerk / Civil Freight Coordinator / Senior Legal Cargo Planner / Licensed Freight Manager / Hutt Territory Distribution Director|Handle disclosed, lawful freight and everyday deliveries outside contraband operations.
hutt_cartel|medicine|Hutt Territory Community Clinics|Neighborhood Clinic Assistant / Civil Medical Technician / Senior Community Care Specialist / Neighborhood Clinic Manager / Hutt Territory Civil Health Director|Care for ordinary residents and workers living under Hutt authority.
crimson_dawn|hospitality|Crimson Dawn Commercial Front Venues|Venue Guest Assistant / Licensed Hospitality Steward / Senior Guest Services Specialist / Civil Venue Manager / Commercial Hospitality Director|Work in ordinary public-facing hospitality without a syndicate commission.
crimson_dawn|finance|Crimson Dawn Civil Commercial Office|Commercial Bookkeeping Assistant / Civil Accounts Specialist / Senior Venue Auditor / Civil Accounts Manager / Commercial Office Director|Maintain disclosed venue budgets and legitimate business receipts.
crimson_dawn|engineering|Crimson Dawn Civil Premises|Premises Repair Assistant / Civil Building Technician / Senior Facilities Engineer / Civil Premises Manager / Commercial Facilities Director|Maintain public premises and ordinary facilities, not covert equipment.
crimson_dawn|media|Crimson Dawn Civil Entertainment|Event Program Assistant / Public Events Producer / Senior Event Communications Specialist / Civil Events Manager / Commercial Events Director|Produce ordinary performances and public event communications.
pyke_syndicate|logistics|Pyke Licensed Cargo Services|Licensed Cargo Assistant / Civil Cargo Clerk / Senior Licensed Freight Planner / Civil Warehouse Manager / Licensed Cargo Services Director|Track legitimate goods and civilian freight without involvement in spice trafficking.
pyke_syndicate|engineering|Pyke Civil Processing Works|Civil Processing Assistant / Plant Maintenance Technician / Senior Civil Process Engineer / Civil Plant Manager / Licensed Processing Director|Maintain safe general-purpose civilian processing facilities.
pyke_syndicate|medicine|Pyke Community Health|Community Clinic Aide / Civil Medical Technician / Senior Patient Care Specialist / Civil Clinic Manager / Community Health Director|Provide routine civilian medical support.
pyke_syndicate|finance|Pyke Licensed Trade Accounts|Licensed Trade Clerk / Civil Accounts Specialist / Senior Trade Auditor / Civil Trade Accounts Manager / Licensed Trade Accounts Director|Manage documented civilian invoices and legal trade payments.
bounty_hunters_guild|service|Guild Civil Contract Registry|Guild Registry Assistant / Civil Contract Clerk / Senior Records Specialist / Guild Registry Manager / Civil Contract Registry Director|Maintain public contracts and member records without pursuing or detaining targets.
bounty_hunters_guild|medicine|Guild Public Clinics|Guild Clinic Assistant / Civil Medical Technician / Senior Patient Care Specialist / Clinic Coordinator / Guild Civil Clinic Director|Care for clients and residents without holding a bounty contract.
bounty_hunters_guild|engineering|Guild Civil Repair Docks|Repair Dock Assistant / Civil Maintenance Technician / Senior Repair Engineer / Civil Workshop Manager / Guild Civil Works Director|Maintain civilian transport and ordinary equipment.
bounty_hunters_guild|logistics|Guild Civil Supplies|Guild Supply Assistant / Licensed Freight Coordinator / Senior Civil Supply Specialist / Guild Supply Manager / Civil Supply Services Director|Coordinate lawful goods and ordinary supplies; no enforcement duty.
independent_civilian|agriculture|Independent Rural Cooperative|Homestead Harvest Assistant / Cooperative Grower / Senior Water Steward / Farm Cooperative Manager / Independent Agricultural Steward|Cultivate crops, distribute water and build a sustainable everyday livelihood.
independent_civilian|engineering|Independent Civil Utility Cooperative|Local Utility Assistant / Civil Equipment Technician / Senior Maintenance Engineer / District Utility Manager / Independent Infrastructure Director|Maintain ordinary residential and commercial systems without any allegiance.
independent_civilian|medicine|Independent Community Health|Independent Clinic Assistant / Medical Care Technician / Senior Clinic Specialist / Community Clinic Manager / Independent Civil Health Director|Provide independent care in ordinary neighborhoods.
independent_civilian|trade|Independent Local Markets|Market Stall Assistant / Local Merchandising Specialist / Senior Merchant Coordinator / Market Cooperative Manager / Independent Commerce Director|Serve customers and manage lawful community markets without faction loyalty.
chiss_ascendancy|research|Ascendancy Civil Academy|Civil Research Assistant / Chiss Civil Research Specialist / Senior Academy Researcher / Research Division Manager / Ascendancy Civil Research Director|Conduct secular research and maintain academy collections without military assignment.
chiss_ascendancy|engineering|Ascendancy Habitat Services|Habitat Utility Assistant / Chiss Habitat Technician / Senior Habitat Engineer / Habitat Services Manager / Ascendancy Civil Habitat Director|Maintain civilian life-support and settlement utilities.
chiss_ascendancy|agriculture|Ascendancy Hydroponics Cooperative|Hydroponic Grower Assistant / Civil Cultivation Technician / Senior Crop Specialist / Habitat Farm Manager / Ascendancy Civil Harvest Director|Cultivate food in adapted civilian habitats.
chiss_ascendancy|medicine|Ascendancy Civil Clinics|Habitat Clinic Aide / Chiss Medical Technician / Senior Civil Care Coordinator / Clinic Operations Manager / Ascendancy Civil Health Director|Support civilian health services independent of the Defense Fleet.
black_sun|hospitality|Black Sun Civil Service Venues|Venue Services Assistant / Licensed Guest Steward / Senior Venue Specialist / Civil Hospitality Manager / Public Venue Services Director|Manage ordinary public venue services without underworld enforcement.
black_sun|finance|Black Sun Civil Accounts Office|Civil Accounts Clerk / Venue Accounts Specialist / Senior Accounts Auditor / Civil Commercial Accounts Manager / Civil Accounts Office Director|Maintain declared receipts for commercial premises.
black_sun|logistics|Black Sun Licensed Delivery Service|Delivery Depot Assistant / Civil Delivery Coordinator / Senior Licensed Freight Specialist / Delivery Services Manager / Licensed Delivery Service Director|Coordinate ordinary licensed customer deliveries, not illicit shipments.
black_sun|media|Black Sun Public Performance Venues|Performance Program Assistant / Public Events Coordinator / Senior Civil Event Producer / Public Performance Manager / Civil Event Services Director|Coordinate legitimate public performances and communications.
corporate_sector_authority|finance|Corporate Sector Civil Finance|Commercial Accounts Assistant / Sector Finance Specialist / Senior Corporate Auditor / Civil Finance Manager / Sector Finance Services Director|Maintain civilian commercial finances and audit ordinary business contracts.
corporate_sector_authority|engineering|Corporate Sector Civil Manufacturing|Civil Works Assistant / Industrial Systems Technician / Senior Civil Production Engineer / Civil Plant Manager / Sector Civil Manufacturing Director|Manage safe civilian production and equipment maintenance.
corporate_sector_authority|logistics|Corporate Sector Public Freight|Public Freight Clerk / Civil Shipping Coordinator / Senior Commercial Freight Planner / Commercial Depot Manager / Sector Public Freight Director|Coordinate lawful commercial cargo and public freight services.
corporate_sector_authority|medicine|Corporate Sector Occupational Health|Occupational Clinic Assistant / Civil Medical Technician / Senior Workplace Health Specialist / Occupational Clinic Manager / Sector Civil Health Director|Provide workplace health and ordinary patient care.
eternal_alliance|engineering|Alliance Civil Habitat Network|Habitat Maintenance Assistant / Civil Habitat Technician / Senior Settlement Engineer / Civil Habitat Manager / Alliance Civil Infrastructure Director|Maintain civilian habitats and municipal utilities away from fleet command.
eternal_alliance|research|Alliance Cultural Records|Civil Collection Assistant / Historical Records Curator / Senior Cultural Researcher / Civil Archive Manager / Alliance Heritage Director|Preserve civic histories and secular research.
eternal_alliance|medicine|Alliance Civil Medical Service|Civil Clinic Assistant / Medical Technician / Senior Civil Care Specialist / Clinic Services Manager / Alliance Civil Medical Director|Provide practical health support to residents and refugees.
eternal_alliance|logistics|Alliance Civil Distribution|Civil Supplies Assistant / Settlement Freight Coordinator / Senior Supply Specialist / Civil Distribution Manager / Alliance Civil Supply Director|Keep civilian households supplied through lawful local transport.
`.trim().split('\n').map((row):Line=>{
 const [faction,specialty,institution,titles,brief]=row.split('|');
 return {faction,specialty:specialty as Specialty,institution,titles:titles.split(' / '),brief,key:institution.toLowerCase().replace(/[^a-z0-9]+/g,'_')};
});
const CATEGORY:Record<Specialty,Category>={
 service:'civilian_tech',research:'medical_science',medicine:'medical_science',engineering:'civilian_tech',logistics:'civilian_tech',
 hospitality:'artisan_merchant',finance:'artisan_merchant',droids:'civilian_tech',media:'civilian_tech',forging:'artisan_merchant',
 agriculture:'artisan_merchant',trade:'artisan_merchant'
};
const SOCIAL=new Set<Specialty>(['service','hospitality','trade','media']);
const stationsFor=(era:string,faction:string):string[]|undefined=>{
 if(faction==='jedi_order'){
  if(era==='dawn_of_jedi')return ['tython'];
  if(['great_hyperspace_war','mandalorian_wars','jedi_civil_war','old_republic','new_sith_wars'].includes(era))return ['tython','coruscant','ossus','dantooine'];
  if(['new_republic','new_jedi_order','legacy_era'].includes(era))return ['yavin_4','ossus','coruscant'];
  return ['coruscant','jedha'];
 }
 if(faction==='chiss_ascendancy')return ['csilla','nirauan'];
 return undefined; // ordinary regional civilian offices and contracted local work
};
const namesFor=(s:string,era:string,faction:string)=>faction==='jedi_order'&&era==='dawn_of_jedi'?s.replace(/Jedi/g,"Je'daii").replace(/Temple/g,'Enclave'):s;
const active=(era:string)=>eras.find(e=>e.id===era);
export function civilianInstitutionJobs(eraId:string):JobData[]{
 const era=active(eraId); if(!era)return [];
 return entries.filter(line=>era.activeFactions.includes(line.faction)).flatMap(line=>{
  const root=`civilian_${eraId}_${line.faction}_${line.key}`;
  const stat=SOCIAL.has(line.specialty)?'charisma':'intellect';
  const station=stationsFor(eraId,line.faction);
  return line.titles.map((raw,i):JobData=>{
   const tier=i+1, id=`${root}_t${tier}`,next=i<line.titles.length-1?`${root}_t${tier+1}`:null;
   const title=namesFor(raw,eraId,line.faction),employerName=namesFor(line.institution,eraId,line.faction);
   const stage=['Assist qualified staff with routine work.','Complete your own assigned tasks and document results.','Resolve difficult cases and mentor colleagues.','Coordinate the team and its service schedule.','Lead the institution’s civilian service and account for its quality.'][i];
   const base=Math.max(1800,Math.round(era.costOfLivingBase*(line.specialty==='medicine'||line.specialty==='engineering'?1.65:1.45)/50)*50);
   const salary=Math.round(base*[1,1.45,2,2.7,3.4][i]/50)*50;
   const age=18+i*2,rep=[0,6,12,22,32][i];
   return {id,title,era:[eraId],faction:line.faction,rankTier:tier,rankLabel:`Tier ${['I','II','III','IV','V'][i]} · Civilian ${['entry','specialist','senior specialist','manager','department lead'][i]}`,salary,risk_level:1,
    civilianInstitution:{lineId:line.key,employerName,specialty:line.specialty,category:CATEGORY[line.specialty]},
    promotion_path:next,promotion_paths:next?[next]:[],
    requirements:{minAge:age,min_age:age,minFactionRep:rep,reputation:rep,species:null,minStats:{[stat]:[12,18,24,32,40][i]},force:{requiredSensitive:false},force_sensitivity:false,...(station?{planetIds:station}:{})},
    promotionPath:{nextJobId:next,branchJobIds:next?[next]:[],yearsRequired:i<2?2:3,minFactionRep:next?[6,12,22,32,32][i]:32,minPerformanceStats:{[stat]:[18,24,32,40,40][i]}},
    riskLevel:{level:'low',annualInjuryChance:.006,annualFatalityChance:0,notes:'Ordinary noncombat civilian work. Regional emergencies are simulated separately.'},
    annualStatGrowth:{[stat]:2,[stat==='intellect'?'charisma':'intellect']:1,factionRep:3},
    description:`${namesFor(line.brief,eraId,line.faction)} ${stage} Civilian employment does not pledge political allegiance, confer military command, or require Force sensitivity.`};
  });
 });
}
export function civilianInstitutionJobCount(eraId:string):number{
 const era=active(eraId);return era?entries.filter(line=>era.activeFactions.includes(line.faction)).reduce((total,line)=>total+line.titles.length,0):0;
}
export function withCivilianInstitutionJobs(eraId:string,jobs:JobData[]):JobData[]{
 const ids=new Set(jobs.map(j=>j.id));
 return [...jobs,...civilianInstitutionJobs(eraId).filter(j=>!ids.has(j.id))];
}
