# 6.2 · The Lantern Inquiry

At age 18, open **My Life → Infinite Lives → Inquiry**. You can start on an existing timeline. Civilians can investigate without a fleet, a squad or a previous rescue. A safety certificate says the alarm worked. The night shift says it never rang.

## Build your case

Pick two different leads in separate years. Each lead costs one action. Once you start, the year-end preview can take you back to the case. There is no deadline.

| Lead | Evidence | What changes it |
| --- | --- | --- |
| Witness | 1 point | Worth 2 if you rescued passengers at Lantern Station. The manifest determines who speaks. |
| Recorder | 2 points | Recovery costs 250 credits. Logistics officers and players who saved the engineers get it free. |
| Freight bill | 1 point | Worth 2 if Hearth Quay ended in a community buyout. |

A later rescue cannot rewrite an earlier statement. A civilian with no connections can still reach three points by recovering the recorder.

## At the hearing

In a later year choose a statement, then confirm it for one action. You can leave before confirming without spending anything. The board rules the following year.

| Filing | Result |
| --- | --- |
| Testify in public | Requires at least 3 points. Names become public. Save 15% on travel for this life. It combines multiplicatively with Navigator, subject to the normal 25-credit minimum. |
| Redact the names | Send the evidence privately to repair crews. Gain 8 morale. |
| Take the settlement | Seal the report. Receive 1,600 credits and lose 8 morale. |

Return to Inquiry to read the ruling. The Chronicle records your sources, filing and result. After the ruling, the next playable heir receives a family copy through either succession route. Donate it anonymously for 5 morale or sell it for 500 credits and lose 3 morale. The travel pass expires with the original holder. The heir may investigate independently.

## Menu fix and release checks

**Done** in Succession Preview now clears its visibility flag. The navigation group also handles Escape. Buttons and the drag handle no longer start competing swipe gestures.

Run `npm run lint`, `npm test` and `npm run build`. The [inquiry tests](../src/engine/lanternInquiry.test.ts) exercise legacy saves, yearly progression, outcomes, fares and both handovers. The [browser checks](../scripts/check-reimagined.mjs) use isolated profiles and synthetic saves for the case and repeated menu exits.
