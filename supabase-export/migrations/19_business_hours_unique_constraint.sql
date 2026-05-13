
-- One row per (business, day_of_week). Lets us upsert cleanly.
create unique index if not exists business_hours_business_day_unique
  on public.business_hours(business_id, day_of_week);
