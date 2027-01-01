# 10.11 official closed prefix — childhood, terminal age and exact hazard

**2,712 observed terminal founders, not all 15,000 planned.** This is a read-only audit of the closed `gc111-bulk-checkpoint-190959` snapshot (archive commit `7963b69edf7b2d45ed48f718c1919a54bfce782d`, archive tree `772bf189bd689d8e7813f20ab41db9ba8c3e883a`). The runtime pin is `fee8dcc98221849ce7cb6f085c46d373c5c57c96`, runtime tree `488749ad8e4fa1549edbab8a07c9a216be18bce5`, manifest SHA-256 `4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774`. Atomic checkpoint bytes SHA-256 `874940a6cbd23c870f96e85b88288ed6699efb0f14d1efc0af313307f6b61c6b`, journal-set SHA-256 `03280a3b0f025ba3d31187f79adce6f929b2f651077c1663f5f74b5b643bab76` (sorted `filename + space + sha256(file content) + newline`).

Independent parser validated manifest membership, case/seed/ambient seed, era/path/difficulty, exact unique newline-terminated terminal founder identity, no rejected/duplicate/malformed rows, every atomic 60-cell aggregate. **178,938/178,938 actual annual steps/receipts**, zero missing receipts, zero reported invalid/anomalies/blocked cases. All 2,712 founder terminal ages equal their completed annual years (age 1–92). 12,288 remain. All 15 eras and four difficulties populated, but cells have 24–84 terminal cases, not the intended balanced 250/cell. Pooled results are descriptive, not causal estimates, complete audit, or a claim of human play quality.

## Childhood terminal outcomes

The journal records actual `alive=false`, `terminal=true` and attained age, not a cause or diagnosis. Under 18, 80/2,712 (2.950%) terminal founders died. Exact ages 1:6, 2:4, 3:5, 4:3, 5:5, 6:4, 7:4, 8:3, 9:2, 10:1, 11:3, 12:5, 13:4, 14:2, 15:4, 16:8, 17:17. No age0 terminal rows. Table age bands are mutually exclusive; rates use all terminal founders in that difficulty, not just players with jobs.

| Difficulty | <18 / terminal | <18 rate | Age1–3 | Age4–5 | Age6–11 | Age12–15 | Age16–17 | Median terminal age (p10–p90) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Casual | 0/660 | 0.000% | 0 | 0 | 0 | 0 | 0 | 74 (62–83) |
| Standard | 3/708 | 0.424% | 0 | 0 | 0 | 0 | 3 | 73 (61–80) |
| Hard | 6/696 | 0.862% | 0 | 0 | 0 | 0 | 6 | 73 (58–80) |
| Survival | 71/648 | 10.957% | 15 | 8 | 17 | 15 | 16 | 60 (17–73) |
| All | 80/2,712 | 2.950% | 15 | 8 | 17 | 15 | 25 | 71 (37–80) |

Per starting era × difficulty (minor deaths / complete terminal founders, including actual era transfers; unbalanced sample, don’t equate starting era with death location):

| Starting era | Casual | Standard | Hard | Survival | Total <18 |
|---|---:|---:|---:|---:|---:|
| Dawn of Jedi | 0/84 | 0/72 | 1/48 | 4/24 | 5/228 |
| Great Hyperspace War | 0/24 | 0/84 | 0/72 | 2/48 | 2/228 |
| Mandalorian Wars | 0/24 | 3/24 | 5/72 | 19/72 | 27/192 |
| Jedi Civil War | 0/72 | 0/24 | 0/24 | 6/72 | 6/192 |
| Old Republic | 0/72 | 0/72 | 0/24 | 2/24 | 2/192 |
| New Sith Wars | 0/24 | 0/72 | 0/48 | 1/24 | 1/168 |
| High Republic | 0/24 | 0/24 | 0/72 | 5/48 | 5/168 |
| Late Republic | 0/48 | 0/24 | 0/24 | 5/72 | 5/168 |
| Clone Wars | 0/72 | 0/48 | 0/24 | 6/24 | 6/168 |
| Reign of Empire | 0/24 | 0/72 | 0/48 | 4/24 | 4/168 |
| Age of Rebellion | 0/24 | 0/24 | 0/72 | 1/48 | 1/168 |
| New Republic | 0/48 | 0/24 | 0/24 | 9/72 | 9/168 |
| Rise of First Order | 0/72 | 0/48 | 0/24 | 0/24 | 0/168 |
| New Jedi Order | 0/24 | 0/72 | 0/48 | 4/24 | 4/168 |
| Legacy era | 0/24 | 0/24 | 0/72 | 3/48 | 3/168 |

**Career exposure:** 55/80 minor deaths had no intended career entry and no annual-opening observed job; all 55 were Survival. 25/80 had a recorded actual job and intended entry: 12 first observed at age4 (youngling paths), 13 at age16, all observed highest tier1. This is exposure, not attribution to occupational mortality. Adults: 2,598/2,632 intended entries, 2,625/2,632 annual-opening observed jobs. 27 adult intended nonentries actually had jobs on other lawful tracks, particularly political intended paths in New Jedi Order/Rise of First Order. Seven adult rows had no annual-opening recorded job, some ending with historical transition appointments not observed in an annual period; investigate actual appointment provenance independently rather than reporting all as unemployed.

## Strong cluster and one actual reproduced cause (non-counting)

