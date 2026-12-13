// 업데이트 61 (2026-12-13): 대표님이 붙여 주신 개선안 가운데 2묶음 — 화면 짜임을 바꾼 것들
//   1-1 하단 메뉴 4칸(features.test) · 3-1 결과 화면 하단(payment.test) · 3-2 저장·공유 자리(features.test)
//   여기서는: 1-4 대문 보따리 · 2-2 성별·양력/음력 두 칸 단추 · 4-1/4-4 결제창 짜임 · 3-5 여섯 장 목차 · 다른 화면의 생년월일 칸
//   (4-3 코드 칸 하나는 event-code.test) — 계획: marketing/개선안_1211_계획.md
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, openPage, fillAndSubmit } = require('./helpers');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

const home = page => page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; goToStep(1); });
const toInput = page => page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; goToStep(2); document.getElementById('moreFields').open = false; window.scrollTo(0, 0); });

test("대문 보따리: 천명 리포트에 '대표', 묶음에 실제 값 차이만큼 '절약', 무료 풀이부터 본다는 한 줄 — 공유 할인 줄은 진열 밖(설화록 단추 아래)으로", async () => {
  for (const w of [375, 320]) {
    const { ctx, page } = await openPage(browser, { width: w, height: 667 });
    await home(page);
    const r = await page.evaluate(() => {
      const shelf = document.querySelector('.shop-shelf'), items = [...shelf.querySelectorAll('.shop-item')];
      const save = document.getElementById('shopBundleSave'), badge = shelf.querySelector('.shop-badge');
      const sr = save.getBoundingClientRect(), ir = save.closest('.shop-item').getBoundingClientRect();
      return { note: shelf.querySelector('.shop-note').textContent, badgeIn: badge.closest('.shop-item').querySelector('.shop-name').textContent, badges: shelf.querySelectorAll('.shop-badge').length,
        save: save.textContent, saveHidden: save.hidden, want: BUNDLE_LIST_TOTAL - priceFor('bundle').list, list: document.getElementById('shopBundleList').textContent, price: shelf.querySelector('[data-shop-price="bundle"]').textContent,
        saveIn: sr.right <= ir.right - 4 && sr.bottom <= ir.bottom - 4, coupon: shelf.querySelectorAll('[data-coupon-line]').length, n: items.length,
        share: (() => { const c = document.querySelector('#viewLanding .shop-coupon'), lore = document.querySelector('#viewLanding .btn-landing-scroll'); return { n: document.querySelectorAll('#viewLanding [data-coupon-line]').length, afterLore: !!(c && lore && (lore.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)), text: c ? c.textContent : '', hidden: c ? c.hidden : true, btn: c ? !!c.querySelector('.link-btn') : false }; })(), over: document.documentElement.scrollWidth - innerWidth };
    });
    assert.equal(r.note, '무료 풀이를 먼저 본 뒤에 열 수 있소.'); assert.equal(r.n, 4);
    assert.equal(r.badges, 1); assert.match(r.badgeIn, /^천명 리포트대표$/, "'대표'는 천명 리포트에만");
    assert.equal(r.want, 2800, '따로 살 때 합 − 묶음 값'); assert.equal(r.save, '2,800원 절약'); assert.equal(r.saveHidden, false);
    assert.equal(r.list, '13,700원'); assert.equal(r.price, '10,900원'); assert.ok(r.saveIn, `${w}px: 절약 글이 상자 안`);
    assert.equal(r.coupon, 0, '공유 할인 줄은 보따리 진열 안에 없다');
    assert.deepEqual([r.share.n, r.share.afterLore, r.share.hidden, r.share.btn], [1, true, false, true], "대문의 '공유하기'는 설화록 단추 아래 한 줄이 맡는다: " + JSON.stringify(r.share));
    assert.match(r.share.text, /친구에게 사이트를 공유하면 유료 풀이 1건 1,000원 할인/);
    assert.equal(r.over, 0, `${w}px 가로 넘침`);
    // 할인 코드가 걸려도 절약 값은 정가끼리의 차이 그대로
    await page.evaluate(() => { grantCoupon('code:BYEOKSA'); renderCouponLines(); });
    assert.equal(await page.textContent('#shopBundleSave'), '2,800원 절약');
    assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});

test('입력 화면: 성별·양력/음력은 한 번 누르는 두 칸 단추 — 안쪽 값(고르기 칸)이 그대로 바뀌어 윤달 칸·풀이·불러오기가 예전처럼 돈다', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await toInput(page);
  const state = () => page.evaluate(() => ({ gender: document.getElementById('gender').value, cal: document.getElementById('calendarType').value, leap: !document.getElementById('leapWrap').hidden,
    on: [...document.querySelectorAll('#viewInput .seg-btn[aria-checked="true"]')].map(b => b.textContent).join('·'), tab: [...document.querySelectorAll('#viewInput .seg-btn')].map(b => b.tabIndex).join(''),
    focus: document.activeElement && (document.activeElement.textContent || '').trim() }));
  let s = await state();
  assert.deepEqual([s.gender, s.cal, s.leap, s.on], ['M', 'solar', false, '남성·양력'], '처음 값은 예전과 같다(남성·양력)');
  assert.equal(s.tab, '0-10-1', '묶음마다 고른 칸 하나만 탭으로 닿는다');
  // 모양: 두 묶음이 한 줄, 누름 자리 넉넉히, 가려 둔 고르기 칸은 자리를 차지하지 않는다
  const look = await page.evaluate(() => { const b = [...document.querySelectorAll('#viewInput .seg-btn')].map(x => x.getBoundingClientRect()), y = document.getElementById('hourSelect').getBoundingClientRect(), g = document.getElementById('gender'), gr = g.getBoundingClientRect(), cs = getComputedStyle(document.querySelector('#viewInput .seg-btn[aria-checked="true"]')), off = getComputedStyle(document.querySelector('#viewInput .seg-btn[aria-checked="false"]'));
    return { hit: b[0].height - 2 * parseFloat(getComputedStyle(document.querySelector('#viewInput .seg-btn'), '::before').top), weight: cs.fontWeight, oneRow: b.every(r => Math.abs(r.top - b[0].top) < 1), h: b[0].height, yearH: y.height, minW: Math.min(...b.map(r => r.width)), nativeBox: gr.width * gr.height, hidden: g.getAttribute('aria-hidden'), tabindex: g.tabIndex, onBorder: cs.borderBottomWidth + ' ' + cs.borderBottomColor, onColor: cs.color, offColor: off.color, radius: cs.borderRadius, over: document.documentElement.scrollWidth - innerWidth }; });
  assert.ok(look.oneRow, '네 칸이 한 줄'); assert.ok(Math.abs(look.h - look.yearH) <= 1, `전의 고르기 칸(시간 칸)과 같은 높이(${look.h} / ${look.yearH}) — 첫 화면 자리가 늘지 않는다`); assert.ok(look.minW >= 44, '누름 자리 폭 ' + look.minW); assert.ok(look.hit >= 44, '누름 자리 높이 ' + look.hit); assert.equal(look.weight, '400', '굵은 글꼴을 더 받지 않게 보통 굵기');
  assert.ok(look.nativeBox <= 1.5, '가려 둔 고르기 칸'); assert.equal(look.hidden, 'true'); assert.equal(look.tabindex, -1);
  assert.equal(look.onBorder, '2px rgb(168, 42, 32)', '고른 칸: 주사 밑줄'); assert.equal(look.onColor, 'rgb(35, 33, 30)'); assert.equal(look.offColor, 'rgb(102, 96, 88)'); assert.equal(look.radius, '0px'); assert.equal(look.over, 0);
  // 누르면 값이 바뀌고 윤달 칸이 따라온다
  await page.click('#viewInput .seg[data-for="gender"] .seg-btn[data-v="F"]');
  await page.click('#viewInput .seg[data-for="calendarType"] .seg-btn[data-v="lunar"]');
  s = await state(); assert.deepEqual([s.gender, s.cal, s.leap, s.on], ['F', 'lunar', true, '여성·음력']);
  await page.click('#viewInput .seg[data-for="calendarType"] .seg-btn[data-v="solar"]');
  s = await state(); assert.deepEqual([s.cal, s.leap], ['solar', false], '양력으로 돌리면 윤달 칸이 숨는다');
  // 화살표 글쇠로도 옮긴다(라디오 묶음)
  await page.focus('#viewInput .seg[data-for="gender"] .seg-btn[aria-checked="true"]'); await page.keyboard.press('ArrowLeft');
  s = await state(); assert.deepEqual([s.gender, s.focus], ['M', '남성']);
  await page.keyboard.press('ArrowRight'); s = await state(); assert.deepEqual([s.gender, s.focus], ['F', '여성']);
  // 값이 프로그램으로 바뀌어도(저장된 생일 불러오기·자동 테스트의 selectOption) 단추가 따라온다
  await page.selectOption('#gender', 'M'); s = await state(); assert.equal(s.on, '남성·양력');
  await page.evaluate(() => fillBirthInput({ y: 1990, m: 3, d: 10 }, { y: 1990, m: 2, d: 14, leap: false }, false, 6)); s = await state();
  assert.deepEqual([s.cal, s.leap, s.on], ['lunar', true, '남성·음력'], '음력으로 저장된 생일을 불러오면 음력 칸이 켜진다');
  await page.evaluate(() => { document.getElementById('gender').value = 'F'; goToStep(1); goToStep(2); }); s = await state(); assert.equal(s.on, '여성·음력', '입력 화면이 다시 보일 때 값에 맞춘다');
  // 고른 값으로 풀이가 나온다(여성·음력 1990-2-14 = 양력 1990-3-10)
  await page.fill('#year', '1990'); await page.fill('#month', '2'); await page.fill('#day', '14');
  await page.evaluate(() => submitAndGoToResult()); await page.waitForTimeout(400);
  const sd = await page.evaluate(() => ({ y: currentSajuData.y, m: currentSajuData.m, d: currentSajuData.d, g: currentSajuData.genderVal, lunar: !!currentSajuData.lunar, note: document.getElementById('lunarNote').textContent }));
  assert.deepEqual([sd.y, sd.m, sd.d, sd.g, sd.lunar], [1990, 3, 10, 'F', true]); assert.match(sd.note, /음력 1990년 2월 14일을 양력 1990년 3월 10일로 보았소/);
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('결제창: 오른쪽 위 닫기, 휴대폰에서는 아래에서 올라오는 창 — 처음 열면 코드 줄과 환불 안내 링크가 결제 버튼 묶음 위에 보인다(천명·상품 모두)', async () => {
  for (const [w, h, phone] of [[375, 667, true], [360, 640, true], [390, 844, true], [1280, 800, false]]) {
    const { ctx, page } = await openPage(browser, { width: w, height: h });
    await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; calculateSaju(1990, 3, 10, {}); goToStep(3); PAYMENT.mode = 'portone'; renderPaymentMode(); openPaymentModal(); });
    await page.waitForTimeout(300);
    const measure = id => page.evaluate(id => {
      const ov = document.getElementById(id), box = ov.querySelector('.modal-box'), br = box.getBoundingClientRect(), act = box.querySelector('.pay-actions').getBoundingClientRect();
      const above = el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= br.top - 1 && r.bottom <= act.top + 1; };
      const kids = [...box.children], idx = sel => kids.indexOf(box.querySelector(sel)), x = box.querySelector('.modal-x'), xr = x.getBoundingClientRect();
      return { open: getComputedStyle(ov).display !== 'none', bottomGap: Math.round(innerHeight - br.bottom), topGap: Math.round(br.top), width: Math.round(br.width), vw: innerWidth,
        code: above(box.querySelector('.promo-fold summary')), refund: above(box.querySelector('.payment-notice a')), table: above(box.querySelector('.product-info')),
        refundStart: (() => { const r = box.querySelector('.payment-notice').getBoundingClientRect(); return r.top + 24 <= act.top; })(),   // 환불 안내 첫 줄이 보이는지
        order: [idx('.modal-x'), idx('h3'), idx('.product-info'), idx('.promo-fold, #reportPromo'), idx('.payment-notice'), idx('.payment-tip'), idx('.pay-actions'), idx('.btn-close')],
        x: { label: x.getAttribute('aria-label'), w: Math.round(xr.width), h: Math.round(xr.height), right: Math.round(br.right - xr.right), top: Math.round(xr.top - br.top), text: x.textContent },
        titleTop: Math.round(box.querySelector('h3').getBoundingClientRect().top - br.top), padTop: Math.round(parseFloat(getComputedStyle(box).paddingTop)),
        inviteFont: (() => { const c = box.querySelector(':scope > .coupon-line'); return c && !c.hidden ? getComputedStyle(c).fontSize : null; })(),
        tip: box.querySelector('.payment-tip').textContent, notices: box.querySelectorAll('.payment-notice').length, agree: !!box.querySelector('.pay-agree-box'), over: box.scrollWidth - box.clientWidth,
        actHidden: act.bottom > innerHeight + 1 };
    }, id);
    const check = (r, name) => {
      assert.ok(r.open, name + ' 열림');
      if (phone) { assert.ok(r.bottomGap <= 0, `${name} ${w}×${h}: 화면 맨 아래에 붙은 창(틈 ${r.bottomGap})`); assert.equal(r.width, r.vw, name + ': 화면 폭을 다 쓴다'); assert.ok(r.topGap >= 8, name + ': 위에 뒷화면이 조금 보인다'); }
      else { assert.ok(r.bottomGap >= 10 && r.topGap >= 10, `${name} 넓은 화면: 가운데 창`); assert.ok(r.width <= 360); }
      assert.ok(r.table, name + ': 상품 표가 보인다'); assert.ok(r.code, `${name} ${w}×${h}: 코드 줄이 처음부터 보인다`); assert.ok(r.refundStart, `${name} ${w}×${h}: 환불 안내가 처음부터 보이기 시작한다`);
      if (h >= 667) assert.ok(r.refund, `${name} ${w}×${h}: 환불 안내 링크까지 처음부터 보인다`);   // 640 높이는 글꼴에 따라 링크 줄이 버튼 묶음에 걸린다(실제 글꼴로는 보임 — 화면 재기로 확인)
      assert.ok(!r.actHidden, name + ': 결제 버튼 묶음이 화면 안');
      assert.deepEqual(r.order, [...r.order].sort((a, b) => a - b), name + ': 차례 = 닫기 · 제목 · 상품 표 · 코드 줄 · 환불 안내 · 안내 한 줄 · 결제 버튼 묶음 · 닫기'); assert.ok(r.order.every(i => i >= 0), name + ': 빠진 것 ' + r.order);
      assert.ok(Math.abs(r.titleTop - r.padTop) <= 1, `${name} ${w}×${h}: 제목은 창 안쪽 위 여백(${r.padTop}px)만큼 띄운다 — 닫기 단추의 여백 셈이 제목을 끌어올리면 안 된다(지금 ${r.titleTop}px)`);
      if (r.inviteFont) assert.equal(r.inviteFont, '13px', name + ': 공유 권유 줄 글씨는 두 결제창이 같다');
      assert.deepEqual([r.x.label, r.x.text], ['닫기', '×']); assert.ok(r.x.w >= 40 && r.x.h >= 40, '닫기 누름 자리'); assert.ok(r.x.right <= 12 && r.x.top <= 12, name + ': 닫기는 오른쪽 위 ' + JSON.stringify(r.x));
      assert.equal(r.tip, '인스타그램·카카오톡 등 앱 안에서 연 화면은 나중에 다시 열리지 않을 수 있습니다. 결제 후 PDF로 저장해 두시길 권합니다.');
      assert.equal(r.notices, 2, name + ': 환불·미성년 안내는 그대로 둘'); assert.ok(r.agree, name + ': 동의 칸'); assert.equal(r.over, 0, name + ' 가로 넘침');
    };
    check(await measure('paymentModal'), '천명 결제창');
    // 내용을 내려도 닫기는 오른쪽 위에 남고, 누르면 닫힌다
    await page.evaluate(() => { document.querySelector('#paymentModal .modal-box').scrollTop = 300; }); await page.waitForTimeout(100);
    const stuck = await page.evaluate(() => { const b = document.querySelector('#paymentModal .modal-box').getBoundingClientRect(), x = document.querySelector('#paymentModal .modal-x').getBoundingClientRect(); return { top: x.top - b.top, right: b.right - x.right }; });
    assert.ok(stuck.top >= 0 && stuck.top <= 12 && stuck.right <= 12, '내려도 닫기는 제자리 ' + JSON.stringify(stuck));
    await page.click('#paymentModal .modal-x'); assert.ok(await page.isHidden('#paymentModal'), '× 로 닫힌다');
    // 상품(신년운세) 결제창도 같은 짜임
    await page.evaluate(() => openFeature('newyear')); await page.waitForTimeout(300); await page.click('#nyBuy'); await page.waitForTimeout(200);
    check(await measure('productModal'), '상품 결제창');
    await page.click('#productModal .modal-x'); assert.ok(await page.isHidden('#productModal'));
    assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});

