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
