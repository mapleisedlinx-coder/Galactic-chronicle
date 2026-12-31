# Independent simulations and measured performance audit for future Galactic Chronicle releases

**Pinned actual engine for four-mode matched comparison, targeted founder and baseline runtime profiling:** 10.11 integrated commit dcaa92f7e82a41ce34cf5d95c3197e75ae1ece2f, tree f57c1fa4e4984f8999ae49635006c3d9df088e81. This is a 10.11 candidate before later narrow pending-mobility market/age-up guards. Do not conflate it with later published or tested source. QA scripts add observation and reproducibility only. No user save, network, physical phone or player enjoyment/retention claim.

## Actual full-life audit

360 completed actual definitive-mode full founder lives, 15 eras × six paths (civilian, Force, military, political, criminal, business) × four modes, 90 same founder seeds per mode. Original deterministic adaptive policy; not one thousand lives per catalog job. 23,578 actual annual signed household receipts reconciled to cents, 360 terminal save migrations preserved identity/year/credits/era/faction, no anomalies in those measured invariants.

| Difficulty | Full lives | Actual annual closes | Intended-path entries | Median end cash | p10 / p90 end cash | Median actual career tier / max | Actual performance dismissals | Death before 18 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Casual | 90 | 6,595 | 89 | 1,235,573.5 | 365,158 / 3,130,956 | 9 / 14 | 0 | 1 |
| Standard | 90 | 6,374 | 89 | 1,086,114.5 | 276,471 / 2,606,444 | 9 / 14 | 0 | 1 |
| Hard | 90 | 5,907 | 88 | 319,142.5 | 124,236 / 467,869 | 6 / 10 | 5 | 2 |
| Survival | 90 | 4,702 | 78 | 197,304.5 | 6,553 / 317,790 | 4 / 10 | 14 | 15 |

Hard median end cash is 70.6% below Standard, Survival 81.8% below. Paired same-seed Hard ends lower in 86/90, Survival lower in 90/90 and Casual higher in 84/90. Final negative cash: one Survival life, zero in the other modes; negative annual years measured separately. Median age75/74/71/63.5, so lower wealth reflects both tougher economics and shorter survived lifetime, not pure cost multiplier attribution. Generic adaptive paths achieved no Tier15+ annual appointment, respecting the meaningful apex boundary; this does not prove practiced specialized advancement is impossible. Actual repeat-proof and higher-tier contracts are separate tests.

Actual warning/probation review years311/268/153/201 and dismissals0/0/5/14. There were zero ordinary regional layoff closures in these automatic paths; finite severe-source closure was previously verified in a targeted actual appointment fixture. No claims about how often a human will encounter one.

### Active founder pathway, distinct from generic policy

All 60 actual adult founder profiles (15 eras × four modes), intended age25→55 where survival allowed, successful real hires, deliberate corporate capital transfers, actual field duties and staged institutional tenders. 1,697 annual closes, 1,381 exact company forecast/settlement receipt pairs, 2,573 actual company action receipts, 539 tender deliveries, 362 real promotions, no failed reconciliation or invented corporate payouts.

| Mode | Median end wealth | Median/max reached tier | Median retained company reserve |
|---|---:|---:|---:|
| Casual | 1,900,511 | 10/10 | 36,120 |
| Standard | 1,780,065 | 10/10 | 65,096 |
| Hard | 366,570 | 5/5 | 9,280 |
| Survival | 298,222 | 5/5 | 1,804 |

Generic full-life adaptive founder policy only achieved median tier1 in Hard/Survival, but actual specialist work reached Tier5 in both, substantial progress rather than a broken ladder. Hard/Survival end personal wealth is still positive and meaningful for practiced founders while much lower than Standard. No closing company arrears in this sampled prepared-finance policy; separately tested distressed actual company boundaries remain necessary. Do not infer universal solvency.

### Confirmed bug and design priorities

1. **Actual commodity sale/purchase while already in a pending physical voyage.** On pinned source, real bought cargo at Coruscant, a real fare-paid pending Naboo encounter, then actual local buy and sell each succeed (−8,200/+8,200 credits) while still in flight. Root applies narrow authoritative busy guard in later 10.11, preserving read-only previews. Reproduce with audit-mobility-exchange-seam-next.mjs (optional --expect-fixed) and keep canonical pending-arrival guard as well.
2. **Survival childhood is disproportionately fatal.** 15/90 lives died before18 vs 1/1/2 for Casual/Standard/Hard; eleven of the 12 intended track nonentries ended before adult entry. Source intentionally routes Survival before the ordinary age<4 no-risk protection and does not permit normal healthy near misses. This is a measured design tradeoff, not all deaths attributed to that precise function without causal trace. If player wants difficulty from meaningful adult decisions, add a clearly scoped age-stage guardian recovery/rescue option or tune early-childhood risk, without making survival an automatic free escape. Dedicated guardian audit agent investigates exact death causes.
3. **Role balance and reachability.** The sole Standard political sample nonentry matches prior exact audit: Rise of First Order life reached adulthood as independent on Corellia in New Jedi Order, with actual civilian technician appointments. No fabricated office for a visiting or unaligned citizen. Give actionable lawful alternatives and optional curated political starts in 10.12. Preserve actual office and appointment gate.
4. **Replay determinism needs a focused next milestone, separate audit.** Independent replay agent reproduced survivor987 ambient Auto discrepancy, explorer987 ambient contact disparity, a falsely achieved reserve funded by debt, and heir goal semantics. Those are exact targeted red paths owned by that specialist; ordinary complete 360 terminal migrations here do not prove seeded replay deterministic across all command paths.

