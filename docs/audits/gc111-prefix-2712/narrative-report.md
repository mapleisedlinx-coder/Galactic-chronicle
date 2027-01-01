# 10.11 official bulk audit — narrative outcomes at closed 2,712 checkpoint

**Evidence, not release completion.** This is the frozen partial 15,000-founder audit, exact pin `fee8dcc98221849ce7cb6f085c46d373c5c57c96`, tree `488749ad8e4fa1549edbab8a07c9a216be18bce5`, manifest SHA-256 `4481b35cfb5c69c6898edca0817b3b6bea41df00e7ae178b6f1e95a15b98c774`. The closed checkpoint contains 2,712/15,000 actual terminal ordinary-birth founders, 178,938 annual years; no new playthroughs or source changes were performed. It is not a sample from 10.13. Do not treat these counts as final official audit completion.

## Provenance and limits

The durable source snapshot is commit `7963b69edf7b2d45ed48f718c1919a54bfce782d` (tree `772bf189bd689d8e7813f20ab41db9ba8c3e883a`), checkout `gc111-bulk-checkpoint-190959/audit/bulk-111`. The original audit-run checkout is `gc111-bulk-audit/audit/bulk-111/batches` (coordinator HEAD `f7d5546f235315df4392812bd3d254a48dbc88e7` at analysis; the production runtime pin was checked separately by the coordinator). The original directory may continue receiving later batches: only the matching frozen batch set is read.

The frozen snapshot's terminal JSONL records do not include per-life narrative IDs, outcome chronology, eligible/featured opportunities, or authored event frequency. However, all **134** closed batch journals match the original batch journals byte-for-byte, and every matching original batch log retains its final harness aggregate. The accompanying read-only Python script validates manifest/hash, unique founder IDs, seed, era/difficulty/path, ordinary birth, terminal state, owner, matching final log founder/year counts and exact path counts. It separately reconciles sum of Director per-seed responses with outcome counts, People choices with replies, and mail/contact topics with replies. It reads only batches in the frozen checkpoint, not later live progress. [Machine-readable results](closed-narrative-results.json) include exact journal/log hashes and covered case IDs for each batch. Raw original aggregate logs are runner artifacts, not tracked data in the durable snapshot. To independently reproduce the results when the original artifacts are available, run the [parser](audit_closed_narrative.py) from the frozen checkout or its audit-documentation descendant, identifying the original runner checkout separately:

```sh
python docs/audits/gc111-prefix-2712/audit_closed_narrative.py \
  --snapshot . --original ../gc111-bulk-audit --output /tmp/closed-narrative-results.json
```

This writes only the chosen output JSON, not any source journals or logs. The checked-in result JSON is the analyzed snapshot; no raw individual user save is included.

**Human-only baseline.** The pinned actual founder harness explicitly invokes `createCharacter(..., speciesId:'human', ...)` for every founder. This is deliberate controlled policy coverage, not an all-species game coverage test. Start-era cells contain transitions into later eras; they are not the actual event era. Adaptive bots select an unlocked displayed option by deterministic index, not human preference. More replies are not evidence of fun, retention, meaningfulness, or user engagement.

## Actual completed decisions

| Recorded measure | Count |
|---|---:|
| Director actual chapter responses | 76,297 |
| Authored Director seed IDs with a response | 106 / 128 |
| Historical-origin Director responses | 14,644 |
| Director responses while under 18 | 20,324 |
| Old Director closure counter (third chapter; not necessarily a successful resolution) | 22,559 |
| Director supported / recovered / strained | 23,170 / 725 / 2,648 |
| Director independent / declined | 24,773 / 24,981 |
| Saga actual choice callbacks | 24,432 |
| People actual choice callbacks | 244,157 |
| Personal mail replies | 39,256 |
| Actual contact invitation replies | 93,607 |
| Existing ordinary turning-point story replies | 20,715 |
| Separate major pending dramatic decisions resolved | 80 |
| Successful pending event choices below age 14 | 25,893 |

