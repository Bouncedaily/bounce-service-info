/* Bounce busy indicator (9 Dec 2026).
   Every dashboard shows the same "Loading data…" pill and a red bar along the top while its database calls
   are running, however the page itself draws its empty state (blank cards, "—", empty charts).
   It watches fetch() calls to Supabase, so no page code needs to change. Load it synchronously as the
   first script in <head>, so it sees the page's very first requests.
   - shows after 400 ms, so quick loads don't flash
   - after 15 s it says the database is slow; after 60 s it says so more firmly
   - if a call fails (network error or a 5xx), it says some data didn't load and offers Reload
   - background refreshes (auto-refresh timers) don't trigger it: only calls made while the page is first
     loading, or within 2 s of a click / filter change, count */
(function () {
  if (window.__bounceBusy || !window.fetch) return;
  window.__bounceBusy = true;

  var inflight = 0, showTimer = null, slowTimers = [], shown = false, failed = false;
  var pageStart = Date.now(), firstIdleAt = 0, lastAction = 0;
  var el = null, bar = null, txt = null, tyre = null;

  ['pointerdown', 'keydown', 'change'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastAction = Date.now(); }, true);
  });

  function isData(url) {
    url = String(url || '');
    return /supabase\.co\/(rest|functions|auth)\/v1\//.test(url) && !/error_log|client_errors|page_views/.test(url);
  }
  function foreground() {
    var now = Date.now();
    return !firstIdleAt || now - pageStart < 20000 || now - lastAction < 2000;
  }

  function build() {
    if (el || !document.body) return;
    var css = '#bb-bar{position:fixed;top:0;left:0;right:0;height:3px;z-index:2147483646;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .2s}' +
      '#bb-bar.on{opacity:1}#bb-bar::before{content:"";position:absolute;top:0;bottom:0;width:35%;background:#dc2626;animation:bb-slide 1.2s ease-in-out infinite}' +
      '@keyframes bb-slide{0%{left:-35%}100%{left:100%}}' +
      '#bb-pill{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483647;display:none;align-items:center;gap:8px;background:#0f172a;color:#fff;' +
      'font:500 12.5px/1.2 Inter,-apple-system,"Segoe UI",sans-serif;padding:7px 12px 7px 9px;border-radius:999px;box-shadow:0 4px 14px rgba(15,23,42,.18);max-width:420px}' +
      '#bb-pill.on{display:flex}#bb-pill.err{background:#b91c1c}' +
      '#bb-pill .bb-dot{width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,.3);border-top-color:#fff;animation:bb-spin .8s linear infinite;flex:none}' +
      '#bb-pill.err .bb-dot{display:none}#bb-pill button{all:unset;cursor:pointer;font-weight:700;text-decoration:underline;margin-left:4px}' +
      '@keyframes bb-spin{to{transform:rotate(360deg)}}@media print{#bb-bar,#bb-pill{display:none!important}}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    bar = document.createElement('div'); bar.id = 'bb-bar';
    el = document.createElement('div'); el.id = 'bb-pill'; el.setAttribute('data-noloader', ''); el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span class="bb-dot"></span><span class="bb-txt"></span>';
    txt = el.querySelector('.bb-txt');
    document.body.appendChild(bar); document.body.appendChild(el);
    // rolling tyre card: a floating, click-through card shown whenever data is loading, on every page
    tyre = document.createElement('div'); tyre.id = 'bb-tyre'; tyre.setAttribute('data-noloader', '');
    var css2 = '#bb-tyre{position:fixed;top:52px;left:50%;transform:translateX(-50%);z-index:2147483645;display:none;pointer-events:none;background:rgba(255,255,255,.94);color:#0f172a;border:1px solid #e5e7eb;border-radius:14px;padding:8px 14px 4px;box-shadow:0 6px 20px rgba(15,23,42,.12)}#bb-tyre.on{display:block}@media (prefers-color-scheme:dark){#bb-tyre{background:rgba(15,23,42,.94);color:#e2e8f0;border-color:#334155}}@media print{#bb-tyre{display:none!important}}';
    var st2 = document.createElement('style'); st2.textContent = css2; document.head.appendChild(st2);
    document.body.appendChild(tyre);
    if (!window.bounceLoaderHTML) {   // load the tyre artwork if the page didn't include it
      var ls = document.createElement('script'); ls.src = 'bounce-loader.js?v=2'; ls.onload = fillTyre; document.head.appendChild(ls);
    } else fillTyre();
  }
  function fillTyre() { if (tyre && window.bounceLoaderHTML && !tyre.firstChild) tyre.innerHTML = window.bounceLoaderHTML(); }

  function setText(t) { build(); if (txt) txt.textContent = t; }
  function show() {
    build(); if (!el) { document.addEventListener('DOMContentLoaded', show); return; }
    if (failed) return;
    shown = true; el.classList.remove('err'); setText('Loading data…');
    bar.classList.add('on'); el.classList.add('on'); fillTyre(); if (tyre) tyre.classList.add('on');
    slowTimers.push(setTimeout(function () { if (shown) setText('Still loading — the database is slow right now…'); }, 15000));
    slowTimers.push(setTimeout(function () { if (shown) setText('Still loading — this is taking much longer than usual…'); }, 60000));
  }
  function hide() {
    clearTimeout(showTimer); showTimer = null;
    slowTimers.forEach(clearTimeout); slowTimers = [];
    shown = false;
    if (bar) bar.classList.remove('on'); if (tyre) tyre.classList.remove('on');
    if (el && !failed) el.classList.remove('on');
  }
  function fail() {
    failed = true; hide(); build(); if (!el) return;
    el.classList.add('on', 'err'); if (tyre) tyre.classList.remove('on');
    txt.innerHTML = 'Some data didn’t load (the database is busy). <button type="button">Reload</button>';
    txt.querySelector('button').onclick = function () { location.reload(); };
  }

  function start() {
    if (failed && Date.now() - lastAction < 2000) { failed = false; if (el) el.classList.remove('on', 'err'); }   // user retried
    inflight++;
    if (!showTimer && !shown) showTimer = setTimeout(function () { showTimer = null; if (inflight > 0) show(); }, 400);
  }
  function end(ok) {
    inflight = Math.max(0, inflight - 1);
    if (!ok) fail();
    if (inflight === 0) { if (!firstIdleAt) firstIdleAt = Date.now(); setTimeout(function () { if (inflight === 0) hide(); }, 150); }
  }

  var orig = window.fetch;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url);
    if (!isData(url) || !foreground()) return orig.apply(this, arguments);
    start();
    return orig.apply(this, arguments).then(function (r) {
      end(!(r && r.status >= 500)); return r;
    }, function (e) {
      end(e && e.name === 'AbortError'); throw e;   // a request the page cancelled itself is not a failure
    });
  };
})();
