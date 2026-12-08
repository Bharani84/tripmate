import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useStore } from '../lib/store';
import { mergeItems, splitItems } from '../lib/items';
import { Button, Chip, T } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { C, F } from '../theme';
import { SHOPS } from '../lib/shops';

const PLUS = 'M12 5v14M5 12h14';
const CROSS = 'M6 6l12 12M18 6L6 18';

export default function AddItem() {
  const st = useStore(), router = useRouter();
  const p = useLocalSearchParams<{ shop?: string }>();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [name, setName] = useState('');
  const [list, setList] = useState<string[]>([]);
  // Built-in shops, then any custom shop already used in this circle, then the one the user came from.
  const [extra, setExtra] = useState<string[]>([]);
  const shops = mergeItems(SHOPS, [...st.shopping.map((b) => b.shop), ...(p.shop ? [p.shop] : []), ...extra]);
  const [shop, setShop] = useState(p.shop?.trim() || SHOPS[0]);
  const [newShop, setNewShop] = useState<string | null>(null);
  const addShop = () => {
    const n = (newShop ?? '').trim();
    if (n) { const hit = shops.find((x) => x.toLowerCase() === n.toLowerCase()); if (!hit) setExtra((e) => e.concat([n])); setShop(hit ?? n); }
    setNewShop(null);
  };

  // Everything that would be saved right now: the list plus whatever is still typed in the box.
  const all = mergeItems(list, splitItems(name));

  const push = () => {
    const names = splitItems(name);
    if (names.length) setList((l) => mergeItems(l, names));
    setName('');
    input.current?.focus();
  };
  // A pasted list with line breaks goes straight into the list.
  const change = (t: string) => { if (/\n/.test(t)) { setList((l) => mergeItems(l, splitItems(t))); setName(''); } else setName(t); };
  const save = () => { if (!all.length) return; st.addShops(all, shop); router.back(); };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 20, paddingTop: 28, gap: 16 }}>
      <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.text }}>Add shopping items</Text>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput ref={input} value={name} onChangeText={change} onSubmitEditing={push} submitBehavior="submit" returnKeyType="next"
            autoFocus placeholder="e.g. Milk" placeholderTextColor={C.muted}
            style={{ flex: 1, outlineWidth: 0, height: 52, borderRadius: 14, borderWidth: 2, borderColor: C.accent, backgroundColor: C.card, paddingHorizontal: 14, fontFamily: F.semibold, fontSize: 17, color: C.text }} />
          <Pressable onPress={push} disabled={!name.trim()} accessibilityRole="button" accessibilityLabel="Add to list"
            style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', opacity: name.trim() ? 1 : 0.5 }}>
            <Icon d={PLUS} color="#FFFFFF" size={22} width={2.6} />
          </Pressable>
        </View>
        <Text style={T.sub}>Press Enter after each item, or type several separated by commas.</Text>
      </View>

      {list.length > 0 && (
        <ScrollView style={{ flexGrow: 0, maxHeight: 260 }} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          {list.map((x) => (
            <View key={x.toLowerCase()} style={{ flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: 12, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.line, paddingLeft: 14 }}>
              <Text style={[T.label, { flex: 1 }]} numberOfLines={1}>{x}</Text>
              <Pressable onPress={() => setList((l) => l.filter((y) => y !== x))} accessibilityRole="button" accessibilityLabel={`Remove ${x}`}
                hitSlop={6} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon d={CROSS} color={C.muted} size={18} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}

      <Text style={T.sub}>Where to buy</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {shops.map((x) => <Chip key={x} label={x} on={shop === x} onPress={() => setShop(x)} />)}
        {newShop === null ? (
          <Pressable onPress={() => setNewShop('')} accessibilityRole="button" accessibilityLabel="Add a new shop"
            style={{ height: 38, paddingHorizontal: 13, borderRadius: 999, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon d={PLUS} size={14} color={C.sub} width={2.6} />
            <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.sub }}>New shop</Text>
          </Pressable>
        ) : null}
      </View>
      {newShop !== null ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput value={newShop} onChangeText={setNewShop} onSubmitEditing={addShop} autoFocus maxLength={30} returnKeyType="done"
            placeholder="e.g. Bakery" placeholderTextColor={C.muted}
            style={{ flex: 1, outlineWidth: 0, height: 44, borderRadius: 12, borderWidth: 2, borderColor: C.accent, backgroundColor: C.card, paddingHorizontal: 12, fontFamily: F.semibold, fontSize: 15, color: C.text }} />
          <Button label="Cancel" kind="outline" onPress={() => setNewShop(null)} />
          <Button label="Use" disabled={!newShop.trim()} onPress={addShop} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        <Button label="Cancel" kind="outline" style={{ flex: 1 }} onPress={() => router.back()} />
        <Button label={all.length > 1 ? `Add ${all.length} items` : 'Add'} style={{ flex: 1 }} disabled={!all.length} onPress={save} />
      </View>
    </View>
  );
}
