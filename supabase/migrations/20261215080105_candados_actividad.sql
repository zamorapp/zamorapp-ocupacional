-- Reglas por miembro. Las actividades solo recortan permisos de cada rol.
-- El administrador, la facturación, los roles y el acceso clínico de empresa
-- nunca dependen de una concesión en este catálogo.
alter table public.miembros
  add column candados_actividad jsonb not null default '{}' check (jsonb_typeof(candados_actividad) = 'object'),
  add column revision_candados integer not null default 0 check (revision_candados >= 0);

create schema candados_privados;
revoke all on schema candados_privados from public, anon, authenticated, service_role;

create function candados_privados.actividades(p_rol public.rol_usuario)
returns text[] language sql immutable set search_path = '' as $$
  select case p_rol
    when 'enfermeria' then array['registro','signos','historia','citas','descargas']
    when 'gerente_empresa' then array['citas','relacion','descargas','nomina']
    when 'auditor' then array['relacion','descargas']
    when 'supervisor' then array['descargas']
    when 'delegado_prevencion' then array['descargas']
    else '{}'::text[]
  end
$$;

-- La vigencia se evalúa al comienzo de cada solicitud, incluso en una
-- transacción larga. La hora de la réplica nunca prolonga una concesión.
create function candados_privados.permitida(m public.miembros, p_actividad text)
returns boolean language sql stable set search_path = '' as $$
  select coalesce(m.activo and p_actividad = any(candados_privados.actividades(m.rol)) and
    case
      when not (m.candados_actividad ? p_actividad) then
        m.rol = 'enfermeria' or m.permisos_portal is null or p_actividad = any(m.permisos_portal)
      when m.candados_actividad -> p_actividad ->> 'modo' = 'permitido' then true
      when m.candados_actividad -> p_actividad ->> 'modo' = 'temporal' then
        not public.es_base_local() and
        (m.candados_actividad -> p_actividad ->> 'hasta')::timestamptz > statement_timestamp()
      else false
    end, false)
$$;

create function public.puede_actividad(p_org uuid, p_actividad text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros m
    where m.org_id=p_org and m.usuario_id=auth.uid() and candados_privados.permitida(m,p_actividad))
$$;

-- Filtro adicional para Enfermería. Las políticas que comprueban el rol y
-- las empresas se siguen aplicando también al resto de las cuentas.
create function public.orgs_actividad(p_actividad text)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select array(select m.org_id from public.miembros m
    where m.usuario_id=auth.uid() and m.activo
      and (m.rol<>'enfermeria' or candados_privados.permitida(m,p_actividad)))
$$;

create function public.estado_actividades(p_org uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ahora',statement_timestamp(), 'revision_candados',m.revision_candados,
    'habilitadas',e.claves, 'proximo_vencimiento',e.vence)
  from public.miembros m cross join lateral (
    select coalesce(array_agg(a order by posicion),'{}') as claves,
      min((m.candados_actividad -> a ->> 'hasta')::timestamptz) as vence
    from unnest(candados_privados.actividades(m.rol)) with ordinality as claves(a,posicion)
    where candados_privados.permitida(m,a)
  ) e
  where m.org_id=p_org and m.usuario_id=auth.uid() and m.activo
$$;

-- Las RPC, el almacenamiento y las políticas del portal ya consultan esta
-- función. Se conserva el uso interno del servicio para la relación mensual.
create or replace function public.permiso_portal(p_org uuid, p_permiso text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros m
    where m.org_id=p_org and m.usuario_id=auth.uid() and m.activo
      and p_permiso in ('citas','relacion','descargas','nomina')
      and m.rol<>'trabajador'
      and case when m.rol in ('gerente_empresa','auditor','delegado_prevencion','supervisor','enfermeria')
        then candados_privados.permitida(m,p_permiso)
        else m.permisos_portal is null or p_permiso = any(m.permisos_portal)
      end)
$$;

-- Los eventos no se modifican al expirar. Un cambio de ámbito o una baja
-- deja un nuevo evento. Ni el cliente ni la réplica escriben en la bitácora.
create table candados_privados.eventos (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  miembro_id uuid not null,
  usuario_id uuid not null,
  actor uuid,
  actividad text not null,
  modo text not null check (modo in ('permitido','bloqueado','temporal')),
  desde timestamptz not null default clock_timestamp(),
  hasta timestamptz,
  revision integer not null,
  motivo text not null
);
create index eventos_miembro on candados_privados.eventos (miembro_id, actividad, id);
alter table candados_privados.eventos enable row level security;
revoke all on candados_privados.eventos from public, anon, authenticated, service_role;

