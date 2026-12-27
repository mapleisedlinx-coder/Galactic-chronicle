// A milestone can be read years later. Keep the age and the original invitation together.
const milestones: Record<number, [string, string, string, string, string]> = {
  6: ['I made you a little ship out of a cereal box. Where should we go?',
    'Fly to the kitchen', 'You landed in a bowl of flour. The footprints looked like moon dust.',
    'Name a new planet', 'You drew a flag on the back of the box and planted it in a cushion.'],
  13: ['I found your first school portrait. Who decided that haircut was a good idea?',
    'Recreate the picture', 'It took a whole jar of gel. The two portraits now hang side by side.',
    'Ask for their worst photo', 'A truly spectacular fringe appeared on your screen. You called a truce.'],
  18: ['Nobody tells you how much of being grown up is learning how to fix things. What should we try first?',
    'Repair an old receiver', 'You found a loose wire and a station that still plays the evening stories.',
    'Try the family soup', 'The first batch burned. The second tasted like home.'],
  21: ['I saved two tokens from the old arcade. The place closes tonight. One last game?',
    'Play on the same team', 'You finally cleared the last stage. Nobody had thought to program a victory screen.',
    'Let the next kids play', 'Two strangers took your places. You stayed to teach them the shortcuts.'],
  30: ['I found a list of things you meant to do by thirty. We have time for one before midnight.',
    'Watch a launch up close', 'The heat on your face surprised you even through the glass.',
    'Dance somewhere public', 'A cleaner joined in with a mop. The three of you missed the last tram.'],
  40: ['I booked a booth at the port for an hour. You decide who gets the extra seat.',
    'Invite an old neighbour', 'You finally learned who kept leaving fruit by the door when money was tight.',
    'Leave it open', 'A stranded pilot joined you for cake and left you a hand-drawn map of the night sky.'],
  50: ['Half a century deserves a proper toast. What are we drinking to?',
    'The people who got me here', 'You took turns naming them until the ice in both glasses melted.',
    'The things I still want to learn', 'By the end of the toast you had agreed to learn a new language together.'],
  60: ['I have a box of family recordings and a broken projector. Help me sort them?',
    'Label the voices', 'You recognised someone by the way they cleared their throat before a joke.',
    'Record a new ending', 'You left a short message for whoever opens the box next.'],
  70: ['What should I tell the youngsters about you when they ask?',
    'Tell them about my mistakes', 'They asked more questions than anyone expected. You answered every one.',
    'Show them my favourite place', 'The view had changed. You pointed out the names the maps had forgotten.'],
  80: ['I tried putting eighty candles on the cake. The fire sensors objected.',
    'Use a single candle', 'You shared one wish and kept a second to yourself.',
    'Project the stars instead', 'For a moment the ceiling disappeared and the table seemed to float.'],
  90: ['I found a stack of unopened postcards at the bottom of a trunk. Want to read them together?',
    'Read the oldest first', 'A note from a long-gone station still smelled faintly of machine oil.',
    'Write one more', 'You left the address blank and slipped it under the ribbon for the next reader.'],
  100: ['They want a speech for your hundredth birthday. I can get you out of it.',
    'Say a few words', 'You thanked the people who had made an ordinary Tuesday worth remembering.',
    'Slip out the side door', 'You split the last slice on a loading dock and watched the freight ships arrive.'],
};

export function birthdayStory(age: number, name: string, context?: string) {
  const [prompt, a, first, b, second] = milestones[age] ?? milestones[30];
  return {
    title: 'Birthday transmission · ' + age, context,
    text: '“Happy birthday, ' + name + '! ' + prompt + '”',
    options: [
      { label: a, affinity: 5, outcome: first },
      { label: b, morale: 4, outcome: second },
    ],
  };
}

export const isBirthdayMilestone = (age: number) => Object.hasOwn(milestones,age);
