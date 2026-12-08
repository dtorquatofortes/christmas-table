/* =========================================================================
   data.js — the five guests, and the real-world numbers behind them
   -------------------------------------------------------------------------
   IMPORTANT
   The five households are FICTIONAL but their incomes are chosen to sit on
   the real UK distribution, and their wealth is placed inside real ONS
   wealth bands. Nothing here is a real person.

   The published anchors in ANCHORS are real figures from named sources.
   They are what the game cites. The household tax figures are computed by
   model.js at runtime — they are illustrations of the rules, not statistics.
   ========================================================================= */

(function (global) {
  'use strict';

  /* ---------------------------------------------------------------------
     THE GUESTS
     Ordered by total annual income. Each one earns their money a different
     way, which is the whole point: the tax rate depends on the source.
     --------------------------------------------------------------------- */
  var HOUSEHOLDS = [
    {
      id: 'ada',
      name: 'Ada',
      age: 22,
      role: 'Care worker',
      line: 'Two part-time shifts. Rents a room.',
      story:
        'Ada works in a care home. Every pound she earns is wages, and she has almost nothing put aside.',
      earned: 14000,
      property: 0,
      dividends: 0,
      gains: 0,
      wealth: 2000,
      wealthBand: 'Among the least wealthy 10% of households (ONS: £16,500 or less)',
      sourceLabel: 'Wages'
    },
    {
      id: 'sam',
      name: 'Sam',
      age: 38,
      role: 'Teacher',
      line: 'One salary. A small pension.',
      story:
        'Sam teaches secondary maths. One salary, one pension, a modest flat. Everything is taxed as income.',
      earned: 38000,
      property: 0,
      dividends: 0,
      gains: 0,
      wealth: 46000,
      wealthBand: 'Below the median household (ONS median: £293,700)',
      sourceLabel: 'Wages'
    },
    {
      id: 'marek',
      name: 'Marek',
      age: 48,
      role: 'Shop owner',
      line: 'A salary, plus dividends from his own company.',
      story:
        'Marek runs a hardware shop through a small company. He pays himself a salary and takes the rest as dividends.',
      earned: 42000,
      dividends: 45000,
      property: 0,
      gains: 0,
      wealth: 950000,
      wealthBand: 'Just below the wealthiest 10% of households (ONS: £1,200,500+)',
      sourceLabel: 'Salary + dividends'
    },
    {
      id: 'fiona',
      name: 'Fiona',
      age: 57,
      role: 'Landlord',
      line: 'Rent from six flats. Some gains.',
      story:
        'Fiona inherited two flats and bought four more. Her income is rent, plus capital gains when she sells.',
      earned: 0,
      property: 180000,
      gains: 150000,
      dividends: 0,
      wealth: 6500000,
      wealthBand: 'Among the wealthiest 1% of households (ONS: £3,121,500+)',
      sourceLabel: 'Rent + gains'
    },
    {
      id: 'charles',
      name: 'Charles',
      age: 61,
      role: 'Financier',
      line: 'A large salary — and much larger gains.',
      story:
        'Charles runs an investment fund. His salary is large. His capital gains are far larger, and they are taxed at a different rate.',
      earned: 500000,
      property: 0,
      dividends: 0,
      gains: 4000000,
      wealth: 30000000,
      wealthBand: 'Among the wealthiest 1% of households (ONS: £3,121,500+)',
      sourceLabel: 'Salary + gains'
    }
  ];

  /* ---------------------------------------------------------------------
     THE FOUR INCOME LABELS
     The marginal rate on the next £1 for someone already paying the top
     rate. Rates come from the model so there is one source of truth; the
     statutory GOV.UK pages are listed first in SOURCES below.
     --------------------------------------------------------------------- */
  var TM = global.TaxModel;

  function displayRate(r) {
    var p = r * 100;
    var s = Math.abs(p - Math.round(p)) < 0.05 ? String(Math.round(p)) : p.toFixed(2).replace(/0$/, '');
    return s + '%';
  }

  var INCOME_TYPES = [
    {
      id: 'salary',
      label: 'Salary',
      what: 'pay from a job',
      note: '45% tax + 2% NI',
      kind: 'work',
      rate: TM ? TM.marginalRate('salary') : 0.47
    },
    {
      id: 'rent',
      label: 'Rent',
      what: 'payments from tenants',
      note: '45% tax, no NI',
      kind: 'work',
      rate: TM ? TM.marginalRate('rent') : 0.45
    },
    {
      id: 'dividends',
      label: 'Dividends',
      what: 'profit paid to owners',
      note: 'dividend tax',
      kind: 'capital',
      rate: TM ? TM.marginalRate('dividends') : 0.3935
    },
    {
      id: 'gains',
      label: 'Capital gains',
      what: 'profit when an asset is sold',
      note: 'CGT',
      kind: 'capital',
      rate: TM ? TM.marginalRate('gains') : 0.24
    }
  ];

  INCOME_TYPES.forEach(function (t) { t.display = displayRate(t.rate); });

  /* ---------------------------------------------------------------------
     REAL ANCHORS
     Shown to the player as the published context behind the model.
     Every one is traceable to the named publication.
     --------------------------------------------------------------------- */
  var ANCHORS = [
    {
      value: '£293,700',
      label: 'Median household wealth in Great Britain',
      note: 'Office for National Statistics, Wealth and Assets Survey, April 2020 to March 2022.'
    },
    {
      value: '10% = 10%',
      label: 'The richest 1% of households hold the same share of all wealth as the least wealthy 50% combined',
      note: 'ONS, Household total wealth in Great Britain, April 2020 to March 2022.'
    },
    {
      value: '£39,200',
      label: 'Median household disposable income',
      note: 'ONS, Average household income, UK: financial year ending 2025.'
    },
    {
      value: '37% → 30%',
      label: 'Average effective tax rate for the top 1% falls to 30% for the top 0.01%, against a 47% headline rate',
      note: 'CenTax, using HMRC administrative data for 2022 (published September 2026).'
    },
    {
      value: '45%',
      label: 'Share of all capital gains tax paid by people with gains of £5m or more — under 1% of CGT payers',
      note: 'HMRC, Capital Gains Tax statistics, 2024 to 2025.'
    },
    {
      value: '£19.7bn',
      label: 'Estimated extra revenue in 2029–30 from taxing capital gains at income-tax rates',
      note: 'CenTax estimate, September 2026. A modelled estimate, not a guaranteed sum.'
    },
    {
      value: '4.8% vs 1.5%',
      label: 'Council tax as a share of gross income: poorest fifth vs richest fifth of households',
      note: 'Resolution Foundation, analysis of 2020–21 data, published February 2025.'
    },
    {
      value: '£59.2bn',
      label: 'The tax gap — tax owed but not collected — 6.4% of the total due',
      note: 'HMRC, Measuring tax gaps, 2024 to 2025. Only £0.8bn of this is avoidance.'
    },
    {
      value: '14.2 million',
      label: 'People in relative poverty after housing costs, 21% of the population',
      note: 'JRF, UK Poverty 2026, based on DWP Households Below Average Income 2023–24.'
    },
    {
      value: '75%',
      label: 'People who support a 1% tax on assets above £10m and 2% above £1bn',
      note: 'YouGov, October 2025. Opinion polling, not a forecast.'
    }
  ];

  /* ---------------------------------------------------------------------
     SOURCE LIST
     --------------------------------------------------------------------- */
  var SOURCES = [
    {
      org: 'GOV.UK (HMRC)',
      title: 'Income Tax rates and Personal Allowances, 2026 to 2027',
      date: 'Accessed 8 December 2026',
      url: 'https://www.gov.uk/income-tax-rates'
    },
    {
      org: 'GOV.UK (HMRC)',
      title: 'Tax on dividends: rates and the £500 allowance, 2026 to 2027',
      date: 'Accessed 8 December 2026',
      url: 'https://www.gov.uk/tax-on-dividends'
    },
    {
      org: 'GOV.UK (HMRC)',
      title: 'Capital Gains Tax: rates and allowances, 2026 to 2027',
      date: 'Accessed 8 December 2026',
      url: 'https://www.gov.uk/capital-gains-tax/rates'
    },
    {
      org: 'GOV.UK (HMRC)',
      title: 'National Insurance rates and categories, 2026 to 2027',
      date: 'Accessed 8 December 2026',
      url: 'https://www.gov.uk/national-insurance-rates-letters'
    },
    {
      org: 'Office for National Statistics',
      title: 'Household total wealth in Great Britain: April 2020 to March 2022',
      date: '24 January 2025',
      url: 'https://www.ons.gov.uk/peoplepopulationandcommunity/personalandhouseholdfinances/incomeandwealth/bulletins/totalwealthingreatbritain/april2020tomarch2022'
    },
    {
      org: 'Office for National Statistics',
      title: 'Average household income, UK: financial year ending 2025',
      date: '2 October 2026',
      url: 'https://www.ons.gov.uk/peoplepopulationandcommunity/personalandhouseholdfinances/incomeandwealth/bulletins/householddisposableincomeandinequality/financialyearending2025'
    },
    {
      org: 'HMRC',
      title: 'Capital Gains Tax statistics: commentary',
      date: 'updated 27 August 2026',
      url: 'https://www.gov.uk/government/statistics/capital-gains-tax-statistics/capital-gains-tax-commentary--2'
    },
    {
      org: 'HMRC',
      title: 'Measuring tax gaps 2026 edition',
      date: '23 June 2026',
      url: 'https://www.gov.uk/government/statistics/measuring-tax-gaps'
    },
    {
      org: 'CenTax',
      title: 'One in ten of the UK\u2019s highest earners pay the full headline tax rate of 47%',
      date: '23 September 2026',
      url: 'https://centax.org.uk/news-release-one-in-ten-of-the-uks-highest-earners-pay-the-headline-tax-rate/'
    },
    {
      org: 'Resolution Foundation',
      title: 'Poll Tax-style problems return for Britain\u2019s poorest households',
      date: '17 February 2025',
      url: 'https://www.resolutionfoundation.org/press-releases/poll-tax-style-problems-return-for-britains-poorest-households-who-spend-almost-as-much-on-council-tax-as-income-tax/'
    },
    {
      org: 'Joseph Rowntree Foundation',
      title: 'UK Poverty 2026',
      date: '27 January 2026',
      url: 'https://www.jrf.org.uk/understanding-poverty/uk-poverty-2026-the-essential-guide-to-understanding-poverty-in-the-uk'
    },
    {
      org: 'YouGov',
      title: 'What tax reforms would Britons support?',
      date: '23 October 2025',
      url: 'https://yougov.com/en-gb/articles/53245-what-tax-reforms-would-britons-support'
    },
    {
      org: 'Institute for Government',
      title: 'Performance Tracker 2025: Local government',
      date: '2025',
      url: 'https://www.instituteforgovernment.org.uk/publication/performance-tracker-2025/local-services/overview'
    }
  ];

  global.GameData = {
    households: HOUSEHOLDS,
    incomeTypes: INCOME_TYPES,
    anchors: ANCHORS,
    sources: SOURCES
  };
})(typeof window !== 'undefined' ? window : globalThis);