Reproduce cohorts (four workers recommended in shared cloud): node --import tsx scripts/check-lifetimes.mjs 45 0 --definitive --difficulty=hard --work-policy=adaptive --audit-journal=/tmp/hard-0.jsonl, repeat start45 and each mode. Optional --audit-save-dir captures actual age45/60 civilian snapshots; optional route-only/age-end added to existing founder QA harness: check-enterprise-profiles.mjs --start=0 --count=90 --route-only=solo-enterprise --age-end=55 (then start90). No actual gameplay policy changes from instrumentation.

## Runtime measurements and proposed optimizations

Actual CPU-profiled 30 adult profile windows (234 age-ups, 28 surviving endpoint snapshots, 29 actual age60 mature saves from full-life audit, total57 measured endpoint snapshots). All quotes/reads preserve input hash; batched and individual job eligibility checks deep output digest equal. Actual state size at age60 median 505,618 bytes, max603,254 (29 cases). Node24 Linux shared host (nine reported CPUs, load10.17→5.52 at start/end); elapsed48.28s includes profiling, synthetic sampling/digest overhead, not physical device or user-facing Android benchmark.

| Actual workload | Median ms | p95 ms |
|---|---:|---:|
| Annual age-up | 13.66 | 59.03 |
| Annual forecast | 1.06 | 4.50 |
| Single planet economy | 0.003 | 0.02 |
| All-planet economy | 1.42 | 5.71 |
| Causal ledger read | 0.016 | 0.546 |
| Mature causal ledger read | 0.068 | 0.439 |
| Individual job eligibility sweep | 16.08 | 38.78 |
| Batched eligibility sweep | 13.02 | 28.69 |
| Actual route map | 4.81 | 16.96 |
| Mature route map | 3.59 | 13.07 |
| Top arbitrage routes | 19.94 | 107.61 |
| Mature top arbitrage routes | 26.87 | 100.04 |
| Full import (adult short histories) | 5.52 | 15.11 |
| Mature migration | 11.52 | 32.15 |

CPU sampling inclusive: arbitrage route computation25.23%, markets14.0%, full border impact8.36%, actual career station6.13% (overlapping, do not add), all regional causes4.54%, actual recordRegionalCauses only0.23%, age-up12.66%, actual raw migration4.16%. Harness digest/serialization itself occupies significant samples; do not interpret this profile as pure user time or a general CPU reduction.

**Ranked recommendations**

1. **Narrow market hot path, measured and verified.** Commodity quote only consumes actual border flip and controller display name. Reuse existing controller resolution in a dedicated narrow helper instead of evaluating every destination's employment relocation, inspection, and diplomacy summary. Candidate 11 added/2 deleted lines in borderShiftImpact and galacticMarket, no cross-state cache or change to canonical financial math. In same-process alternating A/B with 29 actual mature profiles + six explicit changed-world boundary fixtures: 49,840 exact individual commodity quote rows and35 route arrays compared; five repeats per workload,175 paired measurements each. Full planet market median24.19→13.46ms, paired ratio0.566 (IQR0.443–0.749); route scan26.38→17.97ms, ratio0.650 (IQR0.497–0.866), p95 72.86→45.99ms. Shared host load5.31→4.48. All29 actual same-seed annual advances byte-for-byte equal (including receipt/presentation fields); 39 related market/freight/border/quality unit tests passed. Preserve newer busy guard when integrating after release. Local experimental candidate4601973dfff2d19ebe88403fc498d9cb3a07b765 (isolated experiment); not applied to production. Repro audit-market-border-paired-next.mjs and audit-market-annual-equivalence-next.mjs compare sibling experimental tree.
2. **Large estate quote reuse, independently measured.** Housing audit specialist on exact newer dd1a762 verified417 actual valid action quotes and malformed/duplicate/pending/stale input equivalence. 24 paid deeds portfolio action batch3.949→2.785ms (paired ratio0.721), 80 paid deeds32.340→26.034ms (0.784). Ordinary0/3 portfolios sub-ms/noisy; annual property quotes and migration generally tiny. Reuse one already-validated property list *inside* pure quote function; preserve actual dry run/execution guards, avoid broad mutable cross-state cache. Specialist reproduction docs and script local a3179c21812d601aaa6c2d04e6e8c9e22f03e213 (independent agent).
3. **Avoid unmeasured regional/ledger rewrites.** Actual current ledger read and annual source accounting are small fractions of this workload. Maintain bounded source history and canonical identity protections. Large mature state serializations deserve narrower profiling before changing durability.
4. **Preserve existing batch career checks.** Current full-board components already use batch eligibility checker; equality verified. Do not replace static cache with unsafe per-life state cache. Focus actual repeated slow calls only.

