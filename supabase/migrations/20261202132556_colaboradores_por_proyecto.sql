-- Colaboradores web sin membresía interna. El portal expone operaciones específicas.
create schema if not exists colaboracion;
revoke all on schema colaboracion from public, anon, authenticated;

create table colaboracion.accesos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users on delete cascade,
  org_id uuid not null references public.organizaciones on delete cascade,
  empresa_id uuid not null references public.empresas on delete cascade,
  proyecto_id uuid,
  sede_id uuid references public.sedes,
  rol text not null check (rol in ('medico', 'seguridad')),
  activo boolean not null default true,
  autorizado_por uuid references auth.users on delete set null,
  actualizado_en timestamptz not null default now(),
  foreign key (org_id, empresa_id, proyecto_id) references public.proyectos_empresa(org_id, empresa_id, id),
  check (proyecto_id is null or sede_id is null),
  unique nulls not distinct (usuario_id, empresa_id, proyecto_id, sede_id, rol)
);
alter table colaboracion.accesos enable row level security;

create table colaboracion.rrhh_principal (
  empresa_id uuid primary key references public.empresas on delete cascade,
  org_id uuid not null references public.organizaciones on delete cascade,
  usuario_id uuid not null references auth.users on delete cascade,
  designado_por uuid references auth.users on delete set null,
  actualizado_en timestamptz not null default now()
);
alter table colaboracion.rrhh_principal enable row level security;

create table colaboracion.consultas (
  consulta_id uuid primary key references clinico.consultas on delete cascade,
  acceso_id uuid not null references colaboracion.accesos
);
alter table colaboracion.consultas enable row level security;

create table colaboracion.solicitudes (
  solicitud_id uuid primary key references public.solicitudes on delete cascade,
  acceso_id uuid not null references colaboracion.accesos
);
alter table colaboracion.solicitudes enable row level security;

create function colaboracion.alcances() returns setof colaboracion.accesos
language sql stable set search_path = '' as $$
  select a.*
  from colaboracion.accesos a
  join public.empresas e on (e.org_id, e.id) = (a.org_id, a.empresa_id)
  where auth.uid() = a.usuario_id and a.activo and e.activa
    and not exists (select from public.miembros m where m.usuario_id = a.usuario_id and m.activo)
    and (a.sede_id is null or exists (select from public.sedes s
      where (s.org_id, s.empresa_id, s.id) = (a.org_id, a.empresa_id, a.sede_id) and s.activa))
    and (a.proyecto_id is null or a.rol = 'seguridad' or exists (
      select from public.proyectos_empresa p
      where (p.org_id, p.empresa_id, p.id) = (a.org_id, a.empresa_id, a.proyecto_id)
        and daterange(p.desde, p.hasta, '[)') @> public.hoy_caracas()
    ));
$$;

create function colaboracion.trabajador_en_alcance(a colaboracion.accesos, t public.trabajadores)
returns boolean language sql stable set search_path = '' as $$
  select (t.org_id, t.empresa_id) = (a.org_id, a.empresa_id)
    and t.estado in ('activo', 'reposo')
    and public.en_ambito_empresa(a.empresa_id, t.id, public.hoy_caracas(),
      case when a.proyecto_id is not null then 'proyecto' when a.sede_id is not null then 'sucursal' else 'general' end,
      coalesce(a.proyecto_id, a.sede_id))
    and (a.proyecto_id is not null or not exists (select from public.asignaciones_empresa ax
      where (ax.org_id, ax.empresa_id, ax.trabajador_id) = (a.org_id, a.empresa_id, t.id)
        and daterange(ax.desde, ax.hasta, '[)') @> public.hoy_caracas()
        and (ax.proyecto_id is not null or ax.sede_id is distinct from a.sede_id)));
$$;

