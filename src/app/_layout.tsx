import { useEffect } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { StoreProvider, useStore } from '../lib/store';
import { useAlerts } from '../lib/alerts';
import { ToastProvider } from '../ui/Toast';
import { SignIn } from '../ui/SignIn';
import { NameStep } from '../ui/NameStep';
import { Platform } from 'react-native';
import { C } from '../theme';

// Web only: no browser focus boxes or tap flashes. Typing shows just the cursor (in the app's teal).
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('tm-css')) {
  const el = document.createElement('style');
  el.id = 'tm-css';
  el.textContent = `input, textarea, [contenteditable] { outline: none !important; box-shadow: none !important; caret-color: ${C.accent}; }
*:focus, *:focus-visible { outline: none !important; }
* { -webkit-tap-highlight-color: transparent; }`;
  document.head.appendChild(el);
}

function Gate() {
  const st = useStore(), path = usePathname(), router = useRouter();
  // Remember an invite code from a join link while the person signs in.
  useEffect(() => { const m = path.match(/\/join\/([\w-]+)/); if (m) { try { localStorage.setItem('tm-join', m[1]); } catch {} } }, [path]);
  useEffect(() => {
    if (!st.ready || !st.me || st.demo) return;
    let code: string | null = null; try { code = localStorage.getItem('tm-join'); } catch {}
    if (code && !path.startsWith('/join')) router.replace({ pathname: '/join/[code]', params: { code } });
  }, [st.ready, st.me]);
  useAlerts(st.reminders, st.log, st.me);
  if (!st.ready) return null;
  if (!st.demo && !st.session) return <SignIn />;
  if (!st.demo && st.me && !st.myName.trim()) return <NameStep />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="reminder" options={{ presentation: 'modal' }} />
      <Stack.Screen name="add-item" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 0.9] }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  if (!loaded) return null;
  return (
    <StoreProvider>
      <ToastProvider>
        <StatusBar style="dark" />
        <Gate />
      </ToastProvider>
    </StoreProvider>
  );
}
