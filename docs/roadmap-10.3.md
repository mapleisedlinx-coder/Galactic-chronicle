# Galactic Chronicle 10.3 — Legacy

**Status:** proposed roadmap, not an implemented feature or a shipping commitment. Build after the reliability gates of 10.0.6, 10.1's living timeline, aspirations and milestone archive, and 10.2's differentiated career arcs. This release is about the consequences of a life, not a quantity of inherited perks.

## The player promise

After a life ends, a child should inherit a believable world shaped by the person who came before them. Some doors open because the family helped someone; others close because it failed them. A family business might be flourishing, struggling or sold. A named friend might remember the parent, while someone born decades later can know only the recorded story. A successor may embrace, repair or reject their parents' ambitions and build an entirely different life.

Retirement and succession remain optional. Players without children, without money, or who prefer a single independent life still receive a complete ending. No compulsory dynasty, repeatable inheritance bonus, new primary tab, fabricated historic event or reset of the calendar.

## 1. A living family chronicle

Build a **factual family album** from the existing dynasty tree, generation records, relationships and 10.1 preserved milestones. Make each played generation selectable. In its dossier, show the person's origin, age, important relationships, actual career title, two or three defining decisions, life accomplishments and end-of-life result. Show chronological ties from parent to child and siblings, partners or descendants only when recorded in the save. A sibling who disappears from the playable record is last known, not automatically deceased. No invented children or named ancestors.

Distinguish actual founder, adopter, owner, manager and beneficiary of an institution or business. Owning a venue does not make a character its founder, and a large balance or rank is not a deed unless supported by the record. Correct the generation summary accordingly; use neutral phrasing for uncertain historical fields from older saves. Preserve original names and ages, including the actual age of an adopted child and species-specific lifespans. Keep an era-correct date and the identity of the person who did each deed, not just the current faction or a shared surname.

**Existing surface:** My Life → People / Family Album, Dynasty Vault's Family Tree and Biography, Chronicle → Story Maker. Reuse `DynastyFamilyTreeSvg`, `FamilyAlbum`, `DynastyVaultAndBioModal`, `syncDynastyFamilyTree` and `dynastyLegacy.ts`. Show the new material in the existing tree's selected-person dossier rather than another hub. Add a compact life-to-life summary readable at narrow mobile widths, with the existing tree remaining available.

## 2. An estate the player can understand and choose

Unify the **succession preview and handoff receipt** through the existing estate calculation, including legacy will directives, designated and fallback heirs, living spouse, debt, charity, institution endowments, trust reserves, legal beneficiaries and ownership of ships, real estate, venues, companies and consortium subsidiaries.

- Offer a transparent comparison of available heirs and what each would receive if continuing now versus after death. Clearly mark life-stage locks and the consequences of transferring early while a parent is alive.
- Show gross estate, deductions, cash assigned, proceeds or retained reserves, and the exact asset IDs transferred. Distinguish an offscreen allocation to a sibling or spouse from assets actually placed in a playable heir's save; do not invent financial accounts for unplayed people.
- Existing designated-heir, equal-family, spouse, charity and institution choices remain. Never force the player to designate a specific child, marry, or fund an institution. A missing/deceased heir falls back visibly according to existing rules.
- One confirmed succession creates a settlement receipt containing parent and heir identities, transition date, estate preview version and exact executed transfer. Revalidate the current will, surviving beneficiaries, debts, ownership and year immediately before applying. If anything changed, show a refreshed preview instead of quietly executing different terms.
- Retire the parent from the playable life without reporting a living parent as dead. A retry, double click, interrupted catalog load, reload or alternate save must not settle the same handoff twice or move assets into another slot.

**Implementation:** `dynasty/estate.ts` already owns `reconcileWillDirectives`, `calculateChildInheritance`, company and consortium succession. `dynasty/succession.ts` owns the real child handoff. `Age50SuccessionPreviewModal`, Game Over and Dynasty Vault must use one canonical preview/resolution contract. Legacy Vault options allowing fictional start-era changes must be explicitly distinguished from continuing a documented child. Avoid creating a parallel inheritance engine; first establish exact preview/execution equivalence for every existing path.

## 3. The letters and objects we leave behind

Let the parent select a small number of **real, recorded memories** as bequests through the existing story-bequest or keepsake interface. The next life can read them as a private letter, object label or inherited chapter. A promise kept in a crisis, an old postcard, a dynasty deed or a parent’s decision to leave a difficult job may be more meaningful than money.