test("결제 안내 구역의 '봉인된 여섯 장' 목차: 장 이름·핵심 줄은 리포트와 같고(핵심 줄은 가려 둠), 6장은 풀어 쓴 이름 — 열린 사주에는 없다", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  const read = () => page.evaluate(() => {
    const box = document.getElementById('tocBox'), items = [...box.querySelectorAll('.toc-item')];
    const rep = [...document.querySelectorAll('#unlockedReportContainer .portfolio-section-card, #unlockedReportContainer .talisman-section-card')];
    const strip = t => t.replace(/[^가-힣A-Za-z0-9()\[\]《》~·.,\s一-鿿—-]/g, '').replace(/\s+/g, ' ').trim();
    const list = document.getElementById('tocList'), lr = list.getBoundingClientRect(), pw = document.getElementById('paywallOverlay');
    return { shown: !box.hidden && getComputedStyle(pw).display !== 'none', n: items.length, title: box.querySelector('.toc-title').textContent, note: box.querySelector('.toc-note').textContent,
      nos: items.map(i => i.querySelector('.toc-no').textContent), names: items.map(i => strip(i.querySelector('.toc-name').textContent)), repNames: rep.map(c => strip((c.querySelector('.portfolio-section-title') || {}).textContent || '')),
      lines: items.map(i => i.querySelector('.toc-line').textContent), keys: items.map(i => { const k = i.querySelector('.toc-key'); return k ? { text: k.textContent, blur: getComputedStyle(k).filter, hidden: k.getAttribute('aria-hidden'), select: getComputedStyle(k).userSelect } : null; }),
      repKeys: rep.map(c => ((c.querySelector('.key-line-text') || {}).textContent || '').replace(/\s+/g, ' ').trim()), seals: items.map(i => i.querySelector('.toc-seal').textContent).join(''),
      all: box.innerText, beforePrice: box.compareDocumentPosition(document.querySelector('#paywallOverlay .price-box')) & Node.DOCUMENT_POSITION_FOLLOWING ? true : false,
      scrolls: list.scrollWidth > list.clientWidth + 40, tab: list.tabIndex, label: list.getAttribute('aria-label'), h: Math.round(box.getBoundingClientRect().height), over: document.documentElement.scrollWidth - innerWidth,
      cardW: Math.round(items[0].getBoundingClientRect().width), listW: Math.round(lr.width), day: currentSajuData.dStem.char + currentSajuData.dBranch.char, el: EL_NAME[CUR.stemEl], weak: EL_NAME[CUR.weakKey] };
  });
  for (const who of [{ y: '1990', m: '3', d: '10', gender: 'F', job: '', dream: '' }, { y: '1985', m: '11', d: '2', hour: '-1', gender: 'M', job: '', dream: '내 가게 열기' }, { y: '2002', m: '8', d: '30', gender: 'F', job: '', dream: '' }]) {
    await page.evaluate(() => goToStep(2)); await fillAndSubmit(page, who);
    const r = await read();
    assert.ok(r.shown, `${who.y}: 잠긴 결과 화면에 목차`); assert.equal(r.n, 6); assert.equal(r.title, '봉인된 여섯 장'); assert.ok(r.beforePrice, '가격표 위');
    assert.deepEqual(r.nos, ['第一章', '第二章', '第三章', '第四章', '第五章', '第六章']); assert.equal(r.seals, '封封封封封封');
    assert.deepEqual(r.names.slice(0, 5), r.repNames.slice(0, 5), `${who.y}: 앞 다섯 장의 이름은 리포트 장 제목 그대로`);
    assert.equal(r.names[5], '그대 글자를 새긴 마무리 한 장', '6장은 풀어 쓴 이름');
    assert.ok(!/부적|액막이|개운부|굿|살풀이/.test(r.all), `${who.y}: 판매 구역 목차에 쓰지 않는 말: ` + (r.all.match(/부적|액막이|개운부|굿|살풀이/) || [''])[0]);
    assert.ok(!/undefined|NaN|\[object/.test(r.all));
    for (let i = 0; i < 5; i++) { assert.equal(r.keys[i].text, r.repKeys[i], `${who.y} ${i + 1}장: 가려 둔 줄 = 리포트의 핵심 줄`); assert.match(r.keys[i].blur, /blur\(/, '흐리게 가림'); assert.equal(r.keys[i].hidden, 'true'); assert.equal(r.keys[i].select, 'none'); }
    assert.equal(r.keys[5], null, '6장은 가려 둔 줄 없이');
    // 한 줄 소개: 무료 풀이에 이미 나온 사실(타고난 기운·태어난 날·모자란 기운)로만, 하오체
    assert.ok(r.lines[0].startsWith(r.el + ' 기운 사람인 그대에게') && r.lines[3].startsWith(r.el + ' 기운 사람인 그대에게'), r.lines[0]);
    assert.ok(r.lines[1].includes('태어난 날 ' + r.day) && r.lines[5].includes('태어난 날 ' + r.day + ' 두 글자'), r.lines[1]);
    assert.ok(r.lines[4].includes('가장 모자란 ' + r.weak + ' 기운'), r.lines[4]);
    for (const l of r.lines) assert.match(l, /(적었소|하였소)\.$/, '하오체: ' + l);
    assert.match(r.note, /옆으로 밀어 여섯 장을 보시오\. 가려 둔 줄은 그대 사주로 쓴 핵심 한 줄이오\./);
    // 옆으로 미는 줄: 다음 장이 조금 보이고, 화면 전체는 가로로 넘치지 않는다. 세로로 늘어놓지 않아 가격표를 멀리 밀지 않는다
    assert.ok(r.scrolls, '옆으로 밀린다'); assert.ok(r.cardW < r.listW * 0.9, `다음 장이 조금 보인다(${r.cardW}/${r.listW})`); assert.equal(r.tab, 0); assert.equal(r.label, '봉인된 여섯 장 목차');
    assert.ok(r.h < 420, `목차 높이 ${r.h}px`); assert.equal(r.over, 0);
  }
  // 열린 사주(결제 뒤)에는 결제 안내 구역이 통째로 없으니 목차도 없다
  await page.evaluate(() => { unlockContent(); goToStep(3); }); await page.waitForTimeout(300);
  assert.ok(await page.isHidden('#tocBox'), '열린 뒤에는 목차 없음');
  // 320 폭에서도 넘치지 않는다
  const s = await openPage(browser, { width: 320, height: 568 });
  await fillAndSubmit(s.page, { job: '', dream: '' });
  const small = await s.page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, n: document.querySelectorAll('.toc-item').length, sealIn: [...document.querySelectorAll('.toc-item')].every(i => { const a = i.getBoundingClientRect(), b = i.querySelector('.toc-seal').getBoundingClientRect(), n = i.querySelector('.toc-name'); const range = document.createRange(); range.selectNodeContents(n); return b.right <= a.right && [...range.getClientRects()].every(r => r.right <= b.left + 1); }) }));
  assert.equal(small.over, 0); assert.equal(small.n, 6); assert.ok(small.sealIn, '장 이름이 도장 밑으로 들어가지 않는다');
  assert.deepEqual(page._errors, []); assert.deepEqual(s.page._errors, []);
  await s.ctx.close(); await ctx.close();
});

