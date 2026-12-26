// The story is chosen when you first meet up. A job or role change must
// never replace a half-finished story with a different one.
interface Story {
  title: string;
  opening: string;
  question: string;
  give: string;
  learn: string;
  favor: string;
  lesson: string;
  skill: 'intellect' | 'charisma' | 'combat';
}

export const tieStories = {
  academy: {
    title: 'The roof of the academy',
    opening: 'You marked the path of a wandering light on the roof with chalk.',
    question: 'The light came back on the same night. The roof is about to be painted over.',
    give: 'Help move the chart to the dome',
    learn: 'Calculate the next sighting',
    favor: 'The whole class took turns watching the dome. You get the night off.',
    lesson: 'Right on time, the light crosses your window. A little freight tug, making its yearly turn.',
    skill: 'intellect',
  },
  work: {
    title: 'The missing shift',
    opening: 'You found a whole shift missing from the station roster. Somebody worked it.',
    question: 'The night crew never got credit. The only copy of their log is in cold storage.',
    give: 'Spend the night retrieving it',
    learn: 'Show the crew how to appeal',
    favor: 'Back pay came through. The crew put your name down for a day off.',
    lesson: 'The newest hire wins the appeal using the speech you rehearsed together.',
    skill: 'charisma',
  },
  rival: {
    title: 'A broken truce flag',
    opening: 'You each brought half of the same bent pennant to the practice ring.',
    question: 'A new team wants to challenge you both. For once, your rival offers to stand beside you.',
    give: 'Enter as a team',
    learn: 'Trade sparring techniques',
    favor: 'You lost in the first round. Your rival still showed up to cover your watch.',
    lesson: 'That tell in your left shoulder is gone. Neither of you admits who taught whom.',
    skill: 'combat',
  },
  family: {
    title: 'A voice in the static',
    opening: 'You found an old family recording. The last few words were buried under engine noise.',
    question: 'A second copy has turned up at a shuttered relay. The caretaker will let you in.',
    give: 'Recover the original together',
    learn: 'Filter the noise at home',
    favor: 'The family took over your errands so you could listen to every voice on the reel.',
    lesson: 'You untangled the last few words. “Don’t forget to bring the big kettle.”',
    skill: 'intellect',
  },
  child: {
    title: 'A small passenger',
    opening: 'A tiny stowaway droid rattled out of a school bag with an address scratched on its casing.',
    question: 'The address belongs to a repair shop at the far end of the port. Its owner misses the droid.',
    give: 'Walk it back together',
    learn: 'Teach it to find its own way',
    favor: 'The owner sent a cleaning droid for the afternoon. Suddenly there’s time to spare.',
    lesson: 'A receipt arrives with a little map on the back. The droid found a shorter route.',
    skill: 'intellect',
  },
  home: {
    title: 'Table for two',
    opening: 'You left a note beneath the loose leg of your favorite diner table.',
    question: 'The diner is closing. The owner found your note and saved you a place at the last service.',
    give: 'Stay to help close up',
    learn: 'Host one last toast',
    favor: 'A parcel arrives with a week of ready meals and your old note tucked inside.',
    lesson: 'The owner named a dish after your toast. Someone still orders it every morning.',
    skill: 'charisma',
  },
  friend: {
    title: 'The last ferry',
    opening: 'You missed the last ferry and drew a better route on the back of a ticket.',
    question: 'The port wants a night service. Your old ticket is pinned to the proposal.',
    give: 'Ride the survey route together',
    learn: 'Pitch it to the pilots',
    favor: 'The new night ferry cuts hours off your journey. Your old ticket is good for the first ride.',
    lesson: 'A pilot repeats your pitch over the loudspeaker as the first night ferry pulls away.',
    skill: 'charisma',
  },
} as const satisfies Record<string, Story>;

