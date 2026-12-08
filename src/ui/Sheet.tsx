import { ReactNode } from 'react';
import { Pressable, Text, View, ViewStyle } from 'react-native';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';
import { useStore } from '../lib/store';

type Tone = { bg: string; fg: string; tile: string };

/** A soft coloured sheet that groups one thing (reminders, a shop, the calendar). */
export function Sheet({ tone, children, style }: { tone: Tone; children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ marginHorizontal: 10, borderRadius: 26, backgroundColor: tone.bg, paddingHorizontal: 16, paddingBottom: 14 }, style]}>{children}</View>;
}

/** Heading inside a sheet: icon tile, title, count and a + button. */
export function SheetHead({ tone, icon, title, note, onAdd, addLabel, onPress }: { tone: Tone; icon?: string; title: string; note?: string; onAdd?: () => void; addLabel?: string; onPress?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 16, paddingBottom: 10 }}>
      {icon ? <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: tone.tile, alignItems: 'center', justifyContent: 'center' }}><Icon d={icon} size={18} color={tone.fg} width={2.2} /></View> : null}
      <Pressable onPress={onPress} disabled={!onPress} style={{ flex: 1 }}><Text style={{ fontFamily: F.bold, fontSize: 18, color: C.text }}>{title}</Text></Pressable>
      {note ? <Text style={{ fontFamily: F.semibold, fontSize: 14, color: C.sub }}>{note}</Text> : null}
      {onAdd ? (
        <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={addLabel ?? 'Add'} hitSlop={8}
          style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: tone.tile, alignItems: 'center', justifyContent: 'center' }}>
          <Icon d={ICON.plus} size={16} color={tone.fg} width={2.8} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Small name chips that explain the dot colours. Hidden when you're alone. */
export function PeopleKey() {
  const st = useStore();
  if (st.people.length < 2) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 8 }}>
      {st.people.map((p) => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 28, paddingLeft: 3, paddingRight: 9, borderRadius: 14, backgroundColor: C.card }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: p.color, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.bold, fontSize: 10, color: '#FFFFFF' }}>{p.name.slice(0, 1).toUpperCase()}</Text>
          </View>
          <Text style={{ fontFamily: F.semibold, fontSize: 12.5, color: C.text }}>{p.name}</Text>
        </View>
      ))}
    </View>
  );
}

/** Calendar | All upcoming style switch. */
export function Segment<K extends string>({ value, options, onChange }: { value: K; options: [K, string][]; onChange: (k: K) => void }) {
  return (
    <View style={{ marginHorizontal: 22, flexDirection: 'row', padding: 3, borderRadius: 12, backgroundColor: '#F1F3F4' }}>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="tab" accessibilityState={{ selected: value === k }}
          style={{ flex: 1, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: value === k ? C.card : 'transparent' }}>
          <Text style={{ fontFamily: F.semibold, fontSize: 14, color: value === k ? C.text : C.sub }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
