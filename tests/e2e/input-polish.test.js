// 업데이트 51 (2026-11-22): 입력 화면 다듬기 — 디자인 스킬 점검에서 나온 '안전한 것'이 그대로 있는지.
//   숫자 칸 큰 자판(inputmode)·이름표와 칸 잇기(label for)·칸 안 안내 글씨 대비·음력을 골라도 버튼이 하단 메뉴 위에·알림 뒤 고칠 칸에 커서.
//   글·색·글꼴·높이는 바꾸지 않았다(문구 보존·첫 화면 검사는 text-preservation / input-fold 테스트가 본다).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'); const path = require('path');
const { chromium, openPage, SITE } = require('./helpers');

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

const toInput = page => page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; goToStep(2); document.getElementById('moreFields').open = false; });

test('숫자 칸은 큰 숫자 자판(inputmode), 이름표는 칸과 이어지고(label for), 이름 없는 고르기 칸이 없다', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await toInput(page);
  const r = await page.evaluate(() => {
    const q = id => document.getElementById(id);
    const named = el => !!(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || document.querySelector(`label[for="${el.id}"]`) || el.closest('label'));
    return {
      modes: ['year', 'month', 'day'].map(id => q(id).getAttribute('inputmode') + '/' + q(id).type),
      fors: [...document.querySelectorAll('#viewInput label.form-label')].map(l => l.getAttribute('for')),
      spans: document.querySelectorAll('#viewInput span.form-label').length,
      unnamed: [...document.querySelectorAll('#viewInput input, #viewInput select')].filter(el => !named(el)).map(el => el.id),
      labelText: document.querySelector('#viewInput label[for="year"]').textContent.trim(),
    };
  });
  assert.deepEqual(r.modes, ['numeric/number', 'numeric/number', 'numeric/number']);
  assert.deepEqual(r.fors, ['year', 'hourSelect', 'userJob', 'userMajor', 'userHobby', 'userDream']);
  assert.equal(r.spans, 0);
  assert.deepEqual(r.unnamed, [], '이름 없는 칸');
  assert.equal(r.labelText, '태어난 날 (생년월일)');   // 글은 그대로
  // 이름표를 누르면 그 칸에 커서가 간다
  await page.click('#viewInput label[for="year"]');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'year');
  await ctx.close();
});

test('칸 안 안내 글씨가 읽을 만큼 진하다(대비 4.5:1 이상) — 새 색 없이 먹-연(--ink-soft)', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await toInput(page);
  const r = await page.evaluate(() => {
    const el = document.getElementById('year');
    const ph = getComputedStyle(el, '::placeholder');
    // 업데이트 54: 칸 바탕이 투명(밑줄 칸)이라, 실제로 뒤에 깔린 바탕(종이 카드)을 찾아 잰다
    let bg = 'rgba(0, 0, 0, 0)'; for (let e = el; e && /rgba\(0, 0, 0, 0\)|transparent/.test(bg); e = e.parentElement) bg = getComputedStyle(e).backgroundColor;
    const rgb = s => s.match(/[\d.]+/g).map(Number);
    const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const B = rgb(bg), F = rgb(ph.color), a = (F[3] === undefined ? 1 : F[3]) * parseFloat(ph.opacity || '1');
    const mix = F.slice(0, 3).map((v, i) => v * a + B[i] * (1 - a));
    const L1 = lum(mix), L2 = lum(B);
    return { ratio: (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05), color: ph.color, ink: getComputedStyle(document.documentElement).getPropertyValue('--ink-soft').trim() };
  });
  assert.ok(r.ratio >= 4.5, `안내 글씨 대비 ${r.ratio.toFixed(2)}:1`);
  assert.equal(r.color, 'rgb(102, 96, 88)', '색은 맑은 한지 위의 먹-연(--text-ink-muted #666058, 업데이트 60 — 전: --ink-soft #5B4E42)');
  await ctx.close();
});

