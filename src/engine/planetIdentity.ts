import {heldOfficeJurisdictionLock} from './elections/jurisdiction';
import {isolatedCivicWorld} from './civicGeography';
import { regionalEmergency } from './regionalCauses';
// Local civic life is simulated from geography, services and named-world traditions.
// Profiles are authored interpretations, not assertions of a universal canon law.
import { namedWorldIdentity } from './planetIdentityLore';
import { getJobArchetype } from './careerCategories';
import { getMeritSpecialty } from './simulation/jobMeritProfiles';
import { isJobAgeEligible } from './ageAndRoleGates';
import {getRequiredPlanetsForJob} from './jobLocation';
import type { CharacterState, GameCatalog, JobData, PlanetData, PlanetaryFestivalDef } from './types';

type Specialty = { culture:string; industry:string; school:string; lesson:string; work:string; custom:string; statute:string; festival:string; skill:'intellect'|'charisma'|'morale'; };
const profiles={
 desert:{culture:'Water stewardship and mutual aid',industry:'Water and equipment maintenance',school:'Water conservation and field mathematics',lesson:'Chart water demand with your school group',work:'Help audit a community water ledger',custom:'Offer water to a guest before discussing business.',statute:'Shared water allocations require a steward’s approval.',festival:'Water Stewards Fair',skill:'intellect'},
 ocean:{culture:'Tidal communities and port hospitality',industry:'Marine research and coastal livelihoods',school:'Tides, ecology and navigation',lesson:'Map the tidal cycle with your class',work:'Catalogue changes in coastal habitats',custom:'Check the tides before arranging a visit.',statute:'Protected habitats and tidal access zones are respected.',festival:'Tide Lantern Gathering',skill:'intellect'},
 forest:{culture:'Land stewardship and intergenerational craft',industry:'Ecology, agriculture and forest crafts',school:'Local ecology and responsible harvesting',lesson:'Learn to recognise native plants and safe routes',work:'Survey damaged paths for a conservation cooperative',custom:'Ask permission before crossing community lands.',statute:'Harvesting in protected community areas requires permission.',festival:'Harvest and Crafts Gathering',skill:'intellect'},
 industrial:{culture:'Workshop guilds and shift-community solidarity',industry:'Fabrication, repairs and skilled trades',school:'Materials, workshop mathematics and design',lesson:'Compare materials in a supervised workshop',work:'Document repair issues for a local workshop',custom:'Respect shift changes and share credit for craftsmanship.',statute:'Workshop access requires supervision and safety clearance.',festival:'Guild Exhibition',skill:'intellect'},
 urban:{culture:'Cosmopolitan neighbourhoods and public forums',industry:'Professional services and urban markets',school:'Civic studies and languages',lesson:'Present a group project at the neighbourhood academy',work:'Help reconcile requests at a residents’ association',custom:'Respect different languages and local neighbourhood traditions.',statute:'Public events must follow local assembly rules.',festival:'Neighbourhood Cultural Fair',skill:'charisma'},
 frontier:{culture:'Mutual support among dispersed settlements',industry:'Supply, surveying and small enterprise',school:'Practical science and logistics',lesson:'Plan a supply route with your class',work:'Help a depot review reserve supplies',custom:'Settle debts and promises before travelling onward.',statute:'Visitors check in at registered settlements when required.',festival:'Settlers Market Day',skill:'intellect'},
 cold:{culture:'Winter gatherings and shared shelter',industry:'Habitat maintenance and field science',school:'Weather, insulation and resource planning',lesson:'Compare shelter materials in the classroom',work:'Help inspect a community shelter’s inventory',custom:'Make room for travellers when temperatures drop.',statute:'Remote travel is limited during severe weather.',festival:'Shelter Lights Festival',skill:'intellect'},
 scholarly:{culture:'Archives, reflection and oral traditions',industry:'Education and cultural preservation',school:'History, languages and archival research',lesson:'Document an elder’s account with your class',work:'Index local records for a preservation society',custom:'Handle community records with permission and care.',statute:'Protected archives and ruins require supervised access.',festival:'Memory and Learning Festival',skill:'charisma'},
 farming:{culture:'Seasonal agriculture and neighbour cooperatives',industry:'Agriculture and food production',school:'Crop science and cooperative accounting',lesson:'Compare crop growth in a school garden',work:'Help catalogue harvest yields',custom:'Share the seasonal workload and respect local harvest customs.',statute:'Cooperatives allocate common storage and irrigation access.',festival:'First Harvest Fair',skill:'intellect'},
 trade:{culture:'Trade families and multilingual ports',industry:'Shipping, hospitality and trade coordination',school:'Languages, commerce and route planning',lesson:'Practise fair exchange at a school market',work:'Help a port office reconcile shipment records',custom:'Honour agreed prices and greet travellers respectfully.',statute:'Register commercial cargo and respect local market permits.',festival:'Port Heritage Fair',skill:'charisma'},
} satisfies Record<string,Specialty>;
type Kind=keyof typeof profiles;
const overrides:Record<string,Partial<Specialty>&{kind:Kind}>={
 coruscant:{kind:'urban',culture:'Multicultural districts and a planet-spanning city',industry:'Administration, finance and metropolitan services',school:'District academies and interspecies civic studies',festival:'District Cultures Exhibition'},
 tatooine:{kind:'desert',culture:'Moisture farms, market towns and frontier hospitality',industry:'Moisture farming, salvage and repairs',school:'Water conservation and practical mechanics',lesson:'Chart water demand with your school group',work:'Help audit a community water ledger',festival:'Twin Suns Community Fair'},
 naboo:{kind:'farming',culture:'Artistry, civic service and agricultural communities',industry:'Agriculture, design and cultural tourism',school:'Arts, ecology and civic studies',lesson:'Prepare a garden and arts showcase',work:'Help catalogue harvest yields',skill:'charisma',festival:'Theed Arts and Harvest Fair'},
 corellia:{kind:'industrial',culture:'Independent-minded trade families and shipbuilders',industry:'Shipbuilding and commercial shipping',school:'Engineering and navigation',festival:'Shipwrights Exhibition'},
 kashyyyk:{kind:'forest',culture:'Wookiee household bonds and forest stewardship',industry:'Forest crafts and canopy agriculture',school:'Forest ecology and oral history',festival:'Canopy Craft Gathering'},
 mon_cala:{kind:'ocean',culture:'Marine communities and shipbuilding traditions',industry:'Aquatic research and shipbuilding',school:'Marine ecology and engineering',festival:'Ocean Heritage Gathering'},
 kamino:{kind:'ocean',culture:'Ocean settlements and specialist technical communities',industry:'Research, ocean engineering and medical services',school:'Biology and habitat science',festival:'Ocean Research Exhibition'},
 mustafar:{kind:'industrial',culture:'Difficult working conditions and working communities',industry:'Mineral extraction and refining',school:'Geology and resource management',festival:'Workshop Community Day'},
 alderaan:{kind:'farming',culture:'Diplomacy, artistry and environmental stewardship',industry:'Agriculture, public service and arts',school:'Art, mediation and ecology',skill:'charisma',festival:'Peace and Arts Gathering'},
 hoth:{kind:'cold',culture:'Remote shelter and expedition communities',industry:'Habitat supplies and cold-weather research',school:'Weather and habitat planning',festival:'Winter Shelter Gathering'},
 bespin:{kind:'trade',culture:'Cloud-city communities and industrial trade',industry:'Tibanna extraction and commercial services',school:'Atmospheric science and trade',festival:'Cloud City Trade Fair'},
 nar_shaddaa:{kind:'urban',culture:'Diverse immigrant communities and informal commerce',industry:'Port services and informal markets',school:'Neighbourhood learning and market mathematics',festival:'Promenade Community Fair'},
 mandalore:{kind:'scholarly',culture:'Clan memory and civic traditions that change with the era',industry:'Craft, engineering and trade',school:'Clan history and civilian crafts',festival:'Clan Heritage Gathering'},
 lothal:{kind:'farming',culture:'Prairie towns, agriculture and local storytelling',industry:'Agriculture and manufacturing',school:'Prairie ecology and engineering',festival:'Prairie Harvest Gathering'},
 chandrila:{kind:'urban',culture:'Civic debate and coastal communities',industry:'Public administration and diplomacy',school:'Public speaking and civics',festival:'Coastal Civic Arts Gathering'},
 ferrix:{kind:'industrial',culture:'Salvage workers, practical craft and community memory',industry:'Salvage and repair trades',school:'Reclamation and mechanical engineering',festival:'Salvage Craft Gathering'},
 bracca:{kind:'industrial',culture:'Salvage crews and shift communities',industry:'Reclamation and recycling',school:'Materials recovery and repair',festival:'Reclamation Skills Exhibition'},
 kuat:{kind:'industrial',culture:'Established engineering and industrial guilds',industry:'Orbital shipbuilding and maintenance',school:'Engineering and materials science',festival:'Orbital Guild Exhibition'},
 thyferra:{kind:'farming',culture:'Rainforest stewardship and medicinal cultivation',industry:'Bacta production and medical agriculture',school:'Plant science and medical supply',festival:'Healing Crop Fair'},
 manaan:{kind:'ocean',culture:'Selkath communities and maritime diplomacy',industry:'Medical supplies and ocean stewardship',school:'Marine medicine and diplomacy',festival:'Ocean Health Gathering'},
 muunilinst:{kind:'urban',culture:'Financial institutions and professional guilds',industry:'Banking, accounting and financial services',school:'Accounting and contract law',festival:'Civic Ledger Exhibition'},
 arkania:{kind:'cold',culture:'Scientific research and weather-adapted communities',industry:'Biotechnology and mineral research',school:'Life sciences and mineralogy',festival:'Science Exhibition'},
 csilla:{kind:'cold',culture:'Chiss communities and winter-adapted settlements',industry:'Habitat engineering and logistics',school:'Engineering and cold-weather resource planning',festival:'Winter Engineering Exhibition'},
 obroa_skai:{kind:'scholarly',culture:'Archival knowledge and academic stewardship',industry:'Historical archives and research services',school:'History and archival practice',festival:'Archives and Scholars Gathering'},
 ithor:{kind:'forest',culture:'Ecological stewardship and sustainable living',industry:'Ecology and conservation',school:'Botany and ecosystem science',festival:'Ecology Gathering'},
 pasaana:{kind:'desert',culture:'Aki-Aki communities and extended-family traditions',industry:'Community crafts and desert livelihoods',school:'Field ecology and oral history',festival:'Festival of the Ancestors'},
 utapau:{kind:'trade',culture:'Sinkhole communities and cliffside trade',industry:'Port services and cliffside livelihoods',school:'Geography and navigation',festival:'Sinkhole Community Gathering'},
 jedha:{kind:'scholarly',culture:'Pilgrimage and plural spiritual traditions',industry:'Hospitality and heritage preservation',school:'Languages and local history',festival:'Pilgrims Heritage Market'},
 };
