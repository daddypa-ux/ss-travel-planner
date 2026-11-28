import LZString from 'lz-string';

const STORAGE_KEY = 'ss_travel_planner_v1';

// URL 파라미터(?plan=...)에서 일정 복원
export function loadPlanFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const compressed = params.get('plan');
    if (!compressed) return null;
    const decompressed = LZString.decompressFromEncodedURIComponent(compressed);
    if (!decompressed) return null;
    return JSON.parse(decompressed);
  } catch (e) {
    console.error('URL 일정 복원 실패:', e);
    return null;
  }
}

// 현재 일정을 공유 가능한 짧은 URL로 변환
export function createShareUrl(planData) {
  const jsonString = JSON.stringify(planData);
  const compressed = LZString.compressToEncodedURIComponent(jsonString);
  const baseUrl = window.location.origin + window.location.pathname;
  return `${baseUrl}?plan=${compressed}`;
}

// 브라우저 localStorage 저장
export function savePlanToLocal(planData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(planData));
  } catch (e) {
    console.error('로컬 저장 실패:', e);
  }
}

// 브라우저 localStorage 불러오기
export function loadPlanFromLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}