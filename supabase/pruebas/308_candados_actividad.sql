-- Miembros ficticios. Sin cambios reales, sin enlaces ni avisos externos.
\pset tuples_only on
begin;
reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
\set org '10000000-0000-0000-0000-000000000001'
\set adm '00000000-0000-0000-0000-0000000000a1'
\set a '20000000-0000-0000-0000-00000000000a'
\set b '20000000-0000-0000-0000-00000000000b'
\set otra '30800000-0000-0000-0000-000000000080'
\set enf '30800000-0000-0000-0000-000000000001'
\set rrhh '30800000-0000-0000-0000-000000000002'
\set jefe '30800000-0000-0000-0000-000000000003'
\set aud '30800000-0000-0000-0000-000000000004'
\set sup '30800000-0000-0000-0000-000000000005'
\set del '30800000-0000-0000-0000-000000000006'
\set menf '30800000-0000-0000-0000-000000000011'
\set mrh '30800000-0000-0000-0000-000000000012'
\set cita '30800000-0000-0000-0000-000000000099'
insert into auth.users(id,email)
select ('30800000-0000-0000-0000-00000000000'||i)::uuid,'prueba308-'||i||'@example.invalid'
from generate_series(1,6) i;
insert into public.organizaciones(id,nombre,titular_administrativo_id)
values (:'otra','Prueba candados',:'enf');
insert into public.miembros(id,org_id,usuario_id,rol,empresas_permitidas,permisos_portal) values
  (:'menf',:'org',:'enf','enfermeria',array[:'a'::uuid],null),
  (:'mrh',:'org',:'rrhh','gerente_empresa',array[:'a'::uuid],'{citas,descargas}'),
  (gen_random_uuid(),:'org',:'jefe','gerente_medico',null,null),
  ('30800000-0000-0000-0000-000000000014',:'org',:'aud','auditor',array[:'a'::uuid],null),
  (gen_random_uuid(),:'org',:'sup','supervisor',array[:'a'::uuid],null),
  (gen_random_uuid(),:'org',:'del','delegado_prevencion',array[:'a'::uuid],null),
  (gen_random_uuid(),:'otra',:'enf','administrador',null,null),
  ('30800000-0000-0000-0000-000000000081',:'otra',:'rrhh','enfermeria',null,null);
insert into public.citas(id,org_id,empresa_id,trabajador_id,fecha,hora,estado,origen,solicitada_por)
values (:'cita',:'org',:'a','30000000-0000-0000-0000-00000000000a',public.hoy_caracas()+3,
        '09:20','solicitada','portal',:'rrhh');

-- El simulador usa el mismo rol de cliente de PostgREST.
set local role authenticated;
select set_config('request.jwt.claim.sub',:'enf',true),
       set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true) \g /dev/null
select 'Enfermería conserva todas sus actividades de origen (debe 5): ' ||
       jsonb_array_length(public.estado_actividades(:'org')->'habilitadas');
select 'Cuenta propia en otra organización conserva su alcance (debe 1): ' ||
       (:'otra'::uuid = any(public.orgs_actividad('historia')))::int;
select 'Sin delegar administración ni actividades ajenas (debe 0): ' ||
  (public.puede_actividad(:'org','administracion') or public.puede_actividad(:'org','nomina')
   or public.puede_actividad(:'org','roles') or public.puede_facturar(:'org'))::int;
do $$ begin
  perform public.cambiar_candado_actividad('30800000-0000-0000-0000-000000000011','historia','permitido',0);
  raise exception 'FALLA autoconcesión';
exception when insufficient_privilege then raise notice 'Sin autoconcesión (debe 1): 1';
end $$;
select set_config('request.jwt.claim.sub',:'jefe',true) \g /dev/null
do $$ begin
  perform public.cambiar_candado_actividad('30800000-0000-0000-0000-000000000011','historia','permitido',0);
  raise exception 'FALLA permiso de gerente sin titularidad';
exception when insufficient_privilege then raise notice 'Solo el titular (debe 1): 1';
end $$;
select set_config('request.jwt.claim.sub',:'adm',true),
       set_config('request.jwt.claims','{"role":"authenticated","aal":"aal1"}',true) \g /dev/null
