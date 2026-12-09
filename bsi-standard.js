/* Bounce Service Info — shared formats for every dashboard (9 Dec 2026).
   One way to show dates, money, percentages, phone numbers and the "Updated" time, so the same
   thing reads the same on every page. Dashboards call window.BSI.*; their own fmt helpers delegate here.

   date      09 Dec 2026          dateTime  09 Dec, 10:05 am      month  Dec 2026   (always "Sep", never "Sept")
   money     ₹71,320 below 1 lakh, ₹7.89L from 1 lakh, ₹1.23Cr from 1 crore      pct  89% (pct(x,1) → 89.3%)
   phone     ••••••4568           stamp     "Updated 10:32 am" */
(function () {
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var DASH = '—';
  function toDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { var p = v.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }  // a plain day: no timezone shift
    if (typeof v === 'string') {   // "2026-12-06 14:49[:ss]" with no zone = local (IST) time; Safari can't parse the space form itself
      var m = v.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
      if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    }
    var d = new Date(v); return isNaN(d) ? null : d;
  }
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function time(v) {
    var d = toDate(v); if (!d) return DASH;
    var h = d.getHours(), ap = h < 12 ? 'am' : 'pm'; h = h % 12 || 12;
    return h + ':' + pad(d.getMinutes()) + ' ' + ap;
  }
  function date(v) { var d = toDate(v); return d ? pad(d.getDate()) + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() : DASH; }
  function dateShort(v) { var d = toDate(v); return d ? pad(d.getDate()) + ' ' + MON[d.getMonth()] : DASH; }
  function dateTime(v) { var d = toDate(v); return d ? pad(d.getDate()) + ' ' + MON[d.getMonth()] + ', ' + time(d) : DASH; }
  function month(v) {
    if (typeof v === 'string' && /^\d{4}-\d{2}$/.test(v)) v = v + '-01';
    var d = toDate(v); return d ? MON[d.getMonth()] + ' ' + d.getFullYear() : DASH;
  }
  function num(n, dp) {
    if (n == null || n === '' || isNaN(+n)) return DASH;
    return (+n).toLocaleString('en-IN', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 });
  }
  function money(n) {
    if (n == null || n === '' || isNaN(+n)) return DASH;
    n = +n; var s = n < 0 ? '-' : '', a = Math.abs(n);
    if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + 'Cr';
    if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(2) + 'L';
    return s + '₹' + Math.round(a).toLocaleString('en-IN');
  }
  function pct(n, dp) { return (n == null || n === '' || isNaN(+n)) ? DASH : (+n).toFixed(dp || 0) + '%'; }
  function phone(p) { p = String(p == null ? '' : p).replace(/\D/g, ''); return p.length >= 4 ? '••••••' + p.slice(-4) : (p ? '••••' : DASH); }
  function stamp(el, when) {   // writes "Updated 10:32 am" into an element (or returns the text)
    var t = 'Updated ' + time(when || new Date());
    if (typeof el === 'string') el = document.getElementById(el);
    if (el) { el.textContent = t; el.classList.add('bsi-updated'); }
    return t;
  }
  window.BSI = { date: date, dateShort: dateShort, dateTime: dateTime, month: month, time: time, num: num, money: money, pct: pct, phone: phone, stamp: stamp, MON: MON };
})();
