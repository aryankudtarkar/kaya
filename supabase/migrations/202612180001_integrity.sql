begin;
-- Same integer units as api/rules.mjs. Round only after adding the available factors.
create or replace function kaya_private.rating(d int,h int,b int,r numeric,p int,a int)
returns jsonb language sql immutable set search_path='' as $$
 with inputs(k,w,u) as (values
 ('dpd',30,d::numeric*40000000),('delays',20,h::numeric*480000000),
 ('cibil',15,(900::numeric-b)*3000000),('ratio',15,round(r*1000000)*1800),
 ('broken',15,p::numeric*900000000),('months',5,(60::numeric-a)*10000000)),
 scaled as (select k,w,case when u is not null then greatest(0,least(w::numeric*120000000,u)) end units from inputs),
 s as (select floor((sum(units)*100+sum(w) filter(where units is not null)*60000000)/
 nullif(sum(w) filter(where units is not null)*120000000,0)) score,
 coalesce(array_agg(k) filter(where units is null),'{}') missing,
 coalesce(jsonb_object_agg(k,jsonb_build_object('weight',w,'points',round(units/120000000,1))) filter(where units is not null and k<>'cibil'),'{}') parts from scaled)
 select jsonb_build_object('score',score,'missing',missing,'contributions',parts,'route',
 case when b is null or cardinality(missing)>=2 then 'Review' when score<35 then 'Digital' when score<65 then 'Call' else 'Field' end) from s
$$;

-- A late-arriving older statement cannot undo the latest verified balance.
create index facts_latest on kaya_private.case_facts(lender_id,case_id,kind,effective_at desc);
create index posted_by_case on kaya_private.postings(lender_id,case_id,posted);
create or replace function kaya_private.refresh_version() returns trigger language plpgsql set search_path='' as $$
declare latest bigint;
begin
 perform 1 from public.cases where id=new.case_id and lender_id=new.lender_id for update;
 if tg_table_name='case_facts' then
   if new.effective_at>now() then raise exception 'Future evidence';end if;
   if new.kind='balance' then
     select outstanding_paise into latest from kaya_private.case_facts
      where lender_id=new.lender_id and case_id=new.case_id and kind='balance' and effective_at<=now()
      order by effective_at desc limit 1;
   end if;
 elsif new.posted>(now() at time zone 'Asia/Kolkata')::date then raise exception 'Future receipt';
 end if;
 update public.cases set outstanding_paise=coalesce(latest,outstanding_paise),version=version+1
 where id=new.case_id and lender_id=new.lender_id;
 return new;
end $$;
update public.cases c set outstanding_paise=f.outstanding_paise,version=version+1
 from (select distinct on(lender_id,case_id) lender_id,case_id,outstanding_paise
 from kaya_private.case_facts where kind='balance' and effective_at<=now()
 order by lender_id,case_id,effective_at desc) f
 where c.lender_id=f.lender_id and c.id=f.case_id and c.outstanding_paise<>f.outstanding_paise;

-- An intake opens a collection case. It does not establish arrears or receipt coverage.
create function kaya_private.open_import() returns trigger language plpgsql set search_path='' as $$
begin
 insert into kaya_private.case_facts(lender_id,case_id,kind,effective_at) values(new.lender_id,new.case_id,'opened',now());
 return new;
end $$;
create trigger open_import after insert on kaya_private.audit_events for each row
 when (new.event_type='import') execute function kaya_private.open_import();
insert into kaya_private.case_facts(lender_id,case_id,kind,effective_at)
 select e.lender_id,e.case_id,'opened',min(e.occurred_at) from kaya_private.audit_events e
 where e.event_type='import' and not exists(select from kaya_private.case_facts f where f.case_id=e.case_id and f.kind in ('opened','closed'))
 group by e.lender_id,e.case_id;