do $$ begin
  perform public.cambiar_candado_actividad('30800000-0000-0000-0000-000000000011','historia','permitido',0);
  raise exception 'FALLA cambio con un solo factor';
exception when insufficient_privilege then raise notice 'Exige segundo factor (debe 1): 1';
end $$;
select set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true) \g /dev/null
select 'El panel del titular dispone de hora del servidor (debe 1): ' ||
  (((public.estado_actividades(:'org')->>'ahora')::timestamptz = statement_timestamp()))::int;
do $$
declare r record;
begin
  for r in select * from (values
    ('30800000-0000-0000-0000-000000000011','administracion'),
    ('30800000-0000-0000-0000-000000000012','historia'),
    ('30800000-0000-0000-0000-000000000014','nomina'),
    ('30800000-0000-0000-0000-000000000081','registro')
  ) v(id,actividad) loop
    begin
      perform public.cambiar_candado_actividad(r.id::uuid,r.actividad,'temporal',0,60);
      raise exception 'FALLA concedió una actividad fuera de rol u organización';
    exception when insufficient_privilege then null;
    end;
  end loop;
  raise notice 'Sin ampliación de roles ni cambio en otra organización (debe 1): 1';
  for r in select * from (values
    ('temporal',0,null::timestamptz), ('temporal',-1,null), ('temporal',null,null),
    ('temporal',15,clock_timestamp()+interval '1 hour'), ('temporal',null,clock_timestamp()),
    ('temporal',null,'infinity'::timestamptz), ('permitido',1,null), ('inventado',null,null)
  ) v(modo,minutos,hasta) loop
    begin
      perform public.cambiar_candado_actividad('30800000-0000-0000-0000-000000000011','historia',r.modo,0,r.minutos,r.hasta);
      raise exception 'FALLA aceptó un modo o una duración inválidos';
    exception when invalid_parameter_value then null;
    end;
  end loop;
  raise notice 'Duración válida obligatoria solo en los temporales (debe 1): 1';
  begin
    perform set_config('zamorapp.edicion_candados','actividad',true);
    update public.miembros set candados_actividad='{"historia":{"modo":"permitido","hasta":null}}'
      where id='30800000-0000-0000-0000-000000000011';
    raise exception 'FALLA actualización directa';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.miembros set revision_candados=100 where id='30800000-0000-0000-0000-000000000011';
    raise exception 'FALLA falsificó la revisión';
  exception when insufficient_privilege then null;
  end;
  raise notice 'Sin escritura directa ni suplantación de revisión (debe 1): 1';
end $$;
select 'Primer cambio (debe 1): ' ||
  (public.cambiar_candado_actividad(:'menf','historia','bloqueado',0)->>'revision_candados');
do $$ begin
  perform public.cambiar_candado_actividad('30800000-0000-0000-0000-000000000011','historia','permitido',0);
  raise exception 'FALLA edición desactualizada';
exception when serialization_failure then raise notice 'Otro dispositivo no pisa la revocación (debe 1): 1';
end $$;
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'Historia bloqueada en la sesión y el filtro RLS (debe 0): ' ||
  (public.puede_actividad(:'org','historia') or :'org'::uuid=any(public.orgs_actividad('historia')))::int;
select 'Las demás actividades permanecen (debe 4): ' ||
       jsonb_array_length(public.estado_actividades(:'org')->'habilitadas');
