-- Las evaluaciones históricas aparecen cuando el servicio las firma, aunque se hayan realizado hace más de 30 días.
-- Los permisos y las columnas del portal son los mismos. El tiempo de firma solo afecta el listado y su orden.
create or replace function actividad_privada.evaluaciones(p_org uuid, p_empresa uuid)
returns table (consulta_id uuid, trabajador text, fecha date, constancia_lista boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, concat_ws(' ', t.nombres, t.apellidos), c.fecha,
    coalesce(public.permiso_portal(c.org_id, 'descargas'), false) and exists (
      select 1 from public.constancias_listas l join clinico.aptitudes a on a.consulta_id = l.consulta_id
       where l.consulta_id = c.id and l.empresa_id = c.empresa_id and l.org_id = c.org_id)
    from clinico.consultas c join public.trabajadores t
      on t.id = c.trabajador_id and t.org_id = c.org_id and t.empresa_id = c.empresa_id
   where auth.uid() is not null and c.org_id = p_org and c.estado = 'firmada'
     and (c.fecha >= public.hoy_caracas() - 30
          or c.firmada_en >= ((public.hoy_caracas() - 30)::timestamp at time zone 'America/Caracas'))
     and (p_empresa is null or c.empresa_id = p_empresa)
     and actividad_privada.rrhh_empresa(c.org_id, c.empresa_id)
   order by greatest(c.fecha, public.fecha_caracas(c.firmada_en)) desc, c.fecha desc, c.hora_inicio desc, c.id
   limit 30
$$;
