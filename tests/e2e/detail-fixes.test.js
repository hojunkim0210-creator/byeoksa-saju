// 업데이트 60 (이어서, 2026-12-11): 대표님이 붙여 주신 개선안 가운데 1묶음 — 짜임은 그대로 두고 결함·마감만 고친 것들
//   0-3 구매 바 밤색 · 2-1 생년월일 단위 글자와 자동 넘김 · 2-3 '(선택)' 정렬 · 2-4 사진 귀 끝 · 3-3 긴 문단 틈 · 3-4 꿈 빈칸 문장·다섯 기운 · 4-2 동의 전 버튼 · 1-3 띠별 운세 쪽지
//   (계획: marketing/개선안_1211_계획.md)
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium, openPage, fillAndSubmit } = require('./helpers');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

const toInput = page => page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; goToStep(2); document.getElementById('moreFields').open = false; window.scrollTo(0, 0); });
const LUM = `c => { const m = c.match(/[\\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }`;

test('구매 바: 하단 메뉴와 같은 밤색 띠(불투명 — 뒤의 글자가 비치지 않게), 가격은 달빛 글씨, 버튼은 주사색 그대로', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; calculateSaju(1990, 3, 10, {}); goToStep(3); PAYMENT.mode = 'portone'; renderPaymentMode(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(400);   // 업데이트 61: 구매 바는 절반쯤 읽어야 올라온다
  const r = await page.evaluate(lumSrc => {
    const L = eval(lumSrc); const cs = s => getComputedStyle(document.querySelector(s));
    const bar = cs('#buyBar'), name = cs('#buyBar .buy-bar-name'), price = cs('#buyBar .buy-bar-price'), btn = cs('#buyBar .buy-bar-btn');
    const con = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);
    return { shown: !document.getElementById('buyBar').hidden && document.getElementById('buyBar').classList.contains('is-up'), bg: bar.backgroundColor, img: bar.backgroundImage, blur: bar.backdropFilter || bar.webkitBackdropFilter || 'none', tab: cs('#tabBar').backgroundColor,
      top: bar.borderTopWidth + ' ' + bar.borderTopColor, name: con(name.color, bar.backgroundColor), price: con(price.color, bar.backgroundColor), btnBg: btn.backgroundColor, btn: con(btn.color, btn.backgroundColor),
      onclick: document.querySelector('#buyBar .buy-bar-btn').getAttribute('onclick'), text: document.getElementById('buyBar').innerText.replace(/\s+/g, ' ').trim() };
  }, LUM);
  assert.ok(r.shown, '잠긴 결과 화면에서는 구매 바가 보인다');
  assert.equal(r.bg, 'rgb(18, 20, 38)', '밤색, 불투명'); assert.equal(r.bg, r.tab, '하단 메뉴와 같은 색'); assert.equal(r.img, 'none'); assert.equal(r.blur, 'none', '흐림 효과는 쓰지 않는다');
  assert.equal(r.top, '1px rgba(227, 179, 65, 0.32)', '위에 가는 괴황 선');
  assert.ok(r.name >= 4.5 && r.price >= 4.5 && r.btn >= 4.5, `글씨 대비 이름 ${r.name.toFixed(1)} 가격 ${r.price.toFixed(1)} 버튼 ${r.btn.toFixed(1)}`);
  assert.equal(r.btnBg, 'rgb(168, 42, 32)', '주사색(상표 색) 그대로'); assert.equal(r.onclick, 'openPaymentModal()', '버튼이 부르는 것은 그대로');
  assert.match(r.text, /^천명 리포트 · 6개 장 4,900원 봉인 풀기$/, '글·가격은 그대로');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("입력 화면: 생년월일 칸 오른쪽에 단위 글자(년·월·일)가 늘 보이고, '(선택)'은 제목 바로 뒤·'+'는 오른쪽 끝 — 320·375 폭에서 넘치지 않는다", async () => {
  for (const [w, h] of [[375, 667], [320, 568]]) {
    const { ctx, page } = await openPage(browser, { width: w, height: h });
    await toInput(page);
    const look = () => page.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect();
      const fields = ['year', 'month', 'day'].map(id => { const inp = document.getElementById(id), i = inp.getBoundingClientRect(), u = inp.parentElement.querySelector('.unit-label'), ur = u.getBoundingClientRect();
        return { id, unit: u.textContent, hidden: u.getAttribute('aria-hidden'), inside: ur.right <= i.right + 0.5 && ur.left >= i.left + i.width / 2, mid: Math.abs((ur.top + ur.bottom) / 2 - (i.top + i.bottom) / 2), w: i.width, ph: inp.placeholder, label: inp.getAttribute('aria-label'), mode: inp.getAttribute('inputmode'), padR: parseFloat(getComputedStyle(inp).paddingRight), uw: ur.width }; });
      const sum = document.querySelector('#moreFields > summary'), opt = sum.querySelector('.form-optional').getBoundingClientRect(), s = sum.getBoundingClientRect();
      // 제목 글의 마지막 줄 끝과 '(선택)' 사이 — 글꼴에 따라 제목이 두 줄로 접혀도 '(선택)'은 그 끝을 따라가야 한다(같은 줄이면 바로 뒤, 줄이 넘어갔으면 다음 줄 맨 앞)
      const range = document.createRange(); range.selectNodeContents(sum.firstChild); const rects = [...range.getClientRects()].filter(x => x.width > 1), last = rects[rects.length - 1];
      const sameLine = Math.abs((opt.top + opt.bottom) / 2 - (last.top + last.bottom) / 2) < 8;
      const padL = parseFloat(getComputedStyle(sum).paddingLeft);
      return { fields, optGap: sameLine ? opt.left - last.right : opt.left - (s.left + padL), sameLine, optRightGap: s.right - opt.right, plusPos: getComputedStyle(sum, '::after').position, over: document.documentElement.scrollWidth - innerWidth };
    });
    let r = await look();
    assert.deepEqual(r.fields.map(f => f.unit), ['년', '월', '일']);
    assert.deepEqual(r.fields.map(f => f.ph), ['예: 1990', '1~12', '1~31'], '칸 안 안내는 예시 숫자만');
    assert.deepEqual(r.fields.map(f => f.label), ['태어난 해', '태어난 달', '태어난 날'], '화면 읽어 주는 기기용 이름은 그대로');
    for (const f of r.fields) { assert.ok(f.inside, `${w}px ${f.id}: 단위 글자가 칸 오른쪽 안에 있어야 한다`); assert.ok(f.mid <= 3, `${w}px ${f.id}: 단위 글자가 숫자와 같은 줄(어긋남 ${f.mid.toFixed(1)}px)`); assert.equal(f.hidden, 'true'); assert.equal(f.mode, 'numeric');
      assert.ok(f.padR >= f.uw + 4, `${w}px ${f.id}: 숫자가 단위 글자 밑으로 들어가지 않게 오른쪽 여백(${f.padR}) > 글자 폭(${f.uw.toFixed(0)})`); }
    assert.ok(r.fields[0].w > r.fields[1].w, '해 칸(네 자리)이 조금 넓다');
    assert.ok(r.optGap >= -1 && r.optGap <= 14, `${w}px: '(선택)'이 제목 글 바로 뒤 (틈 ${r.optGap.toFixed(0)}px, 같은 줄 ${r.sameLine})`);
    assert.ok(r.optRightGap >= 14, `${w}px: '+'는 '(선택)'과 떨어져 오른쪽 끝`); assert.equal(r.plusPos, 'absolute');
    assert.equal(r.over, 0, `${w}px 가로 넘침`);
    // 숫자를 적어도 단위 글자는 남는다
    await page.fill('#year', '1994'); await page.fill('#month', '12'); await page.fill('#day', '31');
    r = await look();
    for (const f of r.fields) assert.ok(f.inside, `${w}px ${f.id}: 값을 적은 뒤에도 단위 글자`);
    assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});