function classify(p:PlanetData):Kind{
 const d=(p.name+' '+p.description).toLowerCase();
 if(/frozen|tundra|ice planet|arctic|glacier|sub-zero/.test(d))return 'cold';
 if(/water world|ocean|aquatic|underwater|archipelago|coral/.test(d))return 'ocean';
 if(/desert|arid|dune|moisture farm|sand sea/.test(d))return 'desert';
 if(/shipyard|shipbuild|industrial|foundr|refiner|volcan|mining/.test(d))return 'industrial';
 if(/farm|agricultur|breadbasket|pastoral|fertile/.test(d))return 'farming';
 if(/ forest|jungle|swamp|canopy|woodland/.test(d))return 'forest';
 if(/temple|archive|pilgrimage|monastery|university/.test(d))return 'scholarly';
 if(/port|trade|commercial|commerce/.test(d))return 'trade';
 if(/ecumenopolis|city.planet|metropolis|urban/.test(d)||p.region.toLowerCase().includes('core'))return 'urban';
 return 'frontier';
}

export function planetIdentity(p:PlanetData){
 const override=overrides[p.id],kind=override?.kind??classify(p),base=profiles[kind],named=namedWorldIdentity[p.id];
 const isolated=isolatedCivicWorld(p.id);
 return {...base,...named,...override,kind,planet:p.id,isolated,schoolName:isolated?'Guided field study':p.name+' learning network',festivalName:p.name+' · '+(override?.festival??named?.festival??base.festival)};
}
/** New ordinary public civic works are not founded at isolated field stations
 * or during an active siege; existing clinic relief is handled separately. */
