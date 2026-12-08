import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/Screen';
import { Fold, useStay } from '../../ui/kit';
import { Sheet, SheetHead } from '../../ui/Sheet';
import { ShopRow } from '../../ui/ShopRow';
import { Icon } from '../../ui/Icon';
import { useStore } from '../../lib/store';
import { SHOPS } from '../../lib/shops';
import { C, F, ICON, shopSheet } from '../../theme';

const SHOP_ICON: Record<string, string> = { Supermarket: ICON.store, Pharmacy: ICON.pill, Online: ICON.box };

export default function Shopping() {
  const st = useStore(), router = useRouter(), stay = useStay();
  const add = (shop?: string) => router.push({ pathname: '/add-item', params: shop ? { shop } : {} });
  // Only show shops that have something in them (bought or deleted items still count, so Undo/Restore stay reachable).
  const used = [...SHOPS, ...st.shopping.map((b) => b.shop).filter((x) => !SHOPS.includes(x))].filter((x, i, a) => a.indexOf(x) === i && st.shopping.some((b) => b.shop === x));
  const total = st.shopping.filter((b) => !b.deleted_at && !b.bought).length;
  return (
    <Screen title="Shopping" subtitle={total ? `${total} thing${total > 1 ? 's' : ''} to buy` : 'Nothing to buy right now'}>
      {used.map((shop) => {
        const tone = shopSheet(shop), xs = st.shopping.filter((b) => b.shop === shop);
        const open = xs.filter((b) => !b.deleted_at && (!b.bought || stay.has(b.id))), done = xs.filter((b) => !b.deleted_at && b.bought && !stay.has(b.id)), del = xs.filter((b) => b.deleted_at);
        const n = open.filter((b) => !b.bought).length;
        return (
          <Sheet key={shop} tone={tone}>
            <SheetHead tone={tone} icon={SHOP_ICON[shop] ?? ICON.buy} title={shop} note={n ? `${n} left` : undefined} onAdd={() => add(shop)} addLabel={`Add item to ${shop}`} />
            {open.map((b) => <ShopRow key={b.id} b={b} bg={tone.bg} onTick={() => stay.add(b.id)} />)}
            {open.length === 0 ? <Text style={{ fontFamily: F.medium, fontSize: 15, color: C.sub, paddingVertical: 6 }}>All bought. Tap + to add more.</Text> : null}
            <Fold label="Bought" count={done.length}>{done.map((b) => <ShopRow key={b.id} b={b} bg={tone.bg} />)}</Fold>
            <Fold label="Deleted" count={del.length} icon={ICON.trash}>
              {del.map((b) => (
                <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
                  <Text style={{ flex: 1, fontFamily: F.medium, fontSize: 15, color: C.muted }}>{b.name}</Text>
                  <Pressable onPress={() => st.removeShop(b.id, false)} hitSlop={8}><Text style={{ fontFamily: F.bold, fontSize: 13, color: tone.fg }}>Restore</Text></Pressable>
                </View>
              ))}
            </Fold>
          </Sheet>
        );
      })}
      <Pressable onPress={() => add()} accessibilityRole="button"
        style={{ marginHorizontal: 10, height: 56, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#D5DADF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <Icon d={ICON.plus} size={16} color={C.sub} width={2.6} />
        <Text style={{ fontFamily: F.semibold, fontSize: 15, color: C.sub }}>{used.length ? 'Add item to another shop' : 'Add your first item'}</Text>
      </Pressable>
    </Screen>
  );
}
