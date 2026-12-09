/* 반짝이네 삼촌 — 홈페이지 관리(디자인 관리) 화면
 * index.html의 로그인(token)과 api()를 그대로 사용합니다.
 * 저장 위치: Supabase public.site_content (draft/published), public.site_content_history, Storage 'site-images'
 */
'use strict';
(() => {
const SITE_BASE = '../main/';
const BUCKET = 'site-images';
const SERVICE_OPTIONS = {
  homecare: ['입주청소', '이사청소', '거주청소'],
  business: ['사무실 정기청소', '상가 정기청소', '병원·학원 청소', '공용 계단 청소'],
  appliance: ['에어컨 분해청소', '냉장고 청소', '세탁기 청소']
};
const LOCKED_STEPS = ['service', 'size', 'schedule', 'address', 'contact']; // 저장에 꼭 필요한 질문(숨김 불가)
const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v); } kids.flat().forEach(c => c != null && n.append(c.nodeType ? c : document.createTextNode(String(c)))); return n; };
const clone = o => JSON.parse(JSON.stringify(o));
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const set = (o, p, v) => { const ks = p.split('.'); let c = o; ks.slice(0, -1).forEach(k => { if (c[k] == null || typeof c[k] !== 'object') c[k] = {}; c = c[k]; }); c[ks[ks.length - 1]] = v; };
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const merge = (d, o) => { if (!isObj(d) || !isObj(o)) return o === undefined ? d : o; const r = Object.assign({}, d); Object.keys(o).forEach(k => { r[k] = merge(d[k], o[k]); }); return r; };
const fmt = v => v ? new Date(v).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const DEFAULTS = window.SITE_CONTENT ? clone(window.SITE_CONTENT) : null;

let draft = null, meta = { published: null, draft: null }, dirty = false, current = 'site';

