# 6.0 · Infinite Lives

Open **My Life → Infinite Lives** or search for **Infinite Lives** in Find. Existing lives can start immediately.

## Try Two skies

1. Choose **Two skies** and open Lookout from the gold aperture on My Life.
2. Save a view. Travel to a second world and save another. Both postcards need to stay in the album until you claim the award.
3. Open Infinite Lives again. Take **1,500 credits** now or reserve **3,000 credits** for the next person you play in this family. You get one award per life. The choice is final.

You can switch goals freely before claiming an award. Progress comes from your current save. You can also pursue three strong living relationships, a tier 4 career, three military victories, a public Horizons discovery or 50,000 credits on hand.

## Pass it on

Continue as a child or choose a successor through the Dynasty Vault. Open Infinite Lives in the next life to collect the grant once. This is separate from your will. It expires if the next heir never collects it. The new character has their own goal and personal travel album. The family history keeps the last twelve handovers, including ages, dates and what each person chose. The final dossier shows the family record too.

Children keep their actual age, including in long-lived families. Check an older heir's age before continuing. They may already be near the end of their species' lifespan. Campaign difficulty, history, event frequency, instability and Ironman carry forward to a child. Starting bonuses and scoring challenges do not restart.

## Survive a hard year

Below 30 health, spend one action in Infinite Lives once per year to gain 12 health or reach 32, whichever is higher. Rest leaves injuries in place. Visit the Med-Bay for treatment. Resolve pending decisions first. Awards and rest are unavailable in prison or during scored challenges.

When health is below 30 at the annual accident check, the risk is 0.7% on Casual, 2% on Standard and 3.5% on Survival. At 30 or more, Casual and Standard skip this check for the first four birthdays. Survival and challenges retain the original risk. Jobs, battles, events and aging have separate risks.

Ordinary random events avoid the four most recent draws when alternatives exist. A small pool can repeat. Crises, historical transitions and story follow-ups keep their own schedules.

## Regression checks

Run `node --import tsx --test src/engine/infiniteLives.test.ts src/engine/generations.test.ts`. The latter runs seeded campaigns from birth, handles decisions and career changes, adopts children, reloads saves and continues through succession. It reports decisions, repeats, grant claims, maximum sampled save bytes and 95th-percentile annual tick time. Timings vary with hardware. The Chrome check in `scripts/check-reimagined.mjs` plays Two skies through a paid flight and reload.
