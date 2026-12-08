import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { useStore } from '../lib/store';
import { Button } from './kit';
import { C, F } from '../theme';

/** Shown once after the first sign-in, so the family sees a real name instead of "New member". */
export function NameStep() {
  const st = useStore();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = name.trim().length > 0;
  const save = async () => { if (!ok) return; setBusy(true); await st.setMyName(name); await st.reload(); setBusy(false); };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.card, justifyContent: 'center', padding: 24 }}>
      <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center', gap: 14 }}>
        <Text style={{ fontFamily: F.heavy, fontSize: 30, letterSpacing: -0.6, color: C.text }}>What's your name?</Text>
        <Text style={{ fontFamily: F.medium, fontSize: 16, color: C.sub }}>This is how your family will see you on reminders and the shopping list.</Text>
        <TextInput value={name} onChangeText={setName} placeholder="e.g. Lakshmi" placeholderTextColor={C.muted} autoFocus autoCapitalize="words" autoComplete="name" onSubmitEditing={save}
          style={{ outlineWidth: 0, height: 56, borderRadius: 14, borderWidth: 2, borderColor: C.accent, backgroundColor: C.card, paddingHorizontal: 16, fontFamily: F.semibold, fontSize: 18, color: C.text }} />
        <Button label={busy ? 'Saving…' : 'Continue'} disabled={!ok || busy} onPress={save} style={{ height: 52 }} />
      </View>
    </KeyboardAvoidingView>
  );
}
