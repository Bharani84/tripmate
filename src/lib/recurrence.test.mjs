import { test } from 'node:test';
import assert from 'node:assert/strict';
import { occursOn, fireTimes, itemsForDate, nextUp, upcomingRings, repeatLabel, timeText, occurrence } from './recurrence.ts';

const base = { id: 'r1', title: 'Drink water', for_user: 'L', created_by: 'B', status: 'accepted', start_date: '2026-12-07', all_day: false,
  time_mode: 'between', at_time: '09:00', end_time: '21:00', every_min: 60, repeat: 'weekdays', repeat_days: [0,1,2,3,4,5,6], alerts_min: [], deleted_at: null };
const once = { ...base, id: 'r2', title: 'Check BP', time_mode: 'once', at_time: '08:00', end_time: null, every_min: null, repeat: 'never', repeat_days: [] };
const log = (on_date, fire_time, action, i = 0) => ({ reminder_id: 'r1', on_date, fire_time, action, created_at: '2026-12-07T10:00:0' + i });

test('every day repeats on every later day, not before start', () => {
  assert.equal(occursOn(base, '2026-12-06'), false);
  for (const d of ['2026-12-07', '2026-12-09', '2026-12-25', '2027-03-01']) assert.equal(occursOn(base, d), true);
});
test('chosen weekdays, monthly and yearly', () => {
  const mf = { ...base, repeat_days: [1, 2, 3, 4, 5] };
  assert.equal(occursOn(mf, '2026-12-12'), false); // Saturday
  assert.equal(occursOn(mf, '2026-12-14'), true);  // Monday
  assert.equal(occursOn({ ...base, repeat: 'monthly' }, '2027-01-07'), true);
  assert.equal(occursOn({ ...base, repeat: 'monthly' }, '2027-01-08'), false);
  assert.equal(occursOn({ ...base, repeat: 'yearly' }, '2027-12-07'), true);
  assert.equal(occursOn(once, '2026-12-08'), false);
});
test('between window gives every ring', () => {
  assert.equal(fireTimes(base).length, 13);
  assert.deepEqual(fireTimes({ ...base, at_time: '18:00', end_time: '19:30', every_min: 15 }), ['18:00','18:15','18:30','18:45','19:00','19:15','19:30']);
  assert.deepEqual(fireTimes(once), ['08:00']);
});
test('done for one ring moves Next to the following ring; last ring finishes the day', () => {
  const now = new Date(2026, 11, 7, 17, 8);
  assert.equal(nextUp([base], [], now).time, '18:00');
  assert.equal(nextUp([base], [log('2026-12-07', '18:00', 'done')], now).time, '19:00');
  const all = ['18:00','19:00','20:00','21:00'].map((t, i) => log('2026-12-07', t, 'done', i));
  const earlier = Array.from({ length: 9 }, (_, i) => log('2026-12-07', String(9 + i).padStart(2, '0') + ':00', 'done', i));
  assert.equal(occurrence(base, '2026-12-07', [...earlier, ...all]).done, true);
  assert.equal(nextUp([base], [...earlier, ...all], now), null);
});
test('deleting one day hides only that day', () => {
  const l = [log('2026-12-10', null, 'deleted')];
  assert.equal(itemsForDate([base], l, '2026-12-10')[0].deleted, true);
  assert.equal(itemsForDate([base], l, '2026-12-11')[0].deleted, false);
});
test('pending reminders do not show or ring until accepted', () => {
  const p = { ...once, status: 'pending' };
  assert.equal(itemsForDate([p], [], '2026-12-07').length, 0);
  assert.equal(upcomingRings([p], [], new Date(2026, 11, 7, 7), 'L').length, 0);
});
test('rings for the phone alarm system are capped and sorted', () => {
  const r = { ...base, every_min: 15 };
  const rings = upcomingRings([r], [], new Date(2026, 11, 7, 17, 8), 'L', 2, 60);
  assert.equal(rings.length, 60);
  assert.equal(rings[0].time, '17:15');
  assert.ok(rings.every((x, i) => i === 0 || x.at >= rings[i - 1].at));
  assert.equal(upcomingRings([r], [], new Date(2026, 11, 7, 17, 8), 'B').length, 0); // not mine
});
test('labels', () => {
  assert.equal(repeatLabel(base), 'Every day');
  assert.equal(repeatLabel({ repeat: 'weekdays', repeat_days: [1,2,3,4,5] }), 'Weekdays');
  assert.equal(repeatLabel({ repeat: 'weekdays', repeat_days: [1,4] }), 'Mon, Thu');
  assert.equal(timeText(base), '9:00 AM to 9:00 PM, every 1 h');
  assert.equal(timeText(once), '8:00 AM');
});
test('overnight window runs past midnight and rings the next morning', () => {
  const night = { ...base, id: 'n1', at_time: '21:00', end_time: '06:00', every_min: 180 };
  assert.deepEqual(fireTimes(night), ['21:00', '00:00', '03:00', '06:00']);
  // 2 AM on Dec 8: yesterday's window still rings at 3 AM
  const n = nextUp([night], [], new Date(2026, 11, 8, 2, 0));
  assert.equal(n.time, '03:00'); assert.equal(n.occ.date, '2026-12-07'); assert.equal(n.inMin, 60);
  // 11 PM: next ring is midnight, 60 min away
  assert.equal(nextUp([night], [], new Date(2026, 11, 7, 23, 0)).inMin, 60);
  const rings = upcomingRings([night], [], new Date(2026, 11, 7, 22, 0), 'L', 0);
  assert.deepEqual(rings.map((x) => x.at.getHours()), [0, 3, 6]);
  assert.equal(rings[0].at.getDate(), 8);
});

