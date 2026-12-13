-- Inventario de respaldo. El inventario completo también recupera objetos anteriores.
create or replace function public.archivos_para_respaldo(p_desde timestamptz)
returns table (bucket text, nombre text, cambiado timestamptz, bytes bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  return query
    select o.bucket_id::text, o.name::text, coalesce(o.updated_at, o.created_at),
           coalesce((o.metadata ->> 'size')::bigint, 0)
      from storage.objects o
     where o.bucket_id in ('adjuntos', 'solicitudes', 'vigilancia-proyectos', 'facturas-fiscales')
       and o.name is not null
       and coalesce(o.updated_at, o.created_at) > coalesce(p_desde, '-infinity'::timestamptz)
     order by 3,1,2;
end $$;
revoke all on function public.archivos_para_respaldo(timestamptz) from public, anon, authenticated;
grant execute on function public.archivos_para_respaldo(timestamptz) to service_role;

-- Preparar el ejemplar laboral es independiente de la configuración de correo.
-- Solo personal asistencial con acceso. El barrido rescata también firmas recientes de fechas antiguas.
create or replace function public.constancias_por_preparar(p_consultas uuid[] default null, p_limite int default 10)
returns table (consulta_id uuid)
language sql stable security definer set search_path = '' as $$
  select c.id from clinico.consultas c
    join clinico.aptitudes a on a.consulta_id=c.id and a.org_id=c.org_id and a.trabajador_id=c.trabajador_id
    join public.trabajadores t on t.id=c.trabajador_id and t.org_id=c.org_id and t.empresa_id=c.empresa_id
   where auth.uid() is not null and c.estado='firmada'
     and public.es_clinico(c.org_id) and public.puede_ver_empresa(c.org_id,c.empresa_id)
     and (p_consultas is null or c.id=any(p_consultas))
     and (p_consultas is not null or c.fecha>=public.hoy_caracas()-30
          or c.firmada_en>=((public.hoy_caracas()-30)::timestamp at time zone 'America/Caracas'))
     and not exists (select 1 from public.constancias_listas l where l.consulta_id=c.id)
   order by c.firmada_en desc nulls last,c.fecha desc,c.id
   limit least(greatest(coalesce(p_limite,10),1),50)
$$;
revoke all on function public.constancias_por_preparar(uuid[],int) from public,anon;
grant execute on function public.constancias_por_preparar(uuid[],int) to authenticated;

-- Solo datos laborales. La descarga conserva la autorización independiente de entregar_constancia_rrhh.
create or replace function actividad_privada.historial_aptitud(p_org uuid,p_empresa uuid,p_texto text,
 p_desde date,p_hasta date,p_pagina int,p_pendientes boolean,p_servicio boolean)
returns table(consulta_id uuid,trabajador text,fecha date,lista boolean,total bigint)
language sql stable security definer set search_path = '' as $$
  with permitidas as (
    select c.id,concat_ws(' ',t.nombres,t.apellidos) as persona,c.fecha as dia,
           (l.consulta_id is not null) as disponible
    from clinico.consultas c
    join public.trabajadores t on t.id=c.trabajador_id and t.org_id=c.org_id and t.empresa_id=c.empresa_id
    join clinico.aptitudes a on a.consulta_id=c.id and a.org_id=c.org_id and a.trabajador_id=c.trabajador_id
    left join public.constancias_listas l on l.consulta_id=c.id and l.empresa_id=c.empresa_id
      and l.org_id=c.org_id and l.trabajador_id=c.trabajador_id
    where auth.uid() is not null and c.org_id=p_org and c.estado='firmada'
      and (p_empresa is null or c.empresa_id=p_empresa)
      and (case when p_servicio then public.es_clinico(c.org_id) and public.puede_ver_empresa(c.org_id,c.empresa_id)
            else actividad_privada.rrhh_empresa(c.org_id,c.empresa_id) and public.permiso_portal(c.org_id,'descargas') end)
      and (p_desde is null or c.fecha>=p_desde) and (p_hasta is null or c.fecha<=p_hasta)
      and (not p_pendientes or l.consulta_id is null)
      and strpos(lower(concat_ws(' ',t.nombres,t.apellidos)),lower(left(trim(coalesce(p_texto,'')),80)))>0
  )
  select id,persona,dia,disponible,count(*) over() from permitidas
    order by dia desc,id limit 20 offset (greatest(0,least(p_pagina,100000)) * 20)
$$;
revoke all on function actividad_privada.historial_aptitud(uuid,uuid,text,date,date,int,boolean,boolean) from public,anon,authenticated;
grant execute on function actividad_privada.historial_aptitud(uuid,uuid,text,date,date,int,boolean,boolean) to authenticated;
create or replace function public.historial_aptitud(p_org uuid,p_empresa uuid,p_texto text,
 p_desde date,p_hasta date,p_pagina int,p_pendientes boolean,p_servicio boolean)
returns table(consulta_id uuid,trabajador text,fecha date,lista boolean,total bigint)
language sql stable security invoker set search_path = '' as $$
 select * from actividad_privada.historial_aptitud(p_org,p_empresa,p_texto,p_desde,p_hasta,p_pagina,p_pendientes,p_servicio)
$$;
revoke all on function public.historial_aptitud(uuid,uuid,text,date,date,int,boolean,boolean) from public,anon;
grant execute on function public.historial_aptitud(uuid,uuid,text,date,date,int,boolean,boolean) to authenticated;

-- Un aviso opaco por empresa, sin identificadores de pacientes ni contenido del documento.
create table public.pulso_portal (
  org_id uuid not null references public.organizaciones(id) on delete cascade,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  marca uuid not null default gen_random_uuid(),
  primary key(org_id,empresa_id)
);
create index pulso_portal_empresa on public.pulso_portal(empresa_id);
alter table public.pulso_portal enable row level security;
revoke all on public.pulso_portal from public,anon,authenticated;
grant select on public.pulso_portal to authenticated;
create policy pulso_empresa on public.pulso_portal for select to authenticated using (
  (select auth.uid()) is not null and (
    org_id = any ((select public.orgs_con(p_sin_limite => true))::uuid[])
    or (org_id::text || empresa_id::text) = any ((select public.pares_limitados())::text[])
  )
  and public.permiso_portal(org_id,'descargas')
);
create function actividad_privada.pulso() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not public.es_base_local() then
    insert into public.pulso_portal(org_id,empresa_id) values(new.org_id,new.empresa_id)
    on conflict(org_id,empresa_id) do update set marca=gen_random_uuid();
  end if;
  return null;
end $$;
revoke all on function actividad_privada.pulso() from public,anon,authenticated;
create trigger despertar_portal after insert or update of contenido on public.constancias_listas
for each row execute function actividad_privada.pulso();
do $$ begin
  if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
    alter publication supabase_realtime add table public.pulso_portal;
  end if;
end $$;