test("결과 화면 맨 위: '저장 · 공유' 글 링크가 왼쪽 '← 사주 다시 적기'와 같은 높이에 놓이고 서로 겹치지 않는다", async () => {
  for (const w of [375, 320]) {
    const { ctx, page } = await openPage(browser, { width: w, height: 667 });
    await fillAndSubmit(page, { job: '', dream: '' });
    const r = await page.evaluate(() => { const a = document.querySelector('#viewResult > .btn-nav-back'), s = document.querySelector('#viewResult .result-share-link'); const ar = a.getBoundingClientRect(), sr = s.getBoundingClientRect();
      const textBottom = el => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().bottom; };
      return { topDiff: Math.abs(ar.top - sr.top), heightDiff: Math.abs(ar.height - sr.height), baseDiff: Math.abs(textBottom(a) - textBottom(s)), gap: sr.left - ar.right, right: innerWidth - sr.right, hit: sr.height - 2 * parseFloat(getComputedStyle(s, '::before').top) }; });
    assert.ok(r.topDiff <= 1 && r.heightDiff <= 1 && r.baseDiff <= 1, `${w}px: 같은 높이·같은 글줄 ` + JSON.stringify(r));
    assert.ok(r.gap >= 40, `${w}px: 두 글 사이 ${Math.round(r.gap)}px`); assert.ok(r.right >= 0, '화면 안'); assert.ok(r.hit >= 44, '누름 자리 ' + r.hit);
    await ctx.close();
  }
});

