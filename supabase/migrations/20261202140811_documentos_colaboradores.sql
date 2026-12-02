-- Opciones clínicas por asignación y documentos propios de una consulta firmada.
alter table colaboracion.accesos
  add column modulos text[] not null default '{documentos,aptitud,recipe,referencia}',
  add constraint modulos_clinicos_validos check (
    modulos <@ '{documentos,aptitud,recipe,referencia}'::text[] and array_position(modulos, null) is null
  );

create function colaboracion.acceso_clinico(p_consulta uuid)
returns setof colaboracion.accesos language sql stable set search_path = '' as $$
  select a.* from colaboracion.alcances() a
  join colaboracion.consultas cc on cc.acceso_id = a.id
  join clinico.consultas c on c.id = cc.consulta_id and c.medico_id = a.usuario_id
  join public.trabajadores t on t.id = c.trabajador_id
  where c.id = p_consulta and a.rol = 'medico'
    and (c.org_id,c.empresa_id) = (a.org_id,a.empresa_id)
    and colaboracion.trabajador_en_alcance(a,t);
$$;

create function public.modulos_colaboracion()
returns table(id uuid, modulos text[]) language sql stable security definer set search_path = '' as $$
  select a.id,a.modulos from colaboracion.accesos a
  where a.rol = 'medico' and (
    exists (select from colaboracion.alcances() propio where propio.id = a.id)
    or (public.mi_rol(a.org_id) in ('administrador','gerente_medico') and public.puede_ver_empresa(a.org_id,a.empresa_id))
  );
$$;

