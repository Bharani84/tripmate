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
