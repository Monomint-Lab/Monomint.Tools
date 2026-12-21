/* ==========================================================================
   LeakFinder by MonoMint — app.js (v2.2.0)   [v2.1.0: 30초 퀵 진단 + 정밀 아코디언]
   Everything runs in this browser: no server, no account, no request carries
   what you typed. Item rows are drawn from the table below so that a person
   can add their own subscription, and every figure on the report is computed
   here and drawn with SVG / CSS.
   ========================================================================== */
(function () {
  'use strict';

  var STORE = 'monomint.leakfinder.v2';
  var STORE_WIZ = STORE + '.wizard';
  var STORE_CHK = STORE + '.checks';
  var STORE_Q = STORE + '.quick';
  var RATE = 0.07;          /* invest assumption — stated, not advice */
  var DEP = 0.03;           /* deposit comparison */
  var GUIDE = { 1: 30, 2: 33, 3: 36, 4: 38 };   /* fixed-cost guideline, % of net income */

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var num = function (n) { return Math.round(n || 0).toLocaleString('ko-KR'); };
  var clamp = function (n, lo, hi) { return Math.min(hi, Math.max(lo, n)); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  function man(n) {
    var v = (n || 0) / 10000;
    if (Math.abs(v) >= 1000) { return num(v) + '만'; }
    return (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '') + '만';
  }
  function track(name, params) {
    if (typeof gtag === 'function') { gtag('event', name, params || {}); }
  }

  var CAT_NAMES = { ott: 'OTT·구독', tel: '통신·인터넷', habit: '배달·카페', fixed: '카드·보험·멤버십' };
  var CAT_ICONS = {
    ott: '<rect x="2.5" y="4" width="19" height="13" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10 8.4l5.2 2.6L10 13.6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 20.5h8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    tel: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10.4 18.4h3.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    habit: '<path d="M5 8.5h11.5v4.2a4.6 4.6 0 0 1-4.6 4.6H9.6A4.6 4.6 0 0 1 5 12.7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M16.5 9.6h1.6a2.3 2.3 0 0 1 0 4.6h-1.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 20.5h14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    fixed: '<rect x="2.5" y="5" width="19" height="14" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M2.5 10h19" stroke="currentColor" stroke-width="1.7"/><path d="M6 14.6h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  };

  /* Official cancel / plan-change pages. Verified 2026-12-11: every URL below
     answered (login walls excepted) on the service's own domain. */
  var L_OTT = [
    ['넷플릭스 해지', 'https://www.netflix.com/cancelplan'],
    ['멤버십 관리', 'https://www.netflix.com/youraccount']
  ];
  var L_TEL = [
    ['알뜰폰 요금제 비교', 'https://www.mvnohub.kr/compare'],
    ['SKT T월드', 'https://www.tworld.co.kr/web/home'],
    ['KT', 'https://www.kt.com/'],
    ['LG U+', 'https://www.lguplus.com/']
  ];

  /* ---------- item table ---------- */
  var ITEMS = [
    { id: 'netflix', cat: 'ott', name: '넷플릭스', note: '스탠다드 13,500원 · 광고형 7,000원',
      type: 'money', def: 13500, min: 0, max: 30000, step: 500, on: true,
      act: { mode: 'fix', to: 7000, label: '광고형으로 변경' }, bill: true, day: 1, links: L_OTT },
    { id: 'youtube', cat: 'ott', name: '유튜브 프리미엄', note: '개인 14,900원 · 라이트 8,500원',
      type: 'money', def: 14900, min: 0, max: 30000, step: 100, on: true,
      act: { mode: 'fix', to: 8500, label: '프리미엄 라이트로 변경' }, bill: true, day: 5,
      links: [['구독 관리', 'https://www.youtube.com/paid_memberships']] },
    { id: 'tving', cat: 'ott', name: '티빙', note: '스탠다드 13,500원 · 광고형 5,500원',
      type: 'money', def: 13500, min: 0, max: 30000, step: 500, on: false,
      act: { mode: 'fix', to: 5500, label: '광고형으로 변경' }, bill: true, day: 10,
      links: [['마이티빙', 'https://www.tving.com/my']] },
    { id: 'wave', cat: 'ott', name: '웨이브', note: '스탠다드 10,900원 · 베이직 7,900원',
      type: 'money', def: 10900, min: 0, max: 30000, step: 100, on: false,
      act: { mode: 'fix', to: 7900, label: '베이직으로 변경' }, bill: true, day: 15,
      links: [['이용권 관리', 'https://www.wavve.com/my/ticket']] },
    { id: 'disney', cat: 'ott', name: '디즈니+', note: '스탠다드 11,500원',
      type: 'money', def: 11500, min: 0, max: 30000, step: 100, on: false,
      act: { mode: 'cancel', label: '해지' }, bill: true, day: 20,
      links: [['계정 관리', 'https://www.disneyplus.com/account']] },
    { id: 'watcha', cat: 'ott', name: '왓챠', note: '프리미엄 12,900원',
      type: 'money', def: 12900, min: 0, max: 30000, step: 100, on: false,
      act: { mode: 'cancel', label: '해지' }, bill: true, day: 25,
      links: [['왓챠 계정', 'https://watcha.com/']] },
    { id: 'aiapp', cat: 'ott', name: 'AI 구독', note: 'ChatGPT Plus 등 월 29,000원',
      type: 'money', def: 29000, min: 0, max: 60000, step: 1000, on: false,
      act: { mode: 'cancel', label: '무료 모델로 전환' }, bill: true, day: 3,
      links: [['ChatGPT 설정', 'https://chatgpt.com/']] },

    { id: 'mobile', cat: 'tel', name: '휴대폰 요금', note: '5G 요금제 기준 · 알뜰폰 평균 32,700원',
      type: 'money', def: 55000, min: 0, max: 150000, step: 1000, on: true,
      act: { mode: 'fix', to: 32700, label: '알뜰폰 평균 요금으로 전환' }, bill: true, day: 25, links: L_TEL },
    { id: 'internet', cat: 'tel', name: '인터넷 + TV', note: '결합 상품 · 약정 만료 후 인상',
      type: 'money', def: 30000, min: 0, max: 80000, step: 1000, on: true,
      act: { mode: 'fix', to: 22000, label: '재약정·하향 (가정)' }, bill: true, day: 25, links: L_TEL },
    { id: 'addon', cat: 'tel', name: '부가서비스', note: '컬러링·안심보험 등',
      type: 'money', def: 5500, min: 0, max: 30000, step: 500, on: false,
      act: { mode: 'cancel', label: '해지' }, bill: true, day: 25 },
    { id: 'watch', cat: 'tel', name: '워치·태블릿 회선', note: '추가 회선 요금',
      type: 'money', def: 11000, min: 0, max: 30000, step: 500, on: false,
      act: { mode: 'cancel', label: '해지' }, bill: true, day: 25 },

    { id: 'delivery', cat: 'habit', name: '배달음식', note: '회당 18,000원 (배달비 포함)',
      type: 'count', def: 6, unit: 18000, min: 0, max: 30, step: 1, on: true,
      act: { mode: 'count', to: 4, label: '월 4회로 줄이기' }, bill: false },
    { id: 'cafe', cat: 'habit', name: '카페', note: '잔당 4,500원',
      type: 'count', def: 10, unit: 4500, min: 0, max: 60, step: 1, on: true,
      act: { mode: 'count', to: 8, label: '월 8잔으로 줄이기' }, bill: false },
    { id: 'snack', cat: 'habit', name: '편의점·야식', note: '회당 9,000원',
      type: 'count', def: 4, unit: 9000, min: 0, max: 30, step: 1, on: false,
      act: { mode: 'count', to: 2, label: '월 2회로 줄이기' }, bill: false },

    { id: 'cardfee', cat: 'fixed', name: '카드 연회비', note: '연회비 · 월 환산으로 계산',
      type: 'annual', def: 20000, min: 0, max: 300000, step: 1000, on: false,
      act: { mode: 'cancel', label: '연회비 없는 카드로 정리' }, bill: false },
    { id: 'carins', cat: 'fixed', name: '자동차보험', note: '월 납입 기준',
      type: 'money', def: 68000, min: 0, max: 200000, step: 1000, on: false,
      act: { mode: 'pct', pct: 10, label: '연납·마일리지 특약 (−10% 가정)' }, bill: true, day: 25 },
    { id: 'healthins', cat: 'fixed', name: '실손보험', note: '월 납입 기준',
      type: 'money', def: 32000, min: 0, max: 100000, step: 1000, on: false,
      act: { mode: 'pct', pct: 15, label: '중복 보장 정리 (−15% 가정)' }, bill: true, day: 25,
      links: [['내 보험 찾아줌', 'https://cont.insure.or.kr/']] },
    { id: 'coupang', cat: 'fixed', name: '쿠팡 와우 멤버십', note: '월 7,890원 · 쿠팡플레이 포함',
      type: 'money', def: 7890, min: 0, max: 20000, step: 10, on: true,
      act: { mode: 'cancel', label: '해지' }, bill: true, day: 1,
      links: [['쿠팡 마이쿠팡', 'https://www.coupang.com/']] },
    { id: 'naver', cat: 'fixed', name: '네이버 멤버십', note: '월 4,900원 · 연간 결제 3,900원',
      type: 'money', def: 4900, min: 0, max: 20000, step: 100, on: true,
      act: { mode: 'fix', to: 3900, label: '연간 결제로 변경' }, bill: true, day: 15,
      links: [['네이버 멤버십', 'https://nid.naver.com/membership/join']] },
    { id: 'gym', cat: 'fixed', name: '헬스·운동 구독', note: '월 이용권 기준',
      type: 'money', def: 45000, min: 0, max: 200000, step: 1000, on: false,
      act: { mode: 'cancel', label: '해지' }, bill: true, day: 5 }
  ];

  /* ---------- presets ---------- */
  var PRESETS = {
    solo: {
      income: 2500000, hh: 1,
      set: { netflix: [1, 13500], youtube: [1, 14900], mobile: [1, 39000], internet: [1, 25000],
             delivery: [1, 4], cafe: [1, 8], snack: [1, 3], coupang: [1, 7890] }
    },
    office: {
      income: 3500000, hh: 1,
      set: { netflix: [1, 13500], youtube: [1, 14900], tving: [1, 5500], mobile: [1, 55000],
             internet: [1, 30000], delivery: [1, 6], cafe: [1, 12], snack: [1, 4],
             coupang: [1, 7890], naver: [1, 4900] }
    },
    family: {
      income: 5500000, hh: 4,
      set: { netflix: [1, 17000], youtube: [1, 14900], tving: [1, 13500], disney: [1, 11500],
             aiapp: [1, 29000], mobile: [1, 110000], internet: [1, 30000], addon: [1, 5500],
             watch: [1, 11000], delivery: [1, 8], cafe: [1, 6], snack: [1, 6], cardfee: [1, 30000],
             carins: [1, 68000], healthins: [1, 32000], coupang: [1, 7890], naver: [1, 4900],
             gym: [1, 45000] }
    }
  };

  /* ---------- state ---------- */
  var state = { items: [], custom: [], income: 0, hh: 1, sim: null, tab: 1 };
  var wizardDone = {};

  function buildItems() {
    state.items = ITEMS.map(function (d) {
      var it = {};
      for (var k in d) { if (Object.prototype.hasOwnProperty.call(d, k)) { it[k] = d[k]; } }
      it.val = d.def;
      it.on = !!d.on;
      it.actOn = false;
      it.custom = false;
      return it;
    });
  }

  function all() { return state.items.concat(state.custom); }
  function byId(id) { return all().filter(function (it) { return it.id === id; })[0]; }

  /* ---------- money ---------- */
  function monthly(it) {
    if (!it.on) { return 0; }
    if (it.type === 'count') { return it.val * it.unit; }
    if (it.type === 'annual') { return it.val / 12; }
    return it.val;
  }
  function targetOf(it) {
    if (!it.act) { return monthly(it); }
    if (it.act.mode === 'cancel') { return 0; }
    if (it.act.mode === 'count') { return it.act.to * it.unit; }
    if (it.act.mode === 'pct') { return Math.round(monthly(it) * (100 - it.act.pct) / 100); }
    return it.act.to;
  }
  function savingOf(it) {
    if (!it.on || !it.act) { return 0; }
    return Math.max(0, monthly(it) - targetOf(it));
  }

  function totals() {
    var now = 0, save = 0, chosen = 0, byCat = {};
    all().forEach(function (it) {
      var m = monthly(it), s = savingOf(it);
      now += m; save += s;
      if (it.actOn && s > 0) { chosen += s; }
      if (!byCat[it.cat]) { byCat[it.cat] = { name: CAT_NAMES[it.cat], now: 0, save: 0, chosen: 0 }; }
      byCat[it.cat].now += m;
      byCat[it.cat].save += s;
      if (it.actOn && s > 0) { byCat[it.cat].chosen += s; }
    });
    return {
      now: now, save: save, chosen: chosen, after: now - chosen,
      rate: now > 0 ? save / now : 0, byCat: byCat
    };
  }

  /* ---------- score & grade ---------- */
  function scoreOf(t) {
    if (t.now <= 0) { return null; }
    var ott = t.byCat.ott ? t.byCat.ott.now : 0;
    var habit = t.byCat.habit ? t.byCat.habit.now : 0;
    var mobile = 0;
    var structural = 0;   /* leak in subscriptions/bills, not in habit cuts */
    all().forEach(function (it) {
      if (it.id === 'mobile' && it.on) { mobile = it.val; }
      if (it.act && it.act.mode !== 'count') { structural += savingOf(it); }
    });
    var sRate = t.now > 0 ? structural / t.now : 0;
    var p1 = Math.min(52, sRate * 100 * 1.1);
    var p2 = Math.min(18, (ott / t.now) * 100 * 0.6);
    var p3 = Math.min(14, (habit / t.now) * 100 * 0.4);
    var p4 = mobile >= 55000 ? 8 : (mobile >= 40000 ? 4 : 0);
    return {
      score: clamp(Math.round(100 - p1 - p2 - p3 - p4), 0, 100),
      parts: [
        { k: '누수율', v: (sRate * 100).toFixed(1) + '%', pct: Math.min(100, p1 / 52 * 100), w: -p1, note: '구독·고정비 중 줄일 수 있는 비중' },
        { k: '구독 밀도', v: ((ott / t.now) * 100).toFixed(1) + '%', pct: Math.min(100, p2 / 18 * 100), w: -p2, note: 'OTT·구독 비중' },
        { k: '습관 지출', v: ((habit / t.now) * 100).toFixed(1) + '%', pct: Math.min(100, p3 / 14 * 100), w: -p3, note: '배달·카페 비중' },
        { k: '통신비', v: num(mobile) + '원', pct: Math.min(100, p4 / 8 * 100), w: -p4, note: '휴대폰 월 요금' }
      ]
    };
  }
  function gradeOf(score) {
    if (score === null) { return { g: '-', name: '진단 대기', desc: '항목을 하나 켜면 등급이 계산됩니다.' }; }
    if (score >= 88) { return { g: 'S', name: '최적화', desc: '지금 구조를 유지하면 됩니다. 큰 누수가 없고 요금제도 적정 범위입니다.' }; }
    if (score >= 78) { return { g: 'A', name: '양호', desc: '작은 누수만 남았습니다. 한두 항목만 정리해도 1년 단위로 체감됩니다.' }; }
    if (score >= 64) { return { g: 'B', name: '보통', desc: '평균 수준입니다. 구독·통신 중 하나만 손대도 등급이 한 칸 올라갑니다.' }; }
    if (score >= 48) { return { g: 'C', name: '주의', desc: '새는 돈이 눈에 띕니다. 되돌리기 쉬운 요금제 하향부터 시작하세요.' }; }
    return { g: 'D', name: '심각', desc: '고정비의 상당 부분이 줄일 수 있는 돈입니다. 이번 주에 상위 3개만 정리하세요.' };
  }
  function diagLevel(t) {
    if (t.now <= 0) { return 'low'; }
    if (t.rate < 0.15) { return 'low'; }
    if (t.rate < 0.45) { return 'mid'; }
    return 'high';
  }

  /* ---------- future value ---------- */
  function future(amount, months, rate) {
    var r = (rate === undefined ? RATE : rate) / 12;
    if (!amount || !months) { return 0; }
    if (!r) { return amount * months; }
    return amount * (Math.pow(1 + r, months) - 1) / r;
  }

  /* ======================================================================
     rendering
     ====================================================================== */
  function fmtInput(v) { return num(v); }

  function itemHTML(it) {
    var isCount = it.type === 'count';
    var unit = it.type === 'annual' ? '원/연' : (isCount ? '회' : '원');
    var label = it.type === 'annual' ? '연회비' : (isCount ? '월 횟수' : '월 요금');
    var h = '';
    h += '<li class="item' + (it.on ? '' : ' is-off') + '" data-id="' + esc(it.id) + '" data-type="' + it.type + '">';
    h += '<div class="item-main">';
    h += '<button class="tgl" type="button" role="switch" aria-checked="' + (it.on ? 'true' : 'false') +
         '" aria-label="' + esc(it.name) + ' 포함" data-act="toggle"><i aria-hidden="true"></i></button>';
    h += '<span class="item-txt"><b>' + esc(it.name) + '</b><i>' + esc(it.note) + '</i></span>';
    h += '<span class="item-amt"><b data-role="amt">0</b><i>원</i></span>';
    h += '</div>';
    h += '<div class="item-body"' + (it.on ? '' : ' hidden') + '>';
    h += '<div class="amount-row">';
    h += '<div class="num-field' + (isCount ? ' num-field--count' : '') + '">';
    h += '<input type="text" inputmode="numeric" data-role="num" aria-label="' + esc(it.name) + ' ' + label + '">';
    h += '<span>' + unit + '</span></div>';
    if (isCount) {
      h += '<div class="stepper">';
      h += '<button type="button" data-step="-1" aria-label="' + esc(it.name) + ' 한 번 줄이기">−</button>';
      h += '<button type="button" data-step="1" aria-label="' + esc(it.name) + ' 한 번 늘리기">+</button>';
      h += '</div>';
    }
    if (it.bill) {
      h += '<label class="day-field"><span>결제</span>';
      h += '<input type="text" inputmode="numeric" maxlength="2" data-role="day" aria-label="' + esc(it.name) + ' 결제일">';
      h += '<em>일</em></label>';
    }
    h += '</div>';
    h += '<input class="range" type="range" data-role="range" min="' + it.min + '" max="' + it.max +
         '" step="' + it.step + '" value="' + it.val + '" aria-label="' + esc(it.name) + ' 조절">';
    if (it.act) {
      h += '<button class="act-btn" type="button" data-act="action" aria-pressed="false">';
      h += '<span>' + esc(it.act.label) + '</span><b data-role="save">−0원</b></button>';
    }
    if (it.custom) {
      h += '<div class="custom-edit">';
      h += '<input type="text" maxlength="24" data-role="name" value="' + esc(it.name) + '" aria-label="' + esc(it.name) + ' 이름 수정">';
      h += '<button type="button" data-act="delete">삭제</button>';
      h += '</div>';
    }
    h += '</div></li>';
    return h;
  }

  function renderItems() {
    var root = $('#itemsRoot');
    if (!root) { return; }
    var h = '';
    ['ott', 'tel', 'habit', 'fixed'].forEach(function (cat) {
      h += '<section class="cat" data-cat="' + cat + '" aria-labelledby="cat-' + cat + '">';
      h += '<div class="cat-head">';
      h += '<svg viewBox="0 0 24 24" aria-hidden="true">' + CAT_ICONS[cat] + '</svg>';
      h += '<h3 id="cat-' + cat + '">' + CAT_NAMES[cat] + ' <small data-role="cat-count"></small></h3>';
      h += '<span class="cat-sum" data-role="cat-sum">0원</span>';
      h += '</div><ul class="items">';
      var mine = all().filter(function (it) { return it.cat === cat; });
      mine.forEach(function (it) { h += itemHTML(it); });
      h += '</ul></section>';
    });
    root.innerHTML = h;
  }

  function paintItem(it) {
    var el = $('.item[data-id="' + cssEsc(it.id) + '"]');
    if (!el) { return; }
    var tgl = $('.tgl', el);
    tgl.setAttribute('aria-checked', it.on ? 'true' : 'false');
    el.classList.toggle('is-off', !it.on);
    el.classList.toggle('is-saved', it.actOn && savingOf(it) > 0);
    var body = $('.item-body', el);
    body.hidden = !it.on;
    $('[data-role="amt"]', el).textContent = num(monthly(it));
    var range = $('[data-role="range"]', el);
    if (document.activeElement !== range) { range.value = String(it.val); }
    var numIn = $('[data-role="num"]', el);
    if (document.activeElement !== numIn) { numIn.value = fmtInput(it.val); }
    var dayIn = $('[data-role="day"]', el);
    if (dayIn && document.activeElement !== dayIn) { dayIn.value = it.day ? String(it.day) : ''; }
    var act = $('[data-act="action"]', el);
    if (act) {
      var s = savingOf(it);
      $('[data-role="save"]', el).textContent = '−' + num(s) + '원';
      act.setAttribute('aria-pressed', it.actOn ? 'true' : 'false');
      act.disabled = s <= 0;
    }
  }

  function cssEsc(s) { return String(s).replace(/"/g, '\\"'); }

  function paintSums() {
    $$('.cat').forEach(function (catEl) {
      var key = catEl.getAttribute('data-cat');
      var mine = all().filter(function (it) { return it.cat === key && it.on; });
      var sum = mine.reduce(function (a, it) { return a + monthly(it); }, 0);
      var out = $('[data-role="cat-sum"]', catEl);
      out.textContent = sum > 0 ? num(sum) + '원' : '0원';
      out.classList.toggle('is-on', sum > 0);
      $('[data-role="cat-count"]', catEl).textContent = mine.length ? mine.length + '개' : '';
    });
  }

  function drawRing(score, grade) {
    var arc = $('#scoreArc');
    var C = 2 * Math.PI * 56;
    var pct = score === null ? 0 : score / 100;
    arc.setAttribute('stroke-dasharray', C.toFixed(1));
    arc.setAttribute('stroke-dashoffset', (C * (1 - pct)).toFixed(1));
    var color = { S: '#38f2c7', A: '#7cf0d4', B: '#ffd76a', C: '#ffb066', D: '#ff7a6b', '-': '#3b4442' }[grade];
    arc.setAttribute('stroke', color);
    $('#scoreNum').textContent = score === null ? '–' : String(score);
    $('#scoreNum').style.color = score === null ? '#9aa5a2' : color;
  }

  function paintScore(t) {
    var s = scoreOf(t);
    var g = gradeOf(s ? s.score : null);
    drawRing(s ? s.score : null, g.g);
    var badge = $('#gradeBadge');
    badge.textContent = g.g;
    badge.setAttribute('data-grade', g.g);
    $('#gradeName').textContent = g.name;
    $('#gradeDesc').textContent = g.desc;
    var list = $('#subMetrics');
    if (!s) {
      list.innerHTML = '<li class="sub-empty">항목을 켜면 누수율·구독 밀도·습관 지출·통신비를 4개 지표로 나눠 보여 줍니다.</li>';
      return;
    }
    list.innerHTML = s.parts.map(function (p) {
      var lvl = p.pct >= 66 ? 'hi' : (p.pct >= 33 ? 'mid' : 'ok');
      return '<li class="sub" data-lvl="' + lvl + '">' +
        '<span class="sub-k">' + p.k + '<i>' + p.note + '</i></span>' +
        '<span class="sub-bar"><b style="width:' + Math.round(p.pct) + '%"></b></span>' +
        '<span class="sub-v">' + p.v + '<em>' + (p.w <= -0.5 ? '−' + (-p.w).toFixed(1) : '0') + '</em></span>' +
        '</li>';
    }).join('');
  }

  function paintGauge(t) {
    var income = state.income;
    var ratio = income > 0 ? (t.now / income) * 100 : 0;
    var guide = GUIDE[state.hh] || 30;
    var fill = $('#gaugeFill'), mark = $('#gaugeMark');
    var gauge = $('#gauge');
    mark.style.left = (guide / 60 * 100) + '%';
    $('#gaugeMarkLabel').textContent = '기준 ' + guide + '%';
    if (!income) {
      fill.style.width = '0%';
      gauge.setAttribute('data-state', 'na');
      $('#gaugeNote').textContent = '소득을 넣으면 비교합니다';
      $('#gaugeHeadline').textContent = '월 소득을 넣으면 소득 대비 고정비 비율이 나옵니다.';
      $('#gaugeMine').textContent = '–';
      $('#gaugeGuide').textContent = guide + '% (권장)';
      return;
    }
    var pct = clamp(ratio / 60 * 100, 0, 100);
    fill.style.width = pct.toFixed(1) + '%';
    var over = ratio - guide;
    gauge.setAttribute('data-state', over > 0 ? 'over' : (ratio > guide * 0.85 ? 'near' : 'ok'));
    $('#gaugeMine').textContent = ratio.toFixed(1) + '%';
    $('#gaugeGuide').textContent = guide + '% (권장)';
    $('#gaugeNote').textContent = state.hh + '인 가구 기준';
    $('#gaugeHeadline').innerHTML = over > 0
      ? '고정비·습관 지출이 소득의 <b>' + ratio.toFixed(1) + '%</b> — 권장선 ' + guide + '%보다 <b>' + over.toFixed(1) + '%p</b> 높습니다.'
      : '고정비·습관 지출이 소득의 <b>' + ratio.toFixed(1) + '%</b> — 권장선 ' + guide + '%보다 <b>' + Math.abs(over).toFixed(1) + '%p</b> 낮습니다.';
  }

  function paintMoney(t) {
    $('#monthLeak').textContent = num(t.save);
    $('#resultCap').innerHTML = '월 고정비 <b>' + num(t.now) + '원</b> 중 <b>' +
      (t.now > 0 ? (t.rate * 100).toFixed(1) : '0') + '%</b>가 줄일 수 있는 돈입니다.';
    var y = t.save * 12;
    $('#statYear').innerHTML = man(y) + '<small>원</small>';
    $('#statYearM').textContent = num(y) + '원';
    $('#stat5').innerHTML = man(future(t.save, 60)) + '<small>원</small>';
    $('#stat5M').textContent = '원금 ' + man(t.save * 60) + '원';
    $('#stat10').innerHTML = man(future(t.save, 120)) + '<small>원</small>';
    $('#stat10M').textContent = '연 7% 복리 가정';

    var badge = $('#diagBadge');
    badge.setAttribute('data-level', diagLevel(t));
    badge.innerHTML = t.now <= 0 ? '진단 대기'
      : (t.rate < 0.15 ? '누수 <b>적음</b>' : t.rate < 0.3 ? '누수 <b>주의</b>' : t.rate < 0.45 ? '누수 <b>많음</b>' : '누수 <b>심함</b>');

    var top = Object.keys(t.byCat).map(function (k) { return t.byCat[k]; })
      .sort(function (a, b) { return b.save - a.save; })[0];
    var topTxt = top && top.save > 0
      ? '가장 큰 누수는 <b>' + top.name + '</b> 월 <span class="mono">' + num(top.save) + '원</span>입니다.'
      : '지금은 줄일 항목이 없습니다.';
    var text;
    if (t.now <= 0) {
      text = '항목을 하나 켜면 바로 계산합니다. 실제 청구서의 월 요금을 넣을수록 정확해집니다.';
    } else if (t.rate < 0.15) {
      text = '고정비의 <b>' + (t.rate * 100).toFixed(1) + '%</b>가 줄일 수 있는 돈입니다. ' + topTxt +
        ' 1년으로 모으면 <span class="mono">' + num(y) + '원</span>이니, 하나만 정리해도 체감은 납니다.';
    } else if (t.rate < 0.3) {
      text = '고정비의 <b>' + (t.rate * 100).toFixed(1) + '%</b>, 1년 <span class="mono">' + num(y) +
        '원</span>이 새고 있습니다. ' + topTxt + ' 요금제 하향처럼 되돌리기 쉬운 것부터 시작하세요.';
    } else {
      text = '고정비의 <b>' + (t.rate * 100).toFixed(1) + '%</b>가 새고 있습니다. ' + topTxt +
        ' 상위 3개만 정리해도 1년 <span class="mono">' + num(y) + '원</span>입니다. 통신 → 구독 → 멤버십 순서로 손대면 됩니다.';
    }
    $('#diagText').innerHTML = text;

    var yEl = $('#expectedYearlySavings');
    if (yEl) { yEl.textContent = num(y) + '원'; }
    var tEl = $('#toggleYearLeakSummary');
    if (tEl) {
      tEl.innerHTML = '1년에 새는 돈 <b>' + num(y) + '원</b> (월 ' + num(t.save) + '원 × 12). ' +
        '줄일 수 있는 돈을 다 줄였다고 가눴을 때 위 금액이 그대로 남습니다.';
    }
    var tw = $('#twitterShareBtn');
    if (tw) {
      tw.setAttribute('href', 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(
        '내 고정비 누수 진단: 월 ' + num(t.save) + '원 새는 중 · 1년 ' + num(t.save * 12) + '원') +
        '&url=' + encodeURIComponent(shareUrl()));
    }
    var fb = $('#facebookShareBtn');
    if (fb) {
      fb.setAttribute('href', 'https://www.facebook.com/sharer/sharer.php?u=' +
        encodeURIComponent(location.origin + location.pathname));
    }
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
      $('.bar-val', row).innerHTML = c.save > 0 ? num(c.save) + '<i>원</i>' : '<i style="color:#7f8a87">0원</i>';
      row.setAttribute('aria-label', c.name + ' 고정비 ' + num(c.now) + '원 중 ' + num(c.save) + '원 절감 가능');
    });
  }

  /* ---------- chart: deposit 3% vs invest 7% vs plain ---------- */
  function simAmount(t) {
    return state.sim === null ? Math.round(t.save) : state.sim;
  }

  function paintChart(t) {
    var svg = $('#growthChart');
    if (!svg) { return; }
    var amount = simAmount(t);
    var W = 360, H = 178, L = 44, R = 8, T = 12, B = 34;
    var iw = W - L - R, ih = H - T - B;
    var months = 120;
    var maxV = Math.max(1, future(amount, months, RATE), future(amount, months, DEP), amount * months);
    function xy(m, v) { return [L + iw * (m / months), T + ih - ih * (v / maxV)]; }
    var series = [
      { key: 'plain', rate: 0, dash: '1 4' },
      { key: 'dep', rate: DEP, dash: '4 3' },
      { key: 'inv', rate: RATE, dash: '' }
    ];
    var paths = {};
    series.forEach(function (s) {
      var pts = [];
      for (var m = 0; m <= months; m += 2) {
        var v = s.rate === 0 ? amount * m : future(amount, m, s.rate);
        pts.push(xy(m, v));
      }
      paths[s.key] = pts;
    });
    function d(list) {
      return list.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    }
    var area = d(paths.inv) + ' L' + (L + iw).toFixed(1) + ' ' + (T + ih) + ' L' + L + ' ' + (T + ih) + ' Z';
    var grid = '';
    [0.25, 0.5, 0.75, 1].forEach(function (y) {
      var yy = (T + ih - ih * y).toFixed(1);
      grid += '<line x1="' + L + '" y1="' + yy + '" x2="' + (L + iw) + '" y2="' + yy +
        '" stroke="rgba(255,255,255,.07)" stroke-width="1"/>';
      grid += '<text x="' + (L - 5) + '" y="' + (parseFloat(yy) + 3).toFixed(1) +
        '" fill="#7f8a87" font-size="8.5" text-anchor="end" font-family="ui-monospace,monospace">' +
        num(Math.round(maxV * y / 10000)) + '만</text>';
    });
    var xTicks = '';
    [[0, '0'], [36, '3년'], [60, '5년'], [120, '10년']].forEach(function (tk) {
      var x = L + iw * (tk[0] / months);
      var anchor = tk[0] === 0 ? 'start' : (tk[0] === 120 ? 'end' : 'middle');
      xTicks += '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" fill="#7f8a87" font-size="8.5" text-anchor="' +
        anchor + '" font-family="ui-monospace,monospace">' + tk[1] + '</text>';
    });
    var dots = '';
    var lastInv = paths.inv[paths.inv.length - 1];
    var lastDep = paths.dep[paths.dep.length - 1];
    if (amount > 0) {
      dots += '<circle cx="' + lastInv[0].toFixed(1) + '" cy="' + lastInv[1].toFixed(1) + '" r="3.4" fill="#38f2c7"/>';
      dots += '<circle cx="' + lastDep[0].toFixed(1) + '" cy="' + lastDep[1].toFixed(1) + '" r="2.6" fill="#9fe9d9"/>';
    }
    svg.innerHTML =
      '<defs><linearGradient id="gFill" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#38f2c7" stop-opacity=".24"/>' +
      '<stop offset="1" stop-color="#38f2c7" stop-opacity="0"/></linearGradient></defs>' +
      grid +
      '<path d="' + area + '" fill="url(#gFill)"/>' +
      '<path d="' + d(paths.plain) + '" fill="none" stroke="#6d7875" stroke-width="1" stroke-dasharray="1 4"/>' +
      '<path d="' + d(paths.dep) + '" fill="none" stroke="#9fe9d9" stroke-width="1.4" stroke-dasharray="4 3"/>' +
      '<path d="' + d(paths.inv) + '" fill="none" stroke="#38f2c7" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
      dots + xTicks;

    /* table */
    var body = $('#simBody');
    if (body) {
      body.innerHTML = [1, 3, 5, 7, 10].map(function (y) {
        var m = y * 12;
        var plain = amount * m, dep = future(amount, m, DEP), inv = future(amount, m, RATE);
        return '<tr><th scope="row">' + y + '년</th>' +
          '<td class="num" data-label="그냥 모으기">' + num(plain) + '</td>' +
          '<td class="num" data-label="예금 3%">' + num(dep) + '</td>' +
          '<td class="num strong" data-label="투자 7%">' + num(inv) + '</td>' +
          '<td class="num diff" data-label="차이">+' + num(inv - dep) + '</td></tr>';
      }).join('');
    }
    $('#simAmt').textContent = num(amount) + '원';
    var range = $('#simRange');
    if (document.activeElement !== range) { range.value = String(clamp(amount, 0, 500000)); }
  }

  function paintConv(t) {
    var list = $('#convCards');
    if (!list) { return; }
    var y1 = t.save * 12;
    var y5 = future(t.save, 60);
    var y10 = future(t.save, 120);
    var rows = [
      { v: t.save, price: 4500, label: '매달 아메리카노', unit: '잔', sub: '4,500원 기준' },
      { v: y1, price: 449000, label: '1년이면 아이패드', unit: '대', sub: 'iPad A16 128GB 449,000원' },
      { v: y5, price: 1400000, label: '5년이면 유럽 왕복', unit: '회', sub: '인천–파리 왕복 약 140만원' },
      { v: y10, price: 27000000, label: '10년이면 준중형차', unit: '대', sub: '국산 준중형 약 2,700만원' }
    ];
    list.innerHTML = rows.map(function (r) {
      var n = r.v / r.price;
      var txt = n >= 10 ? num(n) : (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');
      var zero = r.v <= 0;
      return '<li class="conv' + (zero ? ' is-zero' : '') + '">' +
        '<span class="conv-label">' + r.label + '</span>' +
        '<span class="conv-num">' + (zero ? '0' : txt) + '<i>' + r.unit + '</i></span>' +
        '<span class="conv-sub">' + r.sub + '</span></li>';
    }).join('');
  }

  /* ---------- plan / wizard ---------- */
  function chosenItems() {
    return all().filter(function (it) { return it.on && it.actOn && savingOf(it) > 0; })
      .sort(function (a, b) { return savingOf(b) - savingOf(a); });
  }

  function paintPlan(t) {
    var chosen = chosenItems();
    $('#chosenMonth').textContent = num(t.chosen);
    $('#chosenYear').textContent = num(t.chosen * 12);
    $('#afterNow').textContent = num(t.after);
    $('#planNow').textContent = num(t.now);
    $('#planCount').textContent = chosen.length + '건 선택';
    var list = $('#planList');
    if (!chosen.length) {
      list.innerHTML = '<li class="plan-empty">아직 고른 항목이 없습니다. ① 진단 입력에서 항목의 <b>줄이기·해지</b> 버튼을 누르면 실행분이 여기에 쌓입니다.</li>';
    } else {
      list.innerHTML = chosen.map(function (it) {
        return '<li><span class="plan-name"><b>' + esc(it.name) + '</b> ' + esc(it.act.label) + '</span>' +
          '<span class="plan-amt">−' + num(savingOf(it)) + '원</span></li>';
      }).join('');
    }
    $('#planTotal').innerHTML = '실행하면 월 <b>' + num(t.chosen) + '원</b> · 연 <b>' + num(t.chosen * 12) +
      '원</b> · 10년 7% 복리 <b>' + num(future(t.chosen, 120)) + '원</b>';
  }

  function linkChips(it) {
    if (!it.links || !it.links.length) {
      return '<span class="wiz-nolink">' +
        (it.type === 'count' ? '앱에서 횟수 목표만 바꾸면 됩니다' : '공식 앱·고객센터에서 직접') + '</span>';
    }
    return it.links.map(function (l) {
      return '<a class="chip-link" href="' + l[1] + '" target="_blank" rel="noopener">' + esc(l[0]) + ' ↗</a>';
    }).join('');
  }

  function paintWizard(t) {
    var chosen = chosenItems();
    var box = $('#wizardList');
    var done = chosen.filter(function (it) { return wizardDone[it.id]; }).length;
    if (!chosen.length) {
      box.innerHTML = '<li class="wiz-empty">실행할 항목을 ① 진단 입력에서 고르면 단계가 생깁니다. 지금도 아래 ‘전체 내역’에서 서비스별 공식 페이지로 바로 갈 수 있습니다.</li>';
      $('#wizardFoot').textContent = '실행할 항목을 ① 진단 입력에서 고르면 여기에 단계가 생깁니다.';
      return;
    }
    box.innerHTML = chosen.map(function (it, i) {
      var isDone = !!wizardDone[it.id];
      return '<li class="wiz' + (isDone ? ' is-done' : '') + '" data-wiz="' + esc(it.id) + '">' +
        '<span class="wiz-step">' + (i + 1) + '</span>' +
        '<div class="wiz-body">' +
        '<div class="wiz-top"><b>' + esc(it.name) + '</b><span class="wiz-save">−' + num(savingOf(it)) + '원/월</span></div>' +
        '<p class="wiz-act">' + esc(it.act.label) + (it.bill && it.day ? ' · 결제일 ' + it.day + '일' : '') + '</p>' +
        '<div class="wiz-links">' + linkChips(it) + '</div>' +
        '</div>' +
        '<label class="wiz-check"><input type="checkbox" data-act="wiz" ' + (isDone ? 'checked' : '') + ' aria-label="' + esc(it.name) + ' 처리 완료"><span>완료</span></label>' +
        '</li>';
    }).join('');
    var pct = Math.round(done / chosen.length * 100);
    $('#wizardFoot').innerHTML = '<span class="wiz-progress"><i style="width:' + pct + '%"></i></span>' +
      ' ' + done + ' / ' + chosen.length + '건 처리 · 남은 절약 <b>' +
      num(chosen.filter(function (it) { return !wizardDone[it.id]; }).reduce(function (a, it) { return a + savingOf(it); }, 0)) + '원/월</b>';
  }

  /* ---------- calendar ---------- */
  function billItems() {
    return all().filter(function (it) { return it.on && it.bill && it.day >= 1 && it.day <= 28; })
      .sort(function (a, b) { return a.day - b.day; });
  }

  function paintCalendar() {
    var grid = $('#calGrid');
    if (!grid) { return; }
    var now = new Date();
    var y = now.getFullYear(), m = now.getMonth();
    var first = new Date(y, m, 1).getDay();
    var last = new Date(y, m + 1, 0).getDate();
    var bills = billItems();
    var byDay = {};
    bills.forEach(function (it) { (byDay[it.day] = byDay[it.day] || []).push(it); });
    var today = now.getDate();
    var h = '';
    for (var i = 0; i < first; i++) { h += '<span class="cal-cell is-blank" aria-hidden="true"></span>'; }
    for (var d = 1; d <= last; d++) {
      var list = byDay[d] || [];
      var sum = list.reduce(function (a, it) { return a + monthly(it); }, 0);
      var cls = 'cal-cell' + (list.length ? ' has-pay' : '') + (d === today ? ' is-today' : '');
      var title = list.length ? list.map(function (it) { return it.name + ' ' + num(monthly(it)) + '원'; }).join(', ') : '';
      h += '<span class="' + cls + '" role="gridcell"' + (title ? ' title="' + esc(title) + '"' : '') + '>' +
        '<b>' + d + '</b>' +
        (list.length ? '<i class="cal-dot" aria-hidden="true"></i>' + (list.length > 1 ? '<em>' + list.length + '</em>' : '') : '') +
        '</span>';
    }
    grid.innerHTML = h;
    $('#calMonth').textContent = y + '년 ' + (m + 1) + '월 · 결제 ' + bills.length + '건';

    var next = $('#calNext');
    if (!bills.length) {
      next.innerHTML = '<li class="cal-empty">결제일이 있는 항목이 없습니다. 항목을 켜고 결제일을 넣으면 달력에 표시됩니다.</li>';
      return;
    }
    next.innerHTML = bills.slice(0, 5).map(function (it) {
      return '<li><span class="cal-date">' + it.day + '일</span>' +
        '<span class="cal-name">' + esc(it.name) + '</span>' +
        '<span class="cal-amt">' + num(monthly(it)) + '원</span></li>';
    }).join('') + (bills.length > 5 ? '<li class="cal-more">외 ' + (bills.length - 5) + '건</li>' : '');
  }

  function paintAllList() {
    var box = $('#allList');
    if (!box) { return; }
    var on = all().filter(function (it) { return it.on; });
    if (!on.length) {
      box.innerHTML = '<li class="tbl-empty">켜 둔 항목이 없습니다.</li>';
      return;
    }
    box.innerHTML = on.map(function (it) {
      return '<li class="all-row">' +
        '<span class="all-name"><b>' + esc(it.name) + (it.actOn ? ' <em>실행</em>' : '') + '</b>' +
        '<i>' + CAT_NAMES[it.cat] + '</i></span>' +
        '<span class="all-num">' + num(monthly(it)) + '<i>원</i></span>' +
        '<span class="all-day">' + (it.day && it.bill ? it.day + '일' : '–') + '</span>' +
        '<span class="all-links">' + ((it.links && it.links.length) ? linkChips(it) : '') + '</span></li>';
    }).join('');
  }

  /* ======================================================================
     30초 퀵 진단 — 금액 입력 없이 버튼 5개로 어림값을 낸다.
     모든 값은 이 파일 안의 표에서 나오며, 근거는 페이지의 ‘계산 기준’에 적혀 있다.
     ====================================================================== */
  var QUICK_KEYS = ['fixed', 'subs', 'unused', 'check', 'habit'];
  var QV = {
    fixed: [
      { base: 150000 }, { base: 320000 }, { base: 550000 }, { base: 850000 }, { base: 1200000 }
    ],
    subs: [{ n: 0 }, { n: 2 }, { n: 4 }, { n: 6 }, { n: 8 }],
    unused: [{ n: 0 }, { n: 1 }, { n: 2.5 }, { n: 1.5 }],
    check: [
      { tel: 3000, ins: 0 }, { tel: 12000, ins: 6000 }, { tel: 20000, ins: 10000 }, { tel: 25000, ins: 12000 }
    ],
    habit: [
      { spend: 54000, cut: 12000 }, { spend: 162000, cut: 36000 }, { spend: 351000, cut: 77000 }, { spend: 634500, cut: 140000 }
    ]
  };
  var AVG_SUB = 9900;      /* 평균 구독료 — 안 쓰는 구독 1개당 */
  var OVER_SUB = 2500;     /* 3개를 넘는 구독 1개당 겹침·방치 여지 */
  var quick = { fixed: null, subs: null, unused: null, check: null, habit: null };

  function quickAnswered() {
    return QUICK_KEYS.filter(function (k) { return quick[k] !== null; }).length;
  }

  function quickTotals() {
    var n = quickAnswered();
    if (!n) { return null; }
    var fixedBase = quick.fixed !== null ? QV.fixed[quick.fixed].base : 400000;
    var parts = [];

    if (quick.unused !== null) {
      var u = QV.unused[quick.unused].n;
      if (u > 0) {
        parts.push({
          key: 'unused', save: Math.round(u * AVG_SUB), u: u,
          name: '안 쓰는 구독 ' + (u % 1 ? '2~3' : u) + '개 해지'
        });
      }
    }
    if (quick.subs !== null) {
      var s = QV.subs[quick.subs].n;
      var over = Math.max(0, s - 3);
      if (over > 0) {
        parts.push({
          key: 'overlap', save: Math.round(over * OVER_SUB), s: s, over: over,
          name: '구독 ' + s + '개 → 3개 이하로 정리'
        });
      }
    }
    if (quick.check !== null) {
      var c = QV.check[quick.check];
      if (c.tel + c.ins > 0) {
        parts.push({
          key: 'bill', save: c.tel + c.ins, tel: c.tel, ins: c.ins,
          name: '통신·보험 요금 한 번 점검'
        });
      }
    }
    if (quick.habit !== null) {
      var h = QV.habit[quick.habit];
      if (h.cut > 0) {
        parts.push({
          key: 'habit', save: h.cut, spend: h.spend,
          name: '커피·배달 횟수 줄이기'
        });
      }
    }
    if (quick.fixed !== null) {
      var m = Math.round(fixedBase * 0.02);
      if (m > 0) {
        parts.push({ key: 'membership', save: m, name: '카드 연회비·멤버십 점검' });
      }
    }

    parts.sort(function (a, b) { return b.save - a.save; });
    var raw = parts.reduce(function (a, p) { return a + p.save; }, 0);
    var cap = Math.round(fixedBase * 0.30);
    var capped = raw > cap;
    var total = raw;
    if (capped && raw > 0) {
      /* 상한을 넘으면 항목별 금액을 같은 비율로 줄여, 목록 합과 헤드라인이 맞게 한다. */
      var k = cap / raw;
      total = 0;
      parts.forEach(function (p) {
        p.save = Math.max(1, Math.round(p.save * k));
        total += p.save;
      });
    }
    var ratio = fixedBase > 0 ? total / fixedBase : 0;
    var g = ratio < 0.09 ? 'S' : ratio < 0.15 ? 'A' : ratio < 0.22 ? 'B' : ratio < 0.30 ? 'C' : 'D';
    return {
      answered: n, total: total, raw: raw, capped: capped, ratio: ratio, grade: g,
      parts: parts, top: parts.length ? parts[0] : null, fixedBase: fixedBase
    };
  }

  var QUICK_CTA = {
    unused: { label: '해지 실행 플랜 열기', tab: 3 },
    overlap: { label: '해지 실행 플랜 열기', tab: 3 },
    bill: { label: '알뜰폰 요금제 비교 ↗', href: 'https://www.mvnohub.kr/compare' },
    habit: { label: '상세 리포트에서 정확히 보기', tab: 2 },
    membership: { label: '카드·보험 항목 점검하기', tab: 1 }
  };

  function quickWhy(p, q) {
    if (p.key === 'unused') {
      return '평균 구독료 <b>' + num(AVG_SUB) + '원</b> × ' + (p.u % 1 ? '2~3' : p.u) +
        '개로 계산했습니다. 결제일 전에 해지하면 이번 달부터 바로 줄어듭니다.';
    }
    if (p.key === 'overlap') {
      return '구독 <b>' + p.s + '개</b> 중 3개를 넘는 ' + p.over +
        '개는 한 달씩 돌려 쓰면 겹치지 않습니다. 1개당 <b>' + num(OVER_SUB) + '원</b>씩 잡았습니다.';
    }
    if (p.key === 'bill') {
      return '점검 시기로 본 여지입니다. 통신 <b>' + num(p.tel) + '원</b>' +
        (p.ins ? ' + 보험 <b>' + num(p.ins) + '원</b>' : '') +
        '. 선택약정 만료·알뜰폰 비교만 해도 절반은 줄어듭니다.';
    }
    if (p.key === 'habit') {
      return '월 커피·배달 지출을 약 <b>' + num(p.spend) + '원</b>으로 보고, 그중 약 22%를 줄일 수 있는 돈으로 잡았습니다.';
    }
    return '고정비의 약 2%는 연회비·멤버십처럼 잊고 있는 항목입니다. 1년에 한 번만 확인해도 되돌려 받습니다.';
  }

  function openDetail(open) {
    var d = $('#detailMode');
    if (!d) { return; }
    if (open) { d.open = true; }
  }
  function detailOpen() {
    var d = $('#detailMode');
    return !!(d && d.open);
  }

  function quickRender(silent) {
    var q = quickTotals();
    var empty = $('#qrEmpty'), body = $('#qrBody');
    var answered = quickAnswered();
    var prog = $('#quickProgress');
    $$('.quick-q').forEach(function (box) {
      var k = box.getAttribute('data-q');
      $$('.qbtn', box).forEach(function (b) {
        b.setAttribute('aria-pressed', String(quick[k] !== null && Number(b.getAttribute('data-v')) === quick[k]));
      });
    });
    if (prog) {
      prog.textContent = answered === 5
        ? '5 / 5 답변 · 아래 결과가 바로 반영됩니다'
        : answered + ' / 5 답변 · 하나만 골라도 바로 결과가 나옵니다';
    }
    if (!q) {
      if (empty) { empty.hidden = false; }
      if (body) { body.hidden = true; }
      paintBar(totals());
      return;
    }
    if (empty) { empty.hidden = true; }
    if (body) { body.hidden = false; }

    var gLabel = gradeOf(q.total > 0 ? (q.grade === 'S' ? 95 : q.grade === 'A' ? 82 : q.grade === 'B' ? 70 : q.grade === 'C' ? 55 : 35) : null);
    var badge = $('#qrGrade');
    badge.textContent = q.grade;
    badge.setAttribute('data-grade', q.grade);
    badge.setAttribute('title', gLabel.name);
    $('#qrMonth').textContent = num(q.total);
    $('#qrYear').textContent = num(q.total * 12) + '원';
    $('#qr10').textContent = num(future(q.total, 120)) + '원';
    $('#qrRatio').textContent = quick.fixed === null
      ? '고정비 구간을 고르면 비율까지 나옵니다'
      : '· 월 고정비의 ' + (q.ratio * 100).toFixed(1) + '%';

    var top = q.top;
    if (top) {
      $('#qrCardTitle').textContent = top.name;
      $('#qrCardSave').textContent = '−' + num(top.save) + '원/월';
      $('#qrCardWhy').innerHTML = quickWhy(top, q) + ' ' + gLabel.name + ' 단계입니다.';
      var cta = QUICK_CTA[top.key] || { label: '정밀 계산으로 보기', tab: 2 };
      var foot = $('#qrCardFoot');
      foot.innerHTML = cta.href
        ? '<a class="mm-btn" href="' + cta.href + '" target="_blank" rel="noopener">' + esc(cta.label) + '</a>'
        : '<button class="mm-btn" type="button" data-quick-go="' + cta.tab + '">' + esc(cta.label) + '</button>';
    } else {
      $('#qrCardTitle').textContent = '지금은 큰 누수가 보이지 않습니다';
      $('#qrCardSave').textContent = '유지';
      $('#qrCardWhy').innerHTML = '고른 답에서는 바로 줄일 수 있는 항목이 나오지 않았습니다. ' +
        '청구서를 펴고 <b>정밀 계산</b>을 해보면 연회비·멤버십처럼 잊고 있던 작은 누수를 찾을 수 있습니다.';
      $('#qrCardFoot').innerHTML = '<button class="mm-btn" type="button" data-quick-go="1">항목 직접 넣어 보기</button>';
    }
    var rest = q.parts.slice(1);
    var more = $('#qrMore');
    var capNote = $('#qrCapNote');
    if (capNote) {
      capNote.hidden = !q.capped;
      if (q.capped) {
        capNote.textContent = '고른 답을 그대로 더하면 ' + num(q.raw) + '원이지만, 고정비의 30%(' +
          num(Math.round(q.fixedBase * 0.30)) + '원)를 넘는 어림값은 과장이라 상한을 두었습니다. 실제 금액은 정밀 계산에서 확인하세요.';
      }
    }
    if (!q.parts.length) {
      more.innerHTML = '';
    } else {
      more.innerHTML = rest.length
        ? rest.map(function (p) {
            return '<li><b>' + esc(p.name) + '</b><span>−' + num(p.save) + '원</span></li>';
          }).join('')
        : '<li><b>이 항목 하나만 정리해도 1년 ' + num(q.total * 12) + '원입니다.</b><span>' + num(q.total) + '원/월</span></li>';
    }

    paintBar(totals());
    if (!silent && answered === 5) { track('quick_complete', { app_id: 'leakfinder', grade: q.grade }); }
  }

  function saveQuick() {
    try { localStorage.setItem(STORE_Q, JSON.stringify(quick)); } catch (e) { /* private mode */ }
  }

  /* 퀵 답변을 정밀 모델의 시작값으로 옮긴다 (금액은 청구서에 맞게 고치라는 전제). */
  function seedFromQuick() {
    var SUB_IDS = ['netflix', 'youtube', 'tving', 'wave', 'disney', 'watcha', 'aiapp', 'coupang', 'naver'];
    var CUT_ORDER = ['aiapp', 'watcha', 'disney', 'wave', 'tving', 'coupang', 'naver', 'youtube', 'netflix'];
    buildItems();
    SUB_IDS.forEach(function (id) {
      var it = byId(id);
      if (it) { it.on = false; }
    });
    if (quick.subs !== null) {
      var cnt = QV.subs[quick.subs].n;
      SUB_IDS.slice(0, cnt).forEach(function (id) {
        var it = byId(id);
        if (it) { it.on = true; }
      });
    }
    if (quick.unused !== null) {
      var cut = Math.round(QV.unused[quick.unused].n);
      CUT_ORDER.filter(function (id) {
        var it = byId(id);
        return it && it.on;
      }).slice(0, cut).forEach(function (id) {
        var it = byId(id);
        if (it && it.act) { it.actOn = true; }
      });
    }
    if (quick.check !== null) {
      var c = QV.check[quick.check];
      var mb = byId('mobile');
      if (mb && c.tel >= 12000) { mb.actOn = true; }
      if (c.ins > 0) {
        ['carins', 'healthins'].forEach(function (id) {
          var it = byId(id);
          if (it) { it.on = true; it.actOn = true; }
        });
      }
    }
    if (quick.habit !== null) {
      var cafe = [4, 12, 22, 45][quick.habit];
      var del = [2, 6, 14, 24][quick.habit];
      var ci = byId('cafe'), di = byId('delivery');
      if (ci) { ci.on = true; ci.val = cafe; }
      if (di) { di.on = true; di.val = del; }
    }
    renderItems();
    update();
    scheduleSave();
    track('quick_seed', { app_id: 'leakfinder', answered: quickAnswered() });
  }

  function bindQuick() {
    var root = $('#quick');
    if (!root) { return; }
    root.addEventListener('click', function (e) {
      var btn = e.target.closest('.qbtn');
      if (btn) {
        var box = btn.closest('.quick-q');
        var k = box.getAttribute('data-q');
        if (QUICK_KEYS.indexOf(k) < 0) { return; }
        var v = Number(btn.getAttribute('data-v'));
        quick[k] = (quick[k] === v) ? null : v;   /* 한 번 더 누르면 해제 */
        saveQuick();
        quickRender();
        track('quick_answer', { app_id: 'leakfinder', q: k, v: v });
        return;
      }
      var go = e.target.closest('[data-quick-go]');
      if (go) {
        openDetail(true);
        switchTab(Number(go.getAttribute('data-quick-go')), { scroll: true });
      }
    });
    var detailBtn = $('#qrDetailBtn');
    if (detailBtn) {
      detailBtn.addEventListener('click', function () {
        seedFromQuick();
        openDetail(true);
        switchTab(2, { scroll: true });
        toast('퀵 답변을 시작값으로 넣었어요. 금액만 청구서에 맞게 고치세요.');
      });
    }
    var copyQ = $('#qrCopyBtn');
    if (copyQ) {
      copyQ.addEventListener('click', function () {
        var q = quickTotals();
        if (!q || !q.top) { toast('먼저 위에서 답을 하나 골라 주세요.'); return; }
        var lines = [
          '[LeakFinder] 30초 퀵 진단 — ' + q.grade + ' 등급',
          '예상 월 누수 ' + num(q.total) + '원 · 1년 ' + num(q.total * 12) +
            '원 · 10년 7% 복리 ' + num(future(q.total, 120)) + '원',
          '1순위: ' + q.top.name + ' (−' + num(q.top.save) + '원/월)'
        ];
        q.parts.slice(1, 3).forEach(function (p) { lines.push('· ' + p.name + ' (−' + num(p.save) + '원/월)'); });
        lines.push(location.origin + location.pathname);
        copyText(lines.join('\n')).then(function () {
          toast('퀵 진단 결과를 복사했어요.');
          track('share_result', { app_id: 'leakfinder', method: 'quick' });
        }).catch(function () { toast('복사가 막혔어요. 화면을 길게 눌러 복사해 주세요.'); });
      });
    }
    var dm = $('#detailMode');
    if (dm) {
      dm.addEventListener('toggle', function () { paintBar(totals()); });
    }
  }

  /* ---------- sticky bar ---------- */
  function paintBar(t) {
    var el = $('#sumGrade');
    if (!el) { return; }
    var label = $('#sumLeakLabel');
    if (!detailOpen()) {
      var q = quickTotals();
      if (!q) {
        el.textContent = '–';
        el.setAttribute('data-grade', '-');
        if (label) { label.textContent = '월 누수'; }
        $('#sumLeak').textContent = '–';
        $('#sumSave').textContent = '–';
        return;
      }
      el.textContent = q.grade;
      el.setAttribute('data-grade', q.grade);
      if (label) { label.textContent = '퀵 예상 누수'; }
      $('#sumLeak').textContent = num(q.total) + '원';
      $('#sumSave').textContent = num(q.top ? q.top.save : 0) + '원';
      return;
    }
    if (label) { label.textContent = '월 누수'; }
    var s = scoreOf(t);
    var g = gradeOf(s ? s.score : null);
    el.textContent = g.g;
    el.setAttribute('data-grade', g.g);
    $('#sumLeak').textContent = num(t.save) + '원';
    $('#sumSave').textContent = num(t.chosen) + '원';
  }

  /* ---------- master update ---------- */
  function update() {
    all().forEach(paintItem);
    paintSums();
    var t = totals();
    paintScore(t);
    paintGauge(t);
    paintMoney(t);
    paintBars(t);
    paintChart(t);
    paintConv(t);
    paintPlan(t);
    paintWizard(t);
    paintCalendar();
    paintAllList();
    paintBar(t);

    clearTimeout(update.timer);
    update.timer = setTimeout(function () {
      $('#ariaSummary').textContent = '한 달 새는 돈 ' + num(t.save) + '원, 1년 ' + num(t.save * 12) +
        '원. 실행 선택 ' + num(t.chosen) + '원.';
    }, 500);
  }

  /* ---------- tabs ---------- */
  function switchTab(n, opts) {
    state.tab = n;
    $$('.tab').forEach(function (b) {
      var on = Number(b.getAttribute('data-tab')) === n;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    $$('.tabpanel').forEach(function (p) {
      p.hidden = p.id !== 'panel-' + n;
    });
    if (opts && opts.scroll) {
      var tabs = $('#tabs');
      var top = tabs.getBoundingClientRect().top + window.pageYOffset - 104;
      var smooth = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      window.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
    }
    if (opts && opts.focus) { $('#tab-' + n).focus(); }
    track('tab_view', { app_id: 'leakfinder', tab: n });
  }

  /* ---------- state: encode / decode ---------- */
  function b64e(str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function b64d(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) { s += '='; }
    return decodeURIComponent(escape(atob(s)));
  }

  function encode() {
    var o = { v: 2, i: {}, c: [], inc: state.income, hh: state.hh };
    state.items.forEach(function (it) { o.i[it.id] = [it.on ? 1 : 0, it.val, it.actOn ? 1 : 0, it.day || 0]; });
    state.custom.forEach(function (it) {
      o.c.push({ n: it.name, k: it.cat, a: it.val, d: it.day || 0, o: it.on ? 1 : 0, x: it.actOn ? 1 : 0 });
    });
    return b64e(JSON.stringify(o));
  }

  function apply(data) {
    if (!data) { return false; }
    var hit = false;
    if (data.i) {
      Object.keys(data.i).forEach(function (id) {
        var it = state.items.filter(function (x) { return x.id === id; })[0];
        var row = data.i[id];
        if (!it || !Array.isArray(row)) { return; }
        it.on = !!row[0];
        var v = parseFloat(row[1]);
        if (isFinite(v)) { it.val = clamp(v, it.min, it.max); }
        it.actOn = !!row[2];
        if (row[3]) { it.day = clamp(parseInt(row[3], 10) || 1, 1, 28); }
        hit = true;
      });
    }
    if (Array.isArray(data.c)) {
      state.custom = data.c.slice(0, 30).filter(function (c) { return c && typeof c === 'object'; })
        .map(function (c, i) { return makeCustom(c.n, c.k, c.a, c.d, c.o !== 0, c.x === 1, 'c-h' + i); });
      hit = hit || state.custom.length > 0;
    }
    if (data.inc) { state.income = Math.max(0, parseInt(data.inc, 10) || 0); }
    if (data.hh) { state.hh = clamp(parseInt(data.hh, 10) || 1, 1, 4); }
    return hit;
  }

  function makeCustom(name, cat, amount, day, on, cancelable, id) {
    /* 공유 링크·저장값은 사람이 고칠 수 있으므로 숫자와 이름을 여기서 한 번 더 다듬는다 */
    var amt = Number(amount);
    if (!isFinite(amt) || amt < 0) { amt = 0; }
    amt = clamp(Math.round(amt), 0, 2000000);
    var d = parseInt(day, 10);
    if (!isFinite(d) || d < 1 || d > 28) { d = 0; }
    var nm = String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, 24);
    return {
      id: id, cat: CAT_NAMES[cat] ? cat : 'ott', name: nm || '내 항목',
      note: '직접 추가한 항목', type: 'money', def: amt, min: 0, max: 2000000, step: 100,
      unit: 0, on: !!on, val: amt, actOn: !!cancelable, custom: true,
      act: cancelable ? { mode: 'cancel', label: '해지' } : null,
      bill: d >= 1 && d <= 28, day: d || 1,
      links: []
    };
  }

  function saveLocal() {
    try { localStorage.setItem(STORE, JSON.stringify({ v: 2, h: encode() })); } catch (e) { /* private mode */ }
  }

  var hashTimer = 0;
  function scheduleSave() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(function () {
      try { history.replaceState(null, '', location.pathname + location.search + '#s=' + encode()); } catch (e) { /* file:// */ }
      saveLocal();
    }, 400);
  }
  function writeHash() {
    try { history.replaceState(null, '', location.pathname + location.search + '#s=' + encode()); } catch (e) { /* ignore */ }
  }
  function shareUrl() { return location.origin + location.pathname + location.search + '#s=' + encode(); }

  /* ---------- share text ---------- */
  function shareText() {
    var t = totals();
    var s = scoreOf(t);
    var chosen = chosenItems().slice(0, 3);
    var lines = [
      '[LeakFinder] 내 고정비 누수 리포트' + (s ? ' · ' + gradeOf(s.score).name + ' (' + s.score + '점)' : ''),
      '월 새는 돈 ' + num(t.save) + '원 (월 고정비 ' + num(t.now) + '원)',
      '1년 ' + num(t.save * 12) + '원 · 5년 7% ' + num(future(t.save, 60)) + '원 · 10년 7% ' + num(future(t.save, 120)) + '원'
    ];
    if (chosen.length) {
      lines.push('줄일 항목: ' + chosen.map(function (it) { return it.name + ' −' + num(savingOf(it)); }).join(', '));
    }
    lines.push(shareUrl());
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) { return navigator.clipboard.writeText(text); }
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

  /* ---------- download helpers ---------- */
  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function stamp() {
    var d = new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  }

  /* ---------- .ics ---------- */
  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  function icsFold(line) {
    var out = [], bytes = 0, chunk = '';
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      var b = unescape(encodeURIComponent(ch)).length;
      if (bytes + b > 73) { out.push(chunk); chunk = ' ' + ch; bytes = 1 + b; }
      else { chunk += ch; bytes += b; }
    }
    out.push(chunk);
    return out.join('\r\n');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) { return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

  /* next occurrence of a monthly payment day, from today */
  function nextDue(day) {
    var now = new Date();
    var d = new Date(now.getFullYear(), now.getMonth(), day);
    if (day < now.getDate()) { d = new Date(now.getFullYear(), now.getMonth() + 1, day); }
    return d;
  }

  function buildIcs() {
    var now = new Date();
    var dtstamp = now.getUTCFullYear() + pad2(now.getUTCMonth() + 1) + pad2(now.getUTCDate()) + 'T' +
      pad2(now.getUTCHours()) + pad2(now.getUTCMinutes()) + pad2(now.getUTCSeconds()) + 'Z';
    var lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0',
      'PRODID:-//MonoMint//LeakFinder v2.0//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:내 고정비 결제일 (LeakFinder)',
      'X-WR-TIMEZONE:Asia/Seoul'
    ];
    var bills = billItems();
    bills.forEach(function (it) {
      var due = nextDue(it.day);
      var meta = '금액 ' + num(monthly(it)) + '원' + (it.actOn ? ' · ' + it.act.label + ' 예정' : '') +
        (it.links && it.links.length ? ' · ' + it.links[0][0] + ' ' + it.links[0][1] : '');
      lines.push('BEGIN:VEVENT');
      lines.push('UID:leakfinder-pay-' + it.id + '-' + dateStr(due) + '@monomint-lab.github.io');
      lines.push('DTSTAMP:' + dtstamp);
      lines.push('DTSTART;VALUE=DATE:' + dateStr(due));
      lines.push('DTEND;VALUE=DATE:' + dateStr(addDays(due, 1)));
      lines.push('RRULE:FREQ=MONTHLY;COUNT=12');
      lines.push('SUMMARY:' + icsEscape(it.name + ' 결제일 (' + num(monthly(it)) + '원)'));
      lines.push('DESCRIPTION:' + icsEscape(meta));
      lines.push('TRANSP:TRANSPARENT');
      lines.push('BEGIN:VALARM');
      lines.push('TRIGGER:-P3D');
      lines.push('ACTION:DISPLAY');
      lines.push('DESCRIPTION:' + icsEscape(it.name + ' 결제 3일 전 — 해지하거나 요금제를 낮출까요?'));
      lines.push('END:VALARM');
      lines.push('END:VEVENT');
    });
    chosenItems().forEach(function (it) {
      if (!it.bill || !it.day) { return; }
      var kill = addDays(nextDue(it.day), -3);
      if (kill.getTime() < now.getTime()) { kill = addDays(nextDue(it.day), 0); }
      var desc = it.act.label + ' · 월 ' + num(savingOf(it)) + '원 절약' +
        (it.links && it.links.length ? '\n' + it.links.map(function (l) { return l[0] + ' ' + l[1]; }).join('\n') : '');
      lines.push('BEGIN:VEVENT');
      lines.push('UID:leakfinder-kill-' + it.id + '-' + dateStr(kill) + '@monomint-lab.github.io');
      lines.push('DTSTAMP:' + dtstamp);
      lines.push('DTSTART;VALUE=DATE:' + dateStr(kill));
      lines.push('DTEND;VALUE=DATE:' + dateStr(addDays(kill, 1)));
      lines.push('SUMMARY:' + icsEscape(it.name + ' ' + it.act.label + ' (결제 3일 전)'));
      lines.push('DESCRIPTION:' + icsEscape(desc));
      lines.push('BEGIN:VALARM');
      lines.push('TRIGGER:-PT9H');
      lines.push('ACTION:DISPLAY');
      lines.push('DESCRIPTION:' + icsEscape(it.name + ' 해지/변경 오늘 하기'));
      lines.push('END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(icsFold).join('\r\n') + '\r\n';
  }

  function exportIcs() {
    if (!billItems().length) {
      toast('결제일이 있는 항목을 먼저 켜 주세요.');
      return;
    }
    download('leakfinder-calendar-' + stamp() + '.ics', buildIcs(), 'text/calendar;charset=utf-8');
    toast('캘린더 파일(.ics)을 받았어요. 열어서 가져오면 됩니다.');
    track('export_ics', { app_id: 'leakfinder', events: billItems().length });
  }

  /* ---------- CSV ---------- */
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCsv() {
    var head = ['항목', '분류', '구분', '월금액', '연금액', '포함', '실행선택', '줄일수있음', '절약액', '결제일', '공식링크'];
    var rows = all().map(function (it) {
      return [
        it.name, CAT_NAMES[it.cat],
        it.type === 'count' ? '횟수형' : (it.type === 'annual' ? '연회비' : '월정액'),
        Math.round(monthly(it)), Math.round(monthly(it) * 12),
        it.on ? 'Y' : 'N', it.actOn ? 'Y' : 'N',
        savingOf(it) > 0 ? 'Y' : 'N', Math.round(savingOf(it)),
        it.day && it.bill ? it.day : '',
        (it.links || []).map(function (l) { return l[1]; }).join(' ')
      ];
    });
    var t = totals();
    rows.push([]);
    rows.push(['합계', '', '', Math.round(t.now), Math.round(t.now * 12), '', '', '', Math.round(t.save), '', '']);
    rows.push(['실행 선택 합계', '', '', '', '', '', '', '', Math.round(t.chosen), '', '']);
    var csv = '\ufeff' + [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    download('leakfinder-' + stamp() + '.csv', csv, 'text/csv;charset=utf-8');
    toast('CSV를 받았어요. 엑셀에서 바로 열립니다.');
    track('export_csv', { app_id: 'leakfinder' });
  }

  /* ---------- result image ---------- */
  function makeCard() {
    var t = totals();
    var s = scoreOf(t);
    var g = gradeOf(s ? s.score : null);
    var W = 1080, H = 1350;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var x = c.getContext('2d');
    var KR = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
    var MONO = 'ui-monospace,Menlo,Consolas,monospace';

    x.fillStyle = '#060809';
    x.fillRect(0, 0, W, H);
    var glow = x.createRadialGradient(W / 2, -120, 40, W / 2, -120, 760);
    glow.addColorStop(0, 'rgba(56,242,199,.22)');
    glow.addColorStop(1, 'rgba(56,242,199,0)');
    x.fillStyle = glow;
    x.fillRect(0, 0, W, 760);

    x.strokeStyle = 'rgba(56,242,199,.55)';
    x.lineWidth = 2;
    x.beginPath(); x.moveTo(80, 84); x.lineTo(1000, 84); x.stroke();

    x.fillStyle = '#38f2c7';
    x.font = '700 26px ' + MONO;
    x.fillText('MONOMINT · LEAKFINDER', 80, 148);

    x.fillStyle = '#f0f4f2';
    x.font = '800 56px ' + KR;
    x.fillText('내 고정비 누수 리포트', 80, 232);

    x.fillStyle = '#7f8a87';
    x.font = '400 26px ' + KR;
    x.fillText('월 고정비 ' + num(t.now) + '원 중 ' + (t.rate * 100).toFixed(1) + '%', 80, 282);

    /* score ring */
    var cx = 168, cy = 420, r = 74;
    x.lineWidth = 12;
    x.strokeStyle = 'rgba(255,255,255,.10)';
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
    var col = { S: '#38f2c7', A: '#7cf0d4', B: '#ffd76a', C: '#ffb066', D: '#ff7a6b', '-': '#3b4442' }[g.g];
    x.strokeStyle = col;
    x.lineCap = 'round';
    x.beginPath();
    x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ((s ? s.score : 0) / 100));
    x.stroke();
    x.fillStyle = col;
    x.font = '800 62px ' + KR;
    x.textAlign = 'center';
    x.fillText(s ? String(s.score) : '–', cx, cy + 22);
    x.textAlign = 'left';

    x.fillStyle = '#f0f4f2';
    x.font = '800 40px ' + KR;
    x.fillText(g.name, 280, 400);
    x.fillStyle = '#8b9693';
    x.font = '400 26px ' + KR;
    x.fillText('누수 건강 등급', 280, 444);

    x.fillStyle = '#38f2c7';
    x.font = '800 110px ' + KR;
    x.fillText(num(t.save), 74, 640);
    var w = x.measureText(num(t.save)).width;
    x.fillStyle = '#b6c1be';
    x.font = '700 38px ' + KR;
    x.fillText('원', 74 + w + 12, 640);
    x.fillStyle = '#8b9693';
    x.font = '400 26px ' + KR;
    x.fillText('한 달에 새는 돈', 80, 686);

    x.strokeStyle = 'rgba(255,255,255,.085)';
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(80, 730); x.lineTo(1000, 730); x.stroke();

    var rows = [
      ['1년', num(t.save * 12) + '원'],
      ['5년 · 투자 7%', num(future(t.save, 60)) + '원'],
      ['10년 · 투자 7%', num(future(t.save, 120)) + '원'],
      ['10년 · 예금 3%', num(future(t.save, 120, DEP)) + '원']
    ];
    rows.forEach(function (row, i) {
      var y = 790 + i * 74;
      x.fillStyle = '#8b9693';
      x.font = '600 29px ' + KR;
      x.fillText(row[0], 80, y);
      x.fillStyle = i === 3 ? '#9fe9d9' : '#eef4f2';
      x.font = '800 42px ' + KR;
      x.textAlign = 'right';
      x.fillText(row[1], 1000, y + 2);
      x.textAlign = 'left';
    });

    var chosen = chosenItems().slice(0, 3);
    x.fillStyle = '#9fe9d9';
    x.font = '700 26px ' + KR;
    x.fillText(chosen.length ? '바로 줄일 항목' : '줄일 항목을 골라 보세요', 80, 1116);
    chosen.forEach(function (it, i) {
      var y = 1160 + i * 44;
      x.fillStyle = '#c9d4d1';
      x.font = '400 28px ' + KR;
      var label = it.name + ' · ' + it.act.label;
      if (label.length > 26) { label = label.slice(0, 25) + '…'; }
      x.fillText(label, 80, y);
      x.fillStyle = '#38f2c7';
      x.font = '700 28px ' + KR;
      x.textAlign = 'right';
      x.fillText('−' + num(savingOf(it)) + '원', 1000, y);
      x.textAlign = 'left';
    });
    x.fillStyle = '#7f8a87';
    x.font = '400 20px ' + KR;
    x.fillText('서버 없음 · 입력값은 기기에서만 계산 · 요금은 2026년 12월 기준', 80, 1290);
    x.font = '400 19px ' + MONO;
    x.fillStyle = '#3f4a47';
    x.textAlign = 'right';
    x.fillText('monomint-lab.github.io/Monomint.Tools', 1000, 1320);
    x.textAlign = 'left';
    return c;
  }

  function saveImage() {
    try {
      var c = makeCard();
      var a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = 'leakfinder-' + stamp() + '.png';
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
      } else { saveImage(); }
    } catch (e) { /* cancelled */ }
  }

  /* ---------- toast ---------- */
  var toastTimer = 0;
  function toast(msg) {
    var el = $('#toast');
    if (!el) { return; }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2800);
  }

  /* ---------- custom items ---------- */
  function addCustom(e) {
    if (e) { e.preventDefault(); }
    var name = ($('#customName').value || '').replace(/\s+/g, ' ').trim();
    var cat = $('#customCat').value;
    var rawAmt = ($('#customAmount').value || '').trim();
    var rawDay = ($('#customDay').value || '').trim();
    var adig = rawAmt.replace(/[,\s₩원]/g, '');
    var amount = 0;
    var day = 0;
    var cancelable = $('#customCancelable').checked;
    var msg = $('#customMsg');
    if (!name) { msg.textContent = '이름을 넣어 주세요.'; $('#customName').focus(); return; }
    if (/^-/.test(rawAmt)) { msg.textContent = '월 금액은 0원 이상으로 넣어 주세요.'; $('#customAmount').focus(); return; }
    if (adig !== '') {
      if (!/^\d+$/.test(adig)) { msg.textContent = '월 금액은 숫자만 넣어 주세요.'; $('#customAmount').focus(); return; }
      amount = parseInt(adig, 10);
    }
    if (amount <= 0) { msg.textContent = '월 금액을 1원 이상 넣어 주세요.'; $('#customAmount').focus(); return; }
    if (amount > 2000000) { msg.textContent = '월 금액은 2,000,000원까지 넣을 수 있어요.'; $('#customAmount').focus(); return; }
    var ddig = rawDay.replace(/[\s일]/g, '');
    if (ddig !== '') {
      if (/^-/.test(ddig)) { msg.textContent = '결제일은 1~28 사이 숫자로 넣어 주세요.'; $('#customDay').focus(); return; }
      if (!/^\d+$/.test(ddig)) { msg.textContent = '결제일은 1~28 사이 숫자로 넣어 주세요.'; $('#customDay').focus(); return; }
      day = clamp(parseInt(ddig, 10), 1, 28);
    }
    if (state.custom.length >= 30) { msg.textContent = '직접 추가는 30개까지 가능합니다.'; return; }
    var id = 'c' + Date.now();
    state.custom.push(makeCustom(name, cat, amount, day, true, cancelable, id));
    renderItems();
    paintSums();
    update();
    scheduleSave();
    msg.textContent = '‘' + name + '’을(를) ' + CAT_NAMES[cat] + '에 추가했습니다.';
    $('#customForm').reset();
    $('#customCancelable').checked = true;
    track('add_custom', { app_id: 'leakfinder', cat: cat });
    toast('내 항목을 추가했어요.');
  }

  /* ---------- events ---------- */
  function bindItems() {
    var root = $('#itemsRoot');
    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn) { return; }
      var row = btn.closest('.item');
      if (!row) { return; }
      var it = byId(row.getAttribute('data-id'));
      if (!it) { return; }
      var act = btn.getAttribute('data-act');
      if (act === 'toggle') {
        it.on = !it.on;
        if (!it.on) { it.actOn = false; }
        update(); scheduleSave();
        track('toggle_item', { app_id: 'leakfinder', item: it.id, on: it.on ? 1 : 0 });
      } else if (act === 'action') {
        if (savingOf(it) <= 0) { return; }
        it.actOn = !it.actOn;
        update(); scheduleSave();
        track('toggle_action', { app_id: 'leakfinder', item: it.id, on: it.actOn ? 1 : 0 });
      } else if (act === 'delete') {
        state.custom = state.custom.filter(function (x) { return x.id !== it.id; });
        renderItems(); update(); scheduleSave();
        toast('항목을 삭제했어요.');
        track('delete_custom', { app_id: 'leakfinder' });
      }
    });

    root.addEventListener('click', function (e) {
      var step = e.target.closest('[data-step]');
      if (!step) { return; }
      var row = step.closest('.item');
      var it = row && byId(row.getAttribute('data-id'));
      if (!it) { return; }
      var d = parseInt(step.getAttribute('data-step'), 10) || 0;
      it.val = clamp(it.val + d, it.min, it.max);
      update(); scheduleSave();
    });

    root.addEventListener('input', function (e) {
      var el = e.target;
      var row = el.closest('.item');
      if (!row) { return; }
      var it = byId(row.getAttribute('data-id'));
      if (!it) { return; }
      var role = el.getAttribute('data-role');
      if (role === 'range') {
        it.val = parseFloat(el.value) || 0;
        update(); scheduleSave();
      } else if (role === 'num') {
        var digits = el.value.replace(/[^0-9]/g, '');
        it.val = clamp(digits ? parseInt(digits, 10) : 0, it.min, it.max);
        var amtEl = $('[data-role="amt"]', row);
        amtEl.textContent = num(it.type === 'count' ? it.val * it.unit : (it.type === 'annual' ? it.val / 12 : it.val));
        update(); scheduleSave();
      } else if (role === 'day') {
        var dv = parseInt(el.value.replace(/[^0-9]/g, ''), 10) || 0;
        it.day = clamp(dv, 1, 28);
        paintCalendar(); scheduleSave();
      } else if (role === 'name') {
        it.name = el.value.slice(0, 24) || '내 항목';
        scheduleSave();
      }
    });

    root.addEventListener('blur', function (e) {
      var el = e.target;
      var role = el.getAttribute && el.getAttribute('data-role');
      if (role === 'num' || role === 'day') {
        var row = el.closest('.item');
        var it = row && byId(row.getAttribute('data-id'));
        if (it) { el.value = role === 'num' ? fmtInput(it.val) : String(it.day); }
      }
    }, true);

    root.addEventListener('focus', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('data-role') === 'num') { e.target.select(); }
    }, true);
  }

  function bind() {
    bindItems();
    bindQuick();

    $$('.tab').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(Number(b.getAttribute('data-tab')), { scroll: false }); });
      b.addEventListener('keydown', function (e) {
        var k = e.key;
        if (k !== 'ArrowRight' && k !== 'ArrowLeft' && k !== 'Home' && k !== 'End') { return; }
        e.preventDefault();
        var n = Number(b.getAttribute('data-tab'));
        if (k === 'ArrowRight') { n = Math.min(3, n + 1); }
        if (k === 'ArrowLeft') { n = Math.max(1, n - 1); }
        if (k === 'Home') { n = 1; }
        if (k === 'End') { n = 3; }
        switchTab(n, { focus: true });
      });
    });

    $('#sumCta').addEventListener('click', function () {
      openDetail(true);
      switchTab(2, { scroll: true });
    });
    $('#toReport').addEventListener('click', function () { switchTab(2, { scroll: true }); });
    var calcBtn = $('#calcBtn');
    if (calcBtn) {
      calcBtn.addEventListener('click', function () {
        update();
        switchTab(2, { scroll: true });
        toast('계산을 마쳤어요. 결과는 ② 상세 리포트에 있습니다.');
      });
    }

    $$('.preset').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-preset');
        openDetail(true);
        applyPreset(key);
        track('preset_apply', { app_id: 'leakfinder', preset: key });
      });
    });

    /* 문구 복사 버튼 (해지 요청·절약 팁) */
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-copy-text]');
      if (!b) { return; }
      copyText(b.getAttribute('data-copy-text')).then(function () {
        var old = b.textContent;
        b.textContent = '복사됨';
        setTimeout(function () { b.textContent = old; }, 1500);
        toast('문구를 복사했어요.');
      }).catch(function () { toast('복사가 막혔어요. 문구를 길게 눌러 복사해 주세요.'); });
    });

    $('#incomeInput').addEventListener('input', function () {
      var v = this.value.replace(/[^0-9]/g, '');
      state.income = v ? parseInt(v, 10) : 0;
      update(); scheduleSave();
    });
    $('#incomeInput').addEventListener('focus', function () { this.select(); });
    $('#incomeInput').addEventListener('blur', function () {
      this.value = state.income ? num(state.income) : '';
    });

    $('#household').addEventListener('change', function () {
      state.hh = clamp(parseInt(this.value, 10) || 1, 1, 4);
      update(); scheduleSave();
    });

    $('#resetBtn').addEventListener('click', doReset);
    var resetBottom = $('#resetBottomBtn');
    if (resetBottom) { resetBottom.addEventListener('click', doReset); }

    $('#customForm').addEventListener('submit', addCustom);
    $('#customCancel').addEventListener('click', function () {
      $('#customAdd').open = false;
      $('#customMsg').textContent = '';
    });

    $('#simRange').addEventListener('input', function () {
      state.sim = parseInt(this.value, 10) || 0;
      var t = totals();
      paintChart(t);
    });
    $('#simReset').addEventListener('click', function () {
      state.sim = null;
      update();
    });

    $('#icsBtn').addEventListener('click', exportIcs);
    $('#csvBtn').addEventListener('click', exportCsv);

    var copyBtn = $('#copyBtn');
    copyBtn.addEventListener('click', function () {
      writeHash();
      copyText(shareUrl()).then(function () {
        toast('결과 링크를 복사했어요.');
        track('share_result', { app_id: 'leakfinder', method: 'link' });
      }).catch(function () { toast('복사가 막혔어요. 주소창의 링크를 복사해 주세요.'); });
    });
    $('#copyTextBtn').addEventListener('click', function () {
      writeHash();
      copyText(shareText()).then(function () {
        toast('결과를 복사했어요.');
        track('share_result', { app_id: 'leakfinder', method: 'text' });
      }).catch(function () { toast('복사가 막혔어요. 결과를 길게 눌러 복사해 주세요.'); });
    });
    $('#imageBtn').addEventListener('click', function () {
      if (navigator.canShare && window.isSecureContext && /Mobi|Android/i.test(navigator.userAgent)) { shareImage(); }
      else { saveImage(); }
    });

    /* wizard checkboxes (delegated: the list is redrawn) */
    $('#wizardList').addEventListener('change', function (e) {
      var cb = e.target.closest('[data-act="wiz"]');
      if (!cb) { return; }
      var li = cb.closest('[data-wiz]');
      var id = li.getAttribute('data-wiz');
      wizardDone[id] = cb.checked;
      try { localStorage.setItem(STORE_WIZ, JSON.stringify(wizardDone)); } catch (e2) { /* ignore */ }
      var t = totals();
      paintWizard(t);
      track('wizard_done', { app_id: 'leakfinder', item: id, on: cb.checked ? 1 : 0 });
    });

    /* checklist — kept apart from the amounts so a reset does not clear it */
    var checks = $$('.check-list input');
    var checkState = {};
    try {
      checkState = JSON.parse(localStorage.getItem(STORE_CHK) || '{}');
      if (!checkState || typeof checkState !== 'object' || Array.isArray(checkState)) { checkState = {}; }
    } catch (e) { checkState = {}; }
    checks.forEach(function (c, i) {
      if (checkState[i]) { c.checked = true; }
      c.addEventListener('change', function () {
        checkState[i] = c.checked;
        try { localStorage.setItem(STORE_CHK, JSON.stringify(checkState)); } catch (e2) { /* ignore */ }
      });
    });
  }

  function doReset() {
    buildItems();
    state.custom = [];
    state.income = 0;
    state.hh = 1;
    state.sim = null;
    QUICK_KEYS.forEach(function (k) { quick[k] = null; });
    $('#incomeInput').value = '';
    $('#household').value = '1';
    renderItems();
    quickRender(true);
    update();
    try { localStorage.removeItem(STORE); localStorage.removeItem(STORE_Q); } catch (e) { /* ignore */ }
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    toast('기본값으로 돌렸어요.');
    track('reset_app', { app_id: 'leakfinder' });
  }

  function applyPreset(key) {
    var p = PRESETS[key];
    if (!p) { return; }
    buildItems();
    Object.keys(p.set).forEach(function (id) {
      var it = state.items.filter(function (x) { return x.id === id; })[0];
      if (!it) { return; }
      it.on = !!p.set[id][0];
      it.val = clamp(p.set[id][1], it.min, it.max);
      it.actOn = false;
    });
    state.income = p.income;
    state.hh = p.hh;
    state.sim = null;
    /* the three largest wins start out selected, so the plan tab is not empty */
    state.items.filter(function (it) { return it.on && it.act && savingOf(it) > 0; })
      .sort(function (a, b) { return savingOf(b) - savingOf(a); })
      .slice(0, 3)
      .forEach(function (it) { it.actOn = true; });
    $('#incomeInput').value = num(p.income);
    $('#household').value = String(p.hh);
    renderItems();
    update();
    scheduleSave();
    switchTab(2, { scroll: true });
    toast('프리셋을 적용했어요. 절약이 큰 3개를 실행 플랜에 미리 골라 뒀습니다.');
  }

  /* ---------- boot ---------- */
  function boot() {
    buildItems();
    try {
      wizardDone = JSON.parse(localStorage.getItem(STORE_WIZ) || '{}');
      if (!wizardDone || typeof wizardDone !== 'object' || Array.isArray(wizardDone)) { wizardDone = {}; }
    } catch (e) { wizardDone = {}; }
    try {
      var sq = JSON.parse(localStorage.getItem(STORE_Q) || 'null');
      if (sq && typeof sq === 'object') {
        QUICK_KEYS.forEach(function (k) {
          var v = sq[k];
          quick[k] = (typeof v === 'number' && Math.floor(v) === v && v >= 0 && v < QV[k].length) ? v : null;
        });
      }
    } catch (e) { /* 깨진 저장값은 무시 */ }

    var fromHash = false;
    var h = location.hash || '';
    if (h.indexOf('#s=') === 0) {
      try { fromHash = apply(JSON.parse(b64d(h.slice(3)))); } catch (e) { fromHash = false; }
    }
    if (!fromHash) {
      try {
        var raw = localStorage.getItem(STORE);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.h) { apply(JSON.parse(b64d(parsed.h))); }
        }
      } catch (e) { /* a broken store should not block the page */ }
    }

    $('#incomeInput').value = state.income ? num(state.income) : '';
    $('#household').value = String(state.hh);

    renderItems();
    bind();
    /* 공유 링크·프리셋처럼 리치트되는 진입은 정밀 모드를 펼친 채 시작한다 */
    if (fromHash) { openDetail(true); }
    update();
    quickRender(true);
    switchTab(1, { scroll: false });

    if (fromHash) { toast('공유받은 조건으로 계산했어요.'); }
    track('app_start', { app_id: 'leakfinder', v: '2.2.0', from: fromHash ? 'share' : 'direct' });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
