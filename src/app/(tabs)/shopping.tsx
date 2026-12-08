import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Button, Card, Fold, SectionHead, T, useStay } from '../../ui/kit';
import { ShopRow } from '../../ui/ShopRow';
import { useStore } from '../../lib/store';
import { C, ICON } from '../../theme';

import { SHOPS } from '../../lib/shops';

export default function Shopping() {
  const st = useStore(), router = useRouter(), stay = useStay();
  const add = (shop: string) => router.push({ pathname: '/add-item', params: { shop } });
  // Only show shops that have something in them (bought or deleted items still count, so Undo/Restore stay reachable).
  const used = [...SHOPS, ...st.shopping.map((b) => b.shop).filter((x) => !SHOPS.includes(x))].filter((x, i, a) => a.indexOf(x) === i && st.shopping.some((b) => b.shop === x));
  return (
    <Screen title="Shopping" icon={ICON.buy} onAdd={() => add('Supermarket')} addLabel="Add shopping item">
      {used.length === 0 ? (
        <Card style={{ alignItems: 'flex-start', gap: 12 }}>
          <Text style={T.body}>Your list is empty.</Text>
          <Text style={T.note}>Add an item and pick the shop (Supermarket, Pharmacy or Online). Each shop shows up here once it has something in it.</Text>
          <Button label="Add item" onPress={() => add('Supermarket')} />
        </Card>
      ) : null}
      {used.map((shop) => {
        const xs = st.shopping.filter((b) => b.shop === shop);
        const open = xs.filter((b) => !b.deleted_at && (!b.bought || stay.has(b.id))), done = xs.filter((b) => !b.deleted_at && b.bought && !stay.has(b.id)), del = xs.filter((b) => b.deleted_at);
        return (
          <View key={shop} style={{ gap: 8 }}>
            <SectionHead title={shop} note={`${open.filter((b) => !b.bought).length} left`} onAdd={() => add(shop)} addLabel={`Add item to ${shop}`} />
            <Card>
              {open.map((b) => <ShopRow key={b.id} b={b} onTick={() => stay.add(b.id)} />)}
              {open.length === 0 ? <Text style={[T.note, { paddingVertical: 10 }]}>All bought. Tap + to add more.</Text> : null}
              <Fold label="Completed" count={done.length}>{done.map((b) => <ShopRow key={b.id} b={b} />)}</Fold>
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
