# Galactic Chronicle 11.0 paired full-life sentinel — 90 matched Standard lives

**Completed, separate quality check on the exact unpublished 11.0 candidate. Not part of the official 15,000-founder or 12,652-era-job audits, and not a publication decision.**

## Provenance and scope

- 10.14.0 baseline: `b7f1d4458bb51b5c0ad59ac4e28e8ef18ae4cfdf`, tree `c9e9844b6afc98260a297a3d219b4bd485ddeda4`.
- 11.0.0 candidate: `ff567fd0ac624777b9cc4c18df2c908ea9cffbc5`, tree `338deee7347f20b289a1646c685870346d0b1992`.
- Identical worker `scripts/check-lifetimes.mjs` SHA-256 `df918be54bc2106b823522429151de1f242aad03310f4562426e7c1d0d097c28`; identical rhythm observer `d7a02d86bd1734b37e9553a7e30dd1205180da42842aaefcd1ff9a0f3f76c890`; identical frozen dependency lock `f807ec80157811258f444f142f6aec1913a9c9ba1b2860389b31a1c8a1eb9419`. Both detached checkouts used the same immutable dependency tree, Node v24.24.0.
- Exactly one fresh ordered process per version, cases 0–89 in original sequence; 15 starting eras × six intended career tracks, one human founder per cell, natural birth to terminal death, one generation, Standard difficulty, adaptive policy, seeded gameplay and ambient RNG. The process-global history context was not regrouped. Heir handoff tests were optional terminal checks, not additional lives counted.
- Commands: `nice -n 10 node --import tsx scripts/check-lifetimes.mjs 90 0 --definitive --work-policy=adaptive --difficulty=standard --seed-ambient --rhythm-journal=/tmp/gc-114-90.jsonl` for baseline, identical with `/tmp/gc-110-90.jsonl` for candidate. Baseline 20:52:29–20:56:40 UTC; candidate 20:56:40–21:00:25 UTC, January 1, 2027. Both exited zero.
- Original terminal journals and exact worker aggregates are adjacent. Raw journal SHA-256 baseline `1111424733ef1ccf0d85ee3ba8146dc2aebf2d9f95f246002b0ec471d7112598`; candidate `94f8dac9b765326f6848ec4add061e5ed071a9699da0ecc75f28e5b687222e83`. Independently archived partial prefixes of 60 and 63 rows match the complete journal bytes exactly. Run `python analyze.py` to regenerate `comparison.json`, which records every changed terminal outcome, paired metric deltas, full path distributions and source hashes.

## Actual results

| Measure | 10.14 baseline | 11.0 candidate |
|---|---:|---:|
| Terminal full lives / completed era-path cells | 90 / 90 | 90 / 90 |
| Successful actual annual age-ups | 6,357 | 6,359 |
| Annual causal book invariant checks | 6,357 | 6,359 |
| New observed causal records | 1,911 | 1,905 |
| New linked effect IDs | 6,088 | 5,980 |
| Years hitting record or effect cap | 0 | 0 |
| Intended career path entries | 89/90 | 89/90 |
| Terminal highest rank p10 / median / p90 | 2 / 13 / 17 | 2 / 13 / 17 |
| Highest rank ≥15 / rank 20 | 23 / 0 | 23 / 0 |
| Actual promotions | 1,077 | 1,078 |
| Age at death p10 / median / p90 | 62 / 73 / 80 | 62 / 73 / 80 |
| Under-18 terminal deaths | 0 | 0 |
| Terminal signed cash p10 / median / p90 (cr) | 414,088 / 2,855,600 / 4,714,295 | 414,088 / 2,819,684 / 4,746,242 |
| Negative terminal cash | 0 | 0 |
| Quiet-eligible observed years | 90.15% | 90.05% |
| Mandatory-active observed years | 1.20% | 1.20% |
| Observed near-repeat director opening heuristic | 27.18% (643/2,366) | 27.18% (643/2,366) |
| Callback answered within window | 76.01% (4,475/5,887) | 76.51% (4,483/5,859) |

**Result:** No material broad regression is demonstrated by this small paired sentinel. The actual ledger owner, route, nonfuture dates, unique source keys, linked effect references, and bounded record/effect counts passed at every annual ledger checkpoint in both versions. This harness does **not** independently reconcile all monetary receipt lines; its causal checks verify book invariants and source references. Separate matched regional-engine/browser tests provide direct signed receipt reconciliation and actual exposure evidence. Comparing raw new record/effect counts cannot establish better or worse coverage: lives and economic sources can differ, and 11.0 also tightens source selection.

75/90 complete terminal journal rows are exactly equal. Ten terminal outcomes differ: 83 ages, 80 cash values and 89 rank values are identical, with no lost or gained intended entries. The seven different lifespan cases include five older and two younger endpoints in the candidate; one Old Republic criminal path ends rank16 instead of15. The largest terminal differences include case8 (Great Hyperspace War military: age79→71), case17 (Mandalorian Wars business: age74→72; cash 3.73m→4.01m), and case28 (Old Republic criminal: age73→78; rank15→16; cash 4.19m→4.98m). These are actual paired outcomes, **not** causal diagnoses of which 11.0 change produced the difference. Median terminal cash declined 1.26%; direction of balance across other modes is unproved.

## Follow-up and limitations

- The same case75 (Rise of First Order political) does not enter the intended path in either source, ending age73/rank1. It is unchanged by 11.0, not evidence of a newly introduced regression; job-specific reachability still belongs to the official career audit.
- The worker's `settlementCompleted` field sums terminal improvement levels (not unique completed projects): 1,045→999, with 1,086→1,084 actual settlement actions. This 4.4% change is a useful follow-up signal for the existing community loop, but no per-case source/transaction trace in this journal proves a specific fault or cause. Keep settlement-specific matched tests before any future rebalance.
- Near-repeat is a fixed lexical heuristic, not human boredom. Only 30/2,366 baseline and 29/2,366 candidate new director moments had exact context found by this observer; no due moments were observed in either cohort. Do not infer complete callback, mandatory-story, or exact-source narrative coverage. Censoring counts are retained in JSON; no human enjoyment, click latency, retention or physical Android claim.
- This Standard-only sample has no terminal deficit or child death. It says nothing quantitative about difficult wealth acquisition, hardship recovery, other difficulties, child-mortality setting, nonhuman species, all job rows, dynasty generations, physical devices or exhaustive rare systems. No successful family referral is asserted by this harness. The 11.0 targeted tests and full exact CI are separate evidence.
- Observed elapsed wall time was 4m11s baseline and 3m44s candidate on the same shared host in sequential order. Warm cache and contemporaneous load differ; this is not a controlled performance benchmark or p95 mobile measure.

**Release remains gated:** both official audits, material fixes, and fresh exact source checks before the requested 11.0 publication. This report is saved on an audit-only branch; no release or main edit.
