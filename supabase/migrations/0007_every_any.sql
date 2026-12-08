-- "Every" can be any gap: minutes, hours or days (e.g. every 4 hours on a trip, every 2 days for a month).
alter table public.reminders drop constraint if exists reminders_every_min_check;
alter table public.reminders add constraint reminders_every_min_check check (every_min is null or every_min between 5 and 525600);