create function candados_privados.verificado(p_org uuid)
returns boolean language sql stable set search_path = '' as $$
  select not public.es_base_local() and public.es_titular_administrativo(p_org)
    and public.dos_pasos_cumplido()
    and (coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'aal' = 'aal2', false)
         or public.equipo_de_confianza())
$$;

create function public.cambiar_candado_actividad(
  p_miembro uuid, p_actividad text, p_modo text, p_revision integer,
  p_minutos integer default null, p_hasta timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  m public.miembros;
  v_org uuid;
  momento timestamptz;
  vence timestamptz;
  anterior text := current_setting('zamorapp.edicion_candados', true);
begin
  -- Sujeto, titular y organización se validan en la base. Primero se fija
  -- la titularidad, después el destinatario y su revisión bajo bloqueo.
  select o.id into v_org from public.organizaciones o
    join public.miembros titular on titular.org_id=o.id and titular.usuario_id=o.titular_administrativo_id
    join public.miembros destino on destino.org_id=o.id and destino.id=p_miembro
    where titular.usuario_id=auth.uid() and titular.activo and titular.rol in ('administrador','gerente_medico')
      and destino.usuario_id<>auth.uid() and candados_privados.verificado(o.id)
    for share of o,titular;
  if not found then
    raise exception 'Se requiere la sesión verificada del titular en la nube.' using errcode='42501';
  end if;
  select * into m from public.miembros
    where org_id=v_org and id=p_miembro and activo and usuario_id<>auth.uid() for update;
  if not found or p_actividad is null or not (p_actividad=any(candados_privados.actividades(m.rol))) then
    raise exception 'Actividad no disponible para este perfil.' using errcode='42501';
  end if;
  if m.revision_candados is distinct from p_revision then
    raise exception 'Los permisos cambiaron. Actualiza el equipo y vuelve a intentarlo.' using errcode='40001';
  end if;
  momento := clock_timestamp();
  if p_modo='temporal' then
    if num_nonnulls(p_minutos,p_hasta)<>1 or p_minutos<=0 then
      raise exception 'Indica solo una duración positiva o una fecha de cierre.' using errcode='22023';
    end if;
    vence := coalesce(p_hasta, momento + make_interval(mins => p_minutos));
    if vence<=momento or vence >= timestamptz '10000-01-01 00:00:00+00' then
      raise exception 'Indica una fecha de cierre futura válida.' using errcode='22023';
    end if;
  elsif p_modo is null or p_modo not in ('permitido','bloqueado') or num_nonnulls(p_minutos,p_hasta)<>0 then
    raise exception 'Modo o duración no válidos.' using errcode='22023';
  end if;
  m.candados_actividad := m.candados_actividad || jsonb_build_object(
    p_actividad,jsonb_build_object('modo',p_modo,'hasta',vence));

  -- Los clientes antiguos entienden NULL como permiso completo. Nunca
  -- reciben un temporal como si fuera un acceso permanente.
  if m.rol<>'enfermeria' then
    m.permisos_portal := array(select a from unnest(candados_privados.actividades(m.rol)) a
      where candados_privados.permitida(m,a) and
        m.candados_actividad -> a ->> 'modo' is distinct from 'temporal');
  end if;
  perform set_config('zamorapp.edicion_candados','actividad',true);
  update public.miembros set candados_actividad=m.candados_actividad,
    revision_candados=m.revision_candados+1, permisos_portal=m.permisos_portal
    where id=m.id returning * into m;
  perform set_config('zamorapp.edicion_candados',coalesce(anterior,''),true);
  return jsonb_build_object('candados_actividad',m.candados_actividad,'revision_candados',m.revision_candados,
    'permisos_portal',m.permisos_portal,'ahora',momento);
end $$;

-- El disparador conserva los privilegios del invocante: imitar la marca
-- interna no basta. Solo el propietario de la función puede usarla, y la
-- réplica acepta filas ya validadas únicamente durante la bajada del servidor.
create function candados_privados.proteger()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  gestion text := coalesce(current_setting('zamorapp.edicion_candados',true),'');
  interno boolean := current_user::regrole = (select proowner from pg_catalog.pg_proc
    where oid='public.cambiar_candado_actividad(uuid,text,text,integer,integer,timestamptz)'::regprocedure);
  ambito boolean;
begin
  if public.es_base_local() and auth.uid() is null and current_user not in ('anon','authenticated')
    and current_setting('role',true) not in ('anon','authenticated') then return new; end if;
  if tg_op='INSERT' then
    if new.candados_actividad is distinct from '{}'::jsonb or new.revision_candados is distinct from 0 then
      raise exception 'Configura los permisos después del alta.' using errcode='42501';
    end if;
    return new;
  end if;
  if old.id is distinct from new.id then
    raise exception 'El identificador de miembro es fijo.' using errcode='42501';
  end if;
  if interno and gestion='actividad' then return new; end if;
  if new.candados_actividad is distinct from old.candados_actividad
    or new.revision_candados is distinct from old.revision_candados
    or (old.candados_actividad<>'{}' and old.permisos_portal is distinct from new.permisos_portal) then
    raise exception 'Usa los candados de la cuenta para cambiar sus permisos.' using errcode='42501';
  end if;

  ambito := (new.org_id,new.usuario_id,new.rol,new.activo,new.acceso_clinico,new.empresas_permitidas)
    is distinct from (old.org_id,old.usuario_id,old.rol,old.activo,old.acceso_clinico,old.empresas_permitidas)
    or (interno and gestion='titular');
  if ambito or new.permisos_portal is distinct from old.permisos_portal then
    new.revision_candados := old.revision_candados+1;
  end if;
  if ambito and old.candados_actividad<>'{}' then
    -- Quitar una regla devolvería el permiso por defecto. Una nueva alta
    -- de la actividad exige que el titular vuelva a abrirla expresamente.
    select jsonb_object_agg(a,jsonb_build_object('modo','bloqueado','hasta',null))
      into new.candados_actividad from jsonb_object_keys(old.candados_actividad) a;
    if new.rol in ('gerente_empresa','auditor','delegado_prevencion','supervisor') then
      new.permisos_portal := array(select a from unnest(old.permisos_portal) a
        where not (old.candados_actividad ? a) and new.rol=old.rol);
    end if;
  end if;
  return new;
end $$;
create trigger candados_proteger before insert or update on public.miembros
  for each row execute function candados_privados.proteger();

create function candados_privados.anotar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  motivo text := case
    when tg_op='DELETE' then 'baja'
    when current_setting('zamorapp.edicion_candados',true)='titular' then 'titular'
    when current_setting('zamorapp.edicion_candados',true)='actividad' then 'actividad'
    else 'ámbito' end;
begin
  if public.es_base_local() then return null; end if;
  insert into candados_privados.eventos
    (org_id,miembro_id,usuario_id,actor,actividad,modo,hasta,revision,motivo)
  select old.org_id,old.id,old.usuario_id,auth.uid(),a,
    case when tg_op='DELETE' then 'bloqueado' else regla->>'modo' end,
    case when tg_op<>'DELETE' then (regla->>'hasta')::timestamptz end,
    old.revision_candados+1,motivo
  from jsonb_each(case when tg_op='DELETE' then old.candados_actividad else new.candados_actividad end) as cambios(a,regla)
  where tg_op='DELETE' or (old.candados_actividad -> a) is distinct from regla;
  return null;
end $$;
create trigger candados_anotar after update or delete on public.miembros
  for each row execute function candados_privados.anotar();

-- Si se da de baja al titular o se reasigna la organización, los permisos
-- concedidos no pueden reaparecer cuando vuelva a entrar esa misma persona.
create function candados_privados.relevo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  org uuid;
  anterior text := current_setting('zamorapp.edicion_candados',true);
begin
  if public.es_base_local() then return null; end if;
  if tg_table_name='organizaciones' then
    if old.titular_administrativo_id is not distinct from new.titular_administrativo_id then return null; end if;
    org := old.id;
  else
    if old.rol not in ('administrador','gerente_medico') or not old.activo or
      not exists (select from public.organizaciones o
        where o.id=old.org_id and o.titular_administrativo_id=old.usuario_id) then return null; end if;
    if tg_op='UPDATE' and (new.org_id,new.usuario_id,new.rol,new.activo)
      is not distinct from (old.org_id,old.usuario_id,old.rol,old.activo) then return null; end if;
    org := old.org_id;
  end if;
  perform set_config('zamorapp.edicion_candados','titular',true);
  update public.miembros set candados_actividad=candados_actividad
    where org_id=org and candados_actividad<>'{}';
  perform set_config('zamorapp.edicion_candados',coalesce(anterior,''),true);
  return null;
end $$;
create trigger candados_titular after update of titular_administrativo_id on public.organizaciones
  for each row execute function candados_privados.relevo();
create trigger candados_relevo after update of org_id,usuario_id,rol,activo or delete on public.miembros
  for each row execute function candados_privados.relevo();

create function public.historial_candados(p_miembro uuid)
returns table(actividad text, modo text, desde timestamptz, hasta timestamptz, fin timestamptz, estado text)
language sql stable security definer set search_path = '' as $$
  with cambios as (
    select e.*, lead(e.desde) over orden as proximo, lead(e.modo) over orden as siguiente
      from candados_privados.eventos e
      where e.miembro_id=p_miembro and candados_privados.verificado(e.org_id)
      window orden as (partition by e.org_id,e.actividad order by e.id)
  )
  select c.actividad,c.modo,c.desde,c.hasta,least(c.hasta,c.proximo),
    case when c.hasta<=statement_timestamp() and (c.proximo is null or c.hasta<=c.proximo) then 'vencido'
         when c.siguiente='bloqueado' and c.modo<>'bloqueado' then 'revocado'
         when c.proximo is not null then 'sustituido'
         else 'vigente' end
  from cambios c order by c.id desc
$$;

revoke all on all functions in schema candados_privados from public, anon, authenticated, service_role;
revoke all on function public.puede_actividad(uuid,text),public.orgs_actividad(text),
  public.estado_actividades(uuid),public.historial_candados(uuid),
  public.cambiar_candado_actividad(uuid,text,text,integer,integer,timestamptz) from public, anon;
grant execute on function public.puede_actividad(uuid,text),public.orgs_actividad(text),
  public.estado_actividades(uuid),public.historial_candados(uuid),
  public.cambiar_candado_actividad(uuid,text,text,integer,integer,timestamptz) to authenticated;

-- La única alta directa del portal se hace al solicitar una cita. Editar
-- una ficha ya existente pertenece a nómina. Los tres perfiles de empresa
-- de solo lectura siguen excluidos por es_empresa en ambos casos.
alter policy trabajadores_empresa on public.trabajadores
  with check (public.es_empresa(org_id) and public.puede_ver_empresa(org_id,empresa_id)
    and public.permiso_portal(org_id,'citas'));
alter policy trabajadores_empresa_editar on public.trabajadores
  using (public.es_empresa(org_id) and public.puede_ver_empresa(org_id,empresa_id)
    and public.permiso_portal(org_id,'nomina'))
  with check (public.es_empresa(org_id) and public.puede_ver_empresa(org_id,empresa_id)
    and public.permiso_portal(org_id,'nomina'));

-- La solicitud de citas de RR. HH. ya valida permiso_portal al insertar.
-- También se valida la cancelación y las operaciones con privilegios del
-- propietario sobre solicitudes que quedaron pendientes antes del cierre.
alter policy citas_empresa_cancelar on public.citas
  using (public.es_empresa(org_id) and public.puede_ver_empresa(org_id,empresa_id)
    and estado='solicitada' and public.permiso_portal(org_id,'citas'))
  with check (public.es_empresa(org_id) and public.puede_ver_empresa(org_id,empresa_id)
    and estado in ('solicitada','cancelada') and public.permiso_portal(org_id,'citas'));
do $portal$
declare
  r record;
  cuerpo text;
begin
  for r in select * from (values
    ('public.crear_orden_evaluacion(uuid[],boolean)',
      'and c.solicitada_por = auth.uid()',
      'and c.solicitada_por = auth.uid() and public.permiso_portal(c.org_id,''citas'')'),
    ('public.responder_propuesta(uuid,boolean,time,date,text)',
      'or not public.es_empresa(c.org_id)',
      'or not public.es_empresa(c.org_id) or not public.permiso_portal(c.org_id,''citas'')'),
    ('actividad_privada.avisar_evaluacion(uuid,boolean)',
      'm.permisos_portal is null or ''descargas'' = any(m.permisos_portal)',
      'candados_privados.permitida(m,''descargas'')')
  ) as reglas(firma,anterior,nuevo) loop
    cuerpo := pg_get_functiondef(r.firma::regprocedure);
    if strpos(cuerpo,r.anterior)=0 then raise exception 'Revisar los permisos de %', r.firma; end if;
    execute replace(cuerpo,r.anterior,r.nuevo);
  end loop;
end $portal$;
