# 8.3 · A Life Worth Living

## Play a year from My Life

Start in **Your year**. Deadlines come first. Personal mail and returning workplace stories follow. Use the arrows or jump straight to any listed moment, including stories beyond the first three. You can reply on the spot. Open **In your Chronicle this year** to revisit what happened.

**Auto** controls how you use spare time on **+1 Yr**. The preview updates after you act. Switch Auto off to keep control of your remaining action points (AP). Both modes show the same decisions. The detailed management screens remain available.

## When you have 0 AP

Open **Free activities** through Find, Quick Actions or the AP panel in your vitals. Choose a contact to see their latest memory and talk. If you have an urgent decision, finish it first.

| Activity | Annual allowance in a normal life | What happens |
| --- | --- | --- |
| Compliment, deep talk, argue | Once each per person | You both remember the interaction. A deep talk can end estrangement. |
| Family call | One call across all screens | Catch up with your contacts. This uses your existing free check-in. |
| Make a keepsake | One gift from age 5 | Gain up to 6 affinity. A friend can write back next year. |
| School strategy club | One game from age 6 to 17 | Practise strategy and spend time with a peer if one is available. |
| Community game night | One game from age 18 | Play for free without stakes. |
| Rest at home | One rest while below full health | Recover up to 8 health. An injury still needs treatment. |

The same allowances apply from the detailed screens. Buying a gift still takes 350 credits and 1 AP. A Med-Bay patch takes 250 credits and 1 AP and treats an injury. Work shifts, loans and other substantial activities still cost AP. Free choices preserve any overtime action you earned. Repeating the same conversation with different people gives smaller rewards.

Older saves load with the new options available. Saving and reopening a life preserves the allowances you used. A birthday resets them. Challenges keep their existing costs. Unlimited-action sandbox lives can repeat conversations.

## Release checks

The [relationship tests](../src/engine/personalMail.test.ts) cover 40 combinations of age, AP, affinity and credits. The [year tests](../src/engine/yearChoices.test.ts) cover the 10 age-17 hobby cases, medical care, yearly limits and the order of decisions. The [browser checks](../scripts/check-reimagined.mjs) exercise a saved life at 320, 390 and 1280 pixels. Run `node --import tsx scripts/check-lifetimes.mjs 1000` to simulate 1,000 lives across the eras.

The new alternatives cover conversation, gifts, hobbies and recovery. Other eligibility rules still apply. School progression and profession-specific assignments remain on the roadmap.
