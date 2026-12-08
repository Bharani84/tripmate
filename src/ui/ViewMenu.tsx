import { useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { C, F, ICON } from '../theme';
import { Icon } from './Icon';

/** A small round button that opens a list of view styles, like the iPhone calendar's. */
export function ViewMenu<T extends string>({ value, options, onChange, color = C.sub }: {
  value: T; options: [T, string, string][]; onChange: (v: T) => void; color?: string;
}) {
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const btn = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const open = () => btn.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    setAt({ top: y + h + 6, right: Math.max(12, vw - (x + w)) });
  });
  return (
    <>
      <Pressable ref={btn} onPress={open} accessibilityRole="button" accessibilityLabel="Change view" hitSlop={6}
        style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={ICON.views} size={17} color={color} width={2} />
      </Pressable>
      <Modal visible={!!at} transparent animationType="fade" onRequestClose={() => setAt(null)}>
        <Pressable style={{ flex: 1 }} onPress={() => setAt(null)} accessibilityLabel="Close menu">
          {at ? (
            <View style={{ position: 'absolute', top: at.top, right: at.right, minWidth: 210, paddingVertical: 6, borderRadius: 18, backgroundColor: C.card,
              shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
              {options.map(([v, label, icon]) => (
                <Pressable key={v} onPress={() => { onChange(v); setAt(null); }} accessibilityRole="menuitem" accessibilityState={{ selected: v === value }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 46, paddingHorizontal: 14 }}>
                  <View style={{ width: 16 }}>{v === value ? <Icon d={ICON.check} size={16} color={C.text} width={2.6} /> : null}</View>
                  <Icon d={icon} size={20} color={C.text} width={1.9} />
                  <Text style={{ fontFamily: F.semibold, fontSize: 16, color: C.text }}>{label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}
