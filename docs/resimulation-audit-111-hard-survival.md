# Independent second difficult-mode audit and targeted exploits
Pinned runtime fee8dcc98221849ce7cb6f085c46d373c5c57c96/tree488749ad (10.11 candidate); no production changes. New founder indices90–179, seeded initial stream82090–82179, same adaptive policy and original current pending mobility resolver, all 15 starting eras × six intended routes for each mode. Observe-only journal instrumentation, no changed gameplay policy. A separate agent runs Casual/Standard same founder range. Previous 90+90 difficult cohorts indices0–89 pinned dcaa92f; different seeds and narrow release deltas mean this is replication across fresh scenarios, not identical-code causal calibration. Actual engine decisions, no physical Android or human enjoyment claims.

| Observation | Earlier Hard | Fresh Hard | Earlier Survival | Fresh Survival |
|---|---:|---:|---:|---:|
| Completed lives | 90 | 90 | 90 | 90 |
| Annual signed receipts | 5907 | 6162 | 4702 | 4763 |
| Intended path entry | 88 | 90 | 78 | 81 |
| Median final age | 71 | 72 | 63.5 | 62.5 |
| Median final personal cash | 319143 | 315070 | 197305 | 179452 |
| Final cash p10/p90 | 124713/468862 | 144719/469653 | 7616/317827 | 6137/327116 |
| Minor deaths | 2 | 0 | 15 | 9 |
| Median/max actual rank | 6/10 | 5.5/10 | 4/10 | 4/9 |
| Actual employment dismissals | 5 | 3 | 14 | 9 |
| Warning/probation reviews | 153 | 115 | 201 | 139 |
| Negative annual closing balances | 6 | 117 | 19 | 59 |
| Negative terminal balances | 0 | 2 | 1 | 2 |
| Signed reconciliation/terminal identity anomalies | 0 | 0 | 0 | 0 |

Fresh180 lives, 10,925 signed household annual reconciliations,180 terminal JSON migrations with unchanged owner/year/era/faction/cash, zero detected anomalies. Existing bounded identity, age, actual work, pending voyage, society and employer checks remained active. Neither mode reached Tier15 organically; controlled apex tests reported separately. Survival ended with lower cash than Hard in80/90 matched initial seeds, median43.0% lower, but dynamic decisions/longevity differ and ordinary path uses some ambient RNG. Eight of nine Survival nonentries were minors; the ninth was Rise of First Order political founder165. Nine minor deaths total, including one that had entered a role before age18.

## Actual repeatable exploits on pinned code

### P0 balance: recruit/quest/release repeats reward indefinitely
Actual Hard founder90 age45 Dawn of Jedi snapshot, ordinary actual pre-year balance237,276cr and6AP, empty authored crew roster. Four public/UI-backed operations: recruit R7-K4 (−4500), bond immediately (+10/14 loyalty), Stage I sell_coords (+24000), dismiss. Dismiss discards the completed record. Repeat10 times in the SAME year with no AP or age progress: 432,276cr, net+195,000, still6AP and empty roster. No fabricated state or modified save. Can repeat indefinitely while able to fund hire. Fix with owner-bound durable authored companion claim/progress history independent of current roster; no new reward on rehiring, preserve prior valid earned progress, prevent churn and stale cross-owner/era claims and handle legacy provenance safely. Do not simply remove story rewards or confiscate old wealth.

Reproduce actual snapshot with original full-life journal command below; then `node --import tsx scripts/audit-companion-reset-next.mjs /tmp/gc-resim-hard-saves/hard-90-45.json`. Cash may differ with ordinary ambient action RNG; exact per-cycle19,500cr, same-year and same-AP assertions must hold on this pre-fix version.

### P1 signed balance: zero-stake dry gambit and free expansion choices erase overdraft
Deterministic engine-created age18 Survival seed82377, 2058cr; actual paid apartment deposit350 leaves1708, next actual annual receipt produces −239cr. Dry spin with explicit low roll0.01, 0 stake/0 reward reports no payout yet silently closes balance at0, same4AP. Earlier ambient timestamp run yielded −309cr and same bug. Seven actually offered zero-cost/zero-credit expansion branches also erase −239cr independently: cantina shelter_source, syndicate press_informant, museum consult_guild_records, xenobiology culture_symbiote, podracing trim_power_coupler, rim verify_beacon_drift, Ryloth speak_for_self_rule. Shared `Math.max(0,...)` resolver pattern, not seven unrelated defects. Use signed arithmetic, ensure displayed credit deltas match actual settled state, validate affordability only for genuine positive cost, preserve legitimate authored outcomes and repeat limits. Audit other legacy optional action clamps individually; do not change intentional nonnegative market reserves or guarded inventory balances.
Reproduce `node --import tsx scripts/audit-free-gambit-signed-next.mjs`.

### Important design risk: severe documented overdraft feedback (not an accounting defect)
Two exceptional fresh Hard lives with zero lender principal ended political165 age74 −15,078,291cr (53 negative annual years), business167 age80 −8,177,446cr (62 years). Same Survival positions ended age46 −770,766cr and age45 −61,631cr. Military164 recovered from low signed balances in both modes. These extreme outcomes materially distort means; median/p10/p90 presented above.
Targeted Survival165 rerun independently produced same structural outcome but different numerical terminal age45/−591,843 due ambient action RNG in ordinary policy; first negative at23, actual T1 local pay1.5–3.2k against6.4–9k annual living, 15% signed overdraft fee compounds with no lender principal. Annual receipts total541,342cr in overdraft interest, 4,500 collection surcharges; exact signed ledger matched. Bot frequently changes fallback jobs trying to reach political path; no claim that a skilled player cannot recover. Recommend transparent lawful restructuring with actual obligations/receipts, local wage/housing alternatives, no magically minted credits or arbitrary write-off. Validate recoverability in controlled active vs passive policies and keep high wealth difficult, not unavoidable debt traps. Child mortality policy deserves separate guardian design checks.

## Reproduction
Run only after checking exact source, with adequate time; original adaptive policy can call ordinary ambient RNG at some UI action seams and therefore fixed initial seed is not sufficient to promise byte-identical ordinary lives. No invented determinism claim.

```shell
node --import tsx scripts/check-lifetimes.mjs 90 90 --definitive --difficulty=hard --audit-journal=/tmp/gc-resim-hard.jsonl --audit-save-dir=/tmp/gc-resim-hard-saves
node --import tsx scripts/check-lifetimes.mjs 90 90 --definitive --difficulty=survival --audit-journal=/tmp/gc-resim-survival.jsonl --audit-save-dir=/tmp/gc-resim-survival-saves
node --import tsx scripts/check-lifetimes.mjs 1 165 --definitive --difficulty=survival --audit-journal=/tmp/gc-resim-survival165.jsonl --audit-yearly=/tmp/gc-resim-survival165-yearly.jsonl
```

Fresh output logs and journals collected by specialist locally. Previous measured optimization candidates documented in separate expanded audit (market/route is strongest tested gain; narrowly bounded property/authority lookup options left for subsequent milestones). No performance claim derived from these full-life outcomes.
