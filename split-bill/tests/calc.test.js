/* node split-bill/tests/calc.test.js — 계산 함수 단독 경계값 테스트 (종료 코드 0 = 통과)
   계획서 6번 완료 기준의 경계값을 그대로 옮겼다. */
'use strict';
var assert = require('assert');
var C = require('../calc.js');
var n = 0;
function t(name, fn) { fn(); n++; console.log('ok', n, name); }
function total(a) { return a.reduce(function (s, v) { return s + v; }, 0); }

// 송금 목록대로 보내면 모두 0원이 되는지
function applyTransfers(balance, transfers) {
  var b = balance.slice();
  transfers.forEach(function (x) {
    assert.ok(x.amount > 0, 'transfer amount must be positive');
    assert.notStrictEqual(x.from, x.to);
    b[x.from] += x.amount;
    b[x.to] -= x.amount;
  });
  return b;
}

// ---- 간단 N빵 ------------------------------------------------------------
t('10,000원 ÷ 3명 (1원 단위): 합 10,000, 차이 최대 1원, 앞사람이 1원 더', function () {
  var r = C.splitEven('10000', '3', 1);
  assert.ok(r.ok);
  assert.deepStrictEqual(r.shares, [3334, 3333, 3333]);
  assert.strictEqual(total(r.shares), 10000);
  assert.ok(Math.max.apply(null, r.shares) - Math.min.apply(null, r.shares) <= 1);
  assert.strictEqual(r.ownerDiff, 0);
  assert.strictEqual(r.transfers.length, 2);
  assert.strictEqual(r.ownerCost + total(r.transfers.map(function (x) { return x.amount; })), 10000);
});

t('10,000원 ÷ 3명, 100원 올림: 1인 3,400원, 총무 차액 200원', function () {
  var r = C.splitEven('10000', '3', 100);
  assert.ok(r.ok);
  assert.strictEqual(r.per, 3400);
  assert.deepStrictEqual(r.shares, [3400, 3400, 3400]);
  assert.strictEqual(r.ownerDiff, 200);
  assert.strictEqual(r.ownerCost, 3200);
  assert.strictEqual(r.ownerCost + 2 * 3400, 10000);
});

t('10원·1,000원 올림', function () {
  var a = C.splitEven('10000', '3', 10);
  assert.strictEqual(a.per, 3340); assert.strictEqual(a.ownerDiff, 20);
  var b = C.splitEven('10000', '3', 1000);
  assert.strictEqual(b.per, 4000); assert.strictEqual(b.ownerDiff, 2000);
  var c = C.splitEven('9000', '3', 1000);       // 나누어떨어지면 차액 0
  assert.strictEqual(c.per, 3000); assert.strictEqual(c.ownerDiff, 0);
});

t('0원 ÷ 4명: 모두 0원, 송금 0건, 오류 없음', function () {
  var r = C.splitEven('0', '4', 1);
  assert.ok(r.ok);
  assert.deepStrictEqual(r.shares, [0, 0, 0, 0]);
  assert.strictEqual(r.transfers.length, 0);
  assert.strictEqual(r.notice, 'zero');
  var u = C.splitEven('0', '4', 1000);
  assert.ok(u.ok); assert.strictEqual(u.per, 0); assert.strictEqual(u.transfers.length, 0);
});

t('50,000원 ÷ 1명: 본인 50,000원, 송금 0건', function () {
  var r = C.splitEven('50000', '1', 1);
  assert.ok(r.ok);
  assert.deepStrictEqual(r.shares, [50000]);
  assert.strictEqual(r.transfers.length, 0);
  assert.strictEqual(r.notice, 'solo');
  assert.strictEqual(r.ownerCost, 50000);
});

t('0명·음수·소수·빈칸·10억 원 초과: 계산 안 함, 칸별 안내 코드 1개', function () {
  function err(tot, cnt) { var r = C.splitEven(tot, cnt, 1); assert.strictEqual(r.ok, false); return r.errors; }
  assert.deepStrictEqual(err('10000', '0'), { count: 'zero' });
  assert.deepStrictEqual(err('-1000', '3'), { total: 'negative' });
  assert.deepStrictEqual(err('10000', '-2'), { count: 'negative' });
  assert.deepStrictEqual(err('1000.5', '3'), { total: 'decimal' });
  assert.deepStrictEqual(err('10000', '2.5'), { count: 'decimal' });
  assert.deepStrictEqual(err('', '3'), { total: 'empty' });
  assert.deepStrictEqual(err('10000', ''), { count: 'empty' });
  assert.deepStrictEqual(err('   ', '3'), { total: 'empty' });
  assert.deepStrictEqual(err('1000000001', '3'), { total: 'tooLarge' });
  assert.deepStrictEqual(err('99999999999999999999', '3'), { total: 'tooLarge' });
  assert.deepStrictEqual(err('abc', '3'), { total: 'invalid' });
  assert.deepStrictEqual(err('1e5', '3'), { total: 'invalid' });
  assert.deepStrictEqual(err('10000', '51'), { count: 'tooMany' });
  assert.deepStrictEqual(err(null, undefined), { total: 'empty', count: 'empty' });
});

