# The Christmas Table

A four-minute, mobile-first interactive card about who really pays tax in the UK — and why
the label on the money matters more than the size of the income.

**Play:** https://dtorquatofortes.github.io/christmas-table/

## What's here

- `docs/` — the playable build. Plain HTML, CSS and JavaScript; no build step, no dependencies.
- `research/` — the sourced data brief behind the game, with caveats and links.
- `mockups/` — the static design reference used to build the final screens.

## Run it locally

Open `docs/index.html` in a browser. For the share and clipboard features, serve the folder
over HTTP instead of opening it from disk:

```bash
cd docs
python -m http.server 8000
```

Then visit `http://localhost:8000/`.

## The argument

Five fictional guests sit at a table. Each earns their money differently — wages, rent,
dividends or capital gains — and the tax system treats each source differently. The player
guesses the effective rates, sees the real ones, then compares the same money taxed as wages.
Two real policy levers show what happens when the rules change.

The five guests are illustrative. Every published figure is real and linked in-game and in
`research/uk-tax-justice-data.md`. The household tax figures are computed by the simplified
model in `docs/js/model.js`; they are illustrations of the rules, not statistics.

## Sources

Statutory rates are from GOV.UK for 2026–27. Distributional data and revenue estimates are
from ONS, HMRC, CenTax, the Resolution Foundation, JRF, YouGov and the Institute for
Government. The full list, with links and access dates, is in the game's closing screen and
sources drawer.