/* ── 편집 항목 정의 ── */
const F = {
  text: (path, label, o = {}) => ({ t: 'text', path, label, ...o }),
  area: (path, label, o = {}) => ({ t: 'textarea', path, label, ...o }),
  url: (path, label, o = {}) => ({ t: 'url', path, label, ...o }),
  toggle: (path, label, o = {}) => ({ t: 'toggle', path, label, ...o }),
  image: (path, label, o = {}) => ({ t: 'image', path, label, ...o }),
  lines: (path, label, o = {}) => ({ t: 'lines', path, label, ...o }),
  list: (path, label, fields, o = {}) => ({ t: 'list', path, label, fields, ...o })
};
function lpSections() {
  const k = 'lp_movein', pv = 'movein.html';
  return [
    { id: 'lp_movein', group: '광고 랜딩페이지', name: '입주청소 랜딩', desc: '네이버 광고 등에 연결하는 입주청소 전용 페이지입니다. 전후 사진과 작업 디테일 사진은 이 메뉴에서 따로 관리하고, FAQ·진행 절차·추가 요금 안내는 [입주청소] 메뉴의 내용을 함께 씁니다.', preview: pv, fields: [
      F.text(`${k}.kwTemplate`, '검색어 안내 문구', { max: 40, hint: '{kw} 자리에 고객이 검색한 단어가 들어갑니다. 예: ‘{kw}’ 찾고 계셨나요?' }),
      F.text(`${k}.hero.eyebrow`, '첫 화면 — 작은 제목', { max: 40 }), F.area(`${k}.hero.title`, '첫 화면 — 큰 제목', { required: true, rows: 3 }), F.area(`${k}.hero.lead`, '첫 화면 — 설명 문장', { rows: 2 }),
      F.text(`${k}.hero.startLabel`, '빠른 시작 질문', { max: 30 }), F.image(`${k}.hero.image`, '첫 화면 — 대표 사진'),
      F.list(`${k}.hero.images`, '첫 화면 — 슬라이드 사진', [F.image('image', '작업 사진')], { min: 0, max: 10, hint: '2장 이상 넣으면 4초마다 바뀌며 나옵니다. 비워두면 위 대표 사진 1장만 보입니다. 고객 얼굴·주소가 보이지 않게 해주세요.' }),
      F.text(`${k}.price.text`, '최소 가격 표시 (선택)', { max: 40, hint: '예: 25평 기준 30만 원부터 — 비워두면 가격 상자가 숨겨집니다.' }), F.text(`${k}.price.note`, '가격 아래 작은 안내', { max: 80 }),
      F.list(`${k}.trust`, '안심 카드', [F.text('title', '제목', { required: true, max: 24 }), F.text('desc', '설명', { max: 50 })], { min: 0, max: 4 }),
      F.area(`${k}.heads.concerns.title`, '고민 구역 제목', { rows: 2 }), F.area(`${k}.heads.work.title`, '사진 구역 제목', { rows: 2 }), F.text(`${k}.heads.work.lead`, '사진 구역 설명', { max: 60 }),
      F.list(`${k}.gallery`, '작업 전후 사진', [F.text('title', '공간/제품 이름', { required: true, max: 20 }), F.text('desc', '한 줄 설명', { max: 30 }), F.image('before', '작업 전 (BEFORE)'), F.image('after', '작업 후 (AFTER)')], { min: 0, max: 12, hint: '같은 자리·같은 각도에서 찍은 실제 작업 사진만 올려주세요. 고객 얼굴·주소·호수가 보이지 않게 해주세요.' }),
      F.area(`${k}.heads.details.title`, '작업 디테일 구역 제목', { rows: 2 }), F.text(`${k}.heads.details.lead`, '작업 디테일 구역 설명', { max: 60 }),
      F.list(`${k}.details`, '작업 디테일 사진', [F.text('title', '제목', { required: true, max: 20 }), F.text('desc', '설명', { max: 50 }), F.image('image', '사진')], { min: 0, max: 8 }), F.area(`${k}.heads.process.title`, '절차 구역 제목', { rows: 2 }),
      F.area(`${k}.heads.extra.title`, '추가 요금 구역 제목', { rows: 2 }), F.area(`${k}.heads.faq.title`, 'FAQ 구역 제목', { rows: 2 }),
      F.area(`${k}.cta.title`, '마지막 구역 — 제목', { rows: 2 }), F.text(`${k}.cta.lead`, '마지막 구역 — 설명', { max: 80 }) ] }
  ];
}
function officeSections() {
  const k = 'office', name = '정기청소', pv = 'business.html';
  const head = (sec, label, lead = true) => [F.area(`${k}.heads.${sec}.title`, `${label} — 구역 제목`, { rows: 2 })].concat(lead ? [F.area(`${k}.heads.${sec}.lead`, `${label} — 구역 설명`, { rows: 2 })] : []);
  return [
    { id: 'office_text', group: name, name: '문구', desc: '정기청소 페이지의 제목과 안내 문구입니다.', preview: pv, fields: [
      F.text(`${k}.hero.eyebrow`, '첫 화면 — 작은 제목', { max: 40 }), F.area(`${k}.hero.title`, '첫 화면 — 큰 제목', { required: true, rows: 3, hint: '줄바꿈이 그대로 보입니다.' }), F.area(`${k}.hero.lead`, '첫 화면 — 설명 문장', { rows: 2 }),
      F.image(`${k}.hero.image`, '첫 화면 — 배경 사진', { hint: '어둡게 깔리는 배경 사진입니다. 작업 현장 사진을 추천합니다.' }),
      F.list(`${k}.promises`, '첫 화면 아래 약속 카드', [F.text('title', '제목', { required: true, max: 20 }), F.text('desc', '설명', { max: 40 })], { min: 0, max: 4 }),
      ...head('audience', '공간 유형'),
      F.list(`${k}.audience`, '공간 유형 카드', [F.text('tag', '공간 이름', { required: true, max: 20 }), F.text('quote', '고객의 말 (따옴표 안 문장)', { max: 60 }), F.lines('points', '관리 포인트 (한 줄에 하나)'),
        F.text('service', '견적 질문지 연결', { max: 20, hint: '견적 질문지 1번 선택지 이름과 같게 적으면, 카드에서 바로 그 선택지로 시작합니다.' })], { min: 1, max: 6 }),
      ...head('principles', '계약 원칙'), F.list(`${k}.principles`, '계약 원칙', [F.text('title', '제목', { required: true, max: 30 }), F.area('desc', '설명', { rows: 2 })], { min: 1, max: 5 }),
      ...head('scope', '관리 범위', false), F.text(`${k}.scopeNote`, '관리 범위 — 구역 설명', { max: 120 }),
      F.list(`${k}.scope`, '관리 범위 카드', [F.text('area', '공간 이름', { required: true, max: 20 }), F.lines('items', '작업 항목 (한 줄에 하나)')], { min: 1, max: 8 }),
      ...head('services', '서비스'), F.list(`${k}.services`, '서비스 카드', [F.text('title', '서비스 이름', { required: true, max: 20 }), F.area('desc', '설명', { rows: 2 }), F.lines('tags', '태그 (한 줄에 하나)'), F.image('image', '사진'),
        F.text('link', '자세히 보기 연결 페이지 (선택)', { max: 30, hint: '예: appliance.html — 비워두면 견적 문의 버튼이 나옵니다.' })], { min: 1, max: 6 }),
      ...head('process', '진행 절차'), F.list(`${k}.process`, '진행 절차 단계', [F.text('title', '단계 이름', { required: true, max: 20 }), F.text('desc', '설명', { max: 60 })], { min: 1, max: 6 }),
      F.area(`${k}.cta.title`, '맨 아래 배너 — 제목', { rows: 2 }), F.text(`${k}.cta.lead`, '맨 아래 배너 — 설명', { max: 80 }) ] },
    { id: 'office_gallery', group: name, name: '작업 사진', desc: '정기청소 페이지의 전후 사진입니다. "분류"가 같은 사진끼리 위쪽 버튼으로 걸러 볼 수 있습니다. 고객 얼굴·상호·주소가 보이지 않게 해주세요.', preview: pv, fields: [
      ...head('cases', '작업 사진'), F.list(`${k}.cases`, '전후 사진', [F.text('title', '사진 이름', { required: true, max: 20 }), F.text('category', '분류 (예: 사무실, 병원 · 학원)', { max: 20 }), F.image('before', '작업 전 (BEFORE)'), F.image('after', '작업 후 (AFTER)')], { min: 0, max: 24 }) ] },
    { id: 'office_faq', group: name, name: 'FAQ', desc: '정기청소 페이지의 자주 묻는 질문입니다.', preview: pv, fields: [
      ...head('faq', 'FAQ'), F.list(`${k}.faq`, '질문과 답변', [F.text('q', '질문', { required: true, max: 80 }), F.area('a', '답변', { required: true, rows: 3 })], { min: 0, max: 20 }) ] },
    { id: 'business_quote', group: name, name: '견적 질문지', desc: '정기청소 견적 질문지입니다. 질문 문구와 선택지를 바꾸거나, 질문을 숨기거나 새로 추가할 수 있습니다.', preview: pv, custom: 'quote', quoteKey: 'business' }
  ];
}
function pageSections(k, name) {
  const head = (sec, label, lead = true) => [F.area(`${k}.heads.${sec}.title`, `${label} — 구역 제목`, { rows: 2 })].concat(lead ? [F.area(`${k}.heads.${sec}.lead`, `${label} — 구역 설명`, { rows: 2 })] : []);
  const pv = k + '.html';
  return [
    { id: k + '_text', group: name, name: '문구', desc: `${name} 페이지의 제목과 안내 문구입니다.`, preview: pv, fields: [
      F.text(`${k}.hero.eyebrow`, '첫 화면 — 작은 제목 (영문)', { max: 40 }), F.area(`${k}.hero.title`, '첫 화면 — 큰 제목', { required: true, rows: 3, hint: '줄바꿈이 그대로 보입니다.' }), F.area(`${k}.hero.lead`, '첫 화면 — 설명 문장', { rows: 2 }),
      F.image(`${k}.hero.image`, '첫 화면 — 대표 사진'),
      F.list(`${k}.hero.meta`, '첫 화면 — 아래 안내 3칸', [F.text('k', '항목', { max: 12 }), F.text('v', '내용', { max: 30 })], { min: 0, max: 4 }),
      ...head('concerns', '고민'), F.list(`${k}.concerns`, '고민 항목', [F.text('title', '제목', { required: true, max: 20 }), F.text('desc', '설명', { max: 50 })], { min: 1, max: 8 }),
      ...head('types', '서비스 종류'), F.list(`${k}.types`, '서비스 종류 탭', [F.text('title', '서비스 이름', { required: true, max: 20, hint: '견적 질문지 1번 선택지와 이름이 같으면, 탭에서 바로 그 선택지로 시작합니다.' }), F.area('desc', '설명', { rows: 2 }), F.image('image', '사진')], { min: 1, max: 6 }),
      ...head('scope', '작업 범위', false), F.text(`${k}.scopeNote`, '작업 범위 — 구역 설명', { max: 120 }),
      F.list(`${k}.scope`, '작업 범위 카드', [F.text('area', '공간/제품 이름', { required: true, max: 20 }), F.lines('items', '작업 항목 (한 줄에 하나)')], { min: 1, max: 8 }),
      ...head('process', '진행 절차'), F.list(`${k}.process`, '진행 절차 단계', [F.text('title', '단계 이름', { required: true, max: 20 }), F.text('desc', '설명', { max: 60 })], { min: 1, max: 6 }),
      ...head('extra', '추가 요금·제외 범위', false), F.text(`${k}.extraNote`, '추가 요금·제외 범위 — 구역 설명', { max: 120 }),
      F.text(`${k}.extra.addedTitle`, '왼쪽 상자 제목', { max: 30, hint: '비워두면 "추가 요금이 생길 수 있는 경우"' }), F.lines(`${k}.extra.added`, '왼쪽 상자 항목 (한 줄에 하나)'),
      F.text(`${k}.extra.excludedTitle`, '오른쪽 상자 제목', { max: 30, hint: '비워두면 "기본 작업에서 제외되는 범위"' }), F.lines(`${k}.extra.excluded`, '오른쪽 상자 항목 (한 줄에 하나)'),
      F.area(`${k}.cta.title`, '맨 아래 초록 배너 문구', { rows: 2 }) ] },
    { id: k + '_gallery', group: name, name: '작업 사진', desc: `${name} 페이지의 전후 사진입니다. 실제 작업 사진만 올려주세요. 고객 얼굴·주소·호수가 보이지 않게 해주세요.`, preview: pv, fields: [
      ...head('work', '작업 사진'), F.list(`${k}.gallery`, '전후 사진', [F.text('title', '공간/제품 이름', { required: true, max: 20 }), F.image('before', '작업 전 (BEFORE)'), F.image('after', '작업 후 (AFTER)')], { min: 0, max: 12 }) ] },
    { id: k + '_faq', group: name, name: 'FAQ', desc: `${name} 페이지의 자주 묻는 질문입니다.`, preview: pv, fields: [
      ...head('faq', 'FAQ'), F.list(`${k}.faq`, '질문과 답변', [F.text('q', '질문', { required: true, max: 80 }), F.area('a', '답변', { required: true, rows: 3 })], { min: 0, max: 20 }) ] },
    { id: k + '_quote', group: name, name: '견적 질문지', desc: `${name} 견적 질문지입니다. 질문 문구와 선택지를 바꾸거나, 질문을 숨기거나 새로 추가할 수 있습니다.`, preview: pv, custom: 'quote', quoteKey: k }
  ];
}
const SECTIONS = [
  { id: 'site', name: '기본 정보·링크', desc: '홈페이지 아래쪽 사업자 정보와 카카오톡·블로그 링크입니다.', fields: [
    F.text('site.brand', '브랜드 이름', { required: true, max: 30 }),
    F.text('site.region', '서비스 지역', { max: 40 }),
    F.url('site.kakaoUrl', '카카오톡 오픈채팅 주소', { prefix: 'https://open.kakao.com/', required: true }),
    F.url('site.blogUrl', '네이버 블로그 주소'),
    F.text('site.phone', '전화번호', { max: 20, hint: '비워두면 표시하지 않습니다.' }),
    F.text('site.business.name', '상호', { max: 40 }), F.text('site.business.owner', '대표자', { max: 20 }),
    F.text('site.business.regNo', '사업자등록번호', { max: 20 }), F.text('site.business.mailOrderNo', '통신판매업 신고번호 (있는 경우)', { max: 30 }), F.text('site.business.privacyOfficer', '개인정보 보호책임자 성명', { max: 20, hint: '개인정보 처리방침과 하단에 표시됩니다. 보통 대표자 본인입니다.' }), F.text('site.business.address', '사업장 주소', { max: 100 }),
    F.text('site.business.email', '이메일', { max: 60 }),
    F.list('stats', '실적 숫자 (예: 누적 작업건수)', [F.text('value', '숫자 (실제 숫자만, 예: 1250)', { max: 9, hint: '비워두면 이 항목이 숨겨집니다. 모두 비우면 구역 전체가 숨겨집니다.' }), F.text('suffix', '숫자 뒤 기호 (예: +, 건, %)', { max: 3 }), F.text('label', '설명 (예: 누적 작업건수)', { max: 20 }),
      F.text('icon', '아이콘 (bucket / building / heart)', { max: 10 })], { min: 0, max: 3 }) ] },
  { id: 'banner', name: '공지 배너', desc: '모든 페이지 맨 위에 한 줄로 나오는 공지입니다. 이벤트·휴무 안내에 쓰세요.', fields: [
    F.toggle('banner.enabled', '배너 보이기'), F.text('banner.text', '배너 문구', { max: 80 }), F.url('banner.link', '누르면 이동할 주소 (선택)') ] },
  { id: 'tracking', name: '광고 추적 코드', desc: '광고에서 들어온 고객이 견적을 신청하면 각 광고 관리자에 "전환"으로 기록되게 하는 설정입니다. 사용하는 광고의 ID만 입력하세요. 비워둔 항목은 실행되지 않습니다.', fields: [
    F.text('tracking.naverWa', '네이버 공통 스크립트 ID (s_로 시작)', { max: 40, hint: '네이버 검색광고 > 도구 > 프리미엄 로그분석 / 전환추적 설정에서 확인합니다. 견적 신청 완료 시 "신청/예약" 전환으로 기록됩니다.' }),
    F.text('tracking.metaPixel', '메타(페이스북·인스타) 픽셀 ID (숫자)', { max: 20, hint: '메타 이벤트 관리자 > 데이터 소스에서 확인합니다. 견적 신청 = Lead, 카톡·전화 클릭 = Contact 로 기록됩니다.' }),
    F.text('tracking.googleAds', '구글 광고 전환 ID (AW-로 시작)', { max: 20 }),
    F.text('tracking.googleAdsLeadLabel', '구글 광고 전환 라벨 — 견적 신청', { max: 40, hint: '구글 광고 > 목표 > 전환 > 전환 액션의 "태그 설정"에서 send_to 값의 / 뒤 부분입니다.' }),
    F.text('tracking.googleAdsContactLabel', '구글 광고 전환 라벨 — 카톡·전화 클릭 (선택)', { max: 40 }),
    F.text('tracking.ga4', 'GA4 측정 ID (G-로 시작, 선택)', { max: 20, hint: '방문자·유입 경로 분석용입니다.' }) ] },
  { id: 'home', name: '메인페이지', desc: '첫 화면 문구와 서비스 카드 3개입니다.', preview: 'index.html', fields: [
    F.text('home.eyebrow', '작은 제목 (영문)', { max: 40 }), F.area('home.title', '큰 제목', { required: true, rows: 2, hint: '줄바꿈이 그대로 보입니다.' }), F.area('home.lead', '설명 문장', { rows: 2 }),
    F.list('home.services', '서비스 카드', [F.text('title', '서비스 이름', { required: true, max: 20 }), F.text('desc', '한 줄 설명', { max: 40 }), F.image('image', '카드 사진')], { fixed: true }) ] },
  ...pageSections('homecare', '입주청소'),
  ...officeSections(),
  ...lpSections(),
  ...pageSections('appliance', '가전청소')
];

