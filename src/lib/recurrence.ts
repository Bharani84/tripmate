// Works out when a reminder rings. One database row = one rule; every day and every ring
// is calculated here, on the phone. Pure functions, no React, so they are easy to test.

export type TimeMode = 'once' | 'between';
export type RepeatKind = 'never' | 'weekdays' | 'monthly' | 'yearly';
export type Status = 'pending' | 'accepted' | 'declined';
export type LogAction = 'done' | 'skipped' | 'deleted' | 'undone';

export interface Reminder {
  id: string;
  title: string;
  for_user: string;
  created_by: string;
  status: Status;
  start_date: string; // YYYY-MM-DD
  all_day: boolean;
  time_mode: TimeMode;
  at_time: string | null; // HH:MM
  end_time: string | null;
  every_min: number | null;
  repeat: RepeatKind;
  repeat_days: number[]; // 0 = Sunday
  alerts_min: number[];
  deleted_at: string | null;
}

export interface LogEntry {
  reminder_id: string;
  on_date: string;
  fire_time: string | null;
  action: LogAction;
  created_at: string;
}

export interface Occurrence {
  reminder: Reminder;
  date: string;
  done: boolean;
  skipped: boolean;
  deleted: boolean;
  handled: Set<string>; // fire times already done or skipped (between reminders)
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDate = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const fromMin = (n: number) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;

export function timeLabel(t: string): string {
  const n = toMin(t), h = Math.floor(n / 60), m = n % 60;
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function occursOn(r: Reminder, date: string): boolean {
  if (r.deleted_at || date < r.start_date) return false;
  if (date === r.start_date) return true;
  const d = parseDate(date), s = parseDate(r.start_date);
  switch (r.repeat) {
    case 'weekdays': return r.repeat_days.includes(d.getDay());
    case 'monthly': return d.getDate() === s.getDate();
    case 'yearly': return d.getDate() === s.getDate() && d.getMonth() === s.getMonth();
    default: return false;
  }
}

/** Every ring of the day, as HH:MM. All-day reminders have none. */
/** A "between" window whose end is earlier than its start runs past midnight (e.g. 9 PM to 6 AM). */
export const isOvernight = (r: Reminder) => !r.all_day && r.time_mode === 'between' && !!r.at_time && !!r.end_time && toMin(r.end_time) < toMin(r.at_time);
/** Minutes after midnight of the occurrence's day. Can go past 1440 for overnight windows. */
export function fireMins(r: Reminder): number[] {
  if (r.all_day || !r.at_time) return [];
  if (r.time_mode === 'once' || !r.end_time || !r.every_min) return [toMin(r.at_time)];
  const a = toMin(r.at_time), b = toMin(r.end_time) + (isOvernight(r) ? 1440 : 0);
  const out: number[] = [];
  for (let t = a; t <= b; t += r.every_min) out.push(t);
  return out;
}
/** Clock times ("HH:MM") of each ring, in order. */
export function fireTimes(r: Reminder): string[] {
  return fireMins(r).map((m) => fromMin(m % 1440));
}

export function occurrence(r: Reminder, date: string, log: LogEntry[]): Occurrence {
  const mine = log.filter((l) => l.reminder_id === r.id && l.on_date === date).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const perFire = new Map<string, LogAction>();
  let dayAction: LogAction | null = null;
  for (const l of mine) {
    if (l.fire_time) perFire.set(l.fire_time.slice(0, 5), l.action);
    else dayAction = l.action;
  }
  const handled = new Set([...perFire].filter(([, a]) => a === 'done' || a === 'skipped').map(([t]) => t));
  const fires = fireTimes(r);
  const allFiresHandled = fires.length > 1 && fires.every((t) => handled.has(t));
  const lastFire = fires.length > 1 ? perFire.get(fires[fires.length - 1]) : undefined;
  return {
    reminder: r,
    date,
    deleted: dayAction === 'deleted',
    done: dayAction === 'done' || dayAction === 'skipped' || allFiresHandled,
    skipped: dayAction === 'skipped' || (allFiresHandled && lastFire === 'skipped'),
    handled,
  };
}

/** What to show in a day's list. Pending and declined reminders are left out (they show in "New for you"). */
export function itemsForDate(rems: Reminder[], log: LogEntry[], date: string, show: (r: Reminder) => boolean = (r) => r.status === 'accepted'): Occurrence[] {
  return rems
    .filter((r) => show(r) && occursOn(r, date))
    .map((r) => occurrence(r, date, log))
    .sort((a, b) => Number(a.done) - Number(b.done) || (fireTimes(a.reminder)[0] ?? '').localeCompare(fireTimes(b.reminder)[0] ?? ''));
}

/** The next ring from now, for the Next card. */
export function nextUp(rems: Reminder[], log: LogEntry[], now: Date, me?: string) {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best: { occ: Occurrence; time: string; isLast: boolean; inMin: number } | null = null;
  // Yesterday's overnight windows can still be ringing this morning.
  for (const shift of [-1, 0]) {
    const k = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + shift));
    for (const occ of itemsForDate(rems, log, k)) {
      if (occ.done || occ.deleted || (me && occ.reminder.for_user !== me)) continue;
      const mins = fireMins(occ.reminder), times = mins.map((m) => fromMin(m % 1440));
      const i = mins.findIndex((m, j) => m + shift * 1440 >= nowMin && !occ.handled.has(times[j]));
      if (i < 0) continue;
      const inMin = mins[i] + shift * 1440 - nowMin;
      if (!best || inMin < best.inMin) best = { occ, time: times[i], isLast: i === mins.length - 1, inMin };
    }
  }
  return best;
}

