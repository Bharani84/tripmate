import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useStore } from '../lib/store';
import { isRepeating, itemsForDate, Occurrence, timeText, windowText } from '../lib/recurrence';
import { C } from '../theme';
import { useToast } from './Toast';
import { AddRow, Fold, Pill, SwipeRow, T, Tick } from './kit';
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

export function useDayItems(date: string) {
  const st = useStore();
  // Accepted reminders, plus ones I sent that are still waiting for the other person.
  return itemsForDate(st.reminders, st.log, date, (r) => r.status === 'accepted' || (r.status === 'pending' && r.created_by === st.me && r.for_user !== st.me));
}

function Row({ o, sub }: { o: Occurrence; sub: string }) {
  const st = useStore(), router = useRouter(), toast = useToast();
  const r = o.reminder;
  const toggle = () => st.logAction(r.id, o.date, null, o.done ? 'undone' : 'done');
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

export function ReminderList({ date, onAdd, emptyText }: { date: string; onAdd?: () => void; emptyText?: string }) {
  const st = useStore(), sub = useSubLine();
  const items = useDayItems(date);
  const open = items.filter((o) => !o.done && !o.deleted), done = items.filter((o) => o.done && !o.deleted), del = items.filter((o) => o.deleted);
  return (
    <View>
      {open.map((o) => <Row key={o.reminder.id} o={o} sub={sub(o)} />)}
      {!open.length && emptyText ? <Text style={[T.sub, { paddingVertical: 14, fontSize: 14 }]}>{emptyText}</Text> : null}
      {onAdd ? <AddRow label="Add reminder" onPress={onAdd} /> : null}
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
