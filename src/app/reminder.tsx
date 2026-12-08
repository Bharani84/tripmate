// New / edit reminder, laid out like the iPhone Reminders / Calendar add screen.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, ReminderInput } from '../lib/store';
import { dateKey, fromMin, isOvernight, parseDate, repeatLabel, RepeatKind, shortDate, toMin } from '../lib/recurrence';
import { Calendar } from '../ui/Calendar';
import { SingleWheel, TimeWheels } from '../ui/Wheel';
import { Avatar, Button, Chip, Switch } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Toast';
import { C, F, ICON } from '../theme';

type AP = 'AM' | 'PM';
const ALERTS: [number, string][] = [[0, 'At time'], [5, '5 min before'], [15, '15 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']];
const EVERY: [number, string][] = [[0, 'None'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours'], [360, '6 hours'], [480, '8 hours'], [720, '12 hours'], [1440, '1 day'], [2880, '2 days'], [4320, '3 days'], [10080, '1 week'], [20160, '2 weeks']];
const MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const split = (t: string | null, fallback: [number, number, AP]): [number, number, AP] => {
  if (!t) return fallback; const n = toMin(t), h = Math.floor(n / 60);
  return [h % 12 || 12, n % 60, h >= 12 ? 'PM' : 'AM'];
};
const join = (h: number, m: number, ap: AP) => `${String((h % 12) + (ap === 'PM' ? 12 : 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
/** One hour after the given time, as To-wheel values. */
const plusHour = (h: number, m: number, ap: AP) => { const [h2, m2, ap2] = split(fromMin((toMin(join(h, m, ap)) + 60) % 1440), [10, 0, 'AM']); return { h2, m2, ap2 }; };
const addDays = (k: string, n: number) => { const d = parseDate(k); return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
const label = (h: number, m: number, ap: AP) => `${h}:${String(m).padStart(2, '0')} ${ap}`;

type RepOpt = 'never' | 'daily' | 'weekdays' | 'weekend' | 'custom' | 'monthly' | 'yearly';
const REP_OPTS: [RepOpt, string][] = [['never', 'Never'], ['daily', 'Every day'], ['weekdays', 'Mon to Fri'], ['weekend', 'Weekends'], ['custom', 'Pick days'], ['monthly', 'Every month'], ['yearly', 'Every year']];

export default function ReminderForm() {
  const st = useStore(), router = useRouter(), toast = useToast(), insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; ids?: string; date?: string; on?: string }>();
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
  // A repeating reminder shows the day it was opened from (not the day it was first set up).
  const repeats = !!editing && editing.repeat !== 'never';
  const shownDay = repeats ? (params.on && params.on >= editing!.start_date ? params.on : editing!.start_date < today ? today : editing!.start_date) : undefined;
  const start = shownDay ?? editing?.start_date ?? (params.date && params.date >= today ? params.date : today);
  // A new reminder for today starts at the next round hour; other days at 9 AM.
  const [t1] = useState(() => {
    if (editing?.at_time) return split(editing.at_time, [9, 0, 'AM']);
    const now = new Date();
    return start === today && now.getHours() < 23 ? split(fromMin((now.getHours() + 1) * 60), [9, 0, 'AM']) : split(null, [9, 0, 'AM']);
  });
  const [t2] = useState(() => (editing?.end_time ? split(editing.end_time, [10, 0, 'AM']) : (() => { const p = plusHour(t1[0], t1[1], t1[2]); return [p.h2, p.m2, p.ap2] as [number, number, AP]; })()));
  const [f, setF] = useState(() => ({
    title: editing?.title ?? '', who: editing ? group.map((r) => r.for_user) : [st.me!], date: start, month: start.slice(0, 7),
    allDay: editing?.all_day ?? false, mode: editing?.time_mode ?? 'once', every: editing?.every_min ?? 0,
    h: t1[0], m: t1[1], ap: t1[2], h2: t2[0], m2: t2[1], ap2: t2[2],
    days: editing?.repeat === 'weekdays' ? editing.repeat_days : [] as number[],
    rep: (editing?.repeat === 'monthly' || editing?.repeat === 'yearly' ? editing.repeat : '') as '' | 'monthly' | 'yearly',
    alerts: editing?.alerts_min ?? [5, 60], location: editing?.location ?? '', notes: editing?.notes ?? '',
    open: null as null | 'date' | 'time' | 'time2' | 'alert' | 'more' | 'repeat' | 'every' | 'enddate',
    custom: false,
    // "Until" can end on a later day. Old overnight windows end the next day.
    endDate: editing?.end_date ? addDays(start, Math.round((+parseDate(editing.end_date) - +parseDate(editing.start_date)) / 864e5)) : editing && isOvernight(editing) ? addDays(start, 1) : start,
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
  // "Until" has its own date and time, so a window can run for hours or for weeks.
  // Repeating with an end earlier than the start on the same day: runs past midnight (night shift).
  const oneOff = repeat === 'never';
  const endDate = f.endDate < f.date ? f.date : f.endDate;
  const days = Math.round((+parseDate(endDate) - +parseDate(f.date)) / 864e5);
  const raw = toMin(join(f.h2, f.m2, f.ap2)) - toMin(join(f.h, f.m, f.ap)) + days * 1440;
  const overnight = days === 0 && raw < 0, win = overnight ? raw + 1440 : raw;
  const endText = days > 0 ? `${shortDate(endDate)}, ${label(f.h2, f.m2, f.ap2)}` : `${label(f.h2, f.m2, f.ap2)}${overnight ? ' next day' : ''}`;
  // Moving From carries To along while To is still one hour after it (or would equal From).
  const moveFrom = (h: number, m: number, ap: AP) => {
    const p = plusHour(f.h, f.m, f.ap), follow = (p.h2 === f.h2 && p.m2 === f.m2 && p.ap2 === f.ap2) || (h === f.h2 && m === f.m2 && ap === f.ap2);
    u({ h, m, ap, ...(follow ? plusHour(h, m, ap) : {}) });
  };
  const bad = f.mode === 'between' && !f.allDay && win <= 0;
  const everyText = EVERY.find(([n]) => n === f.every)?.[1] ?? `${f.every} min`;
  const canSave = !!f.title.trim() && (!mine || !bad);
  const d = parseDate(f.date);
  const dateText = (f.date === today ? 'Today, ' : '') + `${WD[d.getDay()]} ${MS[d.getMonth()]} ${d.getDate()}`;
  const others = useMemo(() => st.people, [st.people]);

  const save = async () => {
    if (!canSave) return;
    const input: ReminderInput = {
      title: f.title.trim(), start_date: repeats && f.date === shownDay && repeat === editing!.repeat && (repeat !== 'weekdays' || [...f.days].sort().join() === [...editing!.repeat_days].sort().join()) ? editing!.start_date : f.date, all_day: f.allDay, time_mode: f.allDay ? 'once' : f.mode,
      at_time: f.allDay ? null : join(f.h, f.m, f.ap), end_time: !f.allDay && f.mode === 'between' ? join(f.h2, f.m2, f.ap2) : null,
      every_min: !f.allDay && f.mode === 'between' && f.every ? f.every : null, repeat, repeat_days: repeat === 'weekdays' ? f.days : [],
      alerts_min: f.alerts, location: f.location.trim() || null, notes: f.notes.trim() || null,
    };
    // Store an end date only for a window that really runs into a later day (older apps ignore it).
    const between = !f.allDay && f.mode === 'between';
    // Saved relative to the (possibly earlier) start date, so each repeat gets the same length.
    const ed = between && days > 0 ? addDays(input.start_date, days) : null;
    if (ed || editing?.end_date) input.end_date = ed;
    if (editing?.group_id) input.group_id = editing.group_id;
    // Someone else's reminder: only my alert times can change.
    if (editing && !mine) {
      const own = group.find((r) => r.for_user === st.me) ?? editing;
      const err = await st.updateReminder(own.id, { alerts_min: f.alerts });
      if (err) { toast('Could not save: ' + err); return; }
      toast('Alerts updated'); router.back(); return;
    }
    // Editing: update this one, and make a copy for anyone newly added.
    const had = group.map((r) => r.for_user);
    const extra = editing && mine ? f.who.filter((w) => !had.includes(w)) : [];
    let e: string | null = null;
    if (editing) {
      for (const r of group) {
        if (!mine && r.for_user !== st.me) continue;
        if (f.who.includes(r.for_user)) { const err = await st.updateReminder(r.id, input); e = e ?? err; }
        else st.deleteReminder(r.id, true); // taken off this reminder
      }
      if (!e && extra.length) e = await st.createReminder(input, extra);
    } else e = await st.createReminder(input, f.who);
    if (e) { toast('Could not save: ' + e); return; }
    toast(editing ? (extra.length ? `Updated, and sent to ${extra.length} more` : 'Reminder updated: ' + input.title) : f.who.length > 1 ? `${f.who.length} reminders set: ${input.title}` : 'Reminder set: ' + input.title);
    router.back();
  };
  const delCopies = () => (mine ? group : group.filter((r) => r.for_user === st.me));
  const del = () => { if (!editing) return; const g = delCopies(); g.forEach((r) => st.deleteReminder(r.id, true)); toast('Deleted: ' + editing.title, () => g.forEach((r) => st.deleteReminder(r.id, false))); router.back(); };
  // A repeating reminder: remove just the day it was opened from.
  const delDay = () => { if (!editing || !shownDay) return; const g = delCopies(), day = shownDay; g.forEach((r) => st.logAction(r.id, day, null, 'deleted')); toast('Deleted for this day: ' + editing.title, () => g.forEach((r) => st.logAction(r.id, day, null, 'undone'))); router.back(); };
  const [askDel, setAskDel] = useState(false);

  const BG = '#F2F4F5';
  const tile = (d: string, bg: string) => <View style={[s.tile, { backgroundColor: bg }]}><Icon d={d} size={17} color="#FFFFFF" width={2.2} /></View>;
  // One grouped row: coloured icon, label with a small value under it, and something on the right.
  const line = (o: { icon?: [string, string]; name: string; sub?: string; subMuted?: boolean; right?: React.ReactNode; onPress?: () => void; open?: boolean; first?: boolean; indent?: boolean }) => (
    <Pressable onPress={o.onPress} disabled={!o.onPress} accessibilityRole={o.onPress ? 'button' : undefined} accessibilityState={o.onPress ? { expanded: !!o.open } : undefined}
      style={[s.row, !o.first && s.rowTop, o.indent && { paddingLeft: 58 }]}>
      {o.icon ? tile(o.icon[0], o.icon[1]) : null}
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{o.name}</Text>
        {o.sub ? <Text style={{ fontFamily: F.medium, fontSize: 13, marginTop: 1, color: o.subMuted ? C.muted : C.accent }}>{o.sub}</Text> : null}
      </View>
      {o.right}
    </Pressable>
  );
  const pill = (t: string, on = false) => <View style={[s.pill, on && { backgroundColor: '#DCEEEE' }]}><Text style={[s.pillText, on && { color: C.accent }]}>{t}</Text></View>;
  const value = (t: string) => <Text style={{ fontFamily: F.medium, fontSize: 15, color: C.muted, maxWidth: 210 }} numberOfLines={1}>{t}  ⌃⌄</Text>;
  const head2 = (t: string) => <Text style={s.h}>{t}</Text>;
  const between = f.mode === 'between';
  const timeOn = !f.allDay;
  const setTime = () => u(timeOn ? { allDay: true, open: null } : { allDay: false, open: 'time' });
  const setUntil = () => u(between ? { mode: 'once', open: null } : { mode: 'between', open: null, ...plusHour(f.h, f.m, f.ap) });
  const alertText = f.alerts.length ? ALERTS.filter(([n]) => f.alerts.includes(n)).map(([, l]) => l).join(', ') : 'None';

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <View style={[s.head, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Cancel" style={s.round}><Text style={{ fontSize: 18, fontFamily: F.bold, color: C.text }}>✕</Text></Pressable>
        <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.text }}>{editing ? 'Edit reminder' : 'New reminder'}</Text>
        <Pressable onPress={save} disabled={!canSave} accessibilityLabel="Save" style={[s.round, { backgroundColor: canSave ? C.accent : '#A9CFD1' }]}><Icon d={ICON.check} color="#FFFFFF" width={3} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        {!mine && editing ? <Text style={[s.note, { marginTop: 0, marginBottom: 10 }]}>{st.personName(editing.created_by)} set this up. You can change your alerts.</Text> : null}
        <View pointerEvents={mine ? 'auto' : 'none'} style={mine ? undefined : { opacity: 0.6 }}>
        <View style={s.card}>
          <TextInput value={f.title} onChangeText={(v) => u({ title: v })} placeholder="Title" placeholderTextColor="#B4BBC1" autoFocus={!editing}
            style={{ outlineWidth: 0, fontFamily: F.bold, fontSize: 24, color: C.text, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 }} />
          <TextInput value={f.notes} onChangeText={(v) => u({ notes: v })} placeholder="Notes" placeholderTextColor="#B4BBC1" multiline
            style={{ outlineWidth: 0, fontFamily: F.medium, fontSize: 16, color: C.text, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16, minHeight: 44 }} />
        </View>

        {head2('When')}
        <View style={s.card}>
          {line({ first: true, icon: [ICON.month, '#3E5C8A'], name: 'Date', sub: f.date === today ? 'Today' : undefined, onPress: () => u({ open: f.open === 'date' ? null : 'date', month: f.date.slice(0, 7) }), open: f.open === 'date', right: pill(`${WD[d.getDay()]}, ${MS[d.getMonth()]} ${d.getDate()}`, f.open === 'date') })}
          {f.open === 'date' ? <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}><Calendar arrows={false} month={f.month} selected={f.date} noPast onPick={(k) => u({ date: k, open: null, endDate: f.endDate <= f.date || f.endDate < k ? k : f.endDate })} onMonth={(mo) => u({ month: mo })} /></View> : null}
          {line({ icon: [ICON.clock, C.accent], name: between ? 'From' : 'Time', sub: timeOn ? label(f.h, f.m, f.ap) : 'All day', subMuted: !timeOn,
            onPress: timeOn ? () => tog('time') : setTime, open: f.open === 'time', right: <Switch on={timeOn} label="Time" onPress={setTime} /> })}
          {timeOn && f.open === 'time' ? <TimeWheels h={f.h} m={f.m} ap={f.ap} onChange={moveFrom} /> : null}
          {timeOn ? line({ icon: [ICON.until, '#5B4FBB'], name: 'Until', sub: between ? undefined : 'Off, rings once', subMuted: true,
            onPress: setUntil, right: <Switch on={between} label="Until" onPress={setUntil} /> }) : null}
          {/* Like the iPhone's "Ends" row: tap the date or the time to change it, tap again to close. */}
          {timeOn && between ? (
            <View style={[s.row, s.rowTop, { paddingLeft: 58 }]}>
              <Text style={[s.rowLabel, { flex: 1 }]}>Ends</Text>
              <Pressable onPress={() => u({ open: f.open === 'enddate' ? null : 'enddate', month: endDate.slice(0, 7) })} accessibilityRole="button" accessibilityLabel="End date" accessibilityState={{ expanded: f.open === 'enddate' }}>{pill(shortDate(endDate), f.open === 'enddate')}</Pressable>
              <Pressable onPress={() => tog('time2')} accessibilityRole="button" accessibilityLabel="End time" accessibilityState={{ expanded: f.open === 'time2' }}>{pill(label(f.h2, f.m2, f.ap2), f.open === 'time2')}</Pressable>
            </View>
          ) : null}
          {timeOn && between && f.open === 'enddate' ? <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}><Calendar arrows={false} month={f.month} selected={endDate} noPast onPick={(k) => u({ endDate: k < f.date ? f.date : k, open: null })} onMonth={(mo) => u({ month: mo })} /></View> : null}
          {timeOn && between && f.open === 'time2' ? <TimeWheels h={f.h2} m={f.m2} ap={f.ap2} onChange={(h2, m2, ap2) => u({ h2, m2, ap2 })} /> : null}
          {timeOn && between ? line({ indent: true, name: 'Every', onPress: () => tog('every'), open: f.open === 'every', right: pill(everyText, !!f.every) }) : null}
          {timeOn && between && f.open === 'every' ? <SingleWheel label="Every" values={EVERY.map(([n]) => n)} value={f.every} format={(n) => EVERY.find(([x]) => x === n)![1]} onChange={(n) => u({ every: n })} /> : null}
        </View>
        {timeOn && between ? (
          <Text style={[s.note, bad && { color: C.sunday }]}>
            {bad ? (win < 0 ? 'Until has to be after the start' : 'Start and end can’t be the same time') : (f.every ? `Rings ${Math.floor(win / f.every) + 1} times, ` : "Runs ") + `${label(f.h, f.m, f.ap)} to ${endText}`}
          </Text>
        ) : null}

        <View style={[s.card, { marginTop: 12 }]}>
          {line({ first: true, icon: [ICON.repeat, '#C7771A'], name: 'Repeat', onPress: () => tog('repeat'), open: f.open === 'repeat', right: value(repText) })}
          {f.open === 'repeat' ? <SingleWheel label="Repeat" values={REP_OPTS.map(([k]) => k)} value={repOpt} format={(k) => REP_OPTS.find(([x]) => x === k)![1]} onChange={pickRep} /> : null}
          {repOpt === 'custom' ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#EEF0F1' }}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((l, i) => { const on = f.days.includes(i); return (
                <Pressable key={i} accessibilityLabel={'Every ' + WD[i]} accessibilityState={{ selected: on }} onPress={() => u({ days: on ? f.days.filter((x) => x !== i) : f.days.concat(i) })}
                  style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: on ? C.accent : '#EEF2F3', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: F.bold, color: on ? '#FFFFFF' : C.text }}>{l}</Text>
                </Pressable>); })}
            </View>
          ) : null}
        </View>

        {others.length > 1 ? (
          <>
            {head2('For')}
            <View style={[s.card, { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 14 }]}>
              {others.map((p) => { const on = f.who.includes(p.id); return (
                <Pressable key={p.id} disabled={!mine} onPress={() => { u({ who: on ? (f.who.length > 1 ? f.who.filter((w) => w !== p.id) : f.who) : f.who.concat(p.id) }); }} accessibilityState={{ selected: on }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 40, paddingLeft: 4, paddingRight: 12, borderRadius: 999, borderWidth: 2, borderColor: on ? C.accent : '#E6E9EB', backgroundColor: on ? '#EEF6F6' : C.card }}>
                  {on ? <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}><Icon d={ICON.check} size={14} color="#FFFFFF" width={3} /></View> : <Avatar name={p.name} color={p.color} size={28} />}
                  <Text style={{ fontFamily: F.semibold, color: C.text }}>{p.name}</Text>
                </Pressable>); })}
            </View>
          </>
        ) : null}

        </View>
        {head2('Options')}
        <View style={s.card}>
          {line({ first: true, icon: [ICON.rem, '#D14B4B'], name: 'Alert', onPress: () => tog('alert'), open: f.open === 'alert', right: value(alertText) })}
          {f.open === 'alert' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 16, paddingTop: 4 }}>{ALERTS.map(([n, l]) => <Chip key={n} label={l} on={f.alerts.includes(n)} onPress={() => u({ alerts: f.alerts.includes(n) ? f.alerts.filter((x) => x !== n) : f.alerts.concat(n) })} style={{ height: 36 }} />)}</View> : null}
          <View style={[s.row, s.rowTop]}>
            {tile(ICON.pin, '#3F8A2E')}
            <TextInput value={f.location} onChangeText={(v) => u({ location: v })} placeholder="Location" placeholderTextColor="#B4BBC1" editable={mine} style={[s.input, { textAlign: 'left', fontFamily: F.medium }]} />
          </View>
        </View>

        {editing ? (
          <View style={{ marginTop: 22, gap: 10 }}>
            {repeats && askDel ? (
              <>
                <Button label="Delete this day only" kind="danger" onPress={delDay} />
                <Button label="Delete all days" kind="danger" onPress={del} />
                <Button label="Keep it" kind="outline" onPress={() => setAskDel(false)} />
              </>
            ) : <Button label="Delete reminder" kind="danger" onPress={repeats ? () => setAskDel(true) : del} />}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 14 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 22, backgroundColor: C.card, overflow: 'hidden' },
  h: { fontFamily: F.semibold, fontSize: 14, color: '#7A848D', marginTop: 20, marginBottom: 8, marginLeft: 16 },
  note: { fontFamily: F.medium, fontSize: 13, color: '#7A848D', marginTop: 8, marginLeft: 16 },
  tile: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 6 },
  rowTop: { borderTopWidth: 1, borderTopColor: '#EEF0F1' },
  rowLabel: { fontFamily: F.medium, fontSize: 16, color: C.text },
  input: { flex: 1, minWidth: 0, outlineWidth: 0, textAlign: 'right', fontFamily: F.semibold, fontSize: 16, color: C.text, paddingVertical: 8 },
  pill: { height: 36, paddingHorizontal: 12, borderRadius: 10, justifyContent: 'center', backgroundColor: '#EEF2F3' },
  pillText: { fontFamily: F.semibold, fontSize: 15, color: C.text },
});
