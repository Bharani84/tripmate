import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Card, SectionHead, T } from '../../ui/kit';
import { Calendar } from '../../ui/Calendar';
import { ReminderList } from '../../ui/ReminderList';
import { useStore } from '../../lib/store';
import { dateKey, itemsForDate, parseDate } from '../../lib/recurrence';
import { C, F, ICON } from '../../theme';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Toggle({ view, setView }: { view: 'cal' | 'list'; setView: (v: 'cal' | 'list') => void }) {
  const opt = (v: 'cal' | 'list', label: string) => (
    <Pressable onPress={() => setView(v)} accessibilityRole="tab" accessibilityState={{ selected: view === v }}
      style={{ flex: 1, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: view === v ? C.card : 'transparent' }}>
      <Text style={{ fontFamily: F.bold, fontSize: 14, color: view === v ? C.ink : C.muted }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: 23, backgroundColor: C.soft, borderWidth: 1, borderColor: C.border }}>
      {opt('cal', 'Calendar')}{opt('list', 'All upcoming')}
    </View>
  );
}

export default function Reminders() {
  const st = useStore(), router = useRouter();
  const now = new Date(), today = dateKey(now), tom = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const [view, setView] = useState<'cal' | 'list'>('cal');
  const [sel, setSel] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [span, setSpan] = useState(30);
  const label = (k: string) => (k === today ? 'Today' : k === tom ? 'Tomorrow' : `${WD[parseDate(k).getDay()]}, ${MS[parseDate(k).getMonth()]} ${parseDate(k).getDate()}`);
  const shows = (r: { status: string; created_by: string; for_user: string }) => r.status === 'accepted' || (r.status === 'pending' && r.created_by === st.me && r.for_user !== st.me);
  const left = (k: string) => itemsForDate(st.reminders, st.log, k, shows).filter((o) => !o.done && !o.deleted).length;
  const add = (date: string) => router.push({ pathname: '/reminder', params: { date } });
  const days = sel === today ? [today, tom] : [sel];
  const upcoming = Array.from({ length: span }, (_, i) => dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i))).filter((k) => left(k) > 0);
  const section = (d: string, note?: string) => (
    <View key={d} style={{ gap: 8 }}>
      <SectionHead title={label(d)} note={note} onAdd={d >= today ? () => add(d) : undefined} addLabel={`Add reminder for ${label(d)}`} />
      <Card><ReminderList date={d} emptyText={d >= today ? 'Nothing planned. Tap + to add.' : 'Nothing on this day.'} /></Card>
    </View>
  );
  return (
    <Screen title="Reminders" icon={ICON.rem} onAdd={() => add(view === 'cal' && sel > today ? sel : today)} addLabel="Add reminder">
      <Toggle view={view} setView={setView} />
      {view === 'cal' ? (
        <>
          <Card style={{ paddingBottom: 10 }}>
            <Calendar month={month} selected={sel} onPick={setSel} onMonth={setMonth} count={left} onToday={() => { setSel(today); setMonth(today.slice(0, 7)); }} />
            <Text style={[T.note, { textAlign: 'center', marginTop: 4 }]}>The small number shows how many reminders are left that day.</Text>
          </Card>
          {days.map((d) => section(d))}
        </>
      ) : (
        <>
          {upcoming.length === 0 ? <Card><Text style={[T.note, { paddingVertical: 8 }]}>Nothing coming up in the next {span} days. Tap + to add one.</Text></Card> : null}
          {upcoming.map((d) => section(d, `${left(d)} left`))}
          <Pressable onPress={() => setSpan(span + 30)} style={{ alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, backgroundColor: C.soft, borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>Show the next 30 days</Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}
