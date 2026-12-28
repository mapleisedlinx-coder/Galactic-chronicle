# 9.4.1 — Life in Focus

## Age locks

Independent faction pledges retain the existing minimum of 14. An era transition affecting a younger child shows a single family/guardian-led route rather than political, military or survival-risk choices written for adults. Existing household affiliation survives where it still exists in the destination era; otherwise the guardians arrange civilian protection. Legitimate existing youth training may carry forward only when valid in the new era. The player does not choose an adult allegiance or posting. Explicit family-approved Jedi recruitment is available only within the authored age, Force-sensitive and era restrictions: the dynamic age-four induction and the legacy Clone Wars family seeker (ages four through twelve).

Event choice access checks apply to authored age ranges, choice-specific age gates, outcome-assigned jobs, political authority, independent travel and other adult choices. Direct resolver checks use the same access rules as the UI, including keyboard input. A minor stuck with only age-locked choices can let their guardians handle the event without spending resources or making a personal commitment. Normal youth study, family, friendship and age-appropriate activities are retained. Additional locks protect stale or invalid adult career, governance, relationship, property, household and military action paths.

## Foldable navigation

The UI responds to viewport shape, not the manufacturer's model string. The Fold8 official Canadian reference describes a 5.5-inch 10:16 cover display and a 7.6-inch 4:3 inner display. The six browser test profiles are 320×512 (narrow minimum), 360×576 (cover), 720×960 (unfolded portrait), 960×720 (unfolded landscape), 800×600 (compact landscape), and 1280×844 (desktop). CSS viewport dimensions can vary by Android density, browser and system UI.

- Compact cover screen puts Continue Life in reach and prioritizes scoped Find above secondary notices.
- Unfolded portrait uses a compact combined navigation/year dock and more usable local menu cards.
- Unfolded landscape offers a persistent side rail and preserves vertical reading and interaction space.
- Navigation controls support 44-pixel touch targets and keep the active hub, local section and Find state across resize. The Sections jump focuses and scrolls to the real local menu without creating duplicate navigation state. Chronicle remains History and Story Maker only.

Capacitor generates the Android project in CI. The workflow enforces a resizeable MainActivity with no fixed orientation and configuration changes for orientation, screen size, smallest screen size, screen layout and density. This complements live WebView layout changes; the browser viewport test is not proof of physical Fold device behavior.

Samsung reference: [Galaxy Z Fold8 lineup launch](https://news.samsung.com/ca/samsung-introduces-all-new-foldable-lineup-galaxy-z-fold8-ultra-fold8-and-flip8), [Fold8 display overview](https://news.samsung.com/ca/galaxy-z-fold8-is-designed-for-your-favorite-content-heres-why).

## Free actions and disclosed costs

Holo-Spin is once per year and never consumes or requires AP; the stake is 0 credits for under-18 and low-funds characters, with explicit credit risk when applicable. The Quick Med-Bay annual check heals 16 health and can cure one active illness without spending AP. Youth and low-funds checkups have no credit fee; an adult with adequate credits pays the existing quoted fee (6%, capped at 450 credits). The annual cap prevents unlimited zero-AP healing. Emergency Bacta treatment is a distinct paid service with its original AP and credit price. AP and credit expenses are disclosed separately, including actions that waive only one cost. The label audit reviewed 47 daily activities (27 zero-credit but AP-consuming), 25 recreation games (16 zero-credit but AP-consuming), 56 planetary actions, 34 heritage actions, four wellness activities, eight adult outings, four hustles and 18 workplace story choices. Costs are not arbitrarily waived for intentional paid activities; the displayed quote now distinguishes an AP waiver, a fare or entry fee, and a truly free action. Free means no charge to either resource; unavoidable or possible consequences must be distinguished from an entry fee.

## Verification

The automated release suite includes all-era event and transition age matrices, dedicated Age-2 browser checks, six responsive viewport tests, and actual zero-AP Med-Bay and Holo-Spin UI checks. The simulation matrix extends the prior 9.4 life tests with assertions on every underage event resolution, legitimate guardian transitions, age eligibility of newly assigned jobs and safe guardian observation without resource changes. Fresh seeded 90-life pilot and final [1,000-life matrix report](life-in-focus-results.json) completed, including all 90 era/career combinations: 70,367 simulated years, 9,516 voluntary child-allegiance checks, 198 guardian transitions, 7,797 event-job age checks and 16,000 direct hiring age checks. The independent age-catalog test checks 454 era-event entries at 16 age points, denying 10,137 prohibited options; 213 child historical transition scenarios reject 603 adult political branches. No physical Android device or old-save compatibility audit is claimed.
