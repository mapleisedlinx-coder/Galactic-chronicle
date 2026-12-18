# Galactic Chronicle 4.0 • Last Light

<img src="last-light/title.webp" width="30%" alt="The new title screen and daily flight"> <img src="last-light/story.webp" width="30%" alt="Today on Coruscant with a destiny tracker and campaign launcher"> <img src="last-light/flight.webp" width="30%" alt="Corellia rescue board showing the available moves, three pods and exit">

## First flight

Choose **Last Light** on the title screen for today's Outer Rim patrol. This works without a character. The route and ship change at midnight UTC. All three pilots must make it out on the same flight for a win. Your best score and streak stay on this device, separate from your life saves.

For the story campaign, continue a life at age six or older. Open **Story → Adventures → Last Light** or use **Find → Last Light**. The first deployment in each four-mission chapter costs one action. You pilot by remote, so you can start on Corellia without buying a ship. Close the window to resume later.

Tap a lit square or use the arrow keys. Each move costs one fuel. Pick up a pod, fly to the green beacon and dock. Each new rescue earns 40 credits. Come back for missed passengers. Saving all 36 reveals a thirteenth flight.

| Flight equipment | How to use it |
| --- | --- |
| Piper | Starts with two extra fuel. |
| Kite | After Corellia, tap a dashed square or press Shift and an arrow to vault two spaces once. The middle square is skipped. |
| Moth | After Kessel, pull all neighboring pods aboard once, including diagonals. |
| Green fuel cell | Restores three fuel on the first visit. |
| Hyperspace link | Spend one fuel to enter the spiral and emerge at its twin. |
| Ion storm | A red bolt costs two extra fuel. Violet numbers count down to the next surge. |

Undo and retry are free. **Hint** looks for a route that brings all three home. If that is impossible from here, it suggests a partial rescue or a rewind.

## The rest of your life

On **Story → Today**, open **Choose your destiny**. Pick a path to track, or open any available objective directly. Prior achievements count. Each completed path awards a title and 500 credits once per life. Force training requires a Force-sensitive character.

The campaign opens with a dispatch from your current era. On Kessel, a Hutt offers to buy docking codes. Your response affects heat and, for Force users, alignment. At Mon Cala you can expand your fuel reserve or install a bacta ward. At Tython, decide whether to broadcast the route on the HoloNet or put it under faction protection. These choices are permanent for that life.

| Chapter | Family benefit after eight distinct rescues |
| --- | --- |
| The broken convoy | 80 extra credits for each Trade Winds relief delivery |
| The false signal | One extra durasteel per Farshore mystery |
| The silent fleet | One extra promotion merit per military assignment, subject to the usual cap |

Heirs inherit earned benefits once. Each heir starts their own roster of passengers, choices and titles. Older saves need no conversion.

## Verification

Run `npm run lint`, `node --import tsx --test src/engine/*.test.ts` and `npm run build`. The Last Light tests check every campaign chart with every hull, a leap year of daily routes, all 15 era dispatches, save recovery and reward accounting. Browser checks use simulated phone and desktop viewports. The screenshots above come from the production web build.
