// 본인의 트래블페이아웃츠 클룩 제휴 링크
const MY_KLOOK_LINK = 'https://klook.tp.st/5jbGp6du';

export const AFFILIATE_RULES = [
  {
    keywords: ['유니버설', '유니버셜', 'usj'],
    label: '유니버설 스튜디오 재팬 입장권/익스프레스 확인',
    url: MY_KLOOK_LINK,
  },
  {
    keywords: ['디즈니', '디즈니랜드', '디즈니씨'],
    label: '도쿄 디즈니 리조트 파크 티켓 예매하기',
    url: MY_KLOOK_LINK,
  },
  {
    keywords: ['라피트', '난카이'],
    label: '간사이 공항 난카이 라피트 특급열차 할인권',
    url: MY_KLOOK_LINK,
  },
  {
    keywords: ['하루카'],
    label: '간사이 공항-교토 하루카 특급열차 티켓',
    url: MY_KLOOK_LINK,
  },
  {
    keywords: ['스카이라이너', '나리타'],
    label: '나리타 공항 게이세이 스카이라이너 할인 티켓',
    url: MY_KLOOK_LINK,
  },
  {
    keywords: ['시부야 스카이', '시부야스카이'],
    label: '도쿄 시부야 스카이 전망대 입장권 예약',
    url: MY_KLOOK_LINK,
  },
  {
    keywords: ['주유패스', '오사카 주유'],
    label: '오사카 주유패스 e티켓 최저가 확인',
    url: MY_KLOOK_LINK,
  },
  {
    keywords: ['호텔', '숙소', '체크인', '리조트'],
    label: '일본 인기 호텔 특가 프로모션 확인하기',
    url: MY_KLOOK_LINK,
  },
];

// 장소명이나 메모에서 일치하는 제휴 링크 찾기
export function findMatchingAffiliate(text) {
  if (!text) return null;
  const normalized = text.toLowerCase();
  return AFFILIATE_RULES.find((rule) =>
    rule.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
  ) || null;
}

// 하단 필수 준비물 고정 링크 (eSIM, 교통패스 등)
export const ESSENTIAL_LINKS = [
  {
    title: '일본 무제한 eSIM / 유심',
    desc: '공항 수령 없이 QR코드로 즉시 개통',
    url: MY_KLOOK_LINK,
  },
  {
    title: '도쿄/오사카 공항 픽업 & 패스',
    desc: '현지 매표소 줄 서지 않는 모바일 바우처',
    url: MY_KLOOK_LINK,
  },
];