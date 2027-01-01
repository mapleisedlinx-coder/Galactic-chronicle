# 10.11 official bulk narrative audit — 3,384 closed prefix (+672)

**Partial official audit, not a release result or additional founder count.** Snapshot `670610f52f53586d882c5514c59d6fd5b77bb8ed`, tree `42ab34e3a8a11b2605759035d8f7aee9e8255b1a`. The exact tested runtime remains `fee8dcc98221849ce7cb6f085c46d373c5c57c96`, tree `488749ad8e4fa1549edbab8a07c9a216be18bce5`, manifest SHA `4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774`. Closed 3,384/15,000 actual founder lives and 222,821 annual years/receipts, no recorded anomalies or invalid terminal rows; rest remains pending. The prior 2,712-prefix report was based on durable snapshot `7963b69`.

## Validation and comparison

Reused the original read-only narrative parser committed in audit evidence `b4939ca` ([prior report](../gc111-prefix-2712/narrative-report.md)). All 162 frozen batch journals now match the original runner journals byte-for-byte and have final aggregate harness logs. The 134 old batch evidence records, including raw journal/log SHA-256 and exact case IDs, remained identical. The 28 new disjoint batches each contain 24 terminal cases: **672 additional official cases already counted in the new checkpoint**, 43,883 annual years. No new simulations were performed for this supplement. [Full current aggregate evidence](closed-narrative-results-3384.json) and [exact difference](narrative-delta-3384.json) preserve all counters, starting-era/mode splits and matched added batch hashes. Reproduce with the original aggregate parser and then [compare_prefixes.py](compare_prefixes.py).

| Actual logged measure | At 2,712 | Added 672 | At 3,384 |
|---|---:|---:|---:|
| Director chapter responses | 76,297 | 18,658 | 94,955 |
| Historical-source Director responses | 14,644 | 3,570 | 18,214 |
| Director child responses (under 18) | 20,324 | 5,084 | 25,408 |
| Old closure counter (not necessarily successful) | 22,559 | 5,514 | 28,073 |
| Declined | 24,981 | 6,025 | 31,006 |
| Independent | 24,773 | 6,146 | 30,919 |
| Supported | 23,170 | 5,716 | 28,886 |
| Strained | 2,648 | 612 | 3,260 |
| Recovered | 725 | 159 | 884 |
| People actual replies | 244,157 | 60,335 | 304,492 |
| Personal mail replies | 39,256 | 9,668 | 48,924 |
| Actual contact invitation replies | 93,607 | 23,002 | 116,609 |
| Ordinary turning-point story replies | 20,715 | 5,199 | 25,914 |
| Major pending dramatic decisions resolved | 80 | 18 | 98 |
| Successful pending event choices below age 14 | 25,893 | 6,419 | 32,312 |

## No substantive new narrative-density or coverage signal

**The new batches are consistent with the earlier prefix.** Director responses per 100 age≥6 exposure-years proxy changed from 46.88 to 46.87 cumulative (46.80 in the added group). Adult density 42.81 → 42.76 (42.53 added); child density 63.52 → 63.61 (63.97 added). This is a coarse age-year proxy, not actual legal opportunities; mandatory decisions, detention, source presence and selection are not logged. The overall decline share remained near one-third (32.74% → 32.65%, new group 32.29%). Top-five authored ID share stayed near 29.5% (29.56% → 29.53%), and top ten 49.01% → 49.10%. Common eligibility and actual three-chapter returns cause concentration; this is not a measured near-repeat rate or preference.

| Difficulty | Added cases | Added annual years | Added Director responses | Prior adult density | Added adult density | Current adult density |
|---|---:|---:|---:|---:|---:|---:|
| Casual | 192 | 14,066 | 5,788 | 42.63 | 40.50 | 42.14 |
| Standard | 168 | 11,533 | 4,940 | 42.14 | 43.15 | 42.33 |
| Hard | 144 | 9,255 | 3,904 | 41.29 | 42.04 | 41.41 |
| Survival | 168 | 9,029 | 4,026 | 46.67 | 45.69 | 46.46 |

