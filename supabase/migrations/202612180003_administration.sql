begin;
-- Access requests carry no grants. The lender's identity administrator must
-- verify the person and provision access using the existing onboarding flow.
create table kaya_private.access_requests(
 lender uuid not null references public.lenders, author uuid not null, request_id uuid not null,
 operation text not null check(operation in ('invite','restore')), staff integer,
 reference text, base_role text not null, created_at timestamptz not null default now(),
 primary key(lender,author,request_id),
 foreign key(lender,author) references public.memberships(lender_id,user_id)
);
alter table kaya_private.access_requests enable row level security;
revoke all on kaya_private.access_requests from public,anon,authenticated;
create function public.kaya_admin(tenant uuid,request jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare actor public.memberships; staff public.memberships; loan public.cases;
 action text:=request->>'op'; marker uuid:=(request->>'requestId')::uuid;
 city_name text:=trim(request->>'city'); note text:=trim(request->>'reason');
 ref text:=trim(request->>'reference'); base text:=request->>'base';
 result text; details jsonb:='{}'; prior kaya_private.intakes; fingerprint text:=encode(sha256(convert_to(request::text,'UTF8')),'hex');
begin
 perform pg_advisory_xact_lock(hashtextextended(tenant::text,0));
 select * into strict actor from public.memberships where lender_id=tenant and user_id=auth.uid() and active for share;
 if marker is null or coalesce(length(note),0) not between 3 and 250 or octet_length(request::text)>4000 then raise exception 'Invalid request';end if;
 if action='correct' then
   if not ('import'=any(kaya_private.allowed(actor))) then raise exception 'Access denied';end if;
 elsif action in ('restore','invite','revoke') then
   if actor.role_name<>'executive' or not ('roles'=any(kaya_private.allowed(actor))) then raise exception 'Access denied';end if;
 else raise exception 'Unsupported operation';end if;
 select * into prior from kaya_private.intakes where lender=tenant and author=actor.user_id and request_id=marker;
 if found then
   if prior.fingerprint<>fingerprint then raise exception 'Request conflict';end if;
   return prior.receipt->>'result';
 end if;
 if action='correct' then
   select * into strict loan from public.cases where lender_id=tenant and case_ref=(request->>'id')::uuid for update;
   if loan.version is distinct from (request->>'version')::int or coalesce(city_name,'') !~ '^[A-Za-z][A-Za-z ]{1,39}$' or city_name=loan.city then raise exception 'Invalid or stale correction';end if;
   update public.cases set city=city_name,version=version+1 where id=loan.id;
   details:=jsonb_build_object('changes',jsonb_build_array(jsonb_build_object('field','City','before',loan.city,'after',city_name)));
   result:='City corrected';
 else
   if action='invite' then
     if coalesce(ref,'') !~ '^[a-zA-Z0-9_-]{3,64}$' or coalesce(base,'') not in ('manager','caller','field') then raise exception 'Invalid staff reference';end if;
   else
     select * into strict staff from public.memberships where lender_id=tenant and active and staff_no=(request->>'target')::int and role_name<>'executive' for update;
     base:=staff.role_name;
   end if;
   if action='revoke' then
     update public.memberships set active=false where lender_id=tenant and user_id=staff.user_id;
     result:='Revoked membership '||staff.staff_no;
   else
     insert into kaya_private.access_requests(lender,author,request_id,operation,staff,reference,base_role)
       values(tenant,actor.user_id,marker,action,staff.staff_no,case when action='invite' then ref end,base);
     result:=case when action='invite' then 'Invitation requested' else 'Restoration requested for member '||staff.staff_no end;
   end if;
 end if;
 insert into kaya_private.audit_events(lender_id,actor,case_id,event_type,payload)
 values(tenant,actor.user_id,loan.id,case when action='correct' then 'correct' else 'roles' end,
 details||jsonb_build_object('type',action,'text',result,'reason',note,'source','Administration','status','Applied','batch',marker));
 insert into kaya_private.intakes values(tenant,actor.user_id,marker,fingerprint,jsonb_build_object('result',result));
 return result;
end;$$;
revoke all on function public.kaya_admin(uuid,jsonb) from public,anon;
grant execute on function public.kaya_admin(uuid,jsonb) to authenticated;
commit;