test("입력 화면: 해 네 자리를 치면 달 칸으로, 달(2~9·01~09)을 치면 날 칸으로 넘어간다 — '1'·'10'~'12'와 이미 적힌 칸으로는 넘기지 않는다", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await toInput(page);
  const focus = () => page.evaluate(() => document.activeElement && document.activeElement.id);
  const vals = () => page.evaluate(() => ['year', 'month', 'day'].map(id => document.getElementById(id).value));
  const reset = async () => { await page.evaluate(() => { ['year', 'month', 'day'].forEach(id => { document.getElementById(id).value = ''; }); document.activeElement && document.activeElement.blur(); }); };
  // 해 → 달 → 날
  await page.click('#year'); await page.keyboard.type('199');
  assert.equal(await focus(), 'year', '세 자리까지는 그대로');
  await page.keyboard.type('4'); assert.equal(await focus(), 'month', '네 자리 해 → 달 칸');
  await page.keyboard.type('5'); assert.equal(await focus(), 'day', '5월 → 날 칸');
  await page.keyboard.type('17'); assert.equal(await focus(), 'day', '날 칸 다음(시간 고르기)은 넘기지 않는다');
  assert.deepEqual(await vals(), ['1994', '5', '17']);
  // 빈 칸에서 지우기 → 앞 칸
  await reset(); await page.click('#year'); await page.keyboard.type('1988'); assert.equal(await focus(), 'month');
  await page.keyboard.press('Backspace'); assert.equal(await focus(), 'year', '빈 달 칸에서 지우기 → 해 칸');
  assert.deepEqual(await vals(), ['1988', '', ''], '돌아가기만 하고 앞 칸 글자는 지우지 않는다');
  // 1월·10~12월: 헷갈릴 수 있어 넘기지 않는다 (1월생이 날짜까지 이어 치면 '11월 5일'로 조용히 틀릴 수 있다)
  for (const [typed, want] of [['1', 'month'], ['10', 'month'], ['11', 'month'], ['12', 'month'], ['05', 'day'], ['9', 'day']]) {
    await reset(); await page.click('#month'); await page.keyboard.type(typed);
    assert.equal(await focus(), want, `달 칸에 '${typed}'`);
  }
  // 다음 칸에 이미 값이 있으면 넘기지 않는다 (적힌 숫자 뒤에 이어 붙지 않게)
  await reset(); await page.fill('#month', '7'); await page.click('#year'); await page.keyboard.type('2001');
  assert.equal(await focus(), 'year'); assert.deepEqual(await vals(), ['2001', '7', '']);
  // 프로그램이 채운 값(저장된 생일 불러오기)에는 반응하지 않는다 — 손님이 친 글자(inputType 'insert…')만 본다
  await reset();
  await page.evaluate(() => { document.getElementById('gender').focus(); const y = document.getElementById('year'); y.value = '1990'; y.dispatchEvent(new Event('input', { bubbles: true })); fillBirthInput({ y: 1977, m: '', d: '' }); });
  assert.equal(await focus(), 'gender', '프로그램이 채운 값으로는 커서가 움직이지 않는다');
  // 지우는 중에는 넘기지 않는다 ('19945'에서 한 글자 지워 네 자리가 돼도)
  await reset(); await page.evaluate(() => { document.getElementById('month').value = '3'; }); await page.click('#year'); await page.keyboard.type('19945');
  await page.evaluate(() => { document.getElementById('month').value = ''; }); await page.keyboard.press('Backspace');
  assert.equal(await focus(), 'year', '지워서 네 자리가 된 것은 넘기지 않는다'); assert.deepEqual(await vals(), ['1994', '', '']);
  // 넘어간 뒤에도 풀이는 그대로 나온다
  await reset(); await page.click('#year'); await page.keyboard.type('1994'); await page.keyboard.type('5'); await page.keyboard.type('17');
  await page.evaluate(() => submitAndGoToResult()); await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('.app-container > .view-step')].find(v => v.style.display !== 'none').id), 'viewResult');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('입력 화면 사진: 높이 661~700(폭 360 이상)에서는 귀 끝이 보이게 띠가 높고, 그 밖의 높이·좁은 폭은 전과 같다', async () => {
  for (const [w, h, want] of [[375, 667, 144], [390, 664, 144], [360, 700, 144], [360, 660, 92], [320, 661, 124], [375, 812, 150], [320, 568, 84]]) {
    const { ctx, page } = await openPage(browser, { width: w, height: h });
    await toInput(page);
    const r = await page.evaluate(() => { const b = document.querySelector('#viewInput .gaze-avatar-box').getBoundingClientRect(), btn = document.querySelector('#viewInput .btn-submit').getBoundingClientRect(), tab = document.getElementById('tabBar').getBoundingClientRect();
      return { h: Math.round(b.height), top: Math.round(b.top), pos: getComputedStyle(document.querySelector('#viewInput .gaze-avatar-img')).objectPosition, slack: tab.top - btn.bottom }; });
    assert.equal(r.h, want, `${w}×${h}: 사진 띠 높이`);
    assert.equal(r.top, 0, `${w}×${h}: 사진은 화면 맨 위`);
    if (want === 144) assert.equal(r.pos, '50% 24%', `${w}×${h}: 귀 끝 위로 틈이 생기게 사진을 내림`);
    assert.ok(r.slack >= 0, `${w}×${h}: '무료 풀이 보기'가 하단 메뉴 위 (여유 ${Math.round(r.slack)}px)`);
    await ctx.close();
  }
});

