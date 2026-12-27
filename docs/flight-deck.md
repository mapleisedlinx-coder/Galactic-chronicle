# Flight Deck · 8.8.1

## Start a life

Choose **New life** under the starport panorama. Swipe through the illustrated eras or jump to one by name. Each starting allegiance shows its crest, colours and current leader. Continuing a save keeps the character's history, career and settings.

## Find your station

Your allegiance sets the crest, frame and lights. Your work sets the station, scenery, readout and first shortcut. On a phone, tap the station at the top to reveal up to three destinations. On desktop they're already visible. The list takes account of the current tab, available features and restrictions. Opening a destination uses the same route as Find. You still choose whether to take an action.

| Example | Station | Readout | Preferred destination |
| --- | --- | --- | --- |
| Rebel dispatch courier | Dispatch relay | Heat | Local missions |
| Rebel triage medic | Medical bay | Health | Bacta med-bay |
| Imperial naval cadet | Fleet bridge | Merit | Fleet command |
| Starfighter pilot | Flight control | Merit | 3D atlas |
| Senator | Senate gallery | Charisma | Senate |
| Student without a job | Learning centre | Intellect | Education |
| Retired character without a job | Legacy archive | Morale | Legacy |

Other stations cover field operations, engineering, intelligence, research, trade, the underworld, hunting, Force training, detention, local life and general employment. Unrecognised roles fall back to the existing career track. A single job title can contain several specialties. For example, a naval surgeon sees the medical bay.

**My Life** presents the year's decisions as numbered replies. Use the moment selector to return to an earlier question. In Simple mode, the other phone tabs keep the next recommendation under **Options** so your current work fits on screen.

**Menu → Display & accessibility** lets you switch between Flight Deck and Classic. A manual colour scheme pauses the adaptive display. A custom accent overrides the faction light. OLED and minimal surfaces omit the station painting. The existing sound, reduced-motion and layout choices still apply.

## Art direction

The new frontier panorama is original. Interior scenes and faction crests come from the game's existing local collection. The design draws on the official Star Wars Databank for architectural references.

- The [Imperial Star Destroyer](https://www.starwars.com/databank/imperial-star-destroyer) informed the narrow light bars and squared command surfaces.
- [Base One](https://www.starwars.com/databank/base-one) inspired hangar backdrops, amber lighting and diagonal markings.
- The [Jedi Temple](https://www.starwars.com/databank/jedi-temple) inspired quiet curves and softened lighting.
- The [Senate Building](https://www.starwars.com/databank/coruscant-senate-building) informed the rounded Republic panels.

## Development

[Flight deck profiles](../src/engine/flightDeck.ts) hold the 19 liveries, station selection and shortcut preferences. [FlightDeck](../src/components/FlightDeck.tsx) renders the instruments. [Shared styles](../src/styles/flightDeck.css) cover launch, character creation, navigation, timeline, consoles and sheets. No new save fields are required.

Run `npm run smoke`, then `npm run build` and `node scripts/check-reimagined.mjs` with Playwright Core and Chrome. The browser check uses temporary profiles and writes screenshots to `ui-checks/`. Review a young character, two roles in one faction, a change of allegiance, closed drawers and manual display settings. The gameplay roadmap continues in [Next steps after 8.8](../Comprehensive%20Upgrade.md#next-steps-after-88).
