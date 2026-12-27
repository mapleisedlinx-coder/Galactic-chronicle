# 8.2 · People Remember

**My Life → Daily Hub → Personal mail** shows messages when someone has something to say. Tap the header to fold the card away. If more than one message is waiting, use **Next**. Replies cost no action points. **Done** dismisses the result. Advancing time will never answer a message for you.

## Try a different life

- **At home**, compliment a parent or have a deep talk. Look for a reply after your next birthday. A gift to a friend or classmate can reveal a hidden compartment. A free family check-in can bring a private follow-up.
- **After an argument**, apologise, establish a boundary or cut contact. Cutting contact costs 10 affinity and pauses personal mail from that person. Choose Deep Talk with them to reopen the channel. Other ways of spending time together remain available.
- **At school**, keep a friend or classmate at 50 affinity or higher as you turn 16, 17 or 18. The closest eligible peer can share a confidence. Your answer follows both of you.
- **In adulthood**, a parent can ask about a new job or a residence you acquired. Look for the actual job title or address. A partner can mark your anniversary. A former partner can change occupations after one and four years apart, even if you never get back in touch.

Open **Relationships & family activities** and expand **Shared memories** under a contact. Each person keeps the 12 most recent recorded moments in this life. A longer story retains its decisions separately. Existing saves start collecting these memories as you play. An heir does not inherit a parent's inbox.

## The landing story contains spoilers

| When you reply promptly | What can change |
| --- | --- |
| 16 | Keep the landing secret or take the credit to the class. The person remembers your decision even if you later rebuild affinity. |
| 19 | Three years after your answer, the academy asks for a witness. A trusted friend can offer a recommendation worth up to 500 credits off your next paid education program. The discount appears in the tuition price and survives an unsuccessful enrollment. |
| 27 | Eight years after the academy decision, a familiar name appears on an evacuation list. Trust opens a route without penalties. Holding the shuttle costs 5 heat and, if employed, up to 10 promotion merit. Relief crews offer another way out. |

Delaying a reply moves the later dates. A sender must still be alive and available. The story works for civilians and service members. Older characters can still receive other mail.

## Who reaches out

Outgoing friends can invite you to watch the sky at 45 affinity, practical ones at 55 and reserved ones at 65. Invitations are considered every third birthday starting at age nine. Friends can also meet independently through a film project. Backing one director can strain their friendship. Both contacts remember the outcome.

There are 12 different birthday conversations from age 6 to 100. Each needs an available sender who has not already sent a birthday note. Most stories run once per contact. A fresh argument after a resolution can start another conversation. Personal mail waits through critical decisions and prison and is inactive in challenge lives.

## Verification

- The [focused suite](../src/engine/personalMail.test.ts) replays the 40 compliment, talk, argument and gift configurations from the 8.1 study. It checks for a recorded interaction and a specific follow-up, separately from unrelated messages. These are controlled cases, not player success rates.
- Run `npm run smoke` for the release checks. Run `npm run build` then `node scripts/check-reimagined.mjs` with Chrome and playwright-core available to check touch targets, saving a reply and closing the receipt.
- Run `node --import tsx scripts/check-lifetimes.mjs` for 1,000 simulated lives across the 15 starting eras. Optional arguments select the count and starting index. The runner resolves events, answers up to one letter per year and checks the inbox after periodic save migrations. It does not model normal player behaviour or execute another game.

The broader timeline, general social action costs and alternatives for blocked activities remain planned for 8.3.