// ---- Dec 8 bug audit ----
import { carriedOver, ringTick, plannedAlerts } from './recurrence.ts';
const w = { ...base, end_time: '11:00' };
const L = (on_date, fire_time, action, i = 0) => ({ reminder_id: 'r1', on_date, fire_time, action, created_at: '2026-12-08T10:00:0' + i });
test('reopen a "between" reminder after ticking every ring', () => {
  const log = [L('2026-12-08','09:00','done',1), L('2026-12-08','10:00','done',2), L('2026-12-08','11:00','done',3)];
  assert.equal(occurrence(w, '2026-12-08', log).done, true);
  const o = occurrence(w, '2026-12-08', [...log, L('2026-12-08', null, 'undone', 4)]);
  assert.equal(o.done, false); assert.equal(o.handled.size, 0);
});
test('restoring a deleted day keeps it done if it was done', () => {
  const once = { ...w, time_mode: 'once', end_time: null, every_min: null };
  const log = [L('2026-12-08', null, 'done', 1), L('2026-12-08', null, 'deleted', 2)];
  assert.equal(occurrence(once, '2026-12-08', log).deleted, true);
  const o = occurrence(once, '2026-12-08', [...log, L('2026-12-08', null, 'undone', 3)]);
  assert.equal(o.deleted, false); assert.equal(o.done, true);
  // and a second undone reopens it
  assert.equal(occurrence(once, '2026-12-08', [...log, L('2026-12-08', null, 'undone', 3), L('2026-12-08', null, 'undone', 4)]).done, false);
});
test('Mon-Fri repeat started on a Saturday starts on Monday', () => {
  const r = { ...base, start_date: '2026-12-12', repeat_days: [1,2,3,4,5] };
  assert.equal(occursOn(r, '2026-12-12'), false);
  assert.equal(occursOn(r, '2026-12-14'), true);
});
test('monthly on the 31st falls on the last day of short months; Feb 29 yearly on Feb 28', () => {
  const r = { ...base, start_date: '2026-12-31', repeat: 'monthly', repeat_days: [] };
  assert.deepEqual(['2027-01-31','2027-02-28','2027-03-31','2027-04-30','2027-04-29'].map((d) => occursOn(r, d)), [true, true, true, true, false]);
  const y = { ...base, start_date: '2028-02-29', repeat: 'yearly', repeat_days: [] };
  assert.equal(occursOn(y, '2029-02-28'), true); assert.equal(occursOn(y, '2032-02-29'), true); assert.equal(occursOn(y, '2032-02-28'), false);
});
test("last night's overnight window is carried onto today while it still rings", () => {
  const r = { ...base, at_time: '22:00', end_time: '06:00', repeat: 'never', repeat_days: [] };
  assert.equal(carriedOver([r], [], '2026-12-08', 120).length, 1);
  assert.equal(carriedOver([r], [], '2026-12-08', 7 * 60).length, 0); // after 6 AM it's over
  assert.equal(carriedOver([{ ...r, end_time: '23:00' }], [], '2026-12-08', 120).length, 0); // not overnight
});
test('tapping an hourly reminder ticks the ring that just went off, earlier ones skipped', () => {
  assert.deepEqual(ringTick(w, new Set(), 10 * 60 + 43), { done: '10:00', skip: ['09:00'] });
  assert.deepEqual(ringTick(w, new Set(['09:00']), 10 * 60 + 43), { done: '10:00', skip: [] });
  assert.deepEqual(ringTick(w, new Set(), 8 * 60), { done: '09:00', skip: [] });       // before the first ring
  assert.deepEqual(ringTick(w, new Set(), 10 * 60 + 57), { done: '11:00', skip: ['09:00', '10:00'] }); // 3 min before
  assert.deepEqual(ringTick(w, new Set(), null), { done: '09:00', skip: [] });         // another day
  assert.equal(ringTick(w, new Set(['09:00', '10:00', '11:00']), 600), null);
});
test('alerts: one at the ring time plus the chosen minutes before, none for hourly rings', () => {
  const r = { ...once, id: 'a', for_user: 'L', at_time: '18:00', alerts_min: [5, 60] };
  const a = plannedAlerts([r, w], [], new Date(2026, 11, 7, 16, 30), 'L');
  assert.deepEqual(a.filter((x) => x.key.startsWith('a|')).map((x) => new Date(x.at).getHours() + ':' + new Date(x.at).getMinutes()), ['18:0', '17:55', '17:0']);
  assert.ok(a.filter((x) => x.key.startsWith('r1|')).every((x) => x.key.endsWith('|0')));
  assert.equal(plannedAlerts([r], [], new Date(2026, 11, 7, 18, 1), 'L').filter((x) => x.key.includes('2026-12-07')).length, 0); // already past
});