t('10억 원은 계산하고, 쉼표·원 표기는 받아 준다', function () {
  var r = C.splitEven('1,000,000,000원', '7', 1);
  assert.ok(r.ok);
  assert.strictEqual(total(r.shares), 1000000000);
  assert.strictEqual(C.parseAmount('₩12,000').value, 12000);
});

t('나머지 규칙 전수: 0~2,000원 × 1~13명, 합=총액·차이≤1·앞사람부터 많음', function () {
  for (var tot = 0; tot <= 2000; tot += 7) {
    for (var k = 1; k <= 13; k++) {
      var r = C.splitEven(String(tot), String(k), 1);
      assert.strictEqual(total(r.shares), tot);
      for (var i = 1; i < k; i++) assert.ok(r.shares[i - 1] >= r.shares[i] && r.shares[i - 1] - r.shares[i] <= 1);
      for (var u = 1; u < C.UNITS.length; u++) {
        var x = C.splitEven(String(tot), String(k), C.UNITS[u]);
        assert.strictEqual(x.per % C.UNITS[u], 0);
        assert.ok(x.ownerDiff >= 0 && x.ownerDiff < C.UNITS[u] * k);
        assert.strictEqual(x.per * k - x.ownerDiff, tot);
      }
    }
  }
});

// ---- 여러 명이 나눠 낸 정산 ------------------------------------------------
var TRIP = {
  people: ['민수', '지연', 'A', 'B'],
  payments: [
    { payer: 0, amount: '120000', members: [0, 1, 2, 3] },   // 숙소
    { payer: 1, amount: '45000', members: [0, 1, 2] },       // 술: B는 안 마심
    { payer: 2, amount: '10001', members: [1, 2, 3] },       // 나누어떨어지지 않음
    { payer: 3, amount: '0', members: [0, 3] }               // 0원 건
  ]
};

t('여러 명: 차액 합 0원, 송금대로 보내면 모두 0원', function () {
  var r = C.settle(TRIP.people, TRIP.payments);
  assert.ok(r.ok, JSON.stringify(r.errors));
  assert.strictEqual(total(r.balance), 0);
  assert.strictEqual(total(r.paid), 175001);
  assert.strictEqual(total(r.owed), 175001);
  assert.ok(r.transfers.length <= r.names.length - 1);
  assert.deepStrictEqual(applyTransfers(r.balance, r.transfers), [0, 0, 0, 0]);
});

t('여러 명: 같은 입력이면 같은 결과', function () {
  var a = C.settle(TRIP.people, TRIP.payments);
  var b = C.settle(TRIP.people.slice(), JSON.parse(JSON.stringify(TRIP.payments)));
  assert.deepStrictEqual(a, b);
  // members 순서가 달라도 같은 결과
  var p2 = JSON.parse(JSON.stringify(TRIP.payments));
  p2[0].members = [3, 1, 2, 0];
  assert.deepStrictEqual(C.settle(TRIP.people, p2), a);
});

t('여러 명: 한 건의 나머지는 함께한 사람 중 앞사람부터 1원', function () {
  var r = C.settle(['A', 'B', 'C'], [{ payer: 0, amount: '100', members: [2, 1, 0] }]);
  assert.deepStrictEqual(r.owed, [34, 33, 33]);
  assert.deepStrictEqual(r.balance, [66, -33, -33]);
  assert.deepStrictEqual(r.transfers, [{ from: 1, to: 0, amount: 33 }, { from: 2, to: 0, amount: 33 }]);
});

t('여러 명: 0원뿐이면 송금 0건, 1명이면 송금 0건', function () {
  var z = C.settle(['A', 'B'], [{ payer: 0, amount: '0', members: [0, 1] }]);
  assert.ok(z.ok); assert.strictEqual(z.transfers.length, 0); assert.strictEqual(z.notice, 'zero');
  var s = C.settle(['혼자'], [{ payer: 0, amount: '50000', members: [0] }]);
  assert.ok(s.ok); assert.strictEqual(s.transfers.length, 0); assert.strictEqual(s.notice, 'solo');
});

