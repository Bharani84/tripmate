import { useEffect, useRef, type ReactNode } from 'react';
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
  const rowH = count ? 50 : 44, G = rowH * 6; // always 6 rows, so months line up while swiping
  const monthKey = (n: number) => { const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const cellsOf = (mk: string) => {
    const [yy, mm] = mk.split('-').map(Number), first = new Date(yy, mm - 1, 1).getDay(), days = new Date(yy, mm, 0).getDate();
    const out: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => `${mk}-${String(i + 1).padStart(2, '0')}`)];
    while (out.length < 42) out.push(null);
    return out;
  };
  const shift = (n: number) => onMonth(monthKey(n));
  // Swipe up for the next month, down for the one before (like the iPhone calendar).
  // Last, this and next month sit stacked; the stack follows the finger, then settles on the new month.
  const shiftRef = useRef(shift); shiftRef.current = shift;
  const drag = useRef(new Animated.Value(0)).current;
  const gRef = useRef(G); gRef.current = G;
  // Once the new month is drawn, put the stack back in the middle (no visible jump).
  useEffect(() => { drag.setValue(0); }, [month, drag]);
  const back = () => Animated.spring(drag, { toValue: 0, useNativeDriver: false, speed: 24, bounciness: 4 }).start();
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => drag.setValue(Math.max(-gRef.current, Math.min(gRef.current, g.dy))),
    onPanResponderTerminate: (_, g) => end(g),
    onPanResponderRelease: (_, g) => end(g),
  })).current;
  function end(g: { dy: number; vy: number }) {
    const dir = g.dy < -35 || g.vy < -0.3 ? 1 : g.dy > 35 || g.vy > 0.3 ? -1 : 0;
    if (!dir) return back();
    Animated.timing(drag, { toValue: -dir * gRef.current, duration: 160, useNativeDriver: false }).start(() => {
      shiftRef.current(dir);
    });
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
      <View {...pan.panHandlers} style={{ height: G, overflow: 'hidden', touchAction: 'pan-x' } as object}>
        <Animated.View style={{ transform: [{ translateY: Animated.add(drag, -G) }] }}>
          {[-1, 0, 1].map((n) => (
            <View key={monthKey(n)} style={{ height: G, flexDirection: 'row', flexWrap: 'wrap' }} pointerEvents={n ? 'none' : 'auto'}>
              {cellsOf(monthKey(n)).map((k, i) => {
                if (!k) return <View key={i} style={{ width: '14.2857%', height: rowH }} />;
                const on = k === selected, isT = k === today, past = k < today, dis = noPast && past, c = count ? count(k) : 0;
                return (
                  <Pressable key={i} disabled={dis || !!n} onPress={() => onPick(k)} accessibilityLabel={n ? undefined : c ? `${k}, ${c} reminder${c > 1 ? 's' : ''}` : k} accessibilityState={{ selected: on, disabled: dis }} style={{ width: '14.2857%', height: rowH, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? accent : 'transparent', borderWidth: isT && !on ? 2 : 0, borderColor: accent }}>
                      <Text style={{ fontFamily: F.semibold, fontSize: 15, color: on ? '#FFFFFF' : past ? '#B0B6BD' : C.text }}>{Number(k.slice(8))}</Text>
                    </View>
                    {count ? <Text style={{ height: 13, marginTop: 1, fontFamily: F.bold, fontSize: 10, lineHeight: 13, color: past ? '#B5AFA4' : C.accent }}>{c ? c : ''}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}
