begin;
create table kaya_private.intakes(
 lender uuid references public.lenders, author uuid, request_id uuid, fingerprint text not null,
 receipt jsonb not null, primary key(lender,author,request_id)
);
alter table kaya_private.intakes enable row level security;
revoke all on kaya_private.intakes from public,anon,authenticated;
alter table public.memberships add column role_label text, add column restricted_to text[], add column manager_level smallint check(manager_level in (1,2));
alter table kaya_private.proposals add column author_role text, add column needs_review boolean default false;
create function kaya_private.allowed(m public.memberships) returns text[]
language sql immutable set search_path='' as $$
 select array(select a from unnest(case m.role_name
 when 'executive' then array['roles'] when 'manager' then array['allocate','investigate','hold','release','import']
 when 'field' then array['visit','promise','note','follow','resolve','hold']
 when 'caller' then array['promise','note','follow','resolve','hold']
 else array[]::text[] end) a where (m.restricted_to is null or a=any(m.restricted_to)))
$$;

alter table kaya_private.audit_events alter column case_id drop not null;
alter table kaya_private.audit_events add constraint case_or_role check(case_id is not null or event_type='roles');
create function public.kaya_restrict(tenant uuid,request jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare actor public.memberships; staff public.memberships; requested text[]; label text:=request->>'label'; prev text[];
begin
 perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
 select * into strict actor from public.memberships where lender_id=tenant and user_id=auth.uid() and active for share;
 if not ('roles'=any(kaya_private.allowed(actor))) or request->>'op' is distinct from 'roles' then raise exception 'Access denied';end if;
 select * into strict staff from public.memberships where lender_id=tenant and staff_no=(request->>'target')::integer and active and role_name<>'executive' for update;
 prev:=kaya_private.allowed(staff);
 if coalesce(label,'') !~ '^[a-zA-Z0-9 -]{2,40}$' or jsonb_typeof(request->'allow') is distinct from 'array' or request->'prior' is distinct from to_jsonb(prev) then raise exception 'Invalid or stale permissions';end if;
 requested:=array(select distinct value from jsonb_array_elements_text(request->'allow'));
 if not requested<@prev then raise exception 'Cannot add privileges';end if;
 update public.memberships set restricted_to=requested,role_label=label,
 manager_level=case when staff.role_name='manager' and request->>'requireReviewer'='true' then 1 else staff.manager_level end
 where lender_id=tenant and user_id=staff.user_id;
 insert into kaya_private.audit_events(lender_id,actor,event_type,payload) values(tenant,actor.user_id,'roles',
 jsonb_build_object('type','roles','text','Restricted member '||staff.staff_no,'source','Administration','status','Applied',
 'changes',jsonb_build_array(jsonb_build_object('field','Permissions','before',array_to_string(prev,', '),'after',array_to_string(requested,', ')),
 jsonb_build_object('field','Role label','before',staff.role_label,'after',label),
 jsonb_build_object('field','Independent reviewer','before',coalesce(staff.manager_level=1,false)::text,'after',(coalesce(staff.manager_level=1,false) or (staff.role_name='manager' and coalesce(request->>'requireReviewer','false')='true'))::text))));
 return 'Restrictions saved';
end;$$;
revoke all on function public.kaya_restrict(uuid,jsonb) from public,anon;
grant execute on function public.kaya_restrict(uuid,jsonb) to authenticated;

create function kaya_private.rating(d int,h int,b int,r numeric,p int,a int)
returns jsonb language sql immutable set search_path='' as $$
 with inputs(k,w,f) as (values
 ('dpd',30,d/90.0),('delays',20,h/5.0),('cibil',15,(900.0-b)/600),
 ('ratio',15,r),('broken',15,p/2.0),('months',5,1-a/60.0)),
 s as (select round(100*sum(case when f is not null then w*greatest(0,least(1,f)) end)/nullif(sum(w) filter(where f is not null),0)) score,
 coalesce(array_agg(k) filter(where f is null),'{}') missing,
 coalesce(jsonb_object_agg(k,jsonb_build_object('weight',w,'points',round(w*greatest(0,least(1,f)),1))) filter(where f is not null and k<>'cibil'),'{}') parts from inputs)
 select jsonb_build_object('score',score,'missing',missing,'contributions',parts,'route',
 case when b is null or cardinality(missing)>=2 then 'Review' when score<35 then 'Digital' when score<65 then 'Call' else 'Field' end) from s
$$;

create function public.kaya_intake(tenant uuid, request jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m public.memberships; x jsonb; n int:=1; bad jsonb:='[]'; seen text[]:='{}'; key uuid;
 summary jsonb:='{"Field":0,"Call":0,"Digital":0,"Review":0,"Missing":0}';
 rating jsonb; route text; old kaya_private.intakes; ref uuid; ans jsonb; hash text;
begin
 perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
 select * into strict m from public.memberships where lender_id=tenant and user_id=auth.uid() and active for share;
 if not ('import'=any(kaya_private.allowed(m))) then raise exception 'Access denied';end if;
 if coalesce(request->>'op','') not in ('inspect','import') or jsonb_typeof(request->'rows') is distinct from 'array'
 or jsonb_array_length(request->'rows') not between 1 and 1000 or octet_length(request::text)>490000 then raise exception 'Invalid batch'; end if;
 key:=(request->>'requestId')::uuid;
 hash:=encode(sha256(convert_to((request->'rows')::text,'UTF8')),'hex');
 if request->>'op'='import' then
   if key is null or request->>'reviewed' is distinct from hash then raise exception 'Review the current batch';end if;
   select * into old from kaya_private.intakes where lender=tenant and author=m.user_id and request_id=key;
   if found then
     if old.fingerprint<>hash then raise exception 'Key conflict';end if;
     return old.receipt;
   end if;
 end if;
 for x in select value from jsonb_array_elements(request->'rows') loop
 n:=n+1;
 if jsonb_typeof(x) is distinct from 'array' or jsonb_array_length(x)<>9 or
 exists(select from jsonb_array_elements(x) z where jsonb_typeof(z)<>'string') or
 x->>0 !~ '^[A-Za-z0-9_-]{3,40}$' or x->>1 !~ '^[a-zA-Z ]{2,40}$' or length(trim(x->>1))<2 or
 x->>2 !~ '^[1-9][0-9]{0,9}$' or x->>3 !~ '^([1-9][0-9]{0,7})?$' or
 x->>4 !~ '^[0-9]{0,8}$' or x->>5 !~ '^([3-8][0-9]{2}|900)?$' or
 x->>6 !~ '^(0([.][0-9]+)?|1([.]0+)?)?$' or x->>7 !~ '^[0-9]{0,8}$' or x->>8 !~ '^[0-9]{0,8}$' then
 bad:=bad||jsonb_build_array('Row '||n||' · Invalid loan data');continue;end if;
 if (x->>0)=any(seen) or exists(select from kaya_private.loan_inputs where lender_id=tenant and loan_number=x->>0) then
 bad:=bad||jsonb_build_array('Row '||n||' · Duplicate loan');continue;end if;
 seen:=array_append(seen,x->>0);
 rating:=kaya_private.rating(nullif(x->>3,'')::int,nullif(x->>4,'')::int,nullif(x->>5,'')::int,nullif(x->>6,'')::numeric,nullif(x->>7,'')::int,nullif(x->>8,'')::int);
 route:=rating->>'route';
 summary:=jsonb_set(summary,array[route],to_jsonb((summary->>route)::int+1));
 if jsonb_array_length(rating->'missing')>0 then summary:=jsonb_set(summary,'{Missing}',to_jsonb((summary->>'Missing')::int+1));end if;
 if request->>'op'='import' then
 insert into public.cases(lender_id,city,outstanding_paise,dpd,npa_locked)
 values(tenant,trim(x->>1),(x->>2)::bigint*100,nullif(x->>3,'')::int,coalesce(nullif(x->>3,'')::int>90,false)) returning id into ref;
 insert into kaya_private.loan_inputs(lender_id,case_id,loan_number,delays,cibil,outstanding_ratio,broken_promises,age_months)
 values(tenant,ref,x->>0,nullif(x->>4,'')::int,nullif(x->>5,'')::int,nullif(x->>6,'')::numeric,nullif(x->>7,'')::int,nullif(x->>8,'')::int);
 insert into kaya_private.audit_events(lender_id,case_id,actor,event_type,payload)
 values(tenant,ref,m.user_id,'import',jsonb_build_object('type','import','status','Applied','text','Imported case','source','Intake','batch',key,'policy','IN-01.2026-12','route',route));
 end if;
 end loop;
 ans:=jsonb_build_object('summary',summary,'errors',bad,'reviewed',hash,'rows',n-1);
 if request->>'op'='import' then
 if bad<>'[]' then raise exception 'Import changed or invalid. Validate again';end if;
 insert into kaya_private.intakes values(tenant,m.user_id,key,hash,ans);
 end if;
 return ans;
end;$$;
-- Authoritative lender feeds must attest that the facility set is complete.
-- A missing linkage or an incomplete balance snapshot keeps the prior NPA lock.
alter table kaya_private.loan_inputs add column borrower_key uuid;
create index facility_link on kaya_private.loan_inputs(lender_id,borrower_key);
create function kaya_private.keep_lock() returns trigger language plpgsql set search_path='' as $$
begin
 if new.dpd>90 then new.npa_locked:=true;end if;
 return new;
end;$$;
create trigger npa_at_entry before insert or update on public.cases for each row execute function kaya_private.keep_lock();
update public.cases set npa_locked=true where dpd>90 and not npa_locked;

create function kaya_private.verify_cure(tenant uuid, borrower uuid, balances jsonb, complete boolean, operator_id uuid) returns integer
language plpgsql security definer set search_path='' as $$
declare changed int:=0; r public.cases;
begin
 perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
 if complete is not true or borrower is null or jsonb_typeof(balances) is distinct from 'object' or not exists(
 select from public.memberships where lender_id=tenant and user_id=operator_id and active and role_name='manager') then raise exception 'Incomplete verification';end if;
 if (select count(*) from jsonb_object_keys(balances))<>(select count(*) from kaya_private.loan_inputs where lender_id=tenant and borrower_key=borrower) then raise exception 'Incomplete facilities';end if;
 for r in select c.* from public.cases c join kaya_private.loan_inputs i on i.case_id=c.id and c.lender_id=i.lender_id where i.lender_id=tenant and i.borrower_key=borrower for update of c loop
   if balances->(r.case_ref::text) is distinct from '0'::jsonb or r.dpd is null or r.dpd>0 then raise exception 'Arrears not cleared';end if;
   if r.npa_locked then
     update public.cases set npa_locked=false,version=version+1 where id=r.id;
     insert into kaya_private.audit_events(lender_id,actor,case_id,event_type,payload) values(tenant,operator_id,r.id,'cure',
     jsonb_build_object('text','All linked arrears cleared','type','cure','source','Lender reconciliation','status','Applied'));
     changed:=changed+1;
   end if;
 end loop;
 return changed;
end;$$;

create table kaya_private.holidays(lender_id uuid references public.lenders, closed date, primary key(lender_id,closed));
alter table kaya_private.holidays enable row level security;
revoke all on kaya_private.holidays from public,anon,authenticated;
create function kaya_private.grace_day(tenant uuid, due date) returns date
language plpgsql stable strict set search_path='' as $$
declare result date:=due+1;
begin
 while extract(isodow from result)>5 or exists(select from kaya_private.holidays where lender_id=tenant and closed=result) loop
   result:=result+1;
 end loop;
 return result;
end;$$;
create function kaya_private.commitments(tenant uuid, promises jsonb, today date) returns jsonb
language sql stable set search_path='' as $$
select coalesce(jsonb_agg(p||jsonb_build_object('grace',g,'status',case
 when (p->>'paid')::numeric >= (p->>'amount')::numeric then 'Kept'
 when g<today then 'Broken'
 when (p->>'paid')::numeric>0 then 'Partly kept'
 when (p->>'due')::date<=today then 'Pending confirmation' else 'Open' end) order by i),'[]')
 from jsonb_array_elements(promises) with ordinality x(p,i)
 cross join lateral (select kaya_private.grace_day(tenant,(p->>'due')::date) g) d
$$;

-- Scheduled by a privileged database job. No client can invoke this routine.
create function kaya_private.settle_breaks(tenant uuid, today date) returns integer
language plpgsql security definer set search_path='' as $$
declare w kaya_private.work; n int:=0; missed int; prev int; origin uuid; updated jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
 for w in select * from kaya_private.work where lender_id=tenant and promises<>'[]' for update loop
   select jsonb_agg(case when p->>'status'='Broken' then p||'{"accounted":true}'::jsonb else p end order by i),
     count(*) filter(where p->>'status'='Broken' and p->>'accounted' is distinct from 'true')
   into updated,missed from jsonb_array_elements(kaya_private.commitments(tenant,w.promises,today)) with ordinality x(p,i);
   if missed=0 then continue;end if;
   select actor into origin from kaya_private.audit_events where lender_id=tenant and case_id=w.case_id and event_type='promise' and payload->>'status'='Applied' order by id desc limit 1;
   if origin is null then continue;end if;
   select greatest(coalesce((select broken_promises from kaya_private.loan_inputs where case_id=w.case_id),0),
   (select count(*) from jsonb_array_elements(w.promises) p where p->>'accounted'='true')) into prev;
   update kaya_private.work set promises=updated where case_id=w.case_id;
   update kaya_private.loan_inputs set broken_promises=broken_promises+missed where case_id=w.case_id;
   update public.cases set version=version+1 where id=w.case_id;
   insert into kaya_private.audit_events(lender_id,case_id,actor,event_type,payload)
   values(tenant,w.case_id,origin,'promise',jsonb_build_object('type',case when prev+missed>=2 then 'escalate' else 'promise' end,
   'text',case when prev+missed>=2 then 'Repeat break escalated' else 'Promise broken' end,'source','Scheduler','status','Applied','date',today,'breaks',missed));
   n:=n+1;
 end loop;
 return n;
end;$$;
revoke all on all functions in schema kaya_private from public,anon,authenticated;
create or replace function public.kaya_workspace(tenant uuid, page_start integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor public.memberships; result jsonb;
begin
  select * into strict actor from public.memberships where user_id=auth.uid() and lender_id=tenant and active;
  if page_start<0 or page_start is null then raise exception 'Invalid offset'; end if;
  with permitted as (
    select c.* from public.cases c where c.lender_id=tenant and
    (actor.role_name in ('manager','executive') or c.owner_id=actor.user_id)
  ), scoped as (
    select * from permitted order by dpd desc nulls last,id limit 250 offset page_start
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
    ) || (kaya_private.rating(c.dpd,i.delays,i.cibil,i.outstanding_ratio,i.broken_promises,i.age_months) - (case when actor.role_name in ('field','caller') then 'contributions' else 'unused' end)) order by c.dpd desc nulls last,c.id) from scoped c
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
    insert into kaya_private.proposals(author_role,needs_review,lender_id,author,items,expires_at,request_id,replaces)
      values(actor.role_name,actor.role_name='manager' and coalesce(actor.manager_level,2)=1,tenant,actor.user_id,items,now()+interval '15 minutes',marker,(request->>'replaces')::uuid) returning * into proposal;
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
    values(tenant,loan.id,actor.user_id,proposal.id,kind,jsonb_build_object('role',actor.role_name,'policy','IN-01.2026-12','source','Workspace','status',decision,'type',kind,'text',decision||' '||kind,'reason',case when operation='reject' then left(request->>'reason',500) else note end,'changes',case when operation in ('preview','approve') then changes else '[]'::jsonb end,'date',a->>'date','result',a->>'result','city',loan.city));
  end loop;
  if operation<>'preview' then
    update kaya_private.proposals set decision=case when operation='approve' then 'approved' else 'rejected' end,reviewer=actor.user_id,decision_note=left(request->>'reason',500) where id=proposal.id;
  end if;
  return proposal.id;
end;
$$;
revoke all on function public.kaya_workspace(uuid,integer), public.kaya_decide(uuid,jsonb) from public,anon;
grant execute on function public.kaya_workspace(uuid,integer), public.kaya_decide(uuid,jsonb) to authenticated;
create function public.kaya_history(tenant uuid, before_id bigint default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor public.memberships;
begin
 select * into strict actor from public.memberships where lender_id=tenant and user_id=auth.uid() and active;
 return coalesce((select jsonb_agg(record order by seq desc) from (
 select a.id seq,a.payload||jsonb_build_object('seq',a.id,'actorId',case when a.payload->>'source'<>'Scheduler' then m.staff_no end,'actor',case when a.payload->>'source'='Scheduler' then 'Kaya scheduler' else coalesce(m.display_name,'Member '||m.staff_no) end,
 'id',c.case_ref,'plan',a.proposal_id,'time',floor(extract(epoch from a.occurred_at)*1000)) record
 from kaya_private.audit_events a left join public.cases c on c.id=a.case_id and c.lender_id=a.lender_id
 join public.memberships m on m.user_id=a.actor and m.lender_id=a.lender_id
 where a.lender_id=tenant and (before_id is null or a.id<before_id) and (actor.role_name='executive' or (c.id is not null and actor.role_name='manager') or c.owner_id=actor.user_id)
 order by a.id desc limit 500) e),'[]');
end;$$;
revoke all on function public.kaya_history(uuid,bigint),public.kaya_intake(uuid,jsonb) from public,anon;
grant execute on function public.kaya_history(uuid,bigint),public.kaya_intake(uuid,jsonb) to authenticated;
commit;
