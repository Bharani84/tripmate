-- "Until" can end on a later day: a one-off reminder that runs from start_date/at_time to end_date/end_time.
alter table public.reminders add column if not exists end_date date;
alter table public.reminders drop constraint if exists reminders_end_date_check;
alter table public.reminders add constraint reminders_end_date_check check (end_date is null or end_date >= start_date);
