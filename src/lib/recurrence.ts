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
  end_date?: string | null; // a window that runs to a later day (one-off reminders only)
  every_min: number | null;
  repeat: RepeatKind;
  repeat_days: number[]; // 0 = Sunday
  alerts_min: number[];
  deleted_at: string | null;
  /** Same id on every copy of one reminder sent to several people. Missing on rows made before it existed. */
  group_id?: string | null;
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

const dayDiff = (a: string, b: string) => Math.round((+parseDate(b) - +parseDate(a)) / 864e5);
const addDay = (k: string, n: number) => { const d = parseDate(k); return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
/**
 * An "Until" window with its own end date: from start_date/at_time to end_date/end_time.
 * With Repeat, every repeat gets a window of the same length. It shows on every day it covers.
 */
export const isMultiDay = (r: Reminder) => !r.all_day && r.time_mode === 'between' && !!r.at_time && !!r.end_time && !!r.end_date && r.end_date > r.start_date;
/** Length of a multi-day window in minutes, and how many days after its start it still covers. */
const spanOf = (r: Reminder) => { const len = dayDiff(r.start_date, r.end_date!) * 1440 + toMin(r.end_time!) - toMin(r.at_time!); return { len, days: Math.floor((toMin(r.at_time!) + len) / 1440) }; };
const daysIn = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
/** Does a repeat (or the one-off) start on this day? */
function startsOn(r: Reminder, date: string): boolean {
  if (r.deleted_at || date < r.start_date) return false;
  const d = parseDate(date), s = parseDate(r.start_date);
  switch (r.repeat) {
    // "Mon to Fri" started on a Saturday starts on the Monday.
    case 'weekdays': return r.repeat_days.length ? r.repeat_days.includes(d.getDay()) : date === r.start_date;
    // Set on the 31st: rings on the last day of shorter months (Feb 28, Apr 30, ...).
    case 'monthly': return d.getDate() === Math.min(s.getDate(), daysIn(d));
    // Set on Feb 29: rings on Feb 28 in other years.
    case 'yearly': return d.getMonth() === s.getMonth() && d.getDate() === Math.min(s.getDate(), daysIn(d));
    default: return date === r.start_date;
  }
}
/** Days (counted back from `date`) on which a window that covers `date` started. */
function startsCovering(r: Reminder, date: string): number[] {
  const out: number[] = [];
  for (let k = 0; k <= spanOf(r).days; k++) if (startsOn(r, addDay(date, -k))) out.push(k);
  return out;
}
export function occursOn(r: Reminder, date: string): boolean {
  // With Every, only days that have a ring (every 2 days skips the days between); without, every day it covers.
  if (isMultiDay(r)) return !r.deleted_at && startsCovering(r, date).length > 0 && (!r.every_min || fireMins(r, date).length > 0);
  return startsOn(r, date);
}

/** Every ring of the day, as HH:MM. All-day reminders have none. */
/** A "between" window whose end is earlier than its start runs past midnight (e.g. 9 PM to 6 AM). */
export const isOvernight = (r: Reminder) => !isMultiDay(r) && !r.all_day && r.time_mode === 'between' && !!r.at_time && !!r.end_time && toMin(r.end_time) < toMin(r.at_time);
/** Minutes after midnight of the occurrence's day. Can go past 1440 for overnight windows. */
export function fireMins(r: Reminder, date?: string): number[] {
  if (r.all_day || !r.at_time) return [];
  if (isMultiDay(r) && date) {
    // Count from each window's start; keep the rings that fall on this day.
    const a = toMin(r.at_time), { len } = spanOf(r), out = new Set<number>();
    for (const k of startsCovering(r, date)) {
      if (!r.every_min) { if (k === 0) out.add(a); continue; }
      for (let t = a; t <= a + len; t += r.every_min) if (t >= k * 1440 && t < (k + 1) * 1440) out.add(t - k * 1440);
    }
    return [...out].sort((x, y) => x - y);
  }
  if (r.time_mode === 'once' || !r.end_time || !r.every_min) return [toMin(r.at_time)];
  const a = toMin(r.at_time), b = toMin(r.end_time) + (isOvernight(r) ? 1440 : 0);
  const out: number[] = [];
  for (let t = a; t <= b; t += r.every_min) out.push(t);
  return out;
}
/** Clock times ("HH:MM") of each ring, in order. */
export function fireTimes(r: Reminder, date?: string): string[] {
  return fireMins(r, date).map((m) => fromMin(m % 1440));
}

export function occurrence(r: Reminder, date: string, log: LogEntry[]): Occurrence {
  const mine = log.filter((l) => l.reminder_id === r.id && l.on_date === date).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const perFire = new Map<string, LogAction>();
  // Deleting a day and ticking it are kept apart, so "Restore" brings back a ticked day still ticked.
  let deleted = false, dayAction: LogAction | null = null;
  for (const l of mine) {
    if (l.fire_time) { perFire.set(l.fire_time.slice(0, 5), l.action); continue; }
    if (l.action === 'deleted') deleted = true;
    else if (l.action === 'undone' && deleted) deleted = false; // Restore / undo of a delete
    else if (l.action === 'undone') { dayAction = null; perFire.clear(); } // reopen the whole day, every ring included
    else dayAction = l.action;
  }
  const handled = new Set([...perFire].filter(([, a]) => a === 'done' || a === 'skipped').map(([t]) => t));
  const fires = fireTimes(r, date);
  const allFiresHandled = fires.length > 1 && fires.every((t) => handled.has(t));
  const lastFire = fires.length > 1 ? perFire.get(fires[fires.length - 1]) : undefined;
  return {
    reminder: r,
    date,
    deleted,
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
    .sort((a, b) => Number(a.done) - Number(b.done) || (fireTimes(a.reminder, a.date)[0] ?? '').localeCompare(fireTimes(b.reminder, b.date)[0] ?? ''));
}

/**
 * Yesterday's overnight windows (e.g. 10 PM to 6 AM) that still have rings left after midnight today.
 * Their date stays yesterday's, so ticking them logs against the right day.
 */
export function carriedOver(rems: Reminder[], log: LogEntry[], date: string, nowMin: number, show?: (r: Reminder) => boolean): Occurrence[] {
  const d = parseDate(date), y = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
  return itemsForDate(rems, log, y, show).filter((o) => !o.done && !o.deleted && isOvernight(o.reminder)
    && fireMins(o.reminder).some((m, i) => m - 1440 >= nowMin && !o.handled.has(fireTimes(o.reminder)[i])));
}

/**
 * Tapping the dot of a reminder that rings several times. Marks the ring that most recently went off
 * (or the next one, if none has yet) as done. Earlier rings that were never ticked count as skipped,
 * so they don't stay open forever. `nowMin` is minutes after midnight of the occurrence's day
 * (add 1440 when it is yesterday's overnight window); pass null for a day that isn't today.
 */
export function ringTick(r: Reminder, handled: Set<string>, nowMin: number | null, date?: string): { done: string; skip: string[] } | null {
  const mins = fireMins(r, date), times = mins.map((m) => fromMin(m % 1440));
  const open = mins.map((m, i) => ({ m, t: times[i] })).filter((x) => !handled.has(x.t));
  if (!open.length) return null;
  if (nowMin === null) return { done: open[0].t, skip: [] };
  const due = open.filter((x) => x.m <= nowMin + 5); // a ring 5 min away counts as "this one"
  if (!due.length) return { done: open[0].t, skip: [] };
  return { done: due[due.length - 1].t, skip: due.slice(0, -1).map((x) => x.t) };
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
      const mins = fireMins(occ.reminder, occ.date), times = mins.map((m) => fromMin(m % 1440));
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
      for (const m of fireMins(occ.reminder, occ.date)) {
        const t = fromMin(m % 1440);
        if (occ.handled.has(t)) continue;
        const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m);
        if (at > from) out.push({ reminder: occ.reminder, date: k, time: t, at });
      }
    }
  }
  return out.sort((a, b) => +a.at - +b.at).slice(0, limit);
}

