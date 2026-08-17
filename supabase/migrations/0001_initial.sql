-- Git4Vibes MVP V1
-- Publish → Review → Verify → Improve → Reputation

create extension if not exists pgcrypto;

create type public.user_role as enum ('user','moderator','admin');
create type public.challenge_target_type as enum ('commit','pull_request');
create type public.challenge_status as enum ('open','closed');
create type public.finding_category as enum ('correctness','security','reliability','performance','architecture','other');
create type public.finding_impact as enum ('low','medium','high','critical');
create type public.finding_verdict as enum ('pending','confirmed','rejected','duplicate','disputed');
create type public.finding_resolution as enum ('unresolved','fixed','wont_fix');
create type public.finding_visibility as enum ('public','restricted');
create type public.patch_status as enum ('linked','merged','closed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  github_id bigint,
  github_username text not null,
  avatar_url text,
  role public.user_role not null default 'user',
  created_at timestamptz not null default now()
);
create unique index profiles_github_username_lower_idx on public.profiles (lower(github_username));
create unique index profiles_github_id_idx on public.profiles (github_id) where github_id is not null;

create table public.repositories (
  id uuid primary key default gen_random_uuid(),
  github_repo_id bigint not null unique,
  github_owner_login text not null,
  github_name text not null,
  github_url text not null,
  default_branch text not null,
  primary_language text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.review_challenges (
  id uuid primary key default gen_random_uuid(),
  repository_id uuid not null references public.repositories(id),
  creator_id uuid not null references public.profiles(id),
  target_type public.challenge_target_type not null,
  target_sha text not null check (char_length(target_sha) between 7 and 64),
  pull_request_number integer check (pull_request_number is null or pull_request_number > 0),
  title text not null check (char_length(title) between 1 and 120),
  context text not null check (char_length(context) between 1 and 1800),
  requested_focus text,
  technology_tags text[] not null default '{}',
  ai_tools text[] not null default '{}',
  status public.challenge_status not null default 'open',
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  constraint review_target_consistency check (
    (target_type='pull_request' and pull_request_number is not null)
    or (target_type='commit' and pull_request_number is null)
  )
);
create index review_challenges_status_created_idx on public.review_challenges(status, created_at desc);

create table public.findings (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.review_challenges(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id),
  category public.finding_category not null,
  impact public.finding_impact not null,
  title text not null check (char_length(title) between 1 and 160),
  description text not null check (char_length(description) between 1 and 5000),
  evidence text not null check (char_length(evidence) between 1 and 5000),
  suggested_solution text check (suggested_solution is null or char_length(suggested_solution) <= 5000),
  file_path text,
  line_start integer check (line_start is null or line_start > 0),
  line_end integer check (line_end is null or line_end > 0),
  repository_wide boolean not null default false,
  verdict public.finding_verdict not null default 'pending',
  resolution public.finding_resolution,
  visibility public.finding_visibility not null default 'public',
  duplicate_of uuid references public.findings(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint finding_location_check check (repository_wide=true or file_path is not null),
  constraint finding_line_range_check check (line_end is null or line_start is not null),
  constraint finding_resolution_check check (
    (verdict='confirmed' and resolution is not null)
    or (verdict<>'confirmed' and resolution is null)
  )
);
create index findings_challenge_created_idx on public.findings(challenge_id, created_at desc);
create index findings_reviewer_idx on public.findings(reviewer_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null references public.findings(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table public.patches (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null references public.findings(id) on delete cascade,
  github_pr_url text not null,
  github_pr_number integer,
  status public.patch_status not null default 'linked',
  merged_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.verification_events (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null references public.findings(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id),
  actor_id uuid references public.profiles(id),
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index verification_events_finding_created_idx on public.verification_events(finding_id, created_at);
create index verification_events_reviewer_idx on public.verification_events(reviewer_id, created_at);

create table public.product_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  event_name text not null check (event_name in ('USER_SIGNED_UP','CHALLENGE_CREATED','CHALLENGE_VIEWED','FINDING_SUBMITTED','FINDING_CONFIRMED','FINDING_REJECTED','FINDING_FIXED','CHALLENGE_CLOSED')),
  entity_type text,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer set search_path=public
as $$
begin
  insert into public.profiles(id, github_id, github_username, avatar_url)
  values (
    new.id,
    nullif(new.raw_user_meta_data->>'provider_id','')::bigint,
    coalesce(nullif(new.raw_user_meta_data->>'user_name',''), nullif(new.raw_user_meta_data->>'preferred_username',''), split_part(coalesce(new.email,new.id::text),'@',1)),
    new.raw_user_meta_data->>'avatar_url'
  ) on conflict(id) do nothing;
  insert into public.product_events(user_id,event_name,entity_type,entity_id)
  values(new.id,'USER_SIGNED_UP','profile',new.id::text);
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_auth_user();

create or replace function public.is_moderator()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role in ('moderator','admin')); $$;

create or replace function public.can_read_finding(p_finding_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$
  select exists(
    select 1 from public.findings f
    join public.review_challenges c on c.id=f.challenge_id
    where f.id=p_finding_id
      and (f.visibility='public' or f.reviewer_id=auth.uid() or c.creator_id=auth.uid() or public.is_moderator())
  );
$$;

create or replace function public.submit_finding(
  p_challenge_id uuid,
  p_category public.finding_category,
  p_impact public.finding_impact,
  p_title text,
  p_description text,
  p_evidence text,
  p_suggested_solution text default null,
  p_file_path text default null,
  p_line_start integer default null,
  p_line_end integer default null,
  p_repository_wide boolean default false,
  p_patch_url text default null,
  p_patch_number integer default null
)
returns uuid language plpgsql security definer set search_path=public
as $$
declare
  v_actor uuid:=auth.uid();
  v_owner uuid;
  v_status public.challenge_status;
  v_id uuid;
  v_visibility public.finding_visibility;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  select creator_id,status into v_owner,v_status from public.review_challenges where id=p_challenge_id;
  if not found then raise exception 'Challenge not found'; end if;
  if v_owner=v_actor then raise exception 'Self-review is not allowed'; end if;
  if v_status<>'open' then raise exception 'Challenge is closed'; end if;
  if not p_repository_wide and nullif(trim(p_file_path),'') is null then raise exception 'File path required unless repository-wide'; end if;
  v_visibility:=case when p_category='security' then 'restricted'::public.finding_visibility else 'public'::public.finding_visibility end;

  insert into public.findings(challenge_id,reviewer_id,category,impact,title,description,evidence,suggested_solution,file_path,line_start,line_end,repository_wide,visibility)
  values(p_challenge_id,v_actor,p_category,p_impact,trim(p_title),trim(p_description),trim(p_evidence),nullif(trim(p_suggested_solution),''),nullif(trim(p_file_path),''),p_line_start,p_line_end,p_repository_wide,v_visibility)
  returning id into v_id;

  insert into public.verification_events(finding_id,reviewer_id,actor_id,event_type) values(v_id,v_actor,v_actor,'FINDING_SUBMITTED');
  if nullif(trim(p_patch_url),'') is not null then
    insert into public.patches(finding_id,github_pr_url,github_pr_number) values(v_id,trim(p_patch_url),p_patch_number);
    insert into public.verification_events(finding_id,reviewer_id,actor_id,event_type,metadata)
    values(v_id,v_actor,v_actor,'PATCH_LINKED',jsonb_build_object('url',trim(p_patch_url),'number',p_patch_number));
  end if;
  return v_id;
end;
$$;

create or replace function public.apply_finding_transition(p_finding_id uuid,p_action text,p_note text default null,p_duplicate_of uuid default null)
returns void language plpgsql security definer set search_path=public
as $$
declare
  v_actor uuid:=auth.uid(); v_reviewer uuid; v_owner uuid; v_challenge uuid;
  v_verdict public.finding_verdict; v_resolution public.finding_resolution;
  v_event text; v_metadata jsonb:='{}'::jsonb; v_dup_challenge uuid;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  select f.reviewer_id,c.creator_id,f.challenge_id,f.verdict,f.resolution
  into v_reviewer,v_owner,v_challenge,v_verdict,v_resolution
  from public.findings f join public.review_challenges c on c.id=f.challenge_id
  where f.id=p_finding_id for update;
  if not found then raise exception 'Finding not found'; end if;

  if p_action='confirm' then
    if not ((v_verdict='pending' and v_actor=v_owner) or (v_verdict='disputed' and public.is_moderator())) then raise exception 'Invalid confirm transition'; end if;
    update public.findings set verdict='confirmed',resolution='unresolved',updated_at=now() where id=p_finding_id;
    v_event:='FINDING_CONFIRMED';
  elsif p_action='reject' then
    if nullif(trim(p_note),'') is null then raise exception 'Rejection requires a reason'; end if;
    if not ((v_verdict='pending' and v_actor=v_owner) or (v_verdict='disputed' and public.is_moderator())) then raise exception 'Invalid reject transition'; end if;
    update public.findings set verdict='rejected',resolution=null,updated_at=now() where id=p_finding_id;
    v_event:='FINDING_REJECTED'; v_metadata:=jsonb_build_object('note',trim(p_note));
  elsif p_action='duplicate' then
    if v_actor<>v_owner or v_verdict<>'pending' then raise exception 'Invalid duplicate transition'; end if;
    if p_duplicate_of is null or p_duplicate_of=p_finding_id then raise exception 'Original finding required'; end if;
    select challenge_id into v_dup_challenge from public.findings where id=p_duplicate_of;
    if v_dup_challenge is distinct from v_challenge then raise exception 'Duplicate must belong to same challenge'; end if;
    update public.findings set verdict='duplicate',resolution=null,duplicate_of=p_duplicate_of,updated_at=now() where id=p_finding_id;
    v_event:='FINDING_DUPLICATE'; v_metadata:=jsonb_build_object('duplicate_of',p_duplicate_of);
  elsif p_action='dispute' then
    if v_actor<>v_reviewer or v_verdict<>'rejected' then raise exception 'Invalid dispute transition'; end if;
    if nullif(trim(p_note),'') is null then raise exception 'Dispute requires a reason'; end if;
    update public.findings set verdict='disputed',resolution=null,updated_at=now() where id=p_finding_id;
    v_event:='FINDING_DISPUTED'; v_metadata:=jsonb_build_object('note',trim(p_note));
  elsif p_action='fixed' then
    if v_actor<>v_owner or v_verdict<>'confirmed' or v_resolution<>'unresolved' then raise exception 'Invalid fixed transition'; end if;
    update public.findings set resolution='fixed',updated_at=now() where id=p_finding_id; v_event:='FINDING_FIXED';
  elsif p_action='wont_fix' then
    if v_actor<>v_owner or v_verdict<>'confirmed' or v_resolution<>'unresolved' then raise exception 'Invalid wont_fix transition'; end if;
    update public.findings set resolution='wont_fix',updated_at=now() where id=p_finding_id; v_event:='FINDING_WONT_FIX';
  else raise exception 'Unknown transition action';
  end if;

  insert into public.verification_events(finding_id,reviewer_id,actor_id,event_type,metadata)
  values(p_finding_id,v_reviewer,v_actor,v_event,v_metadata || jsonb_build_object('previous_verdict',v_verdict,'previous_resolution',v_resolution));
end;
$$;

create or replace function public.block_verification_event_mutation()
returns trigger language plpgsql as $$ begin raise exception 'verification_events is append-only'; end; $$;
create trigger verification_events_no_update before update or delete on public.verification_events for each row execute function public.block_verification_event_mutation();

alter table public.profiles enable row level security;
alter table public.repositories enable row level security;
alter table public.review_challenges enable row level security;
alter table public.findings enable row level security;
alter table public.comments enable row level security;
alter table public.patches enable row level security;
alter table public.verification_events enable row level security;
alter table public.product_events enable row level security;

create policy profiles_public_read on public.profiles for select using(true);
create policy repositories_public_read on public.repositories for select using(true);
create policy challenges_public_read on public.review_challenges for select using(true);
create policy findings_visible_read on public.findings for select using(public.can_read_finding(id));
create policy comments_visible_read on public.comments for select using(public.can_read_finding(finding_id));
create policy comments_insert_visible on public.comments for insert to authenticated with check(author_id=auth.uid() and public.can_read_finding(finding_id));
create policy patches_visible_read on public.patches for select using(public.can_read_finding(finding_id));
create policy verification_events_visible_read on public.verification_events for select using(public.can_read_finding(finding_id));
create policy product_events_insert_own on public.product_events for insert to authenticated with check(user_id=auth.uid());

revoke all on function public.submit_finding(uuid,public.finding_category,public.finding_impact,text,text,text,text,text,integer,integer,boolean,text,integer) from public;
grant execute on function public.submit_finding(uuid,public.finding_category,public.finding_impact,text,text,text,text,text,integer,integer,boolean,text,integer) to authenticated;
revoke all on function public.apply_finding_transition(uuid,text,text,uuid) from public;
grant execute on function public.apply_finding_transition(uuid,text,text,uuid) to authenticated;
