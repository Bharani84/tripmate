import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Card, T } from '../../ui/kit';
import { Calendar } from '../../ui/Calendar';
import { ReminderList } from '../../ui/ReminderList';
import { useStore } from '../../lib/store';
import { dateKey, itemsForDate, parseDate } from '../../lib/recurrence';
import { ICON } from '../../theme';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Reminders() {
  const st = useStore(), router = useRouter();
  const now = new Date(), today = dateKey(now), tom = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const [sel, setSel] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const label = (k: string) => (k === today ? 'Today' : k === tom ? 'Tomorrow' : `${WD[parseDate(k).getDay()]}, ${MS[parseDate(k).getMonth()]} ${parseDate(k).getDate()}`);
  const dots = (k: string) => itemsForDate(st.reminders, st.log, k).some((o) => !o.done && !o.deleted);
  const add = (date: string) => router.push({ pathname: '/reminder', params: { date } });
  const days = sel === today ? [today, tom] : [sel];
  return (
    <Screen title="Reminders" icon={ICON.rem} onAdd={() => add(sel < today ? today : sel)} addLabel="Add reminder">
      <Card style={{ paddingBottom: 10 }}>
        <Calendar month={month} selected={sel} onPick={setSel} onMonth={setMonth} dots={dots} onToday={() => { setSel(today); setMonth(today.slice(0, 7)); }} />
      </Card>
      {days.map((d) => (
        <View key={d} style={{ gap: 8 }}>
          <Text style={[T.h, { fontSize: 19, paddingHorizontal: 4 }]}>{label(d)}</Text>
          <Card><ReminderList date={d} onAdd={d >= today ? () => add(d) : undefined} emptyText="Nothing planned yet." /></Card>
        </View>
      ))}
    </Screen>
  );
}
