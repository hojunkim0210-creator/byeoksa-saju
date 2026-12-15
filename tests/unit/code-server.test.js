// 무료 코드 이벤트 서버(functions/api/code.js) 검사 (업데이트 45, 2026-11-10 — 카카오페이와 함께 켤 때까지 꺼 둠)
//   코드 원문은 저장소에 없으므로(marketing/이벤트_코드_명단.md, 깃 제외) 확인·사용 기록은 시험용 지문으로 본다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const load = f => import(pathToFileURL(path.resolve(__dirname, '../../functions', f)).href);
const kv = () => { const m = new Map(); return { m, get: async k => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); } }; };
// 브라우저가 우리 화면에서 보내는 요청처럼 Origin 을 붙인다 (업데이트 47). 빼려면 { Origin: null }
const hdr = h => Object.fromEntries(Object.entries({ 'Content-Type': 'application/json', Origin: 'https://byeoksa.com', ...h }).filter(([, v]) => v !== null));
const post = (body, headers = {}) => new Request('https://byeoksa.com/api/code', { method: 'POST', headers: hdr(headers), body });

// 업데이트 55 (2026-12-01 대표님 "싹다 지금 바로 진행"): 카카오페이와 같은 날 이벤트를 켰다. 끌 때는 EVENT_ON = false 로 되돌리고 이 검사도 되돌린다.
test('켜져 있다(EVENT_ON true): 명단에 없는 코드는 404 WRONG — 스위치를 끄면(on: false) 어떤 코드도 받지 않고 503 OFF', async () => {
  const C = await load('api/code.js');
  assert.equal(C.EVENT_ON, true);
  const store = kv();
  const r = await C.onRequestPost({ request: post(JSON.stringify({ code: 'ABCD-EFGH-JKLM' })), env: { COUNTS: store } });
  assert.equal(r.status, 404);
  assert.deepEqual(await r.json(), { status: 'WRONG' });
  assert.equal(store.m.size, 0, '틀린 코드는 장부에 아무것도 남기지 않는다');
  assert.deepEqual(await C.redeem('ABCD-EFGH-JKLM', { kv: kv(), on: false }), [503, { status: 'OFF' }]);
  const noKv = await C.onRequestPost({ request: post(JSON.stringify({ code: 'ABCD-EFGH-JKLM' })), env: {} });
  assert.equal(noKv.status, 503, '장부(COUNTS)가 안 붙어 있으면 받지 않는다');
});

test('지문 목록: 18개(선착순 15 + 예비 3), 모두 64자리 16진수, 소금은 32자리', async () => {
  const C = await load('api/code.js');
  assert.equal(C.CODE_HASHES.size, 18);
  for (const h of C.CODE_HASHES) assert.match(h, /^[0-9a-f]{64}$/);
  assert.match(C.SALT, /^[0-9a-f]{32}$/);
});

test('맞는 코드는 한 번만 — 두 번째는 USED, 틀린 코드·짧은 코드는 WRONG, 대소문자·하이픈·띄어쓰기는 상관없다', async () => {
  const C = await load('api/code.js');
  const salt = 'test-salt';
  const h = await C.codeHash(C.normalizeCode('TEST-CODE-2345'), salt);
  const store = kv();
  const opt = { kv: store, hashes: new Set([h]), on: true, salt };
  assert.deepEqual(await C.redeem('test code 2345', opt), [200, { status: 'OK' }]);
  assert.deepEqual(await C.redeem('TEST-CODE-2345', opt), [409, { status: 'USED' }]);
  assert.deepEqual(await C.redeem('TEST-CODE-2346', opt), [404, { status: 'WRONG' }]);
  assert.deepEqual(await C.redeem('TEST-2345', opt), [404, { status: 'WRONG' }]);
  assert.equal(store.m.size, 1);
  assert.ok([...store.m.keys()].every(k => k === `code:${h}`), "사용 기록은 'code:지문' 이름 하나뿐 (손님 정보 없음)");
  assert.deepEqual(await C.redeem('TEST-CODE-2345', { ...opt, kv: null }), [503, { status: 'OFF' }], '장부가 없으면 한 번만 쓰게 할 수 없으니 받지 않는다');
  const broken = { get: async () => { throw new Error('kv'); }, put: async () => {} };
  assert.deepEqual(await C.redeem('TEST-CODE-2345', { ...opt, kv: broken }), [503, { status: 'OFF' }], "장부 오류는 '틀린 코드'라고 하지 않는다");
});

test('다른 사이트·밖에서 직접 보낸 요청은 403(업데이트 47), 잘못된 몸통은 400', async () => {
  const C = await load('api/code.js');
  const a = await C.onRequestPost({ request: post(JSON.stringify({ code: 'ABCD-EFGH-JKLM' }), { Origin: 'https://evil.example' }), env: { COUNTS: kv() } });
  assert.equal(a.status, 403);
  const n = await C.onRequestPost({ request: post(JSON.stringify({ code: 'ABCD-EFGH-JKLM' }), { Origin: null }), env: { COUNTS: kv() } });
  assert.equal(n.status, 403, 'Origin·Referer 표시가 없는 요청(주소를 직접 두드림)');
  const b = await C.onRequestPost({ request: post('not json'), env: { COUNTS: kv() } });
  assert.equal(b.status, 400);
  const c = await C.onRequestPost({ request: post(JSON.stringify({ code: 12345 })), env: { COUNTS: kv() } });
  assert.equal(c.status, 400);
});

test("숫자 세기: '무료 코드로 엶'(codeopen) 단계를 받고, 대표님 숫자 페이지에 칸이 있다", async () => {
  const { EVENTS } = await load('api/count.js');
  assert.ok(EVENTS.includes('codeopen'));
  const N = await load('numbers.js');
  assert.equal(N.LABELS.codeopen, '무료 코드로 엶');
  assert.match(N.renderPage([{ day: '2026-11-10', visit: 5, codeopen: 2 }]), /무료 코드로 엶/);
});

test('이벤트를 켠 동안 약관·개인정보에 무료 코드 안내가 보인다 (업데이트 55) — 조건(한 번·만 19세 이상·환불 대상 아님)과 사용 기록 줄, 이용 횟수 줄, 시행일', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../site/legal.html'), 'utf8');
  const visible = src.replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(/무료 코드 이벤트\(운영자가 이벤트를 여는 동안만\)/.test(visible), '약관 제3조 안내');
  assert.ok(/코드 하나에 한 번/.test(visible) && /만 19세 이상만 참여할 수 있으며/.test(visible) && /환불 대상이 아닙니다/.test(visible));
  assert.ok(/무료 코드 사용 기록/.test(visible), '개인정보 표의 사용 기록 줄');
  assert.ok(/무료 코드로 연 횟수/.test(visible), '이용 횟수 줄');
  assert.equal((visible.match(/시행일: 2026년 12월 1일 /g) || []).length, 1, '약관 시행일'); assert.equal((visible.match(/시행일: 2026년 12월 15일 /g) || []).length, 1, '개인정보처리방침 시행일(업데이트 63: 이용 횟수 설명 문구)');
  assert.ok(/카카오페이 등 간편결제 포함/.test(visible), '결제 설명의 간편결제 한 줄');
  assert.ok(!/부적/.test(visible.replace(/개운부/g, '')), "약관에 '부적'을 쓰지 않는다");
});
