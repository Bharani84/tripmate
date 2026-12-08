-- Link the copies of one reminder sent to several people with a shared group id.
-- Before this, copies were matched by title, time and repeat, so two separate reminders that
-- looked the same were merged, and a half-finished edit split one reminder into two.
alter table public.reminders add column if not exists group_id uuid;
create index if not exists reminders_group_id_idx on public.reminders (group_id);

-- Existing reminders: copies that match exactly (same maker, title, day, time and repeat) become one group.
update public.reminders r set group_id = g.gid
from (
  select id, first_value(id) over (
    partition by created_by, title, start_date, all_day, at_time, end_time, every_min, repeat, repeat_days
    order by created_at, id) as gid
  from public.reminders
) g
where r.id = g.id and r.group_id is null;

-- Everyone on a reminder can see (and tick) the other copies of the same group.
-- Rows without a group id (made by an old version of the app) still match the old way.
create or replace function public.shares_reminder(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from reminders a join reminders b
      on case when a.group_id is not null and b.group_id is not null then b.group_id = a.group_id
         else b.created_by = a.created_by and b.title = a.title and b.start_date = a.start_date
          and b.all_day = a.all_day and b.at_time is not distinct from a.at_time
          and b.end_time is not distinct from a.end_time and b.every_min is not distinct from a.every_min
          and b.repeat = a.repeat and b.repeat_days = a.repeat_days end
    where a.id = rid and b.for_user = auth.uid() and b.deleted_at is null and b.status <> 'declined');
$$;
grant execute on function public.shares_reminder(uuid) to authenticated;

-- Nobody can move a copy into someone else's group after it is made.
create or replace function public.reminder_keep_group() returns trigger
language plpgsql as $$
begin
  if old.group_id is not null then new.group_id := old.group_id; end if;
  return new;
end $$;
drop trigger if exists reminders_keep_group on public.reminders;
create trigger reminders_keep_group before update on public.reminders
  for each row execute function public.reminder_keep_group();
