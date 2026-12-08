import { Text, View } from 'react-native';
import { SwipeRow, T, Tick } from './kit';
import { useToast } from './Toast';
import { useStore, ShopItem } from '../lib/store';
import { C } from '../theme';

/** One shopping item: tick to mark bought, swipe left for Delete. */
export function ShopRow({ b, showShop, onTick }: { b: ShopItem; showShop?: boolean; onTick?: () => void }) {
  const st = useStore(), toast = useToast();
  return (
    <SwipeRow onDelete={() => { st.removeShop(b.id, true); toast('Removed: ' + b.name, () => st.removeShop(b.id, false)); }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.divider }}>
        <Tick square on={b.bought} onPress={() => { if (!b.bought) onTick?.(); st.toggleShop(b.id); }} label={`Bought ${b.name}`} />
        <View style={{ flex: 1 }}>
          <Text style={[T.body, b.bought && { color: C.muted, textDecorationLine: 'line-through' }]}>{b.name}</Text>
          {showShop ? <Text style={T.sub}>{b.shop}</Text> : null}
        </View>
      </View>
    </SwipeRow>
  );
}
