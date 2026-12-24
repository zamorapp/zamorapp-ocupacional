begin;
alter table public.enlaces_trabajador add column primera_apertura timestamptz;
-- No reiniciar plazos históricos ni recuperar documentos retirados.

CREATE OR REPLACE FUNCTION public.validar_enlace_trabajador()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_consulta record;
  v_revision integer;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.enviado_por := auth.uid(); end if;
    new.creado_en := now();
    new.revocado_en := null;
    new.revocado_por := null;
    new.vence := least(new.vence, now() + interval '168 hours');
    new.primera_apertura := null;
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
    new.pide_cedula := true;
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
    elsif new.documento not in ('control-ta', 'dieta', 'bienestar') and v_consulta.estado <> 'firmada' then
      raise exception 'Firma la consulta antes de enviar este documento';
    end if;
    return new;
  end if;
  -- Solo el disparador de una apertura validada inicia el plazo, sin cambiar el PDF.
  if pg_trigger_depth() = 2 and old.primera_apertura is null and new.primera_apertura = now()
    and old.revocado_en is null and old.vence > now()
    and new.vence = now() + interval '168 hours'
    and (to_jsonb(new) - 'primera_apertura' - 'vence') = (to_jsonb(old) - 'primera_apertura' - 'vence')
    then return new; end if;
  if new.primera_apertura is distinct from old.primera_apertura then raise exception 'Apertura no válida'; end if;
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
end $function$
;
CREATE OR REPLACE FUNCTION public.abrir_enlace_trabajador(p_token text, p_documento text, p_cedula text DEFAULT NULL::text, p_agente text DEFAULT NULL::text)
 RETURNS TABLE(nombre text, contenido_base64 text, error text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_enlace public.enlaces_trabajador; v_fallos int; v_cedula text; v_dada text;
begin
  delete from public.enlaces_trabajador_archivos a using public.enlaces_trabajador l where l.id = a.enlace_id and l.vence <= now();
  if p_token is null or length(p_token) < 40 or length(p_token) > 64 or p_documento is null or length(p_documento) > 40 then
    return query select null::text, null::text, 'no_disponible'::text; return;
  end if;
  select * into v_enlace from public.enlaces_trabajador where token_hash = sha256(convert_to(p_token || ':' || p_documento, 'UTF8'));
  if v_enlace.id is null or v_enlace.revocado_en is not null or v_enlace.vence <= now() then
    return query select null::text, null::text, 'no_disponible'::text; return;
  end if;
  if v_enlace.id is not null then
    -- Una sola comprobación a la vez por paquete, incluso al pedir documentos distintos.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
      'enlace-paciente:' || coalesce(v_enlace.paquete, v_enlace.id)::text, 0));
    select * into v_enlace from public.enlaces_trabajador where id = v_enlace.id for share;
    if v_enlace.id is null or v_enlace.revocado_en is not null or v_enlace.vence <= public.ahora() then
      return query select null::text, null::text, 'no_disponible'::text; return;
    end if;
    select count(*) into v_fallos from public.enlaces_trabajador_aperturas a join public.enlaces_trabajador l on l.id = a.enlace_id
     where not a.exito and (l.id = v_enlace.id or l.paquete = v_enlace.paquete);
    if v_fallos >= 5 then return query select null::text, null::text, 'bloqueado'::text; return; end if;
    select right(regexp_replace(t.cedula, '\D', '', 'g'), 4) into v_cedula from public.trabajadores t where t.id = v_enlace.trabajador_id;
    v_dada := coalesce(p_cedula, '');
    if v_dada = '' then return query select null::text, null::text, 'cedula'::text; return; end if;
    if v_dada !~ '^[0-9]{4}$' or coalesce(length(v_cedula), 0) <> 4 or v_dada is distinct from v_cedula then
      insert into public.enlaces_trabajador_aperturas (enlace_id, agente, exito) values (v_enlace.id, left(p_agente, 300), false);
      return query select null::text, null::text, case when v_fallos + 1 >= 5 then 'bloqueado' else 'cedula' end; return;
    end if;
  end if;
  if not exists(select from public.enlaces_trabajador_archivos where enlace_id=v_enlace.id) then
    return query select null::text,null::text,'no_disponible'::text; return;
  end if;
  insert into public.enlaces_trabajador_aperturas (enlace_id, agente, exito) values (v_enlace.id, left(p_agente, 300), true);
  return query select a.nombre, encode(a.contenido, 'base64'), null::text from public.enlaces_trabajador_archivos a where a.enlace_id = v_enlace.id;
