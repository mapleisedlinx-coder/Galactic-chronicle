# Galactic Chronicle — simulation audit and prioritized findings

**Status:** Findings from two independent matched life cohorts and targeted controlled career, business, housing, mobility and performance tests. This is a record of measured behavior, not a claim that all findings have been fixed. The 10.11 release tree `488749ad8e4fa1549edbab8a07c9a216be18bce5` passed every PR check (1,502 engine tests and 42 browser gates). The first expanded cohort was pinned to an earlier 10.11 candidate (`f57c1fa4e4984f8999ae49635006c3d9df088e81`); the second to the exact tested 10.11 release tree. No player save or physical Android benchmark was used. See [first cohort and optimization evidence](simulation-and-performance-audit-next.md), [second Hard/Survival audit](resimulation-audit-111-hard-survival.md), [property performance](property-quote-performance.md), and [full roadmap](roadmap-to-definitive-13.0.md).

## 1. Actual simulations completed

| Cohort | Full lives | Annual signed financial reconciliations | Scope |
|---|---:|---:|---|
| First expanded cohort | 360 | 23,578 | 15 eras × six adaptive career paths × four difficulty modes, 90 matching founder seeds per mode. |
| Second expanded cohort | 360 | 23,898 | Same 15×6×4 matrix, distinct founder indices 90–179. Exact 10.11 release runtime. |
| Total across both full-life cohorts | **720** | **47,476** | Distinct seed cohorts; no detected signed receipt reconciliation failures in the measured annual outcomes. |

Additional tests intentionally **not counted as full lifetimes**: 60 active founder careers with actual capital/staff/tenders (1,381 exact quoted/settled operating receipts); 60 independent adult economic trajectories (2,396 annual settlements and 371 save round trips); 96 targeted mobility/replay scenarios; 468 controlled qualified Tier 14→15 cases, 461 actual advancements, seven Survival cases interrupted by an actual era transition, and three role/era categories without a compatible authored adjacent Force job; 480 paired annual/save migration checks. Eligibility, proof, source and cost checks were performed on actual catalog roles; high-rank controlled fixtures are not organic careers from birth.

### Difficulty is having an effect

| Difficulty | First median final credits | Second median final credits |
|---|---:|---:|
| Casual | 1,235,573.5 | 1,515,579 |
| Standard | 1,086,114.5 | 1,181,368 |
| Hard | 319,142.5 | 315,069.5 |
| Survival | 197,304.5 | 179,451.5 |

Hard and Survival have much lower median end balances, lower median career rank and more real dismissals. Founder specialists who use actual capital, staffing and field duties reached median Tier 10 in Casual/Standard and Tier 5 in Hard/Survival; an ordinary adaptive policy should not be treated as proof an advanced path is impossible. Generic full-life policies attained no Tier15+ annual appointment in these cohorts. Differences in survival length, employment opportunities and policy choices influence wealth; the figures are not a controlled isolating test of wage multipliers alone. They also do not prove human enjoyment or that each catalog job was played.

## 2. Confirmed issues, prioritized for 10.12 and next feasible green releases

| Priority | Reproduced finding | Required fix |
|---|---|---|
| P0 Economy | On a real Hard simulated Dawn of Jedi age45 character, ten actual companion recruit/bond/stage/dismiss cycles in the same year took credits 237,276→432,276; AP stayed 6. | Durable source-bound authored quest receipt: dismissal/recruitment cannot reset an already-paid stage; preserve genuine history, no unearned recurring reward or inherited claim. |
| P0 Economy | Actual low-income apartment renter settled to −239 credits. A stated zero-stake/zero-payout free gamble and seven independent available zero-effect authored choices each reset negative credits to zero. | Preserve signed credits in the owning gambit/expansion settlements; exact no-cost/no-payout receipt leaves cash unchanged. Audit similar clamps selectively, not indiscriminately. |
| P0 Economy | Actual 25-year civilian worker age53 repeatedly retired and returned to work in the same year, collecting 675 credits each cycle; five awards totalled 3,375 without new service or AP. | One-time actual service-period retirement award, persisted across rehire/reload. Allow legitimate pension recalculation, retirement and return, not free repeat bonuses. |
| P0 Economy | Actual pooled spouse earned 4,985; household received the full 4,985 while independent spouse savings also rose 897. | Reconcile actual gross, household contribution, personal unpooled income and savings; no duplicate gross, phantom payer or retroactive confiscation. Preserve genuine historical savings and household plans. |
| P0 Authority (import boundary) | Controlled qualified T14 with no performed work was blocked; after importing arbitrary strings as supposedly completed field evidence, actual T15 promotion and 290,000 signing bonus succeeded. | Canonical allowed operation/receipt/outcome evidence tied to actual appointment, owner, year and source; reject unsupported proof values, preserve real existing receipts. This is offline save manipulation, not a claim that unmodified gameplay produces this exploit. |
| P1 Mobility | In all 15 targeted era repeat-voyage cases, cancelling the second and boarding the third actual paid trip to the same destination reused the same-year ticket; the stale second encounter option could act on the third. Each fare was paid. | Persist monotonic actual boarding attempt identity; exact quote and pending encounter use the consumed ordinal; cancellation cannot rewind it. Rebind fork and safe recovery for old unverifiable transit. |
| P1 Replay | Same seed with opposite ambient RNG changed Smart Years cash, health and event outcomes; same actual companion meeting produced a different relationship. A loan of 5,000 could make a 750-credit recovery goal appear complete without improving net wealth. Heir continuation could inherit an impossible founder-anchored goal. | Canonical deterministic manual/Auto/action replay, goal completion based on source-bound factual outcomes and actual liabilities, separate founder reflection/heir free-play, versioned seeds and isolated rewards. |
| P1 Replay/UI | Re-selecting an already selected replay card disabled Launch at three tested widths until changing another input; canceling slot selection loses the draft. Exile's actual paid pre-play voyage did not consume its annual free-trip allowance. | Same-card selection and cancellation preserve draft, validate seeds, canonical actual setup payment/entitlement clearly shown, same-seed command and slot tests. |
| P1 Difficulty | First Survival cohort had 15 under-18 deaths, 11 before adulthood without intended-path entry. Actual infant/youth occupational and safe-shelter event fatal branches are reproducible even with living guardians. | **User-approved setting:** difficulty-default/reduced/off childhood mortality and meaningful guardian rescue decisions with verified cost, care, risk and consequences. Off prevents childhood death while preserving injuries and actual expenses; enabled modes remain challenging. No fake parent or emergency funds. |
| P1 Financial recovery | Actual Survival income-poor paths sometimes spiral to very large negative balances with 15% compounded overdraft. Repeated seed risk corroborated, but exact numbers differ due ambient action RNG and the bot's fallback job choices. | Evaluate transparent lawful restructuring, repayment and credible income/downsizing routes. Do not simply erase signed debt, assume all player recovery impossible or claim precise causality from automated policies. |
| P0/P1 Sovereign pilot | Controlled imported T20 can acquire unearned authority; generic decrees pay personal cash/ongoing private benefits, accept foreign sites or defunct polities, and existing ascension/heir paths can grant unearned rank. A neutral sovereign option may erase signed debt. | **Before optional 10.12 ruler starts:** validated scenario appointment; two real offices and three user-selected scenarios (established/fragile/crisis), finite separate public treasury, actual legal counterparties and jurisdictions, no organic/history/achievement fabrication, lawful personal pay and explicitly consequential corruption according to polity/difficulty, no unlimited private public funds, lawful exit and no automatic office inheritance. |

