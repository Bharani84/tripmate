import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { ViewMenu } from '../../ui/ViewMenu';
import { Calendar } from '../../ui/Calendar';
import { Timeline, groupOcc } from '../../ui/Timeline';
import { forMe } from '../../ui/ReminderList';
import { useStore } from '../../lib/store';
import { useNow } from '../../lib/useNow';
import { dateKey, itemsForDate, parseDate } from '../../lib/recurrence';
import { C, F, ICON, SHEET } from '../../theme';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function Reminders() {
  const st = useStore(), router = useRouter();
  const now = useNow(), today = dateKey(now), tom = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  // Month or list: the choice is remembered on this phone.
  const [view, setViewRaw] = useState<'cal' | 'list'>(() => { try { return localStorage.getItem('tm-rem-view') === 'list' ? 'list' : 'cal'; } catch { return 'cal'; } });
  const setView = (v: 'cal' | 'list') => { setViewRaw(v); try { localStorage.setItem('tm-rem-view', v); } catch {} };
  const [sel, setSel] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [more, setMore] = useState(10);
  // Opened from Home's "Coming up": jump to that day.
  const { date: want } = useLocalSearchParams<{ date?: string }>();
  useEffect(() => { if (want) { setView('cal'); setSel(want); setMonth(want.slice(0, 7)); } }, [want]);
  const label = (k: string) => (k === today ? 'Today' : k === tom ? 'Tomorrow' : `${WD[parseDate(k).getDay()]}, ${MS[parseDate(k).getMonth()]} ${parseDate(k).getDate()}`);
  const shows = (r: { status: string; created_by: string; for_user: string }) => r.status === 'accepted' || (r.status === 'pending' && r.for_user !== st.me);
  const left = (k: string) => groupOcc(forMe(itemsForDate(st.reminders, st.log, k, shows), st.me).filter((o) => !o.done && !o.deleted)).length;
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
  const menu = <ViewMenu value={view} onChange={setView} color={K.fg} options={[['cal', 'Month', ICON.month], ['list', 'List', ICON.list]]} />;
  // List: the next days that have something on them (up to a year ahead), a few at a time.
  const upcoming: string[] = [];
  if (view === 'list') for (let i = 0; i < 366 && upcoming.length <= more; i++) { const k = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)); if (left(k) > 0) upcoming.push(k); }
  const shown = upcoming.slice(0, more), hasMore = upcoming.length > more;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthName = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
  return (
    <Screen title="Reminders" subtitle={view === 'cal' ? 'Tap a day, swipe up or down for other months' : 'Coming up, soonest first'}>
      {view === 'cal' ? (
        <>
          <Sheet tone={K} style={{ paddingTop: 6 }}>
            <Calendar plain accent={K.fg} month={month} selected={sel} onPick={setSel} onMonth={setMonth} arrows={false} right={menu} onTitle={() => { setSel(today); setMonth(today.slice(0, 7)); }} />
          </Sheet>
          {day(sel, true)}
        </>
      ) : (
        <>
          {shown.map((d, i) => (
            <View key={d} style={{ gap: 10 }}>
              {/* Month name above the first day of each month, with the view button on the first. */}
              {i === 0 || d.slice(0, 7) !== shown[i - 1].slice(0, 7) ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, paddingTop: i ? 8 : 0 }}>
                  <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 17, color: C.text }}>{monthName(d)}</Text>
                  {i === 0 ? menu : null}
                </View>
              ) : null}
              {day(d, false)}
            </View>
          ))}
          {!shown.length ? <View style={{ alignItems: 'flex-end', paddingHorizontal: 22 }}>{menu}</View> : null}
          {hasMore ? (
            <Pressable onPress={() => setMore(more + 10)} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, backgroundColor: '#F1F3F4' }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 14, color: C.text }}>Show more</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </Screen>
  );
}
