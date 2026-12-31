# Property quote performance (10.11 pre-10.12 engineering note)

This is a local engineering benchmark, **not an Android device claim, full-life simulation or CI timing gate**. A paid-property stress fixture is deliberately endowed with 20 million credits to build large estates. Every property and furnishing uses the actual engine's purchase action; the fixture does not imply that an ordinary player reaches this wealth.

## Reproduce

From an installed repository checkout:

```sh
node --import tsx scripts/check-property-quote-performance.mjs /tmp/property-quote-performance.json
# Short semantic/correctness smoke, not stable timing evidence:
PROPERTY_BENCH_QUICK=1 node --import tsx scripts/check-property-quote-performance.mjs /tmp/property-quote-quick.json
# Optional CPU trace (Node sampling includes startup; attribute only workload frames):
node --cpu-prof --cpu-prof-dir=/tmp --import tsx scripts/check-property-quote-performance.mjs /tmp/property-quote-profile.json
```

The script records commit, platform, CPU count, Node version, fixture size, raw samples, paired ratio and IQR, output SHA and exact structural equality. It creates 0/3/24/80 real paid deeds and includes historical family/fleet save migrations. It measures canonical next-year household forecast, property validation, full JSON parse + migration and each actual property market/portfolio tab's quote workload. It alternates A/B order within the same process, 15 pairs per tab, after warmups. All input states must retain identical digests; all compared outputs must be deeply equal. No network or save writes. In 10.12 the production same-call validated-list reuse is compared against the historical repeated-validation reference, both calling the same actual dry-run operations.

## Observed predecessor baseline

Exact source `dcaa92f7e82a41ce34cf5d95c3197e75ae1ece2f`; cloud CPU, Node v24.24.0. First cross-process CPU-profile run used both tabs' entire quote sweep (16 listings and three actions per deed), not actual browser DOM/render time:

| Actual paid deeds | Save JSON | Annual quote median | JSON parse+migrate median | Full quote sweep median |
|---:|---:|---:|---:|---:|
| 0 | 17.4 KB | 0.660 ms | 1.290 ms | 0.482 ms |
| 3 | 20.0 KB | 0.339 ms | 0.382 ms | 0.519 ms |
| 24 | 34.3 KB | 0.201 ms | 0.393 ms | 7.492 ms |
| 80 | 72.4 KB | 0.334 ms | 0.806 ms | 117.401 ms |

Historical family/fleet fixtures were 21.6/26.9 KB, parse+migrate 0.369/0.461 ms. CPU samples attributed to the full quote sweep showed property-integrity validation 42.2% inclusive, repeated usable-property collection 38.9%, restore 23.8%, real transaction dry-run 40.5%. These are overlapping call stacks, **not additive**. In migration, property validation was under 1% of sampled work; in annual quote it was about 13%, but the absolute workload was under a millisecond in the first run. No material age-up or migration bottleneck established here.

A same-process follow-up compared the current quote against one experimental change: compute usable properties once in each quote, reuse that list for selected property and quote signature, remove the redundant sanitized fallback when no deed matches (after the no-fabricated-lease repair). It retained the exact existing action dry-run and validates anew at execution. All 385 actual quote comparisons across seven tab/estate pairs were deeply equal. Cross-process A/B/A also gave identical output digests for all 24 fixture/workload combinations, with substantial wall-time variation.

| Estate / tab | Exact quotes | Baseline median | Experimental median | Paired median ratio (IQR) |
|---|---:|---:|---:|---:|
| 24 / market | 16 | 1.223 ms | 0.750 ms | 0.591 (0.547–0.640) |
| 24 / portfolio | 72 | 3.419 ms | 2.509 ms | 0.818 (0.708–0.976) |
| 80 / market | 16 | 3.535 ms | 2.037 ms | 0.591 (0.360–0.780) |
| 80 / portfolio | 240 | 31.866 ms | 24.422 ms | 0.741 (0.656–0.788) |

The ordinary 0–3 deed workload was sub-millisecond/noisy. The quick and full reproducible script on `dd1a762` passed all 417 quote comparisons including the two historical market sweeps, plus malformed/duplicate/pending and stale-execution equivalence. Full repeat for the 24-deed portfolio was 3.949 → 2.785 ms (paired median ratio 0.721), and for the 80-deed portfolio 32.340 → 26.034 ms (ratio 0.784). Timing ratios vary with concurrent cloud workloads and warmup; do not present the preceding numbers as a fixed game-speed increase.

## 10.12 implementation

After verified 10.11 publication, implemented the small same-call validated-list reuse in `quotePropertyAction`. No global or cross-state cache: affordability, condition, deed ownership, route, year, property identity and signature must be checked on the actual fresh state; execution still calls the original owning action. Keep malformed/dead/duplicate deeds, stale quotes, property sale and annual receipts tested. The actual dry-run remains the largest remaining property-render path; do **not** replace it with an unverified parallel eligibility ruleset.

Prioritize the separate full-life profiling effort for age-up, catalog loading, world simulation and save settlement. This document demonstrates a conditional late-estate UI computational win, not a reason to delete tests or weaken financial validation.
