import { useState } from 'react';
import { Platform, Pressable, Share, Text, TextInput, View } from 'react-native';
import { Screen } from '../../ui/Screen';
import { Avatar, Button, Switch, T } from '../../ui/kit';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { useStore } from '../../lib/store';
import { useAlertPermission } from '../../lib/alerts';
import { C, F, ICON } from '../../theme';

const N = { bg: '#F4F5F6', fg: '#3A4550', tile: '#E6E9EC' };

const WEB = process.env.EXPO_PUBLIC_WEB_URL || (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin + (process.env.EXPO_PUBLIC_BASE_PATH ?? '') : '');

export default function Settings() {
  const st = useStore(), toast = useToast();
  const [name, setName] = useState(st.myName);
  const [code, setCode] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const others = st.people.filter((p) => p.id !== st.me);
  const [alerts, turnOn] = useAlertPermission();

  const invite = async () => {
    const c = await st.createInvite(); if (!c) { toast('Could not make a link. Try again.'); return; }
    const url = `${WEB}/join/${c}`; setLink(url);
    const message = `Join my family on Tripmate so we can send each other reminders: ${url}`;
    try {
      if (Platform.OS === 'web') {
        const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
        if (nav.share) await nav.share({ text: message }); else { await navigator.clipboard.writeText(url); toast('Link copied. Paste it in WhatsApp.'); }
      } else await Share.share({ message });
    } catch {}
  };
  const join = async () => { const e = await st.joinWithCode(code.trim().split('/').pop() ?? ''); toast(e ?? 'Joined. You are now connected.'); if (!e) setCode(''); };

  return (
    <Screen title="Settings" icon={ICON.set}>
      <Sheet tone={N}>
        <SheetHead tone={N} title="Your name" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>
          <TextInput value={name} onChangeText={setName} placeholder="How your family sees you" placeholderTextColor={C.muted}
            style={{ flex: 1, minWidth: 0, outlineWidth: 0, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 12, fontFamily: F.semibold, fontSize: 15, color: C.text }} />
          <Button label="Save" disabled={!name.trim() || name.trim() === st.myName} onPress={() => { st.setMyName(name); toast('Name saved: ' + name.trim()); }} />
        </View>
      </Sheet>

      <Sheet tone={N}>
        <SheetHead tone={N} title="Invite family" />
        <Text style={[T.sub, { paddingTop: 10 }]}>Send one link to your family WhatsApp group. Everyone who taps it joins, and you can send each other reminders.</Text>
        <Button label="Share invite link" onPress={invite} style={{ marginVertical: 12 }} />
        {link ? <Text selectable style={[T.sub, { marginBottom: 10 }]}>{link} · works for 7 days</Text> : null}
        <Text style={[T.sub, { marginBottom: 6 }]}>Got a link or code from someone?</Text>
        <View style={{ flexDirection: 'row', gap: 10, paddingBottom: 12 }}>
          <TextInput value={code} onChangeText={setCode} autoCapitalize="none" placeholder="Paste link or code" placeholderTextColor={C.muted}
            style={{ flex: 1, minWidth: 0, outlineWidth: 0, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 12, fontFamily: F.semibold, fontSize: 15, color: C.text }} />
          <Button label="Join" kind="outline" disabled={!code.trim()} onPress={join} />
        </View>
      </Sheet>

      <Sheet tone={N}>
        <SheetHead tone={N} title="Auto-accept reminders from" />
        <Text style={[T.sub, { paddingTop: 10, paddingBottom: 4 }]}>Reminders from these people go straight to your list. Anyone else asks you first.</Text>
        {others.length ? others.map((p) => {
          const on = !!st.trust[p.id];
          return (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: C.divider }}>
              <Avatar name={p.name} color={p.color} />
              <View style={{ flex: 1 }}><Text style={T.title}>{p.name}</Text><Text style={T.sub}>{on ? 'Added straight away' : 'Asks you first'}</Text></View>
              <Switch on={on} label={`Auto-accept from ${p.name}`} onPress={() => st.setTrust(p.id, !on)} />
            </View>
          );
        }) : <Text style={[T.sub, { paddingVertical: 12, fontSize: 14 }]}>Nobody yet. Share the invite link above.</Text>}
      </Sheet>

      <Sheet tone={N}>
        <SheetHead tone={N} title="Alerts on this phone" />
        <Text style={[T.sub, { paddingTop: 10 }]}>
          {alerts === 'on' ? 'On. Reminders pop up at their time while Tripmate is open. With the app closed or the phone locked, alerts can’t come through yet.'
            : alerts === 'blocked' ? 'Blocked in your browser settings. Allow notifications for this site, then come back.'
            : alerts === 'unsupported' ? 'This browser can’t show alerts. On iPhone: in Safari tap Share, then Add to Home Screen, open Tripmate from that icon, and turn alerts on here.'
            : 'Turn on to get a pop-up when a reminder is due.'}
        </Text>
        {alerts === 'off' ? <Button label="Turn on alerts" onPress={turnOn} style={{ marginVertical: 12 }} /> : <View style={{ height: 12 }} />}
      </Sheet>

      <Sheet tone={N}>
        <SheetHead tone={N} title="Account" />
        <Text style={[T.sub, { paddingVertical: 10 }]}>{st.demo ? 'Demo mode: sample data, nothing is saved.' : st.session?.user.email}</Text>
        {!st.demo ? <Pressable onPress={st.signOut} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ fontFamily: F.bold, color: C.danger }}>Sign out</Text></Pressable> : null}
      </Sheet>
    </Screen>
  );
}
