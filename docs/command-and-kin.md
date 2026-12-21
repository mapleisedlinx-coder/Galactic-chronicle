# 6.1 · Command & Kin

The [6.1 planner](https://galactic-chronicle-planner.mythicchalk1024.chatgpt.site) brings command, reputation and family decisions together. Start with a current save. You can try a dispatch as soon as you turn 16.

## A choice that comes back

Open **Galaxy → Factions**, pick a faction and read the credit and standing changes before answering. One dispatch costs one action. You can take one per year, with two years between letters from the same faction.

A courier on neutral terms can deliver a sealed route for 450 credits or sell a copy for 900. Keeping faith earns 15 standing. Betrayal loses 20. When that faction writes again, its memory adds 15 to your standing for a favor or subtracts 15 for a betrayal to determine the offer. Your actual standing stays visible alongside that score.

| Offer score | Next encounter | Decision |
| --- | --- | --- |
| 20 or more | A seat on the relief flight | Bring a medic aboard or sell the seat. |
| −19 to 19 | A sealed manifest | Protect the convoy or leak its route. |
| −20 or less | The impounded freighter | Pay off a crew's debt or identify them for a fee. |

Each life remembers the last exchange with up to 12 factions. The Chronicle records what happened. An heir starts with a clean correspondence record.

## Your first command

Open **Career** for the current role. **History** shows your latest promotion first. **Opportunities** lists jobs, missions and operations, with requirements for locked desks.

From age 16, serve in a military role and earn your first promotion. Choose once in **Current role → Service → Record**.

| Specialty | Benefit |
| --- | --- |
| Field command | Add 4 attack and earn 3 more merit on a Frontlines victory. |
| Logistics | Pay 100 credits for a Frontlines resupply instead of 150. Add ten percentage points to the drydock discount, capped at 55%. |

Old career records infer a promotion from an uninterrupted move up a tier in the same faction. New records distinguish a promotion from taking another job.

## Check the fleet

Open **Career → Opportunities → Operations → Fleet**. Tap a count to filter the flagship and escorts. Tap again to clear it. The flagship uses readiness and escorts use integrity.

- **Ready** means at least 60% and available.
- **Repairing** groups hulls below 60% for drydock. Paying the repair quote restores the ships immediately.
- **Unavailable** includes deployment, mothballing, family trusts, suspended command and unrecognized hulls. Read each row for the reason.

Starhaven and the fleet header use the current system to choose an orbital wheel or a docking spire and one of four color palettes.

## Take the family charts or leave them

Open **My Life → Infinite Lives** after succession. Navigator cuts the base fare by 10%. Positive local standing gains from arrival choices fall by 25%, rounded down with a minimum gain of one. The normal minimum fare of 25 credits still applies. Decline or leave the charts untouched to keep normal travel. Each heir decides afresh, so the bonus cannot accumulate. Existing heirs can decide on their next visit.

The Dynasty Vault now tracks a selected child by identity even if two siblings share a name. A newly created successor starts at 18. A living child keeps their age through both succession routes. Funding an heir still leaves a single 3,000-credit grant, independent of Navigator.

## Before you age up

When you tap **+1 Yr**, the game checks for time-sensitive decisions. It shows at most three in order of urgency. Open a letter, take a rest, give the port its orders or review a promotion. Stay this year dismisses the preview for the current year without spending actions. In a quiet year the button advances normally.

## The last ship and the long way home

In **My Life → Infinite Lives → Dockside**, visit Lantern Station with a fleet or squad. The last shuttle has six seats. Save the Pell family or the injured engineering crew. To bring all twelve home you need an available escort at 80% integrity or better. The second trip costs 800 credits and 35 escort integrity. The manifest and crew trust change immediately. Watch the Chronicle for a letter two years later.

Under **After service**, retire one ready veteran with at least one tour. A recruit takes the post. Three years later you might meet at a clinic or the old canteen. A surviving veteran can send your heir a letter.

## Three years at Hearth Quay

From age 18, pick a first order in **Dockside** to take over the port. You start with 1,200 port credits, eight arrivals and twelve jobs. Your own savings are separate. Pay for a lift repair, lower landing fees or sign away exclusive rights. Each order takes effect at year end. Each arrival brings in 15 credits against 240 credits of annual costs. Skipping a year loses four arrivals and three jobs.

At the third close, debt or fewer than 17 arrivals shuts the port down. Otherwise 23 arrivals and 12 jobs without an exclusive deal allow a community buyout (1,800 credits). The consortium buys the other surviving ports (900 credits).

## A promise and a keepsake

Make a pledge in **Letters from home** and pass the torch while it is still open. The heir can spend 250 credits to honor it, use one action to renegotiate or decline freely. The decision changes the bond and appears alongside the parent in family history.

In **Infinite Lives → Trophies**, select a flight badge, sketch or boarding pass from a completed goal. Pin up to three. Each keeps a copy of the owner, year and story even after the owner leaves the twelve-life record. The family collection also lists the stories in text.

## Release checks

The [pull request checklist](../.github/pull_request_template.md) covers the sixteen planner items. The two saves under scripts/fixtures were generated with 6.0.0 at 6447e83 using fictional characters. Keep these original fixtures when updating the game so the checks exercise migration. Run the focused suite from the repository root.

```sh
node --import tsx --test src/engine/releaseSmoke.test.ts src/engine/commandAndKin.test.ts src/engine/dockside.test.ts src/engine/bactaRecovery.test.ts
```

The Android workflow also runs the built game in Chrome at 320, 390 and 1280 pixels. Review the navigation screenshots for legibility. A successful main build publishes the bundle, manifest and Android APK through the rolling release.