## 3. Proven improvements to implement without changing gameplay

| Candidate (not installed in the tested production release) | Measured paired workload | Recommendation |
|---|---|---|
| Narrow market-border read | 175 alternating pairs, 49,840 quote rows and 35 route arrays exact equal. Market batch 24.19→13.46 ms median; arbitrage route scan 26.38→17.97 ms. 29 actual mature annual states byte-equal; 39 related tests passed. | Reuse actual controller resolution without unrelated career/inspection calculations. No cross-life state cache. |
| Large property portfolio quote reuse | 417 exact timed quotes plus invalid/duplicate/pending/stale equality; true paid portfolios. 24-deed quote sweep 3.949→2.785ms; 80-deed32.340→26.034ms; ordinary0/3 sub-ms/no material bottleneck. | Same-call validated deed reuse; never bypass fresh settlement/quote validation. |
| Pure static authored job lookup | Exact 12,652 authored graphs including duplicate fixture; 29 actual mature annual state comparisons byte-equal. 50 authority reads median2.072→0.563ms; 37 related tests, cycle-free architecture and TypeScript. Whole-year timing did **not** reliably improve. | Optional narrow read optimization; no state cache. Reject the slower per-call index and cyclic import alternative. |

Warm cloud baseline p50/p95: actual annual age-up13.66/59.03ms, forecast1.06/4.50ms, mature migration11.52/32.15ms, map4.81/16.96ms and arbitrage26.87/100.04ms. A separate 480-pair portability workload preserved all semantic annual transitions and idempotent migrations; no physical-device benchmark. Production browser single-sample timing shows quiet years already one tap, an actionable adopter reaches the actual decision in two taps and completes it in three; fix misleading replay UI rather than add extra clicks. Benchmarks are shared-cloud bot measurements, not guarantees of Android p95 or comparative human enjoyment.

## 4. What is already fixed in 10.11

The current tested release fixes actual foreign-world election/appointment eligibility, fake deed/upkeep values and phantom rent, stale relocation prices/members, old journey recovery, signed travel balances, and actual offworld contact continuity. A physical cargo trade while an encounter/arrival is unresolved and annual progression through unresolved mobility were independently reproduced and fixed before the exact 10.11 release gate. No prior report should characterize those particular fixed defects as still active.

## 5. Next massive audit requested

**Phase 1:** exactly 15,000 new complete lives, 1,000 per era, 250 per selectable difficulty in each era, balanced six career policies, fresh seeds, exact runtime pin, resumable per-life journal and explicit partial/failure/unavailable denominator. No double-counting previous 720 lives or targeted controlled windows. This phase is running, not complete.

**Phase 2:** after the full-life phase, each eligible individual era-specific job through actual advancement, closure, retirement, death or documented terminal career state. Current exact inventory: 12,652 unique era/job rows, 4,088 titles, 1,079 rank-one jobs, 11,683 linked next roles and 969 terminal rows. Record actual lawful entry or clearly labeled qualified controlled high-rank start, restricted/unsupported/unavailable cases, signed receipts, role evidence, and actual termination. Do not claim 12,652 organic birth careers or 1,000 per individual job. No Phase2 completion claimed.

Raw synthetic reproducibility evidence in [audit-evidence](audit-evidence/), and executable audit scripts in the repository. For the companion exploit, unzip the captured actual audit snapshot to a local path and pass it to `scripts/audit-companion-reset-next.mjs` against the pinned pre-fix runtime. No real player save or private data is included. Reported defects and proposed fixes are not shipped until their own exact tests, Android build and OTA checks pass.
