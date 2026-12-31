# Galactic Chronicle — Comprehensive Upgrade Roadmap

[10.5 Living Places & Small Joys](docs/living-places.md) · Optional local chapters, actual people and places, interests and everyday rhythms.

[10.4 Making Ends Meet](docs/making-ends-meet.md) · Signed annual household receipts, practical recovery and an optional factual home showcase.

[10.3 Legacy](docs/legacy.md) · Family dossier, durable succession, source-backed memories and independent endings.

[10.4–10.14 development roadmap](docs/roadmap-10.4-10.14.md) · Audit-based release sequence with dependencies, design scope and acceptance gates, including planned direct-start Sovereign/Emperor Mode in 10.12 and deeper Sovereign Mode in 11.6.

## Living Galaxy roadmap

[10.2 Lives of Consequence](docs/lives-of-consequence.md) · Contextual career chapters with actual appointments and recorded outcomes.

[10.3 Legacy (proposed)](docs/roadmap-10.3.md) · Detailed family history, estate, heir and successor design.

[10.1 A Life Worth Remembering](docs/a-life-worth-remembering.md) · Three featured annual moments, evolving ambitions, decision callbacks and a separate milestone archive.

[10.2 design roadmap](docs/roadmap-10.2.md) · Original profession anthology design.

[10.0.6 Stability & Polish](docs/stability-and-polish.md) · Save validation and recovery, complete era catalogs before play, and save-local procedural content.

[8.9 A Galaxy Alive](docs/galaxy-alive.md) · Independent relationship profiles, linked planetary pressures, inline encounter choices and searchable directories for all five menus.

[8.8.5 Unification](docs/unification.md) · Company HQ integrates regional market signals, annual choices, age gates and a shared tax-relief limit. Old version saves are not a compatibility requirement for this upgrade.

[8.8.4 Life Stages](docs/life-stages.md) · Audit of catalog age boundaries, youth activities, automatic career offers, direct rewards, live wagering and age-locked event resolution.

[8.8.3 Holocommand](docs/holocommand.md) · Redesigned title, adaptive primary layout, separate annual action and contextual station. The gameplay overhaul roadmap remains open.

[8.8.2 Starlanes](docs/flight-deck.md) · Browse the gallery and see faction home bases and life scenes in character creation, saves, the timeline and the game menu.

[8.8.1 Starbound](docs/flight-deck.md) · The new artwork and navigation follow allegiance, career and stage of life.

