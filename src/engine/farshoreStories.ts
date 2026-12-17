// The three recovered logs lead to different uses of the same discovery.
export interface CaseFile {
  ship: string;
  question: string;
  tracks: [string, string, string][];
}
export const cases: CaseFile[] = [
  {
    ship: 'The Lark',
    question:
      'Someone has sent the same eight-second distress call for 900 years. Why has nobody answered?',
    tracks: [
      [
        'The pilot tagged the signal as a lullaby. Every verse lists a birth date.',
        'Send the missing verse',
        'A nursery beneath the ice hears its first new song in nine centuries. The sleepers wake.',
      ],
      [
        'The cargo is a field of seeds. Its refrigeration unit beats in time with the signal.',
        'Plant the seed vault',
        'The first grove grows in rings, each the length of an eight-second verse.',
      ],
      [
        'Every antenna points down. The beacon was counting the time between quakes.',
        'Rebuild the warning grid',
        'The next quake comes at dawn. The warning gives every settlement time to move.',
      ],
    ],
  },
  {
    ship: 'Glass Orchard',
    question: 'Sunlight passes through the ship, but its shadow shows an entire city.',
    tracks: [
      [
        'The captain traced streets onto the windows. One leads beyond the city wall.',
        'Walk the lost street',
        'At the far end you find a public library with your arrival pencilled into the calendar.',
      ],
      [
        'A thousand glass panes hold different hours of a single day.',
        'Reassemble the city',
        'The streets light up again at dusk. The city lends its empty workshops to your crew.',
      ],
      [
        'The light bends around tiny moving bodies. Each carries a house on its back.',
        'Free the mirror swarm',
        'The city walks away on a million legs, leaving a map of safe passages behind.',
      ],
    ],
  },
  {
    ship: 'Bellmaker',
    question: 'A bronze bell rings in vacuum every time your crew speaks.',
    tracks: [
      [
        'The last watch signed out in chords. One voice is missing from every chord.',
        'Sing the fourth note',
        'A buried choir answers. They kept one place open for a stranger.',
      ],
      [
        'The bell is a forge. Its metal remembers the shape it had before it broke.',
        'Recast the hull',
        'The wreck unfolds into a foundry. Its first product is a new bell.',
      ],
      [
        'Dust on the dish forms words in a language older than the settlement.',
        'Translate the warning',
        'The warning names a wandering moon. Your pilots chart a path around it.',
      ],
    ],
  },
  {
    ship: 'Night Ferry',
    question: 'The passenger list includes the names of people who have yet to be born.',
    tracks: [
      [
        'The manifest is a list of promises to carry the descendants of stranded miners.',
        'Honor the tickets',
        'Families arrive with folded paper stubs. You give each a cabin and a key.',
      ],
      [
        'The empty berths are miniature shipyards designed to build lifeboats.',
        'Launch the lifeboats',
        'The new rescue fleet paints the passenger names on its bows.',
      ],
      [
        'A broken clock broadcasts travel times centuries in advance.',
        'Reset the clock',
        'A corridor opens between the moons. For the first time, the ferry arrives on time.',
      ],
    ],
  },
  {
    ship: 'Low Water',
    question: 'The vessel is dry, but a tide rises and falls inside its sealed windows.',
    tracks: [
      [
        'The crew lived inside water trapped between the panes. Their sea is evaporating.',
        'Refill the sea',
        'A tiny harbor lights up. Its keeper raises a flag in your colors.',
      ],
      [
        'A folded ocean fits in the hold. Its shipping label reads “return to sender”.',
        'Return the ocean',
        'Water fills an ancient basin. Stone boats rise to the surface, still tied to their docks.',
      ],
      [
        'The tide moves against gravity whenever two moons line up.',
        'Chart the lunar pumps',
        'You learn to draw clean water from the air using only the pull of the moons.',
      ],
    ],
  },
  {
    ship: 'The Last Shift',
    question:
      'The workers clocked out centuries ago. Their tools still finish a new monument every night.',
    tracks: [
      [
        'A worker wrote that the machines needed one final day off.',
        'Declare a holiday',
        'The machines put down their tools and use the stone dust to draw portraits of the crew.',
      ],
      [
        'Each monument is a mold for a component of the next one.',
        'Complete the machine',
        'A walking bridge assembles itself and takes the first settlers across the ravine.',
      ],
      [
        'The monuments cast a single shadow at noon. It points to an unmarked grave.',
        'Name the builders',
        'Every machine engraves the names of its makers. At noon the shadows spell “home”.',
      ],
    ],
  },
  {
    ship: 'Farshore',
    question: 'The builders left seven worlds behind. Their final ship has no engines, only a door.',
    tracks: [
      [
        'The first six ships are drawn around a table. The seventh chair is empty.',
        'Invite the builders home',
        'A family steps through carrying warm bread. For them the voyage lasted a single afternoon.',
      ],
      [
        'The door opens into a workshop with half a world hanging from the ceiling.',
        'Finish the refuge',
        'The workshop unfolds into a habitat. Its residents vote to keep the door open.',
      ],
      [
        'The door is a transmitter. Its other end faces every place your crew has visited.',
        'Link the seven worlds',
        'The last silence breaks. Across the sector, people hear one another breathing.',
      ],
    ],
  },
];
export const teams = [
  {
    name: 'Ila Renn',
    role: 'Historian',
    perk: 'An extra 450 cr for recovering all three logs.',
    story: [
      'My father collected the last words of lost crews. I want to know what they said on good days.',
      'I found his handwriting in a margin. He was trying to draw a bird.',
      'I have been recording our dinners. Future historians deserve to hear us laugh.',
      'The first volume is finished. I left a blank page for whoever inherits this ship.',
    ],
  },
  {
    name: 'Tavi Ro',
    role: 'Engineer',
    perk: 'One extra alloy on each successful expedition.',
    story: [
      'I built my first home from a wreck. The roof was a landing ramp.',
      'My sister sent a drawing of our house. She still remembers every bolt.',
      'We sent her a kit for a second floor. She built a school instead.',
      'The school took our ship’s name. They want to build their own next year.',
    ],
  },
  {
    name: 'Sol Nemi',
    role: 'Pilot',
    perk: 'Found a base on this world for 400 cr less.',
    story: [
      'I flew freight for years. I never got to pick where I landed.',
      'I marked a spot where the sunrise lasts all morning.',
      'I put down a deposit on a little dock there. Two berths, just in case.',
      'Every ship can land there for free. The only fee is a story.',
    ],
  },
];
export const incidents = [
  [
    'The air garden failed',
    'Families are sleeping in the greenhouse. The council wants a second oxygen loop.',
    'Plant a backup garden',
    'Borrow portable scrubbers',
  ],
  [
    'The night school is full',
    'Children are studying in shifts. The dock crew offers its empty machine room.',
    'Build a classroom',
    'Share the workshops',
  ],
  [
    'A beacon went dark',
    'Ships are queuing outside the landing corridor. The oldest tug can guide them in.',
    'Install a new beacon',
    'Call the tug crews',
  ],
  [
    'An unexpected convoy',
    'A convoy asks for a permanent berth. The visitors offer to teach hull repair.',
    'Expand the docks',
    'Host a visiting crew',
  ],
];