export type TieKind = keyof typeof tieStories;
export type TiePath = 'give' | 'learn';
export type CloseTie = {
  owner: string;
  kind: TieKind;
  started: number;
} & (
  | { path?: undefined; decided?: undefined; finished?: undefined }
  | { path: TiePath; decided: number; finished?: number }
);

export interface CloseTieArchiveEntry {
  id: string;
  author: string;
  contactName: string;
  kind: TieKind;
  title: string;
  path: TiePath;
  finishedYear: number;
  finishedAge: number;
  truceMade?: boolean;
  honoredByHeirId?: string;
}

export interface WartimeCallbackScript {
  headline: string;
  prompt: string;
  acceptLabel: string;
  acceptHint: string;
  aidLabel: string;
  aidHint: string;
}

export const wartimeCallbackStories: Record<TieKind, WartimeCallbackScript> = {
  academy: {
    headline: 'Roof chart still holds',
    prompt: 'Sent an encrypted star-chart update around the sector blockade using the old dome bearings.',
    acceptLabel: 'Use their quiet corridor',
    acceptHint: 'Free · +8 promotion merit · +400 cr · +6 morale',
    aidLabel: 'Forward safe berth funds (200 cr)',
    aidHint: '+10 bond · +10 morale · +6 standing · +1 bonus AP if open',
  },
  work: {
    headline: 'Night shift kept the lights on',
    prompt: 'Flagged an incoming customs audit and offered to route your paperwork through a friendly desk.',
    acceptLabel: 'Accept the quiet clearance',
    acceptHint: 'Free · −10 galactic heat · +6 standing · +6 morale',
    aidLabel: 'Back the night crew (200 cr)',
    aidHint: '+10 bond · +10 morale · +6 standing · +1 bonus AP if open',
  },
  rival: {
    headline: 'Truce pennant raised on the front',
    prompt: 'Spotted enemy patrols converging on your sector and shared their flank patrol timings.',
    acceptLabel: 'Take the flank intel',
    acceptHint: 'Free · −8 heat · +8 morale · +10 fleet readiness (or +450 cr)',
    aidLabel: 'Cover their withdrawal (200 cr)',
    aidHint: '+10 bond · +10 morale · +6 standing · +1 bonus AP if open',
  },
  family: {
    headline: 'Voice over the emergency band',
    prompt: 'Relayed family contacts along the crisis lane who can shelter cargo and vouch for your name.',
    acceptLabel: 'Call on the family relay',
    acceptHint: 'Free · +8 promotion merit · +400 cr · +6 morale',
    aidLabel: 'Send emergency rations (200 cr)',
    aidHint: '+10 bond · +10 morale · +6 standing · +1 bonus AP if open',
  },
  child: {
    headline: 'Old repair-shop map returned',
    prompt: 'Passed along a courier shortcut from the port mechanics who still remember the stowaway droid.',
    acceptLabel: 'Follow the shortcut',
    acceptHint: 'Free · +8 promotion merit · +400 cr · +6 morale',
    aidLabel: 'Fund the repair bay (200 cr)',
    aidHint: '+10 bond · +10 morale · +6 standing · +1 bonus AP if open',
  },
  home: {
    headline: 'Back table reserved during curfew',
    prompt: 'Held a quiet meeting room behind the shuttered diner so local magistrates would vouch for you.',
    acceptLabel: 'Take the back-room vouch',
    acceptHint: 'Free · −10 galactic heat · +6 standing · +6 morale',
    aidLabel: 'Stock the community kitchen (200 cr)',
    aidHint: '+10 bond · +10 morale · +6 standing · +1 bonus AP if open',
  },
  friend: {
    headline: 'Last ferry running dark',
    prompt: 'Kept a midnight ferry crew on standby to slip your papers and passengers past the cordon.',
    acceptLabel: 'Slip past the cordon',
    acceptHint: 'Free · −10 galactic heat · +6 standing · +6 morale',
    aidLabel: 'Pay the ferry fuel tab (200 cr)',
    aidHint: '+10 bond · +10 morale · +6 standing · +1 bonus AP if open',
  },
};

