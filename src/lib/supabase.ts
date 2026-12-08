import 'expo-sqlite/localStorage/install';
import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Until the keys are in .env, the app runs in demo mode with sample data.
export const hasBackend = !!(url && key);

export const supabase = hasBackend
  ? createClient(url!, key!, {
      // 'implicit' so the email link works even when Gmail opens it in a different browser.
      auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: Platform.OS === 'web', flowType: 'implicit' },
    })
  : null;

if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

// Web: phones pause background tabs, so refresh the sign-in as soon as the tab is visible again.
if (supabase && Platform.OS === 'web' && typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { supabase.auth.startAutoRefresh(); supabase.auth.getSession(); }
    else supabase.auth.stopAutoRefresh();
  });
}
