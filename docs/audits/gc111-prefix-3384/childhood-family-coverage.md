# 3,384 closed founder cases: childhood and lineage evidence

Read-only audit of the frozen 10.11 ordinary-birth, definitive/adaptive founder sample. No new simulations or official journal rows. Runtime pin `fee8dcc98221849ce7cb6f085c46d373c5c57c96`, tree `488749ad8e4fa1549edbab8a07c9a216be18bce5`; manifest SHA-256 `4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774`, checkpoint SHA-256 `67869c2cb379a1eb2c2ef146598e0874ab5b27d9745b9d492b7045c228896270`, sorted journal-set SHA-256 `277b9a1902f09e4b65546135c68f74249279bb62570584e273fca2066f361e4b`.

The existing `../gc111-prefix-2712/audit-childhood.py` validates the complete closed snapshot against its manifest and coordinator checkpoint. It returned 3,384 distinct founder cases, 222,821/222,821 annual financial receipts, no missing/anomalous records, all terminal ages equal annual years elapsed (ages 1–92). All 60 era × difficulty groups present (48–84 completed founders each); 11,616 planned founders remain. The new comparison script verifies all 2,712 previous records were identical as parsed JSON and isolates 672 genuinely new cases (43,883 annual years/receipts).

| Difficulty | Founders complete | Minor deaths (<18) | Observed rate | New minors / new founders |
|---|---:|---:|---:|---:|
| Casual | 852 | 2 | 0.235% | 2/192 |
| Standard | 876 | 6 | 0.685% | 3/168 |
| Hard | 840 | 6 | 0.714% | 0/144 |
| Survival | 816 | 82 | 10.049% | 11/168 |
| Total | 3,384 | 96 | 2.837% | 16/672 |

Age bands among terminal minors: 0–3:17; 4–5:11; 6–11:21; 12–15:17; 16–17:30. All 66 minors without observed/targeted employment were Survival; the other 30 did enter actual jobs (12 first worked at age4, 18 at age16). No conclusion that a job or absence of a job caused mortality. Five new non-Survival minor cases were age17, Mandalorian Wars → Jedi Civil War in −3959 (cases 1635, 1724, 5232, 5324, 5412). The matching historical transition cluster grew from 12 to 17; their cause is not recorded, so only previously independently reproduced case 8833 has verified Star Forge terminal attribution. Eleven new Survival deaths occurred before 14, including ages1 and2. This is compatible with previously identified childhood risks; **no new repeatable defect established** by the journals.

## What the audit cannot certify

Every founder is human by actual harness construction; species is not a journal field. All are same-owner terminal founders, not an explicit cohort of descendants: runner default generationLimit=1, no deliberate adoption path (reserved for multi-generation run), no continued heir annual simulation. Conditional legitimate end-of-life handoff assertions can execute if a living child exists, but no per-case count is recorded. No journal field contains birth structure, living guardian identity, caregiver location/savings, child/descendant count, custody, actual rescue/guardian receipt, inheritance, cause of death, heir or handoff coverage. An annual receipt on each year proves accounting/annual instrumentation, not family participation, care costs, choices, or succession rates. These are arbitrary completed groups rather than complete balanced prevalence estimates; no comparisons across builds or claims of present-day mortality.

## Separate candidate evidence (not additional audit cases)

Candidate reviewed at `8c072fbe6a7813a67558fe519c744efa626b2d9d`, tree `e3b1b1a9054a9fa3b56eedc32a496ce0509e4e0f`. Existing 10.12 guardian coverage includes all four difficulties × three mortality policies, actual newborn family structures and actual billing/no clinic, lawful youth occupation and authored event, age16 historical transition and age17 exposure, pending/reload/fork, no adult-death change. The earlier non-counting exact case8833 diagnostic demonstrated the actual age17 fatal historical route on the pinned 10.11 runtime and the same current source under all three child settings: source-bound pending rescue, safe stabilization and Off waiting survival, with no extra year/AP/charge; see previous audit. Candidate tests separately cover actual complete multi-generation decisions, reload and succession (the prior verified generation harness sampled four seeds, eight real lives, 352 years), source-bound guardian callback and migration, and real lawful signed-estate browser handoff/reload. The latter test does not prove every organic family/recovery path.

Recommended next coverage after official audit completes: explicitly separate multi-generation and family-care cohorts, stratify actual birth structure / species / difficulty / protection setting, record known caregiver/household funds and actual payer/source, terminal cause, care decision/receipt and valid succession count only from actual actions. Keep founder and descendant denominators separate and preserve existing immutable official sample. No evidence here warrants new production logic before current release gate.

## Reproduction

Run the existing validator on the 3,384 closed snapshot, then the companion comparison on the two immutable snapshot folders:

```sh
python ../gc111-prefix-2712/audit-childhood.py CLOSED_3384/audit/bulk-111
python compare-founder-prefixes.py CLOSED_2712/audit/bulk-111 CLOSED_3384/audit/bulk-111
```

The companion exact case/delta result is retained in `unchanged-prefix-result.json.txt`.
