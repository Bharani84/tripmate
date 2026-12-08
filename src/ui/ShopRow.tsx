import { Text, View } from 'react-native';
import { SwipeRow, Tick } from './kit';
import { useToast } from './Toast';
import { useStore, ShopItem } from '../lib/store';
import { C, F } from '../theme';

/** One shopping item: tick to mark bought, swipe left for Delete. */
export function ShopRow({ b, showShop, onTick, bg = C.card }: { b: ShopItem; showShop?: boolean; onTick?: () => void; bg?: string }) {
  const st = useStore(), toast = useToast();
  return (
    <SwipeRow bg={bg} onDelete={() => { st.removeShop(b.id, true); toast('Removed: ' + b.name, () => st.removeShop(b.id, false)); }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 46 }}>
        <Tick square on={b.bought} onPress={() => { if (!b.bought) onTick?.(); st.toggleShop(b.id); }} label={`Bought ${b.name}`} />
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.medium, fontSize: 17, color: b.bought ? C.muted : C.text, textDecorationLine: b.bought ? 'line-through' : 'none' }}>{b.name}</Text>
        {showShop ? <Text style={{ fontFamily: F.regular, fontSize: 13, color: C.muted }}>{b.shop}</Text> : null}
      </View>
    </SwipeRow>
  );
}
