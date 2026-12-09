// One place that holds the app's data and every action. Talks to Supabase when the keys are set,
// otherwise runs a demo with sample people so the screens can be tried without an account.
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { supabase, hasBackend } from './supabase';
import { dateKey, LogAction, LogEntry, Reminder } from './recurrence';
import { PEOPLE_COLORS } from '../theme';

export interface Profile { id: string; name: string; color: string }
export interface ShopItem { id: string; circle_id: string; name: string; shop: string; bought: boolean; deleted_at: string | null }
export interface Circle { id: string; name: string }
// Columns added by later database updates. If the database hasn't been updated yet, save without them.
const NEW_COLS = ['group_id', 'end_date'];
const omit = <T extends object>(o: T, drop: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !drop.includes(k))) as T;
async function withoutMissing(run: (drop: string[]) => PromiseLike<{ error: { message: string } | null }>) {
  const drop: string[] = [];
  let res = await run(drop);
  while (res.error) {
    const c = NEW_COLS.find((k) => !drop.includes(k) && res.error!.message.includes(k));
    if (!c) break;
    drop.push(c); res = await run(drop);
  }
  return res;
}

export type ReminderInput = Omit<Reminder, 'id' | 'for_user' | 'created_by' | 'status' | 'deleted_at'> & { location?: string | null; notes?: string | null };

interface State {
  me: string | null;
  myName: string; // my own name as my family sees it ('' until I set it)
  people: Profile[];
  circles: Circle[];
  reminders: (Reminder & { location?: string | null; notes?: string | null })[];
  log: LogEntry[];
  shopping: ShopItem[];
  trust: Record<string, boolean>;
  ready: boolean;
}

const EXPIRED = 'Your sign-in expired. Please sign in again.';
const empty: State = { me: null, myName: '', people: [], circles: [], reminders: [], log: [], shopping: [], trust: {}, ready: false };
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
/** A real uuid (the database column is uuid). */
const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
const nowIso = () => new Date().toISOString();

// ---------- demo data ----------
function demoState(): State {
  const t = new Date(), today = dateKey(t), tom = dateKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1));
  const base = { all_day: false, time_mode: 'once' as const, end_time: null, every_min: null, repeat: 'never' as const, repeat_days: [], alerts_min: [5, 60], deleted_at: null, status: 'accepted' as const };
  const r = (id: string, title: string, who: string, date: string, at: string, by = 'me', extra = {}) => ({ ...base, id, title, for_user: who, created_by: by, start_date: date, at_time: at, ...extra });
  return {
    me: 'me', myName: 'Bharani', ready: true,
    people: [
      { id: 'me', name: 'You', color: PEOPLE_COLORS[0] },
      { id: 'lak', name: 'Lakshmi', color: PEOPLE_COLORS[1] },
      { id: 'sur', name: 'Suresh', color: PEOPLE_COLORS[2] },
      { id: 'kav', name: 'Kavya', color: PEOPLE_COLORS[3] },
    ],
    circles: [{ id: 'fam', name: 'Family' }],
    reminders: [
      r('w', 'Drink water', 'me', today, '09:00', 'me', { time_mode: 'between', end_time: '21:00', every_min: 60, repeat: 'weekdays', repeat_days: [0, 1, 2, 3, 4, 5, 6] }),
      r('e', 'Evening walk', 'sur', today, '18:30'),
      r('k', 'Pick Kavya from tuition', 'me', today, '19:15'),
      r('n', 'Eye drops', 'lak', today, '21:30'),
      r('b', 'BP tablet', 'sur', today, '08:00'),
      r('t1', 'Blood test (fasting)', 'sur', tom, '07:30'),
      r('t3', 'Pay electricity bill', 'me', tom, '18:00'),
      r('t4', 'Call Amma', 'me', tom, '19:00', 'lak'),
      r('q1', 'Check BP', 'me', tom, '08:00', 'sur', { status: 'pending', repeat: 'weekdays', repeat_days: [0, 1, 2, 3, 4, 5, 6] }),
    ],
    log: [{ reminder_id: 'b', on_date: today, fire_time: null, action: 'done', created_at: nowIso() }],
    shopping: [
      { id: 's1', circle_id: 'fam', name: 'Milk', shop: 'Supermarket', bought: false, deleted_at: null },
      { id: 's2', circle_id: 'fam', name: 'Eggs', shop: 'Supermarket', bought: false, deleted_at: null },
      { id: 's3', circle_id: 'fam', name: 'Rice, 5 kg', shop: 'Supermarket', bought: true, deleted_at: null },
      { id: 's4', circle_id: 'fam', name: 'BP tablets refill', shop: 'Pharmacy', bought: false, deleted_at: null },
    ],
    trust: { lak: true, sur: false, kav: true },
  };
}
const demoTrustsMe: Record<string, boolean> = { lak: true, sur: false, kav: true };

