-- Source adapters write only verified changes. No client write access.
create table kaya_private.case_facts (
 lender_id uuid not null, case_id uuid not null, effective_at timestamptz not null,
 kind text not null check(kind in ('opened','closed','accepted','ended','delivered','reply','balance','coverage')),
 arrears_paise bigint check(arrears_paise>=0), outstanding_paise bigint check(outstanding_paise>=0),
 -- Full month receipt coverage is attested separately from agreement and reply feeds.
 primary key(lender_id,case_id,kind,effective_at),
 foreign key(lender_id,case_id) references public.cases(lender_id,id),
 check(kind<>'balance' or (arrears_paise is not null and outstanding_paise is not null))
);
create table kaya_private.postings (
 lender_id uuid not null, case_id uuid not null, receipt uuid not null, posted date not null,
 paise bigint not null check(paise>0), reversal_of uuid,
 primary key(lender_id,receipt), unique(lender_id,case_id,receipt),
 foreign key(lender_id,case_id) references public.cases(lender_id,id),
 foreign key(lender_id,case_id,reversal_of) references kaya_private.postings(lender_id,case_id,receipt),
 check(receipt is distinct from reversal_of)
);
alter table kaya_private.case_facts enable row level security;
alter table kaya_private.postings enable row level security;
revoke all on kaya_private.postings,kaya_private.case_facts from public,anon,authenticated;
create function kaya_private.check_reversal() returns trigger language plpgsql set search_path='' as $$
declare original kaya_private.postings;
begin
 if new.reversal_of is not null then
  select * into strict original from kaya_private.postings where lender_id=new.lender_id and case_id=new.case_id and receipt=new.reversal_of for update;
  if original.reversal_of is not null or original.posted>new.posted or original.paise<new.paise+(select coalesce(sum(paise),0) from kaya_private.postings where lender_id=new.lender_id and reversal_of=new.reversal_of) then raise exception 'Invalid reversal'; end if;
 end if;
 return new;
end $$;
create trigger validate_reversal before insert on kaya_private.postings for each row execute function kaya_private.check_reversal();

create function kaya_private.answer_data(t uuid,k uuid) returns jsonb language sql stable set search_path='' as $$
 with f as (select * from kaya_private.case_facts where lender_id=t and case_id=k and effective_at<=now())
 select jsonb_build_object(
 'open',(select kind='opened' from f where kind in ('opened','closed') order by effective_at desc,kind limit 1),
 'agreement',(select kind='accepted' from f where kind in ('accepted','ended') order by effective_at desc,kind desc limit 1),
 'awaiting',(select kind='delivered' from f where kind in ('delivered','reply') order by effective_at desc,kind desc limit 1),
 'arrears',(select arrears_paise/100.0 from f where kind='balance' order by effective_at desc limit 1),
 'coverage',(select jsonb_agg(to_char(effective_at at time zone 'Asia/Kolkata','YYYY-MM')) from f where kind='coverage'),
 'payments',(select jsonb_agg(jsonb_build_object('receipt',receipt,'date',posted,'amount',case when reversal_of is null then paise else -paise end/100.0,'reversal',reversal_of) order by posted,receipt)
 from kaya_private.postings where lender_id=t and case_id=k and posted<=(now() at time zone 'Asia/Kolkata')::date))
