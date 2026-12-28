-- Run this in the SQL Editor of your Supabase project. Running it again is safe.
--
-- How the data is protected:
-- * Names and pictures are encrypted on the phone. The key is only in the share link,
--   after the #, which browsers never send. This database can't read any of it.
-- * Visitors have no access to the tables, only to the functions below, and those need
--   the exact random ID of a list. There is no way to list or search what is stored.
-- * Deleting an item, a picture or a list erases it here right away.

-- Lists that several people edit together
create table if not exists public.live_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 600 and name ~ '^[A-Za-z0-9+/]*={0,2}$'),
  version bigint not null default 0,
  -- Kept for a while as an empty row, so every phone hears that the list is gone
  deleted boolean not null default false,
  used_at timestamptz not null default now()
);
create index if not exists live_lists_used_at on public.live_lists (used_at);

create table if not exists public.live_items (
  list_id uuid not null references public.live_lists (id) on delete cascade,
  id uuid not null,
  name text not null check (char_length(name) <= 600 and name ~ '^[A-Za-z0-9+/]*={0,2}$'),
  picture text check (octet_length(picture) < 600000 and picture ~ '^[A-Za-z0-9+/]+={0,2}$'),
  done boolean not null default false,
  -- An empty row as well, for the same reason
  deleted boolean not null default false,
  created bigint not null,
  version bigint not null,
  picture_version bigint not null,
  primary key (list_id, id)
);

-- Read-only copies from before lists were live. Old links work until they expire.
create table if not exists public.shared_lists (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null check (jsonb_typeof(items) = 'array' and octet_length(items::text) < 1000000),
  created_at timestamptz not null default now()
);

alter table public.live_lists enable row level security;
alter table public.live_items enable row level security;
alter table public.shared_lists enable row level security;
revoke all on public.live_lists, public.live_items, public.shared_lists
  from public, anon, authenticated;

-- Nothing makes unencrypted copies anymore
drop function if exists public.create_shared_list(jsonb);

create or replace function public.get_shared_list(p_id uuid) returns jsonb
language sql security definer set search_path = '' as
$$ select items from public.shared_lists where id = p_id and created_at > now() - interval '30 days' $$;

-- Erases lists nobody opened for 30 days, and old copies after 30 days. The empty row of a
-- deleted list stays for a year, so a phone that was away for long still hears about it.
create or replace function public.delete_expired_lists() returns void
language sql security definer set search_path = '' as $$
  delete from public.shared_lists where created_at < now() - interval '30 days';
  delete from public.live_lists
  where used_at < now() - case when deleted then interval '1 year' else interval '30 days' end;
$$;

-- Creates a list. With an ID it brings back one that was erased because nobody opened it,
-- so that old links work again. An ID that is still in use, or deleted, stays as it is.
drop function if exists public.create_live_list(text);
create or replace function public.create_live_list(
  p_name text,
  p_id uuid default gen_random_uuid()
) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform public.delete_expired_lists();
  -- Enough for a household app; keeps a stranger from filling the database
  if (select count(*) from public.live_lists) >= 5000 then
    raise exception 'TOO_MANY_LISTS';
  end if;
  -- Counting from the clock keeps versions rising, also after a list comes back
  insert into public.live_lists (id, name, version)
  values (p_id, p_name, (extract(epoch from clock_timestamp()) * 1000)::bigint)
  on conflict do nothing;
  return p_id;
end $$;

