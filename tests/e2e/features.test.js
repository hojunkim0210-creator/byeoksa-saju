// 확장 기능 화면 테스트: 궁합 · 오늘의 운세 · 벽사 패 · 벽사견에게 묻기 · 공유 카드 버튼
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, openPage, fillAndSubmit } = require('./helpers');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

const BROKEN = /undefined|NaN|\[object Object\]|\((wood|fire|earth|metal|water)\)/;
const BAD_JOSA = /\[(비견|정재|편재|겁재)\]으로|\]가다|나가 주고/;

async function home(page) { await page.evaluate(() => { document.getElementById('introGateModal').style.display = 'none'; goToStep(1); }); }

test('홈 쪽지 메뉴 4개가 각 화면을 연다', async () => {
  const { ctx, page } = await openPage(browser);
  for (const [label, view] of [['인연 궁합', 'viewCompat'], ['오늘의 운세', 'viewDaily'], ['벽사 패 뽑기', 'viewTarot'], ['벽사견에게 묻기', 'viewChat']]) {
    await home(page);
    await page.click(`.slip:has-text("${label}")`);
    assert.equal(await page.evaluate(v => getComputedStyle(document.getElementById(v)).display, view), 'flex', label);
  }
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('오늘의 운세: 생년월일이 없으면 입력을 받고, 넣으면 점수·할 일이 나온다', async () => {
  const { ctx, page } = await openPage(browser);
  await home(page); await page.click('.slip:has-text("오늘의 운세")');
  assert.ok(await page.isVisible('#pfGo'));
  await page.fill('#pfY', '2002'); await page.fill('#pfM', '2'); await page.fill('#pfD', '30'); await page.click('#pfGo');
  assert.match(await page.textContent('#pfErr'), /존재하지 않는 날짜/);
  await page.fill('#pfD', '4'); await page.fill('#pfM', '10'); await page.click('#pfGo');
  const t = await page.textContent('#dailyBody');
  assert.match(t, /2026년 10월 12일 · 기미\(己未\)일/);
  assert.match(t, /이렇게 하시오/); assert.doesNotMatch(t, BROKEN); assert.doesNotMatch(t, BAD_JOSA);
  await ctx.close();
});

test('궁합: 결과 점수가 계산 코어와 같고 근거가 붙는다', async () => {
  const { ctx, page } = await openPage(browser);
  await home(page); await page.click('.slip:has-text("인연 궁합")');
  await page.fill('#caY', '2002'); await page.fill('#caM', '10'); await page.fill('#caD', '4');
  await page.fill('#cbName', '민지'); await page.fill('#cbY', '1990'); await page.fill('#cbM', '3'); await page.fill('#cbD', '10');
  await page.selectOption('#cbH', '6'); await page.selectOption('#cbG', 'F');
  await page.click('#compatGo');
  const shown = Number(await page.textContent('#compatResult .score-num'));
  const expected = await page.evaluate(() => {
    const a = SajuCore.calculateFourPillars(2002, 10, 4, null), b = SajuCore.calculateFourPillars(1990, 3, 10, 6);
    return SajuCore.calculateCompatibility(a, b, SajuCore.calculateOheng(a), SajuCore.calculateOheng(b)).score;
  });
  assert.equal(shown, expected);
  const t = await page.textContent('#compatResult');
  assert.match(t, /민지/); assert.ok((await page.$$('#compatResult .reason')).length >= 1);
  assert.doesNotMatch(t, BROKEN); assert.doesNotMatch(t, BAD_JOSA);
  await ctx.close();
});

test('벽사 패: 22장 오리지널 덱, 뒤집으면 풀이가 나오고 같은 날 다시 열면 그대로', async () => {
  const { ctx, page } = await openPage(browser);
  const names = await page.evaluate(() => window.BYEOKSA_EXTRAS.DECK.map(c => c.name + c.hanja));
  assert.equal(new Set(names).size, 22);
  await home(page); await page.click('.slip:has-text("벽사 패 뽑기")');
  assert.ok(await page.isHidden('#tarotReading'));
  await page.click('#tarotCard');
  assert.ok(await page.isVisible('#tarotReading'));
  const first = await page.textContent('#tarotReading .feature-card-title');
  await home(page); await page.click('.slip:has-text("벽사 패 뽑기")');
  assert.ok(await page.isVisible('#tarotReading'), '같은 날 다시 열면 뒤집힌 상태');
  assert.equal(await page.textContent('#tarotReading .feature-card-title'), first);
  await ctx.close();
});

test('벽사견에게 묻기: 8개 질문 모두 여러 사주에서 깨진 값 없이 답한다', async () => {
  const { ctx, page } = await openPage(browser);
  const res = await page.evaluate(() => {
    const X = window.BYEOKSA_EXTRAS; const out = [];
    for (const p of [{ y: 2002, m: 10, d: 4, hour: -1, gender: 'M' }, { y: 1990, m: 3, d: 10, hour: 6, gender: 'F' }, { y: 1972, m: 1, d: 15, hour: 9, gender: 'M' },
      { y: 1985, m: 7, d: 22, hour: 2, gender: 'F' }, { y: 1999, m: 8, d: 18, hour: 8, gender: 'M' }]) {
      const sj = X.readSaju(p);
      for (const t of X.TOPICS) out.push({ id: t.id, text: X.answer(t.id, p, sj).replace(/<[^>]+>/g, '') });
    }
    return out;
  });
  for (const r of res) {
    assert.ok(r.text.length > 30, r.id);
    assert.doesNotMatch(r.text, BROKEN, r.id); assert.doesNotMatch(r.text, BAD_JOSA, r.id);
  }
  assert.ok(res.filter(r => r.id === 'body').every(r => /병원/.test(r.text)), '건강 답변에는 병원 안내가 있어야 함');
  // 화면에서 실제로 대화가 오가는지
  await page.evaluate(() => localStorage.setItem('byeoksa.profile.v1', JSON.stringify({ y: 2002, m: 10, d: 4, hour: -1, gender: 'M' })));
  await home(page); await page.click('.slip:has-text("벽사견에게 묻기")');
  await page.click('.chat-chip[data-topic="money"]'); await page.waitForTimeout(900);
  assert.equal((await page.$$('.chat-msg.me')).length, 1);
  assert.equal((await page.$$('.chat-msg.dog')).length, 2);
  await ctx.close();
});

test('결과 화면에 공유 카드 저장 버튼이 있고, 공유 링크에는 꿈·직업이 실리지 않는다', async () => {
  const { ctx, page } = await openPage(browser);
  await fillAndSubmit(page, { dream: '비밀스러운꿈', job: '비밀직업' });
  // 업데이트 61: 맨 위 '저장 · 공유' 큰 상자 → 오른쪽 위 글 링크. 누르면 단추 다섯이 있는 자리(결제 구역 위)로 간다
  assert.equal(await page.locator('#viewResult .share-fold').count(), 0, '맨 위 큰 상자는 없다');
  await page.click('#viewResult .result-share-link'); await page.waitForTimeout(150);
  const shareAt = await page.evaluate(() => { const r = document.getElementById('shareCard').getBoundingClientRect(), pw = document.getElementById('paywallContainer').getBoundingClientRect(); return { top: r.top, vh: innerHeight, beforePaywall: r.bottom <= pw.top + 1, n: document.querySelectorAll('#shareCard .btn-action').length }; });
  assert.ok(shareAt.top >= -2 && shareAt.top < shareAt.vh * 0.5, '저장·공유 자리로 화면이 간다: ' + JSON.stringify(shareAt)); assert.ok(shareAt.beforePaywall, '결제 구역 바로 위'); assert.equal(shareAt.n, 5, '단추 다섯 그대로');
  assert.ok(await page.isVisible('text=공유 카드 저장'));
  const link = await page.evaluate(async () => { let got = null; window.prompt = (_, t) => { got = t; }; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { got = t; return Promise.resolve(); } }, configurable: true }); copyShareUrl(); await new Promise(r => setTimeout(r, 50)); return got; });
  assert.match(link, /y=1990/); assert.doesNotMatch(decodeURIComponent(link), /비밀/);
  await ctx.close();
});

