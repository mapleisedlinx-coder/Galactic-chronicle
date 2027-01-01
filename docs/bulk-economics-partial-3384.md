# Partial economics audit — durable 3,384 founder checkpoint

Read-only analysis of committed checkpoint 670610f52f53586d882c5514c59d6fd5b77bb8ed, exact 10.11 engine pin fee8dcc98221849ce7cb6f085c46d373c5c57c96/tree488749ad8e4fa1549edbab8a07c9a216be18bce5. No official rows generated or changed. This is not the final 15,000-founder or distinct 12,652-job audit and not a simulation of the evolving 10.13 candidate. All previous 2,712 rows are field-for-field unchanged; delta = 672 unique additional founders, 43,883 actual annual receipts. Reproduce `node --import tsx scripts/audit-bulk-economics.mjs audit/bulk-111 /path/to/exact-prior-2712/audit/bulk-111` from this committed checkout; optional prior path enables field-for-field comparison and delta statistics.

- 3,384 terminal founders (3,288 adults, 96 minor deaths); 222,821 reconciled annual receipts, zero missing and zero recorded receipt anomalies. 216,151 revised quotes; not equivalent to inaccurate forecasting because actual later events can change balances.
- 3,310 actual first observed appointments; 3,280 ever-entered intended routes per harness. Only two actual apex rank15 cases, both from prior snapshot; no new apex.
- Total recorded salary 4,270,530,054 cr; living costs 2,056,997,443 cr. Calendar-year averages across children and adults: 19,166 wages and 9,232 living. 564 dividend-positive founders, total 8,269,958. No nonzero terminal note principal, pension receipts, property-net receipts or company arrears years. These are limitations of the ordinary-career harness, **not** proof those systems are balanced or adequately exercised.

| Mode | Founders | Adult median terminal cash | Negative lives / annual closes / terminal |
|---|---:|---:|---:|
| Casual | 852 | 1,234,195 | 0 / 0 / 0 |
| Standard | 876 | 1,034,188.50 | 6 / 29 / 1 |
| Hard | 840 | 341,760 | 7 / 37 / 0 |
| Survival | 816 | 190,167 | 19 / 170 / 5 |

Overall adult median 415,629.50, 899 adult millionaire ends. These incomplete, uneven cells reflect deliberate career-play strategy, not idle survival, net estate value or human player balance.

## New material signals

Ten of the 672 new lives experienced negative annual closes; eight ultimately ended nonnegative, two ended negative. Case13125 (Rise of First Order, Survival intended political; actual T1 starport technician, age73) ends −6,674,078 with 52 negative closing years, salary154,538, living379,744, zero terminal note principal. Case13127 (same era/mode intended business, age30) ends −49,083 with 12 negative closing years. This supports the already-documented uncapped compounded overdraft risk. The prior case12455 exact non-counting matched worker-prefix replay proved the mechanism; the new cases' individual source lines are not in this checkpoint, so the specific cause is unverified. 10.13 owner-authorized partial overdraft recovery already addresses that documented mechanism. No additional policy change from these aggregates.

Case1593 (Age of Rebellion Casual political, eventual generated elected municipal appointment, terminal 1,155,565 cr, salary1,038,949/living1,493,085) shows a +1,609,701 residual when comparing **only** selected stored lifetime sources (salary, pension, property-net, company dividend, contributions, living). The remaining 10.11 journal fields omit milestone stipends, other assets, tax, mandates, annual/nonyearly events and penalties. This is not proof of an unearned payout; no costly full replay was performed. Largest new balances are established actual T13–14 careers, e.g. case1795 has 3,478,979 cash and 8,045,114 lifetime salary with 4,367,633 living. Ordinary earned progression and active work make large wealth plausible; no source-level ledger discrepancy is recorded.

## Independently confirmed current-candidate financial integrity failure

While reviewing omitted recurring stipend sources, source inspection found `simulation/saveGame.ts` carries raw `ownedUniqueGear` rows through migration and `catalogIndex.getMilestoneAnnualStipendTotal` summed the user-saved annualStipend verbatim, without a catalog identity or unique reward guard. Tiny controlled current 10.13 candidate f9cef2602723ff1006d1e9c9f1a2b5e6dbada9ba diagnostic: actual fresh Old Republic adult start credits2,367, no unlocked milestones, add an explicitly malformed fabricated gear record with item ID forged-annual-stipend, milestoneId not-earned, annualStipend1,000,000 to JSON then call actual migration and actual annual quote/turn. Migration retained record, annual forecast +1,000,000 milestone stipend, actual receipt +1,000,000 and final household cash997,653. Ordinary baseline quote only living−3,064. This is a deterministic untrusted-import financial authority fault and not evidence that any official baseline founder exploited it. Root authorized a narrow source/duplicate patch preserving genuine historical/inherited entitlement and canonical current amounts, not rewriting inventory or other economic systems. Reproduction JSON is outside official directory. See independently implemented candidate commit and tests once reported.

No confirmed ordinary-gameplay financial discrepancy beyond already-known overdraft in these 672 records. No new official rows counted; continue exact manifest plus actual job matrix and final checks as requested.