/**
 * The next rings to hand to the phone's own alarm system. iPhone keeps at most 64 per app,
 * so we take the soonest `limit` and top up whenever the app opens or gets a push.
 */
export function upcomingRings(rems: Reminder[], log: LogEntry[], from: Date, me: string, days = 2, limit = 60) {
  const out: { reminder: Reminder; date: string; time: string; at: Date }[] = [];
  for (let i = -1; i <= days; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i), k = dateKey(d);
    for (const occ of itemsForDate(rems.filter((r) => r.for_user === me), log, k)) {
      if (occ.done || occ.deleted) continue;
      for (const m of fireMins(occ.reminder)) {
        const t = fromMin(m % 1440);
        if (occ.handled.has(t)) continue;
        const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m);
        if (at > from) out.push({ reminder: occ.reminder, date: k, time: t, at });
      }
    }
  }
  return out.sort((a, b) => +a.at - +b.at).slice(0, limit);
}

const DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function repeatLabel(r: Pick<Reminder, 'repeat' | 'repeat_days'>): string {
  if (r.repeat === 'monthly') return 'Every month';
  if (r.repeat === 'yearly') return 'Every year';
  if (r.repeat !== 'weekdays' || r.repeat_days.length === 0) return 'Never';
  const ds = [...r.repeat_days].sort().join();
  if (ds === '0,1,2,3,4,5,6') return 'Every day';
  if (ds === '1,2,3,4,5') return 'Weekdays';
  if (ds === '0,6') return 'Weekends';
  return [...r.repeat_days].sort().map((d) => DAYN[d]).join(', ');
}

export const isRepeating = (r: Pick<Reminder, 'repeat' | 'repeat_days'>) => r.repeat === 'monthly' || r.repeat === 'yearly' || (r.repeat === 'weekdays' && r.repeat_days.length > 0);

export function windowText(r: Reminder): string {
  if (r.all_day || r.time_mode !== 'between' || !r.at_time || !r.end_time) return '';
  const a = timeLabel(r.at_time).replace(':00', ''), b = timeLabel(r.end_time).replace(':00', '');
  if (isOvernight(r)) return `${a}–${b} next day`;
  return a.slice(-2) === b.slice(-2) ? a.slice(0, -3) + '–' + b : a + '–' + b;
}

export function timeText(r: Reminder): string {
  if (r.all_day || !r.at_time) return 'All day';
  if (r.time_mode === 'between' && r.end_time) {
    const win = `${timeLabel(r.at_time)} to ${timeLabel(r.end_time)}${isOvernight(r) ? ' next day' : ''}`;
    if (!r.every_min) return win;
    return `${win}, every ${r.every_min >= 60 ? `${r.every_min / 60} h` : `${r.every_min} min`}`;
  }
  return timeLabel(r.at_time);
}