test('"이 기기에서 지우기"는 생년월일·패 기록·식별값을 모두 지운다 (개인정보처리방침과 일치)', async () => {
  const { ctx, page } = await openPage(browser);
  await home(page); await page.click('.slip:has-text("벽사 패 뽑기")');
  await page.evaluate(() => localStorage.setItem('byeoksa.profile.v1', JSON.stringify({ y: 2002, m: 10, d: 4, hour: -1, gender: 'M' })));
  await home(page); await page.click('.slip:has-text("벽사 패 뽑기")');
  await page.evaluate(() => localStorage.setItem('byeoksa.tarot.2026-10-12', '3'));
  await home(page); await page.click('.slip:has-text("오늘의 운세")');
  await page.click('#dailyBody [data-act="forget"]');
  const left = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('byeoksa.')));
  assert.deepEqual(left, []);
  assert.ok(await page.isVisible('#pfGo'), '지운 뒤에는 생년월일 입력이 다시 나와야 함');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('약관 페이지: 320px에서 가로 넘침 없고, 대문 바닥글 링크로 열린다', async () => {
  const path = require('path');
  const legal = 'file://' + path.resolve(__dirname, '../../site/legal.html');
  const { ctx, page } = await openPage(browser, { width: 320, url: legal + '#refund' });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  for (const id of ['terms', 'privacy', 'refund', 'disclaimer', 'business', 'credits']) assert.ok(await page.$('#' + id), id);
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('공유하기: 주소에 개인정보(쿼리·해시) 없이 첫 화면만, 공유 창이 없으면 문구를 복사', async () => {
  const { ctx, page } = await openPage(browser);
  await fillAndSubmit(page, { y: '2002', m: '10', d: '4', hour: '-1', gender: 'M', job: '대학생', dream: '창업' });
  const shared = await page.evaluate(async () => {
    let got = null;
    navigator.share = async d => { got = d; };
    history.replaceState(null, '', location.pathname + '?y=2002&m=10&d=4#result');
    await shareSite();
    return got;
  });
  assert.ok(shared && shared.url, 'navigator.share 호출');
  assert.ok(/\/\?from=share$/.test(shared.url), '첫 화면 주소 + 초대 표시만: ' + shared.url);
  assert.ok(!/2002|창업|대학생/.test(shared.text + shared.url), '개인정보가 공유 문구에 없어야 함');
  await ctx.close();
});

test('하단 메뉴는 네 칸(대문·내 사주·궁합·오늘 운세), 지금 화면 칸이 표시되고, 풀이를 읽는 결과 화면에서는 숨는다', async () => {
  const { ctx, page } = await openPage(browser);
  await home(page);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#tabBar .tab-item .tab-label')].map(t => t.textContent)), ['대문', '내 사주', '궁합', '오늘 운세']);   // 업데이트 61: 6칸 → 4칸
  for (const [fn, view] of [["goToStep(1)", 'viewLanding'], ["goToStep(2)", 'viewInput'], ["openFeature('compat')", 'viewCompat'], ["openFeature('daily')", 'viewDaily'], ["openFeature('tarot')", 'viewTarot'], ["openFeature('chat')", 'viewChat']]) {
    await page.evaluate(f => eval(f), fn);
    assert.ok(await page.isVisible('#tabBar'), view);
    const active = await page.evaluate(() => [...document.querySelectorAll('#tabBar .tab-item.active')].map(t => t.dataset.views));
    assert.equal(active.length, 1, view); assert.ok(active[0].split(' ').includes(view), view + ' → ' + active[0]);
  }
  // 하단 메뉴에서 내린 두 화면으로 가는 길: 오늘 운세 ↔ 벽사 패 단추, 묻기는 대문 쪽지
  await page.evaluate(() => openFeature('daily')); await page.click('#viewDaily .feature-next'); assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('viewTarot')).display), 'flex', '오늘 운세 → 벽사 패');
  await page.click('#viewTarot .feature-next'); assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('viewDaily')).display), 'flex', '벽사 패 → 오늘 운세');
  await home(page); assert.ok(await page.isVisible('.slip:has-text("벽사견에게 묻기")'));
  // 결과 화면: 하단 메뉴가 숨고, 맨 끝 '다른 풀이 보기'로 네 곳과 대문에 갈 수 있다
  await fillAndSubmit(page, {});
  assert.ok(await page.isHidden('#tabBar'), '결과 화면에서는 하단 메뉴가 숨는다');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#viewResult .more-reads .btn-action')].map(b => b.textContent.trim())), ['인연 궁합', '오늘의 운세', '벽사 패 뽑기', '벽사견에게 묻기']);
  for (const [label, view] of [['인연 궁합', 'viewCompat'], ['벽사견에게 묻기', 'viewChat']]) {
    await page.evaluate(() => goToStep(3)); await page.click(`#viewResult .more-reads .btn-action:has-text("${label}")`);
    assert.equal(await page.evaluate(v => getComputedStyle(document.getElementById(v)).display, view), 'flex', label); assert.ok(await page.isVisible('#tabBar'), label + ': 하단 메뉴가 돌아온다');
  }
  await page.evaluate(() => goToStep(3)); await page.click('#viewResult .more-reads > .btn-nav-back');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('viewLanding')).display), 'flex', '← 대문으로');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('결제하면 리포트 전용 화면이 열리고, 무료 풀이 요약이 먼저 나온다', async () => {
  const { ctx, page } = await openPage(browser);
  await fillAndSubmit(page, { y: '2002', m: '10', d: '4', hour: '-1', gender: 'M', job: '대학생', dream: '창업' });
  await page.evaluate(() => unlockContent()); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('viewReport')).display), 'flex');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('viewResult')).display), 'none');
  const sum = await page.textContent('#reportSummary');
  assert.match(sum, /태어난 날 을사/); assert.match(sum, /심리 투시 \d+%/); assert.ok(!/undefined|NaN/.test(sum), sum);
  // 리포트는 책처럼 한 장씩: 1장은 요약, 다음 장에 기밀 문서 표지
  assert.ok(await page.isHidden('#unlockedReportContainer .classified-dossier-box'));
  await page.click('#bookNext');
  assert.ok(await page.isVisible('#unlockedReportContainer .classified-dossier-box'));
  await page.evaluate(() => goToStep(3));
  assert.ok(await page.isVisible('#reportReopen'), '결과 화면에 리포트 다시 보기');
  await page.evaluate(() => goToStep(1));   // 결과 화면에는 하단 메뉴가 없다(업데이트 61) — 대문에서 '내 사주'
  await page.click('#tabBar [data-views~="viewResult"]');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('viewReport')).display), 'flex', '내 사주 → 리포트');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('궁합: 내 이름을 적으면 결과에 이름으로 나온다', async () => {
  const { ctx, page } = await openPage(browser);
  await home(page); await page.click('.slip:has-text("인연 궁합")');
  await page.fill('#caName', '호준');
  await page.fill('#caY', '2002'); await page.fill('#caM', '10'); await page.fill('#caD', '4');
  await page.fill('#cbName', '민지');
  await page.fill('#cbY', '2001'); await page.fill('#cbM', '5'); await page.fill('#cbD', '17');
  await page.click('#compatGo'); await page.waitForTimeout(300);
  const t = await page.textContent('#compatResult');
  assert.match(t, /호준/); assert.match(t, /민지/); assert.ok(!/undefined|NaN/.test(t));
  await ctx.close();
});

