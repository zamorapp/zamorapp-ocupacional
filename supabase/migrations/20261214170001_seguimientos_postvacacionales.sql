-- Agenda privada del médico. Se conserva únicamente su decisión para cada PREV.
-- La fecha prevista por historial y el estado del ciclo se calculan al consultar.
create table clinico.seguimientos_postvacacionales (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizaciones(id) on delete cascade,
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  trabajador_id uuid not null references public.trabajadores(id) on delete cascade,
  consulta_id uuid not null references clinico.consultas(id) on delete cascade,
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha_manual date check (isfinite(fecha_manual)),
  apagada boolean not null default false,
  version bigint not null default 1,
  unique (consulta_id, usuario_id)
);
create index on clinico.seguimientos_postvacacionales (org_id, empresa_id, trabajador_id);
create index on clinico.seguimientos_postvacacionales (empresa_id);
create index on clinico.seguimientos_postvacacionales (trabajador_id);
create index on clinico.seguimientos_postvacacionales (usuario_id, org_id);

alter table clinico.seguimientos_postvacacionales enable row level security;
-- La misma condición se aplica al leer, crear y modificar (WITH CHECK implícito).
-- Las referencias se comprueban con los permisos de quien consulta, incluso si
-- perdió su empresa, si se trasladó al trabajador o si la PREV dejó de estar firmada.
create policy seguimiento_propio on clinico.seguimientos_postvacacionales for all to authenticated
  using (
    usuario_id = (select auth.uid())
    and (
      org_id = any ((select public.orgs_con('{administrador,gerente_medico,medico}', p_clinico => true, p_sin_limite => true))::uuid[])
      or (org_id::text || empresa_id::text) = any ((select public.pares_limitados('{administrador,gerente_medico,medico}', p_clinico => true))::text[])
    )
    and exists (
      select 1
      from clinico.consultas c
      join public.empresas e on e.id = c.empresa_id and e.org_id = c.org_id
      join public.trabajadores t on t.id = c.trabajador_id and t.org_id = c.org_id and t.empresa_id = c.empresa_id
      join public.lista_items m on m.id = c.motivo_id and m.lista = 'motivo_consulta' and m.codigo = 'PREV'
                                and (m.org_id is null or m.org_id = c.org_id)
      where c.id = seguimientos_postvacacionales.consulta_id and c.estado = 'firmada'
        and c.org_id = seguimientos_postvacacionales.org_id
        and c.empresa_id = seguimientos_postvacacionales.empresa_id
        and c.trabajador_id = seguimientos_postvacacionales.trabajador_id
    )
  );

-- El médico puede corregir la fecha, quitarla, apagar o reactivar su aviso.
-- Nunca reasignar el aviso a otra historia, consulta o persona.
create function clinico.validar_seguimiento_postvacacional()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and
     (new.id, new.org_id, new.empresa_id, new.trabajador_id, new.consulta_id, new.usuario_id)
     is distinct from
     (old.id, old.org_id, old.empresa_id, old.trabajador_id, old.consulta_id, old.usuario_id) then
    raise exception 'No se puede reasignar el seguimiento.' using errcode = '23514';
  end if;
  if new.fecha_manual is not null and exists (
    select 1 from clinico.consultas c where c.id = new.consulta_id and new.fecha_manual <= c.fecha
  ) then
    raise exception 'La fecha debe ser posterior a la evaluación prevacacional.' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function clinico.validar_seguimiento_postvacacional() from public, anon, authenticated;
create trigger validar_seguimiento_postvacacional before insert or update on clinico.seguimientos_postvacacionales
  for each row execute function clinico.validar_seguimiento_postvacacional();

-- Si la PC y la web crean el mismo seguimiento, la sincronización toma la
-- pareja PREV/médico como clave y detecta decisiones distintas como conflictos.
insert into sync.tablas (nombre, clinica, subible, clave_natural)
values ('clinico.seguimientos_postvacacionales', true, true, array['consulta_id', 'usuario_id']);
create trigger sync_version before insert or update on clinico.seguimientos_postvacacionales
  for each row execute function sync.versionar();
create trigger sync_anotar after insert or update or delete on clinico.seguimientos_postvacacionales
  for each row execute function sync.anotar();

create view public.seguimientos_postvacacionales with (security_invoker = true)
  as select * from clinico.seguimientos_postvacacionales;
revoke all on clinico.seguimientos_postvacacionales, public.seguimientos_postvacacionales from public, anon, authenticated;
grant select, insert, update on clinico.seguimientos_postvacacionales, public.seguimientos_postvacacionales to authenticated;
notify pgrst, 'reload schema';