test('결제창: 동의 칸을 체크하기 전에도 결제 버튼이 흐리지 않다 — 체크 없이 누르면 결제는 시작되지 않고 동의 칸에 표시가 뜬다(전과 같음)', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; calculateSaju(1990, 3, 10, {}); goToStep(3); PAYMENT.mode = 'portone'; renderPaymentMode();
    window.__calls = []; window.PortOne = { requestPayment: async o => { window.__calls.push(o); return { paymentId: o.paymentId }; } }; window.__BYEOKSA_TEST__ = false; openPaymentModal(); });
  await page.waitForTimeout(300);
  const look = () => page.evaluate(lumSrc => { const L = eval(lumSrc); const one = s => { const el = document.querySelector(s), c = getComputedStyle(el); const a = L(c.color), b = L(c.backgroundColor); return { op: c.opacity, contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), shown: c.display !== 'none' }; };
    return { checked: document.getElementById('payAgree').checked, pay: one('#payButton'), kakao: one('#payKakaoButton') }; }, LUM);
  let r = await look();
  assert.equal(r.checked, false, '처음엔 체크 안 됨');
  for (const k of ['pay', 'kakao']) { assert.equal(r[k].op, '1', `${k}: 동의 전에도 흐리지 않다`); assert.ok(r[k].contrast >= 4.5, `${k} 글씨 대비 ${r[k].contrast.toFixed(2)}`); }
  for (const sel of ['#payButton', '#payKakaoButton']) {
    await page.evaluate(() => document.querySelector('#paymentModal .pay-agree').classList.remove('is-missing'));
    await page.click(sel); await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => window.__calls.length), 0, sel + ': 동의 없이는 결제 요청이 나가지 않는다');
    assert.ok(await page.evaluate(() => document.querySelector('#paymentModal .pay-agree').classList.contains('is-missing')), sel + ': 동의 칸에 표시');
  }
  assert.match(await page.textContent('#toastMsg'), /구매 조건 확인 및 결제 동의에 체크해 주세요/, '알림 문장은 그대로');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("꿈을 안 적은 손님: '적어낸 꿈'이라 하지 않고, 임시 글자 대신 '마음속에 품어 둔 뜻' — 리포트 안에서도 대괄호 없이, 요약의 꿈 줄은 뺀다", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  const seen = () => page.evaluate(() => ({ free: document.getElementById('viewResult').innerText, report: document.getElementById('unlockedReportContainer').innerText, mind: document.getElementById('mindItem2').innerText }));
  for (const who of [{ y: '1994', m: '5', d: '17', gender: 'F' }, { y: '1985', m: '12', d: '3', gender: 'M', hour: '-1' }, { y: '1972', m: '1', d: '20', gender: 'F' }]) {
    await page.evaluate(() => goToStep(2));
    await fillAndSubmit(page, { ...who, job: '', dream: '' });
    const r = await seen(), all = r.free + '\n' + r.report;
    assert.ok(!/이루고픈 천명/.test(all), `${who.y}: 옛 임시 글자`);
    assert.ok(!/\[\s*마음속에 품어 둔 뜻\s*\]/.test(all), `${who.y}: 대괄호째 남은 말`);
    assert.ok(!/적어낸 꿈|그대가 적은 꿈/.test(all), `${who.y}: 적지 않았는데 '적은 꿈'이라 함`);
    assert.match(r.mind, /그리고 그대가 아직 적지 않은, 마음속에 품어 둔 뜻\./, `${who.y}: 속마음 카드`);
    assert.match(r.report, /마음속에 품어 둔 뜻[을에]/, `${who.y}: 리포트 문장에 들어간다`);
    assert.ok(!/undefined|NaN/.test(all));
  }
  // 리포트 첫머리 요약: 꿈을 적지 않았으면 꿈 줄이 없다
  const summary = () => page.evaluate(() => { openReport(); const b = document.querySelector('#reportSummary .rs-list'); return b ? b.innerText : ''; });
  await page.evaluate(() => unlockContent()); await page.waitForTimeout(400);
  let sum = await summary();
  assert.ok(sum.length > 20, '리포트 요약이 있다'); assert.ok(!/꿈과 팔자/.test(sum), "꿈 빈칸: 요약에 '꿈과 팔자' 줄이 없다");
  // 결제하고 돌아올 때(resume)처럼 저장해 둔 빈칸용 말이 꿈 칸에 다시 들어와도, 손님이 적은 꿈으로 읽지 않는다 (옛 말 '이루고픈 천명'으로 저장된 기록도)
  for (const stored of ['마음속에 품어 둔 뜻', '이루고픈 천명']) {
    await page.evaluate(() => goToStep(2));
    await fillAndSubmit(page, { y: '1994', m: '5', d: '17', gender: 'F', job: '', dream: stored });
    const r = await seen(), all = r.free + '\n' + r.report;
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('dreamFitCard')).display), 'none', `'${stored}': 조화율 카드가 보이면 안 된다`);
    assert.ok(!/\[\s*(마음속에 품어 둔 뜻|이루고픈 천명)\s*\]|이루고픈 천명|적어낸 꿈/.test(all), `'${stored}': 적은 꿈처럼 나옴`);
    assert.equal(await page.inputValue('#userDream'), '', `'${stored}': 꿈 칸은 비워 둔다`);
  }
  // 꿈을 적으면 전과 같다
  await page.evaluate(() => goToStep(2));
  await fillAndSubmit(page, { y: '1994', m: '5', d: '17', gender: 'F', job: '디자이너', dream: '내 가게 열기' });
  const g = await seen();
  assert.match(g.mind, /그리고 그대가 적어낸 꿈\.\.\. \[내 가게 열기\]\./, '꿈을 적은 손님의 문장은 그대로');
  assert.ok(!/마음속에 품어 둔 뜻/.test(g.free + g.report), '꿈을 적었으면 빈칸용 말이 나오지 않는다');
  sum = await summary();
  assert.match(sum, /꿈과 팔자[\s\S]*내 가게 열기/, '꿈을 적었으면 요약에 꿈 줄');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("다섯 기운: 합이 100을 넘던 % 줄이 없고, '가장 모자란 기운'은 늘 표에서 가장 적은 기운 — 표만 봐서는 모를 때만 까닭 한 줄이 나온다", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; });
  const r = await page.evaluate(() => {
    let seed = 60; const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed % n; };
    const EL = ['나무', '불', '흙', '쇠', '물'], bad = [], kinds = { hidden: 0, zeros: 0, ones: 0, one: 0 }, samples = {};
    for (let i = 0; i < 90; i++) {
      const y = 1945 + rnd(75), m = 1 + rnd(12), d = 1 + rnd(28), h = rnd(4) === 0 ? -1 : rnd(12);
      document.getElementById('hourSelect').value = String(h); document.getElementById('gender').value = rnd(2) ? 'M' : 'F'; document.getElementById('userDream').value = '';
      calculateSaju(y, m, d, {});
      const who = `${y}-${m}-${d} ${h}`;
      const cells = [...document.querySelectorAll('#ohengList .oheng-item-val')].map(e => parseInt(e.textContent, 10));
      const total = cells.reduce((a, b) => a + b, 0), min = Math.min(...cells), lows = EL.filter((_, j) => cells[j] === min);
      if (cells.length !== 5 || (total !== 8 && total !== 6)) bad.push(who + ' 글자 수 합 ' + total);
      if (/%/.test(document.getElementById('ohengList').innerText)) bad.push(who + ' % 줄');
      const wk = (document.getElementById('glanceCard').innerText.match(/가장 모자란 기운은 (나무|불|흙|쇠|물)/) || [])[1];
      if (!lows.includes(wk)) bad.push(`${who} 모자란 기운 ${wk} ∉ 가장 적은 ${lows}`);
      const n = document.getElementById('ohengNote'), sole = min === 0 && lows.length === 1;
      if (n.hidden !== sole) bad.push(`${who} 한 줄 ${n.hidden ? '숨김' : '보임'} (${cells})`);
      if (n.hidden) { kinds.hidden++; if (n.textContent) bad.push(who + ' 숨긴 줄에 글'); continue; }
      const t = n.innerText, kind = min === 0 ? 'zeros' : lows.length === 1 ? 'one' : 'ones'; kinds[kind]++; samples[kind] = samples[kind] || t;
      if (!t.includes(wk)) bad.push(who + ' 한 줄에 모자란 기운이 없다: ' + t);
      for (const e of lows) if (kind !== 'one' && !t.includes(e)) bad.push(who + ' 가장 적은 기운 ' + e + '가 빠짐: ' + t);
      if (kind === 'zeros' && !/^없는 기운이 .+ (둘|셋|넷)인데, 그 가운데 (나무|불|흙|쇠|물) 기운 사람인 그대에게 가장 요긴한 (나무|불|흙|쇠|물)[을를] 가장 모자란 기운으로 보았소\.$/.test(t)) bad.push(who + ' 문장: ' + t);
      if (kind === 'ones' && !/^.+[이가] 한 글자씩으로 가장 적은데, 그 가운데 (나무|불|흙|쇠|물) 기운 사람인 그대에게 가장 요긴한 (나무|불|흙|쇠|물)[을를] 가장 모자란 기운으로 보았소\.$/.test(t)) bad.push(who + ' 문장: ' + t);
      if (kind === 'one' && !/^(나무|불|흙|쇠|물)[이가] 한 글자뿐이라 다섯 기운 가운데 가장 적소\. 그래서 그대에게 가장 모자란 기운으로 보았소\.$/.test(t)) bad.push(who + ' 문장: ' + t);
      if (/흙가|물가|불가 |쇠이|나무이|흙를|물를|불를|쇠을|나무을/.test(t)) bad.push(who + ' 조사: ' + t);
    }
    return { bad, kinds, samples };
  });
  assert.deepEqual(r.bad, []);
  assert.ok(r.kinds.hidden > 0 && r.kinds.zeros > 0 && r.kinds.ones > 0, '갈래가 골고루 나와야 검사가 된다: ' + JSON.stringify(r.kinds));
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test('긴 문단 숨 고르기: 단락 틈은 글자 없는 빈 틈이고, 문장이 끝난 자리나 줄이 바뀐 자리에만 — 굵은 글씨·속말 안에서는 끊지 않고, 풀이를 다시 내도 겹쳐 쌓이지 않는다', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; });
  const look = () => page.evaluate(() => {
    const gaps = [...document.querySelectorAll('#viewResult .para-gap')], bad = [];
    for (const g of gaps) {
      if (g.textContent !== '' || g.getAttribute('aria-hidden') !== 'true') bad.push('틈에 글자·표시');
      if (g.closest('strong, em, b, i, a, button')) bad.push('굵은 글씨·속말 안에서 끊음');
      const prev = g.previousSibling, next = g.nextSibling;
      const afterBr = prev && prev.nodeType === 1 && prev.tagName === 'BR';
      const afterEnd = prev && prev.nodeType === 3 && /[가-힣)\]][.!?]\s*$/.test(prev.nodeValue);   // 따옴표로 닫힌 속말 뒤("…맞나?" 하는 물음에)는 문장이 이어지므로 끊으면 안 된다
      if (!afterBr && !afterEnd) bad.push('문장 가운데서 끊음: …' + (prev ? prev.textContent.slice(-16) : '') + ' ┃ ' + (next ? next.textContent.slice(0, 12) : ''));
      if (!next || (next.nodeType === 1 && (next.tagName === 'BR' || next.classList.contains('para-gap')))) bad.push('틈 뒤에 글이 없다');
    }
    const h = gaps.length ? gaps[0].getBoundingClientRect().height : 0;
    return { n: gaps.length, bad, h, mind1: document.querySelector('#mindItem1').textContent.replace(/\s+/g, ' ').trim(), per: ['#mindItem1', '#mindItem2', '#animalDesc'].map(s => document.querySelectorAll(s + ' .para-gap').length) };
  });
  await page.evaluate(() => { document.getElementById('hourSelect').value = '6'; document.getElementById('gender').value = 'F'; calculateSaju(1990, 3, 10, {}); goToStep(3); });
  const a = await look();
  assert.ok(a.n >= 6, `단락 틈 ${a.n}개`); assert.deepEqual(a.bad, []);
  assert.ok(a.per[0] >= 1 && a.per[1] >= 1, '속마음 두 카드에 틈: ' + a.per);
  assert.ok(a.h >= 6 && a.h <= 16, `틈 높이 ${a.h}px`);
  // 같은 사람을 다시 풀어도 틈 수·글자가 같다 (겹쳐 쌓이지 않는다)
  await page.evaluate(() => { calculateSaju(1990, 3, 10, {}); });
  const b = await look();
  assert.equal(b.n, a.n); assert.equal(b.mind1, a.mind1);
  // 다른 사람들도
  for (const [y, m, d, h, g] of [[1985, 11, 2, -1, 'M'], [1972, 1, 20, 11, 'F'], [2002, 8, 30, 3, 'M'], [1961, 6, 6, 0, 'F']]) {
    await page.evaluate(([y, m, d, h, g]) => { document.getElementById('hourSelect').value = String(h); document.getElementById('gender').value = g; calculateSaju(y, m, d, {}); }, [y, m, d, h, g]);
    const c = await look(); assert.deepEqual(c.bad, [], `${y}-${m}-${d}`); assert.ok(c.n >= 4, `${y}: 틈 ${c.n}개`);
  }
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