-- Erases a list with everything in it, for everyone
create or replace function public.delete_live_list(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.live_lists
  set deleted = true, name = '', version = version + 1, used_at = now()
  where id = p_id;
  delete from public.live_items where list_id = p_id;
end $$;

-- Applies the caller's changes and returns everything that changed after p_since.
-- Returns null when the list doesn't exist.
create or replace function public.sync_live_list(
  p_id uuid,
  p_since bigint default 0,
  p_name text default null,
  p_changes jsonb default '[]'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_version bigint;
  v_deleted boolean;
  v_change jsonb;
  v_item uuid;
  v_sent_pictures uuid[] := '{}';
  v_count bigint;
  v_size bigint;
begin
  if jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) > 50 then
    raise exception 'INVALID_CHANGES';
  end if;

  if p_name is null and jsonb_array_length(p_changes) = 0 then
    select name, version, deleted into v_name, v_version, v_deleted
    from public.live_lists where id = p_id;
  else
    -- The lock puts changes from different phones in one order
    select name, version, deleted into v_name, v_version, v_deleted
    from public.live_lists where id = p_id for update;
  end if;
  if not found then
    return null;
  end if;
  if v_deleted then
    return jsonb_build_object('deleted', true);
  end if;

  for v_change in select value from jsonb_array_elements(p_changes) loop
    v_item := (v_change ->> 'id')::uuid;
    v_version := v_version + 1;
    if (v_change ->> 'deleted')::boolean then
      update public.live_items
      set deleted = true, name = '', picture = null, version = v_version
      where list_id = p_id and id = v_item and not deleted;
      continue;
    end if;

    if v_change ? 'picture' then
      v_sent_pictures := v_sent_pictures || v_item;
    end if;
    update public.live_items
    set name = coalesce(v_change ->> 'name', name),
        done = coalesce((v_change ->> 'done')::boolean, done),
        -- Not taken from 'created': apps from before items could be moved send an old one along
        created = coalesce((v_change ->> 'position')::bigint, created),
        picture = case when v_change ? 'picture' then v_change ->> 'picture' else picture end,
        picture_version = case when v_change ? 'picture' then v_version else picture_version end,
        version = v_version
    where list_id = p_id and id = v_item and not deleted;
    -- An item somebody else deleted in the meantime stays deleted
    if not found and v_change ->> 'name' is not null then
      insert into public.live_items (list_id, id, name, picture, done, created, version, picture_version)
      values (
        p_id, v_item, v_change ->> 'name', v_change ->> 'picture',
        coalesce((v_change ->> 'done')::boolean, false),
        coalesce((v_change ->> 'position')::bigint, (v_change ->> 'created')::bigint, 0), v_version, v_version
      )
      on conflict do nothing;
    end if;
  end loop;

  if jsonb_array_length(p_changes) > 0 then
    select count(*) filter (where not deleted), coalesce(sum(octet_length(picture)), 0)
    into v_count, v_size
    from public.live_items where list_id = p_id;
    if v_count > 500 or v_size > 40000000 then
      raise exception 'LIST_FULL';
    end if;
  end if;

  if p_name is not null then
    v_name := p_name;
    v_version := v_version + 1;
  end if;
  update public.live_lists
  set name = v_name, version = v_version, used_at = now()
  where id = p_id and (version <> v_version or used_at < now() - interval '1 day');

  return jsonb_build_object(
    'name', v_name,
    'version', v_version,
    'items', coalesce((
      select jsonb_agg(
        case when i.deleted then jsonb_build_object('id', i.id, 'deleted', true)
        else jsonb_build_object('id', i.id, 'name', i.name, 'done', i.done, 'created', i.created)
          -- Pictures are big: only sent when they are new to the caller
          || case when i.picture_version > p_since and i.id <> all (v_sent_pictures)
             then jsonb_build_object('picture', i.picture) else '{}'::jsonb end
        end order by i.version)
      from public.live_items i
      where i.list_id = p_id and i.version > p_since and not (i.deleted and p_since = 0)
    ), '[]'::jsonb)
  );
end $$;

-- Functions are open to everyone by default, so close them all and open these four
revoke all on function public.delete_expired_lists(), public.get_shared_list(uuid),
  public.create_live_list(text, uuid), public.delete_live_list(uuid),
  public.sync_live_list(uuid, bigint, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.get_shared_list(uuid),
  public.create_live_list(text, uuid), public.delete_live_list(uuid),
  public.sync_live_list(uuid, bigint, text, jsonb) to anon;

-- Clean up every night, also when nobody opens the app
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('shoppie-expired-lists', '17 3 * * *', 'select public.delete_expired_lists()');
  end if;
end $$;