select 'No lee el historial de gestión (debe 0): ' || count(*) from public.historial_candados(:'menf');
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select 'Plazo relativo de dos horas sobre el reloj del servidor (debe 1): ' ||
  (((r#>>'{candados_actividad,historia,hasta}')::timestamptz - (r->>'ahora')::timestamptz = interval '2 hours'))::int
  from public.cambiar_candado_actividad(:'menf','historia','temporal',1,120) r;
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'Temporal vigente en nube (debe 1): ' ||
  (public.puede_actividad(:'org','historia') and public.estado_actividades(:'org')->>'proximo_vencimiento' is not null)::int;
set local zamorapp.local='on';
select 'Sin temporal en la réplica (debe 0): ' ||
  (public.puede_actividad(:'org','historia') or :'org'::uuid=any(public.orgs_actividad('historia')))::int;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
do $$ begin
  perform public.cambiar_candado_actividad('30800000-0000-0000-0000-000000000011','historia','permitido',2);
  raise exception 'FALLA cambio sin conexión';
exception when insufficient_privilege then raise notice 'Gestión solo en nube (debe 1): 1';
end $$;
set local zamorapp.local='off';
select public.cambiar_candado_actividad(:'menf','historia','bloqueado',2) \g /dev/null
select 'La revocación anticipada consta en el historial (debe 1): ' || count(*)
  from public.historial_candados(:'menf') where modo='temporal' and estado='revocado' and fin<hasta;
select public.cambiar_candado_actividad(:'menf','historia','temporal',3,null,clock_timestamp()+interval '500 milliseconds') \g /dev/null
select pg_sleep(0.6) \g /dev/null
select 'Caducidad sin tarea periódica (debe 1): ' || count(*) from public.historial_candados(:'menf')
  where modo='temporal' and estado='vencido' and fin=hasta;
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'Sin permiso tras caducar en la misma transacción (debe 0): ' ||
  (public.puede_actividad(:'org','historia') or public.estado_actividades(:'org')->>'proximo_vencimiento' is not null)::int;

select set_config('request.jwt.claim.sub',:'aud',true) \g /dev/null
with editados as (update public.trabajadores set telefono='0000003'
  where id='30000000-0000-0000-0000-00000000000a' returning id)
select 'Auditoría sigue sin editar nómina (debe 0): ' || count(*) from editados;
select 'Auditoría solo tiene relación y descargas (debe 1): ' ||
  ((public.estado_actividades(:'org')->'habilitadas')='["relacion","descargas"]'::jsonb)::int;
select set_config('request.jwt.claim.sub',:'sup',true) \g /dev/null
select 'Supervisión solo tiene descargas (debe 1): ' ||
  ((public.estado_actividades(:'org')->'habilitadas')='["descargas"]'::jsonb)::int;
select set_config('request.jwt.claim.sub',:'del',true) \g /dev/null
select 'Delegado solo tiene descargas (debe 1): ' ||
  ((public.estado_actividades(:'org')->'habilitadas')='["descargas"]'::jsonb)::int;
select set_config('request.jwt.claim.sub',:'rrhh',true) \g /dev/null
with nuevos as (
  insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos)
    values ('30800000-0000-0000-0000-000000000098',:'org',:'a','V-7308001','Prueba','Candados') returning id)
select 'Alta en una cita permitida sin editar nómina (debe 1): ' || count(*) from nuevos;
with editados as (update public.trabajadores set telefono='0000001'
  where id='30800000-0000-0000-0000-000000000098' returning id)
select 'Sin nómina no altera fichas (debe 0): ' || count(*) from editados;
select 'Conserva la lista previa del portal (debe 1): ' ||
  ((public.estado_actividades(:'org')->'habilitadas')='["citas","descargas"]'::jsonb)::int;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'mrh','citas','bloqueado',0) \g /dev/null
select public.cambiar_candado_actividad(:'mrh','nomina','temporal',1,2880) \g /dev/null
select 'Clientes previos no confunden el plazo con permiso permanente (debe 1): ' ||
  count(*) from public.miembros where id=:'mrh' and permisos_portal='{descargas}';
do $$ begin
  update public.miembros set permisos_portal=null where id='30800000-0000-0000-0000-000000000012';
  raise exception 'FALLA borró límites del portal desde el panel anterior';
exception when insufficient_privilege then raise notice 'No salta el candado con el editor anterior (debe 1): 1';
end $$;
select set_config('request.jwt.claim.sub',:'rrhh',true) \g /dev/null
do $$ begin
  insert into public.trabajadores(org_id,empresa_id,cedula,nombres,apellidos)
    values ('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-00000000000a',
            'V-7308002','Prueba','Bloqueado');
  raise exception 'FALLA alta individual sin citas';
exception when insufficient_privilege then raise notice 'No da de alta sin permiso de citas (debe 1): 1';
end $$;
with editados as (update public.trabajadores set telefono='0000002'
  where id='30800000-0000-0000-0000-000000000098' returning id)
select 'Edita durante el plazo de nómina (debe 1): ' || count(*) from editados;
select 'Solo una actividad temporal y la descarga original (debe 1): ' ||
  ((public.estado_actividades(:'org')->'habilitadas')='["descargas","nomina"]'::jsonb
    and public.permiso_portal(:'org','nomina') and public.permiso_portal(:'org','descargas'))::int;
select 'RR. HH. sigue sin clínica, administración ni otra empresa (debe 0): ' ||
  (public.es_clinico(:'org') or public.es_admin(:'org') or public.puede_facturar(:'org')
    or public.puede_ver_empresa(:'org',:'b') or public.permiso_portal(:'org','historia'))::int;
do $$ begin
  perform public.crear_orden_evaluacion(array['30800000-0000-0000-0000-000000000099'::uuid]);
  raise exception 'FALLA creó orden sin citas';
exception when insufficient_privilege then raise notice 'Orden de una cita anterior bloqueada (debe 1): 1';
end $$;
do $$ begin
  perform public.responder_propuesta('30800000-0000-0000-0000-000000000099',true);
  raise exception 'FALLA contestó solicitud anterior';
exception when insufficient_privilege then raise notice 'Sin respuesta a solicitud anterior (debe 1): 1';
end $$;
with canceladas as (update public.citas set estado='cancelada' where id=:'cita' returning id)
select 'Sin cancelación manual (debe 0): ' || count(*) from canceladas;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'mrh','relacion','permitido',2) \g /dev/null
select 'Permiso permanente y lista compatible (debe 1): ' || count(*) from public.miembros
  where id=:'mrh' and permisos_portal='{relacion,descargas}';