create function public.cambiar_modulos_colaborador(p_acceso uuid, p_modulos text[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  update colaboracion.accesos a set modulos = coalesce(p_modulos,'{}'), actualizado_en=now()
  where a.id = p_acceso and a.rol = 'medico' and public.mi_rol(a.org_id) in ('administrador','gerente_medico')
    and public.puede_ver_empresa(a.org_id,a.empresa_id);
  if not found then raise exception 'Asignación fuera de tu alcance.' using errcode='42501'; end if;
end $$;

create function public.motivos_colaborador(p_acceso uuid)
returns table(id uuid,nombre text,grupo text) language sql stable security definer set search_path = '' as $$
  select l.id,l.nombre,l.grupo from colaboracion.alcances() a join public.lista_items l on (l.org_id = a.org_id or l.org_id is null)
  where a.id = p_acceso and a.rol = 'medico' and l.lista = 'motivo_consulta' and l.activo and l.grupo in ('preventivo','no_preventivo')
  order by l.orden,l.nombre limit 100;
$$;

create function public.guardar_practica_colaborador(p_acceso uuid,p_trabajador uuid,p_consulta uuid,
  p_tipo uuid,p_motivo text,p_evaluacion text,p_conclusiones text,p_indicaciones text,p_cerrar boolean,
  p_aptitud text,p_limitaciones text,p_tratamiento jsonb,p_especialidad text,p_referencia text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a colaboracion.accesos;
  motivo public.lista_items;
  consulta uuid;
  medicamento jsonb;
begin
  select * into a from colaboracion.alcances() where id=p_acceso and rol='medico';
  if not found then raise exception 'Acceso clínico no asignado.' using errcode='42501'; end if;
  select * into motivo from public.lista_items l where l.id=p_tipo and l.lista='motivo_consulta' and l.activo
    and (l.org_id=a.org_id or l.org_id is null) and l.grupo in ('preventivo','no_preventivo');
  if not found then raise exception 'Selecciona el tipo de atención.' using errcode='22023'; end if;
  if p_aptitud is not null and not ('aptitud'=any(a.modulos) and motivo.grupo='preventivo') then
    raise exception 'Aptitud no habilitada para esta consulta.' using errcode='42501';
  end if;
  if p_tratamiento is not null then
    if not ('recipe'=any(a.modulos)) then raise exception 'Tratamiento no habilitado.' using errcode='42501'; end if;
    if jsonb_typeof(p_tratamiento)<>'array' or jsonb_array_length(p_tratamiento)>20 or length(p_tratamiento::text)>16000 then
      raise exception 'Tratamiento inválido.' using errcode='22023';
    end if;
    for medicamento in select value from jsonb_array_elements(p_tratamiento) loop
      if jsonb_typeof(medicamento)<>'object' or nullif(btrim(medicamento->>'medicina'),'') is null then
        raise exception 'Cada receta necesita un medicamento.' using errcode='22023';
      end if;
    end loop;
  end if;
  if (p_especialidad is not null or p_referencia is not null) and not ('referencia'=any(a.modulos)) then
    raise exception 'Referencias no habilitadas.' using errcode='42501';
  end if;
  if greatest(length(p_limitaciones),length(p_especialidad),length(p_referencia))>6000 then
    raise exception 'Reduce el texto de los documentos.' using errcode='22023';
  end if;
  consulta := public.guardar_consulta_colaborador(p_acceso,p_trabajador,p_consulta,p_motivo,p_evaluacion,p_conclusiones,p_indicaciones,p_cerrar);
  update clinico.consultas c set motivo_id=motivo.id,
    tratamiento=coalesce(p_tratamiento,c.tratamiento),
    interconsultas=case when 'referencia'=any(a.modulos)
      then case when nullif(btrim(p_especialidad),'') is null then '[]'::jsonb
        else jsonb_build_array(jsonb_build_object('especialidad',p_especialidad,'motivo',coalesce(p_referencia,''))) end
      else c.interconsultas end
  where c.id=consulta;
  if motivo.grupo='no_preventivo' or 'aptitud'=any(a.modulos) then
    if p_aptitud is null then delete from clinico.aptitudes where consulta_id=consulta;
    else
      insert into clinico.aptitudes(org_id,consulta_id,trabajador_id,clasificacion,limitaciones)
      values(a.org_id,consulta,p_trabajador,p_aptitud,coalesce(to_jsonb(regexp_split_to_array(nullif(btrim(p_limitaciones),''), E'\\n+')),'[]'::jsonb))
      on conflict(consulta_id) do update set clasificacion=excluded.clasificacion,limitaciones=excluded.limitaciones;
    end if;
  end if;
  return consulta;
end $$;

create or replace function public.validar_firma()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_rol public.rol_usuario := public.mi_rol(new.org_id);
begin
  if new.estado = 'firmada' and old.estado is distinct from 'firmada' then
    if auth.uid() is not null and not (
      (public.es_clinico(new.org_id) and v_rol is distinct from 'enfermeria'
        and (new.medico_id is null or new.medico_id=auth.uid() or v_rol in ('gerente_medico','administrador')))
      or (old.estado='cerrada' and old.medico_id=auth.uid() and new.medico_id=auth.uid()
        and exists (select from colaboracion.acceso_clinico(old.id) a where 'documentos'=any(a.modulos)))
    ) then raise exception 'Solo el médico que atendió (o el gerente médico) puede firmar esta consulta.'; end if;
    new.firmada_en := coalesce(new.firmada_en,now());
  end if;
  return new;
end $$;

create function public.firmar_consulta_colaborador(p_consulta uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select from colaboracion.acceso_clinico(p_consulta) a where 'documentos'=any(a.modulos)) then
    raise exception 'Consulta o emisión fuera de tu asignación.' using errcode='42501';
  end if;
  if not exists (select from public.perfiles p where p.id=auth.uid() and nullif(btrim(p.nombre_completo),'') is not null
    and nullif(btrim(p.cedula),'') is not null and nullif(btrim(p.mpps),'') is not null
    and p.mostrar_firma and p.firma_url is not null) then
    raise exception 'Completa tu perfil profesional, MPPS y firma antes de emitir.' using errcode='22023';
  end if;
  update clinico.consultas c set estado='firmada' where c.id=p_consulta and c.medico_id=auth.uid() and c.estado='cerrada';
  if not found and not exists (select from clinico.consultas c where c.id=p_consulta and c.medico_id=auth.uid() and c.estado='firmada') then
    raise exception 'Primero cierra la consulta.' using errcode='22023';
  end if;
end $$;

create function public.opciones_borrador_colaborador(p_consulta uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('motivo_id',c.motivo_id,
    'tratamiento',case when 'recipe'=any(a.modulos) then c.tratamiento else '[]'::jsonb end,
    'referencia',case when 'referencia'=any(a.modulos) then c.interconsultas->0 end,
    'aptitud',case when 'aptitud'=any(a.modulos) then ap.clasificacion end,
    'limitaciones',case when 'aptitud'=any(a.modulos) then ap.limitaciones end)
  from colaboracion.acceso_clinico(p_consulta) a join clinico.consultas c on c.id=p_consulta
  left join clinico.aptitudes ap on ap.consulta_id=c.id where c.estado='borrador';
$$;

create function public.cargar_documento_colaborador(p_consulta uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a colaboracion.accesos;
  c clinico.consultas;
  gerente boolean;
  t public.trabajadores;
begin
  select q.* into c from clinico.consultas q join colaboracion.consultas cc on cc.consulta_id=q.id
    where q.id=p_consulta and q.estado='firmada';
  if not found or auth.uid() is null then return null; end if;
  gerente := coalesce(public.mi_rol(c.org_id) in ('administrador','gerente_medico')
    and public.es_clinico(c.org_id) and public.puede_ver_empresa(c.org_id,c.empresa_id),false);
  if not gerente then
    select * into a from colaboracion.acceso_clinico(c.id) where 'documentos'=any(modulos);
    if not found then return null; end if;
  end if;
  select * into t from public.trabajadores where id=c.trabajador_id and org_id=c.org_id;
  if not found then return null; end if;
  insert into public.accesos(org_id,trabajador_id,consulta_id,usuario_id) values(c.org_id,t.id,c.id,auth.uid());
  return jsonb_build_object(
    'consulta',jsonb_build_object('id',c.id,'estado',c.estado,'fecha',c.fecha,'revision',c.revision,
      'hora_inicio',c.hora_inicio,'hora_cierre',c.hora_cierre,'empresa_id',c.empresa_id,'medico_id',c.medico_id,'tipo',c.tipo,
      'motivo_id',c.motivo_id,'motivo_texto',c.motivo_texto,'enfermedad_actual',c.enfermedad_actual,
      'conclusiones',c.conclusiones,'indicaciones',c.indicaciones,
      'tratamiento',case when gerente or 'recipe'=any(a.modulos) then c.tratamiento else '[]'::jsonb end,
      'interconsultas',case when gerente or 'referencia'=any(a.modulos) then c.interconsultas else '[]'::jsonb end),
    'trabajador',jsonb_build_object('id',t.id,'nombres',t.nombres,'apellidos',t.apellidos,'cedula',t.cedula,'sexo',t.sexo,'fecha_nacimiento',t.fecha_nacimiento),
    'empresa',(select jsonb_build_object('razon_social',e.razon_social,'rif',e.rif,'logo',e.logo,'proyecto',p.contrato)
      from public.empresas e left join colaboracion.consultas cc on cc.consulta_id=c.id
      left join colaboracion.accesos ac on ac.id=cc.acceso_id left join public.proyectos_empresa p on p.id=ac.proyecto_id
      where e.id=c.empresa_id and e.org_id=c.org_id),
    'org',(select jsonb_build_object('nombre',o.nombre,'rif',o.rif,'direccion',o.direccion,'telefono',o.telefono,'correo',o.correo,'logo',o.logo,'ajustes','{}'::jsonb)
      from public.organizaciones o where o.id=c.org_id),
    'medico',(select jsonb_build_object('nombre_completo',p.nombre_completo,'cedula',p.cedula,'mpps',p.mpps,
      'colegio_medicos',p.colegio_medicos,'registro_inpsasel',p.registro_inpsasel,'especialidad',p.especialidad,'correo',p.correo,
      'firma_url',p.firma_url,'sello_url',p.sello_url,'mostrar_firma',p.mostrar_firma,'mostrar_sello',p.mostrar_sello)
      from public.perfiles p where p.id=c.medico_id),
    'motivo',(select jsonb_build_object('nombre',l.nombre,'grupo',l.grupo,'codigo',l.codigo) from public.lista_items l where l.id=c.motivo_id),
    'aptitud',(select jsonb_build_object('clasificacion',ap.clasificacion,'observacion',ap.observacion,'limitaciones',ap.limitaciones,'vigente_hasta',ap.vigente_hasta)
      from clinico.aptitudes ap where ap.consulta_id=c.id and (gerente or 'aptitud'=any(a.modulos))));
end $$;

create function public.actividad_medicos_colaboradores(p_empresa uuid,p_de date,p_hasta date,p_acceso uuid default null)
returns table(id uuid,acceso_id uuid,trabajador text,medico text,ambito text,fecha date,estado text)
language sql stable security definer set search_path = '' as $$
  select c.id,a.id,concat_ws(' ',t.nombres,t.apellidos),coalesce(nullif(m.nombre_completo,''),u.email),
    coalesce(p.contrato,s.nombre,'Nómina principal'),c.fecha,c.estado
  from colaboracion.consultas cc join colaboracion.accesos a on cc.acceso_id=a.id
  join clinico.consultas c on c.id=cc.consulta_id and (c.org_id,c.empresa_id,c.medico_id)=(a.org_id,a.empresa_id,a.usuario_id)
  join public.trabajadores t on t.id=c.trabajador_id and t.org_id=c.org_id
  left join public.perfiles m on m.id=a.usuario_id left join auth.users u on u.id=a.usuario_id
  left join public.proyectos_empresa p on p.id=a.proyecto_id left join public.sedes s on s.id=a.sede_id
  where a.empresa_id=p_empresa and c.fecha between p_de and p_hasta and (p_acceso is null or a.id=p_acceso)
    and public.mi_rol(a.org_id) in ('administrador','gerente_medico') and public.es_clinico(a.org_id)
    and public.puede_ver_empresa(a.org_id,a.empresa_id)
  order by c.fecha desc,c.hora_inicio desc,c.id limit 200;
$$;

revoke all on function public.modulos_colaboracion(), public.cambiar_modulos_colaborador(uuid,text[]),
  public.motivos_colaborador(uuid), public.guardar_practica_colaborador(uuid,uuid,uuid,uuid,text,text,text,text,boolean,text,text,jsonb,text,text),
  public.firmar_consulta_colaborador(uuid),public.opciones_borrador_colaborador(uuid),public.cargar_documento_colaborador(uuid),public.actividad_medicos_colaboradores(uuid,date,date,uuid)
  from public,anon;
grant execute on function public.modulos_colaboracion(), public.cambiar_modulos_colaborador(uuid,text[]),
  public.motivos_colaborador(uuid), public.guardar_practica_colaborador(uuid,uuid,uuid,uuid,text,text,text,text,boolean,text,text,jsonb,text,text),
  public.firmar_consulta_colaborador(uuid),public.opciones_borrador_colaborador(uuid),public.cargar_documento_colaborador(uuid),public.actividad_medicos_colaboradores(uuid,date,date,uuid)
  to authenticated;
