// Each profession has a different training milestone, high-stakes review,
// recovery project, senior contribution and retirement epilogue. These are
// fictional story decisions, not instructions for performing real-world jobs.
export const careerJourneys = {
  medical: {
    training:'Clinic apprenticeship',lesson:'Listen to a senior caregiver and learn to communicate with patients.',mentor:'Dr. Nera Vol',stat:'intellect',risk:'A staffing shortage leaves patients waiting; a difficult case needs review.',
    bold:'Take responsibility for the difficult case',careful:'Ask for a supervised case review',shared:'Coordinate patient support with the care team',
    success:'The patients receive continuity of care, and the clinic recognizes your judgment.',failure:'The rushed review misses an important concern. The clinic records a complaint.',
    recover:'Participate in a supervised quality review',senior:'Establish a patient support scholarship',retire:'Write a guide for the next clinic team',
    credential:'Patient-care commendation',threshold:48,school:['science','service'],benefit:'Patient trust'
  },
  research: {
    training:'Archive fellowship',lesson:'Learn how to evaluate competing explanations and document your sources.',mentor:'Researcher Venn Tal',stat:'intellect',risk:'A colleague challenges your breakthrough just before a prestigious symposium.',
    bold:'Present the ambitious conclusion',careful:'Delay publication for verification',shared:'Invite a co-author to challenge the result',
    success:'The archive accepts the work and your contribution receives credit.',failure:'The conclusion is disputed, and the paper becomes a permanent contested record.',
    recover:'Correct the archive and publish the revision',senior:'Sponsor an independent researcher',retire:'Leave your research notebooks to a new scholar',
    credential:'Verified research citation',threshold:52,school:['science','discovery'],benefit:'Academic reputation'
  },
  technical: {
    training:'Guild workshop',lesson:'Complete a supervised craft project and document its quality.',mentor:'Guild assessor Tali Ren',stat:'intellect',risk:'A customer returns a troublesome commission just as a guild inspection is scheduled.',
    bold:'Promise a fast turnaround',careful:'Request a staged quality review',shared:'Invite another craftsperson to share the work',
    success:'The commission earns a guild quality mark.',failure:'The customer withdraws the order and the guild records a quality dispute.',
    recover:'Accept a smaller supervised commission',senior:'Train a new craft apprentice',retire:'Hand on your guild tools and workshop notes',
    credential:'Guild quality mark',threshold:45,school:['science','craft'],benefit:'Craft reputation'
  },
  commerce: {
    training:'Trade guild mentorship',lesson:'Learn to negotiate transparent contracts and plan a sustainable company.',mentor:'Merchant Sela Vonn',stat:'charisma',risk:'A large client wants a commitment that could stretch your staff beyond their capacity.',
    bold:'Accept the ambitious commercial commitment',careful:'Negotiate a smaller, sustainable contract',shared:'Invite a partner to share the obligation',
    success:'The deal strengthens your reputation as a reliable trader.',failure:'The client cancels part of the contract; your professional reputation suffers.',
    recover:'Offer a smaller transparent contract',senior:'Sponsor a new independent trader',retire:'Leave business lessons for the next proprietor',
    credential:'Commercial integrity citation',threshold:49,school:['craft','service'],benefit:'Trading reputation'
  },
  logistics: {
    training:'Depot rotation',lesson:'Shadow a dispatcher and learn to communicate delays to cargo owners.',mentor:'Dispatcher Jaro Pell',stat:'intellect',risk:'A disrupted transport schedule threatens several promised deliveries.',
    bold:'Promise the original delivery schedule',careful:'Negotiate realistic arrival windows',shared:'Coordinate with another freight crew',
    success:'The depot meets its revised commitments and customers return.',failure:'Some clients leave after a missed commitment; the delay remains on record.',
    recover:'Rebuild customer confidence through a supervised rotation',senior:'Fund a trainee dispatcher position',retire:'Pass the depot ledger to a younger dispatcher',
    credential:'Dependable carrier citation',threshold:46,school:['craft','discovery'],benefit:'Freight reliability'
  },
  service: {
    training:'Venue apprenticeship',lesson:'Shadow an experienced host and discover what audiences value.',mentor:'Host Lira Thorne',stat:'charisma',risk:'A demanding client wants a performance or event that your small team may not be able to deliver.',
    bold:'Accept the prestigious engagement',careful:'Set clear expectations with the client',shared:'Collaborate on a smaller community event',
    success:'The audience responds warmly, opening new recommendations.',failure:'The engagement disappoints and the client leaves an unfavorable review.',
    recover:'Arrange a modest community performance',senior:'Create a stage for an emerging performer',retire:'Record the stories of your guests and collaborators',
    credential:'Audience distinction',threshold:44,school:['service','craft'],benefit:'Audience reputation'
  },
  civic: {
    training:'Public service practicum',lesson:'Observe a public forum and learn how to listen to conflicting interests.',mentor:'Registrar Veya Olan',stat:'charisma',risk:'A contentious public proposal pits influential supporters against residents.',
    bold:'Put your own proposal forward',careful:'Request a transparent public consultation',shared:'Build a cross-community compromise',
    success:'Your contribution is recognized in the public record.',failure:'The proposal loses public confidence and attracts criticism.',
    recover:'Hold a follow-up listening session',senior:'Sponsor a civic education initiative',retire:'Preserve the public record for future citizens',
    credential:'Public service citation',threshold:51,school:['service','science'],benefit:'Public trust'
  },
  flight: {
    training:'Flight academy mentorship',lesson:'Study crew coordination and the responsibilities of long journeys.',mentor:'Navigator Sorin Daro',stat:'intellect',risk:'A difficult duty rotation places pressure on your crew and your reputation.',
    bold:'Volunteer to lead the demanding rotation',careful:'Ask for an additional crew readiness review',shared:'Share the responsibility with an experienced colleague',
    success:'The crew completes the rotation and acknowledges your leadership.',failure:'The rotation is interrupted and the crew records its concerns.',
    recover:'Take a supervised crew welfare rotation',senior:'Mentor a new navigator',retire:'Give your flight journal to a young pilot',
    credential:'Crew leadership citation',threshold:50,school:['discovery','science'],benefit:'Crew confidence'
  },
  military: {
    training:'Service academy mentor',lesson:'Learn unit responsibilities, peer support and professional conduct.',mentor:'Veteran Jessa Korr',stat:'charisma',risk:'Your unit returns from a difficult assignment. Junior members disagree about how their welfare concerns should be handled.',
    bold:'Take sole responsibility for the unit report',careful:'Request a formal welfare review',shared:'Give the returning members a collective voice',
    success:'The unit acknowledges your leadership and puts the welfare issue on record.',failure:'The unit disputes your report, and a commendation is withheld.',
    recover:'Accept a peer-led service review',senior:'Establish a veteran mentoring circle',retire:'Preserve the names and memories of the unit',
    credential:'Service leadership commendation',threshold:47,school:['service','discovery'],benefit:'Unit confidence'
  },
  force: {
    training:'Reflection with a teacher',lesson:'Study your tradition through patience, attention and reflection.',mentor:'Archivist Varo Sen',stat:'intellect',risk:'Your peers disagree over the interpretation of an old teaching and look to you for guidance.',
    bold:'Offer your own uncompromising interpretation',careful:'Study the teaching before advising anyone',shared:'Listen to different perspectives together',
    success:'Your reflection earns recognition within your tradition.',failure:'Your interpretation alienates some peers; their doubts remain in the record.',
    recover:'Return to study and invite honest feedback',senior:'Offer a young student patient guidance',retire:'Leave an account of your teachings',
    credential:'Reflection citation',threshold:50,school:['science','service'],benefit:'Order reputation'
  },
  underworld: {
    training:'Fringe apprenticeship',lesson:'Learn to recognize promises, loyalties and the consequences of unreliable associates.',mentor:'Broker Jori Venn',stat:'charisma',risk:'Two associates are in conflict over a promise and expect you to choose a side.',
    bold:'Stand behind your own promise',careful:'Decline to promise more than you can deliver',shared:'Mediate the two accounts',
    success:'Your associates respect the way you handled the disagreement.',failure:'A former associate no longer trusts you and records the broken promise.',
    recover:'Acknowledge the broken promise openly',senior:'Help a former associate return to civilian work',retire:'Settle old obligations before leaving the fringe',
    credential:'Reliability reputation',threshold:47,school:['service','craft'],benefit:'Fringe reputation'
  },
} as const;
export type Profession = keyof typeof careerJourneys;
export type Source = 'school'|'family'|'service'|'business'|'politics';
export const sourceNames:Record<Source,string>={school:'School friendship',family:'Family conflict',service:'Service bond',business:'Business rivalry',politics:'Political decision'};