/** What should ring for me in the next day: at each ring time, and the chosen minutes before it. */
export function plannedAlerts(rems: Reminder[], log: LogEntry[], now: Date, me: string) {
  const out: { key: string; at: number; title: string; body: string }[] = [];
  for (const x of upcomingRings(rems, log, now, me, 1, 200)) {
    const r = x.reminder, loc = (r as { location?: string | null }).location, many = r.time_mode === 'between' && !!r.every_min;
    // Rings every hour: just the ring itself, no "5 min before" for each one.
    const before = many ? [] : r.alerts_min.filter((m) => m > 0);
    for (const m of [0, ...before]) {
      const at = +x.at - m * 60000;
      if (at <= +now || at - +now > 864e5) continue;
      const when = m === 0 ? `Now · ${timeLabel(x.time)}` : `${m >= 1440 ? 'Tomorrow' : m >= 60 ? `In ${m / 60} h` : `In ${m} min`} · ${timeLabel(x.time)}`;
      out.push({ key: `${r.id}|${x.date}|${x.time}|${m}`, at, title: r.title, body: when + (loc ? ` · ${loc}` : '') });
    }
  }
  return out;
}

/** "30 min", "4 h", "2 days", "1 week" */
export const everyLabel = (n: number) => n % 10080 === 0 ? `${n / 10080} week${n > 10080 ? 's' : ''}` : n % 1440 === 0 ? `${n / 1440} day${n > 1440 ? 's' : ''}` : n >= 60 && n % 60 === 0 ? `${n / 60} h` : `${n} min`;
const DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Wed, Dec 10" */
export const shortDate = (k: string) => { const d = parseDate(k); return `${DAYN[d.getDay()]}, ${MONN[d.getMonth()]} ${d.getDate()}`; };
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
    const win = isMultiDay(r) ? (r.repeat === 'never' ? `${timeLabel(r.at_time)} to ${shortDate(r.end_date!)}, ${timeLabel(r.end_time)}` : `${timeLabel(r.at_time)} to ${timeLabel(r.end_time)}, ${dayDiff(r.start_date, r.end_date!)} day${dayDiff(r.start_date, r.end_date!) > 1 ? 's' : ''} later`) : `${timeLabel(r.at_time)} to ${timeLabel(r.end_time)}${isOvernight(r) ? ' next day' : ''}`;
    if (!r.every_min) return win;
    return `${win}, every ${everyLabel(r.every_min)}`;
  }
  return timeLabel(r.at_time);
}

/**
 * When a one-off reminder is completely over: its last ring (or the end of its window, or the end of
 * the day for all-day). Repeating reminders always have another day coming, so they return null.
 */
export function endsAt(r: Reminder): Date | null {
  if (isRepeating(r)) return null;
  const d = parseDate(r.start_date);
  if (r.all_day || !r.at_time) return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  let day = r.start_date, min = toMin(r.at_time);
  if (isMultiDay(r)) { day = r.end_date!; min = toMin(r.end_time!); }
  else if (r.time_mode === 'between' && r.end_time) min = toMin(r.end_time) + (isOvernight(r) ? 1440 : 0);
  const e = parseDate(day);
  return new Date(e.getFullYear(), e.getMonth(), e.getDate(), 0, min);
}
/** An invite nobody answered in time: its time has passed, so there is nothing left to accept. */
export const inviteExpired = (r: Reminder, now: Date) => { const e = endsAt(r); return !!e && +e <= +now; };
