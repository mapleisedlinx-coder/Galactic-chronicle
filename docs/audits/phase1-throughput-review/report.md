# Exact founder audit throughput and batch-context constraint

Audit-only, read-only review of pinned Galactic Chronicle 10.11 founder harness. Runtime fee8dcc98221849ce7cb6f085c46d373c5c57c96 / tree 488749ad8e4fa1549edbab8a07c9a216be18bce5; frozen source prefix 3,384 at 670610f (2,712 earlier 7963b69). No additional official founder cases, no gameplay changes or worker/coordinator modifications. No currently running process was restarted or stopped.

## Measurements

- **Workers:** 60 exact closed resource-instrumented batches of 24 cases (1,440 unique founders, 94,335 years), from original logs linked to byte-identical frozen terminal journals. Median worker CPU 70.94 sec, mean CPU per founder 3.059 sec, CPU per annual year 0.04670 sec. Approximate median elapsed 63.08 sec (log mtime minus input creation mtime; not explicit process wall timer). Median peak RSS 367 MiB, max 406 MiB. CPU/wall ratio median 1.128 reflects Node helper threads; not evidence of one whole independent CPU per worker. [Per-batch exact resource evidence](worker-resources.json).
- **Coordinator:** extracted unmodified scan and summary functions directly from the exact harness script, executed read-only --status without importing the game or writing checkpoint. Six scans per frozen prefix, every calculated summary deep-equal to stored checkpoint. Warm median 33.64ms at 2,712; 42.17ms at 3,384 (all six 38.79–55.66ms). One cold-ish 2,712 scan 244.72ms. This overhead is below 0.1% of median worker elapsed time at current prefix. Frequent rescans and double sorts in median computation are not bottlenecks; keep durable/recovery validation.
- **Terminal serialization:** exact harness does JSON.stringify(s) for byte length, and again for actual terminal JSON migrate. Twelve previously generated real older snapshots, 6.23 MB serialized, repeated serialize/parse values identical; four alternating timings median 205.72ms for duplicate stringify vs 161.59ms for reuse (one large contention outlier for reuse). Estimated difference ~3.68ms per life, ~0.12% of measured mean CPU per life. Not material, not a whole-life measurement. Preserve the actual terminal migration gate; official mode does not write large annual JSON or snapshots unless optional diagnostic flags are explicitly enabled.
- **Worker startup:** one isolated zero-case invocation (see command below) did full static loader/catalog setup, **0** terminal cases, **0** years, resource CPU10.718s, shell elapsed23.564s during contention, peak259 MiB. Startup is a larger overhead than checkpoint or serialization, ~15% of the median 24-case batch CPU in this comparison. It is a single observation and includes module import/cache/catalog initialization, not a measured speedup from lazy catalog construction or larger batches. At most amortizing half of that startup cost by doubling batch size could theoretically save ~7–8% CPU; an actual controlled speedup is unverified and **official regrouping is unsafe** (below).

~~~sh
node --import tsx scripts/check-lifetimes.mjs 0 0 --definitive --work-policy=adaptive --difficulty=standard --seed-ambient --audit-resource
~~~

At observation time shared host had 9 logical CPUs, load1 rising from ~7.9 to 11.39, memory ~10.2GB total and ~5.36GB available at latter snapshot. Actual host-wide process list is not visible in the sandbox, so do not infer that current local shell is the only workload. Conservative optional CPU/RAM guard retirement of extra workers was appropriate. Do not relax reserve or force more workers, and do not cancel active work to restart with a larger batch. When existing planned work completes, re-evaluate measured host headroom through existing guard; no scheduling policy changes are needed.

## Material precision constraint: process-local history affects gameplay

Actual case 12455 (New Sith Wars / Survival / business, seed94455, ambient197012455, ordinary birth, same owner char_1712455000000_1558) is not independently reproducible from just its seed when regrouped. Exact original batch: new_sith_wars-survival-12450-2026-12-31T23-21-34-446Z-23.jsonl, SHA-256 9e5a7bc36a3b0d0a0507ec33d005b48ec06203b9cee6c4e81e8ad65e78dfc387. Original ordered 24 cases:

~~~
12450,12451,12452,12453,12454,12455,
12540,12541,12542,12543,12544,12545,
12630,12631,12632,12633,12634,12635,
12720,12721,12722,12723,12724,12725
~~~