test("'음력'을 골라 윤달 줄이 생겨도, 어중간한 화면 높이에서도 '무료 풀이 보기'가 하단 메뉴 위에 다 보인다", async () => {
  for (const [w, h, lunar] of [[360, 640, true], [375, 812, true], [320, 568, true], [360, 610, false], [360, 770, false], [375, 762, false], [360, 640, false]]) {
    const { ctx, page } = await openPage(browser, { width: w, height: h });
    await toInput(page);
    if (lunar) await page.selectOption('#calendarType', 'lunar');
    await page.waitForTimeout(100);
    const r = await page.evaluate(() => {
      const b = document.querySelector('#viewInput .btn-submit').getBoundingClientRect();
      const t = document.getElementById('tabBar').getBoundingClientRect();
      return { top: b.top, bottom: b.bottom, tab: t.top, sy: scrollY, leap: !document.getElementById('leapWrap').hidden };
    });
    assert.equal(r.leap, lunar);
    assert.ok(r.top >= 0 && r.bottom <= r.tab, `${w}×${h}${lunar ? ' 음력' : ''}: 버튼 ${Math.round(r.top)}~${Math.round(r.bottom)}, 하단 메뉴 ${Math.round(r.tab)}`);
    await ctx.close();
  }
});

test('알림을 닫으면 고칠 칸에 커서가 간다 (알림 문장은 그대로)', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await toInput(page);
  await page.fill('#year', '1990');
  await page.evaluate(() => submitAndGoToResult());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'month');
  await page.fill('#month', '2'); await page.fill('#day', '30');
  await page.evaluate(() => submitAndGoToResult());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'day');
  await page.fill('#month', '13');
  await page.evaluate(() => submitAndGoToResult());
  assert.equal(await page.evaluate(() => document.activeElement.id), 'month');
  assert.deepEqual(page._alerts, ['생년월일을 온전히 대지 않으면 등 뒤의 그림자를 벗겨낼 수 없소!', '존재하지 않는 날짜(예: 2월 30일 등)요. 올바른 생년월일을 확인하고 다시 적으시오!', '올바른 생월과 생일을 고하시오!']);
  await ctx.close();
});

test('휴대폰 느낌: hover는 마우스 기기에서만, 두 번 눌러 확대 막기, 화면 전환 스크롤은 미끄러지지 않는다', () => {
  const css = fs.readFileSync(path.join(path.dirname(SITE), 'css/style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/^\.btn-main:hover/m.test(css), '주 버튼 hover가 @media (hover: hover) 밖에 있다');
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\) \{ \.btn-main:hover/);
  assert.match(css, /button, a, summary, label, select, input \{ touch-action: manipulation; \}/);
  assert.ok(!/user-scalable\s*=\s*no|maximum-scale/.test(fs.readFileSync(SITE, 'utf8')), '손가락 확대를 막으면 안 된다');
  const js = fs.readFileSync(path.join(path.dirname(SITE), 'js/app.js'), 'utf8');
  assert.ok(!/window\.scrollTo\(\{[^}]*smooth/.test(js), '화면 전환 스크롤은 바로');
});

// ── 대문 (같은 업데이트 51) ──────────────────────────────────────────────
test('대문: 좁은 폰(320·344)에서 쪽지 설명 글이 도장 밑으로 들어가지 않고, 가로 넘침이 없다', async () => {
  for (const w of [320, 344]   /* 360부터는 실제 글꼴에서 겹치지 않는다(테스트는 글꼴을 막아 글자가 더 넓다) */) {
    const { ctx, page } = await openPage(browser, { width: w, height: 700 });
    await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; });
    const r = await page.evaluate(() => {
      const overlaps = [...document.querySelectorAll('#viewLanding .slip')].filter(s => {
        const d = s.querySelector('.slip-desc'), seal = s.querySelector('.slip-seal').getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(d);
        return [...range.getClientRects()].some(c => c.right > seal.left + 1 && c.bottom > seal.top + 1 && c.left < seal.right && c.top < seal.bottom);
      }).length;
      return { overlaps, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
    });
    assert.equal(r.overlaps, 0, `${w}px: 도장에 가린 쪽지 ${r.overlaps}장`);
    assert.ok(r.sw <= r.cw, `${w}px: 가로 넘침`);
    await ctx.close();
  }
});

test('대문: 페이지 맨 끝(사업자 정보)이 하단 메뉴에 붙지 않고, 작은 누름 자리가 넓어졌고, 꺼진 이벤트 띠는 처음부터 숨김', async () => {
  const html = fs.readFileSync(SITE, 'utf8');
  assert.match(html, /<p class="event-strip sale-event-badge" style="display:none">/);
  assert.match(html, /class="spirit-portrait-img" width="800" height="800" fetchpriority="high"/);
  for (const w of [320, 375, 414]) {
    const { ctx, page } = await openPage(browser, { width: w, height: 700 });
    await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; window.scrollTo(0, document.body.scrollHeight); });
    await page.waitForTimeout(100);
    const r = await page.evaluate(() => {
      const hit = (el, pseudo) => { const b = el.getBoundingClientRect(); const c = getComputedStyle(el, pseudo); const ext = pseudo && c.content !== 'none' ? -(parseFloat(c.top) || 0) - (parseFloat(c.bottom) || 0) : 0; return b.height + ext; };
      return {
        gap: document.getElementById('tabBar').getBoundingClientRect().top - document.getElementById('footerBiz').getBoundingClientRect().bottom,
        link2027: document.querySelector('.home-2027-link').getBoundingClientRect().height,
        topbar: hit(document.querySelector('#viewLanding .home-topbar-link'), '::before'),
        footer: hit(document.querySelector('.footer-links a'), '::before'),
        strip: getComputedStyle(document.querySelector('.event-strip')).display,
      };
    });
    assert.ok(r.gap >= 10, `${w}px: 맨 끝 줄과 하단 메뉴 사이 ${Math.round(r.gap)}px`);
    assert.ok(r.link2027 >= 43, `${w}px: 2027 링크 누름 자리 ${r.link2027}`);
    assert.ok(r.topbar >= 44, `${w}px: 설화록 단추 누름 자리 ${r.topbar}`);
    assert.ok(r.footer >= 36, `${w}px: 바닥글 링크 누름 자리 ${r.footer}`);
    assert.equal(r.strip, 'none');
    await ctx.close();
  }
});

