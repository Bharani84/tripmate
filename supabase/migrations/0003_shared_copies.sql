-- A reminder sent to several people is one copy per person.
-- Let everyone on it see (and tick) the other copies, not just the person who set it up.
create or replace function public.shares_reminder(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from reminders a join reminders b
      on b.created_by = a.created_by and b.title = a.title and b.start_date = a.start_date
     and b.all_day = a.all_day and b.at_time is not distinct from a.at_time
     and b.end_time is not distinct from a.end_time and b.every_min is not distinct from a.every_min
     and b.repeat = a.repeat and b.repeat_days = a.repeat_days
    where a.id = rid and b.for_user = auth.uid() and b.deleted_at is null and b.status <> 'declined');
$$;
grant execute on function public.shares_reminder(uuid) to authenticated;

drop policy if exists "see shared copies" on public.reminders;
create policy "see shared copies" on public.reminders for select using (public.shares_reminder(id));

drop policy if exists "see log" on public.reminder_log;
create policy "see log" on public.reminder_log for select
  using (exists (select 1 from reminders r where r.id = reminder_id and (r.for_user = auth.uid() or r.created_by = auth.uid() or public.shares_reminder(r.id))));
drop policy if exists "write log" on public.reminder_log;
create policy "write log" on public.reminder_log for insert
  with check (by_user = auth.uid() and exists (select 1 from reminders r where r.id = reminder_id and (r.for_user = auth.uid() or r.created_by = auth.uid() or public.shares_reminder(r.id))));
