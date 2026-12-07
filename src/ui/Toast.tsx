import { createContext, ReactNode, useCallback, useContext, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, F } from '../theme';

type Show = (text: string, undo?: () => void) => void;
const Ctx = createContext<Show>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ text: string; undo?: () => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback<Show>((text, undo) => { setT({ text, undo }); clearTimeout(timer.current); timer.current = setTimeout(() => setT(null), 5000); }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {t ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: 96, alignItems: 'center' }}>
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.text, borderRadius: 14, paddingLeft: 16, paddingRight: 6, minHeight: 48, maxWidth: 420, width: '100%' }}>
            <Text style={{ flex: 1, color: '#FFFFFF', fontFamily: F.semibold, fontSize: 14 }}>{t.text}</Text>
            {t.undo ? <Pressable onPress={() => { t.undo?.(); setT(null); }} style={{ paddingHorizontal: 12, height: 40, justifyContent: 'center' }}><Text style={{ color: '#7FD3D8', fontFamily: F.heavy, fontSize: 14 }}>Undo</Text></Pressable> : null}
          </View>
        </View>
      ) : null}
    </Ctx.Provider>
  );
}
