# 8.8.3 Holocommand — layout and navigation

## Play

- Continue or create a life from the new launch console. Adventures, eras, artwork,
  and save slots remain available.
- On a phone, five primary destinations sit on one row: My Life, Career, Galaxy,
  Assets, Chronicle. Advance the year on its separate larger control. Remaining
  actions are visible beside the control; no navigation commits a year.
- On desktop, a persistent navigation rail sits beside the main reading area.
  Vital signs, the annual control, and contextual information stay together.
- Sections have a consistent page title, while the first actionable life decision
  and next-step control precede the optional station shortcuts. Find remains a
  direct route to deeper features, and Back restores the source view.
- The station displays the character's actual allegiance and the job's own
  artwork, instruments, and destinations. A courier and medic have different
  shortcuts in the same faction; changing allegiance changes framing without
  changing the game rules. Classic, OLED and manual color options remain.
- No changes were made to the simulation, balance, save schema, or existing art.

## Design research and scope

This is a layout rebuild over the existing functional panels rather than a new
simulation or parallel navigation system. It preserves original illustrations,
existing buttons and their behavior. The visual system is a readable dark
space-opera instrument panel, with framing derived from faction identity and
illustration derived from the station.

- [Material 3 navigation bar](https://m3.material.io/components/navigation-bar/guidelines):
  keep compact navigation at the bottom and switch to a rail on wide devices.
- [Progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/):
  keep the current task visible and provide secondary controls when relevant.
- [EA's Jedi: Survivor accessibility documentation](https://www.ea.com/able/resources/star-wars/star-wars-jedi-survivor/pc/accessibility):
  preserve user-selectable UI colors and clear navigation prompts. This is
  inspiration for clarity rather than a copy of another game's interface.
- [Android accessibility](https://developer.android.com/guide/topics/ui/accessibility):
  persistent labelled controls and deliberate touch target sizing.

## Verification

Run `npm run smoke`, `npm run build` and `node scripts/check-reimagined.mjs`.
The browser scenario visits five destinations at 320, 390 and 1280 pixels,
checks the separate year control and navigation sizing, and ensures visiting
them doesn't spend credits or advance time. The preexisting scenario still
covers station, faction artwork, decisions, saves, Find, and menu dismissal.
An actual Android playthrough is a separate check; a green APK build alone
does not demonstrate native gesture behavior.