// ---------- context ----------
interface Store extends State {
  demo: boolean;
  session: Session | null;
  personName: (id: string) => string;
  personColor: (id: string) => string;
  sendCode: (email: string) => Promise<string | null>;
  verifyCode: (email: string, code: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  setMyName: (name: string) => Promise<void>;
  createReminder: (input: ReminderInput, forUsers: string[]) => Promise<string | null>;
  updateReminder: (id: string, input: Partial<ReminderInput>) => Promise<string | null>;
  deleteReminder: (id: string, deleted: boolean) => Promise<void>;
  logAction: (reminderId: string, date: string, fireTime: string | null, action: LogAction) => Promise<void>;
  /** Accept or decline an invite. Returns 'gone' if the sender took it back meanwhile. */
  respond: (reminderId: string, accept: boolean, alwaysTrust: boolean) => Promise<'gone' | null>;
  setTrust: (personId: string, on: boolean) => Promise<void>;
  addShops: (names: string[], shop: string) => Promise<void>;
  toggleShop: (id: string) => Promise<void>;
  removeShop: (id: string, deleted: boolean) => Promise<void>;
  createInvite: () => Promise<string | null>;
  joinWithCode: (code: string) => Promise<string | null>;
  reload: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error('StoreProvider missing'); return s; };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<State>(hasBackend ? empty : demoState());
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!hasBackend);
  const stRef = useRef(st); stRef.current = st;
  const patch = (p: Partial<State> | ((s: State) => Partial<State>)) => setSt((s) => ({ ...s, ...(typeof p === 'function' ? p(s) : p) }));

  // ----- loading from Supabase -----
  const load = useCallback(async () => {
    if (!supabase) return;
    const { data: u } = await supabase.auth.getUser();
    const me = u.user?.id; if (!me) { setSt({ ...empty, ready: true }); return; }
    let { data: circles } = await supabase.from('circles').select('id,name');
    let pendingJoin: string | null = null; try { pendingJoin = localStorage.getItem('tm-join'); } catch {}
    if (!circles?.length && !pendingJoin) {
      // First sign-in: make a "Family" circle so invites work straight away.
      const { data: c } = await supabase.from('circles').insert({ name: 'Family', created_by: me }).select('id,name').single();
      if (c) { await supabase.from('circle_members').insert({ circle_id: c.id, user_id: me }); circles = [c]; }
    }
    // Use the family circle with the most people (after joining someone, that's theirs, not your own empty one).
    if (circles && circles.length > 1) {
      const { data: mem } = await supabase.from('circle_members').select('circle_id');
      const n = (id: string) => (mem ?? []).filter((m) => m.circle_id === id).length;
      circles = [...circles].sort((a, b) => n(b.id) - n(a.id));
    }
    const since = dateKey(new Date(Date.now() - 60 * 864e5));
    const [p, r, l, s, t] = await Promise.all([
      supabase.from('profiles').select('id,name,color'),
      supabase.from('reminders').select('*').is('deleted_at', null),
      supabase.from('reminder_log').select('reminder_id,on_date,fire_time,action,created_at').gte('on_date', since),
      supabase.from('shopping_items').select('*'),
      supabase.from('trust').select('trusted_id,auto_accept'),
    ]);
    const people = (p.data ?? []).map((x, i) => ({ ...x, name: x.id === me ? 'You' : x.name || 'New member', color: x.color || PEOPLE_COLORS[i % PEOPLE_COLORS.length] }));
    people.sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : a.name.localeCompare(b.name)));
    setSt({
      me, myName: (p.data ?? []).find((x) => x.id === me)?.name ?? '', ready: true, people, circles: circles ?? [],
      reminders: (r.data ?? []).map((x) => ({ ...x, at_time: x.at_time?.slice(0, 5) ?? null, end_time: x.end_time?.slice(0, 5) ?? null })),
      log: (l.data ?? []).map((x) => ({ ...x, fire_time: x.fire_time?.slice(0, 5) ?? null })),
      shopping: s.data ?? [],
      trust: Object.fromEntries((t.data ?? []).map((x) => [x.trusted_id, x.auto_accept])),
    });
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); if (data.session) load(); else patch({ ready: true }); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); if (s) load(); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  // Live sync: any change by anyone in the family reloads the lists.
  useEffect(() => {
    if (!supabase || !session) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const kick = () => { clearTimeout(timer); timer = setTimeout(load, 300); };
    const ch = supabase.channel('tripmate-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reminders' }, kick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reminder_log' }, kick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_items' }, kick)
      .subscribe();
    // Phones pause the app in the background and the live link drops, so changes made meanwhile
    // (like a reminder the sender took back) are missed. Catch up whenever the app comes back.
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') kick(); });
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    const back = () => { if (typeof document === 'undefined' || document.visibilityState === 'visible') kick(); };
    if (web) { window.addEventListener('focus', back); window.addEventListener('pageshow', back); }
    return () => {
      clearTimeout(timer); supabase?.removeChannel(ch); app.remove();
      if (web) { window.removeEventListener('focus', back); window.removeEventListener('pageshow', back); }
    };
  }, [session, load]);

  // ----- actions -----
  const err = (e: { message: string } | null) => (!e ? null : /every_min_check|between_check|end_date/.test(e.message) ? 'this needs the latest database update. Run the SQL file in Supabase, then try again.' : e.message);
  // Make sure we still have a live sign-in before writing. Phones pause background tabs, so the
  // login token can expire unnoticed. Refresh it; if that fails, go back to the sign-in screen.
  const fresh = async () => {
    if (!supabase) return true;
    const { data } = await supabase.auth.getSession();
    let s = data.session;
    if (!s || (s.expires_at ?? 0) * 1000 < Date.now() + 60_000) s = (await supabase.auth.refreshSession()).data.session;
    if (s) return true;
    await supabase.auth.signOut({ scope: 'local' });
    setSt({ ...empty, ready: true });
    return false;
  };

  const store: Store = useMemo(() => ({
    ...st,
    ready: st.ready && authReady,
    demo: !hasBackend,
    session,
    personName: (id) => st.people.find((p) => p.id === id)?.name ?? 'Someone',
    personColor: (id) => st.people.find((p) => p.id === id)?.color ?? PEOPLE_COLORS[0],

    sendCode: async (email) => {
      if (!supabase) return null;
      // On the web, the email's link (if someone taps it instead of typing the code) comes back to this site.
      const back = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin + (process.env.EXPO_PUBLIC_BASE_PATH ?? '') + '/' : undefined;
      // Carry an invite code through the email link, in case the email opens in a different browser.
      let join: string | null = null; try { join = localStorage.getItem('tm-join'); } catch {}
      const backTo = back && join ? back + 'join/' + join : back;
      const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: backTo } });
      return err(error);
    },
    verifyCode: async (email, code) => {
      if (!supabase) return null;
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
      return err(error);
    },
    signOut: async () => { if (supabase) { await supabase.auth.signOut(); setSt({ ...empty, ready: true }); } },
    setMyName: async (name) => {
      if (!(await fresh())) return EXPIRED as never;
      patch({ myName: name.trim() });
      if (supabase && st.me) await supabase.from('profiles').update({ name: name.trim() }).eq('id', st.me);
    },

    createReminder: async (input, forUsers) => {
      if (!(await fresh())) return EXPIRED as never;
      const me = stRef.current.me!;
      // Every copy gets the same group id, so the copies stay linked even after edits.
      // To add people to an existing reminder, pass its group_id in input.
      const group_id = input.group_id ?? newId();
      if (!supabase) {
        patch((s) => ({ reminders: s.reminders.concat(forUsers.map((u) => ({ ...input, group_id, id: uid(), for_user: u, created_by: me, deleted_at: null,
          status: (u === me || demoTrustsMe[u] ? 'accepted' : 'pending') as Reminder['status'] }))) }));
        return null;
      }
      const { error } = await withoutMissing((drop) => supabase!.from('reminders').insert(forUsers.map((u) => omit({ ...input, group_id, for_user: u, created_by: me }, drop))));
      await load(); return err(error);
    },
    updateReminder: async (id, input) => {
      if (!(await fresh())) return EXPIRED as never;
      patch((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, ...input } : r)) }));
      if (!supabase) return null;
      const { error } = await withoutMissing((drop) => supabase!.from('reminders').update(omit(input, drop)).eq('id', id));
      if (error) await load(); return err(error);
    },
    deleteReminder: async (id, deleted) => {
      if (!(await fresh())) return EXPIRED as never;
      const at = deleted ? nowIso() : null;
      patch((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, deleted_at: at } : r)) }));
      if (supabase) await supabase.from('reminders').update({ deleted_at: at }).eq('id', id);
    },
    logAction: async (reminderId, date, fireTime, action) => {
      if (!(await fresh())) return EXPIRED as never;
      const entry: LogEntry = { reminder_id: reminderId, on_date: date, fire_time: fireTime, action, created_at: nowIso() };
      patch((s) => ({ log: s.log.concat([entry]) }));
      if (supabase) await supabase.from('reminder_log').insert({ reminder_id: reminderId, on_date: date, fire_time: fireTime, action, by_user: stRef.current.me });
    },
    respond: async (reminderId, accept, alwaysTrust) => {
      if (!(await fresh())) return null;
      const r = stRef.current.reminders.find((x) => x.id === reminderId);
      patch((s) => ({ reminders: s.reminders.map((x) => (x.id === reminderId ? { ...x, status: accept ? 'accepted' : 'declined' } : x)),
        trust: accept && alwaysTrust && r ? { ...s.trust, [r.created_by]: true } : s.trust }));
      if (!supabase) return null;
      // Only answer an invite that still exists: if the sender deleted it, nothing changes.
      const { data } = await supabase.from('reminders').update({ status: accept ? 'accepted' : 'declined' }).eq('id', reminderId).is('deleted_at', null).select('id');
      if (data && !data.length) { patch((s) => ({ reminders: s.reminders.filter((x) => x.id !== reminderId) })); await load(); return 'gone'; }
      if (accept && alwaysTrust && r) await supabase.from('trust').upsert({ user_id: stRef.current.me, trusted_id: r.created_by, auto_accept: true });
      return null;
    },
    setTrust: async (personId, on) => {
      if (!(await fresh())) return EXPIRED as never;
      patch((s) => ({ trust: { ...s.trust, [personId]: on } }));
      if (supabase) await supabase.from('trust').upsert({ user_id: stRef.current.me, trusted_id: personId, auto_accept: on });
    },

    addShops: async (names, shop) => {
      if (!(await fresh())) return EXPIRED as never;
      const circle = stRef.current.circles[0]?.id;
      const clean = names.map((n) => n.trim()).filter(Boolean);
      if (!circle || !clean.length) return;
      const items: ShopItem[] = clean.map((name) => ({ id: uid(), circle_id: circle, name, shop, bought: false, deleted_at: null }));
      patch((s) => ({ shopping: s.shopping.concat(items) }));
      if (supabase) { await supabase.from('shopping_items').insert(items.map((it) => ({ circle_id: circle, name: it.name, shop, added_by: stRef.current.me }))); await load(); }
    },
    toggleShop: async (id) => {
      if (!(await fresh())) return EXPIRED as never;
      const it = stRef.current.shopping.find((x) => x.id === id); if (!it) return;
      patch((s) => ({ shopping: s.shopping.map((x) => (x.id === id ? { ...x, bought: !x.bought } : x)) }));
      if (supabase) await supabase.from('shopping_items').update({ bought: !it.bought, updated_at: nowIso() }).eq('id', id);
    },
    removeShop: async (id, deleted) => {
      if (!(await fresh())) return EXPIRED as never;
      const at = deleted ? nowIso() : null;
      patch((s) => ({ shopping: s.shopping.map((x) => (x.id === id ? { ...x, deleted_at: at } : x)) }));
      if (supabase) await supabase.from('shopping_items').update({ deleted_at: at }).eq('id', id);
    },

    createInvite: async () => {
      if (!(await fresh())) return null;
      if (!supabase) return 'demo123';
      const circle = stRef.current.circles[0]?.id; if (!circle) return null;
      const { data } = await supabase.from('invites').insert({ circle_id: circle, created_by: stRef.current.me }).select('code').single();
      return data?.code ?? null;
    },
    joinWithCode: async (code) => {
      if (!(await fresh())) return EXPIRED as never;
      if (!supabase) return null;
      const { error } = await supabase.rpc('join_with_code', { p_code: code });
      await load(); return err(error);
    },
    reload: load,
  }), [st, session, authReady, load]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
