-- Una línea de vigilancia médica por exposición del puesto. Las revisiones son inmutables.
-- La evaluación individual de cada trabajador y las órdenes de consulta se gestionan por separado.
create unique index puestos_origen_protocolos on public.puestos (id, org_id, empresa_id);

create table public.protocolos_puesto (
  puesto_id uuid not null,
  org_id uuid not null,
  empresa_id uuid not null,
  grupo text not null check (grupo in ('fisico','quimico','biologico','mecanico','disergonomico','psicosocial')),
  agente text not null check (length(agente) <= 300 and agente ~ '[^[:space:]]'),
  revision integer not null check (revision > 0),
  titulo text not null check (length(titulo) <= 160 and titulo ~ '[^[:space:]]'),
  criterio text not null check (length(criterio) <= 1200 and criterio ~ '[^[:space:]]'),
  acciones text not null check (length(acciones) <= 2000 and acciones ~ '[^[:space:]]'),
  intervalo_meses smallint check (intervalo_meses > 0),
  revisar_en date not null check (isfinite(revisar_en)),
  valoracion jsonb,
  autor uuid not null references auth.users(id),
  creado_en timestamptz not null,
  primary key (puesto_id, grupo, agente, revision),
  foreign key (puesto_id, org_id, empresa_id) references public.puestos(id, org_id, empresa_id)
    on update restrict on delete restrict
);
create index protocolos_puesto_origen on public.protocolos_puesto (puesto_id, org_id, empresa_id);
create index protocolos_puesto_empresa on public.protocolos_puesto (empresa_id, revisar_en);
create index protocolos_puesto_autor on public.protocolos_puesto (autor);
alter table public.protocolos_puesto enable row level security;
revoke all on public.protocolos_puesto from public, anon, authenticated;
grant select, insert on public.protocolos_puesto to authenticated;

create policy protocolos_puesto_leer on public.protocolos_puesto for select to authenticated using (
  org_id = any ((select public.orgs_con('{gerente_medico,medico}', p_clinico => true, p_sin_limite => true))::uuid[])
  or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{gerente_medico,medico}', p_clinico => true))::text[])
);
create policy protocolos_puesto_agregar on public.protocolos_puesto for insert to authenticated with check (
  autor = (select auth.uid()) and (
    org_id = any ((select public.orgs_con('{gerente_medico,medico}', p_clinico => true, p_sin_limite => true))::uuid[])
    or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{gerente_medico,medico}', p_clinico => true))::text[])
  )
);

create function public.validar_protocolo_puesto()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  puesto record;
  ultima integer;
begin
  select p.org_id, p.riesgos, p.evaluacion into puesto
    from public.puestos p
   where p.id = new.puesto_id and p.empresa_id = new.empresa_id and p.activo;
  if not found or auth.uid() is null or coalesce(public.mi_rol(puesto.org_id)::text,'') not in ('gerente_medico','medico') then
    raise exception 'El puesto no está disponible para vigilancia médica.' using errcode = '42501';
  end if;
  new.org_id := puesto.org_id;
  new.autor := auth.uid();
  new.creado_en := public.ahora();
  if jsonb_typeof(puesto.riesgos -> new.grupo) is distinct from 'array'
     or not ((puesto.riesgos -> new.grupo) ? new.agente)
     or new.valoracion is distinct from nullif(puesto.evaluacion -> (new.grupo || '|' || new.agente), 'null'::jsonb) then
    raise exception 'La exposición cambió. Revisa la matriz del puesto.' using errcode = '23514';
  end if;
  if new.revisar_en < public.hoy_caracas() then
    raise exception 'La próxima revisión no puede estar en el pasado.' using errcode = '23514';
  end if;
  -- La clave primaria resuelve también dos envíos simultáneos de la misma revisión.
  select coalesce(max(p.revision),0) into ultima from public.protocolos_puesto p
   where p.puesto_id = new.puesto_id and p.grupo = new.grupo and p.agente = new.agente;
  if new.revision <> ultima + 1 then
    raise exception 'Revisa el historial antes de añadir la versión.' using errcode = '23505';
  end if;
  return new;
end $$;
revoke all on function public.validar_protocolo_puesto() from public, anon, authenticated;
create trigger validar_protocolo_puesto before insert on public.protocolos_puesto
  for each row execute function public.validar_protocolo_puesto();