end $function$;
CREATE OR REPLACE FUNCTION public.listar_enlace_trabajador(p_token text)
 RETURNS TABLE(documento text, pide_cedula boolean, vigente boolean, bloqueado boolean, servicio text, telefono_servicio text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_token is null or length(p_token) < 40 or length(p_token) > 64 then return; end if;
  return query
  with filas as (
    select l.* from public.enlaces_trabajador l,
      unnest(array['recipe', 'orden', 'referencia', 'informe-trabajador', 'atencion', 'constancia', 'reposo',
                   'control-ta', 'dieta', 'bienestar', 'libre', 'recomendaciones-laborales', 'reubicacion', 'informe', 'preoperatoria', 'certificado', 'oam']) d
    where l.token_hash = sha256(convert_to(p_token || ':' || d, 'UTF8'))
  ), fallos as (
    select count(*) n from public.enlaces_trabajador_aperturas a join filas f on f.id = a.enlace_id where not a.exito
  )
  select f.documento, true, (f.revocado_en is null and f.vence > now()), (select n from fallos) >= 5,
         o.nombre, o.telefono
  from filas f join public.organizaciones o on o.id = f.org_id
  order by f.creado_en, f.documento;
end $function$
;
CREATE OR REPLACE FUNCTION public.estado_enlace_trabajador(p_token text)
 RETURNS TABLE(documento text, pide_cedula boolean, vigente boolean, bloqueado boolean, servicio text, telefono_servicio text, anulado boolean, vence timestamptz, iniciado boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_token is null or length(p_token) < 40 or length(p_token) > 64 then return; end if;
  return query
  with filas as (
    select l.* from public.enlaces_trabajador l,
      unnest(array['recipe', 'orden', 'referencia', 'informe-trabajador', 'atencion', 'constancia', 'reposo',
                   'control-ta', 'dieta', 'bienestar', 'libre', 'recomendaciones-laborales', 'reubicacion', 'informe', 'preoperatoria', 'certificado', 'oam']) d
    where l.token_hash = sha256(convert_to(p_token || ':' || d, 'UTF8'))
  ), fallos as (
    select count(*) n from public.enlaces_trabajador_aperturas a join filas f on f.id = a.enlace_id where not a.exito
  )
  select f.documento, true, (f.revocado_en is null and f.vence > now()), (select n from fallos) >= 5,
         o.nombre, o.telefono, f.revocado_en is not null, f.vence, f.primera_apertura is not null
  from filas f join public.organizaciones o on o.id = f.org_id
  order by f.creado_en, f.documento;
end $function$
;
revoke all on function public.estado_enlace_trabajador(text) from public;
grant execute on function public.estado_enlace_trabajador(text) to anon, authenticated;

create function public.iniciar_plazo_documentos() returns trigger language plpgsql security definer set search_path='' as $$
declare e public.enlaces_trabajador;
begin
  select * into e from public.enlaces_trabajador where id=new.enlace_id;
  if e.primera_apertura is not null or exists(
    select 1 from public.enlaces_trabajador_aperturas a join public.enlaces_trabajador l on l.id=a.enlace_id
    where a.exito and (l.id=e.id or l.paquete=e.paquete)
  ) then return new; end if;
  update public.enlaces_trabajador set primera_apertura=now(), vence=now()+interval '168 hours'
    where (id=e.id or paquete=e.paquete) and org_id=e.org_id and consulta_id=e.consulta_id and trabajador_id=e.trabajador_id
      and primera_apertura is null and revocado_en is null and vence>now();
  return new;
end $$;
revoke all on function public.iniciar_plazo_documentos() from public, anon, authenticated;
create trigger iniciar_plazo_documentos before insert on public.enlaces_trabajador_aperturas
  for each row when (new.exito) execute function public.iniciar_plazo_documentos();
commit;