test('until a later date: shows each day, rings across days', () => {
  const r = { ...base, repeat: 'never', repeat_days: [], start_date: '2026-12-08', end_date: '2026-12-10', at_time: '22:00', end_time: '02:00', every_min: 180 };
  assert.equal(occursOn(r, '2026-12-07'), false);
  assert.equal(occursOn(r, '2026-12-09'), true);
  assert.equal(occursOn(r, '2026-12-10'), true);
  assert.equal(occursOn(r, '2026-12-11'), false);
  assert.deepEqual(fireTimes(r, '2026-12-08'), ['22:00']);
  assert.deepEqual(fireTimes(r, '2026-12-09'), ['01:00', '04:00', '07:00', '10:00', '13:00', '16:00', '19:00', '22:00']);
  assert.deepEqual(fireTimes(r, '2026-12-10'), ['01:00']);
  assert.deepEqual(fireTimes({ ...r, every_min: null }, '2026-12-09'), []);
});

test('every 2 days for a month, and a weekly weekend window', () => {
  const exam = { ...base, repeat: 'never', repeat_days: [], start_date: '2026-12-08', end_date: '2027-01-08', at_time: '18:00', end_time: '18:00', every_min: 2880 };
  assert.deepEqual(fireTimes(exam, '2026-12-08'), ['18:00']);
  assert.deepEqual(fireTimes(exam, '2026-12-09'), []);
  assert.deepEqual(fireTimes(exam, '2026-12-10'), ['18:00']);
  // Every Friday 6 PM to Sunday 6 PM, every 12 h (Dec 11 2026 is a Friday)
  const wk = { ...base, repeat: 'weekdays', repeat_days: [5], start_date: '2026-12-11', end_date: '2026-12-13', at_time: '18:00', end_time: '18:00', every_min: 720 };
  assert.equal(occursOn(wk, '2026-12-12'), true);
  assert.equal(occursOn(wk, '2026-12-14'), false);
  assert.equal(occursOn(wk, '2026-12-19'), true);
  assert.deepEqual(fireTimes(wk, '2026-12-12'), ['06:00', '18:00']);
  assert.deepEqual(fireTimes(wk, '2026-12-13'), ['06:00', '18:00']);
});

test('an invite expires once its time has passed', async () => {
  const { inviteExpired } = await import('./recurrence.ts');
  const at11 = { ...once, start_date: '2026-12-09', at_time: '11:00' };
  assert.equal(inviteExpired(at11, new Date(2026, 11, 9, 10, 59)), false);
  assert.equal(inviteExpired(at11, new Date(2026, 11, 9, 11, 0)), true);
  assert.equal(inviteExpired(at11, new Date(2026, 11, 10, 8, 0)), true);
  // A window is still live until it ends; overnight runs into the next morning.
  const win = { ...base, start_date: '2026-12-09', repeat: 'never', repeat_days: [], at_time: '22:00', end_time: '06:00' };
  assert.equal(inviteExpired(win, new Date(2026, 11, 10, 5, 0)), false);
  assert.equal(inviteExpired(win, new Date(2026, 11, 10, 6, 0)), true);
  // Multi-day window: until its end date and time.
  const trip = { ...win, at_time: '09:00', end_time: '18:00', end_date: '2026-12-12' };
  assert.equal(inviteExpired(trip, new Date(2026, 11, 11, 12, 0)), false);
  assert.equal(inviteExpired(trip, new Date(2026, 11, 12, 18, 0)), true);
  // All day lasts the whole day.
  const allDay = { ...at11, all_day: true, at_time: null };
  assert.equal(inviteExpired(allDay, new Date(2026, 11, 9, 23, 59)), false);
  assert.equal(inviteExpired(allDay, new Date(2026, 11, 10, 0, 0)), true);
  // Repeating reminders always have another day coming.
  assert.equal(inviteExpired(base, new Date(2027, 5, 1)), false);
});
