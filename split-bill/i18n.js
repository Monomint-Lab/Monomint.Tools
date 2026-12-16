/* MonoMint · N빵 정산 계산기 — 화면 문구 사전 (v1.0.0)
   data-i18n(글자) · data-i18n-html · data-i18n-ph(placeholder) · data-i18n-aria(aria-label) */
(function (root) {
  'use strict';

  var DICT = {};

  DICT.ko = {
    title: 'N빵 정산 계산기 — 누가 누구에게 얼마 · MonoMint',
    skip: '본문으로',
    brandAria: 'MonoMint 허브로',
    brandSub: 'SPLIT · N빵 정산',
    navGuide: '가이드',
    langBtn: 'EN',
    langAria: 'Switch to English',
    h1: 'N빵 정산,<br><em>누가 누구에게 얼마</em>',
    lede: '총액과 인원만, 또는 결제 건별로 넣으면 송금 목록과 단톡방 정산 문구가 바로 나와요.',
    tabsAria: '정산 방식',
    tabEven: '간단 N빵',
    tabMulti: '여럿이 나눠 냄',

    evTotal: '총액 (원)',
    evTotalPh: '예: 87,000',
    evCount: '인원 (명)',
    evCountPh: '예: 4',
    evUnit: '1인 금액 단위',
    unit1: '1원',
    unit10: '10원↑',
    unit100: '100원↑',
    unit1000: '1,000원↑',
    evUnitHint: '1원: 남는 몇 원은 앞사람부터 1원씩 더 · ↑: 올림, 남는 돈은 총무 몫',

    muPeople: '함께한 사람 (별명만)',
    muPeopleHint: '실명·계좌번호·전화번호는 적지 마세요. "민수", "A" 같은 별명이면 충분해요.',
    muAddPerson: '+ 사람 추가',
    muPays: '결제 건',
    muPaysHint: '술 안 마신 사람·중간에 빠진 사람은 그 건에서 체크만 빼면 돼요.',
    muAddPay: '+ 결제 건 추가',
    muPersonPh: '{n}',
    muPersonAria: '{n}번째 사람 별명',
    muRemovePerson: '{name} 빼기',
    muPayTitle: '{n}번째 결제',
    muPayer: '낸 사람',
    muAmount: '금액 (원)',
    muAmountPh: '예: 120,000',
    muMembers: '함께한 사람',
    muRemovePay: '이 결제 건 삭제',

    resTitle: '정산 결과',
    resEmpty: '금액과 인원을 넣으면 바로 계산돼요.',
    resEmptyMulti: '결제 금액을 넣으면 바로 계산돼요.',
    resPer: '1인당',
    resPerRange: '{a} 또는 {b}',
    resTransfers: '송금 {n}건이면 끝',
    resTotalMulti: '총 {total} · {n}명',
    noteRemainder: '{total}을 {n}명이 나누면 {r}원이 남아서, 앞의 {r}명이 1원씩 더 내요.',
    noteExact: '{total}을 {n}명이 똑같이 나눠요.',
    noteOwnerMore: '{unit} 단위로 올려서 모두 {per}씩 내면 총무가 {diff} 더 받아요. (총무 실제 부담 {cost})',
    noteOwnerExact: '{unit} 단위로 나누어떨어져서 총무 차액은 0원이에요.',
    noticeZero: '낼 돈이 없어요.',
    noticeSolo: '혼자라 보낼 돈이 없어요.',
    noticeSettled: '이미 다 맞아서 보낼 돈이 없어요.',
    owner: '총무',
    nth: '{n}번',
    paid: '낸 돈',
    owed: '쓸 돈',
    get: '받을 돈',
    give: '보낼 돈',
    even0: '0원',

    copyMsg: '정산 문구 복사',
    copyLink: '링크 복사',
    copiedMsg: '정산 문구를 복사했어요. 단톡방에 붙여 넣으세요.',
    copiedLink: '링크를 복사했어요. 열면 같은 정산 결과가 나와요.',
    copyFail: '복사가 막혔어요. 잠시 뒤 다시 눌러 주세요.',
    msgHead: '[N빵 정산] 총 {total} · {n}명',
    msgNone: '보낼 돈이 없어요.',
    msgPerHead: '1인당 {per}',
    msgFoot: '(참고용 계산 · 송금 전 금액 확인)',
    disclaimer: '참고용 계산이며 실제 송금 전 금액을 확인하세요.',

    relTitle: '모임 돈 계산이 끝났다면',
    relGiftT: '경조사비·명절 용돈 가이드',
    relGiftD: '축의금·조의금·세뱃돈, 얼마가 적당한지 30초 확인',
    footLine: '<b>MonoMint</b> by Carpe.diem — 서버 없음 · 입력값 수집 없음',
    footNote: '입력한 이름·금액은 이 브라우저 안에서만 계산되고, 공유 링크의 # 뒤에만 담깁니다.',
    footPrivacy: '개인정보처리방침',
    footTerms: '이용약관',
    footLeak: '고정비 누수 진단기',

    'err.total.empty': '총액을 넣어 주세요.',
    'err.total.negative': '0원 이상으로 넣어 주세요.',
    'err.total.decimal': '원 단위 정수로 넣어 주세요. 소수는 안 돼요.',
    'err.total.invalid': '숫자만 넣어 주세요.',
    'err.total.tooLarge': '10억 원까지 계산할 수 있어요.',
    'err.count.empty': '인원을 넣어 주세요.',
    'err.count.zero': '1명 이상 넣어 주세요.',
    'err.count.negative': '1명 이상 넣어 주세요.',
    'err.count.decimal': '인원은 정수로 넣어 주세요.',
    'err.count.invalid': '숫자만 넣어 주세요.',
    'err.count.tooMany': '50명까지 계산할 수 있어요.',
    'err.name.duplicate': '이름이 겹쳐요. 다르게 적어 주세요.',
    'err.name.tooLong': '별명은 12자까지 적어 주세요.',
    'err.members.empty': '함께한 사람을 1명 이상 골라 주세요.',
    'err.payer.invalid': '낸 사람을 골라 주세요.',
    'err.payments.tooLarge': '모든 결제 합계는 10억 원까지 계산할 수 있어요.',
    'err.people.tooMany': '50명까지 넣을 수 있어요.',
    'err.payments.tooMany': '결제 건은 30개까지 넣을 수 있어요.'
  };

  var lang = 'ko';

  function t(key, vars) {
    var d = DICT[lang] || DICT.ko;
    var s = d[key];
    if (s == null) s = DICT.ko[key];
    if (s == null) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }

  function apply(scope) {
    scope = scope || document;
    var i, els;
    els = scope.querySelectorAll('[data-i18n]');
    for (i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-i18n'));
    els = scope.querySelectorAll('[data-i18n-html]');
    for (i = 0; i < els.length; i++) els[i].innerHTML = t(els[i].getAttribute('data-i18n-html'));
    els = scope.querySelectorAll('[data-i18n-ph]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('placeholder', t(els[i].getAttribute('data-i18n-ph')));
    els = scope.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < els.length; i++) els[i].setAttribute('aria-label', t(els[i].getAttribute('data-i18n-aria')));
  }

  root.SplitI18n = {
    DICT: DICT,
    t: t,
    apply: apply,
    getLang: function () { return lang; },
    setLang: function (l) { lang = DICT[l] ? l : 'ko'; return lang; }
  };
})(typeof self !== 'undefined' ? self : this);
