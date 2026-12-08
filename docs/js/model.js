/* =========================================================================
   model.js — a deliberately small, documented UK tax model
   -------------------------------------------------------------------------
   PURPOSE
   This is not a forecast and not tax advice. It is a teaching model whose
   job is to reproduce one real pattern, faithfully and transparently:

       income from work is taxed at higher effective rates than income
       from capital gains, dividends and rent.

   TWO QUESTIONS IT ANSWERS FOR EACH HOUSEHOLD

   1. "What do they actually pay?"
      Income tax on wages and rent, dividend tax on dividends, capital
      gains tax on gains, plus employee National Insurance on wages.

   2. "What would they pay if it were all wages?"
      The same total income, run through the employment-income schedule
      with employee NICs. This is the honest counterfactual: same money,
      taxed like work. It replaces the common but misleading habit of
      comparing an average rate with the 47% marginal headline rate.

   RATES AND BANDS
   England/Wales/NI 2026-27 figures, rounded to the nearest pound.
   Only the elements needed for these five households are implemented.
   Statutory rates verified against GOV.UK on 8 December 2026:
     income tax 20/40/45; employee NI 8%/2%; dividend tax 10.75/35.75/39.35;
     capital gains 18/24 with a £3,000 annual exempt amount.
   Deliberately omitted: student loans, pension contributions, marriage
   allowance, gift aid, reliefs (e.g. business property relief, BADR),
   employer NICs, Scottish income tax, and the personal savings allowance.
   Omitting reliefs makes the model *understate* the advantage at the very
   top. The direction of the result is therefore conservative.

   STATUS: illustrative. Every figure the player sees is labelled as a
   modelled illustration, with the real published anchors shown alongside.
   ========================================================================= */

