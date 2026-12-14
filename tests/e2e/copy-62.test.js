// 업데이트 62 (2026-12-14): 대표님 "그냥 바로 다 해줘" — 개선안 3묶음(글 네 곳)과, 업데이트 61을 실제 사이트에서 점검하다 찾은 작은 것 둘
//   3묶음: 1-2 대문 한 문장의 말끝 · 3-4 소제목 '팩폭' → '직언' · 3-5 결제 직전 글을 절반쯤으로 · 4-2 결제창 첫 버튼에 결제 수단
//   작은 것: '태어난 시간' 고르기 칸의 높이를 정해 둠 · 할인이 걸리면 구매 바 값도 바로 (결제창 쪽은 event-code.test)
//   계획: marketing/개선안_1211_계획.md
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, openPage, fillAndSubmit } = require('./helpers');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

const home = page => page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; goToStep(1); });
const toInput = page => page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; goToStep(2); document.getElementById('moreFields').open = false; window.scrollTo(0, 0); });
const flat = s => s.replace(/\s+/g, ' ').trim();

test("입력 화면: '태어난 시간' 고르기 칸의 높이가 정해져 있다 — 글꼴이 언제 오든 두 칸 단추와 같은 높이라 '무료 풀이 보기' 자리가 오르내리지 않는다", async () => {
  // 전에는 줄 높이가 normal이라, 글꼴이 늦게 오면 37px로 남고 제때 오면 42px가 됐다(높이 600 이하는 29 ↔ 34px). 같은 글꼴을 다 받아도 여는 때마다 달랐다.
  for (const [w, h, want] of [[375, 667, 37], [360, 640, 37], [320, 568, 29]]) {
    const { ctx, page } = await openPage(browser, { width: w, height: h });
    await toInput(page);
    const r = await page.evaluate(() => {
      const s = document.getElementById('hourSelect'), seg = document.querySelector('#viewInput .seg-btn'), btn = document.querySelector('#viewInput .btn-submit');
      const top = () => Math.round(btn.getBoundingClientRect().top + scrollY);
      const first = { h: s.getBoundingClientRect().height, seg: seg.getBoundingClientRect().height, line: getComputedStyle(s).lineHeight, btnTop: top() };
      // 글꼴이 도착해 줄이 높아진 때를 흉내 낸다: 줄 높이가 큰 글꼴 값으로 다시 재게 해도 칸 높이와 버튼 자리는 그대로여야 한다
      s.style.lineHeight = '1.7'; s.style.display = 'none'; void s.offsetHeight; s.style.display = '';
      const tall = { h: s.getBoundingClientRect().height, btnTop: top() };
      s.style.lineHeight = '';
      // 누르고 있을 때(밑줄이 굵어짐)도 높이가 같다
      s.focus(); const focused = s.getBoundingClientRect().height; s.blur();
      return { first, tall, focused, hidden: [...document.querySelectorAll('#viewInput select.seg-native')].map(x => Math.round(x.getBoundingClientRect().width * x.getBoundingClientRect().height)), over: document.documentElement.scrollWidth - innerWidth };
    });
    assert.equal(r.first.h, want, `${w}×${h}: 시간 칸 높이`); assert.equal(r.first.seg, want, '두 칸 단추와 같은 높이'); assert.equal(r.first.line, '19px');
    assert.equal(r.tall.h, want, '줄이 높아져도 칸 높이는 그대로'); assert.equal(r.tall.btnTop, r.first.btnTop, "'무료 풀이 보기' 자리도 그대로");
    assert.equal(r.focused, want, '누르고 있을 때도 같은 높이');
    assert.ok(r.hidden.every(a => a <= 2), '가려 둔 성별·양력 고르기 칸은 이 규칙에 걸리지 않는다(자리 없음): ' + r.hidden);
    assert.equal(r.over, 0); assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});

test('할인이 걸리거나 쓰이면 구매 바의 값도 바로 바뀐다 (전에는 화면을 다시 그릴 때까지 4,900원 그대로였다)', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await fillAndSubmit(page);
  assert.equal(await page.textContent('#buyBarPrice'), '4,900원');
  assert.equal(await page.evaluate(() => grantCoupon('share')), true);   // 공유 할인
  assert.equal(await page.textContent('#buyBarPrice'), '3,900원', '할인이 걸리자마자');
  assert.equal(await page.evaluate(() => document.getElementById('buyBar').hidden), false, '구매 바는 그대로 떠 있다');
  await page.evaluate(() => consumeCoupon());
  assert.equal(await page.textContent('#buyBarPrice'), '4,900원', '할인을 쓰고 나면 원래 값');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("대문 인용 상자의 한 문장: 벽사견 말투(하오체 + '그대')로 — '당신'·'~니다'가 남아 있지 않다", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await home(page);
  const t = flat(await page.evaluate(() => document.querySelector('.landing-teaser-sub').innerText));
  assert.match(t, /^밤의 대문 앞을 지키는 벽사견이 그대의 천명\(하늘이 준 길\)을 틔우고 \d{4}~\d{4}년 운의 흐름을 똑바로 꿰뚫어 보오\.$/);
  assert.doesNotMatch(t, /당신|니다/);
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("속마음 투시 소제목: 인터넷 준말 '팩폭' 대신 '직언' — 풀이·리포트 어디에도 '팩폭'이 없다", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  for (const who of [{}, { y: '1985', m: '11', d: '2', hour: '-1', gender: 'F', dream: '' }]) {
    await fillAndSubmit(page, who);
    assert.match(await page.textContent('#mindItem1 strong'), /속마음 투시 \(골수까지 도려내는 소름 돋는 직언\)$/);
    assert.equal(await page.evaluate(() => /팩폭/.test(document.getElementById('viewResult').textContent + document.getElementById('unlockedReportContainer').textContent)), false);
  }
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('결제 직전 글: 절반쯤으로 줄이고 겁주는 단정을 뺐다 — 남긴 줄은 원래 문장 그대로, 세 제목도 그대로', async () => {
  const count = s => (s.match(/[가-힣0-9A-Za-z]/g) || []).length;
  for (const w of [375, 320]) {
    const { ctx, page } = await openPage(browser, { width: w, height: 667 });
    await fillAndSubmit(page);
    const r = await page.evaluate(() => ({ hook: document.querySelector('.paywall-hook-title').innerText, emp: document.querySelector('.paywall-empathy-box').innerText, list: document.querySelector('.paywall-reasons-list').innerText,
      titles: [...document.querySelectorAll('.paywall-reasons-list .reason-item strong')].map(e => e.textContent), notes: [...document.querySelectorAll('.paywall-reasons-list .reason-item p')].map(e => e.textContent),
      strong: [...document.querySelectorAll('.paywall-empathy-box strong')].map(e => e.textContent), toc: !document.getElementById('tocBox').hidden, over: document.documentElement.scrollWidth - innerWidth }));
    const emp = flat(r.emp), list = flat(r.list);
    assert.equal(flat(r.hook), '"그대, 지금 인생을 어떻게 살아야 할지 도무지 갈피를 못 잡겠소?"', '첫 물음은 그대로');
    assert.equal(emp, '남들보다 노력을 덜 해서 제자리걸음인 게 아니오. [그대 명줄에 낀 살(煞)]과 [10년 운이 터질 때(時)]를 모르기 때문이오. 여기까지 온 건 결코 우연이 아니오. 이 문턱을 그냥 넘어가면, 같은 쳇바퀴를 또 돌기 쉽소.');
    assert.deepEqual(r.strong, ['[그대 명줄에 낀 살(煞)]', '[10년 운이 터질 때(時)]', '여기까지 온 건 결코 우연이 아니오.']);
    assert.deepEqual(r.titles.map(flat), ['커피 한 잔 값(4,900원)으로 펼쳐 보는 3년 치 액운 지도', '뜬구름 잡는 말 없이, 바로 써먹는 실전 전략', '벽사견이 그대 사주만 맡아 쓴 맞춤형 인생 기밀 지침서']);
    assert.deepEqual(r.notes.map(flat), ['2026~2028년 달마다 가장 좋은 때와 멀리할 사람을 밝히오.', 'PDF로 저장해 간직할 수 있소.']);
    // 겁주는 단정·센 말은 없다(확정적 예측 금지 규칙과도 맞춤)
    assert.doesNotMatch(emp + ' ' + list, /허비|배신의 늪|파멸|피 같은|낱낱이|숨이 턱/);
    // 분량: 원래 352자(한글·숫자·영문만 셈) → 60% 안
    assert.ok(count(emp) + count(list) <= 211, `결제 직전 글 ${count(emp) + count(list)}자`);
    assert.ok(r.toc, '바로 아래 여섯 장 목차가 내용을 보여 준다'); assert.equal(r.over, 0, `${w}px 가로 넘침`);
    assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});

test("결제창 첫 버튼: 결제 수단을 적는다('카드 · 간편결제로 ○원 결제하기') — 누르면 하는 일·동의 칸은 그대로, 좁은 폰에서도 한 줄", async () => {
  for (const [w, h] of [[375, 667], [360, 640], [320, 568]]) {
    const { ctx, page } = await openPage(browser, { width: w, height: h });
    await fillAndSubmit(page);
    await page.evaluate(() => { PAYMENT.mode = 'portone'; renderPaymentMode(); openPaymentModal(); }); await page.waitForTimeout(150);
    const one = id => page.evaluate(id => { const e = document.getElementById(id); if (!e) return null; const cs = getComputedStyle(e), b = e.getBoundingClientRect();
      const inner = b.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth);
      return { text: e.textContent.trim(), lines: Math.round(inner / parseFloat(cs.lineHeight)), onclick: e.getAttribute('onclick'), cls: e.className, shown: b.height > 0 }; }, id);
    const pay = await one('payButton'), kakao = await one('payKakaoButton');
    // 자동 테스트는 웹 글꼴을 막고 돌아 글자가 실제보다 22%쯤 넓다(대체 글꼴). 그래도 360 폭 이상은 한 줄이어야 한다.
    // 320 폭은 대체 글꼴로는 두 줄까지 본다 — 실제 글꼴로는 한 줄(여유 20px, 올리기 전 실제 글꼴로 잼).
    const maxLines = w >= 360 ? 1 : 2;
    assert.equal(pay.text, '카드 · 간편결제로 4,900원 결제하기'); assert.ok(pay.lines <= maxLines, `${w}px: 첫 버튼 ${pay.lines}줄`);
    assert.equal(pay.onclick, 'startPayment()', '누르면 하는 일은 그대로'); assert.equal(pay.cls, 'btn-submit');
    assert.equal(kakao.text, '카카오페이로 4,900원 결제하기'); assert.equal(kakao.lines, 1); assert.equal(kakao.onclick, "startPayment('kakaopay')");
    // 동의 없이 누르면 예전처럼 막히고 동의 칸에 표시
    //   (자동 테스트 표시가 있으면 동의 검사를 건너뛰므로, 손님과 같게 표시를 잠깐 끈다 — 결제창은 가짜로 바꿔 둔다)
    await page.evaluate(() => { window.__calls = 0; window.PortOne = { requestPayment: async o => { window.__calls++; return { paymentId: o.paymentId }; } }; window.__BYEOKSA_TEST__ = false; });
    await page.click('#payButton'); await page.waitForTimeout(200);
    const started = await page.evaluate(() => { const r = { n: window.__calls, miss: document.querySelector('#paymentModal .pay-agree').classList.contains('is-missing'), agree: document.getElementById('payAgree').checked }; window.__BYEOKSA_TEST__ = true; return r; });
    assert.deepEqual(started, { n: 0, miss: true, agree: false }, '동의 없이는 결제창이 열리지 않는다');
    // 버튼 묶음 높이가 늘지 않았다(두 줄이 되면 창 안의 글을 더 가린다): 동의 칸 + 버튼 둘
    const act = await page.evaluate(() => Math.round(document.querySelector('#paymentModal .pay-actions').getBoundingClientRect().height));
    if (w >= 360) assert.ok(act <= 190, `${w}px: 붙어 있는 버튼 묶음 높이 ${act}`);
    // 두 버튼은 한 쌍: 같은 글씨 크기·자간
    const pair = await page.evaluate(() => ['payButton', 'payKakaoButton'].map(id => { const cs = getComputedStyle(document.getElementById(id)); return cs.fontSize + ' ' + cs.letterSpacing + ' ' + cs.paddingLeft; }));
    assert.equal(pair[0], pair[1], '카드 버튼과 카카오페이 버튼의 글씨 크기·자간·옆 여백이 같다');
    // 상품 결제창도 같은 글 — 값이 가장 긴 묶음(10,900원)으로
    await page.evaluate(() => { closePaymentModal(); openBundleForReport(); }); await page.waitForTimeout(250);
    const pp = await one('productPayBtn'), pk = await one('productKakaoBtn');
    assert.equal(pp.text, '카드 · 간편결제로 10,900원 결제하기'); assert.ok(pp.lines <= maxLines, `${w}px: 묶음 결제창 첫 버튼 ${pp.lines}줄`);
    assert.equal(pk.text, '카카오페이로 10,900원 결제하기'); assert.equal(pk.lines, 1);
    assert.equal(await page.evaluate(() => { const box = document.querySelector('#productModal .modal-box'); return box.scrollWidth - box.clientWidth; }), 0);
    assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});
