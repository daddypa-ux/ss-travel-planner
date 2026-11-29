export const CHECKLIST = [
  { id: "passport", label: "여권 유효기간 확인", group: "출국 준비" },
  { id: "flight", label: "항공권 · 수하물 규정 확인", group: "출국 준비" },
  { id: "stay", label: "숙소 예약 · 체크인 시간 확인", group: "출국 준비" },
  { id: "insurance", label: "여행자보험 준비", group: "출국 준비" },
  { id: "internet", label: "eSIM · 유심 · 로밍 준비", group: "현지 준비" },
  { id: "money", label: "현지 통화 · 결제 카드 준비", group: "현지 준비" },
  { id: "transport", label: "공항 이동 · 교통편 확인", group: "현지 준비" },
  { id: "charger", label: "충전기 · 변환 플러그 챙기기", group: "현지 준비" },
];
export const PACKING_TEXT_LIMIT = 150;

export function createBlankPlan(baseCurrency = "KRW") {
  return {
    version: 4,
    title: "나의 여행",
    destination: "",
    country: "",
    startDate: "",
    daysCount: 3,
    currency: baseCurrency,
    baseCurrency,
    exchangeRate: 1,
    budget: 0,
    travelers: 1,
    isDemo: false,
    checklist: {},
    packing: [],
    items: { 1: [], 2: [], 3: [] },
  };
}
export function createDemoPlan() {
  return {
    ...createBlankPlan(),
    title: "오사카, 느긋하게 3일",
    destination: "오사카",
    country: "JP",
    currency: "JPY",
    exchangeRate: 9.1,
    isDemo: true,
    budget: 50000,
    checklist: { passport: true, flight: true, stay: true },
    items: {
      1: [
        {
          id: "demo-1",
          time: "10:00",
          place: "간사이공항 → 난바",
          category: "transit",
          cost: 1500,
          memo: "공항 도착 후 시내로 이동 · 교통편은 예약 전 확인",
        },
        {
          id: "demo-2",
          time: "12:00",
          place: "난바에서 첫 점심",
          category: "food",
          cost: 1800,
          memo: "짐을 맡기고 가까운 곳에서 가볍게 시작하기",
        },
        {
          id: "demo-3",
          time: "14:00",
          place: "나카노시마 산책",
          category: "spot",
          cost: 0,
          memo: "강변을 따라 천천히 걷고 마음에 드는 카페 들르기",
          lat: 34.692342,
          lng: 135.506958,
        },
        {
          id: "demo-4",
          time: "16:00",
          place: "호텔 체크인 & 잠깐의 휴식",
          category: "hotel",
          cost: 12000,
          memo: "숙박비 1박 예시 · 실제 예약 금액으로 수정하세요",
        },
        {
          id: "demo-5",
          time: "18:30",
          place: "도톤보리의 저녁",
          category: "food",
          cost: 3000,
          memo: "저녁 식사와 야경 산책으로 첫날 마무리",
          lat: 34.66907,
          lng: 135.50131,
        },
      ],
      2: [
        {
          id: "demo-6",
          time: "10:00",
          place: "오사카성 공원",
          category: "spot",
          cost: 0,
          memo: "공원 산책 예시 · 유료 시설 요금은 별도 확인",
          lat: 34.687378,
          lng: 135.525844,
        },
        {
          id: "demo-7",
          time: "13:00",
          place: "우메다 점심 & 쇼핑",
          category: "food",
          cost: 2500,
          memo: "쇼핑 예산은 필요에 따라 별도 추가",
        },
        {
          id: "demo-8",
          time: "16:00",
          place: "호텔에서 쉬어가기",
          category: "hotel",
          cost: 12000,
          memo: "숙박비 1박 예시",
        },
      ],
      3: [
        {
          id: "demo-9",
          time: "09:00",
          place: "동네 카페에서 아침",
          category: "food",
          cost: 1200,
          memo: "체크아웃 전 여유로운 커피 한 잔",
        },
        {
          id: "demo-10",
          time: "12:00",
          place: "난바 → 간사이공항",
          category: "transit",
          cost: 1500,
          memo: "출발 시각과 공항 도착 여유 시간을 확인하세요",
        },
      ],
    },
  };
}
export const totalFor = (items) =>
  items.reduce((sum, item) => sum + item.cost, 0);
export const visibleItems = (plan) =>
  Array.from(
    { length: plan.daysCount },
    (_, i) => plan.items[i + 1] || [],
  ).flat();
export function dayDate(
  startDate,
  day,
  options = { month: "long", day: "numeric", weekday: "short" },
  locale = "ko-KR",
) {
  if (!startDate) return "";
  const date = new Date(`${startDate}T12:00:00`);
  date.setDate(date.getDate() + day - 1);
  return new Intl.DateTimeFormat(locale, options).format(date);
}
