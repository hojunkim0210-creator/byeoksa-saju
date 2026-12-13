// 업데이트 57 (2026-12-02 대표님 "네, 고쳐 줘" — marketing/겹침점검_1201.md): 사람마다 갈리는 문장이 한쪽으로 쏠리지 않는지.
//   전에는 ① 악연 경고 카드의 귀신 설명이 53%에게 같은 단락(비겁) ② 등 뒤 귀신이 고목귀 41%
//   ③ 리포트 '가장 낮은 지표' 한마디가 사실상 두 가지 ④ 리포트 2장 '인연이 오는 때'가 모두 같았다.
//   고친 것은 '고르는 법'(app.js dominantGroup·getPersona·meetYear)과 지표 한마디의 뒷말(phrases.js KPI_COMMENT_TAIL)뿐 — 풀이 문장은 그대로.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, openPage, fillAndSubmit } = require('./helpers');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

const share = m => { const n = Object.values(m).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Math.round(v / n * 100)])); };

test('생일 600개: 짙은 계열·새는 길·모자란 기운·인연이 오는 해가 한쪽으로 쏠리지 않는다', async () => {
  const { ctx, page } = await openPage(browser, { width: 390, height: 844 });
  const r = await page.evaluate(() => {
    let seed = 57; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const out = { dom: {}, leak: {}, weak: {}, meet: {} }; const add = (k, v) => { out[k][v] = (out[k][v] || 0) + 1; };
    let bad = 0;
    for (let i = 0; i < 600; i++) {
      const y = 1955 + Math.floor(rnd() * 50), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
      document.getElementById('year').value = y; document.getElementById('month').value = m; document.getElementById('day').value = d;
      document.getElementById('hourSelect').value = String(Math.floor(rnd() * 13) - 1); document.getElementById('gender').value = rnd() < 0.5 ? 'M' : 'F';
      document.getElementById('calendarType').value = 'solar';
      calculateSaju(y, m, d, {});
      const c = CUR;
      add('dom', c.domGroup); add('leak', c.leakKey); add('weak', c.weakKey); add('meet', c.meetYear);
      // 고른 값이 사실과 맞는지: 모자란 기운은 개수가 가장 적은 기운 중 하나, 짙은 계열은 (일간을 뺀) 글자 수가 가장 많은 계열 중 하나
      const cnt = c.counts, min = Math.min(...['wood', 'fire', 'earth', 'metal', 'water'].map(k => cnt[k] || 0));
      const n = k => (c.groups[k] || 0) - (k === 'bi' ? 1 : 0), max = Math.max(...['bi', 'sik', 'jae', 'gwan', 'in'].map(n));
      if ((cnt[c.weakKey] || 0) !== min || n(c.domGroup) !== max || c.leakKey === 'jae' || !/^\d{4}년 하반기~\d{4}년 상반기$/.test(c.meetWhen)) bad++;
    }
    return { out, bad };
  });
  assert.equal(r.bad, 0, '고른 값이 사주와 어긋난 사람');
  const dom = share(r.out.dom), leak = share(r.out.leak), weak = share(r.out.weak), meet = share(r.out.meet);
  assert.equal(Object.keys(dom).length, 5); assert.ok(Math.max(...Object.values(dom)) <= 30, '짙은 계열 쏠림 ' + JSON.stringify(dom));   // 전: 비겁 53%
  assert.equal(Object.keys(leak).length, 4); assert.ok(Math.max(...Object.values(leak)) <= 35, '새는 길 쏠림 ' + JSON.stringify(leak));   // 전: 비겁 60%
  assert.equal(Object.keys(weak).length, 5); assert.ok(Math.max(...Object.values(weak)) <= 31, '모자란 기운 쏠림 ' + JSON.stringify(weak));   // 전: 나무 36~41%
  assert.equal(Object.keys(meet).length, 3); assert.ok(Math.max(...Object.values(meet)) <= 55, '인연이 오는 해 쏠림 ' + JSON.stringify(meet));   // 전: 한 해 100%
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("리포트: '인연이 오는 때'가 핵심 줄과 본문에서 같고, '가장 낮은 지표' 한마디에 사람마다 다른 뒷말이 붙는다", async () => {
  const seenWhen = new Set(), seenTail = new Set();
  for (const who of [{ y: '1990', m: '3', d: '10', hour: '6', gender: 'M' }, { y: '1994', m: '5', d: '17', hour: '-1', gender: 'F' }, { y: '1985', m: '11', d: '2', hour: '0', gender: 'F' }, { y: '1972', m: '8', d: '25', hour: '11', gender: 'M' }, { y: '2001', m: '1', d: '30', hour: '4', gender: 'F' }, { y: '1968', m: '6', d: '7', hour: '9', gender: 'M' }]) {
    const { ctx, page } = await openPage(browser, { width: 390, height: 844 });
    await fillAndSubmit(page, who);
    await page.evaluate(() => unlockContent()); await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const R = (document.getElementById('reportBook') || document.getElementById('viewResult')).textContent.replace(/\s+/g, ' ');
      const kpi = document.querySelector('.kpi-comment');
      return { when: CUR.meetWhen, inKey: (R.match(/시기는 (\d{4}년 하반기~\d{4}년 상반기)\./) || [])[1], inBody: (R.match(/도래 시기: (\d{4}년 하반기~\d{4}년 상반기)/) || [])[1],
        kpi: kpi ? kpi.textContent.replace(/\s+/g, ' ').trim() : '', bad: (R.match(/undefined|NaN|\[object/g) || []).length };
    });
    const tag = `${who.y}-${who.m}-${who.d}`;
    assert.equal(r.inKey, r.when, tag + ' 핵심 줄의 시기'); assert.equal(r.inBody, r.when, tag + ' 본문의 시기');
    assert.match(r.kpi, /네 가지 지표 중 가장 낮은 것은 .+(읽으시오|보시오)\.( .+(쪽이오|따로 있소)\.)?$/, tag + ' 지표 한마디: ' + r.kpi);
    if (/재물 방어력|인연 정화도/.test(r.kpi)) assert.match(r.kpi, /(쪽이오|따로 있소)\.$/, tag + ' 뒷말 없음: ' + r.kpi);
    assert.equal(r.bad, 0, tag + ' 깨진 값');
    assert.deepEqual(page._errors, []);
    seenWhen.add(r.when); seenTail.add(r.kpi);
    await ctx.close();
  }
  assert.ok(seenWhen.size >= 2, '여섯 사람의 인연이 오는 때가 모두 같음: ' + [...seenWhen]);
  assert.ok(seenTail.size >= 4, '여섯 사람의 지표 한마디가 거의 같음: ' + seenTail.size);
});

// ── 업데이트 58 (2026-12-02 대표님 "결제 제외하고 나머지 수정 바로"): 귀인 띠·후각 감별 '일' 한 줄의 쏠림
test("생일 600개: 귀인 띠가 한 띠로 몰리지 않고(전: 소띠 26%), 꿈을 비운 손님의 후각 감별 '일' 한 줄이 세 문장에 갇히지 않는다", async () => {
  const { ctx, page } = await openPage(browser, { width: 390, height: 844 });
  const r = await page.evaluate(() => {
    let seed = 58; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const noble = {}, career = {}; let bad = 0;
    for (let i = 0; i < 600; i++) {
      const y = 1955 + Math.floor(rnd() * 50), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
      document.getElementById('year').value = y; document.getElementById('month').value = m; document.getElementById('day').value = d;
      document.getElementById('hourSelect').value = String(Math.floor(rnd() * 13) - 1); document.getElementById('gender').value = rnd() < 0.5 ? 'M' : 'F';
      document.getElementById('calendarType').value = 'solar'; document.getElementById('userDream').value = '';
      calculateSaju(y, m, d, {});
      noble[CUR.noble] = (noble[CUR.noble] || 0) + 1;
      const t = document.getElementById('sniffCareerText').textContent.replace(/\s+/g, ' ').trim();
      const k = t.replace(/\d{4}/g, '#').slice(0, 60); career[k] = (career[k] || 0) + 1;
      if (!t || /undefined|NaN|이루고픈 천명|\[마음속에 품어 둔 뜻\]/.test(t) || !/이직·독립|가장 좋은 때/.test(t)) bad++;
    }
    return { noble, career, bad };
  });
  assert.equal(r.bad, 0, "후각 감별 '일' 한 줄이 깨진 사람");
  const nb = share(r.noble), cr = share(r.career);
  assert.ok(Object.keys(nb).length >= 10, '귀인 띠 갈래 ' + Object.keys(nb).length);
  assert.ok(Math.max(...Object.values(nb)) <= 21, '귀인 띠 쏠림 ' + JSON.stringify(nb));
  assert.ok(Object.keys(cr).length >= 8, "후각 '일' 갈래 " + Object.keys(cr).length);   // 전: 3갈래 (34·34·32%)
  assert.ok(Math.max(...Object.values(cr)) <= 24, "후각 '일' 쏠림 " + Math.max(...Object.values(cr)));
  assert.deepEqual(page._errors, []);
  await ctx.close();
});
