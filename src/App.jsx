import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Share2,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  RotateCcw,
  Calendar,
  Wallet,
  Check,
  Sparkles,
} from 'lucide-react';
import { findMatchingAffiliate, ESSENTIAL_LINKS } from './data/affiliateLinks';
import {
  loadPlanFromUrl,
  createShareUrl,
  savePlanToLocal,
  loadPlanFromLocal,
} from './utils/storage';

const DEFAULT_PLAN = {
  title: '나의 일본 자유여행',
  daysCount: 3,
  exchangeRate: 9.1, // 1엔당 원화 환율 기본값 (사용자 수정 가능)
  items: {
    1: [],
    2: [],
    3: [],
  },
};

const CATEGORIES = [
  { id: 'spot', label: '관광/명소', color: 'bg-blue-100 text-blue-700' },
  { id: 'food', label: '맛집/카페', color: 'bg-orange-100 text-orange-700' },
  { id: 'transit', label: '교통/이동', color: 'bg-emerald-100 text-emerald-700' },
  { id: 'hotel', label: '숙소/휴식', color: 'bg-purple-100 text-purple-700' },
];

export default function App() {
  const [plan, setPlan] = useState(() => {
    return loadPlanFromUrl() || loadPlanFromLocal() || DEFAULT_PLAN;
  });
  const [activeDay, setActiveDay] = useState(1);
  const [copied, setCopied] = useState(false);

  // 신규 일정 입력 폼 상태
  const [time, setTime] = useState('10:00');
  const [place, setPlace] = useState('');
  const [category, setCategory] = useState('spot');
  const [cost, setCost] = useState('');
  const [memo, setMemo] = useState('');

  // 변경 시 자동 로컬 저장
  useEffect(() => {
    savePlanToLocal(plan);
  }, [plan]);

  // 여행 일수 변경 (1일 ~ 7일)
  const handleDaysChange = (newCount) => {
    const count = Math.max(1, Math.min(7, Number(newCount)));
    const updatedItems = { ...plan.items };
    for (let i = 1; i <= count; i++) {
      if (!updatedItems[i]) updatedItems[i] = [];
    }
    setPlan({ ...plan, daysCount: count, items: updatedItems });
    if (activeDay > count) setActiveDay(count);
  };

  // 일정 추가
  const handleAddItem = (e) => {
    e.preventDefault();
    if (!place.trim()) return;

    const newItem = {
      id: Date.now().toString(),
      time: time || '시간미정',
      place: place.trim(),
      category,
      cost: Number(cost) || 0,
      memo: memo.trim(),
    };

    const currentDayItems = plan.items[activeDay] || [];
    setPlan({
      ...plan,
      items: {
        ...plan.items,
        [activeDay]: [...currentDayItems, newItem],
      },
    });

    setPlace('');
    setCost('');
    setMemo('');
  };

  // 일정 삭제
  const handleDeleteItem = (id) => {
    const filtered = (plan.items[activeDay] || []).filter((item) => item.id !== id);
    setPlan({
      ...plan,
      items: { ...plan.items, [activeDay]: filtered },
    });
  };

  // 일정 순서 위/아래 이동
  const handleMoveItem = (index, direction) => {
    const list = [...(plan.items[activeDay] || [])];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    [list[index], list[targetIndex]] = [list[targetIndex], list[index]];
    setPlan({
      ...plan,
      items: { ...plan.items, [activeDay]: list },
    });
  };

  // 공유 링크 복사
  const handleShare = async () => {
    const shareUrl = createShareUrl(plan);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      prompt('아래 링크를 복사해 동행자에게 공유하세요:', shareUrl);
    }
  };

  // 초기화
  const handleReset = () => {
    if (window.confirm('작성한 일정을 모두 지우고 새로 시작할까요?')) {
      window.history.replaceState({}, '', window.location.pathname);
      setPlan(DEFAULT_PLAN);
      setActiveDay(1);
    }
  };

  // 전체 및 일자별 예산 계산
  const dayItems = plan.items[activeDay] || [];
  const dayTotalJpy = dayItems.reduce((sum, item) => sum + (item.cost || 0), 0);
  const grandTotalJpy = Object.keys(plan.items)
    .filter((d) => Number(d) <= plan.daysCount)
    .reduce((sum, d) => {
      return sum + (plan.items[d] || []).reduce((s, item) => s + (item.cost || 0), 0);
    }, 0);

  return (
    <div className="min-h-screen pb-16 max-w-lg mx-auto bg-white shadow-sm border-x border-slate-100">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={plan.title}
            onChange={(e) => setPlan({ ...plan, title: e.target.value })}
            className="font-bold text-lg text-slate-900 bg-transparent border-b border-transparent focus:border-blue-500 focus:outline-none w-full"
            placeholder="여행 제목 입력 (예: 오사카 3박 4일)"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleShare}
              className="flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3 py-2 rounded-lg transition"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? '링크 복사됨!' : '일정 공유'}
            </button>
            <button
              onClick={handleReset}
              title="초기화"
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg border border-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 기간 및 총 예산 요약 바 */}
        <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>기간:</span>
            <select
              value={plan.daysCount}
              onChange={(e) => handleDaysChange(e.target.value)}
              className="font-semibold text-slate-900 bg-white border border-slate-200 rounded px-1.5 py-0.5"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  {d}일 코스
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-emerald-600" />
            <span>총 경비:</span>
            <span className="font-bold text-slate-900">
              ¥{grandTotalJpy.toLocaleString()}
            </span>
            <span className="text-slate-400">
              (약 {Math.round(grandTotalJpy * plan.exchangeRate).toLocaleString()}원)
            </span>
          </div>
        </div>
      </header>

      {/* 일자별 탭 */}
      <div className="flex overflow-x-auto border-b border-slate-200 px-3 pt-2 gap-1 bg-slate-50/50">
        {Array.from({ length: plan.daysCount }, (_, idx) => idx + 1).map((day) => {
          const count = (plan.items[day] || []).length;
          const isActive = activeDay === day;
          return (
            <button
              key={day}
              onClick={() => setActiveDay(day)}
              className={`px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition whitespace-nowrap ${
                isActive
                  ? 'border-blue-600 text-blue-600 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Day {day}
              {count > 0 && (
                <span className="ml-1.5 text-xs bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-full">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 본문 영역 */}
      <main className="p-4 space-y-5">
        {/* 새 일정 추가 폼 */}
        <form
          onSubmit={handleAddItem}
          className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Day {activeDay} 일정 추가하기
            </span>
            <div className="flex gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`text-[11px] px-2 py-0.5 rounded-full font-medium transition ${
                    category === cat.id
                      ? 'ring-2 ring-blue-500 ' + cat.color
                      : 'bg-white text-slate-500 border border-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="col-span-1 text-sm bg-white border border-slate-200 rounded-lg px-2.5 py-2"
            />
            <input
              type="text"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="장소명 (예: 유니버설 스튜디오, 이치란)"
              className="col-span-2 text-sm bg-white border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="예산 (엔 ¥)"
              className="col-span-1 text-sm bg-white border border-slate-200 rounded-lg px-2.5 py-2"
            />
            <input
              type="text"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="메모 (예약번호, 이동수단 등)"
              className="col-span-2 text-sm bg-white border border-slate-200 rounded-lg px-3 py-2"
            />
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5 rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            일정에 담기
          </button>
        </form>

        {/* 일자별 타임라인 리스트 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>등록된 일정 ({dayItems.length}개)</span>
            <span>
              Day {activeDay} 합계:{' '}
              <strong className="text-slate-800">¥{dayTotalJpy.toLocaleString()}</strong>
            </span>
          </div>

          {dayItems.length === 0 ? (
            <div className="text-center py-10 px-4 border border-dashed border-slate-200 rounded-xl text-slate-400 text-sm">
              아직 Day {activeDay} 일정이 비어 있습니다.
              <br />
              위 입력창에서 가고 싶은 장소나 맛집을 추가해 보세요!
            </div>
          ) : (
            <div className="space-y-2.5">
              {dayItems.map((item, idx) => {
                const catInfo =
                  CATEGORIES.find((c) => c.id === item.category) || CATEGORIES[0];
                const affiliate = findMatchingAffiliate(`${item.place} ${item.memo}`);

                return (
                  <div
                    key={item.id}
                    className="border border-slate-200 rounded-xl p-3.5 bg-white shadow-2xs space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                            {item.time}
                          </span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${catInfo.color}`}
                          >
                            {catInfo.label}
                          </span>
                        </div>
                        <h3 className="font-bold text-base text-slate-900 mt-1.5">
                          {item.place}
                        </h3>
                        {item.memo && (
                          <p className="text-xs text-slate-500 mt-0.5">{item.memo}</p>
                        )}
                      </div>

                      {/* 순서 이동 및 삭제 버튼 */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleMoveItem(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleMoveItem(idx, 1)}
                          disabled={idx === dayItems.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="p-1 text-slate-400 hover:text-red-500 ml-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* 예산 표시 */}
                    {item.cost > 0 && (
                      <div className="text-xs text-slate-600 font-medium pt-1 border-t border-slate-100">
                        예상 비용: ¥{item.cost.toLocaleString()} (약{' '}
                        {Math.round(item.cost * plan.exchangeRate).toLocaleString()}원)
                      </div>
                    )}

                    {/* 키워드 매칭 시 클룩 제휴 버튼 자동 노출 */}
                    {affiliate && (
                      <a
                        href={affiliate.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 flex items-center justify-between bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 text-xs font-semibold px-3 py-2 rounded-lg transition"
                      >
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                          {affiliate.label}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 하단 필수 여행 준비물 제휴 패널 */}
        <section className="pt-4 border-t border-slate-200 space-y-2.5">
          <h4 className="text-xs font-bold text-slate-700">
            출국 전 필수 체크리스트 (클룩 할인 혜택)
          </h4>
          <div className="grid grid-cols-1 gap-2">
            {ESSENTIAL_LINKS.map((link, idx) => (
              <a
                key={idx}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-blue-300 bg-slate-50/70 transition"
              >
                <div>
                  <div className="text-xs font-bold text-slate-800">{link.title}</div>
                  <div className="text-[11px] text-slate-500">{link.desc}</div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400" />
              </a>
            ))}
          </div>
        </section>
      </main>

      {/* 제휴 마케팅 필수 고지 푸터 */}
      <footer className="px-4 py-6 text-center text-[11px] text-slate-400 leading-relaxed">
        이 페이지의 일부 예약 링크는 클룩(Klook) 제휴 파트너십을 통해
        <br />
        운영자에게 소정의 수수료가 제공될 수 있습니다.
      </footer>
    </div>
  );
}