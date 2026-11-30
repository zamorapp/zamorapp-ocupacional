-- Proyectos y sucursales de una empresa. Los intervalos son [desde, hasta).
create extension if not exists btree_gist with schema extensions;

alter table public.empresas
  add column gestiona_proyectos boolean not null default false,
  add column gestiona_sucursales boolean not null default false;

update public.empresas e set gestiona_sucursales = true
where exists (select from public.sedes s where s.empresa_id = e.id);

create table public.proyectos_empresa (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizaciones on delete cascade,
  empresa_id uuid not null references public.empresas on delete cascade,
  contrato text not null check (contrato ~ '^[A-Z0-9][A-Z0-9-]{0,39}$'),
  nombre text not null check (length(btrim(nombre)) between 1 and 500),
  desde date not null,
  hasta date,
  check (hasta is null or hasta > desde),
  unique (empresa_id, contrato),
  unique (org_id, empresa_id, id)
);
create index proyectos_empresa_org on public.proyectos_empresa(org_id);

create table public.asignaciones_empresa (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizaciones on delete cascade,
  empresa_id uuid not null references public.empresas on delete cascade,
  trabajador_id uuid not null references public.trabajadores on delete cascade,
  proyecto_id uuid,
  sede_id uuid references public.sedes,
  desde date not null,
  hasta date,
  check (hasta is null or hasta > desde),
  foreign key (org_id, empresa_id, proyecto_id)
    references public.proyectos_empresa(org_id, empresa_id, id),
  exclude using gist (trabajador_id with =, daterange(desde, hasta, '[)') with &&)
);
create index asignaciones_empresa_org on public.asignaciones_empresa(org_id, empresa_id);
create index asignaciones_empresa_empresa on public.asignaciones_empresa(empresa_id);
create index asignaciones_empresa_proyecto on public.asignaciones_empresa(org_id, empresa_id, proyecto_id);
create index asignaciones_empresa_sede on public.asignaciones_empresa(sede_id);
create index asignaciones_empresa_trabajador on public.asignaciones_empresa(trabajador_id, desde);

alter table public.proyectos_empresa enable row level security;
alter table public.asignaciones_empresa enable row level security;
revoke all on public.proyectos_empresa, public.asignaciones_empresa from public, anon, authenticated;
grant select, insert on public.proyectos_empresa to authenticated;
grant select on public.asignaciones_empresa to authenticated;

-- Mismo ámbito de empresa que las demás tablas. La asignación se usa para excluir
-- casos también cuando un rol tiene acceso solo a agregados del informe.
create policy proyectos_empresa_lectura on public.proyectos_empresa for select to authenticated
using (org_id = any ((select public.orgs_con(p_sin_limite => true))::uuid[])
  or (org_id::text || empresa_id::text) = any ((select public.pares_limitados())::text[]));
create policy asignaciones_empresa_lectura on public.asignaciones_empresa for select to authenticated
using (org_id = any ((select public.orgs_con(p_sin_limite => true))::uuid[])
  or (org_id::text || empresa_id::text) = any ((select public.pares_limitados())::text[]));