(function (global) {
  'use strict';

  var R = {
    personalAllowance: 12570,
    taperStart: 100000, // PA reduced by £1 for every £2 above this
    basicBandWidth: 37700, // £50,270 - £12,570
    higherBandWidth: 74870, // £125,140 - £50,270
    basicRate: 0.2,
    higherRate: 0.4,
    additionalRate: 0.45,

    niPrimaryThreshold: 12570,
    niUpperEarningsLimit: 50270,
    niMainRate: 0.08,
    niUpperRate: 0.02,

    dividendAllowance: 500,
    dividendBasicRate: 0.1075,
    dividendHigherRate: 0.3575,
    dividendAdditionalRate: 0.3935,

    cgtAnnualExempt: 3000,
    cgtRate: 0.24 // higher/additional-rate CGT from 30 Oct 2024
  };

  /* The marginal rate on the next £1 for someone already at the top rate.
     This is the comparison the "same money, different label" screen makes:
     a salary carries income tax plus employee NI; rent carries income tax
     only; dividends and gains have their own, lower schedules. */
  function marginalRate(type) {
    switch (type) {
      case 'salary': return R.additionalRate + R.niUpperRate; // 47%
      case 'rent': return R.additionalRate; // 45%
      case 'dividends': return R.dividendAdditionalRate; // 39.35%
      case 'gains': return R.cgtRate; // 24%
      default: return 0;
    }
  }

  /* Personal allowance, tapered away above £100,000. */
  function personalAllowance(income) {
    if (income <= R.taperStart) return R.personalAllowance;
    var lost = (income - R.taperStart) / 2;
    return Math.max(0, R.personalAllowance - lost);
  }

  /* Income tax on ordinary income (wages, rental profit, self-employment). */
  function incomeTax(income) {
    if (income <= 0) return 0;
    var taxable = Math.max(0, income - personalAllowance(income));
    var tax = 0;

    var inBasic = Math.min(taxable, R.basicBandWidth);
    tax += inBasic * R.basicRate;

    var inHigher = Math.min(
      Math.max(taxable - R.basicBandWidth, 0),
      R.higherBandWidth
    );
    tax += inHigher * R.higherRate;

    var inAdditional = Math.max(
      taxable - R.basicBandWidth - R.higherBandWidth,
      0
    );
    tax += inAdditional * R.additionalRate;

    return tax;
  }

  /* Employee National Insurance on earnings. */
  function employeeNics(earned) {
    if (earned <= 0) return 0;
    var main = Math.max(
      0,
      Math.min(earned, R.niUpperEarningsLimit) - R.niPrimaryThreshold
    ) * R.niMainRate;
    var upper = Math.max(0, earned - R.niUpperEarningsLimit) * R.niUpperRate;
    return main + upper;
  }

  /* Dividend tax, stacked on top of other income. */
  function dividendTax(dividends, otherIncome) {
    if (dividends <= 0) return 0;
    var taxableDividends = Math.max(0, dividends - R.dividendAllowance);
    if (taxableDividends === 0) return 0;

    var basicRoom = Math.max(0, R.basicBandWidth - Math.max(0, otherIncome - R.personalAllowance));
    var inBasic = Math.min(taxableDividends, basicRoom);
    var remaining = taxableDividends - inBasic;

    var higherRoom = Math.max(0, R.higherBandWidth - Math.max(0, otherIncome - R.basicBandWidth - R.personalAllowance));
    var inHigher = Math.min(remaining, higherRoom);
    var inAdditional = remaining - inHigher;

    return (
      inBasic * R.dividendBasicRate +
      inHigher * R.dividendHigherRate +
      inAdditional * R.dividendAdditionalRate
    );
  }

  /* Capital gains tax on realised gains. */
  function capitalGainsTax(gains) {
    if (gains <= 0) return 0;
    return Math.max(0, gains - R.cgtAnnualExempt) * R.cgtRate;
  }

  /* -----------------------------------------------------------------------
     assess(household, options)

     options.capitalAsIncome  — dividends and capital gains taxed at the
                                same rates as earned income. This is the
                                CenTax "equalise rates" proposal in spirit.
     options.nicOnInvestment  — National Insurance applied to rent and
                                dividends as if they were earnings.

     Returns a breakdown so the UI can explain itself.
     --------------------------------------------------------------------- */
  function assess(household, options) {
    options = options || {};
    var capitalAsIncome = !!options.capitalAsIncome;
    var nicOnInvestment = !!options.nicOnInvestment;

    var earned = household.earned || 0;
    var property = household.property || 0;
    var dividends = household.dividends || 0;
    var gains = household.gains || 0;

    /* Wages and rental profit are ordinary income for income-tax purposes.
       (Rental profit is not earnings for NICs — that is the point of the
       second lever.) */
    var ordinaryIncome = earned + property;
    var investmentIncome = property + dividends;

    var taxOnOrdinary = incomeTax(ordinaryIncome);
    var taxOnCapital;

    if (capitalAsIncome) {
      /* Stack dividends and gains on top of ordinary income and tax the
         whole lot at income-tax rates. */
      var taxOnEverything = incomeTax(ordinaryIncome + dividends + gains);
      taxOnCapital = taxOnEverything - taxOnOrdinary;
    } else {
      taxOnCapital =
        dividendTax(dividends, ordinaryIncome) +
        capitalGainsTax(gains);
    }

    var totalEarningsForNics = nicOnInvestment
      ? earned + investmentIncome
      : earned;
    var nics = employeeNics(totalEarningsForNics);

    var total = taxOnOrdinary + taxOnCapital + nics;

    var gross = earned + property + dividends + gains;

    return {
      taxOnWork: taxOnOrdinary,
      taxOnCapital: taxOnCapital,
      nics: nics,
      total: total,
      gross: gross,
      /* Effective rate on total remuneration: tax divided by everything
         that came in, including realised gains. */
      rate: gross > 0 ? total / gross : 0
    };
  }

  /* "What if every pound had been wages?" — the counterfactual used in the
     reveal. Uses the employment schedule, including employee NICs. */
  function wageEquivalent(household) {
    var gross =
      (household.earned || 0) +
      (household.property || 0) +
      (household.dividends || 0) +
      (household.gains || 0);

    var total = incomeTax(gross) + employeeNics(gross);

    return {
      total: total,
      gross: gross,
      rate: gross > 0 ? total / gross : 0
    };
  }

  global.TaxModel = {
    rates: R,
    marginalRate: marginalRate,
    incomeTax: incomeTax,
    employeeNics: employeeNics,
    dividendTax: dividendTax,
    capitalGainsTax: capitalGainsTax,
    personalAllowance: personalAllowance,
    assess: assess,
    wageEquivalent: wageEquivalent
  };
})(typeof window !== 'undefined' ? window : globalThis);
