// New / edit reminder, laid out like the iPhone alarm screen.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, ReminderInput } from '../lib/store';
import { dateKey, fromMin, parseDate, repeatLabel, RepeatKind, toMin } from '../lib/recurrence';
import { Calendar } from '../ui/Calendar';
import { SingleWheel, TimeWheels } from '../ui/Wheel';
import { Avatar, Button, Chip, Switch } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Toast';
import { C, F, ICON } from '../theme';

type AP = 'AM' | 'PM';
const ALERTS: [number, string][] = [[0, 'At time'], [5, '5 min before'], [15, '15 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']];
const EVERY: [number, string][] = [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 h'], [120, '2 h'], [180, '3 h']];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const split = (t: string | null, fallback: [number, number, AP]): [number, number, AP] => {
  if (!t) return fallback; const n = toMin(t), h = Math.floor(n / 60);
  return [h % 12 || 12, n % 60, h >= 12 ? 'PM' : 'AM'];
};
const join = (h: number, m: number, ap: AP) => `${String((h % 12) + (ap === 'PM' ? 12 : 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
/** One hour after the given time, as To-wheel values. */
const plusHour = (h: number, m: number, ap: AP) => { const [h2, m2, ap2] = split(fromMin((toMin(join(h, m, ap)) + 60) % 1440), [10, 0, 'AM']); return { h2, m2, ap2 }; };
const label = (h: number, m: number, ap: AP) => `${h}:${String(m).padStart(2, '0')} ${ap}`;

type RepOpt = 'never' | 'daily' | 'weekdays' | 'weekend' | 'custom' | 'monthly' | 'yearly';
const REP_OPTS: [RepOpt, string][] = [['never', 'Never'], ['daily', 'Every day'], ['weekdays', 'Mon to Fri'], ['weekend', 'Weekends'], ['custom', 'Pick days'], ['monthly', 'Every month'], ['yearly', 'Every year']];

export default function ReminderForm() {
  const st = useStore(), router = useRouter(), toast = useToast(), insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; ids?: string; date?: string }>();
  const today = dateKey(new Date());
  const editing = params.id ? st.reminders.find((r) => r.id === params.id) : undefined;
  // The same reminder sent to several people is one copy per person: edit them together.
  const same = (a: typeof editing, b: typeof editing) => !!a && !!b && a.created_by === b.created_by && a.title === b.title && a.start_date === b.start_date && a.all_day === b.all_day
    && a.at_time === b.at_time && a.end_time === b.end_time && a.every_min === b.every_min && a.repeat === b.repeat && a.repeat_days.join() === b.repeat_days.join();
  // The row that was tapped says exactly which copies it holds; otherwise match them, one per person.
  const [group] = useState(() => {
    if (!editing) return [];
    const ids = params.ids ? params.ids.split(',') : null;
    const list = st.reminders.filter((r) => !r.deleted_at && (ids ? ids.includes(r.id) : same(r, editing)));
    if (!list.some((r) => r.id === editing.id)) list.unshift(editing);
    const seen = new Set<string>();
    return list.filter((r) => (r.id === editing.id || r.for_user !== editing.for_user) && !seen.has(r.for_user) && !!seen.add(r.for_user));
  });
  // Someone else set this up: I can change my own copy, and see who else has it.
  const mine = !editing || editing.created_by === st.me;
  const start = editing?.start_date ?? (params.date && params.date >= today ? params.date : today);
  const [t1] = useState(() => split(editing?.at_time ?? null, [9, 0, 'AM']));
  const [t2] = useState(() => split(editing?.end_time ?? null, [10, 0, 'AM']));
  const [f, setF] = useState(() => ({
    title: editing?.title ?? '', who: editing ? group.map((r) => r.for_user) : [st.me!], date: start, month: start.slice(0, 7),
    allDay: editing?.all_day ?? false, mode: editing?.time_mode ?? 'once', every: editing?.every_min ?? 60,
    h: t1[0], m: t1[1], ap: t1[2], h2: t2[0], m2: t2[1], ap2: t2[2],
    days: editing?.repeat === 'weekdays' ? editing.repeat_days : [] as number[],
    rep: (editing?.repeat === 'monthly' || editing?.repeat === 'yearly' ? editing.repeat : '') as '' | 'monthly' | 'yearly',
    alerts: editing?.alerts_min ?? [5, 60], location: editing?.location ?? '', notes: editing?.notes ?? '',
    open: null as null | 'date' | 'time' | 'time2' | 'alert' | 'more' | 'repeat',
    custom: false,
  }));
  const u = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const tog = (k: NonNullable<typeof f.open>) => u({ open: f.open === k ? null : k });

  const repeat: RepeatKind = f.rep || (f.days.length ? 'weekdays' : 'never');
  const ds = [...f.days].sort().join();
  const repOpt: RepOpt = f.rep === 'monthly' ? 'monthly' : f.rep === 'yearly' ? 'yearly' : f.custom ? 'custom'
    : ds === '0,1,2,3,4,5,6' ? 'daily' : ds === '1,2,3,4,5' ? 'weekdays' : ds === '0,6' ? 'weekend' : f.days.length ? 'custom' : 'never';
  const pickRep = (k: RepOpt) => u(
    k === 'monthly' || k === 'yearly' ? { rep: k, days: [], custom: false }
    : k === 'custom' ? { rep: '', custom: true, days: repOpt === 'custom' ? f.days : [parseDate(f.date).getDay()] }
    : { rep: '', custom: false, days: k === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : k === 'weekdays' ? [1, 2, 3, 4, 5] : k === 'weekend' ? [0, 6] : [] });
  const repText = repOpt === 'custom' && !f.days.length ? 'Pick days' : repeatLabel({ repeat, repeat_days: f.days });
  // An end time earlier than the start means the window runs past midnight (night shift).
  const raw = toMin(join(f.h2, f.m2, f.ap2)) - toMin(join(f.h, f.m, f.ap)), overnight = raw < 0, win = overnight ? raw + 1440 : raw;
  // Moving From carries To along while To is still one hour after it (or would equal From).
  const moveFrom = (h: number, m: number, ap: AP) => {
    const p = plusHour(f.h, f.m, f.ap), follow = (p.h2 === f.h2 && p.m2 === f.m2 && p.ap2 === f.ap2) || (h === f.h2 && m === f.m2 && ap === f.ap2);
    u({ h, m, ap, ...(follow ? plusHour(h, m, ap) : {}) });
  };
  const bad = f.mode === 'between' && !f.allDay && win === 0;
  const everyText = EVERY.find(([n]) => n === f.every)?.[1] ?? `${f.every} min`;
  const canSave = !!f.title.trim() && !bad;
  const d = parseDate(f.date);
  const dateText = (f.date === today ? 'Today, ' : '') + `${WD[d.getDay()]} ${MS[d.getMonth()]} ${d.getDate()}`;
  const others = useMemo(() => st.people, [st.people]);

  const save = async () => {
    if (!canSave) return;
    const input: ReminderInput = {
      title: f.title.trim(), start_date: f.date, all_day: f.allDay, time_mode: f.allDay ? 'once' : f.mode,
      at_time: f.allDay ? null : join(f.h, f.m, f.ap), end_time: !f.allDay && f.mode === 'between' ? join(f.h2, f.m2, f.ap2) : null,
      every_min: !f.allDay && f.mode === 'between' ? f.every : null, repeat, repeat_days: repeat === 'weekdays' ? f.days : [],
      alerts_min: f.alerts, location: f.location.trim() || null, notes: f.notes.trim() || null,
    };
    // Editing: update this one, and make a copy for anyone newly added.
    const had = group.map((r) => r.for_user);
    const extra = editing && mine ? f.who.filter((w) => !had.includes(w)) : [];
    let e: string | null = null;
    if (editing) {
      for (const r of group) {
        if (!mine && r.for_user !== st.me) continue;
        if (f.who.includes(r.for_user)) e = e ?? (await st.updateReminder(r.id, input));
        else st.deleteReminder(r.id, true); // taken off this reminder
      }
      if (!e && extra.length) e = await st.createReminder(input, extra);
    } else e = await st.createReminder(input, f.who);
    if (e) { toast('Could not save: ' + e); return; }
    toast(editing ? (extra.length ? `Updated, and sent to ${extra.length} more` : 'Reminder updated: ' + input.title) : f.who.length > 1 ? `${f.who.length} reminders set: ${input.title}` : 'Reminder set: ' + input.title);
    router.back();
  };
  const del = () => { if (!editing) return; const g = mine ? group : group.filter((r) => r.for_user === st.me); g.forEach((r) => st.deleteReminder(r.id, true)); toast('Deleted: ' + editing.title, () => g.forEach((r) => st.deleteReminder(r.id, false))); router.back(); };

  const row = (name: string, value: string, onPress: () => void, open: boolean, first = false) => (
    <Pressable onPress={onPress} accessibilityState={{ expanded: open }} style={[s.row, !first && s.rowTop]}>
      <Text style={[s.rowLabel, { flex: 1 }]}>{name}</Text>
      <View style={[s.valuePill, { backgroundColor: open ? C.soft : '#F4F1EC' }]}><Text style={s.valueText}>{value}</Text></View>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F1EC' }}>
      <View style={[s.head, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Cancel" style={s.round}><Text style={{ fontSize: 18, fontFamily: F.bold, color: C.text }}>✕</Text></Pressable>
        <Text style={{ fontFamily: F.bold, fontSize: 20, color: C.text }}>{editing ? 'Edit reminder' : 'New reminder'}</Text>
        <Pressable onPress={save} disabled={!canSave} accessibilityLabel="Save" style={[s.round, { backgroundColor: canSave ? C.accent : '#9FC9CC' }]}><Icon d={ICON.check} color="#FFFFFF" width={3} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <View style={s.card}>
          {row('Date', dateText, () => tog('date'), f.open === 'date', true)}
          {f.open === 'date' ? <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}><Calendar month={f.month} selected={f.date} noPast onPick={(k) => u({ date: k, open: null })} onMonth={(mo) => u({ month: mo })} /></View> : null}
        </View>

        <View style={s.card}>
          <View style={s.row}><Text style={s.rowLabel}>Title</Text><TextInput value={f.title} onChangeText={(v) => u({ title: v })} placeholder="What to remind?" placeholderTextColor={C.muted} style={s.input} autoFocus={!editing} /></View>
          {others.length > 1 ? <View style={[s.rowTop, { padding: 16, paddingTop: 10, gap: 8 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={s.rowLabel}>For</Text><Text style={{ fontFamily: F.bold, color: C.accent }}>{f.who.length > 1 ? `${f.who.length} people` : st.personName(f.who[0])}</Text></View>
            {(
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {others.map((p) => { const on = f.who.includes(p.id); return (
                  <Pressable key={p.id} disabled={!mine} onPress={() => { u({ who: on ? (f.who.length > 1 ? f.who.filter((w) => w !== p.id) : f.who) : f.who.concat(p.id) }); }} accessibilityState={{ selected: on }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 4, paddingRight: 12, borderRadius: 999, borderWidth: 2, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.soft : C.card }}>
                    {on ? <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}><Icon d={ICON.check} size={14} color="#FFFFFF" width={3} /></View> : <Avatar name={p.name} color={p.color} size={28} />}
                    <Text style={{ fontFamily: F.bold, color: C.text }}>{p.name}</Text>
                  </Pressable>); })}
              </View>
            )}
          </View> : null}
        </View>

        <View style={s.card}>
          <View style={s.row}><Text style={[s.rowLabel, { flex: 1 }]}>All-day</Text><Switch on={f.allDay} label="All-day" onPress={() => u({ allDay: !f.allDay, open: null })} /></View>
          {f.allDay ? null : (
            <>
              <View style={[s.row, s.rowTop]}>
                <Text style={[s.rowLabel, { flex: 1 }]}>Time</Text>
                <View style={{ flexDirection: 'row', backgroundColor: C.pill, borderRadius: 10, padding: 3 }}>
                  {([['once', 'At a time'], ['between', 'Between']] as const).map(([k, l]) => (
                    <Pressable key={k} onPress={() => u(k === 'between' && f.mode !== 'between' ? { mode: k, open: null, ...plusHour(f.h, f.m, f.ap) } : { mode: k, open: null })} accessibilityState={{ selected: f.mode === k }} style={{ height: 32, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center', backgroundColor: f.mode === k ? C.card : 'transparent' }}>
                      <Text style={{ fontFamily: F.bold, fontSize: 14, color: f.mode === k ? C.accent : C.sub }}>{l}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              {f.mode === 'between' ? (
                <View style={[s.rowTop, { padding: 16, paddingTop: 10, gap: 8 }]}>
                  <Text style={[s.rowLabel, { fontSize: 14, color: C.sub }]}>Every</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{EVERY.map(([n, l]) => <Chip key={n} label={l} on={f.every === n} onPress={() => u({ every: n })} style={{ height: 36 }} />)}</View>
                </View>
              ) : null}
              {row(f.mode === 'between' ? 'From' : 'At', label(f.h, f.m, f.ap), () => tog('time'), f.open === 'time')}
              {f.open === 'time' ? <TimeWheels h={f.h} m={f.m} ap={f.ap} onChange={moveFrom} /> : null}
              {f.mode === 'between' ? (
                <>
                  {row('To', label(f.h2, f.m2, f.ap2), () => tog('time2'), f.open === 'time2')}
                  {f.open === 'time2' ? <TimeWheels h={f.h2} m={f.m2} ap={f.ap2} onChange={(h2, m2, ap2) => u({ h2, m2, ap2 })} /> : null}
                  <Text style={{ paddingHorizontal: 16, paddingBottom: 12, fontFamily: F.bold, fontSize: 13, color: bad ? C.sunday : C.accent }}>
                    {bad ? 'Start and end can’t be the same time' : `Every ${everyText} · ${Math.floor(win / f.every) + 1} reminders, ${label(f.h, f.m, f.ap)} to ${label(f.h2, f.m2, f.ap2)}${overnight ? ' next day' : ''}`}
                  </Text>
                </>
              ) : null}
            </>
          )}
        </View>

        <View style={s.card}>
          {row('Repeat', repText, () => tog('repeat'), f.open === 'repeat', true)}
          {f.open === 'repeat' ? <SingleWheel label="Repeat" values={REP_OPTS.map(([k]) => k)} value={repOpt} format={(k) => REP_OPTS.find(([x]) => x === k)![1]} onChange={pickRep} /> : null}
          {repOpt === 'custom' ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.divider }}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((l, i) => { const on = f.days.includes(i); return (
                <Pressable key={i} accessibilityLabel={'Every ' + WD[i]} accessibilityState={{ selected: on }} onPress={() => u({ days: on ? f.days.filter((x) => x !== i) : f.days.concat(i) })}
                  style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: on ? C.accent : C.pill, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: F.bold, color: on ? '#FFFFFF' : C.text }}>{l}</Text>
                </Pressable>); })}
            </View>
          ) : null}
        </View>

        <View style={s.card}>
          {row('Alert', f.alerts.length ? ALERTS.filter(([n]) => f.alerts.includes(n)).map(([, l]) => l).join(', ') : 'None', () => tog('alert'), f.open === 'alert', true)}
          {f.open === 'alert' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 16, paddingTop: 4 }}>{ALERTS.map(([n, l]) => <Chip key={n} label={l} on={f.alerts.includes(n)} onPress={() => u({ alerts: f.alerts.includes(n) ? f.alerts.filter((x) => x !== n) : f.alerts.concat(n) })} style={{ height: 36 }} />)}</View> : null}
          <View style={[s.row, s.rowTop]}><Text style={s.rowLabel}>Location</Text><TextInput value={f.location} onChangeText={(v) => u({ location: v })} placeholder="Optional" placeholderTextColor={C.muted} style={s.input} /></View>
          <View style={[s.rowTop, { padding: 16, gap: 6 }]}><Text style={s.rowLabel}>Notes</Text><TextInput value={f.notes} onChangeText={(v) => u({ notes: v })} placeholder="Add a note" placeholderTextColor={C.muted} multiline style={[s.input, { textAlign: 'left', minHeight: 60 }]} /></View>
        </View>

        {editing ? <Button label="Delete reminder" kind="danger" onPress={del} /> : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#E9E4DC', alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 16 },
  rowTop: { borderTopWidth: 1, borderTopColor: '#F1EAE0' },
  rowLabel: { fontFamily: F.semibold, fontSize: 16, color: C.text },
  input: { flex: 1, minWidth: 0, outlineWidth: 0, textAlign: 'right', fontFamily: F.semibold, fontSize: 16, color: C.text, paddingVertical: 8 },
  valuePill: { height: 36, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center' },
  valueText: { fontFamily: F.bold, fontSize: 15, color: C.accent },
});
