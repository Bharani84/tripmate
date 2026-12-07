import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useStore } from '../../lib/store';
import { C, F } from '../../theme';

// Opened from an invite link. If not signed in yet, the root layout keeps the code and asks to sign in first.
export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const st = useStore(), router = useRouter();
  const [msg, setMsg] = useState('Joining…');
  useEffect(() => {
    if (!st.ready || !st.me || !code) return;
    if (st.demo) { setMsg('Invite links work once the app is signed in to the real database.'); return; }
    st.joinWithCode(String(code)).then((e) => {
      try { localStorage.removeItem('tm-join'); } catch {}
      if (e) setMsg(e); else router.replace('/');
    });
  }, [st.ready, st.me, code]);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, padding: 24 }}><Text style={{ fontFamily: F.semibold, fontSize: 16, color: C.text, textAlign: 'center' }}>{msg}</Text></View>;
}
