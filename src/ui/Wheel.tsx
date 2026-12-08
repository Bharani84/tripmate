import { useEffect, useRef } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, ScrollViewInstance, Text, View } from 'react-native';
import { C, F } from '../theme';

const H = 36;

/** iPhone-alarm style rolling column. Scroll, or tap a value. With `loop`, it wraps round (12 comes after 1, 00 after 59). */
export function Wheel<V extends string | number>({ values, value, onChange, format = String, label, width = 72, loop = false }: { values: V[]; value: V; onChange: (v: V) => void; format?: (v: V) => string; label: string; width?: number; loop?: boolean }) {
  const ref = useRef<ScrollViewInstance>(null);
  const len = values.length, copies = loop ? (len < 20 ? 5 : 3) : 1, mid = Math.floor(copies / 2) * len;
  const rows = Array.from({ length: copies * len }, (_, i) => values[i % len]);
  const idx = Math.max(0, values.indexOf(value)), at = mid + idx;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Scrolls we make ourselves also fire scroll events; ignore those so the wheel never fights itself.
  const quietUntil = useRef(0), lastY = useRef(-1);
  const jump = (y: number, animated: boolean) => {
    if (Math.abs(y - lastY.current) < 1) return;
    quietUntil.current = Date.now() + (animated ? 400 : 120); lastY.current = y;
    ref.current?.scrollTo({ y, animated });
  };
  useEffect(() => { jump(at * H, false); return () => clearTimeout(timer.current); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const settle = (y: number) => {
    const i = Math.max(0, Math.min(rows.length - 1, Math.round(y / H))), v = rows[i];
    if (v !== value) onChange(v);
    // Looping: jump back to the middle copy (it looks the same), so there's always more to scroll.
    if (loop) jump((mid + (i % len)) * H, false);
    else jump(i * H, true);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    if (Date.now() < quietUntil.current) return;
    lastY.current = y;
    clearTimeout(timer.current); timer.current = setTimeout(() => settle(y), 160);
  };
  return (
    <View style={{ width, height: H * 5 }} accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: format(value) }}>
      <ScrollView ref={ref} showsVerticalScrollIndicator={false} snapToInterval={H} decelerationRate="fast" onScroll={onScroll} scrollEventThrottle={32}
        contentContainerStyle={{ paddingVertical: H * 2 }}>
        {rows.map((v, i) => {
          const d = Math.abs(i - at);
          return (
            <Pressable key={i} onPress={() => onChange(v)} style={{ height: H, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: F.semibold, fontSize: d === 0 ? 22 : d === 1 ? 18 : 15, color: d === 0 ? C.text : C.muted, opacity: d === 0 ? 1 : d === 1 ? 0.75 : 0.4 }}>{format(v)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function TimeWheels({ h, m, ap, onChange }: { h: number; m: number; ap: 'AM' | 'PM'; onChange: (h: number, m: number, ap: 'AM' | 'PM') => void }) {
  return (
    <View style={{ height: H * 5, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: '#EEF0F1' }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 12, right: 12, top: H * 2, height: H, borderRadius: 10, backgroundColor: '#F1F4F5' }} />
      <Wheel loop label="Hour" values={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]} value={h} onChange={(v) => onChange(v, m, ap)} />
      <Wheel loop label="Minute" values={Array.from({ length: 60 }, (_, i) => i)} value={m} format={(v) => String(v).padStart(2, '0')} onChange={(v) => onChange(h, v, ap)} />
      <Wheel label="AM or PM" values={['AM', 'PM'] as ('AM' | 'PM')[]} value={ap} onChange={(v) => onChange(h, m, v)} />
    </View>
  );
}

/** One wheel in the same band style as the time picker. */
export function SingleWheel<V extends string | number>(p: { values: V[]; value: V; onChange: (v: V) => void; format?: (v: V) => string; label: string }) {
  return (
    <View style={{ height: H * 5, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: '#EEF0F1' }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 12, right: 12, top: H * 2, height: H, borderRadius: 10, backgroundColor: '#F1F4F5' }} />
      <Wheel {...p} width={240} />
    </View>
  );
}
