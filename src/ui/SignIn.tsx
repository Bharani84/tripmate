import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { useStore } from '../lib/store';
import { Button, T } from './kit';
import { Icon } from './Icon';
import { C, F, ICON } from '../theme';

const input = { outlineWidth: 0, height: 54, borderRadius: 14, borderWidth: 2, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 16, fontFamily: F.semibold, fontSize: 18, color: C.text } as const;

export function SignIn() {
  const st = useStore();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const okEmail = /.+@.+\..+/.test(email.trim());
  const send = async () => { setBusy(true); setMsg(null); const e = await st.sendCode(email); setBusy(false); if (e) setMsg(e); else setSent(true); };
  const verify = async () => { setBusy(true); setMsg(null); const e = await st.verifyCode(email, code); setBusy(false); if (e) setMsg(e); };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 24 }}>
      <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}><Icon d={ICON.rem} size={32} color="#FFFFFF" /></View>
        <Text style={{ fontFamily: F.heavy, fontSize: 28, color: C.text, textAlign: 'center' }}>Tripmate</Text>
        <Text style={[T.sub, { fontSize: 15, textAlign: 'center', marginBottom: 8 }]}>Reminders and lists for your family.</Text>
        {!sent ? (
          <>
            <TextInput value={email} onChangeText={setEmail} placeholder="Your email" placeholderTextColor={C.muted} keyboardType="email-address" autoCapitalize="none" autoComplete="email" style={input} onSubmitEditing={() => okEmail && send()} />
            <Button label={busy ? 'Sending…' : 'Send me a code'} disabled={!okEmail || busy} onPress={send} style={{ height: 52 }} />
          </>
        ) : (
          <>
            <Text style={[T.body, { textAlign: 'center' }]}>We sent an email to {email.trim()}. Tap the link in it to sign in, or type the code if the email has one.</Text>
            <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))} placeholder="Code from the email" placeholderTextColor={C.muted} keyboardType="number-pad" autoComplete="one-time-code" style={[input, { textAlign: 'center', letterSpacing: code ? 6 : 0 }]} onSubmitEditing={verify} />
            <Button label={busy ? 'Checking…' : 'Sign in'} disabled={code.length < 6 || busy} onPress={verify} style={{ height: 52 }} />
            <Button label="Use a different email" kind="outline" onPress={() => { setSent(false); setCode(''); }} />
          </>
        )}
        {msg ? <Text style={{ fontFamily: F.semibold, color: C.sunday, textAlign: 'center' }}>{msg}</Text> : null}
      </View>
    </KeyboardAvoidingView>
  );
}