test('대문: 설화록을 닫자마자 다시 열어도 그대로 열려 있다', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; openHanjiScroll(); closeHanjiScroll(); openHanjiScroll(); });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('hanjiScrollModal')).display), 'flex');
  await page.evaluate(() => closeHanjiScroll()); await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('hanjiScrollModal')).display), 'none');
  await ctx.close();
});

// ── 업데이트 54 (2026-11-25 대표님 "A안으로"): 입력 화면 '한지 서식' — 빛 번짐·광택·동그라미·둥근 칸을 걷어낸 모습이 그대로인지
test("입력 화면 A안: 칸은 밑줄만, 사진은 빛나는 동그라미가 아니고, 버튼은 광택·빛 번짐 없는 주사색, 하단 메뉴는 상자 없이 글자만", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await toInput(page);
  const r = await page.evaluate(() => {
    const cs = (sel, pseudo) => getComputedStyle(document.querySelector(sel), pseudo);
    const y = cs('#year'), av = cs('#viewInput .gaze-avatar-box'), bt = cs('#viewInput .btn-submit'), card = cs('#viewInput .card'), seal = cs('#tabBar .tab-item.active .tab-seal'), back = cs('#viewInput .btn-nav-back');
    return { inputBg: y.backgroundColor, inputTop: y.borderTopWidth, inputBottom: y.borderBottomWidth, inputRadius: y.borderTopLeftRadius,
      avatarRadius: av.borderTopLeftRadius, avatarShadow: av.boxShadow, btnImg: bt.backgroundImage, btnBg: bt.backgroundColor, btnShadow: bt.boxShadow, btnAfter: cs('#viewInput .btn-submit', '::after').display,
      cardImg: card.backgroundImage, sealBorder: seal.borderTopWidth, sealBg: seal.backgroundColor, sealColor: seal.color, backBg: back.backgroundColor, backRadius: back.borderTopLeftRadius,
      photo: document.querySelector('#viewInput .gaze-avatar-img').getAttribute('src'), speech: document.querySelector('#viewInput .gaze-speech').textContent.replace(/\s+/g, ' ').trim() };
  });
  assert.equal(r.inputBg, 'rgba(0, 0, 0, 0)'); assert.equal(r.inputTop, '0px'); assert.equal(r.inputBottom, '1px'); assert.equal(r.inputRadius, '0px');
  assert.equal(r.avatarRadius, '0px'); assert.equal(r.avatarShadow, 'none', '금색 테두리');   // 업데이트 56: 네모 초상 → 화면 위 가로 띠
  assert.equal(r.btnImg, 'none', '버튼 광택(그라데이션)'); assert.equal(r.btnBg, 'rgb(168, 42, 32)'); assert.equal(r.btnShadow, 'none', '버튼 빛 번짐'); assert.equal(r.btnAfter, 'none', '버튼 안쪽 금 실선');
  assert.equal(r.cardImg, 'none'); assert.equal(r.sealBorder, '0px'); assert.equal(r.sealBg, 'rgba(0, 0, 0, 0)'); assert.equal(r.sealColor, 'rgb(227, 179, 65)');
  assert.equal(r.backBg, 'rgba(0, 0, 0, 0)'); assert.equal(r.backRadius, '0px');
  assert.equal(r.photo, 'mung.jpg', '벽사견 사진은 그대로');
  assert.equal(r.speech, '"문턱에 발을 디뎠구려. 그대 숨소리가 들리오. 생년월일과 가슴속 천명(天命)을 오롯이 적어 내시오."', '벽사견 말은 그대로');
  // 칸을 누르면 밑줄이 주사색으로
  await page.focus('#month');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('month')).borderBottomColor), 'rgb(168, 42, 32)');
  await ctx.close();
});

