begin;
-- El titular ve la bandeja. Los enlaces públicos solo escriben mediante una función restringida.
create table public.invitaciones_evaluacion (
 id uuid primary key default gen_random_uuid(), org_id uuid not null references public.organizaciones(id),
 empresa text not null check(length(trim(empresa)) between 2 and 140),
 huella bytea unique not null, vence timestamptz not null default now()+interval '168 hours', anulada boolean not null default false
);
create index invitaciones_evaluacion_org on public.invitaciones_evaluacion(org_id,vence);
create table public.pedidos_evaluacion (
 id uuid primary key default gen_random_uuid(), invitacion uuid not null references public.invitaciones_evaluacion(id),
 creado timestamptz not null default now(), nombres text not null, apellidos text not null, examenes text[] not null,
 huella bytea unique, datos jsonb, completado timestamptz,
 unique(invitacion,nombres,apellidos)
);
alter table public.invitaciones_evaluacion enable row level security;
alter table public.pedidos_evaluacion enable row level security;
revoke all on public.invitaciones_evaluacion,public.pedidos_evaluacion from public,anon,authenticated;
grant select on public.invitaciones_evaluacion,public.pedidos_evaluacion to authenticated;
grant insert(org_id,empresa,huella),update(anulada) on public.invitaciones_evaluacion to authenticated;
create policy titular_lee on public.invitaciones_evaluacion for select to authenticated using(public.es_titular_administrativo(org_id));
create policy titular_invita on public.invitaciones_evaluacion for insert to authenticated with check(public.es_titular_administrativo(org_id));
create policy titular_retira on public.invitaciones_evaluacion for update to authenticated using(public.es_titular_administrativo(org_id)) with check(anulada);
create policy titular_pedidos on public.pedidos_evaluacion for select to authenticated using(exists(select from public.invitaciones_evaluacion i where i.id=invitacion and public.es_titular_administrativo(i.org_id)));

create function public.pedido_invitado(p_clave text,p_accion text,p_datos jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 i public.invitaciones_evaluacion;
 h bytea;
 destino uuid;
 personal text;
 examenes text[];
 n text := trim(p_datos->>'nombres');
 a text := trim(p_datos->>'apellidos');
 fecha date;
begin
 if p_clave is null or p_clave !~ '^[0-9a-f]{64}$' or p_datos is null or jsonb_typeof(p_datos)<>'object' or length(p_datos::text)>2500 then return null; end if;
 h:=sha256(convert_to(p_clave,'UTF8'));
 select * into i from public.invitaciones_evaluacion where huella=h for update;
 if i.id is null then
   select id,invitacion into destino,i.id from public.pedidos_evaluacion where huella=h;
   if destino is null then return null; end if;
   select x.* into i from public.invitaciones_evaluacion x where x.id=i.id for update;
 end if;
 if i.id is null or i.anulada or i.vence<=now() then return null; end if;
 if p_accion='ver' then
   return jsonb_build_object('empresa',i.empresa,'individual',destino is not null);
 end if;
 if coalesce(length(n),0) not between 1 and 90 or coalesce(length(a),0) not between 1 and 90 then return null; end if;
 if destino is null and p_accion='pedir' then
   if (select count(*) from public.pedidos_evaluacion where invitacion=i.id)>=100 or jsonb_typeof(p_datos->'examenes') is distinct from 'array' then return null; end if;
   select array_agg(distinct trim(t)) into examenes from jsonb_array_elements_text(p_datos->'examenes') t;
   if coalesce(cardinality(examenes),0) not between 1 and 16 or exists(select from unnest(examenes) x where x is null or length(x) not between 2 and 120) then return null; end if;
   personal:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
   insert into public.pedidos_evaluacion(invitacion,nombres,apellidos,examenes,huella)
   values(i.id,n,a,examenes,sha256(convert_to(personal,'UTF8'))) on conflict do nothing;
   if not found then return jsonb_build_object('duplicado',true); end if;
   return jsonb_build_object('personal',personal);
 end if;
 if destino is not null and p_accion='completar' then
   if not coalesce((p_datos->>'nacimiento') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     and (p_datos->>'cedula') ~* '^([VE]-?)?[0-9]{4,12}$'
     and (p_datos->>'correo') ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
     and length(trim(p_datos->>'direccion')) between 4 and 300
     and (p_datos->>'telefono') ~ '^[+]?[0-9]{7,15}$' and p_datos->'acepto'='true'::jsonb,false) then return null; end if;
   fecha:=(p_datos->>'nacimiento')::date;
   if fecha < date '1900-01-01' or fecha>(now() at time zone 'America/Caracas')::date then return null; end if;
   update public.pedidos_evaluacion set huella=null,completado=now(),
    datos=jsonb_build_object('nombres',n,'apellidos',a,'cedula',p_datos->>'cedula','nacimiento',fecha,'direccion',p_datos->>'direccion','correo',p_datos->>'correo','telefono',p_datos->>'telefono')
    where id=destino and huella=h and completado is null;
   if found then return jsonb_build_object('ok',true); end if;
 end if;
 return null;
exception when invalid_datetime_format or datetime_field_overflow then return null;
end $$;
revoke all on function public.pedido_invitado(text,text,jsonb) from public;
grant execute on function public.pedido_invitado(text,text,jsonb) to anon,authenticated;
commit;