The finance diagnostic replay of exact first six cases reproduced their six complete terminal rows field-for-field. A separate single-alone replay with exact same target seed differed materially. Read-only comparison of existing diagnostic yearly/action traces (no new simulation):
- Age1/year -999 already shows only differing generated Chronicle sequence suffixes for Era Survivor and Ruusan Reformer, solo 4/5 vs batch 2217/2218.
- Matching actual cash actions through age18. At age19/-981 the grouped run answered actual authored qbn_memory_triumph_encore ("The Legend of 985 BBY Still Travels", buy a round/inspire crowd, cost600), absent from the solo trace. Opening at age20 -980 grouped 4,404 vs solo 5,004; closing 3,752 vs 4,352. Both annual deltas reconcile. At age26/-974, actual scheduled decision-ripple receipts also diverge (-120 solo vs +530 grouped).
- Terminal exact-context age69 / signed credits -1,881,705, solo age33 / -1,710; 69 vs 33 annual receipts. Not merely a byte-size or cosmetic ID discrepancy. [Exact contextual comparison](case12455-context.json), with existing diagnostic trace parser [case12455-context.py](case12455-context.py).

**Proven source of possible process-context dependence, not an isolated causal proof for this one event:** src/engine/chronicleIds.ts maintains a module-global monotonic sequence across ordinary lives, and src/engine/narrative/chronology.ts uses entry IDs to seed prose. More importantly, src/engine/storyEngine.ts:107 maintains module-global memoryHallOfLegendsFallback (Node, where window/localStorage is absent). Ordinary deaths call recordCharacterToHallOfLegends from actual annual settlement and event-death code. That writes the fallback; tryGenerateEmergentStorylet reads the fallback for ordinary non-replay lives and filters the existing requiresLegend authored cameos (storyEngine.ts:527–562). A different number of earlier dead founders changes eligible personal storylet pool and subsequent RNG choice distribution. The pinned harness resets explicit per-founder RNG, ambient Math.random and logical Date.now, but does not reset Hall or Chronicle sequence per founder. That is a concrete intended cross-run memory mechanic exposed in the harness's process-local environment; exact causality for case12455 would require controlled isolation of each process-global input, not performed. No claim of a single cause.

### Recovery and future throughput

- Keep the official exact existing runtime, actual 24-case batch plan and current coordinator. Existing completed cases are valid actual seeded lives conditioned on their ordered batch and in-process Hall history. Exact ordered-prefix reproduction is demonstrated for this diagnostic case, not a guarantee for all independent seeded replays. Never retroactively rewrite completed rows or count a diagnostic repeat as a new official founder.
- Preserve each original .indices.json, terminal journal, exact source pin and complete aggregate log. Reproduce a particular case on an isolated clone with original **ordered prefix** through that case and identical difficulty, adaptive work policy, definitive, ambient seed and logical clock behavior. Single-case or reordered retry is not equivalent. A larger batch or worker pool is not an accuracy-neutral speedup if it changes the partition/order of cases.
- Coordinator's current interrupted-journal policy accepts only newline-terminated valid rows and skips duplicate completed cases, which is good durability. However, retrying an incomplete batch by independently requeuing only its missing suffix could change process-global Hall/ID context. This is a **recovery constraint**, not evidence of a present failed official batch. If an interruption ever occurs, retain the original durable records; block automatic partial retry until reviewed exact original ordered prefix replay in scratch validates the already committed rows field-for-field, then accept only the reviewed missing suffix and matching complete trace without duplicate official counts. Cold rebuild/summary must remain full validation. Existing official checkpoint has no blocked or invalid rows; do not alter it to test recovery.
- A future new independent audit could explicitly define the ordered batch groups in its manifest alongside seeds; alternatively intentionally isolate or reset Hall and semantic ID state between founders, but that would define a different simulation protocol and potentially remove real cross-life cameos. Validate both intended mechanics and exact same-seed semantics on separately versioned tests before a new independent campaign; never mix into the current series.

**Conclusion:** no worthwhile proven coordinator/serialization optimization; no production change. Biggest controllable speed opportunity is sufficient headroom for existing bounded worker fan-out, rather than removing assertions or switching to unvalidated batching. Existing measured resource logs support planning but do not justify claiming a new faster official result.


### Read-only supporting files

The resource parser and throughput probes were run from the working directory containing the two named frozen snapshot checkouts and original audit-run checkout. The older serialization and case-trace probes use previously generated local QA artifacts; raw user saves are not included. These supporting files are audit documentation, not application code or new official simulation outputs.

- [Exact scan/summary probe](coordinator-overhead.mjs) and [captured timings](coordinator-overhead.jsonl), invoked with --status.
- [Terminal serialization probe](terminal-serialization.mjs) and [captured timings](terminal-serialization.jsonl).
- [Closed-batch resource reader](worker-resource-review.py) and [measured results](worker-resources.json).
- [Zero-case startup resource observation](zero-founder-startup.jsonl) and [shell timings](zero-founder-startup-time.txt).
- [Case-context comparison](case12455-context.py) and [captured comparison](case12455-context.json).

Resource wall timing based on runner file mtimes may change if artifacts are recopied; the recorded CPU/RSS values derive from exact original worker resource logs. No timing claim is guaranteed under a different host load.
