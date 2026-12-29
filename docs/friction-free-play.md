# 9.5.3 — Friction-free Play

This follow-up to the [9.5.2 player-experience audit](player-experience.md) focuses on repetitive interactions. It does not add a new progression gate, alter career eligibility, or require a previous saved character.

| Observed friction | Repair |
| --- | --- |
| Age Up from Company HQ disconnected the player from their chosen activity even for a quiet year. | Preserve the active hub, subtab and scroll position. Mandatory events, era transitions, career milestones, election resolutions and surprise engagements still surface in My Life. If incarceration makes a hub unavailable, route to My Life. Choose **Game menu → After Age Up** to prefer returning there every year. |
| The fresh-adult career registry displayed hundreds of mostly locked jobs. Filters could leave an empty or misleading preview. | **Available now** starts with only real eligible jobs, ordered by tier first. **All roles** deliberately exposes future careers and requirements. Search visibly reflects its current scope; clear text and reset filters separately. Other eras switch to explicit, read-only previews. |
| Tapping a stat-check result inside a decision could open a separate help sheet instead of selecting the option. | The entire decision card is one button. A separately located **How Fail-Forward works** control explains odds. Numeric keypresses behind help cannot choose an event, key repeats and modifier shortcuts are ignored, and Find cannot cover a mandatory dialog. Keyboard navigation honors the same visible age/stage tabs as touch. |
| A declined promotion was offered again every year even if it was the same assignment and same eligible branches. | Explicitly snooze the alert for three years. New eligible branches and new assignments are not suppressed; direct promotion eligibility is unchanged. The current-role promotion action remains available. |

Validation: see the regression script [check-playthrough-polish.mjs](../scripts/check-playthrough-polish.mjs), which uses independent browser storage, a fresh adult and disposable scenarios. Cover, unfolded portrait and unfolded landscape dimensions are browser approximations, not physical Fold hardware.
