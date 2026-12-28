alter policy community_memberships_read on public.community_memberships
  using ((select auth.uid()) is not null and ((select auth.jwt())->>'is_anonymous') is distinct from 'true');
alter policy community_read on public.community_messages
  using ((select auth.uid()) is not null and ((select auth.jwt())->>'is_anonymous') is distinct from 'true');
alter policy community_send on public.community_messages
  with check (sender_id = (select auth.uid()) and not removed and ((select auth.jwt())->>'is_anonymous') is distinct from 'true');
alter policy community_remove_own on public.community_messages
  using (sender_id = (select auth.uid()) and not removed and ((select auth.jwt())->>'is_anonymous') is distinct from 'true')
  with check (sender_id = (select auth.uid()) and removed and ((select auth.jwt())->>'is_anonymous') is distinct from 'true');
alter policy community_report_send on public.community_reports
  with check (reporter_id=(select auth.uid()) and ((select auth.jwt())->>'is_anonymous') is distinct from 'true'
    and exists(select 1 from public.community_messages m where m.id=message_id and m.sender_id<>reporter_id and not m.removed));
