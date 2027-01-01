# 10.13 independent engine audit

This is separate from the requested 15,000-life bulk campaign (which stays pinned to 10.11 and has its own manifest). None of these tests count toward that campaign.

## Pins and commands

- Published 10.12 baseline: `4423b6bd8a79e3347ba315da2dcdbce026c1c709`, tree `f21b0a05c68eec59c3c452c99be6c29be9246d18`.
- Candidate production runtime: `f0e7fa19cac2c4b80f0b23ff1c64177798c6c2be`, tree `214c95284535032d11501bc661ee4a26888aef97`.
- Targeted audit commands (from repository root):
  - `node --import tsx scripts/check-credit-recovery113.mjs`
  - `node --import tsx scripts/check-callback-sources113.mjs`
  - `node --import tsx scripts/check-story-career113.mjs`
- Matched audit: `node --import tsx scripts/check-lifetimes.mjs 90 0 --definitive --seed-ambient --rhythm-journal=<empty-output-file>` on each pinned version, with identical founder indices, initial engine and ambient seeds and original adaptive six paths ×15 eras, standard mode. Baseline uses the observer-only test patch from `7df98a4`; candidate uses `1364c9f` (test-only, strict stale callback retained). Candidate QA copy exposes existing `availableArcs` through a one-line export-only modification to inspect exact pure nomination context. No runtime behavior or action execution is changed by that export. See `scripts/summarize-story-rhythm113.mjs` for exact matched terminal row validation and aggregation.

## Targeted actual outcomes on candidate runtime

| Probe | Verified outcomes |
|---|---|
| Adult credit and recovery (3 eras ×4 modes) | 12/12 actual lawful initial note holders. 24 actual issue operations, 63 successful repayments, 60 stale/repeated attempts denied, 12 immediate financed-default denials, 12 genuinely seasoned partial restructurings, 11/12 fully cleared remaining principal through lawful work and payment. The remaining Survival life retained 736 principal with +807 household cash, not a failure masquerading as clearance. 118 reconciled annual household receipts, including 12 years from the separate stress fixtures below. |
| Disclosed controlled cash stress (initial cash only set to 0; no forged debt, employment or passage of time) | Actual 5,000-credit notes; exactly three actual annuals each across four modes. Actual partial relief preserved each signed household balance. Casual −618, remaining principal 2,000; Standard −3,627, 2,500; Hard −6,562, 3,250; Survival −8,839, 3,750. Each actual restructuring survives JSON migration; stale duplicate denied. |
| Actual childhood support callback | Actual age 6→7 Survival/Off annual danger using controlled zero RNG, real guardian stabilization, actual source receipt and support anchor. Exactly two further actual annual years until eligible, featured as optional relationship payoff. Wrong year, wrong route, duplicate identity, missing source receipt, duplicate response all denied. Fresh fork branch boundary reply changed no cash/AP and one actual response survived JSON migration. Untouched branch closed actual unresponded window at year +5, no fabricated response. |
| Signed free story decision and career goal | Actual survivor seed 987 Auto passage left −1,539 credits; free story decline remained available. Stale source-route choice denied, fresh fork choice no AP/cash, duplicate denied. Actual independent adult appointed at Galactic Republic civic services T1 while retaining independent affiliation; same-year same-ID resignation/rehire required goal reselection. Six actual duties and one annual yielded actual explicit lawful promotion; goal remains complete after JSON migration. |

Targeted scripts finished with exit 0 on the candidate. The child test forces controlled hazard selection; it does not estimate hazard rates. Cash stress changes only opening cash, explicitly distinguished from ordinary starts. All exact receipts reflect actual engine transactions and annual advancement, not invented age or qualification.

## Matched-life interpretation

Observer is read-only against a cloned state, with independent deterministic clock/RNG, and measures the actual agenda projection at the existing optional-story loop (after earlier routine decisions), not a record of what a person saw or enjoyed. Same seed/starting policy does not imply identical life paths across engines once choices and effects diverge. Actual admissions, human retention and market competitiveness cannot be inferred from autonomous policy action counts.

The original baseline persisted-offer model can nominate an intro not present in its book. Therefore baseline contextual near-repeat count is a **fallback descriptive statistic only**, not a comparable rate to the candidate's exact pure-nomination context. Do not claim a percentage improvement between the two. Candidate script reports exact source context coverage; professional premises retain individually authored seed identity. Generic thematic family heuristic is fixed and disclosed, not a semantic judgment from players.

The observer separates actual answered chapters, actual explicit closures, earned third chapters, declines and expiries. A decline/expiry is not claimed as a successful completed story. Callback unique eligible, actual featured, actual answered within window, expired and censored denominators remain distinct. In particular, a voluntary boundary reply is a real response but not successful relationship progression.
