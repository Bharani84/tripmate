import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';
import { Fold, SwipeRow, useStay } from './kit';
import { useToast } from './Toast';
import { forMe, useDayItems } from './ReminderList';
import { useStore } from '../lib/store';
import { useNow } from '../lib/useNow';
import { categoryOf } from '../lib/categories';
import { carriedOver, dateKey, inviteExpired, everyLabel, fireMins, fireTimes, isMultiDay, isOvernight, shortDate, isRepeating, Occurrence, parseDate, Reminder, ringTick, timeLabel } from '../lib/recurrence';

const RED = '#C2453A';
/** One reminder sent to several people is stored as one copy per person; show it as one row. */
/** Copies made together share a group id. Older rows (before group ids) are matched by what they say. */
export const remKey = (r: Reminder) => r.group_id ?? [r.created_by, r.title, r.start_date, r.all_day, r.at_time, r.end_time, r.every_min, r.repeat, r.repeat_days.join()].join('|');
export const groupKey = (o: Occurrence) => remKey(o.reminder) + '@' + o.date;
export function groupOcc(list: Occurrence[]): Occurrence[][] {
  const m = new Map<string, Occurrence[]>();
  for (const o of list) { const k = groupKey(o); m.set(k, (m.get(k) ?? []).concat(o)); }
  return [...m.values()];
}
const short = (t: string) => timeLabel(t);
const windowDays = (r: Reminder) => { const n = Math.round((+parseDate(r.end_date!) - +parseDate(r.start_date)) / 864e5); return `${n} day${n > 1 ? 's' : ''}`; };
const tight = (t: string) => timeLabel(t).replace(':00', '');
const soon = (d: number) => (d <= 0 ? 'now' : d < 60 ? `in ${d} min` : `in ${Math.floor(d / 60)} h${d % 60 ? ' ' + (d % 60) + ' min' : ''}`);

