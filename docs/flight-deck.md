# Starlanes · 8.8.2

## Explore the art

On the title screen, tap **Gallery**. Choose **Factions** for 19 home bases, **Stations** for 18 places of work and stages of life, or **Life scenes** for 17 moments from a character’s story. Use the arrows to browse and **Zoom** to inspect the details. You can open all 54 illustrations before starting a life.

The 36 new illustrations show up throughout play. Pick an allegiance to see its home base on the character preview. Look for that same place in **Saves**, on your flight deck and in the game menu. Your job still determines what you see on duty. Under **My Life**, tap the expand icon on an illustrated decision to see the scene without choosing a reply.

**Menu** now has direct links to **Display**, **Audio** and **Saves**. Select **Resume Chronicle** to return to the same life.

## Start a life

Choose **New life** at the hangar. **Stories**, **Eras**, **Arcade**, **Gallery** and **Saves** take you directly to each part of the launch screen. Swipe through the illustrated eras or jump to one by name. Each starting allegiance shows its crest, colours and current leader. On a wide screen the live portrait, name, era and homeworld stay beside the choices. Open **Saves** to identify a life by its era, faction, generation and credits. Continuing a save keeps the character's history, career and settings.

## Find your station

Your allegiance sets the crest, frame and lights. Your work sets the station, scenery, readout and first shortcut. On a phone, tap the station at the top to reveal up to three destinations. On desktop they're already visible. Tap **More** for up to six destinations. **Find** also suggests shortcuts for your station and lets you browse eight illustrated categories. The list takes account of the current tab, available features and restrictions. Opening a destination uses the same route as Find. You still choose whether to take an action.

| Example | Station | Readout | Preferred destination |
| --- | --- | --- | --- |
| Rebel dispatch courier | Dispatch relay | Heat | Local missions |
| Rebel triage medic | Medical bay | Health | Bacta med-bay |
| Imperial naval cadet | Fleet bridge | Merit | Fleet command |
| Starfighter pilot | Flight control | Merit | 3D atlas |
| Senator | Senate gallery | Charisma | Senate |
| Student without a job | Learning centre | Intellect | Education |
| Retired character without a job | Legacy archive | Morale | Legacy |

**Career** puts **Current role**, **Jobs**, **Missions** and **Operations** together. Open **Locked operations** to check requirements. A Star Destroyer captain sees the fleet bridge. A fleet pilot sees flight control.

Other stations cover field operations, engineering, intelligence, research, trade, the underworld, hunting, Force training, detention, local life and general employment. Unrecognised roles fall back to the existing career track. A single job title can contain several specialties. For example, a naval surgeon sees the medical bay.

On desktop, choose a section on the left and check vitals on the right. On a phone, use the bottom row to move between sections. **+1 Yr** advances time.

In **My Life**, tap **Read this year** to jump to the current chapter without spending an action. If your job has an available assignment, switch the scenery to **Duty** and tap the workplace name to open it. Switch back to **Surface** to see your local weather.

The timeline presents the year's decisions as numbered replies. Use the moment selector to return to an earlier question. In Simple mode, the other phone tabs keep the next recommendation under **Options** so your current work fits on screen.

**Menu → Display & accessibility** lets you switch between Flight Deck and Classic. A manual colour scheme pauses the adaptive display. A custom accent overrides the faction light. OLED and minimal surfaces omit the station painting. The existing sound, reduced-motion and layout choices still apply.

## Art direction

The launch panorama, 15 era banners, locations, interiors, arcade backdrops, hull plates and faction insignia are original to this edition. Each of the 18 stations has a separate painting. Jobs share stations by specialty and life stage. The portrait renderer uses the character’s existing appearance, age, injuries and rank. The design draws on the official Star Wars Databank for architectural references.

- The [Imperial Star Destroyer](https://www.starwars.com/databank/imperial-star-destroyer) informed the narrow light bars and squared command surfaces.
- [Base One](https://www.starwars.com/databank/base-one) inspired hangar backdrops, amber lighting and diagonal markings.
- The [Jedi Temple](https://www.starwars.com/databank/jedi-temple) inspired quiet curves and softened lighting.
- The [Senate Building](https://www.starwars.com/databank/coruscant-senate-building) informed the rounded Republic panels.

## Development

[Flight deck profiles](../src/engine/flightDeck.ts) hold the 19 liveries, station selection and shortcut preferences. [FlightDeck](../src/components/FlightDeck.tsx) renders the instruments. [Station styles](../src/styles/flightDeck.css) and [shared styles](../src/styles/starbound.css) cover launch, character creation, navigation, timeline, consoles and sheets. [Starlanes](../src/engine/starlanes.ts) matches scenes to sections and decisions. [Gallery](../src/components/title/ArtGallery.tsx) uses the same files and [shared framing](../src/styles/starlanes.css) as the game. No new save fields are required.

Run `npm run smoke`, then `npm run build` and `node scripts/check-reimagined.mjs` with Playwright Core and Chrome. The browser check uses temporary profiles and writes screenshots to `ui-checks/`. Review a young character, two roles in one faction, a change of allegiance, closed drawers and manual display settings. The gameplay roadmap continues in [Next steps after 8.8](../Comprehensive%20Upgrade.md#next-steps-after-88).