// ── 업데이트 56 (2026-12-01 대표님 "입력창 디자인 너무 밋밋하다" → "가안으로"): 벽사견 사진을 화면 맨 위 가로 띠로 크게
test("입력 화면 가안: 벽사견 사진이 화면 맨 위에 끝에서 끝까지, 아래는 어둠에 녹고, 말·'설화 읽기'·종이가 그 아래로 — 가로 넘침 없이", async () => {
  for (const [w, h] of [[375, 667], [320, 568], [414, 736], [1440, 900]]) {
    const { ctx, page } = await openPage(browser, { width: w, height: h });
    await toInput(page);
    const r = await page.evaluate(() => {
      const g = s => document.querySelector(s).getBoundingClientRect();
      const av = g('#viewInput .gaze-avatar-box'), sp = g('#viewInput .gaze-speech'), card = g('#viewInput .card'), back = g('#viewInput .btn-nav-back'), bt = g('#viewInput .btn-submit'), tab = g('#tabBar');
      const cs = getComputedStyle(document.querySelector('#viewInput .gaze-avatar-box'));
      const img = document.querySelector('#viewInput .gaze-avatar-img');
      return { vw: document.documentElement.clientWidth, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        av: [av.left, av.top, av.width, av.height].map(Math.round), mask: cs.maskImage || cs.webkitMaskImage, spTop: Math.round(sp.top), spBottom: Math.round(sp.bottom), cardTop: Math.round(card.top),
        backIn: back.top >= av.top && back.bottom <= av.bottom && back.right <= av.right + 1, backH: Math.round(back.height),
        slack: Math.round(tab.top - bt.bottom), src: img.getAttribute('src'), alt: img.getAttribute('alt'), fit: getComputedStyle(img).objectFit };
    });
    const tag = `${w}×${h}`;
    assert.equal(r.over, 0, tag + ' 가로 넘침');
    assert.equal(r.av[1], 0, tag + ' 사진이 화면 맨 위에서 시작');
    if (w <= 496) { assert.equal(r.av[0], 0, tag + ' 사진이 왼쪽 끝부터'); assert.equal(r.av[2], r.vw, tag + ' 사진이 오른쪽 끝까지'); }
    else assert.equal(r.av[2], 496, tag + ' 넓은 화면은 가운데 기둥 폭');
    assert.ok(r.av[3] >= 84 && r.av[3] <= 170, tag + ' 사진 띠 높이 ' + r.av[3]);
    assert.match(r.mask, /linear-gradient/, tag + ' 사진 아래가 어둠에 녹음');
    assert.ok(r.spTop < r.av[1] + r.av[3] && r.spBottom > r.av[1] + r.av[3] - 6, tag + ' 벽사견 말이 사진 끝자락에 걸쳐 이어짐');
    assert.ok(r.cardTop >= r.spBottom, tag + ' 종이는 말 아래');
    assert.ok(r.backIn, tag + " '설화 읽기'가 사진 오른쪽 위 안에");
    assert.ok(r.slack >= 8, tag + ' 버튼이 하단 메뉴 위 ' + r.slack);
    assert.equal(r.src, 'mung.jpg'); assert.equal(r.alt, '응시하는 벽사신견'); assert.equal(r.fit, 'cover');
    await ctx.close();
  }
});

