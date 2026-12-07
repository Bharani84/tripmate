import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { AddRow, Card, Fold, SwipeRow, T, Tick } from '../../ui/kit';
import { useToast } from '../../ui/Toast';
import { useStore, ShopItem } from '../../lib/store';
import { C, ICON } from '../../theme';

import { SHOPS } from '../../lib/shops';

function Row({ b }: { b: ShopItem }) {
  const st = useStore(), toast = useToast();
  return (
    <SwipeRow onDelete={() => { st.removeShop(b.id, true); toast('Removed: ' + b.name, () => st.removeShop(b.id, false)); }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.divider }}>
        <Tick square on={b.bought} onPress={() => st.toggleShop(b.id)} label={`Bought ${b.name}`} />
        <Text style={[T.body, b.bought && { color: C.muted, textDecorationLine: 'line-through' }]}>{b.name}</Text>
      </View>
    </SwipeRow>
  );
}

export default function Shopping() {
  const st = useStore(), router = useRouter();
  const add = (shop: string) => router.push({ pathname: '/add-item', params: { shop } });
  return (
    <Screen title="Shopping" icon={ICON.buy} onAdd={() => add('Supermarket')} addLabel="Add shopping item">
      {SHOPS.map((shop) => {
        const xs = st.shopping.filter((b) => b.shop === shop);
        const open = xs.filter((b) => !b.deleted_at && !b.bought), done = xs.filter((b) => !b.deleted_at && b.bought), del = xs.filter((b) => b.deleted_at);
        return (
          <View key={shop} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}><Text style={[T.h, { fontSize: 19 }]}>{shop}</Text><Text style={T.note}>{open.length} left</Text></View>
            <Card>
              {open.map((b) => <Row key={b.id} b={b} />)}
              <AddRow square label="Add item" onPress={() => add(shop)} />
              <Fold label="Completed" count={done.length}>{done.map((b) => <Row key={b.id} b={b} />)}</Fold>
              <Fold label="Deleted" count={del.length} icon={ICON.trash}>
                {del.map((b) => (
                  <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50, borderBottomWidth: 1, borderBottomColor: C.divider }}>
                    <Text style={[T.body, { flex: 1, color: C.muted }]}>{b.name}</Text>
                    <Pressable onPress={() => st.removeShop(b.id, false)} hitSlop={8}><Text style={T.note}>Restore</Text></Pressable>
                  </View>
                ))}
              </Fold>
            </Card>
          </View>
        );
      })}
    </Screen>
  );
}
