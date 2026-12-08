import { useRef, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, Text, View } from 'react-native';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';
import { dateKey } from '../lib/recurrence';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function Calendar({ month, selected, onPick, onMonth, count, noPast, onToday, accent = C.accent, plain, right, onTitle, arrows = true }: {
  arrows?: boolean; onTitle?: () => void; right?: ReactNode; accent?: string; plain?: boolean; month: string; selected: string; onPick: (k: string) => void; onMonth: (m: string) => void; count?: (k: string) => number; noPast?: boolean; onToday?: () => void;
}) {
  const [y, m] = month.split('-').map(Number), today = dateKey(new Date());
  const first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => `${y}-${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => { const d = new Date(y, m - 1 + n, 1); onMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); };
  // Swipe up for the next month, down for the one before (like the iPhone calendar).
  const shiftRef = useRef(shift); shiftRef.current = shift;
  // The month follows the finger, then slides out and the next one slides in.
  const drag = useRef(new Animated.Value(0)).current;
  const D = 240;
  const back = () => Animated.spring(drag, { toValue: 0, useNativeDriver: false, speed: 24, bounciness: 4 }).start();
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => drag.setValue(g.dy),
    onPanResponderTerminate: (_, g) => end(g),
    onPanResponderRelease: (_, g) => end(g),
  })).current;
  function end(g: { dy: number; vy: number }) {
    {
      const dir = g.dy < -35 || g.vy < -0.3 ? 1 : g.dy > 35 || g.vy > 0.3 ? -1 : 0;
      if (!dir) return back();
      Animated.timing(drag, { toValue: -dir * D, duration: 110, useNativeDriver: false }).start(() => {
        shiftRef.current(dir); drag.setValue(dir * D);
        Animated.timing(drag, { toValue: 0, duration: 170, useNativeDriver: false }).start();
      });
    }
  }
  const nav = (d: string, n: number, label: string) => (
    <Pressable onPress={() => shift(n)} accessibilityLabel={label} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: plain ? C.card : 'transparent', borderWidth: plain ? 0 : 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ transform: [{ scaleX: n < 0 ? -1 : 1 }] }}><Icon d={d} size={16} color={plain ? C.sub : C.text} width={2.6} /></View>
    </Pressable>
  );
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 }}>
        <Pressable style={{ flex: 1 }} disabled={!onTitle} onPress={onTitle} accessibilityLabel={onTitle ? 'Back to today' : undefined}><Text style={{ fontFamily: F.bold, fontSize: plain ? 17 : 19, color: plain ? C.text : accent }}>{MON[m - 1]} {y}</Text></Pressable>
        {arrows ? <>{nav(ICON.chevron, -1, 'Previous month')}{nav(ICON.chevron, 1, 'Next month')}</> : null}
        {onToday ? <Pressable onPress={onToday} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: plain ? C.card : C.soft, borderWidth: plain ? 0 : 1.5, borderColor: C.border, justifyContent: 'center' }}><Text style={{ fontFamily: F.bold, fontSize: 13, color: plain ? accent : C.ink }}>Today</Text></Pressable> : null}
        {right}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WD.map((l, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: F.bold, fontSize: 11, color: plain ? C.muted : i === 0 ? C.sunday : i === 6 ? C.saturday : C.muted }}>{l}</Text>)}
      </View>
      <View {...pan.panHandlers} style={{ overflow: 'hidden', touchAction: 'pan-x' } as object}>
      <Animated.View style={{ flexDirection: 'row', flexWrap: 'wrap', transform: [{ translateY: drag }], opacity: drag.interpolate({ inputRange: [-D, 0, D], outputRange: [0, 1, 0], extrapolate: 'clamp' }) }}>
        {cells.map((k, i) => {
          if (!k) return <View key={i} style={{ width: '14.2857%', height: count ? 50 : 44 }} />;
          const on = k === selected, isT = k === today, past = k < today, dis = noPast && past, n = count ? count(k) : 0;
          return (
            <Pressable key={i} disabled={dis} onPress={() => onPick(k)} accessibilityLabel={n ? `${k}, ${n} reminder${n > 1 ? 's' : ''}` : k} accessibilityState={{ selected: on, disabled: dis }} style={{ width: '14.2857%', height: count ? 50 : 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? accent : 'transparent', borderWidth: isT && !on ? 2 : 0, borderColor: accent }}>
                <Text style={{ fontFamily: F.semibold, fontSize: 15, color: on ? '#FFFFFF' : past ? '#B0B6BD' : C.text }}>{Number(k.slice(8))}</Text>
              </View>
              {count ? <Text style={{ height: 13, marginTop: 1, fontFamily: F.bold, fontSize: 10, lineHeight: 13, color: past ? '#B5AFA4' : C.accent }}>{n ? n : ''}</Text> : null}
            </Pressable>
          );
        })}
      </Animated.View>
      </View>
    </View>
  );
}