create function public.asignar_colaborador(p_correo text, p_empresa uuid, p_proyecto uuid, p_rol text, p_sede uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  e public.empresas;
  usuario uuid;
  asignacion uuid;
begin
  select * into e from public.empresas where id = p_empresa and activa and not es_particular;
  if not found or auth.uid() is null or not coalesce(
    public.mi_rol(e.org_id) in ('administrador', 'gerente_medico')
      and public.puede_ver_empresa(e.org_id, e.id), false
  ) then raise exception 'Empresa fuera de tu alcance.' using errcode = '42501'; end if;
  if p_rol is null or p_rol not in ('medico', 'seguridad') or (p_sede is not null and p_proyecto is not null)
   or (p_sede is not null and not exists (
    select from public.sedes s where (s.org_id, s.empresa_id, s.id) = (e.org_id, e.id, p_sede) and s.activa
  )) or (p_proyecto is not null and not exists (
    select from public.proyectos_empresa p
    where (p.org_id, p.empresa_id, p.id) = (e.org_id, e.id, p_proyecto)
  )) then raise exception 'Selecciona un rol y un proyecto de la empresa.' using errcode = '22023'; end if;

  select u.id into usuario from auth.users u
  where lower(u.email) = lower(btrim(p_correo)) and u.email_confirmed_at is not null;
  if usuario is null then
    raise exception 'La persona debe crear la cuenta y confirmar su correo antes de asignarla.' using errcode = '22023';
  end if;
  if exists (select from public.miembros m where m.usuario_id = usuario and m.activo) then
    raise exception 'El colaborador necesita una cuenta sin acceso interno.' using errcode = '22023';
  end if;
  insert into colaboracion.accesos(usuario_id, org_id, empresa_id, proyecto_id, sede_id, rol, autorizado_por)
  values (usuario, e.org_id, e.id, p_proyecto, p_sede, p_rol, auth.uid())
  on conflict (usuario_id, empresa_id, proyecto_id, sede_id, rol) do update
    set activo = true, autorizado_por = excluded.autorizado_por, actualizado_en = now()
  returning id into asignacion;
  return asignacion;
end $$;

create function public.designar_rrhh_principal(p_empresa uuid, p_correo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e public.empresas;
  usuario uuid;
begin
  select * into e from public.empresas where id = p_empresa and activa and not es_particular;
  if not found or auth.uid() is null or not coalesce(
    public.mi_rol(e.org_id) in ('administrador', 'gerente_medico') and public.puede_ver_empresa(e.org_id, e.id), false
  ) then raise exception 'Empresa fuera de tu alcance.' using errcode = '42501'; end if;
  select m.usuario_id into usuario from public.miembros m join auth.users u on u.id = m.usuario_id
  where m.org_id = e.org_id and m.rol = 'gerente_empresa' and m.activo and e.id = any (m.empresas_permitidas)
    and lower(u.email) = lower(btrim(p_correo)) and u.email_confirmed_at is not null;
  if usuario is null then raise exception 'Indica el correo confirmado de un usuario activo de RR. HH. de esta empresa.' using errcode = '22023'; end if;
  insert into colaboracion.rrhh_principal(empresa_id, org_id, usuario_id, designado_por)
  values(e.id, e.org_id, usuario, auth.uid())
  on conflict(empresa_id) do update set usuario_id = excluded.usuario_id, designado_por = auth.uid(), actualizado_en = now();
end $$;

create function public.rrhh_principal_colaboracion(p_empresa uuid)
returns text language sql stable security definer set search_path = '' as $$
  select u.email::text from colaboracion.rrhh_principal r join auth.users u on u.id = r.usuario_id
  join public.miembros m on (m.org_id, m.usuario_id) = (r.org_id, r.usuario_id)
  where r.empresa_id = p_empresa and m.activo and m.rol = 'gerente_empresa' and r.empresa_id = any (m.empresas_permitidas)
    and public.mi_rol(r.org_id) in ('administrador', 'gerente_medico') and public.puede_ver_empresa(r.org_id, r.empresa_id);
$$;

create function public.revocar_colaborador(p_acceso uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update colaboracion.accesos a set activo = false, actualizado_en = now(), autorizado_por = auth.uid()
  where a.id = p_acceso and auth.uid() is not null
    and public.mi_rol(a.org_id) in ('administrador', 'gerente_medico')
    and public.puede_ver_empresa(a.org_id, a.empresa_id);
  if not found then raise exception 'Asignación fuera de tu alcance.' using errcode = '42501'; end if;
end $$;

create function public.colaboradores_asignados()
returns table(id uuid, correo text, rol text, empresa text, proyecto text, activo boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, u.email::text, a.rol, e.razon_social, coalesce(p.contrato, s.nombre), a.activo
  from colaboracion.accesos a join auth.users u on u.id = a.usuario_id
  join public.empresas e on e.id = a.empresa_id
  left join public.proyectos_empresa p on p.id = a.proyecto_id
  left join public.sedes s on s.id = a.sede_id
  where auth.uid() is not null and public.mi_rol(a.org_id) in ('administrador', 'gerente_medico')
    and public.puede_ver_empresa(a.org_id, a.empresa_id)
  order by a.activo desc, e.razon_social, p.contrato, u.email;
$$;

create function public.mis_alcances_colaborador()
returns table(id uuid, rol text, empresa text, proyecto text, contrato text, sede text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.rol, e.razon_social, p.nombre, p.contrato, s.nombre
  from colaboracion.alcances() a join public.empresas e on e.id = a.empresa_id
  left join public.proyectos_empresa p on p.id = a.proyecto_id
  left join public.sedes s on s.id = a.sede_id
  order by e.razon_social, p.contrato, a.rol;
$$;

create function public.trabajadores_colaborador(p_alcance uuid, p_buscar text default '', p_trabajador uuid default null)
returns table(id uuid, nombre text, cedula text)
language sql stable security definer set search_path = '' as $$
  select t.id, concat_ws(' ', t.nombres, t.apellidos), t.cedula
  from colaboracion.alcances() a
  join public.trabajadores t on (t.org_id, t.empresa_id) = (a.org_id, a.empresa_id)
  where a.id = p_alcance and a.rol = 'medico' and colaboracion.trabajador_en_alcance(a, t)
    and (p_trabajador is null or t.id = p_trabajador)
    and (strpos(lower(concat_ws(' ', t.nombres, t.apellidos, t.cedula)), lower(left(coalesce(p_buscar, ''), 100))) > 0
         or nullif(btrim(p_buscar), '') is null)
  order by t.apellidos, t.nombres, t.id limit 40;
$$;

create function public.consultas_colaborador(p_alcance uuid, p_trabajador uuid)
returns table(id uuid, fecha date, motivo_texto text, enfermedad_actual text, conclusiones text, indicaciones text, estado text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.fecha, c.motivo_texto, c.enfermedad_actual, c.conclusiones, c.indicaciones, c.estado
  from colaboracion.alcances() a
  join colaboracion.consultas cc on cc.acceso_id = a.id
  join clinico.consultas c on c.id = cc.consulta_id and c.medico_id = a.usuario_id
  join public.trabajadores t on t.id = c.trabajador_id
  where a.id = p_alcance and a.rol = 'medico' and t.id = p_trabajador
    and colaboracion.trabajador_en_alcance(a, t)
  order by (c.estado = 'borrador') desc, c.hora_inicio desc limit 30;
$$;

create function public.guardar_consulta_colaborador(p_alcance uuid, p_trabajador uuid, p_consulta uuid,
  p_motivo text, p_evaluacion text, p_conclusiones text, p_indicaciones text, p_cerrar boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a colaboracion.accesos;
  t public.trabajadores;
  consulta uuid;
begin
  select * into a from colaboracion.alcances() where id = p_alcance and rol = 'medico';
  if not found then raise exception 'Acceso clínico no asignado.' using errcode = '42501'; end if;
  -- El mismo candado del padrón serializa un cambio de nómina y las escrituras del colaborador.
  select * into t from public.trabajadores where id = p_trabajador and org_id = a.org_id
    and empresa_id = a.empresa_id for update;
  if not found or not coalesce(colaboracion.trabajador_en_alcance(a, t), false) then
    raise exception 'Trabajador fuera de tu asignación.' using errcode = '42501';
  end if;
  if nullif(btrim(p_motivo), '') is null or p_cerrar is null
    or greatest(length(p_motivo), length(p_evaluacion), length(p_conclusiones), length(p_indicaciones)) > 6000
    or (p_cerrar and nullif(btrim(p_evaluacion), '') is null) then
    raise exception 'Completa los datos de la consulta.' using errcode = '22023';
  end if;
  if p_consulta is null then
    select c.id into consulta from clinico.consultas c
    join colaboracion.consultas cc on cc.consulta_id = c.id and cc.acceso_id = a.id
    where c.trabajador_id = t.id and c.medico_id = auth.uid() and c.estado = 'borrador';
    if consulta is not null then
      raise exception 'Ya existe un borrador. Abre y guarda ese borrador.' using errcode = '22023';
    end if;
    insert into clinico.consultas(org_id, empresa_id, trabajador_id, medico_id, fecha, dependencia_id, puesto_id,
      motivo_texto, enfermedad_actual, conclusiones, indicaciones, estado, hora_cierre)
    values(a.org_id, a.empresa_id, t.id, auth.uid(), public.hoy_caracas(), t.dependencia_id, t.puesto_id,
      p_motivo, p_evaluacion, p_conclusiones, p_indicaciones,
      case when p_cerrar then 'cerrada' else 'borrador' end, case when p_cerrar then now() end)
    returning id into consulta;
    insert into colaboracion.consultas(consulta_id, acceso_id) values (consulta, a.id);
  else
    update clinico.consultas c set motivo_texto = p_motivo, enfermedad_actual = p_evaluacion,
      conclusiones = p_conclusiones, indicaciones = p_indicaciones,
      estado = case when p_cerrar then 'cerrada' else 'borrador' end,
      hora_cierre = case when p_cerrar then now() end
    from colaboracion.consultas cc
    where c.id = p_consulta and cc.consulta_id = c.id and cc.acceso_id = a.id and c.estado = 'borrador'
      and (c.org_id, c.empresa_id, c.trabajador_id, c.medico_id) = (a.org_id, a.empresa_id, t.id, auth.uid())
      and public.en_ambito_empresa(a.empresa_id, t.id, c.fecha,
        case when a.proyecto_id is not null then 'proyecto' when a.sede_id is not null then 'sucursal' else 'general' end,
        coalesce(a.proyecto_id, a.sede_id))
    returning c.id into consulta;
    if consulta is null then raise exception 'Consulta fuera de tu asignación.' using errcode = '42501'; end if;
  end if;
  return consulta;
end $$;

create function public.solicitar_colaborador_seguridad(p_alcance uuid, p_tipo text, p_detalle text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a colaboracion.accesos;
  ambito text;
  solicitud uuid;
begin
  select * into a from colaboracion.alcances() where id = p_alcance and rol = 'seguridad';
  if not found then raise exception 'Acceso de Seguridad Laboral no asignado.' using errcode = '42501'; end if;
  if p_tipo is null or p_tipo not in ('Evaluación médica', 'Vigilancia epidemiológica', 'Informe médico especial',
    'Evaluación de puesto de trabajo', 'Constancia de prestación de servicios')
    or p_detalle is null or length(btrim(p_detalle)) not between 3 and 1600 then
    raise exception 'Indica un tipo y un detalle de solicitud válidos.' using errcode = '22023';
  end if;
  ambito := coalesce(
    (select 'Contrato ' || p.contrato from public.proyectos_empresa p where p.id = a.proyecto_id),
    (select 'Sucursal ' || s.nombre from public.sedes s where s.id = a.sede_id), 'Sede principal');
  insert into public.solicitudes(org_id, empresa_id, tipo, detalle, solicitada_por)
  values (a.org_id, a.empresa_id, p_tipo,
    concat(ambito, ' · Seguridad Laboral', chr(10), btrim(p_detalle)), auth.uid())
  returning id into solicitud;
  insert into colaboracion.solicitudes(solicitud_id, acceso_id) values (solicitud, a.id);
  insert into public.notificaciones(org_id, usuario_id, empresa_id, titulo, texto, enlace)
  select r.org_id, r.usuario_id, r.empresa_id, 'Nueva solicitud de Seguridad Laboral', p_tipo || ' · ' || ambito, '/portal#solicitudes'
  from colaboracion.rrhh_principal r join public.miembros m on (m.org_id, m.usuario_id) = (r.org_id, r.usuario_id)
  where (r.org_id, r.empresa_id) = (a.org_id, a.empresa_id)
    and m.activo and m.rol = 'gerente_empresa' and a.empresa_id = any (m.empresas_permitidas);
  return solicitud;
end $$;

create function public.mis_solicitudes_colaborador(p_alcance uuid)
returns table(id uuid, tipo text, estado text, creado_en timestamptz, archivo text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.tipo, s.estado, s.creado_en,
    case when s.tipo = 'Constancia de prestación de servicios' and s.estado = 'respondida'
      and not s.solo_salud and s.documento_ruta is not null then s.documento_nombre end
  from colaboracion.alcances() a join colaboracion.solicitudes ca on ca.acceso_id = a.id
  join public.solicitudes s on (s.id, s.solicitada_por, s.org_id, s.empresa_id) =
    (ca.solicitud_id, a.usuario_id, a.org_id, a.empresa_id)
  where a.id = p_alcance and a.rol = 'seguridad'
  order by s.creado_en desc limit 40;
$$;

create function public.constancia_servicio_colaborador(p_solicitud uuid)
returns text language sql stable security definer set search_path = '' as $$
  select s.documento_ruta
  from colaboracion.alcances() a join colaboracion.solicitudes ca on ca.acceso_id = a.id
  join public.solicitudes s on (s.id, s.solicitada_por, s.org_id, s.empresa_id) =
    (ca.solicitud_id, a.usuario_id, a.org_id, a.empresa_id)
  where s.id = p_solicitud and a.rol = 'seguridad'
    and s.tipo = 'Constancia de prestación de servicios' and s.estado = 'respondida' and not s.solo_salud
    and s.documento_ruta like (s.org_id::text || '/' || s.empresa_id::text || '/' || s.id::text || '/%-prestacion-servicios.pdf');
$$;

create policy solicitudes_constancia_colaborador on storage.objects for select to authenticated
using (bucket_id = 'solicitudes' and public.constancia_servicio_colaborador(
  case when split_part(name, '/', 3) ~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
    then split_part(name, '/', 3)::uuid end) = name);

revoke all on function public.asignar_colaborador(text,uuid,uuid,text,uuid), public.revocar_colaborador(uuid),
  public.designar_rrhh_principal(uuid,text), public.rrhh_principal_colaboracion(uuid),
  public.colaboradores_asignados(), public.mis_alcances_colaborador(), public.trabajadores_colaborador(uuid,text,uuid),
  public.consultas_colaborador(uuid,uuid), public.guardar_consulta_colaborador(uuid,uuid,uuid,text,text,text,text,boolean),
  public.solicitar_colaborador_seguridad(uuid,text,text), public.mis_solicitudes_colaborador(uuid),
  public.constancia_servicio_colaborador(uuid) from public, anon;
grant execute on function public.asignar_colaborador(text,uuid,uuid,text,uuid), public.revocar_colaborador(uuid),
  public.designar_rrhh_principal(uuid,text), public.rrhh_principal_colaboracion(uuid),
  public.colaboradores_asignados(), public.mis_alcances_colaborador(), public.trabajadores_colaborador(uuid,text,uuid),
  public.consultas_colaborador(uuid,uuid), public.guardar_consulta_colaborador(uuid,uuid,uuid,text,text,text,text,boolean),
  public.solicitar_colaborador_seguridad(uuid,text,text), public.mis_solicitudes_colaborador(uuid),
  public.constancia_servicio_colaborador(uuid) to authenticated;
