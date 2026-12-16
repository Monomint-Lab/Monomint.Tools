/* MonoMint · N빵 정산 계산기 (Split the Bill) — 계산 함수 v1.0.0
   화면(DOM) 없이 숫자만 다루는 순수 함수. 모든 금액은 정수 원 단위.
   Browser: window.SplitCalc · Node: module.exports
   나머지 규칙(대표님 12-16 확정): 1원 단위로 나누고 남는 몇 원은 앞사람부터 1원씩 더 낸다. */
(function (root) {
  'use strict';

  var MAX_AMOUNT = 1000000000;  // 10억 원 초과는 계산하지 않음(가정)
  var MAX_PEOPLE = 50;          // 한 정산에 들어가는 사람 수 상한(가정)
  var MAX_PAYMENTS = 30;        // 결제 건 수 상한(가정)
  var MAX_NAME = 12;            // 별명 최대 글자 수
  var UNITS = [1, 10, 100, 1000];

  // ---- 입력 읽기 ---------------------------------------------------------
  // 문자열·숫자를 받아 { ok, value } 또는 { ok:false, error } 를 돌려준다.
  // error: empty | negative | decimal | invalid | tooLarge
  function parseAmount(raw) {
    if (raw === null || raw === undefined) return { ok: false, error: 'empty' };
    var s = String(raw).replace(/[\s,₩원]/g, '');
    if (s === '') return { ok: false, error: 'empty' };
    if (/^-/.test(s)) return { ok: false, error: 'negative' };
    if (/^\d*\.\d*$/.test(s) && /\d/.test(s)) {
      // "1000.0" 같은 정수도 소수점이 있으면 소수로 본다(원 단위만 받음)
      return { ok: false, error: 'decimal' };
    }
    if (!/^\d+$/.test(s)) return { ok: false, error: 'invalid' };
    if (s.length > 12) return { ok: false, error: 'tooLarge' };
    var v = parseInt(s, 10);
    if (v > MAX_AMOUNT) return { ok: false, error: 'tooLarge' };
    return { ok: true, value: v };
  }

  // 인원: empty | zero | negative | decimal | invalid | tooMany
  function parseCount(raw) {
    var r = parseAmount(raw);
    if (!r.ok) return r.error === 'tooLarge' ? { ok: false, error: 'tooMany' } : r;
    if (r.value === 0) return { ok: false, error: 'zero' };
    if (r.value > MAX_PEOPLE) return { ok: false, error: 'tooMany' };
    return r;
  }

  function normUnit(u) {
    u = Number(u);
    return UNITS.indexOf(u) >= 0 ? u : 1;
  }

  // total 을 k 칸으로 1원 단위로 나눈다. 남는 몇 원은 앞에서부터 1원씩.
  function spreadOne(total, k) {
    var base = Math.floor(total / k);
    var rem = total - base * k;
    var out = [];
    for (var i = 0; i < k; i++) out.push(base + (i < rem ? 1 : 0));
    return out;
  }

  // ---- 기능 1: 간단 N빵 ---------------------------------------------------
  // 1번(총무)이 전부 결제했다고 보고, 나머지가 총무에게 자기 몫을 보낸다.
  // unit = 1     : 합계 = 총액, 사람 사이 차이 최대 1원.
  // unit > 1     : 1인 금액을 단위로 올림. 모두가 같은 금액을 내고,
  //                (1인 금액 × 인원 − 총액) 만큼 총무가 더 받는다(ownerDiff).
  function splitEven(totalRaw, countRaw, unitRaw) {
    var t = parseAmount(totalRaw);
    var c = parseCount(countRaw);
    var errors = {};
    if (!t.ok) errors.total = t.error;
    if (!c.ok) errors.count = c.error;
    if (!t.ok || !c.ok) return { ok: false, errors: errors };

    var total = t.value, n = c.value, unit = normUnit(unitRaw);
    var shares, per, ownerDiff;
    if (unit === 1) {
      shares = spreadOne(total, n);
      per = shares[0];
      ownerDiff = 0;
    } else {
      per = Math.ceil(total / (n * unit)) * unit;
      shares = [];
      for (var i = 0; i < n; i++) shares.push(per);
      ownerDiff = per * n - total;
    }
    var transfers = [];
    for (var j = 1; j < n; j++) {
      if (shares[j] > 0) transfers.push({ from: j, to: 0, amount: shares[j] });
    }
    var received = 0;
    for (var k = 0; k < transfers.length; k++) received += transfers[k].amount;
    return {
      ok: true,
      mode: 'even',
      total: total,
      count: n,
      unit: unit,
      per: per,
      shares: shares,
      collected: sum(shares),
      ownerDiff: ownerDiff,            // 총무가 더 받는 돈(0 이상)
      ownerCost: total - received,     // 총무가 실제로 부담하는 돈
      transfers: transfers,
      notice: total === 0 ? 'zero' : (n === 1 ? 'solo' : null)
    };
  }

  // ---- 기능 2: 여러 명이 나눠 낸 정산 -------------------------------------
  // people: ['민수', 'A', ...]  (비면 A, B, C… 로 채움)
  // payments: [{ payer: 0, amount: '30000', members: [0, 1, 2] }, ...]
  function defaultName(i) {
    var s = '';
    i += 1;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  function cleanNames(people) {
    var out = [];
    for (var i = 0; i < people.length; i++) {
      var nm = String(people[i] == null ? '' : people[i]).replace(/\s+/g, ' ').trim();
      out.push(nm === '' ? defaultName(i) : nm);
    }
    return out;
  }

  function settle(peopleRaw, paymentsRaw) {
    var errors = [];
    var people = Array.isArray(peopleRaw) ? peopleRaw : [];
    var payments = Array.isArray(paymentsRaw) ? paymentsRaw : [];
    if (people.length < 1) errors.push({ field: 'people', error: 'zero' });
    if (people.length > MAX_PEOPLE) errors.push({ field: 'people', error: 'tooMany' });
    if (payments.length < 1) errors.push({ field: 'payments', error: 'empty' });
    if (payments.length > MAX_PAYMENTS) errors.push({ field: 'payments', error: 'tooMany' });
    if (errors.length) return { ok: false, errors: errors };

    var names = cleanNames(people);
    var seen = {};
    for (var i = 0; i < names.length; i++) {
      if (names[i].length > MAX_NAME) errors.push({ field: 'name', index: i, error: 'tooLong' });
      var key = names[i].toLowerCase();
      if (seen[key]) errors.push({ field: 'name', index: i, error: 'duplicate' });
      seen[key] = true;
    }

    var n = names.length;
    var rows = [];
    var grand = 0;
    for (var p = 0; p < payments.length; p++) {
      var pay = payments[p] || {};
      var a = parseAmount(pay.amount);
      if (!a.ok) { errors.push({ field: 'amount', index: p, error: a.error }); continue; }
      var payer = Number(pay.payer);
      if (!(payer >= 0 && payer < n && Math.floor(payer) === payer)) {
        errors.push({ field: 'payer', index: p, error: 'invalid' });
        continue;
      }
      var mem = [];
      var raw = Array.isArray(pay.members) ? pay.members : [];
      for (var m = 0; m < raw.length; m++) {
        var x = Number(raw[m]);
        if (x >= 0 && x < n && Math.floor(x) === x && mem.indexOf(x) < 0) mem.push(x);
      }
      if (!mem.length) { errors.push({ field: 'members', index: p, error: 'empty' }); continue; }
      mem.sort(function (u, v) { return u - v; });
      grand += a.value;
      rows.push({ payer: payer, amount: a.value, members: mem });
    }
    if (!errors.length && grand > MAX_AMOUNT) errors.push({ field: 'payments', error: 'tooLarge' });
    if (errors.length) return { ok: false, errors: errors };

    var paid = zeros(n), owed = zeros(n);
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      paid[row.payer] += row.amount;
      var parts = spreadOne(row.amount, row.members.length);
      for (var q = 0; q < row.members.length; q++) owed[row.members[q]] += parts[q];
    }
    var balance = [];
    for (var b = 0; b < n; b++) balance.push(paid[b] - owed[b]);   // + 받을 돈, − 보낼 돈

    return {
      ok: true,
      mode: 'multi',
      names: names,
      total: grand,
      paid: paid,
      owed: owed,
      balance: balance,
      transfers: minTransfers(balance),
      notice: grand === 0 ? 'zero' : (n === 1 ? 'solo' : null)
    };
  }

  // 송금 횟수를 줄이는 정산: 가장 많이 보낼 사람 → 가장 많이 받을 사람 순으로 맞춘다.
  // 동점이면 앞사람 먼저. 같은 입력이면 늘 같은 결과(최대 n−1건).
  function minTransfers(balance) {
    var bal = balance.slice();
    var out = [];
    for (var guard = 0; guard < bal.length * 2 + 2; guard++) {
      var d = -1, c = -1;
      for (var i = 0; i < bal.length; i++) {
        if (bal[i] < 0 && (d < 0 || bal[i] < bal[d])) d = i;
        if (bal[i] > 0 && (c < 0 || bal[i] > bal[c])) c = i;
      }
      if (d < 0 || c < 0) break;
      var amt = Math.min(-bal[d], bal[c]);
      out.push({ from: d, to: c, amount: amt });
      bal[d] += amt;
      bal[c] -= amt;
    }
    return out;
  }

  // ---- 공유 링크(# 뒤에만 담고 서버에 보내지 않음) --------------------------
  // 간단: { m:'e', t:총액, n:인원, u:단위 }
  // 여러 명: { m:'m', p:[별명...], x:[[낸사람, 금액, [함께한 사람...]], ...] }
  function encodeState(st) {
    return 'b=' + encodeURIComponent(JSON.stringify(st));
  }

  function decodeState(hash) {
    try {
      var h = String(hash || '').replace(/^#/, '');
      if (h.indexOf('b=') !== 0) return null;
      var st = JSON.parse(decodeURIComponent(h.slice(2)));
      if (!st || typeof st !== 'object') return null;
      if (st.m === 'e') {
        return { m: 'e', t: String(st.t == null ? '' : st.t), n: String(st.n == null ? '' : st.n), u: normUnit(st.u) };
      }
      if (st.m === 'm' && Array.isArray(st.p) && Array.isArray(st.x)) {
        if (st.p.length > MAX_PEOPLE || st.x.length > MAX_PAYMENTS) return null;
        var p = st.p.map(function (s) { return String(s == null ? '' : s).slice(0, MAX_NAME); });
        var x = [];
        for (var i = 0; i < st.x.length; i++) {
          var row = st.x[i];
          if (!Array.isArray(row) || row.length < 3 || !Array.isArray(row[2])) return null;
          x.push([Number(row[0]) || 0, String(row[1] == null ? '' : row[1]), row[2].map(Number)]);
        }
        return { m: 'm', p: p, x: x };
      }
    } catch (e) { /* 깨진 링크는 무시 */ }
    return null;
  }

  // ---- 표시 --------------------------------------------------------------
  function comma(v) {
    return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function formatWon(v, lang) {
    var neg = v < 0;
    var s = comma(Math.abs(v));
    if (lang === 'en') return (neg ? '−' : '') + '₩' + s;
    return (neg ? '−' : '') + s + '원';
  }

  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }

  var api = {
    VERSION: '1.0.0',
    MAX_AMOUNT: MAX_AMOUNT,
    MAX_PEOPLE: MAX_PEOPLE,
    MAX_PAYMENTS: MAX_PAYMENTS,
    MAX_NAME: MAX_NAME,
    UNITS: UNITS,
    parseAmount: parseAmount,
    parseCount: parseCount,
    spreadOne: spreadOne,
    splitEven: splitEven,
    settle: settle,
    minTransfers: minTransfers,
    defaultName: defaultName,
    encodeState: encodeState,
    decodeState: decodeState,
    formatWon: formatWon
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SplitCalc = api;
})(typeof self !== 'undefined' ? self : this);