12 Mandalorian Wars founders died age17, year −3959, final era Jedi Civil War: Standard 5053,5055,5056; Hard 8833,9013,9014,9373,9467; Survival 12706,12886,12975,13425. This is a real cluster, not a causal label. All three Standard minor deaths and five of six Hard minor deaths belong to it. Other Hard minor case9000 died age17 in Dawn of Jedi. The 15 Survival early-childhood age1–3 cases are exact listed in diagnostic output, including age1 cases12467,12526,12563,12637,12744,12883. These are possible future isolated cause replays only if useful; never add them again to official denominator.

**Verified one exact cluster hit:** replayed only the first two original batch entries 8832 then 8833 (Hard, original file `mandalorian_wars-hard-8832-2026-12-31T23-15-18-026Z-5.jsonl`), with exact pinned engine, original RNG and ambient seeds, deterministic clock and input order. Added read-only terminal cause/transition trace to a disposable harness copy, not official coordinator, journal or runtime. Every original key/value of both diagnostic rows matched the closed originals exactly; only diagnostic fields added. Case8833 (seed90833, ambient197008833), actual Jedi Order on Dantooine, previously healthy100, age17, transition `trans_3959_bby_star_forge`, authentic first lawful choice `jcw_jedi_loyal` with 12% authored mortality, immediately died health0 at year−3959 in Jedi Civil War. Actual terminal cause: “Perished during Return of the Revanchists — The Star Forge Armada (3959 BBY).” Case8832 (Republic route `jcw_rep_hold`) survived that same transition with health100, terminal age70 later from a separately recorded adult accident. We know these two actual diagnostic causes only; do **not** assign the same cause to the other eleven clustered rows without replay. Diagnostic batch had zero tested child handoffs recorded in its aggregate, not a statistic of the official 2,712.

**Already addressed on current code:** published 10.12 introduced source-bound guardian rescue and optional difficulty-default/reduced/off child mortality, without erasing real injury or normal adult mortality. Existing test `guardianMortality112.test.ts` verifies same Star Forge transition’s fatal branch at age16 via Republic route `jcw_rep_hold` (8%); it did not directly test the exact age17 Jedi route (12%). Separate direct controlled probe on **current 10.13 candidate `d3a249604350e46d3963d0f0a2d36d564c951dc3` / tree `534b518601c4c7da0711d7dee6ca8e5d417ccf82`** now verifies exact same legal source and age17 Jedi route, healthy100, Hard, forced fatal roll. All three modes move to actual Jedi Civil War, keep age17/year−3959 and critical health1, queue actual guardian rescue. Safe stabilization reaches HP22, no additional personal credits/AP change; default wait discloses15% fatal risk, reduced5%, Off0%. Off wait actually survives at HP10 without charge or extra age. This confirms exact hazard routing, not a new organic population mortality estimate. User-controlled child mortality no longer requires automatic unavoidable fatality on this actual route, while risk remains meaningful on default/reduced. No broad production patch required. The pinned 10.11 official audit remains unmodified and counts only that version, not the newer guardian rules. Later compare paired seeds on released 10.12/10.13 separately with actual trigger/choice/cost/outcome logs.

## What the frozen journal cannot answer

- Species: the exact pinned harness explicitly creates every founder with `speciesId:'human'`; no stored per-life species field. Cohort is human by construction; not a species comparison or coverage of long-lived/droid characters.
- Cause: no `causeOfDeath`/terminal reason field in any of 2,712 official rows. Terminal age, death, actual era/site/role are all recorded. No causal classification beyond the two separate diagnostic replays; can't infer accident, illness, employment, authored choice or health loss from age/site alone. The Star Forge cluster is a strong targeted test lead, not aggregate cause proof.
- Family/succession: no per-row family structure, relationship status, children, heir, handoff or later generation field. The harness `generationLimit=1`, `definitive` mode conditionally tests a real handoff if an actual living child exists (asserts identity/year/no inherited rank/credentials), but journal records only terminal founder and the closed snapshot does not retain per-batch stdout `.log` summaries. `endedWithoutHeir` only updates in multigeneration mode, not this official founder audit. Do not claim zero heirs, families or successful handoffs from absent metadata. Separate actual generation QA on later version is not merged with this cohort denominator.

## Reproduce without touching official audit

1. `python audit-childhood.py /path/to/closed-snapshot/audit/bulk-111` reads and validates exact checkpoint files and prints aggregates/selected case IDs; no process starts or writes to source. `childhood-audit-result.json.txt` is the observed output.
2. Work in disposable authorized checkout at the archive snapshot; confirm `git diff fee8dcc --name-only -- src package.json package-lock.json` empty and exact runtime tree. Apply historical diagnostic-only patch text `pinned-diagnostic-only.patch.txt` to a copy of `scripts/check-lifetimes.mjs`; do not change runtime, official directory or official status. Verify original `.indices.json` first two `[8832,8833]`. Write these indices to a temporary JSON file outside official directory. Then `node --import tsx scripts/check-lifetimes.mjs 0 0 --definitive --work-policy=adaptive --difficulty=hard --seed-ambient --indices-file=<temporary-8832-8833.json> --audit-journal=<new-disposable-diagnostic.jsonl> --audit-pin=fee8dcc98221849ce7cb6f085c46d373c5c57c96`. Compare every original row field excluding only `diagnostic*` fields. `pinned-replay-result.json.txt` retains observed cause and route traces.
3. Copy `check-starforge-exact-route.mts.txt` to temporary `.mts`; run `node --import tsx <temporary.mts> <candidate-checkout>` with source pinned to candidate tree above. This makes three direct controlled same-year historical choice calls (not full lives), checks source/legal route, safe option, disclosed risk and actual protected Off wait. `starforge-current-result.txt` is verified output. Never use these focused probes as official lifetime totals.
