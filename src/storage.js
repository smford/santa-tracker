const STORAGE_KEY = 'santa_tracker_state_v1';

const DEFAULT_STATE = {
  pinHash: null,
  profiles: [],
  timeOverride: {
    mode: 'live',
    simulatedIso: '2026-12-24T23:30:00Z'
  },
  routeProgress: {
    lastTimestamp: 0,
    presentsDelivered: 0,
    visitedStopIds: [],
    lastLat: 89.9,
    lastLng: 0
  },
  scores: {
    chimneyDrop: 0,
    signalDecoder: 0,
    airTraffic: 0,
    snackCatch: 0
  },
  muted: false,
  diarrheaTrail: true
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      timeOverride: { ...DEFAULT_STATE.timeOverride, ...(parsed.timeOverride || {}) },
      routeProgress: { ...DEFAULT_STATE.routeProgress, ...(parsed.routeProgress || {}) },
      scores: { ...DEFAULT_STATE.scores, ...(parsed.scores || {}) }
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  return structuredClone(DEFAULT_STATE);
}

export async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function exportStateJson(state) {
  return JSON.stringify(state, null, 2);
}

export function importStateJson(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Invalid backup JSON');
  }
  const merged = {
    ...structuredClone(DEFAULT_STATE),
    ...parsed,
    timeOverride: { ...DEFAULT_STATE.timeOverride, ...(parsed.timeOverride || {}) },
    routeProgress: { ...DEFAULT_STATE.routeProgress, ...(parsed.routeProgress || {}) },
    scores: { ...DEFAULT_STATE.scores, ...(parsed.scores || {}) }
  };
  saveState(merged);
  return merged;
}
