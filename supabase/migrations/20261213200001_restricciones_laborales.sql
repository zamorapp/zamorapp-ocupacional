-- Una secuencia clínica por trabajador y empresa. Las actuaciones se agregan, nunca se sobrescriben.
-- Las fechas de revisión orientan el seguimiento. No se cambia la aptitud, el reposo ni la consulta.
create table clinico.restricciones_laborales (
  org_id uuid not null references public.organizaciones(id),
  empresa_id uuid not null references public.empresas(id),
  trabajador_id uuid not null references public.trabajadores(id),
  version integer not null check (version > 0),
  etapa text not null check (etapa in ('inicio','revision','reincorporacion','cierre')),
  fecha date not null check (isfinite(fecha)),
  plazo date check (isfinite(plazo)),
  proxima_revision date check (isfinite(proxima_revision)),
  medida text not null default '' check (length(medida) <= 1200),
  evolucion text not null check (length(evolucion) <= 1200 and evolucion ~ '[^[:space:]]'),
  participacion text not null check (length(participacion) <= 1200 and participacion ~ '[^[:space:]]'),
  verificacion_medica boolean not null default false,
  consulta_id uuid references clinico.consultas(id),
  consulta_revision integer,
  autor uuid not null references auth.users(id),
  creado_en timestamptz not null,
  primary key (trabajador_id, empresa_id, version),
  check ((consulta_id is null) = (consulta_revision is null)),
  constraint seguimiento_medico_explicito check (
    case when etapa = 'cierre' then
      verificacion_medica and medida = '' and proxima_revision is null and plazo is null
    else
      not verificacion_medica and medida ~ '[^[:space:]]' and proxima_revision is not null
      and plazo is not null and proxima_revision >= fecha and plazo >= proxima_revision
    end
  )
);
create index restricciones_laborales_org on clinico.restricciones_laborales (org_id, empresa_id);
create index restricciones_laborales_empresa on clinico.restricciones_laborales (empresa_id, trabajador_id, version desc);
create index restricciones_laborales_consulta on clinico.restricciones_laborales (consulta_id);
create index restricciones_laborales_autor on clinico.restricciones_laborales (autor);

alter table clinico.restricciones_laborales enable row level security;
create policy restricciones_medicas_leer on clinico.restricciones_laborales for select to authenticated using (
  org_id = any ((select public.orgs_con('{medico,gerente_medico}', p_clinico => true, p_sin_limite => true))::uuid[])
  or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{medico,gerente_medico}', p_clinico => true))::text[])
);
create policy restricciones_medicas_agregar on clinico.restricciones_laborales for insert to authenticated with check (
  autor = (select auth.uid()) and (
    org_id = any ((select public.orgs_con('{medico,gerente_medico}', p_clinico => true, p_sin_limite => true))::uuid[])
    or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{medico,gerente_medico}', p_clinico => true))::text[])
  )
);
create view public.restricciones_laborales with (security_invoker = true) as
  select * from clinico.restricciones_laborales;
revoke all on clinico.restricciones_laborales, public.restricciones_laborales from public, anon, authenticated;
grant select, insert on clinico.restricciones_laborales, public.restricciones_laborales to authenticated;

create function clinico.validar_restriccion_laboral()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  anterior record;
  roles constant public.rol_usuario[] := '{medico,gerente_medico}';
begin
  -- El orden y el cierre solo se confirman en la nube con la sesión del médico.
  new.autor := auth.uid();
  if public.es_base_local() or new.autor is null then
    raise exception 'Se requiere conexión y una sesión médica.' using errcode = '42501';
  end if;
  -- El bloqueo serializa las actuaciones y evita un traslado de empresa entre la lectura y la escritura.
  select t.org_id into new.org_id from public.trabajadores t
    where t.id = new.trabajador_id and t.empresa_id = new.empresa_id
      and (t.org_id = any (public.orgs_con(roles, p_clinico => true, p_sin_limite => true))
        or (t.org_id::text || t.empresa_id::text) = any (public.pares_limitados(roles, p_clinico => true)))
    for update;
  if not found then
    raise exception 'Trabajador no disponible para seguimiento médico.' using errcode = '42501';
  end if;
  new.creado_en := public.ahora();

  select r.version, r.etapa, r.fecha into anterior from clinico.restricciones_laborales r
    where r.trabajador_id = new.trabajador_id and r.empresa_id = new.empresa_id
    order by r.version desc limit 1;
  if new.version is distinct from coalesce(anterior.version::bigint,0) + 1 then
    raise exception 'Hay una actuación más reciente. Actualiza el historial antes de guardar.' using errcode = '40001';
  end if;
  if (anterior.version is null or anterior.etapa = 'cierre') <> (new.etapa = 'inicio') then
    raise exception 'Revisa si el seguimiento está abierto antes de registrar esta actuación.' using errcode = '23514';
  end if;
  if new.fecha > public.hoy_caracas() or new.fecha < anterior.fecha then
    raise exception 'La fecha debe estar entre la actuación anterior y hoy.' using errcode = '23514';
  end if;

  -- Referencia opcional a una consulta firmada. Conservar su revisión sin copiar el informe.
  -- Lectura simple: pedir un bloqueo de escritura ocultaría las consultas firmadas por RLS.
  if new.consulta_id is not null then
    perform 1 from clinico.consultas c where c.id = new.consulta_id and c.revision = new.consulta_revision
      and c.org_id = new.org_id and c.empresa_id = new.empresa_id and c.trabajador_id = new.trabajador_id
      and c.estado = 'firmada' and c.fecha <= new.fecha;
    if not found then
      raise exception 'Revisa la consulta firmada, su versión y la fecha de seguimiento.' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke all on function clinico.validar_restriccion_laboral() from public, anon, authenticated;
create trigger validar_restriccion_laboral before insert on clinico.restricciones_laborales
  for each row execute function clinico.validar_restriccion_laboral();
