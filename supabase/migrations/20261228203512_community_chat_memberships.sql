-- Shared, authenticated community rooms. No billing or verification self-service.
create table public.community_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro','ultra')),
  verified boolean not null default false
);
alter table public.community_memberships enable row level security;
revoke all on public.community_memberships from public, anon, authenticated;
grant select on public.community_memberships to authenticated;
create policy community_memberships_read on public.community_memberships for select to authenticated
  using ((select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

create table public.community_messages (
  id uuid primary key default gen_random_uuid(),
  room text not null check (room in ('general','help','squad')),
  sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null default 'Streamer' check (char_length(nickname) between 1 and 32),
  body text not null,
  removed boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  constraint community_message_body check (
    (removed and body = '') or
    (not removed and char_length(body) between 1 and 500 and body ~ '[^[:space:]]')
  )
);
create index community_messages_room_time_idx on public.community_messages(room, created_at desc, id desc);
create index community_messages_sender_time_idx on public.community_messages(sender_id, created_at desc);
alter table public.community_messages enable row level security;
revoke all on public.community_messages from public, anon, authenticated;
grant select on public.community_messages to authenticated;
grant insert (id,room,body) on public.community_messages to authenticated;
grant update (removed) on public.community_messages to authenticated;
create policy community_read on public.community_messages for select to authenticated
  using ((select auth.uid()) is not null and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy community_send on public.community_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and not removed and (select auth.jwt()->>'is_anonymous') is distinct from 'true');
create policy community_remove_own on public.community_messages for update to authenticated
  using (sender_id = (select auth.uid()) and not removed and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
  with check (sender_id = (select auth.uid()) and removed and (select auth.jwt()->>'is_anonymous') is distinct from 'true');

-- INVOKER: RLS applies. The advisory lock serializes posts from the same user.
-- Removed messages retain the timestamp, so deleting a post cannot evade cooldown.
create function public.community_prepare_message() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  now_at timestamptz;
  profile_name text;
begin
  if auth.uid() is null or new.sender_id is distinct from auth.uid() then
    raise exception 'Invalid community account' using errcode='42501';
  end if;
  if TG_OP = 'UPDATE' then
    if old.removed or not new.removed then
      raise exception 'Only removal is allowed' using errcode='42501';
    end if;
    new.body := '';
    return new;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.sender_id::text, 617));
  now_at := pg_catalog.clock_timestamp();
  if exists (select 1 from public.community_messages where sender_id=new.sender_id and created_at > now_at - interval '2 seconds')
     or (select count(*) from public.community_messages where sender_id=new.sender_id and created_at > now_at - interval '1 minute') >= 15 then
    raise exception 'Community rate limit' using errcode='P0001';
  end if;
  profile_name := pg_catalog.btrim(pg_catalog.regexp_replace(coalesce(auth.jwt()->'user_metadata'->>'display_name',''), '[[:cntrl:]]', '', 'g'));
  if profile_name = '' then profile_name := 'Streamer'; end if;
  new.nickname := pg_catalog.left(profile_name,32);
  new.body := pg_catalog.btrim(new.body);
  new.created_at := now_at;
  return new;
end;
$$;
revoke all on function public.community_prepare_message() from public, anon, authenticated;
create trigger community_prepare_message_before_write before insert or update of removed on public.community_messages
for each row execute function public.community_prepare_message();

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.community_messages(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','privacy','other')),
  created_at timestamptz not null default clock_timestamp(),
  unique (reporter_id,message_id)
);
create index community_reports_message_idx on public.community_reports(message_id);
alter table public.community_reports enable row level security;
revoke all on public.community_reports from public, anon, authenticated;
grant insert (message_id,reason) on public.community_reports to authenticated;
create policy community_report_send on public.community_reports for insert to authenticated
  with check (reporter_id=(select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
    and exists(select 1 from public.community_messages m where m.id=message_id and m.sender_id<>reporter_id and not m.removed));

-- Only messages need Realtime; membership status is refreshed with the history.
alter publication supabase_realtime add table public.community_messages;
