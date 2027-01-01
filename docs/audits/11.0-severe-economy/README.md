# 11.0 audit follow-up: severe personal economy and historical wealth

## Scope and reproducibility

This is targeted current-version validation, not a replacement for either official historical audit. The frozen 10.11 founder evidence is [15,000 actual founder endings](https://github.com/mapleisedlinx-coder/Galactic-chronicle/blob/a2a9a5cef9e31b12562f6573d487daf48c3c1fd7/docs/audits/gc111-final-15000/README.md); the [12,652 processed career routes](https://github.com/mapleisedlinx-coder/Galactic-chronicle/blob/7ac20a1aae0da450459d5659599850f1f56e8500/docs/audits/gc111-phase2-final-12652/README.md) are separate. The founder audit recorded 4,824 historical wealth-peak undercounts in that older source. The current source has separate corrections, and we do not attribute all those old undercounts to the new defect below.

Current baseline: merged main `13bd4e8d6a048617c8ba0eb08c41cd039744e61a`. Isolated correction: `ab00f2f2edc11afd0917cbf97f05bd272656acef`, independently cherry-picked and exercised in the integration working copy at `100376b`.

The targeted test file `src/engine/severeEconomy110.test.ts` was executed as:

~~~sh
node --import tsx --test src/engine/severeEconomy110.test.ts
~~~

Result: **3 of 3 tests passed** (two four-difficulty matched fixture families, one transaction/peak regression). Actual ordinary engine APIs execute the deeds, note, bankruptcy, job, work duties, annual settlements, and save migration. A disclosed synthetic starting wallet and deterministic random stream intentionally hold fixture circumstances stable. These are neither new organic founder lives nor a representative population estimate.

## Mixed debt, property ownership and active recovery

All four matched Old Republic human adult fixtures began with two genuinely bought residential deeds, an actually issued 5,000-credit note, and a controlled signed opening balance of −12,000 credits. Three actual annual deficits establish history for an eligible filing. Selling the spare deed:
- realizes its actual quoted proceeds, protects the primary home and invalidates the stale filing quote;
- permits a fresh filing only under the actual means test;
- preserves remaining principal, applies documented partial overdraft discharge, and produces no cash payout;
- does not allow immediate refiling or a restricted merchant note.

Each fixture then took a genuine civilian appointment, performed real career operations, used actual annual settlements and where legal, earned career progress. Within at most eight post-filing working years:

| Difficulty | Closing signed credits | Remaining note principal | Successful job operations |
|---|---:|---:|---:|
| Casual | 4,817 | 2,000 | 6 |
| Standard | 11,058 | 2,250 | 9 |
| Hard | 4,242 | 2,925 | 18 |
| Survival | 1,947 | 3,375 | 24 |

All four reached positive liquidity in this bounded fixture, but still owed money; the primary home survived. Different operation counts and annual stopping times mean these are not fixed-horizon comparative wealth estimates. Opening plus actual annual lines equals closing to the cent, and the credit-book principal and transaction receipts reconcile. Save migration retains signed cash, protected debt and recorded peak.

## Extreme historical shortfall: bounded relief, not a shortcut

Old frozen founder case 13606 had terminal signed cash of −23,681,979. We deliberately used this numeric value as a controlled current-version adult opening **without replaying or claiming to repair the original life trajectory**. Three actual negative annual settlements took each fixture to approximately −36.02 million. The first legal filing partially discharges the original seasoned amount, not all debts. A protected balance gets the two-year interest grace; after that, capped covered interest depends on the positive disposable budget. Six actual employed working years elapsed; no note or cash payout was invented. Refilling before the five-year cooldown was denied. A second verified filing was then lawfully possible.

| Difficulty | Approx. signed balance after first filing | Approx. signed balance after second filing |
|---|---:|---:|
| Casual | −21.81m | −8.676m |
| Standard | −24.18m | −12.041m |
| Hard | −27.74m | −18.011m |
| Survival | −30.11m | −22.567m |

The exact quoted discharge, applicable policy cap and transaction identities are asserted in the regression; the values above are rounded to the supplied diagnostic precision. Remaining debt is substantial in every case. This demonstrates a lawful bounded path to improvement, not a guarantee of eventual full repayment, financial success or easy wealth in every possible life. Annual forecast and settled debt-interest lines reconcile; the grace, configured cap, 25%-of-positive-disposable constraint, zero-disposable case and fresh filing cooldown are separately asserted.

## Newly confirmed current bug: missing intrayear property-sale peak

`src/engine/realEstateHousehold.ts::sellOrTerminateProperty` previously credited the actual legally owned deed's sale proceeds but omitted the historical peak update. The witness buys two genuine deeds and starts from a disclosed later wallet checkpoint (24,000 credits, historical peak 25,000). Actual lawful spare sale realizes 4,200, taking the wallet to 28,200. The character subsequently genuinely buys another deed in the same year, spending below the intermediate high. Annual settlement alone cannot reconstruct the lost peak.

RED: restoring the exact baseline `13bd4e8` transaction implementation while retaining the regression, then running the test with `--test-name-pattern='actual deed sale records'`, failed with exit 1: expected 28,200, recorded 25,000.

GREEN: the candidate records `Math.max(state.peakCredits, state.credits + saleProceeds)` in the owning transaction, without changing proceeds or the signed balance. Actual same-year repurchase, annual settlement and save reload preserve the observed high. An already higher historical maximum remains unchanged (90,000), a signed negative sale does not mint or clamp cash, and a second sale of the removed deed fails closed. The three focused tests passed together in the integration working copy.

## Standing regression contract

Keep this focused witness in the ordinary suite, rather than relying on aggregate simulation counts for transaction-level fidelity. Future versions should preserve:
1. Strategy: lawful earned income and recorded property disposal, not injected earnings or free cash from bankruptcy.
2. Severity: partial discharge, actual remaining principal, interest and borrowing consequences, cooldown and means restrictions.
3. Recoverability: lawful action paths, exact cent-level receipts, capped eligible interest and a second chance; do not promise all debt will be repaid in a finite life.
4. Truthful history: update the owning signed transaction when an actual positive cash peak is achieved; same-year spending, annual boundaries and reload must not lose it.

No official pinned source, seeds, ordered receipts or findings were changed. Broad CI/publication remains the integration owner's separate release gate.
