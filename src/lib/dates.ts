/** Local-calendar date helpers. All day keys are `YYYY-MM-DD` in the device's time zone. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map((p) => Number.parseInt(p, 10));
  return new Date(y, m - 1, d);
}

/** Whole calendar days from `a` to `b` (positive when b is later). DST-safe. */
export function daysBetween(a: string, b: string): number {
  const ua = Date.UTC(...splitKey(a));
  const ub = Date.UTC(...splitKey(b));
  return Math.round((ub - ua) / 86_400_000);
}

function splitKey(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map((p) => Number.parseInt(p, 10));
  return [y, m - 1, d];
}

export function addDays(key: string, days: number): string {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + days);
  return toDayKey(d);
}

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';

export function getDayPart(date: Date = new Date()): DayPart {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

export function greetingFor(date: Date = new Date()): string {
  switch (getDayPart(date)) {
    case 'morning':
      return 'Good Morning';
    case 'afternoon':
      return 'Good Afternoon';
    case 'evening':
      return 'Good Evening';
    default:
      return 'Good Night';
  }
}

export function formatTime(hour: number, minute: number): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** `mm:ss`, or `h:mm:ss` for an hour or more. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Stable per-day integer, used to pick "today's" affirmation deterministically. */
export function daySeed(key: string = toDayKey()): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(hash);
}
