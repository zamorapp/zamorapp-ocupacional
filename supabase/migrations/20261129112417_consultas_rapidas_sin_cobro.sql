-- Se conserva el acto clínico para morbilidad y vigilancia. Solo las listas administrativas lo excluyen.
begin;

alter table clinico.consultas add column if not exists consulta_rapida boolean not null default false;
select public.vistas_al_dia();

do $migracion$
declare
  v_antes constant text := $asig$    tipo = p_consulta ->> 'tipo',$asig$;
  v_despues constant text := $asig$    tipo = p_consulta ->> 'tipo',
    consulta_rapida = coalesce((p_consulta ->> 'consulta_rapida')::boolean, consulta_rapida),$asig$;
  v_def text := replace(pg_get_functiondef('public.guardar_consulta(uuid,jsonb,jsonb,jsonb,jsonb,boolean)'::regprocedure), chr(13), '');
begin
  if length(v_def) - length(replace(v_def, v_antes, '')) <> length(v_antes) then
    raise exception 'Cambió el guardado de consultas';
  end if;
  execute replace(v_def, v_antes, v_despues);
end $migracion$;

create or replace view public.atenciones with (security_invoker = false) as
  select c.id, c.org_id, c.empresa_id, c.trabajador_id, c.fecha, c.estado, c.tipo,
         c.motivo_id, m.nombre as motivo, m.codigo as motivo_codigo,
         t.nombres || ' ' || t.apellidos as paciente, t.cedula, p.nombre as cargo,
         a.clasificacion as aptitud,
         (select ci.cobro_id from public.cobro_items ci where ci.consulta_id = c.id limit 1) as cobro_id
  from clinico.consultas c
  join public.trabajadores t on t.id = c.trabajador_id
  left join public.lista_items m on m.id = c.motivo_id
  left join public.puestos p on p.id = c.puesto_id
  left join clinico.aptitudes a on a.consulta_id = c.id
  where not c.consulta_rapida
    and public.puede_ver_empresa(c.org_id, c.empresa_id)
    and (public.puede_facturar(c.org_id) or public.es_clinico(c.org_id));

-- Impide sumar la misma consulta a un cobro, incluso cuando una sesión conserva una lista abierta.
create function clinico.impedir_cobro_consulta_rapida()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_rapida boolean;
begin
  if new.consulta_id is not null then
    select c.consulta_rapida into v_rapida from clinico.consultas c
      where c.id = new.consulta_id and c.org_id = new.org_id for share;
    if v_rapida then raise exception 'Esta consulta está marcada como rápida y sin cobro'; end if;
  end if;
  return new;
end $$;
revoke execute on function clinico.impedir_cobro_consulta_rapida() from public, anon, authenticated;
create trigger impedir_cobro_consulta_rapida before insert or update of consulta_id on public.cobro_items
  for each row execute function clinico.impedir_cobro_consulta_rapida();

create function clinico.impedir_marcar_rapida_facturada()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.consulta_rapida and not old.consulta_rapida
    and exists (select 1 from public.cobro_items i where i.consulta_id = new.id) then
    raise exception 'Esta consulta ya forma parte de una nota de cobro';
  end if;
  return new;
end $$;
revoke execute on function clinico.impedir_marcar_rapida_facturada() from public, anon, authenticated;
create trigger impedir_marcar_rapida_facturada before update of consulta_rapida on clinico.consultas
  for each row execute function clinico.impedir_marcar_rapida_facturada();

do $registro$
begin
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version, name)
    values ('20261129112417', 'consultas_rapidas_sin_cobro') on conflict (version) do nothing;
  end if;
end $registro$;
commit;
