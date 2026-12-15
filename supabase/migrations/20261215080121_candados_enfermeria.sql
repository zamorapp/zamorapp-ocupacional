-- Los candados acotan los permisos de Enfermería. Se sigue comprobando el
-- ámbito de cada empresa, el segundo factor, la autoría y el estado de las filas.
-- No se concede ningún rol ni se modifica la cuenta del titular.

-- Las lecturas de tablas, los informes y la réplica ya pasan por orgs_con
-- o pares_limitados. Los procedimientos con permisos del dueño consultan
-- es_clinico o ve_consulta. Ningún acceso_clinico residual abre el candado.
create or replace function public.es_clinico(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.miembros m
    where m.usuario_id = auth.uid() and m.org_id = p_org and m.activo
      and (m.rol in ('gerente_medico','medico','enfermeria')
        or (m.acceso_clinico and m.rol not in ('gerente_empresa','trabajador','supervisor','delegado_prevencion','auditor')))
      and (m.rol <> 'enfermeria' or candados_privados.permitida(m,'historia'))
  )
$$;

create or replace function public.orgs_con(p_roles public.rol_usuario[] default null, p_clinico boolean default false,
                                           p_sin_limite boolean default false, p_excluir public.rol_usuario default null)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.org_id), '{}') from public.miembros m
  where m.usuario_id = auth.uid() and m.activo
    and (p_roles is null or m.rol = any (p_roles))
    and (not p_clinico or m.rol in ('gerente_medico','medico','enfermeria')
         or (m.acceso_clinico and m.rol not in ('gerente_empresa','trabajador','supervisor','delegado_prevencion','auditor')))
    and (not p_clinico or m.rol <> 'enfermeria' or candados_privados.permitida(m,'historia'))
    and (not p_sin_limite or m.empresas_permitidas is null)
    and (p_excluir is null or m.rol <> p_excluir)
$$;

create or replace function public.pares_limitados(p_roles public.rol_usuario[] default null, p_clinico boolean default false)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.org_id::text || e::text), '{}') from public.miembros m, unnest(m.empresas_permitidas) e
  where m.usuario_id = auth.uid() and m.activo and m.empresas_permitidas is not null
    and (p_roles is null or m.rol = any (p_roles))
    and (not p_clinico or m.rol in ('gerente_medico','medico','enfermeria')
         or (m.acceso_clinico and m.rol not in ('gerente_empresa','trabajador','supervisor','delegado_prevencion','auditor')))
    and (not p_clinico or m.rol <> 'enfermeria' or candados_privados.permitida(m,'historia'))
$$;

create or replace function public.ve_consulta(p_org uuid, p_consulta uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.miembros m
    where m.usuario_id = auth.uid() and m.org_id = p_org and m.activo
      and (m.rol <> 'enfermeria' or candados_privados.permitida(m,'historia'))
      and (m.empresas_permitidas is null or exists (
        select from clinico.consultas c where c.id = p_consulta and c.empresa_id = any (m.empresas_permitidas)))
      and (m.rol <> 'trabajador' or exists (
        select from clinico.consultas c where c.id = p_consulta and public.es_mi_ficha(c.trabajador_id)))
  )
$$;

-- Estas cuatro vistas de columnas limitadas usan los permisos de su dueño.
-- Se añade un filtro externo sin sustituir sus reglas de empresa y período.
do $vistas$
declare
  vista regclass;
  consulta text;
begin
  foreach vista in array array['public.aptitud_trabajadores'::regclass, 'public.ultima_aptitud'::regclass,
                               'public.ultima_consulta'::regclass, 'public.trabajadores_salud'::regclass] loop
    consulta := rtrim(pg_get_viewdef(vista), E'; \r\n');
    execute format($vista$
      create or replace view %s with (security_barrier=true) as
      select origen.* from (%s) origen
      where origen.org_id = any ((select public.orgs_actividad('historia'))::uuid[])
    $vista$, vista, consulta);
  end loop;
end $vistas$;

-- Registrar una medición o atención nueva sin consultar el expediente es
-- posible. Para vincular una evolución a una consulta o releer y corregir
-- una atención anterior se necesita además historia. No cambia la autoría.
alter policy atenciones_enfermeria_clinico on clinico.atenciones_enfermeria
  with check (public.puede_ver_empresa(org_id, empresa_id)
    and (public.es_clinico(org_id)
      or (consulta_id is null and org_id = any ((select public.orgs_con('{enfermeria}'))::uuid[]))));

-- Crear, editar y borrar son operaciones distintas de leer. Aplicar USING
-- a la fila anterior y WITH CHECK a la nueva impide trasladar una operación
-- de una organización a otra con un candado diferente.
do $escritura$
declare
  r record;
  filtro text;
