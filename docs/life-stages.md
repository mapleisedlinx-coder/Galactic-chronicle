# Life Stages — age-gate audit

The game does **not** use a single blanket age-18 restriction. Its established 16-year citizenship and employment rules are distinct from adult relationships and paid wagers. Each action must meet its own catalog requirement, together with other eligibility rules.

| Age | Examples of protected access |
| --- | --- |
| 0–3 | Cradle stories, family care, infant keepsakes and age-specific youth drills. No school work, independent social spark or paid side hustle. |
| 4+ | Gentle pets, Force-sensitive youngling paths and eligible early training. |
| 6+ | School, neighborhood friends, Close Ties, quick study and social actions. |
| 8–15 | Age-specific childhood stories, clubs, apprenticeships and early youth opportunities. Paid youth dares/side hustles start at 10. |
| 12+ | Padawan, tinkering and age-appropriate community projects. |
| 14+ | Eligible early jobs, study programs, gear and limited droid projects; age requirements vary. |
| 15–16 | Coming-of-age rite; youth journey closes after age 16. |
| 16+ | Ordinary independent housing and travel, legal freight, career/assignment eligibility subject to the actual role's minimum age. School tracks may continue through 17. |
| 18+ | Adult relationships, paid gambling (including Sabacc/Pazaak and wagers), contraband, adult hustles and venues. Crew, military, government and other roles can require higher age/rank. |
| 20+ | Catalog-defined senior roles, property and other late unlocks. Retirement and succession retain their own eligibility rules. |

## Audit findings and corrections

- Catalog boundary checks cover all 15 eras: 9,506 career entries, 454 event entries, plus the shared activity, asset, pet, live minigame and crime catalogs. For each entry check the year before and at eligibility, and the year beyond declared maximum where supported.
- Youth callbacks no longer accept an out-of-range caper, club, drill, keepsake, study track or rite just because a stale button or imported record references it. Active club and study benefits keep their eligibility.
- Quick actions use the same gates in interface and engine. Sixteen- and seventeen-year-olds can work in eligible roles, but not take an adult hustle or pay for wagers. Infant care and free, age-appropriate practice remain available.
- Paid Sabacc, Pazaak, wagers and contraband sidegigs match the existing 18+ rules in their catalog and engine. The consequence-free title-screen Practice arcade does not write a character's save or spend credits.
- Organic recruitment and promotion offers now filter by the actual job's minimum age. Job duty operations and live minigame settlement refuse stale or mismatched assignments, and annual processing does not pay an ineligible imported job.
- Event selection, annual queueing and resolution check the same declared age bounds. Out-of-age pending events clear only the pending alert, without rewards, so an older save does not get stuck. An ineligible career grant or old Sabacc offer cannot introduce adult benefits.
- Workplace stories and direct replies require the established adult-career age. User-selectable “show locked features” and Sandbox unlimited actions do not waive age gates.

## Verification

The existing comprehensive age suite now includes a catalog-wide boundary matrix and direct-entry regression cases for youth, shortcuts, jobs, minigames, paid wagers, contraband and stale events. The existing full release smoke and browser suites remain required. Tests establish the audited paths and boundary cases, not that every possible game-state combination or physical Android device has been played.

No save schema changes. Existing characters keep their age, possessions and history; only newly invalid actions are blocked. Imported under-age employment is cleared during annual processing instead of continuing to award salary.
