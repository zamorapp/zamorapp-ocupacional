-- Sesiones ficticias. Una misma cuenta recibe y pierde permisos sin renovar
-- su sesión. Los datos y los avisos de esta prueba se revierten íntegramente.
\pset tuples_only on
begin;
reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
\set org '10000000-0000-0000-0000-000000000001'
\set a '20000000-0000-0000-0000-00000000000a'
\set b '20000000-0000-0000-0000-00000000000b'
\set adm '00000000-0000-0000-0000-0000000000a1'
\set medico '00000000-0000-0000-0000-0000000000a2'
\set enf '30900000-0000-0000-0000-000000000001'
\set miembro '30900000-0000-0000-0000-000000000002'
\set paciente '30900000-0000-0000-0000-000000000003'
\set consulta '30900000-0000-0000-0000-000000000004'
\set cita '30900000-0000-0000-0000-000000000005'
\set orden '30900000-0000-0000-0000-000000000006'
\set atencion '30900000-0000-0000-0000-000000000007'
\set archivo '30900000-0000-0000-0000-000000000008'
\set sinlim '30900000-0000-0000-0000-000000000009'
\set miembro2 '30900000-0000-0000-0000-000000000010'
\set rrhh '30900000-0000-0000-0000-000000000014'
\set miembro_rrhh '30900000-0000-0000-0000-000000000015'
\set cita_portal '30900000-0000-0000-0000-000000000016'
\set con_datos '30900000-0000-0000-0000-000000000012'
\set con_docs '30900000-0000-0000-0000-000000000013'
\set solicitud '30900000-0000-0000-0000-000000000011'

insert into auth.users(id,email) values (:'enf','enf309@example.invalid'),(:'sinlim','segundo309@example.invalid');
insert into public.miembros(id,org_id,usuario_id,rol,empresas_permitidas)
values (:'miembro',:'org',:'enf','enfermeria',array[:'a'::uuid]),(:'miembro2',:'org',:'sinlim','enfermeria',null);
insert into public.perfiles(id,nombre_completo) values (:'medico','Profesional de prueba 309')
on conflict(id) do update set nombre_completo=excluded.nombre_completo;
insert into public.trabajadores(id,org_id,empresa_id,cedula,nombres,apellidos,discapacidad)
values (:'paciente',:'org',:'a','309','Paciente','Ficticio',true);
insert into clinico.consultas(id,org_id,empresa_id,trabajador_id,fecha,estado,medico_id)
values (:'consulta',:'org',:'a',:'paciente',public.hoy_caracas(),'cerrada',:'medico');
insert into clinico.aptitudes(org_id,consulta_id,trabajador_id,clasificacion)
values (:'org',:'consulta',:'paciente','elegible');
insert into storage.objects(id,bucket_id,name) values (:'archivo','adjuntos',:'org'||'/'||:'paciente'||'/prueba309.pdf');
insert into public.notificaciones(org_id,empresa_id,usuario_id,titulo,enlace)
values (:'org',:'a',:'enf','Aviso 309','/pacientes/'||:'paciente');

set local role authenticated;
select set_config('request.jwt.claim.sub',:'medico',true),
       set_config('request.jwt.claims','{"role":"authenticated","aal":"aal2"}',true) \g /dev/null
insert into public.adjuntos(id,org_id,trabajador_id,nombre,ruta,tipo_mime,tamano)
values (:'archivo',:'org',:'paciente','prueba309.pdf',:'org'||'/'||:'paciente'||'/prueba309.pdf','application/pdf',1);
select 'el médico conserva su papelera clínica (debe 1): ' || public.puede_papelera_adjunto(:'org',:'paciente')::int;
insert into public.indicaciones(id,org_id,trabajador_id,tipo,indicaciones)
values (:'orden',:'org',:'paciente','enfermeria','Orden de prueba 309');

