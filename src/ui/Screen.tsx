import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';

export function Screen({ title, icon, onAdd, addLabel, children }: { title: string; icon: string; onAdd?: () => void; addLabel?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.header, { paddingTop: insets.top + 12 }]}>
        <View style={s.titleRow}>
          <View style={s.badge}><Icon d={icon} color="#FFFFFF" /></View>
          <Text style={s.title}>{title}</Text>
        </View>
        {onAdd ? (
          <Pressable accessibilityRole="button" accessibilityLabel={addLabel} onPress={onAdd} style={s.plus}>
            <Icon d={ICON.plus} color="#FFFFFF" width={2.6} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>{children}</ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.line },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.bold, fontSize: 22, color: C.text },
  plus: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
