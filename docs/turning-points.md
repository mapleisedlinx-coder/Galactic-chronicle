# 8.8 · The Butterfly Effect

## Try a story

Give a friend a handmade keepsake on **My Life**. On your next birthday, look for **The hidden frequency** in **Your year**. Read the names on air to bring families together or keep a recording and follow a set of coordinates. Six years after you reply, the public broadcast leads to a radio station and the recording leads to a courier cache.

Expand **The Butterfly Effect** beneath the free activities to trace each story to its first choice, see the next age or jump straight to a decision. This history stays with your character as older Chronicle entries roll off. Your story can change if a friend dies, becomes estranged or loses contact with you.

## What starts a story

Each row starts once per life, from the first qualifying action after updating. Years in the last column count from your reply. Take as long as you like. Waiting moves the second decision later.

| Story | What to do | First decision | Second decision |
| --- | --- | --- | --- |
| The last piece | Play school strategy club at age 6–17 | 2 years later | 5 years later, at age 18 or older |
| The hidden frequency | Give a paid gift or make a keepsake | 1 year later | 6 years later |
| A door left open | Argue with a contact | 1 year later | 4 years later |
| Off the record | Answer the school landing confidence in Personal mail | 5 years later | 9 years later |
| The spare key | Buy or lease a property | 1 year later | 5 years later |
| The other signature | Resolve a workplace story choice | 3 years later | 6 years later |
| Channel nine | Finish a Frontlines sortie, including a withdrawal | 2 years later | 8 years later |
| The sealed manifest | Answer a faction dispatch | 2 years later | 5 years later |
| Two versions of home | Survive an era transition | 4 years later | 10 years later |
| The unnamed witness | Make an event choice that schedules a Decision Ripple | 5 years later | 7 years later |

Replies are free. Auto never answers them. Finish urgent decisions first. The stories wait during detention, transit and active battles. Challenge lives are excluded. You can revisit a recent reply in [Timelines](butterfly-effect.md) when branching is enabled and you have a free save slot.

### From school to a job

Choose **Teach the sacrifice** and later **Run the drill together**. A successful job application can use your club reference once for up to 12 promotion merit. Eligibility still applies. A rejected application or full merit meter leaves it available.

### What your heir receives

Your most recently completed story is selected by default. **Pass this story on** selects a different ending and keeps it selected. Your heir receives that one story and an object tied to it. Starting at age 12, they can decide what to do with it. Both continuing as a child and creating a Dynasty Vault heir support this choice. The next generation starts its own stories and earns its own references.

## Development and checks

[Record and migration](../src/engine/turningPoints/record.ts) keep at most ten stories and one inherited memory per character. Store the cause when its action succeeds. [Scenes](../src/engine/turningPoints/scenes.ts) use the original choice and the current life to build replies. [Decisions](../src/engine/turningPoints/decisions.ts) calculate capped outcomes and supply [Your year](../src/engine/yearAgenda.ts) with replayable choices. [Family records](../src/components/TurningPoints.tsx) display the result.

Run `npm run smoke`, then `npm run build` and `node scripts/check-reimagined.mjs`. The [focused tests](../src/engine/turningPoints/decisions.test.ts) cover both answers at each stage, late responses, succession, branching, save migration and repeat claims. Run `node --import tsx scripts/check-lifetimes.mjs 1000` for a broader simulation. It plays school strategy club, tries a gift, answers at most one turning point per year and checks the record after save restores. The simulated choices are test inputs.

## What comes next

The [development roadmap](../Comprehensive%20Upgrade.md#next-steps-after-88) lists the remaining work. Players can open **What’s New → What’s next** on the title screen. Keep that summary in [release notes](../src/data/release_notes.json) aligned with the roadmap.