The two turning-point counters are separate engine pathways, not an adult-event total. The harness records no complete adult authored event-ID frequency. Its personal-mail top topic is birthdays (15,391/39,256); contact categories are career (30,898), crisis (29,551), catch-up (20,167), family (7,342), retirement (4,519), allegiance (738), move (392). The People reply counter includes 73,075 listen, 27,052 decline, 26,778 accept, and 24,837 pass. Those are policy-selected choices, not voluntary human preferences. The People memory counter (806,515) sums bounded terminal social-edge history lengths, not uniquely resolved conversations; do not count it as new events. CareerNetwork/adoption/dynasty-specific harness loops guarded by the multi-generation option are not exercised as such by this single-founder run.

## Density, not repetitions

The 76,297 Director responses span 106 authored IDs. The five most frequent are human-specific `mixed-community` (6,098), household `memory-box` (4,484), `neighbor` (4,441), `return` (4,361), and historical `constitutional` (3,167): 29.6% of responses. Top ten account for 49.0%. This concentration can reflect common eligibility and intended return chapters; it is not a per-player near-repeat measure. The old mechanism counts each actual answer in a multi-chapter arc separately and retains later chapters even after decline. The 24,981 declines (32.7% of responses), not necessarily 24,981 newly declined arcs, support evaluating 10.13's explicit-decline closure. They do not prove the player dislikes the scenes.

The normalization below uses age-years from annual terminal records as a **coarse exposure proxy**, not legal eligible opportunities: ages 6–17 contribute `max(0,min(years,18)-6)`, ages 18+ contribute `max(0,years-18)`. All 2,712 terminal ages equal their annual years. Mandatory decisions, local conditions, source expiry, arrival/role restrictions, and opportunities that were never selected are not represented. Divide child and adult responses by their respective exposure separately so survival mortality/shorter lifetime cannot look like lower story density merely due to fewer years.

| Difficulty | Founders | Years | Director responses | Per 100 age≥6 years | Child per 100 age 6–17 | Adult per 100 age≥18 | Distinct IDs |
|---|---:|---:|---:|---:|---:|---:|---:|
| Casual | 660 | 47,788 | 20,330 | 46.4 | 63.4 | 42.6 | 95 |
| Standard | 708 | 49,906 | 21,084 | 46.2 | 63.8 | 42.1 | 99 |
| Hard | 696 | 48,036 | 19,965 | 45.5 | 63.5 | 41.3 | 95 |
| Survival | 648 | 33,208 | 14,918 | 50.8 | 63.3 | 46.7 | 101 |

| Starting era | Founders | Years | Responses | Adult /100 adult exposure years | Observed IDs | Top 5 share |
|---|---:|---:|---:|---:|---:|---:|
| Age Of Rebellion | 168 | 10,742 | 4,625 | 43.6 | 63 | 33.8% |
| Clone Wars | 168 | 11,149 | 5,265 | 48.1 | 65 | 31.0% |
| Dawn Of Jedi | 228 | 15,662 | 6,838 | 44.2 | 50 | 35.8% |
| Great Hyperspace War | 228 | 15,557 | 6,318 | 39.9 | 59 | 38.3% |
| High Republic | 168 | 11,408 | 4,469 | 38.2 | 59 | 36.3% |
| Jedi Civil War | 192 | 12,630 | 5,324 | 42.3 | 65 | 34.8% |
| Late Republic | 168 | 10,137 | 4,763 | 49.3 | 76 | 29.9% |
| Legacy Era | 168 | 11,422 | 4,634 | 39.9 | 60 | 34.7% |
| Mandalorian Wars | 192 | 11,917 | 5,221 | 44.6 | 58 | 31.9% |
| New Jedi Order | 168 | 11,764 | 4,797 | 40.7 | 66 | 38.5% |
| New Republic | 168 | 9,989 | 4,424 | 46.0 | 68 | 32.9% |
| New Sith Wars | 168 | 11,871 | 4,773 | 39.5 | 61 | 37.4% |
| Old Republic | 192 | 12,544 | 5,305 | 42.2 | 71 | 34.7% |
| Reign Of Empire | 168 | 10,367 | 4,856 | 47.6 | 75 | 30.5% |
| Rise Of First Order | 168 | 11,779 | 4,685 | 39.2 | 60 | 39.0% |

