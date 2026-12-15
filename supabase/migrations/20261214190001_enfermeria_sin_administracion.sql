-- La titularidad se ancla una vez al identificador de la cuenta, nunca a
-- nombre, correo, rol declarado por el navegador ni campos editables de perfil.
alter table public.organizaciones add column titular_administrativo_id uuid;
comment on column public.organizaciones.titular_administrativo_id is
  'Cuenta administradora verificada. El valor nulo no concede administración.';

-- Una réplica puede ver solo una parte de la organización. En Escritorio se
-- espera el identificador fijado por la nube. Una organización nueva, sin
-- titular o con más de un administrador requiere una asignación verificada.
do $inicio$
begin
  if to_regclass('local.migraciones') is null and not public.es_base_local() then
    update public.organizaciones o set titular_administrativo_id = m.usuario
    from (
      select org_id, (array_agg(usuario_id))[1] as usuario from public.miembros
      where activo and rol = 'administrador' group by org_id having count(*) = 1
    ) m where m.org_id = o.id;
  end if;
end $inicio$;

create function public.proteger_titular_administrativo()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Incluso los clientes con permiso de editar la organización conservan
  -- intacta la identidad del titular. La réplica aplica los valores de la nube.
  if (tg_op = 'INSERT' and new.titular_administrativo_id is not null
      or tg_op = 'UPDATE' and new.titular_administrativo_id is distinct from old.titular_administrativo_id)
     and (auth.uid() is not null or current_user in ('authenticated','anon')
       or current_setting('role',true) in ('authenticated','anon')) then
    raise exception 'La titularidad no se cambia desde la aplicación.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.proteger_titular_administrativo() from public, anon, authenticated;
create trigger proteger_titular_administrativo before insert or update on public.organizaciones
  for each row execute function public.proteger_titular_administrativo();

-- SECURITY DEFINER para la comprobación mínima de pertenencia. La función se
-- usa en las políticas de ambas tablas y no puede volver a ejecutar esas RLS.
create function public.es_titular_administrativo(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.organizaciones o join public.miembros m
      on m.org_id = o.id and m.usuario_id = o.titular_administrativo_id
    where o.id = p_org and m.usuario_id = auth.uid() and m.activo
      and m.rol in ('administrador','gerente_medico')
  )
$$;
revoke all on function public.es_titular_administrativo(uuid) from public, anon;
grant execute on function public.es_titular_administrativo(uuid) to authenticated;