$$;
revoke all on function kaya_private.answer_data(uuid,uuid), kaya_private.check_reversal() from public,anon,authenticated;
-- -1 requests a single transaction snapshot for the pilot. Keep legacy pagination intact.
create or replace function public.kaya_workspace(tenant uuid, page_start integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor public.memberships; result jsonb;
begin
  select * into strict actor from public.memberships where user_id=auth.uid() and lender_id=tenant and active;
  if page_start< -1 or page_start is null then raise exception 'Invalid offset'; end if;
  with permitted as (
    select c.* from public.cases c where c.lender_id=tenant and
    (actor.role_name in ('manager','executive') or c.owner_id=actor.user_id)
  ), scoped as (
    select * from permitted order by dpd desc nulls last,id limit (case when page_start>=0 then 250 end) offset greatest(page_start,0)
  ), staff as (
    select m.staff_no as id,coalesce(m.display_name,'Member '||m.staff_no) as name,m.role_name as role,m.role_label as alias,m.manager_level as level,case when actor.role_name='executive' then kaya_private.allowed(m) end as allow
    from public.memberships m where m.lender_id=tenant and m.active and
    (m.user_id=actor.user_id or actor.role_name in ('manager','executive'))
  )
  select jsonb_build_object(
    'user',(select to_jsonb(s) from staff s where s.id=actor.staff_no),
    'users',(select jsonb_agg(s) from staff s),
    'allowed',kaya_private.allowed(actor),'level',actor.manager_level,
    'portfolio',(select jsonb_build_object('count',count(*),'amount',coalesce(sum(outstanding_paise),0)/100.0,
       'held',count(*) filter(where hold is not null),'unassigned',count(*) filter(where owner_id is null)) from permitted),
    'total',(select count(*) from permitted),
    'cases',coalesce((select jsonb_agg(jsonb_build_object(
       'id',c.case_ref,'version',c.version,'amount',c.outstanding_paise/100.0,'dpd',c.dpd,'city',c.city,
       'owner',m.staff_no,'hold',c.hold,'contactHold',coalesce(c.hold,(select sibling.hold from kaya_private.loan_inputs j join public.cases sibling on sibling.id=j.case_id where j.lender_id=tenant and j.borrower_key=i.borrower_key and sibling.hold is not null order by sibling.id limit 1)),'task',w.task,'issue',w.issue,'outcome',w.outcome,
       'promises',kaya_private.commitments(tenant,w.promises,(now() at time zone 'Asia/Kolkata')::date),
       'escalated',exists(select from kaya_private.audit_events e where e.case_id=c.id and e.payload->>'type'='escalate'),'npa',c.npa_locked
    ) || kaya_private.answer_data(tenant,c.id) || (kaya_private.rating(c.dpd,i.delays,i.cibil,i.outstanding_ratio,i.broken_promises,i.age_months) - (case when actor.role_name in ('field','caller') then 'contributions' else 'unused' end)) order by c.dpd desc nulls last,c.id) from scoped c
    left join kaya_private.loan_inputs i on i.case_id=c.id
    left join kaya_private.work w on w.case_id=c.id
    left join public.memberships m on m.lender_id=tenant and m.user_id=c.owner_id),'[]'),
    'plans',coalesce((select jsonb_agg(jsonb_build_object(
      'id',p.id,'items',p.items,'needsReview',p.needs_review,'mine',p.author=actor.user_id,'created',floor(extract(epoch from p.created_at)*1000),'source','Workspace',
      'status',case when p.decision='approved' then 'Approved' when p.decision='rejected' then 'Rejected'
        when p.expires_at<=now() then 'Expired' else 'Pending' end,'reason',p.decision_note,'replaces',p.replaces)
      order by p.created_at desc)
      from kaya_private.proposals p where p.lender_id=tenant and (p.author=actor.user_id or (actor.role_name='manager' and actor.manager_level=2 and p.needs_review
      and not exists(select from jsonb_array_elements(p.items) x where not ((x->>'type')=any(kaya_private.allowed(actor)))))) and
      not exists(select from jsonb_array_elements(p.items) a where not exists(select from permitted c where c.case_ref=(a->>'id')::uuid))),'[]'),
    'logs',coalesce((select jsonb_agg(e.record order by e.seq desc) from (
       select a.id seq,a.payload||jsonb_build_object('seq',a.id,'actorId',case when a.payload->>'source'<>'Scheduler' then m.staff_no end,'actor',case when a.payload->>'source'='Scheduler' then 'Kaya scheduler' else coalesce(m.display_name,'Member '||m.staff_no) end,
         'id',c.case_ref,'plan',a.proposal_id,'time',floor(extract(epoch from a.occurred_at)*1000)) record
       from kaya_private.audit_events a left join permitted c on c.id=a.case_id
       join public.memberships m on m.user_id=a.actor and m.lender_id=a.lender_id
       where a.lender_id=tenant and (c.id is not null or (a.case_id is null and actor.role_name='executive')) order by a.id desc limit 2000) e),'[]')
  ) into result;
  return result;
end;
$$;

-- Serialise changes to source evidence with in-flight case decisions.
create function kaya_private.refresh_version() returns trigger language plpgsql set search_path='' as $$
begin
 update public.cases set version=version+1 where id=new.case_id and lender_id=new.lender_id;
 return new;
end $$;
create trigger evidence_version after insert on kaya_private.case_facts for each row execute function kaya_private.refresh_version();
create trigger ledger_version after insert on kaya_private.postings for each row execute function kaya_private.refresh_version();
-- Every decision writes an event in the same transaction. A refusal rolls back the whole batch.
create function kaya_private.require_active_case() returns trigger language plpgsql set search_path='' as $$
begin
 if new.proposal_id is not null and new.payload->>'status' in ('Proposed','Applied') and
  (select kind='closed' from kaya_private.case_facts where lender_id=new.lender_id and case_id=new.case_id
   and kind in ('opened','closed') and effective_at<=now() order by effective_at desc,kind limit 1)
 then raise exception 'Case closed'; end if;
 return new;
end $$;
create trigger check_lifecycle before insert on kaya_private.audit_events for each row execute function kaya_private.require_active_case();
revoke all on function kaya_private.refresh_version(),kaya_private.require_active_case() from public,anon,authenticated;
