# CI performance and release safety

## Why this changes the pipeline

A successful 10.1 GitHub Actions run spent about 12 minutes on the original serial job:
- dependency install: 18 seconds;
- release smoke: 83 seconds;
- childhood/lineage audits: 9 seconds;
- web build: 4 seconds;
- browser gates: 7 minutes 48 seconds (including 191 seconds for reimagined, 48 seconds for catalog artwork);
- debug APK compilation: 114 seconds.

These are observed timings for a particular successful run, not a promise for subsequent runs.

## Parallel design

The workflow prepares the exact web build and resolved npm lock once. A SHA-256-verified artifact is passed by immutable artifact ID to the smoke job, three independent browser shards, and Android packaging. Every browser suite is enumerated by one validated manifest; all 28 are executed exactly once. The original build-apk aggregate job passes only if prepare, smoke, browser and Android succeed. Only the exact current main/master ref can publish the checked OTA files. APK web payload files are compared byte-for-byte with the OTA bundle, and the publisher checks the package digests, version, run and source commit. GitHub Pages continues to require the successful exact-main Android workflow.

Projected GitHub wall time is approximately 4.5–6 minutes, depending on runner availability and artifact transfer. This estimate must be checked against the first actual complete parallel PR workflow. The job matrix may use more runner-minutes even when it reduces wall time.

## Browser runner

The shard manifest is the authoritative partition. CI matrix jobs use one worker per runner to avoid CPU oversubscription. The standalone runner supports two concurrent independent browsers on CI and one locally by default, with a unique Vite port per suite. It attempts all selected suites even if a test fails, preserves the narrow screenshot-only retry, and fails if any suite fails or lacks a result. Screenshots and logs are isolated by suite and attempt.

The actual local subset of check-job-merit and check-catalog-recovery passed with unchanged assertions: 66.627 seconds serial, 47.686 seconds with two concurrent workers (28.4% faster). This is a representative subset, not a full workflow timing.

For reimagined only, non-asserted success screenshot captures are opt-in; all original screen/interaction assertions and failure screenshot remain. Set GC_BROWSER_SCREENSHOTS=full when collecting the full visual evidence. Catalog artwork still checks every visible item and ship at both phone and desktop widths; intrinsic decoding of the same 114 declared source URLs is performed once, as it is independent of viewport.

## What the test audit found

Every one of the 28 browser suites has distinct behavioral or visual-integrity assertions. Do not delete entire suites or skip current-save migration, recovery, age/authority gates, AP and credit settlement, actual hired career and progression, inheritance/fork, inventory ownership, artwork decode, or navigation checks just to shorten CI.

Three engine suites independently traversed all 12,652 jobs to check duty-minigame count by rank band. The shared test-only catalog audit now performs one traversal and retains the union of mechanic, scenario, eligibility, rank, faction, and operation constraints: 12,652 jobs, 62,670 duty games and 37,956 field operations. Focused regression passed 8/8; measured assertion work 8.927 seconds before versus 7.657 after (14.2% less work, not a full CI timing). Long deterministic hiring and succession tests remain unchanged; they must not be replaced by static catalog checks.

The original 12-combination generation command selects consecutive seed cells and only samples two starting eras. Dispersing fixed seeds and running the full 90 combinations separately can improve the coverage/time tradeoff; measure it and preserve the current succession failure-path assertions before changing release gates. No reduction in required browser tests is proposed here.
