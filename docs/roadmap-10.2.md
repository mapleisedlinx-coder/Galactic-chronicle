# Galactic Chronicle 10.2 — Lives of Consequence

**Status:** proposed roadmap, not a shipped feature or a promise of an additional release. Build after 10.0.6 stability and 10.1's integrated goals, relationships and memories pass their own gates. Do not increase the job-title count to make this release feel bigger. The aim is to live a different story in the same job, and a clearly different story in a different profession.

## The player promise

A medic, dockworker, artist, elected official, fleet officer and Force initiate should recognize their working lives from the decisions they face, the people who remember them, and the consequences of success or failure. A job is more than its salary and tier; it should connect a real employer, a distinctive challenge, the player's values, a lasting outcome and a next chapter.

The ordinary civilian should have as rich a life as an admiral or Jedi. No mandatory minigame every year, newly compulsory AP expenditure, additional primary tab, or hidden progression gate.

## 1. The profession anthology

Author two **different** stories for each of the 11 existing profession families (22 starts, minimum three beats each). A story selects a specific specialty, rank band, actual employer, available people, regional condition and era where appropriate. Every eligible profession has at least two forks with different material outcomes; paths are not merely variations of identical merit or morale gains. Some successes create opportunities instead of immediately granting money or authority. Refusal closes or delays the opportunity gracefully.

| Profession | Arc A: opportunity / stakes | Arc B: challenge / recovery |
| --- | --- | --- |
| Medical | **The waiting list:** propose a scarce-resource allocation, delegate or preserve the current protocol. Actual patient/service trust, staff burden and clinic funding matter. | **The old complaint:** a real prior review comes back; explain, earn a supervised review or leave the original record intact. |
| Research | **The disputed discovery:** collaboration, publication delay or a solo claim determine credit, verification and access to an actual research project. | **The patron's condition:** protect independence, renegotiate funding or decline; the archive remembers and a later appointment may reflect it. |
| Technical | **The guild demonstration:** repair, improve or share the credit; evidence from actual craft duties influences review. | **The returning repair:** acknowledge warranty damage, collaborate on remediation or refer the dispute; the customer and guild remember. |
| Commerce | **The contract at capacity:** accept a bounded commission, partner or decline; real employer funds, ownership and obligations determine what is possible. | **The supplier who returns:** resolve outstanding real contracts fairly, renegotiate or seek alternate suppliers; no fabricated income. |
| Logistics | **The stranded passengers:** reorganize a disrupted civilian schedule, help coordinate support or refer a request; real travel/world conditions determine the opportunity. | **A depot promise:** honor a delayed obligation, negotiate a replacement commitment or record failure; later references follow the named counterparty. |
| Service | **The small stage:** choose an emerging performer, established booking or community collaboration; actual venue and audience relationship shape later invitations. | **A familiar face returns:** repair a damaged customer relationship or keep an appropriate boundary; distinct later outcomes. |
| Civic | **Two neighborhoods:** consult, propose a compromise or record a dissent; actual authority and budget gate all public commitments. | **The unfinished petition:** defend a previous promise, acknowledge changed circumstances or lawfully pass responsibility to the next institution. |
| Flight | **A crew berth:** seek a new rotation, support a crewmate or keep the approved assignment; crew connections and family plans matter. | **The disputed log:** correct a real report, submit one's own account or ask an eligible superior to review; later crew trust and record persist. |
| Military | **The returning unit:** support welfare, request a review or share responsibility; lawful authority, real service comrades and recorded unit history constrain choices. | **The memorial:** reconcile differing accounts of an actual service event, preserve names or decline public testimony. No operational combat instruction. |
| Force | **The student who doubts:** listen, refer them to a mentor or continue one's own studies; the actual tradition and age-appropriate training determine authority. | **The keeper and the archive:** negotiate respectful stewardship or record a different interpretation; preserve the real tradition and provenance, not a compulsory Jedi/Sith path. |
| Underworld | **A promise left open:** mediate a fictional social obligation, honor an existing commitment or decline; interpersonal trust and legal consequences, no real-world crime instructions. | **The ordinary life:** support a contact's lawful exit, honor privacy or keep distance; a later civilian reunion depends on their actual circumstances. |

These are draft story concepts, not instructions to perform the fictional occupations. The final writer should author specialty-specific wording and real distinct reward/settlement handlers. Avoid reproducing movie/TV dialogue.

## 2. Progression and branch contract

Use the existing five rank bands in `src/engine/professionMastery.ts`/career catalog: foundation (1–2), specialist (3–5), team leadership (6–9), stewardship (10–13), mastery (14–20). Each band needs its own scope, not an identical dilemma with a larger number. Foundation involves supervised individual work; specialists own a case; leaders answer to colleagues; stewards allocate existing resources; masters defend enduring policy and mentor a successor.

