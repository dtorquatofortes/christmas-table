/* =========================================================================
   game.js — flow, rendering and interaction
   ========================================================================= */

(function () {
  'use strict';

  var CFG = window.APP_CONFIG || {};
  var DATA = window.GameData;
  var M = window.TaxModel;

  var HOUSEHOLDS = DATA.households;
  var INCOME_TYPES = DATA.incomeTypes;
  var ANCHORS = DATA.anchors;
  var SOURCES = DATA.sources;

  /* The candle scale: a 50% effective rate fills the room. */
  var SCALE_MAX = 50;

  var state = {
    step: 0,
    guesses: {},
    skippedGuess: false,
    rules: { capitalAsIncome: false, nicOnInvestment: false },
    revealed: false
  };

  /* Default guess: the middle of the range. */
  HOUSEHOLDS.forEach(function (h) {
    state.guesses[h.id] = 25;
  });

  var els = {
    places: document.getElementById('places'),
    cards: document.getElementById('cards'),
    panel: document.getElementById('panelInner'),
    drawer: document.getElementById('drawer'),
    drawerBody: document.getElementById('drawerBody'),
    sheet: document.getElementById('sheet'),
    sheetName: document.getElementById('sheetName'),
    sheetRole: document.getElementById('sheetRole'),
    sheetStory: document.getElementById('sheetStory'),
    sheetFacts: document.getElementById('sheetFacts'),
    live: document.getElementById('live')
  };

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */

  function pct(rate) {
    var v = rate * 100;
    if (v > 0 && v < 1) return v.toFixed(1) + '%';
    return Math.round(v) + '%';
  }

  function pct1(rate) {
    return (rate * 100).toFixed(1) + '%';
  }

  function money(n) {
    return '\u00A3' + Math.round(n).toLocaleString('en-GB');
  }

  function shortMoney(n) {
    if (n >= 1000000) {
      var m = n / 1000000;
      return '\u00A3' + (Math.abs(m - Math.round(m)) < 0.05 ? Math.round(m) : m.toFixed(1)) + 'm';
    }
    if (n >= 1000) return '\u00A3' + Math.round(n / 1000) + 'k';
    return money(n);
  }

  function totalIncome(h) {
    return (h.earned || 0) + (h.property || 0) + (h.dividends || 0) + (h.gains || 0);
  }

  function fmtPts(v) {
    return Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1);
  }

  function byId(id) {
    for (var i = 0; i < HOUSEHOLDS.length; i++) {
      if (HOUSEHOLDS[i].id === id) return HOUSEHOLDS[i];
    }
    return null;
  }

  function rateFor(h, rules) {
    return M.assess(h, rules || {}).rate;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ------------------------------------------------------------------ */
  /* build the room                                                      */
  /* ------------------------------------------------------------------ */

  function buildRoom() {
    els.places.innerHTML = HOUSEHOLDS.map(function (h) {
      return (
        '<div class="place" data-id="' + h.id + '">' +
        '<div class="candle candle--ghost" data-ghost="' + h.id + '" style="--p:0"></div>' +
        '<div class="candle candle--actual" data-candle="' + h.id + '" style="--p:0">' +
        '<span class="flame"></span>' +
        '</div>' +
        '</div>'
      );
    }).join('');

    els.cards.innerHTML = HOUSEHOLDS.map(function (h) {
      return (
        '<button class="card" data-guest="' + h.id + '" aria-haspopup="dialog">' +
        '<span class="card-name">' + esc(h.name) + '</span>' +
        '<span class="card-role">' + esc(h.role) + '</span>' +
        '<span class="card-rate" data-rate="' + h.id + '"></span>' +
        '<span class="card-guess" data-guesslabel="' + h.id + '"></span>' +
        '</button>'
      );
    }).join('');

    els.cards.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-guest]');
      if (btn) openSheet(btn.getAttribute('data-guest'));
    });
  }

  function candleEl(id) {
    return els.places.querySelector('[data-candle="' + id + '"]');
  }

  function ghostEl(id) {
    return els.places.querySelector('[data-ghost="' + id + '"]');
  }

  function rateEl(id) {
    return els.cards.querySelector('[data-rate="' + id + '"]');
  }

  function setCandle(id, rate, opts) {
    opts = opts || {};
    var el = candleEl(id);
    if (!el) return;
    /* rate (0-1) -> percent of the 50% scale */
    var p = Math.max(0, Math.min(100, (rate * 100) / SCALE_MAX * 100));
    el.style.setProperty('--p', p.toFixed(2));
    el.classList.remove('is-unlit');
    el.classList.toggle('is-empty', rate <= 0.005);
    el.classList.toggle('is-guess', !!opts.guess);
  }

  function setGhost(id, rate, on) {
    var el = ghostEl(id);
    if (!el) return;
    el.style.setProperty('--p', Math.max(0, Math.min(100, (rate * 100) / SCALE_MAX * 100)).toFixed(2));
    el.classList.toggle('is-on', !!on);
  }

  function setRateLabel(id, rate, show) {
    var el = rateEl(id);
    if (!el) return;
    el.textContent = show ? pct1(rate) : '';
    el.classList.toggle('is-on', !!show);
  }

  function setGuessLabel(id, text) {
    var el = els.cards.querySelector('[data-guesslabel="' + id + '"]');
    if (el) el.textContent = text || '';
  }

  function clearGuessLabels() {
    HOUSEHOLDS.forEach(function (h) { setGuessLabel(h.id, ''); });
  }

  function hideGhosts() {
    HOUSEHOLDS.forEach(function (h) {
      setGhost(h.id, 0, false);
    });
  }

  function clearLabels() {
    HOUSEHOLDS.forEach(function (h) {
      setRateLabel(h.id, 0, false);
    });
  }

  /* ------------------------------------------------------------------ */
  /* steps                                                               */
  /* ------------------------------------------------------------------ */

  var STEPS = [renderIntro, renderGuess, renderReveal, renderGap, renderGhost, renderRules, renderClose];

  function go(step) {
    state.step = Math.max(0, Math.min(STEPS.length - 1, step));
    document.getElementById('app').setAttribute('data-step', String(state.step));
    STEPS[state.step]();
    els.panel.parentElement.scrollTop = 0;
    els.panel.scrollTop = 0;
  }

  function progress(step) {
    var widths = [8, 22, 38, 54, 70, 85, 100];
    return '<div class="progress"><i style="width:' + widths[step] + '%"></i></div>';
  }

  /* ---- 0. intro ---- */
  function renderIntro() {
    clearLabels();
    hideGhosts();
    /* A table set with unlit candles, waiting. */
    HOUSEHOLDS.forEach(function (h) {
      var el = candleEl(h.id);
      if (!el) return;
      el.style.setProperty('--p', '46');
      el.classList.remove('is-empty', 'is-guess');
      el.classList.add('is-unlit');
    });

    els.panel.innerHTML =
      progress(0) +
      '<p class="eyebrow">A ' + (CFG.minutes || 4) + '-minute game</p>' +
      '<h1>The Christmas Table</h1>' +
      '<p class="lede">Five guests. Five ways of earning. One question: who really pays?</p>' +
      '<p class="small">Each guest\u2019s money comes from a different place \u2014 wages, rent, dividends or gains. That label decides their tax. Guess the share each one pays, then see why.</p>' +
      '<div class="actions">' +
      '<button class="btn" data-act="start">Take a seat</button>' +
      '</div>';
  }

  /* ---- 1. guess ---- */
  function renderGuess() {
    hideGhosts();
    clearLabels();
    clearGuessLabels();

    var rows = HOUSEHOLDS.map(function (h) {
      var g = state.guesses[h.id];
      setCandle(h.id, g / 100, { guess: true });
      return (
        '<div class="grow">' +
        '<button class="grow-name" data-guest="' + h.id + '" aria-haspopup="dialog">' +
        '<b>' + esc(h.name) + '</b>' +
        '<span class="grow-role">' + esc(h.role) + '</span>' +
        '<span class="grow-meta">' + esc(h.sourceLabel.toLowerCase()) + ' \u00B7 ' + shortMoney(totalIncome(h)) + '</span>' +
        '</button>' +
        '<input type="range" min="0" max="50" step="1" value="' + g + '" ' +
        'data-guess="' + h.id + '" aria-label="Your guess for ' + esc(h.name) + ', ' + esc(h.role) + '">' +
        '<span class="grow-val" data-guessval="' + h.id + '">' + g + '%</span>' +
        '</div>'
      );
    }).join('');

    els.panel.innerHTML =
      progress(1) +
      '<p class="eyebrow">Your turn</p>' +
      '<h2>Guess their tax rate</h2>' +
      '<p>You know the source. Guess the share.</p>' +
      '<div class="guess-list">' + rows + '</div>' +
      '<div class="actions">' +
      '<button class="btn" data-act="reveal">Light the candles</button>' +
      '<button class="text-btn" data-act="skip">Skip the guessing</button>' +
      '</div>';

    /* live labels + candle preview */
    els.panel.querySelectorAll('input[data-guess]').forEach(function (input) {
      input.addEventListener('input', function () {
        var id = input.getAttribute('data-guess');
        var v = Number(input.value);
        state.guesses[id] = v;
        var val = els.panel.querySelector('[data-guessval="' + id + '"]');
        if (val) val.textContent = v + '%';
        setCandle(id, v / 100, { guess: true });
      });
    });
  }

  /* ---- 2. reveal actual ---- */
  function renderReveal() {
    state.revealed = true;
    hideGhosts();

    HOUSEHOLDS.forEach(function (h) {
      var actual = rateFor(h, {});
      setCandle(h.id, actual, {});
      setRateLabel(h.id, actual, true);
      setGuessLabel(
        h.id,
        state.skippedGuess ? '' : 'you ' + state.guesses[h.id] + '%'
      );
    });

    var charlesRate = rateFor(byId('charles'), {});
    var fionaRate = rateFor(byId('fiona'), {});
    var ratio = Math.round(totalIncome(byId('charles')) / totalIncome(byId('ada')));
    var compare = charlesRate < fionaRate - 0.005 ? 'less than'
      : (charlesRate > fionaRate + 0.005 ? 'more than' : 'about the same as');

    els.panel.innerHTML =
      progress(2) +
      '<p class="eyebrow">The candles are lit</p>' +
      '<h2>Their real rates</h2>' +
      '<p>Each number is the share of everything they receive \u2014 wages, rent, dividends and gains \u2014 that goes in tax.</p>' +
      '<div class="insight"><p>Charles earns ' + ratio + ' times Ada\u2019s income. As a share, he still pays ' + compare + ' Fiona.</p></div>' +
      '<div class="actions">' +
      '<button class="btn" data-act="gap">But why?</button>' +
      '</div>';

    els.live.textContent = 'The candles are lit. Ada pays ' + pct1(rateFor(byId('ada'), {})) + ', Charles pays ' + pct1(rateFor(byId('charles'), {})) + '.';
  }

  /* ---- 3. the gap: same money, different label ---- */
  function renderGap() {
    hideGhosts();
    HOUSEHOLDS.forEach(function (h) {
      var actual = rateFor(h, {});
      setCandle(h.id, actual, {});
      setRateLabel(h.id, actual, true);
    });

    var salaryType = null;
    var gainType = null;
    INCOME_TYPES.forEach(function (t) {
      if (t.id === 'salary') salaryType = t;
      if (t.id === 'gains') gainType = t;
    });
    var salaryRate = salaryType ? salaryType.rate : 0.47;
    var gainRate = gainType ? gainType.rate : 0.24;

    var bars = INCOME_TYPES.map(function (t) {
      var p = (t.rate / salaryRate) * 100;
      var segs = '<div class="gapbar-seg ' + (t.kind === 'work' ? 'is-tax' : 'is-capital') + '" style="height:100%"></div>';
      return '<div class="gapbar">' +
        '<div class="gapbar-plot"><div class="gapbar-stack" style="height:' + p.toFixed(1) + '%">' + segs + '</div></div>' +
        '<div class="gapbar-rate">' + esc(t.display) + '</div>' +
        '<div class="gapbar-label">' + esc(t.label) + ' <em>' + esc(t.what) + '</em></div>' +
        '</div>';
    }).join('');

    var spread = Math.round((salaryRate - gainRate) * 100);

    els.panel.innerHTML =
      progress(3) +
      '<p class="eyebrow">The next \u00A31 at the top rate</p>' +
      '<h2>Same money. Different label.</h2>' +
      '<div class="gapbars">' + bars + '</div>' +
      '<div class="bracket"><span class="bracket-line"></span>' + spread + ' points lower<span class="bracket-line"></span></div>' +
      '<div class="insight"><p>A salary pays ' + Math.round(salaryRate * 100) + 'p. The same pound as a capital gain pays ' + Math.round(gainRate * 100) + 'p.</p></div>' +
      '<p class="note">GOV.UK top rates, 2026\u201327. Salary includes 2% NI; rent does not. Averages differ.</p>' +
      '<div class="actions">' +
      '<button class="btn" data-act="ghost">See it on the table</button>' +
      '</div>';

    els.live.textContent = 'Same money, different label. A salary pays ' +
      Math.round(salaryRate * 100) + 'p in tax; the same pound as a capital gain pays ' +
      Math.round(gainRate * 100) + 'p.';
  }

  /* ---- 4. wage counterfactual ---- */
  function renderGhost() {
    clearGuessLabels();
    var rows = HOUSEHOLDS.map(function (h) {
      var actual = rateFor(h, {});
      var wage = M.wageEquivalent(h).rate;
      setCandle(h.id, actual, {});
      setGhost(h.id, wage, true);
      setRateLabel(h.id, actual, true);

      var gap = (wage - actual) * 100;
      var gapText = Math.abs(gap) < 0.05 ? '0' : '+' + gap.toFixed(1);

      return (
        '<div class="res">' +
        '<div class="res-name">' + esc(h.name) + ' <span>' + esc(h.sourceLabel.toLowerCase()) + '</span></div>' +
        '<div class="res-you">' + pct1(actual) + '</div>' +
        '<div class="res-val">' + pct1(wage) + '</div>' +
        '<div class="res-gap">' + gapText + '</div>' +
        '</div>'
      );
    }).join('');

    els.panel.innerHTML =
      progress(4) +
      '<p class="eyebrow">The counterfactual</p>' +
      '<h2>If it were all wages</h2>' +
      '<p>Dashed: the same money, taxed as wages.</p>' +
      '<div class="res-head"><span>Guest</span><span>pays</span><span>if wages</span><span>gap</span></div>' +
      '<div class="results">' + rows + '</div>' +
      '<div class="insight"><p>The more of your income comes from wealth, the bigger the discount.</p></div>' +
      '<p class="small">Gap = points of income. 20 means 20p less tax per \u00A31.</p>' +
      '<div class="actions">' +
      '<button class="btn" data-act="rules">Change the rules</button>' +
      '</div>';

    els.live.textContent = 'Charles pays ' + pct1(rateFor(byId('charles'), {})) + ' now, and would pay ' + pct1(M.wageEquivalent(byId('charles')).rate) + ' if it were all wages.';
  }

  /* ---- 4. rule levers ---- */
  function renderRules() {
    applyRulesToRoom();

    var anyOn = state.rules.capitalAsIncome || state.rules.nicOnInvestment;

    els.panel.innerHTML =
      progress(5) +
      '<p class="eyebrow">Your move</p>' +
      '<h2>Change the label</h2>' +
      '<p>Two real proposals. Neither invents a tax \u2014 both make wealth follow the rules of work.</p>' +

      leverHtml('capitalAsIncome',
        'Tax capital like income',
        'Dividends and gains taxed at wage rates. CenTax: +\u00A319.7bn.') +

      leverHtml('nicOnInvestment',
        'Apply National Insurance to investment income',
        'Rent and dividends treated as earnings. CenTax: up to +\u00A34bn.') +

      '<div class="insight"><p id="rulesSummary">' + rulesSummary() + '</p></div>' +
      '<p class="small">Both figures are CenTax modelled estimates, not guaranteed sums. The model omits reliefs, so it understates the current advantage.</p>' +
      '<div class="actions">' +
      '<button class="btn" data-act="close">' + (anyOn ? 'That\u2019s the point' : 'See the point') + '</button>' +
      '</div>';

    els.panel.querySelectorAll('input[data-lever]').forEach(function (input) {
      input.addEventListener('change', function () {
        state.rules[input.getAttribute('data-lever')] = input.checked;
        input.closest('.lever').classList.toggle('is-on', input.checked);
        applyRulesToRoom();
        var s = document.getElementById('rulesSummary');
        if (s) s.innerHTML = rulesSummary();
        var btn = els.panel.querySelector('[data-act="close"]');
        if (btn) {
          btn.textContent = (state.rules.capitalAsIncome || state.rules.nicOnInvestment)
            ? 'That\u2019s the point'
            : 'See the point';
        }
      });
    });
  }

  function leverHtml(key, title, body) {
    var on = !!state.rules[key];
    return (
      '<label class="lever' + (on ? ' is-on' : '') + '">' +
      '<span class="lever-text"><b>' + title + '</b><span>' + body + '</span></span>' +
      '<input class="switch" type="checkbox" data-lever="' + key + '"' + (on ? ' checked' : '') + '>' +
      '</label>'
    );
  }

  function applyRulesToRoom() {
    hideGhosts();
    HOUSEHOLDS.forEach(function (h) {
      var r = rateFor(h, state.rules);
      setCandle(h.id, r, {});
      setRateLabel(h.id, r, true);
    });
  }

  function rulesSummary() {
    var charles = byId('charles');
    var now = rateFor(charles, state.rules);
    var wage = M.wageEquivalent(charles).rate;
    var gapNow = Math.abs(wage - now) * 100;
    var gapBefore = Math.abs(wage - rateFor(charles, {})) * 100;

    if (!state.rules.capitalAsIncome && !state.rules.nicOnInvestment) {
      return 'Charles pays <strong>' + pct1(rateFor(charles, {})) + '</strong>. On the same money, a wage-earner would pay <strong>' + pct1(wage) + '</strong>. Pull a lever.';
    }

    return 'Charles goes from <strong>' + pct1(rateFor(charles, {})) + '</strong> to <strong>' + pct1(now) + '</strong>. ' +
      'The gap with a wage-earner falls from <strong>' + fmtPts(gapBefore) + ' points</strong> to <strong>' + fmtPts(gapNow) + '</strong>.';
  }

  /* ---- 5. close ---- */
  function renderClose() {
    var charles = byId('charles');
    var now = rateFor(charles, state.rules);

    var sourcesHtml = SOURCES.map(function (s) {
      return (
        '<a class="src-link" href="' + esc(s.url) + '" target="_blank" rel="noopener">' +
        '<span class="src-org">' + esc(s.org) + '</span>' +
        '<span class="src-title">' + esc(s.title) + '</span>' +
        '<span class="src-date">' + esc(s.date) + '</span>' +
        '</a>'
      );
    }).join('');

    els.panel.innerHTML =
      progress(6) +
      '<p class="eyebrow">The point</p>' +
      '<h2>The rules decide who pays.</h2>' +
      '<p>Not effort, not value, not even the size of the income \u2014 the <strong>label</strong> on the money. That is a choice, and choices can change.</p>' +
      '<p class="small">Charles is now paying ' + pct1(now) + ' under the rules you chose.</p>' +

      '<div class="close-actions">' +
      '<button class="btn btn--ghost" data-act="share">Share the table</button>' +
      '<button class="text-btn" data-act="sources">How the model works</button>' +
      '</div>' +

      '<h3 class="subhead">References &amp; sources</h3>' +
      '<div class="src-list">' + sourcesHtml + '</div>' +
      '<p class="credit">The five guests are fictional illustrations placed on the real UK distribution. All published figures are linked above. The household figures are a simplified model, not a forecast.</p>';

    els.live.textContent = 'The rules decide who pays.';
  }

  /* ------------------------------------------------------------------ */
  /* overlays                                                            */
  /* ------------------------------------------------------------------ */

  function openSheet(id) {
    var h = byId(id);
    if (!h) return;

    els.sheetName.textContent = h.name;
    els.sheetRole.textContent = h.role + ' \u00B7 ' + h.sourceLabel + ' \u00B7 age ' + h.age;
    els.sheetStory.textContent = h.story;

    var rows = [];
    if (h.earned) rows.push(['Wages', money(h.earned)]);
    if (h.property) rows.push(['Rent', money(h.property)]);
    if (h.dividends) rows.push(['Dividends', money(h.dividends)]);
    if (h.gains) rows.push(['Capital gains', money(h.gains)]);
    rows.push(['Total income', money(h.earned + h.property + h.dividends + h.gains)]);
    rows.push(['Household wealth', money(h.wealth)]);

    els.sheetFacts.innerHTML = rows.map(function (r) {
      return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>';
    }).join('') +
      '<dt style="grid-column:1/-1;text-align:left;color:var(--ink-mute);font-size:11px;line-height:1.4">' +
      esc(h.wealthBand) + '</dt>';

    els.sheet.hidden = false;
  }

  function closeSheet() {
    els.sheet.hidden = true;
  }

  function openDrawer() {
    var anchorsHtml = ANCHORS.map(function (a) {
      return (
        '<div class="anchor">' +
        '<div class="anchor-val">' + esc(a.value) + '</div>' +
        '<div><div class="anchor-label">' + esc(a.label) + '</div>' +
        '<div class="anchor-note">' + esc(a.note) + '</div></div>' +
        '</div>'
      );
    }).join('');

    var sourcesHtml = SOURCES.map(function (s) {
      return (
        '<div class="src"><b>' + esc(s.org) + '</b> \u2014 ' + esc(s.title) +
        ' <span>(' + esc(s.date) + ')</span>' +
        '<br><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url) + '</a></div>'
      );
    }).join('');

    var labelsHtml = INCOME_TYPES.map(function (t) {
      return (
        '<div class="anchor">' +
        '<div class="anchor-val">' + esc(t.display) + '</div>' +
        '<div><div class="anchor-label">' + esc(t.label) + '</div>' +
        '<div class="anchor-note">' + esc(t.what) + ' \u00B7 ' + esc(t.note) + '</div></div>' +
        '</div>'
      );
    }).join('');

    els.drawerBody.innerHTML =
      '<p class="small" style="margin-bottom:10px">The candles are a simplified model, not a forecast. It applies 2026\u201327 income tax, National Insurance, dividend tax and capital gains tax to five fictional households. It omits reliefs, so it <em>understates</em> the advantage at the very top. The published figures below are the real-world anchors the model is checked against.</p>' +
      '<p class="small" style="margin-bottom:14px">On the next \u00A31 at the top rate: salary 47% (45% income tax + 2% National Insurance), rent 45% (income tax, no NI), dividends 39.35%, capital gains 24%. Rent is taxed as income; dividends and gains have their own schedules.</p>' +
      '<h3 style="font-family:var(--serif);font-size:17px;margin:18px 0 4px">The four labels</h3>' +
      labelsHtml +
      '<h3 style="font-family:var(--serif);font-size:17px;margin:18px 0 4px">Published figures</h3>' +
      anchorsHtml +
      '<h3 style="font-family:var(--serif);font-size:17px;margin:22px 0 4px">Sources</h3>' +
      sourcesHtml;

    els.drawer.hidden = false;
  }

  function closeDrawer() {
    els.drawer.hidden = true;
  }

  /* ------------------------------------------------------------------ */
  /* actions                                                             */
  /* ------------------------------------------------------------------ */

  var ACTIONS = {
    start: function () { go(1); },
    reveal: function () { go(2); },
    skip: function () { state.skippedGuess = true; go(2); },
    gap: function () { go(3); },
    ghost: function () { go(4); },
    rules: function () { go(5); },
    close: function () { go(6); },
    sources: function () { openDrawer(); },
    share: function () {
      var text = CFG.shareText + ' ' + location.href;
      if (navigator.share) {
        navigator.share({ title: CFG.shareTitle, text: CFG.shareText, url: location.href }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          els.live.textContent = 'Link copied.';
        }).catch(function () {
          els.live.textContent = 'Copy this page\u2019s address to share it.';
        });
      }
    }
  };

  document.addEventListener('click', function (e) {
    var act = e.target.closest('[data-act]');
    if (act) {
      var fn = ACTIONS[act.getAttribute('data-act')];
      if (fn) fn();
      return;
    }
    if (e.target.closest('[data-close-drawer]')) { closeDrawer(); return; }
    if (e.target.closest('[data-close-sheet]')) { closeSheet(); return; }
    if (e.target.closest('[data-guest]') && !e.target.closest('.card')) {
      openSheet(e.target.closest('[data-guest]').getAttribute('data-guest'));
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeDrawer(); closeSheet(); }
  });

  /* ------------------------------------------------------------------ */
  /* start                                                               */
  /* ------------------------------------------------------------------ */

  buildRoom();
  go(0);

  /* expose a little for debugging */
  window.ChristmasTable = { state: state, go: go, model: M };
})();
