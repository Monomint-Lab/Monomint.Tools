/* MonoMint · N빵 정산 계산기 — 화면 (v1.0.0)
   계산은 calc.js(SplitCalc), 문구는 i18n.js(SplitI18n). 입력값은 어디에도 보내지 않는다.
   공유 링크는 주소 # 뒤(#b=…)에만 담기며, 서버에 저장하지 않는다. */
(function () {
  'use strict';

  var C = window.SplitCalc;
  var I = window.SplitI18n;
  var t = I.t;
  var $ = function (id) { return document.getElementById(id); };

  var S = {
    mode: 'even',
    ev: { t: '', n: '', u: 1, touched: { t: false, n: false } },
    mu: {
      people: ['', '', ''],
      pays: [{ payer: 0, amount: '', members: [0, 1, 2], touched: false }]
    }
  };
  var last = null;   // 마지막으로 계산된 결과

  // ---------- 공통 -----------------------------------------------------------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function won(v) { return C.formatWon(v, I.getLang()); }
  function errText(field, code) { return code ? t('err.' + field + '.' + code) : ''; }
  function nameOf(i) {
    var s = String(S.mu.people[i] || '').replace(/\s+/g, ' ').trim();
    return s || C.defaultName(i);
  }
  function evenName(i) { return i === 0 ? t('owner') : t('nth', { n: i + 1 }); }

  var toastTimer = 0;
  function toast(msg) {
    var b = $('toast');
    b.textContent = msg;
    b.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { b.classList.remove('on'); }, 2600);
  }

  // ---------- 탭 -------------------------------------------------------------
  function setMode(mode, focus) {
    S.mode = mode;
    ['even', 'multi'].forEach(function (m) {
      var tab = $('tab-' + m), on = m === mode;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      $('panel-' + m).hidden = !on;
      if (on && focus) tab.focus();
    });
    compute();
  }

  // ---------- 기능 1: 간단 N빵 입력 --------------------------------------------
  function bindEven() {
    var tot = $('evTotal'), cnt = $('evCount');
    tot.addEventListener('input', function () { S.ev.t = tot.value; S.ev.touched.t = true; compute(); });
    cnt.addEventListener('input', function () { S.ev.n = cnt.value; S.ev.touched.n = true; compute(); });
    tot.addEventListener('blur', function () { tidyAmount(tot); S.ev.t = tot.value; });
    var btns = $('unitSeg').querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () { setUnit(Number(this.getAttribute('data-unit'))); compute(); });
    }
  }
  function setUnit(u) {
    S.ev.u = C.UNITS.indexOf(u) >= 0 ? u : 1;
    var btns = $('unitSeg').querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', Number(btns[i].getAttribute('data-unit')) === S.ev.u ? 'true' : 'false');
    }
  }
  // 칸을 벗어나면 87000 → 87,000
  function tidyAmount(input) {
    var r = C.parseAmount(input.value);
    if (r.ok) input.value = String(r.value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // ---------- 기능 2: 여러 명 입력 --------------------------------------------
  function renderPeople() {
    var ol = $('peopleList');
    ol.textContent = '';
    S.mu.people.forEach(function (nm, i) {
      var li = el('li', 'person');
      var row = el('div', 'row');
      var inp = el('input');
      inp.type = 'text';
      inp.id = 'person-' + i;
      inp.maxLength = 20;
      inp.autocomplete = 'off';
      inp.value = nm;
      inp.placeholder = C.defaultName(i);
      inp.setAttribute('aria-label', t('muPersonAria', { n: i + 1 }));
      inp.setAttribute('aria-describedby', 'person-err-' + i);
      inp.addEventListener('input', function () {
        S.mu.people[i] = inp.value;
        refreshNames();
        compute();
      });
      var del = el('button', 'icon-btn', '×');
      del.type = 'button';
      del.setAttribute('aria-label', t('muRemovePerson', { name: nameOf(i) }));
      del.disabled = S.mu.people.length <= 1;
      del.addEventListener('click', function () { removePerson(i); });
      row.appendChild(inp);
      row.appendChild(del);
      li.appendChild(row);
      var err = el('p', 'err');
      err.id = 'person-err-' + i;
      li.appendChild(err);
      ol.appendChild(li);
    });
    $('addPerson').disabled = S.mu.people.length >= C.MAX_PEOPLE;
  }

  function renderPays() {
    var ol = $('payList');
    ol.textContent = '';
    S.mu.pays.forEach(function (p, k) {
      var li = el('li', 'pay');
      var head = el('div', 'pay-head');
      head.appendChild(el('h3', 'pay-title', t('muPayTitle', { n: k + 1 })));
      var del = el('button', 'icon-btn', '×');
      del.type = 'button';
      del.setAttribute('aria-label', t('muRemovePay') + ' (' + (k + 1) + ')');
      del.disabled = S.mu.pays.length <= 1;
      del.addEventListener('click', function () { removePay(k); });
      head.appendChild(del);
      li.appendChild(head);

      var grid = el('div', 'pay-grid');
      // 낸 사람
      var f1 = el('div', 'field');
      var l1 = el('label', null, t('muPayer'));
      l1.setAttribute('for', 'payer-' + k);
      var sel = el('select', 'payer');
      sel.id = 'payer-' + k;
      S.mu.people.forEach(function (_, i) {
        var o = el('option', null, nameOf(i));
        o.value = String(i);
        if (i === p.payer) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () { p.payer = Number(sel.value); compute(); });
      f1.appendChild(l1);
      f1.appendChild(sel);
      // 금액
      var f2 = el('div', 'field');
      var l2 = el('label', null, t('muAmount'));
      l2.setAttribute('for', 'amount-' + k);
      var amt = el('input', 'amount');
      amt.type = 'text';
      amt.id = 'amount-' + k;
      amt.inputMode = 'numeric';
      amt.autocomplete = 'off';
      amt.placeholder = t('muAmountPh');
      amt.value = p.amount;
      amt.setAttribute('aria-describedby', 'amount-err-' + k);
      amt.addEventListener('input', function () { p.amount = amt.value; p.touched = true; compute(); });
      amt.addEventListener('blur', function () { tidyAmount(amt); p.amount = amt.value; });
      f2.appendChild(l2);
      f2.appendChild(amt);
      var e2 = el('p', 'err');
      e2.id = 'amount-err-' + k;
      f2.appendChild(e2);
      grid.appendChild(f1);
      grid.appendChild(f2);
      li.appendChild(grid);

      // 함께한 사람
      var fs = el('fieldset', 'members');
      fs.appendChild(el('legend', null, t('muMembers')));
      var chips = el('div', 'chips');
      S.mu.people.forEach(function (_, i) {
        var lab = el('label', 'chip');
        var cb = el('input');
        cb.type = 'checkbox';
        cb.checked = p.members.indexOf(i) >= 0;
        cb.addEventListener('change', function () {
          var at = p.members.indexOf(i);
          if (cb.checked && at < 0) p.members.push(i);
          if (!cb.checked && at >= 0) p.members.splice(at, 1);
          p.members.sort(function (a, b) { return a - b; });
          compute();
        });
        var sp = el('span', 'chip-name', nameOf(i));
        sp.setAttribute('data-person', String(i));
        lab.appendChild(cb);
        lab.appendChild(sp);
        chips.appendChild(lab);
      });
      fs.appendChild(chips);
      var e3 = el('p', 'err');
      e3.id = 'members-err-' + k;
      fs.appendChild(e3);
      li.appendChild(fs);
      ol.appendChild(li);
    });
    $('addPay').disabled = S.mu.pays.length >= C.MAX_PAYMENTS;
  }

  // 이름만 바뀌었을 때: 다시 그리지 않고 글자만 바꾼다(입력 중 커서 유지)
  function refreshNames() {
    S.mu.pays.forEach(function (p, k) {
      var sel = $('payer-' + k);
      if (sel) for (var i = 0; i < sel.options.length; i++) sel.options[i].textContent = nameOf(i);
    });
    var spans = document.querySelectorAll('#payList .chip-name');
    for (var j = 0; j < spans.length; j++) spans[j].textContent = nameOf(Number(spans[j].getAttribute('data-person')));
  }

  function addPerson() {
    if (S.mu.people.length >= C.MAX_PEOPLE) return;
    var idx = S.mu.people.length;
    S.mu.people.push('');
    S.mu.pays.forEach(function (p) { p.members.push(idx); });
    renderPeople();
    renderPays();
    compute();
    var inp = $('person-' + idx);
    if (inp) inp.focus();
  }
  function removePerson(i) {
    if (S.mu.people.length <= 1) return;
    S.mu.people.splice(i, 1);
    S.mu.pays.forEach(function (p) {
      p.members = p.members.filter(function (m) { return m !== i; }).map(function (m) { return m > i ? m - 1 : m; });
      if (p.payer === i) p.payer = 0;
      else if (p.payer > i) p.payer -= 1;
    });
    renderPeople();
    renderPays();
    compute();
  }
  function addPay() {
    if (S.mu.pays.length >= C.MAX_PAYMENTS) return;
    S.mu.pays.push({ payer: 0, amount: '', members: S.mu.people.map(function (_, i) { return i; }), touched: false });
    renderPays();
    compute();
    var a = $('amount-' + (S.mu.pays.length - 1));
    if (a) a.focus();
  }
  function removePay(k) {
    if (S.mu.pays.length <= 1) return;
    S.mu.pays.splice(k, 1);
    renderPays();
    compute();
  }

  // ---------- 계산 + 결과 ------------------------------------------------------
  function compute() {
    if (S.mode === 'even') computeEven();
    else computeMulti();
  }

  function setErr(id, msg) {
    var e = $(id);
    if (!e) return;
    e.textContent = msg || '';
    var inp = document.querySelector('[aria-describedby="' + id + '"]');
    if (inp) inp.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  function computeEven() {
    var r = C.splitEven(S.ev.t, S.ev.n, S.ev.u);
    var e = r.ok ? {} : r.errors;
    // 아직 손대지 않은 빈칸에는 빨간 안내를 띄우지 않는다
    var showT = e.total && !(e.total === 'empty' && !S.ev.touched.t);
    var showN = e.count && !(e.count === 'empty' && !S.ev.touched.n);
    setErr('evTotalErr', showT ? errText('total', e.total) : '');
    setErr('evCountErr', showN ? errText('count', e.count) : '');
    if (!r.ok) return showEmpty(t('resEmpty'));
    last = r;
    renderEven(r);
  }

  function computeMulti() {
    // 사람·결제 칸의 안내 지우기
    S.mu.people.forEach(function (_, i) { setErr('person-err-' + i, ''); });
    S.mu.pays.forEach(function (_, k) { setErr('amount-err-' + k, ''); setErr('members-err-' + k, ''); });
    setErr('payErr', '');
    setErr('peopleErr', '');

    var r = C.settle(S.mu.people, S.mu.pays.map(function (p) {
      return { payer: p.payer, amount: p.amount, members: p.members };
    }));
    if (r.ok) { last = r; return renderMulti(r); }

    r.errors.forEach(function (x) {
      if (x.field === 'name') setErr('person-err-' + x.index, errText('name', x.error));
      else if (x.field === 'amount') {
        var p = S.mu.pays[x.index];
        if (x.error === 'empty' && !(p && p.touched)) return;
        setErr('amount-err-' + x.index, errText('total', x.error));
      } else if (x.field === 'members') setErr('members-err-' + x.index, errText('members', x.error));
      else if (x.field === 'payer') setErr('amount-err-' + x.index, errText('payer', x.error));
      else if (x.field === 'people') setErr('peopleErr', errText('people', x.error));
      else setErr('payErr', errText('payments', x.error));
    });
    showEmpty(t('resEmptyMulti'));
  }

  function showEmpty(msg) {
    last = null;
    $('resEmpty').textContent = msg;
    $('resEmpty').hidden = false;
    $('resBody').hidden = true;
  }

  function transferLine(from, to, amount) {
    var li = el('li', 'tr');
    var who = el('span', 'who');
    who.appendChild(el('span', 'from', from));
    who.appendChild(el('span', 'arrow', '→'));
    who.appendChild(el('span', 'to', to));
    li.appendChild(who);
    li.appendChild(el('b', 'amt', won(amount)));
    return li;
  }

  function renderEven(r) {
    $('resEmpty').hidden = true;
    $('resBody').hidden = false;
    var min = Math.min.apply(null, r.shares), max = Math.max.apply(null, r.shares);
    $('resK').textContent = t('resPer');
    $('resBig').textContent = min === max ? won(max) : t('resPerRange', { a: won(max), b: won(min) });
    var note;
    if (r.notice === 'zero') note = t('noticeZero');
    else if (r.notice === 'solo') note = t('noticeSolo');
    else if (r.unit === 1) {
      var rem = r.total % r.count;
      note = rem ? t('noteRemainder', { total: won(r.total), n: r.count, r: rem })
                 : t('noteExact', { total: won(r.total), n: r.count });
    } else if (r.ownerDiff > 0) {
      note = t('noteOwnerMore', { unit: won(r.unit), per: won(r.per), diff: won(r.ownerDiff), cost: won(r.ownerCost) });
    } else {
      note = t('noteOwnerExact', { unit: won(r.unit) });
    }
    $('resNote').textContent = note;
    var ul = $('transferList');
    ul.textContent = '';
    r.transfers.forEach(function (x) { ul.appendChild(transferLine(evenName(x.from), evenName(x.to), x.amount)); });
    $('balanceList').textContent = '';
    $('balanceList').hidden = true;
  }

  function renderMulti(r) {
    $('resEmpty').hidden = true;
    $('resBody').hidden = false;
    $('resK').textContent = t('resTotalMulti', { total: won(r.total), n: r.names.length });
    var settled = r.transfers.length === 0;
    $('resBig').textContent = settled ? t('noticeSettled') : t('resTransfers', { n: r.transfers.length });
    $('resNote').textContent = r.notice === 'zero' ? t('noticeZero') : (r.notice === 'solo' ? t('noticeSolo') : '');
    var ul = $('transferList');
    ul.textContent = '';
    r.transfers.forEach(function (x) { ul.appendChild(transferLine(r.names[x.from], r.names[x.to], x.amount)); });
    var bl = $('balanceList');
    bl.textContent = '';
    bl.hidden = false;
    r.names.forEach(function (nm, i) {
      var li = el('li', 'bal');
      li.appendChild(el('b', 'bal-name', nm));
      var nums = el('span', 'bal-nums');
      nums.appendChild(el('span', null, t('paid') + ' ' + won(r.paid[i])));
      nums.appendChild(el('span', null, t('owed') + ' ' + won(r.owed[i])));
      var b = r.balance[i];
      var d = el('span', 'bal-diff ' + (b > 0 ? 'get' : (b < 0 ? 'give' : 'zero')),
        b > 0 ? t('get') + ' ' + won(b) : (b < 0 ? t('give') + ' ' + won(-b) : t('give') + ' ' + won(0)));
      nums.appendChild(d);
      li.appendChild(nums);
      bl.appendChild(li);
    });
  }

  // ---------- 복사 · 공유 -----------------------------------------------------
  function currentState() {
    if (S.mode === 'even') return { m: 'e', t: String(S.ev.t), n: String(S.ev.n), u: S.ev.u };
    return {
      m: 'm',
      p: S.mu.people.slice(),
      x: S.mu.pays.map(function (p) { return [p.payer, String(p.amount), p.members.slice()]; })
    };
  }
  function shareUrl() {
    return location.origin + location.pathname + location.search + '#' + C.encodeState(currentState());
  }

  function buildMessage(link) {
    var r = last, lines = [];
    if (!r) return '';
    if (r.mode === 'even') {
      lines.push(t('msgHead', { total: won(r.total), n: r.count }));
      var min = Math.min.apply(null, r.shares), max = Math.max.apply(null, r.shares);
      lines.push(t('msgPerHead', { per: min === max ? won(max) : t('resPerRange', { a: won(max), b: won(min) }) }));
      r.transfers.forEach(function (x) { lines.push(evenName(x.from) + ' → ' + evenName(x.to) + ' ' + won(x.amount)); });
      if (r.unit > 1 && r.ownerDiff > 0) {
        lines.push(t('noteOwnerMore', { unit: won(r.unit), per: won(r.per), diff: won(r.ownerDiff), cost: won(r.ownerCost) }));
      }
    } else {
      lines.push(t('msgHead', { total: won(r.total), n: r.names.length }));
      r.transfers.forEach(function (x) { lines.push(r.names[x.from] + ' → ' + r.names[x.to] + ' ' + won(x.amount)); });
    }
    if (!r.transfers.length) lines.push(t('msgNone'));
    lines.push(t('msgFoot'));
    lines.push(link);
    return lines.join('\n');
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) resolve(); else reject(new Error('copy blocked'));
    });
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function onCopy(kind) {
    if (!last) return;
    var link = shareUrl();   // 주소창에는 넣지 않는다(광고·통계 스크립트가 읽지 못하게)
    var text = kind === 'msg' ? buildMessage(link) : link;
    copyText(text).then(function () {
      toast(t(kind === 'msg' ? 'copiedMsg' : 'copiedLink'));
    }, function () {
      toast(t('copyFail'));
    });
  }

  // ---------- 공유 링크 열기 ---------------------------------------------------
  // 주소창의 # 뒤는 head에서 이미 지웠다(window.SPLIT_HASH). 같은 탭에 새 링크를 붙여 넣으면 hashchange.
  function takeHash() {
    var h = location.hash;
    if (h && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    return h;
  }
  function loadFromHash(hash) {
    var st = C.decodeState(hash);
    if (!st) return false;
    if (st.m === 'e') {
      S.ev.t = st.t; S.ev.n = st.n;
      S.ev.touched = { t: true, n: true };
      $('evTotal').value = st.t;
      $('evCount').value = st.n;
      setUnit(st.u);
      setMode('even');
      return true;
    }
    var n = Math.max(1, st.p.length);
    S.mu.people = st.p.length ? st.p : [''];
    S.mu.pays = st.x.map(function (row) {
      var payer = row[0] >= 0 && row[0] < n ? Math.floor(row[0]) : 0;
      var mem = row[2].filter(function (m) { return m >= 0 && m < n && Math.floor(m) === m; });
      return { payer: payer, amount: row[1], members: mem, touched: true };
    });
    if (!S.mu.pays.length) S.mu.pays = [{ payer: 0, amount: '', members: S.mu.people.map(function (_, i) { return i; }), touched: false }];
    renderPeople();
    renderPays();
    setMode('multi');
    return true;
  }

  // ---------- 언어 -------------------------------------------------------------
  // ?lang=en → 저장된 선택 → 한국어
  var LANG_KEY = 'monomint.splitbill.lang';
  function pickLang() {
    var m = /[?&]lang=(ko|en)\b/.exec(location.search);
    if (m) return m[1];
    try { var v = localStorage.getItem(LANG_KEY); if (v === 'ko' || v === 'en') return v; } catch (e) { /* 사생활 모드 */ }
    return 'ko';
  }
  function mountLangButton() {
    var slot = document.querySelector('[data-lang-slot]');
    if (!slot) return;
    var b = el('button', 'lang-btn');
    b.type = 'button';
    b.id = 'langBtn';
    b.setAttribute('data-i18n', 'langBtn');
    b.setAttribute('data-i18n-aria', 'langAria');
    b.addEventListener('click', function () {
      var next = I.getLang() === 'ko' ? 'en' : 'ko';
      I.setLang(next);
      try { localStorage.setItem(LANG_KEY, next); } catch (e) { /* 저장 안 돼도 화면은 바뀜 */ }
      applyLang();
    });
    slot.appendChild(b);
  }
  function applyLang() {
    document.documentElement.lang = I.getLang();
    I.apply(document);
    document.title = t('title');
    renderPeople();
    renderPays();
    compute();
  }

  // ---------- 시작 -------------------------------------------------------------
  function init() {
    $('tab-even').addEventListener('click', function () { setMode('even'); });
    $('tab-multi').addEventListener('click', function () { setMode('multi'); });
    $('tab-even').parentNode.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft' || ev.key === 'Home' || ev.key === 'End') {
        ev.preventDefault();
        var next = S.mode === 'even' ? 'multi' : 'even';
        if (ev.key === 'Home') next = 'even';
        if (ev.key === 'End') next = 'multi';
        setMode(next, true);
      }
    });
    bindEven();
    $('addPerson').addEventListener('click', addPerson);
    $('addPay').addEventListener('click', addPay);
    $('copyMsg').addEventListener('click', function () { onCopy('msg'); });
    $('copyLink').addEventListener('click', function () { onCopy('link'); });
    window.addEventListener('hashchange', function () { loadFromHash(takeHash()); });

    I.setLang(pickLang());
    mountLangButton();
    applyLang();
    loadFromHash(window.SPLIT_HASH || takeHash());
  }

  window.SplitApp = { state: S, compute: compute, buildMessage: function () { return buildMessage(shareUrl()); }, applyLang: applyLang };
  init();
})();