// ── 업데이트 58 (2026-12-02 대표님 "결제 제외하고 나머지 수정 바로"): 대문·결과 화면의 단추도 입력 화면과 같은 말씨로 — 결제 쪽은 그대로
test("대문·결과: 주 버튼은 광택·빛 번짐 없는 주사색, 돌아가기·'설화록'은 밑줄 글 링크, 결제 버튼·구매 바도 같은 모습", async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; });
  const cs = (sel, pseudo) => page.evaluate(([sel, pseudo]) => { const el = document.querySelector(sel); if (!el) return null; const c = getComputedStyle(el, pseudo || null); return { img: c.backgroundImage, bg: c.backgroundColor, shadow: c.boxShadow, radius: c.borderTopLeftRadius, bt: c.borderTopWidth, bb: c.borderBottomWidth, display: c.display, text: el.textContent.trim() }; }, [sel, pseudo]);
  const start = await cs('#viewLanding .btn-main'), startAfter = await cs('#viewLanding .btn-main', '::after'), lore = await cs('.home-topbar-link'), teaser = await cs('.landing-teaser-box');
  assert.equal(start.img, 'none', '대문 버튼 광택'); assert.equal(start.bg, 'rgb(168, 42, 32)'); assert.equal(start.shadow, 'none', '대문 버튼 빛 번짐'); assert.equal(start.radius, '4px'); assert.equal(startAfter.display, 'none', '안쪽 금 실선');
  assert.match(start.text, /^벽사 사주 풀이 시작하기/, '버튼 글은 그대로');   // 뒤의 ➔는 화면에서 감추는 글자
  assert.equal(lore.bt, '0px'); assert.equal(lore.bb, '1px'); assert.equal(lore.radius, '0px'); assert.equal(lore.text, '설화록');
  assert.equal(teaser.img, 'none'); assert.equal(teaser.radius, '2px');
  // 결과 화면
  await page.evaluate(() => { calculateSaju(1990, 3, 10, {}); goToStep(3); }); await page.waitForTimeout(300);
  const back = await cs('#viewResult > .btn-nav-back'), share = await cs('#viewResult .result-share-link'), shareBtn = await cs('#shareCard .btn-action'), card = await cs('#viewResult .character-card'), title = await page.evaluate(() => getComputedStyle(document.querySelector('#viewResult .section-title')).textShadow);
  assert.equal(back.bg, 'rgba(0, 0, 0, 0)'); assert.equal(back.bt, '0px'); assert.equal(back.bb, '1px'); assert.equal(back.radius, '0px'); assert.equal(back.text, '← 사주 다시 적기');
  assert.equal(share.bg, 'rgba(0, 0, 0, 0)'); assert.equal(share.bb, '1px'); assert.equal(share.radius, '0px'); assert.equal(share.text, '저장 · 공유');   // 업데이트 61: 큰 상자 → 밑줄 글 링크
  assert.equal(shareBtn.radius, '4px'); assert.equal(card.radius, '4px'); assert.equal(title, 'none', '제목 글씨 번짐');
  const hit = await page.evaluate(() => { const b = document.querySelector('#viewResult > .btn-nav-back'); const r = b.getBoundingClientRect(); const a = getComputedStyle(b, '::before'); return r.height - 2 * parseFloat(a.top); });
  assert.ok(hit >= 44, '돌아가기 누름 자리 ' + hit);
  // 업데이트 59 (대표님 "네, 맞춰 줘"): 구매 바 버튼·결제 버튼도 평평한 주사색 — 모양만, 글은 그대로
  const buy = await cs('#buyBar .buy-bar-btn'), pay = await cs('.btn-pay');
  assert.equal(buy.img, 'none'); assert.equal(buy.bg, 'rgb(168, 42, 32)'); assert.equal(buy.shadow, 'none'); assert.equal(buy.radius, '4px'); assert.equal(buy.text, '봉인 풀기');
  assert.equal(pay.img, 'none'); assert.equal(pay.bg, 'rgb(168, 42, 32)'); assert.equal(pay.radius, '4px');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});