Every authored arc has the same **state machine**, not the same story:

1. **Opportunity:** actual appointment opens a relevant invitation. Show who, why now and what the player could gain or risk.
2. **Decision:** the player can commit, negotiate/seek review, or decline. Preview costs and terms; important risks remain disclosed. At least two options should be potentially viable, while role, age, finances and authority can legitimately block an option with a reason.
3. **Consequence:** immediate changes settle through an owning system. An actual employer, contact, contract, project or qualification is affected only if its prerequisites hold. Partial success and irreversible misses are valid.
4. **Return:** after 1–5 game years or a relevant event (promotion, relocation, layoff, recovery, retirement), an existing person/institution remembers the specific choice. If prerequisites no longer hold, offer a truthful off-duty retrospective, transfer or closure; never apply a departed employer's benefit to a new appointment.
5. **Legacy:** record the factual result with the 10.1 milestone pipeline, if implemented. A successor inherits a story, memory, or applicable reference only, not a paid award, authority, romance or live action ticket. Optional recovery may address a failure without erasing it.

Require an appropriate actual person/addressed institution; if none exists, offer a truthful individual or institutional variant rather than inventing an eligible supervisor. Rank and age checks must use existing canonical APIs; for minors use supervised choices without adult role authority. A job loss or retirement must not create status merely to make an arc progress. In addition to alternative success styles, author at least one genuine unresolved/loss ending for each family that can be seen without a game crash or soft lock.

### Three examples with mechanically distinct branches

- **Medical shortage at a clinic:** a staff member can recommend supervised triage or defer; a qualified manager may adjust actual available support. Success builds existing employer/reference readiness and clinic trust; failure records a complaint and offers later review. No unearned qualification or patient death without evidence.
- **Freight delay during local disruption:** preserve a real shipment's terms, consult a named crew member, or release an optional promise. Use existing quote/contract validators and actual AP/credit checks; a promised adjustment is not cash. A fulfilled commitment may create a later reference; a failed one can leave loss of trust and a different repair route.
- **Public appointment:** a junior staffer can provide input; an actual elected official with authority may submit a lawful budget choice. Opposition, support and the official record react through governance checks. Losing the proposal is an outcome, not a prompt to re-submit the same choice twice.

## 3. Integration map (no competing progression engines)

| Existing module | 10.2 work |
| --- | --- |
| `src/engine/lifeSaga/catalog.ts`, `career.ts`, `model.ts`, `state.ts` | Reuse the 11 profession classifications, real training/review/recovery/senior/retirement milestones and aspiration. Avoid a second credential or overlapping reviews. |
| `src/engine/storyDirector/content.ts`, `index.ts`, `model.ts` | Extend the current story-seed registry with versioned **career arc definitions** and structured outcomes, rank/specialty and appointment gates. Keep previous seed IDs and saved records readable. Add a bounded separate career-arc sub-book to the DirectorBook if the existing arc structure cannot safely hold branch-specific data; do not reinterpret completed arcs. |
| `src/engine/careerNetwork.ts`, `workplaceStories.ts`, `src/engine/workplace/` | Select actual employer/contact and reuse interview references, employer scope, layoff, promotion and workplace feedback. Never invent job assignments. |
| `src/engine/professionMastery.ts`, `professionMasteryCases.ts`, `simulation/jobMeritProfiles.ts` | Reuse 30 specialties, current-rank evidence and earned mastery. Story recognition can describe mastery, not forge duty proof or a grade. Use existing reward caps and settlement receipts. |
| `src/engine/lifeStories.ts`, `src/components/StorySagaCard.tsx`, `src/components/career/AssignmentView.tsx` | One story action in My Life and one existing Career destination showing active work. Both use the same ticket/preview/resolver. Integrate with 10.1 goal/milestone UI; no additional hub. |
| `src/engine/simulation/advanceYear.ts`, `annualSystems.ts` | Tick due arcs at one intentional simulation boundary; do not duplicate annual settlement, consume extra time, or replay a reward from rendering. |
| `src/engine/simulation/saveGame.ts`, `src/engine/dynasty/succession.ts` | Migrate with bounded owner/version/year validation; invalid or missing old fields fail safely. Keep factual records; only inherit allowed summaries, never pending actions. |
| `src/engine/narrative/lifeStory.ts`, `chronicle/entries.ts` | Record structured important moments using 10.1 preservation mechanisms. Present the same choice, date, person and outcome in Chronicle/Story Maker; don't fabricate historical details. |

