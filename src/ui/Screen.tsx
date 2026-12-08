import { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '../theme';

/** Plain white screen with a big title and a small line under it. */
export function Screen({ title, subtitle, children }: { title: string; subtitle?: string; icon?: string; onAdd?: () => void; addLabel?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.card }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: 40, gap: 10 }}>
        <View style={s.head}>
          <Text style={s.title} accessibilityRole="header">{title}</Text>
          {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: 22, paddingBottom: 6 },
  title: { fontFamily: F.heavy, fontSize: 32, letterSpacing: -0.8, color: C.text },
  sub: { fontFamily: F.medium, fontSize: 15, color: C.sub, marginTop: 2 },
});
