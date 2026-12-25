/* Shared helpers: storage that never throws, section progress, home stats. */
window.J12 = (function () {
  var mem = {};
  function get(key, fallback) {
    try {
      var v = localStorage.getItem('j12.' + key);
      return v === null ? (key in mem ? mem[key] : fallback) : JSON.parse(v);
    } catch (e) { return key in mem ? mem[key] : fallback; }
  }
  function set(key, value) {
    mem[key] = value;
    try { localStorage.setItem('j12.' + key, JSON.stringify(value)); } catch (e) {}
  }
  function del(key) {
    delete mem[key];
    try { localStorage.removeItem('j12.' + key); } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // The mock papers have an edition number (set in build.py). Attempts saved on an earlier edition stay in
  // the history, marked as such, but an unfinished one is dropped and none counts as a best score.
  var EDITION = +(document.body.getAttribute('data-edition') || 1);
  if (get('edition', 1) !== EDITION) {
    del('run');
    set('attempts', get('attempts', []).map(function (a) {
      if (!a.old) { a.old = true; a.label += ' (earlier edition)'; }
      return a;
    }));
    set('edition', EDITION);
  }
  function best(paper) {
    var a = get('attempts', []).filter(function (x) { return x.paper === paper && x.total === 75 && !x.old; });
    if (!a.length) return null;
    return a.reduce(function (m, x) { return x.score > m.score ? x : m; });
  }

  // Sticky offsets follow the real header height; the menu closes when leaving it.
  var top = document.querySelector('.top');
  function hdr() {
    if (top) document.documentElement.style.setProperty('--hdr', top.offsetHeight + 'px');
  }
  hdr();
  window.addEventListener('resize', hdr);
  window.addEventListener('load', hdr);
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.top')) document.body.classList.remove('navopen');
  });

  // "I have studied this section" checkboxes
  var done = get('done', {});
  Array.prototype.forEach.call(document.querySelectorAll('[data-done]'), function (box) {
    var id = box.getAttribute('data-done');
    box.checked = !!done[id];
    box.addEventListener('change', function () {
      done = get('done', {});
      done[id] = box.checked;
      set('done', done);
    });
  });

  function home() {
    var d = get('done', {});
    var n = 0;
    Array.prototype.forEach.call(document.querySelectorAll('[data-status]'), function (el) {
      var ok = !!d[el.getAttribute('data-status')];
      if (ok) n++;
      el.textContent = ok ? 'Studied' : 'Not started';
      el.className = 's' + (ok ? ' ok' : '');
    });
    document.getElementById('st-sec').textContent = n + ' / 8';
    ['1', '2'].forEach(function (p) {
      var b = best(p);
      if (b) document.getElementById('st-p' + p).textContent = b.score + ' / 75';
    });
    var known = Object.keys(get('known', {})).length;
    var el = document.getElementById('st-fc');
    el.textContent = known + ' / ' + el.textContent.split('/')[1].trim();
  }

  return { get: get, set: set, del: del, esc: esc, best: best, home: home };
})();