export function canOpenCivicProject(s:CharacterState,p:PlanetData):boolean{
 return !planetIdentity(p).isolated&&!regionalEmergency(s,p.id);
}
export function localIdentityPolicy(s:CharacterState,p:PlanetData,controller:string){
 const profile=planetIdentity(p),siege=regionalEmergency(s,p.id);
 const restricted=/imperial|empire|first_order|sith/.test(controller);
 const permittedSector=['industrial','trade','urban','scholarly','forest','ocean'].includes(profile.kind);
 const permitRequired=permittedSector&&restricted;
 const permitLock=permitRequired&&s.age>=18&&((s.galactic_heat??0)>=60||(s.factionRep?.[controller]??0)<-40)?
   'Public programme clearance denied: reduce Heat below 60 and improve local authority reputation to −40 or higher.':'';
 return {profile,siege,restricted,permitRequired,permitLock,
   law: siege?'Emergency shelter rules: ordinary public programmes paused during siege; existing clinic relief remains available.':(permitRequired?'Adult public programmes require clearance during this administration. ':'')+profile.statute};
}
/** Civilian registration does not grant citizenship, public office or property seizure.
 * A documented local emergency may suspend ordinary registration, but political
 * hostility alone is not a civil confiscation or exclusion policy. */
export function residenceRegistrationPolicy(s:CharacterState,p:PlanetData,controller:string):{lock:string;status:'open'|'humanitarian'|'restricted';detail:string}{
 const local=localIdentityPolicy(s,p,controller);
 if(local.profile.isolated)return {status:'restricted',lock:'No independent household residence available at this remote location.',detail:'No registered civilian housing authority is available.'};
 if(local.siege)return {status:'restricted',lock:'New residence registrations are paused during siege.',detail:'Existing residence remains recorded; seek safety on a lawful route.'};
 if(local.permitLock)return {status:'humanitarian',lock:'',detail:'Civilian registration remains available independently of public programme clearance. It grants no citizenship, political authority or work permit.'};
 return {status:'open',lock:'',detail:'Civilian registration records the household address only; it does not change faction, property ownership or employment.'};
}
function hash(s:string){let n=0;for(const c of s)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;return n;}
export function generatedLocalFestival(p:PlanetData,s:CharacterState):PlanetaryFestivalDef|null {
 const i=planetIdentity(p); const ancestral=p.id==='pasaana',yearMod=ancestral?42:4,yearOffset=ancestral?35:hash(p.id)%4;
 const scheduled=(s.currentYear-yearOffset)%yearMod===0;
 if(i.isolated||!scheduled||regionalEmergency(s,p.id)) return null;
 return {id:ancestral?'pasaana_festival_ancestors':'local_heritage_'+p.id,name:i.festivalName,subtitle:'Community displays celebrating '+i.culture.toLowerCase()+'.',planetIds:[p.id],yearMod,yearOffset,cost:0,moraleDelta:4,affinityDelta:2,marketCantinaBoost:.08,marketCasinoBoost:0,marketDrydockBoost:i.kind==='industrial'?.08:0};
}

