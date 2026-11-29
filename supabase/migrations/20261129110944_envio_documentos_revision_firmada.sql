-- El enlace conserva la revisión exacta del PDF, incluso si la consulta se reabre después.
begin;

alter table public.enlaces_trabajador drop constraint enlaces_trabajador_documento_check;
alter table public.enlaces_trabajador add constraint enlaces_trabajador_documento_check
  check (documento in ('recipe', 'orden', 'referencia', 'informe-trabajador', 'atencion', 'constancia', 'reposo',
    'control-ta', 'dieta', 'bienestar', 'libre', 'recomendaciones-laborales', 'reubicacion',
    'informe', 'preoperatoria', 'certificado', 'oam'));

create or replace function public.validar_enlace_trabajador()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_consulta record;
  v_revision integer;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.enviado_por := auth.uid(); end if;
    new.creado_en := now();
    new.revocado_en := null;
    new.revocado_por := null;
    if new.vence > now() + interval '7 days' then new.vence := now() + interval '7 days'; end if;
    select c.org_id, c.empresa_id, c.trabajador_id, c.estado, c.revision into v_consulta
      from clinico.consultas c where c.id = new.consulta_id for share;
    new.empresa_id := v_consulta.empresa_id;
    if v_consulta.org_id is distinct from new.org_id or v_consulta.trabajador_id is distinct from new.trabajador_id then
      raise exception 'El documento no es de este trabajador';
    end if;
    if new.ruta !~ ('^/imprimir/' || new.documento || '/' || new.consulta_id::text || '(\?[A-Za-z0-9=&,._%-]*)?$') then
      raise exception 'La ruta no corresponde al documento';
    end if;
    new.con_cambios := new.ruta ~ '[?&](c|items)=';
    new.pide_cedula := new.documento not in ('control-ta', 'dieta', 'bienestar');
    if new.ruta ~ '[?&]version=' then
      v_revision := substring(new.ruta from '[?&]version=([1-9][0-9]{0,8})(?:&|$)')::integer;
      if v_revision is null or not (
        (v_consulta.estado = 'firmada' and v_consulta.revision = v_revision)
        or exists (
          select 1 from clinico.consultas_versiones v
          where v.consulta_id = new.consulta_id and v.org_id = new.org_id
            and v.revision = v_revision and v.firmada_en is not null
            and v.contenido #>> '{consulta,id}' = new.consulta_id::text
            and v.contenido #>> '{consulta,org_id}' = new.org_id::text
            and v.contenido #>> '{consulta,trabajador_id}' = new.trabajador_id::text
            and v.contenido #>> '{consulta,revision}' = v_revision::text
            and v.contenido #>> '{consulta,estado}' = 'firmada'
        )
      ) then
        raise exception 'La versión solicitada no está firmada';
      end if;
    elsif new.pide_cedula and v_consulta.estado <> 'firmada' then
      raise exception 'Firma la consulta antes de enviar este documento';
    end if;
    return new;
  end if;
  if (new.id, new.org_id, new.empresa_id, new.trabajador_id, new.consulta_id, new.documento, new.ruta, new.con_cambios,
      new.telefono, new.token_hash, new.vence, new.enviado_por, new.creado_en, new.paquete, new.pide_cedula)
     is distinct from (old.id, old.org_id, old.empresa_id, old.trabajador_id, old.consulta_id, old.documento, old.ruta,
      old.con_cambios, old.telefono, old.token_hash, old.vence, old.enviado_por, old.creado_en, old.paquete, old.pide_cedula)
     or old.revocado_en is not null or new.revocado_en is null then
    raise exception 'Un enlace solo se puede anular';
  end if;
  new.revocado_en := now();
  new.revocado_por := auth.uid();
  delete from public.enlaces_trabajador_archivos where enlace_id = new.id;
  return new;
end $$;
revoke execute on function public.validar_enlace_trabajador() from public, anon, authenticated;

do $migracion$
declare
  v_antes constant text := $tipos$'libre', 'recomendaciones-laborales', 'reubicacion']) d$tipos$;
  v_despues constant text := $tipos$'libre', 'recomendaciones-laborales', 'reubicacion', 'informe', 'preoperatoria', 'certificado', 'oam']) d$tipos$;
  v_def text := replace(pg_get_functiondef('public.listar_enlace_trabajador(text)'::regprocedure), chr(13), '');
begin
  if length(v_def) - length(replace(v_def, v_antes, '')) <> length(v_antes) then
    raise exception 'Cambió el catálogo de documentos del enlace';
  end if;
  execute replace(v_def, v_antes, v_despues);
end $migracion$;

do $firma$
declare
  v_antes constant text := $caso$    when 'indicacion' then$caso$;
  v_despues constant text := $caso$    when 'consulta_version' then
      select v.org_id, (v.contenido #>> '{consulta,medico_id}')::uuid, true,
        (v.contenido #>> '{consulta,empresa_id}')::uuid
        into v_org, v_firmante, v_cerrado, v_empresa
      from clinico.consultas_versiones v
      where v.id = p_id and v.firmada_en is not null
        and v.contenido #>> '{consulta,estado}' = 'firmada'
        and public.es_clinico(v.org_id) and public.ve_consulta(v.org_id, v.consulta_id)
        and public.puede_ver_empresa(v.org_id, (v.contenido #>> '{consulta,empresa_id}')::uuid);
    when 'indicacion' then$caso$;
  v_def text := replace(pg_get_functiondef('public.firma_de_documento(text,uuid)'::regprocedure), chr(13), '');
begin
  if length(v_def) - length(replace(v_def, v_antes, '')) <> length(v_antes) then
    raise exception 'Cambió la validación de firmas de los documentos';
  end if;
  execute replace(v_def, v_antes, v_despues);
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    insert into supabase_migrations.schema_migrations (version, name)
    values ('20261129110944', 'envio_documentos_revision_firmada') on conflict (version) do nothing;
  end if;
end $firma$;
commit;