/* ── 화면 뼈대 ── */
const root = document.getElementById('viewEditor');
function shell() {
  root.replaceChildren(
    el('div', { class: 'ed-bar card' },
      el('div', { class: 'ed-status', id: 'edStatus' }),
      el('div', { class: 'row' },
        el('button', { class: 'secondary', type: 'button', onclick: openHistory }, '게시 기록·되돌리기'),
        el('button', { class: 'secondary', type: 'button', onclick: openPreview }, '미리보기'),
        el('button', { class: 'secondary', type: 'button', id: 'edSave', onclick: saveDraft }, '임시 저장'),
        el('button', { type: 'button', id: 'edPublish', onclick: publish }, '홈페이지에 게시'))),
    el('div', { class: 'ed-wrap' },
      el('nav', { class: 'ed-nav', id: 'edNav' }, SECTIONS.flatMap((s, i) => [s.group && (i === 0 || SECTIONS[i - 1].group !== s.group) ? el('div', { class: 'ed-group' }, s.group) : null, el('button', { type: 'button', 'data-id': s.id, onclick: () => go(s.id) }, s.name)])),
      el('div', { class: 'ed-body card', id: 'edBody' }),
      el('aside', { class: 'ed-live card', id: 'edLive' },
        el('div', { class: 'ed-livebar' },
          el('select', { id: 'edLivePage', 'aria-label': '미리보기 페이지', onchange: e => { live.page = e.target.value; liveLoad(false); } }, PAGES.map(([v, n]) => el('option', { value: v }, n))),
          el('div', { class: 'ed-seg' },
            el('button', { type: 'button', id: 'edLivePc', class: 'on', onclick: () => liveDevice(false) }, 'PC'),
            el('button', { type: 'button', id: 'edLiveM', onclick: () => liveDevice(true) }, '모바일')),
          el('button', { type: 'button', class: 'mini', title: '크게 보기', onclick: openPreview }, '크게 보기')),
        el('p', { class: 'ed-livehint' }, '편집 칸을 누르면 홈페이지 어디에 나오는지 주황색 테두리로 표시됩니다.'),
        el('div', { class: 'ed-livebox', id: 'edLiveBox' }))),
    el('p', { class: 'ed-msg', id: 'edMsg', role: 'status' }));
  root.querySelector('#edBody').addEventListener('focusin', onFieldFocus);
  root.querySelector('#edBody').addEventListener('click', onFieldFocus);
  addEventListener('resize', liveScale);
}
function status() {
  const s = document.getElementById('edStatus'); if (!s) return;
  s.replaceChildren(el('b', {}, dirty ? '● 저장 안 된 변경 있음' : '변경 사항 없음'), el('span', {}, `게시본 ${meta.published ? fmt(meta.published) : '없음(기본 문구 사용 중)'} · 임시 저장 ${meta.draft ? fmt(meta.draft) : '없음'}`));
  s.classList.toggle('dirty', dirty);
}
const msg = (t, bad) => { const m = document.getElementById('edMsg'); if (m) { m.textContent = t; m.className = 'ed-msg' + (bad ? ' bad' : ''); } };
function touched() { dirty = true; status(); clearTimeout(live.timer); live.timer = setTimeout(() => liveLoad(true), 700); }
function go(id) { current = id; document.querySelectorAll('#edNav button').forEach(b => b.classList.toggle('on', b.dataset.id === id)); renderSection(); const sp = SECTIONS.find(x => x.id === id).preview; if (sp && sp !== live.page) { live.page = sp; live.focus = null; liveLoad(false); } else if (!live.frame) liveLoad(false); }

