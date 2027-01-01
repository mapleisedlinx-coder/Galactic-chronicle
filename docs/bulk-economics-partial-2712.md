# Partial official lifetime economics audit — 2,712 founders

This is an analysis of the **existing** durable checkpoint `7963b69edf7b2d45ed48f718c1919a54bfce782d`, manifest `4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774`, engine pin `fee8dcc98221849ce7cb6f085c46d373c5c57c96`, tree `488749ad8e4fa1549edbab8a07c9a216be18bce5` (10.11). **Not 10.13**, not the completed 15,000 target, and not the separate 12,652 job contract matrix. No new official rows or simulated lives were created by this analysis.

Reproduce from the checkpoint checkout: `node --import tsx scripts/audit-bulk-economics.mjs > /tmp/gc113-bulk-economy-analysis.json`. The script reads committed JSONL files, asserts unique case/founder, manifest assignment, fixed pin and terminal same-life records, validates aggregate annual counts against checkpoint, resolves first observed and terminal job IDs against the exact pinned catalog and classifies with the original harness track function. It reports every 15 era × 4 difficulty × 6 intended-path cell, difficulty/first and terminal track, intended-to-actual cross-tabs and exact outlier details, not only aggregates. Actual first job is the job observed at an annual opening; terminal job is a snapshot, not a full career trajectory. 71 generated elected terminal IDs are unresolved by static catalog and separately labeled; don't infer legal authority from an ID prefix.

## Annual reconciliation and exposure

- **2,712** distinct terminal founders (2,632 reached 18) of 15,000, 12,288 remain. 360/360 era/mode/path cells have some records, each with 4–14 founders, not enough for precise cell estimates. 452 intended routes each, 2,623 ever entered intended route under the harness's definition, 2,650 actual first observed jobs.
- **178,938** annual receipts for 178,938 years, zero missing and zero recorded settlement anomalies. The original journal checks owner, opening, closing and exact cents reconciliation for each year. 173,608 (97.0%) receipts marked revised; forecasts can legitimately differ after realized annual events. This is not itself an error or rate of material budget inaccuracies; yearly detail isn't preserved in checkpoint.
- Across all ages and lives, total salary 3,342,164,522 cr, total living costs 1,603,842,822 cr; divided by all simulated years (including children), 18,678 and 8,963 cr per year respectively. These are **not** employed-year wages or disposable income. Selected lifetime line totals omit taxes, non-salary income, events, penalties, other recurring costs and between-year actions.
- Zero positive pension receipts, zero nonzero property-net receipts, zero terminal loan principal, zero positive company arrears years. Harness has no active borrow/repay/retire/property purchase policy. Zero terminal principal proves only terminal balance, not zero loan openings or successful repayment; zero pension/property/arrears does not establish feature correctness or meaningful exposure. Use separate actual 10.13 credit/household targeted suites already run, do not count this checkpoint as evidence for untested pathways.
- Actual company dividends received by 448 founders, aggregate 6,590,027 cr; 435/452 intended business routes, 13 non-business intended Force routes. Median among dividend-positive founders 11,918 cr. Largest lifetime dividend 136,007 cr (case5201, Standard New Republic business, actual T4 terminal age79 and final household cash554,252), not institutional cash. No observed positive company arrears but no detailed reserve, capital, or debt trajectory retained.
- Passive contribution 68,825 cr on 25 lives; wealth contribution 488,156,900 cr on 1,156 lives, all Hard/Survival. Recorded totals are specific annual sources, not all taxes.

## Difficulty

All amounts in credits. Percentiles over founders (cash, not estate/net wealth), using linearly interpolated empirical percentiles. Adult median is conditional on reaching 18 and still includes early adult deaths. All founders start at zero but differ in deterministic seed, initial site/faction, career progression and mortality; these aren't paired counterfactuals.

| Mode | Founders (adult) | Cash p10 | Cash p50 | Cash p90 | Adult p50 | Millionaire ends | Negative lives / years / ends |
|---|---:|---:|---:|---:|---:|---:|---:|
| Casual | 660 (660) | 374,327 | 1,125,325 | 3,054,771 | 1,125,325 | 345 | 0 / 0 / 0 |
| Standard | 708 (705) | 331,350 | 987,828 | 2,592,995 | 998,434 | 352 | 5 / 10 / 1 |
| Hard | 696 (690) | 162,370 | 351,952 | 485,462 | 352,764 | 0 | 6 / 30 / 0 |
| Survival | 648 (577) | 11,262 | 176,404 | 315,776 | 192,805 | 0 | 11 / 76 / 3 |
| All | 2,712 (2,632) | 120,032 | 409,163 | 2,392,415 | 419,077 | 697 | 22 / 116 / 4 |

80 minor deaths, including 71 Survival, 6 Hard, 3 Standard, 0 Casual. Survival adult-conditioned median is still less than half Hard's. 697/2,632 adults (26.5%) ended millionaire; 352/705 Standard adults (49.9%) and 345/660 Casual adults (52.3%), none in higher modes. This suggests material balance differences but not a correctness failure; the adaptive career policy actively pursues promotions, not idle age-up. Adult median Standard Force 2,542,956 vs business405,133; Survival Force276,831 vs business139,484. Wealth is easier for successfully progressed Force/political routes in some modes; prioritize career/wealth balance review against comparable attained rank, years and actual spending rather than blanket wage nerfs.