// Use a small, bounded wage differential on only matching civilian professions.
// Annual forecast and actual settlement both go through annualRates; no extra payout.
const industryJobs:Record<Kind,RegExp>={
 desert:/moisture|water|irrigation|farmer|vapor|repair/i,
 ocean:/marine|ocean|aquatic|fisher|ecolog|biotic|shipwright/i,
 forest:/ecolog|forest|botan|agricultur|farmer|artisan|conserv/i,
 industrial:/shipwright|mechanic|technician|engineer|industrial|repair|fabricat|machinist/i,
 urban:/accountant|financ|bank|broker|clerk|civil|admin|lawyer|journalist|diplom|translator/i,
 frontier:/courier|freight|supply|logistic|surveyor|merchant|repair/i,
 cold:/habitat|engineer|weather|research|supply|logistic/i,
 scholarly:/archive|librar|scholar|research|historian|teacher|curator/i,
 farming:/farmer|agricultur|botan|crop|grower|food|horticultur|irrigation|harvest/i,
 trade:/merchant|cargo|dock|freight|courier|logistic|shipping|port worker|hotel/i,
};
/** A known employer is a physical wage station, not a tourist destination.
 * Only a current matching appointment can supply this location; older saves without
 * a network and actual transfers fall back to the current work station. */
