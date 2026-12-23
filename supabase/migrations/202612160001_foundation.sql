-- First migration for a fresh Supabase project. No browser writes.
begin;
create schema kaya_private;
revoke all on schema kaya_private from public, anon, authenticated;
create table public.lenders(
 id uuid primary key default gen_random_uuid(),
 name text not null,
 gro_details text
);
create table public.memberships(
 lender_id uuid not null references public.lenders,
 user_id uuid not null references auth.users,
 role_name text not null check(role_name in ('field','caller','manager','executive')),
 active boolean not null default true,
 primary key(lender_id,user_id)
);
create table public.cases(
 id uuid primary key default gen_random_uuid(),
 lender_id uuid not null references public.lenders,
 case_ref uuid not null default gen_random_uuid() unique,
 owner_id uuid,
 city text not null,
 outstanding_paise bigint not null check(outstanding_paise>=0),
 dpd integer check(dpd>=0),
 npa_locked boolean not null default false,
 hold text check(hold in ('Dispute','Hardship')),
 version bigint not null default 0,
 unique(lender_id,id),
 foreign key (lender_id,owner_id) references public.memberships(lender_id,user_id)
);
create index case_owner on public.cases(lender_id,owner_id);
-- Keep raw loan identifiers and bureau inputs outside the client API.
create table kaya_private.loan_inputs(
 lender_id uuid not null,
 case_id uuid not null unique,
 loan_number text not null check(length(trim(loan_number))>0 and trim(loan_number)=loan_number),
 delays integer check(delays>=0),
 cibil integer check(cibil between 300 and 900),
 outstanding_ratio numeric check(outstanding_ratio between 0 and 1),
 broken_promises integer check(broken_promises>=0),
 age_months integer check(age_months>=0),
 primary key(lender_id,loan_number),
 foreign key(lender_id,case_id) references public.cases(lender_id,id)
);
create table kaya_private.proposals(
 id uuid primary key default gen_random_uuid(),
 lender_id uuid not null,
 author uuid not null,
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)>0),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 decision text check(decision in ('approved','rejected')),
 reviewer uuid,
 unique(lender_id,id),
 foreign key(lender_id,author) references public.memberships(lender_id,user_id),
 foreign key(lender_id,reviewer) references public.memberships(lender_id,user_id)
);
create table kaya_private.audit_events(
 id bigint generated always as identity primary key,
 lender_id uuid not null,
 case_id uuid not null,
 actor uuid not null,
 proposal_id uuid,
 event_type text not null,
 payload jsonb not null default '{}',
 occurred_at timestamptz not null default clock_timestamp(),
 foreign key(lender_id,case_id) references public.cases(lender_id,id),
 foreign key(lender_id,actor) references public.memberships(lender_id,user_id),
 foreign key(lender_id,proposal_id) references kaya_private.proposals(lender_id,id)
);
create index case_history on kaya_private.audit_events(lender_id,case_id,id);
create function kaya_private.reject_changes() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Audit events are append-only'; end;
$$;
create trigger immutable_audit before update or delete or truncate on kaya_private.audit_events
 for each statement execute function kaya_private.reject_changes();
alter table public.lenders enable row level security;
alter table public.memberships enable row level security;
alter table public.cases enable row level security;
revoke all on public.lenders,public.memberships,public.cases from public,anon,authenticated;
grant select on public.lenders,public.memberships,public.cases to authenticated;
create policy own_membership on public.memberships for select to authenticated using (user_id=(select auth.uid()) and active);
create policy own_lender on public.lenders for select to authenticated using (
 exists(select 1 from public.memberships m where m.lender_id=lenders.id and m.user_id=(select auth.uid()) and active));
create policy allowed_cases on public.cases for select to authenticated using (
 exists(select 1 from public.memberships m where m.lender_id=cases.lender_id and m.user_id=(select auth.uid()) and active
 and (m.role_name in ('manager','executive') or (m.role_name in ('caller','field') and cases.owner_id=m.user_id))));
revoke all on all tables in schema kaya_private from public,anon,authenticated;
alter table kaya_private.loan_inputs enable row level security;
alter table kaya_private.proposals enable row level security;
alter table kaya_private.audit_events enable row level security;
commit;
