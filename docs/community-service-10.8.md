# Enterprise & Community: local-service contract (10.8)

The existing settlement project and durable local-market infrastructure are the
single source of progress and consequences. No additional civic currency,
career grade, authority title, institution ownership or wage is created.
There are four project kinds (clinic, school, market, housing); the current
local need selects available proposals. Existing NPC stewards can independently
initiate improvements, and lawful public work continues if the player declines.

| Role | Action | Household | Public materials | Result |
| --- | --- | --- | --- | --- |
| Independent visitor/resident, adult | Propose | 1 AP, no cash | One explicit 180-credit materials grant | Opens actual local project; progress zero |
| Volunteer, age 16+ | Help | 1 AP, no cash | None | Up to 16 progress from labor |
| Adult donor | Contribute | 0 AP, 180 cr prorated to work needed | No grant spend; donation pays materials directly | Up to 22 progress |
| Actual local civilian institutional employee | Service shift | 1 AP, no cash | 6 credits per progress | Up to 18 progress |
| Actual local civilian manager (civilian line rank 4–5) | Coordinate | 1 AP, no cash | 6 credits per progress | Up to 22 progress |
| Participant, 16+ | Decline | 0 AP, no cash | None | Quiet route; no further project involvement that year |

A job must be an actual currently held catalog civilian appointment, with an
open employment history entry, active employer on the current planet, matching
civilian line and specialty, and era/age eligibility. Clinic work uses medicine;
school uses research; market uses lawful trade/agriculture/finance/logistics/
forging; housing uses engineering/service/hospitality. This deliberately does
not pretend a worker in an unrelated job controls local resources, a manager
holds a political office, nor a state institution is owned by the player.
Nonmatching jobs may still use independent volunteer/donor routes. Existing
local permits, siege relief rules, isolated posts and decision blocks apply.

## Public allocation and receipts

The simulated local project budget is **not the personal household balance,
employer/company treasury or sovereign treasury**. It begins at 180 materials
credits; old projects get an explicit initial grant only when first observed
after upgrade. Each eligible annual project advance adds a bounded grant:
216 casual / 180 standard / 144 hard / 108 survival, minus up to 60 local
severity adjustment (minimum 48), with cash balance capped at 360. The year's
ordinary community progress also consumes six public credits per realized
point. A project closes only on its later annual settlement; its unused public
materials budget returns to the programme, never to the player. Harder
difficulty thus reduces available public materials without extra household debt.

The persisted project envelope reconciles initial + allocated - spent = balance.
A successful participant action records exact positive household expense,
AP, public opening/spend/closing, progress before/after, original owner,
era, location, project start, role and actual job/employer where relevant.
The bounded journal retains 72 most recent participant actions and 24 most
recent structured project closures, including returned public balances.
A bad imported budget cannot reset to an unearned fresh grant; malformed
receipts are omitted. Migration keeps pre-upgrade lifetime totals, which are
not relabelled as individual owner contributions. A successor inherits real
public infrastructure and recorded source identities but not appointments;
their own eligibility is evaluated afresh. Project grants serve the same
public improvements which already affect the canonical local-market quote.

settlementView previews the original choices and new staff/coordinate/decline
choices as exact canonical SettlementTickets. actSettlement recomputes
them, checking life, year, location, project start and progress, appointment
and history length, actual resource state, controller, permit, siege and
difficulty snapshot. No rewards or ledger mutation on rejected tickets.
UI confirmation must preserve the quoted ticket, not substitute a new one.
Busy/dead/detained states are blocked. Declining has no penalty or pay.

## Expansion contract

Future civic campaigns can add kinds/material requirements through the
existing settlement architecture and these receipts, not another progression
system. Any new office, corporate payroll or treasury transfer must first
prove canonical authority and reconcile its own ledger separately. This
release supplies a bounded local institution simulation, not a whole
municipal governance system. Tests use actual 15-era jobs, real hire and
promotion APIs with explicit proof/tenure fixture for manager route, independent
volunteer and donor, annual settlement, migration and successor receipts.
These tests establish accounting/eligibility, not human enjoyment.
