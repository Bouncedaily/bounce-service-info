/* Bounce loader: a rolling tyre shown wherever a page says "Loading…".
   Load with <script src="bounce-loader.js" defer></script>. No page code needs to change:
   any element whose only content is a short "Loading…" text gets the tyre in front of it,
   and the tyre goes away when the page replaces that text. window.bounceLoaderHTML() gives the markup for manual use. */
(function () {
  if (window.bounceLoaderHTML) return;
  var tread = '';
  for (var i = 0; i < 20; i++) tread += '<rect x="-4" y="-49" width="8" height="7" rx="1.6" fill="#3d444c" transform="rotate(' + i * 18 + ')"/>';
  var spokes = '';
  for (var j = 0; j < 5; j++) spokes += '<rect x="-2.6" y="-24" width="5.2" height="24" rx="1.5" fill="#dc2626" transform="rotate(' + j * 72 + ')"/>';
  var svg = '<svg viewBox="-50 -50 100 100" aria-hidden="true">' +
    '<circle r="48" fill="#1b1e22"/>' + tread +
    '<circle r="41" fill="#272b31"/>' +
    '<path id="bl-arc" d="M -32 0 A 32 32 0 1 1 32 0 A 32 32 0 1 1 -32 0" fill="none"/>' +
    '<text font-family="Inter,Arial,sans-serif" font-weight="800" font-size="12.5" letter-spacing="1.5" fill="#fff">' +
    '<textPath href="#bl-arc" startOffset="25%" text-anchor="middle">BOUNCE</textPath></text>' +
    '<circle r="27" fill="#0f1114" stroke="#4b525b" stroke-width="1.5"/>' + spokes +
    '<circle r="7.5" fill="#15181b" stroke="#dc2626" stroke-width="2"/><circle r="2.5" fill="#9aa2ab"/></svg>';
  var markup = '<span class="bl-wrap" role="img" aria-label="Loading"><span class="bl-tyre">' + svg + '</span><span class="bl-road"></span></span>';
  window.bounceLoaderHTML = function () { return markup; };

  var css = '.bl-wrap{position:relative;display:inline-block;width:128px;height:52px;vertical-align:middle;margin-right:8px}' +
    '.bl-tyre{position:absolute;left:0;bottom:4px;width:46px;height:46px;animation:bl-roll 1.7s ease-in-out infinite alternate}' +
    '.bl-tyre svg{display:block;width:46px;height:46px;animation:bl-spin 1.7s ease-in-out infinite alternate}' +
    '.bl-road{position:absolute;left:0;right:0;bottom:2px;height:2px;border-radius:2px;background:currentColor;opacity:.18}' +
    '@keyframes bl-roll{to{transform:translateX(82px)}}@keyframes bl-spin{to{transform:rotate(205deg)}}' +
    '@media (prefers-reduced-motion:reduce){.bl-tyre,.bl-tyre svg{animation-duration:6s}}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  var RX = /^\s*(Loading|Fetching|Refreshing|Calculating|Please wait)[A-Za-z0-9\s.…—\-'\/&,()]{0,60}$/i;
  var SKIP = { BUTTON: 1, OPTION: 1, SELECT: 1, SCRIPT: 1, STYLE: 1, TEXTAREA: 1, A: 1, LABEL: 1, TITLE: 1 };
  function hasLoader(p) { return p.firstChild && p.firstChild.nodeType === 1 && p.firstChild.className === 'bl-wrap'; }
  function check(t) {
    var p = t.parentNode; if (!p || p.nodeType !== 1 || SKIP[p.tagName] || p.closest('button,select,[data-noloader]')) return;
    var only = p.childNodes.length === 1 || (p.childNodes.length === 2 && hasLoader(p));
    if (!only) return;
    var ok = RX.test(t.nodeValue || '');
    if (ok && !hasLoader(p)) { var d = document.createElement('span'); d.innerHTML = markup; p.insertBefore(d.firstChild, t); }
    else if (!ok && hasLoader(p)) p.removeChild(p.firstChild);
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) { check(root); return; }
    if (root.nodeType !== 1 || root.className === 'bl-wrap') return;
    var w = document.createTreeWalker(root, 4, null), n, c = 0;
    while ((n = w.nextNode()) && c++ < 4000) check(n);
  }
  function start() {
    scan(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === 'characterData') check(m.target);
        else m.addedNodes.forEach(function (n) { scan(n); });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
