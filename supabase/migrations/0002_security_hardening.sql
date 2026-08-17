-- Security hardening applied to the production Supabase project after initial schema creation.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

drop policy if exists findings_visible_read on public.findings;
drop policy if exists comments_visible_read on public.comments;
drop policy if exists comments_insert_visible on public.comments;
drop policy if exists patches_visible_read on public.patches;
drop policy if exists verification_events_visible_read on public.verification_events;

create or replace function private.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public, private
as $$
  select exists(
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('moderator','admin')
  );
$$;

create or replace function private.can_read_finding(p_finding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, private
as $$
  select exists(
    select 1
    from public.findings f
    join public.review_challenges c on c.id = f.challenge_id
    where f.id = p_finding_id
      and (
        f.visibility = 'public'
        or f.reviewer_id = (select auth.uid())
        or c.creator_id = (select auth.uid())
        or private.is_moderator()
      )
  );
$$;

revoke all on function private.is_moderator() from public, anon, authenticated;
revoke all on function private.can_read_finding(uuid) from public, anon, authenticated;
grant execute on function private.is_moderator() to anon, authenticated;
grant execute on function private.can_read_finding(uuid) to anon, authenticated;

create policy findings_visible_read on public.findings for select
using (private.can_read_finding(id));
create policy comments_visible_read on public.comments for select
using (private.can_read_finding(finding_id));
create policy comments_insert_visible on public.comments for insert to authenticated
with check (author_id = (select auth.uid()) and private.can_read_finding(finding_id));
create policy patches_visible_read on public.patches for select
using (private.can_read_finding(finding_id));
create policy verification_events_visible_read on public.verification_events for select
using (private.can_read_finding(finding_id));

create or replace function public.apply_finding_transition(
  p_finding_id uuid,
  p_action text,
  p_note text default null,
  p_duplicate_of uuid default null
)
returns void
language plpgsql
security definer set search_path = public, private
as $$
declare
  v_actor uuid := auth.uid();
  v_reviewer uuid;
  v_owner uuid;
  v_challenge uuid;
  v_verdict public.finding_verdict;
  v_resolution public.finding_resolution;
  v_event text;
  v_metadata jsonb := '{}'::jsonb;
  v_duplicate_challenge uuid;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  select f.reviewer_id, c.creator_id, f.challenge_id, f.verdict, f.resolution
    into v_reviewer, v_owner, v_challenge, v_verdict, v_resolution
  from public.findings f join public.review_challenges c on c.id = f.challenge_id
  where f.id = p_finding_id for update;
  if not found then raise exception 'Finding not found'; end if;

  if p_action = 'confirm' then
    if v_verdict = 'pending' and v_actor = v_owner then null;
    elsif v_verdict = 'disputed' and private.is_moderator() then null;
    else raise exception 'Invalid confirm transition'; end if;
    update public.findings set verdict='confirmed', resolution='unresolved', updated_at=now() where id=p_finding_id;
    v_event := 'FINDING_CONFIRMED';
  elsif p_action = 'reject' then
    if nullif(trim(p_note),'') is null then raise exception 'Rejection requires a reason'; end if;
    if v_verdict = 'pending' and v_actor = v_owner then null;
    elsif v_verdict = 'disputed' and private.is_moderator() then null;
    else raise exception 'Invalid reject transition'; end if;
    update public.findings set verdict='rejected', resolution=null, updated_at=now() where id=p_finding_id;
    v_event := 'FINDING_REJECTED';
    v_metadata := jsonb_build_object('note', trim(p_note));
  elsif p_action = 'duplicate' then
    if v_actor <> v_owner or v_verdict <> 'pending' then raise exception 'Invalid duplicate transition'; end if;
    if p_duplicate_of is null or p_duplicate_of = p_finding_id then raise exception 'Original finding required'; end if;
    select challenge_id into v_duplicate_challenge from public.findings where id=p_duplicate_of;
    if v_duplicate_challenge is distinct from v_challenge then raise exception 'Duplicate must belong to same challenge'; end if;
    update public.findings set verdict='duplicate', resolution=null, duplicate_of=p_duplicate_of, updated_at=now() where id=p_finding_id;
    v_event := 'FINDING_DUPLICATE';
    v_metadata := jsonb_build_object('duplicate_of', p_duplicate_of);
  elsif p_action = 'dispute' then
    if v_actor <> v_reviewer or v_verdict <> 'rejected' then raise exception 'Invalid dispute transition'; end if;
    if nullif(trim(p_note),'') is null then raise exception 'Dispute requires a reason'; end if;
    update public.findings set verdict='disputed', resolution=null, updated_at=now() where id=p_finding_id;
    v_event := 'FINDING_DISPUTED';
    v_metadata := jsonb_build_object('note', trim(p_note));
  elsif p_action = 'fixed' then
    if v_actor <> v_owner or v_verdict <> 'confirmed' or v_resolution <> 'unresolved' then raise exception 'Invalid fixed transition'; end if;
    update public.findings set resolution='fixed', updated_at=now() where id=p_finding_id;
    v_event := 'FINDING_FIXED';
  elsif p_action = 'wont_fix' then
    if v_actor <> v_owner or v_verdict <> 'confirmed' or v_resolution <> 'unresolved' then raise exception 'Invalid wont_fix transition'; end if;
    update public.findings set resolution='wont_fix', updated_at=now() where id=p_finding_id;
    v_event := 'FINDING_WONT_FIX';
  else
    raise exception 'Unknown transition action';
  end if;

  insert into public.verification_events (finding_id, reviewer_id, actor_id, event_type, metadata)
  values (p_finding_id, v_reviewer, v_actor, v_event, v_metadata || jsonb_build_object('previous_verdict', v_verdict, 'previous_resolution', v_resolution));
end;
$$;

alter function public.block_verification_event_mutation() set search_path = public;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.submit_finding(uuid, public.finding_category, public.finding_impact, text, text, text, text, text, integer, integer, boolean, text, integer) from public, anon, authenticated;
grant execute on function public.submit_finding(uuid, public.finding_category, public.finding_impact, text, text, text, text, text, integer, integer, boolean, text, integer) to authenticated;
revoke all on function public.apply_finding_transition(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.apply_finding_transition(uuid, text, text, uuid) to authenticated;

drop function if exists public.can_read_finding(uuid);
drop function if exists public.is_moderator();

create index if not exists comments_author_idx on public.comments(author_id);
create index if not exists findings_duplicate_of_idx on public.findings(duplicate_of) where duplicate_of is not null;
create index if not exists product_events_user_idx on public.product_events(user_id);
create index if not exists repositories_created_by_idx on public.repositories(created_by);
create index if not exists review_challenges_repository_idx on public.review_challenges(repository_id);
create index if not exists verification_events_actor_idx on public.verification_events(actor_id) where actor_id is not null;
