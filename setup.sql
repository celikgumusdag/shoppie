create table if not exists public.shared_lists (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null check (jsonb_typeof(items) = 'array' and octet_length(items::text) < 1000000),
  created_at timestamptz not null default now()
);
-- No direct table access: lists can only be created, or read by their exact ID
alter table public.shared_lists enable row level security;
revoke all on public.shared_lists from anon, authenticated;

create or replace function public.create_shared_list(p_items jsonb) returns uuid
language sql security definer set search_path = '' as
$$ insert into public.shared_lists (items) values (p_items) returning id $$;

create or replace function public.get_shared_list(p_id uuid) returns jsonb
language sql security definer set search_path = '' as
$$ select items from public.shared_lists where id = p_id and created_at > now() - interval '30 days' $$;

grant execute on function public.create_shared_list(jsonb), public.get_shared_list(uuid) to anon;
