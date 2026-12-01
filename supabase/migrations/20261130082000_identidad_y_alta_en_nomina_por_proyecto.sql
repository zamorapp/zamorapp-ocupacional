-- Identidad de nómina compatible con cédulas históricas, sin unificar prefijos distintos.
create function public.cedula_para_nomina(p_cedula text)
returns text language sql immutable strict set search_path = '' as $$
  select coalesce(nullif(m[1],''),'V') || '-' || m[2]
  from regexp_match(regexp_replace(upper(p_cedula),'[.[:space:]]','','g'),'^([VEP])?-?([0-9]{5,9})$') as m
$$;
revoke all on function public.cedula_para_nomina(text) from public, anon;
grant execute on function public.cedula_para_nomina(text) to authenticated;

create index trabajadores_org_cedula_nomina on public.trabajadores (org_id,public.cedula_para_nomina(cedula));

-- El alta exclusivamente para proyecto no aumenta la población general anterior a su inicio.
alter table public.trabajadores add column fecha_alta_proyecto date;
grant select (fecha_alta_proyecto) on public.trabajadores to authenticated;

-- Alta y asignación inicial en una operación. La escritura conserva los permisos del alta de la ficha.
create or replace function public.registrar_paciente_con_ambito(p_paciente jsonb, p_proyecto uuid, p_sede uuid, p_desde date)
returns uuid language plpgsql set search_path = '' as $$
declare
  t record;
begin
  select * into t from jsonb_to_record(p_paciente) as entrada(
    id uuid, org_id uuid, empresa_id uuid, cedula text, nombres text, apellidos text,
    sexo public.sexo, fecha_nacimiento date, profesion text, fecha_ingreso date,
    tipo_paciente_id uuid, turno text, telefono text, correo text,
    direccion text, lugar_nacimiento text, ficha text,
    dependencia_id uuid, puesto_id uuid, estado public.estado_trabajador
  );
  if (p_proyecto is null and p_sede is null) or p_desde is null then
    raise exception 'Elige una sucursal o proyecto y la fecha de inicio.' using errcode = '22023';
  end if;
  if auth.uid() is null or public.mi_rol(t.org_id) is distinct from 'administrador'::public.rol_usuario then
    raise exception 'Tu cuenta no puede asignar proyectos ni sucursales.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(t.org_id::text || ':' || public.cedula_para_nomina(t.cedula), 0));
  if exists (
    select from public.trabajadores w where w.org_id=t.org_id
      and public.cedula_para_nomina(w.cedula)=public.cedula_para_nomina(t.cedula)
  ) then
    raise exception 'La cédula ya tiene una ficha. Abre la ficha existente para asignarle una ubicación.' using errcode = '23505';
  end if;
  insert into public.trabajadores (
    id, org_id, empresa_id, cedula, nombres, apellidos, sexo, fecha_nacimiento,
    profesion, fecha_ingreso, tipo_paciente_id, turno, telefono, correo,
    direccion, lugar_nacimiento, ficha,
    dependencia_id, puesto_id, estado, fecha_alta_proyecto
  ) values (
    t.id, t.org_id, t.empresa_id, t.cedula, t.nombres, t.apellidos, t.sexo, t.fecha_nacimiento,
    t.profesion, t.fecha_ingreso, t.tipo_paciente_id, t.turno, t.telefono, t.correo,
    t.direccion, t.lugar_nacimiento, t.ficha,
    t.dependencia_id, t.puesto_id, coalesce(t.estado,'activo'),
    case when p_proyecto is not null then p_desde end
  );
  perform public.asignar_ambito_empresa(t.id,t.empresa_id,p_proyecto,p_sede,p_desde);
  return t.id;
end $$;
revoke all on function public.registrar_paciente_con_ambito(jsonb,uuid,uuid,date) from public, anon;
grant execute on function public.registrar_paciente_con_ambito(jsonb,uuid,uuid,date) to authenticated;

-- Un archivo de proyecto solo afecta a las personas incluidas. La transacción completa se revierte
-- si alguna persona pertenece a otra empresa o si la fecha no permite la asignación.
create or replace function public.importar_nomina_con_ambito(p_empresa uuid, p_filas jsonb, p_proyecto uuid, p_sede uuid, p_desde date)
returns jsonb language plpgsql set search_path = '' as $$
declare
  org uuid;
  fila jsonb;
  persona uuid;
  coincidencias uuid[];
  empresa_actual uuid;
  estado_actual public.estado_trabajador;
  cedula_fila text;
  creados integer := 0;
  existentes integer := 0;