export function employerWagePlanetId(s:CharacterState,c:GameCatalog,job:JobData|undefined):string{
 const held=s.electionState?.heldOffice;
 // A lawful elected office has a permanent wage station. Ordinary travel does
 // not move its jurisdiction or expose its pay to the visitor's local market.
 if(job&&held&&held.inductedAsJob&&s.currentJobId===job.id&&job.id===held.linkedJobId&&job.id.startsWith('elected_')&&!heldOfficeJurisdictionLock(s,c,held))return held.planetId;
 const active=s.careerNetwork?.owner===s.id?s.careerNetwork.active:undefined;
 if(job&&active&&active.factionId===job.faction&&active.civilianLineId===job.civilianInstitution?.lineId&&active.specialty===getMeritSpecialty(job,getJobArchetype(job))&&c.planets.some(p=>p.id===active.planetId)){const required=getRequiredPlanetsForJob(job,c);if(!required.length||required.some(p=>p.id===active.planetId))return active.planetId;}
 return s.currentPlanetId;
}
export function localIndustryPremium(s:CharacterState,c:GameCatalog,job:JobData|undefined):number{
 const world=c.planets.find(v=>v.id===employerWagePlanetId(s,c,job));
 if(!world||!job||s.age<18||!s.alive||s.prison||s.sandboxRules?.challenge!=null||!isJobAgeEligible(s.age,job)||job.rankTier<1||job.rankTier>5||/_civ_business_owner(?:_t\d+)?$/i.test(job.id)||job.serviceGroup||/soldier|officer|commander|admiral|military|jedi|sith|trooper|senator|governor|negotiator/.test(job.title.toLowerCase()))return 0;
 const profile=planetIdentity(world);
 if(profile.isolated)return 0;
 const civilian=/civilian|independent|merchant|neutral/i.test(job.faction);
 if(!civilian)return 0;
 if(!industryJobs[profile.kind].test(job.title)||profile.kind!=='desert'&&/moisture farm/i.test(job.title))return 0;
 return 4;
}

export function localSchoolFocus(world:PlanetData|undefined):'science'|'service'|'craft'|'discovery'|undefined {
 if(!world)return;
 const profile=planetIdentity(world);
 if(profile.isolated)return;
 return ({desert:'craft',ocean:'science',forest:'science',industrial:'craft',urban:'service',frontier:'discovery',cold:'science',scholarly:'service',farming:'science',trade:'discovery'} satisfies Record<Kind,'science'|'service'|'craft'|'discovery'>)[profile.kind];
}
