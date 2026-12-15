// 업데이트 63 (2026-12-15 대표님: "처음 들어가면 벽사견 사진 잠시 네모낳게 나오는 현상", "원래 바로 생년월일 적는 칸으로 가기로 했는데")
//   ① 그냥 byeoksa.com 으로 와도 생년월일 칸부터 ② app.js가 늦게 와도 문 사진 창·대문이 비치지 않는다
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'); const path = require('path');
const { chromium } = require('./helpers');
const DIR = path.resolve(__dirname, '../../site');
let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

// 손님과 같은 조건(자동 테스트 표시 없음)으로 연다. hold = app.js를 붙잡아 두고 그 전 모습을 본다
async function visit(q, { hold = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); page._errors = []; page._files = []; page.on('pageerror', e => page._errors.push(e.message));
  let free; const gate = new Promise(r => { free = r; });
  await page.route('**/*', async r => { const u = new URL(r.request().url()); if (u.hostname !== 'byeoksa.test' || u.pathname.startsWith('/api/')) return r.abort();
    page._files.push(u.pathname); if (hold && u.pathname === '/js/app.js') await gate;
    const f = path.join(DIR, u.pathname === '/' ? 'index.html' : u.pathname); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }); });
  const loaded = page.goto('https://byeoksa.test/' + q, { waitUntil: hold ? 'commit' : 'load' }); await loaded;
  await page.waitForSelector('#viewHelp', { state: 'attached' }); await page.waitForTimeout(400);
  return { ctx, page, free };
}
const seen = page => page.evaluate(() => ['introGateModal', ...[...document.querySelectorAll('.app-container > .view-step')].map(v => v.id)].filter(id => document.getElementById(id).getClientRects().length > 0));

test('그냥 첫 주소·공유 링크·모르는 값 → 생년월일 칸, ?go=home → 대문', async () => {
  for (const [q, want] of [['', 'viewInput'], ['?from=share', 'viewInput'], ['?go=abc', 'viewInput'], ['?go=input', 'viewInput'], ['?go=home', 'viewLanding'], ['#help', 'viewHelp'], ['?compat=1', 'viewCompat']]) {
    const { ctx, page } = await visit(q);
    assert.deepEqual(await seen(page), [want], q || '(그냥 주소)');
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-start')), false);
    assert.ok(!(await page.evaluate(() => location.search)).includes('go='), '주소에서 go를 지운다');
    assert.ok(!page._files.some(f => f.includes('/img/gate-')), '안 보는 문 사진은 받지 않는다');
    if (want === 'viewInput') { await page.click('#tabBar .tab-item >> nth=0'); assert.deepEqual(await seen(page), ['viewLanding'], "하단 메뉴 '대문'으로 대문에 간다"); }
    assert.deepEqual(page._errors, []); await ctx.close();
  }
});

test('프로그램(app.js)이 늦게 와도: 문 사진 창은 비치지 않고, 처음부터 갈 화면만 보인다', async () => {
  for (const [q, before, after] of [['', ['viewInput'], ['viewInput']], ['?go=home', ['viewLanding'], ['viewLanding']], ['?y=1990&m=3&d=10&g=M', [], ['viewResult']], ['#help', [], ['viewHelp']], ['?compat=1', [], ['viewCompat']]]) {
    const { ctx, page, free } = await visit(q, { hold: true });
    assert.deepEqual(await seen(page), before, (q || '(그냥 주소)') + ' 오기 전');
    free(); await page.waitForLoadState('load'); await page.waitForTimeout(2200);
    assert.deepEqual(await seen(page), after, (q || '(그냥 주소)') + ' 온 뒤');
    assert.deepEqual(page._errors, []); await ctx.close();
  }
});
