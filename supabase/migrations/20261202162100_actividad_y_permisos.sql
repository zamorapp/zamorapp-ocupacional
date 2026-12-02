-- Los filtros se aplican antes del límite y conservan el ámbito autorizado de gerencia.
create function public.filtros_actividad_colaboradores(p_empresa uuid)
returns table(medico_id uuid,medico text,unidad text,ambito text)
language sql stable security definer set search_path = '' as $$
  select distinct a.usuario_id,coalesce(nullif(m.nombre_completo,''),u.email),
    coalesce(a.proyecto_id::text,a.sede_id::text,'principal'),coalesce(p.contrato,s.nombre,'Nómina principal')
  from colaboracion.accesos a
  join auth.users u on u.id=a.usuario_id
  left join public.perfiles m on m.id=a.usuario_id
  left join public.proyectos_empresa p on p.id=a.proyecto_id
  left join public.sedes s on s.id=a.sede_id
  where a.empresa_id=p_empresa and a.rol='medico' and colaboracion.permite_gestionar(a)
  order by 2,4
$$;

create function public.actividad_colaboradores_detallada(p_empresa uuid,p_de date,p_hasta date,
  p_medico uuid default null,p_unidad text default null,p_estado text default null)
returns table(id uuid,trabajador text,medico text,ambito text,fecha date,hora timestamptz,estado text,motivo text)
language sql stable security definer set search_path = '' as $$
  select c.id,concat_ws(' ',t.nombres,t.apellidos),coalesce(nullif(m.nombre_completo,''),u.email),
    coalesce(p.contrato,s.nombre,'Nómina principal'),c.fecha,c.hora_inicio,c.estado,l.nombre
  from colaboracion.consultas cc join colaboracion.accesos a on cc.acceso_id=a.id
  join clinico.consultas c on c.id=cc.consulta_id and (c.org_id,c.empresa_id,c.medico_id)=(a.org_id,a.empresa_id,a.usuario_id)
  join public.trabajadores t on t.id=c.trabajador_id and t.org_id=c.org_id
  left join public.perfiles m on m.id=a.usuario_id left join auth.users u on u.id=a.usuario_id
  left join public.proyectos_empresa p on p.id=a.proyecto_id
  left join public.sedes s on s.id=a.sede_id
  left join public.lista_items l on l.id=c.motivo_id
  where a.empresa_id=p_empresa and c.fecha between p_de and p_hasta and colaboracion.permite_gestionar(a)
    and (p_medico is null or a.usuario_id=p_medico)
    and (p_unidad is null or coalesce(a.proyecto_id::text,a.sede_id::text,'principal')=p_unidad)
    and (p_estado is null or c.estado=p_estado)
  order by c.fecha desc,c.hora_inicio desc,c.id limit 200
$$;

revoke all on function public.filtros_actividad_colaboradores(uuid),
  public.actividad_colaboradores_detallada(uuid,date,date,uuid,text,text) from public,anon;
grant execute on function public.filtros_actividad_colaboradores(uuid),
  public.actividad_colaboradores_detallada(uuid,date,date,uuid,text,text) to authenticated;

-- PostgreSQL invoca las funciones de trigger desde el vínculo instalado. Bloquea el acceso directo.
do $$
declare funcion regprocedure;
begin
  for funcion in select p.oid::regprocedure from pg_proc p
    join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prosecdef
      and p.prorettype='pg_catalog.trigger'::regtype
      and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))
  loop
    execute format('revoke execute on function %s from public, anon, authenticated',funcion);
  end loop;
end
$$;