/** Reminders for one day as a vertical time line. Dot colour = who it's for. Tap the dot to tick. */
/** look="list" (Home): round tick on the left, title, time on the right with "in 41 min" under it for what's still to come. */
export function Timeline({ date, bg, showFolds, emptyText, look = 'timeline' }: { date: string; bg: string; showFolds?: boolean; emptyText?: string; look?: 'timeline' | 'list' }) {
  const st = useStore(), router = useRouter(), toast = useToast(), now = useNow(), stay = useStay();
  const wide = useWindowDimensions().width >= 700; // on a computer the kind is also written out
  const today = dateKey(now), nowMin = now.getHours() * 60 + now.getMinutes();
  const day = useDayItems(date);
  // After midnight, last night's 10 PM to 6 AM window is still ringing: show it on today too.
  const items = date === today ? day.concat(forMe(carriedOver(st.reminders, st.log, date, nowMin, (r) => r.status === 'accepted' || (r.status === 'pending' && r.for_user !== st.me)), st.me)) : day;
  // Minutes to add to an occurrence's own clock to place it on this day (-1440 for last night's window).
  const off = (o: Occurrence) => (o.date < date ? -1440 : 0);
  const key = (o: Occurrence) => o.reminder.id + '@' + o.date;
  const shown = items.filter((o) => !o.deleted && (!o.done || stay.has(key(o))));
  const del = items.filter((o) => o.deleted);

  // The time to show, and whether it's still to come / already missed.
  const info = (o: Occurrence) => {
    const r = o.reminder, times = fireTimes(r, o.date), mins = fireMins(r, o.date).map((m) => m + off(o));
    if (r.all_day || !mins.length) return { label: 'All day', min: -1, at: -1, missed: false };
    const pend = mins.map((m, i) => ({ m, t: times[i] })).filter((x) => !o.handled.has(x.t));
    const up = date === today ? pend.find((x) => x.m >= nowMin) : pend[0];
    const show = up ?? pend[pend.length - 1] ?? { m: mins[0], t: times[0] };
    const missed = !o.done && (date < today || (date === today && !up));
    return { label: short(show.t), min: date === today && up ? up.m : -1, at: show.m, missed };
  };
  // A group stays in the main list while any copy is open (or was just ticked).
  const all = items.filter((o) => !o.deleted);
  const groups = groupOcc(all);
  const shownG0 = groups.filter((g) => g.some((o) => !o.done || stay.has(key(o))));
  const doneG = groups.filter((g) => !shownG0.includes(g));
  const infos = new Map(shown.map((o) => [key(o), info(o)]));
  // Today: what's coming up first, soonest on top; then all-day; then what's already passed, latest first.
  const rank = (g: Occurrence[]) => { const x = infos.get(key(g[0])) ?? info(g[0]); return x.min >= 0 ? [0, x.min] : x.at < 0 ? [1, 0] : [2, -x.at]; };
  const shownG = date === today ? [...shownG0].sort((a, b) => { const p = rank(a), q = rank(b); return p[0] - q[0] || p[1] - q[1]; }) : shownG0;
  const next = date === today ? shown.filter((o) => !o.done && infos.get(key(o))!.min >= 0).sort((a, b) => infos.get(key(a))!.min - infos.get(key(b))!.min)[0] : undefined;

  // Copies I may act on: all of them if I set it up, otherwise only my own.
  const mineIn = (g: Occurrence[]) => (g[0].reminder.created_by === st.me ? g : g.filter((o) => o.reminder.for_user === st.me));
  const tickGroup = (g: Occurrence[]) => {
    const t = mineIn(g); if (!t.length) return;
    const allDone = t.every((o) => o.done);
    t.forEach((o) => { if (allDone || !o.done) tick(o, t.length > 1); });
  };
  const tick = (o: Occurrence, quiet = false) => {
    const r = o.reminder;
    if (o.done) return st.logAction(r.id, o.date, null, 'undone');
    stay.add(key(o));
    // One tap marks the whole reminder done for the day, even one that rings several times.
    st.logAction(r.id, o.date, null, 'done');
  };
  // Opens the reminder. Someone else's reminder opens too (to see notes, place and who else has it);
  // the screen only lets me change my own copy.
  const editGroup = (g: Occurrence[]) => {
    const o = g.find((x) => x.reminder.for_user === st.me) ?? g[0];
    router.push({ pathname: '/reminder', params: { id: o.reminder.id, ids: g.map((x) => x.reminder.id).join(','), on: o.date } });
  };
  // Swipe: a repeating reminder goes for this day only; a one-off goes. Someone else's reminder: only my copy.
  const removeGroup = (g: Occurrence[]) => {
    const t = mineIn(g); if (!t.length) return;
    const r = t[0].reminder;
    if (isRepeating(r)) {
      t.forEach((o) => st.logAction(o.reminder.id, o.date, null, 'deleted'));
      toast('Cleared for this day: ' + r.title, () => t.forEach((o) => st.logAction(o.reminder.id, o.date, null, 'undone')));
    } else {
      t.forEach((o) => st.deleteReminder(o.reminder.id, true));
      toast('Cleared: ' + r.title, () => t.forEach((o) => st.deleteReminder(o.reminder.id, false)));
    }
  };

  const row = (g: Occurrence[], i: number, list: Occurrence[][], folded = false) => {
    const o = g.find((x) => !x.done) ?? g[0];
    const r = o.reminder, inf = folded ? info(o) : infos.get(key(o)) ?? info(o), isNext = !!next && g.some((x) => !x.done && infos.get(key(x))?.min === infos.get(key(next))!.min);
    const gDone = g.every((x) => x.done);
    const cat = categoryOf(r.title);
    const pc = st.personColor(r.for_user), last = i === list.length - 1;
    const tc = gDone ? C.muted : isNext ? pc : inf.missed ? RED : C.sub;
    const waiting = g.filter((x) => x.reminder.status === 'pending').map((x) => st.personName(x.reminder.for_user).split(' ')[0]);
    // Once its time has passed, the invite can't be accepted any more: say so instead of "waiting".
    const extra = !waiting.length ? '' : inviteExpired(r, now) ? `Not answered by ${waiting.join(', ')}` : `Waiting for ${waiting.join(', ')}`;
    // A window ("between") shows when it starts and finishes.
    const span = r.time_mode === 'between' && !r.all_day && r.at_time && r.end_time
      ? (isMultiDay(r) && r.repeat === 'never' ? `${r.start_date === o.date ? '' : shortDate(r.start_date).slice(5) + ', '}${tight(r.at_time)} to ${r.end_date === o.date ? '' : shortDate(r.end_date!).slice(5) + ', '}${tight(r.end_time)}` : isMultiDay(r) ? `${tight(r.at_time)} to ${tight(r.end_time)}, ${windowDays(r)} later` : `${tight(r.at_time)} to ${tight(r.end_time)}${isOvernight(r) ? ' next day' : ''}`) + `${r.every_min ? `, every ${everyLabel(r.every_min)}` : ''}` : '';
    if (look === 'list') {
      const shared = new Set(g.map((x) => x.reminder.for_user)).size > 1, mc = st.personColor(st.me ?? r.for_user);
      const upcoming = !gDone && inf.min >= 0;
      const timeColor = gDone ? C.muted : inf.missed ? RED : C.text;
      return (
        <SwipeRow key={groupKey(o)} bg={bg} onClear={() => removeGroup(g)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 14 }}>
            <Pressable onPress={() => tickGroup(g)} hitSlop={12} accessibilityRole="checkbox" accessibilityState={{ checked: gDone }} accessibilityLabel={`Mark ${r.title} done`}>
              {/* Round tick: grey ring when it's just for me, coloured ring when it's shared with others. */}
              <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: gDone ? C.muted : shared ? mc : C.ring, backgroundColor: gDone ? C.muted : C.card, alignItems: 'center', justifyContent: 'center' }}>
                {gDone ? <Icon d={ICON.check} size={13} color="#FFFFFF" width={3.6} /> : null}
              </View>
            </Pressable>
            <Pressable onPress={() => editGroup(g)} accessibilityRole="button" accessibilityLabel={`Edit ${r.title}`}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: span || extra ? 8 : 0 }}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 17, color: gDone ? C.muted : C.text, textDecorationLine: gDone ? 'line-through' : 'none' }}>
                  {r.title}
                </Text>
                {span ? <Text numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 13, color: C.muted, marginTop: 1 }}>{span}</Text> : null}
                {/* "Waiting for Lakshmi" goes on its own line, so it fits on a phone. */}
                {extra ? <Text numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 13, color: C.muted, marginTop: 1 }}>{extra}</Text> : null}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontFamily: F.semibold, fontSize: 15, color: timeColor }}>{inf.label}</Text>
                {upcoming ? <Text style={{ fontFamily: F.medium, fontSize: 13, color: mc, marginTop: 1 }}>{soon(inf.min - nowMin)}</Text> : null}
              </View>
            </Pressable>
          </View>
        </SwipeRow>
      );
    }
    return (
      <SwipeRow key={groupKey(o)} bg={bg} onClear={() => removeGroup(g)}>
        <View style={{ flexDirection: 'row', alignItems: 'stretch', minHeight: 46 }}>
          <Text style={{ width: 70, textAlign: 'right', paddingTop: 12, fontFamily: F.semibold, fontSize: 14, color: tc }}>{inf.label}</Text>
          <View style={{ width: 44, alignItems: 'center' }}>
            <Pressable onPress={() => tickGroup(g)} hitSlop={12} accessibilityRole="checkbox" accessibilityState={{ checked: gDone }} accessibilityLabel={`Mark ${r.title} done`}
              style={{ marginTop: 13, height: 18, flexDirection: 'row' }}>
              {/* One dot: filled when the reminder is shared with others, an empty ring when it's just for me. */}
              {(() => {
                const shared = new Set(g.map((x) => x.reminder.for_user)).size > 1, c = st.personColor(st.me ?? r.for_user);
                return (
                  <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: gDone ? C.muted : c, backgroundColor: gDone ? C.muted : shared ? c : C.card, alignItems: 'center', justifyContent: 'center' }}>
                    {gDone ? <Icon d={ICON.check} size={10} color="#FFFFFF" width={3.6} /> : null}
                  </View>
                );
              })()}
            </Pressable>
            {!last ? <View style={{ flex: 1, width: 2, backgroundColor: 'rgba(23,32,42,0.08)', marginTop: 3 }} /> : null}
          </View>
          <Pressable onPress={() => editGroup(g)} accessibilityRole="button" accessibilityLabel={`Edit ${r.title}`}
            style={{ flex: 1, marginBottom: 4, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: isNext ? C.card : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {/* Small icon for what kind of reminder it is (Medicine, Lab test, Payment...), picked from words in the title. */}
            <View accessibilityLabel={cat.name} style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: gDone ? C.pill : cat.tile, alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={cat.icon} size={16} color={gDone ? C.muted : cat.fg} width={2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 17, color: gDone ? C.muted : C.text, textDecorationLine: gDone ? 'line-through' : 'none' }}>
                {r.title}
              </Text>
              {span ? <Text numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 13, color: C.muted, marginTop: 1 }}>{span}</Text> : null}
              {extra ? <Text numberOfLines={1} style={{ fontFamily: F.medium, fontSize: 13, color: C.muted, marginTop: 1 }}>{extra}</Text> : null}
            </View>
            {wide && cat.key !== 'general' ? <Text style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden', backgroundColor: gDone ? C.pill : cat.tile, fontFamily: F.semibold, fontSize: 12, color: gDone ? C.muted : cat.fg }}>{cat.name}</Text> : null}
            {isNext ? <Text style={{ fontFamily: F.semibold, fontSize: 13, color: pc }}>{soon(inf.min - nowMin)}</Text> : null}
          </Pressable>
        </View>
      </SwipeRow>
    );
  };

  return (
    <View>
      {shownG.map((g, i) => row(g, i, shownG))}
      {!shownG.length && emptyText ? <Text style={{ fontFamily: F.medium, fontSize: 15, color: C.sub, paddingVertical: 8 }}>{emptyText}</Text> : null}
      {showFolds ? (
        <>
          <Fold label="Done" count={doneG.length}>{doneG.map((g, i) => row(g, i, doneG, true))}</Fold>
          <Fold label="Cleared" count={del.length} icon={ICON.clear}>
            {del.map((o) => (
              <View key={key(o)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingLeft: 12 }}>
                <Text style={{ flex: 1, fontFamily: F.medium, fontSize: 15, color: C.muted }}>{o.reminder.title}</Text>
                <Pressable onPress={() => st.logAction(o.reminder.id, o.date, null, 'undone')} hitSlop={8}><Text style={{ fontFamily: F.bold, fontSize: 13, color: C.accent }}>Restore</Text></Pressable>
              </View>
            ))}
          </Fold>
        </>
      ) : null}
    </View>
  );
}