## Actual role and era

| Terminal observed job track | Founders (adult) | Adult median cash | Any negative lives | Highest actual career rank median (all) |
|---|---:|---:|---:|---:|
| Business | 419 (418) | 290,884 | 1 | 1 |
| Civilian | 525 (523) | 391,632 | 3 | 5 |
| Criminal | 387 (387) | 536,047 | 1 | 7 |
| Force | 430 (418) | 1,351,280 | 10 | 10 |
| Military | 471 (464) | 447,879 | 1 | 8 |
| Political | 308 (305) | 414,036 | 6 | 7 |
| No terminal job | 101 (46) | 259,199 | 0 | 0 |
| Unresolved generated IDs | 71 (71) | 517,357 | 0 | 4 |

Business 438/452 intended routes entered; 345/452 had highest actual rank precisely1 and only 6 reached rank6/7. This is consistent with the implemented bot policy using duty promotion rather than a targeted capital/enterprise strategy; it does not establish promotion bugs or impossible legitimate company advancement. Separate deliberate business progression tests are necessary. Only 2/2712 reached apex rank15, case1461 (political, 5 apex years), case5881 (Force, 18 apex years); no one reached higher. Both attained >3.6m terminal cash from >5.4m lifetime salary and several million living expenses with zero annual anomaly; active work proof policy does not prove passive progression, and these are high attainable outcomes, not unexplained money.

| Initial era | N | Adult p50 terminal cash | Negative lives / years |
|---|---:|---:|---:|
| Dawn of Jedi | 228 | 505,823 | 0 / 0 |
| Great Hyperspace War | 228 | 420,592 | 0 / 0 |
| Mandalorian Wars | 192 | 339,184 | 0 / 0 |
| Jedi Civil War | 192 | 408,207 | 1 / 4 |
| Old Republic | 192 | 736,916 | 0 / 0 |
| New Sith Wars | 168 | 433,353 | 1 / 45 |
| High Republic | 168 | 407,871 | 0 / 0 |
| Late Republic | 168 | 302,810 | 1 / 1 |
| Clone Wars | 168 | 552,842 | 7 / 30 |
| Reign of Empire | 168 | 440,322 | 8 / 20 |
| Age of Rebellion | 168 | 341,608 | 0 / 0 |
| New Republic | 168 | 336,185 | 0 / 0 |
| Rise of First Order | 168 | 413,658 | 1 / 6 |
| New Jedi Order | 168 | 396,981 | 1 / 3 |
| Legacy | 168 | 392,077 | 2 / 7 |

Unequal modes and starts, era transitions, deaths, and rank mix confound these aggregates. Initial-era outcomes cannot be attributed causally to any one era's economics.

## Material priority: one extreme signed deficit

**Case 12455**, seed94455, ambient197012455, New Sith Wars Survival intended Business and actual `nsw_civ_business_owner`, terminal age69, actual peak T1: **−1,881,705 cr final, −1,885,905 minimum, 45 negative annual closes**. Lifetime salary121,049; living231,596; no terminal loan principal, no annual company arrears recorded. It contributes 45/116 (38.8%) negative closes. Full receipts reconcile; selected lifetime sources alone cannot explain the large gap. This is an **outlier warranting a separate, exact seeded replay with complete annual lines and action transitions**, not proof of money destruction, hidden seizure, loan failure or an existing 10.13 regression. Compare pinned baseline and latest candidate without adding either replay to official counts. A one-time trace can locate the actual mechanism and whether a 10.13 patch corrected it or further repair is warranted.

Other three negative terminal cases: 5185 (Standard Force, −6,642 age19); 12559 (Survival Force, −5,665 age22); 12475 (Survival Force, −57 age23). First two have no observed annual job but terminal hired courier identity; third terminal military, actual observed peak rank1. Each has zero final loan principal; the dataset does not encode cause of death or all policies. 18 of 22 negative-exposure lives end nonnegative; do not label these as actual loan or bankruptcy recoveries. 13/22 intended Force paths had negative closes, including three negative ends, many starting Clone Wars/Reign of Empire. This is a descriptive subgroup signal only, not evidence of a specific lawfully triggered system bug.

**Release recommendation:** do not publish on this partial sample. Complete the full manifest, separate exact job matrix and current-candidate regression suite as requested. Keep the 10.11 audit evidence, the 10.13 actual credit/household regressions and any targeted replay distinct. Do not change economic tuning solely from aggregate cash percentiles until the severe outlier has a mechanism and credit/retirement/property coverage is explicit. The journal is a stability/strategy signal under one automated policy, not human enjoyment, market superiority, or all-path coverage.

**Diagnostic update:** replaying exact original worker prefix 12450–12455 reproduces all six official rows field-for-field; the severe case's −1.881m final deficit is completely accounted for by −1.920m compounded existing 15% overdraft interest, −8,550 collection penalties, ordinary living shortfall and actual action cash movements. This is not a receipt bug. Current 10.13 candidate one-year actual controlled signed stress preserves that mechanism exactly, with no note principal and overdraft-ineligible restructuring. See separate `audit/economics-diagnostic-12455` full trace, candidate fixture and reproducibility limitation; do not count these extra diagnostic runs as official coverage.
