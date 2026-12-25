/* Mock exams: timed papers, practice mode, practice by topic block. */
(function () {
  var D = window.J12_EXAMS, S = window.J12, esc = S.esc;
  var app = document.getElementById('exam-app');
  var LETTERS = ['A', 'B', 'C', 'D'];
  var DURATION = 120 * 60;
  var run = null, tick = null;

  function blockName(id) {
    for (var i = 0; i < D.blocks.length; i++) if (D.blocks[i].id === id) return D.blocks[i].name;
    return id;
  }
  function questionsFor(r) {
    if (r.block) {
      var out = [];
      ['1', '2'].forEach(function (p) {
        D.papers[p].forEach(function (q) {
          if (q.block === r.block) out.push({ p: p, q: q });
        });
      });
      return out;
    }
    return D.papers[r.paper].map(function (q) { return { p: r.paper, q: q }; });
  }
  function save() { if (run) S.set('run', run); }
  function stopTick() { if (tick) { clearInterval(tick); tick = null; } }

  // ---------- menu ----------
  function menu() {
    stopTick(); run = null;
    var saved = S.get('run', null);
    var h = '<p class="eyebrow">Two full papers</p><h1>Mock exams</h1>' +
      '<p class="lede">Each paper has 75 questions: 60 standalone and 3 case studies of 5. The real exam allows 2 hours and the pass mark is about 49. The timer pauses if you save and exit. Use tax year 2026/27 figures.</p>';
    if (saved && !saved.finished) {
      h += '<div class="callout"><h3>Unfinished attempt</h3><p>' + esc(title(saved)) + ', ' +
        Object.keys(saved.answers).length + ' answered.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Resume</button>' +
        '<button class="btn" data-act="discard">Discard</button></div></div>';
    }
    h += '<div class="examgrid">';
    ['1', '2'].forEach(function (p) {
      var b = S.best(p);
      h += '<div class="pcard"><h3>Paper ' + p + '</h3><p class="muted">' +
        (b ? 'Best score ' + b.score + ' / 75' : 'Not yet sat') + '</p><div class="row">' +
        '<button class="btn primary" data-start="' + p + '" data-mode="timed">Timed exam, 2 hours</button>' +
        '<button class="btn" data-start="' + p + '" data-mode="practice">Practice with feedback</button></div></div>';
    });
    h += '</div><h2>Practice by topic</h2><p class="muted">Questions on one topic drawn from both papers, with instant feedback.</p><div class="row">';
    D.blocks.forEach(function (b) {
      h += '<button class="btn" data-block="' + b.id + '">' + esc(b.name) + ' (' + (b.to - b.from + 1) * 2 + ')</button>';
    });
    h += '</div>';
    var att = S.get('attempts', []);
    if (att.length) {
      h += '<h2>Past attempts</h2><div class="tw"><table><thead><tr><th>Date</th><th>Paper</th><th>Mode</th><th>Score</th><th>Result</th></tr></thead><tbody>';
      att.slice().reverse().forEach(function (a) {
        var pct = Math.round(a.score / a.total * 100);
        h += '<tr><td>' + esc(a.date) + '</td><td>' + esc(a.label) + '</td><td>' + esc(a.mode) + '</td><td>' +
          a.score + ' / ' + a.total + ' (' + pct + '%)</td><td>' + (pct >= 65 ? 'Pass' : 'Below 65%') + '</td></tr>';
      });
      h += '</tbody></table></div><button class="btn small" data-act="clear">Clear history</button>';
    }
    app.innerHTML = h;
  }
  function title(r) {
    return r.block ? 'Topic practice: ' + blockName(r.block) : 'Paper ' + r.paper + (r.mode === 'timed' ? ' (timed)' : ' (practice)');
  }
  function start(opts) {
    run = { paper: opts.paper || null, block: opts.block || null, mode: opts.mode, answers: {}, flags: {}, idx: 0,
      elapsed: 0, from: Date.now(), finished: false };
    save(); render();
  }

  // ---------- run ----------
  // The clock only runs while the paper is on screen: elapsed seconds are banked on exit.
  function used() { return Math.floor((run.elapsed || 0) + (run.from ? (Date.now() - run.from) / 1000 : 0)); }
  function pause() { if (run && run.from) { run.elapsed = used(); run.from = null; save(); } }
  function remaining() { return Math.max(0, DURATION - used()); }
  function fmt(s) {
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return h + ':' + (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function render() {
    stopTick();
    var qs = questionsFor(run), item = qs[run.idx], q = item.q, key = String(run.idx);
    var practice = run.mode === 'practice', picked = run.answers[key];
    var locked = practice && picked !== undefined;
    var h = '<div class="bar"><span class="ttl">' + esc(title(run)) + '</span>';
    if (run.mode === 'timed') h += '<span class="timer" id="timer" role="timer">' + fmt(remaining()) + '</span>';
    h += '<span class="muted">' + Object.keys(run.answers).length + ' of ' + qs.length + ' answered</span>' +
      '<span class="sp"><button class="btn small" data-act="quit">Save and exit</button>' +
      '<button class="btn small primary" data-act="submit">' + (practice ? 'Finish' : 'Submit paper') + '</button></span></div>';
    h += '<div class="run"><div><div class="qbox">';
    if (q.caseHtml) h += '<div class="case"><h4>' + esc(q['case']) + '</h4>' + q.caseHtml + '</div>';
    h += '<p class="qnum">Question ' + (run.idx + 1) + ' of ' + qs.length +
      (run.block ? ' · Paper ' + item.p + ', Q' + q.n : '') + ' · ' + esc(blockName(q.block)) + '</p>' +
      '<p class="qtext">' + esc(q.q) + '</p>';
    q.o.forEach(function (o, i) {
      var L = LETTERS[i], cls = 'opt';
      if (locked) { if (L === q.a) cls += ' right'; else if (L === picked) cls += ' wrong'; }
      else if (L === picked) cls += ' sel';
      h += '<button class="' + cls + '" data-pick="' + L + '"' + (locked ? ' disabled' : '') +
        ' aria-pressed="' + (L === picked) + '"><b>' + L + '</b><span>' + esc(o) + '</span></button>';
    });
    if (locked) {
      h += '<div class="why"><strong>' + (picked === q.a ? 'Correct.' : 'Answer ' + q.a + '.') + '</strong> ' + esc(q.why) + '</div>';
    }
    h += '<div class="qnav"><button class="btn" data-act="prev"' + (run.idx === 0 ? ' disabled' : '') + '>&larr; Previous</button>' +
      '<button class="btn" data-act="flag">' + (run.flags[key] ? 'Remove flag' : 'Flag for review') + '</button>' +
      '<button class="btn primary" data-act="next"' + (run.idx === qs.length - 1 ? ' disabled' : '') + '>Next &rarr;</button></div>' +
      '</div></div><aside class="side"><div class="nums">';
    qs.forEach(function (it, i) {
      var k = String(i), c = 'qn';
      if (run.answers[k] !== undefined) c += practice ? (run.answers[k] === it.q.a ? ' ok' : ' no') : ' ans';
      if (run.flags[k]) c += ' flag';
      if (i === run.idx) c += ' cur';
      h += '<button class="' + c + '" data-go="' + i + '" aria-label="Question ' + (i + 1) + '">' + (i + 1) + '</button>';
    });
    h += '</div><p class="legend">Shaded: answered. Underlined: flagged. Keys: A to D to answer, arrow keys to move, F to flag.</p></aside></div>';
    app.innerHTML = h;
    if (run.mode === 'timed') {
      tick = setInterval(function () {
        var t = remaining(), el = document.getElementById('timer');
        if (el) { el.textContent = fmt(t); el.className = 'timer' + (t < 600 ? ' low' : ''); }
        if (t <= 0) finish(true);
      }, 1000);
    }
  }
  function go(i) {
    var n = questionsFor(run).length;
    run.idx = Math.max(0, Math.min(n - 1, i)); save(); render(); window.scrollTo(0, 0);
  }
  function pick(L) {
    var key = String(run.idx);
    if (run.mode === 'practice' && run.answers[key] !== undefined) return;
    run.answers[key] = L; save(); render();
  }

  // ---------- results ----------
  function finish(timeUp) {
    stopTick();
    var qs = questionsFor(run), score = 0, byBlock = {};
    qs.forEach(function (it, i) {
      var b = it.q.block; byBlock[b] = byBlock[b] || { right: 0, total: 0 };
      byBlock[b].total++;
      if (run.answers[String(i)] === it.q.a) { score++; byBlock[b].right++; }
    });
    run.finished = true;
    var spent = Math.min(DURATION, used());
    var att = S.get('attempts', []);
    att.push({ paper: run.paper, label: run.block ? blockName(run.block) : 'Paper ' + run.paper, mode: run.mode === 'timed' ? 'Timed' : 'Practice',
      score: score, total: qs.length, date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) });
    S.set('attempts', att.slice(-40));
    S.del('run');
    results(qs, score, byBlock, spent, timeUp);
  }
  function results(qs, score, byBlock, spent, timeUp) {
    var pct = Math.round(score / qs.length * 100), pass = score / qs.length >= 0.65;
    var h = '<p class="eyebrow">Result</p><h1>' + esc(title(run)) + '</h1>' +
      (timeUp ? '<p class="muted">Time ran out, so the paper was submitted automatically.</p>' : '') +
      '<div class="score"><div class="big">' + score + ' / ' + qs.length + '</div><div><span class="pill ' + (pass ? 'pass' : 'fail') + '">' +
      (pass ? 'Pass' : 'Below the pass mark') + '</span><p class="muted">' + pct + '% against a 65% pass mark' +
      (run.mode === 'timed' ? '. Time used ' + fmt(spent) : '') + '</p></div></div>';
    h += '<h2>By topic</h2><div class="tw"><table><thead><tr><th>Topic</th><th>Score</th><th>%</th><th>Next step</th></tr></thead><tbody>';
    var link = { debt: 'securities.html#2a-debt-securities-12-questions', equities: 'securities.html#2b-equities-8-questions',
      other: 'securities.html#2c-other-asset-classes-and-products-19-questions', markets: 'markets.html', dealing: 'dealing.html',
      settlement: 'settlement.html', behaviour: 'behaviour.html', cases: 'recommendations.html' };
    D.blocks.forEach(function (b) {
      var r = byBlock[b.id]; if (!r) return;
      var p = Math.round(r.right / r.total * 100);
      h += '<tr><td>' + esc(b.name) + '</td><td>' + r.right + ' / ' + r.total + '</td><td>' + p + '%</td><td>' +
        (p >= 65 ? 'On track' : '<a href="' + link[b.id] + '">Reread this section</a>') + '</td></tr>';
    });
    h += '</tbody></table></div><div class="row"><button class="btn primary" data-act="menu">Back to mock exams</button>' +
      '<button class="btn" data-act="wrongonly">Show wrong answers only</button></div><h2>Review</h2><div id="review">';
    var lastCase = null;
    function caseKey(it) { return it.q.caseHtml ? it.p + '|' + it.q['case'] : null; }
    qs.forEach(function (it, i) {
      var q = it.q, mine = run.answers[String(i)], ok = mine === q.a, ck = caseKey(it);
      // The scenario is shown once, folded away, above the first question of each case study.
      if (ck && ck !== lastCase) {
        var allOk = qs.every(function (x, j) { return caseKey(x) !== ck || run.answers[String(j)] === x.q.a; });
        h += '<details class="revcase' + (allOk ? ' ok' : '') + '"><summary>' + esc(q['case']) + ': show the scenario</summary>' +
          '<div class="case">' + q.caseHtml + '</div></details>';
      }
      lastCase = ck;
      h += '<div class="rev ' + (ok ? 'ok' : 'no') + '"><p><strong>' + (i + 1) + '.</strong> ' + esc(q.q) + '</p>' +
        '<p>Your answer: ' + (mine ? '<strong>' + mine + '</strong>. ' + esc(q.o[LETTERS.indexOf(mine)]) : '<em>not answered</em>') + '</p>' +
        (ok ? '' : '<p>Correct answer: <strong>' + q.a + '</strong>. ' + esc(q.o[LETTERS.indexOf(q.a)]) + '</p>') +
        '<p class="muted">' + esc(q.why) + '</p></div>';
    });
    app.innerHTML = h + '</div>';
    window.scrollTo(0, 0);
  }

  // ---------- events ----------
  app.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var d = t.dataset;
    if (d.start) return start({ paper: d.start, mode: d.mode });
    if (d.block) return start({ block: d.block, mode: 'practice' });
    if (d.pick) return pick(d.pick);
    if (d.go !== undefined) return go(+d.go);
    switch (d.act) {
      case 'resume': run = S.get('run', null); if (!run) return menu(); run.from = Date.now(); save(); return render();
      case 'discard': S.del('run'); return menu();
      case 'clear': if (confirm('Clear all past attempts?')) { S.del('attempts'); menu(); } return;
      case 'prev': return go(run.idx - 1);
      case 'next': return go(run.idx + 1);
      case 'flag': var k = String(run.idx); if (run.flags[k]) delete run.flags[k]; else run.flags[k] = 1; save(); return render();
      case 'quit': pause(); return menu();
      case 'submit':
        var left = questionsFor(run).length - Object.keys(run.answers).length;
        if (confirm(left ? left + ' question(s) are unanswered. Submit anyway?' : 'Submit and see your result?')) finish(false);
        return;
      case 'menu': return menu();
      case 'wrongonly':
        var rev = document.getElementById('review'), on = rev.classList.toggle('wo');
        Array.prototype.forEach.call(rev.querySelectorAll('.rev.ok, .revcase.ok'), function (el) { el.style.display = on ? 'none' : ''; });
        t.textContent = on ? 'Show all answers' : 'Show wrong answers only';
        return;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!run || run.finished || e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toUpperCase();
    if (LETTERS.indexOf(k) > -1) { pick(k); e.preventDefault(); }
    else if (e.key === 'ArrowRight') go(run.idx + 1);
    else if (e.key === 'ArrowLeft') go(run.idx - 1);
    else if (k === 'F') { var key = String(run.idx); if (run.flags[key]) delete run.flags[key]; else run.flags[key] = 1; save(); render(); }
  });

  window.addEventListener('pagehide', pause);

  var block = new URLSearchParams(location.search).get('block');
  if (block && D.blocks.some(function (b) { return b.id === block; })) start({ block: block, mode: 'practice' });
  else menu();
})();
