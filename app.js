/* ==========================================================================
   LeakFinder by MonoMint — app.js (v1.0.0)
   Everything runs in this browser: no server, no account, no request carries
   what you typed. The fixed-cost rows live in the HTML (static, readable
   without JS); this file only binds them, adds the numbers up and draws the
   charts with SVG.
   ========================================================================== */
(function () {
  'use strict';

  var STORE_KEY = 'monomint.leakfinder.v1';
  var RATE = 0.07;          /* annual 7% — a stated assumption, not advice */
  var MONTH_RATE = RATE / 12;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var num = function (n) { return Math.round(n || 0).toLocaleString('ko-KR'); };
  var clamp = function (n, lo, hi) { return Math.min(hi, Math.max(lo, n)); };

  /* 만원 단위로 줄여 쓴다: 1,488,000 → 148.8만 / 16,812,000 → 1,681만 */
  function man(n) {
    var v = (n || 0) / 10000;
    if (Math.abs(v) >= 1000) { return num(v) + '만'; }
    return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '') + '만';
  }

  function track(name, params) {
    if (typeof gtag === 'function') { gtag('event', name, params || {}); }
  }

  /* ---------- items ---------- */
  var items = [];

  function readItems() {
    items = $$('.item').map(function (el) {
      var type = el.getAttribute('data-type');
      var it = {
        el: el,
        id: el.getAttribute('data-id'),
        name: $('.item-txt b', el).textContent.trim(),
        type: type,
        def: parseFloat(el.getAttribute('data-def')) || 0,
        unit: parseFloat(el.getAttribute('data-unit')) || 0,
        actMode: el.getAttribute('data-act-mode'),
        actTo: parseFloat(el.getAttribute('data-act-to')) || 0,
        actPct: parseFloat(el.getAttribute('data-act-pct')) || 0,
        actLabel: el.getAttribute('data-act-label') || '줄이기',
        tgl: $('.tgl', el),
        body: $('.item-body', el),
        numInput: $('[data-role="num"]', el),
        range: $('[data-role="range"]', el),
        amt: $('[data-role="amt"]', el),
        save: $('[data-role="save"]', el),
        actionBtn: $('[data-act="action"]', el),
        cat: el.closest('.cat').getAttribute('data-cat'),
        catName: $('.cat-head h3', el.closest('.cat')).textContent.trim(),
        min: parseFloat($('[data-role="range"]', el).getAttribute('min')) || 0,
        max: parseFloat($('[data-role="range"]', el).getAttribute('max')) || 100000,
        step: parseFloat($('[data-role="range"]', el).getAttribute('step')) || 1,
        on: $('.tgl', el).getAttribute('aria-checked') === 'true',
        val: parseFloat($('[data-role="range"]', el).value) || 0,
        act: false
      };
      it.defOn = it.on;
      return it;
    });
  }

  function monthly(it) {
    if (!it.on) { return 0; }
    if (it.type === 'count') { return it.val * it.unit; }
    if (it.type === 'annual') { return it.val / 12; }
    return it.val;
  }

  function target(it) {
    var now = it.val;
    if (it.actMode === 'cancel') { return 0; }
    if (it.actMode === 'count') { return it.actTo * it.unit; }
    if (it.actMode === 'pct') {
      var base = it.type === 'count' ? now * it.unit : (it.type === 'annual' ? now / 12 : now);
      return Math.round(base * (100 - it.actPct) / 100);
    }
    return it.actTo;
  }

  function saving(it) {
    if (!it.on) { return 0; }
    return Math.max(0, monthly(it) - target(it));
  }

  function totals() {
    var now = 0, save = 0, chosen = 0;
    var byCat = {};
    items.forEach(function (it) {
      var m = monthly(it), s = saving(it);
      now += m; save += s;
      if (it.act && s > 0) { chosen += s; }
      if (!byCat[it.cat]) { byCat[it.cat] = { name: it.catName, now: 0, save: 0, chosen: 0 }; }
      byCat[it.cat].now += m;
      byCat[it.cat].save += s;
      if (it.act && s > 0) { byCat[it.cat].chosen += s; }
    });
    return { now: now, save: save, chosen: chosen, after: now - chosen, rate: now > 0 ? save / now : 0, byCat: byCat };
  }

  /* ---------- paint ---------- */
  function fmtInput(v) { return num(v); }

  function paintItem(it) {
    it.tgl.setAttribute('aria-checked', it.on ? 'true' : 'false');
    it.el.classList.toggle('is-off', !it.on);
    it.body.hidden = !it.on;
    it.amt.textContent = num(monthly(it));
    it.range.value = String(it.val);
    if (document.activeElement !== it.numInput) { it.numInput.value = fmtInput(it.val); }
    var s = saving(it);
    it.save.textContent = '−' + num(s) + '원';
    it.actionBtn.setAttribute('aria-pressed', it.act ? 'true' : 'false');
    it.actionBtn.disabled = s <= 0;
    it.actionBtn.style.opacity = s <= 0 ? '.45' : '';
    it.el.classList.toggle('is-saved', it.act && s > 0);
  }

  function paint() {
    items.forEach(paintItem);

    /* category sums */
    $$('.cat').forEach(function (catEl) {
      var key = catEl.getAttribute('data-cat');
      var sum = items.filter(function (it) { return it.cat === key; }).reduce(function (a, it) { return a + monthly(it); }, 0);
      var out = $('[data-role="cat-sum"]', catEl);
      out.textContent = sum > 0 ? num(sum) + '원' : '0원';
      out.classList.toggle('is-on', sum > 0);
    });

    var t = totals();
    var r = {
      save: t.save,
      year: t.save * 12,
      fv5: future(t.save, 60),
      fv10: future(t.save, 120),
      simple5: t.save * 60,
      chosen: t.chosen,
      rate: t.rate,
      now: t.now,
      after: t.after
    };

    $('#monthLeak').textContent = num(r.save);
    $('#resultCap').innerHTML = '월 고정비 <b>' + num(Math.round(t.now)) + '원</b> 중 <b>' +
      (t.now > 0 ? (r.rate * 100).toFixed(1) : '0') + '%</b>가 줄일 수 있는 돈입니다.';
    $('#statYear').innerHTML = man(r.year) + '<small>원</small>';
    $('#statYearM').textContent = num(r.year) + '원';
    $('#stat5').innerHTML = man(r.fv5) + '<small>원</small>';
    $('#stat5M').textContent = '원금 ' + man(r.simple5) + '원';
    $('#stat10').innerHTML = man(r.fv10) + '<small>원</small>';
    $('#stat10M').textContent = '연 7% 복리 가정';

    $('#chosenMonth').textContent = num(r.chosen);
    $('#chosenYear').textContent = num(r.chosen * 12);
    $('#afterNow').textContent = num(Math.round(t.after));

    var diag = diagnosis(t);
    var badge = $('#diagBadge');
    badge.setAttribute('data-level', diag.level);
    badge.innerHTML = diag.badge;
    $('#diagText').innerHTML = diag.text;

    paintBars(t);
    paintChart(t.save);
    paintPlan(t);

    $('#dockLeak').textContent = num(t.save) + '원';

    /* the dock number and the result card carry the same figure; announce it
       once per change instead of on every keystroke. */
    clearTimeout(paint.ariaTimer);
    paint.ariaTimer = setTimeout(function () {
      $('#ariaSummary').textContent = '한 달 새는 돈 ' + num(t.save) + '원, 1년 ' +
        num(t.save * 12) + '원. 실행 선택 ' + num(t.chosen) + '원.';
    }, 500);
  }

  /* future value of a monthly deposit, 7% a year, compounded monthly */
  function future(monthlyAmount, months) {
    if (!monthlyAmount) { return 0; }
    if (!MONTH_RATE) { return monthlyAmount * months; }
    return monthlyAmount * (Math.pow(1 + MONTH_RATE, months) - 1) / MONTH_RATE;
  }

  function diagnosis(t) {
    var top = Object.keys(t.byCat).map(function (k) { return t.byCat[k]; })
      .sort(function (a, b) { return b.save - a.save; })[0];
    var topTxt = top && top.save > 0
      ? '가장 큰 누수는 <b>' + top.name + '</b> 월 <span class="mono">' + num(top.save) + '원</span>입니다.'
      : '지금은 줄일 항목이 없습니다.';
    var year = t.save * 12;
    if (t.now === 0) {
      return {
        level: 'low', badge: '진단 대기',
        text: '항목을 하나 켜면 바로 계산합니다. 실제 청구서의 월 요금을 넣을수록 정확해집니다.'
      };
    }
    if (t.rate < 0.15) {
      return {
        level: 'low', badge: '누수 <b>적음</b>',
        text: '고정비의 <b>' + (t.rate * 100).toFixed(1) + '%</b>가 줄일 수 있는 돈입니다. ' + topTxt +
          ' 1년으로 모으면 <span class="mono">' + num(year) + '원</span>이니, 하나만 정리해도 체감은 납니다.'
      };
    }
    if (t.rate < 0.3) {
      return {
        level: 'mid', badge: '누수 <b>주의</b>',
        text: '고정비의 <b>' + (t.rate * 100).toFixed(1) + '%</b>, 1년 <span class="mono">' + num(year) +
          '원</span>이 새고 있습니다. ' + topTxt + ' 요금제 하향처럼 되돌리기 쉬운 것부터 시작하세요.'
      };
    }
    if (t.rate < 0.45) {
      return {
        level: 'mid', badge: '누수 <b>많음</b>',
        text: '고정비의 <b>' + (t.rate * 100).toFixed(1) + '%</b>가 새고 있습니다. ' + topTxt +
          ' 통신과 구독은 해지·변경에 위약금이 거의 없으니 이번 주에 정리해도 1년 <span class="mono">' +
          num(year) + '원</span>이 남습니다.'
      };
    }
    return {
      level: 'high', badge: '누수 <b>심함</b>',
      text: '고정비의 <b>' + (t.rate * 100).toFixed(1) + '%</b>가 줄일 수 있는 돈입니다. ' + topTxt +
        ' 상위 3개만 정리해도 1년 <span class="mono">' + num(year) + '원</span>입니다. ' +
        '통신 → 구독 → 멤버십 순서로 손대면 됩니다.'
    };
  }

  function paintBars(t) {
    var keys = ['ott', 'tel', 'habit', 'fixed'];
    var max = 1;
    keys.forEach(function (k) { if (t.byCat[k]) { max = Math.max(max, t.byCat[k].now); } });
    keys.forEach(function (k) {
      var c = t.byCat[k];
      if (!c) { return; }
      var row = $('[data-bar="' + k + '"]');
      if (!row) { return; }
      $('.bar-now', row).style.width = (c.now / max * 100) + '%';
      $('.bar-save', row).style.width = (c.save / max * 100) + '%';
      $('.bar-val', row).innerHTML = c.save > 0
        ? num(c.save) + '<i>원</i>'
        : '<i style="color:#6f7a77">0원</i>';
      row.setAttribute('aria-label', c.name + ' 고정비 ' + num(c.now) + '원 중 ' + num(c.save) + '원 절감 가능');
    });
  }

  /* ---------- SVG: 7% compound vs plain savings ---------- */
  function paintChart(monthlySave) {
    var svg = $('#growthChart');
    if (!svg) { return; }
    var W = 320, H = 132, L = 4, R = 4, T = 12, B = 24;
    var iw = W - L - R, ih = H - T - B;
    var pts = [], simple = [], months = 120;
    var maxV = Math.max(1, future(monthlySave, months), monthlySave * months);
    for (var m = 0; m <= months; m += 3) {
      var fv = future(monthlySave, m);
      var sp = monthlySave * m;
      pts.push([L + iw * (m / months), T + ih - ih * (fv / maxV)]);
      simple.push([L + iw * (m / months), T + ih - ih * (sp / maxV)]);
    }
    function path(list) {
      return list.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    }
    var area = path(pts) + ' L' + (L + iw).toFixed(1) + ' ' + (T + ih) + ' L' + L + ' ' + (T + ih) + ' Z';
    var grid = '';
    [0.25, 0.5, 0.75].forEach(function (y) {
      var yy = (T + ih - ih * y).toFixed(1);
      grid += '<line x1="' + L + '" y1="' + yy + '" x2="' + (L + iw) + '" y2="' + yy +
        '" stroke="rgba(255,255,255,.075)" stroke-width="1"/>';
    });
    var xTicks = '';
    [[0, '0'], [60, '5년'], [120, '10년']].forEach(function (tk) {
      var x = (L + iw * (tk[0] / months));
      x = tk[0] === 0 ? L + 1 : (tk[0] === 120 ? L + iw - 1 : x);
      var anchor = tk[0] === 0 ? 'start' : (tk[0] === 120 ? 'end' : 'middle');
      xTicks += '<text x="' + x.toFixed(1) + '" y="' + (H - 6) + '" fill="#7f8a87" font-size="9" text-anchor="' +
        anchor + '" font-family="ui-monospace,monospace">' + tk[1] + '</text>';
    });
    var last = pts[pts.length - 1];
    var mark = monthlySave > 0
      ? '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="3.2" fill="#38f2c7"/>'
      : '';
    svg.innerHTML =
      '<defs><linearGradient id="gFill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#38f2c7" stop-opacity=".26"/>' +
      '<stop offset="1" stop-color="#38f2c7" stop-opacity="0"/></linearGradient></defs>' +
      grid +
      '<path d="' + area + '" fill="url(#gFill)"/>' +
      '<path d="' + path(simple) + '" fill="none" stroke="#6d7875" stroke-width="1" stroke-dasharray="2 3"/>' +
      '<path d="' + path(pts) + '" fill="none" stroke="#38f2c7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      mark + xTicks;
  }

  /* ---------- action plan ---------- */
  function paintPlan(t) {
    var list = $('#planList');
    var chosen = items.filter(function (it) { return it.on && it.act && saving(it) > 0; })
      .sort(function (a, b) { return saving(b) - saving(a); });
    if (!chosen.length) {
      list.innerHTML = '<li class="plan-empty" style="display:block;border:0;padding:0">' +
        '아직 고른 항목이 없습니다. 위 항목의 <b style="color:#c9d4d1">줄이기·해지</b> 버튼을 누르면 실행분이 여기에 쌓입니다.</li>';
    } else {
      list.innerHTML = chosen.map(function (it) {
        return '<li><span class="plan-name"><b>' + escapeHtml(it.name) + '</b> ' +
          escapeHtml(it.actLabel) + '</span><span class="plan-amt">−' + num(saving(it)) + '원</span></li>';
      }).join('');
    }
    $('#planTotal').innerHTML = '실행하면 월 <b>' + num(t.chosen) + '원</b> · 연 <b>' + num(t.chosen * 12) + '원</b>';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- state: URL hash > localStorage > page defaults ---------- */
  function b64e(str) {
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64d(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) { s += '='; }
    return atob(s);
  }

  function encode() {
    var o = { v: 1, i: {} };
    items.forEach(function (it) { o.i[it.id] = [it.on ? 1 : 0, it.val, it.act ? 1 : 0]; });
    return b64e(JSON.stringify(o));
  }

  function apply(data) {
    if (!data || !data.i) { return false; }
    var hit = 0;
    items.forEach(function (it) {
      var row = data.i[it.id];
      if (!row || !Array.isArray(row)) { return; }
      it.on = !!row[0];
      var v = parseFloat(row[1]);
      if (isFinite(v)) { it.val = clamp(v, it.min, it.max); }
      it.act = !!row[2];
      hit++;
    });
    return hit > 0;
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, h: encode() }));
    } catch (e) { /* private mode */ }
  }

  var hashTimer = 0;
  function writeHash() {
    try {
      history.replaceState(null, '', location.pathname + location.search + '#s=' + encode());
    } catch (e) { /* file:// or blocked history */ }
  }
  function scheduleHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(function () { writeHash(); saveLocal(); }, 350);
  }

  function shareUrl() {
    return location.origin + location.pathname + location.search + '#s=' + encode();
  }

  /* ---------- share text ---------- */
  function shareText() {
    var t = totals();
    var chosen = items.filter(function (it) { return it.on && it.act && saving(it) > 0; })
      .sort(function (a, b) { return saving(b) - saving(a); }).slice(0, 3);
    var lines = [
      '[LeakFinder] 내 고정비 누수 진단',
      '월 새는 돈 ' + num(t.save) + '원 · 1년 ' + num(t.save * 12) + '원',
      '5년 7% 복리 ' + num(future(t.save, 60)) + '원 · 10년 ' + num(future(t.save, 120)) + '원'
    ];
    if (chosen.length) {
      lines.push('줄일 항목: ' + chosen.map(function (it) {
        return it.name + ' −' + num(saving(it));
      }).join(', '));
    }
    lines.push(shareUrl());
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); resolve(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  /* ---------- result image (canvas, drawn from the numbers) ---------- */
  function makeCard() {
    var t = totals();
    var W = 1080, H = 1350;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    var KR = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
    var MONO = 'ui-monospace,Menlo,Consolas,monospace';

    g.fillStyle = '#060809';
    g.fillRect(0, 0, W, H);
    var glow = g.createRadialGradient(W / 2, -120, 40, W / 2, -120, 760);
    glow.addColorStop(0, 'rgba(56,242,199,.22)');
    glow.addColorStop(1, 'rgba(56,242,199,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, 720);

    g.strokeStyle = 'rgba(56,242,199,.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(80, 84); g.lineTo(1000, 84);
    g.stroke();

    g.fillStyle = '#38f2c7';
    g.font = '700 26px ' + MONO;
    g.fillText('MONOMINT · LEAKFINDER', 80, 152);

    g.fillStyle = '#f0f4f2';
    g.font = '800 58px ' + KR;
    g.fillText('내 고정비 누수 진단', 80, 240);

    g.fillStyle = '#7f8a87';
    g.font = '400 27px ' + KR;
    g.fillText('월 고정비 ' + num(t.now) + '원 중 ' + (t.rate * 100).toFixed(1) + '%', 80, 292);

    g.fillStyle = '#38f2c7';
    g.font = '800 124px ' + KR;
    g.fillText(num(t.save), 74, 448);
    var w = g.measureText(num(t.save)).width;
    g.fillStyle = '#b6c1be';
    g.font = '700 40px ' + KR;
    g.fillText('원', 74 + w + 14, 448);
    g.fillStyle = '#8b9693';
    g.font = '400 26px ' + KR;
    g.fillText('한 달에 새는 돈', 80, 496);

    g.strokeStyle = 'rgba(255,255,255,.085)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(80, 546); g.lineTo(1000, 546); g.stroke();

    var rows = [
      ['1년', num(t.save * 12) + '원'],
      ['5년 · 연 7% 복리', num(future(t.save, 60)) + '원'],
      ['10년 · 연 7% 복리', num(future(t.save, 120)) + '원']
    ];
    rows.forEach(function (r, i) {
      var y = 620 + i * 104;
      g.fillStyle = '#8b9693';
      g.font = '600 30px ' + KR;
      g.fillText(r[0], 80, y);
      g.fillStyle = '#eef4f2';
      g.font = '800 44px ' + KR;
      g.textAlign = 'right';
      g.fillText(r[1], 1000, y + 2);
      g.textAlign = 'left';
    });

    var chosen = items.filter(function (it) { return it.on && it.act && saving(it) > 0; })
      .sort(function (a, b) { return saving(b) - saving(a); }).slice(0, 3);
    g.fillStyle = '#9fe9d9';
    g.font = '700 26px ' + KR;
    g.fillText(chosen.length ? '바로 줄일 항목' : '줄일 항목을 골라 보세요', 80, 960);
    g.font = '400 29px ' + KR;
    chosen.forEach(function (it, i) {
      var y = 1014 + i * 52;
      g.fillStyle = '#c9d4d1';
      var label = it.name + ' · ' + it.actLabel;
      if (label.length > 26) { label = label.slice(0, 25) + '…'; }
      g.fillText(label, 80, y);
      g.fillStyle = '#38f2c7';
      g.textAlign = 'right';
      g.font = '700 29px ' + KR;
      g.fillText('−' + num(saving(it)) + '원', 1000, y);
      g.textAlign = 'left';
      g.font = '400 29px ' + KR;
    });

    g.strokeStyle = 'rgba(255,255,255,.085)';
    g.beginPath(); g.moveTo(80, 1200); g.lineTo(1000, 1200); g.stroke();
    g.fillStyle = '#7f8a87';
    g.font = '400 24px ' + KR;
    g.fillText('monomint-lab.github.io/Monomint.Tools', 80, 1256);
    g.textAlign = 'right';
    g.fillText('by Carpe.diem', 1000, 1256);
    g.textAlign = 'left';
    g.fillStyle = '#5d6865';
    g.font = '400 21px ' + KR;
    g.fillText('서버 없음 · 입력값은 기기에서만 계산 · 요금은 2026년 12월 기준', 80, 1300);
    return c;
  }

  function saveImage() {
    try {
      var c = makeCard();
      var data = c.toDataURL('image/png');
      var a = document.createElement('a');
      var d = new Date();
      a.href = data;
      a.download = 'leakfinder-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') +
        String(d.getDate()).padStart(2, '0') + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast('결과 이미지를 저장했어요.');
      track('save_image', { app_id: 'leakfinder' });
    } catch (e) {
      toast('이 브라우저에서는 이미지 저장이 막혀 있어요.');
    }
  }

  async function shareImage() {
    try {
      var c = makeCard();
      var blob = await new Promise(function (res) { c.toBlob(res, 'image/png'); });
      if (!blob || !navigator.canShare) { saveImage(); return; }
      var file = new File([blob], 'leakfinder.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: shareText() });
        track('share_image', { app_id: 'leakfinder' });
      } else {
        saveImage();
      }
    } catch (e) {
      /* the person cancelled the share sheet — nothing to report */
    }
  }

  /* ---------- toast ---------- */
  var toastTimer = 0;
  function toast(msg) {
    var el = $('#toast');
    if (!el) { return; }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }

  /* ---------- events ---------- */
  function bind() {
    items.forEach(function (it) {
      it.tgl.addEventListener('click', function () {
        it.on = !it.on;
        paint();
        scheduleHash();
        track('toggle_item', { app_id: 'leakfinder', item: it.id, on: it.on ? 1 : 0 });
      });

      it.actionBtn.addEventListener('click', function () {
        if (saving(it) <= 0) { return; }
        it.act = !it.act;
        paint();
        scheduleHash();
        track('toggle_action', { app_id: 'leakfinder', item: it.id, on: it.act ? 1 : 0 });
      });

      it.range.addEventListener('input', function () {
        it.val = parseFloat(it.range.value) || 0;
        paint();
        scheduleHash();
      });

      it.numInput.addEventListener('input', function () {
        var digits = it.numInput.value.replace(/[^0-9]/g, '');
        var v = digits ? parseInt(digits, 10) : 0;
        it.val = clamp(v, it.min, it.max);
        paint();
        scheduleHash();
      });
      it.numInput.addEventListener('blur', function () {
        it.numInput.value = fmtInput(it.val);
      });
      it.numInput.addEventListener('focus', function () {
        it.numInput.select();
      });

      $$('.stepper button', it.el).forEach(function (b) {
        b.addEventListener('click', function () {
          var d = parseInt(b.getAttribute('data-step'), 10) || 0;
          it.val = clamp(it.val + d, it.min, it.max);
          paint();
          scheduleHash();
        });
      });
    });

    var reset = $('#resetBtn');
    if (reset) {
      reset.addEventListener('click', function () {
        items.forEach(function (it) {
          it.on = it.defOn;
          it.val = it.def;
          it.act = false;
        });
        try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
        paint();
        toast('기본값으로 되돌렸어요.');
        track('reset_app', { app_id: 'leakfinder' });
      });
    }

    var copyBtn = $('#copyBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        writeHash();
        copyText(shareUrl()).then(function () {
          toast('결과 링크를 복사했어요.');
          track('share_result', { app_id: 'leakfinder', method: 'link' });
        }).catch(function () {
          toast('복사가 막혔어요. 주소창의 링크를 복사해 주세요.');
        });
      });
    }

    var copyTextBtn = $('#copyTextBtn');
    if (copyTextBtn) {
      copyTextBtn.addEventListener('click', function () {
        writeHash();
        copyText(shareText()).then(function () {
          toast('결과를 복사했어요.');
          track('share_result', { app_id: 'leakfinder', method: 'text' });
        }).catch(function () {
          toast('복사가 막혔어요. 결과를 길게 눌러 복사해 주세요.');
        });
      });
    }

    var imgBtn = $('#imageBtn');
    if (imgBtn) {
      imgBtn.addEventListener('click', function () {
        if (navigator.canShare && window.isSecureContext && /Mobi|Android/i.test(navigator.userAgent)) {
          shareImage();
        } else {
          saveImage();
        }
      });
    }

    var dockShare = $('#dockShare');
    if (dockShare) {
      dockShare.addEventListener('click', function () {
        writeHash();
        if (navigator.share) {
          navigator.share({ title: 'LeakFinder · 내 고정비 누수 진단', text: shareText() })
            .then(function () { track('share_result', { app_id: 'leakfinder', method: 'native' }); })
            .catch(function () { /* cancelled */ });
        } else {
          copyText(shareText()).then(function () {
            toast('결과를 복사했어요.');
            track('share_result', { app_id: 'leakfinder', method: 'text' });
          }).catch(function () { toast('공유를 지원하지 않는 브라우저예요.'); });
        }
      });
    }

    /* checklist — kept separately so it survives a reset of the amounts */
    var checks = $$('.check-list input');
    var checkState = {};
    try { checkState = JSON.parse(localStorage.getItem(STORE_KEY + '.checks') || '{}') || {}; } catch (e) { checkState = {}; }
    checks.forEach(function (c, i) {
      if (checkState[i]) { c.checked = true; }
      c.addEventListener('change', function () {
        checkState[i] = c.checked;
        try { localStorage.setItem(STORE_KEY + '.checks', JSON.stringify(checkState)); } catch (e) { /* ignore */ }
      });
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    readItems();

    var fromHash = false;
    var h = location.hash || '';
    if (h.indexOf('#s=') === 0) {
      try { fromHash = apply(JSON.parse(b64d(h.slice(3)))); } catch (e) { fromHash = false; }
    }
    if (!fromHash) {
      try {
        var raw = localStorage.getItem(STORE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.h) { apply(JSON.parse(b64d(parsed.h))); }
        }
      } catch (e) { /* ignore a broken store */ }
    }

    bind();
    paint();
    if (fromHash) { toast('공유받은 조건으로 계산했어요.'); }

    track('app_start', { app_id: 'leakfinder', from: fromHash ? 'share' : 'direct' });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
