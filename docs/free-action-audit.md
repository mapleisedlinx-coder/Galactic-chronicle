# 9.4.1 — Resource cost label audit

The common cost label distinguishes *credits* (cr) from *action points* (AP). **Free** means zero credit cost and zero AP cost. Unlimited AP sandbox still pays credit fees. Any known fine, outcome loss, or conditional charge is stated separately. This is a transparency change, not an economy rebalance.

## Catalog coverage

| Catalog | Entries checked | Findings |
|---|---:|---|
| Daily life activities | 47 | 27 zero-credit entries still consume 1 AP |
| Recreation minigames | 25 | 16 zero-credit entries still consume 1 AP when completed in life |
| Planetary activities | 56 | 5 genuinely free under the existing engine |
| Heritage activities | 34 | 14 genuinely free under the existing engine |
| Wellness activities | 4 | 1 genuinely free |
| Adult outings | 8 | 1 genuinely free |
| Underworld side hustles | 4 | 1 base-price free; other prices may be conditionally waived |
| Workplace decisions | 18 | All 18 direct story choices have no upfront AP or credit cost |

The resource figures are from the engine/catalog, not the former UI wording.

## Other findings

- Annual meals and first annual voyages waive AP only, not credit prices. Festival participation and local guides waive the fee, but retain an AP cost where applicable.
- Senate tactics, zero-credit recruitment/operations, guild cargo and transport, and some zero-fee activities had been labeled free despite AP cost.
- Paid gifts (350 cr), story relief (120 cr), and Galaxy Pulse can cost credits even with unlimited AP sandbox. Their cost display now carries the credit amount explicitly.
- Court-martial defense and government actions may result in fines or losses; zero upfront fee is not a guarantee against consequences. Workplace fallout now displays the actual credit outcome, including a loss if ever present, and 0 AP.
- Confirmed actual zero/zero alternatives include basic conversations, rest at home, handmade keepsake, strategy club, annual family check-in, personal mail, free letter actions, Close Ties learning/honoring, project plans/visits, family support, Farshore resident welcome, Afterlight replay/retry and the free reflection chapter ritual. Existing once-year or one-use limits remain.
- A training budget of 0 cr limits credit fees, not action point use.
- Sabacc's Free Draw refers to a chip-tax waiver, not an entire free game; the interface names its chip cost.

## Verification

The new actionCostLabel.test.ts, authorityFreeActions.test.ts, and freeAuditSocial.test.ts collectively cover the shared cost format, actual AP and credit mutations, paid and genuinely free paths, annual allowances, and unlimited AP mode, with 17 focused tests. Separate quick-life tests cover Holo-Spin and Medbay. The tests use fresh current-schema characters rather than user saves.
