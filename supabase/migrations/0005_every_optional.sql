-- "Until" reminders no longer need "Every": without it, the reminder rings once at the start
-- and the app shows the window (start to finish).
alter table public.reminders drop constraint if exists reminders_between_check;
alter table public.reminders add constraint reminders_between_check
  check (time_mode = 'once' or (end_time is not null and end_time <> at_time));