begin
  for r in select * from (values
    ('public.trabajadores'::regclass,'registro'),
    ('public.citas'::regclass,'citas'),
    ('clinico.atenciones_enfermeria'::regclass,'signos'),
    ('clinico.indicaciones'::regclass,'signos')
  ) as reglas(tabla,actividad) loop
    filtro := format('org_id = any ((select public.orgs_actividad(%L))::uuid[])', r.actividad);
    execute format('create policy candado_alta on %s as restrictive for insert to authenticated with check (%s)',r.tabla,filtro);
    execute format('create policy candado_cambio on %s as restrictive for update to authenticated using (%s) with check (%s)',r.tabla,filtro,filtro);
    execute format('create policy candado_baja on %s as restrictive for delete to authenticated using (%s)',r.tabla,filtro);
  end loop;
end $escritura$;

-- Vías auxiliares que no utilizan el permiso clínico general.
create policy candado_documentos on public.enlaces_trabajador as restrictive for all to authenticated
  using (org_id = any ((select public.orgs_actividad('descargas'))::uuid[]))
  with check (org_id = any ((select public.orgs_actividad('descargas'))::uuid[]));

create policy candado_historia on public.eventos as restrictive for all to authenticated
  using (org_id = any ((select public.orgs_actividad('historia'))::uuid[]))
  with check (org_id = any ((select public.orgs_actividad('historia'))::uuid[]));

create policy candado_historia on public.recordatorios_alertas as restrictive for select to authenticated
  using (org_id = any ((select public.orgs_actividad('historia'))::uuid[]));
create policy candado_historia on public.recordatorios_resultados as restrictive for select to authenticated
  using (org_id = any ((select public.orgs_actividad('historia'))::uuid[]));

-- Un título o un fragmento de la campana puede contener un diagnóstico.
-- Los avisos de teléfono se filtran también para el destinatario en sus RPC.
create policy candado_historia on public.notificaciones as restrictive for select to authenticated
  using (org_id = any ((select public.orgs_actividad('historia'))::uuid[]));

-- Storage tiene vías independientes para colaboradores y empresas. Se
-- conserva su acceso anterior. Sólo se añade una condición a Enfermería
-- para los contenedores cuya primera carpeta identifica la organización.
create policy candado_archivos_enfermeria on storage.objects as restrictive for select to authenticated
  using (case
    when bucket_id not in ('adjuntos','solicitudes','ergonomia','mapas-riesgo','vigilancia-proyectos') then true
    when split_part(name,'/',1) ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
      not split_part(name,'/',1)::uuid = any ((select public.orgs_con('{enfermeria}'))::uuid[])
      or (split_part(name,'/',1)::uuid = any ((select public.orgs_actividad('descargas'))::uuid[])
        and (bucket_id not in ('adjuntos','solicitudes')
          or split_part(name,'/',1)::uuid = any ((select public.orgs_actividad('historia'))::uuid[])))
    else false end);

-- Una ficha se puede registrar sin abrir el historial. En una corrección
-- se conservan sus dos campos de salud cuando el cliente no puede leerlos,
-- incluso si un cliente antiguo los enviara vacíos.
create or replace function public.salud_solo_servicio()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or (public.es_servicio(new.org_id)
     and (tg_op = 'INSERT' or new.org_id = any (public.orgs_actividad('historia')))) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.grupo_sanguineo := null;
    new.discapacidad := false;
  else
    new.grupo_sanguineo := old.grupo_sanguineo;
    new.discapacidad := old.discapacidad;
  end if;
  return new;
end $$;