-- Privileged lender feed only. Amounts are integer paise. Coverage needs an explicit complete month.
create function kaya_private.import_verified(tenant uuid, records jsonb) returns integer
language plpgsql set search_path='' as $$
declare r jsonb; loan uuid; n int:=0; m date;
begin
 if jsonb_typeof(records) is distinct from 'array' or jsonb_array_length(records) not between 1 and 1000 then raise exception 'Invalid feed';end if;
 perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
 for r in select value from jsonb_array_elements(records) loop
   select case_id into strict loan from kaya_private.loan_inputs where lender_id=tenant and loan_number=r->>'loan';
   if r->>'kind'='balance' then
     if coalesce(r->>'arrears','') !~ '^[0-9]+$' or coalesce(r->>'outstanding','') !~ '^[0-9]+$'
       or (r->>'arrears')::bigint>(r->>'outstanding')::bigint then raise exception 'Invalid balance';end if;
     insert into kaya_private.case_facts values(tenant,loan,(r->>'at')::timestamptz,'balance',(r->>'arrears')::bigint,(r->>'outstanding')::bigint);
   elsif r->>'kind'='receipt' then
     if coalesce(r->>'paise','') !~ '^[0-9]+$' then raise exception 'Invalid receipt';end if;
     insert into kaya_private.postings values(tenant,loan,(r->>'receipt')::uuid,(r->>'posted')::date,(r->>'paise')::bigint,(r->>'reversal_of')::uuid);
   elsif r->>'kind'='coverage' then
     m:=((r->>'month')||'-01')::date;
     if m>=date_trunc('month',now() at time zone 'Asia/Kolkata')::date then raise exception 'Incomplete month';end if;
     insert into kaya_private.case_facts(lender_id,case_id,kind,effective_at) values(tenant,loan,'coverage',m::timestamp at time zone 'Asia/Kolkata');
   else raise exception 'Invalid feed record';end if;
   n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function kaya_private.open_import(), kaya_private.import_verified(uuid,jsonb) from public,anon,authenticated;

