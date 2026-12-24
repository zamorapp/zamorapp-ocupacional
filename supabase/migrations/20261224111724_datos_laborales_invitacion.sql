begin;
-- Las solicitudes anteriores se conservan sin asignarles datos laborales.
alter table public.invitaciones_evaluacion
  add column razon_social text,
  add column rif text,
  add column telefono_empresa text,
  add column direccion_empresa text;
alter table public.pedidos_evaluacion
  add column tipo_evaluacion text,
  add column cargo text,
  add column departamento text;

create or replace function public.pedido_invitado(p_clave text,p_accion text,p_datos jsonb)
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
 razon text:=trim(p_datos->>'razon_social');
 fiscal text:=nullif(upper(trim(p_datos->>'rif')),'');
 tel text:=nullif(trim(p_datos->>'telefono_empresa'),'');
 dir_empresa text:=nullif(trim(p_datos->>'direccion_empresa'),'');
 tipo text := trim(p_datos->>'tipo_evaluacion');
 puesto text := nullif(trim(p_datos->>'cargo'),'');
 area text := nullif(trim(p_datos->>'departamento'),'');
begin
 if p_clave is null or p_clave !~ '^[0-9a-f]{64}$' or p_datos is null or jsonb_typeof(p_datos)<>'object' or length(p_datos::text)>2500 then return null; end if;
 h:=sha256(convert_to(p_clave,'UTF8'));
 select * into i from public.invitaciones_evaluacion where huella=h for update;
 if i.id is null then
   select id,invitacion into destino,i.id from public.pedidos_evaluacion where huella=h;
   if destino is null then return null; end if;
   select x.* into i from public.invitaciones_evaluacion x where x.id=i.id for update;
 end if;
 if i.id is null or i.anulada or i.vence<=public.ahora() then return null; end if;
 if p_accion='ver' then
   return jsonb_build_object('empresa',coalesce(i.razon_social,i.empresa),'individual',destino is not null)
     || case when destino is null and i.razon_social is null then '{"solicitar_empresa":true}'::jsonb else '{}'::jsonb end;
 end if;
 if coalesce(length(n),0) not between 1 and 90 or coalesce(length(a),0) not between 1 and 90 then return null; end if;
 if destino is null and p_accion='pedir' then
   if jsonb_typeof(p_datos->'tipo_evaluacion') is distinct from 'string'
     or tipo !~ '[^[:space:]]' or length(tipo)>100
     or (p_datos ? 'cargo' and jsonb_typeof(p_datos->'cargo')<>'string')
     or (p_datos ? 'departamento' and jsonb_typeof(p_datos->'departamento')<>'string')
     or length(puesto)>120 or length(area)>120
     or concat_ws('',tipo,puesto,area) ~ '[[:cntrl:]]' then return null; end if;
   if (select count(*) from public.pedidos_evaluacion where invitacion=i.id)>=100 or jsonb_typeof(p_datos->'examenes') is distinct from 'array' then return null; end if;
   select array_agg(distinct trim(t)) into examenes from jsonb_array_elements_text(p_datos->'examenes') t;
   if coalesce(cardinality(examenes),0) not between 1 and 16 or exists(select from unnest(examenes) x where x is null or length(x) not between 2 and 120) then return null; end if;
   if i.razon_social is null then
     if jsonb_typeof(p_datos->'razon_social') is distinct from 'string'
       or length(razon) not between 2 and 140 or razon !~ '[^[:space:]]'
       or exists(select from jsonb_each(p_datos) x where x.key in ('rif','telefono_empresa','direccion_empresa') and jsonb_typeof(x.value)<>'string')
       or fiscal !~ '^[JGVEPC]-?[0-9]{8}-?[0-9]$'
       or length(tel)>30 or length(dir_empresa)>250 or concat_ws('',razon,tel,dir_empresa) ~ '[[:cntrl:]]' then return null; end if;
   elsif razon is not null and razon<>i.razon_social then return null;
   end if;
   personal:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
   insert into public.pedidos_evaluacion(invitacion,nombres,apellidos,tipo_evaluacion,cargo,departamento,examenes,huella)
   values(i.id,n,a,tipo,puesto,area,examenes,sha256(convert_to(personal,'UTF8'))) on conflict do nothing;
   if not found then return jsonb_build_object('duplicado',true); end if;
   if i.razon_social is null then
     update public.invitaciones_evaluacion set razon_social=razon, rif=fiscal, telefono_empresa=tel, direccion_empresa=dir_empresa where id=i.id;
   end if;
   return jsonb_build_object('personal',personal);
 end if;
 if destino is not null and p_accion='completar' then
   if not coalesce((p_datos->>'nacimiento') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     and (p_datos->>'cedula') ~* '^([VE]-?)?[0-9]{4,12}$'
     and (p_datos->>'correo') ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
     and length(trim(p_datos->>'direccion')) between 4 and 300
     and (p_datos->>'telefono') ~ '^[+]?[0-9]{7,15}$' and p_datos->'acepto'='true'::jsonb,false) then return null; end if;
   fecha:=(p_datos->>'nacimiento')::date;
   if fecha < date '1900-01-01' or fecha>(public.ahora() at time zone 'America/Caracas')::date then return null; end if;
   update public.pedidos_evaluacion set huella=null,completado=public.ahora(),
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
