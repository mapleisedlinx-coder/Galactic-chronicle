import type { CareerArcDef } from './model';

/** Fictional service, tradition and personal obligations, never operational instructions. */
export const careerArcContentC: readonly CareerArcDef[] = [
  {
    id: 'military-returning-unit', profession: 'military', title: 'The returning unit',
    introduction: 'A return to ordinary duties can be harder than the departure. Your appointment presents an opportunity to make room for the welfare of fellow service members without acting beyond your remit.',
    skill: 'charisma', difficulty: 0,
    approaches: [
      { id: 'welfare', mode: 'performance', label: 'Speak up for time to recover', success: 'You made a considered case for recovery and continuity of care within the scope of your appointment.', failure: 'Your case did not establish a workable balance between duties and recovery. It remains a concern rather than an approved commitment.' },
      { id: 'shared-responsibility', mode: 'collaboration', label: 'Invite a colleague to share the concern', success: 'You approached a colleague with respect and made space for another perspective on returning to ordinary life.', failure: 'The discussion did not produce an agreed approach; some disagreements need more time.' },
      { id: 'welfare-review', mode: 'evidence', label: 'Ask for a review through established channels', success: 'You submitted a clear account of the concern without making promises on behalf of the service.', failure: 'The account was not complete enough for a convincing review.' },
    ],
    returnTitle: 'After the welcome home', returnText: 'The question of how service members return to everyday duties deserves a second look. Which part of your earlier response is worth continuing?',
    repairLabel: 'Acknowledge the limits of your first response', repairText: 'You recognized that your earlier approach did not resolve every concern and took responsibility for your own contribution.',
    followupLabel: 'Stand by a measured commitment', followupText: 'You returned to the welfare question and affirmed the limits of what you personally could promise.',
    legacyTitle: 'What service owed its people', legacyText: 'The question of what service owed its people remained with you long after the immediate decision. You remembered the limits of your own contribution.',
  },
  {
    id: 'military-memorial', profession: 'military', title: 'The memorial',
    introduction: 'How should a service remember the past when accounts differ? You consider what your own contribution to its remembrance should say, and which details belong to other people’s memories.',
    skill: 'intellect', difficulty: 4,
    approaches: [
      { id: 'personal-account', mode: 'performance', label: 'Write only what you can personally attest', success: 'You prepared a restrained account that distinguished your own experience from someone else’s testimony.', failure: 'The proposed account was too uncertain to stand without qualification.' },
      { id: 'hear-others', mode: 'collaboration', label: 'Make room for another account', success: 'You listened to a different perspective without treating differences in recollection as disloyalty.', failure: 'You could not find a shared understanding, and did not claim that the differing accounts had been settled.' },
      { id: 'preserve-record', mode: 'evidence', label: 'Separate the attested record from uncertain detail', success: 'Your contribution made the distinction between documented service and uncertain recollection clear.', failure: 'The available record did not justify the interpretation you hoped to offer.' },
    ],
    returnTitle: 'What remains on the record', returnText: 'Your earlier approach to remembrance is worth reconsidering. Accuracy and respect are still important even if others would prefer a simpler account.',
    repairLabel: 'Withdraw an uncertain interpretation', repairText: 'You acknowledged where the account exceeded what you could support and kept the uncertainty visible.',
    followupLabel: 'Maintain the distinction between memory and fact', followupText: 'You affirmed your original limits on the account rather than turning a personal recollection into official history.',
    legacyTitle: 'A service remembered honestly', legacyText: 'Your approach to remembrance became part of your service rather than an official verdict on anybody else’s history.',
  },
  {
    id: 'force-student-doubt', profession: 'force', title: 'The student who doubts',
    introduction: 'Doubt can have a place in study, whatever tradition shapes your appointment. Consider how to respond to uncertainty while respecting the independence of other students and the limits of your own training.',
    skill: 'charisma', difficulty: -3,
    approaches: [
      { id: 'listen', mode: 'performance', label: 'Offer a patient, nonjudgmental conversation', success: 'You considered doubt without treating uncertainty as failure or promising answers you did not possess.', failure: 'Your first response did not make enough room for uncertainty; conviction alone was not an answer.' },
      { id: 'peer-mentor', mode: 'collaboration', label: 'Ask a trusted colleague how to offer support', success: 'You sought another perspective instead of assuming an authority your appointment might not grant.', failure: 'The conversation did not settle how best to offer support. Different experiences remained relevant.' },
      { id: 'reflect-study', mode: 'evidence', label: 'Return to your own studies before offering advice', success: 'You reflected on the distinction between your tradition’s teachings and your own interpretation.', failure: 'Further study revealed uncertainty rather than a decisive answer.' },
    ],
    returnTitle: 'A question that stayed with you', returnText: 'The question of doubt still matters. Reconsider what you said or left unsaid, without deciding another person’s beliefs for them.',
    repairLabel: 'Admit that your earlier answer was incomplete', repairText: 'You made room for the possibility that your own understanding needed to change.',
    followupLabel: 'Keep the conversation open without prescribing belief', followupText: 'You reaffirmed patience and respect for independent judgment without promising a change in anyone else’s path.',
    legacyTitle: 'What doubt taught you', legacyText: 'You remembered the question as a lesson in how easy it is to confuse certainty with understanding.',
  },
  {
    id: 'force-keeper-archive', profession: 'force', title: 'The keeper and the archive',
    introduction: 'Traditions carry stories, teachings and records whose meaning may be contested. Consider a contribution to their stewardship that respects provenance and your appointment’s actual authority.',
    skill: 'intellect', difficulty: 3,
    approaches: [
      { id: 'interpret-carefully', mode: 'performance', label: 'Offer a carefully qualified interpretation', success: 'You distinguished personal interpretation from established teaching and avoided claims of exclusive understanding.', failure: 'Your interpretation reached beyond what you could support and needed further qualification.' },
      { id: 'stewardship-dialogue', mode: 'collaboration', label: 'Discuss stewardship with a colleague', success: 'You invited another perspective on who should be heard when a tradition’s record is interpreted.', failure: 'A shared interpretation was not achieved. You left the question open rather than forcing agreement.' },
      { id: 'provenance', mode: 'evidence', label: 'Preserve uncertainty and provenance in the record', success: 'You credited the existing record and distinguished uncertain origins from supported ones.', failure: 'The evidence did not establish the provenance you had hoped to clarify.' },
    ],
    returnTitle: 'More than one reading', returnText: 'An old teaching can invite a new reading without changing its provenance. What would you now add, qualify or leave unresolved?',
    repairLabel: 'Correct an unsupported claim', repairText: 'You corrected your own interpretation without claiming that the source material itself had changed.',
    followupLabel: 'Reaffirm respectful preservation', followupText: 'You kept the distinction between evidence, interpretation and stewardship visible.',
    legacyTitle: 'A record left for others', legacyText: 'You remembered that caring for the meaning of a teaching and claiming ownership of it were very different things.',
  },
  {
    id: 'underworld-promise-open', profession: 'underworld', title: 'A promise left open',
    introduction: 'Even in this fictional profession, reputation can turn on personal promises. Consider an unresolved obligation as a question of dignity, boundaries and accountability, not an invitation to undertake another assignment.',
    skill: 'charisma', difficulty: 2,
    approaches: [
      { id: 'own-words', mode: 'performance', label: 'Take responsibility for your own promises', success: 'You explained what you could personally stand behind without creating a new obligation or promising something unlawful.', failure: 'Your explanation did not establish a clear understanding of what you were willing to commit to.' },
      { id: 'mediation', mode: 'collaboration', label: 'Seek a voluntary conversation about the disagreement', success: 'You listened to another perspective and kept the conversation free of threats or coercion.', failure: 'The disagreement was not resolved voluntarily, and you left the conversation without forcing a settlement.' },
      { id: 'clarify', mode: 'evidence', label: 'Distinguish agreed commitments from assumptions', success: 'You clarified your own understanding without claiming that another person or organization had accepted it.', failure: 'You could not support your earlier interpretation and chose not to present it as an established fact.' },
    ],
    returnTitle: 'The weight of your word', returnText: 'Your earlier handling of the obligation offers another chance to consider how much your word should mean and where your boundaries should lie.',
    repairLabel: 'Own a misunderstanding and keep appropriate limits', repairText: 'You acknowledged your part in the misunderstanding without undertaking an additional obligation.',
    followupLabel: 'Honor the limits of your earlier commitment', followupText: 'You kept your stated boundaries rather than escalating the unsettled issue.',
    legacyTitle: 'A promise and its limits', legacyText: 'The disagreement stayed with you as a reminder that keeping your word began with knowing its limits.',
  },
  {
    id: 'underworld-ordinary-life', profession: 'underworld', title: 'The ordinary life',
    introduction: 'A person can wish for a different future without having it arranged by someone else. Your position gives you reason to think about how to respect the possibility of lawful civilian life, whether for yourself or someone you know.',
    skill: 'intellect', difficulty: 1,
    approaches: [
      { id: 'civilian-path', mode: 'performance', label: 'Reflect on what a lawful future would mean', success: 'You considered an ordinary future honestly, without claiming that a new job or home was available.', failure: 'Your first reflection did not establish a realistic path and remained a question for another time.' },
      { id: 'respect-choice', mode: 'collaboration', label: 'Listen without prying or making promises', success: 'You respected another person’s independence and did not present a different life as an obligation.', failure: 'The conversation did not settle anyone’s plans, and you avoided speaking for them.' },
      { id: 'boundaries', mode: 'evidence', label: 'Clarify what support you are actually able to offer', success: 'You distinguished personal support from arrangements you had no authority to guarantee.', failure: 'You found that the support you could responsibly offer was more limited than you had imagined.' },
    ],
    returnTitle: 'A different future, still their choice', returnText: 'Looking back, can you respect the possibility of change without assuming anyone has already left their old circumstances?',
    repairLabel: 'Acknowledge what you could not promise', repairText: 'You corrected any overconfidence and left decisions about another person’s future with them.',
    followupLabel: 'Affirm the value of an ordinary lawful life', followupText: 'You kept the option of a different future open without claiming a placement, reunion or changed legal status.',
    legacyTitle: 'Room for an ordinary life', legacyText: 'You remembered this moment as a question about the future: a different life could be worth considering even before anyone was ready to choose it.',
  },
];