// ── 업데이트 59 (2026-12-02): 업데이트 58의 주 버튼 규칙이 카카오페이 버튼까지 붉게 칠해 붉은 바탕에 붉은 글씨(대비 1.4:1)가 됐었다 — 다시 생기지 않게
test('결제창: 카드·카카오페이 버튼과 구매 바 버튼의 글씨가 제 바탕 위에서 또렷하다(대비 4.5 이상), 카카오페이는 한지 바탕 테두리 버튼', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await page.evaluate(() => { const m = document.getElementById('introGateModal'); if (m) m.style.display = 'none'; calculateSaju(1990, 3, 10, {}); goToStep(3); PAYMENT.mode = 'portone'; renderPaymentMode(); openPaymentModal(); });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const L = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const one = sel => { const el = document.querySelector(sel); const c = getComputedStyle(el); const a = L(c.color), b = L(c.backgroundColor); return { shown: c.display !== 'none', color: c.color, bg: c.backgroundColor, img: c.backgroundImage, border: c.borderTopWidth + ' ' + c.borderTopColor, contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), text: el.textContent.trim() }; };
    return { pay: one('#payButton'), kakao: one('#payKakaoButton'), buy: one('#buyBar .buy-bar-btn'), bundle: one('.btn-pay.btn-pay-bundle'), agree: !!document.getElementById('payAgree'), onclick: document.getElementById('payButton').getAttribute('onclick') + ' / ' + document.getElementById('payKakaoButton').getAttribute('onclick') };
  });
  for (const k of ['pay', 'kakao', 'buy', 'bundle']) { assert.ok(r[k].contrast >= 4.5, `${k} 글씨 대비 ${r[k].contrast.toFixed(2)} (${r[k].color} / ${r[k].bg})`); assert.equal(r[k].img, 'none', k + ' 광택'); }
  assert.ok(r.kakao.shown, '카카오페이 버튼이 보여야 한다(스위치 켜짐)');
  assert.equal(r.kakao.bg, 'rgb(246, 240, 230)', '카카오페이 버튼은 한지 바탕(업데이트 60: 결제창은 맑은 한지 #F6F0E6)'); assert.equal(r.kakao.color, 'rgb(134, 31, 23)'); assert.match(r.kakao.border, /^1(\.5)?px rgb\(168, 42, 32\)$/);   // 1.5px 테두리(배율 1 화면에서는 1px로 계산됨)
  assert.match(r.kakao.text, /^카카오페이로 [\d,]+원 결제하기$/); assert.match(r.pay.text, /^카드 · 간편결제로 [\d,]+원 결제하기$/);   // 업데이트 62: 첫 버튼에 결제 수단을 적음(원래 '○원 결제하고 봉인 풀기')
  assert.ok(r.agree, '결제 동의 칸'); assert.equal(r.onclick, "startPayment() / startPayment('kakaopay')", '결제 버튼이 부르는 것은 그대로');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});