**Targeted density outlier, not a confirmed repetition bug:** Late Republic/Survival has 72 founders, 3,553 annual years, 1,792 Director replies, 508 child replies, 2,305 adult exposure years, 55.7 adult responses/100 adult years versus 46.7 for Survival overall and 41.1 for High Republic/Survival. Within Late Republic/Survival, the highest-density recorded batch (12 founders, 563 annual years, 366 adult years, 297 total Director replies) is `late_republic-survival-12462-2026-12-31T23-09-58-578Z-23.jsonl`, at 59.6 adult replies/100 adult years. Top seeds committee 23, memory-box 20, school-fair 18, constitutional 17, mixed-community/new-seals 16 each. This is a concrete targeted **batch**, not an individual story trace; case indices 12462–12467 and 12552–12557, journal SHA `f8b79fadfca20b6b748870bcff7ee45e89a2414c30c09d50683de0c9cccd91a0`. Transition-heavy lives and different source availability are plausible explanations, not established causation. Same-command 10.13 matched narrative audit can distinguish legitimate returns from near-repeat openings.

## Narrow coverage follow-up (separate from the official count and release hold)

Of 22 authored IDs with no response, **15 are nonhuman species-specific** and cannot be reached by this human-only founder harness: diaspora (Twi'lek), language (Wookiee), perception (Miraluka), atmosphere (Kel Dor), identity (Droid), given-name (Clone), family-roots (Chiss), water-and-home (Mon Calamari), heritage (Zabrak), belonging (Togruta), milestones (Mirialan), language-and-place (Rodian), public-private (Bothan), far-from-home (Lasat), identity-tradition (Sith Pureblood). This is a coverage limitation, not 15 missing or broken stories.

The other seven absent seeds need specific source eligibility, not more indiscriminate event volume:
- `closed-record`: actual era-supported, reachable forbidden Sith archives historical source; no invented power or authority. Use an actual legal story source; if no organic path in a short smoke, report not reached, then use a clearly separate controlled authored-source contract.
- `canopy`, `rain`, `heat`, `custom`, `homeworld`: eligible actual local residency/visit, respectively Kashyyyk, Kamino (before the existing year -19 cutoff), Mustafar, Dathomir and Ryloth. Check actual world/era/age/availability and paid/legal arrival if traveling. No artificial teleport.
- `separation`: actual legitimate active Separatist affiliation and age in an era with that faction, no forced faction change or fake adult authority.

After 10.13's current independent gates, a small separate targeted smoke can use one valid creation in a catalog era supporting each of 15 nonhuman species and age-appropriate legal progress to the existing authored seed threshold. Check eligibility, actual ordinary opening, exact zero-cost/stale rejection, and callback if legitimately reached. If deterministic weighting chooses another eligible seed, label that run "eligible, not selected" rather than alter probability or imply a failed actual playthrough. Existing 128 authored-premise controlled contracts establish basic source reachability, not organic occurrence; use them rather than manufacture pressure or rewrite the life. The seven other contexts can be checked similarly in 7 targeted fixtures, maximum 22 scenarios, no broad new audit or release-hold expansion. Do not relabel as official founders or infer missing content from unavailable cases.

Prioritize existing story quality and timing, avoiding a new quota. The separate matched-rollout audit should record actual eligible/featured projections and real chronological answer receipts, distinguishing closure of accepted stories, explicit decline, source expiry, historical reflection, and source identity. That is the evidence needed to claim fewer near-repeated optional beats, not aggregate event counts.