-- Antes de cerrar los candados se verifican tanto los datos de control como
-- las rutas protegidas. Una consulta vacía por falta de datos no es una prueba.
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'lee la consulta de su empresa (debe 1): ' || count(*) from public.consultas where id=:'consulta';
select 'no lee otra empresa (debe 0): ' || count(*) from public.consultas where empresa_id=:'b';
select 'lee el resumen de aptitud (debe 1): ' || count(*) from public.ultima_aptitud where trabajador_id=:'paciente';
select 'lee la ficha clínica (debe 1): ' || count(*) from public.trabajadores_salud where id=:'paciente';
select 'recibe su aviso (debe 1): ' || count(*) from public.notificaciones where titulo='Aviso 309';
select 'abre el archivo (debe 1): ' || count(*) from storage.objects where id=:'archivo';
select 'obtiene el firmante (debe 1): ' || count(*) from public.profesional_de_documento('consulta',:'consulta');
select 'sin papelera de adjuntos (debe 0): ' || public.puede_papelera_adjunto(:'org',:'paciente')::int;
with cambios as (delete from storage.objects where id=:'archivo' returning id)
select 'leer no permite borrar el archivo (debe 0): ' || count(*) from cambios;
do $$ begin
  perform public.eliminar_adjunto('30900000-0000-0000-0000-000000000008');
  raise exception 'FALLA: Enfermería borró un estudio por RPC';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into storage.objects(bucket_id,name)
  values ('adjuntos','10000000-0000-0000-0000-000000000001/30900000-0000-0000-0000-000000000003/otro309.pdf');
  raise exception 'FALLA: Enfermería subió un estudio al almacenamiento';
exception when insufficient_privilege then null; end $$;
insert into public.citas(id,org_id,empresa_id,trabajador_id,fecha) values (:'cita',:'org',:'a',:'paciente',public.hoy_caracas());
insert into public.atenciones_enfermeria(id,org_id,empresa_id,trabajador_id,tipo,nota)
values (:'atencion',:'org',:'a',:'paciente','otro','Registro de control');
select set_config('request.jwt.claim.sub',:'sinlim',true) \g /dev/null
insert into public.solicitudes_paciente(id,org_id,token_hash,nombre)
values (:'solicitud',:'org',sha256(convert_to('prueba309','UTF8')),'Registro de prueba');

reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
-- El formulario recibido se guarda con los permisos de su propietario.
insert into public.solicitudes_paciente(id,org_id,token_hash,nombre,creado_por)
values (:'con_datos',:'org',sha256(convert_to('antecedentes309','UTF8')),'Formulario con antecedentes',:'sinlim'),
       (:'con_docs',:'org',sha256(convert_to('documentos309','UTF8')),'Formulario con documentos',:'sinlim');
update public.solicitudes_paciente set datos='{"antecedentes":[{"id":"prueba"}]}', recibido_en=public.ahora() where id=:'con_datos';
update public.solicitudes_paciente set documentos='{"orden":{"id":"prueba"}}' where id=:'con_docs';
set local role authenticated;
select set_config('request.jwt.claim.sub',:'sinlim',true) \g /dev/null
select 'registros originales de control (debe 3): ' || count(*) from public.solicitudes_paciente
  where id in (:'solicitud',:'con_datos',:'con_docs');
-- El titular cierra historia a dos personas. No cierra la captura de signos.
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','historia','bloqueado',0) \g /dev/null
select public.cambiar_candado_actividad(:'miembro2','historia','bloqueado',0) \g /dev/null
select set_config('request.jwt.claim.sub',:'sinlim',true) \g /dev/null
select 'sin antecedentes ni documentos incrustados (debe 0): ' || count(*) from public.solicitudes_paciente
  where id in (:'con_datos',:'con_docs');
