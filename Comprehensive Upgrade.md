# Galactic Chronicle — Comprehensive Upgrade Roadmap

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
