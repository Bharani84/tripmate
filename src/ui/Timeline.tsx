import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';
import { Fold, SwipeRow, useStay } from './kit';
import { useToast } from './Toast';
import { useDayItems } from './ReminderList';
import { useStore } from '../lib/store';
import { useNow } from '../lib/useNow';
import { dateKey, fireMins, fireTimes, isRepeating, Occurrence, timeLabel, toMin } from '../lib/recurrence';

const RED = '#C2453A';
const short = (t: string) => timeLabel(t);
const soon = (d: number) => (d <= 0 ? 'now' : d < 60 ? `in ${d} min` : `in ${Math.floor(d / 60)} h${d % 60 ? ' ' + (d % 60) + ' min' : ''}`);

/** Reminders for one day as a vertical time line. Dot colour = who it's for. Tap the dot to tick. */
export function Timeline({ date, bg, showFolds, emptyText }: { date: string; bg: string; showFolds?: boolean; emptyText?: string }) {
  const st = useStore(), router = useRouter(), toast = useToast(), now = useNow(), stay = useStay();
  const today = dateKey(now), nowMin = now.getHours() * 60 + now.getMinutes();
  const items = useDayItems(date);
  const key = (o: Occurrence) => o.reminder.id + '@' + o.date;
  const shown = items.filter((o) => !o.deleted && (!o.done || stay.has(key(o))));
  const done = items.filter((o) => o.done && !o.deleted && !stay.has(key(o))), del = items.filter((o) => o.deleted);

  // The time to show, and whether it's still to come / already missed.
  const info = (o: Occurrence) => {
    const r = o.reminder, mins = fireMins(r), times = fireTimes(r);
    if (r.all_day || !mins.length) return { label: 'All day', min: -1, missed: false };
    const pend = mins.map((m, i) => ({ m, t: times[i] })).filter((x) => !o.handled.has(x.t));
    const up = date === today ? pend.find((x) => x.m >= nowMin) : pend[0];
    const show = up ?? pend[pend.length - 1] ?? { m: mins[0], t: times[0] };
    const missed = !o.done && (date < today || (date === today && !up));
    return { label: short(show.t), min: date === today && up ? up.m : -1, missed };
  };
  const infos = new Map(shown.map((o) => [key(o), info(o)]));
  const next = date === today ? shown.filter((o) => !o.done && infos.get(key(o))!.min >= 0).sort((a, b) => infos.get(key(a))!.min - infos.get(key(b))!.min)[0] : undefined;

  const tick = (o: Occurrence) => {
    const r = o.reminder;
    if (o.done) return st.logAction(r.id, o.date, null, 'undone');
    stay.add(key(o));
    const times = fireTimes(r), pend = times.filter((t) => !o.handled.has(t));
    if (times.length > 1 && pend.length > 1) {
      const t = (date === today ? pend.find((x) => toMin(x) >= nowMin - 1) : undefined) ?? pend[0];
      st.logAction(r.id, o.date, t, 'done');
      toast(`Done for ${short(t)}`, () => st.logAction(r.id, o.date, t, 'undone'));
    } else st.logAction(r.id, o.date, null, 'done');
  };
  const edit = (o: Occurrence) => (o.reminder.created_by === st.me ? router.push({ pathname: '/reminder', params: { id: o.reminder.id } }) : toast(`${st.personName(o.reminder.created_by)} made this one, so only they can change it.`));
  const remove = (o: Occurrence) => {
    const r = o.reminder;
    if (isRepeating(r)) { st.logAction(r.id, o.date, null, 'deleted'); toast('Deleted for this day: ' + r.title, () => st.logAction(r.id, o.date, null, 'undone')); }
    else { st.deleteReminder(r.id, true); toast('Deleted: ' + r.title, () => st.deleteReminder(r.id, false)); }
  };

  const row = (o: Occurrence, i: number, list: Occurrence[], folded = false) => {
    const r = o.reminder, inf = folded ? info(o) : infos.get(key(o))!, isNext = next && key(next) === key(o);
    const pc = st.personColor(r.for_user), last = i === list.length - 1;
    const tc = o.done ? C.muted : isNext ? pc : inf.missed ? RED : C.sub;
    const extra = [r.time_mode === 'between' && r.every_min ? `every ${r.every_min >= 60 ? r.every_min / 60 + ' h' : r.every_min + ' min'}` : '', r.status === 'pending' ? 'waiting' : ''].filter(Boolean).join(', ');
    return (
      <SwipeRow key={key(o)} bg={bg} onDelete={() => remove(o)}>
        <View style={{ flexDirection: 'row', alignItems: 'stretch', minHeight: 46 }}>
          <Text style={{ width: 70, textAlign: 'right', paddingTop: 12, fontFamily: F.semibold, fontSize: 14, color: tc }}>{inf.label}</Text>
          <View style={{ width: 40, alignItems: 'center' }}>
            <Pressable onPress={() => tick(o)} hitSlop={12} accessibilityRole="checkbox" accessibilityState={{ checked: o.done }} accessibilityLabel={`Mark ${r.title} done`}
              style={{ marginTop: 13, width: 18, height: 18, borderRadius: 9, borderWidth: 2.5, borderColor: o.done ? C.muted : pc, backgroundColor: o.done ? C.muted : isNext ? pc : C.card, alignItems: 'center', justifyContent: 'center' }}>
              {o.done ? <Icon d={ICON.check} size={10} color="#FFFFFF" width={3.6} /> : null}
            </Pressable>
            {!last ? <View style={{ flex: 1, width: 2, backgroundColor: 'rgba(23,32,42,0.08)', marginTop: 3 }} /> : null}
          </View>
          <Pressable onPress={() => edit(o)} accessibilityRole="button" accessibilityLabel={`Edit ${r.title}`}
            style={{ flex: 1, marginBottom: 4, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, backgroundColor: isNext ? C.card : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.medium, fontSize: 17, color: o.done ? C.muted : C.text, textDecorationLine: o.done ? 'line-through' : 'none' }}>
              {r.title}{extra ? <Text style={{ fontSize: 13, color: C.muted }}>{'  ' + extra}</Text> : null}
            </Text>
            {isNext ? <Text style={{ fontFamily: F.semibold, fontSize: 13, color: pc }}>{soon(inf.min - nowMin)}</Text> : null}
          </Pressable>
        </View>
      </SwipeRow>
    );
  };

  return (
    <View>
      {shown.map((o, i) => row(o, i, shown))}
      {!shown.length && emptyText ? <Text style={{ fontFamily: F.medium, fontSize: 15, color: C.sub, paddingVertical: 8 }}>{emptyText}</Text> : null}
      {showFolds ? (
        <>
          <Fold label="Done" count={done.length}>{done.map((o, i) => row(o, i, done, true))}</Fold>
          <Fold label="Deleted" count={del.length} icon={ICON.trash}>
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
