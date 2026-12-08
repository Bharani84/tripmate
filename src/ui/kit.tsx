import { ReactNode, useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Animated, PanResponder, Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';

export const T = StyleSheet.create({
  h: { fontFamily: F.bold, fontSize: 17, color: C.text },
  note: { fontFamily: F.bold, fontSize: 13, color: C.accent },
  title: { fontFamily: F.bold, fontSize: 15, color: C.text },
  sub: { fontFamily: F.regular, fontSize: 12, color: C.sub },
  body: { fontFamily: F.medium, fontSize: 15, color: C.text },
  label: { fontFamily: F.semibold, fontSize: 16, color: C.text },
});

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function AddIcon({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' }}>
      <Icon d={ICON.plus} size={16} color={C.accent} width={3} />
    </Pressable>
  );
}

export function CardHeader({ title, note, onNote, onAdd, addLabel }: { title: string; note?: string; onNote?: () => void; onAdd?: () => void; addLabel?: string }) {
  return (
    <View style={s.cardHead}>
      <Text style={[T.h, { flex: 1 }]}>{title}</Text>
      {note ? (onNote ? <Pressable onPress={onNote} hitSlop={10}><Text style={T.note}>{note}</Text></Pressable> : <Text style={T.note}>{note}</Text>) : null}
      {onAdd ? <AddIcon onPress={onAdd} label={addLabel ?? 'Add'} /> : null}
    </View>
  );
}

/** Heading above a card (a day, a shop) with an optional count and +. */
export function SectionHead({ title, note, onAdd, addLabel }: { title: string; note?: string; onAdd?: () => void; addLabel?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 }}>
      <Text style={[T.h, { fontSize: 19, flex: 1 }]}>{title}</Text>
      {note ? <Text style={T.note}>{note}</Text> : null}
      {onAdd ? <AddIcon onPress={onAdd} label={addLabel ?? 'Add'} /> : null}
    </View>
  );
}

export function Tick({ on, square, onPress, label }: { on: boolean; square?: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={{ width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: square ? 26 : 28, height: square ? 26 : 28, borderRadius: square ? 8 : 14, borderWidth: 2, borderColor: on ? C.accent : C.ring, backgroundColor: on ? C.accent : C.card, alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Icon d={ICON.check} size={14} color="#FFFFFF" width={3.4} /> : null}
      </View>
    </Pressable>
  );
}

export function Pill({ text }: { text: string }) {
  return <View style={s.pill}><Text style={s.pillText}>{text}</Text></View>;
}

/** Swipe left to clear. One move: drag past the line (or flick) and the item slides away and is cleared.
 *  A short drag springs back. Cleared items can be brought back from the toast or the "Cleared" fold. */
export function SwipeRow({ children, onClear, bg = C.card }: { children: ReactNode; onClear: () => void; bg?: string }) {
  const x = useRef(new Animated.Value(0)).current;
  const width = useRef(360);
  const clear = useRef(onClear); clear.current = onClear;
  const go = () => Animated.timing(x, { toValue: -width.current, duration: 160, useNativeDriver: false }).start(() => { clear.current(); x.setValue(0); });
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_e, g) => x.setValue(Math.min(0, g.dx)),
    onPanResponderRelease: (_e, g) => {
      const far = g.dx < -Math.min(CLEAR_AT, width.current * 0.4), flick = g.dx < -40 && g.vx < -0.6;
      if (far || flick) go();
      else Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 0, speed: 20 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 0, speed: 20 }).start(),
  })).current;
  return (
    <View style={{ overflow: 'hidden' }} onLayout={(e) => { width.current = e.nativeEvent.layout.width || width.current; }}>
      <View style={s.swipeBg} pointerEvents="none"><Text style={s.swipeText}>Clear</Text></View>
      <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }], backgroundColor: bg }}
        accessibilityActions={[{ name: 'clear', label: 'Clear' }]} onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'clear') clear.current(); }}>
        {children}
      </Animated.View>
    </View>
  );
}
const CLEAR_AT = 120;