/* ── 항목 그리기 ── */
function renderSection() {
  const s = SECTIONS.find(x => x.id === current); const body = document.getElementById('edBody');
  body.replaceChildren(el('h3', {}, (s.group ? s.group + ' · ' : '') + s.name), el('p', { class: 'ed-desc' }, s.desc));
  if (s.custom === 'quote') body.append(quoteEditor(s.quoteKey)); else s.fields.forEach(f => body.append(field(f, draft, f.path, { path: f.path })));
}
function field(f, obj, path, loc) {
  const v = get(obj, path); const id = 'f' + Math.random().toString(36).slice(2, 9);
  const wrap = el('div', { class: 'ed-field' + (f.t === 'list' ? ' ed-listwrap' : '') });
  if (loc) { wrap.dataset.lp = loc.path; if (loc.index != null) wrap.dataset.li = loc.index; wrap.dataset.ll = f.label; }
  const lab = el('label', { for: id }, f.label, f.required ? el('em', {}, ' *') : null);
  if (f.t === 'text' || f.t === 'url') {
    const i = el('input', { id, value: v ?? '', maxlength: f.max || (f.t === 'url' ? 300 : 200), placeholder: f.t === 'url' ? (f.prefix || 'https://') : '', inputmode: f.t === 'url' ? 'url' : null });
    i.addEventListener('input', () => { set(obj, path, i.value); touched(); });
    wrap.append(lab, i);
  } else if (f.t === 'textarea') {
    const i = el('textarea', { id, rows: f.rows || 3, maxlength: f.max || 600 }); i.value = v ?? '';
    i.addEventListener('input', () => { set(obj, path, i.value); touched(); }); wrap.append(lab, i);
  } else if (f.t === 'lines') {
    const i = el('textarea', { id, rows: Math.max(3, (v || []).length + 1) }); i.value = (v || []).join('\n');
    i.addEventListener('input', () => { set(obj, path, i.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 20)); touched(); }); wrap.append(lab, i);
  } else if (f.t === 'toggle') {
    const i = el('input', { id, type: 'checkbox' }); i.checked = !!v;
    i.addEventListener('change', () => { set(obj, path, i.checked); touched(); });
    wrap.classList.add('ed-toggle'); wrap.append(i, lab);
  } else if (f.t === 'image') {
    wrap.append(lab, imageField(obj, path));
  } else if (f.t === 'list') {
    wrap.append(el('div', { class: 'ed-listhd' }, el('strong', {}, f.label)), listField(f, obj, path));
  }
  if (f.hint) wrap.append(el('small', {}, f.hint));
  return wrap;
}
function listField(f, obj, path) {
  const box = el('div', { class: 'ed-list' });
  const draw = () => {
    const arr = get(obj, path) || []; box.replaceChildren();
    arr.forEach((item, i) => {
      const tools = f.fixed ? [] : [
        el('button', { type: 'button', class: 'mini', title: '위로', disabled: i === 0, onclick: () => { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; touched(); draw(); } }, '↑'),
        el('button', { type: 'button', class: 'mini', title: '아래로', disabled: i === arr.length - 1, onclick: () => { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; touched(); draw(); } }, '↓'),
        el('button', { type: 'button', class: 'mini danger', disabled: arr.length <= (f.min || 0), onclick: () => { if (confirm('이 항목을 삭제할까요?')) { arr.splice(i, 1); touched(); draw(); } } }, '삭제')];
      box.append(el('div', { class: 'ed-item' }, el('div', { class: 'ed-itemhd' }, el('span', {}, `${i + 1}`), ...tools), f.fields.map(sf => field(sf, item, sf.path, { path, index: i }))));
    });
    if (!f.fixed && arr.length < (f.max || 20)) box.append(el('button', { type: 'button', class: 'secondary ed-add', onclick: () => { const n = {}; f.fields.forEach(sf => set(n, sf.path, sf.t === 'lines' ? [] : '')); if (!get(obj, path)) set(obj, path, []); get(obj, path).push(n); touched(); draw(); } }, '+ 항목 추가'));
  };
  draw(); return box;
}
function imageField(obj, path) {
  const box = el('div', { class: 'ed-img' });
  const draw = () => {
    const url = get(obj, path) || ''; box.replaceChildren();
    box.append(url ? el('img', { src: /^(assets|images)\//.test(url) ? SITE_BASE + url : url, alt: '' }) : el('div', { class: 'ed-noimg' }, '사진 없음'));
    const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return;
      try { msg('사진을 줄이고 올리는 중…'); const u = await uploadImage(f); set(obj, path, u); touched(); draw(); msg('사진을 올렸습니다. 게시해야 홈페이지에 반영됩니다.'); }
      catch (e) { msg('사진을 올리지 못했습니다: ' + e.message, true); }
    });
    box.append(el('div', { class: 'row' }, el('button', { type: 'button', class: 'secondary', onclick: () => file.click() }, url ? '사진 바꾸기' : '사진 올리기'),
      url ? el('button', { type: 'button', class: 'secondary', onclick: () => { set(obj, path, ''); touched(); draw(); } }, '사진 빼기') : null, file));
  };
  draw(); return box;
}

/* ── 견적 질문지 편집 ── */
function quoteEditor(qk) {
  const steps = get(draft, `quote.${qk}.steps`) || [];
  const box = el('div', { class: 'ed-quote' });
  const draw = () => {
    box.replaceChildren();
    steps.forEach((s, i) => {
      const locked = LOCKED_STEPS.includes(s.id); const custom = s.id.startsWith('custom_');
      const card = el('div', { class: 'ed-item' + (s.hidden ? ' off' : ''), 'data-lp': `quote.${qk}.steps`, 'data-step': s.id, 'data-ll': s.title });
      const hd = el('div', { class: 'ed-itemhd' }, el('span', {}, `${i + 1}`), el('b', { class: 'ed-kind' }, { single: '하나 선택', multi: '여러 개 선택', text: '직접 입력', schedule: '날짜·시간', notes: '요청 사항', contact: '연락처·동의' }[s.type] || s.type),
        el('button', { type: 'button', class: 'mini', disabled: i === 0 || s.id === 'service' || steps[i - 1].id === 'service', onclick: () => { [steps[i - 1], steps[i]] = [steps[i], steps[i - 1]]; touched(); draw(); } }, '↑'),
        el('button', { type: 'button', class: 'mini', disabled: i >= steps.length - 2 || s.id === 'contact', onclick: () => { [steps[i + 1], steps[i]] = [steps[i], steps[i + 1]]; touched(); draw(); } }, '↓'),
        locked ? el('span', { class: 'ed-lock' }, '필수 질문') : el('button', { type: 'button', class: 'mini', onclick: () => { s.hidden = !s.hidden; touched(); draw(); } }, s.hidden ? '다시 보이기' : '숨기기'),
        custom ? el('button', { type: 'button', class: 'mini danger', onclick: () => { if (confirm('이 질문을 삭제할까요?')) { steps.splice(i, 1); touched(); draw(); } } }, '삭제') : null);
      card.append(hd, field(F.text('title', '질문', { required: true, max: 60 }), s, 'title'), field(F.text('hint', '도움말 (선택)', { max: 120 }), s, 'hint'));
      if (s.type === 'text') card.append(field(F.text('placeholder', '입력칸 예시 문구', { max: 60 }), s, 'placeholder'));
      if (Array.isArray(s.options)) card.append(optionsEditor(s, qk));
      box.append(card);
    });
    box.append(el('div', { class: 'row' },
      el('button', { type: 'button', class: 'secondary', onclick: () => addQuestion('single') }, '+ 새 질문 (하나 선택)'),
      el('button', { type: 'button', class: 'secondary', onclick: () => addQuestion('multi') }, '+ 새 질문 (여러 개 선택)')));
  };
  const addQuestion = type => {
    const at = steps.findIndex(s => s.id === 'schedule'); const q = { id: 'custom_' + Date.now().toString(36), label: '추가 질문', type, title: '새 질문', hint: '', columns: 2, options: [{ label: '선택지 1' }, { label: '선택지 2' }] };
    steps.splice(at >= 0 ? at : steps.length - 1, 0, q); touched(); draw();
  };
  draw(); return box;
}
function optionsEditor(s, qk) {
  const SV = SERVICE_OPTIONS[qk] || [];
  const box = el('div', { class: 'ed-opts' });
  const draw = () => {
    box.replaceChildren(el('div', { class: 'ed-listhd' }, el('strong', {}, '선택지')));
    s.options.forEach((o, i) => {
      const row = el('div', { class: 'ed-opt' });
      const lab = el('input', { value: o.label || '', maxlength: 30, placeholder: '선택지 이름', 'aria-label': '선택지 이름' }); lab.addEventListener('input', () => { o.label = lab.value; touched(); });
      const sub = el('input', { value: o.sub || '', maxlength: 40, placeholder: '작은 설명 (선택)', 'aria-label': '작은 설명' }); sub.addEventListener('input', () => { o.sub = sub.value; touched(); });
      row.append(lab, sub);
      if (s.id === 'service') { const sel = el('select', { 'aria-label': '저장될 서비스 분류' }, SV.map(v => el('option', { value: v, selected: o.service === v }, '분류: ' + v))); sel.addEventListener('change', () => { o.service = sel.value; touched(); }); if (!o.service) o.service = SV[0]; row.append(sel); }
      if (s.type === 'multi') { const n = el('input', { type: 'checkbox', title: '다른 선택과 함께 고를 수 없는 "해당 없음" 선택지' }); n.checked = !!o.none; n.addEventListener('change', () => { o.none = n.checked; touched(); }); row.append(el('label', { class: 'ed-none' }, n, '해당 없음')); }
      row.append(el('button', { type: 'button', class: 'mini', disabled: i === 0, onclick: () => { [s.options[i - 1], s.options[i]] = [s.options[i], s.options[i - 1]]; touched(); draw(); } }, '↑'),
        el('button', { type: 'button', class: 'mini danger', disabled: s.options.length <= 2, onclick: () => { s.options.splice(i, 1); touched(); draw(); } }, '삭제'));
      box.append(row);
    });
    if (s.options.length < 12) box.append(el('button', { type: 'button', class: 'secondary ed-add', onclick: () => { s.options.push(s.id === 'service' ? { label: '', service: SV[0] } : { label: '' }); touched(); draw(); } }, '+ 선택지 추가'));
  };
  draw(); return box;
}

/* ── 검사 ── */
function validate(c) {
  const errs = [];
  const https = (v, name, prefix) => { if (v && !(prefix ? v.startsWith(prefix) : /^https:\/\/[^\s]+$/.test(v))) errs.push(`${name}: ${prefix || 'https://'} 로 시작해야 합니다.`); };
  https(get(c, 'site.kakaoUrl'), '카카오톡 주소', 'https://open.kakao.com/'); https(get(c, 'site.blogUrl'), '블로그 주소'); https(get(c, 'banner.link'), '배너 링크');
  if (!get(c, 'site.kakaoUrl')) errs.push('카카오톡 오픈채팅 주소를 입력해 주세요.');
  if (get(c, 'banner.enabled') && !String(get(c, 'banner.text') || '').trim()) errs.push('배너를 켜려면 배너 문구가 필요합니다.');
  [['home.title', '메인 큰 제목'], ['homecare.hero.title', '입주청소 큰 제목'], ['office.hero.title', '정기청소 큰 제목'], ['appliance.hero.title', '가전청소 큰 제목'], ['site.brand', '브랜드 이름']].forEach(([p, n]) => { if (!String(get(c, p) || '').trim()) errs.push(n + '을(를) 입력해 주세요.'); });
  const NAMES = { homecare: '입주청소', business: '정기청소', appliance: '가전청소' };
  Object.keys(NAMES).forEach(k => { const N = NAMES[k];
    const ck = k === 'business' ? 'office' : k;
    (get(c, ck + '.faq') || []).forEach((x, i) => { if (!String(x.q || '').trim() || !String(x.a || '').trim()) errs.push(`${N} FAQ ${i + 1}번: 질문과 답변을 모두 입력해 주세요.`); });
    (get(c, ck + (k === 'business' ? '.cases' : '.gallery')) || []).forEach((x, i) => { if (!String(x.title || '').trim()) errs.push(`${N} 작업 사진 ${i + 1}번: 이름을 입력해 주세요.`); });
    (get(c, `quote.${k}.steps`) || []).forEach((s, i) => {
      if (!String(s.title || '').trim()) errs.push(`${N} 질문지 ${i + 1}번: 질문 문구가 비어 있습니다.`);
      if (Array.isArray(s.options)) { if (s.options.filter(o => String(o.label || '').trim()).length < 2) errs.push(`${N} 질문지 ${i + 1}번: 선택지가 2개 이상 필요합니다.`); s.options.forEach((o, j) => { if (!String(o.label || '').trim()) errs.push(`${N} 질문지 ${i + 1}번 선택지 ${j + 1}: 이름이 비어 있습니다.`); }); }
      if (s.id === 'service' && s.options.some(o => !(SERVICE_OPTIONS[k] || []).includes(o.service))) errs.push(`${N} 질문지 1번: 각 선택지의 서비스 분류를 골라주세요.`);
    });
  });
  (get(c, 'stats') || []).forEach((x, i) => { const v = String(x.value || '').trim(); if (v && !/^[0-9][0-9,]*$/.test(v)) errs.push(`실적 숫자 ${i + 1}번: 숫자만 입력해 주세요.`); });
  const TR = { naverWa: [/^s_[0-9a-zA-Z]{6,30}$/, '네이버 ID는 s_로 시작해야 합니다.'], metaPixel: [/^[0-9]{10,20}$/, '메타 픽셀 ID는 숫자만 입력합니다.'], googleAds: [/^AW-[0-9]{6,15}$/, '구글 광고 ID는 AW-숫자 형식입니다.'], googleAdsLeadLabel: [/^[A-Za-z0-9_-]{4,40}$/, '구글 전환 라벨 형식을 확인해 주세요.'], googleAdsContactLabel: [/^[A-Za-z0-9_-]{4,40}$/, '구글 전환 라벨 형식을 확인해 주세요.'], ga4: [/^G-[A-Z0-9]{4,20}$/, 'GA4 ID는 G-로 시작합니다.'] };
  Object.entries(TR).forEach(([k, [re, m]]) => { const v = String(get(c, 'tracking.' + k) || '').trim(); if (v && !re.test(v)) errs.push('광고 추적 코드: ' + m); });
  if (JSON.stringify(c).length > 280000) errs.push('내용이 너무 깁니다.');
  return errs;
}

/* ── 저장·게시 ── */
async function loadAll() {
  msg('불러오는 중…');
  let rows = [];
  try { rows = await api('/rest/v1/site_content?select=id,content,updated_at'); }
  catch (e) { root.replaceChildren(el('div', { class: 'card' }, el('h3', {}, '홈페이지 관리 준비가 필요합니다'), el('p', {}, 'Supabase에 홈페이지 관리용 표가 아직 없습니다. 안내받은 SQL(site_content.sql)을 SQL Editor에서 한 번 실행해 주세요.'), el('small', {}, '(' + e.message + ')'))); return false; }
  const by = Object.fromEntries(rows.map(r => [r.id, r]));
  meta = { published: by.published && by.published.updated_at, draft: by.draft && by.draft.updated_at };
  const base = (by.draft && by.draft.content) || (by.published && by.published.content) || null;
  if (!DEFAULTS && !base) { root.replaceChildren(el('div', { class: 'card' }, el('h3', {}, '새 디자인 반영 후 사용할 수 있습니다'), el('p', {}, '홈페이지 기본 문구 파일을 찾지 못했습니다. 새 디자인 홈페이지가 게시된 뒤 다시 열어주세요.'))); return false; }
  draft = clone(DEFAULTS ? merge(DEFAULTS, base || {}) : base);
  dirty = false; return true;
}
async function saveDraft() {
  const errs = validate(draft); if (errs.length) { msg('저장 전 확인해 주세요: ' + errs.slice(0, 3).join(' / '), true); return; }
  try {
    await api('/rest/v1/site_content?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: 'draft', content: draft, updated_at: new Date().toISOString() }) });
    meta.draft = new Date().toISOString(); dirty = false; status(); msg('임시 저장했습니다. 홈페이지에는 아직 반영되지 않았습니다.');
  } catch (e) { msg('임시 저장하지 못했습니다: ' + e.message, true); }
}
async function publish() {
  const errs = validate(draft); if (errs.length) { msg('게시 전 확인해 주세요: ' + errs.slice(0, 3).join(' / '), true); return; }
  const note = prompt('홈페이지에 바로 반영됩니다. 무엇을 바꿨는지 짧게 메모해 두세요 (선택)', '');
  if (note === null) return;
  try {
    const ts = await api('/rest/v1/rpc/publish_site_content', { method: 'POST', body: JSON.stringify({ p_content: draft, p_note: note }) });
    meta.published = meta.draft = ts; dirty = false; status(); msg('홈페이지에 게시했습니다. 방문자 화면에는 바로 반영됩니다.');
  } catch (e) { msg('게시하지 못했습니다: ' + e.message, true); }
}

/* ── 미리보기 ── */
const PAGES = [['index.html', '메인페이지'], ['homecare.html', '입주청소'], ['business.html', '정기청소'], ['appliance.html', '가전청소'], ['movein.html', '입주청소 랜딩']];
const live = { page: 'index.html', mobile: false, frame: null, focus: null, timer: null };
let previewFrame = null;
addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || e.data.type !== 'banjjak-preview-ready') return;
  const fr = [live.frame, previewFrame].find(f => f && e.source === f.contentWindow); if (!fr) return;
  fr.contentWindow.postMessage({ type: 'banjjak-preview', content: draft, scrollY: Number(fr.dataset.scroll || 0), focus: fr === live.frame ? live.focus : null }, location.origin);
});
function liveLoad(keepScroll) {
  const box = document.getElementById('edLiveBox'); if (!box || !draft || getComputedStyle(document.getElementById('edLive')).display === 'none') return;
  let y = 0; try { if (keepScroll && live.frame) y = live.frame.contentWindow.scrollY; } catch (e) {}
  const sel = document.getElementById('edLivePage'); if (sel) sel.value = live.page;
  const f = el('iframe', { src: SITE_BASE + live.page + '?preview=1', title: '실시간 미리보기', tabindex: '-1' }); f.dataset.scroll = String(y);
  live.frame = f; box.replaceChildren(f); liveScale();
}
function liveScale() {
  const box = document.getElementById('edLiveBox'); const f = live.frame; if (!box || !f) return;
  const W = live.mobile ? 390 : 1280; const s = Math.min(1, box.clientWidth / W); const H = box.clientHeight / s;
  Object.assign(f.style, { width: W + 'px', height: H + 'px', transform: `scale(${s})`, left: live.mobile ? Math.max(0, (box.clientWidth - W * s) / 2) + 'px' : '0' });
}
function liveDevice(m) { live.mobile = m; document.getElementById('edLivePc').classList.toggle('on', !m); document.getElementById('edLiveM').classList.toggle('on', m); liveLoad(true); }
function onFieldFocus(e) {
  const w = e.target.closest('[data-lp]'); if (!w) return;
  const focus = { path: w.dataset.lp, label: w.dataset.ll || '', index: w.dataset.li != null ? Number(w.dataset.li) : null };
  if (w.dataset.step) { const st = (get(draft, w.dataset.lp) || []).find(x => x.id === w.dataset.step); focus.stepId = w.dataset.step; focus.hidden = !!(st && st.hidden); focus.label = (st && st.title) || focus.label; }
  if (live.focus && live.focus.path === focus.path && live.focus.index === focus.index && live.focus.stepId === focus.stepId && e.type === 'click') return;
  live.focus = focus;
  if (live.frame && live.frame.contentWindow) live.frame.contentWindow.postMessage({ type: 'banjjak-locate', focus }, location.origin);
}
function openPreview() {
  let page = live.page || 'homecare.html'; let mobile = live.mobile;
  const frameBox = el('div', { class: 'pv-frame' });
  const load = () => { previewFrame = el('iframe', { src: SITE_BASE + page + '?preview=1', title: '미리보기' }); frameBox.replaceChildren(previewFrame); frameBox.classList.toggle('mobile', mobile); };
  const dlg = modal('미리보기 (저장되지 않은 변경도 보입니다)', el('div', {},
    el('div', { class: 'row', style: 'margin-bottom:10px' },
      el('select', { onchange: e => { page = e.target.value; load(); } }, PAGES.map(([v, n]) => el('option', { value: v, selected: v === page }, n))),
      el('button', { type: 'button', class: 'secondary', onclick: () => { mobile = !mobile; load(); } }, 'PC / 모바일 전환')),
    frameBox), 'wide');
  load(); dlg.addEventListener('close', () => { previewFrame = null; });
}