begin
  select e.org_id into org from public.empresas e
  where e.id=p_empresa and e.activa and not e.es_particular;
  if not found or auth.uid() is null or public.mi_rol(org) is distinct from 'administrador'::public.rol_usuario then
    raise exception 'Tu cuenta no puede asignar este grupo.' using errcode = '42501';
  end if;
  if (p_proyecto is null and p_sede is null) or p_desde is null
    or jsonb_typeof(p_filas) is distinct from 'array' then
    raise exception 'Elige la ubicación del grupo y la fecha de inicio.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_filas) not between 1 and 1500 then
    raise exception 'La importación admite entre 1 y 1500 filas válidas.' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_filas) f
    group by f->>'cedula' having count(*) > 1
  ) then raise exception 'La nómina contiene cédulas repetidas.' using errcode = '22023'; end if;

  for fila in select f from jsonb_array_elements(p_filas) f order by f->>'cedula' loop
    cedula_fila := fila->>'cedula';
    if cedula_fila is null or cedula_fila !~ '^[VEP]-[0-9]{5,9}$' then
      raise exception 'La nómina contiene una cédula inválida.' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(org::text || ':' || cedula_fila, 0));
    select array_agg(t.id order by t.id) into coincidencias
    from public.trabajadores t
    where t.org_id=org and public.cedula_para_nomina(t.cedula)=cedula_fila;
    if cardinality(coincidencias) > 1 then
      raise exception 'Hay más de una ficha para la cédula de la fila %. Revisa las fichas antes de importar.',fila->>'fila' using errcode = '22023';
    end if;
    if cardinality(coincidencias) = 1 then
      select t.id,t.empresa_id,t.estado into strict persona,empresa_actual,estado_actual
      from public.trabajadores t where t.id=coincidencias[1] for update;
      if empresa_actual is distinct from p_empresa then
        raise exception 'Una de las cédulas está registrada en otra empresa. Revisa la fila %.',fila->>'fila' using errcode = '22023';
      end if;
      if estado_actual in ('inactivo','egresado') then
        raise exception 'Reingresa primero al trabajador inactivo o egresado de la fila %.',fila->>'fila' using errcode = '22023';
      end if;
      perform public.asignar_ambito_empresa(persona,p_empresa,p_proyecto,p_sede,p_desde);
      existentes := existentes + 1;
    else
      if (fila->>'estado') in ('inactivo','egresado') then
        raise exception 'El grupo solo admite trabajadores vigentes. Revisa la fila %.',fila->>'fila' using errcode = '22023';
      end if;
      if nullif(btrim(fila->>'nombres'),'') is null or nullif(btrim(fila->>'apellidos'),'') is null then
        raise exception 'Completa los nombres y apellidos de la fila %.',fila->>'fila' using errcode = '22023';
      end if;
      perform public.registrar_paciente_con_ambito(
        fila || jsonb_build_object('id',gen_random_uuid(),'org_id',org,'empresa_id',p_empresa),
        p_proyecto,p_sede,p_desde
      );
      creados := creados + 1;
    end if;
  end loop;
  return jsonb_build_object('nuevos',creados,'existentes',existentes);
end $$;
revoke all on function public.importar_nomina_con_ambito(uuid,jsonb,uuid,uuid,date) from public, anon;
grant execute on function public.importar_nomina_con_ambito(uuid,jsonb,uuid,uuid,date) to authenticated;

create or replace function public.en_ambito_empresa(p_empresa uuid, p_trabajador uuid, p_fecha date, p_ambito text, p_id uuid)
returns boolean language sql stable set search_path = '' as $$
  select case p_ambito
    when 'general' then not exists (
      select from public.asignaciones_empresa a
      where a.empresa_id = p_empresa and a.trabajador_id = p_trabajador
        and daterange(a.desde,a.hasta,'[)') @> p_fecha and a.proyecto_id is not null
    ) and not exists (
      select from public.trabajadores t where t.empresa_id=p_empresa and t.id=p_trabajador
        and t.fecha_alta_proyecto > p_fecha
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