test("대문: '2027 띠별 운세'가 쪽지 묶음 안의 가로로 긴 다섯째 쪽지 — 설명 글이 도장 밑으로 들어가지 않고 가로 넘침이 없다", async () => {
  for (const w of [320, 375, 414]) {
    const { ctx, page } = await openPage(browser, { width: w, height: 700 });
    await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; document.querySelector('.slip-grid').scrollIntoView(); });
    await page.waitForTimeout(100);
    const r = await page.evaluate(() => {
      const grid = document.querySelector('.slip-grid'), kids = [...grid.children], a = grid.querySelector('a.slip-wide.home-2027-link');
      const ar = a.getBoundingClientRect(), gr = grid.getBoundingClientRect(), seal = a.querySelector('.slip-seal').getBoundingClientRect(), desc = a.querySelector('.slip-desc'), title = a.querySelector('.slip-title');
      const range = document.createRange(); range.selectNodeContents(desc); const dr = [...range.getClientRects()], tr = (() => { range.selectNodeContents(title); return range.getBoundingClientRect(); })();
      const cs = getComputedStyle(a), four = kids.slice(0, 4).map(k => k.getBoundingClientRect());
      return { n: kids.length, last: kids[4] === a, href: a.getAttribute('href'), title: title.textContent, desc: desc.textContent, seal: a.querySelector('.slip-seal').textContent,
        span: ar.width / gr.width, below: ar.top >= Math.max(...four.map(f => f.top)), textRight: Math.max(...dr.map(x => x.right), tr.right), sealLeft: seal.left, sealIn: seal.top >= ar.top && seal.bottom <= ar.bottom,
        h: ar.height, deco: cs.textDecorationLine, color: cs.color, bg: cs.backgroundColor, underline: getComputedStyle(title).borderBottomWidth, over: document.documentElement.scrollWidth - innerWidth };
    });
    assert.equal(r.n, 5); assert.ok(r.last, '다섯째 자리'); assert.equal(r.href, '2027/');
    assert.equal(r.title, '2027 띠별 운세'); assert.equal(r.desc, '정미년, 띠마다 좋은 달과 조심할 달을 적어 두었소'); assert.equal(r.seal, '年');
    assert.ok(r.span > 0.97, `${w}px: 두 칸을 다 차지한다 (${r.span.toFixed(2)})`); assert.ok(r.below, '쪽지 넷 아래');
    assert.ok(r.textRight <= r.sealLeft - 2, `${w}px: 글이 도장 밑으로 들어가지 않는다 (글 끝 ${Math.round(r.textRight)} · 도장 ${Math.round(r.sealLeft)})`);
    assert.ok(r.sealIn, '도장이 쪽지 안'); assert.ok(r.h >= 44, '누름 자리');
    assert.equal(r.deco, 'none'); assert.equal(r.underline, '0px', '옛 글 링크의 밑줄이 남지 않는다'); assert.equal(r.bg, 'rgb(227, 179, 65)', '다른 쪽지와 같은 괴황 종이');
    assert.equal(r.over, 0, `${w}px 가로 넘침`);
    assert.deepEqual(page._errors, []);
    await ctx.close();
  }
});
