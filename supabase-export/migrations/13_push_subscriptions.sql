
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now()
);

create unique index if not exists push_subscriptions_endpoint_key
  on public.push_subscriptions(endpoint);

create index if not exists push_subscriptions_user_id_idx
  on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

-- Each user can see and manage their own subscriptions.
create policy "users read own push subs"
  on public.push_subscriptions for select
  to authenticated
  using (user_id = auth.uid());

create policy "users insert own push subs"
  on public.push_subscriptions for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "users delete own push subs"
  on public.push_subscriptions for delete
  to authenticated
  using (user_id = auth.uid());

create policy "users update own push subs"
  on public.push_subscriptions for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

comment on table public.push_subscriptions is
  'Browser web-push subscriptions keyed by endpoint. One row per (user, device/browser).';
