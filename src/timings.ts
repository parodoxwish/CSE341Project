// Feedback timings stay on this device and never include learner names.
export type Timing = { visualMs: number; audioMs: number | null; at: string };
export type Summary = { count: number; median: number; p95: number; max: number };

const KEY = 'dailysteps-timings-v1';
const LIMIT = 100;
export const TARGET_MS = 100;

const isMs = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isTiming = (v: Timing | null) =>
  Boolean(v) &&
  isMs(v!.visualMs) &&
  (v!.audioMs === null || isMs(v!.audioMs)) &&
  typeof v!.at === 'string';

export function readTimings(): Timing[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(isTiming).slice(-LIMIT) : [];
  } catch {
    return [];
  }
}

// Timing must never interrupt practice, so a full or blocked storage is ignored.
export function recordTiming(timing: Timing) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...readTimings(), timing].slice(-LIMIT)));
  } catch {
    /* the answer itself is saved separately */
  }
}

export function clearTimings() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing was stored */
  }
}

// null means "not measured" (for example, sound was off) and is left out of the figures.
export function summarise(values: (number | null)[]): Summary | null {
  const sorted = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = sorted.length / 2;
  return {
    count: sorted.length,
    median:
      sorted.length % 2 ? sorted[Math.floor(middle)] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
    max: sorted[sorted.length - 1],
  };
}