/** Ids ticked during this visit to a screen. They stay where they are (crossed out) until you leave the screen. */
export function useStay() {
  const [ids, setIds] = useState<string[]>([]);
  useFocusEffect(useCallback(() => () => setIds([]), []));
  return { has: (id: string) => ids.includes(id), add: (id: string) => setIds((v) => (v.includes(id) ? v : v.concat(id))) };
}

export function AddRow({ label, onPress, square }: { label: string; onPress: () => void; square?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={s.addRow}>
      <View style={{ width: square ? 26 : 28, height: square ? 26 : 28, borderRadius: square ? 8 : 14, borderWidth: 2, borderStyle: 'dashed', borderColor: C.border, alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={ICON.plus} size={14} color={C.accent} width={3} />
      </View>
      <Text style={[T.title, { color: C.accent }]}>{label}</Text>
    </Pressable>
  );
}

/** "Completed (3)" or "Cleared (1)" fold. */
export function Fold({ label, count, children, icon = ICON.check }: { label: string; count: number; children: ReactNode; icon?: string }) {
  const [open, setOpen] = useState(false);
  if (!count) return null;
  return (
    <View>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={s.fold}>
        <View style={s.foldIcon}><Icon d={icon} size={14} color={C.accent} width={2.6} /></View>
        <Text style={[T.title, { color: C.sub, flex: 1, fontFamily: F.semibold, fontSize: 14 }]}>{label} ({count})</Text>
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}><Icon d={ICON.chevron} size={18} color={C.sub} /></View>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

export function Chip({ label, on, onPress, style }: { label: string; on: boolean; onPress: () => void; style?: ViewStyle }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={[{ height: 38, paddingHorizontal: 13, borderRadius: 999, borderWidth: 2, borderColor: on ? C.accent : C.line, backgroundColor: on ? C.soft : C.card, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Text style={{ fontFamily: F.bold, fontSize: 14, color: on ? C.ink : C.text }}>{label}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, kind = 'solid', style, disabled }: { label: string; onPress: () => void; kind?: 'solid' | 'outline' | 'danger'; style?: ViewStyle; disabled?: boolean }) {
  const bg = kind === 'solid' ? C.accent : C.card;
  const fg: TextStyle['color'] = kind === 'solid' ? '#FFFFFF' : kind === 'danger' ? C.danger : C.text;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={[{ height: 44, borderRadius: 12, backgroundColor: bg, borderWidth: kind === 'solid' ? 0 : 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, opacity: disabled ? 0.5 : 1 }, style]}>
      <Text style={{ fontFamily: F.bold, fontSize: 15, color: fg }}>{label}</Text>
    </Pressable>
  );
}

export function Switch({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress}
      style={{ width: 52, height: 32, borderRadius: 999, padding: 3, backgroundColor: on ? C.accent : '#E2E5E7', alignItems: on ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF' }} />
    </Pressable>
  );
}

export function Avatar({ name, color, size = 32 }: { name: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.heavy, color: '#FFFFFF', fontSize: size * 0.44 }}>{name[0]}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingBottom: 4 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, marginHorizontal: -16, paddingHorizontal: 16, marginBottom: 2, backgroundColor: C.head, borderTopLeftRadius: 19, borderTopRightRadius: 19, borderBottomWidth: 1, borderBottomColor: '#DCEBEC' },
  pill: { height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: C.pill, justifyContent: 'center' },
  pillText: { fontFamily: F.heavy, fontSize: 12, color: C.accent },
  swipeBg: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: C.sub, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 24 },
  swipeText: { fontFamily: F.heavy, fontSize: 14, color: '#FFFFFF' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, borderBottomWidth: 1, borderBottomColor: C.divider },
  fold: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  foldIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.pill, alignItems: 'center', justifyContent: 'center' },
});
