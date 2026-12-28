# 9.5 Company venue portfolio

Commercial venue deeds are recorded against the charted planet ID and venue type. A company cannot acquire the same deed twice; another branch on another planet may have its own deed of the same type. Both Life → Assets → Businesses & Venues and Career → Company HQ read the same engine eligibility quote.

## Career unlocks

| Business tier | Deeds / capability |
|---|---|
| 1 | Found an eligible Solo Shop, register its first cantina at HQ |
| 2 | Casino unlocks |
| 4 | Drydock and paid planetary branch unlock |
| 6 | Refinery unlocks |
| 1–20 | Total corporate venue capacity equals its earned company tier |

New deeds require age 18+, an actual company or valid business career, and an existing company headquarters/branch at the site's world. Purchase deducts the quoted credits (eligible active proprietors receive the existing 15% discount), spends zero AP, and never assigns another job, tier or free branch. A duplicate deed or explicit duplicate branch request changes nothing.

## Earnings and operations

- Corporate venues contribute already-net site receipts to consolidated company profit; their proceeds are therefore not also paid as personal asset income. Core-company cross-selling retains the existing +3% revenue per corporate registered venue, capped at six (the old +5% UI claim was inaccurate).
- Corporate security and policy adjustments refresh Company HQ telemetry immediately. Gala operations consume 1 AP, once per venue per year, contribute their actual net receipts to the company's current-year accounts and provide eligible active career merit. The player receives the normal annual company dividend according to equity and payout policy, not an extra immediate payout. Next year's gala receipts reset.
- Existing personal deeds remain personal and still pay their existing passive profits. A player with an eligible company may explicitly transfer a personal deed into its portfolio without purchasing the deed again; age, tier, branch and capacity still apply. Once transferred, the profits are included in company earnings instead.
- Market demand is calculated on the deed's charted planet, not the player's current location. Canonical identity also keys smuggling contract venue synergy.

## Regression coverage

Unit tests verify no-company/age/credit denial, alias duplicates, branch capacity and distinct offworld deeds, all major venue-tier thresholds, personal vs corporate receipts, one-time corporate event operations, annual budget parity and exact settled lifetime dividend. The repeatable browser test checks the Life market and genuine Company HQ founding, purchase, duplicate disabled state in both views, paid offworld branch and distinct deed, and responsive widths using an isolated current-schema fixture.