create policy proyectos_empresa_alta on public.proyectos_empresa for insert to authenticated
with check (
  (org_id = any ((select public.orgs_con('{administrador}', p_sin_limite => true))::uuid[])
    or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{administrador}'))::text[]))
  and exists (select from public.empresas e where e.id = proyectos_empresa.empresa_id
    and e.org_id = proyectos_empresa.org_id and e.activa and e.gestiona_proyectos and not e.es_particular)
);

create function public.asignar_ambito_empresa(p_trabajador uuid, p_empresa uuid, p_proyecto uuid, p_sede uuid, p_desde date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  e public.empresas;
  anterior public.asignaciones_empresa;
  vence date;
  nuevo uuid;
begin
  if auth.uid() is null or p_desde is null then
    raise exception 'Indica la fecha de inicio.' using errcode = '22023';
  end if;
  select x.* into e from public.empresas x where x.id = p_empresa and x.activa and not x.es_particular;
  if not found or public.mi_rol(e.org_id) is distinct from 'administrador'::public.rol_usuario
    or not public.puede_ver_empresa(e.org_id, e.id) then
    raise exception 'Empresa fuera de tu alcance.' using errcode = '42501';
  end if;
  perform 1 from public.trabajadores t where t.id = p_trabajador and t.org_id = e.org_id and t.empresa_id = e.id for update;
  if not found then raise exception 'El trabajador no pertenece a esta empresa.' using errcode = '22023'; end if;

  if p_proyecto is not null then
    select p.hasta into vence from public.proyectos_empresa p
    where p.id = p_proyecto and p.empresa_id = e.id and p.org_id = e.org_id and p.desde <= p_desde
      and (p.hasta is null or p_desde < p.hasta);
    if not found or not e.gestiona_proyectos then raise exception 'El proyecto no está habilitado para esa fecha.' using errcode = '22023'; end if;
  end if;
  if p_sede is not null and (not e.gestiona_sucursales or not exists (
    select from public.sedes s where s.id = p_sede and s.org_id = e.org_id and s.empresa_id = e.id and s.activa
  )) then raise exception 'La sucursal debe estar activa en esta empresa.' using errcode = '22023'; end if;

  select a.* into anterior from public.asignaciones_empresa a
  where a.trabajador_id = p_trabajador and a.empresa_id = e.id
  order by a.desde desc limit 1;
  if found then
    if anterior.desde = p_desde and (anterior.proyecto_id, anterior.sede_id) is not distinct from (p_proyecto, p_sede) then
      return anterior.id;
    end if;
    if anterior.desde >= p_desde then raise exception 'La fecha debe ser posterior a la última asignación.' using errcode = '22023'; end if;
    update public.asignaciones_empresa set hasta = p_desde
    where id = anterior.id and (hasta is null or hasta > p_desde);
  end if;
  insert into public.asignaciones_empresa (org_id, empresa_id, trabajador_id, proyecto_id, sede_id, desde, hasta)
  values (e.org_id, e.id, p_trabajador, p_proyecto, p_sede, p_desde, vence) returning id into nuevo;
  return nuevo;
end $$;
revoke all on function public.asignar_ambito_empresa(uuid,uuid,uuid,uuid,date) from public, anon;
grant execute on function public.asignar_ambito_empresa(uuid,uuid,uuid,uuid,date) to authenticated;

-- Invocador: RLS protege las asignaciones y también las filas del informe que llama esta función.
create function public.en_ambito_empresa(p_empresa uuid, p_trabajador uuid, p_fecha date, p_ambito text, p_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select case p_ambito
    when 'general' then not exists (
      select from public.asignaciones_empresa a
      where a.empresa_id = p_empresa and a.trabajador_id = p_trabajador
        and daterange(a.desde,a.hasta,'[)') @> p_fecha and a.proyecto_id is not null
    )
    when 'proyecto' then exists (
      select from public.asignaciones_empresa a where a.empresa_id = p_empresa and a.trabajador_id = p_trabajador
        and daterange(a.desde,a.hasta,'[)') @> p_fecha and a.proyecto_id = p_id
    )
    when 'sucursal' then exists (
      select from public.asignaciones_empresa a where a.empresa_id = p_empresa and a.trabajador_id = p_trabajador
        and daterange(a.desde,a.hasta,'[)') @> p_fecha and a.sede_id = p_id
    )
    when 'consolidado' then exists (
      select from public.asignaciones_empresa a where a.empresa_id = p_empresa and a.trabajador_id = p_trabajador
        and daterange(a.desde,a.hasta,'[)') @> p_fecha and a.proyecto_id is not null
    )
    else false
  end
$$;
revoke all on function public.en_ambito_empresa(uuid,uuid,date,text,uuid) from public, anon;
grant execute on function public.en_ambito_empresa(uuid,uuid,date,text,uuid) to authenticated;

-- Los ámbitos se leen desde la copia de Escritorio. La asignación de intervalos
-- se confirma en la nube para que dos equipos no puedan pisar el historial.
insert into sync.tablas(nombre,clinica,subible)
values ('public.proyectos_empresa',false,false),('public.asignaciones_empresa',false,false);
alter table public.proyectos_empresa add column version bigint not null default 1;
alter table public.asignaciones_empresa add column version bigint not null default 1;
create trigger sync_version before insert or update on public.proyectos_empresa for each row execute function sync.versionar();
create trigger sync_version before insert or update on public.asignaciones_empresa for each row execute function sync.versionar();
create trigger sync_anotar after insert or update or delete on public.proyectos_empresa for each row execute function sync.anotar();
create trigger sync_anotar after insert or update or delete on public.asignaciones_empresa for each row execute function sync.anotar();

create function public.vigilancia_ambito_empresa(p_empresa uuid,p_desde date,p_hasta date,p_ambito text,p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  with empresa as (
    select e.id from public.empresas e
    where e.id = p_empresa and not e.es_particular and p_hasta between p_desde and p_desde + 366
      and (
        (p_id is null and p_ambito in ('general','consolidado')) or
        (p_ambito = 'proyecto' and exists(select from public.proyectos_empresa x where x.empresa_id=e.id and x.id=p_id)) or
        (p_ambito = 'sucursal' and exists(select from public.sedes x where x.empresa_id=e.id and x.id=p_id))
      )
  ), c as (
    select q.id,q.trabajador_id,q.fecha,q.motivo_id
    from public.consultas q join empresa e on e.id=q.empresa_id
    where q.fecha between p_desde and p_hasta and q.estado <> 'borrador'
      and public.en_ambito_empresa(q.empresa_id,q.trabajador_id,q.fecha,p_ambito,p_id)
  ), dx as (
    select d.cie10,d.descripcion,c.trabajador_id from public.diagnosticos d join c on c.id=d.consulta_id
  ), causas as (
    select cie10,min(descripcion) descripcion,count(*) cantidad,count(distinct trabajador_id) personas
    from dx group by cie10
  ), nomina as (
    select distinct a.trabajador_id
    from public.asignaciones_empresa a join empresa e on e.id=a.empresa_id
    join public.trabajadores t on t.id=a.trabajador_id
    where daterange(a.desde,a.hasta,'[)') && daterange(p_desde,p_hasta,'[]')
      and ((p_ambito='proyecto' and a.proyecto_id=p_id) or (p_ambito='sucursal' and a.sede_id=p_id)
        or (p_ambito='consolidado' and a.proyecto_id is not null))
    union
    select t.id from public.trabajadores t join empresa e on e.id=t.empresa_id
    where p_ambito='general' and t.estado in ('activo','reposo')
      and public.en_ambito_empresa(t.empresa_id,t.id,p_hasta,p_ambito,p_id)
  ), eventos as (
    select q.tipo from public.eventos_visibles() q join empresa e on e.id=q.empresa_id
    where (q.fecha_hora at time zone 'America/Caracas')::date between p_desde and p_hasta
      and public.en_ambito_empresa(q.empresa_id,q.trabajador_id,(q.fecha_hora at time zone 'America/Caracas')::date,p_ambito,p_id)
  )
  select case when exists(select from empresa) then jsonb_build_object(
    'poblacion',(select count(*) from nomina),
    'consultas',(select count(*) from c),
    'personas',(select count(distinct trabajador_id) from c),
    'diagnosticos',(select count(*) from dx),
    'personas_con_diagnostico',(select count(distinct trabajador_id) from dx),
    'accidentes',(select count(*) from eventos where tipo='accidente'),
    'incidentes',(select count(*) from eventos where tipo='incidente'),
    'por_mes',coalesce((select jsonb_agg(to_jsonb(m) order by mes) from (
      select date_trunc('month',fecha)::date mes,count(*) cantidad from c group by 1
    ) m),'[]'::jsonb),
    'causas',coalesce((select jsonb_agg(to_jsonb(k) order by cantidad desc,cie10) from causas k),'[]'::jsonb)
  ) end
$$;
revoke all on function public.vigilancia_ambito_empresa(uuid,date,date,text,uuid) from public,anon;
grant execute on function public.vigilancia_ambito_empresa(uuid,date,date,text,uuid) to authenticated;

create function public.eventos_visibles_ambito_general()
returns setof public.eventos language sql stable set search_path = '' as $$
  select q.* from public.eventos_visibles() q
  where public.en_ambito_empresa(q.empresa_id,q.trabajador_id,(q.fecha_hora at time zone 'America/Caracas')::date,'general',null)
$$;
revoke all on function public.eventos_visibles_ambito_general() from public,anon;
grant execute on function public.eventos_visibles_ambito_general() to authenticated;

-- Todos los cuadros generales que leen consultas usan la fecha del acto clínico.
-- Se preservan las funciones y los permisos existentes, incluso para clientes anteriores.
do $m$
declare fn regprocedure;
  original text;
  cambiado text;
begin
  foreach fn in array array[
    'public.reporte_vigilancia(uuid,date,date)'::regprocedure,
    'public.vigilancia_series(uuid,date,date)'::regprocedure,
    'public.vigilancia_complemento(uuid,date,date)'::regprocedure,
    'public.vigilancia_legal(uuid,date,date)'::regprocedure,
    'public.reporte_indicadores(text,uuid,date,date,jsonb)'::regprocedure,
    'public.reporte_listado(text,uuid,date,date,jsonb)'::regprocedure,
    'public.reporte_enfermeria(text,uuid,date,date,jsonb)'::regprocedure,
    'public.indices_accidentalidad(uuid,date,date)'::regprocedure
  ] loop
    original := pg_get_functiondef(fn);
    cambiado := regexp_replace(original, 'public\.consultas (c2?)\M',
      '(select q.* from public.consultas q where public.en_ambito_empresa(q.empresa_id,q.trabajador_id,q.fecha,''general'',null)) \1','g');
    cambiado := regexp_replace(cambiado, 'poblacion as \(\s*select \* from trab\M',
      'poblacion as (select * from (select * from trab t where public.en_ambito_empresa(coalesce(p_empresa,(select w.empresa_id from public.trabajadores w where w.id=t.id)),t.id,p_hasta,''general'',null)) t','g');
    cambiado := regexp_replace(cambiado, 'public\.reposos r\M',
      '(select q.* from public.reposos q where public.en_ambito_empresa(coalesce((select v.empresa_id from public.consultas v where v.id=q.consulta_id),(select w.empresa_id from public.trabajadores w where w.id=q.trabajador_id)),q.trabajador_id,q.desde,''general'',null)) r','g');
    if fn = 'public.reporte_enfermeria(text,uuid,date,date,jsonb)'::regprocedure then
      cambiado := replace(cambiado, 'where v_tasas and (p_empresa is null or t.empresa_id = p_empresa)',
        'where v_tasas and (p_empresa is null or t.empresa_id = p_empresa) and public.en_ambito_empresa(t.empresa_id,t.id,p_hasta,''general'',null)');
    end if;
    if fn = 'public.vigilancia_legal(uuid,date,date)'::regprocedure then
      cambiado := replace(cambiado, 'and t.estado in (''activo'', ''reposo'')',
        'and t.estado in (''activo'', ''reposo'') and public.en_ambito_empresa(t.empresa_id,t.id,p_hasta,''general'',null)');
    end if;
    cambiado := replace(cambiado, 'public.eventos_visibles()', 'public.eventos_visibles_ambito_general()');
    cambiado := regexp_replace(cambiado, 'public\.(eventos|eventos_empresa) ev\M',
      '(select q.* from public.\1 q where public.en_ambito_empresa(q.empresa_id,q.trabajador_id,(q.fecha_hora at time zone ''America/Caracas'')::date,''general'',null)) ev','g');
    if cambiado = original then raise exception 'No se encontró la fuente de registros de %',fn; end if;
    execute cambiado;
  end loop;
end
$m$;
