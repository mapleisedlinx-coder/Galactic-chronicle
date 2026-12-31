# Signed financial settlement follow-up (10.12)

Independent boundary audit on the combined 10.12 runtime (original reproduction `4a3fb151a00a0019740a4435549b6dcb938fd7ed`). The signed-correction check uses an adult character built by the actual engine and deliberately sets a boundary cash balance; it does not claim these balances or controlled source fixtures were obtained by playing an entire life. Each result uses the real session factory/action/outcome resolver. The military appointment is actually accepted through the job resolver.

| Actual outcome | Opening cash | Prior closing | Correct closing |
| --- | ---: | ---: | ---: |
| Lost tactical Senate showdown (existing loss cap; no available cash) | -741.25 | 0 | -741.25 |
| Actual splinter containment (no financial delta) | -741.25 | 0 | -741.25 |
| Affordable cargo convoy, actual net loss -1,320 | 360 | 0 | -960 |
| Legacy table caught with an actual -225 fine | 150 | 0 | -75 |
| Live Kessel table caught with an actual -225 fine | 150 | 0 | -75 |
| Generated rival chapter failed, actual -550 cost | -741.25 | 0 | -1,291.25 |
| Legitimately hired civilian pilot, actual military retreat (bounded cost 0) | -741.25 | 0 | -741.25 |

The tactical showdown additionally used a negative opening as a *positive* reported loss delta due to an inverted `Math.min` calculation; the correction bounds loss to nonnegative available cash, then preserves the signed balance. A paid loss remains bounded to actual available credits (50 available -> 50 loss). Other fixes post exactly the existing advertised net result and do not change prices, eligibility, odds, action points or intended repair/extraction limits. Underworld smuggling and side-hustles denied negative openings in the actual engine (including the nominally free convoy); no evidence supports removing their existing affordability gates in this patch. Circuit racing's current entry gate requires actual full known upfront cost before settlement; no independently reproduced signed-balance loss there.

Reproduce all seven checks and the denied underworld actions in the corrected checkout:

```sh
node --import tsx scripts/check-signed-credit-clamps-112.mjs
node --import tsx --test src/engine/signedSettlement112.test.ts
```

These are deterministic controlled finance cases, not Android or market success claims. They complement the independent 60 adult windows, 2,387 annual receipt pairs, 1,803 actual pooled spouse settlements, 165 repeat retirement attempts and 308 company annual receipts on the integrated 10.12 baseline.


## Additional controlled organic authority checks

The independent authority pass uses actual catalog T3/T15 normal appointments with matching open career rows and lawful age. These are explicitly mature controlled fixtures, not purported naturally earned promotions.

| Actual outcome | Opening cash | Prior closing | Correct closing |
| --- | ---: | ---: | ---: |
| Actual paid subordinate recruitment, zero-cash successful direct order | -741.25 | 0 | -741.25 |
| Same actual subordinate's zero-cash annual standing duty | -741.25 | 0 | -741.25 |
| Actual eligible organic supremacy acknowledgment, -2,500 pushback cost | -741.25 | 0 | -3,241.25 |

The existing role/age/authority, actual recruitment fee, duty AP/merit and declared reaction remain unchanged. The bounded scenario pilot cannot use these organic command powers; its own public account is separate. Only the actual signed household posting is corrected.

```sh
node --import tsx scripts/check-signed-authority-clamps-112.mjs
```
