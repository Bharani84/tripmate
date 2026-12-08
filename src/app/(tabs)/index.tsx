import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Avatar, Button, Card, CardHeader, Fold, Tick, T, useStay } from '../../ui/kit';
import { ShopRow } from '../../ui/ShopRow';
import { ReminderList, useDayItems } from '../../ui/ReminderList';
import { useToast } from '../../ui/Toast';
import { Icon } from '../../ui/Icon';
import { useStore } from '../../lib/store';
import { useNow } from '../../lib/useNow';
import { dateKey, nextUp, repeatLabel, timeLabel, toMin } from '../../lib/recurrence';
import { C, F, ICON } from '../../theme';

function soon(time: string, now: Date) {
  const d = toMin(time) - (now.getHours() * 60 + now.getMinutes());
  return d <= 0 ? 'now' : d < 60 ? `in ${d} min` : `in ${Math.floor(d / 60)} h${d % 60 ? ' ' + (d % 60) + ' min' : ''}`;
}

function Inbox() {
  const st = useStore(), toast = useToast();
  const [always, setAlways] = useState<Record<string, boolean>>({});
  const items = st.reminders.filter((r) => r.status === 'pending' && r.for_user === st.me && r.created_by !== st.me);
  if (!items.length) return null;
  return (
    <Card style={{ borderColor: C.border, borderWidth: 1.5 }}>
      <CardHeader title="New for you" note={`${items.length} waiting`} />
      {items.map((r) => {
        const from = st.personName(r.created_by), on = !!always[r.id];
        const tomK = dateKey(new Date(Date.now() + 864e5));
        const when = `${r.start_date === dateKey(new Date()) ? 'Today' : r.start_date === tomK ? 'Tomorrow' : new Date(r.start_date + 'T00:00').toDateString().slice(0, 10)} ${r.at_time ? timeLabel(r.at_time) : 'All day'}${repeatLabel(r) !== 'Never' ? ' · ' + repeatLabel(r) : ''}`;
        return (
          <View key={r.id} style={{ paddingVertical: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: C.divider }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={from} color={st.personColor(r.created_by)} size={36} />
              <View style={{ flex: 1 }}><Text style={T.title}>{r.title}</Text><Text style={T.sub}>From {from} · {when}</Text></View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Decline" kind="outline" style={{ flex: 1 }} onPress={() => { st.respond(r.id, false, false); toast(`Declined. ${from} will see that.`); }} />
              <Button label="Accept" style={{ flex: 1 }} onPress={() => { st.respond(r.id, true, on); toast('Added: ' + r.title + (on ? ` · ${from} is now auto-accepted` : '')); }} />
            </View>
            <Pressable onPress={() => setAlways({ ...always, [r.id]: !on })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
              <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: on ? C.accent : C.ring, backgroundColor: on ? C.accent : C.card, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon d={ICON.check} size={12} color="#FFFFFF" width={3.6} /> : null}</View>
              <Text style={{ fontFamily: F.semibold, fontSize: 13, color: C.sub }}>Always accept from {from}</Text>
            </Pressable>
          </View>
        );
      })}
    </Card>
  );
}

function Next() {
  const st = useStore(), now = useNow(), toast = useToast();
  const n = st.me ? nextUp(st.reminders, st.log, now, st.me) : null;
  if (!n) return null;
  const r = n.occ.reminder, today = dateKey(now);
  const mark = (action: 'done' | 'skipped') => {
    const many = r.time_mode === 'between' && !n.isLast;
    st.logAction(r.id, today, many ? n.time : null, action);
    if (action === 'skipped') toast('Skipped: ' + r.title, () => st.logAction(r.id, today, many ? n.time : null, 'undone'));
  };
  return (
    <Card>
      <CardHeader title="Next" note={soon(n.time, now)} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 }}>
        <View style={{ flex: 1 }}><Text style={T.title}>{r.title}</Text><Text style={T.sub}>{st.personName(r.for_user)} · {timeLabel(n.time)}</Text></View>
        <Pressable accessibilityLabel="Skip" onPress={() => mark('skipped')} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}><Icon d={ICON.skip} size={16} color={C.sub} /></Pressable>
        <Pressable accessibilityLabel="Done" onPress={() => mark('done')} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}><Icon d={ICON.check} size={16} color="#FFFFFF" width={3} /></Pressable>
      </View>
    </Card>
  );
}

export default function Home() {
  const st = useStore(), router = useRouter(), now = useNow();
  const today = dateKey(now), tom = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const items = useDayItems(today).filter((o) => !o.deleted);
  const add = (date: string) => router.push({ pathname: '/reminder', params: { date } });
  const stay = useStay();
  const buy = st.shopping.filter((b) => !b.deleted_at && !b.bought);
  const shown = st.shopping.filter((b) => !b.deleted_at && (!b.bought || stay.has(b.id)));
  const bought = st.shopping.filter((b) => !b.deleted_at && b.bought && !stay.has(b.id));
  return (
    <Screen title="Tripmate" icon={ICON.home}>
      {st.demo ? <Text style={[T.sub, { textAlign: 'center' }]}>Demo mode · sample family data</Text> : null}
      <Inbox />
      <Next />
      <Card>
        <CardHeader title="Today" note={`${items.filter((o) => o.done).length} of ${items.length} done`} onAdd={() => add(today)} addLabel="Add reminder for today" />
        <ReminderList date={today} emptyText="Nothing for today yet. Tap + to add one." />
      </Card>
      <Card>
        <CardHeader title="Tomorrow" note="See all" onNote={() => router.push('/reminders')} onAdd={() => add(tom)} addLabel="Add reminder for tomorrow" />
        <ReminderList date={tom} emptyText="Nothing planned yet." />
      </Card>
      <Card>
        <CardHeader title="Shopping" note={`${buy.length} left`} onNote={() => router.push('/shopping')} onAdd={() => router.push({ pathname: '/add-item', params: {} })} addLabel="Add shopping item" />
        {shown.slice(0, 6).map((b) => <ShopRow key={b.id} b={b} showShop onTick={() => stay.add(b.id)} />)}
        {shown.length > 6 ? <Text onPress={() => router.push('/shopping')} style={[T.note, { paddingVertical: 12 }]}>See all {shown.length} items</Text> : null}
        {!shown.length ? <Text style={[T.sub, { paddingVertical: 14, fontSize: 14 }]}>Nothing to buy. Tap + to add.</Text> : null}
        <Fold label="Completed" count={bought.length}>{bought.map((b) => <ShopRow key={b.id} b={b} showShop />)}</Fold>
      </Card>
    </Screen>
  );
}
