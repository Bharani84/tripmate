import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Avatar, Button, SwipeRow, T, useStay } from '../../ui/kit';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { Timeline, groupOcc } from '../../ui/Timeline';
import { forMe, useDayItems } from '../../ui/ReminderList';
import { ShopRow } from '../../ui/ShopRow';
import { useToast } from '../../ui/Toast';
import { Icon } from '../../ui/Icon';
import { useStore } from '../../lib/store';
import { useNow } from '../../lib/useNow';
import { dateKey, inviteExpired, itemsForDate, repeatLabel, timeLabel } from '../../lib/recurrence';
import { C, F, ICON, SHEET } from '../../theme';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Inbox() {
  const st = useStore(), toast = useToast(), now = useNow();
  const [always, setAlways] = useState<Record<string, boolean>>({});
  const invites = st.reminders.filter((r) => r.status === 'pending' && r.for_user === st.me && r.created_by !== st.me && !r.deleted_at);
  // An invite whose time has passed can't be accepted any more: it shows as expired, to swipe away.
  const items = invites.filter((r) => !inviteExpired(r, now)), expired = invites.filter((r) => inviteExpired(r, now));
  const tomK = dateKey(new Date(now.getTime() + 864e5));
  const whenOf = (r: (typeof invites)[number]) => `${r.start_date === dateKey(now) ? 'Today' : r.start_date === tomK ? 'Tomorrow' : new Date(r.start_date + 'T00:00').toDateString().slice(0, 10)} ${r.at_time ? timeLabel(r.at_time) : 'All day'}${repeatLabel(r) !== 'Never' ? ' · ' + repeatLabel(r) : ''}`;
  const dismiss = (r: (typeof invites)[number]) => { st.deleteReminder(r.id, true); toast('Dismissed: ' + r.title, () => st.deleteReminder(r.id, false)); };
  const answer = async (r: (typeof invites)[number], accept: boolean, from: string, on: boolean) => {
    const gone = await st.respond(r.id, accept, on);
    if (gone) { toast(`${from} took this reminder back.`); return; }
    toast(accept ? 'Added: ' + r.title + (on ? ` · ${from} is now auto-accepted` : '') : `Declined. ${from} will see that.`);
  };
  // Reminders I sent that someone said no to. "OK" clears the notice (removes that person's copy).
  const noes = st.reminders.filter((r) => r.status === 'declined' && r.created_by === st.me && r.for_user !== st.me && !r.deleted_at);
  if (!items.length && !noes.length && !expired.length) return null;
  return (
    <Sheet tone={SHEET.inbox}>
      <SheetHead tone={SHEET.inbox} icon={ICON.inbox} title={items.length || expired.length ? 'New for you' : 'Replies'} note={items.length ? `${items.length} waiting` : undefined} />
      {noes.map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
          <Avatar name={st.personName(r.for_user)} color={st.personColor(r.for_user)} size={36} />
          <View style={{ flex: 1 }}><Text style={T.title}>{r.title}</Text><Text style={T.sub}>{st.personName(r.for_user)} said no</Text></View>
          <Button label="OK" kind="outline" onPress={() => st.deleteReminder(r.id, true)} />
        </View>
      ))}
      {items.map((r) => {
        const from = st.personName(r.created_by), on = !!always[r.id];
        const when = whenOf(r);
        return (
          <View key={r.id} style={{ paddingVertical: 12, gap: 10, }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={from} color={st.personColor(r.created_by)} size={36} />
              <View style={{ flex: 1 }}><Text style={T.title}>{r.title}</Text><Text style={T.sub}>From {from} · {when}</Text></View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Decline" kind="outline" style={{ flex: 1 }} onPress={() => answer(r, false, from, false)} />
              <Button label="Accept" style={{ flex: 1 }} onPress={() => answer(r, true, from, on)} />
            </View>
            <Pressable onPress={() => setAlways({ ...always, [r.id]: !on })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
              <View style={{ width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: on ? C.accent : C.ring, backgroundColor: on ? C.accent : C.card, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon d={ICON.check} size={12} color="#FFFFFF" width={3.6} /> : null}</View>
              <Text style={{ fontFamily: F.semibold, fontSize: 13, color: C.sub }}>Always accept from {from}</Text>
            </Pressable>
          </View>
        );
      })}
      {expired.map((r) => (
        <SwipeRow key={r.id} bg={SHEET.inbox.bg} onClear={() => dismiss(r)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
            <Avatar name={st.personName(r.created_by)} color={C.muted} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={[T.title, { color: C.muted }]} numberOfLines={1}>{r.title}</Text>
              <Text style={T.sub} numberOfLines={1}>Expired · was {whenOf(r)}</Text>
            </View>
            <Button label="Dismiss" kind="outline" onPress={() => dismiss(r)} />
          </View>
        </SwipeRow>
      ))}
    </Sheet>
  );
}

export default function Home() {
  const st = useStore(), router = useRouter(), now = useNow(), stay = useStay();
  const today = dateKey(now);
  const left = groupOcc(useDayItems(today).filter((o) => !o.done && !o.deleted)).length;
  // Nothing left today: bring forward the next day that has something on it.
  const ahead = (() => {
    if (left) return null;
    const shows = (r: { status: string; for_user: string }) => r.status === 'accepted' || (r.status === 'pending' && r.for_user !== st.me);
    for (let i = 1; i <= 60; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), k = dateKey(d);
      if (forMe(itemsForDate(st.reminders, st.log, k, shows), st.me).some((o) => !o.done && !o.deleted))
        return { k, label: i === 1 ? 'Tomorrow' : `${WD[d.getDay()]}, ${MN[d.getMonth()]} ${d.getDate()}` };
    }
    return null;
  })();
  const buy = st.shopping.filter((b) => !b.deleted_at && !b.bought);
  const shown = st.shopping.filter((b) => !b.deleted_at && (!b.bought || stay.has(b.id)));
  const R = SHEET.rem, B = SHEET.buy;
  return (
    <Screen title="My Day" subtitle={`${WD[now.getDay()]}, ${MN[now.getMonth()]} ${now.getDate()}`}>
      {st.demo ? <Text style={{ fontFamily: F.medium, fontSize: 12, color: C.muted, paddingHorizontal: 22, marginTop: -6 }}>Demo mode, sample family</Text> : null}
      <Inbox />
      <Sheet tone={R}>
        <SheetHead tone={R} icon={ICON.rem} title="Reminders" note={left ? `${left} left` : undefined} onAdd={() => router.push({ pathname: '/reminder', params: { date: today } })} addLabel="Add reminder" onPress={() => router.push('/reminders')} />
        <Timeline date={today} bg={R.bg} look="list" emptyText={ahead ? 'Nothing left for today.' : 'Nothing left for today. Tap + to add.'} />
        {ahead ? (
          <>
            <Pressable onPress={() => router.push({ pathname: '/reminders', params: { date: ahead.k } })} accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, paddingBottom: 2 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: R.fg }}>Coming up {ahead.label === 'Tomorrow' ? 'tomorrow' : 'on ' + ahead.label}</Text>
            </Pressable>
            <Timeline date={ahead.k} bg={R.bg} look="list" />
          </>
        ) : null}
      </Sheet>
      <Sheet tone={B}>
        <SheetHead tone={B} icon={ICON.buy} title="Shopping" note={buy.length ? `${buy.length} left` : undefined} onAdd={() => router.push({ pathname: '/add-item', params: {} })} addLabel="Add shopping item" onPress={() => router.push('/shopping')} />
        {shown.slice(0, 8).map((b) => <ShopRow key={b.id} b={b} showShop bg={B.bg} onTick={() => stay.add(b.id)} />)}
        {shown.length > 8 ? <Text onPress={() => router.push('/shopping')} style={{ fontFamily: F.semibold, fontSize: 14, color: B.fg, paddingVertical: 8 }}>See all {shown.length}</Text> : null}
        {!shown.length ? <Text style={{ fontFamily: F.medium, fontSize: 15, color: C.sub, paddingVertical: 8 }}>Nothing to buy. Tap + to add.</Text> : null}
      </Sheet>
    </Screen>
  );
}
