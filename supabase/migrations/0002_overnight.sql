-- Allow "Between" windows that run past midnight (e.g. 9 PM to 6 AM for a night shift).
-- An end time earlier than the start time now means "the next day". Start and end can't be equal.
alter table public.reminders drop constraint if exists reminders_check1;
alter table public.reminders add constraint reminders_between_check
  check (time_mode = 'once' or (end_time is not null and end_time <> at_time and every_min is not null));
