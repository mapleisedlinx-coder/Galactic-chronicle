// Named-world civilian identities based on the game's own planet descriptions.
// Traditions, workshops, lessons and local rules below are original simulated
// civic life, not claims that an invented festival or statute is canon.
// The controlling regime and active era continue to determine actual access.
type NamedIdentity={culture?:string;industry?:string;school?:string;lesson?:string;work?:string;custom?:string;statute?:string;festival?:string;skill?:'intellect'|'charisma'|'morale'};
const rows = `
coruscant|Neighbourhoods above and below the city spires|Administration and metropolitan services|District governance and interspecies languages|Respect shared public spaces and neighbourhood customs|District Cultures
tatooine|Moisture-farm hospitality and desert survival|Water extraction and salvage|Water accounting and practical mechanics|Share scarce water and keep agreements with neighbouring settlements|Twin Suns Community
naboo|Classical arts and civic stewardship|Agriculture and plasma commerce|Art, ecology and public service|Protect the rivers and respect communal plazas|Theed Arts and Harvest
nar_shaddaa|Vertical neighbourhoods of migrants and traders|Port services and informal markets|Languages and market arithmetic|Keep promises at crowded docks and respect household boundaries|Promenade Community
mandalore|Clan memory and civilian craftsmanship|Beskar craft and engineering|Clan history and materials science|Ask hosts about current clan customs|Clan Heritage
korriban|Remote scholarly expeditions and ancient history|Surveying and archaeological conservation|Ancient inscriptions and expedition records|Do not disturb restricted tombs|Valley Expedition
lothal|Prairie communities and family farms|Grain production and local workshops|Soil science and cooperative logistics|Obtain permission before crossing farm holdings|Prairie Harvest
onderon|Iziz communities and jungle stewardship|Fortress-city trade and forest livelihoods|Urban history and jungle ecology|Respect city gates and protected wildlife|Iziz Founders
christophsis|Crystal-city neighbourhoods|Mineral processing and gemstone trade|Mineralogy and urban design|Respect public crystal structures|Crystal Crafts
dantooine|Savanna settlements and reflective learning|Pastoral agriculture and crystal survey|Agricultural science and enclave history|Leave ruins undisturbed|Savanna Market
corellia|Independent shipwright families|Shipbuilding and freight services|Engineering and navigation|Share workshop credit and keep dock appointments|Shipwrights Exhibition
bespin|Floating-city neighbourhoods and refinery workers|Tibanna extraction and port trade|Atmospheric science and commercial accounting|Respect platform safety boundaries|Cloud City Trade
kashyyyk|Wookiee household bonds and canopy stewardship|Forest crafts and ecological cultivation|Canopy ecology and oral tradition|Ask before entering family-held tree homes|Canopy Crafts
mon_cala|Mon Calamari and Quarren coastal communities|Aquatic engineering and shipbuilding|Marine ecology and structural design|Respect tidal habitats and interspecies customs|Ocean Heritage
csilla|Subterranean communities and Chiss civic service|Habitat technologies and navigation|Cold-weather engineering and star charts|Respect protected transit areas|Under-Ice Lights
kamino|Ocean-settlement technical communities|Biotechnology and ocean engineering|Biology and habitat systems|Follow laboratory and platform access rules|Ocean Research
mustafar|Difficult refinery settlements and shift communities|Mineral extraction and refining|Geology and resource management|Observe lava-zone restrictions|Workshop Community
dathomir|Isolated clan traditions and wild landscapes|Small-scale craft and ecological survey|Local oral traditions and safe field study|Respect clan territory and wildlife|Clan Memory
canto_bight|Service workers amid resort luxury|Hospitality and leisure services|Languages and hospitality management|Keep public events family-friendly and licensed|Seaside Arts
dagobah|Remote field-study and survival camps|Ecological observation|Wetland ecology and field journaling|Protect undisturbed marsh habitats|Wetland Expedition
exegol|Isolated hidden expedition records|Remote survey and preservation|Navigation and archival research|Access only authorized expedition areas|Hidden Archives
alderaan|Universities, arts and diplomatic traditions|Agriculture and public service|Mediation, art and ecology|Respect memorials and public gardens|Peace and Arts
kuat|Orbital shipyard neighbourhoods|Heavy ship construction and industrial services|Industrial design and materials|Observe secure shipyard access procedures|Orbital Crafts
tython|Ancient Force heritage and study retreats|Cultural preservation and research|History and environmental observation|Respect secluded heritage sites|Temple Study
jakku|Salvagers and frontier survival communities|Scrap recovery and repair|Materials reuse and practical arithmetic|Respect marked salvage claims|Salvage Exchange
ord_mantell|Repair yards and crossroads communities|Reclamation and logistics|Repair science and route planning|Register salvaged goods where required|Workshop Exchange
ryloth|Mesa settlements and Twi'lek community traditions|Local agriculture and mineral trades|Water stewardship and oral history|Respect households and shelter routes|Mesa Heritage
geonosis|Hive communities and industrial craftsmanship|Foundries and materials production|Materials and structure|Observe hive access and industrial safety rules|Hive Crafts
kessel|Remote industrial work camps|Mining and resource processing|Resource accounting and geology|Respect labor safety and authorized access|Workers Exchange
hoth|Isolated cold-weather camps|Shelter supplies and field science|Meteorology and habitat maintenance|Remain in safe shelter during severe weather|Expedition Shelter
endor|Ewok communities and ancient forests|Forest crafts and ecological study|Woodland traditions and plant ecology|Seek consent before visiting community lands|Forest Crafts
scarif|Coastal work settlements and protected sites|Port maintenance and records services|Coastal ecology and recordkeeping|Respect restricted archive areas|Coastal Exchange
taris|Rebuilding neighbourhoods and street markets|Repair trades and commerce|Urban restoration and practical crafts|Protect vulnerable district residents|Lower-City Crafts
malachor|Remote ancient heritage expeditions|Surveying and preservation|Ruins and expedition safety|Restricted ruins require supervised study|Ruins Study
odessen|Independent frontier refuge communities|Supply services and ecological research|Logistics and environmental science|Respect shared refuge space|Refuge Community
ilum|Remote crystal-cavern stewardship and expeditions|Geological survey and conservation|Mineralogy and expedition navigation|Protected caverns require appropriate access|Crystal Study
jedha|Pilgrimage and plural spiritual traditions|Hospitality and heritage preservation|Languages and local history|Respect sacred paths and customary hospitality|Pilgrims Heritage
nevarro|Trade settlements and civic reconstruction|Port services and local enterprise|Civic administration and market math|Register market activity under local rules|Civic Market
yavin_4|Remote jungle heritage and study communities|Ecological survey and preservation|Archaeology and jungle ecology|Protected ruins require consent and careful study|Temple Heritage
felucia|Fungal forest and healing-plant communities|Botanical research and medicinal agriculture|Plant science and ecosystem care|Protected plants require permission to collect|Healing Garden
mygeeto|Crystal-city work communities|Minerals and financial services|Geology and cooperative accounting|Respect mining-site safety and registered claims|Crystal Ledger
takodana|Lakeshore gathering and hospitality traditions|Guest services and heritage trade|Languages and local history|Honor guest privacy and refuge customs|Lakeshore Gathering
sullust|Subterranean industrial communities|Fabrication and shipyard logistics|Geothermal systems and industrial design|Follow subterranean transit and factory safety rules|Foundry Exhibition
umbara|Low-light communities and technical specialists|Optical technologies and research|Low-light ecology and applied optics|Respect restricted equipment and public safety|Twilight Sciences
manaan|Selkath coastal society and neutral trade|Healing resources and marine research|Marine medicine and neutrality studies|Honor local neutrality and medicinal conservation rules|Ahto Ocean Heritage
thyferra|Rainforest growing communities and health-production workers|Medicinal agriculture and processing|Botany and medical supply accounting|Respect common growing zones|Medicine Growers
kaleth|Temple heritage and mountain study|Historical preservation|Ancient writings and mountain ecology|Keep heritage records intact|Temple Archive
ziost|Cold woodland settlements and historic civic sites|Shelter services and forestry|Cold-climate ecology and history|Observe access and shelter rules|Winter Memory
iridonia|Zabrak clan communities and rocky settlements|Local craft and stonework|Geology and oral traditions|Observe the customs of each host clan|Clan Crafts
alpheridies|Miraluka scholarly communities|Education and archival work|Accessible learning and philosophical history|Practice respectful inclusive communication|Scholars Gathering
dorin|Kel Dor communities and atmospheric expertise|Atmosphere-compatible habitat systems|Environmental science and local wisdom|Observe atmospheric access requirements|Atmosphere Science
dxun|Isolated jungle expeditions and clan history|Field supply and heritage survey|Jungle ecology and field study|Protect wild habitats and respect secluded sites|Forest Expedition
mirial|Mirialan heritage and contemplative traditions|Artisanship and small enterprise|Geometry and oral history|Respect personal cultural symbols|Patterns and Stories
rodia|Domed settlements and clan communities|Manufacturing and local trade|Humidity-compatible engineering and ecology|Respect community hunting and wildlife rules|Dome Market
dromund_kaas|Storm-city communities and historic imperial administration|Habitat engineering and administrative services|Meteorology and civic history|Observe storm safety and local access requirements|Storm City
hetzel|Growing cooperatives and agricultural villages|Food production and freight|Agriculture and crop logistics|Respect harvest schedules and shared storage|Harvest Exchange
valo|Frontier fair and lakeside neighbourhoods|Local trade and civic services|Public design and community history|Keep shared fairgrounds accessible|Lakeside Exhibition
starlight_sector|Frontier station and relief communities|Supply coordination and station maintenance|Emergency logistics and station systems|Observe station safety and docking schedules|Station Relief
batuu|Black Spire trading and travellers|Port services and small commerce|Languages and route records|Honor outpost agreements and guest privacy|Outpost Market
shili|Togruta communities and grassland heritage|Agriculture and regional crafts|Grassland ecology and oral tradition|Respect community habitats|Red Grass Gathering
eiram|Archipelago communities and diplomatic hospitality|Deep-sea medicinal research|Ocean science and public service|Protect marine habitats and shared ports|Emerald Tide
eriadu|Industrial working districts and route trade|Heavy industry and shipping|Industrial systems and supply planning|Respect public air-quality and workplace rules|Rimma Trade
kiros|Togruta artisan and pacifist communities|Sculpture and local craft|Visual arts and cooperative design|Honor artistic attribution and peaceful gatherings|Sculptors Gathering
ferrix|Salvage families and neighbourhood solidarity|Repair and materials reclamation|Practical metallurgy and local history|Respect communal memorials and workshop claims|Salvage Heritage
lasan|Lasat ancestral history and local communities|Craft and cultural preservation|Oral history and landscape studies|Respect surviving heritage sites|Ancestral Memory
chandrila|Democratic public forums and coastal communities|Public services and agriculture|Deliberation and civic studies|Respect the right of residents to speak|Hanna City Forum
bothawui|Bothan diplomatic and information professions|Embassy and information services|Languages and records ethics|Respect personal and institutional privacy|Languages Exchange
kothlis|Coastal Bothan communities|Port trade and records services|Coastal ecology and communication|Respect private communications|Coastal Heritage
hosnian_prime|Urban civic and diplomatic communities|Public administration and metropolitan services|Public finance and civic history|Protect civic memorials and public access rules|Senate District
d_qar|Remote camp and expedition communities|Supply servicing and habitat support|Field logistics and ecology|Respect authorized camp access|Camp Exchange
ajan_kloss|Secluded jungle study and refuge camps|Field supply and ecological survey|Forest ecology and reflective practice|Respect secluded study spaces|Forest Study
kijimi|Mountain artisans and neighbourhood workshops|Droidsmith craft and local trade|Small mechanisms and winter planning|Observe mountain weather and workshop rules|Mountain Crafts
glee_anselm|Nautolan and Anselmi coastal societies|Marine cultivation and habitat services|Marine ecology and amphibious habitats|Respect reef conservation|Reef Heritage
byss|Secluded fortress-region settlements|Habitat services and archival survey|Energy and civic history|Respect actual restricted areas|Historical Study
empress_teta|Cinnagar communities and carbonite trade|Metals and commercial services|Materials and ancient history|Respect registered trade claims|Cinnagar Crafts
prakith|Mountain fortress-region communities|Habitat engineering and local supply|Geology and mountain planning|Respect local secured access zones|Mountain Exchange
khomm|Orderly technical communities and generational identity|Biological research and public services|Biology and generational history|Treat residents' identity and consent with care|Life Sciences
ojom|Floating-station workers and Besalisk hospitality|Dockside kitchens and station logistics|Food science and station supplies|Respect station access and kitchen safety|Dockside Cuisine
anaxes|Naval academy communities and savanna towns|Training services and freight support|Navigation and civic history|Respect academy and public training boundaries|Academy Exhibition
alsakan|Ring-city residents and ancient route rivalry|Commercial services and civic administration|Ocean-city planning and diplomatic history|Honor port and assembly rules|Ring City Heritage
brentaal_iv|Crossroads merchant families|Freight forwarding and commerce|Route planning and bookkeeping|Observe registered freight schedules|Crossroads Market
duro|Duros orbital communities and navigation tradition|Astrogation and drive engineering|Star charts and orbital habitats|Respect docking and habitat access|Navigators Exhibition
rendili|Traditional shipwright communities|Ship design and industrial crafts|Drafting and materials science|Observe shared workshop standards|Ship Designers
humbarine|Founder-city heritage and rebuilding communities|Repair and metropolitan services|Urban restoration and history|Protect public memorials|City Restoration
tepasi|Agricultural estates and rural communities|Agriculture and regional manufacturing|Agronomy and cooperative finance|Respect crop schedules and land access|Estate Harvest
nubia|Technical craftsmanship and design workshops|Drive engineering and vessel design|Industrial design and mechanics|Respect workshop access and attribution|Nubian Design
metellos|Vertical communities and industrial districts|Manufacturing and city logistics|Habitat planning and access equity|Observe vertical transit safety|Stratoblock Community
cato_neimoidia|Bridge-city commercial neighbourhoods|Commercial finance and services|Trade economics and bridge structures|Respect registered transactions and public walkways|Bridge Market
neimoidia|Fungal-city merchant communities|Commerce and habitat cultivation|Market mathematics and fungal ecology|Honor fair-market agreements|Merchant Heritage
fondor|Orbital industrial communities|Heavy fabrication and shipbuilding|Shipyard design and materials|Observe industrial safety and access boundaries|Orbital Shipwright
carida|High-gravity academy and civilian settlements|Training and habitat services|Gravity-adapted mechanics and field study|Respect training and habitat boundaries|Savanna Academy
commenor|Neutral-route merchant communities|Freight logistics and commerce|Route economics and market mediation|Honor trade agreements and public neutrality|Trade Spine
arkania|Arkanian scientific and tundra communities|Biotechnology and precision craft|Biology and cold-weather science|Respect experimental consent and laboratory rules|Science Exhibition
balmorra|Manufacturing neighbourhoods and worker solidarity|Industrial fabrication and repair|Materials science and practical mechanics|Follow workshop safety requirements|Factory Crafts
castell|Gossam commercial and urban communities|Commerce and corporate services|Languages and accounting|Honor registered market obligations|Tower Markets
borleias|Tropical transit and habitat communities|Supply and agricultural services|Jungle ecology and logistics|Respect protected transit areas|Jungle Market
falleen|House traditions and urban civic life|Cultural services and commerce|Art, languages and local history|Respect individual and household boundaries|Jade Heritage
bilbringi|Orbital asteroid work communities|Zero-gravity construction and maintenance|Orbital engineering and resource planning|Observe habitat and docking safety rules|Asteroid Crafts
hapes|Mist-shrouded civic and household traditions|Luxury craft and commercial services|Local history and marine navigation|Respect household and public customs|Consortium Heritage
bestine_iv|Island-chain settlements and port communities|Maritime supply and commerce|Navigation and coastal studies|Observe tidal travel requirements|Island Port
cerea|Agrarian communities and local conservation|Sustainable agriculture and traditional crafts|Ecology and cultivation|Respect community land-use limits|Meadow Harvest
champala|Chagrian coastal and coral-city society|Marine cultivation and habitat craft|Tidal ecology and engineering|Protect coral habitat and tidal access|Coral Heritage
obroa_skai|Library communities and scholars|Research and archival services|Historical records and star charts|Respect library access and preservation|Archive Scholars
taanab|Farm cooperatives and orbital-shipment communities|Commercial agriculture and cargo services|Crop accounting and freight planning|Respect common storage and transport schedules|Cargo Harvest
zeltros|Creative communities and welcoming social traditions|Arts and guest services|Design, languages and hospitality|Respect personal consent and privacy|Arts Celebration
denon|Layered urban communities at route crossroads|Urban supply and commercial services|City systems and route planning|Respect public transport and neighbourhood rules|Crossroads Culture
ambria|Remote desert settlements and study expeditions|Habitat supplies and ecological research|Water stewardship and field records|Observe protected lake access|Desert Study
mimban|Wetland settlements and hard-weather communities|Habitat repair and regional trade|Wet-weather ecology and shelter planning|Respect unsafe wetlands and shelter boundaries|Marsh Crafts
gyndine|River-port workers and trade communities|Shipyard services and river logistics|Hydrology and freight accounting|Observe river-port scheduling and safety|River Port
woostri|Coastal archive and banking communities|Data services and tourism|Records management and marine science|Respect private account and record access|Coastal Archives
nkllon|Mobile mining settlements and extreme-temperature workers|Mining and mobile habitat engineering|Heat management and geology|Observe habitat shadow and safety limits|Mineral Study
chazwa|Crossroads transit settlements|Port control and supply services|Route planning and civic records|Observe registered transit schedules|Perlemian Exchange
aquaris|Ocean-dome communities|Marine habitats and coastal research|Habitat engineering and marine science|Observe dome and diving safety|Dome Lights
thustra|Long-lived Sephi woodland communities|Forestry and community crafts|Forest ecology and intergenerational history|Respect elders and community lands|Twilight Heritage
utapau|Cliff-city and sinkhole communities|Starport services and construction|Geology and structural engineering|Respect cliffside paths and port safety|Cliffside Crafts
malastare|Dug and Gran communities and market districts|Fuel commerce and race services|Mechanics and resource accounting|Respect regulated races and protected wildlife|Fuel and Crafts
trandosha|Guild communities and local trade|Guiding services and craft trade|Civic law and ecological study|Observe wildlife and visitor protection rules|Guild Heritage
ithor|Herdship communities and ecological stewardship|Ecological research and cultivation|Botany and conservation|Protected forest access requires local consent|Herdship Gardens
toydaria|Lake settlements and merchant families|Marsh agriculture and trade|Civic commerce and wetland ecology|Honor market agreements and shoreline rules|Lake Market
ruusan|Canyon settlements and historic memory|Agriculture and heritage preservation|Local history and geology|Respect memorial sites|Valley Heritage
vjun|Remote acid-weather settlements|Protective equipment and habitat support|Chemistry and habitat safety|Follow weather shelter restrictions|Shelter Crafts
saleucami|Caldera farms and quiet rural communities|Agriculture and small workshops|Crop science and practical repairs|Respect private farms and common water access|Caldera Harvest
kaller|Forest plateau communities and historic settlements|Forestry and habitat craft|Cold-weather ecology and oral history|Protect local shelters and memorials|Plateau Heritage
bimmisaari|Bimm storytelling and guest hospitality|Artisan trade and travel services|Oral literature and languages|Respect storytellers' consent and guest customs|Storytellers Fair
garel|Urban starport neighbourhoods|Freight services and local repair|Logistics and market math|Observe registered port and marketplace rules|Starport Market
sorgan|Forest-marsh village communities|Aquaculture and small agriculture|Wetland ecology and food cultivation|Protect shared ponds and village paths|Pond Harvest
myrkr|Forest settlements and unusual wildlife|Botanical survey and small-scale trade|Ecology and geology|Respect wildlife habitats and protected land|Woodland Survey
honoghr|Noghri clan communities and ecological recovery|Land restoration and local craft|Soil recovery and oral history|Honor affected community land and recovery efforts|Land Renewal
daiyu|Rainy metropolitan neighbourhoods and migrant communities|Market services and repairs|Urban languages and local accounting|Respect private residences and community safety|Night Market
mapuzo|Mining communities and freight-depot workers|Mineral processing and logistics|Geology and supply records|Respect depot access and protected residences|Depot Crafts
raxus|Terraced civic communities and political traditions|Administration and agriculture|Civic history and negotiation|Respect public access and local assembly rules|Terrace Forum
serenno|Great House traditions and mountain communities|Agriculture and fine craft|Local history and finance|Respect household property and public spaces|Mountain Heritage
nal_hutta|Marsh settlements and commercial households|Trade services and habitat maintenance|Market arithmetic and wetland systems|Respect residents and registered market activity|Marsh Exchange
florrum|Geyser-region remote camps|Supply services and habitat maintenance|Geology and water safety|Respect private territory and unsafe geysers|Mesa Crafts
concord_dawn|Agricultural communities and Mandalorian clan memory|Farming and traditional craft|Agricultural science and clan history|Honor clan boundaries and farm claims|Protectors Harvest
krownest|Mandalorian mountain clan communities|Forest craft and habitat supplies|Weather science and clan history|Observe seasonal access and household customs|Pine Heritage
kalevala|Cliff and coastal Mandalorian communities|Marine supplies and historic craft|Storm planning and local history|Respect private historical estates|Cliff Heritage
concordia|Mining communities and Mandalorian clan heritage|Metals and agricultural craft|Mineral science and heritage|Observe mine safety and clan access|Moon Crafts
aldhani|Highland communities and sky-watching traditions|Agriculture and local hospitality|Astronomy and highland ecology|Respect traditional gathering sites|Highland Sky
narkina_5|Remote ocean-industrial sites|Habitat maintenance and energy systems|Ocean engineering and resource planning|Respect actual restricted industrial access|Ocean Study
bracca|Reclamation workers and repair communities|Ship salvage and materials reuse|Mechanical safety and recycling|Respect registered salvage claims|Reclaimed Crafts
bogano|Secluded ecological and heritage expeditions|Field survey and conservation|Geology and archaeology|Protect restricted vaults and habitats|Limestone Survey
zeffo|Alpine settlements and ancient heritage|Archaeological conservation and local craft|Ancient records and mountain ecology|Respect supervised heritage access|Mountain Memory
koboh|Rambler frontier and canyon settlements|Repair, supply and surveying|Geology and field logistics|Respect hazardous canyon access|Rambler Market
tanalorr|Secluded sanctuary and expedition study|Habitat support and ecological survey|Navigation and local observation|Preserve refuge privacy and restricted access|Sanctuary Study
crait|Remote mineral-extraction camps|Salt and mineral surveying|Geology and shelter planning|Respect fragile salt flats and facility access|Salt Study
polis_massa|Asteroid-station medical and research communities|Medical services and archaeology|Space habitats and healthcare science|Respect patient privacy and station safety|Station Sciences
rattatak|Arid settlement communities and scarce resources|Repair craft and local supply|Water stewardship and civic history|Observe regulated public events and local safety|Settlement Market
telos_iv|Restoration communities and station residents|Ecological reconstruction and habitat engineering|Ecosystem recovery and station studies|Respect restoration zones|Restoration Gardens
wayland|Forest communities and isolated research sites|Forestry and ecological study|Local ecology and records|Respect private research areas and protected forests|Forest Memory
boz_pity|Monolith heritage and remote route settlements|Conservation and transit supply|Archaeology and geography|Respect burial grounds and memorials|Monolith Heritage
kef_bir|Stormy ocean settlements and remote survey camps|Marine supply and habitat repair|Weather science and ocean ecology|Respect hazardous coastal salvage sites|Storm Coast
pasaana|Aki-Aki communities and ancestral traditions|Artisan craft and desert hospitality|Oral history and water stewardship|Respect ancestral gathering customs|Ancestral Heritage
at_attin|Secluded planned-community and archival traditions|Civic administration and precision craft|Records and economic history|Respect local access restrictions and records|Community Archive
seatos|Crimson cliff communities and migrating wildlife|Ecological survey and local trade|Wildlife ecology and geography|Protect wildlife routes and restricted heritage sites|Cliff Ecology
sernpidal|Frontier communities and historical memory|Local supplies and agriculture|Resource planning and disaster preparedness|Respect surviving records and actual habitability|Frontier Memory
muunilinst|Financial-city communities and port services|Banking and commercial accounting|Finance and records ethics|Respect financial disclosures and account privacy|High Port Finance
hypori|Industrial settlement and recovery communities|Factory supply and materials reclamation|Mechanical science and restoration|Respect industrial hazard zones|Factory Recovery
zygerria|Mesa-city and historical royal institutions|Local commerce and agriculture|Civic rights and market history|Respect individual freedom and current local law|Mesa Civic
ossus|Ancient educational heritage and scholars|Education and heritage preservation|Historical texts and languages|Protect archives and study sites|Library Heritage
pantora|Pantoran civic society and orbital communities|Administration and habitat services|Civic studies and atmospheric science|Honor public forums and habitat access|Moon Forum
eadu|Mountain industrial and research sites|Resource processing and habitat engineering|Meteorology and geology|Respect restricted access and storm safety|Mountain Sciences
lahmu|Volcanic farming communities and rural households|Agriculture and water systems|Crop science and practical mechanics|Respect family holdings and common water|Black Sand Harvest
jabiim|Wet-weather settlements and rebuilding communities|Shelter maintenance and logistics|Soil science and weather planning|Respect safe transit and protected refuges|Shelter Community
arvala_7|Canyon-frontier farmsteads|Water farming and repair craft|Water conservation and small workshop skills|Respect farm claims and scarce water|Canyon Market
mortis|Singular remote Force heritage and reflection|Expedition study, not ordinary commerce|Reflective observation and record preservation|Do not invent a permanent urban settlement|Remote Reflection
rishi|Tropical corridor settlements and port communities|Freight logistics and agricultural supply|Navigation and tropical ecology|Observe port and local land access rules|Corridor Market
lira_san|Lasat ancestral sanctuary and local traditions|Cultural preservation and community agriculture|Oral history and sanctuary ecology|Honor local sanctuary customs|Ancestral Gathering
zakuul|Spire-city neighbourhoods and swamp environments|Urban services and habitat engineering|City systems and wetland science|Respect public spaces and habitat safety|Spire Culture
bakura|Frontier families and engineering communities|Repulsorlift engineering and agriculture|Applied mechanics and crop science|Respect workshop and farm property|Frontier Engineering
peridea|Distant heritage and remote expedition records|Archaeological survey and refuge supplies|Ancient records and navigation|Respect secluded sites and the limits of access|Distant Heritage
kalee|Kaleesh clan history and canyon communities|Local agriculture and traditional craft|Oral history and landscape science|Respect clan lands and household customs|Canyon Heritage
atollon|Remote fungal-desert camps and wildlife|Field ecology and expedition supplies|Ecology and habitat safety|Observe fragile habitats and actual camp access|Fungal Study
teth|Jungle mesa settlements and monastery heritage|Local agriculture and heritage preservation|Forest ecology and historic records|Respect monastery boundaries and secluded sites|Mesa Heritage
ahch_to|Secluded islands and contemplative heritage|Small-scale habitat supplies and conservation|Island ecology and ancient records|Respect protected study places and fragile ecosystems|Island Study
rakata_prime|Island heritage and ancient cultural records|Archaeological conservation and coastal ecology|Ancient history and marine studies|Respect fragile heritage and protected coastlines|Island Heritage
zonama_sekot|Living-world stewardship and ecological community|Organic cultivation and systems study|Living ecology and symbiosis|Respect local ecological consent and conservation|Living Gardens
nirauan|Remote cliff strongholds and regional communities|Habitat logistics and surveying|Geography and route studies|Respect actual secured access and cliff safety|Basalt Heritage
`.trim().split('\n');
export const namedWorldIdentity:Record<string,NamedIdentity>=Object.fromEntries(rows.map(row=>{
 const [id,culture,industry,school,custom,festival]=row.split('|');
 return [id,{culture,industry,school,lesson:'Study '+school.toLowerCase()+' through a supervised local project',work:'Help a local institution with '+industry.toLowerCase()+' records',custom:custom.replace(/[.!?]$/,'')+'.',statute:custom.replace(/[.!?]$/,'')+'. Local clearance and permissions follow the current administration.',festival:festival+' Gathering'}];
}));
