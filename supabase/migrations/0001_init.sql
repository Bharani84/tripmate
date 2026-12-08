-- Tripmate: first database setup (reminders, people, trust, shopping).
-- Run once in Supabase: SQL Editor -> paste -> Run.

create extension if not exists pgcrypto;

-- People -------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null default '',
  phone       text unique,
  color       text not null default '#0E7F86',
  created_at  timestamptz not null default now()
);

-- A circle is a group such as "Family". Everyone in a circle is connected.
create table public.circles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_by  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.circle_members (
  circle_id   uuid references public.circles(id) on delete cascade,
  user_id     uuid references public.profiles(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (circle_id, user_id)
);

-- Invite link: tripmate.app/join/<code>. Expires after 7 days, can be turned off.
create table public.invites (
  code        text primary key default encode(gen_random_bytes(6), 'hex'),
  circle_id   uuid not null references public.circles(id) on delete cascade,
  created_by  uuid not null references public.profiles(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '7 days',
  revoked     boolean not null default false
);

-- "Auto-accept reminders from": user_id trusts trusted_id.
create table public.trust (
  user_id     uuid references public.profiles(id) on delete cascade,
  trusted_id  uuid references public.profiles(id) on delete cascade,
  auto_accept boolean not null default true,
  primary key (user_id, trusted_id)
);

create table public.blocks (
  user_id     uuid references public.profiles(id) on delete cascade,
  blocked_id  uuid references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, blocked_id)
);

-- Reminders: one row per rule, never one row per day ------------------------
create type public.reminder_status as enum ('pending', 'accepted', 'declined');
create type public.time_mode as enum ('once', 'between');
create type public.repeat_kind as enum ('never', 'weekdays', 'monthly', 'yearly');

create table public.reminders (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(trim(title)) > 0),
  for_user     uuid not null references public.profiles(id) on delete cascade,
  created_by   uuid not null references public.profiles(id) on delete cascade,
  status       public.reminder_status not null default 'pending',
  responded_at timestamptz,
  start_date   date not null,
  all_day      boolean not null default false,
  time_mode    public.time_mode not null default 'once',
  at_time      time,               -- "once", or the start of a "between" window
  end_time     time,               -- end of a "between" window
  every_min    int check (every_min in (15, 30, 45, 60, 120, 180)),
  repeat       public.repeat_kind not null default 'never',
  repeat_days  int[] not null default '{}',   -- 0 = Sunday ... 6 = Saturday, used when repeat = 'weekdays'
  alerts_min   int[] not null default '{5,60}', -- minutes before
  location     text,
  notes        text,
  deleted_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (all_day or at_time is not null),
  constraint reminders_between_check check (time_mode = 'once' or (end_time is not null and end_time <> at_time and every_min is not null))
);
create index on public.reminders (for_user) where deleted_at is null;
create index on public.reminders (created_by) where deleted_at is null;