t('여러 명: 빈 이름은 A, B…로 채우고 중복 이름·잘못된 입력은 계산 안 함', function () {
  var r = C.settle(['', '지연', ''], [{ payer: 1, amount: '3000', members: [0, 1, 2] }]);
  assert.deepStrictEqual(r.names, ['A', '지연', 'C']);
  function errs(people, pays) { var x = C.settle(people, pays); assert.strictEqual(x.ok, false); return x.errors.map(function (e) { return e.field + ':' + e.error; }); }
  assert.deepStrictEqual(errs(['A', 'a'], [{ payer: 0, amount: '1', members: [0] }]), ['name:duplicate']);
  assert.deepStrictEqual(errs(['A', 'B'], [{ payer: 0, amount: '-1', members: [0] }]), ['amount:negative']);
  assert.deepStrictEqual(errs(['A', 'B'], [{ payer: 0, amount: '1.5', members: [0] }]), ['amount:decimal']);
  assert.deepStrictEqual(errs(['A', 'B'], [{ payer: 0, amount: '', members: [0] }]), ['amount:empty']);
  assert.deepStrictEqual(errs(['A', 'B'], [{ payer: 0, amount: '1000000001', members: [0] }]), ['amount:tooLarge']);
  assert.deepStrictEqual(errs(['A', 'B'], [{ payer: 0, amount: '1000', members: [] }]), ['members:empty']);
  assert.deepStrictEqual(errs(['A', 'B'], [{ payer: 5, amount: '1000', members: [0] }]), ['payer:invalid']);
  assert.deepStrictEqual(errs([], [{ payer: 0, amount: '1', members: [0] }]), ['people:zero']);
  assert.deepStrictEqual(errs(['A'], []), ['payments:empty']);
  assert.deepStrictEqual(errs(['A', 'B'], [
    { payer: 0, amount: '600000000', members: [0, 1] },
    { payer: 1, amount: '600000000', members: [0, 1] }]), ['payments:tooLarge']);
  assert.deepStrictEqual(errs(['일이삼사오육칠팔구십일이삼'], [{ payer: 0, amount: '1', members: [0] }]), ['name:tooLong']);
});

t('여러 명 무작위 300회: 차액 합 0, 송금 후 0, 송금 ≤ n−1건, 재실행 동일', function () {
  var seed = 1216;
  function rnd(k) { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % k; }
  for (var it = 0; it < 300; it++) {
    var np = 1 + rnd(9), people = [];
    for (var i = 0; i < np; i++) people.push('P' + i);
    var pays = [], npay = 1 + rnd(8);
    for (var j = 0; j < npay; j++) {
      var mem = [];
      for (var m = 0; m < np; m++) if (rnd(3)) mem.push(m);
      if (!mem.length) mem.push(rnd(np));
      pays.push({ payer: rnd(np), amount: String(rnd(4) === 0 ? 0 : rnd(300000)), members: mem });
    }
    var r = C.settle(people, pays);
    assert.ok(r.ok);
    assert.strictEqual(total(r.balance), 0);
    assert.ok(r.transfers.length <= Math.max(0, np - 1));
    assert.ok(applyTransfers(r.balance, r.transfers).every(function (v) { return v === 0; }));
    assert.deepStrictEqual(C.settle(people, pays), r);
  }
});

// ---- 공유 링크 -------------------------------------------------------------
t('공유 링크 왕복: 같은 정산 결과', function () {
  var e = { m: 'e', t: '10000', n: '3', u: 100 };
  var d = C.decodeState('#' + C.encodeState(e));
  assert.deepStrictEqual(d, e);
  assert.deepStrictEqual(C.splitEven(d.t, d.n, d.u), C.splitEven('10000', '3', 100));

  var m = { m: 'm', p: TRIP.people, x: TRIP.payments.map(function (p) { return [p.payer, p.amount, p.members]; }) };
  var dm = C.decodeState(C.encodeState(m));
  var again = C.settle(dm.p, dm.x.map(function (r) { return { payer: r[0], amount: r[1], members: r[2] }; }));
  assert.deepStrictEqual(again, C.settle(TRIP.people, TRIP.payments));
});

t('깨진 공유 링크는 무시', function () {
  assert.strictEqual(C.decodeState(''), null);
  assert.strictEqual(C.decodeState('#s=abc'), null);
  assert.strictEqual(C.decodeState('#b=%7Bbad'), null);
  assert.strictEqual(C.decodeState('#b=' + encodeURIComponent('{"m":"m","p":["A"],"x":[1]}')), null);
  assert.strictEqual(C.decodeState('#b=' + encodeURIComponent('{"m":"zz"}')), null);
  assert.strictEqual(C.decodeState('#b=' + encodeURIComponent('{"m":"e","t":"1","n":"2","u":7}')).u, 1);
});

t('금액 표시', function () {
  assert.strictEqual(C.formatWon(12000, 'ko'), '12,000원');
  assert.strictEqual(C.formatWon(12000, 'en'), '₩12,000');
  assert.strictEqual(C.formatWon(0, 'ko'), '0원');
  assert.strictEqual(C.formatWon(1000000000, 'en'), '₩1,000,000,000');
  assert.strictEqual(C.formatWon(-200, 'ko'), '−200원');
});

console.log('\nPASS — ' + n + ' tests');