| Starting era | Added cases | Added replies | Prior adult density | Added adult density | Current adult density |
|---|---:|---:|---:|---:|---:|
| Age Of Rebellion | 48 | 1,386 | 43.60 | 41.08 | 42.99 |
| Clone Wars | 48 | 1,163 | 48.10 | 47.89 | 48.06 |
| Dawn Of Jedi | 24 | 549 | 44.23 | 45.90 | 44.35 |
| Great Hyperspace War | 24 | 727 | 39.94 | 40.07 | 39.95 |
| High Republic | 48 | 1,340 | 38.22 | 38.63 | 38.32 |
| Jedi Civil War | 48 | 1,424 | 42.30 | 40.80 | 41.98 |
| Late Republic | 48 | 1,356 | 49.34 | 49.20 | 49.31 |
| Legacy Era | 48 | 1,543 | 39.91 | 41.76 | 40.38 |
| Mandalorian Wars | 48 | 1,389 | 44.56 | 41.41 | 43.85 |
| New Jedi Order | 48 | 1,310 | 40.70 | 39.86 | 40.53 |
| New Republic | 48 | 1,368 | 46.03 | 44.34 | 45.61 |
| New Sith Wars | 48 | 1,313 | 39.51 | 41.42 | 39.90 |
| Old Republic | 48 | 1,209 | 42.22 | 42.04 | 42.18 |
| Reign Of Empire | 48 | 1,349 | 47.59 | 48.60 | 47.80 |
| Rise Of First Order | 48 | 1,232 | 39.22 | 40.04 | 39.39 |

All starting eras received additional cases; the added mode sample is not equally weighted. The initial-era classification can include later-era transitions. Highest previously identified density cell, Late Republic/Survival (55.7 adult responses/100 adult years), received no added cases, so it is unchanged rather than newly replicated. The highest new batch in the 28 was Reign of Empire/Survival, `reign_of_empire-survival-12834-2026-12-31T23-52-18-232Z-72.jsonl`, 24 founders, 766 adult-age exposure years, 577 total Director responses, adult rate 53.39/100. Its most common recorded IDs were mixed-community 45, constitutional 40, small-project 35, memory-box 33, new-seals 30. This is a batch-level observation, not an identifiable individual's repetitive story trace or a new extreme beyond prior 59.6.

**Coverage unchanged:** same 106/128 observed authored ID set, no new IDs among the added 672. All-human source policy still makes 15 nonhuman-specific unobserved IDs unavailable; seven others need specific place/faction/history contexts. Separate 10.13 [targeted source smoke](../director-source-smoke113/report.md) established actual candidate eligibility in all 22 contexts, with three naturally selected and resolved; it is not part of the official founder count and the remaining 19 were not claimed as played. No new evidence justifies adding more content or loosening gates.

**Callback/event caveat:** the added 60,335 People replies are actual policy-selected responses, not a separately identifiable callback success/delivery/expiry series. The People memory accumulator adds 198,107 terminal edge-history lengths (now 1,004,622); it is not a count of new events. Per-life chronology, distinct source/actor sequence, eligible vs featured optional moments, actual callback due/closure, and adult event IDs are not retained. Only a separate paired chronology-aware narrative sample can measure true optional near-repeat rate or callback salience, and no automated sample measures human enjoyment.

### Reproduction and source custody

The closed source checkout is `gc111-prefix-3384-narrative` at parent `670610f`, `audit/bulk-111`; matching original closed batch logs live under `gc111-bulk-audit/audit/bulk-111/batches`. Only exact frozen file names are used. Original runner artifacts are not tracked in the durable checkpoint. With the prior evidence JSON and original runner logs available:

```sh
python /path/to/gc111-prefix-2712/audit_closed_narrative.py \
  --snapshot . --original ../gc111-bulk-audit --output /tmp/closed-narrative-results-3384.json
python docs/audits/gc111-prefix-3384/compare_prefixes.py \
  --before /path/to/gc111-prefix-2712/closed-narrative-results.json \
  --after /tmp/closed-narrative-results-3384.json \
  --output /tmp/narrative-delta-3384.json
```

Prior aggregate SHA `ec0b9b3256bdeb1aa997567ba78778093fcf2ef843005a58531e4197b0067ccc`; current SHA `345cec3ad678e2fc8c1833cb3edc36397e86941892629eb55255c96d717c93bc`. The old batch evidence is validated item-for-item and added founder IDs are disjoint. No production change proposed from this incremental comparison. Keep the official release hold and remaining audit work separate.

The durable Git repository stores the two exact JSON artifacts losslessly as `.json.gz`; use `gzip -dc` to restore the original bytes for the comparator.
