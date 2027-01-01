# Phase2 incremental entry-ineligible review — 3,824 → 7,920 processed

**Independent source/terminal-journal review; not a new official simulation or current production execution.** Exact immutable [prior 3,824](https://github.com/mapleisedlinx-coder/Galactic-chronicle/tree/5c3268c8775d03fe1360645a3dfd959d9d24ecee/audit/job-career-phase2) and [new 7,920](https://github.com/mapleisedlinx-coder/Galactic-chronicle/tree/bdba13c538a9100f8cc6666e96aa4576613ee13a/audit/job-career-phase2) checkpoints. All 717 prior original journal/index/done blob SHAs unchanged. Fetched all 256 new original journals; all 4,096 indices matched the exact immutable ordered plan and all combined 7,920 indices distinct. New outcomes 3,533 career-ended,324 entry-ineligible,239 blocked; 120,702 additional annual receipts. Cumulative 7,430 actual target appointments/first appointment endings,7,058 actual career endings,490 entry-ineligible,372 blocked,0 error/censored,213,983 annual receipts. Do not count ineligible or blocked as verified target career ends.

Original pinned 10.11 runtime and official fixed plan remain unchanged. [Evidence index](entry-increment-324.json) records every new original journal filename/blob/ordered index and all324 new ineligible rows; five linked companion files preserve detailed evidence for the81 newly observed reason-category cases.

## Newly observed entry-ineligible reason categories: all 81 independently examined

### 65 pre-entry assigned-appointment conflicts are genuine Clone service backgrounds

Every one of the 65 rows ending `controlled-pre-entry-event-appointment-conflict` is a **Clone in the final third attempt**, with `clone_barrack_ward` origin. No prior attempt in these rows emitted that final conflict reason. 52 Clone Wars cases begin on the actual `cw_rep_clone_trooper` posting; 13 Reign of Empire cases on actual Clone service posts (11 independent civilian, 2 Imperial).  Final ages16–40 and requested target ranks4–20. Examples:

- Row1264 Clone Wars Black Sun Sovereign Overlord T16: first Human and second Chiss both fail actual personal stat caps. Third requested Clone candidate age29 enters Galactic Republic and actual Clone Trooper, not the intended Black Sun organization. Target entry remains false.
- Row11082 Reign of Empire business T10: first Human predecessor dies; second Chiss predecessor leaves source-era target path; third Clone age16 has actual independent Clone service posting. No synthetic business predecessor or false target assignment is permitted.
- Row11164 Reign of Empire Imperial Grand Vizier T17: earlier cap/canonical-entry failures; final Clone age38 retains actual Imperial service posting, not a prior earned Vizier history.

The [frozen worker's setup](https://github.com/mapleisedlinx-coder/Galactic-chronicle/blob/bdba13c538a9100f8cc6666e96aa4576613ee13a/scripts/audit/job-career-worker.mjs#L136-L147) cycles first three legal species/site candidates and explicitly gives Clone `clone_barrack_ward`; it exits if actual existing job differs from controlled target. The label "event appointment conflict" does not prove a random event fired. [Current character creation](https://github.com/mapleisedlinx-coder/Galactic-chronicle/blob/ff567fd0ac624777b9cc4c18df2c908ea9cffbc5/src/engine/simulation/characterCreation.ts#L82-L95) applies canonical starting service faction, and [service posting rules](https://github.com/mapleisedlinx-coder/Galactic-chronicle/blob/ff567fd0ac624777b9cc4c18df2c908ea9cffbc5/src/engine/serviceObligations.ts#L11-L81) assign real Clone service and explain adult release/early penalties. A clone's valid initial job is a legitimate career starting constraint, not evidence an unrelated target job is intrinsically unavailable.

No reason to waive assigned service, erase actual history, or fabricate veteran civilian rank. Supplemental non-counting paths may choose a different legal species/site, or actually play the Clone posting and lawful adult service exit, then earn the intended career; those witnesses do not overwrite official bounded attempts. This is a harness setup boundary, not a new confirmed game defect.

### 12 older-neutral-prelude failures are correctly denied unearned higher ranks

All12 are Clone Wars target jobs of ranks14–20. First attempt begins at age30 and crosses the era before required age; subsequent two actual prior-era older-neutral preludes start in Late Republic, age30, settle actual annuals and resolve Geonosis choice `geo_def_stay`. All24 retry arrival traces show correct owner/year−22/actual age33–38, independent civilian faction, no active job and empty career history; no synthetic rank or appointment. All12 final entry checks deny both `tier` and `apex_appointment`; seven final rows also have stat charisma gap, three combat gap. Examples:

- Row1351 Living Force Keeper T14 arrives age34, actual Force qualification after caps, but cannot direct hire without T14 and specific appointment experience.
- Row1395 Shadow Vigo T20 arrives age36, no earned rank or exact prior appointment, also actual charisma/combat gaps.
- Row1481 CIS Head of State T17 arrives age38, no current job/history, correctly fails tier and earned appointment only.

The existing [prelude code](https://github.com/mapleisedlinx-coder/Galactic-chronicle/blob/bdba13c538a9100f8cc6666e96aa4576613ee13a/scripts/audit/job-career-worker.mjs#L274-L321) deliberately disables fabricated higher-rank rehire history for the actual neutral prelude. This is proof the canonical eligibility gate works for that controlled life, not proof no legitimate prior-era earned advancement path exists. A non-counted predecessor route must begin sufficiently early with actual role, years, earned promotion and lawful continuity; do not add synthetic appointments or relax high-rank proof.

### Two preexisting-history conflicts are also legitimate controlled setup boundaries

Rows1363 Clone Wars Eternal Mandalor T16 and11167 Reign of Empire Grand Vizier T20 reach the third Clone attempt; both initially have actual service background, later final job is null at age32/year−20 and age42/year−7. The worker refuses to overwrite an already nonempty actual history with synthetic controlled target-history qualification. Earlier nonclone attempts fail personal/canonical qualification. The terminal report does not retain enough prior history to diagnose why service ended in these exact attempts, and does not establish an unlawful closure. Respect actual history and use real progression as separate supplemental evidence.

### Two conscript predecessor exits are legitimate era timing, with existing transition fix scope

Rows12159/12160 target First Order Conscript T3/T4. Both begin actual Human assigned conscript T1, year34/age16, service origin, then at year36/age18 resolve actual Exegol amnesty `exg_fo_amnesty`, no longer have original First Order source-era service ladder. Row12159 actual T1→NJO Starport Mechanic mapping retains2 years and100 merit; row12160 actual T1→2 at year35, then old resolver maps T2→NJO business owner T2, retains1 year/44 merit. Exact service predecessor closure, continuation and station evidence preserved in [cases-service-2.json](cases-service-2.json).

An amnesty can legitimately end service, and original short-era target wasn't attained before this transition. However these actual old traces corroborate the already-identified cross-specialty ordinary transition scope: soldier→mechanic or business cannot imply earned prior civilian job work merely through former military rank. Current release team has independently assigned ordinary transition/station/sovereign/organic-promotion fixes; forward exact cases for targeted tests, do not duplicate production changes or overcorrect genuine career exits. No actual current patched execution claimed here.

## Remaining 243 newly ineligible rows

- 214 new bounded personal-cap outcomes (cumulative339); cap display UX already assigned separately. No blanket stat reduction.
- 8 new older/minimum-age prior-era windows (cumulative12); fixed historical short eras and bounded age30 setup, not automatically impossible organic career.
- 16 new business predecessor leaves source-era target path (cumulative34), chiefly Age of Rebellion year0–4 actual progression then historical transition. This is existing short-era/cross-profession review scope, not a separate identified defect.
- 5 new business predecessor actual deaths before target (cumulative14); no false target outcome and no proof of universal unreachable rank.

The earlier ten Mandalorian Wars actual predecessor era closures remain unchanged. The newly observed categories do not add any confirmed separate current production defect beyond already assigned transition scope; maintain difficulty, actual service exits, genuine personal ceiling, exact source and role history.

Next: continue the fixed official remaining4,732 rows, distinguish bounded unavailable from actual career closures, and use isolated non-counted true predecessor/older/service release paths only where needed. All official journals/worker/plan untouched.