/* 추천 문구 적용: 문구만 새 기본 문구로 바꾸고 사진·사업자 정보·실적 숫자·추적 코드·견적 질문지는 유지 */
function applyRecommendedCopy(cur) {
  const KEEP_TOP = ['version', 'site', 'stats', 'tracking', 'banner', 'quote', 'sources', 'business'];
  const KEEP_LISTS = ['gallery', 'cases'];
  const IMG = /^(image|before|after)$/;
  const mc = (d, c, key) => {
    if (Array.isArray(d)) { if (KEEP_LISTS.includes(key) && Array.isArray(c) && c.length) return c; return d.map((x, i) => mc(x, Array.isArray(c) ? c[i] : undefined, null)); }
    if (isObj(d)) { const o = Object.assign({}, isObj(c) ? c : {}); Object.keys(d).forEach(k => { o[k] = IMG.test(k) ? ((isObj(c) && c[k]) || d[k]) : mc(d[k], isObj(c) ? c[k] : undefined, k); }); return o; }
    return d;
  };
  const out = clone(cur);
  Object.keys(DEFAULTS).forEach(k => { if (!KEEP_TOP.includes(k)) out[k] = mc(DEFAULTS[k], cur[k], k); });
  return out;
}
/* ── 게시 기록 ── */
async function openHistory() {
  let rows = [];
  try { rows = await api('/rest/v1/site_content_history?select=id,published_at,note&order=published_at.desc&limit=30'); }
  catch (e) { msg('기록을 불러오지 못했습니다: ' + e.message, true); return; }
  const list = el('div', { class: 'ed-hist' });
  list.append(el('div', { class: 'ed-histrow', style: 'border-color:#176b35;background:#f3faf2' }, el('div', {}, el('b', {}, '✨ 추천 문구 적용'), el('small', {}, '모든 페이지 문구를 전문 업체 톤의 새 문구로 바꿉니다. 사진·사업자 정보·실적 숫자·광고 추적 코드·견적 질문지는 그대로 유지됩니다.')),
    el('button', { type: 'button', disabled: !DEFAULTS, onclick: () => { if (confirm('편집 중인 문구를 추천 문구로 바꿀까요? (미리보기로 확인 후 게시하기 전까지 홈페이지는 바뀌지 않습니다)')) { draft = applyRecommendedCopy(draft); touched(); renderSection(); dlg.close(); msg('추천 문구를 적용했습니다. 오른쪽 미리보기로 확인한 뒤 [홈페이지에 게시]를 눌러주세요.'); } } }, '적용하기')));
  list.append(el('div', { class: 'ed-histrow' }, el('div', {}, el('b', {}, '처음 기본 문구'), el('small', {}, '새 디자인을 만들 때 넣은 기본 내용')),
    el('button', { type: 'button', class: 'secondary', disabled: !DEFAULTS, onclick: () => { if (confirm('편집 중인 내용을 처음 기본 문구로 바꿀까요? (게시하기 전까지 홈페이지는 바뀌지 않습니다)')) { draft = clone(DEFAULTS); touched(); renderSection(); dlg.close(); msg('기본 문구를 불러왔습니다. 확인 후 게시해 주세요.'); } } }, '불러오기')));
  if (!rows.length) list.append(el('p', {}, '아직 게시한 기록이 없습니다.'));
  rows.forEach(r => list.append(el('div', { class: 'ed-histrow' }, el('div', {}, el('b', {}, fmt(r.published_at)), el('small', {}, r.note || '(메모 없음)')),
    el('button', { type: 'button', class: 'secondary', onclick: async () => {
      if (!confirm('이 버전을 편집 화면으로 불러올까요? (게시하기 전까지 홈페이지는 바뀌지 않습니다)')) return;
      try { const [x] = await api('/rest/v1/site_content_history?select=content&id=eq.' + Number(r.id)); draft = clone(DEFAULTS ? merge(DEFAULTS, x.content) : x.content); touched(); renderSection(); dlg.close(); msg(fmt(r.published_at) + ' 버전을 불러왔습니다. 확인 후 게시하면 되돌려집니다.'); }
      catch (e) { msg('불러오지 못했습니다: ' + e.message, true); } } }, '이 버전 불러오기'))));
  const dlg = modal('게시 기록 (최근 30개)', list);
}
function modal(title, content, cls) {
  const d = el('dialog', { class: 'ed-modal ' + (cls || '') }, el('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:12px' }, el('strong', {}, title), el('button', { type: 'button', class: 'secondary', onclick: () => d.close() }, '닫기')), content);
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d;
}