Recommended data contract: `CareerArcDef` (stable ID, profession, allowed specialties/rank bands, minimum age, availability predicates, bounded choices, typed outcome handlers, follow-up trigger, archive text). `CareerArcRecord` (version, owner, ID/seed, origin year/job/employer/contact/faction/planet, stage, current due year, choice/outcome receipts, closed reason). The quote includes cost/readiness/availability and the exact snapshot year, job and employer; resolver revalidates against live state and is idempotent on duplicate, stale, reload, dead, incarcerated, busy mandatory decision or unauthorized request. All arithmetic and changes use the existing owning API. No broad `{...state,credits:...}` / promotion mutations from content. Prevent active memory growth: at most two pending optional profession arcs per player, no more than one newly offered per two years, and compact completed receipts with important milestones retained.

## 4. Implementation sequence and ownership

1. **Contract + validation:** inventory current seed/choice types; add schema and test idempotence/save compatibility; select canonical offer and resolve path. Build small vertical slice for a single civilian role before creating content.
2. **Vertical slices:** implement medical, logistics and civic examples, each with genuine alternate/recovery outcomes plus unavailable-authority and employer-change checks. Verify both My Life and Career settle the same ticket.
3. **Expand all families:** independent authors can implement family definitions in separate data modules, with shared contract owned by one integrator. Authors should only use allowed owning outcome handlers, no role-specific duplicate subsystem. Add rank/specialty/era localization and meaningful story text.
4. **Continuity:** finish interruption, retirement, migration, changed employer/faction, death and succession; ensure 10.1 milestones preserve a factual story after recent-feed eviction.
5. **Pacing and accessibility:** urgent choices always take precedence; optional arcs may be deferred; no forced minigame or one-true-choice. Use existing Find, navigation persistence, reading/touch settings and mobile/foldable layout.
6. **Integration and release:** freeze content IDs; run catalog, unit, browser, broad playthrough and dynasty regression; write concise release notes only once shipped. Separate evidence from recommendations, and keep automatic publishing under the existing approval workflow.

## 5. Release gates and measurement

| Gate | Verification |
| --- | --- |
| Coverage | All 11 families, 30 actual specialties and five bands have applicable definitions or explicit documented ineligibility/fallback; test actual era job listings, not fictional generated roles. For each authored arc, every branch, recovery, and intentional loss/decline ending tested. |
| Correctness | Zero P0/P1 unresolved: no crash, soft lock, invalid age/species/faction/authority, fabricated contact, duplicate reward, stale year ticket, save corruption, wrong employer effect, invalid amount or AP. Legitimate debt and negative morale outcomes remain possible. Run `npm run smoke`, `npm run build`, complete engine regressions. |
| Real job exposure | Record started/completed founder lives, actual legal entry, active job-years, reached rank, promotion, ending and rare outcomes per cell. Do not count forced high-tier test fixtures as natural lifetime career attainment. Qualify claims: 1,000 total runs is not 1,000 per era/job; report actual counts, seeds, exclusions and elapsed time. |
| Paired choice evidence | For each arc fork at least two copies with identical starting state/seed; demonstrate a different subsequent material opportunity, cost, relationship, earned reference, or persistent story result. Neither every positive result nor the same payout is guaranteed. |
| Pacing | Optional professional arcs do not cause forced AP spend, prevent year advancement, overwhelm pressing decisions or repeatedly appear after a decline. Flag if a chosen policy produces no meaningful adult choice for >3 years repeatedly or same arc appears despite applicable alternatives. Compare normalized decisions and repetition rates to 10.1. |
| Long lives | Run multi-generation cases across all 15 eras and six broad profiles when feasible, including high-volume Chronicle (120+ feed entries), real child succession, age-gate transitions, employer loss, retirement, save/reload before/after each decision, and elapsed years. A final biography retains real key choices without duplicates. |
| UI and performance | Existing browser suites for career ops routing, career network, job merit, mobile/foldable, story navigation and release smoke; add targeted arc tests on 320/390/720/960/1280 widths. No overflow, 44px primary touch targets, same preview/resolver, <=3 taps from My Life to a pending chapter. Profile same hardware/fixtures; flag >20% p95 regression or >500ms age-up on target hardware. No claim of real-device testing unless done. |

Recommended focused new test files: `careerArcContract.test.ts`, `careerArcCatalog.test.ts`, `careerArcBranches.test.ts`, `careerArcContinuity.test.ts`. Extend `scripts/check-lifetimes.mjs` / `scripts/check-definitive-matrix.mjs` to report arc opportunities, legal entries, decisions, ending types, actual working years and unresolved endings; use deterministic seeds and shard checkpoints. Add a browser script running one real story through My Life and Career and validating reload.

**Success criterion:** on replaying the same profession with a different approach, a player can explain which earlier choice changed their circumstances. Switching professions should change the decisions and their stakes, not merely the job title. The release is not judged by how many new menu items, cards or job names it introduces.
