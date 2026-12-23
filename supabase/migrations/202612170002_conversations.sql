begin;
create table kaya_private.chats (
 lender uuid references public.lenders, member_id uuid not null, id uuid not null,
 role_name text not null, rights text[] not null, body jsonb not null,
 updated timestamptz not null default now(), primary key(lender,member_id,id)
);
alter table kaya_private.chats enable row level security;
revoke all on kaya_private.chats from public,anon,authenticated;
-- Only the member who created a thread can load it, and only within the same effective role.
create function public.kaya_chats(tenant uuid, operation text, thread_id uuid default null, payload jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.memberships; answer jsonb;
begin
 select * into strict m from public.memberships where lender_id=tenant and user_id=auth.uid() and active for share;
 if operation='list' then
 select coalesce(jsonb_agg(c.body order by c.updated desc),'[]'::jsonb) into answer from kaya_private.chats c
 where c.lender=tenant and c.member_id=m.user_id and c.role_name=m.role_name and c.rights=kaya_private.allowed(m)
 and not exists (select 1 from jsonb_object_keys(c.body->'versions') ref
 where not exists(select from public.cases x where x.lender_id=tenant and x.case_ref=ref::uuid
 and (m.role_name in ('manager','executive') or x.owner_id=m.user_id)));
 return answer;
 elsif operation='delete' then
 delete from kaya_private.chats where lender=tenant and member_id=m.user_id and id=thread_id;
 elsif operation='save' and jsonb_typeof(payload)='object' and payload->>'id'=thread_id::text and octet_length(payload::text)<=1500000 and jsonb_typeof(payload->'versions')='object' then
 if exists (select 1 from jsonb_object_keys(payload->'versions') ref
 where not exists(select from public.cases x where x.lender_id=tenant and x.case_ref=ref::uuid
 and (m.role_name in ('manager','executive') or x.owner_id=m.user_id))) then raise exception 'Outside workspace'; end if;
 insert into kaya_private.chats values(tenant,m.user_id,thread_id,m.role_name,kaya_private.allowed(m),payload,now())
 on conflict(lender,member_id,id) do update set body=excluded.body,role_name=excluded.role_name,rights=excluded.rights,updated=now();
 else raise exception 'Invalid conversation'; end if;
 return 'true'::jsonb;
end $$;
revoke all on function public.kaya_chats(uuid,text,uuid,jsonb) from public,anon;
grant execute on function public.kaya_chats(uuid,text,uuid,jsonb) to authenticated;
commit;