test("설화 두루마리의 큰 버튼은 하나: 대문에선 풀이로, 다른 화면에선 닫기 (그 아래 글 단추 '설화록 序 다시 보기'는 업데이트 45)", async () => {
  const { ctx, page } = await openPage(browser);
  await home(page);
  await page.evaluate(() => openHanjiScroll()); await page.waitForTimeout(200);
  assert.equal(await page.locator('#hanjiScrollModal button.btn-scroll-action:visible').count(), 1);
  assert.deepEqual(await page.locator('#hanjiScrollModal button:visible').allTextContents().then(t => t.map(x => x.trim()).slice(1)), ['설화록 序 다시 보기']);
  assert.match(await page.textContent('#scrollActionBtn'), /사주 풀이 보기/);
  await page.click('#scrollActionBtn'); await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('viewInput')).display), 'flex');
  await page.evaluate(() => openHanjiScroll()); await page.waitForTimeout(200);
  assert.match(await page.textContent('#scrollActionBtn'), /두루마리 말기/);
  await ctx.close();
});

test('가격은 4,900원으로 모든 곳에 표시된다', async () => {
  const { ctx, page } = await openPage(browser);
  const prices = await page.evaluate(() => [...document.querySelectorAll('.sale-price')].map(e => e.textContent));
  assert.ok(prices.length >= 4); assert.ok(prices.every(p => p === '4,900'), prices.join(','));
  await ctx.close();
});
