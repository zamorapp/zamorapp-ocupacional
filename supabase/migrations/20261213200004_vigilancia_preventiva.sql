-- Panel clínico de una empresa. Se ejecuta con el usuario y las políticas RLS de cada origen.
create or replace function public.vigilancia_preventiva(p_org uuid, p_empresa uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  hoy date := public.hoy_caracas();
  panel jsonb;
begin
  if auth.uid() is null or public.es_base_local()
     or coalesce(public.mi_rol(p_org)::text,'') not in ('medico','gerente_medico')
     or public.es_clinico(p_org) is not true or public.puede_ver_empresa(p_org,p_empresa) is not true
     or not exists (select 1 from public.empresas where id=p_empresa and org_id=p_org and activa and not es_particular)
  then raise exception 'Elige una empresa activa con acceso médico.' using errcode='42501';
  end if;

  with visitas as (
    select (hoy-1-c.fecha)/7 as bloque, c.trabajador_id, upper(trim(d.cie10)) as codigo
    from public.consultas c left join public.diagnosticos d on d.consulta_id=c.id and d.org_id=c.org_id
    where c.org_id=p_org and c.empresa_id=p_empresa and c.estado='firmada'
      and c.fecha>=hoy-35 and c.fecha<hoy
  ), serie as (
    select n, hoy-7*(n+1) as desde, hoy-7*n-1 as hasta,
      count(distinct trabajador_id) as atendidos,
      count(distinct trabajador_id) filter (where codigo ~ '^[A-Z][0-9]{2}([.][A-Z0-9]{1,4})?$') as codificados,
      count(distinct trabajador_id) filter (where codigo ~ '^J[0-9]{2}([.][A-Z0-9]{1,4})?$') as respiratorio,
      count(distinct trabajador_id) filter (where codigo ~ '^M[0-9]{2}([.][A-Z0-9]{1,4})?$') as muscular,
      count(distinct trabajador_id) filter (where codigo ~ '^L[0-9]{2}([.][A-Z0-9]{1,4})?$') as piel,
      count(distinct trabajador_id) filter (where codigo ~ '^(S[0-9]{2}|T([0-8][0-9]|9[0-8]))([.][A-Z0-9]{1,4})?$') as lesiones
    from generate_series(0,4) n left join visitas v on v.bloque=n group by n
  ), ultimo as (
    select distinct on (trabajador_id) trabajador_id, etapa, proxima_revision
    from public.restricciones_laborales where org_id=p_org and empresa_id=p_empresa
    order by trabajador_id, version desc
  ), abiertas as (
    select * from ultimo where etapa<>'cierre'
  ), resultados as (
    select a.trabajador_id, (a.ocurrido_en at time zone 'America/Caracas')::date as fecha,
      not exists(select 1 from public.entrega_resultados b where b.consulta_id=a.consulta_id
        and b.revision=a.revision and b.etapa='comunicado') as pendiente
    from public.entrega_resultados a
    join public.consultas c on c.id=a.consulta_id and c.revision=a.revision and c.estado='firmada'
      and c.org_id=a.org_id and c.empresa_id=a.empresa_id and c.trabajador_id=a.trabajador_id
    where a.org_id=p_org and a.empresa_id=p_empresa and a.etapa='disponible'
  ), tareas as (
    select trabajador_id, proxima_revision as fecha, 'revision' as tipo from abiertas where proxima_revision<=hoy
    union all
    select trabajador_id, min(fecha), 'entrega' from resultados where pendiente group by trabajador_id
  ), agenda as (
    select t.trabajador_id as trabajador, t.fecha, t.tipo from tareas t
    join public.trabajadores w on w.id=t.trabajador_id and w.org_id=p_org and w.empresa_id=p_empresa
    order by fecha,tipo,trabajador_id limit 10
  ), versiones as (
    select distinct on (puesto_id,grupo,agente) puesto_id,grupo,agente,valoracion,revisar_en
    from public.protocolos_puesto where org_id=p_org and empresa_id=p_empresa
    order by puesto_id,grupo,agente,revision desc
  ), protocolos as (
    select v.revisar_en<=hoy
      or (p.riesgos -> v.grupo ? v.agente) is not true
      or nullif(p.evaluacion -> (v.grupo || '|' || v.agente),'null'::jsonb) is distinct from v.valoracion as revisar
    from versiones v join public.puestos p on p.id=v.puesto_id
    where p.org_id=p_org and p.empresa_id=p_empresa and p.activo
  ), acciones as (
    select s.etapa, s.plazo
    from public.evaluaciones_riesgos e
    cross join lateral jsonb_array_elements(case when jsonb_typeof(e.filas)='array' then e.filas else '[]'::jsonb end) f(fila)
    left join lateral (
      select etapa, plazo, origen from public.seguimiento_riesgos
      where evaluacion_id=e.id and fila_id=f.fila->>'id' order by version desc limit 1
    ) s on s.origen=f.fila
    where e.org_id=p_org and e.empresa_id=p_empresa and e.estado='cerrada'
  )
  select jsonb_build_object(
    'hoy',hoy,'semanas',(select jsonb_agg(to_jsonb(s)-'n' order by n) from serie s),
    'restricciones',(select count(*) from abiertas),
    'revisiones',(select count(*) from abiertas where proxima_revision<=hoy),
    'disponibles',(select count(*) from resultados),
    'sinConfirmar',(select count(*) from resultados where pendiente),
    'protocolos',(select count(*) from protocolos),
    'revisar',(select count(*) from protocolos where revisar),
    'sinPlan',(select count(*) from acciones where etapa is null),
    'vencidas',(select count(*) from acciones where plazo<hoy),
    'verificar',(select count(*) from acciones where etapa='ejecucion'),
    'pendientes',coalesce((select jsonb_agg(a order by fecha,tipo,trabajador) from agenda a),'[]'::jsonb)
  ) into panel;
  return panel;
end;
$$;
revoke all on function public.vigilancia_preventiva(uuid,uuid) from public, anon;
grant execute on function public.vigilancia_preventiva(uuid,uuid) to authenticated;