/* ── 사진 줄이기 + 올리기 (위치정보 등 사진 속 정보는 다시 저장하면서 지워집니다) ── */
async function uploadImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw Error('JPG, PNG, WEBP 사진만 올릴 수 있습니다.');
  if (file.size > 25 * 1024 * 1024) throw Error('사진이 너무 큽니다(25MB 이하).');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * scale); cv.height = Math.round(bmp.height * scale);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close && bmp.close();
  let blob = await new Promise(r => cv.toBlob(r, 'image/webp', 0.82)); let ext = 'webp';
  if (!blob || blob.type !== 'image/webp') { blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85)); ext = 'jpg'; }
  if (!blob) throw Error('사진을 변환하지 못했습니다.');
  const d = new Date(); const name = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${name}`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token, 'Content-Type': blob.type, 'x-upsert': 'false', 'cache-control': '31536000' }, body: blob });
  if (r.status === 401) throw Error('로그인이 만료되었습니다. 다시 로그인해 주세요.');
  if (!r.ok) throw Error('업로드 실패 ' + r.status);
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${name}`;
}

/* ── 탭 연결 ── */
let opened = false;
window.openContentEditor = async () => { if (opened && draft) return; root.replaceChildren(el('p', {}, '불러오는 중…')); if (await loadAll()) { opened = true; shell(); status(); go(current); msg(''); } };
window.resetContentEditor = () => { opened = false; draft = null; dirty = false; live.frame = null; live.focus = null; root.replaceChildren(); };
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
})();
