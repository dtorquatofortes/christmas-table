# The Christmas Table

A five-minute, mobile-first browser game about who really pays tax in the UK — and why the
rules, not the people, decide.

Built as a working vertical slice: the full flow plays end to end. Copy, guests and figures are
all editable without touching the game logic.

---

## Run it

Double-click `index.html`. That's it — no build step, no dependencies, no server needed.

To host it, upload the `docs` folder anywhere that serves static files (Netlify, GitHub Pages,
your own site). To embed it in an existing page, use an `<iframe>` sized to about 470 × 800.

> Opening from `file://` works because the scripts are plain `<script>` tags, not ES modules.
> Don't convert them to modules without also serving over HTTP.

---

## What is built

| Step | What happens |
|---|---|
| 0 | Title screen. Candles stand unlit on the table. |
| 1 | The player guesses each guest's effective tax rate with five sliders. Names, roles, income source and size are shown, so the guess is informed. Candles preview the guesses in cold blue-grey. |
| 2 | The candles light and snap to the real modelled rates. The player's guesses stay under each name. |
| 3 | "Same money. Different label." Four bars for the next £1 at the top rate: salary, rent, dividends, capital gains. |
| 4 | Dashed "ghost" candles appear: the same money, taxed as if it were all wages. The gap is the story. |
| 5 | Two policy levers redraw the table live: tax capital like income, and apply National Insurance to investment income. |
| 6 | The close: "The rules decide who pays", references and sources, and share. No donation ask. |

Also included: a guest detail sheet (tap any name), a sources and method drawer with plain-language
definitions of the four income labels, keyboard support for sliders and switches, reduced-motion
support, and screen-reader announcements at the key reveals.

## What is deliberately not built yet

- Sound and music. The design calls for a warm room tone and a chord change on the reveal.
- A share image (the screenshot that gets posted).
- Analytics. `APP_CONFIG.analytics` exists but nothing is wired.
- Focus trapping in the overlays. They are keyboard reachable and Escape closes them, but
  tab focus can still leave the dialog.
- Built-in analytics.

---

## Files

```
docs/
  index.html          markup and the room/table structure
  css/styles.css      all styling, layout, candle and snow animation
  js/config.js        share text and stated length
  js/model.js         the tax model — documented, self-contained, testable
  js/data.js          the five guests, the four income labels, anchors, sources
  js/game.js          flow, rendering, interaction
```

### Editing the easy things

- **Share text and stated length:** `js/config.js`.
- **Guest names, ages, roles, incomes, wealth:** `js/data.js`.
- **The four income labels, their definitions and statutory notes:** the `INCOME_TYPES` array in
  `js/data.js` (rates come from `model.js`).
- **Published figures shown to players:** the `ANCHORS` array in `js/data.js`.
- **Source links:** the `SOURCES` array in `js/data.js`.

If you change a guest's income or wealth, the numbers recompute automatically. You do not
need to recalculate anything by hand.

### Editing the tax model

`js/model.js` is a small, commented implementation of 2026–27 income tax, employee National
Insurance, dividend tax and capital gains tax. It answers three questions per guest:

1. **What do they actually pay?** Wages and rent through income tax, dividends through
   dividend tax, gains through CGT, plus employee NICs on wages.
2. **What would they pay if it were all wages?** The same total, run through the employment
   schedule. This is the honest counterfactual — it compares like with like, instead of
   comparing an average rate with the 47% *marginal* headline rate.
3. **What is the marginal rate on the next £1 at the top rate?** The basis of the four-bar
   "same money, different label" screen: salary 47% (45% + 2% NI), rent 45% (no NI),
   dividends 39.35%, capital gains 24%.

It deliberately omits pension contributions, student loans, marriage allowance, gift aid,
employer NICs, Scottish income tax, and — importantly — reliefs such as business property
relief. Omitting reliefs makes the model *understate* the advantage at the very top, so the
direction of the result is conservative.

Run a quick check of every figure at any time:

```
node -e "const fs=require('fs');eval(fs.readFileSync('docs/js/model.js','utf8'));eval(fs.readFileSync('docs/js/data.js','utf8'));console.table(globalThis.GameData.households.map(h=>{const b=globalThis.TaxModel.assess(h,{}),w=globalThis.TaxModel.wageEquivalent(h);return{name:h.name,now:(b.rate*100).toFixed(1)+'%',wages:(w.rate*100).toFixed(1)+'%'}}))"
```

Current output:

