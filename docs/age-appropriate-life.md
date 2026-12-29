# 9.5.5 — A Life at the Right Age

The age-zero artisan sponsorship was not an ordinary event. The planetary Trade Fair Dispute archetype generated a three-chapter civic storyline for every character, regardless of age, and accepted its choices in the engine. Merely disabling the button would not fix it.

## Rules and player experience

- **Age 0–2:** caregiver-led nursery, family droid and window scenes; infant provisions, family care and gentle play. No independent conversation, commercial sponsorship or adult arrival decisions.
- **Age 3–5:** simple play, family outings from age five, and storybook activities. Paid choices explain family or allowance context.
- **Age 6–15:** schooling, supervised projects, age-appropriate pocket-money work from ten, cultural events, and existing Jedi training milestones.
- **Age 16–17:** ordinary solo travel, age-eligible employment and training remain possible; arrival scenes use lawful public routes. No adult leisure, high-risk wagers, sponsorships, covert diplomatic dispatches or estate contracts.
- **Age 18+:** the complete planetary storyline, adult arrival branches, business/civic choices and adult leisure are available, subject to their normal costs, cooldowns and prerequisites.

Keep local standing, household traditions, historical broadcasts and cultural world facts available during childhood. Named festivals remain part of the world economy, while the family-facing activity uses safe public festivities. Real, permitted childhood education and historical transitions stay in the game.

## Annoyance fixes

- Age-restricted mixed-event branches are absent from the choice list rather than dangling unusable offers. Numeric shortcuts follow the *visible* order. Skill and credit locks remain informative.
- Invalid planetary story and arrival choice IDs fail without falling back to the first button. A pending decision prevents optional chapters and other offers from executing.
- Adult event contracts, paid wagers, forged checkpoint papers, covert faction dispatches, commercial sponsorships, political lobbying and estate promises have explicit age rules.
- Informational world cuisine is not a recommendation to drink. Family meal titles and outcomes explain that the household provided the meal, preserving the displayed credit cost and 0 AP. Teen festivals no longer invite a bet.
- Childhood salvage and school activities use supervised, lawful contexts. School-age setbacks remain meaningful; an unwanted bet can be declined without paying a fee.
- Freight boards no longer advertise cargo the character is too young to carry or destinations their current hyperdrive cannot reach. Stale unreachable contracts are blocked at signing.
- Younger Living Galaxy contacts do not award career promotion merit from childhood rivalries.

## Regression coverage

- `src/engine/ageAppropriateMoments.test.ts` checks all 178 planetary profiles at each age through 17, including 9,612 rejected storyline choices; exact artisan sponsorship is available on 10 matching worlds at 18. Both invalid IDs and pending arrival/story conflicts are tested.
- Fresh infant scenes, alcohol-free meals, youth arrivals, and visible versus executable authored/credit-risk choices are checked across the atlas and eras.
- `scripts/audit-age-prompts.mjs` samples 15 eras × 18 ages × 6 seeded starts (1,620 state snapshots), with seven event-selection rolls each, recording annual daily scenes, life agenda, opportunities, and event branches.
- `scripts/check-age-locks.mjs` visits the actual mobile interface for age 0, 17 and 18 on Umbara, including the real artisan offer at 18. It also verifies the two-year-old guardian-only historical transition and keyboard protection.
- Full release smoke, lifetime testing and GitHub's device-layout/browser and Android build gates remain required. No old user saves are required by this release.
