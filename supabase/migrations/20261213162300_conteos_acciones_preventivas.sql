-- La inspección distingue plazos de acciones correctivas y calidad de los datos.
-- Una acción al día se ejecutó o está pendiente con datos completos y plazo vigente.
-- El indicador no acredita la eficacia del control. Se mantienen el período, la RLS y los otros criterios.
create or replace function public.inspeccion_conteos(p_empresa uuid, p_desde date, p_hasta date)
returns jsonb language sql stable security invoker set search_path = public as $$
  with hoy as (select public.hoy_caracas() as d),
  ev as (
    select e.* from public.eventos e
    where e.empresa_id = p_empresa
      and e.fecha_hora >= (p_desde::timestamp at time zone 'America/Caracas')
      and e.fecha_hora < ((p_hasta + 1)::timestamp at time zone 'America/Caracas')
  ),
  -- La fecha procede del JSON y puede ser inválida. Validar el mes antes de construir
  -- su primer día evita que un vencimiento imposible impida abrir la inspección.
  acciones as (
    select a ->> 'estado' as estado, a ->> 'fecha' as fecha,
      jsonb_typeof(a -> 'responsable') = 'string' and a ->> 'responsable' ~ '[^[:space:]]' as con_responsable,
      coalesce(a ->> 'descripcion', a ->> 'accion', '') ~ '[^[:space:]]' as con_descripcion
    from ev cross join lateral jsonb_array_elements(
      case when jsonb_typeof(ev.acciones) = 'array' then ev.acciones else '[]'::jsonb end
    ) a
  ),
  plazos as (
    select acciones.*,
      case when fecha ~ '^[0-9]{4}-(0[1-9]|1[0-2])-[0-9]{2}$' and left(fecha, 4) <> '0000'
        then right(fecha, 2)::int between 1 and extract(day from (make_date(left(fecha, 4)::int, substr(fecha, 6, 2)::int, 1) + interval '1 month - 1 day'))
        else false end as con_fecha
    from acciones
  ),
  acc as (
    select case
      -- Las acciones históricas ya ejecutadas conservan el estado que registró el servicio.
      when estado = 'cumplida' then 'ejecutada'
      when coalesce(estado, '') not in ('pendiente', 'en_proceso')
        or not con_fecha or con_responsable is not true or not con_descripcion then 'incompleta'
      when fecha collate "C" < to_char(hoy.d, 'YYYY-MM-DD') then 'vencida'
      else 'en_plazo'
    end as situacion, con_fecha, con_responsable
    from plazos cross join hoy
  ),
  trab as (
    select t.id, t.nombres, t.apellidos, t.puesto_id, pu.evaluado_en as puesto_evaluado, ua.vigente_hasta, n.entregada_en, n.firmada_en, n.puesto_id as notif_puesto
    from public.trabajadores t
    left join public.puestos pu on pu.id = t.puesto_id
    -- Como la app: la aptitud cuenta si su consulta es de esta empresa
    left join public.ultima_aptitud ua on ua.trabajador_id = t.id and ua.empresa_id = p_empresa
    left join lateral (
      select r.entregada_en, r.firmada_en, r.puesto_id from public.notificaciones_riesgo r
      where r.trabajador_id = t.id and r.empresa_id = p_empresa
      order by r.entregada_en desc, r.creado_en desc limit 1
    ) n on true
    where t.empresa_id = p_empresa and t.estado in ('activo', 'reposo')
  ),
  trab_n as (
    select trab.*, (firmada_en is not null and puesto_id is not null
        and notif_puesto is not distinct from puesto_id
        and not (puesto_evaluado is not null and (to_jsonb(puesto_evaluado) #>> '{}') collate "C" > (to_jsonb(entregada_en) #>> '{}'))) as vigente
    from trab
  ),
  puestos as (
    select p.evaluado_en from public.puestos p
    where p.empresa_id = p_empresa and p.activo
      and exists (select 1 from public.trabajadores t where t.puesto_id = p.id)
  )
  select jsonb_build_object(
    'declaracion', jsonb_build_object(
      'total', (select count(*) from ev where tipo <> 'incidente'),
      'cumplidos', (select count(*) from ev where tipo <> 'incidente' and fecha_declaracion is not null
        and fecha_declaracion <= coalesce(case when tipo = 'enfermedad' then fecha_diagnostico end, fecha_hora) + interval '24 hours')),
    'investigacion', jsonb_build_object(
      'total', (select count(*) from ev where tipo = 'accidente'),
      'cumplidos', (select count(*) from ev where tipo = 'accidente' and (btrim(coalesce(causas_inmediatas, '')) <> '' or btrim(coalesce(causas_basicas, '')) <> ''))),
    'nt02', jsonb_build_object(
      'total', (select count(*) from ev where tipo = 'enfermedad'),
      'cumplidos', (select count(*) from ev where tipo = 'enfermedad' and fecha_informe_nt02 is not null and fecha_diagnostico is not null
        and fecha_informe_nt02 <= (fecha_diagnostico at time zone 'America/Caracas')::date + case when en_anexo1 is false then 30 else 15 end)),
    'acciones', (select jsonb_build_object(
      'total', count(*),
      'cumplidos', count(*) filter (where situacion in ('ejecutada', 'en_plazo')),
      'ejecutadas', count(*) filter (where situacion = 'ejecutada'),
      'en_plazo', count(*) filter (where situacion = 'en_plazo'),
      'vencidas', count(*) filter (where situacion = 'vencida'),
      'incompletas', count(*) filter (where situacion = 'incompleta'),
      'sin_fecha', count(*) filter (where situacion = 'incompleta' and not con_fecha),
      'sin_responsable', count(*) filter (where situacion = 'incompleta' and con_responsable is not true)
    ) from acc),
    'puestos', jsonb_build_object(
      'total', (select count(*) from puestos),
      'cumplidos', (select count(*) from puestos where evaluado_en is not null)),
    'notificacion', jsonb_build_object(
      'total', (select count(*) from trab_n),
      'cumplidos', (select count(*) from trab_n where vigente)),
    'evaluacion', jsonb_build_object(
      'total', (select count(*) from trab),
      'cumplidos', (select count(*) from trab, hoy where vigente_hasta >= hoy.d)),
    -- Quiénes no tienen la notificación vigente (la pantalla los lista y ofrece notificarlos)
    'pendientes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', apellidos || ', ' || nombres, 'con_puesto', puesto_id is not null,
        'notificado_en', entregada_en, 'firmado_en', firmada_en) order by apellidos, nombres), '[]') from trab_n where not vigente),
    'informes', (select count(*) from public.informes_vigilancia i where i.empresa_id = p_empresa and i.hasta >= p_desde and i.desde <= p_hasta)
  )
$$;
revoke all on function public.inspeccion_conteos(uuid, date, date) from public, anon;
grant execute on function public.inspeccion_conteos(uuid, date, date) to authenticated;