select 'conserva el registro simple (debe 1): ' || count(*) from public.solicitudes_paciente where id=:'solicitud';
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'miembro2','registro','bloqueado',1) \g /dev/null
select set_config('request.jwt.claim.sub',:'sinlim',true) \g /dev/null
select 'sin historia aun sin límite de empresa (debe 0): ' || count(*) from public.consultas where id=:'consulta';
select 'sin solicitudes de registro (debe 0): ' || count(*) from public.solicitudes_paciente where id=:'solicitud';
select public.eliminar_solicitud_paciente(:'solicitud') \g /dev/null
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'historia cerrada en la tabla (debe 0): ' || count(*) from clinico.consultas where id=:'consulta';
select 'historia cerrada en la vista (debe 0): ' || count(*) from public.consultas where id=:'consulta';
select 'sin aptitud de la consulta (debe 0): ' || count(*) from public.aptitudes where consulta_id=:'consulta';
select 'sin historial de aptitud (debe 0): ' || count(*) from public.aptitud_trabajadores where trabajador_id=:'paciente';
select 'sin última consulta (debe 0): ' || count(*) from public.ultima_consulta where trabajador_id=:'paciente';
select 'sin última aptitud (debe 0): ' || count(*) from public.ultima_aptitud where trabajador_id=:'paciente';
select 'sin ficha clínica (debe 0): ' || count(*) from public.trabajadores_salud where id=:'paciente';
select 'sin indicaciones (debe 0): ' || count(*) from public.indicaciones where id=:'orden';
select 'sin atención anterior (debe 0): ' || count(*) from public.atenciones_enfermeria where id=:'atencion';
select 'sin aviso clínico (debe 0): ' || count(*) from public.notificaciones where titulo='Aviso 309';
select 'sin archivo clínico (debe 0): ' || count(*) from storage.objects where id=:'archivo';
select 'sin firma a través de la función (debe 0): ' || count(*) from public.firma_de_documento('consulta',:'consulta');
select 'sin consulta en la réplica (debe 0): ' || (sync.filas_visibles('clinico.consultas',array[:'consulta'::uuid]) ? :'consulta')::int;
select 'conserva la identificación (debe 1): ' || count(*) from public.trabajadores where id=:'paciente';
insert into public.atenciones_enfermeria(org_id,empresa_id,trabajador_id,tipo,signos,motivo)
values (:'org',:'a',:'paciente','signos','{"fc":71}','Medición de prueba 309');
with cambios as (update public.trabajadores set nombres='Prueba 309', discapacidad=false where id=:'paciente' returning id)
select 'el registro es independiente (debe 1): ' || count(*) from cambios;

select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select 'editar la ficha conserva sus datos de salud ocultos (debe 1): ' || count(*) from public.trabajadores_salud
  where id=:'paciente' and discapacidad;
select 'el médico ve la medición (debe 1): ' || count(*) from public.atenciones_enfermeria
  where trabajador_id=:'paciente' and motivo='Medición de prueba 309' and registrado_por=:'enf';
select 'el otro usuario no pudo borrar la solicitud por RPC (debe 1): ' || count(*) from public.solicitudes_paciente where id=:'solicitud';
select public.cambiar_candado_actividad(:'miembro2','registro','permitido',2) \g /dev/null
select public.cambiar_candado_actividad(:'miembro2','historia','permitido',3) \g /dev/null
select public.cambiar_candado_actividad(:'miembro2','descargas','bloqueado',4) \g /dev/null
select set_config('request.jwt.claim.sub',:'sinlim',true) \g /dev/null
select 'historia habilita los antecedentes (debe 1): ' || count(*) from public.solicitudes_paciente where id=:'con_datos';
select 'descargas bloquea el documento incrustado (debe 0): ' || count(*) from public.solicitudes_paciente where id=:'con_docs';
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','historia','temporal',1,60) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','signos','bloqueado',2) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','descargas','bloqueado',3) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','registro','bloqueado',4) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','citas','bloqueado',5) \g /dev/null
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'lectura temporal vigente (debe 1): ' || count(*) from public.consultas where id=:'consulta';
select 'no amplía empresas (debe 0): ' || count(*) from public.consultas where empresa_id=:'b';
select 'no habilita facturación (debe 0): ' || public.puede_facturar(:'org')::int;
select 'no habilita archivos (debe 0): ' || count(*) from storage.objects where id=:'archivo';
select 'sin profesional del impreso (debe 0): ' || count(*) from public.profesional_de_documento('consulta',:'consulta');
select 'sin firma del impreso (debe 0): ' || count(*) from public.firma_de_documento('consulta',:'consulta');
select 'agenda de solo lectura (debe 1): ' || count(*) from public.citas where id=:'cita';
with cambios as (update public.citas set estado='cancelada' where id=:'cita' returning id)
select 'sin cancelar citas (debe 0): ' || count(*) from cambios;
with cambios as (delete from public.citas where id=:'cita' returning id)
select 'sin borrar citas (debe 0): ' || count(*) from cambios;
with cambios as (update public.trabajadores set nombres='Sin permiso' where id=:'paciente' returning id)
select 'sin cambiar ficha (debe 0): ' || count(*) from cambios;
with cambios as (update public.atenciones_enfermeria set nota='Sin permiso' where id=:'atencion' returning id)
select 'sin cambiar su propia atención (debe 0): ' || count(*) from cambios;
with cambios as (update public.indicaciones set estado='cumplida' where id=:'orden' returning id)
select 'sin cumplir órdenes (debe 0): ' || count(*) from cambios;