| Guest | Pays now | If it were all wages | Gap |
|---|---|---|---|
| Ada — care worker, £14,000 | 2.9% | 2.9% | 0.0 |
| Sam — teacher, £38,000 | 18.7% | 18.7% | 0.0 |
| Marek — shop owner, £87,000 | 25.4% | 29.9% | 4.5 |
| Fiona — landlord, £330,000 | 31.2% | 43.6% | 12.4 |
| Charles — financier, £4.5m | 26.3% | 46.8% | 20.5 |

With both levers on, Charles moves to 45.0% and the gap with a wage-earner falls to 1.8
points. The effective rate rises with income, then falls at the very top. That hump is the
whole game: it is not that the rich pay nothing, it is that the *source* of the income
changes the rate.

---

## The data

The five guests are fictional. Their incomes sit on the real UK distribution and their wealth
is placed inside real ONS wealth bands, but they are not real people.

Every published figure the game shows is real and traceable:

- **GOV.UK (HMRC)** — 2026–27 statutory rates: income tax 20/40/45; employee National
  Insurance 8% / 2%; dividend tax 10.75/35.75/39.35 with a £500 allowance; capital gains
  18/24 with a £3,000 annual exempt amount. Rent is taxed as income, with no NI.
- **ONS** — median household wealth £293,700; top 1% hold the same share of wealth as the
  bottom 50% combined; median household disposable income £39,200.
- **HMRC** — capital gains tax statistics 2024–25; 45% of CGT comes from people with gains of
  £5m or more, who are under 1% of CGT payers.
- **CenTax** — average effective tax rate 37% for the top 1%, 34% for the top 0.1%, 30% for the
  top 0.01%, against a 47% headline rate; £19.7bn estimate for equalising CGT.
- **Resolution Foundation** — council tax takes 4.8% of income from the poorest fifth and 1.5%
  from the richest fifth.
- **JRF** — 14.2 million people in relative poverty after housing costs (21%).
- **YouGov** — 75% support a 1% tax on assets above £10m and 2% above £1bn.
- **Institute for Government** — local authority spending power down 22.6% in real terms,
  2010–11 to 2019–20.

The full source list, with links and dates, is in the game's Sources & method drawer and in
`js/data.js`.

### Things the game deliberately does not claim

- It does not say the rich pay no tax. The top 1% pay 27.2% of all income tax.
- It does not equate the tax gap (£59.2bn) with wealthy avoidance. Avoidance is £0.8bn of it;
  most is small-business non-compliance and error.
- It does not present a single wealth-tax revenue figure as fact. The two levers are labelled
  as CenTax estimates, with the modelling caveat on screen.
- It does not claim one tax change closed a specific library. The local story is not in this
  build.

---

## Design notes

**Why guessing instead of allocating.** Allocating a tax bill is playful but arbitrary — the
player's numbers are invented. Guessing creates a personal result ("I said 45%, he pays 26%")
and keeps every number in the game real. The candles then carry the surprise. The guess is
informed, not blind: each row shows the guest's role, income source and rough size.

**Why the four bars.** A wage-earner and a landlord can both pay the top rate of income tax,
but only the wage-earner pays National Insurance. Dividends and capital gains have separate,
lower schedules. "Same money. Different label." makes that visible before the counterfactual,
using the marginal rate on the next £1 at the top rate (47 / 45 / 39.35 / 24). The screen
labels these as top rates and says averages differ.

**Why the ghost candle.** Comparing an average rate to the 47% headline rate is misleading,
because 47% is a marginal rate. The wage-counterfactual is rigorous: it is the same money
under a different label. That is the argument, made as a picture.

**Why the rate falls at the top.** Charles's income is mostly capital gains, taxed at 24%
rather than 45%. Fiona's income is mostly rent, which is taxed as income. So the chart humps
and then dips. This is not a modelling error; it is the point, and it matches CenTax's finding.

---

## Next steps, in order

1. **Test the argument, not the polish.** Put it in front of five people and ask one question:
   *what did you learn?* If they say "rich people are bad", rewrite the close. If they say "his
   income isn't taxed like work", it works.
2. **Add the share image.** A still of the ghost-candle reveal, with the two numbers, is the
   most postable asset in the game.
3. **Add sound** — one room tone, one ignition chord, one quiet bell on the lever. Keep it
   optional and off by default on mobile data.
4. **Add analytics** — completion, lever use, source opens. A/B the ending, never the facts.
5. **Accessibility pass** — focus trap in the overlays, a text alternative for the candle chart,
   and a high-contrast check.
6. **Charity compliance review** — evidence-based framing, no party cues, and a clear
   distinction between modelled illustration and published statistic.