create or replace function public.es_admin(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_titular_administrativo(p_org)
$$;
create or replace function public.puede_facturar(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_titular_administrativo(p_org)
$$;
create or replace function public.puede_gestionar_especialistas(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_titular_administrativo(p_org)
$$;
create or replace function fiscal_privado.gestiona(org uuid, empresa uuid)
returns boolean language sql stable set search_path = '' as $$
  select public.es_titular_administrativo(org) and public.puede_ver_empresa(org, empresa)
$$;

-- El titular es el único que administra cuentas, nunca se transfiere por
-- invitación, alta o cambio de rol. Un administrador heredado puede darse
-- de baja. Los servidores de migración y la réplica no son clientes.
create function public.proteger_rol_administrativo()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated','anon') and current_setting('role',true) not in ('authenticated','anon')
     and auth.uid() is null then
    return case when tg_op='DELETE' then old else new end;
  end if;
  if tg_op='UPDATE' and (old.org_id is distinct from new.org_id or old.usuario_id is distinct from new.usuario_id) then
    raise exception 'La cuenta y su organización son fijas.' using errcode='42501';
  end if;
  if tg_op <> 'DELETE' and new.rol='administrador'
     and (tg_op='INSERT' or old.rol is distinct from new.rol or (not old.activo and new.activo)) then
    raise exception 'No se puede asignar este rol.' using errcode='42501';
  end if;
  if tg_op <> 'INSERT' and public.es_titular_administrativo(old.org_id)
     and old.usuario_id = auth.uid()
     and (tg_op='DELETE' or not new.activo or old.rol is distinct from new.rol) then
    raise exception 'No se puede desactivar ni cambiar el rol del titular.' using errcode='42501';
  end if;
  return case when tg_op='DELETE' then old else new end;
end $$;
revoke all on function public.proteger_rol_administrativo() from public, anon, authenticated;
create trigger proteger_rol_administrativo before insert or update or delete on public.miembros
  for each row execute function public.proteger_rol_administrativo();
-- La restricción existente de invitaciones excluye el rol administrador.
-- La edición de catálogos administrativos también exige la cuenta titular.
alter policy items_admin on public.lista_items
  using (public.es_titular_administrativo(org_id))
  with check (public.es_titular_administrativo(org_id));

-- El propio registro es necesario para iniciar sesión, sincronizar y conocer
-- el alcance del usuario. Los demás registros quedan reservados al titular.
create policy miembros_solo_propio_o_titular on public.miembros as restrictive for select to authenticated
  using (usuario_id = (select auth.uid()) or public.es_titular_administrativo(org_id));

-- La ficha de cuenta completa se reserva a su dueño y al titular de su
-- organización. Una coincidencia de empresa no basta para acceder al perfil.
create or replace function public.ve_miembro(p_org uuid, p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select from public.miembros m where m.org_id=p_org and m.usuario_id=p_usuario
                 and (m.usuario_id=auth.uid() or public.es_titular_administrativo(m.org_id)))
$$;
create or replace function public.ve_usuario(p_usuario uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_usuario=auth.uid() or exists (select from public.miembros m
    where m.usuario_id=p_usuario and public.es_titular_administrativo(m.org_id))
$$;
alter policy perfil_colegas on public.perfiles using (public.ve_usuario(id));

-- El servicio clínico necesita identificar al personal de sus atenciones
-- sin consultar la ficha completa. Se replica el ámbito de sus tres RLS.
create view public.firmantes_consultas with (security_barrier=true) as
select p.id, p.nombre_completo
from public.perfiles p
where exists (
  select from public.miembros m
  where m.usuario_id=p.id and (m.rol in ('medico','gerente_medico','enfermeria')
        or (m.rol='administrador' and m.acceso_clinico))
    and public.es_clinico(m.org_id)
    and (exists (select from clinico.consultas c where c.org_id=m.org_id and c.medico_id=p.id
                 and c.estado in ('cerrada','firmada') and public.puede_ver_empresa(c.org_id,c.empresa_id))
      or exists (select from clinico.atenciones_enfermeria a where a.org_id=m.org_id and a.registrado_por=p.id
                 and public.puede_ver_empresa(a.org_id,a.empresa_id))
      or exists (select from clinico.indicaciones i where i.org_id=m.org_id and p.id in (i.medico_id,i.cumplida_por)
                 and public.puede_ver_empresa(i.org_id,i.empresa_id)))
);
revoke all on public.firmantes_consultas from public, anon, authenticated;
grant select on public.firmantes_consultas to authenticated;

-- La imagen y los datos profesionales del documento comparten un único
-- control. Se conserva la validación de tipo, empresa, firma y estado de cada
-- documento, incluidas las versiones previas. El cliente nunca elige el usuario.
do $autor$
declare
  cuerpo text;
  final text := 'return query select p.firma_url, p.sello_url from public.perfiles p where p.id = v_firmante;';
begin
  select prosrc into cuerpo from pg_proc where oid='public.firma_de_documento(text,uuid)'::regprocedure;
  if strpos(cuerpo, final)=0 then raise exception 'Revisar la firma de documento'; end if;
  cuerpo := replace(replace(cuerpo,final,'return v_firmante;'),'return;','return null;');
  execute format($f$
    create function clinico.firmante_de_documento(p_tipo text,p_id uuid)
    returns uuid language plpgsql stable security definer set search_path = '' as %L
  $f$, cuerpo);
end $autor$;
revoke all on function clinico.firmante_de_documento(text,uuid) from public, anon, authenticated;

create or replace function public.firma_de_documento(p_tipo text,p_id uuid)
returns table (firma_url text,sello_url text)
language sql stable security definer set search_path = '' as $$
  select p.firma_url,p.sello_url from public.perfiles p
  where p.id=(select clinico.firmante_de_documento(p_tipo,p_id))
$$;
create function public.profesional_de_documento(p_tipo text,p_id uuid)
returns table (nombre_completo text,cedula text,mpps text,colegio_medicos text,
               registro_inpsasel text,especialidad text,mostrar_firma boolean,mostrar_sello boolean)
language sql stable security definer set search_path = '' as $$
  select p.nombre_completo,p.cedula,p.mpps,p.colegio_medicos,p.registro_inpsasel,
         p.especialidad,p.mostrar_firma,p.mostrar_sello
    from public.perfiles p where p.id=(select clinico.firmante_de_documento(p_tipo,p_id))
$$;
revoke all on function public.profesional_de_documento(text,uuid) from public, anon;
grant execute on function public.profesional_de_documento(text,uuid) to authenticated;

-- Se conservan filtros por empresa, segundo factor y condiciones de escritura.
do $limites$
declare
  tabla text;
begin
  foreach tabla in array array[
    'servicios','precios_empresa','tasas_bcv','cobros','cobro_items','cobro_pagos',
    'facturas_fiscales','nomina_actualizaciones','empresa_contactos','empresa_envio_auto',
    'envios','plantillas_correo','actividad_rrhh','papelera','bitacora','accesos'
  ] loop
    execute format($p$
      create policy solo_titular on public.%I as restrictive for all to authenticated
        using (public.es_titular_administrativo(org_id))
        with check (public.es_titular_administrativo(org_id))
    $p$, tabla);
  end loop;

  -- Se leen la disponibilidad para agendar y los catálogos que necesita
  -- el personal clínico. Su mantenimiento sí es administrativo.
  foreach tabla in array array['horario_atencion','bloqueos_agenda','empresas','prestadores_examenes',
                               'proyectos_empresa','asignaciones_empresa','especialistas'] loop
    execute format($p$
      create policy solo_titular_agrega on public.%I as restrictive for insert to authenticated
        with check (public.es_titular_administrativo(org_id))
    $p$, tabla);
    execute format($p$
      create policy solo_titular_edita on public.%I as restrictive for update to authenticated
        using (public.es_titular_administrativo(org_id))
        with check (public.es_titular_administrativo(org_id))
    $p$, tabla);
    execute format($p$
      create policy solo_titular_borra on public.%I as restrictive for delete to authenticated
        using (public.es_titular_administrativo(org_id))
    $p$, tabla);
  end loop;
end $limites$;

-- Un usuario del portal puede seguir cursando solicitudes de su empresa.
create policy solicitudes_titular_o_empresa on public.solicitudes as restrictive for all to authenticated
  using (org_id = any ((select public.orgs_con('{gerente_empresa}'))::uuid[])
         or public.es_titular_administrativo(org_id))
  with check (org_id = any ((select public.orgs_con('{gerente_empresa}'))::uuid[])
              or public.es_titular_administrativo(org_id));

-- Esta vista tiene columnas protegidas y usa los permisos de su dueño.
-- Se repite el ámbito aquí y en el acceso al archivo de Storage.
create or replace view public.solicitudes_respuesta with (security_barrier=true) as
select id, respuesta, documento_ruta,
       coalesce(documento_nombre, case when constancia_consulta_id is not null
                                      then 'Constancia de aptitud.pdf' end) as documento_nombre
from public.solicitudes
where public.puede_ver_empresa(org_id, empresa_id)
  and (public.es_titular_administrativo(org_id)
       or (not solo_salud and public.es_empresa(org_id) and public.permiso_portal(org_id,'descargas')));

create or replace function public.puede_enviar(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_titular_administrativo(p_org)
$$;

create or replace function public.maneja_depuracion(p_org uuid, p_empresa uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.es_titular_administrativo(p_org) and public.puede_ver_empresa(p_org, p_empresa)
$$;
revoke execute on function public.maneja_depuracion(uuid,uuid) from public, anon, authenticated;

-- Se mantienen las validaciones originales de cada RPC y sus permisos.
-- Se cancela la migración si una instalación no tiene la definición esperada.
do $alcance$
declare
  regla record;
  cuerpo text;
begin
  for regla in select * from (values
    ('public.depurar_nomina(uuid,date,boolean)', 'v_org'),
    ('public.candidatos_inactivar(uuid,date)', 'v_org'),
    ('public.inactivar_trabajadores(uuid[],date,text)', 'v_org'),
    ('public.deshacer_inactivar(jsonb,date)', 'v_org'),
    ('public.aplicar_nomina(uuid,uuid,text,jsonb,jsonb,uuid[],text)', 'v_org'),
    ('public.deshacer_nomina(uuid)', 'v_lote.org_id')
  ) as x(firma, org) loop
    cuerpo := pg_get_functiondef(regla.firma::regprocedure);
    if strpos(cuerpo, 'public.es_clinico(' || regla.org || ')') = 0 then
      raise exception 'Revisar el permiso de %', regla.firma;
    end if;
    execute replace(cuerpo, 'public.es_clinico(' || regla.org || ')',
      format('public.es_titular_administrativo(%s)', regla.org));
  end loop;

  for regla in select * from (values
    ('public.agregar_miembro(text,public.rol_usuario,uuid[])', 'raise exception ''Solo un administrador puede agregar usuarios'';',
      'raise exception ''Solo el titular puede agregar usuarios.'' using errcode=''42501'';'),
    ('public.agregar_miembro(text,public.rol_usuario,uuid[])', 'if p_rol = ''gerente_empresa''',
      'if p_rol = ''administrador'' then raise exception ''No se puede asignar este rol.'' using errcode=''42501''; end if; if p_rol = ''gerente_empresa'''),
    ('public.agregar_miembro(text,public.rol_usuario,uuid[])', 'rol = ''administrador'' and activo limit 1', 'public.es_titular_administrativo(org_id) and activo limit 1'),
    ('public.aceptar_invitacion(text)', 'if i.revocada_en is not null then',
      'if not exists (select from public.organizaciones org join public.miembros titular on titular.org_id=org.id and titular.usuario_id=org.titular_administrativo_id where org.id=i.org_id and titular.usuario_id=i.creada_por and titular.activo and titular.rol in (''administrador'',''gerente_medico'')) then raise exception ''Pide una nueva invitación al titular.'' using errcode=''42501''; end if; if i.revocada_en is not null then'),
    ('public.miembros_con_correo()', 'and public.ve_miembro(m.org_id, m.usuario_id)', 'and public.es_titular_administrativo(m.org_id)'),
    ('public.agentes_soy_admin(uuid)', 'and m.rol = ''administrador''', 'and public.es_titular_administrativo(m.org_id) and m.rol = ''administrador'''),
    ('public.anotar_clave_servidor(uuid,text)', 'if public.mi_rol(p_org) not in (''administrador'', ''gerente_medico'') then', 'if not public.es_titular_administrativo(p_org) then'),
    ('public.guardar_decision_enfermeria(uuid,text,boolean)', 'not p_org = any (public.orgs_con(''{administrador,gerente_medico}''))', 'not public.es_titular_administrativo(p_org)'),
    ('public.asignar_ambito_empresa(uuid,uuid,uuid,uuid,date)', 'public.mi_rol(e.org_id) is distinct from ''administrador''::public.rol_usuario', 'not public.es_titular_administrativo(e.org_id)'),
    ('public.importar_nomina_con_ambito(uuid,jsonb,uuid,uuid,date)', 'public.mi_rol(org) is distinct from ''administrador''::public.rol_usuario', 'not public.es_titular_administrativo(org)'),
    ('public.asignar_colaborador(text,uuid,uuid,text,uuid)', 'public.mi_rol(e.org_id) in (''administrador'', ''gerente_medico'')','public.es_titular_administrativo(e.org_id)'),
    ('public.designar_rrhh_principal(uuid,text)', 'public.mi_rol(e.org_id) in (''administrador'', ''gerente_medico'')','public.es_titular_administrativo(e.org_id)'),
    ('public.rrhh_principal_colaboracion(uuid)', 'public.mi_rol(r.org_id) in (''administrador'', ''gerente_medico'')','public.es_titular_administrativo(r.org_id)'),
    ('public.revocar_colaborador(uuid)', 'public.mi_rol(a.org_id) in (''administrador'', ''gerente_medico'')','public.es_titular_administrativo(a.org_id)'),
    ('public.colaboradores_asignados()', 'public.mi_rol(a.org_id) in (''administrador'', ''gerente_medico'')','public.es_titular_administrativo(a.org_id)'),
    ('public.modulos_colaboracion()', 'public.mi_rol(a.org_id) in (''administrador'',''gerente_medico'')','public.es_titular_administrativo(a.org_id)'),
    ('public.cambiar_modulos_colaborador(uuid,text[])', 'public.mi_rol(a.org_id) in (''administrador'',''gerente_medico'')','public.es_titular_administrativo(a.org_id)'),
    ('public.actividad_medicos_colaboradores(uuid,date,date,uuid)', 'public.mi_rol(a.org_id) in (''administrador'',''gerente_medico'')','public.es_titular_administrativo(a.org_id)'),
    ('public.quitar_cargos(uuid[])','public.mi_rol(v_org) is distinct from ''administrador''','not public.es_titular_administrativo(v_org)'),
    ('public.unir_cargos(text,uuid[])','public.mi_rol(v_org) is distinct from ''administrador''','not public.es_titular_administrativo(v_org)'),
    ('public.cargos_quitados()','public.mi_rol(b.org_id) = ''administrador''','public.es_titular_administrativo(b.org_id)'),
    ('public.restaurar_cargo_quitado(uuid)','public.mi_rol(v_p.org_id) is distinct from ''administrador''','not public.es_titular_administrativo(v_p.org_id)'),
    ('public.pausar_avisos_empresa(uuid,boolean)', 'coalesce(public.mi_rol(v_org)::text, '''') not in (''administrador'', ''gerente_medico'')', 'not public.es_titular_administrativo(v_org)'),
    ('public.estado_respaldo()', 'and rol in (''administrador'', ''gerente_medico'')', 'and public.es_titular_administrativo(org_id)'),
    ('public.agente(text,text,jsonb,boolean)', 'where m.org_id = k.org_id and m.usuario_id = k.creada_por and m.activo', 'where m.org_id = k.org_id and m.usuario_id = k.creada_por and m.activo and exists (select from public.organizaciones o where o.id=k.org_id and o.titular_administrativo_id=k.creada_por)'),
    ('public.puerta_vigilancia(text,text,jsonb,boolean)', 'where m.org_id = k.org_id and m.usuario_id = k.creada_por and m.activo', 'where m.org_id = k.org_id and m.usuario_id = k.creada_por and m.activo and exists (select from public.organizaciones o where o.id=k.org_id and o.titular_administrativo_id=k.creada_por)'),
    ('public.puerta_facturacion(text,text,jsonb,boolean)', 'where m.org_id = k.org_id and m.usuario_id = k.creada_por and m.activo', 'where m.org_id = k.org_id and m.usuario_id = k.creada_por and m.activo and exists (select from public.organizaciones o where o.id=k.org_id and o.titular_administrativo_id=k.creada_por)'),
    ('public.relacion_mensual(uuid,date,date)', ') cb on true',
      ') cb on public.es_titular_administrativo(c.org_id)'),
    ('public.preparar_orden_individual(uuid,boolean)', '''contactos'',case when servicio then',
      '''contactos'',case when servicio and public.es_titular_administrativo(c.org_id) then'),
    ('public.constancias_enviadas_auto(uuid)', 'and public.es_servicio(l.org_id)',
      'and public.es_titular_administrativo(l.org_id) and public.es_servicio(l.org_id)'),
    ('public.relacion_mensual(uuid,date,date)', '''enfermeria'', ''recepcion'', ''coordinador_sst''', '''recepcion'', ''coordinador_sst'''),
    ('public.ruta_solicitud_visible(text,boolean)', 'if not public.puede_ver_empresa(v_org, v_emp)',
      'if not (public.es_titular_administrativo(v_org) or public.es_empresa(v_org)) or not public.puede_ver_empresa(v_org, v_emp)'),
    ('public.constancia_de_solicitud(uuid)', 'if v_s.constancia_consulta_id is null',
      'if not (public.es_titular_administrativo(v_s.org_id) or public.es_empresa(v_s.org_id)) or v_s.constancia_consulta_id is null')
  ) as x(firma, anterior, nuevo) loop
    cuerpo := pg_get_functiondef(regla.firma::regprocedure);
    if strpos(cuerpo, regla.anterior) = 0 then raise exception 'Revisar el permiso de %', regla.firma; end if;
    execute replace(cuerpo, regla.anterior, regla.nuevo);
  end loop;
end $alcance$;

-- Alta y corrección individual permitidas. No se permiten cambios de empresa
-- o de período, bajas, reingresos ni la eliminación directa de una ficha.
create policy solo_titular_borra_ficha on public.trabajadores as restrictive for delete to authenticated
  using (public.es_titular_administrativo(org_id));

create function public.proteger_movimientos_nomina()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.estado in ('inactivo','egresado') and not public.es_titular_administrativo(new.org_id) then
      raise exception 'No tienes permiso para gestionar bajas.' using errcode = '42501';
    end if;
  elsif (new.org_id is distinct from old.org_id or new.empresa_id is distinct from old.empresa_id
      or new.periodo_desde is distinct from old.periodo_desde
      or new.fecha_inactivo is distinct from old.fecha_inactivo or new.fecha_egreso is distinct from old.fecha_egreso
      or new.motivo_inactivo is distinct from old.motivo_inactivo
      or (new.estado is distinct from old.estado
        and (new.estado in ('inactivo','egresado') or old.estado in ('inactivo','egresado'))))
    and not (public.es_titular_administrativo(old.org_id) and public.es_titular_administrativo(new.org_id)) then
    raise exception 'No tienes permiso para gestionar movimientos de nómina.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.proteger_movimientos_nomina() from public, anon, authenticated;
create trigger proteger_movimientos_nomina before insert or update on public.trabajadores
  for each row execute function public.proteger_movimientos_nomina();

-- En el portal se conservan la relación de atenciones y sus órdenes, sin
-- datos fiscales. Un permiso antiguo no vuelve a dar acceso al documento.
-- No se eliminan archivos ni destinatarios históricos.
create or replace function fiscal_privado.puede_descargar(p_id uuid, p_org uuid, p_empresa uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select fiscal_privado.gestiona(p_org, p_empresa)
$$;

create or replace function fiscal_privado.elegibles(p_cobro uuid)
returns table (usuario uuid, nombre text, compartida boolean)
language sql stable security definer set search_path = '' as $$
  select null::uuid, null::text, false where false
$$;

-- Un cliente anterior puede retirar permisos antiguos, nunca concederlos.
create or replace function fiscal_privado.compartir(p_cobro uuid,p_usuarios uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.facturas_fiscales f
    where f.cobro_id=p_cobro and fiscal_privado.gestiona(f.org_id,f.empresa_id) for update;
  if not found then raise exception 'Factura no disponible.'; end if;
  if p_usuarios is null or cardinality(p_usuarios) <> 0 then
    raise exception 'Las facturas están reservadas a la administración.' using errcode='42501';
  end if;
  delete from fiscal_privado.destinatarios where cobro_id=p_cobro;
end $$;

-- No se presentan en la campana ni se envían al celular avisos financieros
-- que pudieran estar pendientes antes de la modificación de permisos.
create function public.aviso_interno(p_ruta text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_ruta, '') ~* '^/(facturacion|portal/facturas|envios|actividad-rrhh|supervision|empresas|inspeccion|conflictos|solicitudes|configuracion/(empresa|equipo|usuarios|agentes|servicios|facturacion|especialistas|horarios))([/#?]|$)'
$$;
revoke execute on function public.aviso_interno(text) from public, anon;
grant execute on function public.aviso_interno(text) to authenticated;
create policy sin_avisos_internos on public.notificaciones as restrictive for select to authenticated
  using (public.es_titular_administrativo(org_id)
    or not public.aviso_interno(enlace));

-- Los permisos sobre columnas de lectura no afectan a las escrituras directas.
-- Una modificación clínica sin cambios de precio continúa disponible.
create function clinico.proteger_precio_consulta()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (tg_op='INSERT' and new.precio_externo_usd is not null
      or tg_op='UPDATE' and new.precio_externo_usd is distinct from old.precio_externo_usd)
     and (auth.uid() is not null or current_user in ('authenticated','anon')
          or current_setting('role',true) in ('authenticated','anon'))
     and not public.es_titular_administrativo(new.org_id) then
    raise exception 'Solo el titular registra el importe.' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function clinico.proteger_precio_consulta() from public, anon, authenticated;
create trigger proteger_precio_consulta before insert or update on clinico.consultas
  for each row execute function clinico.proteger_precio_consulta();

-- El precio de una evaluación externa comparte fila con su historia clínica.
-- Negar la fila ocultaría también el informe. Se protege la columna en la
-- tabla base y se proyecta su valor autorizado en la vista y en la réplica.
create function clinico.importe_autorizado(p_consulta uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select c.precio_externo_usd
    from clinico.consultas c
   where c.id = p_consulta
     and public.es_titular_administrativo(c.org_id)
     and public.es_clinico(c.org_id) and public.puede_ver_empresa(c.org_id, c.empresa_id)
     and not public.falta_segundo_paso()
$$;
revoke all on function clinico.importe_autorizado(uuid) from public, anon;
grant execute on function clinico.importe_autorizado(uuid) to authenticated;

-- Las migraciones que agregan nuevas columnas clínicas llaman a vistas_al_dia.
-- El espejo de consultas debe seguir incluyendo las nuevas columnas en orden
-- y mantener la excepción para el importe en todas las actualizaciones.
create function clinico.actualizar_vista_consultas()
returns void language plpgsql set search_path = '' as $$
declare
  campos text;
  proyeccion text;
begin
  select string_agg(format('%I',attname), ', ' order by attnum) filter (where attname <> 'precio_externo_usd'),
    string_agg(case when attname = 'precio_externo_usd' then
      '(case when profesional_externo is not null then clinico.importe_autorizado(id) end)::numeric(12,2) as precio_externo_usd'
      else format('%I',attname) end, ', ' order by attnum)
  into campos, proyeccion
  from pg_attribute where attrelid = 'clinico.consultas'::regclass and attnum > 0 and not attisdropped;
  revoke select on clinico.consultas from authenticated;
  revoke select (precio_externo_usd) on clinico.consultas from authenticated;
  execute format('grant select (%s) on clinico.consultas to authenticated', campos);
  execute format('create or replace view public.consultas with (security_invoker=true) as select %s from clinico.consultas', proyeccion);
end $$;
revoke all on function clinico.actualizar_vista_consultas() from public, anon, authenticated;
select clinico.actualizar_vista_consultas();

do $vistas$
declare
  regla record;
  cuerpo text;
  punto text := 'execute format(''create or replace view public.%I';
begin
  cuerpo := pg_get_functiondef('public.vistas_al_dia()'::regprocedure);
  if strpos(cuerpo, punto) = 0 then raise exception 'Verificar actualización de vistas'; end if;
  execute replace(cuerpo, punto, $actualizar$if v.nombre = 'consultas' then
        perform clinico.actualizar_vista_consultas();
        v_hechas := v_hechas || v.nombre::text;
        continue;
      end if;
      $actualizar$ || punto);

  -- Los clientes anteriores siguen leyendo el mismo campo. El método de
  -- registro escribe en la tabla clínica, pero lee a través de la vista.
  for regla in select * from (values
    ('public.duplicar_consulta(uuid)', 'select * into o from clinico.consultas', 'select * into o from public.consultas'),
    ('public.agente_preparar_constancia(uuid,jsonb,boolean,uuid,text)', 'select c.* from clinico.consultas c',
      'select c.* from public.consultas c'),
    ('public.registrar_evaluacion_externa(uuid,uuid,date,text,text,uuid,numeric)', 'into c from clinico.consultas q',
      'into c from public.consultas q'),
    ('sync.fila_visible(text,uuid)', 'if has_table_privilege(p_tabla,',
      'if p_tabla = ''clinico.consultas'' then p_tabla := ''public.consultas''; end if; if has_table_privilege(p_tabla,'),
    ('sync.filas_visibles(text,uuid[])', 'if has_table_privilege(p_tabla,',
      'if p_tabla = ''clinico.consultas'' then p_tabla := ''public.consultas''; end if; if has_table_privilege(p_tabla,'),
    ('public.instantanea(uuid,text,text,uuid,integer)', 'select string_agg(format(''t.%I'', column_name)',
      'if p_tabla = ''clinico.consultas'' then p_tabla := ''public.consultas''; end if; select string_agg(format(''t.%I'', column_name)')
  ) as x(firma, anterior, nuevo) loop
    cuerpo := pg_get_functiondef(regla.firma::regprocedure);
    if strpos(cuerpo, regla.anterior) = 0 then raise exception 'Verificar sección protegida de %', regla.firma; end if;
    execute replace(cuerpo, regla.anterior, regla.nuevo);
  end loop;
end $vistas$;

-- La campana y los avisos inmediatos se filtran antes de juntar títulos y
-- textos, incluso para notificaciones creadas antes de cambiar el rol.
create function public.aviso_admitido_enfermeria(p_ruta text)
returns boolean language sql immutable set search_path = '' as $$
  with destino as (
    select split_part(split_part(rtrim(p_ruta), '?', 1), '#', 1) as ruta
  )
  select coalesce(ruta ~ '^/(panel|menu|ayuda|enfermeria|documentos|configuracion/(perfil|ingreso)|reportes(/(enfermeria|tension|morbilidad-enfermeria|morbilidad-unida|dias-atencion|morbilidad|diagnosticos|aptitud|limitaciones|reposos|interconsultas|examenes|vencimientos|accidentalidad|discapacidad)(/excel)?)?)/?$'
    or (ruta ~ '^/(pacientes|atencion|accidentes)(/[A-Za-z0-9_-]+(/(editar|remisiones|investigacion))?)?/?$'
      and ruta !~ '^/(pacientes/(importar|nomina-excel|depurar-excel)|atencion/(citas-lote|resultados-lote|por-confirmar|hojas))(/|$)'), false)
  from destino
$$;
revoke execute on function public.aviso_admitido_enfermeria(text) from public, anon;
grant execute on function public.aviso_admitido_enfermeria(text) to authenticated;

create policy campana_enfermeria on public.notificaciones as restrictive for select to authenticated
  using (not org_id = any ((select public.orgs_con('{enfermeria}'))::uuid[])
    or public.aviso_admitido_enfermeria(enlace));

do $campana$
declare
  cuerpo text := pg_get_functiondef('public.avisos_campana_para_celular(text)'::regprocedure);
  paso text := 'where n.usuario_id = u.usuario_id and n.org_id = u.org_id and not n.leida';
begin
  if strpos(cuerpo, paso) = 0 then raise exception 'Revisar filtro de campana'; end if;
  execute replace(cuerpo, paso, paso ||
    ' and (exists (select from public.organizaciones o where o.id=u.org_id and o.titular_administrativo_id=u.usuario_id) or not public.aviso_interno(n.enlace))' ||
    ' and (u.rol <> ''enfermeria'' or public.aviso_admitido_enfermeria(n.enlace))');
end $campana$;

-- Los clientes nuevos envían la ruta. Las versiones anteriores no la indican
-- y por eso solo se envía el aviso instantáneo a la cuenta titular.
create function public.suscripciones_para_aviso(p_empresa uuid, p_clave text, p_ruta text)
returns table (endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_org uuid;
begin
  select e.org_id into v_org from public.empresas e where e.id = p_empresa;
  if v_org is null or auth.uid() is null or not public.puede_ver_empresa(v_org, p_empresa) then return; end if;
  if not exists (select 1 from public.avisos_push_clave k
                 where k.org_id = v_org and k.clave_hash = sha256(convert_to(coalesce(p_clave, ''), 'UTF8'))) then return; end if;
  return query
    with avisadas as (
      update public.suscripciones_push s set ultimo_aviso = public.ahora()
        from public.miembros m
       where s.org_id = v_org and m.org_id = v_org and m.usuario_id = s.usuario_id and m.activo
         and (m.empresas_permitidas is null or p_empresa=any(m.empresas_permitidas))
         and ((nullif(btrim(p_ruta),'') is not null and not public.aviso_interno(p_ruta))
              or (m.rol in ('administrador','gerente_medico') and exists
                 (select from public.organizaciones o where o.id=m.org_id and o.titular_administrativo_id=m.usuario_id)))
         and (m.rol in ('administrador','gerente_medico','medico','recepcion')
              or (m.rol='enfermeria' and public.aviso_admitido_enfermeria(p_ruta)))
      returning s.endpoint, s.p256dh, s.auth)
    select a.endpoint, a.p256dh, a.auth from avisadas a;
end $$;
revoke execute on function public.suscripciones_para_aviso(uuid,text,text) from public, anon;
grant execute on function public.suscripciones_para_aviso(uuid,text,text) to authenticated;

create or replace function public.suscripciones_para_aviso(p_empresa uuid, p_clave text)
returns table (endpoint text, p256dh text, auth text)
language sql security invoker set search_path = '' as $$
  select * from public.suscripciones_para_aviso(p_empresa, p_clave, null)
$$;

create or replace view public.atenciones with (security_invoker = false) as
  select c.id,c.org_id,c.empresa_id,c.trabajador_id,c.fecha,
    case when c.precio_externo_usd is not null and c.estado='borrador' then 'cerrada' else c.estado end as estado,
    c.tipo,c.motivo_id,m.nombre as motivo,m.codigo as motivo_codigo,
    t.nombres || ' ' || t.apellidos as paciente,t.cedula,p.nombre as cargo,
    a.clasificacion as aptitud,
    (select ci.cobro_id from public.cobro_items ci where ci.consulta_id=c.id limit 1) as cobro_id,
    pro.id as proyecto_id,pro.contrato,c.precio_externo_usd
  from clinico.consultas c
  join public.trabajadores t on t.id=c.trabajador_id
  left join public.lista_items m on m.id=c.motivo_id
  left join public.puestos p on p.id=c.puesto_id
  left join clinico.aptitudes a on a.consulta_id=c.id
  left join public.asignaciones_empresa amb on amb.trabajador_id=c.trabajador_id and amb.empresa_id=c.empresa_id
    and daterange(amb.desde,amb.hasta,'[)') @> c.fecha
  left join public.proyectos_empresa pro on pro.id=coalesce(c.proyecto_externo_id,amb.proyecto_id)
    and pro.org_id=c.org_id and pro.empresa_id=c.empresa_id
  where not c.consulta_rapida
    and (c.precio_externo_usd is null or exists (
      select from clinico.adjuntos da where da.consulta_id=c.id and da.trabajador_id=c.trabajador_id
        and da.org_id=c.org_id and da.tipo_mime='application/pdf'
    ))
    and public.puede_ver_empresa(c.org_id,c.empresa_id)
    and public.es_titular_administrativo(c.org_id);
