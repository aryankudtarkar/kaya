-- UI origin is reported metadata only. Never used for authorization.
alter table kaya_private.proposals add column entry_point text not null default 'Workspace' check (entry_point in ('Workspace','Ask Kaya','Revised plan'));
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
    before_values:=jsonb_build_object('Version',loan.version,'Hold',loan.hold,'Owner',(select staff_no from public.memberships where user_id=loan.owner_id and lender_id=tenant),'Promises',jsonb_array_length(work.promises),'Next follow-up',work.task->>'date','Status',work.issue->>'status');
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
    after_values:=jsonb_build_object('Version',loan.version+1,'Hold',loan.hold,'Owner',(select staff_no from public.memberships where user_id=loan.owner_id and lender_id=tenant),'Promises',jsonb_array_length(work.promises),'Next follow-up',work.task->>'date','Status',work.issue->>'status');
    select coalesce(jsonb_agg(jsonb_build_object('field',k,'before',v,'after',after_values->k)),'[]') into changes from jsonb_each(before_values) x(k,v) where v is distinct from after_values->k;
    decision:=case operation when 'approve' then 'Applied' when 'reject' then 'Rejected' else 'Proposed' end;
    insert into kaya_private.audit_events(lender_id,case_id,actor,proposal_id,event_type,payload)
    values(tenant,loan.id,actor.user_id,proposal.id,kind,jsonb_build_object('role',actor.role_name,'policy','IN-01.2026-12','source',proposal.entry_point,'status',decision,'type',kind,'text',decision||' '||kind,'reason',case when operation='reject' then left(request->>'reason',500) else note end,'changes',case when operation in ('preview','approve') then changes else '[]'::jsonb end,'date',a->>'date','result',a->>'result','city',loan.city));
  end loop;
  if operation<>'preview' then
    update kaya_private.proposals set decision=case when operation='approve' then 'approved' else 'rejected' end,reviewer=actor.user_id,decision_note=left(request->>'reason',500) where id=proposal.id;
  end if;
  return proposal.id;
end;
$$;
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
      'id',p.id,'items',p.items,'needsReview',p.needs_review,'mine',p.author=actor.user_id,'created',floor(extract(epoch from p.created_at)*1000),'source',p.entry_point,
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