create or replace function public.kaya_decide(tenant uuid, request jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  maker public.memberships; actor public.memberships; target public.memberships; proposal kaya_private.proposals;
  loan public.cases; work kaya_private.work; a jsonb; items jsonb;
  operation text:=request->>'op'; kind text; decision text; note text; amount bigint; reserved numeric;
  today date:=(now() at time zone 'Asia/Kolkata')::date;
  before_values jsonb; after_values jsonb; changes jsonb; marker uuid;
begin
  if operation is null or operation not in ('preview','approve','reject') or octet_length(request::text)>500000 then raise exception 'Unsupported operation'; end if;
  perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
  select * into strict actor from public.memberships where lender_id=tenant and user_id=auth.uid() and active for share;
  if actor.role_name='executive' then raise exception 'Read only'; end if;
  if operation='preview' then
    items:=request->'items';
    if items is null or jsonb_typeof(items)<>'array' or jsonb_array_length(items) not between 1 and 500 then raise exception 'Invalid batch'; end if;
    if exists(select from jsonb_array_elements(items) x group by (x->>'id')::uuid,x->>'type' having count(*)>1) then raise exception 'Duplicate action'; end if;
    marker:=(request->>'requestId')::uuid;
    if marker is null then raise exception 'Request ID required'; end if;
    select * into proposal from kaya_private.proposals p where p.lender_id=tenant and p.author=actor.user_id and p.request_id=marker;
    if found then
      if proposal.items<>items then raise exception 'Key conflict'; end if;
      return proposal.id;
    end if;
    if request->>'replaces' is not null then
      perform public.kaya_decide(tenant,jsonb_build_object('op','reject','id',request->>'replaces','reason','Replaced by revised preview'));
    end if;
    insert into kaya_private.proposals(author_role,needs_review,lender_id,author,items,expires_at,request_id,replaces,entry_point)
      values(actor.role_name,actor.role_name='manager' and coalesce(actor.manager_level,2)=1,tenant,actor.user_id,items,now()+interval '15 minutes',marker,(request->>'replaces')::uuid,case when request->>'replaces' is not null then 'Revised plan' when request->>'origin'='ask' then 'Ask Kaya' else 'Workspace' end) returning * into proposal;
  else
    select * into strict proposal from kaya_private.proposals p where p.id=(request->>'id')::uuid and p.lender_id=tenant and (p.author=actor.user_id or (p.needs_review and actor.manager_level=2 and actor.role_name='manager')) for update;
    if operation='approve' then
      if proposal.needs_review and proposal.author=actor.user_id then raise exception 'Independent L2 approval required';end if;
      select * into strict maker from public.memberships where user_id=proposal.author and lender_id=tenant and active for share;
      if maker.role_name is distinct from proposal.author_role or (maker.role_name='manager' and maker.manager_level=1 and not proposal.needs_review)
        or exists(select from jsonb_array_elements(proposal.items) x where not ((x->>'type')=any(kaya_private.allowed(maker)))) then raise exception 'Author access changed';end if;
    end if;
    if proposal.decision is not null then raise exception 'Already decided'; end if;
    if operation='approve' and proposal.expires_at<=clock_timestamp() then raise exception 'Proposal expired'; end if;
    items:=proposal.items;
  end if;
  -- Lock and verify the original versions before any ordered changes.
  for a in select value from jsonb_array_elements(items) loop
    select * into strict loan from public.cases where lender_id=tenant and case_ref=(a->>'id')::uuid for update;
    if actor.role_name<>'manager' and loan.owner_id is distinct from actor.user_id then raise exception 'Access denied'; end if;
    if operation<>'reject' and (a->>'version')::bigint is distinct from loan.version then raise exception 'Stale case'; end if;
    if jsonb_typeof(a)<>'object' or (a - array['id','version','type','note','result','date','amount','owner','reason','at'])<>'{}'::jsonb then raise exception 'Unexpected fields'; end if;
    kind:=a->>'type';
    if exists(select 1 from jsonb_each(a) x(k,v) where
      (k in ('type','id','reason','note','date','at','result') and (jsonb_typeof(v)<>'string' or length(v::text)>1010)) or
      (k in ('owner','amount','version') and (jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,15}$'))) then raise exception 'Invalid fields';end if;
    if (a->>'id') is distinct from loan.case_ref::text then raise exception 'Invalid reference'; end if;
    if (a-array['id','version','type','note']-case kind when 'hold' then array['reason'] when 'visit' then array['date','result'] when 'promise' then array['date','amount'] when 'follow' then array['date','at'] when 'allocate' then array['owner'] else array[]::text[] end)<>'{}'::jsonb then raise exception 'Unexpected action parameters';end if;
    if kind is null or not (kind=any(kaya_private.allowed(actor))) or not (
     (actor.role_name='manager' and kind in ('allocate','hold','release','investigate')) or
     (actor.role_name in ('caller','field') and kind in ('note','hold','promise','follow','resolve')) or
     (actor.role_name='field' and kind='visit')
    ) then raise exception 'Action not permitted'; end if;
  end loop;
  for a in select value from jsonb_array_elements(items) loop
    kind:=a->>'type';note:=btrim(coalesce(a->>'note',''));
    select * into strict loan from public.cases where lender_id=tenant and case_ref=(a->>'id')::uuid;
    select * into work from kaya_private.work where case_id=loan.id;
    work.promises:=coalesce(work.promises,'[]');
    before_values:=jsonb_build_object('Version',loan.version,'Hold',loan.hold,'Owner',(select staff_no from public.memberships where user_id=loan.owner_id and lender_id=tenant),'Promises',jsonb_array_length(work.promises),'Next follow-up',concat_ws(' ',work.task->>'date',work.task->>'at'),'Status',work.issue->>'status');
    if operation<>'reject' then
      if length(note)>500 or (kind in ('note','investigate','hold','release','allocate') and note='') then raise exception 'Provide a reason or note'; end if;
      if kind in ('allocate','promise','follow') and exists(select from kaya_private.loan_inputs i join kaya_private.loan_inputs j on i.borrower_key=j.borrower_key and j.lender_id=i.lender_id join public.cases sibling on sibling.id=j.case_id where i.lender_id=tenant and i.case_id=loan.id and sibling.hold is not null) then raise exception 'Contact paused';end if;
      if kind='allocate' then
        if loan.hold is not null then raise exception 'Held case';end if;
        select * into strict target from public.memberships where lender_id=tenant and staff_no=(a->>'owner')::integer and role_name in ('field','caller') and active for share;
        if loan.owner_id=target.user_id then raise exception 'Already assigned'; end if;
        loan.owner_id:=target.user_id;
      elsif kind='hold' then
        if loan.hold is not null or coalesce(a->>'reason','') not in ('Dispute','Hardship') then raise exception 'Invalid hold'; end if;
        loan.hold:=a->>'reason';work.issue:=jsonb_build_object('status','Open','reason',note,'opened',today,'owner',null);
      elsif kind in ('release','investigate') then
        if loan.hold is null then raise exception 'No active hold'; end if;
        work.issue:=coalesce(work.issue,jsonb_build_object('opened',today,'reason',loan.hold))||jsonb_build_object('owner',actor.staff_no,'status',case when kind='release' then 'Resolved' else 'Investigating' end);
        if kind='release' then loan.hold:=null;work.issue:=work.issue||jsonb_build_object('resolution',note);end if;
      elsif kind='promise' then
        amount:=(a->>'amount')::bigint;
        select coalesce(sum((p->>'amount')::numeric-(p->>'paid')::numeric),0) into reserved from jsonb_array_elements(kaya_private.commitments(tenant,work.promises,today)) p where p->>'status' not in ('Kept','Broken');
        if loan.hold is not null or amount is null or amount<=0 or (amount+reserved)*100>loan.outstanding_paise or coalesce((a->>'date')::date<today,true) then raise exception 'Invalid promise'; end if;
        work.promises:=work.promises||jsonb_build_array(jsonb_build_object('due',(a->>'date')::date,'amount',amount,'paid',0));
      elsif kind='visit' then
        if coalesce((a->>'date')::date>today,true) or btrim(coalesce(a->>'result',''))='' then raise exception 'Invalid visit'; end if;
        work.outcome:=left(a->>'result',200);
        if work.task is not null then work.task:=work.task||'{"status":"Completed"}'; end if;
      elsif kind='follow' then
        if loan.hold is not null or coalesce((a->>'at')::time not between time '08:00' and time '18:59',true) or coalesce((a->>'date')::date+(a->>'at')::time<=now() at time zone 'Asia/Kolkata',true) then raise exception 'Invalid follow-up'; end if;
        work.task:=jsonb_build_object('date',(a->>'date')::date,'at',to_char((a->>'at')::time,'HH24:MI'),'status','Scheduled');
      elsif kind='resolve' then
        if work.task->>'status' is distinct from 'Scheduled' then raise exception 'No scheduled task'; end if;
        work.task:=work.task||'{"status":"Completed"}';
      end if;
    end if;
    if operation='approve' then
      update public.cases set version=version+1,owner_id=loan.owner_id,hold=loan.hold where id=loan.id;
      insert into kaya_private.work(lender_id,case_id,task,issue,promises,outcome) values(tenant,loan.id,work.task,work.issue,work.promises,work.outcome)
       on conflict(case_id) do update set task=excluded.task,issue=excluded.issue,promises=excluded.promises,outcome=excluded.outcome;
    end if;
    after_values:=jsonb_build_object('Version',loan.version+1,'Hold',loan.hold,'Owner',(select staff_no from public.memberships where user_id=loan.owner_id and lender_id=tenant),'Promises',jsonb_array_length(work.promises),'Next follow-up',concat_ws(' ',work.task->>'date',work.task->>'at'),'Status',work.issue->>'status');
    select coalesce(jsonb_agg(jsonb_build_object('field',k,'before',v,'after',after_values->k)),'[]') into changes from jsonb_each(before_values) x(k,v) where v is distinct from after_values->k;
    decision:=case operation when 'approve' then 'Applied' when 'reject' then 'Rejected' else 'Proposed' end;
    insert into kaya_private.audit_events(lender_id,case_id,actor,proposal_id,event_type,payload)
    values(tenant,loan.id,actor.user_id,proposal.id,kind,jsonb_build_object('role',actor.role_name,'policy','IN-01.2026-12','source',proposal.entry_point,'status',decision,'type',kind,'text',decision||' '||kind,'reason',case when operation='reject' then left(request->>'reason',500) else note end,'changes',case when operation in ('preview','approve') then changes else '[]'::jsonb end,'amount',a->'amount','at',a->>'at','date',a->>'date','result',a->>'result','city',loan.city));
  end loop;
  if operation<>'preview' then
    update kaya_private.proposals set decision=case when operation='approve' then 'approved' else 'rejected' end,reviewer=actor.user_id,decision_note=left(request->>'reason',500) where id=proposal.id;
  end if;
  return proposal.id;
end;
$$;
-- Run each lender independently so one malformed feed cannot block the others.
create table kaya_private.break_runs(
 lender uuid primary key references public.lenders, succeeded timestamptz, attempted timestamptz not null,
 affected integer, failure text
);
alter table kaya_private.break_runs enable row level security;
revoke all on kaya_private.break_runs from public,anon,authenticated;
create function kaya_private.run_breaks() returns void language plpgsql set search_path='' as $$
declare l uuid; n int;
begin
 for l in select id from public.lenders order by id loop
  begin
   n:=kaya_private.settle_breaks(l,(now() at time zone 'Asia/Kolkata')::date);
   insert into kaya_private.break_runs values(l,now(),now(),n,null)
    on conflict(lender) do update set succeeded=now(),attempted=now(),affected=n,failure=null;
  exception when others then
   insert into kaya_private.break_runs values(l,null,now(),null,sqlstate)
    on conflict(lender) do update set attempted=now(),failure=sqlstate;
   raise warning 'Promise reconciliation failed for lender % (%)',l,sqlstate;
  end;
 end loop;
end $$;
revoke all on function kaya_private.run_breaks() from public,anon,authenticated;
do $$
begin
 if exists(select from pg_available_extensions where name='pg_cron') then
   create extension if not exists pg_cron;
   perform cron.schedule('kaya-promise-reconciliation','*/15 * * * *','select kaya_private.run_breaks()');
 else
   raise warning 'pg_cron unavailable. Schedule kaya_private.run_breaks() before pilot use.';
 end if;
end $$;
commit;