Reproduce baseline runtime audit: node --cpu-prof --cpu-prof-dir=/tmp/gc-runtime-prof --import tsx scripts/audit-runtime-hotpaths-next.mjs /tmp/runtime.json --actual-saves=/tmp/gc-next-actual-saves. Recreate actual saves with full-life journal optional capture; exact per-workload digests accompany the report. Timing includes normal run noise; repeated A/B ratios and exact outputs are the basis for optimization recommendation, not one noisy peak.

## Portability and actual authority work

Same 60×8 fixed-seed save/performance workload as the 10.9 audit, exact dcaa92f source: 480 actual paired annual transitions, 12 raw-equal pairs; all 480 semantically equal after only generated chronicle/archive IDs are normalized, 480 migration-idempotent pairs, no failures. This is not a claim that every action route in a replay is deterministic; separate replay specialist identified action-level gaps for 10.12.

| Cloud workload | 10.9 median/p95 ms | 10.11 audit median/p95 ms |
|---|---:|---:|
| Cold catalog | 22.53/77.50 | 22.90/73.14 |
| Warm catalog | 0.458/3.135 | 0.329/1.572 |
| Annual age-up | 14.36/73.75 | 12.37/37.27 |
| Migration | 1.515/10.99 | 1.498/4.848 |
| Import | 4.35/20.74 | 3.843/10.258 |
| Export | .977/5.053 | .905/3.509 |

Initial state median/p95 bytes 21,509/21,864 vs prior21,455/21,809; final109,801/122,396 vs105,645/112,648. Different shared CPU load, so no causal conclusion of a whole-game speedup. CPU profiler in this workload: 27,959 samples; ageUpYear42.92% inclusive, parseImported7.22%, migration4.87%, recordRegionalCauses0.88%, planetEconomy2.18%, getDurableSlotRevision2.82%. Within 12,001 age-up samples, finishYear32.17%, resolveAnnualEvents17%, quoteRecurringHousehold15.83%, getTierAuthorityProfile8.11%, getJobTrackInfo6.48%, planetEconomy5.07%, tickContactLives4.65%; these categories overlap.

Controlled apex validation on the experimental authority-index tree (not actual organic ranks) existing gate suite37/37 passed, including six qualified Tier14 fixtures using real work and six adjacent promotions each: 36 actual promotion edges, 90 successful duty operations. Static inspection of2,382 Tier14–19 catalog appointments with next job passed separately. This does not imply passive or ordinary founder life naturally reaches upper tiers. A separate specialist is running new exact current all-era eligibility cells.

Rejected experiments: building a new full job map for every graph read preserved all12,652 track outputs and29 full annual transitions but nearly doubled median authority latency (paired ratio1.98) and annual ratio1.05. Sharing the existing catalogIndex directly gave a fast authority ratio0.322, but created an architecture cycle via governance/transitions. Reject both, regardless of numerical equivalence; no production change committed.

**Optional subsequent authority optimization.** A third trial shares the canonical jobs index via a pure `catalogJobLookup.ts` module rather than importing the dependent registry from governance. Keeps original first-match graph semantics even for malformed duplicate IDs, existing last-match registry semantics, immutable catalog/overlay array scoping and replacement/length invalidation. No character-state caching, graph result caching or change to valid edges. Exact12,652 catalog graph comparisons, duplicate fixture, and29 mature full annual state equalities pass. For145 paired batches of50 authority reads median2.072→0.563ms, paired ratio0.316 (IQR0.178–0.576). Whole annual87 pairs28.18→29.10ms, ratio1.025 (IQR0.815–1.423), no demonstrated overall annual improvement. Static architecture981 modules and TypeScript pass. Treat as later narrowly useful high-tier board/authority lookup optimization, not a performance promise. Isolated experimental commit09804ee23a9098f71b75ca848223de3aeb3a1da6 (isolated experiment). Reproduce: `AUDIT_AUTHORITY_PURE=1 node --import tsx scripts/audit-authority-graph-next.mjs /tmp/gc-next-actual-saves /tmp/authority-paired.json`. No production integration in this audit.