do $$
declare
  org uuid := '10000000-0000-0000-0000-000000000001';
  empresa uuid := '20000000-0000-0000-0000-00000000000a';
  paciente uuid := '30900000-0000-0000-0000-000000000003';
begin
  begin
    insert into public.atenciones_enfermeria(org_id,empresa_id,trabajador_id,tipo,motivo)
    values (org,empresa,paciente,'signos','Sin permiso');
    raise exception 'FALLA: se guardaron signos con el candado cerrado';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.trabajadores(org_id,empresa_id,cedula,nombres,apellidos) values (org,empresa,'309X','Sin','Permiso');
    raise exception 'FALLA: se creó un paciente con registro cerrado';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.citas(org_id,empresa_id,trabajador_id,fecha) values (org,empresa,paciente,public.hoy_caracas()+1);
    raise exception 'FALLA: se creó una cita con el candado cerrado';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','descargas','permitido',6) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','signos','permitido',7) \g /dev/null
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'abre el archivo al recuperar descargas (debe 1): ' || count(*) from storage.objects where id=:'archivo';
with cambios as (update public.indicaciones set estado='cumplida' where id=:'orden' returning id)
select 'puede cumplir la orden de nuevo (debe 1): ' || count(*) from cambios;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'miembro','historia','bloqueado',8) \g /dev/null
select set_config('request.jwt.claim.sub',:'enf',true) \g /dev/null
select 'revocación antes del vencimiento (debe 0): ' || count(*) from public.consultas where id=:'consulta';

-- Compartir una orden existente por el portal es una operación distinta
-- de solicitar la cita. Se exige tanto citas como descargas a RR. HH.
reset role;
select set_config('request.jwt.claim.sub','',true) \g /dev/null
insert into auth.users(id,email) values (:'rrhh','rrhh309@example.invalid');
insert into public.miembros(id,org_id,usuario_id,rol,empresas_permitidas,permisos_portal)
values (:'miembro_rrhh',:'org',:'rrhh','gerente_empresa',array[:'a'::uuid],'{citas,descargas}');
insert into public.citas(id,org_id,empresa_id,trabajador_id,fecha,hora,estado,origen,solicitada_por)
values (:'cita_portal',:'org',:'a',:'paciente',public.hoy_caracas()+3,'09:20','solicitada','portal',:'rrhh');
set local role authenticated;
select set_config('request.jwt.claim.sub',:'rrhh',true) \g /dev/null
select public.crear_orden_evaluacion(array[:'cita_portal'::uuid],false) \g /dev/null
select 'con citas y descargas se comparte la orden (debe 1): ' ||
  (public.preparar_orden_individual(:'cita_portal',false) ? 'token')::int;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'miembro_rrhh','descargas','bloqueado',0) \g /dev/null
select set_config('request.jwt.claim.sub',:'rrhh',true) \g /dev/null
do $$ begin
  perform public.preparar_orden_individual('30900000-0000-0000-0000-000000000016',false);
  raise exception 'FALLA: se compartió la orden con solo citas';
exception when insufficient_privilege then raise notice 'solo citas no basta para compartir (debe 1): 1'; end $$;
select set_config('request.jwt.claim.sub',:'adm',true) \g /dev/null
select public.cambiar_candado_actividad(:'miembro_rrhh','descargas','permitido',1) \g /dev/null
select public.cambiar_candado_actividad(:'miembro_rrhh','citas','bloqueado',2) \g /dev/null
select set_config('request.jwt.claim.sub',:'rrhh',true) \g /dev/null
do $$ begin
  perform public.preparar_orden_individual('30900000-0000-0000-0000-000000000016',false);
  raise exception 'FALLA: se compartió la orden con solo descargas';
exception when insufficient_privilege then raise notice 'solo descargas no basta para compartir (debe 1): 1'; end $$;
rollback;
