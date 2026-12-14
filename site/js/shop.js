/**
 * 벽사신견 유료 상품: 신년운세 · 궁합 상세 리포트 (+ 대문 '벽사견의 비방 보따리' 진열). 소원 부적은 2026-10-19 카드사 심사(부적 상품 불가)로 판매 중단
 * - 계산은 SajuCore, 공용 도우미(josa·getPersona·EL_KO 등)와 결제(purchase·priceFor 등)는 app.js 것을 쓴다.
 * - 문장은 반말 벽사견 말투, 개 소리 추임새 없음. 효과를 장담하지 않는다(오락 콘텐츠).
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const X = window.BYEOKSA_EXTRAS;
  const hash = s => SajuCore.hashSeed(s);
  const pickBy = (arr, seed) => arr[seed % arr.length];
  const EL_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
  const REMEDY = k => ELEMENT_REMEDIES[k];
  const sp = n => ((window.BYEOKSA_PHRASES && window.BYEOKSA_PHRASES.sp) ? window.BYEOKSA_PHRASES.sp(n) : n);   // 십신 → 쉬운 말(용어는 괄호), extras.js 와 같은 것

  /** 신년운세 대상 해: 9월부터는 다음 해 */
  function targetYear() { const d = new Date(); return d.getMonth() + 1 >= 9 ? d.getFullYear() + 1 : d.getFullYear(); }
  function personKeyOf(p) { return hash(`${p.y}-${p.m}-${p.d}-${p.hour}-${p.gender}`).toString(36); }

  // ─────────────────────────────────────────────────────────────────────
  // 달의 기운: 그 달 월주가 내 일간·일지와 맺는 관계
  // ─────────────────────────────────────────────────────────────────────
  const MONTH_PTS = { '정재': 14, '정관': 12, '정인': 12, '식신': 12, '편재': 8, '편인': 5, '비견': 4, '상관': 1, '겁재': -5, '편관': -7 };

  /** 양력 y년 m월의 월주 (그달 20일 기준 — 절입(4~8일) 뒤라 그 달 기운이 확실하다) */
  function monthPillar(y, m) {
    const p = calculateFourPillars(y, m, 20, null);
    return { y, m, stemIdx: p.mStemIdx, branchIdx: p.mBranchIdx };
  }

  function monthFortune(sj, mp) {
    const dS = sj.pillars.dStemIdx, dB = sj.pillars.dBranchIdx;
    const sipsin = getSipsin(dS, mp.stemIdx);
    const rel = SajuCore.branchRelation(dB, mp.branchIdx);
    const fill = (STEMS[mp.stemIdx].el === sj.ps.weakKey ? 1 : 0) + (BRANCHES[mp.branchIdx].el === sj.ps.weakKey ? 1 : 0);
    let score = 58 + MONTH_PTS[sipsin] + (rel.yukhap ? 9 : 0) + (rel.samhap ? 5 : 0) - (rel.chung ? 11 : 0) + fill * 5;
    score += (hash(`${sj.ilju}|${mp.y}-${mp.m}`) % 5) - 2;
    return { ...mp, sipsin, rel, fill, score: Math.max(32, Math.min(96, score)),
      ganji: STEMS[mp.stemIdx].char + BRANCHES[mp.branchIdx].char, ganjiHanja: STEMS[mp.stemIdx].hanja + BRANCHES[mp.branchIdx].hanja };
  }

  /** 앞으로 12달 (이번 달부터) */
  function next12(sj) {
    const d = new Date(); const out = [];
    for (let i = 0; i < 12; i++) { const t = new Date(d.getFullYear(), d.getMonth() + i, 1); out.push(monthFortune(sj, monthPillar(t.getFullYear(), t.getMonth() + 1))); }
    return out;
  }

  // ─────────────────────────────────────────────────────────────────────
  // 공용: 봉인 카드(맛보기 + 결제 버튼), 상품 결제창
  // ─────────────────────────────────────────────────────────────────────
  function sealCard({ productId, title, hook, items, buttonLabel, btnId, bundleFrom }) {
    const pr = priceFor(productId);
    const bundleLine = bundleFrom ? `<button class="btn-bundle" data-bundle-from="${bundleFrom}">📦 <span>이것까지 리포트·신년운세·궁합 상세 <strong>전부 ${won(PRODUCTS.bundle.price)}원</strong></span></button>` : '';
    return `
      <div class="feature-card seal-card">
        <div class="seal-card-head">
          <span class="seal-card-stamp" aria-hidden="true">封</span>
          <h3 class="feature-card-title">${title}</h3>
        </div>
        <p class="seal-hook">${hook}</p>
        <ul class="seal-list">${items.map(t => `<li>${t}</li>`).join('')}</ul>
        <div class="seal-fog" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="seal-price">
          <strong>${won(pr.final)}원</strong>${pr.coupon ? ` <s>${won(pr.list)}원</s>` : ''}
          <span class="seal-price-note">1회 결제 · 결제 즉시 열람</span>
        </div>
        <p class="coupon-line" data-coupon-line="${productId}" hidden></p>
        <button class="btn-pay" id="${btnId}">${buttonLabel}</button>
        ${bundleLine}
        <p class="feature-note">전통 명리 해석을 바탕으로 한 오락 콘텐츠이며, 특정 결과를 보장하지 않소.</p>
      </div>`;
  }

  /** 상품 결제창: 상품·가격·제공·환불·미성년자 안내 → purchase() */
  function openProductModal(productId, { title, desc, provide, again, subjectKey, data }) {
    if (window.track) window.track('payopen');
    const pr = priceFor(productId);
    const live = PAYMENT.mode === 'portone';
    $('productModalBody').innerHTML = `
      <button type="button" class="modal-x" aria-label="닫기" onclick="closePaymentModal()">×</button>
      <h3>${title}</h3>
      <p>${desc}</p>
      <dl class="product-info">
        <dt>상품</dt><dd>${esc(PRODUCTS[productId].name)}</dd>
        <dt>가격</dt><dd>${won(pr.final)}원${pr.coupon ? ` (정가 ${won(pr.list)}원, ${won(pr.list - pr.final)}원 할인)` : ''} · 1회 결제, 자동 결제 없음</dd>
        <dt>제공</dt><dd>${provide}</dd>
        <dt>다시 보기</dt><dd>${again}</dd>
      </dl>
      ${promoRowHtml()}
      <p class="payment-notice">결제 후 내용이 열리면 디지털 콘텐츠의 특성상 청약철회(환불)가 제한됩니다. 내용이 열리지 않았거나 정상적으로 보이지 않으면 환불해 드립니다. <a href="legal.html#refund" target="_blank" rel="noopener">환불 안내 보기</a></p>
      <p class="coupon-line" data-coupon-line="${productId}" hidden>${couponLineHtml(productId)}</p>
      <p class="payment-notice">만 19세 미만은 법정대리인(부모님 등)의 동의를 받아 결제해 주십시오. 동의 없이 결제한 경우 본인 또는 법정대리인이 취소할 수 있습니다.</p>
      <p class="payment-tip">인스타그램·카카오톡 등 앱 안에서 연 화면은 나중에 다시 열리지 않을 수 있습니다. 결제 후 PDF로 저장해 두시길 권합니다.</p>
      <div class="pay-actions">
      <label class="pay-agree"><input type="checkbox" class="pay-agree-box" id="productPayAgree"> <span>위 상품 내용·가격·환불 규정을 확인했으며, 결제에 동의합니다. <strong>(필수)</strong></span></label>
      <button class="btn-submit" id="productPayBtn">${live ? `카드 · 간편결제로 ${won(pr.final)}원 결제하기` : '테스트로 봉인 해제해보기'}</button>
      ${live && typeof kakaoPayOn === 'function' && kakaoPayOn() ? `<button class="btn-submit btn-kakao" id="productKakaoBtn">카카오페이로 ${won(pr.final)}원 결제하기</button>` : ''}
      </div>
      <button class="btn-close" onclick="closePaymentModal()">닫기</button>`;
    $('productPayBtn').onclick = () => purchase(productId, subjectKey, data, $('productPayBtn'));
    const kakaoBtn = $('productKakaoBtn'); if (kakaoBtn) kakaoBtn.onclick = () => purchase(productId, subjectKey, data, kakaoBtn, 'kakaopay');   // 카카오페이 (스위치 켠 때만 버튼이 있다)
    if (typeof tidyTitles === 'function') tidyTitles($('productModalBody'));
    const cl = $('productModalBody').querySelector('[data-coupon-line]'); if (cl) cl.hidden = !cl.innerHTML;
    const m = $('productModal');
    m._reopen = () => openProductModal(productId, { title, desc, provide, again, subjectKey, data });
    if (!m.dataset.promoBound) {
      m.addEventListener('promo', () => {   // 코드 적용 뒤 다시 그릴 때, 펼쳐 둔 코드 칸은 그대로 펼쳐 둔다
        const wasOpen = !!m.querySelector('.promo-fold[open]');
        if (m._reopen) m._reopen();
        const f = m.querySelector('.promo-fold'); if (f && wasOpen) f.open = true;
      });
      m.dataset.promoBound = '1';
    }
    m.style.display = 'flex';
  }

  // ═════════════════════════════════════════════════════════════════════
  // ① 신년운세
  // ═════════════════════════════════════════════════════════════════════
  const NY = {
    '비견': { key: '어깨 나란히', good: ['함께 뛸 사람을 모으기 좋은 달이오. 혼자 끙끙대던 일을 같이 할 사람에게 털어놓으시오.', '운동·공부 모임처럼 같은 목표를 가진 무리에 들어가면 힘이 붙소.'], caution: ['내 몫과 남의 몫을 흐리게 두지 마시오. 돈 나눌 일은 말로 말고 글로 정해 두시오.', '자존심 싸움에 시간을 쓰기 쉽소. 이겨도 남는 게 없는 말다툼은 먼저 접으시오.'], say: '혼자 다 짊어지지 마시오. 이번 달은 옆자리가 비어 있지 않소.' },
    '겁재': { key: '내 몫 지키기', good: ['경쟁이 붙어야 실력이 느는 달이오. 비교당하는 자리를 피하지 말고 실력으로 받아치시오.', '승부욕이 살아나는 달이오. 미뤄 둔 도전 하나를 이번에 끝내시오.'], caution: ['돈을 빌려 달라는 말, 같이 하자는 투자 이야기가 들어오기 쉽소. 한 번 더 자고 나서 답하시오.', '충동적으로 지르는 지출이 커지는 달이오. 큰돈은 사흘 묵혀 두고 결정하시오.'], say: '이번 달은 지갑 끈이 곧 그대 운이오. 함부로 풀지 마시오.' },
    '식신': { key: '재주가 밥이 됨', good: ['즐겨 하던 일이 성과로 이어지기 좋은 달이오. 만들어 둔 것을 밖에 내보이시오.', '먹고 쉬는 것까지 운이 되는 달이오. 몸을 잘 먹이고 꾸준히 쌓으시오.'], caution: ['편안함에 늘어지기 쉽소. 하루 한 가지라도 끝내는 습관을 지키시오.', '먹는 것으로 스트레스를 풀다 몸이 무거워지기 쉽소. 야식은 줄이시오.'], say: '그대가 좋아서 하던 일이 오늘 누군가에게 쓸모가 되오. 그걸 숨기지 마시오.' },
    '상관': { key: '말과 재능이 터짐', good: ['아이디어와 말솜씨가 번뜩이는 달이오. 발표·글쓰기·창작은 이번 달에 몰아서 하시오.', '틀을 깨는 시도가 눈에 띄는 달이오. 새로운 방식을 하나 시험해 보시오.'], caution: ['윗사람과 말이 부딪치기 쉽소. 옳은 말도 한 번 삼키고 때를 골라 하시오.', '규칙을 가볍게 넘기다 탈이 나기 쉽소. 서류와 마감은 두 번 확인하시오.'], say: '말은 칼이오. 벨 데를 골라 쓰면 무기가 되고, 아무 데나 휘두르면 그대가 다치오.' },
    '편재': { key: '큰돈이 움직임', good: ['뜻밖의 기회와 돈 이야기가 들어오기 좋은 달이오. 사람을 많이 만나고 판을 넓게 보시오.', '사고파는 감각이 살아나는 달이오. 중고 정리·부업처럼 손을 움직이는 돈벌이를 시험해 보시오.'], caution: ['들어오는 만큼 새는 길도 넓소. 카드값과 구독을 이번 달에 한 번 정리하시오.', '한 방에 큰돈을 노리는 이야기는 듣기만 하시오. 계약서는 그대 눈으로 끝까지 읽으시오.'], say: '돈 냄새가 짙은 달일수록 코를 더 차갑게 쓰시오.' },
    '정재': { key: '꼬박꼬박 쌓임', good: ['성실함이 그대로 돈이 되는 달이오. 적금·저축처럼 차곡차곡 모으는 일을 시작하기 좋소.', '살림과 계획을 정리하기 좋은 달이오. 한 달 지출표를 만들어 두시오.'], caution: ['아끼느라 꼭 필요한 데까지 굶기지 마시오. 몸과 공부에 드는 돈은 아끼는 돈이 아니오.', '변화를 너무 두려워하면 들어온 기회를 놓치오. 작게라도 한 걸음은 내딛으시오.'], say: '티끌이 태산이 되는 달이오. 오늘 아낀 한 끼 값을 우습게 보지 마시오.' },
    '편관': { key: '거센 압박·시험', good: ['버티는 힘이 시험받는 달이오. 맞서서 넘기면 실력과 평판이 한꺼번에 오르오.', '어려운 일을 맡을수록 이름이 서는 달이오. 남이 피하는 일 하나를 맡아 보시오.'], caution: ['과로와 스트레스가 몸으로 오기 쉽소. 잠을 줄여 가며 버티지 마시오.', '윗사람·기관과 마찰이 생기기 쉽소. 감정보다 기록과 절차로 대응하시오.'], say: '무거운 짐은 등을 곧게 펴고 져야 덜 무겁소. 이번 달은 허리를 펴시오.' },
    '정관': { key: '자리와 인정', good: ['노력이 공식적으로 인정받기 좋은 달이오. 승진·합격·계약처럼 이름이 걸린 일에 도전하시오.', '약속과 규칙을 지킨 만큼 신뢰가 쌓이는 달이오. 맡은 일을 반듯하게 끝내시오.'], caution: ['남의 눈을 너무 의식하면 몸이 굳소. 완벽보다 제때 끝내는 것을 택하시오.', '체면 때문에 거절 못 하는 부탁이 늘기 쉽소. 할 수 있는 만큼만 받으시오.'], say: '이번 달은 그대가 한 약속이 그대를 지키오. 작은 약속부터 지키시오.' },
    '편인': { key: '촉과 감각', good: ['직감이 날카로워지는 달이오. 낯선 공부·기술·취미를 파고들면 남다른 감각을 얻소.', '혼자 생각을 정리하기 좋은 달이오. 일기나 메모로 머릿속을 꺼내 두시오.'], caution: ['생각만 많아지고 실행이 늦어지기 쉽소. 하루 한 가지는 손으로 끝내시오.', '사람을 의심하는 마음이 커지기 쉽소. 확인 없이 단정 짓지 마시오.'], say: '촉이 오면 적어 두시오. 이번 달 그대 촉은 잘 맞는 편이오.' },
    '정인': { key: '배움과 귀인', good: ['배움과 문서운이 좋은 달이오. 자격증·시험·계약 서류를 이번 달에 챙기시오.', '도와주는 사람이 나타나기 좋은 달이오. 어려운 일은 혼자 버티지 말고 먼저 물어보시오.'], caution: ['받기만 하다 보면 기대는 버릇이 드오. 도움을 받았으면 작게라도 갚으시오.', '계획만 세우고 시작을 미루기 쉽소. 시작 날짜를 달력에 박아 두시오.'], say: '이번 달은 묻는 자가 얻소. 모르는 걸 부끄러워하지 마시오.' }
  };
  // 같은 십신이 한 해에 두 번 나오면 두 번째 문장을 쓴다 (한 화면 안에서 같은 말 반복 방지)
  // 같은 십신이 한 해에 세 번째로 나올 때 쓰는 할 일·조심 문장
  const NY_THIRD = {
    '비견': ['오래 연락 못 한 친구를 다시 찾기 좋은 달이오.', '경쟁 상대와 비교하며 조급해지기 쉽소. 그대 속도를 지키시오.'],
    '겁재': ['정면 승부가 통하는 달이오. 기회가 오면 머뭇거리지 마시오.', '주변의 부탁으로 지갑이 열리기 쉽소. 정한 금액만 쓰시오.'],
    '식신': ['배우던 것을 결과물로 묶어 내기 좋은 달이오.', '즐거운 약속이 많아 일이 밀리기 쉽소. 마감부터 챙기시오.'],
    '상관': ['기획과 제안이 통하는 달이오. 생각을 문서로 남겨 내미시오.', '감정이 앞선 말이 오해를 부르기 쉽소. 글로 쓸 땐 한 번 더 읽으시오.'],
    '편재': ['흩어진 돈을 한곳으로 모으기 좋은 달이오.', '남의 말만 믿고 움직이면 손해 보기 쉽소. 직접 확인하시오.'],
    '정재': ['미뤄 둔 정리를 끝내면 숨은 돈이 보이는 달이오.', '너무 아끼다 사람을 잃기 쉽소. 쓸 땐 시원하게 쓰시오.'],
    '편관': ['큰 시험이나 평가를 치르기에 나쁘지 않은 달이오. 준비한 만큼 나오오.', '몸이 보내는 신호를 무시하기 쉽소. 쉬는 날을 꼭 정해 두시오.'],
    '정관': ['맡은 자리에서 인정받기 좋은 달이오. 한 걸음 더 책임을 져 보시오.', '규칙에 얽매여 기회를 놓치기 쉽소. 융통성을 조금 허락하시오.'],
    '편인': ['낯선 분야를 맛보기 좋은 달이오. 짧은 강의 하나로 시작하시오.', '혼자 있는 시간이 길어지기 쉽소. 일주일에 한 번은 사람을 만나시오.'],
    '정인': ['선배나 스승의 조언이 길을 열어 주는 달이오.', '서류의 작은 실수가 일을 늦추기 쉽소. 제출 전에 다시 보시오.']
  };
  const NY_SAY2 = {
    '비견': '같은 길을 걷는 사람이 이번 달의 등불이오. 손을 내밀어 보시오.',
    '겁재': '그대 몫을 노리는 손이 가깝소. 웃으며 거절하는 법을 익히시오.',
    '식신': '꾸준히 차린 밥상은 언젠가 손님을 부르오. 오늘도 한 숟갈 더 차리시오.',
    '상관': '번뜩이는 생각은 적어 두고, 내뱉는 말은 한 번 거르시오.',
    '편재': '큰물이 들어올 때일수록 둑부터 살피시오.',
    '정재': '쌓는 사람은 흔들리지 않소. 이번 달도 한 칸 더 쌓으시오.',
    '편관': '버거운 달은 지나가오. 버틴 만큼 그대 이름이 남소.',
    '정관': '반듯하게 한 일은 누군가 반드시 보오. 서두르지 마시오.',
    '편인': '혼자 파고드는 시간이 곧 그대 무기를 벼리는 시간이오.',
    '정인': '배운 것은 도망가지 않소. 오늘 한 줄이라도 읽으시오.'
  };
  const NY_REL = {
    yukhap: ['그대가 태어난 날의 글자와 손을 잡는 달이라 사람과 인연이 부드럽게 이어지오. 만남·화해·협업에 좋소.', '마음 맞는 사람과 손을 잡기 좋은 달이오. 미뤄 둔 연락을 먼저 해 보시오.', '틀어졌던 관계가 풀리기 쉬운 달이오. 사과든 고백이든 이때 꺼내시오.'],
    samhap: ['그대가 태어난 날의 글자와 한 무리를 이루는 달이라 모임과 단체 일에서 힘을 얻소.', '여럿이 함께하는 일에 운이 붙는 달이오. 혼자보다 팀으로 움직이시오.', '새 모임이나 동호회에 발을 들이기 좋은 달이오. 귀한 얼굴이 섞여 있소.'],
    chung: ['그대가 태어난 날의 글자와 부딪치는 달이라 집·연애·생활 리듬이 흔들리기 쉽소. 이사·큰 계약·이별 같은 결정은 서두르지 마시오.', '생활의 자리가 다시 한번 흔들리는 달이오. 가까운 사람과 말다툼이 잦으니 말끝을 부드럽게 하시오.', '몸과 집안일이 동시에 바빠지기 쉬운 달이오. 일정을 비워 두고 무리한 약속은 미루시오.']
  };
  const NY_FILL = [
    el => `그대 사주에 모자란 <strong>${el}</strong> 기운이 채워지는 달이오. 미뤄 둔 결심을 이때 실행하시오.`,
    el => `빈자리였던 <strong>${el}</strong> 기운이 들어와 몸과 마음이 가벼워지오. 새 습관을 들이기 좋소.`,
    el => `<strong>${el}</strong> 기운이 보태져 막혔던 일이 풀리기 쉽소. 멈춰 둔 계획을 다시 꺼내시오.`,
    el => `모자란 <strong>${el}</strong> 기운이 차오르는 때요. 중요한 시작은 이 달에 맞추시오.`,
    el => `<strong>${el}</strong> 기운이 곁을 지키는 달이오. 지친 몸을 추스르고 힘을 모아 두시오.`,
    el => `한동안 비어 있던 <strong>${el}</strong> 기운이 다시 들어오오. 사람을 만나고 판을 넓혀도 좋은 때요.`,
    el => `<strong>${el}</strong> 기운이 밀려와 균형이 맞춰지는 달이오. 큰 결정을 내려도 흔들림이 적소.`,
    el => `<strong>${el}</strong> 기운이 한 번 더 보태지는 달이오. 앞서 시작한 일을 마무리 짓기 좋소.`,
    el => `부족했던 <strong>${el}</strong> 기운이 넉넉히 들어오오. 미뤄 둔 건강 검진이나 정리를 해 두시오.`,
    el => `<strong>${el}</strong> 기운이 도는 달이라 마음이 차분해지오. 공부와 계획 세우기에 좋소.`
  ];
  const SCORE_BANDS = [[80, '볕 드는 달'], [66, '순한 달'], [52, '평이한 달'], [0, '몸 사릴 달']];
  const bandOf = s => SCORE_BANDS.find(b => s >= b[0])[1];

  function newYearData(p) {
    const sj = X.readSaju(p);
    const TY = targetYear();
    const months = [];
    for (let i = 0; i < 12; i++) { let m = i + 2, y = TY; if (m > 12) { m -= 12; y += 1; } months.push(monthFortune(sj, monthPillar(y, m))); }
    const ys = ((TY - 4) % 10 + 10) % 10, yb = ((TY - 4) % 12 + 12) % 12;
    const ySipsin = getSipsin(sj.pillars.dStemIdx, ys);
    const yRel = SajuCore.branchRelation(sj.pillars.dBranchIdx, yb);
    const avg = Math.round(months.reduce((n, m) => n + m.score, 0) / 12);
    const sorted = [...months].sort((a, b) => b.score - a.score);
    return { sj, TY, months, ySipsin, yRel, ys, yb, avg, best: sorted.slice(0, 3), worst: sorted.slice(-2).reverse() };
  }
  let _nyTY = 0;
  const mLabel = mf => (_nyTY && mf.y !== _nyTY ? `${mf.y}년 ${mf.m}월` : `${mf.m}월`);

  function renderNewYear() {
    const body = $('newYearBody');
    X.withProfile(body, `${targetYear()}년 신년운세를 보려면 생년월일이 필요하오`, p => drawNewYear(p));
  }

  function drawNewYear(p) {
    const body = $('newYearBody');
    const D = newYearData(p);
    _nyTY = D.TY;
    const key = personKeyOf(p) + '.' + D.TY;
    const paid = isPaidFor('newyear', key);
    const yName = `${yearGanji(D.TY)}(${yearGanji(D.TY, true)})년`;
    $('newYearTitle').textContent = `${D.TY}년 신년운세`;
    const bars = D.months.map(m => `
      <li class="ny-bar ${m.rel.chung ? 'is-chung' : ''}">
        <span class="ny-bar-m">${m.y !== D.TY ? '이듬해 ' : ''}${m.m}월</span>
        <span class="ny-bar-track"><span class="ny-bar-fill" style="width:${m.score}%"></span></span>
        <span class="ny-bar-s">${m.score}</span>
        <span class="ny-bar-k">${NY[m.sipsin].key}</span>
      </li>`).join('');
    const head = `
      ${X.profileLine(p, D.sj)}
      <div class="feature-card ny-head">
        <p class="ny-year">${yName} · 태어난 날 ${esc(D.sj.ilju)}</p>
        <div class="score-block"><span class="score-num">${D.avg}</span><span class="score-unit">점</span><span class="score-band">${bandOf(D.avg)}의 해</span></div>
        <p class="feature-text">${D.TY}년의 기운이 그대에게 <strong>${sp(D.ySipsin)}</strong>${josa(sp(D.ySipsin), '으로')} 들어오오. ${YEAR_SIPSIN_TEXT_10[D.ySipsin]}</p>
        ${D.yRel.chung ? `<p class="feature-text">게다가 그해의 띠가 그대가 태어난 날의 글자와 부딪치오. 생활의 터전이 한 번 크게 흔들리는 해이니, 큰 결정일수록 천천히 가시오.</p>` : ''}
        ${(D.yRel.yukhap || D.yRel.samhap) ? `<p class="feature-text">그해의 띠가 그대가 태어난 날의 글자와 손을 잡소. 사람 덕을 보는 해이니 인연을 넓히시오.</p>` : ''}
        <h3 class="feature-card-title">열두 달 기운</h3>
        <ol class="ny-bars">${bars}</ol>
        <div class="ny-picks">
          <p><span class="ny-pick-tag good">볕 드는 달</span> <strong>${D.best.map(mLabel).join(' · ')}</strong></p>
          <p><span class="ny-pick-tag bad">몸 사릴 달</span> <strong>${D.worst.map(mLabel).join(' · ')}</strong></p>
        </div>
        <p class="feature-note">월 기운은 양력 달 기준(그달 절입 뒤의 월주)으로 계산했소. 점수는 재미로 보는 전통 풀이요.</p>
      </div>`;

    if (!paid) {
      const w = D.worst[0], b = D.best[0];
      body.innerHTML = head + sealCard({
        productId: 'newyear', btnId: 'nyBuy',
        title: `${D.TY}년 열두 달, 봉인된 이야기`,
        hook: `가장 몸을 사려야 할 달은 <strong>${mLabel(w)}</strong>이오. 그 달에 무엇이 그대 발목을 잡는지, 그리고 <strong>${mLabel(b)}</strong>에 들어오는 볕을 붙잡으려면 언제부터 무엇을 준비해야 하는지는 이 봉인 안에 적어 두었소.`,
        items: ['달마다 <strong>할 일</strong>과 <strong>피할 일</strong>, 벽사견 한마디 (12달)', '돈 · 일 · 공부 · 인연 · 건강, <strong>분야별로 기운이 몰리는 달</strong>', '그대 사주에 모자란 기운을 채우는 <strong>한 해 비방</strong> (색 · 방위 · 숫자)', 'PDF로 저장해 한 해 동안 꺼내 보기'],
        buttonLabel: `📜 ${D.TY}년 봉인 풀기`, bundleFrom: 'newyear'
      });
      bindBundle(body, p, 'newyear');
      $('nyBuy').onclick = () => openProductModal('newyear', {
        title: `📜 ${D.TY}년 신년운세 봉인 풀기`,
        desc: `태어난 날 ${esc(D.sj.ilju)}인 사람의 ${D.TY}년 열두 달 풀이와 분야별 흐름, 한 해 비방이 열리오.`,
        provide: '결제 즉시 이 화면에서 열람 · PDF로 저장 가능',
        again: '같은 기기·같은 생년월일로 들어오면 다시 열림',
        subjectKey: key, data: p
      });
      renderCouponLines();
    } else {
      body.innerHTML = head + newYearFull(D);
      const pb = $('nyPrint'); if (pb) pb.onclick = () => printReport();
    }
    X.bindProfileLinks(body, renderNewYear);
  }

  function newYearFull(D) {
    const sj = D.sj;
    const occ = {}, relOcc = { yukhap: 0, samhap: 0, chung: 0 };
    let fillOcc = 0;
    const cards = D.months.map(m => {
      const t = NY[m.sipsin];
      const k = occ[m.sipsin] = (occ[m.sipsin] || 0) + 1;   // 이 십신이 올해 몇 번째로 나오는지
      const relKey = m.rel.chung ? 'chung' : m.rel.yukhap ? 'yukhap' : m.rel.samhap ? 'samhap' : '';
      const extra = relKey ? NY_REL[relKey][relOcc[relKey]++ % NY_REL[relKey].length] : '';
      const fillTxt = m.fill ? NY_FILL[fillOcc++ % NY_FILL.length](EL_KO[sj.ps.weakKey]) : '';
      const base = hash(`${sj.ilju}|${m.sipsin}`) % 2;   // 사람마다 첫 문장은 다르게, 두 번째 등장엔 반드시 다른 문장
      const good = k >= 3 ? NY_THIRD[m.sipsin][0] : t.good[(base + k - 1) % 2];
      const caution = k >= 3 ? NY_THIRD[m.sipsin][1] : t.caution[(base + k) % 2];
      const say = k % 2 === 1 ? t.say : NY_SAY2[m.sipsin];
      return `
        <article class="ny-month">
          <header><span class="ny-month-m">${mLabel(m)}</span><span class="ny-month-g">${m.ganji}(${m.ganjiHanja})월 · ${SIPSIN_SHORT[m.sipsin] || m.sipsin}(${m.sipsin})</span><span class="ny-month-s">${m.score}점 · ${bandOf(m.score)}</span></header>
          <p><span class="ny-tag do">할 일</span>${good}</p>
          <p><span class="ny-tag avoid">조심</span>${caution}</p>
          ${extra ? `<p><span class="ny-tag rel">인연</span>${extra}</p>` : ''}
          ${fillTxt ? `<p><span class="ny-tag fill">보충</span>${fillTxt}</p>` : ''}
          <p class="ny-say">"${say}"</p>
        </article>`;
    }).join('');
    const pick = names => D.months.filter(m => names.includes(m.sipsin)).sort((a, b) => b.score - a.score).slice(0, 3);
    const line = (label, arr, why) => `<li><strong>${label}</strong> — ${arr.length ? arr.map(mLabel).join(' · ') : '두드러진 달 없음'}${arr.length ? `. ${why}` : `. 한 해 내내 고르게 움직이는 편이오.`}</li>`;
    const loveMonths = D.months.filter(m => m.rel.yukhap || m.rel.samhap).sort((a, b) => b.score - a.score).slice(0, 3);
    const healthMonths = D.months.filter(m => m.rel.chung || m.sipsin === '편관');
    const r = REMEDY(sj.ps.weakKey);
    return `
      <div class="feature-card">
        <h3 class="feature-card-title">달마다 할 일과 피할 일</h3>
        <div class="ny-months">${cards}</div>
      </div>
      <div class="feature-card">
        <h3 class="feature-card-title">분야별로 기운이 몰리는 달</h3>
        <ul class="ny-fields">
          ${line('돈', pick(['정재', '편재']), '들어오는 돈의 길이 열리는 달이오. 저축과 부업은 이때 시작하시오.')}
          ${line('일·자리', pick(['정관', '편관']), '평가와 책임이 몰리는 달이오. 이름이 걸린 일은 이때 정면으로 맞서시오.')}
          ${line('공부·문서', pick(['정인', '편인']), '배움과 서류운이 붙는 달이오. 시험·자격·계약은 이때 챙기시오.')}
          ${line('재능·표현', pick(['식신', '상관']), '만든 것을 내보이기 좋은 달이오. 발표와 창작은 이때 몰아서 하시오.')}
          ${line('인연', loveMonths, '사람과의 매듭이 부드럽게 풀리는 달이오. 만남과 화해는 이때 하시오.')}
          <li><strong>몸</strong> — ${healthMonths.length ? `${healthMonths.map(mLabel).join(' · ')}에는 무리하지 마시오. 잠과 끼니를 먼저 챙기시오.` : '크게 흔들리는 달은 없소. 그래도 환절기마다 몸을 살피시오.'} 몸이 오래 아프면 풀이보다 병원이 먼저요.</li>
        </ul>
      </div>
      <div class="feature-card">
        <h3 class="feature-card-title">${D.TY}년 한 해 비방 · ${EL_KO[sj.ps.weakKey]} 기운 채우기</h3>
        <p class="feature-text">그대 사주에 가장 모자란 기운은 <strong>${EL_KO[sj.ps.weakKey]}</strong>이오. 한 해 동안 <strong>${r.color}</strong> 계열을 몸에 지니고, <strong>${r.food}</strong>${josa(r.food, '을')} 가까이하시오. 중요한 결정은 <strong>${r.dir}</strong>을 바라보고 내리고, 행운의 숫자는 <strong>${r.num}</strong>이오.</p>
        <p class="feature-text">가장 볕 드는 <strong>${D.best.map(mLabel).join(' · ')}</strong>에 큰일을 맞추고, <strong>${D.worst.map(mLabel).join(' · ')}</strong>에는 새 일을 벌이기보다 지키는 쪽을 택하시오.</p>
        <p class="ny-say">"한 해는 길다오. 나쁜 달에 겁먹지 말고, 좋은 달에 게으르지 마시오. 나는 대문 앞에서 그대 발소리를 기다리겠소."</p>
        <button class="btn-close" id="nyPrint">🖨️ PDF로 저장</button>
      </div>`;
  }

  // ═════════════════════════════════════════════════════════════════════
  // ② 궁합 상세 리포트 (무료 궁합 결과 아래)
  // ═════════════════════════════════════════════════════════════════════
  const NEED_WORDS = {
    wood: { word: '"네 생각 좋다, 한번 해 봐."', why: '나무 기운 사람은 뻗어 나가고 싶은 나무요. 인정받고 응원받을 때 가장 크게 자라오.' },
    fire: { word: '"고마워, 네 덕분이야."', why: '불 기운 사람은 비추고 싶은 불이오. 마음을 말로 표현해 줄 때 더 뜨겁게 타오르오.' },
    earth: { word: '"괜찮아, 내가 여기 있을게."', why: '흙 기운 사람은 기댈 곳을 지키는 땅이오. 변하지 않는다는 믿음을 줄 때 마음을 여오.' },
    metal: { word: '"약속한 건 꼭 지킬게."', why: '쇠 기운 사람은 선이 분명한 쇠요. 말과 행동이 같을 때 깊이 신뢰하오.' },
    water: { word: '"천천히 생각해도 돼."', why: '물 기운 사람은 깊이 흐르는 물이오. 재촉하지 않고 기다려 줄 때 속을 보여 주오.' }
  };
  const FIGHT = {
    same: (A, B) => `${esc(A)}${josa(A, '과')} ${esc(B)}${josa(B, '은')} 같은 기운을 타고났소. 생각이 비슷해 편하지만, 부딪칠 때는 둘 다 물러서지 않아 작은 일이 자존심 싸움으로 번지오. 싸움이 길어진다 싶으면 먼저 "누가 옳은지 말고 뭘 원하는지"를 물으시오.`,
    generates: (A, B) => `${esc(X.subj(A))} 기운을 내주고 ${esc(X.subj(B))} 받는 사이요. 평소엔 따뜻하지만, 내주는 쪽이 지치면 "나만 애쓴다"는 서운함이 터지오. 다툼의 뿌리는 대개 서운함이니, 받는 쪽이 먼저 고마움을 말로 꺼내시오.`,
    controls: (A, B) => `${esc(X.subj(A))} 기운으로 ${esc(B)}${josa(B, '을')} 누르는 사이요. ${esc(A)}의 바른말이 ${esc(B)}에게는 잔소리로 들리기 쉽소. 다툼은 대개 말투에서 시작되니, 고칠 점 하나를 말하기 전에 좋은 점 하나를 먼저 말하시오.`
  };
  // 상세 궁합 보강 (2026-11-03 대표님 "연인 궁합 내용 빈약"): 돈 궁합 · 말다툼 때 하지 말 것(태어난 날 글자 12) · 같이 하면 좋은 일(모자란 기운 5) · 큰 약속에 좋은 해
  const EL_NAME2 = { wood: '나무', fire: '불', earth: '흙', metal: '쇠', water: '물' };
  const MONEY_PAIR = (A, B, nameA, nameB) => {
    const a = A.ps.wealthCount || 0, b = B.ps.wealthCount || 0;
    if (a === 0 && b === 0) return '돈 기운(재성)이 두 사람 다 드러나지 않았소. 둘 다 돈보다 사람을 먼저 보는 쪽이라 지갑이 같이 열리기 쉽소. 한 달에 쓸 돈의 상한을 둘이 미리 정해 두면 좋소.';
    if (a === b) return `돈 기운(재성)이 두 사람 다 ${a}글자요. 돈 쓰는 눈높이가 비슷해 큰 다툼은 적은 편이지만, 둘 다 같은 구멍으로 새기 쉽소. 통장은 섞지 말고 목표만 같이 정하면 좋소.`;
    const more = a > b ? nameA : nameB, less = a > b ? nameB : nameA;
    return `${esc(more)} 쪽이 돈 기운(재성)을 더 많이 타고났소. 돈을 부르는 손은 ${esc(more)}, 지키는 손은 ${esc(less)}${josa(less, '이')} 맡는 편이 잘 맞을 수 있소. 누가 더 버느냐로 다투기보다 역할을 나누면 좋소.`;
  };
  const QUARREL_WORDS = {
    '자': '"넌 왜 그렇게 눈치를 보냐"는 말. 눈치가 아니라 살피는 것일 수 있으니, 살펴 줘서 고맙다고 하면 좋소.',
    '축': '"답답하다"는 말. 느린 게 아니라 끝까지 가는 것일 수 있으니, 재촉 대신 기다려 주면 좋소.',
    '인': '"네가 뭔데"라는 말. 자존심을 치면 물러서지 않기 쉬우니, 먼저 존중을 말로 보여 주면 좋소.',
    '묘': '"예민하게 굴지 마"라는 말. 작은 말에도 멍이 들기 쉬우니, 목소리를 낮추면 좋소.',
    '진': '"현실을 봐"라는 말. 꿈을 깎으면 마음을 닫기 쉬우니, 꿈은 두고 순서만 같이 짜면 좋소.',
    '사': '"왜 말을 안 하냐"는 말. 속을 늦게 보이는 편일 수 있으니, 캐묻지 말고 기다려 주면 좋소.',
    '오': '"좀 가만히 있어"라는 말. 움직여야 풀리는 편일 수 있으니, 같이 걸으며 이야기하면 좋소.',
    '미': '"넌 늘 참기만 하잖아"라는 말. 참는 게 사랑인 사람일 수 있으니, 참아 준 것을 알아주면 좋소.',
    '신': '"장난치지 마"라는 말. 웃음이 방패일 수 있으니, 웃음 뒤의 말을 들어 주면 좋소.',
    '유': '"너무 따진다"는 말. 따지는 게 아니라 정리하는 것일 수 있으니, 정리를 같이 하면 좋소.',
    '술': '"의심하냐"는 말. 한번 믿으면 끝까지 가는 편일 수 있으니, 믿음을 흔드는 농담은 피하면 좋소.',
    '해': '"넌 너무 퍼 줘"라는 말. 주는 게 기쁨인 사람일 수 있으니, 고맙다는 말을 자주 하면 좋소.'
  };
  const TOGETHER = { wood: '같이 식물을 기르거나 숲길을 걷는 일', fire: '같이 운동하거나 햇볕 아래서 노는 일', earth: '같이 밥을 짓고 집을 꾸미는 일', metal: '같이 정리하고 계획표를 짜는 일', water: '같이 물가에 가고 책을 읽는 일' };
  const DATE_PLACE = { wood: '숲길·공원·식물원', fire: '공연장·햇볕 드는 테라스', earth: '시장 구경·도자기 공방', metal: '전시관·조용한 카페', water: '바닷가·강변 야경' };

  function compatDetailData(A, B, r, nameA, nameB) {
    const rel = SajuCore.elementRelation(A.ps.dmEl, B.ps.dmEl);
    let fight;
    if (rel === 'same') fight = FIGHT.same(nameA, nameB);
    else if (rel === 'generates') fight = FIGHT.generates(nameA, nameB);
    else if (rel === 'generatedBy') fight = FIGHT.generates(nameB, nameA);
    else if (rel === 'controls') fight = FIGHT.controls(nameA, nameB);
    else fight = FIGHT.controls(nameB, nameA);
    if (r.dayRelation && r.dayRelation.chung) fight += ` 게다가 두 사람이 태어난 날의 글자(생활의 자리)가 부딪치오. 생활 습관·연락 빈도 같은 일상의 차이가 싸움거리가 되기 쉬우니, 서로의 리듬을 미리 말로 정해 두시오.`;
    const years = [];
    for (let y = NOW_Y; y < NOW_Y + 6; y++) {
      const yb = ((y - 4) % 12 + 12) % 12;
      const ra = SajuCore.branchRelation(A.pillars.dBranchIdx, yb), rb = SajuCore.branchRelation(B.pillars.dBranchIdx, yb);
      const good = (ra.yukhap || ra.samhap || rb.yukhap || rb.samhap) && !ra.chung && !rb.chung;
      const bad = ra.chung || rb.chung;
      years.push({ y, good, bad, who: ra.chung && rb.chung ? '두 사람 모두' : ra.chung ? nameA : rb.chung ? nameB : '' });
    }
    const weakA = A.ps.weakKey, weakB = B.ps.weakKey;
    const fills = r.parts.filter(p => p.key === 'fillA' || p.key === 'fillB');
    let last;
    if (fills.length) last = `두 사람은 서로에게 모자란 기운을 채워 주오. ${fills.map(p => p.key === 'fillA' ? `${esc(X.subj(nameB))} ${esc(nameA)}에게 ${p.detail.els.map(k => EL_NAME2[k]).join('·')}` : `${esc(X.subj(nameA))} ${esc(nameB)}에게 ${p.detail.els.map(k => EL_NAME2[k]).join('·')}`).join(', ')} 기운을 주오. 함께 있을 때 편한 이유가 바로 이것이니, 힘들 때일수록 곁에 있어 주시오.`;
    else if (weakA === weakB) last = `두 사람 다 ${EL_NAME2[weakA]} 기운이 모자라오. 둘이 함께 ${REMEDY(weakA).color} 계열의 물건을 나눠 갖거나 ${REMEDY(weakA).dir}으로 나들이를 가면 빈자리가 같이 채워지오.`;
    else last = `${esc(nameA)}에게는 ${EL_NAME2[weakA]} 기운, ${esc(nameB)}에게는 ${EL_NAME2[weakB]} 기운이 모자라오. 서로의 빈자리를 알아 두면 다툴 일이 줄어드오. 상대가 지쳐 보일 때 그 기운을 채워 주는 것(${REMEDY(weakA).food.split(',')[0]} / ${REMEDY(weakB).food.split(',')[0]})을 챙겨 주시오.`;
    const money = MONEY_PAIR(A, B, nameA, nameB);
    const quarrelA = QUARREL_WORDS[A.pillars.dBranch.char] || '', quarrelB = QUARREL_WORDS[B.pillars.dBranch.char] || '';
    const together = weakA === weakB ? `둘 다 ${EL_NAME2[weakA]} 기운이 모자라니 ${TOGETHER[weakA]}을 같이 해 보면 좋소. 빈자리가 같이 채워질 수 있소.` : `${esc(nameA)}에게는 ${TOGETHER[weakA]}, ${esc(nameB)}에게는 ${TOGETHER[weakB]}이 기운을 채워 줄 수 있소. 번갈아 상대 것을 해 주면 그것만으로도 데이트가 되오.`;
    const best = years.find(y => y.good);
    const promise = best ? `큰 약속(동거·결혼·같이 벌이는 일)을 꺼내기엔 <strong>${best.y}년</strong>이 좋아 보이오. 그해에 둘의 기운이 손을 잡기 쉽소. 다만 때보다 둘의 마음이 먼저요.` : '앞으로 6년은 크게 흔들리지 않아 보이는 해들이오. 둘이 정한 때가 곧 좋은 때가 될 수 있으니, 미루지만 않으면 되오.';
    return { fight, years, last, money, quarrelA, quarrelB, together, promise, needA: NEED_WORDS[A.ps.dmEl], needB: NEED_WORDS[B.ps.dmEl], placeA: DATE_PLACE[weakA], placeB: DATE_PLACE[weakB], colorA: REMEDY(weakA).color.split(',')[0], colorB: REMEDY(weakB).color.split(',')[0] };
  }

  function compatKey(a, b) { return hash(`${a.y}-${a.m}-${a.d}-${a.hour}-${a.gender}|${b.y}-${b.m}-${b.d}-${b.hour}-${b.gender}`).toString(36); }

  function afterCompat(a, b, nameA, nameB, A, B, r) {
    const host = document.createElement('div');
    host.id = 'compatDetail';
    host.className = 'feature-result';
    $('compatResult').appendChild(host);
    const key = compatKey(a, b);
    const D = compatDetailData(A, B, r, nameA, nameB);
    if (!isPaidFor('compat', key) && !hasBundle(a) && !hasBundle(b)) {
      const firstSentence = D.fight.split('. ')[0] + '.';
      host.innerHTML = sealCard({
        productId: 'compat', btnId: 'compatBuy',
        title: '두 사람의 상세 궁합',
        hook: `점수는 숫자일 뿐이오. ${firstSentence} 이 다툼이 어떻게 풀리는지, 언제 함께 움직여야 하는지는 따로 적어 두었소.`,
        items: ['두 사람이 <strong>싸우는 패턴</strong>과 푸는 법', `${esc(nameA)}에게, ${esc(nameB)}에게 <strong>꼭 필요한 한마디</strong>`, `앞으로 6년 중 <strong>함께하면 좋은 해</strong>와 조심할 해`, '<strong>돈을 대하는 결</strong>과 말다툼 때 서로 피하면 좋은 말', '오래 가는 비결 · 두 사람에게 맞는 <strong>데이트 비방</strong>'],
        buttonLabel: '💞 상세 궁합 봉인 풀기', bundleFrom: 'compat'
      });
      bindBundle(host, a, 'compat', { a, b, nameA, nameB });
      $('compatBuy').onclick = () => openProductModal('compat', {
        title: '💞 두 사람의 상세 궁합',
        desc: `${esc(nameA)} · ${esc(nameB)} 두 사람의 다툼 패턴, 필요한 한마디, 함께하면 좋은 해와 비방이 열리오.`,
        provide: '결제 즉시 이 화면에서 열람 · PDF로 저장 가능',
        again: '같은 기기·같은 두 생년월일로 보면 다시 열림 (이름은 저장하지 않음)',
        subjectKey: key, data: { a, b, nameA, nameB }
      });
      renderCouponLines();
      return;
    }
    const YT = {
      good: ['두 사람의 기운이 손을 잡는 해. 여행·동거·큰 약속 같은 함께하는 결정을 꺼내기 좋아 보이오.', '함께 벌인 일이 순하게 굴러가는 해. 둘이 같이 모으는 돈이나 계획을 시작하시오.', '서로의 편이 되어 주기 쉬운 해. 가족·친구에게 두 사람을 소개하기 좋소.', '마음이 한곳으로 모이는 해. 오래 미뤄 둔 이야기를 꺼내 보시오.', '둘의 운이 서로를 끌어올리는 해. 한 사람의 좋은 일이 다른 사람에게도 번지오.', '손발이 척척 맞는 해. 같이 배우거나 같이 만드는 일을 하나 시작해 보시오.'],
      bad: [w => `${w}의 생활 자리가 흔들리는 해. 서로의 변화를 다그치지 말고 기다려 주시오.`, w => `${w}에게 이사·이직 같은 변화가 몰리는 해. 결정은 함께 상의하고 천천히 하시오.`, w => `${w}의 마음이 예민해지기 쉬운 해. 사소한 말에 서운함이 쌓이지 않게 자주 물으시오.`, w => `${w}에게 바깥일이 몰려 둘의 시간이 줄어드는 해. 짧아도 매일 연락하는 약속을 지키시오.`, w => `${w}의 기운이 들쑥날쑥한 해. 큰 다툼은 하룻밤 자고 나서 이야기하시오.`, w => `${w}에게 피로가 쌓이는 해. 서운함을 따지기 전에 먼저 쉬게 해 주시오.`],
      flat: ['크게 흔들리지도 붙지도 않는 해. 둘이 정한 대로 꾸준히 가면 되오.', '조용히 쌓이는 해. 작은 기념일을 챙기는 것만으로 충분하오.', '무난하게 흘러가는 해. 함께하는 습관 하나를 만들어 두시오.', '잔잔한 물처럼 고요한 해. 이럴 때 둘만의 계획을 차분히 세워 두시오.', '별일 없이 지나가는 해. 그 평범함을 지루함으로 오해하지 마시오.', '숨 고르기 좋은 해. 서로에게 고마웠던 일을 한 번씩 말로 꺼내 보시오.']
    };
    const yc = { good: 0, bad: 0, flat: 0 };
    const yearLi = D.years.map(y => {
      const kind = y.good ? 'good' : y.bad ? 'bad' : 'flat';
      const arr = YT[kind], txt = arr[yc[kind]++ % arr.length];
      return `<li class="${y.good ? 'good' : y.bad ? 'bad' : ''}"><strong>${y.y}년</strong> ${yearGanji(y.y)}년 — ${typeof txt === 'function' ? txt(esc(y.who)) : txt}</li>`;
    }).join('');
    host.innerHTML = `
      <div class="feature-card compat-detail">
        <h3 class="feature-card-title">💞 두 사람의 상세 궁합</h3>
        <h4 class="cd-h">싸우는 패턴과 푸는 법</h4>
        <p class="feature-text">${D.fight}</p>
        <h4 class="cd-h">돈을 대하는 결</h4>
        <p class="feature-text">${D.money}</p>
        <h4 class="cd-h">서로에게 필요한 한마디</h4>
        <p class="feature-text"><strong>${esc(nameA)}에게</strong> ${D.needA.word} ${D.needA.why}</p>
        <p class="feature-text"><strong>${esc(nameB)}에게</strong> ${D.needB.word} ${D.needB.why}</p>
        <h4 class="cd-h">말다툼 때 서로 피하면 좋은 말</h4>
        <p class="feature-text"><strong>${esc(nameA)}에게 피하면 좋은 말</strong> — ${D.quarrelA}</p>
        <p class="feature-text"><strong>${esc(nameB)}에게 피하면 좋은 말</strong> — ${D.quarrelB}</p>
        <h4 class="cd-h">함께하기 좋아 보이는 해 · 조심할 해</h4>
        <ul class="cd-years">${yearLi}</ul>
        <p class="feature-text">${D.promise}</p>
        <h4 class="cd-h">오래 가는 비결</h4>
        <p class="feature-text">${D.last}</p>
        <h4 class="cd-h">같이 해 보면 좋은 일</h4>
        <p class="feature-text">${D.together}</p>
        <h4 class="cd-h">데이트 비방</h4>
        <p class="feature-text">${D.placeA === D.placeB
          ? `두 사람 모두 <strong>${D.placeA}</strong>${josa(D.placeA, '이')} 기운을 채우는 곳이오. 둘이 같이 가 보고, 그날은 <strong>${D.colorA}</strong> 옷이나 소품을 맞춰 걸쳐 보시오.`
          : `${esc(nameA)}에게는 <strong>${D.placeA}</strong>, ${esc(nameB)}에게는 <strong>${D.placeB}</strong>${josa(D.placeB, '이')} 기운을 채우는 곳이오. 번갈아 가 보고, 그날은 <strong>${D.colorA}</strong>${josa(D.colorA, '과')} <strong>${D.colorB}</strong>${josa(D.colorB, '을')} 하나씩 걸쳐 보시오.`}</p>
        <p class="ny-say">"궁합은 정해진 답이 아니라 서로를 읽는 지도요. 지도를 봤으면 이제 같이 걸으시오."</p>
        <p class="feature-note">전통 명리 해석을 바탕으로 한 재미 풀이이며, 두 사람의 관계를 정해 주지 않소.</p>
      </div>`;
  }

  // ═════════════════════════════════════════════════════════════════════
  // ④ 전부 묶음 보따리 (10,900원): 한 사람 기준 리포트·신년운세·궁합 상세
  // ═════════════════════════════════════════════════════════════════════
  function bindBundle(root, p, from, extra) {
    if (!root) return;
    root.querySelectorAll('[data-bundle-from]').forEach(b => {
      if (hasBundle(p)) { b.remove(); return; }
      b.onclick = () => { closePaymentModal(); openBundle(p, from, extra); };
    });
  }

  function openBundle(p, from = 'shelf', extra = null) {
    if (!p) return;
    if (hasBundle(p)) { showToast('이 생년월일은 이미 보따리를 다 풀었소.'); return; }
    const sj = X.readSaju(p);
    const rows = BUNDLE_ITEMS.map(it => `<li><span>${it.text}</span><span class="bundle-each">${won(it.price)}원</span></li>`).join('');
    openProductModal('bundle', {
      title: '📦 벽사견의 전부 묶음 보따리',
      desc: `태어난 날 <strong>${esc(sj.ilju)}</strong>(${p.y}년 ${p.m}월 ${p.d}일) 한 사람 몫의 유료 풀이가 한 번에 모두 열리오.
        <ul class="bundle-list">${rows}</ul>
        <p class="bundle-sum">따로 사면 <s>${won(BUNDLE_LIST_TOTAL)}원</s> → 묶음 <strong>${won(PRODUCTS.bundle.price)}원</strong></p>
        <p class="feature-note">이미 따로 산 풀이가 있어도 묶음 가격은 같소. 다른 생년월일에는 열리지 않소.</p>`,
      provide: '결제 즉시 리포트·신년운세·궁합 상세가 이 화면에서 열림 · PDF 저장 가능',
      again: '같은 기기·같은 생년월일로 들어오면 모두 다시 열림',
      subjectKey: personKeyOf(p), data: { p, from, extra }
    });
  }

  /** 대문 진열의 '전부 묶음' */
  function openBundleFromShelf() {
    const p = loadProfile();
    if (!p) { showToast('보따리를 묶으려면 먼저 그대 생년월일부터 알려 주시오.'); openMySaju(); return; }
    openBundle(p, 'shelf');
  }

  /** 묶음 결제 뒤: 보던 화면을 그대로 다시 그려 열린 모습을 보여 준다 */
  function afterBundle(d) {
    saveProfile(d.p);
    const vis = id => { const v = $(id); return !!v && v.style.display !== 'none'; };
    const msg = '📦 보따리가 풀렸소! 리포트·신년운세·궁합 상세가 모두 열렸소.';
    if (d.from === 'report' && typeof currentSajuData !== 'undefined' && currentSajuData) { unlockContent(); showToast(msg); return; }
    if (d.from === 'compat' && d.extra) { openFeature('compat'); X.showCompatResult(d.extra.a, d.extra.b, d.extra.nameA, d.extra.nameB); }
    else if (d.from === 'newyear' || vis('viewNewYear')) openFeature('newyear');
    else renderShopShelf();
    showToast(msg);
  }

  /** 휴대폰 결제 페이지에서 돌아왔을 때 보던 화면부터 다시 그린다 */
  function resumeBundle(d) {
    saveProfile(d.p);
    if (d.from === 'report' && d.extra) {
      const sj = d.extra;
      const set = (id, v) => { const el = $(id); if (el && v !== undefined && v !== null) el.value = v; };
      fillBirthInput(sj, sj.lunar, sj.late, sj.hourVal); set('gender', sj.genderVal);   // 음력·밤 자시로 넣었으면 그대로 (업데이트 44)
      set('userJob', sj.userJob); set('userMajor', sj.userMajor); set('userHobby', sj.userHobby); set('userDream', sj.userDream);
      submitAndGoToResult();
    } else if (d.from === 'compat' && d.extra) { openFeature('compat'); X.showCompatResult(d.extra.a, d.extra.b, d.extra.nameA, d.extra.nameB); }
    else if (d.from === 'newyear') openFeature('newyear');
  }
  registerProduct('bundle', { onPaid: afterBundle, resume: resumeBundle });

  // ═════════════════════════════════════════════════════════════════════
  // 결제 연결 · 진입점
  // ═════════════════════════════════════════════════════════════════════
  registerProduct('newyear', {
    onPaid: p => { saveProfile(p); openFeature('newyear'); showToast('📜 봉인이 풀렸소. 열두 달을 차례로 읽어 내려가시오.'); },
    resume: p => { saveProfile(p); openFeature('newyear'); }
  });
  registerProduct('compat', {
    onPaid: d => { openFeature('compat'); X.showCompatResult(d.a, d.b, d.nameA, d.nameB); showToast('💞 두 사람의 상세 궁합이 열렸소.'); },
    resume: d => { openFeature('compat'); X.showCompatResult(d.a, d.b, d.nameA, d.nameB); }
  });

  X.registerFeature('newyear', 'viewNewYear', renderNewYear);

  /** 대문 '벽사견의 비방 보따리' 가격 표시 */
  function renderShopShelf() {
    document.querySelectorAll('[data-shop-price]').forEach(el => {
      const pr = priceFor(el.dataset.shopPrice);
      el.innerHTML = pr.coupon ? `<s>${won(pr.list)}원</s> ${won(pr.final)}원` : `${won(pr.list)}원`;
    });
    const ty = $('shopNewYearYear'); if (ty) ty.textContent = targetYear();
    const bl = $('shopBundleList'); if (bl) bl.textContent = `${won(BUNDLE_LIST_TOTAL)}원`;
    const bp = document.querySelector('[data-shop-price="bundle"]');
    const owned = bp && hasBundle(loadProfile());
    if (owned) { bp.textContent = '다 풀었소'; if (bl) bl.hidden = true; }
    // 업데이트 61 (개선안 1-4): 묶음이 따로 살 때보다 얼마 덜 드는지 — 정가끼리의 실제 차이만 적는다(할인 코드가 걸려도 부풀리지 않는다)
    const sv = $('shopBundleSave');
    if (sv) { const save = BUNDLE_LIST_TOTAL - priceFor('bundle').list; sv.textContent = save > 0 ? `${won(save)}원 절약` : ''; sv.hidden = owned || !(save > 0); }
  }
  document.addEventListener('DOMContentLoaded', renderShopShelf);

  // ═════════════════════════════════════════════════════════════════════
  // 실제 손님 흔적 (2026-11-01 후기 1단계 — 가짜 후기·가짜 숫자 금지 규칙 안에서)
  //   REVIEW_FORM_URL : 후기를 받는 구글 폼 주소. 비어 있으면 리포트 끝의 '후기 남기기' 단추를 숨긴다 (대표님이 폼을 만들면 여기만 채운다)
  //   REVIEWS         : 대표님이 포트원 결제 내역과 대조해 확인한 실제 구매자 후기만. 효과를 장담하는 글('진짜 맞았다', '효과 봤다')과
  //                     개인정보가 든 글은 싣지 않는다. 할인 등 대가를 주고 받은 글은 when 에 '(할인 받고 작성)'을 붙인다. 비어 있으면 후기 칸 숨김
  //   STATS_MIN_SHOW  : 결제 수 서버(/api/stats)가 포트원에서 센 실제 결제 수가 이 수 이상일 때만 "N명이 봉인을 풀었다"를 보인다 (적을 땐 역효과)
  // ═════════════════════════════════════════════════════════════════════
  let REVIEW_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSdFsz5PEyxecv6mbj1JNg66FUDrMtQUaKS2xdPW7hLXf-eQLQ/viewform';   // 구글 폼 '벽사신견 후기' (2026-11-01 만듦, 응답은 대표님 구글 계정 설문지 '응답' 탭에서 확인)
  let REVIEWS = [
    // { text: '한 줄 후기(받은 글 그대로)', who: '별명', when: '2026-11', verified: true }
  ];
  const STATS_MIN_SHOW = 100;

  function reviewItemHtml(r) {
    // r.event: 무료 코드 이벤트로 연 손님의 후기 → '실제 구매자' 대신 '무료 이벤트 참여'로 밝힌다 (업데이트 45)
    const who = [r.who ? esc(r.who) : '손님', r.event ? '무료 이벤트 참여' : (r.verified ? '실제 구매자' : null), r.when ? esc(r.when) : null].filter(Boolean).join(' · ');
    return `<li class="review-item"><p class="review-text">“${esc(r.text)}”</p><p class="review-who">${who}</p></li>`;
  }
  /** 대문 '먼저 다녀간 손님의 한 줄'(최대 3개)과 결제창의 후기 두 줄. 후기가 없으면 둘 다 숨긴다 */
  function renderReviews() {
    const list = REVIEWS.filter(r => r && r.text);
    const home = $('reviewsHome'), homeList = $('reviewsHomeList'), pay = $('reviewsPay');
    if (home && homeList) { home.hidden = list.length === 0; homeList.innerHTML = list.slice(0, 3).map(reviewItemHtml).join(''); }
    if (pay) { pay.hidden = list.length === 0; pay.innerHTML = list.length ? `<ul class="review-list review-list-mini">${list.slice(0, 2).map(reviewItemHtml).join('')}</ul>` : ''; }
  }
  /** 실측 결제 수: 서버가 포트원에서 센 수가 STATS_MIN_SHOW 이상일 때만 보인다. 서버가 없거나 실패하면 조용히 숨긴다 */
  async function renderStats(count) {
    const el = $('shopCount'); if (!el) return;
    let n = count;
    if (n === undefined) {
      try { const r = await fetch('/api/stats'); const j = r.ok ? await r.json() : null; n = (j && j.status === 'OK') ? j.paid : null; } catch (e) { n = null; }
    }
    const ok = Number.isInteger(n) && n >= STATS_MIN_SHOW;
    el.hidden = !ok;
    if (ok) el.textContent = `지금까지 ${won(n)}명이 봉인을 풀었소. 결제 확인 서버가 센 숫자요.`;
  }
  /** 이 사람의 결제 번호(리포트 또는 전부 묶음 열림 표시에서). 후기 폼에 적어 실제 구매자인지 확인하는 용도 — 개인정보가 아니다 */
  function paidIdFor(sd) {
    if (!sd) return '';
    for (const k of [`byeoksa.paid.report.${sajuKey(sd)}`, `byeoksa.paid.bundle.${sajuKey(sd)}`]) {
      try { const v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && v.paymentId) return String(v.paymentId); } catch (e) { /* 무시 */ }
    }
    return '';
  }
  /** 리포트 끝 '후기 남기기': 구글 폼 주소가 있을 때만 */
  function renderReviewAsk() {
    const box = $('reviewAsk'), link = $('reviewAskLink'), idEl = $('reviewAskId');
    if (!box || !link) return;
    box.hidden = !REVIEW_FORM_URL;
    if (!REVIEW_FORM_URL) return;
    link.href = REVIEW_FORM_URL;
    const pid = paidIdFor(typeof currentSajuData !== 'undefined' ? currentSajuData : null);
    const viaEvent = /^event/.test(pid);   // 무료 코드로 연 리포트 (업데이트 45)
    if (idEl) { idEl.hidden = !pid; idEl.textContent = viaEvent ? "무료 코드로 열었으니 후기의 결제 번호 칸에는 '무료 이벤트'라고 적어 주시오." : pid ? `결제 번호 ${pid} (후기에 적어 주면 확인이 빠르오)` : ''; }
  }
  document.addEventListener('DOMContentLoaded', () => { renderReviews(); renderStats(); });

  window.openBundleFromShelf = openBundleFromShelf;
  window.BYEOKSA_SHOP = { openBundle, openBundleFromShelf, afterCompat, renderShopShelf, newYearData, compatDetailData, NY, targetYear,
    // 후기·결제 수 (테스트에서 값을 넣어 본다)
    renderReviews, renderStats, renderReviewAsk, setReviews: list => { REVIEWS = Array.isArray(list) ? list : []; renderReviews(); }, setReviewFormUrl: url => { REVIEW_FORM_URL = url || ''; renderReviewAsk(); } };
})();