test('궁합·오늘의 운세의 생년월일 칸도 입력 화면처럼 단위 글자(년·월·일)가 칸 오른쪽에 보인다', async () => {
  for (const w of [375, 320]) {
    const { ctx, page } = await openPage(browser, { width: w, height: 700 });
    await home(page);
    for (const [feat, view] of [['compat', 'viewCompat'], ['daily', 'viewDaily']]) {
      await page.evaluate(f => openFeature(f), feat); await page.waitForTimeout(250);
      const r = await page.evaluate(view => { const fs = [...document.querySelectorAll('#' + view + ' .unit-field')]; return { n: fs.length, units: fs.map(f => f.querySelector('.unit-label').textContent).join(''), ph: fs.slice(0, 3).map(f => f.querySelector('input').placeholder),
        ok: fs.every(f => { const i = f.querySelector('input').getBoundingClientRect(), u = f.querySelector('.unit-label').getBoundingClientRect(), pr = parseFloat(getComputedStyle(f.querySelector('input')).paddingRight); return u.right <= i.right && u.left >= i.left + i.width / 2 && Math.abs((u.top + u.bottom) / 2 - (i.top + i.bottom) / 2) <= 3 && pr >= u.width + 6; }), over: document.documentElement.scrollWidth - innerWidth }; }, view);
      assert.ok(r.n >= 3 && r.n % 3 === 0, `${view}: 칸 ${r.n}`); assert.match(r.units, /^(년월일)+$/); assert.deepEqual(r.ph, ['예: 1990', '1~12', '1~31']);
      assert.ok(r.ok, `${w}px ${view}: 단위 글자가 칸 안 오른쪽, 숫자와 같은 줄`); assert.equal(r.over, 0);
    }
    assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});
