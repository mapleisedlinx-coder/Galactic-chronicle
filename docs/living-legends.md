# Living Legends • Design and playtest notes

## What changed in 3.9

A player who accepts a ferry repair project can now send a relief convoy through Trade Winds. At the next decision, the player can hand the ferry to the clinic. A year later a letter describes the first child born aboard. The freight discount stays in the family. The community also owes this character one favor.

Open **Story → Today → Living Legends** at age 6 or later with a contact. In Focus Mode, use **Find → Living Legends**. The suggested project reflects the character's background. You can pick any unfinished project. Your saved life keeps the same relationships and finances.

## Why connect the existing systems?

In the draft, the same two choices worked for every project. Spend an action up front and back the partner next year. Even the freight discount could disappear into a smaller contract payout. A player could ignore the freighter, crew and company and still see most of the story outcomes.

The release keeps a reliable path for people who want a short story. It adds a separate outcome for players who put the rest of the simulation to work. The optional action must succeed after starting the project and before resolving it. This lets a player finish the objective during the decision year.

| Project | Optional action | What changes in the story | Permanent perk on success |
| --- | --- | --- | --- |
| The midnight kitchen | Keep a promise in Letters | Night workers take over the kitchen | +4 morale on kept promises |
| The last frequency | Send a kind note | Listeners launch their own station | +3 morale on kind notes |
| A light in the fog | Complete a military assignment | Volunteers light a public airstrip | +2 promotion merit per assignment |
| The missing horizon | Recover three logs and solve the Farshore mystery | A rescue network locates the colony | +300 credits per mystery |
| The borrowed workshop | Solve a mystery with the engineer | Apprentices open a traveling school | +1 durasteel per mystery |
| The two shores | Dispatch a relief convoy | The ferry becomes a clinic | Save up to 60 credits in freight fees |
| The open ledger | Sign a government order | The printers prove the vote was rigged | Up to 200 extra credits of bidding capacity |
| A garden under glass | Build or upgrade an outpost | The settlement irrigates an orchard | 20 new residents per free council reply, subject to capacity |

## What informed the design?

| Evidence | Design decision | What to check |
| --- | --- | --- |
| Cardona-Rivera and colleagues found that participants reported greater agency when they could foresee different situations following a choice. [Foreseeing Meaningful Choices, AIIDE 2014](https://cdn.aaai.org/ojs/12716/12716-52-16233-1-2-20201228.pdf) | Preview the optional outcome, the action required and the cost of each approach. | Can someone predict who will own the ferry before committing? |
| Becky Slitt discusses communicating risks and requirements in [How to Write Intentional Choices](https://www.choiceofgames.com/2016/12/how-to-write-intentional-choices/). | Show the sponsor advance and buyback price together. Explain the character's forecast when delegating. | Does anyone expect the 300-credit advance to cover a 600-credit buyback? |
| [Neighborhood Stories](https://www.ea.com/games/the-sims/the-sims-4/news/introducing-neighborhood-stories) lets a player advise another character or leave the decision to them. [Friends & Foes](https://www.paradoxinteractive.com/games/crusader-kings-iii/add-ons/crusader-kings-iii-friends-and-foes) uses remembered relationships across generations. | A kept promise or betrayal affects trust. Players can name an ally, delegate, make amends and pass family achievements to a child. | Can a returning player explain why this particular character offered help? |
| Inkle describes the relationship between travel and storytelling in [80 Days](https://www.inklestudios.com/2014/04/15/so-what-is-eighty-days). | Real freight, exploration and work actions unlock original scenes. | Does doing a relief run feel like part of the ferry story? |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/indicate-allow-reminder-of-current-objectives-during-gameplay/) recommends reminders for players returning after a break. | Keep an active project visible in Focus Mode. Show the next decision age, objective status and a route to the activity. | Close and reopen the save halfway through a project. Can the player pick up immediately? |

## Balance and regression checks

A normal partnership gives up to 10 bond, or one officer trust. Community ownership offers up to 4 bond and a favor redeemable at zero actions. Both successful paths give the family perk. A favor can restore one action once and stays with the character who earned it. Selling pays 1,200 credits and causes backlash. Making amends costs 1,200 credits and one action from the following year onward. An earlier generation's successful perk survives a later failure.

The delegation test exercises 8 projects × 3 openings × 3 temperaments × 2 trust states. All 144 forecasts matched the outcomes. There were 40 partnerships in this deliberately balanced matrix. That count describes the test inputs. Actual player choices and contact histories can produce very different rates.

Two consecutive local runs passed all 582 tests. Twenty tests cover Living Legends, including all eight optional objectives, old saves, same-name contacts, annual pauses, eligibility, loss of contact, inheritance and reward stacking. Two older tests now isolate the intended behavior by seeding a living household and comparing inheritance against the same year's costs.

| Chromium viewport width | Scenario checked |
| --- | --- |
| 320 and 390 px | Find, switch to Letters, save, reload, pause before aging, choose an ally, reopen the legacy |
| 360 px | Focus Mode, freight shortcut, relief convoy, clinic ending |
| 375 px | Keep a promise and finish the kitchen project in the same year |
| 412 px | Focus Mode, kind note, listener station ending |
| 1280 px | Desktop search, opening choice and resuming a save |

Run from the repository root with dependencies installed.

```sh
npm run lint
node --import tsx --test --test-concurrency=4 src/engine/*.test.ts
npm run build
```

These checks cover mechanics and browser behavior. A useful next playtest is to watch new players try the ferry route without a walkthrough, then ask them to describe the consequence after returning to a saved life. The current checks provide no measurement of enjoyment or retention.
