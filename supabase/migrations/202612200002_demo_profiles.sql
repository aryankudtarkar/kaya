begin;
-- Opt in a single pilot operator per sandbox. No client grants or login grants.
create table kaya_private.demo_profiles(
 lender uuid not null, operator_id uuid not null, profile_id uuid not null,
 primary key(lender,profile_id),
 foreign key(lender,operator_id) references public.memberships(lender_id,user_id),
 foreign key(lender,profile_id) references public.memberships(lender_id,user_id),
 check(operator_id<>profile_id)
);
alter table kaya_private.demo_profiles enable row level security;
revoke all on kaya_private.demo_profiles from public,anon,authenticated;

create function public.kaya_demo_profiles(tenant uuid)
returns table(staff integer,label text,role_name text)
language sql stable security definer set search_path='' as $$
 select p.staff_no,p.display_name,p.role_name
 from kaya_private.demo_profiles d
 join public.lenders l on l.id=d.lender and l.synthetic
 join public.memberships a on a.lender_id=l.id and a.user_id=d.operator_id
 join public.memberships p on p.lender_id=l.id and p.user_id=d.profile_id
 where l.id=tenant and a.user_id=auth.uid() and a.active and a.role_name='executive'
 and a.restricted_to is null and p.active and p.role_name in ('manager','field','caller')
 and not exists(select from public.memberships x where x.user_id=p.user_id and x.lender_id<>tenant)
 order by case p.role_name when 'manager' then 0 when 'field' then 1 else 2 end,p.staff_no
$$;

-- This changes application scope only. Auth identity, JWT and RLS stay untouched.
create function kaya_private.actor(tenant uuid) returns uuid
language plpgsql stable set search_path='' as $$
declare requested text:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-kaya-profile'; target uuid;
begin
 if requested is null then return auth.uid();end if;
 select m.user_id into strict target from public.kaya_demo_profiles(tenant) p
 join public.memberships m on m.lender_id=tenant and m.staff_no=p.staff
 where p.staff=requested::integer;
 return target;
end$$;
revoke all on function kaya_private.actor(uuid) from public,anon,authenticated;

create function public.kaya_demo_context(tenant uuid) returns table(role_name text,restricted_to text[])
language sql stable security definer set search_path='' as $$
 select m.role_name,m.restricted_to from public.memberships m
 where m.lender_id=tenant and m.user_id=kaya_private.actor(tenant) and m.active
$$;
revoke all on function public.kaya_demo_profiles(uuid),public.kaya_demo_context(uuid) from public,anon;
grant execute on function public.kaya_demo_profiles(uuid),public.kaya_demo_context(uuid) to authenticated;

-- Keep the existing RPC validation and grants, including nested calls.
do $patch$
declare f regprocedure; src text;
begin
 for f in select unnest(array[
 'public.kaya_workspace(uuid,integer)'::regprocedure,
 'public.kaya_sync(uuid,uuid[],text,bigint,text)'::regprocedure,
 'public.kaya_chats(uuid,text,uuid,jsonb)'::regprocedure,
 'public.kaya_history(uuid,bigint)'::regprocedure,
 'public.kaya_decide(uuid,jsonb)'::regprocedure,
 'public.kaya_restrict(uuid,jsonb)'::regprocedure,
 'public.kaya_file(uuid,jsonb)'::regprocedure,
 'public.kaya_intake(uuid,jsonb)'::regprocedure,
 'public.kaya_admin(uuid,jsonb)'::regprocedure
 ]) loop
   src:=pg_get_functiondef(f);
   if strpos(src,'auth.uid()')=0 then raise exception 'Unexpected identity lookup in %',f;end if;
   execute replace(src,'auth.uid()','kaya_private.actor(tenant)');
 end loop;
end $patch$;

create function kaya_private.demo_attribution() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and auth.uid()<>new.actor and exists(
  select from kaya_private.demo_profiles d where d.operator_id=auth.uid() and d.profile_id=new.actor and d.lender=new.lender_id)
 then new.payload:=new.payload||jsonb_build_object('demoOperator',(select staff_no from public.memberships where lender_id=new.lender_id and user_id=auth.uid()));end if;
 return new;
end$$;
revoke all on function kaya_private.demo_attribution() from public,anon,authenticated;
create trigger demo_attribution before insert on kaya_private.audit_events
 for each row when (nullif(current_setting('request.headers',true),'') is not null)
 execute function kaya_private.demo_attribution();
commit;
