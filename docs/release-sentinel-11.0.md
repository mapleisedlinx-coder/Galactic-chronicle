# Current-source release sentinel (11.0 line)

This is a **new repeatable regression command** for the current game, not another official audit. The historic 15,000-founder and 12,652-era-job audits remain frozen; their original process grouping, policy, raw receipts, and counts are not altered.

## Running at a release milestone

From a clean Git checkout of the exact release candidate with its frozen dependencies installed, run:

```sh
npm run audit:release -- --smoke
npm run audit:release -- --difficulty=standard --out=/tmp/release-report.json --journal=/tmp/release-lives.jsonl
```

Smoke uses the first six cases (one origin era × six paths). The default uses one ordered process with 90 cases: 15 origin eras × six intended career paths, Standard unless explicitly changed. Use a separate invocation and fresh output filenames for each of Casual, Hard or Survival when required. Never append to an old report or regroup the ordered cohort to compare it with a prior result. Actual entry and completion denominators are separate. Each case uses real engine create/age-up/hire/choice/operation/promotion methods.

The wrapper records exact Git commit/tree, harness and lockfile SHA-256 digests, Node/V8 versions, focused test files/count, actual completed lives and intended entries, actual annual receipts, negative opening years, regional ledger coverage, career-ceiling routine attempts/accepted/passed, and elapsed wall time. Optional raw terminal JSONL retains the existing narrative observer. The wrapper fails before reporting success if source changed, focused tests failed/skipped, a case did not terminate, any actual advanced year fails cent-exact receipt reconciliation and owner/year/source checks, the terminal identity roundtrip fails, or a journal is incomplete.

### Ordinary career ceiling

A career can be legitimate without a higher adjacent authored job in the current era. The opt-in release sentinel now uses a genuine routine job operation returned by the existing engine when the active character has a catalogue ceiling and sufficient AP; it never assigns a synthetic job, AP, merit or promotion. Record distinct owner/era/year/role ceiling observations (at most once even after an interrupted choice), legally offered routine operation observations, no-routine/AP-unavailable years, actual attempted, accepted and passed. This is a bounded observation, not a claim that every career without a higher adjacent route is intrinsically impossible or that all cap-limited careers are unreachable. Do not compare its outcome counts as though the unchanged historical audit policy performed these duties.

## Release cadence

- Existing exact lint/architecture/types/smoke, browser and Android/OTA CI gates remain unchanged and required; this wrapper does not replace or disable any check. The focused tests overlap existing hard gates intentionally, so adding the full sentinel to every PR would waste runtime.
- Run smoke during review of sensitive changes; run the 90-case sentinel on the merged exact candidate for release/milestones affecting life simulation. Use targeted cohorts for debt recovery, guardian modes, nonhuman, dynasties, restored saves and rare legal appointments as their owning modules change; do not assert that 90 human founders cover all systems.
- Compare same versioned policy, difficulty and ordered cases. Report actual coverage and differences with source proof. Reproduce unexpected outputs, retain the original evidence and fix confirmed actual defects before publishing.
- Physical Android release checks and human experience (time to decision, understandable choices, taps, player satisfaction) remain separate. There is no claim that a bot result establishes fun or competitor superiority.

## Initial measured smoke

The six-case smoke executed against exact 11.0 merged runtime `13bd4e8d6a048617c8ba0eb08c41cd039744e61a` using this opt-in policy, both before and after the conservative once-per-role/year observation deduplication guard, with identical measured outcomes: **6/6 real terminal lives, all six intended entries, 421/421 signed annual receipts and 2,439 source-attributed receipt lines, 16/16 real ceiling routine operations accepted and passed, and 6/6 terminal save identity checks**. All 421 regional ledger years remained within record/effect bounds. This was a read-only environment invocation of the exact new harness source through Node, relocating only relative import paths for the inline invocation; it was not a full wrapper invocation or a 90-case run. Re-run the command in a clean writable checkout before claiming integrated-version verification.

The focused command on the same runtime also passed **48/48 tests** across the ten listed engine files (zero failures, cancellations or skips), including the receipt fixture's 300 one-year profiles across all 15 eras, actual legal transition/organic-review/sovereign guards, aptitude ceilings, family recommendations, guardian flows and durable save integrity. Its observed wall time was 156.7 seconds on the concurrent read-only cloud host with TSX cache disabled; this is a host-specific observation, not a normal-host latency claim. Both new scripts passed Node syntax validation. The full wrapper and 90-case run remain release-milestone checks in a clean writable checkout.

The 11.0.1 follow-through includes additional severe signed-economy, supported legacy guardian/transition overlap and genuine career-ceiling focused regressions in the wrapper; the original 48-test and six-case smoke evidence above remains historical, not the exact 11.0.1 result.
