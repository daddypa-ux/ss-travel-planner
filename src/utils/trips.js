import { normalizePlan, STORAGE_KEY } from "./storage.js";

const LEGACY_TRIP_ID = "legacy";
const TRIP_PREFIX = "ss_travel_planner_trip_v4:";
const ACTIVE_TRIP_KEY = "ss_travel_planner_active_v4";
const tripKey = (id) => id === LEGACY_TRIP_ID ? STORAGE_KEY : TRIP_PREFIX + id;

export function isTripStorageKey(key) {
  return key === null || key === STORAGE_KEY || key.startsWith(TRIP_PREFIX);
}

export function sortTrips(trips) {
  return [...trips].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadTrips() {
  const trips = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key || !isTripStorageKey(key)) continue;
      const data = localStorage.getItem(key);
      if (!data) continue;
      try {
        const raw = JSON.parse(data);
        trips.push({
          id: key === STORAGE_KEY ? LEGACY_TRIP_ID : key.slice(TRIP_PREFIX.length),
          plan: normalizePlan(raw),
          updatedAt: Number.isFinite(raw.savedAt) ? raw.savedAt : 0,
          saved: true,
        });
      } catch {
        // A damaged record can be skipped independently of the other trips.
      }
    }
  } catch {
    return [];
  }
  return sortTrips(trips);
}

export function saveTrip({ id, plan, updatedAt }) {
  try {
    localStorage.setItem(tripKey(id), JSON.stringify({ ...plan, savedAt: updatedAt }));
    return true;
  } catch {
    return false;
  }
}

export function removeTrip(id) {
  try {
    localStorage.removeItem(tripKey(id));
    return true;
  } catch {
    return false;
  }
}

export function loadActiveTripId() {
  try {
    return localStorage.getItem(ACTIVE_TRIP_KEY);
  } catch {
    return null;
  }
}

export function saveActiveTripId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_TRIP_KEY, id);
    else localStorage.removeItem(ACTIVE_TRIP_KEY);
  } catch {
    // The active selection is optional when the browser is out of space.
  }
}
