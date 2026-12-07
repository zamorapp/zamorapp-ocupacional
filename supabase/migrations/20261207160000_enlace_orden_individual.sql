alter table public.citas add column telemedicina boolean not null default false;

-- El enlace público identifica una cita, nunca la lista completa de la orden.
create schema if not exists orden_privada;
revoke all on schema orden_privada from public, anon, authenticated;
create table orden_privada.enlaces (
  huella bytea primary key,
  cita uuid not null references public.citas(id) on delete cascade,
  trabajador uuid not null,
  orden uuid not null references public.ordenes_evaluacion(id) on delete cascade,
  registro uuid references public.solicitudes_paciente(id) on delete cascade,
  vence timestamptz not null,
  autor uuid not null
);
alter table orden_privada.enlaces enable row level security;
revoke all on orden_privada.enlaces from public, anon, authenticated;
create index on orden_privada.enlaces(vence);
create index on orden_privada.enlaces(cita);

-- El servicio puede pedir que se complete la ficha. El portal solo emite pases de lectura.
-- El secreto del registro interno nunca se entrega ni coincide con el pase de la orden.
create function public.preparar_orden_individual(p_cita uuid, p_registro boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.citas;
  t public.trabajadores;
  o public.ordenes_evaluacion;
  r uuid;
  clave text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  servicio boolean;
begin
  select * into c from public.citas where id=p_cita and origen='portal'
    and estado in ('solicitada','citado') and fecha >= public.hoy_caracas() for share;
  servicio := public.mi_rol(c.org_id) in ('administrador','gerente_medico','medico','enfermeria','recepcion');
  if auth.uid() is null or c.id is null or not coalesce(public.puede_ver_empresa(c.org_id,c.empresa_id) and
    (servicio or (not p_registro and public.mi_rol(c.org_id)='gerente_empresa' and public.permiso_portal(c.org_id,'citas'))),false)
  then raise exception 'Cita no disponible' using errcode='42501'; end if;
  select * into t from public.trabajadores where id=c.trabajador_id and org_id=c.org_id and empresa_id=c.empresa_id;
  select * into o from public.ordenes_evaluacion where org_id=c.org_id and empresa_id=c.empresa_id and citas @> array[c.id];
  if t.id is null or o.id is null then raise exception 'No se encontró la orden individual'; end if;
  if p_registro then
    insert into public.solicitudes_paciente(org_id,empresa_id,para_trabajador,nombre,token_hash,creado_por)
      values(c.org_id,c.empresa_id,t.id,left(t.nombres||' '||t.apellidos,120),
        sha256(convert_to(gen_random_uuid()::text,'UTF8')),auth.uid()) returning id into r;
  end if;
  delete from orden_privada.enlaces where vence < public.ahora();
  insert into orden_privada.enlaces values(sha256(convert_to(clave,'UTF8')),c.id,t.id,o.id,r,public.ahora()+interval '7 days',auth.uid());
  return jsonb_build_object('token',clave,'numero',o.numero,'fecha',c.fecha,'hora',c.hora,
    'confirmada',c.estado='citado' and not coalesce(c.por_confirmar,false),'propuesta',c.propuesta_fecha is not null,
    'telemedicina',c.telemedicina,'empresa',(select razon_social from public.empresas where id=c.empresa_id),
    'nombre',t.nombres||' '||t.apellidos,'telefono',t.telefono,
    'contactos',case when servicio then (select jsonb_agg(jsonb_build_object('nombre',nombre,'telefono',telefono) order by nombre)
      from public.empresa_contactos where empresa_id=c.empresa_id and org_id=c.org_id and activo and not recibe_consulta
        and nullif(trim(telefono),'') is not null
        and concat_ws(' ',cargo,nombre) ~* '\m(rr[. ]*hh|recursos humanos|talento humano|gestión humana|gestion humana|capital humano)\M') end);
end $$;
revoke all on function public.preparar_orden_individual(uuid,boolean) from public,anon;
grant execute on function public.preparar_orden_individual(uuid,boolean) to authenticated;

create view orden_privada.vigentes as
  select l.huella, l.registro, c.id, c.fecha, c.hora, c.estado, c.por_confirmar, c.propuesta_fecha, c.telemedicina,
    o.numero, e.razon_social, t as ficha, s.recibido_en, m.nombre as motivo
  from orden_privada.enlaces l
  join public.citas c on c.id=l.cita and c.trabajador_id=l.trabajador and c.origen='portal'
  join public.ordenes_evaluacion o on o.id=l.orden and o.org_id=c.org_id and o.empresa_id=c.empresa_id and o.citas @> array[c.id]
  join public.empresas e on e.id=c.empresa_id and e.org_id=c.org_id
  join public.trabajadores t on t.id=l.trabajador and t.empresa_id=e.id and t.org_id=c.org_id
  left join public.lista_items m on m.id=c.motivo_id
  left join public.solicitudes_paciente s on s.id=l.registro and s.empresa_id=e.id and s.para_trabajador=t.id
  where l.vence>public.ahora() and c.fecha>=public.hoy_caracas() and c.estado in ('solicitada','citado')
    and (l.registro is null or (s.id is not null and s.anulado_en is null and s.vence>public.ahora()));
revoke all on orden_privada.vigentes from public,anon,authenticated;

create function public.ver_orden_individual(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('numero',numero,'empresa',razon_social,'fecha',fecha,'hora',hora,
    'confirmada',estado='citado' and not coalesce(por_confirmar,false),'propuesta',propuesta_fecha is not null,
    'telemedicina',telemedicina,'motivo',motivo,'nombre',split_part((ficha).nombres,' ',1),
    'completado',recibido_en is not null,
    'faltan',case when registro is not null and recibido_en is null then public.faltan_ficha_registro(ficha) end,
    'verificar',registro is not null and public.ultimos_cedula(ficha) is not null)
  from orden_privada.vigentes where p_token ~ '^[0-9a-f]{64}$' and huella=sha256(convert_to(p_token,'UTF8'))
$$;

create function public.completar_orden_individual(p_token text,p_datos jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare s public.solicitudes_paciente;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or pg_column_size(p_datos)>8192 then return 'Enlace o datos no válidos.'; end if;
  select sp.* into s from orden_privada.vigentes v join public.solicitudes_paciente sp on sp.id=v.registro
    join public.citas c on c.id=v.id join public.trabajadores t on t.id=c.trabajador_id
    where v.huella=sha256(convert_to(p_token,'UTF8')) and sp.recibido_en is null and sp.anulado_en is null
    and sp.para_trabajador=t.id and t.empresa_id=sp.empresa_id and c.empresa_id=sp.empresa_id
    and c.estado in ('solicitada','citado') for update of sp,t,c;
  if s.id is null then return 'Este enlace ya no permite completar datos.'; end if;
  return public.enviar_registro_trabajador(s,p_datos);
end $$;
revoke all on function public.ver_orden_individual(text), public.completar_orden_individual(text,jsonb) from public;
grant execute on function public.ver_orden_individual(text), public.completar_orden_individual(text,jsonb) to anon,authenticated;
