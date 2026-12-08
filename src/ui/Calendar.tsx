import { Pressable, Text, View } from 'react-native';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';
import { dateKey } from '../lib/recurrence';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function Calendar({ month, selected, onPick, onMonth, count, noPast, onToday }: {
  month: string; selected: string; onPick: (k: string) => void; onMonth: (m: string) => void; count?: (k: string) => number; noPast?: boolean; onToday?: () => void;
}) {
  const [y, m] = month.split('-').map(Number), today = dateKey(new Date());
  const first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => `${y}-${String(m).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => { const d = new Date(y, m - 1 + n, 1); onMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`); };
  const nav = (d: string, n: number, label: string) => (
    <Pressable onPress={() => shift(n)} accessibilityLabel={label} style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ transform: [{ scaleX: n < 0 ? -1 : 1 }] }}><Icon d={d} size={16} color={C.text} width={2.6} /></View>
    </Pressable>
  );
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 }}>
        <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 19, color: C.accent }}>{MON[m - 1]} {y}</Text>
        {nav(ICON.chevron, -1, 'Previous month')}{nav(ICON.chevron, 1, 'Next month')}
        {onToday ? <Pressable onPress={onToday} style={{ height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.soft, borderWidth: 1.5, borderColor: C.border, justifyContent: 'center' }}><Text style={{ fontFamily: F.bold, fontSize: 13, color: C.ink }}>Today</Text></Pressable> : null}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WD.map((l, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', fontFamily: F.bold, fontSize: 11, color: i === 0 ? C.sunday : i === 6 ? C.saturday : C.muted }}>{l}</Text>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((k, i) => {
          if (!k) return <View key={i} style={{ width: '14.2857%', height: count ? 50 : 44 }} />;
          const on = k === selected, isT = k === today, past = k < today, dis = noPast && past, n = count ? count(k) : 0;
          return (
            <Pressable key={i} disabled={dis} onPress={() => onPick(k)} accessibilityLabel={n ? `${k}, ${n} reminder${n > 1 ? 's' : ''}` : k} accessibilityState={{ selected: on, disabled: dis }} style={{ width: '14.2857%', height: count ? 50 : 44, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.accent : 'transparent', borderWidth: isT && !on ? 2 : 0, borderColor: C.accent }}>
                <Text style={{ fontFamily: F.bold, fontSize: 15, color: on ? '#FFFFFF' : past ? '#B5AFA4' : C.text }}>{Number(k.slice(8))}</Text>
              </View>
              {count ? <Text style={{ height: 13, marginTop: 1, fontFamily: F.bold, fontSize: 10, lineHeight: 13, color: past ? '#B5AFA4' : C.accent }}>{n ? n : ''}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
