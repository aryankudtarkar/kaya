begin;
create index if not exists evidence_by_case on kaya_private.audit_events(case_id,id desc);

create function public.kaya_sync(tenant uuid, refs uuid[] default null, known text default null, after_id bigint default null, prior_scope text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor public.memberships; result jsonb; manifest jsonb; revision text; epoch text; missed boolean; audience text; delta boolean;
begin
 select * into strict actor from public.memberships where user_id=auth.uid() and lender_id=tenant and active;
 if refs is not null then
   if cardinality(refs) not between 1 and 250 then raise exception 'Invalid case page';end if;
   with scoped as (
     select c.* from public.cases c where c.lender_id=tenant and c.case_ref=any(refs)
       and (actor.role_name in ('manager','executive') or c.owner_id=actor.user_id)
   )
   select coalesce((select jsonb_agg(jsonb_build_object(
       'id',c.case_ref,'version',c.version,'amount',c.outstanding_paise/100.0,'dpd',c.dpd,'city',c.city,
       'owner',m.staff_no,'hold',c.hold,'contactHold',coalesce(c.hold,(select sibling.hold from kaya_private.loan_inputs j join public.cases sibling on sibling.id=j.case_id where j.lender_id=tenant and j.borrower_key=i.borrower_key and sibling.hold is not null order by sibling.id limit 1)),'task',w.task,'issue',w.issue,'outcome',w.outcome,
       'promises',kaya_private.commitments(tenant,w.promises,(now() at time zone 'Asia/Kolkata')::date),
       'lastContact',(select floor(extract(epoch from max(e.occurred_at))*1000) from kaya_private.audit_events e
         where e.case_id=c.id and e.lender_id=tenant and e.payload->>'status'='Applied' and e.payload->>'type' in ('visit','call','link')),
       'escalated',exists(select from kaya_private.audit_events e where e.case_id=c.id and e.payload->>'type'='escalate'),'npa',c.npa_locked
    ) || kaya_private.answer_data(tenant,c.id) || (kaya_private.rating(c.dpd,i.delays,i.cibil,i.outstanding_ratio,i.broken_promises,i.age_months) - (case when actor.role_name in ('field','caller') then 'contributions' else 'unused' end)) order by c.dpd desc nulls last,c.id) from scoped c
    left join kaya_private.loan_inputs i on i.case_id=c.id
    left join kaya_private.work w on w.case_id=c.id
    left join public.memberships m on m.lender_id=tenant and m.user_id=c.owner_id),'[]') into result;
   return result;
 end if;
 missed:=actor.role_name in ('manager','executive') and not exists(select from kaya_private.break_runs
    where lender=tenant and succeeded>=now()-interval '45 minutes' and failure is null);
 -- Invalidate related borrower holds, staff access and calendar-derived promise states together.
 epoch:=md5(jsonb_build_array((now() at time zone 'Asia/Kolkata')::date,actor.user_id,
    (select jsonb_agg(m order by m.user_id) from public.memberships m where lender_id=tenant),
    (select jsonb_agg(h.closed order by h.closed) from kaya_private.holidays h where lender_id=tenant),
    (select jsonb_agg(jsonb_build_array(c.id,c.hold,i.borrower_key) order by c.id) from public.cases c
     join kaya_private.loan_inputs i on i.case_id=c.id where c.lender_id=tenant and c.hold is not null))::text);
 select coalesce(jsonb_agg(jsonb_build_array(c.case_ref,c.version) order by c.dpd desc nulls last,c.id),'[]')
 into manifest from public.cases c where c.lender_id=tenant and (actor.role_name in ('manager','executive') or c.owner_id=actor.user_id);
 revision:=md5(jsonb_build_array(epoch,manifest,missed,
   (select max(id) from kaya_private.audit_events where lender_id=tenant),
   (select count(*) from kaya_private.proposals where lender_id=tenant and decision is null and expires_at>now()))::text);
 if revision=known then return jsonb_build_object('unchanged',true);end if;
 select md5(epoch||coalesce(string_agg(x->>0,',' order by x->>0),'')) into audience from jsonb_array_elements(manifest) x;
 result:=public.kaya_workspace(tenant,2147483647)-'cases';
 -- Only merge evidence when the same user still has the exact same case grants.
 delta:=coalesce(prior_scope=audience and after_id is not null and exists(
   select from jsonb_array_elements(result->'logs') e where (e->>'seq')::bigint=after_id),false);
 if delta then
   result:=jsonb_set(result,'{logs}',coalesce((select jsonb_agg(e order by (e->>'seq')::bigint desc)
      from jsonb_array_elements(result->'logs') e where (e->>'seq')::bigint>after_id),'[]'));
 end if;
 return result || jsonb_build_object('audience',audience,'delta',delta) ||
 jsonb_build_object('revision',revision,'epoch',epoch,'manifest',manifest,'schedulerWarning',missed);
end $$;
revoke all on function public.kaya_sync(uuid,uuid[],text,bigint,text) from public,anon;
grant execute on function public.kaya_sync(uuid,uuid[],text,bigint,text) to authenticated;

-- Process reviewed chunks in one transaction so a late failure rolls back the whole file.
create function public.kaya_file(tenant uuid, request jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare rows_json jsonb:=request->'rows'; n int; start_row int; part jsonb; report jsonb; fingerprint text; prior kaya_private.intakes; key uuid;
 totals jsonb:='{"Field":0,"Call":0,"Digital":0,"Review":0,"Missing":0}'; errors jsonb:='[]'; k text;
begin
 if jsonb_typeof(rows_json) is distinct from 'array' or octet_length(request::text)>3000000 then raise exception 'Invalid file';end if;
 n:=jsonb_array_length(rows_json);
 if n<=1000 then return public.kaya_intake(tenant,request);end if;
 if n>10000 or coalesce(request->>'op','') not in ('inspect','import') then raise exception 'Invalid file';end if;
 perform 1 from public.memberships m where m.user_id=auth.uid() and m.active and m.lender_id=tenant and 'import'=any(kaya_private.allowed(m));
 if not found then raise exception 'Access denied';end if;
 fingerprint:=encode(sha256(convert_to(rows_json::text,'UTF8')),'hex');
 if request->>'op'='import' and (request->>'reviewed' is distinct from fingerprint or (request->>'requestId')::uuid is null) then raise exception 'Review the current file';end if;
 if request->>'op'='import' then
   key:=(request->>'requestId')::uuid;
   perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
   select * into prior from kaya_private.intakes where lender=tenant and author=auth.uid() and request_id=key;
   if found then
     if prior.fingerprint<>fingerprint then raise exception 'Key conflict';end if;
     return prior.receipt;
   end if;
 end if;
 if exists(select from jsonb_array_elements(rows_json) x group by x->>0 having count(*)>1) then
   if request->>'op'='import' then raise exception 'Duplicate loan';end if;
   errors:='["Duplicate loan number in file"]';
 end if;
 for start_row in 0..n-1 by 1000 loop
   select jsonb_agg(x order by i) into part from jsonb_array_elements(rows_json) with ordinality a(x,i) where i>start_row and i<=start_row+1000;
   report:=public.kaya_intake(tenant,jsonb_build_object('op',request->>'op','rows',part,
    'requestId',md5((request->>'requestId')||':'||start_row::text)::uuid,'reviewed',encode(sha256(convert_to(part::text,'UTF8')),'hex')));
   for k in select jsonb_object_keys(totals) loop
     totals:=jsonb_set(totals,array[k],to_jsonb((totals->>k)::int+(report->'summary'->>k)::int));
   end loop;
   errors:=errors||coalesce((select jsonb_agg('Batch '||(start_row/1000+1)||' · '||e) from jsonb_array_elements_text(report->'errors') e),'[]');
 end loop;
 report:=jsonb_build_object('rows',n,'summary',totals,'errors',errors,'reviewed',fingerprint);
 if key is not null then insert into kaya_private.intakes values(tenant,auth.uid(),key,fingerprint,report);end if;
 return report;
end $$;
revoke all on function public.kaya_file(uuid,jsonb) from public,anon;
grant execute on function public.kaya_file(uuid,jsonb) to authenticated;
commit;
