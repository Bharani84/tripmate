import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useStore } from '../lib/store';
import { Button, Chip, T } from '../ui/kit';
import { C, F } from '../theme';
import { SHOPS } from '../lib/shops';

export default function AddItem() {
  const st = useStore(), router = useRouter();
  const p = useLocalSearchParams<{ shop?: string }>();
  const [name, setName] = useState('');
  const [shop, setShop] = useState(p.shop && SHOPS.includes(p.shop) ? p.shop : SHOPS[0]);
  const save = () => { if (!name.trim()) return; st.addShop(name, shop); router.back(); };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 20, paddingTop: 28, gap: 16 }}>
      <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.text }}>Add shopping item</Text>
      <TextInput value={name} onChangeText={setName} onSubmitEditing={save} autoFocus placeholder="e.g. Milk" placeholderTextColor={C.muted}
        style={{ outlineWidth: 0, height: 52, borderRadius: 14, borderWidth: 2, borderColor: C.accent, backgroundColor: C.card, paddingHorizontal: 14, fontFamily: F.semibold, fontSize: 17, color: C.text }} />
      <Text style={T.sub}>Where to buy</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{SHOPS.map((x) => <Chip key={x} label={x} on={shop === x} onPress={() => setShop(x)} />)}</View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        <Button label="Cancel" kind="outline" style={{ flex: 1 }} onPress={() => router.back()} />
        <Button label="Add" style={{ flex: 1 }} disabled={!name.trim()} onPress={save} />
      </View>
    </View>
  );
}
