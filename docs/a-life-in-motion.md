# 6.3 · A Life in Motion

On **My Life**, read the plan under your character’s portrait. Tap **+1 Yr** to let the year pass. You can play this way without picking an activity. Your character might join a festival, spend an afternoon with the squad or follow a witness’s lead. You see what happened next year. The Chronicle keeps the entry.

## What happens on its own

Auto is on for new and existing ordinary lives. The plan updates as you play. At the end of the year your character can take one free activity or use one action point that would otherwise expire. Auto never spends credits, starts a business, chooses a contract, orders an evacuation or files testimony.

- Rest when health is critical. An injury can still need treatment.
- Keep a promised visit if you have time. A family grant comes through once.
- Practise a youth drill or a safe skill, call loved ones or take a reliable shift in an existing vocation.
- Prepare for service, stand down after a difficult posting or meet a retired squad.
- Save a postcard on a new world while pursuing Two skies. Join a free festival or follow a safe route.
- Gather free Lantern evidence when eligible. Automatic collection leaves a second lead for you if taking it would block public testimony.

You can spend your actions yourself first. With no points left, only free activities can happen. Urgent situations can interrupt the plan. Scored challenges, detention, transit and blocking decisions do not run it. Smart Years and Fast Forward keep their separate rules.

## Decisions in the story

A friend asks for help. A bid arrives for your company. The council wants your vote. Read the offer and respond directly on My Life. The arrows show other current moments. Deadlines come first. Advancing can cost you an unanswered appointment, vote or port order. You can let ordinary invitations pass.

For example, a rescue at Lantern Station changes who can testify. When a crew is rescued the recorder is free, so you can advance through two years of evidence without reopening the investigation. You still choose what to tell the board. Your next heir can decide what happens to the file.

## Manual play

Switch **Auto off** on My Life to restore manual turns and the year-end reminder screen. Your choice stays with the save and carries to the next heir. Expand **Activities, goals and records** to inspect evidence, pick a different goal or replay a timeline. **Find** still opens individual activities. Detailed tasks like flying a battle, choosing a route or customizing your house remain available in their own screens.

## Implementation and verification

[Annual planning](../src/engine/lifeFlow.ts) runs only on a normal single-year turn. [Story options](../src/engine/lifeStories.ts) call the existing systems. [My Life](../src/components/LifeStory.tsx) shows current offers and the previous year’s activity. [Tests](../src/engine/lifeFlow.test.ts) cover older saves, age and action limits, evidence, generations, enterprise and council choices. The browser checks cover inline responses, advancing from Career, mobile layout, reload and manual reminders.
