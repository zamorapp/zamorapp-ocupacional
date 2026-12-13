-- Bitácora clínica privada. Registra hechos ya ocurridos; no envía documentos ni notificaciones.
-- La clave por revisión permite corregir la consulta sin reutilizar una confirmación anterior.
create table public.entrega_resultados (
  consulta_id uuid not null references clinico.consultas(id) on delete restrict,
  revision integer not null check (revision > 0),
  org_id uuid not null,
  empresa_id uuid not null,
  trabajador_id uuid not null,
  etapa text not null check (etapa in ('disponible','envio','comunicado')),
  ocurrido_en timestamptz not null check (isfinite(ocurrido_en)),
  registrado_en timestamptz not null,
  autor uuid not null references auth.users(id),
  canal text not null,
  evidencia text not null,
  confirmacion_trabajador boolean not null default false,
  primary key (consulta_id, revision, etapa),
  constraint entrega_resultados_soporte check (
    case etapa
      when 'disponible' then canal = 'interno' and evidencia in ('informe_revisado','resultado_validado')
      when 'envio' then canal in ('portal','correo','mensajeria') and evidencia = 'registro_envio'
      when 'comunicado' then canal in ('presencial','telefono','videollamada','portal','correo','mensajeria')
        and case
          when canal = 'presencial' then evidencia in ('acuse_firmado','confirmacion_verbal')
          when canal in ('telefono','videollamada') then evidencia = 'confirmacion_verbal'
          else evidencia = 'respuesta_personal'
        end
      else false
    end
    and confirmacion_trabajador = (etapa = 'comunicado')
  )
);
create index entrega_resultados_empresa on public.entrega_resultados (org_id, empresa_id, etapa, ocurrido_en);
create index entrega_resultados_trabajador on public.entrega_resultados (trabajador_id, empresa_id);
create index entrega_resultados_autor on public.entrega_resultados (autor);
alter table public.entrega_resultados enable row level security;
revoke all on public.entrega_resultados from public, anon, authenticated;
grant select, insert on public.entrega_resultados to authenticated;

create policy entrega_resultados_leer on public.entrega_resultados for select to authenticated using (
  not (select public.es_base_local()) and (
    org_id = any ((select public.orgs_con('{gerente_medico,medico}',p_clinico => true,p_sin_limite => true))::uuid[])
    or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{gerente_medico,medico}',p_clinico => true))::text[])
  )
);
create policy entrega_resultados_registrar on public.entrega_resultados for insert to authenticated with check (
  autor = (select auth.uid()) and not (select public.es_base_local()) and (
    org_id = any ((select public.orgs_con('{gerente_medico,medico}',p_clinico => true,p_sin_limite => true))::uuid[])
    or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{gerente_medico,medico}',p_clinico => true))::text[])
  )
);

-- El bloqueo serializa las transiciones y las correcciones de una misma consulta.
-- El trigger fija autor, organización y hora de registro y solo admite referencias de un catálogo.
create function public.validar_entrega_resultados()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c record;
  ultimo timestamptz;
begin
  new.autor := auth.uid();
  if new.autor is null or public.es_base_local() then
    raise exception 'Conecta la sesión médica a la nube para registrar la comunicación.' using errcode = '42501';
  end if;
  select x.org_id, x.estado, x.revision, x.fecha, x.firmada_en into c
    from clinico.consultas x
    join public.trabajadores t on t.id = x.trabajador_id and t.org_id = x.org_id and t.empresa_id = x.empresa_id
    where x.id = new.consulta_id and x.trabajador_id = new.trabajador_id and x.empresa_id = new.empresa_id
      and public.mi_rol(x.org_id) in ('gerente_medico','medico') and public.es_clinico(x.org_id)
      and public.puede_ver_empresa(x.org_id, x.empresa_id)
    for update of x;
  if not found or (new.org_id is not null and new.org_id <> c.org_id) then
    raise exception 'Consulta no disponible para este perfil y empresa.' using errcode = '42501';
  end if;
  if c.estado <> 'firmada' or c.revision is distinct from new.revision then
    raise exception 'Se requiere la revisión firmada vigente.' using errcode = '23514';
  end if;
  new.org_id := c.org_id;
  new.registrado_en := public.ahora();
  if (new.ocurrido_en at time zone 'America/Caracas')::date < c.fecha or new.ocurrido_en > new.registrado_en then
    raise exception 'Verifica la fecha y hora del hecho en Caracas.' using errcode = '23514';
  end if;
  -- Al corregir, reabrir_consulta borra la hora de firma. Solo cuenta la nueva firma,
  -- incluida la hora de firma validada por la sincronización de Escritorio.
  if c.revision > 1 and (c.firmada_en is null or new.ocurrido_en < c.firmada_en) then
    raise exception 'La entrega de la corrección debe corresponder a la nueva firma.' using errcode = '23514';
  end if;
  if exists (select from public.entrega_resultados e where e.consulta_id = new.consulta_id
                and e.revision = new.revision and e.etapa = new.etapa) then
    raise exception 'Este paso ya se registró.' using errcode = '23505';
  end if;
  if new.etapa = 'comunicado' and new.canal in ('portal','correo','mensajeria') and not exists (
    select from public.entrega_resultados e where e.consulta_id = new.consulta_id and e.revision = new.revision
      and e.etapa = 'envio' and e.canal = new.canal and e.ocurrido_en <= new.ocurrido_en
  ) then
    raise exception 'Registra primero el envío de esta revisión por el mismo canal.' using errcode = '23514';
  end if;
  if new.etapa <> 'disponible' then
    select max(e.ocurrido_en) into ultimo from public.entrega_resultados e
      where e.consulta_id = new.consulta_id and e.revision = new.revision;
    if ultimo is null or new.ocurrido_en < ultimo or exists (
      select from public.entrega_resultados e where e.consulta_id = new.consulta_id
        and e.revision = new.revision and e.etapa = 'comunicado'
    ) then
      raise exception 'Registra la disponibilidad y comprueba el orden de los hechos.' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.validar_entrega_resultados() from public, anon, authenticated;
create trigger validar_entrega_resultados before insert on public.entrega_resultados
  for each row execute function public.validar_entrega_resultados();