[8.8 The Butterfly Effect](docs/turning-points.md) · Shipped after 8.3.1. [Next steps](#next-steps-after-88) include the unfinished 8.4–8.7 themes.

[8.3.1 maintenance release and code guide](docs/architecture.md) · Engine modules, screen controllers, save compatibility and automated checks.

**Versions 5.0–8.3** · [8.3 A Life Worth Living](docs/a-life-worth-living.md) · [8.2 People Remember](docs/people-remember.md) · [8.1 Word Gets Around](docs/word-gets-around.md) · [8.0 Line of Work](docs/line-of-work.md) · [7.9 Bonded Horizons](docs/bonded-horizons.md) · [7.8 Common Ground](docs/common-ground.md) · [7.7 Close Ties](docs/close-ties.md) · [7.6 Living Pulse](src/data/release_notes.json) · [7.5 Golden Consortium](src/data/release_notes.json) · [7.4 Iron Nemesis](src/data/release_notes.json) · [7.3 Sovereign Crown](src/data/release_notes.json) · [7.2 Meridian Forge](src/data/release_notes.json) · [7.1 Living Meridian](src/data/release_notes.json) · [7.0 Sovereign Horizon](src/data/release_notes.json) · [6.7 Unified Horizon](src/data/release_notes.json) · [6.6 Command & Arcade](src/data/release_notes.json) · [6.5 Practice Arcade](docs/practice-arcade.md) · [6.4 Second Shift](docs/second-shift.md) · [6.3 A Life in Motion](docs/a-life-in-motion.md) · [6.2 The Lantern Inquiry](docs/lantern-inquiry.md) · [6.1 Command & Kin](docs/command-and-kin.md) · [6.0 Infinite Lives](docs/infinite-lives.md) · [5.9 Immersion](docs/immersion.md) · [5.8.1 Shadows & Ascendancy](docs/shadows-ascendancy.md) · [5.8 Butterfly Effect](docs/butterfly-effect.md) · Shipped [5.5 Tycoon](docs/tycoon.md) · Shipped [5.4 Horizons](docs/horizons.md) · Shipped [5.3 Frontlines](docs/frontlines.md) · Shipped [5.2 Bloodlines](docs/bloodlines.md) · Shipped [5.1 Reimagined](docs/reimagined.md) · Shipped [5.0 The Living Galaxy](docs/the-living-galaxy.md) (built on [4.9 Odyssey](docs/odyssey.md)) · [Shipped release notes](src/data/release_notes.json)

Galactic Chronicle is a personal, single-player game. The ambition is to play a hundred lives and come away with a hundred different stories. Prioritize immersion, freedom, replayability and consequences that the player can trace back to their own decisions.

**Start with 5.0, The Living Galaxy.** A merchant, a naval officer and a child on the same planet should experience the same war in three different ways. A merchant sees prices rise, an officer receives orders and a child watches a friend leave home. When the war ends, those people should still remember what happened.

### Proposed release order

5.8 was prioritized ahead of 5.6 and 5.7. Shadows and Ascendancy ship together as 5.8.1 to keep Android and in-game updates moving forward. 6.0 closes this sequence with [life goals, succession and whole-life simulations](docs/infinite-lives.md).

| Version | Working title | What the player should experience |
| --- | --- | --- |
| 5.0 | [The Living Galaxy](docs/the-living-galaxy.md) *(shipped)* | Meet people who pursue their own goals, follow a changing galaxy and see earlier decisions return years later. Bring these events together on the main dashboard. ([Engine](src/engine/livingGalaxy5.ts), [Dashboard](src/components/LivingGalaxy5Card.tsx)) |
| 5.1 | [Reimagined](docs/reimagined.md) *(shipped)* | Navigate five clear sections, see the character and surroundings change, and resume the most important decision in one tap. |
| 5.2 | [Bloodlines](docs/bloodlines.md) *(shipped)* | Follow friendships, romance, family disputes and estrangements. Carry promises, reputations, estates and rivalries across generations. |
| 5.3 | [Frontlines](docs/frontlines.md) *(shipped)* | Rise from recruit to commander. Lead a permanent squad, manage logistics and live with the consequences of orders through retirement. |
| 5.4 | [Horizons](docs/horizons.md) *(shipped)* | Give all 178 worlds distinct places to explore and reasons to return. Connect local customs, work, housing, hazards and discoveries to everyday life. |
| 5.5 | [Tycoon](docs/tycoon.md) *(shipped)* | Found companies, hire managers, trade, invest, build property and weather shortages, acquisitions and bankruptcy. |
| 5.6 | [Shadows](docs/shadows-ascendancy.md) *(5.8.1)* | Build a criminal network, run intelligence operations, hunt bounties and decide what to risk when an informant is compromised. |
| 5.7 | [Ascendancy](docs/shadows-ascendancy.md) *(5.8.1)* | Negotiate treaties, contest elections, govern planets and face the public consequences of policy decisions. |
| 5.8 | [Butterfly Effect](docs/butterfly-effect.md) | Choose how closely history follows its established course. Revisit a decision in a separate playable timeline while retaining the original save. |
| 5.9 | [Immersion](docs/immersion.md) | Give travel, homes, ceremonies and battles distinctive environments, transitions, weather, ambient sound and adaptive music. |
| 6.0 | [Infinite Lives](docs/infinite-lives.md) | Test entire lives and family lines across systems. Balance pacing, performance, difficulty and the variety of outcomes. |
| 6.1 | [Command & Kin](docs/command-and-kin.md) | Choose an officer specialty, see fleet readiness, evacuate a station, run a spaceport, meet veterans and pass promises, charts and keepsakes to heirs. |
| 6.2 | [The Lantern Inquiry](docs/lantern-inquiry.md) | Build a case from two leads, testify, protect a source or settle, and decide what to do with a parent’s evidence. |
| 6.3 | [A Life in Motion](docs/a-life-in-motion.md) | Let spare time become part of the character’s year. Bring decisions about relationships, work, travel, service and the family’s unfinished business to My Life. |
| 6.4 | [Second Shift](docs/second-shift.md) | Train with a retired squadmate and choose a home for the relay. |
| 6.5 | [Practice Arcade](docs/practice-arcade.md) | Learn all 29 games from the title screen and use the same controls during a life. |
| 6.6 | [Command & Arcade](src/data/release_notes.json) *(shipped)* | Preview quantified year-advance stakes, track fleet readiness equations, choose from 4 officer specialties and 5 faction standing bands, view 4 orbital station skylines, play the reworked 29-game Arcade with pause/undo/non-color cues, and gate builds with `npm run smoke`. ([Runtime](src/engine/minigames/runtime.ts), [Smoke](scripts/release-smoke.mjs)) |
| 6.7 | [Unified Horizon](src/data/release_notes.json) *(shipped)* | Consolidate My Life into a Unified Year Brief with a categorized collapsible subsystem drawer, inspect every annual bill and upkeep spike in the Pre-Year Ledger with fleet mothballing, Emergency Sector War Bonds, and inline appeals/buybacks, redeem Cross-System Ripple favors across modes, and earn career-scaling Arcade Mastery perks and annual Focus Surge (+1 AP). ([Ledger](src/engine/preYearLedger.ts), [Ripples](src/engine/crossSystemRipples.ts), [Arcade Mastery](src/engine/arcadeMastery.ts)) |
| 7.0 | [Sovereign Horizon](src/data/release_notes.json) *(shipped)* | Unify Career, Galaxy, Empire, and Chronicle tabs under matching Command Desks with live 178-world hyperlane hotspots and harmonized modal tokens, overhaul tactical clashes with a telegraphed Stance Triangle & Momentum Overdrive HUD across Force Duels, Military Ops, and Rival Showdowns, add proactive yearly NPC/family dispatches in the Year Brief Drama tab, and add a Living Testament & Heir Reserve with seamless v6.7 save migration. ([Command Desks](src/engine/commandDesk.ts), [Tactical Stance](src/engine/tacticalStance.ts), [Living Drama](src/engine/livingDrama.ts)) |
| 7.1 | [Living Meridian](src/data/release_notes.json) *(shipped)* | Consolidate overlapping legacy sub-consoles into single-lens tab switchers across Career, My Life, Galaxy, and Chronicle, cascade living border shifts into planetary markets, pre-departure travel customs, career displacement transfers, and the Galaxy Fleet Supply Chain Matrix, spotlight playable Era-Transition Prologues directly in the Year Brief, and polish mobile swipe sheets, True Black OLED mode, non-Force duel guards, and automated visual asset audits. ([Border Shifts](src/engine/borderShiftImpact.ts), [Fleet Supply Chain](src/engine/fleetSupplyChain.ts), [Console Switcher](src/components/UnifiedConsoleTabs.tsx), [Art Audit](scripts/check-visual-assets.mjs)) |
| 7.2 | [Meridian Forge](src/data/release_notes.json) *(shipped)* | Add Age 0 / 12 / 18 starting presets, Quick Adult Start, Coming-of-Age Fast-Track, and Ages 12–15 Career Apprenticeships; deepen 3-phase battles with Ship Bay unlocks and retreat/ribbon previews; elevate House Marriage Pacts, Force-Child Year Brief alerts, What-If Timeline branching inside Chronicle, and planetary City Districts, Smuggling Rings, and Senate Policy Wars. ([Youth Fast-Track](src/engine/youthFastTrack.ts), [Districts & Senate](src/engine/districtAndSenateOps.ts), [Dynasty Pacts](src/engine/dynastyPactsAndMilestones.ts)) |
| 7.3 | [Sovereign Crown](src/data/release_notes.json) *(shipped)* | Unify Leadership and Supremacy into the 3-lens Sovereign Command Room with Yearly Sovereign Agendas and Regime Stability, swear lasting Band Charters across 15 track-specific promotion dilemmas at Tier 6, Tier 14, and Tier 15, and surface inline cross-system bonus breakdowns across Force Duels, Tycoon & Syndicate lanes, Gen 2+ Living Testaments, and Ship Deck Conquest briefings. ([Sovereign Command](src/components/SovereignCommandRoom.tsx), [Band Charters](src/engine/bandThresholdDilemmas.ts), [Duel Training](src/engine/expansion/duels.ts), [Syndicate Coupling](src/engine/underworldSmuggling.ts), [Ship Conquest Feed](src/engine/shipInteriorEngine.ts)) |
| 7.4 | [Iron Nemesis](src/data/release_notes.json) *(shipped)* | Deepen tactical fleet and military command with itemized Combat Odds & Modifier Breakdowns across Fleet Command and Military Operations, escalating 4-tier Nemesis Admirals armed with tactical flagship refits and surprise hyperspace ambushes, Sector Campaign Victory Ribbons persisted across Service Record, Fleet Ops, Military Ops, and Chronicle, and live combat couplings from personal attributes, Bridge Officers, and Ship Interior stations. ([Tactical Breakdown](src/engine/tacticalBreakdown.ts), [Nemesis Engine](src/engine/fleetNemesis.ts), [Campaign Ribbons](src/engine/campaignRibbons.ts), [Fleet Tactical Bridge](src/engine/fleetTacticalBridge.ts), [Fleet Modal](src/components/fleet/FleetTacticalBattleModal.tsx)) |
| 7.5 | [Golden Consortium](src/data/release_notes.json) *(shipped)* | Launch the Galactic Tycoon & Dynasty Politics suite with 6-target M&A acquisitions, Core Exchange IPOs, 4-tier Ancestral House Seats with Dynastic Galas, Commercial Charters, Noble House Alliances, and Senate candidate backing; add autonomous NPC weddings, grandchildren, career climbs, and inner-circle betrayals; upgrade Game Over with the Executive Dynasty Scorecard, persistent Legacy Perks vault, and one-tap Era Replay; and bundle Living Life Arcs, Hot Streaks & Holo-Spin, custom Web Audio chimes/screen bursts, and 6-point Era & Economy balance. ([Tycoon Engine](src/engine/simulation/tycoonEmpire.ts), [Consortium Desk](src/components/ConsortiumDesk.tsx), [NPC Autonomy](src/engine/simulation/npcAutonomy.ts), [Legacy Scorecard](src/engine/simulation/legacyScorecard.ts), [Living Arcs](src/engine/simulation/livingArcs.ts), [Momentum Loops](src/engine/simulation/addictiveLoops.ts)) |
| 7.6 | [Living Pulse](src/data/release_notes.json) *(shipped)* | 200-life benchmark-driven BitLife-surpassing overhaul: Emergency Bacta Med-Evac survival guard against unfair early deaths, full-life chronicle event deduplication, organic Living Cast auto-population (Classmates, Boss, Coworkers, Admirers, Rivals), 18 zero-repeat childhood/teen micro-dilemmas, proactive Boss Promotion reviews, Coworker Sabotage, Romantic Sparks & Newborn Heirs, 8 Star Wars wildcard beats, unstarved Betrayal/Proxy-Raid queue priority, tightened Hot Streak tension, calibrated A–S+ Executive Scorecards, Assets tab rename, and a One-Tap Quick-Life Action Strip on My Life. ([Living Pulse Engine](src/engine/simulation/livingPulse.ts), [Quick-Life Strip](src/components/QuickLifeStrip.tsx), [Event Selection](src/engine/simulation/eventSelection.ts)) |
| 7.7 | [Close Ties](docs/close-ties.md) | Choose a member of the cast, make a decision together and see a favor, lesson or truce return in a later year. Social Spark keeps romance optional. |
| 7.8 | [Common Ground](docs/common-ground.md) | Build a community project with a trusted contact over two years. Choose local or mobile services, use three visits and leave a family pass to an heir. |
| 7.9 | [Bonded Horizons](docs/bonded-horizons.md) *(shipped)* | Extend Close Ties with wartime crisis callbacks, multi-generation House Ties Archives, and automatic Bacta Line relief assists; add an interactive Bacta Line Relief Dossier (invite Nera Venn to Close Ties or endow the clinic), 5 new Cross-System Ripple favors, category-filtered Sector Dispatches with 5 new 2-beat Expansion Packs, and 2 Hall of Fame Legacy Scenarios. ([Close Ties](src/engine/closeTies.ts), [Bacta Line](src/engine/bacta.ts), [Ripples](src/engine/crossSystemRipples.ts), [Expansion Packs](src/engine/expansionPacks.ts)) |
| 8.0 | [Line of Work](docs/line-of-work.md) *(shipped)* | Streamline My Life by merging Momentum, Quick Actions, Common Ground, Close Ties, and a collapsible Year Brief into one unified Daily Hub; reorganize Career with your Current Role and new Workplace Desk on top and auxiliary consoles folded below; add a Floor Team roster (Boss, Coworker, Rival), 6 multi-beat Workplace Storylines, permanent annual raise negotiations, and interactive 3-approach Promotion Reviews with transparent checklists. ([Daily Hub](src/components/LifeDailyHub.tsx), [Workplace Engine](src/engine/workplaceStories.ts), [Workplace Desk](src/components/WorkplaceDesk.tsx)) |
| 8.1 | [Word Gets Around](docs/word-gets-around.md) | Resolve workplace stories directly on My Life. Old choices unlock new answers, references change raise odds and trusted contacts or projects can help. [Research and scope](docs/market-8.1.md) |
| 8.2 | [People Remember](docs/people-remember.md) | Reply to friends and family on My Life. A school confidence can change education costs and evacuation choices years later. |
| 8.3 | [A Life Worth Living](docs/a-life-worth-living.md) | Bring decisions and mail into one timeline, make basic conversations free and offer alternatives for gifts, hobbies and recovery. |
| 8.4 | Growing Up *(planned)* | Connect childhood friends, rivalries, teachers, clubs and school performance to later opportunities. |
| 8.5 | Careers That Matter *(planned)* | Match assignments to each profession and deepen workplace decisions and their consequences at home. |
| 8.6 | Family and Home *(planned)* | Connect household costs and custody to daily choices. |
| 8.7 | Brothers in Arms *(planned)* | Carry service relationships into civilian and family life. |
| 8.8 | [The Butterfly Effect](docs/turning-points.md) *(shipped)* | Trace ten choices through two later decisions and pass one ending to an heir. |
| 8.9 | [A Galaxy Alive](docs/galaxy-alive.md) *(shipped)* | Contacts develop careers, families, savings, homes and allegiance; shared planet conditions and inline encounters. |
| 9.0 | Complete experience *(planned)* | Improve loading, navigation and long-running dynasty saves. |

### Next steps after 8.8

The earlier numbers identify unfinished work from the original plan. Future builds should use increasing version numbers. Keep the player summary under `roadmap` in [release notes](src/data/release_notes.json).

1. **Growing Up** — Start with a named classmate and teacher who remember a school competition. Use the existing strategy club, relationships and timeline. Check that a childhood rivalry can change a scholarship offer and the same classmate can return in adulthood.
2. **Careers That Matter** — Classify jobs by profession before assigning interviews, reviews and layoffs. Check all 15 eras and keep a dispatch courier out of committee assignments unless they hold that office.
3. **Family and Home** — Connect rent, mortgage payments, joint budgets and custody to the annual household ledger. Verify the same expense cannot be charged twice after a move, separation or reload.
4. **Brothers in Arms** — Preserve squadmate identities through deployments, leave and retirement. Test a reunion after leaving the service and a memorial after a loss.
5. **A Galaxy Alive (8.9)** — Independent contact lives, shared planet conditions and inline encounters implemented. The four-person scripted blockade cast and scored challenges retain their own rules.
6. **Complete experience** — Measure cold start and split large bundles. Recheck the 200-situation baseline, current-generation heir transfers, mobile controls and at least 1,000 simulated lives before release.

### 5.0 first playable scenario

**The childhood friend who became an enemy admiral.** Start with one recurring person, one contested world and one rescue. Give the friend goals, loyalties and a career independent of the player. The admiral is one possible outcome. Their career, survival and allegiance determine whether the meeting happens at all.

1. Two childhood friends grow up on the same world. The player enlists at 19. The friend can take a civilian job or join another faction.
2. At 24, a blockade puts civilians at risk. The player can follow orders, attempt a rescue or negotiate with a familiar officer. Show the immediate risks to civilians, supplies, trust and rank.
3. Disobeying orders can lead to a court-martial the next year. A witness who survived the rescue can defend the player. A failed rescue still creates a story.
4. At 32, a survivor who entered politics might help restore the player's reputation. At 46, the same person might ask for help with a rebellion. Let the player refuse.
5. At 61, a daughter could discover the classified orders. At the funeral, those who remember the decision can tell different versions of it. Let a playable heir decide what to do with the records.

These ages illustrate one life. Use the people, dates and outcomes in the actual save. If a person died, defected or never met the player, adapt the story accordingly. The player should also be able to spend the war as a civilian, help refugees through trade or ignore the crisis and see its effects elsewhere.

### How the systems fit together

| Priority | Proposed work | Existing starting points |
| --- | --- | --- |
| A world that moves each year | Update borders, governments, rebellions, economic booms, shortages, famine and migration. Let the same event affect prices, jobs, travel and news. | [Living world](src/engine/livingWorld.ts), [crises](src/engine/galacticCrises.ts), [news](src/engine/holoNetNews.ts), [economy](src/engine/economyModifiers.ts) |
| People with independent lives | Track important people's ambitions, fears, personalities, loyalties, work, income, savings, family, secrets, friendships and rivals. Give them decisions of their own, even while the player is away. | [NPC memory](src/engine/npcMemory.ts), [mentors and rivals](src/engine/mentorshipRivals.ts), [family history](src/engine/familyLore.ts) |
| Stories that remember | Link decisions to later opportunities, losses, testimony and letters. Keep the names, places and original choice visible when a consequence returns. Let a player inspect why it happened. | [Story engine](src/engine/storyEngine.ts), [life chapters](src/engine/lifeChapters.ts), [Living Legends](docs/living-legends.md), [military rescue](docs/the-ninth-beacon.md) |
| A clear way back in | Show the current location, closest people, immediate risks, active goals and the next meaningful decision when a life resumes. Link directly to the relevant action or history. | [Today](src/engine/todayDeck.ts), [Life priorities](src/engine/lifePriorities.ts), [Find](src/engine/wayfinder.ts), [Crossroads](docs/crossroads.md) |

### What makes 5.0 playable

- Advance the same starting life with two different rescue decisions. Compare the people, finances, military record and later opportunities. At least one later decision should play differently.
- Live on the same world as a civilian. A blockade changes local conditions and the news even if the player never opens a military screen.
- Save and reload before and after a decision. Check that consequences happen once, witnesses remain consistent and a deceased character cannot act as a living witness.
- Continue as an heir. Keep relevant family history and inherited consequences while giving the heir their own relationships, actions and travel records.
- Load a 4.9 save, advance several years and verify that existing progress survives. Check annual simulation speed, save size and the dashboard on a phone.
- Ask the playtester who changed their mind, what caused it and what they can do next. If the game cannot answer, improve the feedback before expanding the scenario.

### Design details for later releases

**Interface and art.** The proposed home screen places the player in their current surroundings. Portraits age, uniforms show earned rank and medals, and housing reflects wealth. Let players walk through their ship, see the weather outside and recognize a destination during arrival. Bring the same visual language to the five proposed sections.

| Section | Responsibilities |
| --- | --- |
| My Life | Character, relationships, health and personal decisions |
| Career | Work, education, politics and military progression |
| Galaxy | Travel, exploration, conflict and news |
| Empire | Money, companies, property, fleets and investments |
| Chronicle | Decisions, achievements, personal history and family archives |

**Family and succession.** Give family houses estates, monuments and reputations. Let heirs argue over businesses, uncover secrets, meet descendants of old friends and face inherited enemies centuries later. Build on [dynasty succession](src/engine/dynastySuccession.ts) and [inherited rivals](src/engine/shadowGalaxyRivals.ts).

**Military careers.** Connect academies, qualifications, promotions and command to persistent squad members. Combine ground and space tactics with fleets, logistics and intelligence. Give capture, desertion, defection, injuries and trauma consequences. Make room for ceremonies, memorials, pensions and retirement.

**Planets and enterprise.** Make cities and districts differ in law, culture, festivals, industries, living costs, criminal groups and environmental risk. Let local circumstances affect manufacturing, real estate, stock prices, shipping, political financing and business ownership. A blockade should change both the price of a shipment and the lives of the people waiting for it.

**History and freedom.** Historical mode follows the established timeline. Dynamic mode lets factions and the player change it. Sandbox mode exposes character abilities, wealth, difficulty and historical outcomes. Branching should preserve both timelines, label their common decision and let players compare outcomes without overwriting a save. Start with [save slots](src/engine/saveSlots.ts) and [living history](src/engine/livingHistory.ts).

## Earlier design notes

The material below retains the original proposal and its own baseline. Use it for feature detail and historical context. The table above gives the proposed release order after 4.9.

**Recommended first story • [The Bacta Line](#9-the-bacta-line)**

A clinic on Ryloth will run out of bacta if the next freighter misses its delivery. The port authority will let the ship through the blockade in exchange for the names of the dockworkers who loaded it. Years ago on Kessel, the player may have sold the only safe docking codes to a Hutt.

Start with a single decision that connects the life simulator, the economy and the war map. Players should see how their choice on Kessel changes the price of protecting the workers on Ryloth, then hear from the people who lived with it.

**Status** — This is a design proposal. The baseline is [game revision 597f6bd](https://github.com/mapleisedlinx-coder/Galactic-chronicle/tree/597f6bd85cf9d31e03bcc22c1f045d3ffcf86d69). “In place” describes that code. The remaining work, balance values and release order are proposals.

[Architecture](#1-architecture-and-save-safety) · [Life and economy](#2-life-money-and-recovery) · [Military](#3-military-careers-fleets-and-tactical-combat) · [Dynasties](#4-relationships-and-dynasties) · [Politics](#5-politics-borders-and-era-changes) · [Android](#6-mobile-and-android) · [Content packs](#7-data-driven-expansion-packs) · [Art direction](#8-star-wars-art-direction) · [The Bacta Line](#9-the-bacta-line)

## Delivery order

| Milestone | What players get | Ready when |
| --- | --- | --- |
| A · Foundations | A trustworthy annual cost preview, safer saves and consistent faction control | A saved life reloads with its promises, active flight and cargo intact. A forecast reconciles with the actual year. |
| B · The Bacta Line | One playable blockade story with three resolutions and a callback from Kessel | The same test life produces three distinct consequences. Reloading, skipping years and inheriting cannot duplicate them. |
| C · Service and succession | Persistent crews, early apprenticeships, a family archive and an estate preview | A squadmate survives a transfer, a childhood rival returns as an adult and an heir receives the previewed estate. |
| D · A changing galaxy | Crisis politics, era prologues, civilian careers and long campaigns | A border change affects the map, prices, travel and recruitment together. Canon Lock still works. |

Apply the [mobile checks](#6-mobile-and-android) and [illustration standard](#8-star-wars-art-direction) to every milestone. Start the convoy prototype in parallel with the save tests. It only needs a small change to freight and crisis handling.

## 1. Architecture and save safety

**In place.** [engine.ts](src/engine/engine.ts) coordinates the annual turn, character creation, migration and succession. [App.tsx](src/App.tsx) coordinates the interface. [saveSlots.ts](src/engine/saveSlots.ts) already supports five slots, JSON export and import, IndexedDB storage and a compact local fallback.

- **Extract one rule at a time.** Start with the annual economy calculation shared by `ageUpYear` and `getAnnualEconomyBreakdown`. Compare old and new outputs for identical seeded lives. Then separate careers, era transitions, character creation and inheritance. Keep current imports working through re-exports.
- **Simplify screen state.** Move modal ownership into one coordinator. Start typed actions with “open destination”, “confirm choice” and “return to previous view”. Migrate one panel at a time and preserve its selected tab, scroll position and keyboard focus.
- **Share visual settings.** Put spacing, type sizes, radii, contrast and focus colors in [index.css](src/index.css). Move the Last Light, Legends, Farshore, Trade Winds, Boardroom, Service, Living Galaxy and Afterlight styles onto those variables. Preserve career colors, density choices and reduced motion.
- **Protect the full save.** If storage fills, retain the newest full copy, compact older prose in the fallback and offer a dynasty export. Test quota errors and unavailable IndexedDB separately. Add versioned compression only after measuring the benefit on large dynasties and testing old imports.
- **Validate the catalogs in CI.** Discover files automatically. The baseline has 49 JSON catalogs in `src/data/` and 36 files in `public/data/`, including 15 job and event pairs. Check IDs, cross-references, prerequisite tiers and image paths. Each failure should name the file, record and broken reference.

**First regression test.** Save during a Last Light flight with an outstanding promise and a relief shipment. Fill local storage, reopen, export, import into another slot and advance one year. Check the route, the promise deadline and a single freight payment.

## 2. Life, money and recovery

**In place.** Ships, assets, crews, fleets and strongholds already have costs. [Regional markets](src/engine/regions.ts) respond to sieges, trade pacts and relief. [Destinies](src/engine/destinies.ts) and [Last Light](src/engine/lastLight.ts) already grant family benefits.

- **Explain the bill before advancing.** Separate regular upkeep, temporary war costs, tariffs and one-time expenses. Mark uncertain items as estimates. Let the player mothball a capital ship, reduce a retinue or finance a sector campaign with war bonds. Show the lost capability beside each saving.
- **Connect choices across the game.** Start with the convoy in section 9. Later, let a Boardroom whistleblower supply evidence in the Senate, a Farshore settlement open a syndicate route, or a kept promise in Letters secure a witness. A Living Legends favor spent on a crisis or promotion board must disappear from every other redemption screen.
- **Give failure a way back.** Preview a court-martial before demotion and offer an appeal. Give a debtor a payment deadline and a buyback price before seizure. Let a disgraced officer rebuild under an Outer Rim alias. Distinguish lasting scars from untreated injuries so successful bacta treatment clears the critical warning.
- **Carry childhood into work.** From ages 12–15, offer era-appropriate apprenticeships at a shipyard, swoop garage, civic office or Jedi enclave. At 16, carry one reference, rival or qualification into an eligible Tier 1–2 interview. Preserve faction, training and Force requirements.

**Balance check.** Compare a young civilian, an indebted pilot and a fleet commander through five identical wartime years. Track disposable credits, forced sales and time to recover. Declining an optional delivery should leave the character’s reputation intact.

## 3. Military careers, fleets and tactical combat

**In place.** [Military combat](src/engine/militaryCombat.ts) has battle rounds, retreat and outcome handling. [Ship interiors](src/engine/shipInteriorEngine.ts) support crew assignments, room upgrades and errands. [Service records](src/engine/serviceRecord.ts) track postings, trust and ribbons.

1. **Approach.** Select a route and a named wingman. A fast hyperdrive opens a flank. A staffed holo-table reveals one enemy order. Show why each unavailable option is locked.
2. **Engagement.** Brace with reinforced deflectors, disable engines with ion fire or exploit a skill advantage. Let a damaged ship retreat through the existing retreat handler. Preview repair costs and the objective that will be lost.
3. **Objective.** Decide whether to hold the line, retrieve a stranded squad or escort civilians. Record exactly one outcome against the campaign and one service entry. Give ground forces equivalent choices using cover, overwatch and extraction.

Keep one roster across postings and theaters. Track species, traits, morale, wounds and veterancy by stable identity. A med-bay shortens recovery, an armory improves preparation and a trusted engineer can conceal cargo. A death leaves a memorial in the Service Record and a message from a surviving crewmate.

**Test.** Withdraw after rescuing a wingman. The officer survives, the objective fails, repairs are billed once and the same officer appears at the next posting. A later campaign ribbon must name the contested world.

## 4. Relationships and dynasties

**In place.** [NPC memory](src/engine/npcMemory.ts) records favors, debts, rivalries and alliances. The game already stores both `estateWillPlan` and `willDirective`. Succession passes down several family benefits.

- Give recurring people a small number of meaningful changes each year. A childhood friend can become a senator, a rival can command the opposing fleet and a spouse can be caught behind a siege. Match by ID so two people with the same name remain distinct.
- Let courtship lead to a marriage pact with a merchant, noble or Mandalorian house. Show obligations, political support, estate rights and inherited feuds before acceptance. Keep an independent marriage route.
- Give a Force-sensitive child choices that fit the era. A family might approach the Temple, hide a child from Imperial investigators or seek a New Republic academy. Let the child express a preference and remember who honored it.
- At age 50, offer a succession preview with a named heir and a mentoring plan. Reconcile both will settings in one calculation used by the preview and `continueAsChild`. Account for debt, credits, ships, strongholds, holocrons and institutional gifts. Explain the fallback if the heir dies.
- Add a family chronicle with milestones such as three generations of admirals, a house founded on Mandalore, an evolving heirloom or a rivalry reconciled by a descendant.

**Test.** Two heirs share a name. Change the will, transfer a ship and lose the designated heir. The preview recomputes, every asset goes to at most one recipient and completed family perks survive without stacking twice.

## 5. Politics, borders and era changes

**In place.** [Galactic crises](src/engine/galacticCrises.ts) already supports four intervention stances, annual escalation, ceasefires, territorial changes and crisis history. The player can act once per crisis per year under the normal rules.

| System | Proposed response to a change in control |
| --- | --- |
| Travel and customs | Quote the new authority, fare, inspection risk and local heat rules before departure. |
| Markets and freight | Apply local scarcity to new quotes. Preserve signed fixed and relief terms. Price open freight on arrival. |
| Careers and schools | Refresh recruiters and academies. Explain lost eligibility and offer a transfer for existing applicants. |
| Senate | Let a coalition pursue conscription, a tariff freeze, a ceasefire indemnity or temporary martial law. Show the vote count, expiry and risk of a confidence vote. |

Use `resolvePlanetFactionController` consistently. All screens should agree on the governing faction after a capture, a reload and succession. Under Canon Lock, a local story can still change a relationship without moving a border.

**Era prologues.** Build short, career-specific choices around Order 66 in 19 BBY, Endor in 4 ABY, the Yuuzhan Vong invasion in 25 ABY and the Starkiller crisis in 34 ABY. A courier might move refugees while a senator chooses which records to preserve. Carry the decision into the next era’s opening year.

**Divergent history.** Tie a remnant, splinter faction or new border dispute to the actual divergence. Retain its founding cause and valid homeworld. Simulate a century and flag duplicate factions, impossible recruiters, orphaned wars and unbounded histories.

## 6. Mobile and Android

- **Today.** Keep four to six relevant cards visible. Put immediate danger, due decisions and a pinned goal first. Keep Story, Self, Path and Galaxy reachable, including their youth and prison variants. Find should locate locked features and explain when they open.
- **Sheets.** Give [UnifiedSheetModal](src/components/UnifiedSheetModal.tsx) and [TacticalCommandSheet](src/components/TacticalCommandSheet.tsx) a shared drag handle. A downward flick dismisses an ordinary sheet. Scrolling a list, moving a map and swiping a tab must remain independent. Keep a close button and restore focus. Never dismiss an unresolved mandatory decision.
- **Feedback.** Extend existing [haptics](src/engine/haptics.ts) with distinguishable cues for alarms, sabacc reveals, combat hits, promotions and era changes. Respect mute and vibration preferences. Announce the final annual or combat result once in a polite live region.
- **Power and readability.** Offer an OLED preset with solid dark surfaces, fewer particles and no continuous blur. Preserve the independent reduced-motion preference. Aim for 48 CSS pixels on primary touch controls.

**Device checks.** At 320, 360, 390 and 412 CSS pixels, check large text, long names, safe areas, screen-reader order and one-handed operation. On an Android device, test Back, suspend and resume, a network loss mid-session, a cold start after an update and recovery of the same save.

## 7. Data-driven expansion packs

| Pack | First playable addition | What carries forward |
| --- | --- | --- |
| Species and homeworlds | A Wookiee life debt or a Chiss recall during a career change | An optional obligation, local tradition and era-specific reception. Keep lifespan curves separate from personal aptitude. |
| Civilian careers | A HoloNet journalist verifies a contested report. A cantina proprietor has to protect a source. | Source trust and neighborhood reputation. Reuse these decisions for a museum curator, xenobiologist, terraforming engineer and podracing team chief. |
| Bounties and syndicates | Question an informant, trace a hyperspace jump and choose capture, lethal force or release. | Guild standing, returning witnesses and contested trade routes visible on the Holomap. |
| Legacy scenarios | Survive 30 years as a fugitive Padawan after 19 BBY, build a Rim trade dynasty from zero credits or reshape ten borders before retirement. | A Hall of Fame badge with the starting rules, seed and winning year. |

Give each pack an entry condition, a repeat limit, an era fallback and an outcome visible outside its own screen. Validate those fields before adding more stories.

## 8. Star Wars art direction

**Scope.** Review all 43 scene files in `src/assets/images/` and five interface panoramas in `public/art/`. Also inspect the rendered postcards, spacecraft and event illustrations. Keep the 19 faction crests, maps and tactical markers legible at gameplay scale.

| Surface | Visual brief | Check |
| --- | --- | --- |
| Title and Today | A patrol over Mos Eisley, twin suns behind moisture vaporators, traffic on the horizon | Keep the ship clear of the title, the History button and the narrow portrait crop. |
| Self and Path | Theed’s waterways for civilian life, a working hangar with tools and flight crews for service | Fit uniforms, insignia and hulls to the character’s era and allegiance. |
| Galaxy and Last Light | Distinct orbital silhouettes above Coruscant, drifting cargo and rescue pods near Kessel | Separate the art from the board. Fuel, hazards and the exit must remain readable without color. |
| Era, event and activity scenes | Give every era a distinct establishing shot. Use local architecture and technology for clinics, markets, Senate sessions and underworld deals. | Check all 15 era banners and the generic fallback. A change of era must clear obsolete faction imagery. |

For each illustration, record its scene key, planet or setting, era range, faction, focal point and fallback. Route it through the existing [visual catalog](src/engine/visualCatalog.ts) or [scene selection](src/engine/visualAtmosphere.ts). Use a neutral local scene if no era-specific artwork fits. Compare the phone crop, desktop view and offline reload before replacing an asset.

## 9. The Bacta Line

**Original upgrade proposal · One optional freight story, three outcomes, one family memory**

> “The customs officer counted every crate. Then she asked me to count the people on the loading dock. Tell me which list you want me to send.”
>
> — Nera Venn, port medic

### The first playable version

**Offer.** When an active `hyperlane_blockade` threatens a world, find the existing Trade Winds port in its region. Show the actual port and the clinic’s world separately. Offer the job only if the player is at least 18, the source is in another region and the normal freight checks pass. Pick one eligible clinic per crisis. Skip the offer if none qualifies.

**Decision.** Show one card in Today, reachable through Find and the crisis in Galaxy → Wars. Open the existing Trade Winds route with relief selected. Show destination, action cost, arrival year, payment and who will see the manifest. The player can decline without losing the ordinary freight option.

| Choice | Immediate cost | Arrival and later consequence |
| --- | --- | --- |
| Sign the official manifest | Normal relief action, no extra credits | The authority receives the names. Gain 4 reputation with the faction that issued the permit. Nera refuses to identify another source for you. |
| Scrub the names | Normal relief action plus 100 credits for a slicer | The clinic receives the shipment anonymously. Record one favor from Nera. She can vouch for you at a later inspection. |
| Broadcast the diversion | Normal relief action and 8 heat | Publish the cargo records with the names removed. A HoloNet report exposes the blockade. Move escalation up to 6 points toward 50 if the same crisis is still active and eligible. |

These numbers are initial playtest values. The normal relief quote, regional supply effect and morale reward apply **once** to every delivery. Show the additional cost before confirming. Scrubbing names is unavailable if the player cannot afford the slicer.

**The Kessel callback.** If the player erased the Last Light ledger, a former prisoner volunteers to scrub the names for free. If the player sold the codes, a Hutt broker recognizes the signature and Nera warns the player before they sign. With no Kessel history, use the standard offer. The campaign remains optional.

**The return.** On the next visit to the clinic’s world, show a letter from Nera. If she is unavailable, play an archived recording. A signed manifest might produce a thank-you from the governor beside a list of workers denied entry. For an anonymous shipment, a child draws the freighter with its registration scratched out. The broadcast might appear in a Senate hearing. Let an heir find the record in the family archive.

### Rules that keep the story consistent

- Use the existing [freight quote, dispatch and arrival](src/engine/freight.ts). Store the crisis ID, clinic ID, permit issuer, choice and promised payment on the accepted shipment. Use a stable receipt ID based on the crisis and clinic. Once the port accepts the order, hide any further offers for that crisis. Restore the same order after a reload.
- Resolve the story after normal arrival. [Annual crisis processing](src/engine/engine.ts) can settle a conflict before the convoy arrives. If the crisis ended, the era changed or Canon Lock is active, deliver the supplies and report the local outcome only. Never reopen the conflict.
- The broadcast shares the crisis intervention limit. Disable it under Canon Lock or when the year’s intervention is spent. Reserve the dispatch year’s intervention on confirmation. It never grants a second action or forces a ceasefire. Signed and anonymous routes remain available.
- Use [NPC memory](src/engine/npcMemory.ts) for the medic’s favor. Consume it once. Keep the family record separate from the payment receipt. An heir can read the story without inheriting a live shipment, claimable payout or unused personal favor.
- Autopilot may pass an unaccepted offer. It must never sign, spend credits or expose names on the player’s behalf. A failed dispatch leaves funds, heat, actions and the intervention limit unchanged.

### Acceptance tests

Use a seeded test life on Corellia and a blockade over Ryloth. Use the Outer Rim port from the save as the delivery point and Ryloth as the clinic. Run the same starting save through all three routes and one ordinary relief delivery as a control. Compare at the same point in the annual turn so random drift and regular living costs cancel out.

| Starting condition | Expected result |
| --- | --- |
| Unmodified relief quote of 180 credits, standard actions, 100 credits on hand | Anonymous delivery spends 1 action and 100 credits, then pays 180 on arrival. Net gain is 80 credits. With the erased ledger the gain is 180. |
| Escalation is 63, 47 or 50 immediately before the broadcast effect | It becomes 57, 50 or 50 respectively. It never crosses the midpoint. |
| Save before dispatch, in transit and after delivery | Every reload yields the same choice and payment. Replaying the annual result adds no credits, favor or second headline. |
| Same-named contacts, closed port or changed ruler | Resolve by ID. Revalidate the port before departure. Honor the accepted quote after a change in control. |
| Intervention already used, fixed history or no eligible port | Explain a locked broadcast, preserve ordinary relief routes and suppress impossible offers. |
| Death, succession or a missing optional story field in an older save | Preserve completed history, discard invalid pending story data and allow the base save to load. |

**Verification.** Extend [freight tests](src/engine/freight.test.ts) for dispatch and settlement, [crisis tests](src/engine/galacticCrises.test.ts) for intervention limits and [Last Light tests](src/engine/lastLight.test.ts) for both Kessel histories. Run the full engine suite before a release candidate.

```sh
npm run lint
node --import tsx --test src/engine/*.test.ts
npm run build
```

**Playtest question.** After the letter arrives, can a player explain who received the medicine, who learned the workers’ names and which earlier choice affected the price? If any answer is unclear, revise the preview or the letter before adding a second convoy.

## 8.10 — Life Beyond the Stars
Implemented school interests, persistent named classmates and teachers, age-appropriate apprenticeship and graduation benefits; eleven profession-specific dilemmas with delayed role-bound outcomes; recurring dependent household budgets, property cash-flow reconciliation and heir-specific mentorship. Every opportunity appears directly in My Life and the Life journey directory entry. Remaining scope: explicit custody agreements, household financing, deeper career interviews and individual career ladders.

## 9.0 — Your Own Star Wars Story
Implemented a continuous story archive: eleven profession families with juvenile ambitions and legitimate training, deterministic readiness and review outcomes, permanent failures with recovery, senior roles, retirement, and matching salary credentials. Five returning sources (school friendships, family, actual service comrades, named company competitors, and real election opponents) branch over years and influence the actual relevant people, business valuation or political approval. Selected family chapters retain exact contact identity and conditional consequences during succession; no former spouse flags, parent career benefits or unfinished player choices are copied into a child's new life. Launch and find the ongoing story from My Life. Remaining scope: further cold-start optimization, richer custody and financing, additional individual-job and planet-specific story content.

## 9.3 — A Galaxy of Stories
- [Story director and contextual divergence](docs/galaxy-of-stories.md): authored branching life encounters, grounded sources, local economics, independent historical currents and family memories.
- Next: 9.4, People of the Galaxy, deepen NPC personalities, relationships, loyalty and interactions between NPCs.

## 9.4 — People of the Galaxy
- [People and Chronicle guide](docs/people-of-the-galaxy.md): persistent personality, independent social connections, grounded player conversations, portrait redesign, and a dedicated historical archive.
- Next: 9.5, Worlds Without Limits, deepen local cultures, locations, institutions and settlement lifecycle.


## 9.5.3 — Friction-free Play
- [Playthrough polish guide](docs/friction-free-play.md): closes the usability recommendations from 9.5.2; preserves real urgent events, career filtering and robust touch/keyboard choices, with fewer repetitive promotion prompts.
- Completed in the 9.6–10.0 release sequence below.


## 9.5.4 — Precision & Performance
- [Quality and performance audit](docs/precision-performance.md): canonical career requirements, batch scans, actual route-adjusted fares and AP, realistic cargo-trip forecasting and transaction validation.
- Completed in the 9.6–10.0 release sequence below.

## 9.5.5 — A Life at the Right Age
- [Childhood and prompt audit](docs/age-appropriate-life.md): generation, display and execution all protect underage characters; adult planetary stories unlock at 18; safe youth activities and clearer prompts.
- Completed in the 9.6–10.0 release sequence below.

## 9.5.6 — A Life in Balance
- [World balance, novelisation and music](docs/a-life-in-balance.md): more varied, contextual local conditions; natural novel pacing; shuffle and importable local soundtrack files; first-arrival age messaging.
- Completed in the 9.6–10.0 release sequence below.

## 9.5.7 — Galactic Atlas

The full 3D holotable now shares the 2D political, economic and travel model. It supports all 178 charted planets, independent cartography layers, live conflicts, accessible planet search, precise travel quotes, age-gated operations and adaptive cover/unfolded layouts. See [Galactic Atlas](docs/galactic-atlas.md).


## Road to 10.0 — Completed development milestones
The milestones were developed in order, locally tested, and combined in the single 10.0 release.

- **9.6 — Unwritten Paths:** [personal consequences, autonomous institutions and employers](docs/unwritten-paths-9.6.md); [joint finances, custody and real company succession](docs/family-realism-9.6.md).
- **9.7 — Worlds with Identity:** [all named worlds, local culture, education, industry and law](docs/world-identity.md).
- **9.8 — Masters of Their Craft:** [150 specialty/rank cases and actual qualification portfolios](docs/masters-of-their-craft.md).
- **9.9 — The Weight of Power:** [actual civic, corporate and service accountability](docs/weight-of-power.md); [rental obligations](docs/landlord-accountability-9.9.md).
- **10.0 — The Ultimate Galactic Life:** integrated narrative, diverse life experiences, and multi-generation regression across Android-sized and desktop browser layouts. No separate interim updates were published.
