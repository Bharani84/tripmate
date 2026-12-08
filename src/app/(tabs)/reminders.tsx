import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Sheet, SheetHead, Segment } from '../../ui/Sheet';
import { Calendar } from '../../ui/Calendar';
import { Timeline, groupOcc } from '../../ui/Timeline';
import { useStore } from '../../lib/store';
import { dateKey, itemsForDate, parseDate } from '../../lib/recurrence';
import { C, F, ICON, SHEET } from '../../theme';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Reminders() {
  const st = useStore(), router = useRouter();
  const now = new Date(), today = dateKey(now), tom = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const [view, setView] = useState<'cal' | 'list'>('cal');
  const [sel, setSel] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [span, setSpan] = useState(30);
  // Opened from Home's "Coming up": jump to that day.
  const { date: want } = useLocalSearchParams<{ date?: string }>();
  useEffect(() => { if (want) { setView('cal'); setSel(want); setMonth(want.slice(0, 7)); } }, [want]);
  const label = (k: string) => (k === today ? 'Today' : k === tom ? 'Tomorrow' : `${WD[parseDate(k).getDay()]}, ${MS[parseDate(k).getMonth()]} ${parseDate(k).getDate()}`);
  const shows = (r: { status: string; created_by: string; for_user: string }) => r.status === 'accepted' || (r.status === 'pending' && r.for_user !== st.me);
  const left = (k: string) => groupOcc(itemsForDate(st.reminders, st.log, k, shows).filter((o) => !o.done && !o.deleted)).length;
  const add = (date: string) => router.push({ pathname: '/reminder', params: { date } });
  const R = SHEET.rem, K = SHEET.cal;
  const day = (d: string, showFolds: boolean) => {
    const n = left(d);
    return (
      <Sheet key={d} tone={R}>
        <SheetHead tone={R} title={label(d)} note={n ? `${n} left` : undefined} onAdd={d >= today ? () => add(d) : undefined} addLabel={`Add reminder for ${label(d)}`} />
        <Timeline date={d} bg={R.bg} showFolds={showFolds} emptyText={d >= today ? 'Nothing planned. Tap + to add.' : 'Nothing on this day.'} />
      </Sheet>
    );
  };
  const upcoming = Array.from({ length: span }, (_, i) => dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i))).filter((k) => left(k) > 0);
  return (
    <Screen title="Reminders" subtitle={view === 'cal' ? 'Tap a day to see or add' : 'Every day that has something planned'}>
      <Segment value={view} onChange={setView} options={[['cal', 'Calendar'], ['list', 'All upcoming']]} />
      {view === 'cal' ? (
        <>
          <Sheet tone={K} style={{ paddingTop: 6 }}>
            <Calendar plain accent={K.fg} month={month} selected={sel} onPick={setSel} onMonth={setMonth} onToday={() => { setSel(today); setMonth(today.slice(0, 7)); }} />
          </Sheet>
          {day(sel, true)}
        </>
      ) : (
        <>
          {upcoming.length === 0 ? <Text style={{ fontFamily: F.medium, fontSize: 15, color: C.sub, paddingHorizontal: 22 }}>Nothing coming up in the next {span} days.</Text> : null}
          {upcoming.map((d) => day(d, false))}
          <Pressable onPress={() => setSpan(span + 30)} style={{ alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, backgroundColor: '#F1F3F4' }}>
            <Text style={{ fontFamily: F.semibold, fontSize: 14, color: C.text }}>Show the next 30 days</Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}