-- What happened on one day: done, skipped, or deleted for that day only.
create type public.log_action as enum ('done', 'skipped', 'deleted', 'undone');
create table public.reminder_log (
  id          bigint generated always as identity primary key,
  reminder_id uuid not null references public.reminders(id) on delete cascade,
  on_date     date not null,
  fire_time   time,                -- for "between" reminders: which ring
  action      public.log_action not null,
  by_user     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index on public.reminder_log (reminder_id, on_date);

-- Shopping, shared inside a circle -----------------------------------------
create table public.shopping_items (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.circles(id) on delete cascade,
  name        text not null,
  shop        text not null default 'Supermarket',
  bought      boolean not null default false,
  added_by    uuid not null references public.profiles(id),
  deleted_at  timestamptz,
  updated_at  timestamptz not null default now()
);

-- Phones to wake with a push.
create table public.push_tokens (
  token       text primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  platform    text not null check (platform in ('ios', 'android', 'web')),
  updated_at  timestamptz not null default now()
);

-- Helpers ------------------------------------------------------------------
create function public.is_connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select a = b or (
    exists (select 1 from circle_members m1 join circle_members m2 using (circle_id)
            where m1.user_id = a and m2.user_id = b)
    and not exists (select 1 from blocks where (user_id = a and blocked_id = b) or (user_id = b and blocked_id = a))
  );
$$;

create function public.in_circle(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from circle_members where circle_id = c and user_id = auth.uid());
$$;

-- New reminder: accepted straight away if it is for yourself or the receiver trusts the sender.
create function public.reminder_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_by := auth.uid();
  if not is_connected(new.created_by, new.for_user) then
    raise exception 'You can only set reminders for people you are connected with';
  end if;
  if new.for_user = new.created_by or exists (
       select 1 from trust where user_id = new.for_user and trusted_id = new.created_by and auto_accept) then
    new.status := 'accepted'; new.responded_at := now();
  else
    new.status := 'pending'; new.responded_at := null;
  end if;
  return new;
end $$;
create trigger reminders_before_insert before insert on public.reminders
  for each row execute function public.reminder_before_insert();

-- Only the receiver may accept or decline; only the creator may change the content.
create function public.reminder_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.created_by := old.created_by; new.for_user := old.for_user;
  if new.status is distinct from old.status then
    if auth.uid() <> old.for_user then raise exception 'Only the receiver can accept or decline'; end if;
    new.responded_at := now();
  end if;
  if auth.uid() <> old.created_by and (
       new.title, new.start_date, new.all_day, new.time_mode, new.at_time, new.end_time, new.every_min,
       new.repeat, new.repeat_days, new.location, new.notes)
     is distinct from (
       old.title, old.start_date, old.all_day, old.time_mode, old.at_time, old.end_time, old.every_min,
       old.repeat, old.repeat_days, old.location, old.notes) then
    raise exception 'Only the person who made this reminder can change it';
  end if;
  return new;
end $$;
create trigger reminders_before_update before update on public.reminders
  for each row execute function public.reminder_before_update();

-- Join a circle from an invite link.
create function public.join_with_code(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  select circle_id into c from invites where code = p_code and not revoked and expires_at > now();
  if c is null then raise exception 'This invite link has expired or was turned off'; end if;
  insert into circle_members (circle_id, user_id) values (c, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- New account: create the profile row.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, phone) values (new.id, new.phone) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row-level security: nobody sees anyone else's data ------------------------
alter table public.profiles       enable row level security;
alter table public.circles        enable row level security;
alter table public.circle_members enable row level security;
alter table public.invites        enable row level security;
alter table public.trust          enable row level security;
alter table public.blocks         enable row level security;
alter table public.reminders      enable row level security;
alter table public.reminder_log   enable row level security;
alter table public.shopping_items enable row level security;
alter table public.push_tokens    enable row level security;

create policy "see connected people" on public.profiles for select using (is_connected(auth.uid(), id));
create policy "edit own profile" on public.profiles for update using (id = auth.uid());

create policy "see my circles" on public.circles for select using (in_circle(id) or created_by = auth.uid());
create policy "make a circle" on public.circles for insert with check (created_by = auth.uid());
create policy "rename my circle" on public.circles for update using (created_by = auth.uid());

create policy "see members" on public.circle_members for select using (in_circle(circle_id));
create policy "add myself to a circle I made" on public.circle_members for insert
  with check (user_id = auth.uid() and exists (select 1 from circles where id = circle_id and created_by = auth.uid()));
create policy "leave a circle" on public.circle_members for delete using (user_id = auth.uid());

create policy "see my invites" on public.invites for select using (created_by = auth.uid());
create policy "make invites" on public.invites for insert with check (created_by = auth.uid() and in_circle(circle_id));
create policy "turn off invites" on public.invites for update using (created_by = auth.uid());

create policy "my trust list" on public.trust for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "my block list" on public.blocks for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "see my reminders" on public.reminders for select using (for_user = auth.uid() or created_by = auth.uid());
create policy "create reminders" on public.reminders for insert with check (true); -- checked in the trigger
create policy "change my reminders" on public.reminders for update using (for_user = auth.uid() or created_by = auth.uid());

create policy "see log" on public.reminder_log for select
  using (exists (select 1 from reminders r where r.id = reminder_id and (r.for_user = auth.uid() or r.created_by = auth.uid())));
create policy "write log" on public.reminder_log for insert
  with check (by_user = auth.uid() and exists (select 1 from reminders r where r.id = reminder_id and (r.for_user = auth.uid() or r.created_by = auth.uid())));

create policy "circle shopping" on public.shopping_items for all using (in_circle(circle_id)) with check (in_circle(circle_id));

create policy "my push tokens" on public.push_tokens for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Live sync for the lists.
alter publication supabase_realtime add table public.reminders, public.reminder_log, public.shopping_items;

-- Let signed-in app users reach the tables (row-level security above still decides which rows).
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on function public.join_with_code(text) to authenticated;
