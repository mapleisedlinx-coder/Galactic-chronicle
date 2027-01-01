# Partial economics audit — durable 4,008 founder checkpoint

Read-only comparison of committed checkpoint 64cd7943eb78701fa4249219cf2ec5659adb91c1 to prior 670610f52f53586d882c5514c59d6fd5b77bb8ed. Exact 10.11 pin fee8dcc98221849ce7cb6f085c46d373c5c57c96/tree488749ad8e4fa1549edbab8a07c9a216be18bce5, manifest4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774. Not 10.13 gameplay, not a complete 15,000-founder or separate 12,652-job audit. No official rows generated/changed.

Reproduce from analysis checkout: `node --import tsx scripts/audit-bulk-economics.mjs /path/to/exact-4008/audit/bulk-111 /path/to/exact-3384/audit/bulk-111`. Verified all **3,384/3,384** prior records field-identical, 624 new unique terminal founders, 40,703 new actual annual receipts. No missing/invalid/recorded settlement anomaly.

| Metric | Cumulative | New delta |
|---|---:|---:|
| Terminal founders | 4,008 | 624 |
| Reached adulthood | 3,893 | 605 |
| Annual receipts | 263,524 | 40,703 |
| Revised receipts | 255,583 | 39,432 |
| First observed jobs | 3,920 | 610 |
| Intended route ever entered (harness definition) | 3,885 | 605 |
| Negative-exposed lives / annual closes / terminal | 38 / 320 / 9 | 6 / 84 / 3 |
| Nonnegative end after negative annual close | 29 | 3 |
| Adult median terminal cash | 415,627 | 414,949 |
| Millionaire adult ends | 1,054 | 155 |
| Actual apex lives / years | 2 / 23 | 0 / 0 |
| Company dividend-positive lives / total | 667 / 9,808,890 | 103 / 1,538,932 |
| Pension, property-net, terminal note, arrears observed | 0 | 0 |

Zero terminal note principal does not establish whether loan openings occurred, and zero pension/property/arrears is a limitation of the harness's selected policy, not full coverage. Cumulative adult median by difficulty: Casual1,230,570 (994 adult/996), Standard987,827.50 (1,038/1,044), Hard341,912 (1,001/1,008), Survival192,775 (860/960). Not paired counterfactuals: incomplete era/mode/site/mortality/rank mix. Terminal cash excludes net asset value and other liabilities.

## New signal: transition-heavy career policy

Three of six new negative-exposure founders were Mandalorian Wars criminal-intended starts. They all ended in Jedi Civil War with Republic allegiance, no current job, observed maximum career rank1 and no terminal recorded loan principal:

| Case | Mode | Age | Terminal cash | Negative annual closes | Actual first job |
|---|---|---:|---:|---:|---|
| 13606 | Survival | 72 | −23,681,979 | 50 | mw_bhg_war_tracker |
| 13696 | Survival | 44 | −18,936 | 10 | mw_hutt_exchange_runner |
| 9736 | Hard | 67 | −1,870 | 15 | mw_hutt_exchange_runner |

Case13606 lifetime salary10,746 and living203,889; the individual receipt lines are not stored. Its huge deficit is consistent with the already-proven uncapped baseline overdraft spiral (case12455 replay) but no new causal trace was performed. The other three negative-exposure delta lives were Force-intended, all ended nonnegative.

Across current 48 Mandalorian Wars criminal-intended founders, 46 end with a different faction than their opening faction, 4 have negative annual closes and 3 end negative; 13 end with no current job (12 reached adulthood). By comparison the other 620 criminal-intended founders have one negative-exposed life, zero negative terminal, 36 without terminal job (28 adult). This is a material **strategy coverage signal**, not an engine bug: the exact pinned worker always selects `routes[0]` on historical transitions. The authored Mandalorian Wars→Jedi Civil War default route first chooses Republic defense, while a second actual Hutt wartime smuggling route and third neutral path exist. Worker career policy later pursues the preset initial criminal track only, with no civilian job fallback (only political has a fallback when no job category exists). It does not optimize alternate affiliations or financial recovery. The row's recorded annual allegiance/appointment change counters are zero in these three cases despite initial/final differing because they count only changes across the annual transition, not all intervening explicit actions. Do not interpret them as complete career histories. No evidence player is unable to choose alternative lawful employment, allegiance or current 10.13 hardship relief.

Recommend separate future non-counting human-strategy/affiliation-aware recovery scenarios, not changing this already committed official manifest or claiming a new failure. Existing 10.13 approved partial overdraft plan and earned Survival recovery test address the previously proven policy deficiency.

## Other wealth and source findings

Highest new cash3,486,381 (case2389 Casual Force, observed T14, recorded lifetime salary7,120,282, living3,787,908); no new apex. Largest new company dividends85,773 (case5633 Standard business, observed T3, terminal577,743). New highest partial-source residual case2115 Casual political +2,276,945 against only recorded lifetime salary/living/dividends/contributions, actual peakT12, 29 career history entries, final current Imperial senate aide in Reign of Empire; omitted annual reward gear, private asset/treaty income, regular tax and between-year decisions prevent attribution. This is **not** evidence of duplicate or free stipend (current candidate's independent malformed-import canonical stipend bug is already fixed). No new ordinary recurring-income source mismatch confirmed in these row-only records. Do not initiate broader code changes or alter official results solely from the aggregate residual.

Continue exact audit and current candidate regression gates. No heavy tests, new gameplay simulations or production edits were made in this incremental review.
