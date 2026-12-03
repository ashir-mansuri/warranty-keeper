-- Warranty Keeper: database setup for the online features.
-- How to use: Supabase > SQL Editor > New query > paste ALL of this > Run.
-- It is safe to run again later (for example after an update).

create extension if not exists pgcrypto;

-- ---------- tables ----------

-- a home that family members share
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Home',
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- who is in which home
create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

-- the items (bills and photos are kept in Storage, not here)
create table if not exists public.items (
  household_id uuid not null references public.households (id) on delete cascade,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  client_updated bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (household_id, id)
);

-- phones and computers that want reminders
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  keys jsonb not null,
  tz text not null default 'UTC',
  created_at timestamptz not null default now()
);

-- private key for the Gmail script
create table if not exists public.email_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now()
);

-- bills that arrived by email, waiting to be added
create table if not exists public.inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  message_id text not null,
  subject text,
  sender text,
  body text,
  files jsonb not null default '[]'::jsonb,
  received_at timestamptz not null default now(),
  unique (user_id, message_id)
);

-- used only by the server functions
create table if not exists public.sent_reminders (
  key text primary key,
  sent_at timestamptz not null default now()
);

create index if not exists items_household_idx on public.items (household_id);
create index if not exists members_user_idx on public.household_members (user_id);

-- ---------- helpers ----------

create or replace function public.is_member(hid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members m where m.household_id = hid and m.user_id = auth.uid());
$$;

create or replace function public.is_member_path(folder text)
returns boolean language plpgsql stable security definer set search_path = public as $$
begin
  return public.is_member(folder::uuid);
exception when others then
  return false;
end $$;

create or replace function public.touch_item()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
  for each row execute function public.touch_item();

create or replace function public.create_household(p_name text, p_display text)
returns public.households language plpgsql security definer set search_path = public as $$
declare h public.households;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  insert into public.households (name, created_by)
    values (coalesce(nullif(trim(p_name), ''), 'Home'), auth.uid()) returning * into h;
  insert into public.household_members (household_id, user_id, display_name, role)
    values (h.id, auth.uid(), nullif(trim(p_display), ''), 'owner');
  return h;
end $$;

create or replace function public.join_household(p_code text, p_display text)
returns public.households language plpgsql security definer set search_path = public as $$
declare h public.households;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into h from public.households where join_code = upper(trim(p_code));
  if not found then raise exception 'No home found with that code. Check it and try again.'; end if;
  insert into public.household_members (household_id, user_id, display_name)
    values (h.id, auth.uid(), nullif(trim(p_display), ''))
    on conflict (household_id, user_id) do update set display_name = coalesce(excluded.display_name, public.household_members.display_name);
  return h;
end $$;

create or replace function public.new_join_code(p_household uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from public.household_members
                 where household_id = p_household and user_id = auth.uid() and role = 'owner') then
    raise exception 'Only the person who started the home can change the code';
  end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  update public.households set join_code = c where id = p_household;
  return c;
end $$;

create or replace function public.email_token()
returns text language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select token into t from public.email_tokens where user_id = auth.uid();
  if t is null then
    t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.email_tokens (user_id, token) values (auth.uid(), t);
  end if;
  return t;
end $$;

-- ---------- who can see and change what ----------

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.items enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.email_tokens enable row level security;
alter table public.inbox enable row level security;
alter table public.sent_reminders enable row level security;

drop policy if exists "members read homes" on public.households;
create policy "members read homes" on public.households for select to authenticated using (public.is_member(id));
drop policy if exists "members rename homes" on public.households;
create policy "members rename homes" on public.households for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists "members see members" on public.household_members;
create policy "members see members" on public.household_members for select to authenticated using (public.is_member(household_id));
drop policy if exists "change own name" on public.household_members;
create policy "change own name" on public.household_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "leave a home" on public.household_members;
create policy "leave a home" on public.household_members for delete to authenticated using (user_id = auth.uid());

drop policy if exists "members read items" on public.items;
create policy "members read items" on public.items for select to authenticated using (public.is_member(household_id));
drop policy if exists "members add items" on public.items;
create policy "members add items" on public.items for insert to authenticated with check (public.is_member(household_id));
drop policy if exists "members change items" on public.items;
create policy "members change items" on public.items for update to authenticated using (public.is_member(household_id)) with check (public.is_member(household_id));

drop policy if exists "own reminders" on public.push_subscriptions;
create policy "own reminders" on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own email key" on public.email_tokens;
create policy "own email key" on public.email_tokens for select to authenticated using (user_id = auth.uid());
drop policy if exists "remove own email key" on public.email_tokens;
create policy "remove own email key" on public.email_tokens for delete to authenticated using (user_id = auth.uid());

drop policy if exists "own inbox" on public.inbox;
create policy "own inbox" on public.inbox for select to authenticated using (user_id = auth.uid());
drop policy if exists "clear own inbox" on public.inbox;
create policy "clear own inbox" on public.inbox for delete to authenticated using (user_id = auth.uid());

-- newer Supabase projects need these grants before the app can reach the tables
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.households, public.household_members, public.items,
  public.push_subscriptions, public.email_tokens, public.inbox to authenticated;
grant all on public.households, public.household_members, public.items, public.push_subscriptions,
  public.email_tokens, public.inbox, public.sent_reminders to service_role;
grant execute on function public.is_member(uuid), public.is_member_path(text), public.create_household(text, text),
  public.join_household(text, text), public.new_join_code(uuid), public.email_token() to authenticated;

-- live updates when someone else in the home makes a change
do $$
begin
  alter publication supabase_realtime add table public.items;
exception when duplicate_object then null;
          when undefined_object then null;
end $$;

-- ---------- file storage ----------

insert into storage.buckets (id, name, public, file_size_limit)
  values ('bills', 'bills', false, 20971520) on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit)
  values ('inbox', 'inbox', false, 20971520) on conflict (id) do nothing;

drop policy if exists "home members read files" on storage.objects;
create policy "home members read files" on storage.objects for select to authenticated
  using (bucket_id = 'bills' and public.is_member_path((storage.foldername(name))[1]));
drop policy if exists "home members add files" on storage.objects;
create policy "home members add files" on storage.objects for insert to authenticated
  with check (bucket_id = 'bills' and public.is_member_path((storage.foldername(name))[1]));
drop policy if exists "home members replace files" on storage.objects;
create policy "home members replace files" on storage.objects for update to authenticated
  using (bucket_id = 'bills' and public.is_member_path((storage.foldername(name))[1]))
  with check (bucket_id = 'bills' and public.is_member_path((storage.foldername(name))[1]));
drop policy if exists "home members remove files" on storage.objects;
create policy "home members remove files" on storage.objects for delete to authenticated
  using (bucket_id = 'bills' and public.is_member_path((storage.foldername(name))[1]));

drop policy if exists "read own emailed files" on storage.objects;
create policy "read own emailed files" on storage.objects for select to authenticated
  using (bucket_id = 'inbox' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "remove own emailed files" on storage.objects;
create policy "remove own emailed files" on storage.objects for delete to authenticated
  using (bucket_id = 'inbox' and (storage.foldername(name))[1] = auth.uid()::text);
