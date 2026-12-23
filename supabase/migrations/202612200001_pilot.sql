begin;
alter table public.lenders add column synthetic boolean not null default false;
alter table kaya_private.loan_inputs add column product text check (length(product) between 1 and 80);

create or replace function kaya_private.allowed(m public.memberships) returns text[]
language sql stable set search_path='' as $$
 select array(select a from unnest(
  (case m.role_name
   when 'executive' then array['roles']
   when 'manager' then array['allocate','investigate','hold','release','import']
   when 'field' then array['visit','promise','note','follow','resolve','hold']
   when 'caller' then array['promise','note','follow','resolve','hold']
   else array[]::text[] end) ||
  (case when exists(select from public.lenders where id=m.lender_id and synthetic)
    then case m.role_name when 'caller' then array['call','link'] when 'field' then array['link'] else array[]::text[] end
    else array[]::text[] end)
 ) a where m.restricted_to is null or a=any(m.restricted_to))
$$;

-- Simulated events have no delivery path. Re-evaluate under the existing lender lock.
create function kaya_private.demo_block(c public.cases,k text) returns text
language sql stable set search_path='' as $$
 with bounds as (select now() at time zone 'Asia/Kolkata' as local_now),
 related as (select c.id union select j.case_id from kaya_private.loan_inputs i
 join kaya_private.loan_inputs j on j.lender_id=i.lender_id and j.borrower_key=i.borrower_key
 where i.case_id=c.id and i.lender_id=c.lender_id),
 recent as (select e.occurred_at at time zone 'Asia/Kolkata' as at_ist from kaya_private.audit_events e,bounds
 where e.lender_id=c.lender_id and e.case_id in (select id from related) and e.event_type=k
 and e.payload->>'status'='Applied' and e.occurred_at>=date_trunc('week',local_now) at time zone 'Asia/Kolkata')
 select case
 when not exists(select from public.lenders where id=c.lender_id and synthetic) then 'Contact disabled'
 when c.hold is not null or exists(select from public.cases where id in (select id from related) and hold is not null) then 'Contact paused'
 when local_now::time<time '08:00' or local_now::time>=time '19:00' then 'Outside simulation hours (8 am to 7 pm IST)'
 when (select count(*) from recent where at_ist::date=local_now::date)>=case when k='call' then 2 else 1 end then 'Daily limit reached'
 when k='link' and (select count(*) from recent)>=3 then 'Weekly limit reached'
 end from bounds
$$;
revoke all on function kaya_private.demo_block(public.cases,text) from public,anon,authenticated;

-- Keep the existing security-definer functions, guards and grants. Abort on source drift.
do $migration$
declare f regprocedure; body text; patch record;
begin
 for f in select unnest(array['public.kaya_workspace(uuid,integer)'::regprocedure,'public.kaya_sync(uuid,uuid[],text,bigint,text)'::regprocedure]) loop
   body:=pg_get_functiondef(f);
   if strpos(body,'''owner'',m.staff_no,''hold'',c.hold')=0 then raise exception 'Unexpected projection %',f; end if;
   body:=replace(body,'''owner'',m.staff_no,''hold'',c.hold',
   $p$'product',i.product,'blocked',case when actor.role_name in ('caller','field') then jsonb_build_object('call',kaya_private.demo_block(c::public.cases,'call'),'link',kaya_private.demo_block(c::public.cases,'link')) end,'owner',m.staff_no,'hold',c.hold$p$);
   if f='public.kaya_sync(uuid,uuid[],text,bigint,text)'::regprocedure then
     body:=replace(body,'epoch:=md5(jsonb_build_array(', $p$epoch:=md5(jsonb_build_array((select synthetic from public.lenders where id=tenant),extract(hour from now() at time zone 'Asia/Kolkata') between 8 and 18,$p$);
   end if;
   execute body;
 end loop;
 for f in select unnest(array['public.kaya_intake(uuid,jsonb)'::regprocedure,'public.kaya_decide(uuid,jsonb)'::regprocedure]) loop
   body:=pg_get_functiondef(f);
   for patch in select * from (values
    ('kaya_intake','jsonb_array_length(x)<>9',$p$(jsonb_array_length(x) not in (9,10) or (jsonb_array_length(x)=10 and (length(trim(x->>9))>80 or x->>9 ~ '[[:cntrl:]]')))$p$),
    ('kaya_intake','case_id,loan_number,delays','case_id,product,loan_number,delays'),
    ('kaya_intake',$p$values(tenant,ref,x->>0,$p$,$p$values(tenant,ref,nullif(trim(x->>9),''),x->>0,$p$),
    ('kaya_decide',$p$case kind when 'hold'$p$,$p$case kind when 'call' then array['result'] when 'hold'$p$),
    ('kaya_decide',$p$(actor.role_name='field' and kind='visit')$p$,$p$(actor.role_name='field' and kind='visit') or (actor.role_name='caller' and kind='call') or (actor.role_name in ('caller','field') and kind='link')$p$),
    ('kaya_decide',$p$if kind='allocate' then$p$,$p$if kind in ('call','link') then
       if kaya_private.demo_block(loan,kind) is not null then raise exception 'Simulation unavailable';end if;
       if kind='call' then
         if note='' or coalesce(a->>'result','') not in ('Reached borrower','No answer','Busy','Callback requested','Wrong number','Hardship reported') then raise exception 'Invalid call';end if;
         work.outcome:=a->>'result';
       end if;
      elsif kind='allocate' then$p$)
   ) as v(fn,original,replacement) where strpos(f::text,fn)>0 loop
    if strpos(body,patch.original)=0 then raise exception 'Unexpected definition % %',f,patch.original;end if;
    body:=replace(body,patch.original,patch.replacement);
   end loop;
   execute body;
 end loop;
end
$migration$;
commit;
