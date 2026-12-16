/* Flashcards: decks, flip, mark known, shuffle. */
(function () {
  var ALL = window.J12_CARDS, S = window.J12, esc = S.esc;
  var app = document.getElementById('fc-app');
  var decks = [];
  ALL.forEach(function (c) { if (decks.indexOf(c.deck) < 0) decks.push(c.deck); });
  var st = { deck: 'All', hideKnown: true, order: [], pos: 0, back: false };

  function known() { return S.get('known', {}); }
  function pool() {
    var k = known();
    return ALL.filter(function (c) {
      return (st.deck === 'All' || c.deck === st.deck) && !(st.hideKnown && k[c.id]);
    });
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function deal(doShuffle) {
    var p = pool().map(function (c) { return c.id; });
    st.order = doShuffle ? shuffle(p) : p; st.pos = 0; st.back = false; render();
  }
  function byId(id) { for (var i = 0; i < ALL.length; i++) if (ALL[i].id === id) return ALL[i]; }
  function countKnown(deck) {
    var k = known(), n = 0, t = 0;
    ALL.forEach(function (c) { if (deck === 'All' || c.deck === deck) { t++; if (k[c.id]) n++; } });
    return [n, t];
  }

  function render() {
    var ck = countKnown(st.deck), h = '<div class="chips" role="group" aria-label="Decks">';
    ['All'].concat(decks).forEach(function (d) {
      var c = countKnown(d);
      h += '<button class="chip' + (d === st.deck ? ' on' : '') + '" data-deck="' + esc(d) + '">' + esc(d) + ' ' + c[0] + '/' + c[1] + '</button>';
    });
    h += '</div><div class="prog" aria-hidden="true"><i style="width:' + (ck[1] ? ck[0] / ck[1] * 100 : 0) + '%"></i></div>' +
      '<p class="muted">' + ck[0] + ' of ' + ck[1] + ' known in this deck. ' +
      '<label><input type="checkbox" id="hk"' + (st.hideKnown ? ' checked' : '') + '> Hide cards I know</label></p><div class="fcwrap">';
    if (!st.order.length) {
      h += '<div class="fc back" style="cursor:default"><div class="txt">' +
        (ck[1] && ck[0] === ck[1] ? 'You know every card in this deck.' : 'No cards to show.') + '</div></div>' +
        '<div class="fcbtns"><button class="btn" data-act="reset">Reset this deck</button></div>';
    } else if (st.pos >= st.order.length) {
      h += '<div class="fc back" style="cursor:default"><div class="txt">End of the round. ' + pool().length + ' card(s) still to learn.</div></div>' +
        '<div class="fcbtns"><button class="btn primary" data-act="again-round">Go again</button><button class="btn" data-act="reset">Reset this deck</button></div>';
    } else {
      var c = byId(st.order[st.pos]);
      h += '<p class="muted center">Card ' + (st.pos + 1) + ' of ' + st.order.length + ' · ' + esc(c.deck) + '</p>' +
        '<button class="fc' + (st.back ? ' back' : '') + '" data-act="flip" aria-live="polite">' +
        '<span class="side-l">' + (st.back ? 'Answer' : 'Question, tap to flip') + '</span>' +
        '<span class="txt">' + esc(st.back ? c.b : c.f) + '</span></button>' +
        '<div class="fcbtns"><button class="btn" data-act="miss">Again</button>' +
        '<button class="btn primary" data-act="got">Got it</button>' +
        '<button class="btn" data-act="shuffle">Shuffle</button></div>' +
        '<p class="muted center">Space to flip. Right arrow: got it. Left arrow: again.</p>';
    }
    app.innerHTML = h + '</div>';
  }
  function mark(isKnown) {
    if (st.pos >= st.order.length) return;
    var k = known(), id = st.order[st.pos];
    if (isKnown) k[id] = 1; else delete k[id];
    S.set('known', k); st.pos++; st.back = false; render();
  }

  app.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.dataset.deck) { st.deck = t.dataset.deck; return deal(false); }
    switch (t.dataset.act) {
      case 'flip': st.back = !st.back; render(); var f = app.querySelector('.fc'); if (f) f.focus(); return;
      case 'got': return mark(true);
      case 'miss': return mark(false);
      case 'shuffle': return deal(true);
      case 'again-round': return deal(true);
      case 'reset':
        var k = known();
        ALL.forEach(function (c) { if (st.deck === 'All' || c.deck === st.deck) delete k[c.id]; });
        S.set('known', k); return deal(false);
    }
  });
  app.addEventListener('change', function (e) {
    if (e.target.id === 'hk') { st.hideKnown = e.target.checked; deal(false); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || st.pos >= st.order.length) return;
    if (e.key === ' ' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') { st.back = !st.back; render(); e.preventDefault(); }
    else if (e.key === 'ArrowRight') mark(true);
    else if (e.key === 'ArrowLeft') mark(false);
  });
  deal(false);
})();
