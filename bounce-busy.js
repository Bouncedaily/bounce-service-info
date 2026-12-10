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
  var el = null, bar = null, txt = null;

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
      '.bb-dash{animation:bb-pulse 1.1s ease-in-out infinite}@keyframes bb-pulse{50%{opacity:.25}}' +
      '@keyframes bb-spin{to{transform:rotate(360deg)}}@media print{#bb-bar,#bb-pill{display:none!important}}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    bar = document.createElement('div'); bar.id = 'bb-bar';
    el = document.createElement('div'); el.id = 'bb-pill'; el.setAttribute('data-noloader', ''); el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span class="bb-dot"></span><span class="bb-txt"></span>';
    txt = el.querySelector('.bb-txt');
    document.body.appendChild(bar); document.body.appendChild(el);
    if (!window.bounceLoaderHTML) {   // load the tyre artwork if the page didn't include it
      var ls = document.createElement('script'); ls.src = 'bounce-loader.js?v=7'; ls.onload = scanBlanks; document.head.appendChild(ls);
    }
  }
  // Rolling tyre inside every blank panel (empty chart / table body) while data loads.
  var phTimer = null, phEls = [], dashEls = [], fallback = null, sawOwn = false, fbText = 0;
  function blank(e) {
    // size from the bounding box: SVG elements have no offsetHeight, which used to let the tyre's own drawing
    // count as an "empty panel" and put a big tyre on top of the small one (covering "Loading…" text)
    var r = e.getBoundingClientRect();
    if (r.height < 120 || r.width < 220 || /^(SCRIPT|STYLE|SELECT|TEXTAREA|INPUT|BUTTON)$/.test(e.tagName)) return false;
    if (e.id === 'bb-pill' || e.id === 'bb-bar' || e.closest('[data-noloader],.bl-wrap,.bl-sp,.bb-ph')) return false;
    if (e.querySelector('.bl-wrap,.bl-sp')) return false;   // already shows a tyre
    if ((e.innerText || '').trim()) return false;
    return !e.querySelector('img,input,select,button,iframe,video');
  }
  function scanBlanks() {
    if (!shown || !window.bounceLoaderHTML) return;
    var root = document.querySelector('main,#app,.main,.content') || document.body;
    var all = root.querySelectorAll('div,section,canvas,svg,tbody,table'), found = [];
    all.forEach(function (e) {
      if (e.closest('.bb-ph') || found.some(function (f) { return f.contains(e); })) return;
      if (e.parentNode && e.parentNode !== document.body && blank(e)) found.push(e);
    });
    phEls.forEach(function (e) { if (found.indexOf(e) < 0) dropPh(e); });
    found.forEach(function (e) {
      if (e.__bbph) return;
      var host = (e.tagName === 'CANVAS' || e.tagName === 'SVG' || e.tagName === 'svg' || e.tagName === 'TBODY' || e.tagName === 'TABLE') ? e.parentNode : e;
      if (host.__bbph) return;
      var d = document.createElement('div'); d.className = 'bb-ph'; d.setAttribute('data-noloader', '');
      d.style.cssText = 'position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:5';
      d.style.flexDirection = 'column'; d.style.gap = '6px';
      d.innerHTML = window.bounceLoaderHTML().replace('class="bl-wrap"', 'class="bl-wrap bl-lg"') + '<span style="font:500 12px Inter,-apple-system,sans-serif;color:#64748b">Loading…</span>';
      var cs = getComputedStyle(host); if (cs.position === 'static') { host.__bbpos = 1; host.style.position = 'relative'; }
      host.appendChild(d); host.__bbph = d; phEls.push(host);
    });
    // number tiles still showing "—" pulse gently, so they read as loading rather than "no data" (big numbers only, not legends)
    root.querySelectorAll('div,span,strong,b,td').forEach(function (e) {
      if (!e.__bbdash && e.children.length === 0 && (e.textContent || '').trim() === '—' && !e.closest('[data-noloader]') && parseFloat(getComputedStyle(e).fontSize) >= 16) { e.__bbdash = 1; e.classList.add('bb-dash'); dashEls.push(e); }
    });
    // a page that has drawn nothing yet (no tyre anywhere on screen) gets one tyre in the middle
    // only for a page that has shown nothing at all: once the page shows its own tyre, or its content grows,
    // the centred one never comes back this load (it used to float over finished tables while a late request ran)
    var any = [].some.call(document.querySelectorAll('.bl-wrap,.bl-sp'), function (t) { var b = t.getBoundingClientRect(); return b.width > 0 && b.top < innerHeight && b.bottom > 0 && !t.closest('#bb-fallback'); });
    var textLen = (root.innerText || '').length;
    if (any) sawOwn = true;
    if (fallback && textLen > fbText + 200) { fallback.remove(); fallback = null; sawOwn = true; }
    if (!any && !fallback && !sawOwn) {
      fbText = textLen;
      fallback = document.createElement('div'); fallback.id = 'bb-fallback'; fallback.setAttribute('data-noloader', '');
      fallback.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;z-index:50';
      fallback.innerHTML = window.bounceLoaderHTML().replace('class="bl-wrap"', 'class="bl-wrap bl-lg"') + '<span style="font:500 12px Inter,-apple-system,sans-serif;color:#64748b">Loading…</span>';
      document.body.appendChild(fallback);
    } else if (any && fallback) { fallback.remove(); fallback = null; }
  }
  function dropPh(e) {
    if (e.__bbph && e.__bbph.parentNode) e.__bbph.parentNode.removeChild(e.__bbph);
    if (e.__bbpos) e.style.position = '';
    e.__bbph = null; e.__bbpos = 0; phEls = phEls.filter(function (x) { return x !== e; });
  }
  function clearPh() {
    phEls.slice().forEach(dropPh); clearInterval(phTimer); phTimer = null;
    dashEls.forEach(function (e) { e.classList.remove('bb-dash'); e.__bbdash = 0; }); dashEls = [];
    if (fallback) { fallback.remove(); fallback = null; }
    sawOwn = false;
  }

  function setText(t) { build(); if (txt) txt.textContent = t; }
  function show() {
    build(); if (!el) { document.addEventListener('DOMContentLoaded', show); return; }
    if (failed) return;
    // the tyre in each table / panel already shows loading, so no top pill or bar at first; only warn if it drags on
    shown = true; el.classList.remove('err'); if (!phTimer) { scanBlanks(); phTimer = setInterval(scanBlanks, 700); }
    slowTimers.push(setTimeout(function () { if (shown) { setText('Still loading — the database is slow right now…'); el.classList.add('on'); } }, 15000));
    slowTimers.push(setTimeout(function () { if (shown) setText('Still loading — this is taking much longer than usual…'); }, 60000));
  }
  function hide() {
    clearTimeout(showTimer); showTimer = null;
    slowTimers.forEach(clearTimeout); slowTimers = [];
    shown = false;
    if (bar) bar.classList.remove('on'); clearPh();
    if (el && !failed) el.classList.remove('on');
  }
  function fail() {
    failed = true; hide(); build(); if (!el) return;
    el.classList.add('on', 'err'); clearPh();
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
