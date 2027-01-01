# Exact 11.0 upstream sentinel: 180/180 paired profiles passed

**Evidence scope:** One fresh ordered acceptance run using test commit `e9cede86ea9ff6b1193c3ee9dd10a37a67c363e7`, runtime source pin `ff567fd0ac624777b9cc4c18df2c908ea9cffbc5`. Runtime input SHA guard passed. These are controlled adult profile windows, not founder lifetimes or official era-job audit cases. No production behavior changed and no release was made.

| Measure | Verified |
|---|---:|
| Completed / planned profile pairs | 180 / 180 |
| Era coverage | 15 × 12 pairs |
| Difficulty coverage | 4 × 45 pairs |
| Profile coverage | 60 each: nearby worker, nearby company, distant worker |
| Actual paired annual transitions | 528 |
| Signed, reconciled annual household receipts | 1,056 |
| Separate company annual receipt pairs | 176 (352 individual receipts) |
| Actual delivered freight pairs | 119 (238 individual receipts) |
| Held freight observations | 6 (three observations in each arm of one actual paired route) |
| Eligibility/precedence gates | 1,260 |
| Full three-year windows | 168 |
| Shorter actual era-transition windows | 12 (Rise of First Order only) |

Opening-year actual financial changes (treated minus matched control, minimum / median / maximum, credits):
| Profile | Actual outcome | Range / median |
|---|---|---:|
| Nearby workers, 60 | Salary | −121 / −87 / −74 |
| Nearby workers, 60 | Signed living expenses | −183 / −110 / −47 |
| Nearby workers, 60 | Actual paid cargo cost | +100 / +150 / +150 |
| Nearby workers, 60 | Annual household net | −199 / −72.5 / −25 |
| Nearby companies, 60 | Operating receipts | −341 / −341 / −341 |
| Nearby companies, 60 | Signed living expenses | −183 / −110 / −47 |
| Nearby companies, 60 | Annual household net | −357 / −227 / −165 |
| Distant workers, 60 | Salary, living, actual cargo paid and annual household net | 0 / 0 / 0 |

At case 121 (Age of Rebellion, Standard, near worker/freight), a separately generated **actual** physical siege `siege/siege_corellia_1` at Corellia held the route in both treatment and control for all three observed annual closures. The control had actually paid 2,693 cr (booked gross 3,003 cr); treatment paid 2,793 cr (booked gross 3,103 cr). Both retained the manifest and original owner, route, source, fee, quoted gross; the actual hold report recorded 0 cr, household freight line 0, no completed delivery and no new fee or payout. This is not an exported upstream blockade. The other 119 paired shipments delivered exactly once; gross and net reconciled. The revision admits only verified independent actual closures, not arbitrary missing deliveries; all original wage, cost, source, no-distant-penalty and eligibility assertions remain.

## Original prefix comparability
The earlier unmodified test stopped after 121 complete cases on the over-strict immediate-delivery assertion at case121. Its original raw journal and failure log remain preserved in neighboring `run-90b7b41-prefix121/`. In this fresh ordered replay, all 121 earlier rows matched semantic fields exactly after removing nonsemantic elapsed time and the newly added freight-outcome metadata. Nothing from the first run was added to the final count.

## Exact verification artifacts
- The raw completed UTF-8 JSONL journal is preserved as 18 ordered gzip chunks in this directory (cases 000–179). Concatenate numerically named gzip chunks and gunzip: raw size 6,170,276 bytes, SHA256 `90af1d29fea43aac39f41a02981f271cc415065c8a2e470e1608d3c5d1618ad8`. All rows had the expected unique consecutive keys. Full generated JSON report rows equaled raw JSONL rows exactly; report SHA256 `af09703410dc506f05bca0700e8c516a7ae0a749cf17a0929beaa26e63993d18`.
- `result-summary.json` is the actual emitted run summary, SHA256 `52c8751701f482efed3145195c300b69452c805e06165b4c3044e88d6d135025`.
- Exact small smoke run journals of test commit 90b7b41 (cases 0 and 7–8) are separately saved under `exact-smokes-90b7b41/`; 3 pairs, 9 paired years, 18 household receipts, 3 company receipt pairs, 2 freight delivery pairs, 21 gates. They are not included in the final180 count.
- Host elapsed p10 5.56 ms, median 11.23 ms, p90 22.70 ms per actual annual in this controlled run (Node 24.24.0 Linux; not Android, page startup, gameplay responsiveness, or a general device benchmark).

The first-year matched distant profile showed zero differences across the named personal and freight lines. This does not claim that every later random outcome or worldwide market is byte-identical or that all exposed households have these exact credit differences; these are conditional fixture results. No human enjoyment, retention, natural childhood, complete career progression, or official 15,000/12,652 audit completion is established by this sentinel.