-- Los permisos de lectura y descarga nunca permiten alterar los estudios.
-- La ficha ya exige este límite en clinico.adjuntos. Se aplica también
-- al objeto físico y a la papelera de documentos, que usa permisos del dueño.
-- Se mantienen la entrega de resultados por el paciente y la restauración
-- a cargo del médico responsable de la ficha.
create or replace function public.puede_papelera_adjunto(p_org uuid, p_trabajador uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_clinico(p_org) and public.mi_rol(p_org) <> 'enfermeria'
     and public.ve_trabajador(p_org, p_trabajador)
$$;

do $archivos$
declare
  condicion text := $regla$
    case when bucket_id = 'adjuntos' then
      not ((storage.foldername(name))[1])::uuid = any ((select public.orgs_con('{enfermeria}'))::uuid[])
    else true end
  $regla$;
begin
  execute format('create policy enfermeria_no_sube on storage.objects as restrictive for insert to authenticated with check (%s)', condicion);
  execute format('create policy enfermeria_no_edita on storage.objects as restrictive for update to authenticated using (%s) with check (%s)', condicion, condicion);
  execute format('create policy enfermeria_no_borra on storage.objects as restrictive for delete to authenticated using (%s)', condicion);
end $archivos$;

-- Las siguientes operaciones se ejecutan con permisos del dueño y no
-- dependen de la RLS del solicitante. Se conservan íntegros sus controles
-- existentes (incluidos los de la empresa, la firma y el portal) y se
-- interrumpe la migración si falta una comprobación que se esperaba ampliar.
do $operaciones$
declare
  regla record;
  cuerpo text;
  -- Algunos formularios de registro ya recibidos incluyen antecedentes,
  -- hábitos o documentos en JSON. Una ficha de identificación simple no
  -- requiere historia. Se utiliza el mismo filtro para la tabla y las RPC.
  solicitud text := $filtro$
    org_id = any ((select public.orgs_actividad('registro'))::uuid[])
    and (org_id = any ((select public.orgs_actividad('historia'))::uuid[])
      or (documentos = '{}'::jsonb and not (datos ?| array[
        'motivo','motivo_id','antecedentes','habitos','grupo_sanguineo','discapacidad'])))
    and (documentos = '{}'::jsonb or org_id = any ((select public.orgs_actividad('descargas'))::uuid[]))
  $filtro$;
begin
  execute format($p$
    create policy candado_registro on public.solicitudes_paciente as restrictive for all to authenticated
      using (%s) with check (%s)
  $p$, solicitud, solicitud);
  for regla in select * from (values
    ('public.adjuntos_vencidos(integer)', 'and public.es_clinico(p.org_id)',
      'and public.es_clinico(p.org_id) and not p.org_id = any ((select public.orgs_con(''{enfermeria}''))::uuid[])'),
    ('public.purgar_adjuntos(uuid[])', 'and public.es_clinico(p.org_id)',
      'and public.es_clinico(p.org_id) and not p.org_id = any ((select public.orgs_con(''{enfermeria}''))::uuid[])'),
    ('public.tiene_consultas_en(uuid,uuid)', 'where t.id = p_trabajador',
      'where t.id = p_trabajador and t.org_id = any (public.orgs_actividad(''historia''))'),
    ('public.empresa_particulares()', 'if v_org is null then',
      'if v_org is null or not v_org = any (public.orgs_actividad(''registro'')) then'),
    ('public.alargar_solicitud_paciente(uuid,integer)', 'and org_id = any (public.orgs_con(',
      'and (' || solicitud || ') and org_id = any (public.orgs_con('),
    ('public.eliminar_solicitud_paciente(uuid)', 'and org_id = any (public.orgs_con(',
      'and (' || solicitud || ') and org_id = any (public.orgs_con('),
    ('public.purgar_solicitudes_paciente()', 'where org_id = any (v_orgs)',
      'where org_id = any (v_orgs) and (' || solicitud || ')'),
    ('public.crear_orden_evaluacion(uuid[],boolean)', 'and c.solicitada_por = auth.uid()',
      'and c.solicitada_por = auth.uid() and c.org_id = any (public.orgs_actividad(''citas''))
       and c.org_id = any (public.orgs_actividad(''descargas''))'),
    ('public.preparar_orden_individual(uuid,boolean)', 'if auth.uid() is null or c.id is null',
      'if auth.uid() is null or c.id is null
       or not c.org_id = any (public.orgs_actividad(''citas''))
       or not c.org_id = any (public.orgs_actividad(''descargas''))
       or (p_registro and not c.org_id = any (public.orgs_actividad(''registro'')))'),
    ('public.preparar_orden_individual(uuid,boolean)', 'public.permiso_portal(c.org_id,''citas'')',
      'public.permiso_portal(c.org_id,''citas'') and public.permiso_portal(c.org_id,''descargas'')'),
    ('clinico.firmante_de_documento(text,uuid)', 'if v_firmante is null then',
      'if v_firmante is null or (public.mi_rol(v_org) = ''enfermeria'' and
        (not public.puede_actividad(v_org,''descargas'') or not public.puede_actividad(v_org,''historia''))) then'),
    ('public.constancias_por_preparar(uuid[],integer)', 'and public.es_clinico(c.org_id)',
      'and c.org_id = any (public.orgs_actividad(''descargas'')) and public.es_clinico(c.org_id)'),
    ('public.guardar_constancia_lista(uuid,text)', 'or not public.es_clinico(v_c.org_id)',
      'or not v_c.org_id = any (public.orgs_actividad(''descargas'')) or not public.es_clinico(v_c.org_id)'),
    ('public.suscripciones_para_aviso(uuid,text,text)', 'and public.aviso_admitido_enfermeria(p_ruta)',
      'and candados_privados.permitida(m,''historia'') and public.aviso_admitido_enfermeria(p_ruta)'),
    ('public.avisos_campana_para_celular(text)', 'join public.miembros m on m.org_id = s.org_id',
      'join public.miembros m on m.org_id = s.org_id
       and (m.rol <> ''enfermeria'' or candados_privados.permitida(m,''historia''))')
  ) as reglas(firma,anterior,nuevo) loop
    cuerpo := pg_get_functiondef(regla.firma::regprocedure);
    if strpos(cuerpo,regla.anterior) = 0 then
      raise exception 'Revisar la regla de Enfermería de %',regla.firma;
    end if;
    execute replace(cuerpo,regla.anterior,regla.nuevo);
  end loop;
end $operaciones$;