// ── 업데이트 60 (2026-12-11 대표님이 붙여 주신 개선안 0번 '색감 마감 — 현재 테마 유지, 3곳만 정돈')
test('색감 마감: 밤 바탕 위 본문 글씨는 밝게, 입력 카드·결제창은 맑은 한지(그을음·결 없이)·가는 먹선 — 결과 카드와 상표 색은 그대로', async () => {
  const { ctx, page } = await openPage(browser, { width: 375, height: 667 });
  await toInput(page);
  const css = (sel, prop, pseudo) => page.evaluate(([sel, prop, pseudo]) => { const el = document.querySelector(sel); return el ? getComputedStyle(el, pseudo || null)[prop] : null; }, [sel, prop, pseudo]);
  // 입력 카드: 맑은 한지 + 가는 먹선, 글씨는 먹색
  assert.equal(await css('#viewInput .card', 'backgroundColor'), 'rgb(246, 240, 230)');
  assert.equal(await css('#viewInput .card', 'backgroundImage'), 'none');
  assert.equal(await css('#viewInput .card', 'borderTopColor'), 'rgba(35, 33, 30, 0.14)');
  assert.equal(await css('#year', 'color'), 'rgb(35, 33, 30)');
  assert.equal(await css('#viewInput .form-label', 'color'), 'rgb(102, 96, 88)');
  assert.equal(await css('#viewInput .btn-submit', 'backgroundColor'), 'rgb(168, 42, 32)', '주사색(상표 색)은 그대로');
  // 결과 화면: 밤 바탕 위 본문은 밝게, 그을린 한지 카드는 그대로
  await page.evaluate(() => { calculateSaju(1990, 3, 10, {}); goToStep(3); PAYMENT.mode = 'portone'; renderPaymentMode(); }); await page.waitForTimeout(300);
  assert.equal(await css('#animalDesc', 'color'), 'rgb(226, 220, 210)', '첫 카드 본문');
  assert.equal(await css('.paywall-empathy-box', 'color'), 'rgb(226, 220, 210)', '결제 안내 글');
  assert.equal(await css('#daeunCard', 'backgroundColor'), 'rgb(230, 214, 179)', '결과의 한지 카드는 손대지 않음');
  assert.match(await css('#daeunCard', 'backgroundImage'), /url\(/, '결과 카드의 한지 결은 그대로');
  assert.equal(await css('#tabBar .tab-item.active .tab-seal', 'color'), 'rgb(227, 179, 65)', '괴황(상표 색)은 그대로');
  // 결제창: 맑은 한지, 그을린 귀퉁이·결 없음, 안쪽 상자는 한 톤 짙은 한지
  await page.evaluate(() => openPaymentModal()); await page.waitForTimeout(300);
  assert.equal(await css('#paymentModal .modal-box', 'backgroundColor'), 'rgb(246, 240, 230)');
  assert.equal(await css('#paymentModal .modal-box', 'backgroundImage'), 'none');
  assert.equal(await css('#paymentModal .modal-box', 'display', '::before'), 'none', '그을린 귀퉁이');
  assert.equal(await css('#paymentModal .product-info', 'backgroundColor'), 'rgb(237, 229, 215)');
  assert.equal(await css('#paymentModal .pay-agree', 'backgroundColor'), 'rgb(237, 229, 215)');
  assert.equal(await css('#paymentModal .pay-actions', 'backgroundImage'), 'none');
  // 결제창의 작은 글씨·붉은 글씨가 제 바탕 위에서 또렷한지(전: '환불 안내 보기'·'(필수)'가 4.45)
  const low = await page.evaluate(() => {
    const parse = c => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const over = (t, u) => ({ r: t.r * t.a + u.r * (1 - t.a), g: t.g * t.a + u.g * (1 - t.a), b: t.b * t.a + u.b * (1 - t.a), a: 1 });
    const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) st.push(c); if (c.a === 1) break; } let base = { r: 246, g: 240, b: 230, a: 1 }; for (let i = st.length - 1; i >= 0; i--) base = over(st[i], base); return base; };
    const out = [];
    for (const sel of ['#paymentModal .payment-notice', '#paymentModal .payment-notice a', '#paymentModal .pay-agree span', '#paymentModal .pay-agree strong', '#paymentModal .product-info dt', '#paymentModal .product-info dd', '#paymentModal .btn-close']) {
      const el = document.querySelector(sel); const fg = parse(getComputedStyle(el).color), bg = bgOf(el); const L1 = lum(over(fg, bg)), L2 = lum(bg);
      const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); if (cr < 4.5) out.push(sel + ' ' + cr.toFixed(2));
    }
    return out;
  });
  assert.deepEqual(low, [], '결제창에서 대비 4.5 미만인 글씨');
  assert.deepEqual(page._errors, []);
  await ctx.close();
});
