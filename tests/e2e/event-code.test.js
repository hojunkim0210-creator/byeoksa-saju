// 무료 코드 이벤트 화면 (업데이트 45, 2026-11-10 — 대표님 "카카오페이 나오면 바로 시작, 미리 준비만")
//   업데이트 55(2026-12-01)부터 켜져 있다(EVENT.enabled true). 끄면 결제창에 아무 칸도 없다. 켜면 '무료 이벤트 코드' 칸이 생기고,
//   맞는 코드면 결제 없이 천명 리포트가 열린다(서버 /api/code 는 여기서 가짜로 답한다 — 서버 자체는 tests/unit/code-server.test.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, openPage, fillAndSubmit } = require('./helpers');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

const toast = page => page.evaluate(() => document.getElementById('toastMsg').textContent);
const consoleErrors = page => page._console.filter(t => !/^Failed to load resource|^Fetch API cannot load file:\/\/\/api\//.test(t));

/** 가짜 서버: GOOD… 은 처음 OK·그다음 USED, DOWN… 은 통신 실패, 나머지는 WRONG */
async function fakeCodeServer(page) {
  await page.evaluate(() => {
    const real = window.fetch; const used = new Set(); window.__codeCalls = [];
    window.fetch = async (u, o) => {
      if (u !== '/api/code') return real(u, o);
      const code = JSON.parse(o.body).code.toUpperCase().replace(/[^0-9A-Z]/g, '');
      window.__codeCalls.push(code);
      if (code.startsWith('DOWN')) throw new TypeError('network');
      const status = code === 'GOODGOODGOOD' ? (used.has(code) ? 'USED' : (used.add(code), 'OK')) : 'WRONG';
      return new Response(JSON.stringify({ status }), { status: status === 'OK' ? 200 : status === 'USED' ? 409 : 404, headers: { 'Content-Type': 'application/json' } });
    };
  });
}
async function tryCode(page, code) {
  // 업데이트 61: 할인 코드 칸과 무료 이벤트 코드 칸이 하나로 — 넣은 코드의 꼴(12자리)을 보고 알아서 가른다
  await page.evaluate(() => { const f = document.querySelector('#paymentModal .promo-fold'); if (f) f.open = true; });
  await page.fill('#paymentModal .promo-input', code);
  await page.click('#paymentModal .promo-apply');
  await page.waitForTimeout(250);
  return toast(page);
}

// 업데이트 55 (2026-12-01): 이벤트를 켰다 — 기본으로 칸이 보이고, 스위치를 끄면 예전처럼 아무 칸도 없다
test('켜져 있다(기본): 결제창의 코드 칸은 하나(할인 코드·무료 이벤트 코드 겸용) — 스위치를 끄면 할인 코드 칸만 남는다', async () => {
  const { ctx, page } = await openPage(browser);
  assert.equal(await page.evaluate(() => EVENT.enabled), true);
  await fillAndSubmit(page);
  await page.evaluate(() => openPaymentModal()); await page.waitForTimeout(150);
  assert.equal(await page.$$eval('#paymentModal .promo-fold', e => e.length), 1, '코드 칸은 하나');
  assert.equal(await page.$$eval('#paymentModal .promo-input', e => e.length), 1);
  assert.equal(await page.$eval('#paymentModal .promo-fold summary', e => e.textContent), '할인 코드·무료 이벤트 코드가 있으면 여기를 누르세요', "'무료 이벤트 코드'라는 낱말은 남긴다(코드를 받은 손님이 받은 안내와 같은 말)");
  assert.equal(await page.$eval('#paymentModal .promo-fold', e => e.open), false, '칸은 접힌 채로 — 눌러야 펼쳐진다');
  // 코드 줄은 상품 표 바로 아래(환불 안내보다 위)
  assert.ok(await page.evaluate(() => { const box = document.querySelector('#paymentModal .modal-box'), k = [...box.children]; return k.indexOf(box.querySelector('#reportPromo')) === k.indexOf(box.querySelector('.product-info')) + 1 && k.indexOf(box.querySelector('#reportPromo')) < k.indexOf(box.querySelector('.payment-notice')); }), '코드 줄 자리');
  await ctx.close();
  const off = await openPage(browser);
  await off.page.evaluate(() => { EVENT.enabled = false; });
  await fillAndSubmit(off.page);
  await off.page.evaluate(() => openPaymentModal()); await off.page.waitForTimeout(150);
  assert.equal(await off.page.$$eval('#paymentModal .promo-fold', e => e.length), 1);
  assert.equal(await off.page.$eval('#paymentModal .promo-fold summary', e => e.textContent), '할인 코드가 있으면 여기를 누르세요');
  assert.equal(await off.page.$$eval('#paymentModal .event-note', e => e.length), 0);
  assert.ok(!/무료 이벤트 코드/.test(await off.page.evaluate(() => document.body.innerText)));
  await off.ctx.close();
});

test('켜면: 틀림·통신 실패는 하오체 안내, 맞는 코드면 결제 없이 리포트가 열리고 다시 와도 열려 있다 · 같은 코드 두 번째는 막힌다', async () => {
  const { ctx, page } = await openPage(browser);
  await page.evaluate(() => { EVENT.enabled = true; });
  await fakeCodeServer(page);
  await fillAndSubmit(page);
  await page.evaluate(() => openPaymentModal()); await page.waitForTimeout(150);
  const note = await page.textContent('#paymentModal .event-note');
  assert.match(note, /만 19세 이상만 쓸 수 있습니다/);
  assert.match(note, /할인 코드\(1,000원\)도 이 칸에 넣으면 됩니다/);
  // 빈 칸으로 누르면 안내만, 서버에 묻지 않는다
  assert.equal(await tryCode(page, ''), '받은 코드를 넣으시오.');
  assert.equal(await page.evaluate(() => window.__codeCalls.length), 0);
  // 12자리가 아닌 틀린 코드는 할인 코드로 보고 안내한다(서버에 묻지 않는다)
  assert.equal(await tryCode(page, 'nope'), '그런 코드는 냄새가 안 나오. 다시 확인하시오.');
  assert.equal(await page.evaluate(() => window.__codeCalls.length), 0, '할인 코드 꼴은 무료 코드 서버에 묻지 않는다');
  assert.equal(await tryCode(page, 'BADX-BADX-BADX'), '그런 무료 코드는 없소. 받은 코드를 다시 확인하시오.');
  // 띄어 쓰거나 다른 기호를 넣어 친 무료 코드도 무료 코드로 본다 — 서버가 글자·숫자만 남기고 보므로 화면도 같은 법으로 가른다
  //   (제미나이 2차 리뷰 2026-12-13: 하이픈만 허용하던 꼴 검사 때문에 'ABCD EFGH JKMN'이 할인 코드로 잘못 갔다)
  for (const typed of ['badx badx badx', ' BADX  BADX BADX ', 'badx_badx_badx', '코드: BADX-BADX-BADX']) {
    const before = await page.evaluate(() => window.__codeCalls.length);
    assert.equal(await tryCode(page, typed), '그런 무료 코드는 없소. 받은 코드를 다시 확인하시오.', `'${typed}'`);
    assert.equal(await page.evaluate(() => window.__codeCalls.length), before + 1, `'${typed}': 무료 코드 서버에 묻는다`);
  }
  assert.equal(await tryCode(page, 'DOWN-DOWN-DOWN'), '지금은 코드를 확인할 수 없소. 잠시 뒤 다시 해 보시오.');
  assert.equal(await page.evaluate(() => reportUnlocked), false, '틀린 코드로는 열리지 않는다');
  assert.equal(await tryCode(page, 'good good good'), '무료 코드가 맞소. 천명 리포트 6개 장의 봉인을 풀었소.');   // 띄어 쓴 코드로도 열린다
  const st = await page.evaluate(() => ({
    unlocked: reportUnlocked, overlay: getComputedStyle(document.getElementById('paywallOverlay')).display,
    rec: JSON.parse(localStorage.getItem('byeoksa.paid.report.' + sajuKey(currentSajuData))), log: window.__trackLog
  }));
  assert.equal(st.unlocked, true); assert.equal(st.overlay, 'none');
  assert.equal(st.rec.paymentId, 'event-code', "기록은 결제와 구분되는 'event-code' 표시");
  assert.ok(st.log.includes('codeopen'), "숫자 세기 '무료 코드로 엶'");
  assert.match(await page.textContent('#reviewAskId'), /무료 코드로 열었으니 후기의 결제 번호 칸에는 '무료 이벤트'라고/);
  // 결제 취소 확인(실결제 모드)이 이 기록을 지우지 않는다
  const relocked = await page.evaluate(async () => { PAYMENT.mode = 'portone'; PAYMENT.verifyUrl = '/api/payment/complete'; const n = await verifyStoredPayments(); PAYMENT.mode = 'test'; PAYMENT.verifyUrl = ''; return n; });
  assert.equal(relocked, 0);
  assert.ok(await page.evaluate(() => !!localStorage.getItem('byeoksa.paid.report.' + sajuKey(currentSajuData))));
  // 다른 생년월일에 같은 코드를 또 쓰면 막힌다 (서버가 USED)
  await fillAndSubmit(page, { y: '1985', m: '12', d: '25', gender: 'F' });
  await page.evaluate(() => openPaymentModal()); await page.waitForTimeout(150);
  assert.equal(await tryCode(page, 'GOOD-GOOD-GOOD'), '이미 쓰인 코드요. 코드는 한 번만 쓸 수 있소.');
  assert.equal(await page.evaluate(() => reportUnlocked), false);
  // 처음 생년월일로 다시 오면 그대로 열려 있다 (이 기기에 기억)
  await fillAndSubmit(page);
  assert.equal(await page.evaluate(() => reportUnlocked), true);
  assert.deepEqual(page._errors, []); assert.deepEqual(consoleErrors(page), []);
  await ctx.close();
});

test('코드 칸 하나로: 같은 칸에 할인 코드를 넣으면 1,000원 할인이 걸리고, 상품 결제창에 무료 코드를 넣으면 어디에 넣는지 알려 준다', async () => {
  const { ctx, page } = await openPage(browser);
  await fakeCodeServer(page);
  await fillAndSubmit(page);
  await page.evaluate(() => { PAYMENT.mode = 'portone'; renderPaymentMode(); openPaymentModal(); }); await page.waitForTimeout(150);
  assert.match(await tryCode(page, 'byeoksa'), /벽사신견 할인 코드 적용! 유료 풀이 1건 1,000원 할인/);
  assert.equal(await page.evaluate(() => window.__codeCalls.length), 0, '할인 코드는 무료 코드 서버에 묻지 않는다');
  assert.ok(await page.evaluate(() => !!activeCoupon()), '할인이 걸렸다');
  assert.match(await page.textContent('#payButton'), /^카드 · 간편결제로 3,900원 결제하기$/, '결제 버튼 값이 바로 바뀐다');
  assert.equal(await page.textContent('#buyBarPrice'), '3,900원', '창 뒤의 구매 바 값도 바로 바뀐다(업데이트 62 — 전에는 화면을 다시 그릴 때까지 4,900원이었다)');
  const active = await page.evaluate(() => { const el = document.querySelector('#paymentModal .product-info [data-coupon-line]'); return { hidden: el.hidden, text: el.textContent }; });
  assert.equal(active.hidden, false); assert.match(active.text, /할인 적용 중/, '값 옆에 할인 적용 표시');
  assert.equal(await page.evaluate(() => document.querySelector('#paymentModal [data-coupon-when="invite"]').hidden), true, '할인이 걸리면 공유 권유 줄은 숨는다');
  assert.equal(await page.evaluate(() => reportUnlocked), false, '할인 코드로는 열리지 않는다');
  // 상품(신년운세) 결제창의 할인 코드 칸에 무료 이벤트 코드를 넣은 경우
  await page.evaluate(() => { closePaymentModal(); openFeature('newyear'); }); await page.waitForTimeout(300);
  await page.click('#nyBuy'); await page.click('#productModal .promo-fold summary');
  await page.fill('#productModal .promo-input', 'abcd-efgh-jkmn'); await page.click('#productModal .promo-apply'); await page.waitForTimeout(150);
  assert.equal(await toast(page), '무료 이벤트 코드는 천명 리포트 결제창의 코드 칸에 넣으시오.');
  await page.evaluate(() => { document.getElementById('toastMsg').textContent = ''; });
  await page.fill('#productModal .promo-input', 'abcd efgh jkmn'); await page.click('#productModal .promo-apply'); await page.waitForTimeout(150);
  assert.equal(await toast(page), '무료 이벤트 코드는 천명 리포트 결제창의 코드 칸에 넣으시오.', '띄어 쓴 무료 코드도 알아본다');
  assert.equal(await page.$eval('#productModal .promo-input', e => getComputedStyle(e).textTransform), 'uppercase', '코드는 대문자로 보인다');
  assert.equal(await page.evaluate(() => window.__codeCalls.length), 0);
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("후기에 event 표시가 있으면 '실제 구매자' 대신 '무료 이벤트 참여'로 밝힌다", async () => {
  const { ctx, page } = await openPage(browser);
  await page.evaluate(() => window.BYEOKSA_SHOP.setReviews([{ text: '생각보다 길게 읽었소', who: '민지', event: true }, { text: '돈 이야기가 맞았소', who: '준석', verified: true }]));
  const t = await page.evaluate(() => document.getElementById('reviewsHomeList').innerText);
  assert.match(t, /민지 · 무료 이벤트 참여/);
  assert.match(t, /준석 · 실제 구매자/);
  await ctx.close();
});
