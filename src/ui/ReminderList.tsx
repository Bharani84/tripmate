import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useStore } from '../lib/store';
import { isRepeating, itemsForDate, Occurrence, timeText, windowText } from '../lib/recurrence';
import { C } from '../theme';
import { useToast } from './Toast';
import { Fold, Pill, SwipeRow, T, Tick, useStay } from './kit';
import { ICON } from '../theme';

/** Who/when line under a reminder title. */
export function useSubLine() {
  const st = useStore();
  return (o: Occurrence) => {
    const r = o.reminder, parts = [st.personName(r.for_user)];
    if (r.status === 'pending') parts.push('Waiting to accept');
    else if (r.for_user === st.me && r.created_by !== st.me) parts.push('from ' + st.personName(r.created_by));
    const w = windowText(r); if (w) parts.push(w);
    if (o.skipped) parts.unshift('Skipped');
    return parts.join(' · ');
  };
}

/**
 * Only reminders I'm on: a reminder I set up just for someone else stays off my lists.
 * Copies of one reminder share a group (group_id, or the same details on older rows).
 */
export function forMe(items: Occurrence[], me: string | null): Occurrence[] {
  const g = (o: Occurrence) => { const r = o.reminder as Occurrence['reminder'] & { group_id?: string | null }; return r.group_id ?? [r.created_by, r.title, r.start_date, r.at_time, r.end_time].join('|'); };
  const mine = new Set(items.filter((o) => o.reminder.for_user === me).map(g));
  return items.filter((o) => mine.has(g(o)));
}

export function useDayItems(date: string) {
  const st = useStore();
  // Accepted reminders, plus ones I sent that are still waiting for the other person.
  return forMe(itemsForDate(st.reminders, st.log, date, (r) => r.status === 'accepted' || (r.status === 'pending' && r.for_user !== st.me)), st.me);
}

function Row({ o, sub, onTick }: { o: Occurrence; sub: string; onTick?: () => void }) {
  const st = useStore(), router = useRouter(), toast = useToast();
  const r = o.reminder;
  const toggle = () => { if (!o.done) onTick?.(); st.logAction(r.id, o.date, null, o.done ? 'undone' : 'done'); };
  const edit = () => (r.created_by === st.me ? router.push({ pathname: '/reminder', params: { id: r.id } }) : toast(`${st.personName(r.created_by)} made this one, so only they can change it.`));
  const remove = () => {
    if (isRepeating(r)) { st.logAction(r.id, o.date, null, 'deleted'); toast('Deleted for this day: ' + r.title, () => st.logAction(r.id, o.date, null, 'undone')); }
    else { st.deleteReminder(r.id, true); toast('Deleted: ' + r.title, () => st.deleteReminder(r.id, false)); }
  };
  return (
    <SwipeRow onDelete={remove}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 54, borderBottomWidth: 1, borderBottomColor: C.divider }}>
        <Tick on={o.done} onPress={toggle} label={`Mark ${r.title} done`} />
        <Pressable onPress={edit} accessibilityRole="button" accessibilityLabel={`Edit ${r.title}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 4, alignSelf: 'stretch' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.title, o.done && { color: C.muted, textDecorationLine: 'line-through' }]} numberOfLines={1}>{r.title}</Text>
            <Text style={T.sub} numberOfLines={1}>{sub}</Text>
          </View>
          <Pill text={timeText(r)} />
        </Pressable>
      </View>
    </SwipeRow>
  );
}

export function ReminderList({ date, emptyText }: { date: string; emptyText?: string }) {
  const st = useStore(), sub = useSubLine();
  const items = useDayItems(date);
  const stay = useStay(), key = (o: Occurrence) => o.reminder.id + '@' + o.date;
  // Just-ticked items stay in place (crossed out) until you leave the screen, so you can see what happened and untick.
  const open = items.filter((o) => !o.deleted && (!o.done || stay.has(key(o)))), done = items.filter((o) => o.done && !o.deleted && !stay.has(key(o))), del = items.filter((o) => o.deleted);
  return (
    <View>
      {open.map((o) => <Row key={o.reminder.id} o={o} sub={sub(o)} onTick={() => stay.add(key(o))} />)}
      {!open.length && emptyText ? <Text style={[T.sub, { paddingVertical: 14, fontSize: 14 }]}>{emptyText}</Text> : null}
      <Fold label="Completed" count={done.length}>{done.map((o) => <Row key={o.reminder.id} o={o} sub={sub(o)} />)}</Fold>
      <Fold label="Deleted" count={del.length} icon={ICON.trash}>
        {del.map((o) => (
          <View key={o.reminder.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.divider }}>
            <View style={{ flex: 1 }}><Text style={[T.title, { color: C.muted }]}>{o.reminder.title}</Text><Text style={T.sub}>{sub(o)} · {timeText(o.reminder)}</Text></View>
            <Pressable onPress={() => st.logAction(o.reminder.id, o.date, null, 'undone')} hitSlop={8}><Text style={T.note}>Restore</Text></Pressable>
          </View>
        ))}
      </Fold>
    </View>
  );
}
