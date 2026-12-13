-- Seguimiento interno por riesgo. No se publican los detalles en la vista de empresa.
-- La referencia compuesta impide que una reapertura traslade el historial a otra empresa.
create unique index evaluaciones_riesgos_origen_seguimiento
  on public.evaluaciones_riesgos (id, org_id, empresa_id);

create table public.seguimiento_riesgos (
  evaluacion_id uuid not null,
  fila_id text not null check (length(fila_id) between 1 and 40 and fila_id ~ '[^[:space:]]'),
  version integer not null check (version >= 1),
  org_id uuid not null,
  empresa_id uuid not null,
  autor uuid not null references auth.users(id),
  creado_en timestamptz not null,
  origen jsonb not null check (jsonb_typeof(origen) = 'object'),
  etapa text not null check (etapa in ('plan','ejecucion','verificacion')),
  fecha date not null check (isfinite(fecha)),
  responsable text not null check (length(responsable) <= 140 and responsable ~ '[^[:space:]]'),
  detalle text not null check (length(detalle) <= 1200 and detalle ~ '[^[:space:]]'),
  criterio text not null default '' check (length(criterio) <= 1200),
  plazo date check (isfinite(plazo) and plazo >= fecha),
  evidencia text not null default '' check (length(evidencia) <= 1200),
  participacion text not null default '' check (length(participacion) <= 1200),
  resultado text not null default '' check (resultado in ('','eficaz','parcial','ineficaz','inconcluso')),
  siguiente text not null default '' check (length(siguiente) <= 1200),
  tipo text not null default '' check (tipo in ('','eliminacion','sustitucion','ingenieria','administrativa','epp')),
  justificacion text not null default '' check (length(justificacion) <= 1200),
  primary key (evaluacion_id, fila_id, version),
  foreign key (evaluacion_id, org_id, empresa_id)
    references public.evaluaciones_riesgos (id, org_id, empresa_id) on update restrict on delete restrict,
  constraint seguimiento_riesgos_campos check (
    case etapa
      when 'plan' then tipo <> '' and criterio ~ '[^[:space:]]' and plazo is not null
        and (tipo not in ('administrativa','epp') or justificacion ~ '[^[:space:]]')
        and evidencia = '' and participacion = '' and resultado = '' and siguiente = ''
      when 'ejecucion' then evidencia ~ '[^[:space:]]' and plazo is not null
        and tipo = '' and criterio = '' and justificacion = '' and participacion = '' and resultado = '' and siguiente = ''
      when 'verificacion' then evidencia ~ '[^[:space:]]' and participacion ~ '[^[:space:]]'
        and tipo = '' and criterio = '' and justificacion = '' and resultado <> ''
        and case when resultado = 'eficaz' then plazo is null and siguiente = ''
                 else plazo is not null and siguiente ~ '[^[:space:]]' end
      else false
    end
  )
);
create index seguimiento_riesgos_estudio on public.seguimiento_riesgos (evaluacion_id, org_id, empresa_id);
create index seguimiento_riesgos_empresa on public.seguimiento_riesgos (org_id, empresa_id, fecha);
create index seguimiento_riesgos_autor on public.seguimiento_riesgos (autor);

alter table public.seguimiento_riesgos enable row level security;
revoke all on public.seguimiento_riesgos from public, anon, authenticated;
grant select, insert on public.seguimiento_riesgos to authenticated;

-- Mismos roles y empresas que evaluaciones_riesgos_editar. No hay políticas de modificación o borrado.
create policy seguimiento_riesgos_leer on public.seguimiento_riesgos for select to authenticated using (
  org_id = any ((select public.orgs_con('{administrador,gerente_medico,medico,coordinador_sst}', p_sin_limite => true))::uuid[])
  or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{administrador,gerente_medico,medico,coordinador_sst}'))::text[])
);
create policy seguimiento_riesgos_agregar on public.seguimiento_riesgos for insert to authenticated with check (
  autor = (select auth.uid()) and (
    org_id = any ((select public.orgs_con('{administrador,gerente_medico,medico,coordinador_sst}', p_sin_limite => true))::uuid[])
    or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{administrador,gerente_medico,medico,coordinador_sst}'))::text[])
  )
);

create function public.validar_seguimiento_riesgos()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  estudio record;
  anterior record;
  coincide boolean;
begin
  new.autor := auth.uid();
  if new.autor is null then
    raise exception 'Inicia sesión para registrar el seguimiento.' using errcode = '42501';
  end if;

  -- Con los permisos de quien registra. FOR UPDATE aplica también la política de edición,
  -- serializa los envíos y evita que se reabra el estudio entre la comprobación y la escritura.
  select e.org_id, e.empresa_id, e.estado, e.fecha, e.filas into estudio
    from public.evaluaciones_riesgos e where e.id = new.evaluacion_id for update;
  if not found then
    raise exception 'Estudio no disponible para seguimiento.' using errcode = '42501';
  end if;
  if estudio.estado <> 'cerrada' then
    raise exception 'Cierra la evaluación de riesgos antes del seguimiento.' using errcode = '23514';
  end if;
  new.org_id := estudio.org_id;
  new.empresa_id := estudio.empresa_id;
  new.creado_en := public.ahora();

  -- No aceptar una copia parcial, varias filas con el mismo identificador ni datos ajenos al estudio.
  select count(*) = 1 and bool_and(fila = new.origen) into coincide
    from jsonb_array_elements(estudio.filas) f(fila) where fila ->> 'id' = new.fila_id;
  if coincide is not true then
    raise exception 'Revisa el riesgo. La fila cambió, falta o está repetida.' using errcode = '23514';
  end if;

  -- Una nueva versión del riesgo inicia otro plan, pero mantiene la numeración y la cronología.
  select s.version, s.origen, s.fecha, s.etapa into anterior from public.seguimiento_riesgos s
    where s.evaluacion_id = new.evaluacion_id and s.fila_id = new.fila_id
    order by s.version desc limit 1;
  if new.version is distinct from coalesce(anterior.version::bigint, 0) + 1 then
    raise exception 'El seguimiento cambió. Actualiza y revisa la última actuación.' using errcode = '23514';
  end if;
  if new.fecha < estudio.fecha or new.fecha > public.hoy_caracas() or new.fecha < anterior.fecha then
    raise exception 'Revisa la fecha del estudio, la acción anterior y el día de hoy.' using errcode = '23514';
  end if;
  if anterior.origen is distinct from new.origen or anterior.etapa = 'verificacion' then
    if new.etapa <> 'plan' then
      raise exception 'Inicia un plan para la versión vigente del riesgo.' using errcode = '23514';
    end if;
  elsif anterior.etapa = 'plan' and new.etapa not in ('plan','ejecucion') then
    raise exception 'Registra la ejecución antes de verificar la medida.' using errcode = '23514';
  elsif anterior.etapa = 'ejecucion' and new.etapa <> 'verificacion' then
    raise exception 'Verifica la eficacia de la medida ejecutada.' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.validar_seguimiento_riesgos() from public, anon, authenticated;
create trigger validar_seguimiento_riesgos before insert on public.seguimiento_riesgos
  for each row execute function public.validar_seguimiento_riesgos();
