// Reminder alerts on the web: a notification at each ring, plus the "before" alerts set on the reminder.
// They are timers inside the open app, so they only fire while Tripmate is open and on screen (iPhone pauses
// pages in the background). Alerts with the app closed need push from a server, which this doesn't do yet.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { LogEntry, plannedAlerts, Reminder } from './recurrence';

const web = Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window;
const BASE = process.env.EXPO_PUBLIC_BASE_PATH ?? '';
const SEEN = 'tm-alerts-seen';

export type AlertPermission = 'on' | 'off' | 'blocked' | 'unsupported';
const perm = (): AlertPermission => (!web ? 'unsupported' : Notification.permission === 'granted' ? 'on' : Notification.permission === 'denied' ? 'blocked' : 'off');

let reg: Promise<ServiceWorkerRegistration | null> | null = null;
const worker = () => (reg ??= 'serviceWorker' in navigator ? navigator.serviceWorker.register(`${BASE}/sw.js`).catch(() => null) : Promise.resolve(null));

/** Ask the browser for permission. Must be called from a tap. */
export async function turnOnAlerts(): Promise<AlertPermission> {
  if (!web) return 'unsupported';
  await Notification.requestPermission();
  if (perm() === 'on') { await worker(); window.dispatchEvent(new Event('tm-alerts-on')); }
  return perm();
}

export function useAlertPermission() {
  const [p, setP] = useState<AlertPermission>(perm);
  return [p, async () => setP(await turnOnAlerts())] as const;
}

async function show(title: string, body: string, tag: string) {
  const r = await worker();
  if (r) return r.showNotification(title, { body, tag, icon: `${BASE}/favicon.ico` });
  try { new Notification(title, { body, tag }); } catch {}
}

const seen = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '{}'); } catch { return {}; } };
const markSeen = (k: string) => {
  const s = seen(), cut = Date.now() - 3 * 864e5;
  for (const x of Object.keys(s)) if (s[x] < cut) delete s[x];
  s[k] = Date.now(); try { localStorage.setItem(SEEN, JSON.stringify(s)); } catch {}
};

/** Keeps timers for the next day's alerts, redone whenever reminders or ticks change, and every 30 min. */
export function useAlerts(rems: Reminder[], log: LogEntry[], me: string | null) {
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!web) return;
    const t = setInterval(() => setRound((n) => n + 1), 30 * 60000);
    const on = () => setRound((n) => n + 1);
    window.addEventListener('tm-alerts-on', on);
    return () => { clearInterval(t); window.removeEventListener('tm-alerts-on', on); };
  }, []);
  useEffect(() => {
    if (!web || !me || perm() !== 'on') return;
    worker();
    const now = new Date(), done = seen();
    const timers = plannedAlerts(rems, log, now, me).filter((a) => !done[a.key])
      .map((a) => setTimeout(() => { markSeen(a.key); show(a.title, a.body, a.key); }, a.at - +now));
    return () => timers.forEach(clearTimeout);
  }, [rems, log, me, round]);
}