update public.miembros set empresas_permitidas=array[:'b'::uuid] where id=:'mrh';
select 'El cambio de empresa cierra todos los permisos explícitos (debe 1): ' ||
  count(*) from public.miembros where id=:'mrh' and permisos_portal='{descargas}' and revision_candados=4;
update public.miembros set rol='auditor', empresas_permitidas=array[:'a'::uuid] where id=:'mrh';
select set_config('request.jwt.claim.sub',:'rrhh',true) \g /dev/null
do $$ begin
  perform public.crear_orden_evaluacion(array['30800000-0000-0000-0000-000000000099'::uuid]);
  raise exception 'FALLA auditor creó orden de su rol anterior';
exception when insufficient_privilege then raise notice 'No hereda las citas al cambiar de rol (debe 1): 1';
end $$;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'menf','historia','temporal',4,1440) \g /dev/null
update public.miembros set activo=false where id=:'menf';
do $$ begin
  perform public.cambiar_candado_actividad('30800000-0000-0000-0000-000000000011','historia','permitido',6);
  raise exception 'FALLA autorizó cuenta de baja';
exception when insufficient_privilege then raise notice 'No autoriza cuentas de baja (debe 1): 1';
end $$;
update public.miembros set activo=true where id=:'menf';
select 'La reactivación no reabre el permiso (debe 1): ' || count(*) from public.miembros
  where id=:'menf' and candados_actividad#>>'{historia,modo}'='bloqueado' and revision_candados=7;
select public.cambiar_candado_actividad(:'menf','historia','permitido',7) \g /dev/null
update public.miembros set rol='medico' where id=:'menf';
update public.miembros set rol='enfermeria' where id=:'menf';
select 'Volver al rol no recupera el permiso (debe 1): ' || count(*) from public.miembros
  where id=:'menf' and candados_actividad#>>'{historia,modo}'='bloqueado' and revision_candados=10;
select public.cambiar_candado_actividad(:'menf','registro','temporal',10,1440) \g /dev/null
select 'El cliente no escribe en la bitácora (debe 0): ' ||
  has_schema_privilege(current_user,'candados_privados','usage')::int;
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','',true) \g /dev/null
update public.miembros set activo=false where org_id=:'org' and usuario_id=:'adm';
update public.miembros set activo=true where org_id=:'org' and usuario_id=:'adm';
select 'La baja del titular cierra los permisos (debe 1): ' || count(*) from public.miembros
  where id=:'menf' and candados_actividad#>>'{registro,modo}'='bloqueado';
select 'Revocación asentada con el actor original y el motivo del cierre (debe 2): ' || count(*)
  from candados_privados.eventos where miembro_id=:'menf' and actividad='registro'
    and ((motivo='actividad' and actor=:'adm') or (motivo='titular' and modo='bloqueado'));
rollback;