- Select at most three notable entries from the 10.1 milestone archive and completed 10.2 career arcs, with real source identity, year, fact, outcome and available associated contact. Preserve the record even if the parent later changes their selection.
- Resolve four coherent reactions: honor the memory, seek the person or place where available, reconsider the parent's decision, or set the memory aside. No obligation to replay a paid reward or copy the parent's occupation, romance or morality.
- A missing source contact leaves an archival letter, not a fabricated meeting. If the heir has no valid travel route or is too young, allow a readable memory and defer the optional encounter; do not waive age, AP, location, or service restrictions.
- Reuse existing family-reference, grant and keepsake entitlements, with their own one-use rules. A bequest is a record, not automatically a new grant. A story resolution is a one-time optional chapter and cannot keep awarding credits on every generation.

**Existing modules:** `lifeSaga/inherit.ts`, `storyDirector/index.ts`, `infiniteLives.ts`, `dockside.ts`, `commonGround.ts`, `turningPoints/record.ts`, `unwritten/` and 10.1 permanent milestones. Reuse their IDs and owner bindings. The next life may discuss the same memory again as a new generation's reflection, but should never collect a closed benefit again.

## 4. Family ties and rivalries that evolve rather than duplicate

Make inherited relationships **identity-based and conditional**. The living circle already supports personality, trust and autonomous careers; dynastyLegacy tracks allies, rivals, provenance and resolution. Extend those facts into optional direct encounters, rather than recreating named contacts or automatically making the heir share the parent's feelings.

An heir could visit a named living mentor who helped the parent, decline an inherited political favor, seek reconciliation with the other party in a family feud, or choose a clean break from the parent's affiliations. A family member who died before succession appears only in the memory. A new contact claiming to be a descendant needs a genuine established family link or must be described as an unrelated person with knowledge of the record. Distinguish an institutional rival (faction or organization) from a personal relationship. Do not merge two people simply because they have identical names.

Use `inheritSocialGalaxy`, `lifeSaga` and `inheritDynastyLegacyForHeir` to preserve the real identity of selected living contacts, while resetting new-character private confidence, romantic relationship and personal action history. Inherited relationship intensity may change with elapsed time and the actual relationship, but historical status stays intact. Continue to expose honor/settle/decline actions through the current Family Tree's ties pane and My Life agenda. A settled tie cannot resurface as unpaid debt without a new recorded cause; document if a future tie is genuinely new.

## 5. A world that remembers a family, and can move on

Deepen existing **House deeds, local standing, institutions and businesses** rather than introducing a new dynasty currency.

Trace an ancestral landmark to its actual founding or first known ownership record, later renovations, current status and its owner, if known. Display these facts in the existing Dynastic Worlds pane and on the specific Galaxy world view. A child returning to a garden, clinic, archive or freight hall can see how it was left, decide whether to help, seek an authorized repair or move on. Respect local standing, legal ownership, current faction control, real capacity of institutions and existing quote/settlement rules.

For institutions and companies, inherited ownership does not imply an active appointment or unlimited authority. Keep `businessEmpire`, tycoon, settlement, `legacyInstitutionEngine`, housing and venue ownership authoritative. Taxes, operating losses, liabilities and support commitments count through their owning systems, not as a parallel dynasty income. Permit a family to step away from a property or business through valid disposal/exit mechanics; do not compel a struggling heir to fund the ancestor's project.

Extend `bloodlines.ts`' existing unresolved promises, deed disputes, sealed records and reconciliations using recorded claims and claimants. An optional family letter can prompt a decision years later, but the same restore/settlement must stay idempotent across reloads and succession. Fallback when a world or enterprise is no longer accessible: hear what happened and preserve the archive, rather than awarding ownership or inventing a visit.

## 6. An heir's own path

Bring 10.1 aspirations and 10.2 career stories into succession. A child should not be a duplicate of the parent with a higher salary.

Use actual age, co-parent and custody, mentorship focus, earlier life experiences and current opportunities to offer two or three optional directions in My Life. Show both family tradition and alternatives, for example follow a medical family's tradition, become a pilot instead, or choose a peaceful family life. No forced ambition or artificial loss of previously earned education. Existing school and training gate access remains; inherited reference or apprenticeship offers can help but never grant the prior job, profession mastery, rank, elected office or Force authority. Each life has its own goal and choice history.

Author at least six **intergenerational follow-up templates**, triggered only by documented predecessor facts: career reputation offers a lawful introduction; shared project invites a visit; parent retirement prompts a letter; unresolved public service promise offers a new contribution; strained family tie offers reconciliation; an heir chooses to set an inherited ambition aside. Use the 10.2 career outcome where evidence exists and ordinary legacy records otherwise. Templates require meaningful different outcomes for honor, reform, decline or closure rather than generic stat rewards.

## 7. Satisfying endings and replay

At death or voluntary retirement, provide a concise factual life epilogue and a dynasty comparison: what the character wanted, what they actually achieved, which relationships mattered, what remained unresolved, and what the next life really receives. An independent life with ordinary civilian work and friendships deserves a thoughtful ending, not a failing score.

Build shareable text from the existing Chronicle / Story Maker export, with explicit opt-in share/download buttons. Preserve exact original dates and names; selected summary events and chapter archive must agree. The last life should not lose its early events when the 120-entry recent Chronicle rolls over. A death at birth, an heir who cannot be played because of lifespan, or no surviving heir still produces an honest final summary and accessible options to return to title, back up the save or start a different life.

Add optional replay prompts such as **A house rebuilt** (resolve one documented family dispute and preserve financial stability), **A different calling** (a successor achieves their own career milestone outside the parent's family), **The steward** (keep or recover an existing institution through lawful ownership), and **Two generations of trust** (a real long-lived connection develops across the handoff). Use current challenge and aspiration systems if usable; otherwise keep these as unscored suggestions, not extra reward tracks. Any deterministic challenge mode must retain normal age, role and estate rules and define completion from actual state, never automatically from a forced fixture.

## Example interconnected playthrough

A medical worker and their real colleague develop a small clinic through existing career/service systems. Their 10.2 story records a successful training decision and later an unresolved governance complaint. At retirement, the worker chooses the clinic record and a personal letter for a child, previews a lawful estate handoff, and retires alive. The child inherits only the property and financial share for which they are eligible; they do not become a qualified doctor or receive the parent's title.

An existing colleague still living can speak about the actual earlier decision, and a preserved complaint opens review only if it remains valid and the heir has the required authority. The child may choose a different occupation and direct any lawful familial support elsewhere, revisit the clinic, or leave the record unresolved. A third-generation biography records what all three people actually did, even if they disagree. Nothing in this sequence requires a specific career, wealthy founder, or successful ending.

## Architecture and data contract

Reuse the current data and action engines first. Where the existing state cannot express an immutable, sourced intergenerational memory or a settlement receipt, introduce a small versioned extension to the existing dynasty archive rather than a replacement save subsystem.

| Existing owner | 10.3 integration |
| --- | --- |
| `model/character.ts`, `dynastyLegacy.ts`, saga tree and existing generation records | Extend factual provenance and summary receipts; maintain current generation, active life and dynasty invariants. |
| `dynasty/estate.ts`, `dynasty/succession.ts`, `dynastySuccession.ts`, unified will and family finance | Single preview and transfer contract, real beneficiary eligibility, transactional handoff and idempotent result. Reconcile existing systems without duplicate credits or assets. |
| `lifeSaga/inherit.ts`, `storyDirector`, `unwritten`, `infiniteLives`, `turningPoints`, 10.1 archive and 10.2 records | Read original memories, select bequests, authorize optional follow-ups, preserve completed receipts and once-only benefits. |
| `people/network.ts`, `people/stories.ts`, `contactLives`, `familyRealism.ts`, `dynastyLegacy` | Preserve living identity and actual family links, derive contextual relationship responses; reset personal-only bonds and gates. |
| `bloodlines.ts`, `businessEmpire`, `legacyInstitutionEngine`, settlements, market/estate/venues | Existing authoritative owner of deeds, business and obligations. Validate transfers, authorized actions and known state of landmarks. |
| `lifeStories.ts`, `yearAgenda.ts`, `LifeStory.tsx`, `Age50SuccessionPreviewModal.tsx`, `DynastyFamilyTreeSvg.tsx`, `DynastyVaultAndBioModal.tsx` | Existing timeline, preview, tree and archive; new optional decisions reuse the same resolver from My Life and source surface. No new primary navigation. |
| `narrative/lifeStory.ts`, `narrative/chronology.ts`, supplements and appendix | Generate a sourced multi-life story with clear generation boundaries; distinguish unknown and disputed records from verified events. |
| `saves/importSave.ts`, `simulation/saveGame.ts`, backup/slot storage, 10.0.6 recovery and state-scoping | Validate and migrate before use; maintain isolated records across slots, alternate timelines, checkpoints and import previews. |

Suggested record types (names provisional):

- `LegacyMemoryRef`: stable source entry/arc ID; origin life ID; origin generation; year and age then; actual title/fact/outcome; optional contact ID, world or institution ID; original text and provenance category. A reference is read-only and does not carry a reward balance.
- `HandoffReceipt`: schema version, parent life ID, successor life ID, year, mode (early/posthumous or separate Vault scenario), reconciled will/directive ID, valid beneficiary IDs, debits, explicit transferred/allocated/retained asset and cash shares, source snapshot revision, and selected memory refs. Include a completed marker and stable local ID.
- `InheritedChapterReceipt`: source memory ID, current-life owner ID, outcome, settled year, actual cost/benefit reference ID and optional follow-up. A resolved old chapter can be read, not executed again by the descendant.

These are suggestions for the minimum missing data; do not duplicate `DynastyGenerationRecord`, existing bequests, house archive entries or settlement records. Scope every action and stored receipt to the current life and its original parent/successor relationship. Validate stable IDs, enum values, finite arithmetic, known era/planet IDs where required, positive quantities, array/object shape, date ordering and ownership. Never couple isolated lives by global registry, display name, dynasty name or shared faction. Replay or fork copies may contain identical historical sources but are independent current states; there is no process-global reward dedupe or cross-save entitlement.

### Migration, storage and transaction requirements

1. The 10.0.6 save-validation and catalog fail-closed contracts remain mandatory. Migrate older saves with no new archive to known existing facts only; never synthesize birth, death, marriage, ownership, prior handoff, job or reward history to fill a blank.
2. Recognize older generation/house/dynasty/turning-point records, including old legacy IDs. Use stable original source IDs to deduplicate; if missing, use an unambiguous owner+record identity where possible and otherwise display explicitly as unverified archive material. Do not infer identity from a name.
3. Keep the ordinary 120-entry Chronicle feed unchanged. Separate protected factual milestone/generation records from routine notifications, deduplicate references and compact verbose prose while retaining minimum factual source data. Budget export/import size below the existing 2 MB single-slot limit and localStorage capacity with room for the other subsystems; test existing fallback/IndexedDB behavior. If a defined bound is reached, preserve compact historical summaries and explicitly disclose any archive compression rather than silently dropping facts or promising unlimited storage.
4. Apply settlement from the verified state snapshot to a fresh successor and persist one validated resulting save. Prepare/preview does not mutate parent, successor, shared registry, Hall of Fame or cash. Reject changed owner, year, slot, stale beneficiary, unavailable catalog and repeated confirmation with original state unchanged. Only mark transfer complete and update summary after durable save success. Recovery after failure resumes the original life or exact valid result; never an intermediate duplicated estate.
5. Do not reuse inherited pending event, promotion, election, authored story or duty tickets. Reset per-character annual counters, ambitions, romance, office, rank, qualifications, unrelated action state, and reward eligibility as called for by canonical succession. Keep only explicitly transferable world, factual-history and entitled assets.

## Implementation sequencing and ownership

1. **Audit and invariants (release-blocking).** Inventory current estate/child/Vault paths, identify duplicated deductions/benefits, verify real identity propagation and record truthfulness, document intentional early-versus-posthumous differences. Define snapshot and transfer receipt, fixtures and old-save compatibility first. Build two-slot and timeline-fork tests before changing live succession.
2. **Estate vertical slice.** Use one ordinary family with two eligible children, spouse/debt/assets, a preview, a confirmed handoff, finite balances, one durable receipt and actual new-life state. Cover stale changes, catalog failure, early-retirement and dead designated-heir cases. Connect all existing entry points to the same contract.
3. **Memories and family album.** Index existing 10.1 milestones and source IDs, provide selectable read-only summaries and up to three bequests. Add truthful life epilogue and generation dossier. Verify 120+ ordinary Chronicle rows and old saves lacking a milestone archive. Do not represent a future memory as an event that already happened.
4. **Living ties and inherited world.** Add scoped family callback definitions and two or three institutional/deed follow-ups as vertical slices, then broaden to the six intergenerational templates. Reuse owning outcome handlers and legal resource checks; test dead/unavailable contacts, resolved ties, loss of ownership and transferred company liability.
5. **Heir agency and replay.** Integrate age-aware aspirations and 10.2 consequences, optional ending prompts and independent-child choices. Keep old goals and awards compatible; use previous family reference rules and no extra automatic perk.
6. **Cross-system quality and balance.** Independent reviewers cover save migration/ownership, estate accounting, story accuracy, mobile UX and measured simulation results. Integrator owns shared types, version metadata and conflict resolution. Freeze content IDs, inspect performance/security, run all release checks. Publish only through the existing approved workflow.

## Proposed release gates

These are acceptance criteria, not measured results. Any unresolved high-severity loss, softlock, duplicate grant or cross-save leakage blocks release even if all optional metrics look good.

| Gate | Measurable check |
| --- | --- |
| Estate fidelity | Table-driven fixtures for all existing five unified will directives, zero/one/multiple eligible children, living/deceased or missing designated heir, spouse/debt/charity/institution/trust, early/posthumous path, company/consortium vs personal venue and real estate ownership. Compare exact preview and executed share, allocated/offscreen vs received, finite amounts, no duplicate asset ID or invented entitlement. Check all applicable accounting invariants; debt may legitimately exist but no double payment. |
| Ownership and reliability | Two slots with same name, same-era two families, two alternate-timeline forks and two rapid succession clicks; no cross-mutation, repeat settlement or previously resolved ticket. Failed/stale load preserves original life and slot. Restore multi-slot archives only after validation; unhydrated catalogs cannot create an heir on partial data. |
| Fact preservation | Test at least 120+ ordinary Chronicle events with source milestones at beginning, middle and end, multi-year fast-forward, all actual source ages/years; no duplicate IDs or fictional deeds. Verify biography, family dossier and raw/Markdown export after reload and two or more handoffs. An already-trimmed missing entry in a legacy save remains unknown rather than re-created. |
| People continuity | Each of six intergenerational templates tests actual positive/decline/closure path, unavailable or deceased contact, two people with same name, same contact from a different owner, resolved tie and valid changed circumstances. Verify prior choices and exact new result. No auto-romance, copied authority, fake family link or interaction with a dead person. |
| Heir agency | Test infant, school-age, adult and near-end-of-lifespan heirs across available species, adoption, living co-parent and no eligible heir. Preserve legal age gates and real age; clear inherited goal/reward/job/rank/office tickets. Different aspirations and choices produce distinguishable later outcomes, no forced family career or estate expense. |
| Meaningful lineage | Run `node scripts/check-generation-matrix.mjs 90 3 4 <report>` (actual flows across 90 era/profile combinations) as available, and targeted 5–10 generation cases with mixed species, changing era, natural endings, adoption, debts and family disputes. Count founders, actual playable successors, chain depth, natural endings/no-heir, receipts, protected facts, completed inherited choices and repeated-reward failures; no claim every life reached the intended job or chain length. Record seeds, actual sample sizes and excluded scenarios. |
| Resource budget | Compare same-hardware p50/p95 annual tick, save, succession and novel export times/bytes with 10.2. Keep recent-feed cap; target no >20% p95 performance regression and document any bounded archive compression. Test near-limit save backup/restore, quota fallback, malformed nested archive and interrupted writes, not just an empty fixture. |
| UI and accessibility | Existing `dynasty-family-tree`, `dynasty-selected-dossier`, `succession-heir-card-*`, `confirm-continue-heir-*`, `dynasty-tab-vault/tree/biography`, Chronicle export and My Life agenda still reachable, with existing buttons and Find. Focused browser tests at 320/390/720/960/1280 widths, no overflow, readable allocations, 44px key touch targets, keyboard navigation, explicit confirm/cancel and clear feedback. Never claim device testing from browser emulation alone. |
| Release checks | `npm run smoke`, `npm run build`, age prompt audit, generation smoke and full browser gate. Add focused `legacyHandoff.test.ts`, `legacyMemory.test.ts`, `legacyContinuity.test.ts`, `legacyOwnership.test.ts`, `scripts/check-legacy.mjs`; run with existing `familyRealism.test.ts`, `dynastyLegacy.test.ts`, `dynastySuccession.test.ts`, `bloodlines.test.ts`, `infiniteLives.test.ts`, `generations.test.ts` and save recovery tests. Collect exact results before announcing release. |

## Inspiration and differentiation

- **BitLife / AltLife:** understandable age-up, character endings and continuing as a descendant; retain accessible choices, but add believable long-term context.
- **Crusader Kings III:** family ambitions, succession constraints, alliances, disagreement between generations. Use the emotional and political consequences, not a mandatory grand-strategy dashboard or a fake claim to historical accuracy.
- **The Sims:** distinct household members, personal desires and a player-directed family; let each generation make its own independent choices.
- **Stardew Valley:** memorable people and a familiar place that changes; apply that attachment to a real local world, an old friend and an inherited home or institution.
- **Animal Crossing:** valued personal objects and spaces. Treat postcards, letters and keepsakes as records of lived moments, not artificial real-world timers or repetitive collection requirements.

This is design inspiration rather than a comparative retention measurement. Galactic Chronicle should stand on its actual strengths: era-specific play, named people, remembered choices and interconnected careers. Do not copy competitors' UI, dialogue or proprietary assets.

**Success criterion:** after three generations, a player can identify one meaningful decision from each life and explain how it changed the next. Every important consequence is traceable to the actual save, each heir can choose their own path, and the family archive remains usable, truthful and isolated.
